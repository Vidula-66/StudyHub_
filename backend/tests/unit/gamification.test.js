import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeStudyStreak,
  createGamificationService,
  evaluateStudyBadges,
  POINTS_PER_GROUP_TASK,
  POINTS_PER_STUDY_TARGET,
} from '../../src/services/gamification.service.js';
import { createPlannerService } from '../../src/services/planner.service.js';
import { getLocalIsoDate } from '../../src/utils/date.js';

describe('Gamification & Planner Domain Logic', () => {
  it('computes consecutive daily study streaks and evaluates badges', () => {
    const today = getLocalIsoDate(0);
    const yesterday = getLocalIsoDate(-1);
    const twoDaysAgo = getLocalIsoDate(-2);

    const targets = [
      { completed: true, completedAt: yesterday, targetDate: yesterday },
      { completed: true, completedAt: twoDaysAgo, targetDate: twoDaysAgo },
    ];
    const tasks = [{ status: 'completed', completedAt: today }];

    const streak = computeStudyStreak(targets, tasks);
    assert.equal(streak.currentStreak, 3);
    assert.equal(streak.longestStreak, 3);
    assert.equal(streak.studiedToday, true);

    const badges = evaluateStudyBadges({
      completedTargetsCount: 5,
      completedTasksCount: 1,
      longestStreak: streak.longestStreak,
      totalPoints: 130,
    });
    const earnedIds = badges.filter((b) => b.earned).map((b) => b.id);
    assert.deepEqual(earnedIds, ['first-step', 'team-contributor', 'streak-3', 'target-finisher', 'century-club']);
  });

  it('awards points once per study target completion and reverses on reopen or delete', async () => {
    const targets = new Map();
    const pointEvents = new Map();
    let seq = 1;

    const plannersRepo = {
      async findById(id) {
        return targets.get(id) || null;
      },
      async listByUser(userId) {
        return Array.from(targets.values()).filter((t) => t.userId === userId);
      },
      async create(data) {
        const doc = { id: `tgt-${seq++}`, ...data };
        targets.set(doc.id, doc);
        return doc;
      },
      async updateById(id, patch) {
        const cur = targets.get(id);
        if (!cur) return null;
        const next = { ...cur, ...patch };
        targets.set(id, next);
        return next;
      },
      async deleteById(id) {
        targets.delete(id);
      },
    };

    const gamificationRepo = {
      async listPointEventsByUser(userId) {
        return Array.from(pointEvents.values()).filter((e) => e.userId === userId);
      },
      async upsertPointEvent(ev) {
        pointEvents.set(`${ev.userId}:${ev.sourceId}`, ev);
        return ev;
      },
      async removePointEventBySource(sourceId) {
        for (const [key, ev] of pointEvents.entries()) {
          if (ev.sourceId === sourceId) pointEvents.delete(key);
        }
      },
    };

    const plannerSvc = createPlannerService({ plannersRepo, gamificationRepo });
    const gamificationSvc = createGamificationService({
      plannersRepo,
      tasksRepo: { async listAssignedToUser() { return []; } },
      groupsRepo: { async findGroupsByUser() { return []; } },
      gamificationRepo,
    });

    const created = await plannerSvc.createTarget('user-1', {
      subject: 'CS-301',
      title: 'AVL rotations',
      plannedMinutes: 45,
      targetDate: getLocalIsoDate(0),
    });

    const toggled = await plannerSvc.toggleTarget('user-1', created.id);
    assert.equal(toggled.pointsDelta, POINTS_PER_STUDY_TARGET);
    assert.equal(POINTS_PER_GROUP_TASK, 30);

    // Updating completed=true again must not double-award
    const repeated = await plannerSvc.updateTarget('user-1', created.id, { completed: true });
    assert.equal(repeated.pointsDelta, 0);
    let summary = await gamificationSvc.getUserSummary('user-1');
    assert.equal(summary.totalPoints, 20);

    // Reopen removes points
    const reopened = await plannerSvc.toggleTarget('user-1', created.id);
    assert.equal(reopened.pointsDelta, 0);
    summary = await gamificationSvc.getUserSummary('user-1');
    assert.equal(summary.totalPoints, 0);

    // Complete then delete removes points
    await plannerSvc.toggleTarget('user-1', created.id);
    await plannerSvc.deleteTarget('user-1', created.id);
    summary = await gamificationSvc.getUserSummary('user-1');
    assert.equal(summary.totalPoints, 0);
  });
});
