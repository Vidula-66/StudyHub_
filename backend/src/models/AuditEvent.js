import mongoose from 'mongoose';
import { applyStandardJsonTransform } from './plugins.js';

const auditEventSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorLabel: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    target: { type: String, required: true, trim: true },
    reason: { type: String, required: true, trim: true, maxlength: 400 },
  },
  { timestamps: true }
);

auditEventSchema.index({ createdAt: -1 });
applyStandardJsonTransform(auditEventSchema);

export const AuditEvent = mongoose.model('AuditEvent', auditEventSchema);
