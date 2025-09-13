const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Event title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  subtitle: {
    type: String,
    trim: true,
    maxlength: [200, 'Subtitle cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Event description is required'],
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  type: {
    type: String,
    required: [true, 'Event type is required'],
    enum: ['STAND-UP', 'FESTIVAL', 'CONCERT', 'WORKSHOP', 'CONFERENCE', 'SPORTS', 'OTHER']
  },
  category: {
    type: String,
    required: [true, 'Event category is required'],
    enum: ['Music', 'Comedy', 'Sports', 'Technology', 'Art', 'Food', 'Education', 'Entertainment']
  },
  venue: {
    name: {
      type: String,
      required: [true, 'Venue name is required']
    },
    address: {
      type: String,
      required: [true, 'Venue address is required']
    },
    city: {
      type: String,
      required: [true, 'City is required']
    },
    state: {
      type: String,
      required: [true, 'State is required']
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required']
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  dateTime: {
    startDate: {
      type: Date,
      required: [true, 'Start date is required']
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required']
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata'
    }
  },
  pricing: {
    basePrice: {
      type: Number,
      required: [true, 'Base price is required'],
      min: [0, 'Price cannot be negative']
    },
    currency: {
      type: String,
      default: 'INR'
    },
    tiers: [{
      name: {
        type: String,
        required: true
      },
      price: {
        type: Number,
        required: true
      },
      description: String,
      available: {
        type: Number,
        default: 0
      }
    }]
  },
  images: [{
    url: {
      type: String,
      required: true
    },
    alt: String,
    isPrimary: {
      type: Boolean,
      default: false
    }
  }],
  artists: [{
    name: {
      type: String,
      required: true
    },
    image: String,
    bio: String,
    socialLinks: {
      instagram: String,
      twitter: String,
      youtube: String
    }
  }],
  tags: [{
    type: String,
    trim: true
  }],
  capacity: {
    total: {
      type: Number,
      required: [true, 'Total capacity is required'],
      min: [1, 'Capacity must be at least 1']
    },
    available: {
      type: Number,
      required: [true, 'Available capacity is required']
    }
  },
  organizer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Organizer is required']
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'cancelled', 'completed'],
    default: 'draft'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  requirements: {
    ageRestriction: {
      min: Number,
      max: Number
    },
    dressCode: String,
    itemsAllowed: [String],
    itemsProhibited: [String]
  },
  highlights: [String],
  terms: [String],
  languages: [String],
  itinerary: String
}, {
  timestamps: true
});

// Index for better query performance
eventSchema.index({ title: 'text', description: 'text', tags: 'text' });
eventSchema.index({ 'venue.city': 1, type: 1 });
eventSchema.index({ 'dateTime.startDate': 1 });
eventSchema.index({ status: 1, isActive: 1 });

// Virtual for sold tickets
eventSchema.virtual('soldTickets').get(function() {
  return this.capacity.total - this.capacity.available;
});

// Method to check if event is available
eventSchema.methods.isAvailable = function() {
  return this.status === 'published' && 
         this.isActive && 
         this.capacity.available > 0 && 
         this.dateTime.startDate > new Date();
};

// Method to update available capacity
eventSchema.methods.updateCapacity = function(quantity) {
  if (this.capacity.available >= quantity) {
    this.capacity.available -= quantity;
    return true;
  }
  return false;
};

module.exports = mongoose.model('Event', eventSchema);
