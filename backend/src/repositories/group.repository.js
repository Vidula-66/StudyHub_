import mongoose from 'mongoose';
import { escapeRegExp } from '../middlewares/validate.js';
import { ActivityEvent } from '../models/ActivityEvent.js';
import { Membership } from '../models/Membership.js';
import { StudyGroup } from '../models/StudyGroup.js';

function toObjectIds(ids) {
  return (ids || [])
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .map((id) => new mongoose.Types.ObjectId(id));
}

export const groupRepository = {
  async findById(id) {
    const doc = await StudyGroup.findById(id).exec();
    return doc ? doc.toJSON() : null;
  },

  async findActiveById(id) {
    const doc = await StudyGroup.findOne({ _id: id, status: 'active' }).exec();
    return doc ? doc.toJSON() : null;
  },

  async findActiveByInviteCode(inviteCode) {
    const doc = await StudyGroup.findOne({
      inviteCode: String(inviteCode).trim().toUpperCase(),
      status: 'active',
    }).exec();
    return doc ? doc.toJSON() : null;
  },

  async findGroupsByUser(userId) {
    const memberships = await Membership.find({ userId }).lean().exec();
    const groupIds = memberships.map((m) => m.groupId);
    if (groupIds.length === 0) return [];
    const groups = await StudyGroup.find({ _id: { $in: groupIds }, status: 'active' })
      .sort({ createdAt: -1 })
      .exec();
    return groups.map((g) => g.toJSON());
  },

  async findOwnedActiveGroups(ownerId) {
    const groups = await StudyGroup.find({ ownerId, status: 'active' }).exec();
    return groups.map((g) => g.toJSON());
  },

  async listAllActive() {
    const groups = await StudyGroup.find({ status: 'active' }).exec();
    return groups.map((g) => g.toJSON());
  },

  async queryGroups({ status, inviteRevoked, q, page = 1, limit = 10 } = {}) {
    const filter = {};
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (inviteRevoked === 'true' || inviteRevoked === true) {
      filter.inviteRevoked = true;
    } else if (inviteRevoked === 'false' || inviteRevoked === false) {
      filter.inviteRevoked = false;
    }
    if (q && q.trim()) {
      const regex = new RegExp(escapeRegExp(q.trim()), 'i');
      filter.$or = [{ courseCode: regex }, { name: regex }];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      StudyGroup.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      StudyGroup.countDocuments(filter),
    ]);

    return { items: docs.map((d) => d.toJSON()), total };
  },

  async createGroup(data) {
    const doc = await StudyGroup.create(data);
    return doc.toJSON();
  },

  async updateGroupById(id, patch) {
    const doc = await StudyGroup.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true }).exec();
    return doc ? doc.toJSON() : null;
  },

  async findMembership(groupId, userId) {
    const doc = await Membership.findOne({ groupId, userId }).exec();
    return doc ? doc.toJSON() : null;
  },

  async listMembershipsByGroup(groupId) {
    const docs = await Membership.find({ groupId }).exec();
    return docs.map((d) => d.toJSON());
  },

  async countMembers(groupId) {
    return Membership.countDocuments({ groupId });
  },

  async countMembersByGroupIds(groupIds) {
    const objectIds = toObjectIds(groupIds);
    if (objectIds.length === 0) return new Map();
    const rows = await Membership.aggregate([
      { $match: { groupId: { $in: objectIds } } },
      { $group: { _id: '$groupId', count: { $sum: 1 } } },
    ]).exec();
    return new Map(rows.map((r) => [String(r._id), r.count]));
  },

  async createMembership(data) {
    const doc = await Membership.create(data);
    return doc.toJSON();
  },

  async updateMembershipRole(groupId, userId, role) {
    const doc = await Membership.findOneAndUpdate(
      { groupId, userId },
      { $set: { role } },
      { new: true }
    ).exec();
    return doc ? doc.toJSON() : null;
  },

  async deleteMembership(groupId, userId) {
    return Membership.deleteOne({ groupId, userId }).exec();
  },

  async deleteMembershipsByUser(userId) {
    return Membership.deleteMany({ userId }).exec();
  },

  async createActivity(data) {
    const doc = await ActivityEvent.create(data);
    return doc.toJSON();
  },

  async listActivitiesByGroup(groupId, limit = 50) {
    const docs = await ActivityEvent.find({ groupId }).sort({ createdAt: -1 }).limit(limit).exec();
    return docs.map((d) => d.toJSON());
  },

  async countActivitiesByGroup(groupId) {
    return ActivityEvent.countDocuments({ groupId });
  },

  async findGroupIdsWithRecentActivity(groupIds, since, until = new Date()) {
    const objectIds = toObjectIds(groupIds);
    if (objectIds.length === 0) return [];
    const ids = await ActivityEvent.distinct('groupId', {
      groupId: { $in: objectIds },
      createdAt: { $gte: since, $lte: until },
    }).exec();
    return ids.map((id) => String(id));
  },
};
