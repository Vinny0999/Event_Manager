const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const config = require('../config');
const ApiError = require('../lib/ApiError');

const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp' };
const eventDir = path.join(config.uploads.dir, 'events');
fs.mkdirSync(eventDir, { recursive: true });

const eventImages = multer({
  storage: multer.diskStorage({
    destination: eventDir,
    // The extension comes from the checked type, never from the client's file name.
    filename: (req, file, cb) => cb(null, `event-${crypto.randomUUID()}${EXTENSIONS[file.mimetype]}`)
  }),
  limits: { fileSize: config.uploads.maxFileSize },
  fileFilter: (req, file, cb) =>
    EXTENSIONS[file.mimetype] ? cb(null, true) : cb(ApiError.badRequest('Images must be JPEG, PNG, GIF or WebP'))
}).array('images', 5);

/** Multipart forms carry nested values as JSON strings; turn them back into objects before validation. */
const parseJsonFields = (...fields) => (req, res, next) => {
  for (const field of fields) {
    if (typeof req.body?.[field] !== 'string') continue;
    try {
      req.body[field] = JSON.parse(req.body[field]);
    } catch {
      return next(ApiError.badRequest(`${field} is not valid JSON`));
    }
  }
  next();
};

const removeFiles = (files = []) =>
  Promise.all(files.map((file) => fs.promises.unlink(file.path).catch(() => {})));

/** Deletes files that were stored for a request that then failed. */
const discardUploadsOnError = (err, req, res, next) => removeFiles(req.files).then(() => next(err));

module.exports = { eventImages, parseJsonFields, discardUploadsOnError };
