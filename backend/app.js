const express = require('express');
const compression = require('compression');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const morgan = require('morgan');
const config = require('./config');
const ApiError = require('./lib/ApiError');
const errorHandler = require('./middleware/errorHandler');
const { generalLimiter } = require('./middleware/rateLimit');
const payments = require('./routes/payments');

/** Builds the API without opening a port or a database, so tests can use it directly. */
const createApp = () => {
  const app = express();

  // The web server forwards requests from the same machine; trust only that hop for client addresses.
  app.set('trust proxy', 'loopback');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(compression());
  app.use(cors({ origin: config.corsOrigins, credentials: true }));
  if (config.env === 'development') app.use(morgan('dev'));

  app.post('/api/payments/webhook', payments.webhook);

  app.use(express.json({ limit: '1mb' }));
  app.use('/uploads', express.static(config.uploads.dir, { maxAge: '7d' }));

  app.get('/health', (req, res) => {
    const database = mongoose.connection.readyState === 1;
    res.status(database ? 200 : 503).json({ status: database ? 'OK' : 'DATABASE_UNAVAILABLE', uptime: process.uptime() });
  });

  app.use('/api', generalLimiter());
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/events', require('./routes/events'));
  app.use('/api/tickets', require('./routes/tickets'));
  app.use('/api/categories', require('./routes/categories'));
  app.use('/api/payments', payments.router);
  app.use('/api/admin', require('./routes/admin'));

  app.use((req, res, next) => next(ApiError.notFound('Route')));
  app.use(errorHandler);
  return app;
};

module.exports = createApp;
