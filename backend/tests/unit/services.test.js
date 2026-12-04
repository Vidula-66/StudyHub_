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
  };

  const tasksRepo = {
    async countByGroup(groupId) {
      return Array.from(tasks.values()).filter((t) => t.groupId === groupId).length;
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
    async countByGroup(groupId) {
      return Array.from(resources.values()).filter((r) => r.groupId === groupId).length;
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
    async findReportById(id) {
      return reports.get(String(id)) || null;
    },
    async listReports() {
      return Array.from(reports.values());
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
    async listAuditEvents() {
      return audits;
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
});
