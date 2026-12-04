import { plannerService } from '../services/planner.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export function createPlannerController(service = plannerService) {
  return {
    list: asyncHandler(async (req, res) => {
      const targets = await service.listTargets(req.user.id, {
        dateScope: req.query.dateScope,
        status: req.query.status,
        subject: req.query.subject,
        q: req.query.q,
      });
      return sendSuccess(res, 200, { targets });
    }),

    create: asyncHandler(async (req, res) => {
      const target = await service.createTarget(req.user.id, req.body);
      return sendSuccess(res, 201, { target }, 'Daily study target added');
    }),

    update: asyncHandler(async (req, res) => {
      const result = await service.updateTarget(req.user.id, req.params.targetId, req.body);
      return sendSuccess(res, 200, result, 'Study target updated');
    }),

    toggle: asyncHandler(async (req, res) => {
      const result = await service.toggleTarget(req.user.id, req.params.targetId);
      return sendSuccess(res, 200, result);
    }),

    remove: asyncHandler(async (req, res) => {
      const result = await service.deleteTarget(req.user.id, req.params.targetId);
      return sendSuccess(res, 200, result, 'Study target removed');
    }),
  };
}

export const plannerController = createPlannerController();
