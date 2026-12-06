import mongoose from 'mongoose';
import { escapeRegExp } from '../middlewares/validate.js';
import { Task } from '../models/Task.js';

export const taskRepository = {
  async findById(id) {
    const doc = await Task.findById(id).exec();
    return doc ? doc.toJSON() : null;
  },

  async listByGroup(groupId, { status, q } = {}) {
    const filter = { groupId };
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (q && q.trim()) {
      const regex = new RegExp(escapeRegExp(q.trim()), 'i');
      filter.$or = [{ title: regex }, { description: regex }];
    }
    const docs = await Task.find(filter).sort({ createdAt: -1 }).exec();
    return docs.map((d) => d.toJSON());
  },

  async listAssignedToUser(userId, groupIds) {
    if (!groupIds || groupIds.length === 0) return [];
    const docs = await Task.find({ assigneeId: userId, groupId: { $in: groupIds } })
      .sort({ createdAt: -1 })
      .exec();
    return docs.map((d) => d.toJSON());
  },

  async countByGroup(groupId) {
    return Task.countDocuments({ groupId });
  },

  async findGroupIdsWithRecentActivity(groupIds, since, until = new Date()) {
    const objectIds = (groupIds || [])
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    if (objectIds.length === 0) return [];
    const ids = await Task.distinct('groupId', {
      groupId: { $in: objectIds },
      $or: [
        { updatedAt: { $gte: since, $lte: until } },
        { createdAt: { $gte: since, $lte: until } },
      ],
    }).exec();
    return ids.map((id) => String(id));
  },

  async create(data) {
    const doc = await Task.create(data);
    return doc.toJSON();
  },

  async updateById(id, patch) {
    const doc = await Task.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true }).exec();
    return doc ? doc.toJSON() : null;
  },

  async unassignMemberTasks(groupId, userId, note) {
    return Task.updateMany(
      { groupId, assigneeId: userId },
      { $set: { assigneeId: null, assigneeUnassignedNote: note } }
    ).exec();
  },

  async deleteById(id) {
    const doc = await Task.findByIdAndDelete(id).exec();
    return doc ? doc.toJSON() : null;
  },
};
