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

  async findReportById(id) {
    const doc = await ModerationReport.findById(id).exec();
    return doc ? doc.toJSON() : null;
  },

  async listReports({ status } = {}) {
    const filter = status ? { status } : {};
    const docs = await ModerationReport.find(filter).sort({ createdAt: -1 }).exec();
    return docs.map((d) => d.toJSON());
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
};
