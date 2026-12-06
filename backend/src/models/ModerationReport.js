import mongoose from 'mongoose';
import { applyStandardJsonTransform } from './plugins.js';

const moderationReportSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true },
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reporterName: { type: String, required: true, trim: true },
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudyGroup' },
    resourceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource' },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    category: {
      type: String,
      enum: ['broken_link', 'unauthorized_invite', 'inappropriate_content', 'other'],
      required: true,
    },
    status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open' },
  },
  { timestamps: true }
);

moderationReportSchema.index({ status: 1, createdAt: -1 });
moderationReportSchema.index({ category: 1, status: 1, createdAt: -1 });
applyStandardJsonTransform(moderationReportSchema);

export const ModerationReport = mongoose.model('ModerationReport', moderationReportSchema);
