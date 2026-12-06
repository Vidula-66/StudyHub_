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

    listReports: asyncHandler(async (req, res) => {
      const result = await service.listAdminReports({
        status: req.query.status,
        category: req.query.category,
        q: req.query.q,
        page: req.query.page,
        limit: req.query.limit,
      });
      return sendSuccess(res, 200, result);
    }),

    listAuditEvents: asyncHandler(async (req, res) => {
      const result = await service.listAdminAuditEvents({
        range: req.query.range,
        q: req.query.q,
        page: req.query.page,
        limit: req.query.limit,
      });
      return sendSuccess(res, 200, result);
    }),

    listUsers: asyncHandler(async (req, res) => {
      const result = await service.listAdminUsers({
        status: req.query.status,
        role: req.query.role,
        q: req.query.q,
        page: req.query.page,
        limit: req.query.limit,
      });
      return sendSuccess(res, 200, result);
    }),

    updateUserStatus: asyncHandler(async (req, res) => {
      const result = await service.updateAdminUserStatus(req.user, req.params.userId, req.body);
      return sendSuccess(res, 200, result, `Updated user status to "${req.body.status}"`);
    }),

    listGroups: asyncHandler(async (req, res) => {
      const result = await service.listAdminGroups({
        status: req.query.status,
        inviteRevoked: req.query.inviteRevoked,
        q: req.query.q,
        page: req.query.page,
        limit: req.query.limit,
      });
      return sendSuccess(res, 200, result);
    }),

    updateGroupInvite: asyncHandler(async (req, res) => {
      const result = await service.updateAdminGroupInvite(req.user, req.params.groupId, req.body);
      return sendSuccess(
        res,
        200,
        result,
        req.body.inviteRevoked ? 'Group invite revoked' : 'Group invite restored'
      );
    }),

    applyAction: asyncHandler(async (req, res) => {
      const result = await service.applyModerationAction(req.user, req.params.reportId, req.body);
      return sendSuccess(res, 200, result, `Recorded "${req.body.action}"`);
    }),
  };
}

export const moderationController = createModerationController();
