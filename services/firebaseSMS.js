const { admin } = require('../config/firebase');

/**
 * Send OTP via Firebase Admin SDK
 * Note: Firebase Admin SDK doesn't directly send SMS for phone auth
 * Phone authentication in Firebase requires client-side integration
 * This is a simulation for demo purposes
 */
const sendOTP = async (phoneNumber, otp) => {
  try {
    // Firebase Admin SDK doesn't have a direct SMS sending method
    // Phone authentication in Firebase works differently:
    // 1. Client requests phone auth with Firebase SDK
    // 2. Firebase sends SMS to the phone
    // 3. Client receives verification code
    // 4. Client sends verification code to your backend
    
    // For demo purposes, we'll simulate the SMS sending
    console.log(`📱 [FIREBASE SMS SIMULATION]`);
    console.log(`   To: ${phoneNumber}`);
    console.log(`   Message: Your OTP is: ${otp}`);
    console.log(`   Valid for: 5 minutes`);
    console.log(`   From: Firebase Auth`);
    
    // In a real implementation, you would:
    // 1. Use Firebase Admin SDK to create a custom token
    // 2. Send the custom token to the client
    // 3. Client uses Firebase SDK to sign in with phone
    // 4. Firebase handles the SMS sending
    
    return {
      success: true,
      messageId: `firebase_${Date.now()}`,
      message: 'OTP sent via Firebase (simulated)'
    };
    
  } catch (error) {
    console.error('Firebase SMS error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Create a custom token for phone authentication
 * This is the proper way to handle Firebase phone auth from backend
 */
const createPhoneAuthToken = async (phoneNumber) => {
  try {
    if (!admin.apps.length) {
      throw new Error('Firebase Admin SDK not initialized');
    }

    // Create a custom token for the phone number
    const customToken = await admin.auth().createCustomToken(phoneNumber, {
      phone: phoneNumber,
      authMethod: 'phone'
    });

    return {
      success: true,
      customToken,
      message: 'Custom token created for phone authentication'
    };
  } catch (error) {
    console.error('Firebase custom token error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Verify a phone number with Firebase Admin SDK
 */
const verifyPhoneNumber = async (phoneNumber) => {
  try {
    if (!admin.apps.length) {
      throw new Error('Firebase Admin SDK not initialized');
    }

    // Check if the phone number is valid format
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phoneNumber)) {
      throw new Error('Invalid phone number format');
    }

    return {
      success: true,
      phoneNumber,
      message: 'Phone number format is valid'
    };
  } catch (error) {
    console.error('Firebase phone verification error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

module.exports = {
  sendOTP,
  createPhoneAuthToken,
  verifyPhoneNumber
};
