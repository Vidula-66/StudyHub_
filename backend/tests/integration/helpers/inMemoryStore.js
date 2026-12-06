import crypto from 'node:crypto';
import { createAuthController } from '../../../src/controllers/auth.controller.js';
import { createGamificationController } from '../../../src/controllers/gamification.controller.js';
import { createGroupController } from '../../../src/controllers/group.controller.js';
import { createModerationController } from '../../../src/controllers/moderation.controller.js';
import { createPlannerController } from '../../../src/controllers/planner.controller.js';
import { createResourceController } from '../../../src/controllers/resource.controller.js';
import { createTaskController } from '../../../src/controllers/task.controller.js';
import { createUserController } from '../../../src/controllers/user.controller.js';
import { createAuthenticate } from '../../../src/middlewares/auth.js';
import { createRequireGroupMember, createRequireGroupOwner } from '../../../src/middlewares/groupAccess.js';
import { createAuthService } from '../../../src/services/auth.service.js';
import { createGamificationService } from '../../../src/services/gamification.service.js';
import { createGroupService } from '../../../src/services/group.service.js';
import { createModerationService } from '../../../src/services/moderation.service.js';
import { createPlannerService } from '../../../src/services/planner.service.js';
import { createResourceService } from '../../../src/services/resource.service.js';
import { createTaskService } from '../../../src/services/task.service.js';
import { createUserService } from '../../../src/services/user.service.js';

function newObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

function isWithinWindow(value, since, until) {
  if (!value) return false;
  const ms = new Date(value).getTime();
  if (Number.isNaN(ms)) return false;
  return ms >= since.getTime() && ms <= until.getTime();
}

