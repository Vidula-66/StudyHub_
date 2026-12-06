export type UserRole = 'student' | 'admin';
export type AccountStatus = 'active' | 'suspended' | 'pending_deletion';
export type GroupRole = 'owner' | 'member';
export type TaskStatus = 'overdue' | 'in_progress' | 'completed';
export type ResourceType = 'pdf' | 'docx' | 'png' | 'link';
export type ThemeMode = 'light' | 'dark';

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string; // Optional; backend never returns passwordHash
  academicContext: string;
  role: UserRole;
  status: AccountStatus;
  onboardingCompleted: boolean;
  theme?: ThemeMode;
  avatarUrl?: string;
}

export interface StudyGroup {
  id: string;
  courseCode: string;
  name: string;
  description: string;
  isPrivate: boolean;
  inviteCode: string;
  inviteRevoked?: boolean;
  ownerId: string;
  createdAt: string;
  status: 'active' | 'archived';
  coverImage?: string;
}

export interface Membership {
  id: string;
  groupId: string;
  userId: string;
  role: GroupRole;
  joinedAt: string;
}

export interface TaskItem {
  id: string;
  groupId: string;
  title: string;
  description?: string;
  assigneeId: string | null;
  assigneeUnassignedNote?: string;
  creatorId: string;
  dueDate: string; // Display string e.g. '01 Dec 2026' or ISO date
  completedAt?: string;
  status: TaskStatus;
  updatedAt: string;
}

export interface ResourceItem {
  id: string;
  groupId: string;
  title: string;
  type: ResourceType;
  urlOrRef: string;
  fileSizeLabel: string;
  creatorId: string;
  createdAt: string;
  pinned?: boolean;
  unavailable?: boolean;
}

export interface ActivityEvent {
  id: string;
  groupId: string;
  actorId: string;
  actorName: string;
  actionType: 'resource_shared' | 'task_completed' | 'task_created' | 'member_joined' | 'ownership_transferred' | 'invite_rotated';
  summary: string;
  targetName: string;
  timestamp: string;
}

export interface ModerationReport {
  id: string;
  code?: string; // e.g., RPT-104
  reporterId: string;
  reporterName: string;
  groupId?: string;
  resourceId?: string;
  title: string;
  category: 'broken_link' | 'unauthorized_invite' | 'inappropriate_content' | 'other';
  createdAt: string;
  status: 'open' | 'resolved' | 'dismissed';
}

export interface AuditEvent {
  id: string;
  actorLabel: string;
  action: string;
  target: string;
  reason: string;
  timestamp: string;
  createdAt?: string;
}

export interface AdminGroupSummary {
  id: string;
  courseCode: string;
  name: string;
  status: 'active' | 'archived';
  isPrivate: boolean;
  inviteRevoked: boolean;
  memberCount: number;
  createdAt: string;
}

export interface StudyTarget {
  id: string;
  userId: string;
  subject: string;
  title: string;
  plannedMinutes: number;
  targetDate: string; // ISO YYYY-MM-DD
  completed: boolean;
  completedAt?: string; // ISO YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface PointEvent {
  id: string;
  userId: string;
  sourceId: string; // e.g. 'target:tgt-1' or 'task:tsk-4'
  kind: 'study_target' | 'group_task';
  title: string;
  points: number;
  earnedAt: string; // Display date e.g. '04 Dec 2026'
  isoDate: string; // ISO YYYY-MM-DD
}

export interface AppState {
  users: User[];
  currentUserId: string | null;
  groups: StudyGroup[];
  memberships: Membership[];
  tasks: TaskItem[];
  studyTargets: StudyTarget[];
  pointEvents: PointEvent[];
  resources: ResourceItem[];
  activities: ActivityEvent[];
  reports: ModerationReport[];
  auditEvents: AuditEvent[];
  theme: ThemeMode;
}

export type AppRoute =
  | { name: 'landing' }
  | { name: 'dashboard' }
  | { name: 'planner' }
  | { name: 'create_join' }
  | { name: 'group_workspace'; groupId: string; tab?: 'tasks' | 'resources' | 'members' | 'activity' }
  | { name: 'group_tasks'; groupId: string }
  | { name: 'group_resources'; groupId: string }
  | { name: 'group_members'; groupId: string }
  | { name: 'profile' }
  | { name: 'admin' };
