const rateLimit = require('express-rate-limit');
const config = require('../config');

const build = (limit, message, options) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.env === 'test',
    message: { success: false, message },
    ...options
  });

module.exports = {
  generalLimiter: () => build(config.rateLimit.general, 'Too many requests. Please try again in a few minutes.'),
  // Only failures count, so signing in normally never locks anyone out.
  authLimiter: () =>
    build(config.rateLimit.auth, 'Too many attempts. Please wait 15 minutes and try again.', {
      skipSuccessfulRequests: true
    })
};
