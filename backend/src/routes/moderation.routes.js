import { Router } from 'express';
import { moderationController as defaultModerationController } from '../controllers/moderation.controller.js';
import { authenticate as defaultAuthenticate, requireRole } from '../middlewares/auth.js';
import { validateBody, validateObjectIdParams } from '../middlewares/validate.js';
import { validateCreateReport, validateModerationAction } from '../validators/moderation.validator.js';

export function createReportRouter({
  controller = defaultModerationController,
  authenticate = defaultAuthenticate,
} = {}) {
  const router = Router();

  router.use(authenticate);
  router.post('/', validateBody(validateCreateReport), controller.submitReport);

  return router;
}

export function createAdminRouter({
  controller = defaultModerationController,
  authenticate = defaultAuthenticate,
} = {}) {
  const router = Router();

  router.use(authenticate, requireRole('admin'));
  router.get('/overview', controller.getAdminOverview);
  router.post(
    '/reports/:reportId/action',
    validateObjectIdParams('reportId'),
    validateBody(validateModerationAction),
    controller.applyAction
  );

  return router;
}
