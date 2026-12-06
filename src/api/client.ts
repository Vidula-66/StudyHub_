import {
  AccountStatus,
  ActivityEvent,
  AdminGroupSummary,
  AuditEvent,
  ModerationReport,
  PointEvent,
  ResourceItem,
  StudyGroup,
  StudyTarget,
  TaskItem,
  ThemeMode,
  User,
  UserRole,
} from '../types';
import type { StudyBadge, StudyStreakSummary } from '../utils/gamification';

const TOKEN_KEY = 'studyhub_auth_token';
const API_BASE = ((import.meta as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '') + '/api/v1';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage access failures
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok || !payload?.success) {
    throw new ApiError(
      res.status,
      payload?.message || `Request failed (${res.status})`,
      payload?.code || 'API_ERROR'
    );
  }

  return payload.data as T;
}

export interface GroupMemberItem {
  user: User;
  role: 'owner' | 'member';
  joinedAt: string;
}

export interface GamificationSummaryResponse {
  streak: StudyStreakSummary;
  totalPoints: number;
  badges: StudyBadge[];
  earnedBadgesCount: number;
  recentPoints: PointEvent[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminOverviewResponse {
  metrics: {
    openReportsCount: number;
    reportsLast7DaysCount: number;
    wasgCount: number;
    studentCount: number;
    auditEventsCount: number;
  };
  reports: ModerationReport[];
  auditEvents: AuditEvent[];
}

export interface AdminReportsQueryParams {
  status?: ModerationReport['status'] | 'all';
  category?: ModerationReport['category'] | 'all';
  q?: string;
  page?: number;
  limit?: number;
}

export interface AdminAuditQueryParams {
  range?: '7d' | '30d' | 'all';
  q?: string;
  page?: number;
  limit?: number;
}

export interface AdminUsersQueryParams {
  status?: AccountStatus | 'all';
  role?: UserRole | 'all';
  q?: string;
  page?: number;
  limit?: number;
}

export interface AdminGroupsQueryParams {
  status?: 'active' | 'archived' | 'all';
  inviteRevoked?: 'true' | 'false' | 'all';
  q?: string;
  page?: number;
  limit?: number;
}

function buildQueryString(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && String(val).trim() !== '') {
      qs.set(key, String(val).trim());
    }
  }
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

export const api = {
  health: () => request<{ status: string; database: string; timestamp: string }>('/health'),

  auth: {
    register: (body: { name: string; email: string; password: string; academicContext?: string }) =>
      request<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string }) =>
      request<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    logout: () => request<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' }),
    me: () => request<{ user: User }>('/auth/me'),
  },

  users: {
    getMe: () => request<{ user: User }>('/users/me'),
    updateMe: (patch: {
      name?: string;
      academicContext?: string;
      theme?: ThemeMode;
      onboardingCompleted?: boolean;
    }) =>
      request<{ user: User }>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    requestDeletion: () =>
      request<{ requested: boolean; user: User }>('/users/me/deletion-request', {
        method: 'POST',
      }),
  },

  groups: {
    list: () => request<{ groups: Array<StudyGroup & { memberCount?: number; resourceCount?: number }> }>('/groups'),
    create: (body: { name: string; courseCode?: string; description?: string; isPrivate?: boolean }) =>
      request<{ group: StudyGroup; membership: { id: string; groupId: string; userId: string; role: 'owner' | 'member'; joinedAt: string } }>('/groups', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    join: (inviteCode: string) =>
      request<{
        group: StudyGroup;
        membership: { id: string; groupId: string; userId: string; role: 'owner' | 'member'; joinedAt: string };
        alreadyMember: boolean;
      }>('/groups/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
      }),
    getDetails: (groupId: string) =>
      request<{ group: StudyGroup; members: GroupMemberItem[]; role: 'owner' | 'member' }>(`/groups/${groupId}`),
    rotateInvite: (groupId: string) =>
      request<{ inviteCode: string; group: StudyGroup }>(`/groups/${groupId}/invite/rotate`, { method: 'POST' }),
    transferOwnership: (groupId: string, newOwnerId: string) =>
      request<{ group: StudyGroup; members: GroupMemberItem[] }>(`/groups/${groupId}/transfer-ownership`, {
        method: 'POST',
        body: JSON.stringify({ newOwnerId }),
      }),
    removeMember: (groupId: string, memberUserId: string) =>
      request<{ removedUserId: string }>(`/groups/${groupId}/members/${memberUserId}`, { method: 'DELETE' }),
    leave: (groupId: string) =>
      request<{ left: boolean; archived: boolean }>(`/groups/${groupId}/leave`, { method: 'POST' }),
    listActivities: (groupId: string) => request<{ activities: ActivityEvent[] }>(`/groups/${groupId}/activities`),
  },

  tasks: {
    listAssigned: () => request<{ tasks: TaskItem[] }>('/tasks/assigned'),
    listByGroup: (groupId: string) => request<{ tasks: TaskItem[] }>(`/groups/${groupId}/tasks`),
    create: (groupId: string, body: { title: string; description?: string; assigneeId?: string | null; dueDate?: string }) =>
      request<{ task: TaskItem }>(`/groups/${groupId}/tasks`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      groupId: string,
      taskId: string,
      patch: Partial<Pick<TaskItem, 'title' | 'description' | 'assigneeId' | 'dueDate' | 'status'>>
    ) =>
      request<{ task: TaskItem; pointsDelta: number }>(`/groups/${groupId}/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    toggle: (groupId: string, taskId: string) =>
      request<{ task: TaskItem; pointsDelta: number }>(`/groups/${groupId}/tasks/${taskId}/toggle`, {
        method: 'POST',
      }),
    remove: (groupId: string, taskId: string) =>
      request<{ deletedId: string }>(`/groups/${groupId}/tasks/${taskId}`, { method: 'DELETE' }),
  },

  resources: {
    listByGroup: (groupId: string) => request<{ resources: ResourceItem[] }>(`/groups/${groupId}/resources`),
    createLink: (groupId: string, body: { title: string; urlOrRef: string }) =>
      request<{ resource: ResourceItem }>(`/groups/${groupId}/resources`, {
        method: 'POST',
        body: JSON.stringify({ ...body, type: 'link' }),
      }),
    uploadFile: (groupId: string, file: File, title?: string) => {
      const form = new FormData();
      if (title?.trim()) form.append('title', title.trim());
      form.append('file', file);
      return request<{ resource: ResourceItem }>(`/groups/${groupId}/resources`, {
        method: 'POST',
        body: form,
      });
    },
    download: async (groupId: string, resourceId: string, fallbackName: string) => {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/groups/${groupId}/resources/${resourceId}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        throw new ApiError(res.status, 'Could not download file.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fallbackName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    update: (groupId: string, resourceId: string, patch: { title?: string; urlOrRef?: string }) =>
      request<{ resource: ResourceItem }>(`/groups/${groupId}/resources/${resourceId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    remove: (groupId: string, resourceId: string) =>
      request<{ deletedId: string }>(`/groups/${groupId}/resources/${resourceId}`, { method: 'DELETE' }),
  },

  planner: {
    listTargets: () => request<{ targets: StudyTarget[] }>('/planner/targets'),
    createTarget: (body: { subject: string; title: string; plannedMinutes: number; targetDate: string }) =>
      request<{ target: StudyTarget }>('/planner/targets', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    updateTarget: (
      targetId: string,
      patch: Partial<Pick<StudyTarget, 'subject' | 'title' | 'plannedMinutes' | 'targetDate' | 'completed'>>
    ) =>
      request<{ target: StudyTarget; pointsDelta: number }>(`/planner/targets/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    toggleTarget: (targetId: string) =>
      request<{ target: StudyTarget; pointsDelta: number }>(`/planner/targets/${targetId}/toggle`, {
        method: 'POST',
      }),
    deleteTarget: (targetId: string) =>
      request<{ deletedId: string }>(`/planner/targets/${targetId}`, { method: 'DELETE' }),
  },

  gamification: {
    getSummary: () => request<GamificationSummaryResponse>('/gamification/summary'),
  },

  moderation: {
    submitReport: (body: { groupId?: string; resourceId?: string; title: string; category: ModerationReport['category'] }) =>
      request<{ report: ModerationReport }>('/reports', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getAdminOverview: () => request<AdminOverviewResponse>('/admin/overview'),
    listReports: (params: AdminReportsQueryParams = {}) =>
      request<{ reports: ModerationReport[]; pagination: PaginationMeta }>(
        `/admin/reports${buildQueryString({
          status: params.status,
          category: params.category,
          q: params.q,
          page: params.page,
          limit: params.limit,
        })}`
      ),
    listAuditEvents: (params: AdminAuditQueryParams = {}) =>
      request<{ auditEvents: AuditEvent[]; pagination: PaginationMeta }>(
        `/admin/audit-events${buildQueryString({
          range: params.range,
          q: params.q,
          page: params.page,
          limit: params.limit,
        })}`
      ),
    listUsers: (params: AdminUsersQueryParams = {}) =>
      request<{ users: User[]; pagination: PaginationMeta }>(
        `/admin/users${buildQueryString({
          status: params.status,
          role: params.role,
          q: params.q,
          page: params.page,
          limit: params.limit,
        })}`
      ),
    updateUserStatus: (userId: string, body: { status: 'active' | 'suspended'; reason: string }) =>
      request<{ user: User; auditEvent: AuditEvent }>(`/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    listGroups: (params: AdminGroupsQueryParams = {}) =>
      request<{ groups: AdminGroupSummary[]; pagination: PaginationMeta }>(
        `/admin/groups${buildQueryString({
          status: params.status,
          inviteRevoked: params.inviteRevoked,
          q: params.q,
          page: params.page,
          limit: params.limit,
        })}`
      ),
    updateGroupInvite: (groupId: string, body: { inviteRevoked: boolean; reason: string }) =>
      request<{ group: AdminGroupSummary; auditEvent: AuditEvent }>(`/admin/groups/${groupId}/invite`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    applyAction: (reportId: string, body: { action: string; reason: string }) =>
      request<{ report: ModerationReport; auditEvent: AuditEvent }>(`/admin/reports/${reportId}/action`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },
};
