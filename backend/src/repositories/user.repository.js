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
