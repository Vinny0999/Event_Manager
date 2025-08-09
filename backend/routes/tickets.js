const express = require('express');
const { body, validationResult } = require('express-validator');
const Ticket = require('../models/Ticket');
const Event = require('../models/Event');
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

// @route   GET /api/tickets
// @desc    Get user's tickets
// @access  Private
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const filter = { user: req.user._id };
    if (status) filter.status = status;

    const tickets = await Ticket.find(filter)
      .populate('event', 'title dateTime venue images status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Ticket.countDocuments(filter);

    res.json({
      success: true,
      data: {
        tickets,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalTickets: total
        }
      }
    });
  } catch (error) {
    console.error('Get tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   GET /api/tickets/:id
// @desc    Get single ticket
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('event', 'title description dateTime venue organizer images')
      .populate('user', 'firstName lastName email');

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Check ownership or admin access
    if (ticket.user._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: { ticket }
    });
  } catch (error) {
    console.error('Get ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   POST /api/tickets/purchase
// @desc    Purchase tickets
// @access  Private
router.post('/purchase', [
  body('eventId').isMongoId().withMessage('Valid event ID is required'),
  body('ticketTypeIndex').isInt({ min: 0 }).withMessage('Valid ticket type index is required'),
  body('quantity').isInt({ min: 1, max: 10 }).withMessage('Quantity must be between 1 and 10'),
  body('attendeeInfo.firstName').trim().notEmpty().withMessage('Attendee first name is required'),
  body('attendeeInfo.lastName').trim().notEmpty().withMessage('Attendee last name is required'),
  body('attendeeInfo.email').isEmail().withMessage('Valid attendee email is required')
], handleValidationErrors, async (req, res) => {
  try {
    const { eventId, ticketTypeIndex, quantity, attendeeInfo } = req.body;

    // Find the event
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check if event is published and not cancelled
    if (event.status !== 'published') {
      return res.status(400).json({
        success: false,
        message: 'Event is not available for ticket purchase'
      });
    }

    // Check if event has started
    if (event.dateTime.start <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot purchase tickets for events that have already started'
      });
    }

    // Validate ticket type
    if (ticketTypeIndex >= event.ticketTypes.length) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket type'
      });
    }

    const ticketType = event.ticketTypes[ticketTypeIndex];

    // Check if ticket type is active
    if (!ticketType.isActive) {
      return res.status(400).json({
        success: false,
        message: 'This ticket type is not available'
      });
    }

    // Check availability
    const availableTickets = ticketType.quantity - ticketType.sold;
    if (quantity > availableTickets) {
      return res.status(400).json({
        success: false,
        message: `Only ${availableTickets} tickets available`
      });
    }

    // Check max per user limit
    if (quantity > ticketType.maxPerUser) {
      return res.status(400).json({
        success: false,
        message: `Maximum ${ticketType.maxPerUser} tickets per user`
      });
    }

    // Check if user already has tickets for this event (enforce maxPerUser across all purchases)
    const existingTickets = await Ticket.countDocuments({
      user: req.user._id,
      event: eventId,
      status: { $in: ['confirmed', 'pending'] }
    });

    if (existingTickets + quantity > ticketType.maxPerUser) {
      return res.status(400).json({
        success: false,
        message: `You can only purchase ${ticketType.maxPerUser} tickets total for this event`
      });
    }

    // Calculate total amount
    const totalAmount = ticketType.price * quantity;

    // Create ticket record
    const ticket = new Ticket({
      event: eventId,
      user: req.user._id,
      ticketType: {
        name: ticketType.name,
        price: ticketType.price
      },
      quantity,
      totalAmount,
      attendeeInfo,
      metadata: {
        source: req.headers['user-agent']?.includes('Mobile') ? 'mobile' : 'web',
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip
      }
    });

    await ticket.save();

    // Update sold count (this should be done atomically in production)
    await Event.findOneAndUpdate(
      { _id: eventId, [`ticketTypes.${ticketTypeIndex}.sold`]: { $lt: ticketType.quantity } },
      { $inc: { [`ticketTypes.${ticketTypeIndex}.sold`]: quantity } }
    );

    await ticket.populate('event', 'title dateTime venue');

    res.status(201).json({
      success: true,
      message: 'Ticket purchase initiated',
      data: { ticket }
    });
  } catch (error) {
    console.error('Purchase ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   POST /api/tickets/:id/cancel
// @desc    Cancel ticket
// @access  Private
router.post('/:id/cancel', async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Check ownership
    if (ticket.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if ticket can be cancelled
    if (!['pending', 'confirmed'].includes(ticket.status)) {
      return res.status(400).json({
        success: false,
        message: 'Ticket cannot be cancelled'
      });
    }

    // Check if event allows cancellation (you might want to add time limits)
    const event = await Event.findById(ticket.event);
    if (event.dateTime.start <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel tickets for events that have already started'
      });
    }

    ticket.status = 'cancelled';
    await ticket.save();

    // Update sold count
    const ticketTypeIndex = event.ticketTypes.findIndex(
      type => type.name === ticket.ticketType.name
    );
    
    if (ticketTypeIndex !== -1) {
      await Event.findByIdAndUpdate(ticket.event, {
        $inc: { [`ticketTypes.${ticketTypeIndex}.sold`]: -ticket.quantity }
      });
    }

    res.json({
      success: true,
      message: 'Ticket cancelled successfully'
    });
  } catch (error) {
    console.error('Cancel ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   POST /api/tickets/:id/checkin
// @desc    Check in ticket (for organizers)
// @access  Private
router.post('/:id/checkin', async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id).populate('event');

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Check if user is organizer of the event or admin
    if (ticket.event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    await ticket.checkIn(req.user._id);

    res.json({
      success: true,
      message: 'Ticket checked in successfully'
    });
  } catch (error) {
    console.error('Check in ticket error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Internal server error'
    });
  }
});

// @route   GET /api/tickets/qr/:qrCode
// @desc    Verify ticket by QR code
// @access  Private
router.get('/qr/:qrCode', async (req, res) => {
  try {
    const ticket = await Ticket.findOne({ qrCode: req.params.qrCode })
      .populate('event', 'title dateTime venue organizer')
      .populate('user', 'firstName lastName email');

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Invalid QR code'
      });
    }

    // Check if user is organizer of the event or admin
    if (ticket.event.organizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: { ticket }
    });
  } catch (error) {
    console.error('QR verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;