import { isValidObjectId } from '../middlewares/validate.js';

export function validateCreateGroup(body) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const courseCode = typeof body.courseCode === 'string' ? body.courseCode.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';

  if (name.length < 3 || name.length > 120) {
    errors.push({ field: 'name', message: 'Group name must be between 3 and 120 characters.' });
  }
  if (courseCode.length > 20) {
    errors.push({ field: 'courseCode', message: 'Course code must be at most 20 characters.' });
  }
  if (description.length > 600) {
    errors.push({ field: 'description', message: 'Description must be at most 600 characters.' });
  }
  if (body.isPrivate !== undefined && typeof body.isPrivate !== 'boolean') {
    errors.push({ field: 'isPrivate', message: 'isPrivate must be a boolean.' });
  }
  return errors;
}

export function validateJoinGroup(body) {
  const errors = [];
  const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';
  if (inviteCode.length < 4 || inviteCode.length > 32) {
    errors.push({ field: 'inviteCode', message: 'Enter a valid invite code (at least 4 characters).' });
  }
  return errors;
}

export function validateTransferOwnership(body) {
  const errors = [];
  if (!isValidObjectId(body.newOwnerId)) {
    errors.push({ field: 'newOwnerId', message: 'Select a valid member to transfer ownership.' });
  }
  return errors;
}
