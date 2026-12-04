import { groupRepository } from '../repositories/group.repository.js';
import { taskRepository } from '../repositories/task.repository.js';
import { badRequest, forbidden, notFound } from '../utils/AppError.js';
import { formatDisplayDate, getLocalIsoDate } from '../utils/date.js';
import { POINTS_PER_GROUP_TASK } from './gamification.service.js';
import { gamificationRepository } from '../repositories/gamification.repository.js';

export function createTaskService({
  tasksRepo = taskRepository,
  groupsRepo = groupRepository,
  gamificationRepo = gamificationRepository,
} = {}) {
  async function syncTaskPoints(task, userId, isCompleted) {
    const sourceId = `task:${task.id}`;
    if (isCompleted) {
      await gamificationRepo.upsertPointEvent({
        userId: task.assigneeId || userId,
        sourceId,
        kind: 'group_task',
        title: task.title,
        points: POINTS_PER_GROUP_TASK,
        isoDate: getLocalIsoDate(0),
        earnedAt: formatDisplayDate(),
      });
      return POINTS_PER_GROUP_TASK;
    }
    await gamificationRepo.removePointEventBySource(sourceId);
    return 0;
  }

  return {
    async listAssignedTasks(userId) {
      const groups = await groupsRepo.findGroupsByUser(userId);
      const groupIds = groups.map((g) => g.id);
      return tasksRepo.listAssignedToUser(userId, groupIds);
    },

    async listGroupTasks(groupId, filters) {
      return tasksRepo.listByGroup(groupId, filters);
    },

    async createTask(user, groupId, input) {
      const assigneeId = input.assigneeId ? String(input.assigneeId) : null;
      if (assigneeId) {
        const assigneeMembership = await groupsRepo.findMembership(groupId, assigneeId);
        if (!assigneeMembership) {
          throw badRequest('Assigned user is not an active member of this group.');
        }
      }

      const task = await tasksRepo.create({
        groupId,
        title: input.title.trim(),
        description: input.description?.trim() || undefined,
        assigneeId,
        creatorId: user.id,
        dueDate: input.dueDate?.trim() || '10 Dec 2026',
        status: 'in_progress',
      });

      await groupsRepo.createActivity({
        groupId,
        actorId: user.id,
        actorName: user.name,
        actionType: 'task_created',
        summary: 'created task',
        targetName: task.title,
      });

      return task;
    },

    async updateTask(user, groupId, taskId, patch) {
      const existing = await tasksRepo.findById(taskId);
      if (!existing || String(existing.groupId) !== String(groupId)) {
        throw notFound('Task not found in this study group.');
      }

      if (patch.assigneeId !== undefined && patch.assigneeId !== null && patch.assigneeId !== '') {
        const member = await groupsRepo.findMembership(groupId, patch.assigneeId);
        if (!member) {
          throw badRequest('Cannot assign task to a non-member.');
        }
      }

      const updates = {};
      if (patch.title !== undefined) updates.title = patch.title.trim();
      if (patch.description !== undefined) updates.description = patch.description.trim();
      if (patch.dueDate !== undefined) updates.dueDate = patch.dueDate.trim();
      if (patch.assigneeId !== undefined) {
        updates.assigneeId = patch.assigneeId || null;
        if (patch.assigneeId) updates.assigneeUnassignedNote = undefined;
      }
      if (patch.status !== undefined) {
        updates.status = patch.status;
        updates.completedAt = patch.status === 'completed' ? formatDisplayDate() : undefined;
      }

      const updated = await tasksRepo.updateById(taskId, updates);
      let pointsDelta = 0;
      if (patch.status !== undefined && patch.status !== existing.status) {
        if (updated.status === 'completed' || existing.status === 'completed') {
          await groupsRepo.createActivity({
            groupId,
            actorId: user.id,
            actorName: user.name,
            actionType: 'task_completed',
            summary: updated.status === 'completed' ? 'completed' : 'reopened',
            targetName: updated.title,
          });
        }
        pointsDelta = await syncTaskPoints(updated, user.id, updated.status === 'completed');
      }

      return { task: updated, pointsDelta };
    },

    async toggleTaskStatus(user, groupId, taskId) {
      const existing = await tasksRepo.findById(taskId);
      if (!existing || String(existing.groupId) !== String(groupId)) {
        throw notFound('Task not found in this study group.');
      }

      const nextStatus = existing.status === 'completed' ? 'in_progress' : 'completed';
      const updated = await tasksRepo.updateById(taskId, {
        status: nextStatus,
        completedAt: nextStatus === 'completed' ? formatDisplayDate() : undefined,
      });

      await groupsRepo.createActivity({
        groupId,
        actorId: user.id,
        actorName: user.name,
        actionType: 'task_completed',
        summary: nextStatus === 'completed' ? 'completed' : 'reopened',
        targetName: existing.title,
      });

      const pointsDelta = await syncTaskPoints(updated, user.id, nextStatus === 'completed');
      return { task: updated, pointsDelta };
    },

    async deleteTask(user, group, taskId) {
      const existing = await tasksRepo.findById(taskId);
      if (!existing || String(existing.groupId) !== String(group.id)) {
        throw notFound('Task not found in this study group.');
      }

      const isCreator = String(existing.creatorId) === String(user.id);
      const isOwner = String(group.ownerId) === String(user.id);
      if (!isCreator && !isOwner) {
        throw forbidden('Only the task creator or group owner can delete this task.');
      }

      await tasksRepo.deleteById(taskId);
      await gamificationRepo.removePointEventBySource(`task:${taskId}`);
      return { deletedId: taskId };
    },
  };
}

export const taskService = createTaskService();
