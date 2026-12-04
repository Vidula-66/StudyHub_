import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { groupRepository } from '../repositories/group.repository.js';
import { moderationRepository } from '../repositories/moderation.repository.js';
import { resourceRepository } from '../repositories/resource.repository.js';
import { taskRepository } from '../repositories/task.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { conflict, forbidden, notFound } from '../utils/AppError.js';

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
  return {
    async submitReport(user, { groupId, resourceId, title, category }) {
      if (groupId) {
        const group = await groupsRepo.findActiveById(groupId);
        if (!group) throw notFound('Target study group not found.');
        const membership = await groupsRepo.findMembership(groupId, user.id);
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
        groupId: groupId || undefined,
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

    async getAdminOverview() {
      const [reports, auditEvents, activeGroups, studentCount] = await Promise.all([
        moderationRepo.listReports(),
        moderationRepo.listAuditEvents(),
        groupsRepo.listAllActive(),
        usersRepo.countActiveStudents(),
      ]);

      let wasgCount = 0;
      for (const group of activeGroups) {
        const memberCount = await groupsRepo.countMembers(group.id);
        if (memberCount < 2) continue;
        const [taskCount, resCount, actCount] = await Promise.all([
          tasksRepo.countByGroup(group.id),
          resourcesRepo.countByGroup(group.id),
          groupsRepo.countActivitiesByGroup(group.id),
        ]);
        if (taskCount > 0 || resCount > 0 || actCount > 0) {
          wasgCount += 1;
        }
      }

      const openReportsCount = reports.filter((r) => r.status === 'open').length;

      return {
        metrics: {
          openReportsCount,
          wasgCount,
          studentCount,
          auditEventsCount: auditEvents.length,
        },
        reports,
        auditEvents,
      };
    },

    async applyModerationAction(adminUser, reportId, { action, reason }) {
      const report = await moderationRepo.findReportById(reportId);
      if (!report) throw notFound('Moderation report not found.');
      if (report.status !== 'open') {
        throw conflict(`Report ${report.code} is already ${report.status}.`);
      }

      if (action === 'Remove resource' && report.resourceId) {
        const deletedResource = await resourcesRepo.deleteById(report.resourceId);
        await deleteStoredFileIfPresent(deletedResource?.storageKey);
      }
      if (action === 'Revoke invite' && report.groupId) {
        await groupsRepo.updateGroupById(report.groupId, { inviteRevoked: true });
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
