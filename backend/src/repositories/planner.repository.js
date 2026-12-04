import { escapeRegExp } from '../middlewares/validate.js';
import { StudyTarget } from '../models/StudyTarget.js';

export const plannerRepository = {
  async findById(id) {
    const doc = await StudyTarget.findById(id).exec();
    return doc ? doc.toJSON() : null;
  },

  async listByUser(userId, { subject, status, q } = {}) {
    const filter = { userId };
    if (subject && subject !== 'all') {
      filter.subject = subject;
    }
    if (status === 'completed') {
      filter.completed = true;
    } else if (status === 'pending') {
      filter.completed = false;
    }
    if (q && q.trim()) {
      const regex = new RegExp(escapeRegExp(q.trim()), 'i');
      filter.$or = [{ title: regex }, { subject: regex }];
    }
    const docs = await StudyTarget.find(filter).sort({ targetDate: 1, createdAt: -1 }).exec();
    return docs.map((d) => d.toJSON());
  },

  async create(data) {
    const doc = await StudyTarget.create(data);
    return doc.toJSON();
  },

  async updateById(id, patch) {
    const doc = await StudyTarget.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true }).exec();
    return doc ? doc.toJSON() : null;
  },

  async deleteById(id) {
    const doc = await StudyTarget.findByIdAndDelete(id).exec();
    return doc ? doc.toJSON() : null;
  },
};
