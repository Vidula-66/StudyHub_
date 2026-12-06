import { escapeRegExp } from '../middlewares/validate.js';
import { User } from '../models/User.js';

export const userRepository = {
  async findByEmail(email, { includePassword = false } = {}) {
    const query = User.findOne({ email: String(email).trim().toLowerCase() });
    if (includePassword) query.select('+passwordHash');
    const doc = await query.exec();
    return doc ? (includePassword ? { ...doc.toJSON(), passwordHash: doc.passwordHash } : doc.toJSON()) : null;
  },

  async findById(id) {
    const doc = await User.findById(id).exec();
    return doc ? doc.toJSON() : null;
  },

  async findByIds(ids) {
    const docs = await User.find({ _id: { $in: ids } }).exec();
    return docs.map((d) => d.toJSON());
  },

  async queryUsers({ status, role, q, page = 1, limit = 10 } = {}) {
    const filter = {};
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (role && role !== 'all') {
      filter.role = role;
    }
    if (q && q.trim()) {
      const regex = new RegExp(escapeRegExp(q.trim()), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      User.countDocuments(filter),
    ]);

    return { items: docs.map((d) => d.toJSON()), total };
  },

  async create(data) {
    const doc = await User.create(data);
    return doc.toJSON();
  },

  async updateById(id, patch) {
    const doc = await User.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true }).exec();
    return doc ? doc.toJSON() : null;
  },

  async countActiveStudents() {
    return User.countDocuments({ role: 'student', status: 'active' });
  },
};
