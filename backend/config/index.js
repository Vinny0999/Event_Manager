const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const env = process.env.NODE_ENV || 'development';
const isProduction = env === 'production';

/** Treats the placeholder values shipped in .env.example as "not configured". */
const configured = (value) =>
  value && !/^(sk_test_your|pk_test_your|whsec_your|your-)/.test(value) ? value : undefined;

const int = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const jwtSecret = configured(process.env.JWT_SECRET);
if (!jwtSecret && isProduction) {
  throw new Error('JWT_SECRET must be set to a private value in production.');
}

const stripeKey = configured(process.env.STRIPE_SECRET_KEY);

module.exports = {
  env,
  isProduction,
  port: int(process.env.PORT, 3000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/event-management',

  jwt: {
    secret: jwtSecret || 'development-only-secret',
    accessTtl: process.env.JWT_EXPIRES_IN || '1h',
    refreshTtl: process.env.JWT_REFRESH_EXPIRES_IN || '30d'
  },

  // The slow hash is the point in real use, but only costs time in tests.
  bcryptRounds: env === 'test' ? 4 : 12,

  stripe: {
    secretKey: stripeKey,
    publishableKey: configured(process.env.STRIPE_PUBLISHABLE_KEY),
    webhookSecret: configured(process.env.STRIPE_WEBHOOK_SECRET)
  },
  // Without Stripe keys, paid tickets can only be "paid" outside production, and no card is involved.
  paymentMode: stripeKey ? 'stripe' : isProduction ? 'disabled' : 'demo',
  reservationMinutes: int(process.env.RESERVATION_MINUTES, 15),

  email: {
    host: process.env.EMAIL_HOST,
    port: int(process.env.EMAIL_PORT, 587),
    user: configured(process.env.EMAIL_USER),
    pass: configured(process.env.EMAIL_PASS)
  },

  uploads: {
    dir: path.resolve(__dirname, '..', process.env.UPLOAD_PATH || 'uploads'),
    maxFileSize: int(process.env.MAX_FILE_SIZE, 5 * 1024 * 1024)
  },

  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:4200',
  corsOrigins: [
    process.env.FRONTEND_URL || 'http://localhost:4200',
    process.env.MOBILE_URL || 'http://localhost:8100'
  ],

  rateLimit: {
    general: int(process.env.RATE_LIMIT_MAX, 1000),
    auth: int(process.env.AUTH_RATE_LIMIT_MAX, 20)
  }
};
