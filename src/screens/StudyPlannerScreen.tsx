import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flame,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { BadgeCard, StreakDaysStrip } from '../components/GamificationCards';
import { AuthShell } from '../components/Layout';
import { Modal } from '../components/Modal';
import { TaskStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { StudyTarget } from '../types';
import {
  formatIsoDateLabel,
  formatMinutesLabel,
  getLocalIsoDate,
  parseFlexibleDateToIso,
} from '../utils/format';
import { POINTS_PER_GROUP_TASK, POINTS_PER_STUDY_TARGET } from '../utils/gamification';

const DURATION_PRESETS = [25, 45, 60, 90];

export const StudyPlannerScreen: React.FC = () => {
  const {
    state,
    currentUser,
    navigate,
    getUserGroups,
    createStudyTarget,
    updateStudyTarget,
    toggleStudyTarget,
    deleteStudyTarget,
    toggleTaskStatus,
    getUserGamification,
  } = useApp();

  const todayIso = getLocalIsoDate(0);
  const weekStartIso = getLocalIsoDate(-3);
  const weekEndIso = getLocalIsoDate(6);

  const [dateScope, setDateScope] = useState<'today' | 'week' | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newMinutes, setNewMinutes] = useState(45);
  const [newDate, setNewDate] = useState(todayIso);
  const [createError, setCreateError] = useState('');

  // Edit modal state
  const [editingTarget, setEditingTarget] = useState<StudyTarget | null>(null);
  const [editSubject, setEditSubject] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editMinutes, setEditMinutes] = useState(45);
  const [editDate, setEditDate] = useState(todayIso);
  const [editCompleted, setEditCompleted] = useState(false);
  const [editError, setEditError] = useState('');

  // Delete confirmation modal
  const [deletingTarget, setDeletingTarget] = useState<StudyTarget | null>(null);

  const userGroups = getUserGroups();
  const groupIds = useMemo(() => new Set(userGroups.map((g) => g.id)), [userGroups]);

  const myTargets = useMemo(() => {
    if (!currentUser) return [];
    return state.studyTargets
      .filter((t) => t.userId === currentUser.id)
      .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  }, [state.studyTargets, currentUser]);

  const myGroupTasks = useMemo(() => {
    if (!currentUser) return [];
    return state.tasks.filter((t) => t.assigneeId === currentUser.id && groupIds.has(t.groupId));
  }, [state.tasks, currentUser, groupIds]);

  const subjectSuggestions = useMemo(() => {
    const set = new Set<string>();
    userGroups.forEach((g) => set.add(`${g.courseCode} · ${g.name}`));
    myTargets.forEach((t) => set.add(t.subject));
    return Array.from(set);
  }, [userGroups, myTargets]);

  // Daily progress (Today's targets + tasks due today)
  const dailyStats = useMemo(() => {
    const todayTargets = myTargets.filter((t) => t.targetDate === todayIso);
    const todayTasks = myGroupTasks.filter((t) => parseFlexibleDateToIso(t.dueDate) === todayIso);
    const totalItems = todayTargets.length + todayTasks.length;
    const completedItems =
      todayTargets.filter((t) => t.completed).length +
      todayTasks.filter((t) => t.status === 'completed').length;
    const plannedMinutes = todayTargets.reduce((sum, t) => sum + t.plannedMinutes, 0);
    const completedMinutes = todayTargets
      .filter((t) => t.completed)
      .reduce((sum, t) => sum + t.plannedMinutes, 0);
    const pct = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
    return {
      totalItems,
      completedItems,
      targetCount: todayTargets.length,
      completedTargets: todayTargets.filter((t) => t.completed).length,
      plannedMinutes,
      completedMinutes,
      pct,
    };
  }, [myTargets, myGroupTasks, todayIso]);

  // Weekly progress (targets in current window + all assigned group tasks)
  const weeklyStats = useMemo(() => {
    const weekTargets = myTargets.filter((t) => t.targetDate >= weekStartIso && t.targetDate <= weekEndIso);
    const totalItems = weekTargets.length + myGroupTasks.length;
    const completedItems =
      weekTargets.filter((t) => t.completed).length +
      myGroupTasks.filter((t) => t.status === 'completed').length;
    const pct = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
    const plannedMinutes = weekTargets.reduce((sum, t) => sum + t.plannedMinutes, 0);
    const completedMinutes = weekTargets
      .filter((t) => t.completed)
      .reduce((sum, t) => sum + t.plannedMinutes, 0);
    return { totalItems, completedItems, pct, plannedMinutes, completedMinutes };
  }, [myTargets, myGroupTasks, weekStartIso, weekEndIso]);

  // Overall Completed vs Pending counts (study targets + assigned group tasks)
  const overallStats = useMemo(() => {
    const completedTargets = myTargets.filter((t) => t.completed).length;
    const pendingTargets = myTargets.length - completedTargets;
    const completedTasks = myGroupTasks.filter((t) => t.status === 'completed').length;
    const pendingTasks = myGroupTasks.length - completedTasks;
    const overdueTasks = myGroupTasks.filter((t) => t.status === 'overdue').length;
    const total = myTargets.length + myGroupTasks.length;
    const completed = completedTargets + completedTasks;
    const pending = pendingTargets + pendingTasks;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      total,
      completed,
      pending,
      completedTargets,
      pendingTargets,
      completedTasks,
      pendingTasks,
      overdueTasks,
      pct,
    };
  }, [myTargets, myGroupTasks]);

  // Subject-level progress breakdown
  const subjectBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { subject: string; completed: number; pending: number; plannedMinutes: number; completedMinutes: number }
    >();

    const ensureEntry = (subject: string) => {
      const existing = map.get(subject);
      if (existing) return existing;
      const created = { subject, completed: 0, pending: 0, plannedMinutes: 0, completedMinutes: 0 };
      map.set(subject, created);
      return created;
    };

    myTargets.forEach((t) => {
      const entry = ensureEntry(t.subject);
      entry.plannedMinutes += t.plannedMinutes;
      if (t.completed) {
        entry.completed += 1;
        entry.completedMinutes += t.plannedMinutes;
      } else {
        entry.pending += 1;
      }
    });

    myGroupTasks.forEach((task) => {
      const grp = state.groups.find((g) => g.id === task.groupId);
      const label = grp ? `${grp.courseCode} · ${grp.name}` : 'Study Group';
      const entry = ensureEntry(label);
      if (task.status === 'completed') {
        entry.completed += 1;
      } else {
        entry.pending += 1;
      }
    });

    return Array.from(map.values()).sort((a, b) => b.completed + b.pending - (a.completed + a.pending));
  }, [myTargets, myGroupTasks, state.groups]);

  const filteredTargets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myTargets.filter((t) => {
      const matchesScope =
        dateScope === 'all' ||
        (dateScope === 'today' && t.targetDate === todayIso) ||
        (dateScope === 'week' && t.targetDate >= weekStartIso && t.targetDate <= weekEndIso);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'completed' && t.completed) ||
        (statusFilter === 'pending' && !t.completed);
      const matchesSubject = subjectFilter === 'all' || t.subject === subjectFilter;
      const matchesQuery =
        !q || t.title.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q);
      return matchesScope && matchesStatus && matchesSubject && matchesQuery;
    });
  }, [myTargets, dateScope, statusFilter, subjectFilter, searchQuery, todayIso, weekStartIso, weekEndIso]);

  if (!currentUser) return null;

  const gamification = getUserGamification();

  const handleOpenCreate = () => {
    setCreateError('');
    setNewSubject(subjectSuggestions[0] || '');
    setNewTitle('');
    setNewMinutes(45);
    setNewDate(todayIso);
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    const res = await createStudyTarget({
      subject: newSubject,
      title: newTitle,
      plannedMinutes: newMinutes,
      targetDate: newDate,
    });
    if (!res.ok) {
      setCreateError(res.error || 'Could not save study target.');
      return;
    }
    setCreateOpen(false);
  };

  const handleOpenEdit = (target: StudyTarget) => {
    setEditingTarget(target);
    setEditSubject(target.subject);
    setEditTitle(target.title);
    setEditMinutes(target.plannedMinutes);
    setEditDate(target.targetDate);
    setEditCompleted(target.completed);
    setEditError('');
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTarget) return;
    setEditError('');
    const res = await updateStudyTarget(editingTarget.id, {
      subject: editSubject,
      title: editTitle,
      plannedMinutes: editMinutes,
      targetDate: editDate,
      completed: editCompleted,
    });
    if (!res.ok) {
      setEditError(res.error || 'Could not update study target.');
      return;
    }
    setEditingTarget(null);
  };

  const handleConfirmDelete = () => {
    if (!deletingTarget) return;
    deleteStudyTarget(deletingTarget.id);
    setDeletingTarget(null);
  };

  return (
    <AuthShell activeNav="planner">
      {/* Page Header */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-md">
            <Target className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Personal Study Planner</span>
          </div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Study planner &amp; progress
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Set daily study targets with planned duration and track completion across your subjects and group tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors self-start md:self-auto cursor-pointer"
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
          <span className="font-label text-label-lg whitespace-nowrap">Add study target</span>
        </button>
      </section>

      {/* Progress Tracking KPI Strip */}
      <section aria-label="Study progress summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {/* Daily Progress */}
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Today&apos;s progress
            </span>
            <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
              {dailyStats.pct}%
            </span>
          </div>
          <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {dailyStats.completedItems} / {dailyStats.totalItems}
          </div>
          <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
            <div
              className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-300"
              style={{ width: `${dailyStats.pct}%` }}
            />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {formatMinutesLabel(dailyStats.completedMinutes)} of {formatMinutesLabel(dailyStats.plannedMinutes)} studied today
          </span>
        </article>

        {/* Weekly Progress */}
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Weekly progress
            </span>
            <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
              {weeklyStats.pct}%
            </span>
          </div>
          <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {weeklyStats.completedItems} / {weeklyStats.totalItems}
          </div>
          <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
            <div
              className="h-full rounded-full bg-success transition-all duration-300"
              style={{ width: `${weeklyStats.pct}%` }}
            />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {formatMinutesLabel(weeklyStats.completedMinutes)} / {formatMinutesLabel(weeklyStats.plannedMinutes)} planned
          </span>
        </article>

        {/* Completed Items */}
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Completed study items
          </span>
          <div className="font-headline text-headline-md text-success tabular-nums">
            {overallStats.completed}
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {overallStats.completedTargets} targets · {overallStats.completedTasks} group tasks
          </span>
        </article>

        {/* Pending Items */}
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pending study items
          </span>
          <div className="font-headline text-headline-md text-warning tabular-nums">
            {overallStats.pending}
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {overallStats.pendingTargets} targets · {overallStats.pendingTasks} tasks
            {overallStats.overdueTasks > 0 ? ` (${overallStats.overdueTasks} overdue)` : ''}
          </span>
        </article>
      </section>

      {/* Main 12-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left 8 Columns: Daily Study Targets */}
        <section className="lg:col-span-8 flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filter targets by date">
              {(
                [
                  { key: 'all', label: `All (${myTargets.length})` },
                  { key: 'today', label: `Today (${dailyStats.targetCount})` },
                  { key: 'week', label: 'This week' },
                ] as const
              ).map((chip) => {
                const active = dateScope === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setDateScope(chip.key)}
                    className={`px-gutter-md py-1.5 rounded-full font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filter targets by status">
              {(
                [
                  { key: 'all', label: 'All status' },
                  { key: 'pending', label: 'Pending' },
                  { key: 'completed', label: 'Completed' },
                ] as const
              ).map((chip) => {
                const active = statusFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setStatusFilter(chip.key)}
                    className={`px-3 py-1.5 rounded-full font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary border border-light-primary/40 dark:border-dark-primary/40'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-gutter-sm">
            <div className="relative flex items-center flex-1">
              <Search
                className="w-4 h-4 absolute left-3.5 text-light-outline dark:text-dark-outline pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search study targets or subjects..."
                className="w-full rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-9 pr-4 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </div>

            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-4 py-2 font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="all">All subjects</option>
              {subjectSuggestions.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm overflow-hidden">
            <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Daily study targets
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {filteredTargets.length} {filteredTargets.length === 1 ? 'TARGET' : 'TARGETS'}
              </span>
            </header>

            {filteredTargets.length === 0 ? (
              <div className="p-gutter-xl text-center flex flex-col items-center gap-2">
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {myTargets.length === 0 ? 'No study targets planned yet' : 'No study targets match your filters'}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
                  {myTargets.length === 0
                    ? 'Add a daily target with subject, planned duration, and date to organize your study routine.'
                    : 'Try switching date scope or clearing the subject and search filters.'}
                </p>
                {myTargets.length === 0 && (
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="mt-2 px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
                  >
                    Create first study target
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
                {filteredTargets.map((target) => {
                  const isToday = target.targetDate === todayIso;
                  const isPastDue = !target.completed && target.targetDate < todayIso;
                  return (
                    <div
                      key={target.id}
                      className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low/50 dark:hover:bg-dark-surface-container/50 transition-colors"
                    >
                      <div className="flex items-start gap-gutter-md min-w-0">
                        <input
                          type="checkbox"
                          checked={target.completed}
                          onChange={() => toggleStudyTarget(target.id)}
                          aria-label={`Mark ${target.title} complete`}
                          className="mt-1 w-4 h-4 rounded-sm border-light-outline text-light-primary focus:ring-light-primary cursor-pointer shrink-0"
                        />
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-gutter-xs">
                            <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-mono text-mono-sm">
                              {target.subject}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm tabular-nums">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              {formatMinutesLabel(target.plannedMinutes)}
                            </span>
                          </div>
                          <span
                            className={`font-title text-title-md ${
                              target.completed
                                ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                : 'text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {target.title}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {isToday ? `Today · ${formatIsoDateLabel(target.targetDate)}` : formatIsoDateLabel(target.targetDate)}
                            </span>
                            {target.completed && target.completedAt && (
                              <span>· Completed {formatIsoDateLabel(target.completedAt)}</span>
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-gutter-sm self-end sm:self-center shrink-0">
                        {target.completed ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Completed</span>
                          </span>
                        ) : isPastDue ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-md whitespace-nowrap">
                            <span>Past target</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-md whitespace-nowrap">
                            <span>Planned</span>
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenEdit(target)}
                          aria-label={`Edit ${target.title}`}
                          className="w-8 h-8 rounded-full text-light-outline hover:text-light-primary dark:hover:text-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTarget(target)}
                          aria-label={`Delete ${target.title}`}
                          className="w-8 h-8 rounded-full text-light-outline hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </article>
        </section>

        {/* Right 4 Columns: Subject Breakdown & Assigned Group Tasks */}
        <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">
          {/* Subject Progress Breakdown */}
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Progress by subject
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {overallStats.pct}% OVERALL
              </span>
            </header>

            {subjectBreakdown.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Add study targets or join a study group to see subject-level completion rates.
              </p>
            ) : (
              <ul className="flex flex-col gap-gutter-md">
                {subjectBreakdown.map((item) => {
                  const total = item.completed + item.pending;
                  const pct = total > 0 ? Math.round((item.completed / total) * 100) : 0;
                  return (
                    <li key={item.subject} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {item.subject}
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                          {item.completed}/{total} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                        <div
                          className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {item.pending} pending
                        {item.plannedMinutes > 0 ? ` · ${formatMinutesLabel(item.plannedMinutes)} planned` : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>

          {/* Assigned Group Tasks Sync */}
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Assigned group tasks
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {overallStats.completedTasks}/{myGroupTasks.length}
              </span>
            </header>

            {myGroupTasks.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No group tasks assigned to you right now.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {myGroupTasks.map((task) => {
                  const groupName = state.groups.find((g) => g.id === task.groupId)?.courseCode ?? 'GROUP';
                  const isDone = task.status === 'completed';
                  return (
                    <div
                      key={task.id}
                      className="p-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => toggleTaskStatus(task.id)}
                          aria-label={`Mark ${task.title} complete`}
                          className="mt-1 w-4 h-4 rounded-sm border-light-outline text-light-primary focus:ring-light-primary cursor-pointer shrink-0"
                        />
                        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'group_tasks', groupId: task.groupId })}
                            className={`text-left font-label text-label-md hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer ${
                              isDone
                                ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                : 'text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {task.title}
                          </button>
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {groupName} · Due {task.dueDate}
                            </span>
                            <TaskStatusBadge status={task.status} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate({ name: 'dashboard' })}
              className="inline-flex items-center gap-1 font-label text-label-md text-light-primary dark:text-dark-primary hover:underline self-start cursor-pointer"
            >
              <span>Back to dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </article>
        </aside>
      </div>

      {/* Study Streaks, Points & Badges Section */}
      <section aria-label="Study streaks, points, and badges" className="flex flex-col gap-gutter-lg pt-gutter-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
          {/* Streak & Active Study Days Card */}
          <article className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
            <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-md bg-warning-container text-on-warning-container inline-flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    Study streak &amp; active days
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Tracks consecutive days with at least one completed study target or group task.
                  </p>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full font-label text-label-md whitespace-nowrap ${
                  gamification.streak.studiedToday
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-warning-container text-on-warning-container'
                }`}
              >
                {gamification.streak.studiedToday ? 'Active today' : 'Complete 1 item today'}
              </span>
            </header>

            <div className="grid grid-cols-3 gap-gutter-md">
              <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-0.5">
                <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {gamification.streak.currentStreak} {gamification.streak.currentStreak === 1 ? 'day' : 'days'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Current streak
                </span>
              </div>
              <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-0.5">
                <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {gamification.streak.longestStreak} {gamification.streak.longestStreak === 1 ? 'day' : 'days'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Longest streak
                </span>
              </div>
              <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-0.5">
                <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {gamification.streak.activeDaysCount} {gamification.streak.activeDaysCount === 1 ? 'day' : 'days'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Active study days
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Last 14 days activity
              </span>
              <StreakDaysStrip days={gamification.streak.recent14Days} />
            </div>
          </article>

          {/* Points & Recent Rewards Card */}
          <article className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-sm">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-md bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary inline-flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    Study points
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    +{POINTS_PER_STUDY_TARGET} pts per target · +{POINTS_PER_GROUP_TASK} pts per group task
                  </p>
                </div>
              </div>
              <div className="font-headline text-headline-lg text-light-primary dark:text-dark-primary tabular-nums shrink-0">
                {gamification.totalPoints}
              </div>
            </header>

            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Recent point awards
              </span>
              {gamification.recentPoints.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                  Complete a daily study target or group task to earn your first points.
                </p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {gamification.recentPoints.slice(0, 4).map((ev) => (
                    <li
                      key={ev.id}
                      className="px-3 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-between gap-2"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                          {ev.title}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {ev.kind === 'study_target' ? 'Study target' : 'Group task'} · {ev.earnedAt}
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-success shrink-0 tabular-nums">
                        +{ev.points} pts
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        </div>

        {/* Earned & Locked Badges Showcase */}
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-md bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary inline-flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  Badges &amp; milestones
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Unlock badges by completing study targets, group tasks, and consecutive study days.
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-mono text-mono-sm tabular-nums">
              {gamification.earnedBadgesCount} / {gamification.badges.length} EARNED
            </span>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {gamification.badges.map((badge) => (
              <BadgeCard key={badge.id} badge={badge} />
            ))}
          </div>
        </article>
      </section>

      {/* Create Study Target Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} titleId="planner-create-title">
        <form onSubmit={handleCreateSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="planner-create-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Add daily study target
          </h3>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Subject</span>
            <input
              type="text"
              required
              list="planner-subject-options"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="e.g. CS-301 · Data Structures"
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
            <datalist id="planner-subject-options">
              {subjectSuggestions.map((subj) => (
                <option key={subj} value={subj} />
              ))}
            </datalist>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Study target
            </span>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Solve 5 dynamic programming problems"
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Planned duration (min)
              </span>
              <input
                type="number"
                min={5}
                max={600}
                required
                value={newMinutes}
                onChange={(e) => setNewMinutes(Number(e.target.value))}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Target date
              </span>
              <input
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1">
              Quick duration:
            </span>
            {DURATION_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setNewMinutes(mins)}
                className={`px-2.5 py-1 rounded-full font-mono text-mono-sm cursor-pointer ${
                  newMinutes === mins
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>

          {createError && (
            <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {createError}
            </div>
          )}

          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Save target
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Study Target Modal */}
      <Modal open={!!editingTarget} onClose={() => setEditingTarget(null)} titleId="planner-edit-title">
        <form onSubmit={handleEditSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="planner-edit-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Edit study target
          </h3>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Subject</span>
            <input
              type="text"
              required
              list="planner-subject-options"
              value={editSubject}
              onChange={(e) => setEditSubject(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Study target
            </span>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Planned duration (min)
              </span>
              <input
                type="number"
                min={5}
                max={600}
                required
                value={editMinutes}
                onChange={(e) => setEditMinutes(Number(e.target.value))}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Target date
              </span>
              <input
                type="date"
                required
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={editCompleted}
              onChange={(e) => setEditCompleted(e.target.checked)}
              className="w-4 h-4 rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
            />
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Mark as completed
            </span>
          </label>

          {editError && (
            <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {editError}
            </div>
          )}

          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setEditingTarget(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Update target
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal open={!!deletingTarget} onClose={() => setDeletingTarget(null)} titleId="planner-del-title">
        <div className="flex flex-col gap-gutter-md">
          <h3 id="planner-del-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Delete study target?
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            &ldquo;{deletingTarget?.title}&rdquo; will be removed from your personal study planner.
          </p>
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setDeletingTarget(null)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="px-gutter-lg py-2 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-lg cursor-pointer"
            >
              Delete target
            </button>
          </div>
        </div>
      </Modal>
    </AuthShell>
  );
};
