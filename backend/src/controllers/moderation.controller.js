import { moderationService } from '../services/moderation.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export function createModerationController(service = moderationService) {
  return {
    submitReport: asyncHandler(async (req, res) => {
      const report = await service.submitReport(req.user, req.body);
      return sendSuccess(res, 201, { report }, `Report ${report.code} submitted for admin review`);
    }),

    getAdminOverview: asyncHandler(async (_req, res) => {
      const overview = await service.getAdminOverview();
      return sendSuccess(res, 200, overview);
    }),

    applyAction: asyncHandler(async (req, res) => {
      const result = await service.applyModerationAction(req.user, req.params.reportId, req.body);
      return sendSuccess(res, 200, result, `Recorded "${req.body.action}"`);
    }),
  };
}

export const moderationController = createModerationController();
