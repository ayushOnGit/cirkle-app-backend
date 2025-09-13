const express = require('express');
const Event = require('../models/Event');
const { authenticateToken, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/events
// @desc    Get all events with filtering and pagination
// @access  Public
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      type,
      category,
      city,
      search,
      minPrice,
      maxPrice,
      startDate,
      endDate,
      sortBy = 'dateTime.startDate',
      sortOrder = 'asc'
    } = req.query;

    // Build filter object
    const filter = {
      status: 'published',
      isActive: true,
      'dateTime.startDate': { $gte: new Date() } // Only future events
    };

    if (type) filter.type = type;
    if (category) filter.category = category;
    if (city) filter['venue.city'] = new RegExp(city, 'i');
    if (minPrice || maxPrice) {
      filter['pricing.basePrice'] = {};
      if (minPrice) filter['pricing.basePrice'].$gte = Number(minPrice);
      if (maxPrice) filter['pricing.basePrice'].$lte = Number(maxPrice);
    }
    if (startDate) filter['dateTime.startDate'].$gte = new Date(startDate);
    if (endDate) filter['dateTime.startDate'].$lte = new Date(endDate);
    if (search) {
      filter.$text = { $search: search };
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Calculate pagination
    const skip = (Number(page) - 1) * Number(limit);

    // Execute query
    const events = await Event.find(filter)
      .populate('organizer', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(Number(limit))
      .lean();

    // Get total count for pagination
    const total = await Event.countDocuments(filter);

    // Transform events data
    const transformedEvents = events.map(event => ({
      id: event._id,
      title: event.title,
      subtitle: event.subtitle,
      description: event.description,
      type: event.type,
      category: event.category,
      venue: {
        name: event.venue.name,
        city: event.venue.city,
        state: event.venue.state
      },
      date: event.dateTime.startDate,
      time: event.dateTime.startDate,
      price: event.pricing.basePrice,
      currency: event.pricing.currency,
      image: event.images.find(img => img.isPrimary)?.url || event.images[0]?.url,
      images: event.images,
      artists: event.artists,
      tags: event.tags,
      capacity: {
        total: event.capacity.total,
        available: event.capacity.available,
        sold: event.capacity.total - event.capacity.available
      },
      rating: 4.5, // Default rating, can be calculated from reviews
      interested: Math.floor(Math.random() * 1000) + 100, // Mock data
      isAvailable: event.capacity.available > 0,
      organizer: event.organizer
    }));

    res.json({
      success: true,
      data: {
        events: transformedEvents,
        pagination: {
          currentPage: Number(page),
          totalPages: Math.ceil(total / Number(limit)),
          totalEvents: total,
          hasNext: Number(page) < Math.ceil(total / Number(limit)),
          hasPrev: Number(page) > 1
        }
      }
    });
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch events',
      error: error.message
    });
  }
});

// @route   GET /api/events/:id
// @desc    Get single event by ID
// @access  Public
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const event = await Event.findOne({
      _id: req.params.id,
      status: 'published',
      isActive: true
    }).populate('organizer', 'name email phone');

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Transform event data
    const transformedEvent = {
      id: event._id,
      title: event.title,
      subtitle: event.subtitle,
      description: event.description,
      type: event.type,
      category: event.category,
      venue: event.venue,
      dateTime: event.dateTime,
      pricing: event.pricing,
      images: event.images,
      artists: event.artists,
      tags: event.tags,
      capacity: {
        total: event.capacity.total,
        available: event.capacity.available,
        sold: event.capacity.total - event.capacity.available
      },
      requirements: event.requirements,
      highlights: event.highlights,
      terms: event.terms,
      languages: event.languages,
      itinerary: event.itinerary,
      rating: 4.5, // Default rating
      interested: Math.floor(Math.random() * 1000) + 100, // Mock data
      isAvailable: event.isAvailable(),
      organizer: event.organizer,
      createdAt: event.createdAt,
      updatedAt: event.updatedAt
    };

    res.json({
      success: true,
      data: {
        event: transformedEvent
      }
    });
  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch event',
      error: error.message
    });
  }
});

// @route   GET /api/events/categories
// @desc    Get all event categories
// @access  Public
router.get('/categories', async (req, res) => {
  try {
    const categories = await Event.distinct('category');
    
    const categoryData = categories.map(category => ({
      name: category,
      icon: getCategoryIcon(category),
      count: 0 // Can be calculated with aggregation
    }));

    res.json({
      success: true,
      data: {
        categories: categoryData
      }
    });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch categories',
      error: error.message
    });
  }
});

// @route   GET /api/events/cities
// @desc    Get all cities where events are happening
// @access  Public
router.get('/cities', async (req, res) => {
  try {
    const cities = await Event.distinct('venue.city');
    
    const cityData = cities.map(city => ({
      name: city,
      count: 0 // Can be calculated with aggregation
    }));

    res.json({
      success: true,
      data: {
        cities: cityData
      }
    });
  } catch (error) {
    console.error('Get cities error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch cities',
      error: error.message
    });
  }
});

// Helper function to get category icon
function getCategoryIcon(category) {
  const icons = {
    'Music': '🎵',
    'Comedy': '😂',
    'Sports': '⚽',
    'Technology': '💻',
    'Art': '🎨',
    'Food': '🍕',
    'Education': '📚',
    'Entertainment': '🎭'
  };
  return icons[category] || '🎪';
}

module.exports = router;
