import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_STATE } from '../data/seed';
import {
  ActivityEvent,
  AppRoute,
  AppState,
  AuditEvent,
  ModerationReport,
  PointEvent,
  ResourceItem,
  ResourceType,
  StudyGroup,
  StudyTarget,
  TaskItem,
  TaskStatus,
  ThemeMode,
  User,
} from '../types';
import { getLocalIsoDate } from '../utils/format';
import {
  buildPointEventsFromCompletions,
  computeStudyStreak,
  evaluateStudyBadges,
  getUserTotalPoints,
  POINTS_PER_GROUP_TASK,
  POINTS_PER_STUDY_TARGET,
  StudyBadge,
  StudyStreakSummary,
} from '../utils/gamification';

const STORAGE_KEY = 'studyhub_state_v1';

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

interface AppContextValue {
  state: AppState;
  currentUser: User | null;
  route: AppRoute;
  isOnline: boolean;
  toasts: ToastMessage[];
  pendingInviteCode: string;
  clearPendingInviteCode: () => void;
  navigate: (nextRoute: AppRoute) => void;
  pushToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;

  // Auth
  signIn: (email: string, password: string) => ActionResult<User>;
  register: (name: string, email: string, password: string, academicContext?: string) => ActionResult<User>;
  signOut: () => void;
  switchDemoAccount: (email: string) => ActionResult<User>;
  completeOnboarding: () => void;
  updateProfile: (name: string, academicContext: string) => ActionResult;
  requestAccountDeletion: () => ActionResult;

  // Groups & Memberships
  getUserGroups: (userId?: string) => StudyGroup[];
  getGroupMembers: (groupId: string) => Array<{ user: User; role: 'owner' | 'member'; joinedAt: string }>;
  isGroupMember: (groupId: string, userId?: string) => boolean;
  isGroupOwner: (groupId: string, userId?: string) => boolean;
  createGroup: (input: { name: string; courseCode: string; description: string; isPrivate: boolean }) => ActionResult<StudyGroup>;
  joinByInviteCode: (code: string) => ActionResult<StudyGroup>;
  rotateInviteCode: (groupId: string) => ActionResult<string>;
  transferOwnership: (groupId: string, newOwnerId: string) => ActionResult;
  removeMember: (groupId: string, memberUserId: string) => ActionResult;
  leaveGroup: (groupId: string) => ActionResult;

  // Tasks
  createTask: (groupId: string, input: { title: string; description?: string; assigneeId: string | null; dueDate: string }) => ActionResult<TaskItem>;
  updateTask: (taskId: string, patch: Partial<Pick<TaskItem, 'title' | 'description' | 'assigneeId' | 'dueDate' | 'status'>>) => ActionResult;
  toggleTaskStatus: (taskId: string) => ActionResult;
  deleteTask: (taskId: string) => ActionResult;

  // Study Planner Targets
  createStudyTarget: (input: { subject: string; title: string; plannedMinutes: number; targetDate: string }) => ActionResult<StudyTarget>;
  updateStudyTarget: (
    targetId: string,
    patch: Partial<Pick<StudyTarget, 'subject' | 'title' | 'plannedMinutes' | 'targetDate' | 'completed'>>
  ) => ActionResult;
  toggleStudyTarget: (targetId: string) => ActionResult;
  deleteStudyTarget: (targetId: string) => ActionResult;

  // Streaks, Points & Badges
  getUserGamification: (userId?: string) => {
    streak: StudyStreakSummary;
    totalPoints: number;
    badges: StudyBadge[];
    earnedBadgesCount: number;
    recentPoints: PointEvent[];
  };

  // Resources
  addResource: (groupId: string, input: { title: string; type: ResourceType; urlOrRef: string; fileSizeLabel: string }) => ActionResult<ResourceItem>;
  updateResource: (resourceId: string, patch: { title: string; urlOrRef: string }) => ActionResult;
  deleteResource: (resourceId: string) => ActionResult;

