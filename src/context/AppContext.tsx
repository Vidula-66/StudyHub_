import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  api,
  ApiError,
  GamificationSummaryResponse,
  getAuthToken,
  GroupMemberItem,
  setAuthToken,
} from '../api/client';
import {
  ActivityEvent,
  AppRoute,
  AppState,
  AuditEvent,
  Membership,
  ModerationReport,
  PointEvent,
  ResourceItem,
  ResourceType,
  StudyGroup,
  StudyTarget,
  TaskItem,
  ThemeMode,
  User,
} from '../types';
import {
  computeStudyStreak,
  evaluateStudyBadges,
  getUserTotalPoints,
  StudyBadge,
  StudyStreakSummary,
} from '../utils/gamification';
import { formatDisplayDate, formatDisplayDateTime } from '../utils/format';

const THEME_STORAGE_KEY = 'studyhub_theme_v1';

const DEMO_STUDENT_PASSWORDS: Record<string, string> = import.meta.env.DEV
  ? {
      'aarav.sharma@campus.edu.in': 'password123',
      'priya.nair@campus.edu.in': 'password123',
      'rohan.verma@campus.edu.in': 'password123',
    }
  : {};

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface AdminMetrics {
  openReportsCount: number;
  reportsLast7DaysCount: number;
  wasgCount: number;
  studentCount: number;
  auditEventsCount: number;
}

interface AppContextValue {
  state: AppState;
  currentUser: User | null;
  route: AppRoute;
  isOnline: boolean;
  isHydrating: boolean;
  adminMetrics: AdminMetrics | null;
  adminOverviewLoading: boolean;
  adminOverviewError: string;
  toasts: ToastMessage[];
  pendingInviteCode: string;
  clearPendingInviteCode: () => void;
  navigate: (nextRoute: AppRoute) => void;
  pushToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;

  // Auth
  signIn: (email: string, password: string) => Promise<ActionResult<User>>;
  register: (name: string, email: string, password: string, academicContext?: string) => Promise<ActionResult<User>>;
  signOut: () => Promise<void>;
  switchDemoAccount: (email: string) => Promise<ActionResult<User>>;
  completeOnboarding: () => Promise<void>;
  updateProfile: (name: string, academicContext: string) => Promise<ActionResult>;
  requestAccountDeletion: () => Promise<ActionResult>;

  // Groups & Memberships
  getUserGroups: (userId?: string) => StudyGroup[];
  getGroupMembers: (groupId: string) => GroupMemberItem[];
  isGroupMember: (groupId: string, userId?: string) => boolean;
  isGroupOwner: (groupId: string, userId?: string) => boolean;
  createGroup: (input: { name: string; courseCode: string; description: string; isPrivate: boolean }) => Promise<ActionResult<StudyGroup>>;
  joinByInviteCode: (code: string) => Promise<ActionResult<StudyGroup>>;
  rotateInviteCode: (groupId: string) => Promise<ActionResult<string>>;
  transferOwnership: (groupId: string, newOwnerId: string) => Promise<ActionResult>;
  removeMember: (groupId: string, memberUserId: string) => Promise<ActionResult>;
  leaveGroup: (groupId: string) => Promise<ActionResult>;

  // Tasks
  createTask: (groupId: string, input: { title: string; description?: string; assigneeId: string | null; dueDate: string }) => Promise<ActionResult<TaskItem>>;
  updateTask: (taskId: string, patch: Partial<Pick<TaskItem, 'title' | 'description' | 'assigneeId' | 'dueDate' | 'status'>>) => Promise<ActionResult>;
  toggleTaskStatus: (taskId: string) => Promise<ActionResult>;
  deleteTask: (taskId: string) => Promise<ActionResult>;

  // Study Planner Targets
  createStudyTarget: (input: { subject: string; title: string; plannedMinutes: number; targetDate: string }) => Promise<ActionResult<StudyTarget>>;
  updateStudyTarget: (
    targetId: string,
    patch: Partial<Pick<StudyTarget, 'subject' | 'title' | 'plannedMinutes' | 'targetDate' | 'completed'>>
  ) => Promise<ActionResult>;
  toggleStudyTarget: (targetId: string) => Promise<ActionResult>;
  deleteStudyTarget: (targetId: string) => Promise<ActionResult>;

