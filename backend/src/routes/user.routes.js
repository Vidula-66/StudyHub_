import { Router } from 'express';
import { userController as defaultUserController } from '../controllers/user.controller.js';
import { authenticate as defaultAuthenticate } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';
import { validateUpdateProfile } from '../validators/user.validator.js';

export function createUserRouter({
  controller = defaultUserController,
  authenticate = defaultAuthenticate,
} = {}) {
  const router = Router();

  router.use(authenticate);
  router.get('/me', controller.getMe);
  router.patch('/me', validateBody(validateUpdateProfile), controller.updateMe);
  router.post('/me/deletion-request', controller.requestDeletion);

  return router;
}
