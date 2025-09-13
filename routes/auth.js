// routes/phoneAuth.js - Final Clean Version
const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { authenticateToken } = require('../middleware/auth');
const { admin } = require('../config/firebase');
const axios = require('axios');

const router = express.Router();

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

// @route   POST /api/auth/phone/send-firebase-otp-direct
// @desc    Send OTP directly using Firebase REST API
// @access  Public
router.post('/send-firebase-otp-direct', async (req, res) => {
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
        message: 'Invalid phone number format. Please include country code (e.g., +917291019063)'
      });
    }

    console.log(`📱 Sending Firebase OTP to: ${phone}`);

    const firebaseApiKey = process.env.FIREBASE_API_KEY;
    
    if (!firebaseApiKey) {
      return res.status(500).json({
        success: false,
        message: 'Firebase API key not configured. Please add FIREBASE_API_KEY to your .env file'
      });
    }

    try {
      // Firebase REST API for sending verification code
      const response = await axios.post(
        `https://identitytoolkit.googleapis.com/v1/accounts:sendVerificationCode?key=${firebaseApiKey}`,
        {
          phoneNumber: phone,
          recaptchaToken: "" // Empty for testing, add real reCAPTCHA in production
        },
        {
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      const sessionInfo = response.data.sessionInfo;

      console.log(`✅ Firebase OTP sent to ${phone}`);

      res.json({
        success: true,
        message: 'OTP sent successfully via Firebase',
        data: {
          sessionInfo: sessionInfo,
          phone: phone,
          expiresIn: 300
        }
      });

    } catch (firebaseError) {
      console.error('Firebase REST API error:', firebaseError.response?.data || firebaseError.message);
      
      return res.status(500).json({
        success: false,
        message: 'Failed to send OTP via Firebase',
        error: firebaseError.response?.data?.error?.message || firebaseError.message
      });
    }

  } catch (error) {
    console.error('❌ Send Firebase OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send Firebase OTP',
      error: error.message
    });
  }
});

