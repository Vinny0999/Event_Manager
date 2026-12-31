const { Router } = require('express');
const { asyncHandler, created, ok } = require('../lib/http');
const { optionalAuth, requireOrganizer } = require('../middleware/auth');
const { discardUploadsOnError, eventImages, parseJsonFields } = require('../middleware/upload');
const validate = require('../middleware/validate');
const events = require('../services/events');
const { eventQueryRules, eventRules, idParam } = require('./validators');

const router = Router();
const readForm = [
  eventImages,
  parseJsonFields('venue', 'dateTime', 'ticketTypes', 'tags', 'features', 'socialMedia', 'settings')
];

router.get('/', validate(eventQueryRules), asyncHandler(async (req, res) => ok(res, await events.listEvents(req.query))));

router.get('/cities', asyncHandler(async (req, res) => ok(res, { cities: await events.listCities() })));

// Registered before /:id, which would otherwise swallow it.
router.get('/mine', requireOrganizer, asyncHandler(async (req, res) =>
  ok(res, await events.listOwnEvents(req.user, req.query))));

router.get('/:id', validate([idParam()]), optionalAuth, asyncHandler(async (req, res) =>
  ok(res, { event: await events.getEvent(req.params.id, req.user) })));

router.get('/:id/attendees', requireOrganizer, validate([idParam()]), asyncHandler(async (req, res) =>
  ok(res, { attendees: await events.listAttendees(req.params.id, req.user) })));

router.post('/', requireOrganizer, readForm, validate(eventRules()), asyncHandler(async (req, res) =>
  created(res, { event: await events.createEvent(req.body, req.files, req.user) }, 'Event created')));

router.put('/:id', requireOrganizer, validate([idParam()]), readForm, validate(eventRules({ partial: true })),
  asyncHandler(async (req, res) =>
    ok(res, { event: await events.updateEvent(req.params.id, req.body, req.files, req.user) }, 'Event updated')));

router.delete('/:id', requireOrganizer, validate([idParam()]), asyncHandler(async (req, res) => {
  await events.deleteEvent(req.params.id, req.user);
  ok(res, null, 'Event deleted');
}));

router.use(discardUploadsOnError);

module.exports = router;
