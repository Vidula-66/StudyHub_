import mongoose from 'mongoose';
import { applyStandardJsonTransform } from './plugins.js';

const studyGroupSchema = new mongoose.Schema(
  {
    courseCode: { type: String, required: true, uppercase: true, trim: true, maxlength: 20 },
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    description: {
      type: String,
      default: 'Shared workspace for course notes, tasks, and exam coordination.',
      trim: true,
      maxlength: 600,
    },
    isPrivate: { type: Boolean, default: true },
    inviteCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    inviteRevoked: { type: Boolean, default: false },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
    coverImage: { type: String, trim: true },
  },
  { timestamps: true }
);

studyGroupSchema.index({ ownerId: 1, status: 1 });
applyStandardJsonTransform(studyGroupSchema);

export const StudyGroup = mongoose.model('StudyGroup', studyGroupSchema);
