import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { userRepository } from '../repositories/user.repository.js';
import { forbidden, unauthorized } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function createAuthenticate(usersRepo = userRepository) {
  return asyncHandler(async (req, _res, next) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(unauthorized('Authentication token is required.'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(unauthorized('Authentication token is required.'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(unauthorized('Session expired or invalid token. Please sign in again.'));
    }

    const user = await usersRepo.findById(payload.sub);
    if (!user) {
      return next(unauthorized('Account no longer exists.'));
    }
    if (user.status === 'suspended') {
      return next(forbidden('This account is currently suspended. Contact Pilot Operations.'));
    }
    if (user.status === 'pending_deletion') {
      return next(forbidden('Account deletion has been requested for this profile.'));
    }

    req.user = user;
    return next();
  });
}

export const authenticate = createAuthenticate();

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(unauthorized('Authentication required.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(forbidden('You do not have permission to access this resource.'));
    }
    return next();
  };
}
