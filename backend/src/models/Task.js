import mongoose from 'mongoose';
import { applyStandardJsonTransform } from './plugins.js';

const taskSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudyGroup', required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 1000 },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assigneeUnassignedNote: { type: String, trim: true, maxlength: 200 },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    dueDate: { type: String, required: true, trim: true, maxlength: 40 },
    status: {
      type: String,
      enum: ['overdue', 'in_progress', 'completed'],
      default: 'in_progress',
    },
    completedAt: { type: String, trim: true },
  },
  { timestamps: true }
);

taskSchema.index({ groupId: 1, status: 1 });
taskSchema.index({ assigneeId: 1, status: 1 });
applyStandardJsonTransform(taskSchema);

export const Task = mongoose.model('Task', taskSchema);
