import { escapeRegExp } from '../middlewares/validate.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { ModerationReport } from '../models/ModerationReport.js';

export const moderationRepository = {
  async createReport(data) {
    const doc = await ModerationReport.create(data);
    return doc.toJSON();
  },

  async countReports() {
    return ModerationReport.countDocuments();
  },

  async countOpenReports() {
    return ModerationReport.countDocuments({ status: 'open' });
  },

  async countReportsSince(since, until = new Date()) {
    return ModerationReport.countDocuments({
      createdAt: { $gte: since, $lte: until },
    });
  },

  async findReportById(id) {
    const doc = await ModerationReport.findById(id).exec();
    return doc ? doc.toJSON() : null;
  },

  async listReports({ status } = {}) {
    const filter = status && status !== 'all' ? { status } : {};
    const docs = await ModerationReport.find(filter).sort({ createdAt: -1 }).exec();
    return docs.map((d) => d.toJSON());
  },

  async queryReports({ status, category, q, page = 1, limit = 10 } = {}) {
    const filter = {};
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (category && category !== 'all') {
      filter.category = category;
    }
    if (q && q.trim()) {
      const regex = new RegExp(escapeRegExp(q.trim()), 'i');
      filter.$or = [{ code: regex }, { title: regex }, { reporterName: regex }];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      ModerationReport.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      ModerationReport.countDocuments(filter),
    ]);

    return { items: docs.map((d) => d.toJSON()), total };
  },

  async updateReportStatus(id, status) {
    const doc = await ModerationReport.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true, runValidators: true }
    ).exec();
    return doc ? doc.toJSON() : null;
  },

  async createAuditEvent(data) {
    const doc = await AuditEvent.create(data);
    return doc.toJSON();
  },

  async listAuditEvents(limit = 100) {
    const docs = await AuditEvent.find().sort({ createdAt: -1 }).limit(limit).exec();
    return docs.map((d) => d.toJSON());
  },

  async queryAuditEvents({ since, until, q, page = 1, limit = 10 } = {}) {
    const filter = {};
    if (since instanceof Date && until instanceof Date) {
      filter.createdAt = { $gte: since, $lte: until };
    }
    if (q && q.trim()) {
      const regex = new RegExp(escapeRegExp(q.trim()), 'i');
      filter.$or = [{ actorLabel: regex }, { action: regex }, { target: regex }, { reason: regex }];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      AuditEvent.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      AuditEvent.countDocuments(filter),
    ]);

    return { items: docs.map((d) => d.toJSON()), total };
  },

  async countAuditEventsSince(since, until = new Date()) {
    return AuditEvent.countDocuments({
      createdAt: { $gte: since, $lte: until },
    });
  },
};
