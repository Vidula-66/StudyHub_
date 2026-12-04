import mongoose from 'mongoose';
import { applyStandardJsonTransform } from './plugins.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    academicContext: {
      type: String,
      default: 'Undergraduate Student · Campus Pilot',
      trim: true,
      maxlength: 160,
    },
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    status: {
      type: String,
      enum: ['active', 'suspended', 'pending_deletion'],
      default: 'active',
    },
    onboardingCompleted: { type: Boolean, default: false },
    theme: { type: String, enum: ['light', 'dark'], default: 'light' },
    avatarUrl: { type: String, trim: true },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });
applyStandardJsonTransform(userSchema, ['passwordHash']);

export const User = mongoose.model('User', userSchema);