export function createInMemoryAppDeps() {
  const users = new Map();
  const groups = new Map();
  const memberships = [];
  const tasks = new Map();
  const resources = new Map();
  const activities = [];
  const targets = new Map();
  const pointEvents = new Map();
  const reports = new Map();
  const audits = [];

  const usersRepo = {
    async findByEmail(email, { includePassword = false } = {}) {
      const normalized = String(email).trim().toLowerCase();
      for (const u of users.values()) {
        if (u.email === normalized) {
          if (includePassword) return { ...u };
          const { passwordHash: _pw, ...safe } = u;
          return safe;
        }
      }
      return null;
    },
    async findById(id) {
      const u = users.get(String(id));
      if (!u) return null;
      const { passwordHash: _pw, ...safe } = u;
      return safe;
    },
    async findByIds(ids) {
      return ids
        .map((id) => users.get(String(id)))
        .filter(Boolean)
        .map(({ passwordHash: _pw, ...safe }) => safe);
    },
    async queryUsers({ status, role, q, page = 1, limit = 10 } = {}) {
      const needle = String(q || '').trim().toLowerCase();
      const filtered = Array.from(users.values())
        .filter((u) => {
          if (status && status !== 'all' && u.status !== status) return false;
          if (role && role !== 'all' && u.role !== role) return false;
          if (needle) {
            return (
              (u.name || '').toLowerCase().includes(needle) ||
              (u.email || '').toLowerCase().includes(needle)
            );
          }
          return true;
        })
        .reverse()
        .map(({ passwordHash: _pw, ...safe }) => ({ ...safe }));
      const skip = (page - 1) * limit;
      return { items: filtered.slice(skip, skip + limit), total: filtered.length };
    },
    async create(data) {
      const id = newObjectId();
      const doc = { id, ...data, createdAt: new Date().toISOString() };
      users.set(id, doc);
      const { passwordHash: _pw, ...safe } = doc;
      return safe;
    },
    async updateById(id, patch) {
      const u = users.get(String(id));
      if (!u) return null;
      const next = { ...u, ...patch };
      users.set(String(id), next);
      const { passwordHash: _pw, ...safe } = next;
      return safe;
    },
    async countActiveStudents() {
      return Array.from(users.values()).filter((u) => u.role === 'student' && u.status === 'active').length;
    },
  };

  const groupsRepo = {
    async findById(id) {
      const g = groups.get(String(id));
      return g ? { ...g } : null;
    },
    async findActiveById(id) {
      const g = groups.get(String(id));
      return g && g.status === 'active' ? { ...g } : null;
    },
    async findActiveByInviteCode(code) {
      const normalized = String(code).trim().toUpperCase();
      for (const g of groups.values()) {
        if (g.inviteCode === normalized && g.status === 'active') return { ...g };
      }
      return null;
    },
    async findGroupsByUser(userId) {
      const groupIds = new Set(memberships.filter((m) => m.userId === userId).map((m) => m.groupId));
      return Array.from(groups.values())
        .filter((g) => groupIds.has(g.id) && g.status === 'active')
        .map((g) => ({ ...g }));
    },
    async findOwnedActiveGroups(ownerId) {
      return Array.from(groups.values()).filter((g) => g.ownerId === ownerId && g.status === 'active');
    },
    async listAllActive() {
      return Array.from(groups.values()).filter((g) => g.status === 'active');
    },
    async queryGroups({ status, inviteRevoked, q, page = 1, limit = 10 } = {}) {
      const needle = String(q || '').trim().toLowerCase();
      const filtered = Array.from(groups.values())
        .filter((g) => {
          if (status && status !== 'all' && g.status !== status) return false;
          if (inviteRevoked === 'true' || inviteRevoked === true) {
            if (!g.inviteRevoked) return false;
          } else if (inviteRevoked === 'false' || inviteRevoked === false) {
            if (g.inviteRevoked) return false;
          }
          if (needle) {
            return (
              (g.courseCode || '').toLowerCase().includes(needle) ||
              (g.name || '').toLowerCase().includes(needle)
            );
          }
          return true;
        })
        .reverse()
        .map((g) => ({ ...g }));
      const skip = (page - 1) * limit;
      return { items: filtered.slice(skip, skip + limit), total: filtered.length };
    },
    async createGroup(data) {
      const id = newObjectId();
      const doc = { id, ...data, createdAt: new Date().toISOString() };
      groups.set(id, doc);
      return { ...doc };
    },
    async updateGroupById(id, patch) {
      const g = groups.get(String(id));
      if (!g) return null;
      const next = { ...g, ...patch };
      groups.set(String(id), next);
      return { ...next };
    },
    async findMembership(groupId, userId) {
      return memberships.find((m) => m.groupId === String(groupId) && m.userId === String(userId)) || null;
    },
    async listMembershipsByGroup(groupId) {
      return memberships.filter((m) => m.groupId === String(groupId));
    },
    async countMembers(groupId) {
      return memberships.filter((m) => m.groupId === String(groupId)).length;
    },
    async countMembersByGroupIds(groupIds) {
      const counts = new Map();
      const target = new Set((groupIds || []).map(String));
      for (const m of memberships) {
        if (target.has(String(m.groupId))) {
          counts.set(String(m.groupId), (counts.get(String(m.groupId)) || 0) + 1);
        }
      }
      return counts;
    },
    async createMembership(data) {
      const doc = { id: newObjectId(), joinedAt: new Date().toISOString(), ...data };
      memberships.push(doc);
      return { ...doc };
    },
    async updateMembershipRole(groupId, userId, role) {
      const m = memberships.find((x) => x.groupId === String(groupId) && x.userId === String(userId));
      if (m) m.role = role;
      return m ? { ...m } : null;
    },
    async deleteMembership(groupId, userId) {
      const idx = memberships.findIndex((x) => x.groupId === String(groupId) && x.userId === String(userId));
      if (idx >= 0) memberships.splice(idx, 1);
    },
    async deleteMembershipsByUser(userId) {
      for (let i = memberships.length - 1; i >= 0; i -= 1) {
        if (memberships[i].userId === String(userId)) memberships.splice(i, 1);
      }
    },
    async createActivity(data) {
      const doc = { id: newObjectId(), ...data, createdAt: new Date().toISOString() };
      activities.unshift(doc);
      return doc;
    },
    async listActivitiesByGroup(groupId, limit = 50) {
      return activities.filter((a) => a.groupId === String(groupId)).slice(0, limit);
    },
    async countActivitiesByGroup(groupId) {
      return activities.filter((a) => a.groupId === String(groupId)).length;
    },
    async findGroupIdsWithRecentActivity(groupIds, since, until = new Date()) {
      const target = new Set((groupIds || []).map(String));
      const matched = new Set();
      for (const a of activities) {
        if (target.has(String(a.groupId)) && isWithinWindow(a.createdAt, since, until)) {
          matched.add(String(a.groupId));
        }
      }
      return Array.from(matched);
    },
  };

  const tasksRepo = {
    async findById(id) {
      const t = tasks.get(String(id));
      return t ? { ...t } : null;
    },
    async listByGroup(groupId, { status, q } = {}) {
      return Array.from(tasks.values()).filter((t) => {
        if (t.groupId !== String(groupId)) return false;
        if (status && status !== 'all' && t.status !== status) return false;
        if (q && q.trim()) {
          const needle = q.trim().toLowerCase();
          return (
            t.title.toLowerCase().includes(needle) ||
            (t.description || '').toLowerCase().includes(needle)
          );
        }
        return true;
      });
    },
    async listAssignedToUser(userId, groupIds) {
      const allowed = new Set(groupIds);
      return Array.from(tasks.values()).filter((t) => t.assigneeId === userId && allowed.has(t.groupId));
    },
    async countByGroup(groupId) {
      return Array.from(tasks.values()).filter((t) => t.groupId === String(groupId)).length;
    },
    async findGroupIdsWithRecentActivity(groupIds, since, until = new Date()) {
      const target = new Set((groupIds || []).map(String));
      const matched = new Set();
      for (const t of tasks.values()) {
        if (
          target.has(String(t.groupId)) &&
          (isWithinWindow(t.updatedAt, since, until) || isWithinWindow(t.createdAt, since, until))
        ) {
          matched.add(String(t.groupId));
        }
      }
      return Array.from(matched);
    },
    async create(data) {
      const id = newObjectId();
      const nowIso = new Date().toISOString();
      const doc = { id, ...data, createdAt: nowIso, updatedAt: nowIso };
      tasks.set(id, doc);
      return { ...doc };
    },
    async updateById(id, patch) {
      const t = tasks.get(String(id));
      if (!t) return null;
      const next = { ...t, ...patch, updatedAt: new Date().toISOString() };
      tasks.set(String(id), next);
      return { ...next };
    },
    async unassignMemberTasks(groupId, userId, note) {
      for (const t of tasks.values()) {
        if (t.groupId === String(groupId) && t.assigneeId === String(userId)) {
          t.assigneeId = null;
          t.assigneeUnassignedNote = note;
        }
      }
    },
    async deleteById(id) {
      const t = tasks.get(String(id));
      if (!t) return null;
      tasks.delete(String(id));
      return t;
    },
  };

  const resourcesRepo = {
    async findById(id, { includeStorage = false } = {}) {
      const r = resources.get(String(id));
      if (!r) return null;
      if (includeStorage) return { ...r };
      const { storageKey: _sk, ...safe } = r;
      return safe;
    },
    async listByGroup(groupId, { type, q } = {}) {
      return Array.from(resources.values())
        .filter((r) => {
          if (r.groupId !== String(groupId)) return false;
          if (type === 'pdf' && r.type !== 'pdf') return false;
          if (type === 'docs' && !['docx', 'png'].includes(r.type)) return false;
          if (type === 'link' && r.type !== 'link') return false;
          if (q && q.trim() && !r.title.toLowerCase().includes(q.trim().toLowerCase())) return false;
          return true;
        })
        .map(({ storageKey: _sk, ...safe }) => safe);
    },
    async countByGroup(groupId) {
      return Array.from(resources.values()).filter((r) => r.groupId === String(groupId)).length;
    },
    async findGroupIdsWithRecentActivity(groupIds, since, until = new Date()) {
      const target = new Set((groupIds || []).map(String));
      const matched = new Set();
      for (const r of resources.values()) {
        if (target.has(String(r.groupId)) && isWithinWindow(r.createdAt, since, until)) {
          matched.add(String(r.groupId));
        }
      }
      return Array.from(matched);
    },
    async create(data) {
      const id = newObjectId();
      const doc = { id, ...data, createdAt: new Date().toISOString() };
      resources.set(id, doc);
      const { storageKey: _sk, ...safe } = doc;
      return safe;
    },
    async updateById(id, patch) {
      const r = resources.get(String(id));
      if (!r) return null;
      const next = { ...r, ...patch };
      resources.set(String(id), next);
      const { storageKey: _sk, ...safe } = next;
      return safe;
    },
    async deleteById(id) {
      const r = resources.get(String(id));
      if (!r) return null;
      resources.delete(String(id));
      return { ...r };
    },
  };

  const plannersRepo = {
    async findById(id) {
      const t = targets.get(String(id));
      return t ? { ...t } : null;
    },
    async listByUser(userId, { subject, status, q } = {}) {
      return Array.from(targets.values()).filter((t) => {
        if (t.userId !== userId) return false;
        if (subject && subject !== 'all' && t.subject !== subject) return false;
        if (status === 'completed' && !t.completed) return false;
        if (status === 'pending' && t.completed) return false;
        if (q && q.trim()) {
          const needle = q.trim().toLowerCase();
          return t.title.toLowerCase().includes(needle) || t.subject.toLowerCase().includes(needle);
        }
        return true;
      });
    },
    async create(data) {
      const id = newObjectId();
      const doc = { id, ...data, createdAt: new Date().toISOString() };
      targets.set(id, doc);
      return { ...doc };
    },
    async updateById(id, patch) {
      const t = targets.get(String(id));
      if (!t) return null;
      const next = { ...t, ...patch };
      targets.set(String(id), next);
      return { ...next };
    },
    async deleteById(id) {
      const t = targets.get(String(id));
      if (!t) return null;
      targets.delete(String(id));
      return t;
    },
  };

  const gamificationRepo = {
    async listPointEventsByUser(userId) {
      return Array.from(pointEvents.values()).filter((ev) => ev.userId === userId);
    },
    async upsertPointEvent(ev) {
      pointEvents.set(`${ev.userId}:${ev.sourceId}`, { id: newObjectId(), ...ev });
      return ev;
    },
    async removePointEventBySource(sourceId) {
      for (const [k, ev] of pointEvents.entries()) {
        if (ev.sourceId === sourceId) pointEvents.delete(k);
      }
    },
  };

  const moderationRepo = {
    async createReport(data) {
      const id = newObjectId();
      const doc = { id, ...data, createdAt: new Date().toISOString() };
      reports.set(id, doc);
      return { ...doc };
    },
    async countReports() {
      return reports.size;
    },
    async countOpenReports() {
      return Array.from(reports.values()).filter((r) => r.status === 'open').length;
    },
    async countReportsSince(since, until = new Date()) {
      return Array.from(reports.values()).filter((r) => isWithinWindow(r.createdAt, since, until)).length;
    },
    async findReportById(id) {
      const r = reports.get(String(id));
      return r ? { ...r } : null;
    },
    async listReports({ status } = {}) {
      return Array.from(reports.values()).filter((r) => (!status || status === 'all' ? true : r.status === status));
    },
    async queryReports({ status, category, q, page = 1, limit = 10 } = {}) {
      const needle = String(q || '').trim().toLowerCase();
      const filtered = Array.from(reports.values())
        .filter((r) => {
          if (status && status !== 'all' && r.status !== status) return false;
          if (category && category !== 'all' && r.category !== category) return false;
          if (needle) {
            return (
              (r.code || '').toLowerCase().includes(needle) ||
              (r.title || '').toLowerCase().includes(needle) ||
              (r.reporterName || '').toLowerCase().includes(needle)
            );
          }
          return true;
        })
        .reverse();
      const skip = (page - 1) * limit;
      return { items: filtered.slice(skip, skip + limit).map((r) => ({ ...r })), total: filtered.length };
    },
    async updateReportStatus(id, status) {
      const r = reports.get(String(id));
      if (!r) return null;
      r.status = status;
      return { ...r };
    },
    async createAuditEvent(data) {
      const doc = { id: newObjectId(), ...data, createdAt: new Date().toISOString() };
      audits.unshift(doc);
      return doc;
    },
    async listAuditEvents(limit = 100) {
      return audits.slice(0, limit);
    },
    async queryAuditEvents({ since, until, q, page = 1, limit = 10 } = {}) {
      const needle = String(q || '').trim().toLowerCase();
      const filtered = audits.filter((a) => {
        if (since instanceof Date && until instanceof Date && !isWithinWindow(a.createdAt, since, until)) {
          return false;
        }
        if (needle) {
          return (
            (a.actorLabel || '').toLowerCase().includes(needle) ||
            (a.action || '').toLowerCase().includes(needle) ||
            (a.target || '').toLowerCase().includes(needle) ||
            (a.reason || '').toLowerCase().includes(needle)
          );
        }
        return true;
      });
      const skip = (page - 1) * limit;
      return { items: filtered.slice(skip, skip + limit).map((a) => ({ ...a })), total: filtered.length };
    },
    async countAuditEventsSince(since, until = new Date()) {
      return audits.filter((a) => isWithinWindow(a.createdAt, since, until)).length;
    },
  };

  const authService = createAuthService(usersRepo);
  const userService = createUserService({ usersRepo, groupsRepo });
  const groupService = createGroupService({ groupsRepo, usersRepo, tasksRepo, resourcesRepo });
  const taskService = createTaskService({ tasksRepo, groupsRepo, gamificationRepo });
  const resourceService = createResourceService({ resourcesRepo, groupsRepo });
  const plannerService = createPlannerService({ plannersRepo, gamificationRepo });
  const gamificationService = createGamificationService({
    plannersRepo,
    tasksRepo,
    groupsRepo,
    gamificationRepo,
  });
  const moderationService = createModerationService({
    moderationRepo,
    groupsRepo,
    resourcesRepo,
    tasksRepo,
    usersRepo,
  });

  return {
    store: { users, groups, memberships, tasks, resources, activities, targets, pointEvents, reports, audits },
    authenticate: createAuthenticate(usersRepo),
    requireGroupMember: createRequireGroupMember(groupsRepo),
    requireGroupOwner: createRequireGroupOwner(groupsRepo),
    getDbState: () => 'connected',
    controllers: {
      auth: createAuthController(authService),
      user: createUserController(userService),
      group: createGroupController(groupService),
      task: createTaskController(taskService),
      resource: createResourceController(resourceService),
      planner: createPlannerController(plannerService),
      gamification: createGamificationController(gamificationService),
      moderation: createModerationController(moderationService),
    },
  };
}
