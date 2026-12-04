import crypto from 'node:crypto';
import { groupRepository } from '../repositories/group.repository.js';
import { resourceRepository } from '../repositories/resource.repository.js';
import { taskRepository } from '../repositories/task.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError.js';

function generateInviteCode(courseCode) {
  const prefix = String(courseCode || 'GRP')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || 'GRP';
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
}

export function createGroupService({
  groupsRepo = groupRepository,
  usersRepo = userRepository,
  tasksRepo = taskRepository,
  resourcesRepo = resourceRepository,
} = {}) {
  async function hydrateMembers(groupId) {
    const memberships = await groupsRepo.listMembershipsByGroup(groupId);
    const userIds = memberships.map((m) => String(m.userId));
    const users = userIds.length > 0 ? await usersRepo.findByIds(userIds) : [];
    const userMap = new Map(users.map((u) => [String(u.id), u]));

    return memberships
      .map((m) => {
        const user = userMap.get(String(m.userId));
        return user ? { user, role: m.role, joinedAt: m.joinedAt } : null;
      })
      .filter(Boolean)
      .sort((a, b) => (a.role === b.role ? a.user.name.localeCompare(b.user.name) : a.role === 'owner' ? -1 : 1));
  }

  return {
    async listUserGroups(userId) {
      const groups = await groupsRepo.findGroupsByUser(userId);
      return Promise.all(
        groups.map(async (group) => {
          const [memberCount, resourceCount] = await Promise.all([
            groupsRepo.countMembers(group.id),
            resourcesRepo.countByGroup(group.id),
          ]);
          return { ...group, memberCount, resourceCount };
        })
      );
    },

    async createGroup(user, { name, courseCode, description, isPrivate = true }) {
      const normalizedCode = (courseCode?.trim() || 'STUDY').toUpperCase();
      let inviteCode = generateInviteCode(normalizedCode);
      while (await groupsRepo.findActiveByInviteCode(inviteCode)) {
        inviteCode = generateInviteCode(normalizedCode);
      }

      const group = await groupsRepo.createGroup({
        courseCode: normalizedCode,
        name: name.trim(),
        description:
          description?.trim() || 'Shared workspace for course notes, tasks, and exam coordination.',
        isPrivate: Boolean(isPrivate),
        inviteCode,
        inviteRevoked: false,
        ownerId: user.id,
        status: 'active',
      });

      const membership = await groupsRepo.createMembership({
        groupId: group.id,
        userId: user.id,
        role: 'owner',
      });

      await groupsRepo.createActivity({
        groupId: group.id,
        actorId: user.id,
        actorName: user.name,
        actionType: 'member_joined',
        summary: 'created study group',
        targetName: group.name,
      });

      return { group, membership };
    },

    async joinByInviteCode(user, inviteCode) {
      const group = await groupsRepo.findActiveByInviteCode(inviteCode);
      if (!group) {
        throw notFound('Invite code not found or expired. Request a fresh invite from the group owner.');
      }
      if (group.inviteRevoked) {
        throw forbidden('This invite code has been revoked. Ask the group owner to generate a new invite.');
      }

      const existing = await groupsRepo.findMembership(group.id, user.id);
      if (existing) {
        return { group, membership: existing, alreadyMember: true };
      }

      const membership = await groupsRepo.createMembership({
        groupId: group.id,
        userId: user.id,
        role: 'member',
      });

      await groupsRepo.createActivity({
        groupId: group.id,
        actorId: user.id,
        actorName: user.name,
        actionType: 'member_joined',
        summary: 'joined via invite code',
        targetName: group.name,
      });

      return { group, membership, alreadyMember: false };
    },

    async getGroupDetails(group, membership) {
      const members = await hydrateMembers(group.id);
      return { group, members, role: membership.role };
    },

    async listGroupMembers(groupId) {
      return hydrateMembers(groupId);
    },

    async rotateInviteCode(user, group) {
      let nextCode = generateInviteCode(group.courseCode);
      while (await groupsRepo.findActiveByInviteCode(nextCode)) {
        nextCode = generateInviteCode(group.courseCode);
      }

      const updated = await groupsRepo.updateGroupById(group.id, {
        inviteCode: nextCode,
        inviteRevoked: false,
      });

      await groupsRepo.createActivity({
        groupId: group.id,
        actorId: user.id,
        actorName: user.name,
        actionType: 'invite_rotated',
        summary: 'rotated the group invite code',
        targetName: nextCode,
      });

      return { inviteCode: nextCode, group: updated };
    },

    async transferOwnership(actorUser, group, newOwnerId) {
      if (String(newOwnerId) === String(actorUser.id)) {
        throw badRequest('Select another member to transfer ownership.');
      }
      const targetUser = await usersRepo.findById(newOwnerId);
      const targetMembership = await groupsRepo.findMembership(group.id, newOwnerId);
      if (!targetUser || !targetMembership) {
        throw badRequest('Selected user is not an active group member.');
      }

      const updatedGroup = await groupsRepo.updateGroupById(group.id, { ownerId: newOwnerId });
      await groupsRepo.updateMembershipRole(group.id, newOwnerId, 'owner');
      await groupsRepo.updateMembershipRole(group.id, actorUser.id, 'member');

      await groupsRepo.createActivity({
        groupId: group.id,
        actorId: actorUser.id,
        actorName: actorUser.name,
        actionType: 'ownership_transferred',
        summary: 'transferred group ownership to',
        targetName: targetUser.name,
      });

      const members = await hydrateMembers(group.id);
      return { group: updatedGroup, members };
    },

    async removeMember(actorUser, group, memberUserId) {
      if (String(memberUserId) === String(actorUser.id)) {
        throw badRequest('Owners cannot remove themselves. Transfer ownership first.');
      }
      const membership = await groupsRepo.findMembership(group.id, memberUserId);
      if (!membership) {
        throw notFound('Member not found in this study group.');
      }
      const targetUser = await usersRepo.findById(memberUserId);

      await groupsRepo.deleteMembership(group.id, memberUserId);
      await tasksRepo.unassignMemberTasks(
        group.id,
        memberUserId,
        `Unassigned (former member: ${targetUser?.name || 'Removed'})`
      );

      return { removedUserId: memberUserId };
    },

    async leaveGroup(user, group, membership) {
      const memberCount = await groupsRepo.countMembers(group.id);
      const isOwner = String(group.ownerId) === String(user.id) || membership.role === 'owner';

      if (isOwner && memberCount > 1) {
        throw conflict('As the group owner, transfer ownership to another member before leaving.');
      }

      await groupsRepo.deleteMembership(group.id, user.id);
      await tasksRepo.unassignMemberTasks(group.id, user.id, `Unassigned (${user.name} left)`);

      let archived = false;
      if (memberCount <= 1) {
        await groupsRepo.updateGroupById(group.id, { status: 'archived' });
        archived = true;
      }

      return { left: true, archived };
    },

    async listActivities(groupId) {
      return groupsRepo.listActivitiesByGroup(groupId);
    },
  };
}

export const groupService = createGroupService();
