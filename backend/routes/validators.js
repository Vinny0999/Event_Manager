const { body, param, query } = require('express-validator');

const idParam = (name = 'id') => param(name).isMongoId().withMessage('Not found');

const name = (field, label) =>
  body(field).trim().isLength({ min: 1, max: 50 }).withMessage(`${label} must be between 1 and 50 characters`);

// Lowercases the address but keeps it otherwise as typed, so receipts go exactly where the person asked.
const email = (field = 'email') =>
  body(field).trim().isEmail().withMessage('Enter a valid email address').toLowerCase();

const newPassword = (field = 'password') =>
  body(field)
    .isString().withMessage('Enter a password')
    .isLength({ min: 8, max: 72 }).withMessage('Use between 8 and 72 characters for the password')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('The password needs an uppercase letter, a lowercase letter and a number');

const phone = (field = 'phone') =>
  body(field).optional({ values: 'falsy' }).trim().matches(/^\+?[\d\s().-]{6,20}$/)
    .withMessage('Enter a valid phone number');

/** Rules for an event. `partial` makes every field optional, for updates. */
const eventRules = ({ partial = false } = {}) => {
  const field = (path) => (partial ? body(path).optional() : body(path));
  // Inside an object that was sent, its required parts stay required even for updates.
  const nested = (parent, path) => body(`${parent}.${path}`).if(body(parent).exists());

  return [
    field('title').isString().trim().isLength({ min: 3, max: 100 }).withMessage('The title must be 3 to 100 characters'),
    field('description').isString().trim().isLength({ min: 10, max: 2000 })
      .withMessage('The description must be 10 to 2000 characters'),
    body('shortDescription').optional().isString().trim().isLength({ max: 200 })
      .withMessage('The summary must be 200 characters or fewer'),
    field('category').isMongoId().withMessage('Choose a category'),
    field('venue').isObject().withMessage('Add a venue'),
    nested('venue', 'name').trim().notEmpty().withMessage('Add the venue name'),
    nested('venue', 'address.city').trim().notEmpty().withMessage('Add the city'),
    nested('venue', 'address.country').trim().notEmpty().withMessage('Add the country'),
    field('dateTime').isObject().withMessage('Add the date and time'),
    nested('dateTime', 'start').isISO8601().withMessage('Add a valid start time'),
    nested('dateTime', 'end').isISO8601().withMessage('Add a valid end time')
      .custom((end, { req }) => new Date(end) > new Date(req.body.dateTime.start))
      .withMessage('The event must end after it starts'),
    field('ticketTypes').isArray({ min: 1, max: 20 }).withMessage('Add at least one ticket type'),
    body('ticketTypes.*.name').trim().notEmpty().withMessage('Give every ticket type a name'),
    body('ticketTypes.*.price').isFloat({ min: 0, max: 100000 }).withMessage('Ticket prices cannot be negative').toFloat(),
    body('ticketTypes.*.quantity').isInt({ min: 1, max: 1000000 }).withMessage('Offer at least one of each ticket').toInt(),
    body('ticketTypes.*.maxPerUser').optional().isInt({ min: 1, max: 100 })
      .withMessage('The limit per person must be at least 1').toInt(),
    body('status').optional().isIn(['draft', 'published', 'cancelled', 'completed']).withMessage('Unknown status'),
    body('visibility').optional().isIn(['public', 'private', 'unlisted']).withMessage('Unknown visibility')
  ];
};

const eventQueryRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive number'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query(['category', 'organizer']).optional().isMongoId().withMessage('Unknown filter'),
  query(['search', 'city']).optional().isString().trim().isLength({ max: 100 }).withMessage('That search is too long'),
  query(['startDate', 'endDate']).optional().isISO8601().withMessage('Use a valid date'),
  query(['minPrice', 'maxPrice']).optional().isFloat({ min: 0 }).withMessage('Prices cannot be negative'),
  query('when').optional().isIn(['upcoming', 'past', 'all']).withMessage('Unknown period'),
  query('sortBy').optional().isIn(['date', 'price', 'title', 'popularity', 'created']).withMessage('Unknown sort order'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Unknown sort direction')
];

module.exports = { idParam, name, email, newPassword, phone, eventRules, eventQueryRules };
