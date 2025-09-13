const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const { initializeFirebase } = require('./config/firebase');

// Load environment variables
dotenv.config();

// Initialize Firebase Admin SDK
initializeFirebase();

const app = express();

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:8081', process.env.FRONTEND_URL],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://cirklelivetickets_db_user:ske2m#YR.S*Etgy@cluster0.dhkl91p.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('✅ MongoDB connected successfully'))
.catch(err => console.error('❌ MongoDB connection error:', err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/auth/phone', require('./routes/phoneAuth'));
app.use('/api/events', require('./routes/events'));
app.use('/api/users', require('./routes/users'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/payments', require('./routes/payments'));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Raze Events API is running',
    timestamp: new Date().toISOString()
  });
});

// Serve the Firebase OTP test page
app.get('/test', (req, res) => {
  res.sendFile(path.join(__dirname, 'firebase-otp-test.html'));
});

// Serve the simple OTP test page
app.get('/simple-test', (req, res) => {
  res.sendFile(path.join(__dirname, 'simple-otp-test.html'));
});

// Serve the fixed OTP test page
app.get('/fixed-test', (req, res) => {
  res.sendFile(path.join(__dirname, 'firebase-otp-fixed.html'));
});

// Serve the browser OTP test page
app.get('/browser-test', (req, res) => {
  res.sendFile(path.join(__dirname, 'browser-otp-test.html'));
});

// Serve the Firebase web config test page
app.get('/web-config-test', (req, res) => {
  res.sendFile(path.join(__dirname, 'firebase-web-config.html'));
});

// Serve the Firebase phone OTP test page
app.get('/phone-test', (req, res) => {
  res.sendFile(path.join(__dirname, 'firebase-phone-test.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📱 Frontend URL: ${process.env.FRONTEND_URL}`);
  console.log(`🗄️  Database: ${process.env.MONGODB_URI}`);
});
