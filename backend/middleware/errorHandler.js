const ApiError = require('../lib/ApiError');

/** Translates library errors into client-safe ApiErrors. Anything unknown stays a 500. */
const normalize = (err) => {
  if (err instanceof ApiError) return err;

  if (err.name === 'CastError') return ApiError.notFound();
  if (err.name === 'ValidationError') {
    return ApiError.badRequest(Object.values(err.errors).map((e) => e.message).join(', '));
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || { value: 1 })[0];
    return ApiError.conflict(`That ${field} is already in use`);
  }
  if (err.name === 'TokenExpiredError') return ApiError.unauthorized('Token expired');
  if (err.name === 'JsonWebTokenError') return ApiError.unauthorized('Invalid token');
  if (err.name === 'MulterError') {
    return ApiError.badRequest(
      err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be smaller than 5 MB' : 'Too many files uploaded'
    );
  }
  if (typeof err.type === 'string' && err.type.startsWith('Stripe')) {
    return new ApiError(402, err.type === 'StripeCardError' ? err.message : 'The payment could not be processed');
  }
  // body-parser and friends mark client mistakes with a 4xx status.
  if (err.expose && err.status >= 400 && err.status < 500) return new ApiError(err.status, err.message);

  return new ApiError(500, 'Something went wrong. Please try again.');
};

// Express recognises error middleware by its four arguments.
// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, next) => {
  const error = normalize(err);
  if (error.statusCode >= 500) console.error(`${req.method} ${req.originalUrl}`, err);

  res.status(error.statusCode).json({
    success: false,
    message: error.message,
    ...(error.errors && { errors: error.errors })
  });
};
