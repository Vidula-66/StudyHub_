import { groupRepository } from '../repositories/group.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { conflict, notFound } from '../utils/AppError.js';

export function createUserService({ usersRepo = userRepository, groupsRepo = groupRepository } = {}) {
  return {
    async getProfile(userId) {
      const user = await usersRepo.findById(userId);
      if (!user) throw notFound('User profile not found.');
      return user;
    },

    async updateProfile(userId, patch) {
      const updates = {};
      if (patch.name !== undefined) updates.name = patch.name.trim();
      if (patch.academicContext !== undefined) {
        const ctx = patch.academicContext.trim();
        if (ctx) updates.academicContext = ctx;
      }
      if (patch.theme !== undefined) updates.theme = patch.theme;
      if (patch.onboardingCompleted !== undefined) {
        updates.onboardingCompleted = patch.onboardingCompleted;
      }
      if (patch.avatarUrl !== undefined) {
        updates.avatarUrl = patch.avatarUrl.trim() || undefined;
      }

      const updated = await usersRepo.updateById(userId, updates);
      if (!updated) throw notFound('User profile not found.');
      return updated;
    },

    async requestAccountDeletion(userId) {
      const ownedGroups = await groupsRepo.findOwnedActiveGroups(userId);
      for (const group of ownedGroups) {
        const memberCount = await groupsRepo.countMembers(group.id);
        if (memberCount > 1) {
          throw conflict(`Transfer ownership of "${group.name}" before requesting account deletion.`);
        }
      }

      for (const group of ownedGroups) {
        await groupsRepo.updateGroupById(group.id, { status: 'archived' });
      }

      await groupsRepo.deleteMembershipsByUser(userId);
      const updated = await usersRepo.updateById(userId, { status: 'pending_deletion' });
      if (!updated) throw notFound('User profile not found.');
      return { requested: true, user: updated };
    },
  };
}

export const userService = createUserService();
