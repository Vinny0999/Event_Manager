/** Forwards rejected promises to the error handler, so routes need no try/catch. */
const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

const ok = (res, data, message, status = 200) =>
  res.status(status).json({ success: true, ...(message && { message }), ...(data && { data }) });

const created = (res, data, message) => ok(res, data, message, 201);

/** Reads ?page and ?limit, clamped to sane values. */
const readPage = (query, defaultLimit = 20) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

const pagination = ({ page, limit }, total) => {
  const totalPages = Math.ceil(total / limit);
  return { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 };
};

module.exports = { asyncHandler, ok, created, readPage, pagination };
