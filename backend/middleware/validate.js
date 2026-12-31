const { validationResult } = require('express-validator');
const ApiError = require('../lib/ApiError');

/** Runs express-validator chains and rejects with field-level messages. */
module.exports = (chains) => [
  ...chains,
  (req, res, next) => {
    const result = validationResult(req);
    if (result.isEmpty()) return next();

    const errors = result.array({ onlyFirstError: true }).map(({ path, msg }) => ({ field: path, message: msg }));
    next(ApiError.badRequest(errors[0].message, errors));
  }
];
