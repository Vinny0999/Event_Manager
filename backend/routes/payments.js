const express = require('express');
const { body } = require('express-validator');
const config = require('../config');
const ApiError = require('../lib/ApiError');
const { asyncHandler, ok, pagination, readPage } = require('../lib/http');
const { authenticate, requireOrganizer } = require('../middleware/auth');
const validate = require('../middleware/validate');
const Ticket = require('../models/Ticket');
const { isOwner } = require('../services/events');
const payments = require('../services/payments');
const tickets = require('../services/tickets');

const router = express.Router();
const ticketId = body('ticketId').isMongoId().withMessage('Choose a ticket');

router.get('/config', (req, res) =>
  ok(res, { mode: config.paymentMode, publishableKey: config.stripe.publishableKey || null }));

router.use(authenticate);

router.post('/create-payment-intent', validate([ticketId]), asyncHandler(async (req, res) =>
  ok(res, await payments.createIntent(req.body.ticketId, req.user))));

router.post(
  '/confirm-payment',
  validate([body('paymentIntentId').isString().notEmpty().withMessage('A payment is required')]),
  asyncHandler(async (req, res) =>
    ok(res, { ticket: await payments.confirmIntent(req.body.paymentIntentId, req.user) }, 'Payment confirmed'))
);

router.post('/demo-confirm', validate([ticketId]), asyncHandler(async (req, res) =>
  ok(res, { ticket: await payments.confirmDemo(req.body.ticketId, req.user) }, 'Demo payment confirmed')));

// Organizers can refund whenever they like. Attendees cancel through /tickets/:id/cancel, which checks the policy.
router.post(
  '/refund',
  requireOrganizer,
  validate([ticketId, body('reason').optional().isString().trim().isLength({ max: 500 }).withMessage('The reason is too long')]),
  asyncHandler(async (req, res) => {
    const ticket = await tickets.withEvent(Ticket.findById(req.body.ticketId));
    if (!ticket) throw ApiError.notFound('Ticket');
    if (!isOwner(ticket.event, req.user)) throw ApiError.forbidden();
    ok(res, { ticket: await tickets.refund(ticket, req.body.reason || 'Refunded by organizer') }, 'Ticket refunded');
  })
);

router.get('/history', asyncHandler(async (req, res) => {
  const page = readPage(req.query);
  const filter = { user: req.user._id, 'paymentDetails.paymentStatus': { $in: ['completed', 'refunded'] } };
  const [list, total] = await Promise.all([
    Ticket.find(filter)
      .populate('event', 'title dateTime venue')
      .select('ticketNumber ticketType quantity totalAmount paymentDetails status refund createdAt')
      .sort({ 'paymentDetails.paidAt': -1 }).skip(page.skip).limit(page.limit),
    Ticket.countDocuments(filter)
  ]);
  ok(res, { payments: list, pagination: pagination(page, total) });
}));

/** Mounted before the JSON parser, because Stripe signs the raw request body. */
const webhook = [
  express.raw({ type: 'application/json' }),
  asyncHandler(async (req, res) => {
    await payments.handleWebhook(req.body, req.headers['stripe-signature']);
    res.json({ received: true });
  })
];

module.exports = { router, webhook };
