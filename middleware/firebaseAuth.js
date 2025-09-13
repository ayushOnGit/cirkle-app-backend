const { verifyFirebaseToken } = require('../config/firebase');
const User = require('../models/User');

// Firebase authentication middleware
const authenticateFirebase = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const idToken = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!idToken) {
      return res.status(401).json({
        success: false,
        message: 'Firebase ID token required'
      });
    }

    // Verify Firebase token
    const verification = await verifyFirebaseToken(idToken);
    
    if (!verification.success) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Firebase token',
        error: verification.error
      });
    }

    // Find or create user in database
    let user = await User.findOne({ 
      $or: [
        { email: verification.email },
        { phone: verification.phone }
      ]
    });

    if (!user) {
      // Create new user from Firebase data
      user = new User({
        name: verification.name || 'User',
        email: verification.email || '',
        phone: verification.phone || '',
        isVerified: verification.emailVerified || verification.phoneVerified,
        // Don't set password for Firebase users
        password: undefined
      });
      await user.save();
    } else {
      // Update user data from Firebase
      user.name = verification.name || user.name;
      user.isVerified = verification.emailVerified || verification.phoneVerified || user.isVerified;
      await user.save();
    }

    req.user = user;
    req.firebaseUser = verification.firebaseUser;
    next();
  } catch (error) {
    console.error('Firebase authentication error:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication failed'
    });
  }
};

// Optional Firebase authentication (doesn't fail if no token)
const optionalFirebaseAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const idToken = authHeader && authHeader.split(' ')[1];

    if (idToken) {
      const verification = await verifyFirebaseToken(idToken);
      
      if (verification.success) {
        let user = await User.findOne({ 
          $or: [
            { email: verification.email },
            { phone: verification.phone }
          ]
        });

        if (user) {
          req.user = user;
          req.firebaseUser = verification.firebaseUser;
        }
      }
    }
    
    next();
  } catch (error) {
    // Continue without authentication
    next();
  }
};

module.exports = {
  authenticateFirebase,
  optionalFirebaseAuth
};
