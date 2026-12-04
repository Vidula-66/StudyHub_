import { groupService } from '../services/group.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export function createGroupController(service = groupService) {
  return {
    listMyGroups: asyncHandler(async (req, res) => {
      const groups = await service.listUserGroups(req.user.id);
      return sendSuccess(res, 200, { groups });
    }),

    createGroup: asyncHandler(async (req, res) => {
      const result = await service.createGroup(req.user, req.body);
      return sendSuccess(res, 201, result, `Created "${result.group.name}"`);
    }),

    joinByInviteCode: asyncHandler(async (req, res) => {
      const result = await service.joinByInviteCode(req.user, req.body.inviteCode);
      return sendSuccess(
        res,
        200,
        result,
        result.alreadyMember ? `Already a member of ${result.group.name}` : `Joined ${result.group.name}`
      );
    }),

    getGroup: asyncHandler(async (req, res) => {
      const result = await service.getGroupDetails(req.group, req.membership);
      return sendSuccess(res, 200, result);
    }),

    listMembers: asyncHandler(async (req, res) => {
      const members = await service.listGroupMembers(req.group.id);
      return sendSuccess(res, 200, { members });
    }),

    rotateInviteCode: asyncHandler(async (req, res) => {
      const result = await service.rotateInviteCode(req.user, req.group);
      return sendSuccess(res, 200, result, `Invite code rotated to ${result.inviteCode}`);
    }),

    transferOwnership: asyncHandler(async (req, res) => {
      const result = await service.transferOwnership(req.user, req.group, req.body.newOwnerId);
      return sendSuccess(res, 200, result, 'Group ownership transferred');
    }),

    removeMember: asyncHandler(async (req, res) => {
      const result = await service.removeMember(req.user, req.group, req.params.memberUserId);
      return sendSuccess(res, 200, result, 'Member removed from group');
    }),

    leaveGroup: asyncHandler(async (req, res) => {
      const result = await service.leaveGroup(req.user, req.group, req.membership);
      return sendSuccess(res, 200, result, 'Left study group');
    }),

    listActivities: asyncHandler(async (req, res) => {
      const activities = await service.listActivities(req.group.id);
      return sendSuccess(res, 200, { activities });
    }),
  };
}

export const groupController = createGroupController();
