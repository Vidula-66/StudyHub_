import { gamificationRepository } from '../repositories/gamification.repository.js';
import { plannerRepository } from '../repositories/planner.repository.js';
import { forbidden, notFound } from '../utils/AppError.js';
import { formatDisplayDate, getLocalIsoDate } from '../utils/date.js';
import { POINTS_PER_STUDY_TARGET } from './gamification.service.js';

export function createPlannerService({
  plannersRepo = plannerRepository,
  gamificationRepo = gamificationRepository,
} = {}) {
  async function syncTargetPoints(target, userId, isCompleted) {
    const sourceId = `target:${target.id}`;
    if (isCompleted) {
      await gamificationRepo.upsertPointEvent({
        userId,
        sourceId,
        kind: 'study_target',
        title: target.title,
        points: POINTS_PER_STUDY_TARGET,
        isoDate: getLocalIsoDate(0),
        earnedAt: formatDisplayDate(),
      });
      return POINTS_PER_STUDY_TARGET;
    }
    await gamificationRepo.removePointEventBySource(sourceId);
    return 0;
  }

  return {
    async listTargets(userId, { dateScope, status, subject, q } = {}) {
      const items = await plannersRepo.listByUser(userId, { status, subject, q });
      const todayIso = getLocalIsoDate(0);
      const weekStartIso = getLocalIsoDate(-3);
      const weekEndIso = getLocalIsoDate(6);

      return items.filter((t) => {
        if (dateScope === 'today') return t.targetDate === todayIso;
        if (dateScope === 'week') return t.targetDate >= weekStartIso && t.targetDate <= weekEndIso;
        return true;
      });
    },

    async createTarget(userId, input) {
      return plannersRepo.create({
        userId,
        subject: input.subject.trim(),
        title: input.title.trim(),
        plannedMinutes: Math.round(Number(input.plannedMinutes)),
        targetDate: input.targetDate?.trim() || getLocalIsoDate(0),
        completed: false,
      });
    },

    async updateTarget(userId, targetId, patch) {
      const existing = await plannersRepo.findById(targetId);
      if (!existing) throw notFound('Study target not found.');
      if (String(existing.userId) !== String(userId)) {
        throw forbidden('You can only edit your own study targets.');
      }

      const updates = {};
      if (patch.subject !== undefined) updates.subject = patch.subject.trim();
      if (patch.title !== undefined) updates.title = patch.title.trim();
      if (patch.plannedMinutes !== undefined) {
        updates.plannedMinutes = Math.round(Number(patch.plannedMinutes));
      }
      if (patch.targetDate !== undefined) updates.targetDate = patch.targetDate.trim();
      if (patch.completed !== undefined) {
        updates.completed = patch.completed;
        updates.completedAt = patch.completed ? getLocalIsoDate(0) : undefined;
      }

      const updated = await plannersRepo.updateById(targetId, updates);
      let pointsDelta = 0;
      if (patch.completed !== undefined && patch.completed !== existing.completed) {
        pointsDelta = await syncTargetPoints(updated, userId, updated.completed);
      }
      return { target: updated, pointsDelta };
    },

    async toggleTarget(userId, targetId) {
      const existing = await plannersRepo.findById(targetId);
      if (!existing) throw notFound('Study target not found.');
      if (String(existing.userId) !== String(userId)) {
        throw forbidden('You can only update your own study targets.');
      }

      const nextCompleted = !existing.completed;
      const updated = await plannersRepo.updateById(targetId, {
        completed: nextCompleted,
        completedAt: nextCompleted ? getLocalIsoDate(0) : undefined,
      });
      const pointsDelta = await syncTargetPoints(updated, userId, nextCompleted);
      return { target: updated, pointsDelta };
    },

    async deleteTarget(userId, targetId) {
      const existing = await plannersRepo.findById(targetId);
      if (!existing) throw notFound('Study target not found.');
      if (String(existing.userId) !== String(userId)) {
        throw forbidden('You can only delete your own study targets.');
      }

      await plannersRepo.deleteById(targetId);
      await gamificationRepo.removePointEventBySource(`target:${targetId}`);
      return { deletedId: targetId };
    },
  };
}

export const plannerService = createPlannerService();
