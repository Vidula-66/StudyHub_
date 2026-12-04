import { Router } from 'express';
import { taskController as defaultTaskController } from '../controllers/task.controller.js';
import { authenticate as defaultAuthenticate } from '../middlewares/auth.js';

export function createTaskRouter({
  controller = defaultTaskController,
  authenticate = defaultAuthenticate,
} = {}) {
  const router = Router();

  router.use(authenticate);
  router.get('/assigned', controller.listAssigned);

  return router;
}
