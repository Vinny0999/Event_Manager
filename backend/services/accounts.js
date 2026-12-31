const crypto = require('crypto');
const config = require('../config');
const ApiError = require('../lib/ApiError');
const User = require('../models/User');
const { sendMail } = require('./mailer');
const { issueTokens, userFromToken } = require('./tokens');

const session = (user) => ({ user, ...issueTokens(user) });

const sendVerification = async (user) => {
  const token = crypto.randomBytes(32).toString('hex');
  user.verificationToken = User.hashToken(token);
  await user.save();
  await sendMail({
    to: user.email,
    subject: 'Verify your email',
    text: `Hi ${user.firstName}, confirm your email address:\n${config.frontendUrl}/auth/verify?token=${token}`
  });
};

const register = async (details) => {
  if (await User.exists({ email: details.email })) {
    throw ApiError.conflict('An account with this email already exists');
  }
  const user = await User.create(details);
  await sendVerification(user);
  return session(user);
};

const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Incorrect email or password');
  }
  // Checked after the password, so a stranger cannot learn which accounts exist.
  if (!user.isActive) throw ApiError.unauthorized('This account is deactivated');

  user.lastLogin = new Date();
  await user.save();
  return session(user);
};

const refresh = async (refreshToken) => session(await userFromToken(refreshToken, 'refresh'));

const requestPasswordReset = async (email) => {
  const user = await User.findOne({ email, isActive: true });
  if (!user) return;

  const token = user.generatePasswordResetToken();
  await user.save();
  await sendMail({
    to: user.email,
    subject: 'Reset your password',
    text: `Hi ${user.firstName}, choose a new password within 30 minutes:\n${config.frontendUrl}/auth/reset-password?token=${token}`
  });
};

const setPassword = async (user, password) => {
  user.password = password;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
};

const resetPassword = async (token, password) => {
  const user = await User.findOne({
    passwordResetToken: User.hashToken(token),
    passwordResetExpires: { $gt: new Date() }
  });
  if (!user) throw ApiError.badRequest('This reset link is invalid or has expired');
  await setPassword(user, password);
};

/** Signs out every other device, and returns a fresh session for this one. */
const changePassword = async (userId, currentPassword, newPassword) => {
  const user = await User.findById(userId).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.badRequest('Your current password is incorrect');
  }
  await setPassword(user, newPassword);
  return session(user);
};

const verifyEmail = async (token) => {
  const user = await User.findOneAndUpdate(
    { verificationToken: User.hashToken(token) },
    { $set: { isVerified: true }, $unset: { verificationToken: 1 } }
  );
  if (!user) throw ApiError.badRequest('This verification link is invalid or was already used');
};

module.exports = {
  register, login, refresh, requestPasswordReset, resetPassword, changePassword, verifyEmail, sendVerification
};
