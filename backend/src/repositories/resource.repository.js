import { escapeRegExp } from '../middlewares/validate.js';
import { Resource } from '../models/Resource.js';

export const resourceRepository = {
  async findById(id, { includeStorage = false } = {}) {
    const query = Resource.findById(id);
    if (includeStorage) query.select('+storageKey');
    const doc = await query.exec();
    if (!doc) return null;
    return includeStorage ? { ...doc.toJSON(), storageKey: doc.storageKey } : doc.toJSON();
  },

  async listByGroup(groupId, { type, q } = {}) {
    const filter = { groupId };
    if (type === 'pdf') {
      filter.type = 'pdf';
    } else if (type === 'docs') {
      filter.type = { $in: ['docx', 'png'] };
    } else if (type === 'link') {
      filter.type = 'link';
    }
    if (q && q.trim()) {
      filter.title = new RegExp(escapeRegExp(q.trim()), 'i');
    }
    const docs = await Resource.find(filter).sort({ createdAt: -1 }).exec();
    return docs.map((d) => d.toJSON());
  },

  async countByGroup(groupId) {
    return Resource.countDocuments({ groupId });
  },

  async create(data) {
    const doc = await Resource.create(data);
    return doc.toJSON();
  },

  async updateById(id, patch) {
    const doc = await Resource.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true }).exec();
    return doc ? doc.toJSON() : null;
  },

  async deleteById(id) {
    const doc = await Resource.findByIdAndDelete(id).select('+storageKey').exec();
    return doc ? { ...doc.toJSON(), storageKey: doc.storageKey } : null;
  },
};
