const express = require('express');
const Booking = require('../models/Booking');
const Event = require('../models/Event');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/bookings
// @desc    Create a new booking
// @access  Private
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { eventId, tickets, attendeeDetails } = req.body;
    const userId = req.user._id;

    // Validate event exists and is available
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    if (!event.isAvailable()) {
      return res.status(400).json({
        success: false,
        message: 'Event is not available for booking'
      });
    }

    // Calculate total amount
    let totalAmount = 0;
    let totalTickets = 0;

    for (const ticket of tickets) {
      const tier = event.pricing.tiers.find(t => t.name === ticket.tier);
      if (!tier) {
        return res.status(400).json({
          success: false,
          message: `Invalid ticket tier: ${ticket.tier}`
        });
      }

      if (tier.available < ticket.quantity) {
        return res.status(400).json({
          success: false,
          message: `Not enough tickets available for ${ticket.tier}`
        });
      }

      totalAmount += tier.price * ticket.quantity;
      totalTickets += ticket.quantity;
    }

    // Check if event has enough capacity
    if (event.capacity.available < totalTickets) {
      return res.status(400).json({
        success: false,
        message: 'Not enough capacity available'
      });
    }

    // Create booking
    const booking = new Booking({
      user: userId,
      event: eventId,
      tickets,
      totalAmount,
      attendeeDetails,
      status: 'pending'
    });

    // Generate QR codes
    booking.generateQRCodes();

    await booking.save();

    // Update event capacity
    event.capacity.available -= totalTickets;
    await event.save();

    // Populate event details
    await booking.populate('event', 'title venue dateTime pricing');

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: {
        booking: {
          id: booking._id,
          bookingReference: booking.bookingReference,
          event: booking.event,
          tickets: booking.tickets,
          totalAmount: booking.totalAmount,
          status: booking.status,
          qrCodes: booking.qrCodes,
          attendeeDetails: booking.attendeeDetails,
          createdAt: booking.createdAt
        }
      }
    });
  } catch (error) {
    console.error('Create booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create booking',
      error: error.message
    });
  }
});

// @route   GET /api/bookings
// @desc    Get user's bookings
// @access  Private
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const userId = req.user._id;

    const filter = { user: userId };
    if (status) filter.status = status;

    const skip = (Number(page) - 1) * Number(limit);

    const bookings = await Booking.find(filter)
      .populate('event', 'title venue dateTime images')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await Booking.countDocuments(filter);

    // Transform bookings data
    const transformedBookings = bookings.map(booking => ({
      id: booking._id,
      bookingReference: booking.bookingReference,
      event: {
        id: booking.event._id,
        title: booking.event.title,
        venue: booking.event.venue,
        dateTime: booking.event.dateTime,
        image: booking.event.images.find(img => img.isPrimary)?.url || booking.event.images[0]?.url
      },
      tickets: booking.tickets,
      totalAmount: booking.totalAmount,
      status: booking.status,
      qrCodes: booking.qrCodes,
      attendeeDetails: booking.attendeeDetails,
      createdAt: booking.createdAt,
      canBeCancelled: booking.canBeCancelled()
    }));

    res.json({
      success: true,
      data: {
        bookings: transformedBookings,
        pagination: {
          currentPage: Number(page),
          totalPages: Math.ceil(total / Number(limit)),
          totalBookings: total,
          hasNext: Number(page) < Math.ceil(total / Number(limit)),
          hasPrev: Number(page) > 1
        }
      }
    });
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bookings',
      error: error.message
    });
  }
});

// @route   GET /api/bookings/:id
// @desc    Get single booking by ID
// @access  Private
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      user: req.user._id
    }).populate('event', 'title venue dateTime images pricing');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    res.json({
      success: true,
      data: {
        booking: {
          id: booking._id,
          bookingReference: booking.bookingReference,
          event: booking.event,
          tickets: booking.tickets,
          totalAmount: booking.totalAmount,
          status: booking.status,
          qrCodes: booking.qrCodes,
          attendeeDetails: booking.attendeeDetails,
          payment: booking.payment,
          checkIn: booking.checkIn,
          canBeCancelled: booking.canBeCancelled(),
          createdAt: booking.createdAt,
          updatedAt: booking.updatedAt
        }
      }
    });
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch booking',
      error: error.message
    });
  }
});

// @route   PUT /api/bookings/:id/cancel
// @desc    Cancel a booking
// @access  Private
router.put('/:id/cancel', authenticateToken, async (req, res) => {
  try {
    const { reason } = req.body;
    const booking = await Booking.findOne({
      _id: req.params.id,
      user: req.user._id
    }).populate('event');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    if (!booking.canBeCancelled()) {
      return res.status(400).json({
        success: false,
        message: 'Booking cannot be cancelled'
      });
    }

    // Update booking status
    booking.status = 'cancelled';
    booking.cancellation = {
      requestedAt: new Date(),
      reason,
      refundAmount: booking.totalAmount,
      refundStatus: 'pending'
    };

    // Update event capacity
    const event = booking.event;
    const totalTickets = booking.tickets.reduce((sum, ticket) => sum + ticket.quantity, 0);
    event.capacity.available += totalTickets;
    await event.save();

    await booking.save();

    res.json({
      success: true,
      message: 'Booking cancelled successfully',
      data: {
        booking: {
          id: booking._id,
          status: booking.status,
          cancellation: booking.cancellation
        }
      }
    });
  } catch (error) {
    console.error('Cancel booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel booking',
      error: error.message
    });
  }
});

// @route   POST /api/bookings/:id/check-in
// @desc    Check in to event using QR code
// @access  Private
router.post('/:id/check-in', authenticateToken, async (req, res) => {
  try {
    const { qrCode } = req.body;
    const booking = await Booking.findOne({
      _id: req.params.id,
      user: req.user._id
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    if (booking.status !== 'confirmed') {
      return res.status(400).json({
        success: false,
        message: 'Booking is not confirmed'
      });
    }

    // Find the QR code
    const qrCodeData = booking.qrCodes.find(qr => qr.code === qrCode);
    if (!qrCodeData) {
      return res.status(400).json({
        success: false,
        message: 'Invalid QR code'
      });
    }

    if (qrCodeData.isUsed) {
      return res.status(400).json({
        success: false,
        message: 'QR code already used'
      });
    }

    // Mark QR code as used
    qrCodeData.isUsed = true;
    qrCodeData.usedAt = new Date();

    // Update check-in status
    booking.checkIn = {
      isCheckedIn: true,
      checkedInAt: new Date(),
      checkedInBy: req.user._id
    };

    await booking.save();

    res.json({
      success: true,
      message: 'Check-in successful',
      data: {
        qrCode: qrCodeData,
        checkIn: booking.checkIn
      }
    });
  } catch (error) {
    console.error('Check-in error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check in',
      error: error.message
    });
  }
});

module.exports = router;
