const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { initializeFirebase, createCustomToken, admin } = require('../config/firebase');
const { sendOTP, createPhoneAuthToken, verifyPhoneNumber } = require('../services/firebaseSMS');

const router = express.Router();

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

// @route   POST /api/auth/phone/send-otp
// @desc    Send OTP to phone number using Firebase Admin SDK
// @access  Public
router.post('/send-otp', async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    // Validate phone number format
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid phone number format. Please include country code (e.g., +1234567890)'
      });
    }

    // Initialize Firebase Admin SDK
    const firebaseApp = initializeFirebase();
    
    if (!firebaseApp) {
      return res.status(500).json({
        success: false,
        message: 'Firebase not configured. Please check your Firebase setup.'
      });
    }

    try {
      // Verify phone number format with Firebase
      const phoneVerification = await verifyPhoneNumber(phone);
      if (!phoneVerification.success) {
        return res.status(400).json({
          success: false,
          message: phoneVerification.error
        });
      }

      // Check if user exists
      let user = await User.findOne({ phone });
      
      if (!user) {
        // Create a temporary user record for phone authentication
        user = new User({
          name: `User_${phone.slice(-4)}`,
          phone: phone,
          isVerified: false
        });
        await user.save();
      }

      // Generate a 6-digit OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Store OTP in user record
      user.otp = otp;
      user.otpExpires = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
      await user.save();

      // Send OTP via Firebase (simulated)
      const smsResult = await sendOTP(phone, otp);
      
      if (!smsResult.success) {
        return res.status(500).json({
          success: false,
          message: 'Failed to send OTP',
          error: smsResult.error
        });
      }

      console.log(`✅ OTP sent successfully to ${phone}`);
      console.log(`📱 OTP: ${otp} (expires in 5 minutes)`);
      
      res.json({
        success: true,
        message: 'OTP sent successfully via Firebase',
        data: {
          phone: phone,
          // Return OTP in development for testing
          otp: process.env.NODE_ENV === 'development' ? otp : undefined,
          expiresIn: 300, // 5 minutes in seconds
          messageId: smsResult.messageId
        }
      });

    } catch (firebaseError) {
      console.error('Firebase error:', firebaseError);
      res.status(500).json({
        success: false,
        message: 'Failed to send OTP via Firebase',
        error: firebaseError.message
      });
    }

  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send OTP',
      error: error.message
    });
  }
});

// @route   POST /api/auth/phone/verify-otp
// @desc    Verify OTP and authenticate user
// @access  Public
router.post('/verify-otp', async (req, res) => {
  try {
    const { phone, otp } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Phone number and OTP are required'
      });
    }

    // Validate OTP format
    if (otp.length !== 6 || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP format. Please enter a 6-digit code.'
      });
    }

    // Find user by phone
    const user = await User.findOne({ phone });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Phone number not found. Please request OTP first.'
      });
    }

    // Check if OTP exists and is not expired
    if (!user.otp || !user.otpExpires) {
      return res.status(400).json({
        success: false,
        message: 'No OTP found. Please request a new OTP.'
      });
    }

    if (new Date() > user.otpExpires) {
      return res.status(400).json({
        success: false,
        message: 'OTP has expired. Please request a new OTP.'
      });
    }

    // Verify OTP
    if (user.otp !== otp) {
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP. Please check and try again.'
      });
    }

    // OTP is valid, clear it and verify user
    user.otp = undefined;
    user.otpExpires = undefined;
    user.isVerified = true;
    await user.save();

    // Generate JWT token
    const token = generateToken(user._id);

    res.json({
      success: true,
      message: 'Phone authentication successful',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          isVerified: user.isVerified,
          wallet: user.wallet,
          role: user.role
        },
        token
      }
    });

  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'OTP verification failed',
      error: error.message
    });
  }
});

// @route   POST /api/auth/phone/resend-otp
// @desc    Resend OTP to phone number
// @access  Public
router.post('/resend-otp', async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    // Find user by phone
    const user = await User.findOne({ phone });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Phone number not found. Please register first.'
      });
    }

    // Generate new OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    user.otp = otp;
    user.otpExpires = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
    await user.save();

    console.log(`[DEMO] New OTP for ${phone}: ${otp}`);

    res.json({
      success: true,
      message: 'OTP resent successfully',
      data: {
        phone: phone,
        otp: process.env.NODE_ENV === 'development' ? otp : undefined,
        expiresIn: 300
      }
    });

  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to resend OTP',
      error: error.message
    });
  }
});

// @route   POST /api/auth/phone/verify-firebase-token
// @desc    Verify Firebase ID token and create/update user
// @access  Public
router.post('/verify-firebase-token', async (req, res) => {
  try {
    const { idToken, phone } = req.body;

    if (!idToken || !phone) {
      return res.status(400).json({
        success: false,
        message: 'ID token and phone number are required'
      });
    }

    // Initialize Firebase Admin SDK
    const firebaseApp = initializeFirebase();
    
    if (!firebaseApp) {
      return res.status(500).json({
        success: false,
        message: 'Firebase not configured. Please check your Firebase setup.'
      });
    }

    try {
      // Verify the Firebase ID token
      const decodedToken = await admin.auth().verifyIdToken(idToken);
      
      // Check if the phone number matches
      if (decodedToken.phone_number !== phone) {
        return res.status(400).json({
          success: false,
          message: 'Phone number mismatch'
        });
      }

      // Find or create user
      let user = await User.findOne({ phone });
      
      if (!user) {
        // Create new user
        user = new User({
          name: `User_${phone.slice(-4)}`,
          phone: phone,
          isVerified: true
        });
        await user.save();
      } else {
        // Update existing user
        user.isVerified = true;
        await user.save();
      }

      // Generate JWT token
      const token = generateToken(user._id);

      res.json({
        success: true,
        message: 'Firebase authentication successful',
        data: {
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            isVerified: user.isVerified,
            wallet: user.wallet,
            role: user.role
          },
          token
        }
      });

    } catch (firebaseError) {
      console.error('Firebase token verification error:', firebaseError);
      res.status(401).json({
        success: false,
        message: 'Invalid Firebase token',
        error: firebaseError.message
      });
    }

  } catch (error) {
    console.error('Verify Firebase token error:', error);
    res.status(500).json({
      success: false,
      message: 'Token verification failed',
      error: error.message
    });
  }
});

module.exports = router;
