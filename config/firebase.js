const admin = require('firebase-admin');
const path = require('path');

// Initialize Firebase Admin SDK
const initializeFirebase = () => {
  try {
    // Check if Firebase is already initialized
    if (admin.apps.length > 0) {
      return admin.app();
    }

    // Check if Firebase is configured
    if (!process.env.FIREBASE_PROJECT_ID) {
      console.log('⚠️  Firebase not configured. Running without Firebase authentication.');
      console.log('   To enable Firebase:');
      console.log('   1. Set FIREBASE_PROJECT_ID in .env');
      console.log('   2. Add Firebase service account credentials');
      return null;
    }

    // For development, you can use a service account key file
    // For production, use environment variables or Google Cloud credentials
    const serviceAccountPath = path.join(__dirname, '../secrets/firebase-service-account.json');
    
    let serviceAccount;
    try {
      // Try to load service account from file
      serviceAccount = require(serviceAccountPath);
      console.log('📁 Using Firebase service account file');
    } catch (error) {
      console.log('📝 Using Firebase environment variables...');
      
      // Use environment variables for service account
      serviceAccount = {
        type: "service_account",
        project_id: process.env.FIREBASE_PROJECT_ID,
        private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
        private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        client_email: process.env.FIREBASE_CLIENT_EMAIL,
        client_id: process.env.FIREBASE_CLIENT_ID,
        auth_uri: "https://accounts.google.com/o/oauth2/auth",
        token_uri: "https://oauth2.googleapis.com/token",
        auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
        client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL}`
      };
    }

    // Validate required fields
    if (!serviceAccount.project_id) {
      throw new Error('Firebase project_id is required');
    }

    // Initialize Firebase Admin
    const app = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: serviceAccount.project_id,
    });

    console.log('✅ Firebase Admin SDK initialized successfully');
    return app;
  } catch (error) {
    console.error('❌ Firebase Admin SDK initialization failed:', error.message);
    console.log('   The server will continue without Firebase authentication.');
    console.log('   Regular JWT authentication will still work.');
    return null;
  }
};

// Verify Firebase ID token
const verifyFirebaseToken = async (idToken) => {
  try {
    if (!admin.apps.length) {
      return {
        success: false,
        error: 'Firebase not initialized'
      };
    }

    const decodedToken = await admin.auth().verifyIdToken(idToken);
    return {
      success: true,
      uid: decodedToken.uid,
      email: decodedToken.email,
      phone: decodedToken.phone_number,
      name: decodedToken.name,
      emailVerified: decodedToken.email_verified,
      phoneVerified: decodedToken.phone_number ? true : false,
      firebaseUser: decodedToken
    };
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Get Firebase user by UID
const getFirebaseUser = async (uid) => {
  try {
    const userRecord = await admin.auth().getUser(uid);
    return {
      success: true,
      user: userRecord
    };
  } catch (error) {
    console.error('Failed to get Firebase user:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Create custom token for user
const createCustomToken = async (uid, additionalClaims = {}) => {
  try {
    const customToken = await admin.auth().createCustomToken(uid, additionalClaims);
    return {
      success: true,
      customToken
    };
  } catch (error) {
    console.error('Failed to create custom token:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

module.exports = {
  initializeFirebase,
  verifyFirebaseToken,
  getFirebaseUser,
  createCustomToken,
  admin
};
