const express = require('express');
const { body, query, validationResult } = require('express-validator');
const Event = require('../models/Event');
const Category = require('../models/Category');
const { requireOrganizerOrAdmin, optionalAuth } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const router = express.Router();

// Validation middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/events/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'event-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Event validation rules
const eventValidation = [
  body('title')
    .trim()
    .isLength({ min: 3, max: 100 })
    .withMessage('Title must be between 3 and 100 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters'),
  body('category')
    .isMongoId()
    .withMessage('Valid category ID is required'),
  body('venue.name')
    .trim()
    .notEmpty()
    .withMessage('Venue name is required'),
  body('venue.address.city')
    .trim()
    .notEmpty()
    .withMessage('City is required'),
  body('venue.address.country')
    .trim()
    .notEmpty()
    .withMessage('Country is required'),
  body('dateTime.start')
    .isISO8601()
    .withMessage('Valid start date is required'),
  body('dateTime.end')
    .isISO8601()
    .withMessage('Valid end date is required'),
  body('ticketTypes')
    .isArray({ min: 1 })
    .withMessage('At least one ticket type is required'),
  body('ticketTypes.*.name')
    .trim()
    .notEmpty()
    .withMessage('Ticket type name is required'),
  body('ticketTypes.*.price')
    .isFloat({ min: 0 })
    .withMessage('Ticket price must be a positive number'),
  body('ticketTypes.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Ticket quantity must be at least 1')
];

// @route   GET /api/events
// @desc    Get all events with filtering and pagination
// @access  Public
router.get('/', optionalAuth, [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('category').optional().isMongoId().withMessage('Invalid category ID'),
  query('city').optional().trim(),
  query('startDate').optional().isISO8601().withMessage('Invalid start date'),
  query('endDate').optional().isISO8601().withMessage('Invalid end date'),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('Min price must be positive'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('Max price must be positive'),
  query('search').optional().trim(),
  query('status').optional().isIn(['draft', 'published', 'cancelled', 'completed']),
  query('sortBy').optional().isIn(['date', 'price', 'popularity', 'created']),
  query('sortOrder').optional().isIn(['asc', 'desc'])
], handleValidationErrors, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      category,
      city,
      startDate,
      endDate,
      minPrice,
      maxPrice,
      search,
      status = 'published',
      sortBy = 'date',
      sortOrder = 'asc'
    } = req.query;

    // Build filter object
    const filter = { status };

    // Only show public events unless user is authenticated
    if (!req.user) {
      filter.visibility = 'public';
    }

    if (category) filter.category = category;
    if (city) filter['venue.address.city'] = new RegExp(city, 'i');

    // Date filtering
    if (startDate || endDate) {
      filter['dateTime.start'] = {};
      if (startDate) filter['dateTime.start'].$gte = new Date(startDate);
      if (endDate) filter['dateTime.start'].$lte = new Date(endDate);
    }

    // Text search
    if (search) {
      filter.$text = { $search: search };
    }

    // Build aggregation pipeline for price filtering
    const pipeline = [
      { $match: filter },
      {
        $addFields: {
          minPrice: { $min: '$ticketTypes.price' },
          maxPrice: { $max: '$ticketTypes.price' }
        }
      }
    ];

    // Price filtering
    if (minPrice || maxPrice) {
      const priceFilter = {};
      if (minPrice) priceFilter.minPrice = { $gte: parseFloat(minPrice) };
      if (maxPrice) priceFilter.maxPrice = { $lte: parseFloat(maxPrice) };
      pipeline.push({ $match: priceFilter });
    }

    // Sorting
    const sortOptions = {};
    switch (sortBy) {
      case 'date':
        sortOptions['dateTime.start'] = sortOrder === 'desc' ? -1 : 1;
        break;
      case 'price':
        sortOptions.minPrice = sortOrder === 'desc' ? -1 : 1;
        break;
      case 'popularity':
        sortOptions['analytics.views'] = -1;
        break;
      case 'created':
        sortOptions.createdAt = sortOrder === 'desc' ? -1 : 1;
        break;
      default:
        sortOptions['dateTime.start'] = 1;
    }
    pipeline.push({ $sort: sortOptions });

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    pipeline.push({ $skip: skip });
    pipeline.push({ $limit: parseInt(limit) });

    // Populate references
    pipeline.push(
      {
        $lookup: {
          from: 'categories',
          localField: 'category',
          foreignField: '_id',
          as: 'category'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'organizer',
          foreignField: '_id',
          as: 'organizer',
          pipeline: [
            { $project: { firstName: 1, lastName: 1, email: 1, avatar: 1 } }
          ]
        }
      },
      {
        $unwind: '$category'
      },
      {
        $unwind: '$organizer'
      }
    );

    const events = await Event.aggregate(pipeline);

    // Get total count for pagination
    const totalPipeline = [
      { $match: filter },
      {
        $addFields: {
          minPrice: { $min: '$ticketTypes.price' },
          maxPrice: { $max: '$ticketTypes.price' }
        }
      }
    ];

    if (minPrice || maxPrice) {
      const priceFilter = {};
      if (minPrice) priceFilter.minPrice = { $gte: parseFloat(minPrice) };
      if (maxPrice) priceFilter.maxPrice = { $lte: parseFloat(maxPrice) };
      totalPipeline.push({ $match: priceFilter });
    }

    totalPipeline.push({ $count: 'total' });
    const totalResult = await Event.aggregate(totalPipeline);
    const total = totalResult[0]?.total || 0;

    res.json({
      success: true,
      data: {
        events,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalEvents: total,
          hasNext: parseInt(page) < Math.ceil(total / parseInt(limit)),
          hasPrev: parseInt(page) > 1
        }
      }
    });
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   GET /api/events/:id
// @desc    Get single event by ID
// @access  Public
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('category', 'name slug icon color')
      .populate('organizer', 'firstName lastName email avatar');

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check visibility permissions
    if (event.visibility === 'private' && (!req.user || req.user._id.toString() !== event.organizer._id.toString())) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Increment view count
    await Event.findByIdAndUpdate(req.params.id, { $inc: { 'analytics.views': 1 } });

    res.json({
      success: true,
      data: { event }
    });
  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   POST /api/events
