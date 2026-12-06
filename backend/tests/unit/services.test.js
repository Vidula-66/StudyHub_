import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { env } from '../../src/config/env.js';
import { createAuthService } from '../../src/services/auth.service.js';
import { createGroupService } from '../../src/services/group.service.js';
import { createModerationService } from '../../src/services/moderation.service.js';
import { createUserService } from '../../src/services/user.service.js';

function createMemoryRepos() {
  let idSeq = 1;
  const users = new Map();
  const groups = new Map();
  const memberships = [];
  const tasks = new Map();
  const resources = new Map();
  const activities = [];
  const reports = new Map();
  const audits = [];

  const isWithinWindow = (value, since, until) => {
    if (!value) return false;
    const ms = new Date(value).getTime();
    if (Number.isNaN(ms)) return false;
    return ms >= since.getTime() && ms <= until.getTime();
  };

  const usersRepo = {
    async findByEmail(email, { includePassword = false } = {}) {
      const normalized = email.trim().toLowerCase();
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
      return ids.map((id) => users.get(String(id))).filter(Boolean).map(({ passwordHash: _p, ...u }) => u);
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
      const id = `usr-${idSeq++}`;
      const doc = { id, ...data };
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
    async findActiveById(id) {
      const g = groups.get(String(id));
      return g && g.status === 'active' ? { ...g } : null;
    },
    async findActiveByInviteCode(code) {
      const target = code.trim().toUpperCase();
      for (const g of groups.values()) {
        if (g.inviteCode === target && g.status === 'active') return { ...g };
      }
      return null;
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
      const id = `grp-${idSeq++}`;
      const g = { id, ...data };
      groups.set(id, g);
      return { ...g };
    },
    async updateGroupById(id, patch) {
      const g = groups.get(String(id));
      if (!g) return null;
      const next = { ...g, ...patch };
      groups.set(String(id), next);
      return { ...next };
    },
    async findMembership(groupId, userId) {
      return memberships.find((m) => m.groupId === groupId && m.userId === userId) || null;
    },
    async listMembershipsByGroup(groupId) {
      return memberships.filter((m) => m.groupId === groupId);
    },
    async countMembers(groupId) {
      return memberships.filter((m) => m.groupId === groupId).length;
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
      const m = { id: `mem-${idSeq++}`, joinedAt: new Date(), ...data };
      memberships.push(m);
      return m;
    },
    async updateMembershipRole(groupId, userId, role) {
      const m = memberships.find((x) => x.groupId === groupId && x.userId === userId);
      if (m) m.role = role;
      return m || null;
    },
    async deleteMembership(groupId, userId) {
      const idx = memberships.findIndex((x) => x.groupId === groupId && x.userId === userId);
      if (idx >= 0) memberships.splice(idx, 1);
    },
    async deleteMembershipsByUser(userId) {
      for (let i = memberships.length - 1; i >= 0; i -= 1) {
        if (memberships[i].userId === userId) memberships.splice(i, 1);
      }
    },
    async createActivity(data) {
      const ev = { id: `act-${idSeq++}`, ...data };
      activities.push(ev);
      return ev;
    },
    async listActivitiesByGroup(groupId) {
      return activities.filter((a) => a.groupId === groupId);
    },
    async countActivitiesByGroup(groupId) {
      return activities.filter((a) => a.groupId === groupId).length;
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
    async countByGroup(groupId) {
      return Array.from(tasks.values()).filter((t) => t.groupId === groupId).length;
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
    async unassignMemberTasks(groupId, userId, note) {
      for (const t of tasks.values()) {
        if (t.groupId === groupId && t.assigneeId === userId) {
          t.assigneeId = null;
          t.assigneeUnassignedNote = note;
        }
      }
    },
    setTask(task) {
      tasks.set(task.id, task);
    },
    getTask(id) {
      return tasks.get(id);
    },
  };

  const resourcesRepo = {
    async findById(id) {
      const r = resources.get(String(id));
      return r ? { ...r } : null;
    },
    async countByGroup(groupId) {
      return Array.from(resources.values()).filter((r) => r.groupId === groupId).length;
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
    async deleteById(id) {
      const r = resources.get(String(id));
      if (!r) return null;
      resources.delete(String(id));
      return r;
    },
    setResource(res) {
      resources.set(res.id, res);
    },
  };

  const moderationRepo = {
    async createReport(data) {
      const id = `rep-${idSeq++}`;
      const r = { id, ...data };
      reports.set(id, r);
      return r;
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
      return reports.get(String(id)) || null;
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
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      const skip = (page - 1) * limit;
      return { items: filtered.slice(skip, skip + limit), total: filtered.length };
    },
    async updateReportStatus(id, status) {
      const r = reports.get(String(id));
      if (!r) return null;
      r.status = status;
      return r;
    },
    async createAuditEvent(data) {
      const ev = { id: `aud-${idSeq++}`, ...data };
      audits.push(ev);
      return ev;
    },
    async listAuditEvents(limit = 100) {
      return audits.slice(0, limit);
    },
    async queryAuditEvents({ since, until, q, page = 1, limit = 10 } = {}) {
      const needle = String(q || '').trim().toLowerCase();
      const filtered = audits
        .filter((a) => {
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
        })
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      const skip = (page - 1) * limit;
      return { items: filtered.slice(skip, skip + limit), total: filtered.length };
    },
    async countAuditEventsSince(since, until = new Date()) {
      return audits.filter((a) => isWithinWindow(a.createdAt, since, until)).length;
    },
    setReport(report) {
      reports.set(report.id, report);
    },
    setAudit(audit) {
      audits.push(audit);
    },
  };

  return { users, groups, usersRepo, groupsRepo, tasksRepo, resourcesRepo, moderationRepo };
}

describe('Service Business Rules', () => {
  it('blocks duplicate registration, hides passwordHash, and blocks suspended users', async () => {
    const { users, usersRepo } = createMemoryRepos();
    const authSvc = createAuthService(usersRepo);

    const { user } = await authSvc.register({
      name: 'Priya Nair',
      email: 'Priya@campus.edu.in',
      password: 'password123',
    });
    assert.equal(user.email, 'priya@campus.edu.in');
    assert.equal(user.role, 'student');
    assert.equal('passwordHash' in user, false);

    await assert.rejects(
      () => authSvc.register({ name: 'Priya 2', email: 'priya@campus.edu.in', password: 'password123' }),
      (err) => err.statusCode === 409
    );

    users.get(user.id).status = 'suspended';
    await assert.rejects(
      () => authSvc.login({ email: 'priya@campus.edu.in', password: 'password123' }),
      (err) => err.statusCode === 403
    );
  });

  it('enforces ownership transfer before leaving/deletion, archives last-member group, and unassigns tasks', async () => {
    const { usersRepo, groupsRepo, tasksRepo, resourcesRepo, groups } = createMemoryRepos();
    const authSvc = createAuthService(usersRepo);
    const userSvc = createUserService({ usersRepo, groupsRepo });
    const groupSvc = createGroupService({ groupsRepo, usersRepo, tasksRepo, resourcesRepo });

    const { user: owner } = await authSvc.register({
      name: 'Aarav',
      email: 'aarav@campus.edu.in',
      password: 'password123',
    });
    const { user: member } = await authSvc.register({
      name: 'Rohan',
      email: 'rohan@campus.edu.in',
      password: 'password123',
    });

    // Updating theme must not force onboardingCompleted=true
    const patched = await userSvc.updateProfile(owner.id, { theme: 'dark' });
    assert.equal(patched.onboardingCompleted, false);

    const { group, membership: ownerMem } = await groupSvc.createGroup(owner, {
      name: 'CS301 Algorithms',
      courseCode: 'CS301',
    });
    await groupSvc.joinByInviteCode(member, group.inviteCode);
    tasksRepo.setTask({ id: 'tsk-1', groupId: group.id, assigneeId: member.id, title: 'Solve Q1' });

    // Owner cannot leave or request deletion while >1 member exists
    await assert.rejects(() => groupSvc.leaveGroup(owner, group, ownerMem), (err) => err.statusCode === 409);
    await assert.rejects(() => userSvc.requestAccountDeletion(owner.id), (err) => err.statusCode === 409);

    // Removing member unassigns their tasks
    await groupSvc.removeMember(owner, group, member.id);
    assert.equal(tasksRepo.getTask('tsk-1').assigneeId, null);
    assert.match(tasksRepo.getTask('tsk-1').assigneeUnassignedNote, /Rohan/);

    // Solo owner requesting deletion archives the solo group
    const deletion = await userSvc.requestAccountDeletion(owner.id);
    assert.equal(deletion.requested, true);
    assert.equal(groups.get(group.id).status, 'archived');
  });

  it('deletes local uploaded file on Remove resource moderation action and creates audit log', async () => {
    const { usersRepo, groupsRepo, tasksRepo, resourcesRepo, moderationRepo } = createMemoryRepos();
    const authSvc = createAuthService(usersRepo);
    const groupSvc = createGroupService({ groupsRepo, usersRepo, tasksRepo, resourcesRepo });
    const modSvc = createModerationService({
      moderationRepo,
      groupsRepo,
      resourcesRepo,
      tasksRepo,
      usersRepo,
    });

    const { user: student } = await authSvc.register({
      name: 'Sneha',
      email: 'sneha@campus.edu.in',
      password: 'password123',
    });
    const { user: admin } = await authSvc.register({
      name: 'Admin',
      email: 'ops@studyhub.edu.in',
      password: 'adminpassword',
    });

    const { group } = await groupSvc.createGroup(student, { name: 'OS Prep', courseCode: 'CS302' });

    const prevUploadDir = env.uploadDir;
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'studyhub-mod-test-'));
    env.uploadDir = tempDir;
    const storageKey = 'test-upload.pdf';
    await fs.writeFile(path.join(tempDir, storageKey), 'dummy-pdf-bytes');

    try {
      resourcesRepo.setResource({
        id: 'res-1',
        groupId: group.id,
        title: 'Flagged PDF',
        storageKey,
      });

      const report = await modSvc.submitReport(student, {
        groupId: group.id,
        resourceId: 'res-1',
        title: 'Copyrighted textbook PDF',
        category: 'inappropriate_content',
      });

      const { report: resolved, auditEvent } = await modSvc.applyModerationAction(admin, report.id, {
        action: 'Remove resource',
        reason: 'Violates campus sharing policy',
      });

      assert.equal(resolved.status, 'resolved');
      assert.equal(auditEvent.reason, 'Violates campus sharing policy');
      await assert.rejects(() => fs.access(path.join(tempDir, storageKey)));
    } finally {
      env.uploadDir = prevUploadDir;
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it('validates reported resource ownership/membership and blocks moderation actions with missing targets', async () => {
    const { usersRepo, groupsRepo, tasksRepo, resourcesRepo, moderationRepo } = createMemoryRepos();
    const authSvc = createAuthService(usersRepo);
    const groupSvc = createGroupService({ groupsRepo, usersRepo, tasksRepo, resourcesRepo });
    const modSvc = createModerationService({
      moderationRepo,
      groupsRepo,
      resourcesRepo,
      tasksRepo,
      usersRepo,
    });

    const { user: owner } = await authSvc.register({
      name: 'Owner',
      email: 'owner@campus.edu.in',
      password: 'password123',
    });
    const { user: outsider } = await authSvc.register({
      name: 'Outsider',
      email: 'outsider@campus.edu.in',
      password: 'password123',
    });
    const { user: admin } = await authSvc.register({
      name: 'Admin',
      email: 'ops2@studyhub.edu.in',
      password: 'adminpassword',
    });

    const { group: g1 } = await groupSvc.createGroup(owner, { name: 'Group One', courseCode: 'CS101' });
    const { group: g2 } = await groupSvc.createGroup(outsider, { name: 'Group Two', courseCode: 'CS102' });

    resourcesRepo.setResource({
      id: 'res-g1',
      groupId: g1.id,
      title: 'Private Note',
    });

    // Non-existent resource -> 404
    await assert.rejects(
      () =>
        modSvc.submitReport(owner, {
          groupId: g1.id,
          resourceId: 'res-missing',
          title: 'Missing resource report',
          category: 'broken_link',
        }),
      (err) => err.statusCode === 404
    );

    // Mismatched groupId and resourceId -> 400
    await assert.rejects(
      () =>
        modSvc.submitReport(outsider, {
          groupId: g2.id,
          resourceId: 'res-g1',
          title: 'Cross group mismatch',
          category: 'broken_link',
        }),
      (err) => err.statusCode === 400
    );

    // Outsider omitting groupId cannot report a private group resource -> 403
    await assert.rejects(
      () =>
        modSvc.submitReport(outsider, {
          resourceId: 'res-g1',
          title: 'Unauthorized probe',
          category: 'inappropriate_content',
        }),
      (err) => err.statusCode === 403
    );

    // Member omitting groupId resolves groupId from resource
    const validResReport = await modSvc.submitReport(owner, {
      resourceId: 'res-g1',
      title: 'Broken link in Group One',
      category: 'broken_link',
    });
    assert.equal(validResReport.groupId, g1.id);

    // General report without resourceId cannot execute Remove resource -> 400
    const noResReport = await modSvc.submitReport(owner, {
      groupId: g1.id,
      title: 'General report without resource',
      category: 'broken_link',
    });
    await assert.rejects(
      () =>
        modSvc.applyModerationAction(admin, noResReport.id, {
          action: 'Remove resource',
          reason: 'Should fail without resourceId',
        }),
      (err) => err.statusCode === 400
    );

    // Report without groupId cannot execute Revoke invite -> 400
    const noGroupReport = await modSvc.submitReport(owner, {
      title: 'Unscoped invite complaint',
      category: 'unauthorized_invite',
    });
    await assert.rejects(
      () =>
        modSvc.applyModerationAction(admin, noGroupReport.id, {
          action: 'Revoke invite',
          reason: 'Should fail without groupId',
        }),
      (err) => err.statusCode === 400
    );

    // Remove resource succeeds for broken_link, then repeat action fails with 409
    const resolved = await modSvc.applyModerationAction(admin, validResReport.id, {
      action: 'Remove resource',
      reason: 'Confirmed broken URL',
    });
    assert.equal(resolved.report.status, 'resolved');

    await assert.rejects(
      () =>
        modSvc.applyModerationAction(admin, validResReport.id, {
          action: 'Dismiss',
          reason: 'Duplicate click',
        }),
      (err) => err.statusCode === 409
    );

    // If a resource was already deleted, Remove resource fails with 404 while Dismiss still succeeds
    resourcesRepo.setResource({ id: 'res-temp', groupId: g1.id, title: 'Temp PDF' });
    const deletedTargetReport = await modSvc.submitReport(owner, {
      groupId: g1.id,
      resourceId: 'res-temp',
      title: 'Flagged temp PDF',
      category: 'inappropriate_content',
    });
    await resourcesRepo.deleteById('res-temp');
    await assert.rejects(
      () =>
        modSvc.applyModerationAction(admin, deletedTargetReport.id, {
          action: 'Remove resource',
          reason: 'Attempt delete after owner removed it',
        }),
      (err) => err.statusCode === 404
    );
    const dismissed = await modSvc.applyModerationAction(admin, deletedTargetReport.id, {
      action: 'Dismiss',
      reason: 'Owner already removed the resource',
    });
    assert.equal(dismissed.report.status, 'dismissed');
  });

  it('computes 7-day admin metrics accurately across boundaries, missing timestamps, and empty data', async () => {
    const { usersRepo, groupsRepo, tasksRepo, resourcesRepo, moderationRepo } = createMemoryRepos();
    const modSvc = createModerationService({
      moderationRepo,
      groupsRepo,
      resourcesRepo,
      tasksRepo,
      usersRepo,
    });

    const now = new Date('2026-12-06T12:00:00.000Z');
    const exact7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const justOutside7d = new Date(exact7d.getTime() - 1);

    // Empty database -> all zero counts
    const emptyOverview = await modSvc.getAdminOverview({ now });
    assert.deepEqual(emptyOverview.metrics, {
      openReportsCount: 0,
      reportsLast7DaysCount: 0,
      wasgCount: 0,
      studentCount: 0,
      auditEventsCount: 0,
    });

    // Seed users (2 active students, 1 suspended student, 1 active admin)
    const s1 = await usersRepo.create({ name: 'S1', email: 's1@campus.edu.in', role: 'student', status: 'active' });
    const s2 = await usersRepo.create({ name: 'S2', email: 's2@campus.edu.in', role: 'student', status: 'active' });
    await usersRepo.create({ name: 'S3', email: 's3@campus.edu.in', role: 'student', status: 'suspended' });
    await usersRepo.create({ name: 'Adm', email: 'adm@studyhub.edu.in', role: 'admin', status: 'active' });

    // Group 1: active, 2 members, resource at exact 7d boundary -> counts as WASG
    const g1 = await groupsRepo.createGroup({ name: 'Active Boundary', courseCode: 'CS1', status: 'active' });
    await groupsRepo.createMembership({ groupId: g1.id, userId: s1.id, role: 'owner' });
    await groupsRepo.createMembership({ groupId: g1.id, userId: s2.id, role: 'member' });
    resourcesRepo.setResource({ id: 'r1', groupId: g1.id, title: 'Notes', createdAt: exact7d.toISOString() });

    // Group 2: active, 2 members, only activity >7d ago + task missing timestamp -> NOT WASG
    const g2 = await groupsRepo.createGroup({ name: 'Stale Group', courseCode: 'CS2', status: 'active' });
    await groupsRepo.createMembership({ groupId: g2.id, userId: s1.id, role: 'owner' });
    await groupsRepo.createMembership({ groupId: g2.id, userId: s2.id, role: 'member' });
    await groupsRepo.createActivity({
      groupId: g2.id,
      actorId: s1.id,
      actorName: 'S1',
      actionType: 'member_joined',
      summary: 'created',
      targetName: 'Stale Group',
      createdAt: justOutside7d.toISOString(),
    });
    tasksRepo.setTask({ id: 't-no-ts', groupId: g2.id, title: 'No timestamp task' });

    // Group 3: active, 1 member, recent task -> NOT WASG (<2 members)
    const g3 = await groupsRepo.createGroup({ name: 'Solo Group', courseCode: 'CS3', status: 'active' });
    await groupsRepo.createMembership({ groupId: g3.id, userId: s1.id, role: 'owner' });
    tasksRepo.setTask({ id: 't-solo', groupId: g3.id, title: 'Solo task', createdAt: now.toISOString() });

    // Group 4: archived, 2 members, recent task -> NOT WASG
    const g4 = await groupsRepo.createGroup({ name: 'Archived Group', courseCode: 'CS4', status: 'archived' });
    await groupsRepo.createMembership({ groupId: g4.id, userId: s1.id, role: 'owner' });
    await groupsRepo.createMembership({ groupId: g4.id, userId: s2.id, role: 'member' });
    tasksRepo.setTask({ id: 't-arch', groupId: g4.id, title: 'Archived task', createdAt: now.toISOString() });

    // Group 5: active, 2 members, task created >7d ago but updated inside 7d window -> counts as WASG
    const g5 = await groupsRepo.createGroup({ name: 'Updated Task Group', courseCode: 'CS5', status: 'active' });
    await groupsRepo.createMembership({ groupId: g5.id, userId: s1.id, role: 'owner' });
    await groupsRepo.createMembership({ groupId: g5.id, userId: s2.id, role: 'member' });
    tasksRepo.setTask({
      id: 't-updated-in-window',
      groupId: g5.id,
      title: 'Recently updated old task',
      createdAt: justOutside7d.toISOString(),
      updatedAt: exact7d.toISOString(),
    });

    // Reports: 1 open at exact7d, 1 open outside 7d, 1 resolved inside 7d, 1 open with invalid timestamp
    moderationRepo.setReport({ id: 'rep-1', code: 'R1', status: 'open', createdAt: exact7d.toISOString() });
    moderationRepo.setReport({ id: 'rep-2', code: 'R2', status: 'open', createdAt: justOutside7d.toISOString() });
    moderationRepo.setReport({ id: 'rep-3', code: 'R3', status: 'resolved', createdAt: now.toISOString() });
    moderationRepo.setReport({ id: 'rep-4', code: 'R4', status: 'open', createdAt: 'not-a-date' });

    // Audits: 105 recent audit events (>100 display cap), 1 outside 7d, 1 missing timestamp
    for (let i = 0; i < 105; i += 1) {
      moderationRepo.setAudit({ id: `aud-in-${i}`, createdAt: exact7d.toISOString() });
    }
    moderationRepo.setAudit({ id: 'aud-old', createdAt: justOutside7d.toISOString() });
    moderationRepo.setAudit({ id: 'aud-missing' });

    const overview = await modSvc.getAdminOverview({ now });
    assert.equal(overview.auditEvents.length, 100);
    assert.deepEqual(overview.metrics, {
      openReportsCount: 3,
      reportsLast7DaysCount: 2,
      wasgCount: 2,
      studentCount: 2,
      auditEventsCount: 105,
    });
  });

  it('filters, searches, and paginates admin moderation reports and audit events', async () => {
    const { usersRepo, groupsRepo, tasksRepo, resourcesRepo, moderationRepo } = createMemoryRepos();
    const modSvc = createModerationService({
      moderationRepo,
      groupsRepo,
      resourcesRepo,
      tasksRepo,
      usersRepo,
    });

    moderationRepo.setReport({
      id: 'r1',
      code: 'RPT-101',
      title: 'Dead SQL link',
      reporterName: 'Aarav Sharma',
      category: 'broken_link',
      status: 'open',
      createdAt: '2026-12-01T10:00:00.000Z',
    });
    moderationRepo.setReport({
      id: 'r2',
      code: 'RPT-102',
      title: 'Shared invite on public forum',
      reporterName: 'Priya Nair',
      category: 'unauthorized_invite',
      status: 'open',
      createdAt: '2026-12-03T10:00:00.000Z',
    });
    moderationRepo.setReport({
      id: 'r3',
      code: 'RPT-103',
      title: 'Another SQL link error',
      reporterName: 'Rohan Verma',
      category: 'broken_link',
      status: 'resolved',
      createdAt: '2026-12-05T10:00:00.000Z',
    });

    const openPage1 = await modSvc.listAdminReports({ status: 'open', page: 1, limit: 1 });
    assert.equal(openPage1.reports.length, 1);
    assert.equal(openPage1.reports[0].code, 'RPT-102');
    assert.deepEqual(openPage1.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 });

    const sqlSearch = await modSvc.listAdminReports({ status: 'all', category: 'broken_link', q: 'sql' });
    assert.equal(sqlSearch.reports.length, 2);
    assert.equal(sqlSearch.pagination.total, 2);

    const reporterSearch = await modSvc.listAdminReports({ status: 'all', q: 'priya' });
    assert.equal(reporterSearch.reports.length, 1);
    assert.equal(reporterSearch.reports[0].id, 'r2');

    const now = new Date('2026-12-06T12:00:00.000Z');
    moderationRepo.setAudit({
      id: 'a1',
      actorLabel: 'Admin (ops@studyhub.edu.in)',
      action: 'Remove resource on RPT-103',
      target: 'RPT-103',
      reason: 'Broken SQL mirror',
      createdAt: '2026-12-05T11:00:00.000Z',
    });
    moderationRepo.setAudit({
      id: 'a2',
      actorLabel: 'Admin (ops@studyhub.edu.in)',
      action: 'Revoke invite on RPT-099',
      target: 'RPT-099',
      reason: 'Leaked invite',
      createdAt: '2026-11-20T11:00:00.000Z',
    });
    moderationRepo.setAudit({
      id: 'a3',
      actorLabel: 'Admin (ops@studyhub.edu.in)',
      action: 'Dismiss on RPT-050',
      target: 'RPT-050',
      reason: 'Duplicate ticket',
      createdAt: '2026-10-15T11:00:00.000Z',
    });

    const audit7d = await modSvc.listAdminAuditEvents({ range: '7d', now });
    assert.equal(audit7d.auditEvents.length, 1);
    assert.equal(audit7d.auditEvents[0].id, 'a1');

    const audit30dPage1 = await modSvc.listAdminAuditEvents({ range: '30d', page: 1, limit: 1, now });
    assert.equal(audit30dPage1.auditEvents.length, 1);
    assert.deepEqual(audit30dPage1.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 });

    const auditSearch = await modSvc.listAdminAuditEvents({ range: 'all', q: 'RPT-050', now });
    assert.equal(auditSearch.auditEvents.length, 1);
    assert.equal(auditSearch.auditEvents[0].id, 'a3');
  });

  it('lists, filters, suspends, reactivates, and restores student accounts with audit logging and role guards', async () => {
    const { users, usersRepo, groupsRepo, tasksRepo, resourcesRepo, moderationRepo } = createMemoryRepos();
    const modSvc = createModerationService({
      moderationRepo,
      groupsRepo,
      resourcesRepo,
      tasksRepo,
      usersRepo,
    });

    const admin = await usersRepo.create({
      name: 'Pilot Admin',
      email: 'ops@studyhub.edu.in',
      passwordHash: 'hashed-secret',
      role: 'admin',
      status: 'active',
    });
    const otherAdmin = await usersRepo.create({
      name: 'Second Admin',
      email: 'ops2@studyhub.edu.in',
      passwordHash: 'hashed-secret',
      role: 'admin',
      status: 'active',
    });
    const s1 = await usersRepo.create({
      name: 'Aarav Sharma',
      email: 'aarav@campus.edu.in',
      passwordHash: 'hashed-secret',
      role: 'student',
      status: 'active',
    });
    const s2 = await usersRepo.create({
      name: 'Priya Nair',
      email: 'priya@campus.edu.in',
      passwordHash: 'hashed-secret',
      role: 'student',
      status: 'pending_deletion',
    });

    const listedStudents = await modSvc.listAdminUsers({ role: 'student', page: 1, limit: 1 });
    assert.equal(listedStudents.users.length, 1);
    assert.equal('passwordHash' in listedStudents.users[0], false);
    assert.deepEqual(listedStudents.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 });

    const searched = await modSvc.listAdminUsers({ status: 'pending_deletion', q: 'priya' });
    assert.equal(searched.users.length, 1);
    assert.equal(searched.users[0].id, s2.id);

    // Self-modification and modifying another admin are blocked
    await assert.rejects(
      () => modSvc.updateAdminUserStatus(admin, admin.id, { status: 'suspended', reason: 'Self test' }),
      (err) => err.statusCode === 400
    );
    await assert.rejects(
      () => modSvc.updateAdminUserStatus(admin, otherAdmin.id, { status: 'suspended', reason: 'Peer admin test' }),
      (err) => err.statusCode === 403
    );

    // Missing user -> 404
    await assert.rejects(
      () => modSvc.updateAdminUserStatus(admin, 'missing-user', { status: 'suspended', reason: 'Missing user' }),
      (err) => err.statusCode === 404
    );

    // Suspend active student -> status updated & audit logged; repeat -> 409
    const suspendedRes = await modSvc.updateAdminUserStatus(admin, s1.id, {
      status: 'suspended',
      reason: 'Abusive spam reports',
    });
    assert.equal(suspendedRes.user.status, 'suspended');
    assert.equal(suspendedRes.auditEvent.target, s1.email);
    assert.match(suspendedRes.auditEvent.action, /Suspend user/);

    await assert.rejects(
      () => modSvc.updateAdminUserStatus(admin, s1.id, { status: 'suspended', reason: 'Already suspended' }),
      (err) => err.statusCode === 409
    );

    // Reactivate suspended student
    const reactivatedRes = await modSvc.updateAdminUserStatus(admin, s1.id, {
      status: 'active',
      reason: 'Appeal approved',
    });
    assert.equal(reactivatedRes.user.status, 'active');
    assert.match(reactivatedRes.auditEvent.action, /Reactivate user/);

    // Pending deletion cannot be directly suspended, only restored to active
    await assert.rejects(
      () => modSvc.updateAdminUserStatus(admin, s2.id, { status: 'suspended', reason: 'Invalid transition' }),
      (err) => err.statusCode === 409
    );
    const restoredRes = await modSvc.updateAdminUserStatus(admin, s2.id, {
      status: 'active',
      reason: 'Student cancelled deletion request',
    });
    assert.equal(restoredRes.user.status, 'active');
    assert.equal(users.get(s2.id).status, 'active');
    assert.match(restoredRes.auditEvent.action, /Restore account/);
  });

  it('lists group metadata without private fields and revokes/restores invites with audit logging', async () => {
    const { usersRepo, groupsRepo, tasksRepo, resourcesRepo, moderationRepo } = createMemoryRepos();
    const groupSvc = createGroupService({ groupsRepo, usersRepo, tasksRepo, resourcesRepo });
    const modSvc = createModerationService({
      moderationRepo,
      groupsRepo,
      resourcesRepo,
      tasksRepo,
      usersRepo,
    });

    const owner = await usersRepo.create({
      name: 'Owner',
      email: 'owner2@campus.edu.in',
      role: 'student',
      status: 'active',
    });
    const admin = await usersRepo.create({
      name: 'Admin',
      email: 'ops3@studyhub.edu.in',
      role: 'admin',
      status: 'active',
    });

    const { group: g1 } = await groupSvc.createGroup(owner, { name: 'CS301 Trees', courseCode: 'CS301' });
    const { group: g2 } = await groupSvc.createGroup(owner, { name: 'DBMS Lab', courseCode: 'CS304' });
    await groupsRepo.updateGroupById(g2.id, { status: 'archived' });

    const listPage1 = await modSvc.listAdminGroups({ status: 'active', q: 'CS301', page: 1, limit: 5 });
    assert.equal(listPage1.groups.length, 1);
    assert.equal(listPage1.groups[0].id, g1.id);
    assert.equal(listPage1.groups[0].memberCount, 1);
    assert.equal('inviteCode' in listPage1.groups[0], false);
    assert.equal('description' in listPage1.groups[0], false);
    assert.equal('ownerId' in listPage1.groups[0], false);

    // Revoke invite via admin group endpoint
    const revoked = await modSvc.updateAdminGroupInvite(admin, g1.id, {
      inviteRevoked: true,
      reason: 'Leaked on campus forum',
    });
    assert.equal(revoked.group.inviteRevoked, true);
    assert.equal('inviteCode' in revoked.group, false);
    assert.match(revoked.auditEvent.action, /Revoke invite/);

    // Duplicate revoke -> 409
    await assert.rejects(
      () => modSvc.updateAdminGroupInvite(admin, g1.id, { inviteRevoked: true, reason: 'Already revoked' }),
      (err) => err.statusCode === 409
    );

    // Archived group -> 404
    await assert.rejects(
      () => modSvc.updateAdminGroupInvite(admin, g2.id, { inviteRevoked: true, reason: 'Archived group' }),
      (err) => err.statusCode === 404
    );

    // Restore invite -> active again
    const restored = await modSvc.updateAdminGroupInvite(admin, g1.id, {
      inviteRevoked: false,
      reason: 'Owner rotated leak context',
    });
    assert.equal(restored.group.inviteRevoked, false);
    assert.match(restored.auditEvent.action, /Restore invite/);
  });
});
