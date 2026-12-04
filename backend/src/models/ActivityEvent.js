import mongoose from 'mongoose';
import { applyStandardJsonTransform } from './plugins.js';

const activityEventSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudyGroup', required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: { type: String, required: true, trim: true },
    actionType: {
      type: String,
      enum: [
        'resource_shared',
        'task_completed',
        'task_created',
        'member_joined',
        'ownership_transferred',
        'invite_rotated',
      ],
      required: true,
    },
    summary: { type: String, required: true, trim: true },
    targetName: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

activityEventSchema.index({ groupId: 1, createdAt: -1 });
applyStandardJsonTransform(activityEventSchema);

export const ActivityEvent = mongoose.model('ActivityEvent', activityEventSchema);
