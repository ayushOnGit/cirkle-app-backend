const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const Booking = require('../models/Booking');
const Event = require('../models/Event');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// @route   POST /api/payments/create-order
// @desc    Create Razorpay order
// @access  Private
router.post('/create-order', authenticateToken, async (req, res) => {
  try {
    const { bookingId } = req.body;

    const booking = await Booking.findOne({
      _id: bookingId,
      user: req.user._id,
      status: 'pending'
    }).populate('event');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found or already processed'
      });
    }

    // Create Razorpay order
    const orderOptions = {
      amount: booking.totalAmount * 100, // Amount in paise
      currency: booking.currency || 'INR',
      receipt: booking.bookingReference,
      notes: {
        bookingId: booking._id.toString(),
        eventId: booking.event._id.toString(),
        userId: req.user._id.toString()
      }
    };

    const order = await razorpay.orders.create(orderOptions);

    // Update booking with Razorpay order ID
    booking.payment.razorpayOrderId = order.id;
    await booking.save();

    res.json({
      success: true,
      message: 'Order created successfully',
      data: {
        order: {
          id: order.id,
          amount: order.amount,
          currency: order.currency,
          receipt: order.receipt
        },
        booking: {
          id: booking._id,
          bookingReference: booking.bookingReference,
          totalAmount: booking.totalAmount
        }
      }
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create order',
      error: error.message
    });
  }
});

// @route   POST /api/payments/verify
// @desc    Verify Razorpay payment
// @access  Private
router.post('/verify', authenticateToken, async (req, res) => {
  try {
    const { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

    const booking = await Booking.findOne({
      _id: bookingId,
      user: req.user._id,
      'payment.razorpayOrderId': razorpayOrderId
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify signature
    const generatedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (generatedSignature !== razorpaySignature) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment signature'
      });
    }

    // Update booking payment details
    booking.payment = {
      method: 'razorpay',
      transactionId: razorpayPaymentId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      status: 'completed',
      paidAt: new Date()
    };

    booking.status = 'confirmed';
    await booking.save();

    res.json({
      success: true,
      message: 'Payment verified successfully',
      data: {
        booking: {
          id: booking._id,
          bookingReference: booking.bookingReference,
          status: booking.status,
          payment: booking.payment
        }
      }
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify payment',
      error: error.message
    });
  }
});

// @route   POST /api/payments/refund
// @desc    Process refund for cancelled booking
// @access  Private
router.post('/refund', authenticateToken, async (req, res) => {
  try {
    const { bookingId, reason } = req.body;

    const booking = await Booking.findOne({
      _id: bookingId,
      user: req.user._id,
      status: 'cancelled'
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Cancelled booking not found'
      });
    }

    if (booking.payment.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'No payment to refund'
      });
    }

    // Create Razorpay refund
    const refundOptions = {
      payment_id: booking.payment.razorpayPaymentId,
      amount: booking.totalAmount * 100, // Amount in paise
      notes: {
        reason: reason || 'Booking cancelled',
        bookingId: booking._id.toString()
      }
    };

    const refund = await razorpay.payments.refund(booking.payment.razorpayPaymentId, refundOptions);

    // Update booking refund status
    booking.cancellation.refundStatus = 'processed';
    booking.payment.status = 'refunded';
    await booking.save();

    res.json({
      success: true,
      message: 'Refund processed successfully',
      data: {
        refund: {
          id: refund.id,
          amount: refund.amount,
          status: refund.status
        },
        booking: {
          id: booking._id,
          refundStatus: booking.cancellation.refundStatus
        }
      }
    });
  } catch (error) {
    console.error('Refund error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process refund',
      error: error.message
    });
  }
});

// @route   GET /api/payments/status/:bookingId
// @desc    Get payment status for booking
// @access  Private
router.get('/status/:bookingId', authenticateToken, async (req, res) => {
  try {
    const booking = await Booking.findOne({
      _id: req.params.bookingId,
      user: req.user._id
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    res.json({
      success: true,
      data: {
        payment: {
          method: booking.payment.method,
          status: booking.payment.status,
          amount: booking.totalAmount,
          currency: booking.currency,
          transactionId: booking.payment.transactionId,
          paidAt: booking.payment.paidAt
        },
        booking: {
          id: booking._id,
          status: booking.status,
          bookingReference: booking.bookingReference
        }
      }
    });
  } catch (error) {
    console.error('Get payment status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get payment status',
      error: error.message
    });
  }
});

module.exports = router;
