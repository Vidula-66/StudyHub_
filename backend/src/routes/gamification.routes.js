import { Router } from 'express';
import { gamificationController as defaultGamificationController } from '../controllers/gamification.controller.js';
import { authenticate as defaultAuthenticate } from '../middlewares/auth.js';

export function createGamificationRouter({
  controller = defaultGamificationController,
  authenticate = defaultAuthenticate,
} = {}) {
  const router = Router();

  router.use(authenticate);
  router.get('/summary', controller.getSummary);

  return router;
}
