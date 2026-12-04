import mongoose from 'mongoose';
import { applyStandardJsonTransform } from './plugins.js';

const resourceSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudyGroup', required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    type: { type: String, enum: ['pdf', 'docx', 'png', 'link'], required: true },
    urlOrRef: { type: String, required: true, trim: true, maxlength: 1000 },
    storageKey: { type: String, select: false },
    mimeType: { type: String },
    fileSizeBytes: { type: Number },
    fileSizeLabel: { type: String, required: true, default: 'External link' },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pinned: { type: Boolean, default: false },
    unavailable: { type: Boolean, default: false },
  },
  { timestamps: true }
);

resourceSchema.index({ groupId: 1, createdAt: -1 });
resourceSchema.index({ groupId: 1, type: 1 });
applyStandardJsonTransform(resourceSchema, ['storageKey']);

export const Resource = mongoose.model('Resource', resourceSchema);
