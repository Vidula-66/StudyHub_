import { ERROR_CODES } from '../constants/errors.js';

export class AppError extends Error {
  constructor(statusCode, message, code = ERROR_CODES.INTERNAL_ERROR, errors = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace?.(this, AppError);
  }
}

export function badRequest(message, errors = []) {
  return new AppError(400, message, ERROR_CODES.BAD_REQUEST, errors);
}

export function unauthorized(message = 'Authentication required.') {
  return new AppError(401, message, ERROR_CODES.UNAUTHORIZED);
}

export function forbidden(message = 'You do not have permission to perform this action.') {
  return new AppError(403, message, ERROR_CODES.FORBIDDEN);
}

export function notFound(message = 'Requested resource was not found.') {
  return new AppError(404, message, ERROR_CODES.NOT_FOUND);
}

export function conflict(message = 'Resource conflict.') {
  return new AppError(409, message, ERROR_CODES.CONFLICT);
}

export function validationError(message = 'Validation failed.', errors = []) {
  return new AppError(422, message, ERROR_CODES.VALIDATION_ERROR, errors);
}
