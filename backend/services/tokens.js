const jwt = require('jsonwebtoken');
const config = require('../config');
const ApiError = require('../lib/ApiError');
const User = require('../models/User');

const sign = (user, type, expiresIn) =>
  jwt.sign({ userId: user._id, type, version: user.tokenVersion || 0 }, config.jwt.secret, { expiresIn });

const issueTokens = (user) => ({
  token: sign(user, 'access', config.jwt.accessTtl),
  refreshToken: sign(user, 'refresh', config.jwt.refreshTtl)
});

/** Resolves a token to an active user, or throws a 401. */
const userFromToken = async (token, type) => {
  const payload = jwt.verify(token, config.jwt.secret);
  if (payload.type !== type) throw ApiError.unauthorized('Invalid token');

  const user = await User.findById(payload.userId);
  if (!user || !user.isActive || (user.tokenVersion || 0) !== payload.version) {
    throw ApiError.unauthorized('Your session has ended. Please sign in again.');
  }
  return user;
};

module.exports = { issueTokens, userFromToken };
