const { Router } = require('express');
const { body } = require('express-validator');
const ApiError = require('../lib/ApiError');
const { asyncHandler, ok } = require('../lib/http');
const { pick } = require('../lib/text');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const accounts = require('../services/accounts');
const { idParam, name, newPassword, phone } = require('./validators');

const router = Router();
router.use(authenticate);

router.get('/profile', (req, res) => ok(res, { user: req.user }));

router.put(
  '/profile',
  validate([name('firstName', 'First name').optional(), name('lastName', 'Last name').optional(), phone()]),
  asyncHandler(async (req, res) => {
    req.user.set(pick(req.body, ['firstName', 'lastName', 'preferences', 'address', 'dateOfBirth']));
    // An empty phone number clears it; the model would reject '' as malformed.
    if (req.body.phone !== undefined) req.user.phone = req.body.phone || undefined;
    await req.user.save();
    ok(res, { user: req.user }, 'Profile updated');
  })
);

router.get('/stats', asyncHandler(async (req, res) => {
  const [totals] = await Ticket.aggregate([
    { $match: { user: req.user._id, status: { $in: ['confirmed', 'used'] } } },
    {
      $group: {
        _id: null,
        tickets: { $sum: '$quantity' },
        attended: { $sum: { $cond: [{ $eq: ['$status', 'used'] }, 1, 0] } },
        spent: { $sum: '$totalAmount' }
      }
    }
  ]);
  const { tickets = 0, attended = 0, spent = 0 } = totals || {};
  ok(res, { stats: { tickets, attended, spent, saved: req.user.favorites.length } });
}));

router.get('/favorites', asyncHandler(async (req, res) => {
  const events = await Event.find({ _id: { $in: req.user.favorites }, status: { $ne: 'draft' }, visibility: { $ne: 'private' } })
    .populate('category', 'name slug icon color')
    .populate('organizer', 'firstName lastName avatar')
    .sort({ 'dateTime.start': 1 });
  ok(res, { events });
}));

const setFavorite = (saved) => asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (saved && !(await Event.exists({ _id: id }))) throw ApiError.notFound('Event');

  const operator = saved ? '$addToSet' : '$pull';
  const result = await User.updateOne(
    { _id: req.user._id, favorites: saved ? { $ne: id } : id },
    { [operator]: { favorites: id } }
  );
  if (result.modifiedCount) await Event.updateOne({ _id: id }, { $inc: { 'analytics.favorites': saved ? 1 : -1 } });

  const { favorites } = await User.findById(req.user._id).select('favorites');
  ok(res, { favorites });
});
router.put('/favorites/:id', validate([idParam()]), setFavorite(true));
router.delete('/favorites/:id', validate([idParam()]), setFavorite(false));

router.post(
  '/change-password',
  validate([
    body('currentPassword').isString().notEmpty().withMessage('Enter your current password'),
    newPassword('newPassword')
  ]),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword: next } = req.body;
    ok(res, await accounts.changePassword(req.user._id, currentPassword, next), 'Password changed');
  })
);

router.delete('/account', asyncHandler(async (req, res) => {
  if (req.user.role === 'admin') throw ApiError.badRequest('Administrators cannot deactivate their own account');
  req.user.isActive = false;
  await req.user.save();
  ok(res, null, 'Account deactivated');
}));

module.exports = router;
