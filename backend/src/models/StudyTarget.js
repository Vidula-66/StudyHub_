import mongoose from 'mongoose';
import { applyStandardJsonTransform } from './plugins.js';

const studyTargetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    plannedMinutes: { type: Number, required: true, min: 5, max: 600 },
    targetDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    completed: { type: Boolean, default: false },
    completedAt: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
  },
  { timestamps: true }
);

studyTargetSchema.index({ userId: 1, targetDate: 1 });
applyStandardJsonTransform(studyTargetSchema);

export const StudyTarget = mongoose.model('StudyTarget', studyTargetSchema);
