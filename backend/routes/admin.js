const { Router } = require('express');
const { body } = require('express-validator');
const ApiError = require('../lib/ApiError');
const { asyncHandler, ok, pagination, readPage } = require('../lib/http');
const { contains, pick } = require('../lib/text');
const { requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const Category = require('../models/Category');
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { idParam } = require('./validators');

const router = Router();
router.use(requireAdmin);

const DAY = 24 * 60 * 60 * 1000;
const PERIODS = { '7d': 7, '30d': 30, '90d': 90 };
// A checked-in ticket is still a sold ticket.
const SOLD = { status: { $in: ['confirmed', 'used'] } };

router.get('/dashboard', asyncHandler(async (req, res) => {
  const [totalUsers, totalEvents, [sales], recentUsers, recentEvents, popularCategories] = await Promise.all([
    User.countDocuments({ isActive: true }),
    Event.countDocuments(),
    Ticket.aggregate([
      { $match: SOLD },
      { $group: { _id: null, tickets: { $sum: '$quantity' }, revenue: { $sum: '$totalAmount' } } }
    ]),
    User.find({ isActive: true }).sort({ createdAt: -1 }).limit(5).select('firstName lastName email role createdAt'),
    Event.find().sort({ createdAt: -1 }).limit(5)
      .populate('organizer', 'firstName lastName')
      .populate('category', 'name color icon')
      .select('title status dateTime organizer category createdAt'),
    Category.getPopularCategories(5)
  ]);

  ok(res, {
    stats: { totalUsers, totalEvents, totalTickets: sales?.tickets || 0, totalRevenue: sales?.revenue || 0 },
    recentUsers, recentEvents, popularCategories
  });
}));

router.get('/users', asyncHandler(async (req, res) => {
  const page = readPage(req.query);
  const filter = {};
  if (req.query.search) {
    const match = contains(req.query.search);
    filter.$or = [{ firstName: match }, { lastName: match }, { email: match }];
  }
  if (req.query.role) filter.role = String(req.query.role);
  if (req.query.status) filter.isActive = req.query.status === 'active';

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
    User.countDocuments(filter)
  ]);
  ok(res, { users, pagination: pagination(page, total) });
}));

router.put(
  '/users/:id',
  validate([
    idParam(),
    body('role').optional().isIn(['user', 'organizer', 'admin']).withMessage('Unknown role'),
    body('isActive').optional().isBoolean({ strict: true }).withMessage('Active must be true or false')
  ]),
  asyncHandler(async (req, res) => {
    // Otherwise the last administrator could lock everyone out.
    if (req.params.id === req.user.id) throw ApiError.badRequest('You cannot change your own role or status');
    const user = await User.findByIdAndUpdate(
      req.params.id, { $set: pick(req.body, ['role', 'isActive']) }, { returnDocument: 'after', runValidators: true }
    );
    if (!user) throw ApiError.notFound('User');
    ok(res, { user }, 'User updated');
  })
);

router.get('/events', asyncHandler(async (req, res) => {
  const page = readPage(req.query);
  const filter = {};
  if (req.query.search) filter.title = contains(req.query.search);
  if (req.query.status) filter.status = String(req.query.status);

  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate('organizer', 'firstName lastName email')
      .populate('category', 'name slug icon color')
      .sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
    Event.countDocuments(filter)
  ]);
  ok(res, { events, pagination: pagination(page, total) });
}));

router.put(
  '/events/:id/status',
  validate([
    idParam(),
    body('status').isIn(['draft', 'published', 'cancelled', 'completed']).withMessage('Unknown status')
  ]),
  asyncHandler(async (req, res) => {
    const event = await Event.findByIdAndUpdate(req.params.id, { status: req.body.status }, { returnDocument: 'after' })
      .populate('organizer', 'firstName lastName email')
      .populate('category', 'name slug icon color');
    if (!event) throw ApiError.notFound('Event');
    ok(res, { event }, 'Event updated');
  })
);

router.get('/tickets', asyncHandler(async (req, res) => {
  const page = readPage(req.query);
  const filter = {
    ...(req.query.status && { status: String(req.query.status) }),
    ...(req.query.eventId && { event: String(req.query.eventId) })
  };
  const [tickets, total] = await Promise.all([
    Ticket.find(filter).populate('user', 'firstName lastName email').populate('event', 'title dateTime')
      .sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
    Ticket.countDocuments(filter)
  ]);
  ok(res, { tickets, pagination: pagination(page, total) });
}));

router.get('/analytics', asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - (PERIODS[req.query.period] || 30) * DAY);
  const byDay = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
  const growth = (Model) => Model.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: byDay, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);

  const [userGrowth, eventGrowth, ticketSales, topEvents, categoryStats] = await Promise.all([
    growth(User),
    growth(Event),
    Ticket.aggregate([
      { $match: { ...SOLD, createdAt: { $gte: since } } },
      { $group: { _id: byDay, count: { $sum: '$quantity' }, revenue: { $sum: '$totalAmount' } } },
      { $sort: { _id: 1 } }
    ]),
    Ticket.aggregate([
      { $match: SOLD },
      { $group: { _id: '$event', ticketsSold: { $sum: '$quantity' }, revenue: { $sum: '$totalAmount' } } },
      { $sort: { ticketsSold: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'events', localField: '_id', foreignField: '_id', as: 'event' } },
      { $unwind: '$event' },
      { $project: { title: '$event.title', start: '$event.dateTime.start', ticketsSold: 1, revenue: 1 } }
    ]),
    Event.aggregate([
      { $group: { _id: '$category', eventCount: { $sum: 1 } } },
      { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
      { $unwind: '$category' },
      { $project: { name: '$category.name', eventCount: 1 } },
      { $sort: { eventCount: -1 } },
      { $limit: 10 }
    ])
  ]);
  ok(res, { userGrowth, eventGrowth, ticketSales, topEvents, categoryStats });
}));

module.exports = router;
