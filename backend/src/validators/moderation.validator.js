import { isValidObjectId } from '../middlewares/validate.js';

const REPORT_CATEGORIES = ['broken_link', 'unauthorized_invite', 'inappropriate_content', 'other'];
const MODERATION_ACTIONS = ['Remove resource', 'Revoke invite', 'Resolve report', 'Dismiss'];

export function validateCreateReport(body) {
  const errors = [];
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (title.length < 3 || title.length > 200) {
    errors.push({ field: 'title', message: 'Issue description must be between 3 and 200 characters.' });
  }
  if (!REPORT_CATEGORIES.includes(body.category)) {
    errors.push({ field: 'category', message: 'Invalid report category.' });
  }
  if (body.groupId !== undefined && body.groupId !== null && body.groupId !== '' && !isValidObjectId(body.groupId)) {
    errors.push({ field: 'groupId', message: 'Invalid groupId format.' });
  }
  if (body.resourceId !== undefined && body.resourceId !== null && body.resourceId !== '' && !isValidObjectId(body.resourceId)) {
    errors.push({ field: 'resourceId', message: 'Invalid resourceId format.' });
  }
  return errors;
}

export function validateModerationAction(body) {
  const errors = [];
  const action = typeof body.action === 'string' ? body.action.trim() : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';

  if (!MODERATION_ACTIONS.includes(action)) {
    errors.push({ field: 'action', message: 'Unsupported moderation action.' });
  }
  if (reason.length < 2 || reason.length > 400) {
    errors.push({ field: 'reason', message: 'An audit reason (2–400 characters) is required.' });
  }
  return errors;
}
