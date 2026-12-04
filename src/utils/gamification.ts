import { PointEvent, StudyTarget, TaskItem } from '../types';
import { formatIsoDateLabel, getLocalIsoDate, parseFlexibleDateToIso } from './format';

export const POINTS_PER_STUDY_TARGET = 20;
export const POINTS_PER_GROUP_TASK = 30;

export interface StreakDayCell {
  isoDate: string;
  shortLabel: string;
  dayNumber: string;
  fullLabel: string;
  active: boolean;
  isToday: boolean;
}

export interface StudyStreakSummary {
  currentStreak: number;
  longestStreak: number;
  activeDaysCount: number;
  activeDates: string[];
  studiedToday: boolean;
  recent7Days: StreakDayCell[];
  recent14Days: StreakDayCell[];
}

export interface StudyBadge {
  id: string;
  title: string;
  description: string;
  requirement: string;
  category: 'targets' | 'tasks' | 'streak' | 'points';
  earned: boolean;
  progressLabel: string;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function diffIsoDays(earlierIso: string, laterIso: string): number {
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / (24 * 60 * 60 * 1000));
}

function buildDayCell(isoDate: string, activeSet: Set<string>, todayIso: string): StreakDayCell {
  const [y, m, d] = isoDate.split('-').map(Number);
  const local = new Date(y, m - 1, d);
  const shortLabel = local.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2);
  return {
    isoDate,
    shortLabel,
    dayNumber: String(d),
    fullLabel: formatIsoDateLabel(isoDate),
    active: activeSet.has(isoDate),
    isToday: isoDate === todayIso,
  };
}

/**
 * Computes consecutive-day study streaks and active days from completed study targets and group tasks.
 */
export function computeStudyStreak(
  userId: string,
  studyTargets: StudyTarget[],
  tasks: TaskItem[],
  groupIds?: Set<string>
): StudyStreakSummary {
  const todayIso = getLocalIsoDate(0);
  const yesterdayIso = getLocalIsoDate(-1);
  const activeSet = new Set<string>();

  studyTargets.forEach((target) => {
    if (target.userId !== userId || !target.completed) return;
    const dateIso = parseFlexibleDateToIso(target.completedAt || target.targetDate);
    if (dateIso && dateIso <= todayIso) {
      activeSet.add(dateIso);
    }
  });

  tasks.forEach((task) => {
    if (task.assigneeId !== userId || task.status !== 'completed') return;
    if (groupIds && !groupIds.has(task.groupId)) return;
    const dateIso = parseFlexibleDateToIso(task.completedAt || task.updatedAt);
    if (dateIso && dateIso <= todayIso) {
      activeSet.add(dateIso);
    }
  });

  const activeDates = Array.from(activeSet).sort();
  const studiedToday = activeSet.has(todayIso);

  let currentStreak = 0;
  let cursor = studiedToday ? todayIso : activeSet.has(yesterdayIso) ? yesterdayIso : null;
  while (cursor && activeSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftIsoDate(cursor, -1);
  }

  let longestStreak = 0;
  let running = 0;
  for (let i = 0; i < activeDates.length; i += 1) {
    if (i === 0) {
      running = 1;
    } else {
      const gap = diffIsoDays(activeDates[i - 1], activeDates[i]);
      running = gap === 1 ? running + 1 : 1;
    }
    if (running > longestStreak) {
      longestStreak = running;
    }
  }
  longestStreak = Math.max(longestStreak, currentStreak);

  const recent7Days: StreakDayCell[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    recent7Days.push(buildDayCell(getLocalIsoDate(offset), activeSet, todayIso));
  }

  const recent14Days: StreakDayCell[] = [];
  for (let offset = -13; offset <= 0; offset += 1) {
    recent14Days.push(buildDayCell(getLocalIsoDate(offset), activeSet, todayIso));
  }

  return {
    currentStreak,
    longestStreak,
    activeDaysCount: activeDates.length,
    activeDates,
    studiedToday,
    recent7Days,
    recent14Days,
  };
}

/**
 * Calculates total points for a user from persisted point events.
 */
