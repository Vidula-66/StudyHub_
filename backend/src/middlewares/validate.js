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

/**
 * Validates `req.query` using a pure validator function returning `{ field, message }[]`.
 */
export function validateQuery(validatorFn) {
  return (req, _res, next) => {
    const errors = validatorFn(req.query || {});
    if (errors.length > 0) {
      return next(validationError(errors[0].message, errors));
    }
    return next();
  };
}

export function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizePlainValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizePlainValue);
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const clean = {};
    for (const [key, nested] of Object.entries(value)) {
      if (key.startsWith('$') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = sanitizePlainValue(nested);
    }
    return clean;
  }
  return value;
}

/**
 * Strips MongoDB operator (`$`-prefixed) and prototype-pollution keys from JSON bodies and query objects.
 */
export function stripDollarKeys(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizePlainValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizePlainValue(req.query);
  }
  return next();
}
