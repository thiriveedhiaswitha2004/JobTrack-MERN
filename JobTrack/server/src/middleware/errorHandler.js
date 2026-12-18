const mongoose = require('mongoose');
const { ZodError } = require('zod');
const config = require('../config/env');
const AppError = require('../utils/AppError');

const notFound = (req, res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/** Translate any thrown error into { status, message, errors? }. */
function normalizeError(err) {
  if (err instanceof AppError) {
    return { status: err.statusCode, message: err.message, errors: err.errors };
  }
  if (err instanceof ZodError) {
    // One message per field (the first rule that failed): a password like "1" breaks
    // several rules at once, and the form only has room to show one.
    const seen = new Set();
    const errors = [];
    err.issues.forEach((i) => {
      const field = i.path.join('.') || 'body';
      if (seen.has(field)) return;
      seen.add(field);
      errors.push({ field, message: i.message });
    });
    return { status: 400, message: 'Validation failed', errors };
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return { status: 400, message: 'Validation failed', errors };
  }
  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, message: `Invalid value for ${err.path}` };
  }
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    return {
      status: 409,
      message: `${field.charAt(0).toUpperCase()}${field.slice(1)} is already in use`,
      errors: [{ field, message: 'Already in use' }],
    };
  }
  if (err && err.name === 'TokenExpiredError') {
    return { status: 401, message: 'Session expired, please log in again' };
  }
  if (err && err.name === 'JsonWebTokenError') {
    return { status: 401, message: 'Invalid authentication token' };
  }
  if (err && err.type === 'entity.parse.failed') {
    return { status: 400, message: 'Malformed JSON body' };
  }
  if (err && err.type === 'entity.too.large') {
    return { status: 413, message: 'Request body too large' };
  }
  return { status: 500, message: 'Something went wrong' };
}

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const { status, message, errors } = normalizeError(err);

  if (status >= 500 && config.env !== 'test') {
    console.error(err); // eslint-disable-line no-console
  }

  const body = { message };
  if (errors) body.errors = errors;
  if (status >= 500 && config.env === 'development') body.stack = err.stack;
  res.status(status).json(body);
};

module.exports = { notFound, errorHandler, normalizeError };
