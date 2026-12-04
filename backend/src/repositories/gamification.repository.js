import { PointEvent } from '../models/PointEvent.js';

export const gamificationRepository = {
  async listPointEventsByUser(userId) {
    const docs = await PointEvent.find({ userId }).sort({ createdAt: -1 }).exec();
    return docs.map((d) => d.toJSON());
  },

  async upsertPointEvent({ userId, sourceId, kind, title, points, isoDate, earnedAt }) {
    const doc = await PointEvent.findOneAndUpdate(
      { userId, sourceId },
      { $set: { kind, title, points, isoDate, earnedAt } },
      { upsert: true, new: true, runValidators: true }
    ).exec();
    return doc.toJSON();
  },

  async removePointEventBySource(sourceId) {
    return PointEvent.deleteMany({ sourceId }).exec();
  },
};
