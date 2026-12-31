const { Router } = require('express');
const { body } = require('express-validator');
const { asyncHandler, created, ok } = require('../lib/http');
const { authenticate, requireOrganizer } = require('../middleware/auth');
const validate = require('../middleware/validate');
const tickets = require('../services/tickets');
const { email, idParam, name, phone } = require('./validators');

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req, res) => ok(res, await tickets.listTickets(req.user, req.query))));

// Looks a ticket up at the door, by QR code or by ticket number.
router.get('/code/:code', requireOrganizer, asyncHandler(async (req, res) =>
  ok(res, { ticket: await tickets.findByCode(req.params.code, req.user) })));

router.get('/:id', validate([idParam()]), asyncHandler(async (req, res) =>
  ok(res, { ticket: await tickets.getOwnTicket(req.params.id, req.user) })));

router.post(
  '/purchase',
  validate([
    body('eventId').isMongoId().withMessage('Choose an event'),
    body('ticketTypeId').isMongoId().withMessage('Choose a ticket type'),
    body('quantity').isInt({ min: 1, max: 100 }).withMessage('Choose at least one ticket').toInt(),
    name('attendeeInfo.firstName', 'First name'),
    name('attendeeInfo.lastName', 'Last name'),
    email('attendeeInfo.email'),
    phone('attendeeInfo.phone')
  ]),
  asyncHandler(async (req, res) =>
    created(res, { ticket: await tickets.purchase(req.body, req.user, req.headers['user-agent']) }))
);

router.post('/:id/cancel', validate([idParam()]), asyncHandler(async (req, res) => {
  const ticket = await tickets.cancel(req.params.id, req.user);
  ok(res, { ticket }, ticket.status === 'refunded' ? 'Ticket refunded' : 'Ticket cancelled');
}));

router.post('/check-in', requireOrganizer, validate([body('code').isString().trim().notEmpty().withMessage('Enter a ticket code')]),
  asyncHandler(async (req, res) => {
    const ticket = await tickets.findByCode(req.body.code, req.user);
    await tickets.checkIn(ticket, req.user);
    ok(res, { ticket: await tickets.findByCode(req.body.code, req.user) }, 'Checked in');
  }));

module.exports = router;
