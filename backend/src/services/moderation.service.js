import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { groupRepository } from '../repositories/group.repository.js';
import { moderationRepository } from '../repositories/moderation.repository.js';
import { resourceRepository } from '../repositories/resource.repository.js';
import { taskRepository } from '../repositories/task.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function resolveMetricWindow(nowInput, durationMs = SEVEN_DAYS_MS) {
  const now = nowInput instanceof Date && !Number.isNaN(nowInput.getTime()) ? nowInput : new Date();
  const since = new Date(now.getTime() - durationMs);
  return { since, now };
}

function normalizePagination(pageInput, limitInput, defaultLimit = 10) {
  const parsedPage = Number.parseInt(String(pageInput ?? ''), 10);
  const parsedLimit = Number.parseInt(String(limitInput ?? ''), 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const limit = Number.isFinite(parsedLimit) && parsedLimit >= 1 ? Math.min(parsedLimit, 100) : defaultLimit;
  return { page, limit };
}

function buildPaginationMeta(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

function toAdminGroupSummary(group, memberCount = 0) {
  return {
    id: group.id,
    courseCode: group.courseCode,
    name: group.name,
    status: group.status,
    isPrivate: Boolean(group.isPrivate),
    inviteRevoked: Boolean(group.inviteRevoked),
    memberCount,
    createdAt: group.createdAt,
  };
}

async function deleteStoredFileIfPresent(storageKey) {
  if (!storageKey) return;
  const fullPath = path.join(env.uploadDir, path.basename(storageKey));
  try {
    await fs.unlink(fullPath);
  } catch {
    // File may already be removed; keep moderation action resilient
  }
}

export function createModerationService({
  moderationRepo = moderationRepository,
  groupsRepo = groupRepository,
  resourcesRepo = resourceRepository,
  tasksRepo = taskRepository,
  usersRepo = userRepository,
} = {}) {
  async function setGroupInviteRevoked(groupId, inviteRevoked, { rejectIfUnchanged = false } = {}) {
    const targetGroup = await groupsRepo.findActiveById(groupId);
    if (!targetGroup) {
      throw notFound('Target study group not found or already archived.');
    }
    if (rejectIfUnchanged && Boolean(targetGroup.inviteRevoked) === Boolean(inviteRevoked)) {
      throw conflict(inviteRevoked ? 'Group invite is already revoked.' : 'Group invite is already active.');
    }
    return groupsRepo.updateGroupById(groupId, { inviteRevoked: Boolean(inviteRevoked) });
  }

  return {
    async submitReport(user, { groupId, resourceId, title, category }) {
      let targetGroupId = groupId || undefined;

      if (resourceId) {
        const resource = await resourcesRepo.findById(resourceId);
        if (!resource) {
          throw notFound('Target resource not found.');
        }
        if (targetGroupId && String(resource.groupId) !== String(targetGroupId)) {
          throw badRequest('Reported resource does not belong to the specified study group.');
        }
        targetGroupId = String(resource.groupId);
      }

      if (targetGroupId) {
        const group = await groupsRepo.findActiveById(targetGroupId);
        if (!group) throw notFound('Target study group not found.');
        const membership = await groupsRepo.findMembership(targetGroupId, user.id);
        if (!membership && user.role !== 'admin') {
          throw forbidden('Only active members can report issues inside a private study group.');
        }
      }

      const count = await moderationRepo.countReports();
      const baseCode = `RPT-${105 + count}`;
      const payload = {
        code: baseCode,
        reporterId: user.id,
        reporterName: user.name,
        groupId: targetGroupId,
        resourceId: resourceId || undefined,
        title: title.trim(),
        category,
        status: 'open',
      };

      try {
        return await moderationRepo.createReport(payload);
      } catch (err) {
        if (err?.code === 11000) {
          const fallbackCode = `${baseCode}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
          return moderationRepo.createReport({ ...payload, code: fallbackCode });
        }
        throw err;
      }
    },

    async getAdminOverview({ now } = {}) {
      const window = resolveMetricWindow(now);
      const [
        reports,
        auditEvents,
        activeGroups,
        studentCount,
        openReportsCount,
        reportsLast7DaysCount,
        auditEvents7dCount,
      ] = await Promise.all([
        moderationRepo.listReports(),
        moderationRepo.listAuditEvents(),
        groupsRepo.listAllActive(),
        usersRepo.countActiveStudents(),
        moderationRepo.countOpenReports(),
        moderationRepo.countReportsSince(window.since, window.now),
        moderationRepo.countAuditEventsSince(window.since, window.now),
      ]);

      let wasgCount = 0;
      const activeGroupIds = activeGroups.map((g) => String(g.id));
      if (activeGroupIds.length > 0) {
        const [memberCounts, recentTaskGroups, recentResourceGroups, recentActivityGroups] = await Promise.all([
          groupsRepo.countMembersByGroupIds(activeGroupIds),
          tasksRepo.findGroupIdsWithRecentActivity(activeGroupIds, window.since, window.now),
          resourcesRepo.findGroupIdsWithRecentActivity(activeGroupIds, window.since, window.now),
          groupsRepo.findGroupIdsWithRecentActivity(activeGroupIds, window.since, window.now),
        ]);

        const recentlyActiveGroupIds = new Set([
          ...recentTaskGroups.map(String),
          ...recentResourceGroups.map(String),
          ...recentActivityGroups.map(String),
        ]);

        for (const groupId of activeGroupIds) {
          const memberCount = memberCounts.get(groupId) || 0;
          if (memberCount >= 2 && recentlyActiveGroupIds.has(groupId)) {
            wasgCount += 1;
          }
        }
      }

      return {
        metrics: {
          openReportsCount,
          reportsLast7DaysCount,
          wasgCount,
          studentCount,
          auditEventsCount: auditEvents7dCount,
        },
        reports,
        auditEvents,
      };
    },

    async listAdminReports({ status = 'all', category = 'all', q = '', page, limit } = {}) {
      const normalized = normalizePagination(page, limit, 10);
      const { items, total } = await moderationRepo.queryReports({
        status: status || 'all',
        category: category || 'all',
        q: String(q || '').trim(),
        page: normalized.page,
        limit: normalized.limit,
      });
      return {
        reports: items,
        pagination: buildPaginationMeta(normalized.page, normalized.limit, total),
      };
    },

    async listAdminAuditEvents({ range = 'all', q = '', page, limit, now } = {}) {
      const normalized = normalizePagination(page, limit, 10);
      let window = {};
      if (range === '7d') {
        window = resolveMetricWindow(now, SEVEN_DAYS_MS);
      } else if (range === '30d') {
        window = resolveMetricWindow(now, THIRTY_DAYS_MS);
      }

      const { items, total } = await moderationRepo.queryAuditEvents({
        since: window.since,
        until: window.now,
        q: String(q || '').trim(),
        page: normalized.page,
        limit: normalized.limit,
      });
      return {
        auditEvents: items,
        pagination: buildPaginationMeta(normalized.page, normalized.limit, total),
      };
    },

    async listAdminUsers({ status = 'all', role = 'all', q = '', page, limit } = {}) {
      const normalized = normalizePagination(page, limit, 10);
      const { items, total } = await usersRepo.queryUsers({
        status: status || 'all',
        role: role || 'all',
        q: String(q || '').trim(),
        page: normalized.page,
        limit: normalized.limit,
      });
      return {
        users: items,
        pagination: buildPaginationMeta(normalized.page, normalized.limit, total),
      };
    },

    async updateAdminUserStatus(adminUser, targetUserId, { status, reason }) {
      const targetUser = await usersRepo.findById(targetUserId);
      if (!targetUser) {
        throw notFound('User account not found.');
      }
      if (String(targetUser.id) === String(adminUser.id)) {
        throw badRequest('You cannot change your own account status.');
      }
      if (targetUser.role === 'admin') {
        throw forbidden('Admin account statuses cannot be modified from the moderation console.');
      }
      if (targetUser.status === 'pending_deletion' && status === 'suspended') {
        throw conflict('Accounts pending deletion can only be restored to active status.');
      }
      if (targetUser.status === status) {
        throw conflict(`User account is already ${status}.`);
      }

      const updatedUser = await usersRepo.updateById(targetUserId, { status });
      const actionLabel =
        targetUser.status === 'pending_deletion' && status === 'active'
          ? 'Restore account'
          : status === 'suspended'
            ? 'Suspend user'
            : 'Reactivate user';

      const auditEvent = await moderationRepo.createAuditEvent({
        actorId: adminUser.id,
        actorLabel: `Admin (${adminUser.email})`,
        action: `${actionLabel} (${targetUser.email})`,
        target: targetUser.email,
        reason: reason.trim(),
      });

      return { user: updatedUser, auditEvent };
    },

    async listAdminGroups({ status = 'all', inviteRevoked = 'all', q = '', page, limit } = {}) {
      const normalized = normalizePagination(page, limit, 10);
      const { items, total } = await groupsRepo.queryGroups({
        status: status || 'all',
        inviteRevoked: inviteRevoked || 'all',
        q: String(q || '').trim(),
        page: normalized.page,
        limit: normalized.limit,
      });

      const groupIds = items.map((g) => String(g.id));
      const memberCounts = groupIds.length > 0 ? await groupsRepo.countMembersByGroupIds(groupIds) : new Map();

      return {
        groups: items.map((g) => toAdminGroupSummary(g, memberCounts.get(String(g.id)) || 0)),
        pagination: buildPaginationMeta(normalized.page, normalized.limit, total),
      };
    },

    async updateAdminGroupInvite(adminUser, groupId, { inviteRevoked, reason }) {
      const updatedGroup = await setGroupInviteRevoked(groupId, inviteRevoked, { rejectIfUnchanged: true });
      const memberCount = await groupsRepo.countMembers(groupId);
      const actionLabel = inviteRevoked ? 'Revoke invite' : 'Restore invite';

      const auditEvent = await moderationRepo.createAuditEvent({
        actorId: adminUser.id,
        actorLabel: `Admin (${adminUser.email})`,
        action: `${actionLabel} (${updatedGroup.courseCode})`,
        target: `${updatedGroup.courseCode} · ${updatedGroup.name}`,
        reason: reason.trim(),
      });

      return {
        group: toAdminGroupSummary(updatedGroup, memberCount),
        auditEvent,
      };
    },

    async applyModerationAction(adminUser, reportId, { action, reason }) {
      const report = await moderationRepo.findReportById(reportId);
      if (!report) throw notFound('Moderation report not found.');
      if (report.status !== 'open') {
        throw conflict(`Report ${report.code} is already ${report.status}.`);
      }

      if (action === 'Remove resource') {
        if (!report.resourceId) {
          throw badRequest('Cannot remove resource: this report does not reference a resource.');
        }
        const targetResource = await resourcesRepo.findById(report.resourceId);
        if (!targetResource) {
          throw notFound('Target resource no longer exists. Use "Resolve report" or "Dismiss" instead.');
        }
        if (report.groupId && String(targetResource.groupId) !== String(report.groupId)) {
          throw conflict('Reported resource does not match the report study group.');
        }
        const deletedResource = await resourcesRepo.deleteById(report.resourceId);
        await deleteStoredFileIfPresent(deletedResource?.storageKey);
      }
      if (action === 'Revoke invite') {
        if (!report.groupId) {
          throw badRequest('Cannot revoke invite: this report does not reference a study group.');
        }
        await setGroupInviteRevoked(report.groupId, true);
      }

      const nextStatus = action === 'Dismiss' ? 'dismissed' : 'resolved';
      const updatedReport = await moderationRepo.updateReportStatus(reportId, nextStatus);

      const auditEvent = await moderationRepo.createAuditEvent({
        actorId: adminUser.id,
        actorLabel: `Admin (${adminUser.email})`,
        action: `${action} on ${report.code}`,
        target: report.code,
        reason: reason.trim(),
      });

      return { report: updatedReport, auditEvent };
    },
  };
}

export const moderationService = createModerationService();
