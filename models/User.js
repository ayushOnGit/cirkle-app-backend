// models/User.js - Updated model
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  email: {
    type: String,
    unique: true,
    sparse: true,
    lowercase: true,
    trim: true
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    unique: true,
    trim: true,
    validate: {
      validator: function(v) {
        return /^\+[1-9]\d{1,14}$/.test(v);
      },
      message: 'Invalid phone number format. Must include country code (e.g., +1234567890)'
    }
  },
  dateOfBirth: {
    type: Date
  },
  profileImage: {
    type: String,
    default: null
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  wallet: {
    balance: {
      type: Number,
      default: 0
    },
    currency: {
      type: String,
      default: 'INR'
    }
  },
  preferences: {
    notifications: {
      email: {
        type: Boolean,
        default: true
      },
      sms: {
        type: Boolean,
        default: true
      },
      push: {
        type: Boolean,
        default: true
      }
    },
    interests: [{
      type: String,
      enum: ['Music', 'Comedy', 'Sports', 'Technology', 'Art', 'Food', 'Travel']
    }]
  },
  role: {
    type: String,
    enum: ['user', 'admin', 'organizer'],
    default: 'user'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  
  // Firebase authentication fields (OPTIONAL)
  firebaseUid: {
    type: String,
    sparse: true, // Allows multiple null values
    unique: true  // But unique when not null
    // REMOVED required: true - now optional
  },
  authMethod: {
    type: String,
    enum: ['firebase_phone', 'phone_otp'],
    default: 'phone_otp'
  },

  // OTP fields for custom authentication
  otp: {
    type: String,
    select: false
  },
  otpExpires: {
    type: Date,
    select: false
  }
}, {
  timestamps: true
});

// Add indexes for better performance
userSchema.index({ firebaseUid: 1 }, { sparse: true });
userSchema.index({ phone: 1 });

// Static method to find user by phone
userSchema.statics.findByPhone = function(phone) {
  return this.findOne({ phone });
};

// Static method to find by Firebase UID
userSchema.statics.findByFirebaseUid = function(firebaseUid) {
  return this.findOne({ firebaseUid });
};

// Method to check if user is phone verified
userSchema.methods.isPhoneVerified = function() {
  return this.isVerified;
};

// Remove sensitive fields from JSON output
userSchema.methods.toJSON = function() {
  const userObject = this.toObject();
  // Keep firebaseUid private
  delete userObject.firebaseUid;
  delete userObject.otp;
  delete userObject.otpExpires;
  return userObject;
};

module.exports = mongoose.model('User', userSchema);