  // Moderation & Admin
  submitReport: (input: { groupId?: string; resourceId?: string; title: string; category: ModerationReport['category'] }) => ActionResult<ModerationReport>;
  applyModerationAction: (reportId: string, action: string, reason: string) => ActionResult;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function formatTodayDate(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatNowTime(): string {
  const now = new Date();
  const datePart = formatTodayDate();
  const timePart = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${datePart} · ${timePart}`;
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

function loadPersistedState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.groups)) {
      return INITIAL_STATE;
    }
    const studyTargets = Array.isArray(parsed.studyTargets) ? parsed.studyTargets : INITIAL_STATE.studyTargets;
    const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : INITIAL_STATE.tasks;
    const pointEvents = Array.isArray(parsed.pointEvents)
      ? parsed.pointEvents
      : buildPointEventsFromCompletions(studyTargets, tasks);

    return {
      ...INITIAL_STATE,
      ...parsed,
      tasks,
      studyTargets,
      pointEvents,
    };
  } catch {
    return INITIAL_STATE;
  }
}

function syncPointEvents(
  events: PointEvent[],
  params: {
    award: boolean;
    userId: string;
    sourceId: string;
    kind: PointEvent['kind'];
    title: string;
    points: number;
    earnedAt: string;
    isoDate: string;
  }
): PointEvent[] {
  const withoutSource = events.filter((ev) => ev.sourceId !== params.sourceId);
  if (!params.award) return withoutSource;
  const newEvent: PointEvent = {
    id: `pts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: params.userId,
    sourceId: params.sourceId,
    kind: params.kind,
    title: params.title,
    points: params.points,
    earnedAt: params.earnedAt,
    isoDate: params.isoDate,
  };
  return [newEvent, ...withoutSource];
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(loadPersistedState);
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromLocation());
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [pendingInviteCode, setPendingInviteCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('invite')?.trim() || '';
  });

  // Persist state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  // Browser history listener
  useEffect(() => {
    const onPop = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Network online/offline listeners (PRD Section 12.2 offline states)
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

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId]
  );

  // Handle ?invite=CODE query param if user visits with an invite link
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

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  // Auth Actions
  const signIn = useCallback(
    (email: string, password: string): ActionResult<User> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !normalized.includes('@')) {
        return { ok: false, error: 'Enter a valid campus email address.' };
      }
      if (!password || password.length < 6) {
        return { ok: false, error: 'Invalid campus email or password.' };
      }
      const user = state.users.find((u) => u.email.toLowerCase() === normalized);
      // Accept demo password or user's stored password (also accept the Stitch prefilled dots if matching Aarav demo flow)
      const isValidDemoPass = password === '••••••••••••' && normalized === 'aarav.sharma@campus.edu.in';
      if (!user || (!isValidDemoPass && user.password !== password)) {
        return { ok: false, error: 'Invalid campus email or password.' };
      }
      if (user.status === 'suspended') {
        return { ok: false, error: 'This account is currently suspended. Contact Pilot Operations.' };
      }
      if (user.status === 'pending_deletion') {
        return { ok: false, error: 'Account deletion has been requested for this profile.' };
      }
      setState((prev) => ({ ...prev, currentUserId: user.id }));
      navigate(user.role === 'admin' ? { name: 'admin' } : { name: 'dashboard' });
      pushToast(`Signed in as ${user.name}`);
      return { ok: true, data: user };
    },
    [state.users, navigate, pushToast]
  );

  const register = useCallback(
    (name: string, email: string, password: string, academicContext?: string): ActionResult<User> => {
      const trimmedName = name.trim();
      const normalizedEmail = email.trim().toLowerCase();
      if (trimmedName.length < 2) {
        return { ok: false, error: 'Please enter your full name.' };
      }
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return { ok: false, error: 'Enter a valid campus email address.' };
      }
      if (password.length < 8) {
        return { ok: false, error: 'Password must be at least 8 characters.' };
      }
      const duplicate = state.users.some((u) => u.email.toLowerCase() === normalizedEmail);
      if (duplicate) {
        return { ok: false, error: 'An account with this campus email already exists.' };
      }
      const newUser: User = {
        id: `usr-${Date.now()}`,
        name: trimmedName,
        email: normalizedEmail,
        password,
        academicContext: academicContext?.trim() || 'Undergraduate Student · Campus Pilot',
        role: 'student',
        status: 'active',
        onboardingCompleted: false,
      };
      setState((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        currentUserId: newUser.id,
      }));
      navigate({ name: 'dashboard' });
      pushToast('Student account created');
      return { ok: true, data: newUser };
    },
    [state.users, navigate, pushToast]
  );

  const signOut = useCallback(() => {
    setState((prev) => ({ ...prev, currentUserId: null }));
    navigate({ name: 'landing' });
    pushToast('Signed out cleanly', 'info');
  }, [navigate, pushToast]);

  const switchDemoAccount = useCallback(
    (email: string): ActionResult<User> => {
      const user = state.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!user) return { ok: false, error: 'Demo account not found.' };
      if (user.status === 'suspended') {
        return { ok: false, error: 'This account is suspended.' };
      }
      setState((prev) => ({ ...prev, currentUserId: user.id }));
      navigate(user.role === 'admin' ? { name: 'admin' } : { name: 'dashboard' });
      pushToast(`Signed in as ${user.name}`);
      return { ok: true, data: user };
    },
    [state.users, navigate, pushToast]
  );

  const completeOnboarding = useCallback(() => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, onboardingCompleted: true } : u)),
    }));
  }, [currentUser]);

  const updateProfile = useCallback(
    (name: string, academicContext: string): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Session expired. Please sign in again.' };
      const trimmed = name.trim();
      if (trimmed.length < 2) {
        return { ok: false, error: 'Full name must be at least 2 characters.' };
      }
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                name: trimmed,
                academicContext: academicContext.trim() || u.academicContext,
                onboardingCompleted: true,
              }
            : u
        ),
      }));
      pushToast('Profile details saved');
      return { ok: true };
    },
    [currentUser, pushToast]
  );

  const requestAccountDeletion = useCallback((): ActionResult => {
    if (!currentUser) return { ok: false, error: 'Session expired.' };
    // Safeguard: check if user owns any group with other members
    const ownedGroupsWithPeers = state.groups.filter((g) => {
      if (g.ownerId !== currentUser.id || g.status !== 'active') return false;
      const memberCount = state.memberships.filter((m) => m.groupId === g.id).length;
      return memberCount > 1;
    });
    if (ownedGroupsWithPeers.length > 0) {
      return {
        ok: false,
        error: `Transfer ownership of "${ownedGroupsWithPeers[0].name}" before requesting account deletion.`,
      };
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, status: 'pending_deletion' } : u)),
      memberships: prev.memberships.filter((m) => m.userId !== currentUser.id),
      currentUserId: null,
    }));
    navigate({ name: 'landing' });
    pushToast('Account deletion request recorded', 'info');
    return { ok: true };
  }, [currentUser, state.groups, state.memberships, navigate, pushToast]);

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
    (groupId: string) => {
      return state.memberships
        .filter((m) => m.groupId === groupId)
        .map((m) => {
          const user = state.users.find((u) => u.id === m.userId);
          return user ? { user, role: m.role, joinedAt: m.joinedAt } : null;
        })
        .filter((item): item is { user: User; role: 'owner' | 'member'; joinedAt: string } => item !== null)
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
    (input: { name: string; courseCode: string; description: string; isPrivate: boolean }): ActionResult<StudyGroup> => {
      if (!currentUser) return { ok: false, error: 'You must sign in to create a group.' };
      const name = input.name.trim();
      if (name.length < 3) return { ok: false, error: 'Group name must be at least 3 characters.' };
      const courseCode = (input.courseCode.trim() || 'STUDY').toUpperCase();
      const prefix = courseCode.replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'GRP';
      const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const newGroup: StudyGroup = {
        id: `grp-${Date.now()}`,
        courseCode,
        name,
        description: input.description.trim() || 'Shared workspace for course notes, tasks, and exam coordination.',
        isPrivate: input.isPrivate,
        inviteCode: `${prefix}-${suffix}`,
        inviteRevoked: false,
        ownerId: currentUser.id,
        createdAt: formatTodayDate(),
        status: 'active',
      };
      const newMembership = {
        id: `mem-${Date.now()}`,
        groupId: newGroup.id,
        userId: currentUser.id,
        role: 'owner' as const,
        joinedAt: formatTodayDate(),
      };
      const newAct: ActivityEvent = {
        id: `act-${Date.now()}`,
        groupId: newGroup.id,
        actorId: currentUser.id,
        actorName: currentUser.name,
        actionType: 'member_joined',
        summary: 'created study group',
        targetName: newGroup.name,
        timestamp: formatNowTime(),
      };
      setState((prev) => ({
        ...prev,
        groups: [newGroup, ...prev.groups],
        memberships: [...prev.memberships, newMembership],
        activities: [newAct, ...prev.activities],
      }));
      pushToast(`Created "${newGroup.name}"`);
      return { ok: true, data: newGroup };
    },
    [currentUser, pushToast]
  );

  const joinByInviteCode = useCallback(
    (code: string): ActionResult<StudyGroup> => {
      if (!currentUser) return { ok: false, error: 'Please sign in first.' };
      const cleaned = code.trim().toUpperCase();
      if (cleaned.length < 4) {
        return { ok: false, error: 'Enter a valid invite code (at least 4 characters).' };
      }
      const group = state.groups.find((g) => g.inviteCode.toUpperCase() === cleaned && g.status === 'active');
      if (!group) {
        return { ok: false, error: 'Invite code not found or expired. Request a fresh invite from the group owner.' };
      }
      if (group.inviteRevoked) {
        return { ok: false, error: 'This invite code has been revoked. Ask the group owner to generate a new invite.' };
      }
      const alreadyMember = state.memberships.some((m) => m.groupId === group.id && m.userId === currentUser.id);
      if (alreadyMember) {
        return { ok: true, data: group };
      }
      const newMembership = {
        id: `mem-${Date.now()}`,
        groupId: group.id,
        userId: currentUser.id,
        role: 'member' as const,
        joinedAt: formatTodayDate(),
      };
      const newAct: ActivityEvent = {
        id: `act-${Date.now()}`,
        groupId: group.id,
        actorId: currentUser.id,
        actorName: currentUser.name,
        actionType: 'member_joined',
        summary: 'joined via invite code',
        targetName: group.name,
        timestamp: formatNowTime(),
      };
      setState((prev) => ({
        ...prev,
        memberships: [...prev.memberships, newMembership],
        activities: [newAct, ...prev.activities],
      }));
      pushToast(`Joined ${group.name}`);
      return { ok: true, data: group };
    },
    [currentUser, state.groups, state.memberships, pushToast]
  );

  const rotateInviteCode = useCallback(
    (groupId: string): ActionResult<string> => {
      if (!currentUser || !isGroupOwner(groupId)) {
        return { ok: false, error: 'Only the group owner can rotate the invite code.' };
      }
      const group = state.groups.find((g) => g.id === groupId);
      if (!group) return { ok: false, error: 'Group not found.' };
      const prefix = group.courseCode.replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'GRP';
      const nextCode = `${prefix}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      const newAct: ActivityEvent = {
        id: `act-${Date.now()}`,
        groupId,
        actorId: currentUser.id,
        actorName: currentUser.name,
        actionType: 'invite_rotated',
        summary: 'rotated the group invite code',
        targetName: nextCode,
        timestamp: formatNowTime(),
      };
      setState((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => (g.id === groupId ? { ...g, inviteCode: nextCode, inviteRevoked: false } : g)),
        activities: [newAct, ...prev.activities],
      }));
      pushToast(`Invite code rotated to ${nextCode}`);
      return { ok: true, data: nextCode };
    },
    [currentUser, isGroupOwner, state.groups, pushToast]
  );

  const transferOwnership = useCallback(
    (groupId: string, newOwnerId: string): ActionResult => {
      if (!currentUser || !isGroupOwner(groupId)) {
        return { ok: false, error: 'Only the current owner can transfer ownership.' };
      }
      if (newOwnerId === currentUser.id) return { ok: false, error: 'Select another member.' };
      const targetUser = state.users.find((u) => u.id === newOwnerId);
      const isTargetMember = state.memberships.some((m) => m.groupId === groupId && m.userId === newOwnerId);
      if (!targetUser || !isTargetMember) {
        return { ok: false, error: 'Selected user is not an active group member.' };
      }
      const newAct: ActivityEvent = {
        id: `act-${Date.now()}`,
        groupId,
        actorId: currentUser.id,
        actorName: currentUser.name,
        actionType: 'ownership_transferred',
        summary: 'transferred group ownership to',
        targetName: targetUser.name,
        timestamp: formatNowTime(),
      };
      setState((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => (g.id === groupId ? { ...g, ownerId: newOwnerId } : g)),
        memberships: prev.memberships.map((m) => {
          if (m.groupId !== groupId) return m;
          if (m.userId === newOwnerId) return { ...m, role: 'owner' };
          if (m.userId === currentUser.id) return { ...m, role: 'member' };
          return m;
        }),
        activities: [newAct, ...prev.activities],
      }));
      pushToast(`Ownership transferred to ${targetUser.name}`);
      return { ok: true };
    },
    [currentUser, isGroupOwner, state.users, state.memberships, pushToast]
  );

  const removeMember = useCallback(
    (groupId: string, memberUserId: string): ActionResult => {
      if (!currentUser || !isGroupOwner(groupId)) {
        return { ok: false, error: 'Only the group owner can remove members.' };
      }
      if (memberUserId === currentUser.id) {
        return { ok: false, error: 'Owners cannot remove themselves. Transfer ownership first.' };
      }
      const targetUser = state.users.find((u) => u.id === memberUserId);
      setState((prev) => ({
        ...prev,
        memberships: prev.memberships.filter((m) => !(m.groupId === groupId && m.userId === memberUserId)),
        // PRD Edge Case: "Assigned member leaves group -> Clear or flag assignment and prompt owner to reassign."
        tasks: prev.tasks.map((t) =>
          t.groupId === groupId && t.assigneeId === memberUserId
            ? {
                ...t,
                assigneeId: null,
                assigneeUnassignedNote: `Unassigned (former member: ${targetUser?.name ?? 'Removed'})`,
              }
            : t
        ),
      }));
      pushToast(`Removed ${targetUser?.name ?? 'member'} from group`, 'info');
      return { ok: true };
    },
    [currentUser, isGroupOwner, state.users, pushToast]
  );

  const leaveGroup = useCallback(
    (groupId: string): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Not signed in.' };
      const members = state.memberships.filter((m) => m.groupId === groupId);
      if (isGroupOwner(groupId) && members.length > 1) {
        return {
          ok: false,
          error: 'As the group owner, transfer ownership to another member before leaving.',
        };
      }
      setState((prev) => ({
        ...prev,
        memberships: prev.memberships.filter((m) => !(m.groupId === groupId && m.userId === currentUser.id)),
        tasks: prev.tasks.map((t) =>
          t.groupId === groupId && t.assigneeId === currentUser.id
            ? { ...t, assigneeId: null, assigneeUnassignedNote: `Unassigned (${currentUser.name} left)` }
            : t
        ),
        groups:
          members.length <= 1
            ? prev.groups.map((g) => (g.id === groupId ? { ...g, status: 'archived' } : g))
            : prev.groups,
      }));
      navigate({ name: 'dashboard' });
      pushToast('Left study group', 'info');
      return { ok: true };
    },
    [currentUser, state.memberships, isGroupOwner, navigate, pushToast]
  );

  // Task Actions
  const createTask = useCallback(
    (
      groupId: string,
      input: { title: string; description?: string; assigneeId: string | null; dueDate: string }
    ): ActionResult<TaskItem> => {
      if (!currentUser || !isGroupMember(groupId)) {
        return { ok: false, error: 'Unauthorized: you must be a member of this group.' };
      }
      const title = input.title.trim();
      if (!title) return { ok: false, error: 'Task title is required.' };
      if (input.assigneeId && !isGroupMember(groupId, input.assigneeId)) {
        return { ok: false, error: 'Assigned user is no longer a member of this group.' };
      }
      const newTask: TaskItem = {
        id: `tsk-${Date.now()}`,
        groupId,
        title,
        description: input.description?.trim() || undefined,
        assigneeId: input.assigneeId,
        creatorId: currentUser.id,
        dueDate: input.dueDate.trim() || '10 Dec 2026',
        status: 'in_progress',
        updatedAt: formatTodayDate(),
      };
      const newAct: ActivityEvent = {
        id: `act-${Date.now()}`,
        groupId,
        actorId: currentUser.id,
        actorName: currentUser.name,
        actionType: 'task_created',
        summary: 'created task',
        targetName: title,
        timestamp: formatNowTime(),
      };
      setState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        activities: [newAct, ...prev.activities],
      }));
      pushToast('Task added');
      return { ok: true, data: newTask };
    },
    [currentUser, isGroupMember, pushToast]
  );

  const updateTask = useCallback(
    (
      taskId: string,
      patch: Partial<Pick<TaskItem, 'title' | 'description' | 'assigneeId' | 'dueDate' | 'status'>>
    ): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.tasks.find((t) => t.id === taskId);
      if (!existing) return { ok: false, error: 'Task not found.' };
      if (!isGroupMember(existing.groupId)) {
        return { ok: false, error: 'Unauthorized: membership required.' };
      }
      if (patch.title !== undefined && !patch.title.trim()) {
        return { ok: false, error: 'Task title cannot be empty.' };
      }
      if (patch.assigneeId && !isGroupMember(existing.groupId, patch.assigneeId)) {
        return { ok: false, error: 'Cannot assign to a non-member.' };
      }
      setState((prev) => {
        const nextStatus = patch.status ?? existing.status;
        const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
        const shouldSyncPoints = patch.status !== undefined && patch.status !== existing.status;
        const nextPointEvents = shouldSyncPoints
          ? syncPointEvents(prev.pointEvents, {
              award: nextStatus === 'completed',
              userId: existing.assigneeId || currentUser.id,
              sourceId: `task:${taskId}`,
              kind: 'group_task',
              title: nextTitle,
              points: POINTS_PER_GROUP_TASK,
              earnedAt: formatTodayDate(),
              isoDate: getLocalIsoDate(0),
            })
          : prev.pointEvents;

        return {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  ...patch,
                  title: nextTitle,
                  assigneeUnassignedNote: patch.assigneeId ? undefined : t.assigneeUnassignedNote,
                  completedAt: patch.status === 'completed' ? formatTodayDate() : patch.status ? undefined : t.completedAt,
                  updatedAt: formatTodayDate(),
                }
              : t
          ),
          pointEvents: nextPointEvents,
        };
      });
      pushToast('Task updated');
      return { ok: true };
    },
    [currentUser, state.tasks, isGroupMember, pushToast]
  );

  const toggleTaskStatus = useCallback(
    (taskId: string): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, error: 'Task not found.' };
      if (!isGroupMember(task.groupId)) {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const nextStatus: TaskStatus = task.status === 'completed' ? 'in_progress' : 'completed';
      const newAct: ActivityEvent = {
        id: `act-${Date.now()}`,
        groupId: task.groupId,
        actorId: currentUser.id,
        actorName: currentUser.name,
        actionType: 'task_completed',
        summary: nextStatus === 'completed' ? 'completed' : 'reopened',
        targetName: task.title,
        timestamp: formatNowTime(),
      };
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: nextStatus,
                completedAt: nextStatus === 'completed' ? formatTodayDate() : undefined,
                updatedAt: formatTodayDate(),
              }
            : t
        ),
        activities: [newAct, ...prev.activities],
        pointEvents: syncPointEvents(prev.pointEvents, {
          award: nextStatus === 'completed',
          userId: task.assigneeId || currentUser.id,
          sourceId: `task:${taskId}`,
          kind: 'group_task',
          title: task.title,
          points: POINTS_PER_GROUP_TASK,
          earnedAt: formatTodayDate(),
          isoDate: getLocalIsoDate(0),
        }),
      }));
      pushToast(
        nextStatus === 'completed' ? `Task completed (+${POINTS_PER_GROUP_TASK} pts)` : 'Task reopened',
        nextStatus === 'completed' ? 'success' : 'info'
      );
      return { ok: true };
    },
    [currentUser, state.tasks, isGroupMember, pushToast]
  );

  const deleteTask = useCallback(
    (taskId: string): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, error: 'Task not found.' };
      const allowed = task.creatorId === currentUser.id || isGroupOwner(task.groupId);
      if (!allowed) {
        return { ok: false, error: 'Only the task creator or group owner can delete this task.' };
      }
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
        pointEvents: prev.pointEvents.filter((ev) => ev.sourceId !== `task:${taskId}`),
      }));
      pushToast('Task deleted', 'info');
      return { ok: true };
    },
    [currentUser, state.tasks, isGroupOwner, pushToast]
  );

  // Study Planner Actions
  const createStudyTarget = useCallback(
    (input: { subject: string; title: string; plannedMinutes: number; targetDate: string }): ActionResult<StudyTarget> => {
      if (!currentUser) return { ok: false, error: 'Session expired. Please sign in again.' };
      const subject = input.subject.trim();
      const title = input.title.trim();
      const targetDate = input.targetDate.trim() || getLocalIsoDate(0);
      const mins = Number(input.plannedMinutes);

      if (!subject) return { ok: false, error: 'Subject is required.' };
      if (!title) return { ok: false, error: 'Study target description is required.' };
      if (!Number.isFinite(mins) || mins < 5 || mins > 600) {
        return { ok: false, error: 'Planned duration must be between 5 and 600 minutes.' };
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        return { ok: false, error: 'Choose a valid target date.' };
      }

      const todayLabel = formatTodayDate();
      const newTarget: StudyTarget = {
        id: `tgt-${Date.now()}`,
        userId: currentUser.id,
        subject,
        title,
        plannedMinutes: Math.round(mins),
        targetDate,
        completed: false,
        createdAt: todayLabel,
        updatedAt: todayLabel,
      };
      setState((prev) => ({
        ...prev,
        studyTargets: [newTarget, ...prev.studyTargets],
      }));
      pushToast('Daily study target added');
      return { ok: true, data: newTarget };
    },
    [currentUser, pushToast]
  );

  const updateStudyTarget = useCallback(
    (
      targetId: string,
      patch: Partial<Pick<StudyTarget, 'subject' | 'title' | 'plannedMinutes' | 'targetDate' | 'completed'>>
    ): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.studyTargets.find((t) => t.id === targetId);
      if (!existing) return { ok: false, error: 'Study target not found.' };
      if (existing.userId !== currentUser.id) {
        return { ok: false, error: 'Unauthorized: you can only edit your own study targets.' };
      }
      if (patch.subject !== undefined && !patch.subject.trim()) {
        return { ok: false, error: 'Subject cannot be empty.' };
      }
      if (patch.title !== undefined && !patch.title.trim()) {
        return { ok: false, error: 'Study target cannot be empty.' };
      }
      if (patch.plannedMinutes !== undefined) {
        const mins = Number(patch.plannedMinutes);
        if (!Number.isFinite(mins) || mins < 5 || mins > 600) {
          return { ok: false, error: 'Planned duration must be between 5 and 600 minutes.' };
        }
      }
      if (patch.targetDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(patch.targetDate.trim())) {
        return { ok: false, error: 'Choose a valid target date.' };
      }

      setState((prev) => {
        const nextCompleted = patch.completed !== undefined ? patch.completed : existing.completed;
        const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
        const shouldSyncPoints = patch.completed !== undefined && patch.completed !== existing.completed;
        const nextPointEvents = shouldSyncPoints
          ? syncPointEvents(prev.pointEvents, {
              award: nextCompleted,
              userId: currentUser.id,
              sourceId: `target:${targetId}`,
              kind: 'study_target',
              title: nextTitle,
              points: POINTS_PER_STUDY_TARGET,
              earnedAt: formatTodayDate(),
              isoDate: getLocalIsoDate(0),
            })
          : prev.pointEvents;

        return {
          ...prev,
          studyTargets: prev.studyTargets.map((t) => {
            if (t.id !== targetId) return t;
            return {
              ...t,
              subject: patch.subject !== undefined ? patch.subject.trim() : t.subject,
              title: nextTitle,
              plannedMinutes: patch.plannedMinutes !== undefined ? Math.round(patch.plannedMinutes) : t.plannedMinutes,
              targetDate: patch.targetDate !== undefined ? patch.targetDate.trim() : t.targetDate,
              completed: nextCompleted,
              completedAt:
                patch.completed !== undefined
                  ? nextCompleted
                    ? getLocalIsoDate(0)
                    : undefined
                  : t.completedAt,
              updatedAt: formatTodayDate(),
            };
          }),
          pointEvents: nextPointEvents,
        };
      });
      pushToast('Study target updated');
      return { ok: true };
    },
    [currentUser, state.studyTargets, pushToast]
  );

  const toggleStudyTarget = useCallback(
    (targetId: string): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.studyTargets.find((t) => t.id === targetId);
      if (!existing) return { ok: false, error: 'Study target not found.' };
      if (existing.userId !== currentUser.id) {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const nextCompleted = !existing.completed;
      setState((prev) => ({
        ...prev,
        studyTargets: prev.studyTargets.map((t) =>
          t.id === targetId
            ? {
                ...t,
                completed: nextCompleted,
                completedAt: nextCompleted ? getLocalIsoDate(0) : undefined,
                updatedAt: formatTodayDate(),
              }
            : t
        ),
        pointEvents: syncPointEvents(prev.pointEvents, {
          award: nextCompleted,
          userId: currentUser.id,
          sourceId: `target:${targetId}`,
          kind: 'study_target',
          title: existing.title,
          points: POINTS_PER_STUDY_TARGET,
          earnedAt: formatTodayDate(),
          isoDate: getLocalIsoDate(0),
        }),
      }));
      pushToast(
        nextCompleted ? `Study target completed (+${POINTS_PER_STUDY_TARGET} pts)` : 'Study target reopened',
        nextCompleted ? 'success' : 'info'
      );
      return { ok: true };
    },
    [currentUser, state.studyTargets, pushToast]
  );

  const deleteStudyTarget = useCallback(
    (targetId: string): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.studyTargets.find((t) => t.id === targetId);
      if (!existing) return { ok: false, error: 'Study target not found.' };
      if (existing.userId !== currentUser.id) {
        return { ok: false, error: 'Unauthorized action.' };
      }
      setState((prev) => ({
        ...prev,
        studyTargets: prev.studyTargets.filter((t) => t.id !== targetId),
        pointEvents: prev.pointEvents.filter((ev) => ev.sourceId !== `target:${targetId}`),
      }));
      pushToast('Study target removed', 'info');
      return { ok: true };
    },
    [currentUser, state.studyTargets, pushToast]
  );

  const getUserGamification = useCallback(
    (userId?: string) => {
      const uid = userId ?? state.currentUserId ?? '';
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
      const earnedBadgesCount = badges.filter((b) => b.earned).length;
      const recentPoints = state.pointEvents.filter((ev) => ev.userId === uid).slice(0, 6);
      return {
        streak,
        totalPoints,
        badges,
        earnedBadgesCount,
        recentPoints,
      };
    },
    [state.currentUserId, state.memberships, state.studyTargets, state.tasks, state.pointEvents]
  );

  // Resource Actions
  const addResource = useCallback(
    (
      groupId: string,
      input: { title: string; type: ResourceType; urlOrRef: string; fileSizeLabel: string }
    ): ActionResult<ResourceItem> => {
      if (!currentUser || !isGroupMember(groupId)) {
        return { ok: false, error: 'Unauthorized: membership required to share resources.' };
      }
      const title = input.title.trim();
      const urlOrRef = input.urlOrRef.trim();
      if (!title || !urlOrRef) {
        return { ok: false, error: 'Resource title and link or file reference are required.' };
      }
      const newRes: ResourceItem = {
        id: `res-${Date.now()}`,
        groupId,
        title,
        type: input.type,
        urlOrRef,
        fileSizeLabel: input.fileSizeLabel || 'External link',
        creatorId: currentUser.id,
        createdAt: formatTodayDate(),
      };
      const newAct: ActivityEvent = {
        id: `act-${Date.now()}`,
        groupId,
        actorId: currentUser.id,
        actorName: currentUser.name,
        actionType: 'resource_shared',
        summary: 'shared',
        targetName: title,
        timestamp: formatNowTime(),
      };
      setState((prev) => ({
        ...prev,
        resources: [newRes, ...prev.resources],
        activities: [newAct, ...prev.activities],
      }));
      pushToast('Resource shared with group');
      return { ok: true, data: newRes };
    },
    [currentUser, isGroupMember, pushToast]
  );

  const updateResource = useCallback(
    (resourceId: string, patch: { title: string; urlOrRef: string }): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.resources.find((r) => r.id === resourceId);
      if (!existing) return { ok: false, error: 'Resource not found.' };
      const allowed = existing.creatorId === currentUser.id || isGroupOwner(existing.groupId);
      if (!allowed) {
        return { ok: false, error: 'Only the contributor or group owner can edit this resource.' };
      }
      if (!patch.title.trim() || !patch.urlOrRef.trim()) {
        return { ok: false, error: 'Title and link cannot be empty.' };
      }
      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) =>
          r.id === resourceId ? { ...r, title: patch.title.trim(), urlOrRef: patch.urlOrRef.trim() } : r
        ),
      }));
      pushToast('Resource updated');
      return { ok: true };
    },
    [currentUser, state.resources, isGroupOwner, pushToast]
  );

  const deleteResource = useCallback(
    (resourceId: string): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Session expired.' };
      const existing = state.resources.find((r) => r.id === resourceId);
      if (!existing) return { ok: false, error: 'Resource not found.' };
      const allowed = existing.creatorId === currentUser.id || isGroupOwner(existing.groupId);
      if (!allowed) {
        return { ok: false, error: 'Only the contributor or group owner can remove this resource.' };
      }
      setState((prev) => ({
        ...prev,
        resources: prev.resources.filter((r) => r.id !== resourceId),
      }));
      pushToast('Resource removed', 'info');
      return { ok: true };
    },
    [currentUser, state.resources, isGroupOwner, pushToast]
  );

  // Moderation & Admin
  const submitReport = useCallback(
    (input: { groupId?: string; resourceId?: string; title: string; category: ModerationReport['category'] }): ActionResult<ModerationReport> => {
      if (!currentUser) return { ok: false, error: 'Sign in required to submit a report.' };
      if (!input.title.trim()) return { ok: false, error: 'Please describe the issue.' };
      const nextNum = 105 + state.reports.length;
      const report: ModerationReport = {
        id: `RPT-${nextNum}`,
        reporterId: currentUser.id,
        reporterName: currentUser.name,
        groupId: input.groupId,
        resourceId: input.resourceId,
        title: input.title.trim(),
        category: input.category,
        createdAt: formatTodayDate(),
        status: 'open',
      };
      setState((prev) => ({
        ...prev,
        reports: [report, ...prev.reports],
      }));
      pushToast(`Report ${report.id} submitted for admin review`);
      return { ok: true, data: report };
    },
    [currentUser, state.reports.length, pushToast]
  );

  const applyModerationAction = useCallback(
    (reportId: string, action: string, reason: string): ActionResult => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Admin authorization required.' };
      }
      const trimmedReason = reason.trim();
      if (!trimmedReason) {
        return { ok: false, error: 'An audit reason is required.' };
      }
      const report = state.reports.find((r) => r.id === reportId);
      if (!report) return { ok: false, error: 'Report not found.' };

      const auditEntry: AuditEvent = {
        id: `aud-${Date.now()}`,
        actorLabel: 'Admin (ops@studyhub)',
        action: `${action} on ${reportId}`,
        target: reportId,
        reason: trimmedReason,
        timestamp: formatTodayDate(),
      };

      setState((prev) => {
        let nextResources = prev.resources;
        let nextGroups = prev.groups;

        if (action === 'Remove resource' && report.resourceId) {
          nextResources = prev.resources.filter((r) => r.id !== report.resourceId);
        }
        if (action === 'Revoke invite' && report.groupId) {
          nextGroups = prev.groups.map((g) => (g.id === report.groupId ? { ...g, inviteRevoked: true } : g));
        }

        return {
          ...prev,
          resources: nextResources,
          groups: nextGroups,
          reports: prev.reports.map((r) =>
            r.id === reportId ? { ...r, status: action === 'Dismiss' ? 'dismissed' : 'resolved' } : r
          ),
          auditEvents: [auditEntry, ...prev.auditEvents],
        };
      });

      pushToast(`Recorded "${action}" on ${reportId}`);
      return { ok: true };
    },
    [currentUser, state.reports, pushToast]
  );

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
    navigate({ name: 'landing' });
    pushToast('Demo workspace reset to defaults', 'info');
  }, [navigate, pushToast]);

  const value: AppContextValue = {
    state,
    currentUser,
    route,
    isOnline,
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
    submitReport,
    applyModerationAction,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
