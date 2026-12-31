const ApiError = require('../lib/ApiError');
const { asyncHandler } = require('../lib/http');
const { userFromToken } = require('../services/tokens');

const bearer = (req) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  return scheme === 'Bearer' ? token : undefined;
};

/** Rejects the request unless it carries a valid access token. */
const authenticate = asyncHandler(async (req, res, next) => {
  const token = bearer(req);
  if (!token) throw ApiError.unauthorized();
  req.user = await userFromToken(token, 'access');
  next();
});

/** Attaches the user when there is one, and carries on either way. */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = bearer(req);
  if (token) req.user = await userFromToken(token, 'access').catch(() => undefined);
  next();
});

const requireRole = (...roles) => [
  authenticate,
  (req, res, next) => next(roles.includes(req.user.role) ? undefined : ApiError.forbidden())
];

module.exports = {
  authenticate,
  optionalAuth,
  requireRole,
  requireOrganizer: requireRole('organizer', 'admin'),
  requireAdmin: requireRole('admin')
};