// @desc    Create new event
// @access  Private (Organizer/Admin)
router.post('/', requireOrganizerOrAdmin, upload.array('images', 5), eventValidation, handleValidationErrors, async (req, res) => {
  try {
    const eventData = {
      ...req.body,
      organizer: req.user._id
    };

    // Parse JSON fields if they're strings
    if (typeof eventData.venue === 'string') {
      eventData.venue = JSON.parse(eventData.venue);
    }
    if (typeof eventData.dateTime === 'string') {
      eventData.dateTime = JSON.parse(eventData.dateTime);
    }
    if (typeof eventData.ticketTypes === 'string') {
      eventData.ticketTypes = JSON.parse(eventData.ticketTypes);
    }

    // Validate category exists
    const category = await Category.findById(eventData.category);
    if (!category) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category'
      });
    }

    // Process uploaded images
    if (req.files && req.files.length > 0) {
      eventData.images = req.files.map((file, index) => ({
        url: `/uploads/events/${file.filename}`,
        alt: `${eventData.title} image ${index + 1}`,
        isPrimary: index === 0
      }));
    }

    const event = new Event(eventData);
    await event.save();

    await event.populate('category', 'name slug icon color');
    await event.populate('organizer', 'firstName lastName email avatar');

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: { event }
    });
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   PUT /api/events/:id
// @desc    Update event
// @access  Private (Owner/Admin)
router.put('/:id', requireOrganizerOrAdmin, upload.array('images', 5), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check ownership (admin can edit any event)
    if (req.user.role !== 'admin' && event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const updateData = { ...req.body };

    // Parse JSON fields if they're strings
    if (typeof updateData.venue === 'string') {
      updateData.venue = JSON.parse(updateData.venue);
    }
    if (typeof updateData.dateTime === 'string') {
      updateData.dateTime = JSON.parse(updateData.dateTime);
    }
    if (typeof updateData.ticketTypes === 'string') {
      updateData.ticketTypes = JSON.parse(updateData.ticketTypes);
    }

    // Process new uploaded images
    if (req.files && req.files.length > 0) {
      const newImages = req.files.map((file, index) => ({
        url: `/uploads/events/${file.filename}`,
        alt: `${updateData.title || event.title} image ${index + 1}`,
        isPrimary: index === 0 && (!event.images || event.images.length === 0)
      }));
      
      updateData.images = [...(event.images || []), ...newImages];
    }

    const updatedEvent = await Event.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    )
      .populate('category', 'name slug icon color')
      .populate('organizer', 'firstName lastName email avatar');

    res.json({
      success: true,
      message: 'Event updated successfully',
      data: { event: updatedEvent }
    });
  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   DELETE /api/events/:id
// @desc    Delete event
// @access  Private (Owner/Admin)
router.delete('/:id', requireOrganizerOrAdmin, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check ownership (admin can delete any event)
    if (req.user.role !== 'admin' && event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    await Event.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Event deleted successfully'
    });
  } catch (error) {
    console.error('Delete event error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   GET /api/events/organizer/:organizerId
// @desc    Get events by organizer
// @access  Public
router.get('/organizer/:organizerId', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const events = await Event.find({ 
      organizer: req.params.organizerId,
      status: 'published',
      visibility: 'public'
    })
      .populate('category', 'name slug icon color')
      .sort({ 'dateTime.start': 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Event.countDocuments({ 
      organizer: req.params.organizerId,
      status: 'published',
      visibility: 'public'
    });

    res.json({
      success: true,
      data: {
        events,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalEvents: total
        }
      }
    });
  } catch (error) {
    console.error('Get organizer events error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;