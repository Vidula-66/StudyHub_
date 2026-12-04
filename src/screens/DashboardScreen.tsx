import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, Award, Flame, Plus, Sparkles } from 'lucide-react';
import { StreakDaysStrip } from '../components/GamificationCards';
import { AuthShell } from '../components/Layout';
import { SafeImage } from '../components/MediaImage';
import { TaskStatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { getFirstName, getLocalIsoDate } from '../utils/format';
import { DEFAULT_GROUP_COVER, getGroupCoverImage } from '../utils/media';

export const DashboardScreen: React.FC = () => {
  const {
    state,
    currentUser,
    navigate,
    getUserGroups,
    getGroupMembers,
    toggleTaskStatus,
    joinByInviteCode,
    completeOnboarding,
    getUserGamification,
  } = useApp();

  const inviteInputRef = useRef<HTMLInputElement>(null);
  const [inviteCode, setInviteCode] = useState('');
  const [inviteError, setInviteError] = useState('');

  const userGroups = getUserGroups();
  const groupIds = useMemo(() => new Set(userGroups.map((g) => g.id)), [userGroups]);

  const myTasks = useMemo(() => {
    if (!currentUser) return [];
    return state.tasks.filter((t) => t.assigneeId === currentUser.id && groupIds.has(t.groupId));
  }, [state.tasks, currentUser, groupIds]);

  // All tasks across user's groups for weekly summary (matching Stitch 9 / 13 style dynamic math)
  const allGroupTasks = useMemo(
    () => state.tasks.filter((t) => groupIds.has(t.groupId)),
    [state.tasks, groupIds]
  );

  const openMyTasksCount = myTasks.filter((t) => t.status !== 'completed').length;
  const completedCount = allGroupTasks.filter((t) => t.status === 'completed').length;
  const totalCount = allGroupTasks.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const sharedResourcesCount = useMemo(
    () => state.resources.filter((r) => groupIds.has(r.groupId)).length,
    [state.resources, groupIds]
  );

  const todayIso = getLocalIsoDate(0);
  const myTodayTargets = useMemo(() => {
    if (!currentUser) return [];
    return state.studyTargets.filter((t) => t.userId === currentUser.id && t.targetDate === todayIso);
  }, [state.studyTargets, currentUser, todayIso]);

  const completedTodayTargets = myTodayTargets.filter((t) => t.completed).length;
  const dailyTargetPct =
    myTodayTargets.length > 0 ? Math.round((completedTodayTargets / myTodayTargets.length) * 100) : 0;

  const gamification = getUserGamification();

  if (!currentUser) return null;

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');
    const res = await joinByInviteCode(inviteCode);
    if (!res.ok) {
      setInviteError(res.error || 'Unable to join with that invite code.');
      return;
    }
    if (res.data) {
      setInviteCode('');
      navigate({ name: 'group_workspace', groupId: res.data.id });
    }
  };

  return (
    <AuthShell activeNav="dashboard">
      {/* Optional First-Time Onboarding Banner (FR-AUTH-04) */}
      {!currentUser.onboardingCompleted && (
        <section className="bg-light-surface-container-low dark:bg-dark-surface-container border border-light-primary/30 dark:border-dark-primary/30 rounded-lg p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-md bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Finish setting up your student workspace
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Create a study group, enter an invite code like <span className="font-mono">CS301-AVL9</span>, or confirm your academic details.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={() => navigate({ name: 'profile' })}
              className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-lowest dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Review profile
            </button>
            <button
              type="button"
              onClick={completeOnboarding}
              className="px-3.5 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
            >
              Skip
            </button>
          </div>
        </section>
      )}

      {/* Page Header & Primary Actions */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Welcome back, {getFirstName(currentUser.name)}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            You have{' '}
            <span className="font-label text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {openMyTasksCount} open {openMyTasksCount === 1 ? 'task' : 'tasks'}
            </span>{' '}
            across{' '}
            <span className="font-label text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {userGroups.length} active study {userGroups.length === 1 ? 'group' : 'groups'}
            </span>{' '}
            this week.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => inviteInputRef.current?.focus()}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors cursor-pointer"
          >
            <span className="font-label text-label-lg whitespace-nowrap">Join with code</span>
          </button>

          <button
            type="button"
            onClick={() => navigate({ name: 'create_join' })}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors cursor-pointer"
          >
            <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
            <span className="font-label text-label-lg whitespace-nowrap">Create study group</span>
          </button>
        </div>
      </section>

      {/* 12-Column Asymmetric Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left 8 Columns: Active Study Groups + Assigned Tasks */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-xl">
          {/* Study Groups Section */}
          <section className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-md">
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Your study groups
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {userGroups.length} ACTIVE
              </span>
            </div>

            {userGroups.length === 0 ? (
              <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-xl text-center flex flex-col items-center gap-3">
                <SafeImage
                  src="/images/empty-groups.svg"
                  fallbackSrc={DEFAULT_GROUP_COVER}
                  alt="Illustration of an empty study group workspace"
                  className="w-44 h-auto rounded-md object-contain"
                />
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  No active study groups yet
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
                  Create a private group for your subject or enter an invite code like <span className="font-mono">CS301-AVL9</span> on the right.
                </p>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'create_join' })}
                  className="mt-1 px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
                >
                  Create your first group
                </button>
              </article>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
                {userGroups.map((group, idx) => {
                  const membersCount = getGroupMembers(group.id).length;
                  const resCount = state.resources.filter((r) => r.groupId === group.id).length;
                  const roleLabel = group.ownerId === currentUser.id ? 'Owner' : 'Member';
                  const isWide = userGroups.length % 2 === 1 && idx === userGroups.length - 1;
                  const coverSrc = getGroupCoverImage(group);

                  if (isWide) {
                    return (
                      <button
                        key={group.id}
                        type="button"
                        onClick={() => navigate({ name: 'group_workspace', groupId: group.id })}
                        className="text-left h-full md:col-span-2 group bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg overflow-hidden shadow-sm hover:border-light-primary/50 hover:bg-light-surface-container-low/40 dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors flex flex-col sm:flex-row items-stretch cursor-pointer"
                      >
                        <div className="w-full sm:w-48 aspect-[16/8] sm:aspect-auto bg-light-surface-container-low dark:bg-dark-surface-container border-b sm:border-b-0 sm:border-r border-light-outline-variant/40 dark:border-dark-outline-variant/40 shrink-0 overflow-hidden">
                          <SafeImage
                            src={coverSrc}
                            fallbackSrc={DEFAULT_GROUP_COVER}
                            alt={`${group.name} study group cover`}
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300 dark:brightness-95"
                          />
                        </div>
                        <div className="flex-1 p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md min-w-0">
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-gutter-sm">
                              <span className="px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-mono text-mono-sm">
                                {group.courseCode}
                              </span>
                              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                                {group.name}
                              </h3>
                            </div>
                            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {group.description}
                            </p>
                          </div>
                          <div className="flex items-center gap-gutter-md shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            <span className="font-body text-body-sm tabular-nums whitespace-nowrap">
                              {membersCount} members · {resCount} resources
                            </span>
                            <ArrowRight
                              className="w-[18px] h-[18px] group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors"
                              aria-hidden="true"
                            />
                          </div>
                        </div>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => navigate({ name: 'group_workspace', groupId: group.id })}
                      className="text-left h-full group bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg overflow-hidden shadow-sm hover:border-light-primary/50 hover:bg-light-surface-container-low/40 dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors flex flex-col justify-between cursor-pointer"
                    >
                      <div className="w-full aspect-[16/7] bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 overflow-hidden shrink-0">
                        <SafeImage
                          src={coverSrc}
                          fallbackSrc={DEFAULT_GROUP_COVER}
                          alt={`${group.name} study group cover`}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300 dark:brightness-95"
                        />
                      </div>
                      <div className="flex-1 w-full p-gutter-lg flex flex-col justify-between gap-gutter-md">
                        <div className="flex flex-col gap-gutter-sm w-full">
                          <header className="flex items-start justify-between gap-gutter-sm w-full">
                            <span className="px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-mono text-mono-sm">
                              {group.courseCode}
                            </span>
                            <span className="inline-flex items-center gap-1 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {roleLabel}
                            </span>
                          </header>
                          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                            {group.name}
                          </h3>
                          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {group.description}
                          </p>
                        </div>
                        <footer className="flex items-center justify-between w-full pt-gutter-sm border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          <span className="font-body text-body-sm tabular-nums">
                            {membersCount} members · {resCount} resources
                          </span>
                          <ArrowRight
                            className="w-[18px] h-[18px] group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors"
                            aria-hidden="true"
                          />
                        </footer>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Assigned Tasks Section */}
          <section className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-md">
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Assigned to you
              </h2>
              {userGroups[0] && (
                <button
                  type="button"
                  onClick={() => navigate({ name: 'group_workspace', groupId: userGroups[0].id })}
                  className="font-label text-label-lg text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                >
                  Open workspace
                </button>
              )}
            </div>

            <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg shadow-sm divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
              {myTasks.length === 0 ? (
                <div className="p-gutter-lg text-center flex flex-col items-center gap-2">
                  <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    No tasks assigned to you right now
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Open any study group to create tasks or assign coursework to yourself.
                  </p>
                </div>
              ) : (
                myTasks.map((task) => {
                  const groupName = state.groups.find((g) => g.id === task.groupId)?.name ?? 'Study Group';
                  const isDone = task.status === 'completed';
                  return (
                    <div
                      key={task.id}
                      className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
                    >
                      <div className="flex items-start gap-gutter-md">
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => toggleTaskStatus(task.id)}
                          aria-label={`Mark ${task.title} complete`}
                          className="mt-1 w-4 h-4 rounded-sm border-light-outline dark:border-dark-outline text-light-primary focus:ring-light-primary cursor-pointer"
                        />
                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'group_tasks', groupId: task.groupId })}
                            className={`text-left font-title text-title-md hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer ${
                              isDone
                                ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                : 'text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {task.title}
                          </button>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {groupName} · {isDone ? `Completed ${task.completedAt || task.updatedAt}` : `Due ${task.dueDate}`}
                          </span>
                        </div>
                      </div>
                      <TaskStatusBadge status={task.status} />
                    </div>
                  );
                })
              )}
            </article>
          </section>
        </div>

        {/* Right 4 Columns: Join with Invite Code + Weekly Summary */}
        <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">
          {/* Join Group Card */}
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <header className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Join a study group
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Enter the invite code shared by your group owner (e.g. <span className="font-mono">CS305-NET1</span>).
              </p>
            </header>

            <form onSubmit={handleJoinSubmit} className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Invite code
                </span>
                <input
                  ref={inviteInputRef}
                  type="text"
                  value={inviteCode}
                  onChange={(e) => {
                    setInviteCode(e.target.value);
                    if (inviteError) setInviteError('');
                  }}
                  placeholder="e.g. CS305-NET1"
                  className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                />
              </label>

              {inviteError && (
                <div
                  role="alert"
                  className="p-3 rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm"
                >
                  {inviteError}
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors cursor-pointer"
              >
                <span className="font-label text-label-lg">Accept invite</span>
              </button>
            </form>
          </article>

          {/* Weekly Progress Summary */}
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="rounded-md overflow-hidden border border-light-outline-variant/40 dark:border-dark-outline-variant/40 bg-light-surface-container-low dark:bg-dark-surface-container">
              <SafeImage
                src="/images/dashboard-study.jpg"
                fallbackSrc="/images/empty-groups.svg"
                alt="Illustration of a student study desk with progress bars and checklists"
                className="w-full aspect-[16/9] max-h-36 object-cover block dark:brightness-95"
              />
            </div>

            <header className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                This week&apos;s progress
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {progressPct}%
              </span>
            </header>

            <div className="w-full h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
              <div
                className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
              <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-0.5">
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {completedCount} / {totalCount}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Tasks completed
                </span>
              </div>
              <div className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-0.5">
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {sharedResourcesCount}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Resources shared
                </span>
              </div>
            </div>

            <div className="pt-gutter-sm border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Today&apos;s study targets
                </span>
                <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                  {completedTodayTargets} / {myTodayTargets.length} ({dailyTargetPct}%)
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate({ name: 'planner' })}
                className="inline-flex items-center gap-1 font-label text-label-md text-light-primary dark:text-dark-primary hover:underline self-start cursor-pointer"
              >
                <span>Open study planner</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Study Streak & Rewards Summary */}
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-md bg-warning-container text-on-warning-container inline-flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4" aria-hidden="true" />
                </span>
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Streak &amp; rewards
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-mono text-mono-sm tabular-nums">
                {gamification.totalPoints} PTS
              </span>
            </header>

            <div className="grid grid-cols-3 gap-gutter-xs text-center">
              <div className="p-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {gamification.streak.currentStreak}d
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Current
                </div>
              </div>
              <div className="p-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {gamification.streak.longestStreak}d
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Longest
                </div>
              </div>
              <div className="p-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container">
                <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {gamification.streak.activeDaysCount}d
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Active days
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Last 7 days
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {gamification.streak.studiedToday ? 'Studied today' : 'Pending today'}
                </span>
              </div>
              <StreakDaysStrip days={gamification.streak.recent7Days} compact />
            </div>

            <div className="pt-gutter-sm border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                <Award className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                {gamification.earnedBadgesCount} / {gamification.badges.length} badges earned
              </span>
              <button
                type="button"
                onClick={() => navigate({ name: 'planner' })}
                className="inline-flex items-center gap-1 font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                <span>View all</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        </aside>
      </div>
    </AuthShell>
  );
};
