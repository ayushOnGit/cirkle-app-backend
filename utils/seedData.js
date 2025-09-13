const mongoose = require('mongoose');
const User = require('../models/User');
const Event = require('../models/Event');
require('dotenv').config();

const seedData = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/raze-events');
    console.log('Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Event.deleteMany({});
    console.log('Cleared existing data');

    // Create sample users
    const users = await User.create([
      {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '9876543210',
        password: 'password123',
        role: 'admin',
        isVerified: true
      },
      {
        name: 'Jane Smith',
        email: 'jane@example.com',
        phone: '9876543211',
        password: 'password123',
        role: 'organizer',
        isVerified: true
      },
      {
        name: 'Samay Raina',
        email: 'samay@example.com',
        phone: '9876543212',
        password: 'password123',
        role: 'organizer',
        isVerified: true
      }
    ]);
    console.log('Created users');

    // Create sample events
    const events = await Event.create([
      {
        title: 'SAMAY RAINA',
        subtitle: 'Stand-up Comedy | Open Mic | Theater',
        description: 'Join Samay Raina for an evening of hilarious stand-up comedy that will leave you in splits. Known for his witty observations and relatable humor, Samay brings his unique perspective on life, relationships, and everything in between.',
        type: 'STAND-UP',
        category: 'Comedy',
        venue: {
          name: 'Bangalore Comedy Club',
          address: '123 MG Road',
          city: 'Bangalore',
          state: 'Karnataka',
          pincode: '560001'
        },
        dateTime: {
          startDate: new Date('2025-03-22T20:00:00'),
          endDate: new Date('2025-03-22T22:30:00')
        },
        pricing: {
          basePrice: 399,
          currency: 'INR',
          tiers: [
            { name: 'Standard', price: 399, description: 'General seating', available: 100 },
            { name: 'Premium', price: 599, description: 'Front row seating', available: 50 }
          ]
        },
        images: [
          { url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&h=500&q=80', isPrimary: true }
        ],
        artists: [
          { name: 'Samay Raina', image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&h=500&q=80' }
        ],
        tags: ['Comedy', 'Stand-up', 'Entertainment'],
        capacity: { total: 150, available: 150 },
        organizer: users[2]._id,
        status: 'published',
        highlights: ['Intimate venue', 'Meet & greet', 'Merchandise available'],
        terms: ['No refunds within 24 hours', 'Age restriction: 16+', 'Valid ID required'],
        languages: ['Hindi', 'English'],
        itinerary: 'Doors open at 7:30 PM | Show starts at 8:00 PM | Intermission at 9:15 PM | Show ends at 10:30 PM'
      },
      {
        title: 'ZAKIR KHAN',
        subtitle: 'Music Festival | Live Performance | Food',
        description: 'Experience the magic of Zakir Khan\'s music in this spectacular festival setting. Featuring live performances, food stalls, and an amazing atmosphere.',
        type: 'FESTIVAL',
        category: 'Music',
        venue: {
          name: 'Mumbai Arena',
          address: '456 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400001'
        },
        dateTime: {
          startDate: new Date('2025-03-30T18:00:00'),
          endDate: new Date('2025-03-30T23:00:00')
        },
        pricing: {
          basePrice: 1500,
          currency: 'INR',
          tiers: [
            { name: 'General', price: 1500, description: 'General admission', available: 200 },
            { name: 'VIP', price: 3000, description: 'VIP access with food', available: 50 }
          ]
        },
        images: [
          { url: 'https://m.media-amazon.com/images/S/pv-target-images/344ceeb650782215379688296cbace66710f125167e7ea40e59fdbcd7840646e.jpg', isPrimary: true }
        ],
        artists: [
          { name: 'Zakir Khan', image: 'https://m.media-amazon.com/images/S/pv-target-images/344ceeb650782215379688296cbace66710f125167e7ea40e59fdbcd7840646e.jpg' }
        ],
        tags: ['Music', 'Festival', 'Live Performance'],
        capacity: { total: 250, available: 250 },
        organizer: users[1]._id,
        status: 'published',
        highlights: ['Food stalls', 'Merchandise', 'Photo booths'],
        terms: ['No outside food', 'Age restriction: 18+', 'Valid ID required'],
        languages: ['Hindi', 'English', 'Urdu'],
        itinerary: 'Gates open at 5:00 PM | Food stalls open at 5:30 PM | Opening act at 6:30 PM | Main performance at 8:00 PM'
      },
      {
        title: 'BISWA KALYAN',
        subtitle: 'Comedy Concert | Live Performance | Entertainment',
        description: 'Witness Biswa Kalyan\'s comedic genius in this exclusive concert. Known for his sharp wit and observational humor.',
        type: 'CONCERT',
        category: 'Comedy',
        venue: {
          name: 'Delhi Stadium',
          address: '789 Connaught Place',
          city: 'Delhi',
          state: 'NCR',
          pincode: '110001'
        },
        dateTime: {
          startDate: new Date('2025-04-05T19:30:00'),
          endDate: new Date('2025-04-05T22:00:00')
        },
        pricing: {
          basePrice: 799,
          currency: 'INR',
          tiers: [
            { name: 'Standard', price: 799, description: 'General seating', available: 150 },
            { name: 'Premium', price: 1299, description: 'VIP seating', available: 30 }
          ]
        },
        images: [
          { url: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS4X7JmNIStNVAizJl8HHdjoorZsKdp0lPqaA&s', isPrimary: true }
        ],
        artists: [
          { name: 'Biswa Kalyan', image: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS4X7JmNIStNVAizJl8HHdjoorZsKdp0lPqaA&s' }
        ],
        tags: ['Comedy', 'Concert', 'Entertainment'],
        capacity: { total: 180, available: 180 },
        organizer: users[1]._id,
        status: 'published',
        highlights: ['Interactive comedy', 'Live music', 'VIP packages'],
        terms: ['No recording allowed', 'Age restriction: 16+', 'Valid ID required'],
        languages: ['Hindi', 'English', 'Bengali'],
        itinerary: 'Doors open at 6:30 PM | Pre-show entertainment at 7:00 PM | Main show at 7:30 PM | Meet & greet at 9:30 PM'
      }
    ]);
    console.log('Created events');

    console.log('✅ Seed data created successfully!');
    console.log(`Created ${users.length} users and ${events.length} events`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding data:', error);
    process.exit(1);
  }
};

// Run seed function
seedData();