export function getUserTotalPoints(userId: string, pointEvents: PointEvent[]): number {
  return pointEvents
    .filter((ev) => ev.userId === userId)
    .reduce((sum, ev) => sum + ev.points, 0);
}

/**
 * Evaluates all earned and locked badges for a student based on existing completions, streaks, and points.
 */
export function evaluateStudyBadges(params: {
  completedTargetsCount: number;
  completedTasksCount: number;
  longestStreak: number;
  totalPoints: number;
}): StudyBadge[] {
  const { completedTargetsCount, completedTasksCount, longestStreak, totalPoints } = params;

  return [
    {
      id: 'first-step',
      title: 'First Step',
      description: 'Set and finish your first daily study target.',
      requirement: 'Complete 1 daily study target',
      category: 'targets',
      earned: completedTargetsCount >= 1,
      progressLabel:
        completedTargetsCount >= 1 ? 'Earned' : `${completedTargetsCount} / 1 target`,
    },
    {
      id: 'team-contributor',
      title: 'Team Contributor',
      description: 'Help your study group move forward on shared coursework.',
      requirement: 'Complete 1 group task',
      category: 'tasks',
      earned: completedTasksCount >= 1,
      progressLabel:
        completedTasksCount >= 1 ? 'Earned' : `${completedTasksCount} / 1 task`,
    },
    {
      id: 'streak-3',
      title: '3-Day Streak',
      description: 'Build momentum by studying on three consecutive days.',
      requirement: 'Reach a 3-day study streak',
      category: 'streak',
      earned: longestStreak >= 3,
      progressLabel:
        longestStreak >= 3 ? 'Earned' : `${Math.min(longestStreak, 3)} / 3 days`,
    },
    {
      id: 'target-finisher',
      title: 'Target Finisher',
      description: 'Stay consistent with your personal daily study schedule.',
      requirement: 'Complete 5 daily study targets',
      category: 'targets',
      earned: completedTargetsCount >= 5,
      progressLabel:
        completedTargetsCount >= 5 ? 'Earned' : `${Math.min(completedTargetsCount, 5)} / 5 targets`,
    },
    {
      id: 'century-club',
      title: 'Century Club',
      description: 'Accumulate rewards across daily targets and group tasks.',
      requirement: 'Earn 100 study points',
      category: 'points',
      earned: totalPoints >= 100,
      progressLabel:
        totalPoints >= 100 ? 'Earned' : `${Math.min(totalPoints, 100)} / 100 pts`,
    },
    {
      id: 'weekly-scholar',
      title: 'Weekly Scholar',
      description: 'Maintain an unbroken study habit for a full week.',
      requirement: 'Reach a 7-day study streak',
      category: 'streak',
      earned: longestStreak >= 7,
      progressLabel:
        longestStreak >= 7 ? 'Earned' : `${Math.min(longestStreak, 7)} / 7 days`,
    },
  ];
}

/**
 * Generates baseline point events from already-completed targets/tasks (used for seed/migration).
 */
export function buildPointEventsFromCompletions(
  studyTargets: StudyTarget[],
  tasks: TaskItem[]
): PointEvent[] {
  const events: PointEvent[] = [];

  studyTargets.forEach((target) => {
    if (!target.completed) return;
    const isoDate = parseFlexibleDateToIso(target.completedAt || target.targetDate) || getLocalIsoDate(0);
    events.push({
      id: `pts-target-${target.id}`,
      userId: target.userId,
      sourceId: `target:${target.id}`,
      kind: 'study_target',
      title: target.title,
      points: POINTS_PER_STUDY_TARGET,
      earnedAt: formatIsoDateLabel(isoDate),
      isoDate,
    });
  });

  tasks.forEach((task) => {
    if (task.status !== 'completed' || !task.assigneeId) return;
    const isoDate = parseFlexibleDateToIso(task.completedAt || task.updatedAt) || getLocalIsoDate(0);
    events.push({
      id: `pts-task-${task.id}`,
      userId: task.assigneeId,
      sourceId: `task:${task.id}`,
      kind: 'group_task',
      title: task.title,
      points: POINTS_PER_GROUP_TASK,
      earnedAt: formatIsoDateLabel(isoDate),
      isoDate,
    });
  });

  return events;
}
