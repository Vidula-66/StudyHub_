import { Router } from 'express';
import { getDatabaseState } from '../config/database.js';
import { sendSuccess } from '../utils/response.js';
import { createAuthRouter } from './auth.routes.js';
import { createGamificationRouter } from './gamification.routes.js';
import { createGroupRouter } from './group.routes.js';
import { createAdminRouter, createReportRouter } from './moderation.routes.js';
import { createPlannerRouter } from './planner.routes.js';
import { createTaskRouter } from './task.routes.js';
import { createUserRouter } from './user.routes.js';

export function createApiRouter({
  authenticate,
  requireGroupMember,
  requireGroupOwner,
  controllers = {},
  getDbState = getDatabaseState,
} = {}) {
  const router = Router();

  router.get('/health', (_req, res) => {
    return sendSuccess(res, 200, {
      status: 'ok',
      database: getDbState(),
      timestamp: new Date().toISOString(),
    });
  });

  router.use('/auth', createAuthRouter({ controller: controllers.auth, authenticate }));
  router.use('/users', createUserRouter({ controller: controllers.user, authenticate }));
  router.use(
    '/groups',
    createGroupRouter({
      groupController: controllers.group,
      taskController: controllers.task,
      resourceController: controllers.resource,
      authenticate,
      requireGroupMember,
      requireGroupOwner,
    })
  );
  router.use('/tasks', createTaskRouter({ controller: controllers.task, authenticate }));
  router.use('/planner', createPlannerRouter({ controller: controllers.planner, authenticate }));
  router.use('/gamification', createGamificationRouter({ controller: controllers.gamification, authenticate }));
  router.use('/reports', createReportRouter({ controller: controllers.moderation, authenticate }));
  router.use('/admin', createAdminRouter({ controller: controllers.moderation, authenticate }));

  return router;
}
