import { groupRepository } from '../repositories/group.repository.js';
import { forbidden, notFound } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createRequireGroupMember(groupsRepo = groupRepository) {
  return asyncHandler(async (req, _res, next) => {
    const { groupId } = req.params;
    const group = await groupsRepo.findActiveById(groupId);
    if (!group) {
      return next(notFound('Study group not found or archived.'));
    }

    const membership = await groupsRepo.findMembership(groupId, req.user.id);
    if (!membership) {
      return next(forbidden('Private study group access required.'));
    }

    req.group = group;
    req.membership = membership;
    return next();
  });
}

export function createRequireGroupOwner(groupsRepo = groupRepository) {
  return asyncHandler(async (req, _res, next) => {
    const { groupId } = req.params;
    const group = req.group || (await groupsRepo.findActiveById(groupId));
    if (!group) {
      return next(notFound('Study group not found or archived.'));
    }

    const membership = req.membership || (await groupsRepo.findMembership(groupId, req.user.id));
    const isOwner = String(group.ownerId) === String(req.user.id) || membership?.role === 'owner';
    if (!membership || !isOwner) {
      return next(forbidden('Only the study group owner can perform this action.'));
    }

    req.group = group;
    req.membership = membership;
    return next();
  });
}

export const requireGroupMember = createRequireGroupMember();
export const requireGroupOwner = createRequireGroupOwner();