  // Streaks, Points & Badges
  getUserGamification: (userId?: string) => {
    streak: StudyStreakSummary;
    totalPoints: number;
    badges: StudyBadge[];
    earnedBadgesCount: number;
    recentPoints: PointEvent[];
  };

  // Resources
  addResource: (
    groupId: string,
    input: { title: string; type: ResourceType; urlOrRef: string; fileSizeLabel: string; file?: File | null }
  ) => Promise<ActionResult<ResourceItem>>;
  updateResource: (resourceId: string, patch: { title: string; urlOrRef: string }) => Promise<ActionResult>;
  deleteResource: (resourceId: string) => Promise<ActionResult>;
  downloadResource: (resource: ResourceItem) => Promise<void>;

  // Moderation & Admin
  submitReport: (input: { groupId?: string; resourceId?: string; title: string; category: ModerationReport['category'] }) => Promise<ActionResult<ModerationReport>>;
  refreshAdminOverview: () => Promise<ActionResult>;
  applyModerationAction: (reportId: string, action: string, reason: string) => Promise<ActionResult>;
  updateAdminUserStatus: (userId: string, status: 'active' | 'suspended', reason: string) => Promise<ActionResult>;
  updateAdminGroupInvite: (groupId: string, inviteRevoked: boolean, reason: string) => Promise<ActionResult>;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function createEmptyState(theme: ThemeMode = loadSavedTheme()): AppState {
  return {
    users: [],
    currentUserId: null,
    groups: [],
    memberships: [],
    tasks: [],
    studyTargets: [],
    pointEvents: [],
    resources: [],
    activities: [],
    reports: [],
    auditEvents: [],
    theme,
  };
}

function normalizeGroup(g: StudyGroup): StudyGroup {
  return { ...g, createdAt: formatDisplayDate(g.createdAt) };
}

function normalizeTask(t: TaskItem): TaskItem {
  return { ...t, updatedAt: formatDisplayDate(t.updatedAt) };
}

function normalizeResource(r: ResourceItem): ResourceItem {
  return { ...r, createdAt: formatDisplayDate(r.createdAt) };
}

function normalizeActivity(a: ActivityEvent & { createdAt?: string }): ActivityEvent {
  return {
    ...a,
    timestamp: a.timestamp || formatDisplayDateTime(a.createdAt),
  };
}

function normalizeReport(r: ModerationReport): ModerationReport {
  return { ...r, createdAt: formatDisplayDate(r.createdAt) };
}

function normalizeAudit(a: AuditEvent): AuditEvent {
  return {
    ...a,
    timestamp: a.timestamp || formatDisplayDateTime(a.createdAt),
  };
}

function toErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function parseRouteFromLocation(): AppRoute {
  const path = window.location.pathname;
  if (path === '/dashboard') return { name: 'dashboard' };
  if (path === '/planner') return { name: 'planner' };
  if (path === '/groups/new') return { name: 'create_join' };
  if (path === '/profile') return { name: 'profile' };
  if (path === '/admin') return { name: 'admin' };

  const tasksMatch = path.match(/^\/groups\/([^/]+)\/tasks$/);
  if (tasksMatch) return { name: 'group_tasks', groupId: decodeURIComponent(tasksMatch[1]) };

  const resMatch = path.match(/^\/groups\/([^/]+)\/resources$/);
  if (resMatch) return { name: 'group_resources', groupId: decodeURIComponent(resMatch[1]) };

  const memMatch = path.match(/^\/groups\/([^/]+)\/members$/);
  if (memMatch) return { name: 'group_members', groupId: decodeURIComponent(memMatch[1]) };

  const grpMatch = path.match(/^\/groups\/([^/]+)$/);
  if (grpMatch) return { name: 'group_workspace', groupId: decodeURIComponent(grpMatch[1]) };

  return { name: 'landing' };
}

function routeToPath(route: AppRoute): string {
  switch (route.name) {
    case 'landing':
      return '/';
    case 'dashboard':
      return '/dashboard';
    case 'planner':
      return '/planner';
    case 'create_join':
      return '/groups/new';
    case 'group_workspace':
      return `/groups/${encodeURIComponent(route.groupId)}`;
    case 'group_tasks':
      return `/groups/${encodeURIComponent(route.groupId)}/tasks`;
    case 'group_resources':
      return `/groups/${encodeURIComponent(route.groupId)}/resources`;
    case 'group_members':
      return `/groups/${encodeURIComponent(route.groupId)}/members`;
    case 'profile':
      return '/profile';
    case 'admin':
      return '/admin';
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => createEmptyState());
  const [gamificationSummary, setGamificationSummary] = useState<GamificationSummaryResponse | null>(null);
  const [adminMetrics, setAdminMetrics] = useState<AdminMetrics | null>(null);
  const [adminOverviewLoading, setAdminOverviewLoading] = useState<boolean>(false);
  const [adminOverviewError, setAdminOverviewError] = useState<string>('');
  const [isHydrating, setIsHydrating] = useState<boolean>(() => Boolean(getAuthToken()));
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromLocation());
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [pendingInviteCode, setPendingInviteCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('invite')?.trim() || '';
  });

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, state.theme);
    } catch {
      // Ignore storage failures
    }
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  useEffect(() => {
    const onPop = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const hydrateWorkspace = useCallback(async (me: User) => {
    const [{ groups }, { targets }, summary, adminData] = await Promise.all([
      api.groups.list(),
      api.planner.listTargets(),
      api.gamification.getSummary(),
      me.role === 'admin' ? api.moderation.getAdminOverview() : Promise.resolve(null),
    ]);

    const perGroup = await Promise.all(
      groups.map(async (g) => {
        const [details, taskRes, resRes, actRes] = await Promise.all([
          api.groups.getDetails(g.id),
          api.tasks.listByGroup(g.id),
          api.resources.listByGroup(g.id),
          api.groups.listActivities(g.id),
        ]);
        return {
          group: normalizeGroup(details.group),
          members: details.members,
          tasks: taskRes.tasks.map(normalizeTask),
          resources: resRes.resources.map(normalizeResource),
          activities: actRes.activities.map(normalizeActivity),
        };
      })
    );

    const userMap = new Map<string, User>([[me.id, me]]);
    const memberships: Membership[] = [];
    const hydratedGroups: StudyGroup[] = [];
    const hydratedTasks: TaskItem[] = [];
    const hydratedResources: ResourceItem[] = [];
    const hydratedActivities: ActivityEvent[] = [];

    for (const entry of perGroup) {
      hydratedGroups.push(entry.group);
      hydratedTasks.push(...entry.tasks);
      hydratedResources.push(...entry.resources);
      hydratedActivities.push(...entry.activities);
      for (const m of entry.members) {
        userMap.set(m.user.id, m.user);
        memberships.push({
          id: `${entry.group.id}:${m.user.id}`,
          groupId: entry.group.id,
          userId: m.user.id,
          role: m.role,
          joinedAt: formatDisplayDate(m.joinedAt),
        });
      }
    }

    setGamificationSummary(summary);
    setAdminMetrics(adminData ? adminData.metrics : null);
    setAdminOverviewError('');
    setState((prev) => ({
      ...prev,
      users: Array.from(userMap.values()),
      currentUserId: me.id,
      groups: hydratedGroups,
      memberships,
      tasks: hydratedTasks,
      studyTargets: targets,
      pointEvents: summary.recentPoints,
      resources: hydratedResources,
      activities: hydratedActivities,
      reports: adminData ? adminData.reports.map(normalizeReport) : [],
      auditEvents: adminData ? adminData.auditEvents.map(normalizeAudit) : [],
      theme: me.theme || prev.theme,
    }));
  }, []);

  // Restore active session on page reload
  useEffect(() => {
    let active = true;
    const token = getAuthToken();
    if (!token) {
      setIsHydrating(false);
      return;
    }

    (async () => {
      try {
        const { user } = await api.auth.me();
        if (!active) return;
        await hydrateWorkspace(user);
      } catch {
        setAuthToken(null);
        if (active) {
          setGamificationSummary(null);
          setAdminMetrics(null);
          setState((prev) => createEmptyState(prev.theme));
        }
      } finally {
        if (active) setIsHydrating(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [hydrateWorkspace]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId]
  );

  useEffect(() => {
    if (pendingInviteCode && currentUser) {
      window.history.replaceState({}, '', '/groups/new');
      setRoute({ name: 'create_join' });
    }
  }, [currentUser, pendingInviteCode]);

  const clearPendingInviteCode = useCallback(() => {
    setPendingInviteCode('');
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    const nextPath = routeToPath(nextRoute);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshGamification = useCallback(async () => {
    try {
      const summary = await api.gamification.getSummary();
      setGamificationSummary(summary);
      setState((prev) => ({ ...prev, pointEvents: summary.recentPoints }));
    } catch {
      // Non-blocking refresh
    }
  }, []);

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      setState((prev) => ({ ...prev, theme }));
      if (getAuthToken()) {
        api.users.updateMe({ theme }).catch(() => { });
      }
    },
    []
  );

  const toggleTheme = useCallback(() => {
    setState((prev) => {
      const nextTheme: ThemeMode = prev.theme === 'dark' ? 'light' : 'dark';
      if (getAuthToken()) {
        api.users.updateMe({ theme: nextTheme }).catch(() => { });
      }
      return { ...prev, theme: nextTheme };
    });
  }, []);

  // Auth Actions
  const signIn = useCallback(
    async (email: string, password: string): Promise<ActionResult<User>> => {
      try {
        const normalized = email.trim().toLowerCase();
        const { token, user } = await api.auth.login({
          email: normalized,
          password,
        });
        setAuthToken(token);
        await hydrateWorkspace(user);
        navigate(user.role === 'admin' ? { name: 'admin' } : { name: 'dashboard' });
        pushToast(`Signed in as ${user.name}`);
        return { ok: true, data: user };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Invalid campus email or password.') };
      }
    },
    [hydrateWorkspace, navigate, pushToast]
  );

  const register = useCallback(
    async (name: string, email: string, password: string, academicContext?: string): Promise<ActionResult<User>> => {
      try {
        const { token, user } = await api.auth.register({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          academicContext: academicContext?.trim() || undefined,
        });
        setAuthToken(token);
        await hydrateWorkspace(user);
        navigate({ name: 'dashboard' });
        pushToast('Student account created');
        return { ok: true, data: user };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Unable to create account.') };
      }
    },
    [hydrateWorkspace, navigate, pushToast]
  );

  const signOut = useCallback(async () => {
    try {
      if (getAuthToken()) {
        await api.auth.logout();
      }
    } catch {
      // Stateless logout continues locally
    } finally {
      setAuthToken(null);
      setGamificationSummary(null);
      setAdminMetrics(null);
      setAdminOverviewError('');
      setState((prev) => createEmptyState(prev.theme));
      navigate({ name: 'landing' });
      pushToast('Signed out cleanly', 'info');
    }
  }, [navigate, pushToast]);

  const switchDemoAccount = useCallback(
    async (email: string): Promise<ActionResult<User>> => {
      if (!import.meta.env.DEV) {
        return { ok: false, error: 'Demo account switching is disabled in production.' };
      }
      const normalized = email.trim().toLowerCase();
      const demoPassword = DEMO_STUDENT_PASSWORDS[normalized];
      if (!demoPassword) {
        return { ok: false, error: 'Demo account credentials not configured.' };
      }
      return signIn(normalized, demoPassword);
    },
    [signIn]
  );

  const completeOnboarding = useCallback(async () => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, onboardingCompleted: true } : u)),
    }));
    try {
      await api.users.updateMe({ onboardingCompleted: true });
    } catch {
      // Keep UI responsive
    }
  }, [currentUser]);

  const updateProfile = useCallback(
    async (name: string, academicContext: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired. Please sign in again.' };
      try {
        const { user } = await api.users.updateMe({
          name: name.trim(),
          academicContext: academicContext.trim() || currentUser.academicContext,
          onboardingCompleted: true,
        });
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === currentUser.id ? user : u)),
        }));
        pushToast('Profile details saved');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not save profile.') };
      }
    },
    [currentUser, pushToast]
  );

  const requestAccountDeletion = useCallback(async (): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Session expired.' };
    try {
      await api.users.requestDeletion();
      setAuthToken(null);
      setGamificationSummary(null);
      setAdminMetrics(null);
      setAdminOverviewError('');
      setState((prev) => createEmptyState(prev.theme));
      navigate({ name: 'landing' });
      pushToast('Account deletion request recorded', 'info');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: toErrorMessage(err, 'Unable to process deletion request.') };
    }
  }, [currentUser, navigate, pushToast]);

  // Group Helpers & Actions
  const getUserGroups = useCallback(
    (userId?: string): StudyGroup[] => {
      const uid = userId ?? state.currentUserId;
      if (!uid) return [];
      const groupIds = new Set(state.memberships.filter((m) => m.userId === uid).map((m) => m.groupId));
      return state.groups.filter((g) => groupIds.has(g.id) && g.status === 'active');
    },
    [state.currentUserId, state.memberships, state.groups]
  );

  const getGroupMembers = useCallback(
    (groupId: string): GroupMemberItem[] => {
      return state.memberships
        .filter((m) => m.groupId === groupId)
        .map((m) => {
          const user = state.users.find((u) => u.id === m.userId);
          return user ? { user, role: m.role, joinedAt: m.joinedAt } : null;
        })
        .filter((item): item is GroupMemberItem => item !== null)
        .sort((a, b) => (a.role === b.role ? a.user.name.localeCompare(b.user.name) : a.role === 'owner' ? -1 : 1));
    },
    [state.memberships, state.users]
  );

  const isGroupMember = useCallback(
    (groupId: string, userId?: string): boolean => {
      const uid = userId ?? state.currentUserId;
      if (!uid) return false;
      return state.memberships.some((m) => m.groupId === groupId && m.userId === uid);
    },
    [state.memberships, state.currentUserId]
  );

  const isGroupOwner = useCallback(
    (groupId: string, userId?: string): boolean => {
      const uid = userId ?? state.currentUserId;
      if (!uid) return false;
      const group = state.groups.find((g) => g.id === groupId);
      if (group?.ownerId === uid) return true;
      return state.memberships.some((m) => m.groupId === groupId && m.userId === uid && m.role === 'owner');
    },
    [state.groups, state.memberships, state.currentUserId]
  );

  const createGroup = useCallback(
    async (input: { name: string; courseCode: string; description: string; isPrivate: boolean }): Promise<ActionResult<StudyGroup>> => {
      if (!currentUser) return { ok: false, error: 'You must sign in to create a group.' };
      try {
        const { group } = await api.groups.create(input);
        await hydrateWorkspace(currentUser);
        const normalized = normalizeGroup(group);
        pushToast(`Created "${normalized.name}"`);
        return { ok: true, data: normalized };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not create group.') };
      }
    },
    [currentUser, hydrateWorkspace, pushToast]
  );

  const joinByInviteCode = useCallback(
    async (code: string): Promise<ActionResult<StudyGroup>> => {
      if (!currentUser) return { ok: false, error: 'Please sign in first.' };
      try {
        const { group, alreadyMember } = await api.groups.join(code);
        await hydrateWorkspace(currentUser);
        const normalized = normalizeGroup(group);
        pushToast(alreadyMember ? `Already a member of ${normalized.name}` : `Joined ${normalized.name}`);
        return { ok: true, data: normalized };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Invalid invite code.') };
      }
    },
    [currentUser, hydrateWorkspace, pushToast]
  );

  const rotateInviteCode = useCallback(
    async (groupId: string): Promise<ActionResult<string>> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      try {
        const { inviteCode } = await api.groups.rotateInvite(groupId);
        await hydrateWorkspace(currentUser);
        pushToast(`Invite code rotated to ${inviteCode}`);
        return { ok: true, data: inviteCode };
      } catch (err) {
        const msg = toErrorMessage(err, 'Could not rotate invite code.');
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [currentUser, hydrateWorkspace, pushToast]
  );

  const transferOwnership = useCallback(
    async (groupId: string, newOwnerId: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      try {
        await api.groups.transferOwnership(groupId, newOwnerId);
        await hydrateWorkspace(currentUser);
        const targetName = state.users.find((u) => u.id === newOwnerId)?.name ?? 'member';
        pushToast(`Ownership transferred to ${targetName}`);
        return { ok: true };
      } catch (err) {
        const msg = toErrorMessage(err, 'Could not transfer ownership.');
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [currentUser, hydrateWorkspace, state.users, pushToast]
  );

  const removeMember = useCallback(
    async (groupId: string, memberUserId: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      try {
        const targetName = state.users.find((u) => u.id === memberUserId)?.name ?? 'member';
        await api.groups.removeMember(groupId, memberUserId);
        await hydrateWorkspace(currentUser);
        pushToast(`Removed ${targetName} from group`, 'info');
        return { ok: true };
      } catch (err) {
        const msg = toErrorMessage(err, 'Could not remove member.');
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [currentUser, hydrateWorkspace, state.users, pushToast]
  );

  const leaveGroup = useCallback(
    async (groupId: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Not signed in.' };
      try {
        await api.groups.leave(groupId);
        await hydrateWorkspace(currentUser);
        navigate({ name: 'dashboard' });
        pushToast('Left study group', 'info');
        return { ok: true };
      } catch (err) {
        const msg = toErrorMessage(err, 'Could not leave group.');
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [currentUser, hydrateWorkspace, navigate, pushToast]
  );

  // Task Actions
  const createTask = useCallback(
    async (
      groupId: string,
      input: { title: string; description?: string; assigneeId: string | null; dueDate: string }
    ): Promise<ActionResult<TaskItem>> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      try {
        const { task } = await api.tasks.create(groupId, input);
        await hydrateWorkspace(currentUser);
        const normalized = normalizeTask(task);
        pushToast('Task added');
        return { ok: true, data: normalized };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Unable to save task.') };
      }
    },
    [currentUser, hydrateWorkspace, pushToast]
  );

  const updateTask = useCallback(
    async (
      taskId: string,
      patch: Partial<Pick<TaskItem, 'title' | 'description' | 'assigneeId' | 'dueDate' | 'status'>>
    ): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.tasks.find((t) => t.id === taskId);
      if (!existing) return { ok: false, error: 'Task not found.' };
      try {
        await api.tasks.update(existing.groupId, taskId, patch);
        await hydrateWorkspace(currentUser);
        pushToast('Task updated');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not update task.') };
      }
    },
    [currentUser, state.tasks, hydrateWorkspace, pushToast]
  );

  const toggleTaskStatus = useCallback(
    async (taskId: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.tasks.find((t) => t.id === taskId);
      if (!existing) return { ok: false, error: 'Task not found.' };
      try {
        const { task, pointsDelta } = await api.tasks.toggle(existing.groupId, taskId);
        await hydrateWorkspace(currentUser);
        pushToast(
          task.status === 'completed'
            ? `Task completed${pointsDelta > 0 ? ` (+${pointsDelta} pts)` : ''}`
            : 'Task reopened',
          task.status === 'completed' ? 'success' : 'info'
        );
        return { ok: true };
      } catch (err) {
        const msg = toErrorMessage(err, 'Could not toggle task.');
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [currentUser, state.tasks, hydrateWorkspace, pushToast]
  );

  const deleteTask = useCallback(
    async (taskId: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.tasks.find((t) => t.id === taskId);
      if (!existing) return { ok: false, error: 'Task not found.' };
      try {
        await api.tasks.remove(existing.groupId, taskId);
        await hydrateWorkspace(currentUser);
        pushToast('Task deleted', 'info');
        return { ok: true };
      } catch (err) {
        const msg = toErrorMessage(err, 'Could not delete task.');
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [currentUser, state.tasks, hydrateWorkspace, pushToast]
  );

  // Study Planner Actions
  const createStudyTarget = useCallback(
    async (input: { subject: string; title: string; plannedMinutes: number; targetDate: string }): Promise<ActionResult<StudyTarget>> => {
      if (!currentUser) return { ok: false, error: 'Session expired. Please sign in again.' };
      try {
        const { target } = await api.planner.createTarget(input);
        setState((prev) => ({ ...prev, studyTargets: [target, ...prev.studyTargets] }));
        pushToast('Daily study target added');
        return { ok: true, data: target };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not save study target.') };
      }
    },
    [currentUser, pushToast]
  );

  const updateStudyTarget = useCallback(
    async (
      targetId: string,
      patch: Partial<Pick<StudyTarget, 'subject' | 'title' | 'plannedMinutes' | 'targetDate' | 'completed'>>
    ): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      try {
        const { target } = await api.planner.updateTarget(targetId, patch);
        setState((prev) => ({
          ...prev,
          studyTargets: prev.studyTargets.map((t) => (t.id === targetId ? target : t)),
        }));
        await refreshGamification();
        pushToast('Study target updated');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not update study target.') };
      }
    },
    [currentUser, refreshGamification, pushToast]
  );

  const toggleStudyTarget = useCallback(
    async (targetId: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      try {
        const { target, pointsDelta } = await api.planner.toggleTarget(targetId);
        setState((prev) => ({
          ...prev,
          studyTargets: prev.studyTargets.map((t) => (t.id === targetId ? target : t)),
        }));
        await refreshGamification();
        pushToast(
          target.completed
            ? `Study target completed${pointsDelta > 0 ? ` (+${pointsDelta} pts)` : ''}`
            : 'Study target reopened',
          target.completed ? 'success' : 'info'
        );
        return { ok: true };
      } catch (err) {
        const msg = toErrorMessage(err, 'Could not update study target.');
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [currentUser, refreshGamification, pushToast]
  );

  const deleteStudyTarget = useCallback(
    async (targetId: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      try {
        await api.planner.deleteTarget(targetId);
        setState((prev) => ({
          ...prev,
          studyTargets: prev.studyTargets.filter((t) => t.id !== targetId),
        }));
        await refreshGamification();
        pushToast('Study target removed', 'info');
        return { ok: true };
      } catch (err) {
        const msg = toErrorMessage(err, 'Could not delete study target.');
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [currentUser, refreshGamification, pushToast]
  );

  const getUserGamification = useCallback(
    (userId?: string) => {
      const uid = userId ?? state.currentUserId ?? '';
      if ((!userId || userId === state.currentUserId) && gamificationSummary) {
        return gamificationSummary;
      }
      const activeGroupIds = new Set(
        state.memberships.filter((m) => m.userId === uid).map((m) => m.groupId)
      );
      const streak = computeStudyStreak(uid, state.studyTargets, state.tasks, activeGroupIds);
      const totalPoints = getUserTotalPoints(uid, state.pointEvents);
      const completedTargetsCount = state.studyTargets.filter((t) => t.userId === uid && t.completed).length;
      const completedTasksCount = state.tasks.filter(
        (t) => t.assigneeId === uid && activeGroupIds.has(t.groupId) && t.status === 'completed'
      ).length;
      const badges = evaluateStudyBadges({
        completedTargetsCount,
        completedTasksCount,
        longestStreak: streak.longestStreak,
        totalPoints,
      });
      return {
        streak,
        totalPoints,
        badges,
        earnedBadgesCount: badges.filter((b) => b.earned).length,
        recentPoints: state.pointEvents.filter((ev) => ev.userId === uid).slice(0, 6),
      };
    },
    [gamificationSummary, state.currentUserId, state.memberships, state.studyTargets, state.tasks, state.pointEvents]
  );

  // Resource Actions
  const addResource = useCallback(
    async (
      groupId: string,
      input: { title: string; type: ResourceType; urlOrRef: string; fileSizeLabel: string; file?: File | null }
    ): Promise<ActionResult<ResourceItem>> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      try {
        const { resource } = input.file
          ? await api.resources.uploadFile(groupId, input.file, input.title)
          : await api.resources.createLink(groupId, { title: input.title, urlOrRef: input.urlOrRef });
        await hydrateWorkspace(currentUser);
        const normalized = normalizeResource(resource);
        pushToast('Resource shared with group');
        return { ok: true, data: normalized };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not share resource.') };
      }
    },
    [currentUser, hydrateWorkspace, pushToast]
  );

  const updateResource = useCallback(
    async (resourceId: string, patch: { title: string; urlOrRef: string }): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.resources.find((r) => r.id === resourceId);
      if (!existing) return { ok: false, error: 'Resource not found.' };
      try {
        const body = existing.type === 'link' ? patch : { title: patch.title };
        await api.resources.update(existing.groupId, resourceId, body);
        await hydrateWorkspace(currentUser);
        pushToast('Resource updated');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not update resource.') };
      }
    },
    [currentUser, state.resources, hydrateWorkspace, pushToast]
  );

  const deleteResource = useCallback(
    async (resourceId: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.resources.find((r) => r.id === resourceId);
      if (!existing) return { ok: false, error: 'Resource not found.' };
      try {
        await api.resources.remove(existing.groupId, resourceId);
        await hydrateWorkspace(currentUser);
        pushToast('Resource removed', 'info');
        return { ok: true };
      } catch (err) {
        const msg = toErrorMessage(err, 'Could not remove resource.');
        pushToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [currentUser, state.resources, hydrateWorkspace, pushToast]
  );

  const downloadResource = useCallback(
    async (resource: ResourceItem) => {
      try {
        const ext = resource.type !== 'link' ? `.${resource.type}` : '';
        const fallbackName =
          ext && !resource.title.toLowerCase().endsWith(ext) ? `${resource.title}${ext}` : resource.title;
        await api.resources.download(resource.groupId, resource.id, fallbackName);
      } catch (err) {
        pushToast(toErrorMessage(err, 'Could not download file.'), 'error');
      }
    },
    [pushToast]
  );

  // Moderation & Admin
  const submitReport = useCallback(
    async (input: {
      groupId?: string;
      resourceId?: string;
      title: string;
      category: ModerationReport['category'];
    }): Promise<ActionResult<ModerationReport>> => {
      if (!currentUser) return { ok: false, error: 'Sign in required to submit a report.' };
      try {
        const { report } = await api.moderation.submitReport(input);
        const normalized = normalizeReport(report);
        if (currentUser.role === 'admin') {
          await hydrateWorkspace(currentUser);
        }
        pushToast(`Report ${normalized.code || normalized.id} submitted for admin review`);
        return { ok: true, data: normalized };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not submit report.') };
      }
    },
    [currentUser, hydrateWorkspace, pushToast]
  );

  const refreshAdminOverview = useCallback(async (): Promise<ActionResult> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Admin authorization required.' };
    }
    setAdminOverviewLoading(true);
    setAdminOverviewError('');
    try {
      const adminData = await api.moderation.getAdminOverview();
      setAdminMetrics(adminData.metrics);
      setState((prev) => ({
        ...prev,
        reports: adminData.reports.map(normalizeReport),
        auditEvents: adminData.auditEvents.map(normalizeAudit),
      }));
      return { ok: true };
    } catch (err) {
      const msg = toErrorMessage(err, 'Could not refresh admin overview.');
      setAdminOverviewError(msg);
      return { ok: false, error: msg };
    } finally {
      setAdminOverviewLoading(false);
    }
  }, [currentUser]);

  const applyModerationAction = useCallback(
    async (reportId: string, action: string, reason: string): Promise<ActionResult> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Admin authorization required.' };
      }
      try {
        const { report } = await api.moderation.applyAction(reportId, { action, reason });
        await refreshAdminOverview();
        pushToast(`Recorded "${action}" on ${report.code || reportId}`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not apply moderation action.') };
      }
    },
    [currentUser, refreshAdminOverview, pushToast]
  );

  const updateAdminUserStatus = useCallback(
    async (userId: string, status: 'active' | 'suspended', reason: string): Promise<ActionResult> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Admin authorization required.' };
      }
      try {
        const { user } = await api.moderation.updateUserStatus(userId, { status, reason });
        await refreshAdminOverview();
        pushToast(`Updated ${user.email} to ${user.status}`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not update user status.') };
      }
    },
    [currentUser, refreshAdminOverview, pushToast]
  );

  const updateAdminGroupInvite = useCallback(
    async (groupId: string, inviteRevoked: boolean, reason: string): Promise<ActionResult> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Admin authorization required.' };
      }
      try {
        const { group } = await api.moderation.updateGroupInvite(groupId, { inviteRevoked, reason });
        await refreshAdminOverview();
        pushToast(
          inviteRevoked
            ? `Revoked invite for ${group.courseCode}`
            : `Restored invite for ${group.courseCode}`
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toErrorMessage(err, 'Could not update group invite state.') };
      }
    },
    [currentUser, refreshAdminOverview, pushToast]
  );

  const resetDemoData = useCallback(() => {
    setAuthToken(null);
    setGamificationSummary(null);
    setAdminMetrics(null);
    setAdminOverviewError('');
    setState((prev) => createEmptyState(prev.theme));
    navigate({ name: 'landing' });
    pushToast('Session cleared. Sign in to reload workspace.', 'info');
  }, [navigate, pushToast]);

  const value: AppContextValue = {
    state,
    currentUser,
    route,
    isOnline,
    isHydrating,
    adminMetrics,
    adminOverviewLoading,
    adminOverviewError,
    toasts,
    pendingInviteCode,
    clearPendingInviteCode,
    navigate,
    pushToast,
    dismissToast,
    toggleTheme,
    setTheme,
    signIn,
    register,
    signOut,
    switchDemoAccount,
    completeOnboarding,
    updateProfile,
    requestAccountDeletion,
    getUserGroups,
    getGroupMembers,
    isGroupMember,
    isGroupOwner,
    createGroup,
    joinByInviteCode,
    rotateInviteCode,
    transferOwnership,
    removeMember,
    leaveGroup,
    createTask,
    updateTask,
    toggleTaskStatus,
    deleteTask,
    createStudyTarget,
    updateStudyTarget,
    toggleStudyTarget,
    deleteStudyTarget,
    getUserGamification,
    addResource,
    updateResource,
    deleteResource,
    downloadResource,
    submitReport,
    refreshAdminOverview,
    applyModerationAction,
    updateAdminUserStatus,
    updateAdminGroupInvite,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