// @route   POST /api/auth/phone/verify-firebase-otp-direct
// @desc    Verify OTP sent via Firebase REST API
// @access  Public
router.post('/verify-firebase-otp-direct', async (req, res) => {
  try {
    const { sessionInfo, code, phone } = req.body;

    if (!sessionInfo || !code || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Session info, verification code, and phone number are required'
      });
    }

    console.log(`🔐 Verifying Firebase OTP for: ${phone}`);

    const firebaseApiKey = process.env.FIREBASE_API_KEY;

    try {
      // Verify the code with Firebase REST API
      const response = await axios.post(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPhoneNumber?key=${firebaseApiKey}`,
        {
          sessionInfo: sessionInfo,
          code: code
        },
        {
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      const { idToken, localId } = response.data;

      // Create or update user in your database
      let user = await User.findOne({
        $or: [
          { firebaseUid: localId },
          { phone: phone }
        ]
      });

      if (!user) {
        user = new User({
          name: `User_${phone.slice(-4)}`,
          phone: phone,
          isVerified: true,
          firebaseUid: localId,
          authMethod: 'firebase_phone'
        });
        await user.save();
        
        console.log(`✅ New Firebase user created: ${phone}`);
      } else {
        user.firebaseUid = localId;
        user.isVerified = true;
        user.authMethod = 'firebase_phone';
        await user.save();
        
        console.log(`✅ Firebase user updated: ${phone}`);
      }

      // Check if account is active
      if (!user.isActive) {
        return res.status(401).json({
          success: false,
          message: 'Account is deactivated. Please contact support.'
        });
      }

      // Generate your JWT token
      const token = generateToken(user._id);

      res.json({
        success: true,
        message: 'Firebase OTP verification successful',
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
      console.error('Firebase verification error:', firebaseError.response?.data || firebaseError.message);
      
      return res.status(400).json({
        success: false,
        message: 'Invalid verification code or session expired',
        error: firebaseError.response?.data?.error?.message || firebaseError.message
      });
    }

  } catch (error) {
    console.error('❌ Verify Firebase OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Firebase OTP verification failed',
      error: error.message
    });
  }
});

// @route   POST /api/auth/phone/verify-firebase-token
// @desc    Verify Firebase ID token (for mobile app integration)
// @access  Public
router.post('/verify-firebase-token', async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Firebase ID token is required'
      });
    }

    console.log(`🔐 Verifying Firebase ID token`);

    // Verify the Firebase ID token
    let decodedToken;
    try {
      decodedToken = await admin.auth().verifyIdToken(idToken);
    } catch (error) {
      console.error('Firebase token verification failed:', error);
      return res.status(401).json({
        success: false,
        message: 'Invalid Firebase token'
      });
    }

    const phoneNumber = decodedToken.phone_number;
    const firebaseUid = decodedToken.uid;

    if (!phoneNumber) {
      return res.status(400).json({
        success: false,
        message: 'Phone number not found in Firebase token'
      });
    }

    console.log(`✅ Firebase token verified for: ${phoneNumber}`);

    // Find existing user or create new one
    let user = await User.findOne({
      $or: [
        { firebaseUid: firebaseUid },
        { phone: phoneNumber }
      ]
    });

    if (!user) {
      // Create new user
      user = new User({
        name: `User_${phoneNumber.slice(-4)}`,
        phone: phoneNumber,
        isVerified: true,
        firebaseUid: firebaseUid,
        authMethod: 'firebase_phone'
      });
      await user.save();
      
      console.log(`✅ New Firebase user created: ${phoneNumber}`);
    } else {
      // Update existing user
      user.firebaseUid = firebaseUid;
      user.isVerified = true;
      user.authMethod = 'firebase_phone';
      await user.save();
      
      console.log(`✅ Firebase user updated: ${phoneNumber}`);
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated. Please contact support.'
      });
    }

    // Generate JWT token for your API
    const token = generateToken(user._id);

    res.json({
      success: true,
      message: 'Firebase phone verification successful',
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
    console.error('❌ Verify Firebase token error:', error);
    res.status(500).json({
      success: false,
      message: 'Firebase token verification failed',
      error: error.message
    });
  }
});

// @route   GET /api/auth/phone/me
// @desc    Get current user profile
// @access  Private
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          isVerified: user.isVerified,
          wallet: user.wallet,
          role: user.role,
          authMethod: user.authMethod
        }
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get profile',
      error: error.message
    });
  }
});

// @route   PUT /api/auth/phone/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { name, dateOfBirth, preferences, email } = req.body;
    const user = req.user;

    const updateData = {};
    if (name) updateData.name = name;
    if (email) updateData.email = email;
    if (dateOfBirth) updateData.dateOfBirth = new Date(dateOfBirth);
    if (preferences) updateData.preferences = { ...user.preferences, ...preferences };

    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      updateData,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: {
          id: updatedUser._id,
          name: updatedUser.name,
          email: updatedUser.email,
          phone: updatedUser.phone,
          isVerified: updatedUser.isVerified,
          wallet: updatedUser.wallet,
          role: updatedUser.role
        }
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile',
      error: error.message
    });
  }
});

// @route   POST /api/auth/phone/refresh
// @desc    Refresh JWT token
// @access  Private
router.post('/refresh', authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    const token = generateToken(user._id);

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: { token }
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to refresh token',
      error: error.message
    });
  }
});

// @route   POST /api/auth/phone/logout
// @desc    Logout user
// @access  Private
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    // In production, you'd add the token to a blacklist
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to logout',
      error: error.message
    });
  }
});

// @route   DELETE /api/auth/phone/account
// @desc    Deactivate user account
// @access  Private
router.delete('/account', authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    
    user.isActive = false;
    await user.save();

    res.json({
      success: true,
      message: 'Account deactivated successfully'
    });
  } catch (error) {
    console.error('Deactivate account error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to deactivate account',
      error: error.message
    });
  }
});

module.exports = router;