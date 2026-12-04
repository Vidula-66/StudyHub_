import mongoose from 'mongoose';
import { applyStandardJsonTransform } from './plugins.js';

const pointEventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sourceId: { type: String, required: true, trim: true },
    kind: { type: String, enum: ['study_target', 'group_task'], required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    points: { type: Number, required: true, min: 1 },
    isoDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    earnedAt: { type: String, required: true },
  },
  { timestamps: true }
);

pointEventSchema.index({ userId: 1, sourceId: 1 }, { unique: true });
pointEventSchema.index({ userId: 1, createdAt: -1 });
applyStandardJsonTransform(pointEventSchema);

export const PointEvent = mongoose.model('PointEvent', pointEventSchema);
