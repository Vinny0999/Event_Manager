const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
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

// @route   POST /api/payments/create-payment-intent
// @desc    Create payment intent for ticket purchase
// @access  Private
router.post('/create-payment-intent', [
  body('ticketId').isMongoId().withMessage('Valid ticket ID is required')
], handleValidationErrors, async (req, res) => {
  try {
    const { ticketId } = req.body;

    // Find the ticket
    const ticket = await Ticket.findById(ticketId).populate('event', 'title');
    
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Check ownership
    if (ticket.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if ticket is in pending status
    if (ticket.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Ticket is not available for payment'
      });
    }

    // Create payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(ticket.totalAmount * 100), // Convert to cents
      currency: 'usd',
      metadata: {
        ticketId: ticket._id.toString(),
        userId: req.user._id.toString(),
        eventId: ticket.event._id.toString(),
        eventTitle: ticket.event.title
      },
      description: `Ticket for ${ticket.event.title}`,
      receipt_email: req.user.email
    });

    // Update ticket with payment intent ID
    ticket.paymentDetails.paymentId = paymentIntent.id;
    await ticket.save();

    res.json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id
      }
    });
  } catch (error) {
    console.error('Create payment intent error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   POST /api/payments/confirm-payment
// @desc    Confirm payment and update ticket status
// @access  Private
router.post('/confirm-payment', [
  body('paymentIntentId').notEmpty().withMessage('Payment intent ID is required')
], handleValidationErrors, async (req, res) => {
  try {
    const { paymentIntentId } = req.body;

    // Retrieve payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (paymentIntent.status !== 'succeeded') {
      return res.status(400).json({
        success: false,
        message: 'Payment not completed'
      });
    }

    // Find the ticket
    const ticket = await Ticket.findOne({ 
      'paymentDetails.paymentId': paymentIntentId 
    }).populate('event', 'title');

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Check ownership
    if (ticket.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Update ticket status
    ticket.status = 'confirmed';
    ticket.paymentDetails.paymentStatus = 'completed';
    ticket.paymentDetails.paymentMethod = paymentIntent.payment_method_types[0];
    ticket.paymentDetails.transactionId = paymentIntent.charges.data[0]?.id;
    ticket.paymentDetails.paidAt = new Date();

    await ticket.save();

    res.json({
      success: true,
      message: 'Payment confirmed successfully',
      data: { ticket }
    });
  } catch (error) {
    console.error('Confirm payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   POST /api/payments/refund
// @desc    Process refund for ticket
// @access  Private
router.post('/refund', [
  body('ticketId').isMongoId().withMessage('Valid ticket ID is required'),
  body('reason').optional().trim().isLength({ max: 500 }).withMessage('Reason cannot exceed 500 characters')
], handleValidationErrors, async (req, res) => {
  try {
    const { ticketId, reason = 'Customer request' } = req.body;

    // Find the ticket
    const ticket = await Ticket.findById(ticketId).populate('event');

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found'
      });
    }

    // Check ownership or organizer/admin access
    const isOwner = ticket.user.toString() === req.user._id.toString();
    const isOrganizer = ticket.event.organizer.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isOrganizer && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if ticket can be refunded
    if (!ticket.canBeRefunded) {
      return res.status(400).json({
        success: false,
        message: 'Ticket cannot be refunded'
      });
    }

    // Process refund through Stripe
    const refund = await stripe.refunds.create({
      payment_intent: ticket.paymentDetails.paymentId,
      amount: Math.round(ticket.totalAmount * 100), // Full refund in cents
      reason: 'requested_by_customer',
      metadata: {
        ticketId: ticket._id.toString(),
        reason: reason
      }
    });

    // Update ticket with refund information
    await ticket.processRefund(ticket.totalAmount, reason, refund.id);

    // Update sold count
    const event = await Event.findById(ticket.event._id);
    const ticketTypeIndex = event.ticketTypes.findIndex(
      type => type.name === ticket.ticketType.name
    );
    
    if (ticketTypeIndex !== -1) {
      await Event.findByIdAndUpdate(ticket.event._id, {
        $inc: { [`ticketTypes.${ticketTypeIndex}.sold`]: -ticket.quantity }
      });
    }

    res.json({
      success: true,
      message: 'Refund processed successfully',
      data: {
        refundId: refund.id,
        refundAmount: ticket.totalAmount
      }
    });
  } catch (error) {
    console.error('Refund error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   POST /api/payments/webhook
// @desc    Handle Stripe webhooks
// @access  Public (but verified)
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object;
        
        // Update ticket status
        const ticket = await Ticket.findOne({
          'paymentDetails.paymentId': paymentIntent.id
        });

        if (ticket && ticket.status === 'pending') {
          ticket.status = 'confirmed';
          ticket.paymentDetails.paymentStatus = 'completed';
          ticket.paymentDetails.paidAt = new Date();
          await ticket.save();
        }
        break;

      case 'payment_intent.payment_failed':
        const failedPayment = event.data.object;
        
        // Update ticket status
        const failedTicket = await Ticket.findOne({
          'paymentDetails.paymentId': failedPayment.id
        });

        if (failedTicket) {
          failedTicket.paymentDetails.paymentStatus = 'failed';
          await failedTicket.save();
        }
        break;

      case 'charge.dispute.created':
        // Handle dispute creation
        console.log('Dispute created:', event.data.object);
        break;

      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
});

// @route   GET /api/payments/history
// @desc    Get user's payment history
// @access  Private
router.get('/history', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const tickets = await Ticket.find({ 
      user: req.user._id,
      'paymentDetails.paymentStatus': { $in: ['completed', 'refunded'] }
    })
      .populate('event', 'title dateTime venue')
      .sort({ 'paymentDetails.paidAt': -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('ticketNumber ticketType totalAmount paymentDetails status refund createdAt');

    const total = await Ticket.countDocuments({ 
      user: req.user._id,
      'paymentDetails.paymentStatus': { $in: ['completed', 'refunded'] }
    });

    res.json({
      success: true,
      data: {
        payments: tickets,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalPayments: total
        }
      }
    });
  } catch (error) {
    console.error('Get payment history error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;