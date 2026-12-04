import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ERROR_CODES } from '../constants/errors.js';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, ERROR_CODES.NOT_FOUND));
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err?.statusCode || 500;
  let code = err?.code || ERROR_CODES.INTERNAL_ERROR;
  let message = err?.message || 'An unexpected server error occurred.';
  let errors = Array.isArray(err?.errors) ? err.errors : [];

  // Map Mongoose validation, duplicate key, and cast errors
  if (err?.name === 'ValidationError' && err.errors && !Array.isArray(err.errors)) {
    statusCode = 422;
    code = ERROR_CODES.VALIDATION_ERROR;
    message = 'Validation failed.';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path || 'unknown',
      message: e.message,
    }));
  } else if (err?.code === 11000) {
    statusCode = 409;
    code = ERROR_CODES.CONFLICT;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'record';
    message = `A record with this ${duplicateField} already exists.`;
  } else if (err?.name === 'CastError') {
    statusCode = 400;
    code = ERROR_CODES.BAD_REQUEST;
    message = `Invalid identifier format for ${err.path || 'id'}.`;
  } else if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      statusCode = 413;
      code = ERROR_CODES.PAYLOAD_TOO_LARGE;
      message = 'File exceeds the 10 MB size limit.';
    } else {
      statusCode = 422;
      code = ERROR_CODES.VALIDATION_ERROR;
      message = err.message || 'Invalid file upload.';
    }
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = ERROR_CODES.BAD_REQUEST;
    message = 'Malformed JSON request body.';
  }

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      errorName: err?.name,
      errorMessage: err?.message,
      stack: env.isProd ? undefined : err?.stack,
    });
    if (env.isProd) {
      message = 'Internal server error.';
    }
  }

  const body = {
    success: false,
    message,
    code,
  };
  if (errors.length > 0) {
    body.errors = errors;
  }

  return res.status(statusCode).json(body);
}
