import { gamificationRepository } from '../repositories/gamification.repository.js';
import { groupRepository } from '../repositories/group.repository.js';
import { plannerRepository } from '../repositories/planner.repository.js';
import { taskRepository } from '../repositories/task.repository.js';
import { formatIsoDateLabel, getLocalIsoDate, parseFlexibleDateToIso } from '../utils/date.js';

export const POINTS_PER_STUDY_TARGET = 20;
export const POINTS_PER_GROUP_TASK = 30;

function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function diffIsoDays(earlierIso, laterIso) {
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / (24 * 60 * 60 * 1000));
}

function buildDayCell(isoDate, activeSet, todayIso) {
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

export function computeStudyStreak(studyTargets, completedTasks) {
  const todayIso = getLocalIsoDate(0);
  const yesterdayIso = getLocalIsoDate(-1);
  const activeSet = new Set();

  studyTargets.forEach((target) => {
    if (!target.completed) return;
    const dateIso = parseFlexibleDateToIso(target.completedAt || target.targetDate);
    if (dateIso && dateIso <= todayIso) activeSet.add(dateIso);
  });

  completedTasks.forEach((task) => {
    if (task.status !== 'completed') return;
    const dateIso = parseFlexibleDateToIso(task.completedAt || task.updatedAt);
    if (dateIso && dateIso <= todayIso) activeSet.add(dateIso);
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
    running = i === 0 ? 1 : diffIsoDays(activeDates[i - 1], activeDates[i]) === 1 ? running + 1 : 1;
    if (running > longestStreak) longestStreak = running;
  }
  longestStreak = Math.max(longestStreak, currentStreak);

  const recent7Days = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    recent7Days.push(buildDayCell(getLocalIsoDate(offset), activeSet, todayIso));
  }

  const recent14Days = [];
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

export function evaluateStudyBadges({ completedTargetsCount, completedTasksCount, longestStreak, totalPoints }) {
  return [
    {
      id: 'first-step',
      title: 'First Step',
      description: 'Set and finish your first daily study target.',
      requirement: 'Complete 1 daily study target',
      category: 'targets',
      earned: completedTargetsCount >= 1,
      progressLabel: completedTargetsCount >= 1 ? 'Earned' : `${completedTargetsCount} / 1 target`,
    },
    {
      id: 'team-contributor',
      title: 'Team Contributor',
      description: 'Help your study group move forward on shared coursework.',
      requirement: 'Complete 1 group task',
      category: 'tasks',
      earned: completedTasksCount >= 1,
      progressLabel: completedTasksCount >= 1 ? 'Earned' : `${completedTasksCount} / 1 task`,
    },
    {
      id: 'streak-3',
      title: '3-Day Streak',
      description: 'Build momentum by studying on three consecutive days.',
      requirement: 'Reach a 3-day study streak',
      category: 'streak',
      earned: longestStreak >= 3,
      progressLabel: longestStreak >= 3 ? 'Earned' : `${Math.min(longestStreak, 3)} / 3 days`,
    },
    {
      id: 'target-finisher',
      title: 'Target Finisher',
      description: 'Stay consistent with your personal daily study schedule.',
      requirement: 'Complete 5 daily study targets',
      category: 'targets',
      earned: completedTargetsCount >= 5,
      progressLabel: completedTargetsCount >= 5 ? 'Earned' : `${Math.min(completedTargetsCount, 5)} / 5 targets`,
    },
    {
      id: 'century-club',
      title: 'Century Club',
      description: 'Accumulate rewards across daily targets and group tasks.',
      requirement: 'Earn 100 study points',
      category: 'points',
      earned: totalPoints >= 100,
      progressLabel: totalPoints >= 100 ? 'Earned' : `${Math.min(totalPoints, 100)} / 100 pts`,
    },
    {
      id: 'weekly-scholar',
      title: 'Weekly Scholar',
      description: 'Maintain an unbroken study habit for a full week.',
      requirement: 'Reach a 7-day study streak',
      category: 'streak',
      earned: longestStreak >= 7,
      progressLabel: longestStreak >= 7 ? 'Earned' : `${Math.min(longestStreak, 7)} / 7 days`,
    },
  ];
}

export function createGamificationService({
  plannersRepo = plannerRepository,
  tasksRepo = taskRepository,
  groupsRepo = groupRepository,
  gamificationRepo = gamificationRepository,
} = {}) {
  return {
    async getUserSummary(userId) {
      const [targets, groups, pointEvents] = await Promise.all([
        plannersRepo.listByUser(userId),
        groupsRepo.findGroupsByUser(userId),
        gamificationRepo.listPointEventsByUser(userId),
      ]);
      const groupIds = groups.map((g) => g.id);
      const assignedTasks = await tasksRepo.listAssignedToUser(userId, groupIds);
      const completedTasks = assignedTasks.filter((t) => t.status === 'completed');
      const completedTargets = targets.filter((t) => t.completed);

      const streak = computeStudyStreak(targets, completedTasks);
      const totalPoints = pointEvents.reduce((sum, ev) => sum + ev.points, 0);
      const badges = evaluateStudyBadges({
        completedTargetsCount: completedTargets.length,
        completedTasksCount: completedTasks.length,
        longestStreak: streak.longestStreak,
        totalPoints,
      });

      return {
        streak,
        totalPoints,
        badges,
        earnedBadgesCount: badges.filter((b) => b.earned).length,
        recentPoints: pointEvents.slice(0, 6),
      };
    },
  };
}

export const gamificationService = createGamificationService();
