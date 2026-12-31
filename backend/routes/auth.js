const { Router } = require('express');
const { body } = require('express-validator');
const { asyncHandler, created, ok } = require('../lib/http');
const { pick } = require('../lib/text');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const validate = require('../middleware/validate');
const accounts = require('../services/accounts');
const { email, name, newPassword, phone } = require('./validators');

const router = Router();
const limiter = authLimiter();

router.post(
  '/register',
  limiter,
  validate([
    name('firstName', 'First name'), name('lastName', 'Last name'), email(), newPassword(), phone(),
    body('role').optional().isIn(['user', 'organizer']).withMessage('Choose attendee or organizer')
  ]),
  asyncHandler(async (req, res) => {
    const details = pick(req.body, ['firstName', 'lastName', 'email', 'password', 'role']);
    if (req.body.phone) details.phone = req.body.phone;
    created(res, await accounts.register(details), 'Account created');
  })
);

router.post(
  '/login',
  limiter,
  validate([email(), body('password').isString().notEmpty().withMessage('Enter your password')]),
  asyncHandler(async (req, res) => ok(res, await accounts.login(req.body), 'Signed in'))
);

router.post(
  '/refresh-token',
  validate([body('refreshToken').isString().notEmpty().withMessage('A refresh token is required')]),
  asyncHandler(async (req, res) => ok(res, await accounts.refresh(req.body.refreshToken)))
);

router.post(
  '/forgot-password',
  limiter,
  validate([email()]),
  asyncHandler(async (req, res) => {
    await accounts.requestPasswordReset(req.body.email);
    // The same answer either way, so nobody can use this to look up who has an account.
    ok(res, null, 'If that email has an account, a reset link is on its way');
  })
);

router.post(
  '/reset-password',
  limiter,
  validate([body('token').isString().notEmpty().withMessage('The reset link is incomplete'), newPassword()]),
  asyncHandler(async (req, res) => {
    await accounts.resetPassword(req.body.token, req.body.password);
    ok(res, null, 'Password updated');
  })
);

router.post(
  '/verify-email',
  validate([body('token').isString().notEmpty().withMessage('The verification link is incomplete')]),
  asyncHandler(async (req, res) => {
    await accounts.verifyEmail(req.body.token);
    ok(res, null, 'Email verified');
  })
);

router.post(
  '/resend-verification',
  authenticate,
  limiter,
  asyncHandler(async (req, res) => {
    if (!req.user.isVerified) await accounts.sendVerification(req.user);
    ok(res, null, 'Verification email sent');
  })
);

module.exports = router;
