import { Router } from 'express';
import { authController as defaultAuthController } from '../controllers/auth.controller.js';
import { authenticate as defaultAuthenticate } from '../middlewares/auth.js';
import { authRateLimiter } from '../middlewares/rateLimit.js';
import { validateBody } from '../middlewares/validate.js';
import { validateLogin, validateRegister } from '../validators/auth.validator.js';

export function createAuthRouter({
  controller = defaultAuthController,
  authenticate = defaultAuthenticate,
} = {}) {
  const router = Router();

  router.post('/register', authRateLimiter, validateBody(validateRegister), controller.register);
  router.post('/login', authRateLimiter, validateBody(validateLogin), controller.login);
  router.post('/logout', authenticate, controller.logout);
  router.get('/me', authenticate, controller.me);

  return router;
}
