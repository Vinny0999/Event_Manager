/** An error whose message is safe to show to the client. */
class ApiError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
  }

  static badRequest(message, errors) { return new ApiError(400, message, errors); }
  static unauthorized(message = 'Authentication required') { return new ApiError(401, message); }
  static forbidden(message = 'Access denied') { return new ApiError(403, message); }
  static notFound(what = 'Resource') { return new ApiError(404, `${what} not found`); }
  static conflict(message) { return new ApiError(409, message); }
}

module.exports = ApiError;
