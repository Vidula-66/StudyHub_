import mongoose from 'mongoose';
import { badRequest, validationError } from '../utils/AppError.js';

export function isValidObjectId(value) {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

/**
 * Validates that listed route params are valid Mongo ObjectIds.
 */
export function validateObjectIdParams(...paramNames) {
  return (req, _res, next) => {
    for (const name of paramNames) {
      if (!isValidObjectId(req.params[name])) {
        return next(badRequest(`Invalid ${name} format.`));
      }
    }
    return next();
  };
}

/**
 * Wraps a pure validator function returning an array of `{ field, message }`.
 */
export function validateBody(validatorFn) {
  return (req, _res, next) => {
    const errors = validatorFn(req.body || {});
    if (errors.length > 0) {
      return next(validationError(errors[0].message, errors));
    }
    return next();
  };
}

export function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
