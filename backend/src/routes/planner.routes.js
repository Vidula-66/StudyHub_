import { Router } from 'express';
import { plannerController as defaultPlannerController } from '../controllers/planner.controller.js';
import { authenticate as defaultAuthenticate } from '../middlewares/auth.js';
import { validateBody, validateObjectIdParams } from '../middlewares/validate.js';
import { validateCreateStudyTarget, validateUpdateStudyTarget } from '../validators/planner.validator.js';

export function createPlannerRouter({
  controller = defaultPlannerController,
  authenticate = defaultAuthenticate,
} = {}) {
  const router = Router();

  router.use(authenticate);
  router.get('/targets', controller.list);
  router.post('/targets', validateBody(validateCreateStudyTarget), controller.create);
  router.patch(
    '/targets/:targetId',
    validateObjectIdParams('targetId'),
    validateBody(validateUpdateStudyTarget),
    controller.update
  );
  router.post('/targets/:targetId/toggle', validateObjectIdParams('targetId'), controller.toggle);
  router.delete('/targets/:targetId', validateObjectIdParams('targetId'), controller.remove);

  return router;
}
