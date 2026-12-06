import { Router } from 'express';
import { moderationController as defaultModerationController } from '../controllers/moderation.controller.js';
import { authenticate as defaultAuthenticate, requireRole } from '../middlewares/auth.js';
import { validateBody, validateObjectIdParams, validateQuery } from '../middlewares/validate.js';
import {
  validateCreateReport,
  validateListAuditEventsQuery,
  validateListGroupsQuery,
  validateListReportsQuery,
  validateListUsersQuery,
  validateModerationAction,
  validateUpdateGroupInvite,
  validateUpdateUserStatus,
} from '../validators/moderation.validator.js';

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
  router.get('/reports', validateQuery(validateListReportsQuery), controller.listReports);
  router.get('/audit-events', validateQuery(validateListAuditEventsQuery), controller.listAuditEvents);
  router.get('/users', validateQuery(validateListUsersQuery), controller.listUsers);
  router.patch(
    '/users/:userId/status',
    validateObjectIdParams('userId'),
    validateBody(validateUpdateUserStatus),
    controller.updateUserStatus
  );
  router.get('/groups', validateQuery(validateListGroupsQuery), controller.listGroups);
  router.patch(
    '/groups/:groupId/invite',
    validateObjectIdParams('groupId'),
    validateBody(validateUpdateGroupInvite),
    controller.updateGroupInvite
  );
  router.post(
    '/reports/:reportId/action',
    validateObjectIdParams('reportId'),
    validateBody(validateModerationAction),
    controller.applyAction
  );

  return router;
}
