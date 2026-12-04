import { Router } from 'express';
import { groupController as defaultGroupController } from '../controllers/group.controller.js';
import { resourceController as defaultResourceController } from '../controllers/resource.controller.js';
import { taskController as defaultTaskController } from '../controllers/task.controller.js';
import { authenticate as defaultAuthenticate } from '../middlewares/auth.js';
import {
  requireGroupMember as defaultRequireGroupMember,
  requireGroupOwner as defaultRequireGroupOwner,
} from '../middlewares/groupAccess.js';
import { uploadResourceFile } from '../middlewares/upload.js';
import { validateBody, validateObjectIdParams } from '../middlewares/validate.js';
import {
  validateCreateGroup,
  validateJoinGroup,
  validateTransferOwnership,
} from '../validators/group.validator.js';
import { validateUpdateResource } from '../validators/resource.validator.js';
import { validateCreateTask, validateUpdateTask } from '../validators/task.validator.js';

export function createGroupRouter({
  groupController = defaultGroupController,
  taskController = defaultTaskController,
  resourceController = defaultResourceController,
  authenticate = defaultAuthenticate,
  requireGroupMember = defaultRequireGroupMember,
  requireGroupOwner = defaultRequireGroupOwner,
} = {}) {
  const router = Router();

  router.use(authenticate);

  router.get('/', groupController.listMyGroups);
  router.post('/', validateBody(validateCreateGroup), groupController.createGroup);
  router.post('/join', validateBody(validateJoinGroup), groupController.joinByInviteCode);

  router.get('/:groupId', validateObjectIdParams('groupId'), requireGroupMember, groupController.getGroup);
  router.get(
    '/:groupId/members',
    validateObjectIdParams('groupId'),
    requireGroupMember,
    groupController.listMembers
  );
  router.post(
    '/:groupId/invite/rotate',
    validateObjectIdParams('groupId'),
    requireGroupMember,
    requireGroupOwner,
    groupController.rotateInviteCode
  );
  router.post(
    '/:groupId/transfer-ownership',
    validateObjectIdParams('groupId'),
    requireGroupMember,
    requireGroupOwner,
    validateBody(validateTransferOwnership),
    groupController.transferOwnership
  );
  router.delete(
    '/:groupId/members/:memberUserId',
    validateObjectIdParams('groupId', 'memberUserId'),
    requireGroupMember,
    requireGroupOwner,
    groupController.removeMember
  );
  router.post('/:groupId/leave', validateObjectIdParams('groupId'), requireGroupMember, groupController.leaveGroup);
  router.get(
    '/:groupId/activities',
    validateObjectIdParams('groupId'),
    requireGroupMember,
    groupController.listActivities
  );

  // Group-scoped tasks
  router.get('/:groupId/tasks', validateObjectIdParams('groupId'), requireGroupMember, taskController.listByGroup);
  router.post(
    '/:groupId/tasks',
    validateObjectIdParams('groupId'),
    requireGroupMember,
    validateBody(validateCreateTask),
    taskController.create
  );
  router.patch(
    '/:groupId/tasks/:taskId',
    validateObjectIdParams('groupId', 'taskId'),
    requireGroupMember,
    validateBody(validateUpdateTask),
    taskController.update
  );
  router.post(
    '/:groupId/tasks/:taskId/toggle',
    validateObjectIdParams('groupId', 'taskId'),
    requireGroupMember,
    taskController.toggle
  );
  router.delete(
    '/:groupId/tasks/:taskId',
    validateObjectIdParams('groupId', 'taskId'),
    requireGroupMember,
    taskController.remove
  );

  // Group-scoped resources
  router.get(
    '/:groupId/resources',
    validateObjectIdParams('groupId'),
    requireGroupMember,
    resourceController.list
  );
  router.post(
    '/:groupId/resources',
    validateObjectIdParams('groupId'),
    requireGroupMember,
    uploadResourceFile.single('file'),
    resourceController.create
  );
  router.get(
    '/:groupId/resources/:resourceId/download',
    validateObjectIdParams('groupId', 'resourceId'),
    requireGroupMember,
    resourceController.download
  );
  router.patch(
    '/:groupId/resources/:resourceId',
    validateObjectIdParams('groupId', 'resourceId'),
    requireGroupMember,
    validateBody(validateUpdateResource),
    resourceController.update
  );
  router.delete(
    '/:groupId/resources/:resourceId',
    validateObjectIdParams('groupId', 'resourceId'),
    requireGroupMember,
    resourceController.remove
  );

  return router;
}
