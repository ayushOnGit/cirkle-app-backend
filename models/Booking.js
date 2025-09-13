const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required']
  },
  event: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: [true, 'Event is required']
  },
  tickets: [{
    tier: {
      type: String,
      required: [true, 'Ticket tier is required']
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1']
    },
    price: {
      type: Number,
      required: [true, 'Price is required']
    }
  }],
  totalAmount: {
    type: Number,
    required: [true, 'Total amount is required'],
    min: [0, 'Amount cannot be negative']
  },
  currency: {
    type: String,
    default: 'INR'
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'refunded'],
    default: 'pending'
  },
  payment: {
    method: {
      type: String,
      enum: ['razorpay', 'wallet', 'card', 'upi'],
      required: [true, 'Payment method is required']
    },
    transactionId: String,
    razorpayOrderId: String,
    razorpayPaymentId: String,
    razorpaySignature: String,
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'refunded'],
      default: 'pending'
    },
    paidAt: Date
  },
  bookingReference: {
    type: String,
    unique: true,
    required: true
  },
  qrCodes: [{
    code: {
      type: String,
      required: true
    },
    isUsed: {
      type: Boolean,
      default: false
    },
    usedAt: Date
  }],
  attendeeDetails: {
    name: {
      type: String,
      required: [true, 'Attendee name is required']
    },
    email: {
      type: String,
      required: [true, 'Attendee email is required']
    },
    phone: {
      type: String,
      required: [true, 'Attendee phone is required']
    }
  },
  cancellation: {
    requestedAt: Date,
    reason: String,
    refundAmount: Number,
    refundStatus: {
      type: String,
      enum: ['pending', 'processed', 'failed'],
      default: 'pending'
    }
  },
  checkIn: {
    isCheckedIn: {
      type: Boolean,
      default: false
    },
    checkedInAt: Date,
    checkedInBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  notes: String
}, {
  timestamps: true
});

// Generate unique booking reference
bookingSchema.pre('save', async function(next) {
  if (!this.bookingReference) {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    this.bookingReference = `RZ${timestamp}${random}`.toUpperCase();
  }
  next();
});

// Index for better query performance
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ event: 1, status: 1 });
bookingSchema.index({ bookingReference: 1 });
bookingSchema.index({ 'payment.razorpayOrderId': 1 });

// Virtual for total tickets
bookingSchema.virtual('totalTickets').get(function() {
  return this.tickets.reduce((total, ticket) => total + ticket.quantity, 0);
});

// Method to generate QR codes
bookingSchema.methods.generateQRCodes = function() {
  const qrCodes = [];
  this.tickets.forEach(ticket => {
    for (let i = 0; i < ticket.quantity; i++) {
      qrCodes.push({
        code: `${this.bookingReference}-${ticket.tier}-${i + 1}`,
        isUsed: false
      });
    }
  });
  this.qrCodes = qrCodes;
  return qrCodes;
};

// Method to check if booking can be cancelled
bookingSchema.methods.canBeCancelled = function() {
  const event = this.event;
  if (!event) return false;
  
  const now = new Date();
  const eventDate = new Date(event.dateTime.startDate);
  const hoursUntilEvent = (eventDate - now) / (1000 * 60 * 60);
  
  return this.status === 'confirmed' && hoursUntilEvent > 24;
};

module.exports = mongoose.model('Booking', bookingSchema);
