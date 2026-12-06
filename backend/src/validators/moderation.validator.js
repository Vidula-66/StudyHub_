import { isValidObjectId } from '../middlewares/validate.js';

const REPORT_CATEGORIES = ['broken_link', 'unauthorized_invite', 'inappropriate_content', 'other'];
const REPORT_STATUSES = ['open', 'resolved', 'dismissed', 'all'];
const AUDIT_RANGES = ['7d', '30d', 'all'];
const USER_STATUS_FILTERS = ['active', 'suspended', 'pending_deletion', 'all'];
const USER_ROLE_FILTERS = ['student', 'admin', 'all'];
const ADMIN_MUTABLE_USER_STATUSES = ['active', 'suspended'];
const GROUP_STATUS_FILTERS = ['active', 'archived', 'all'];
const GROUP_INVITE_FILTERS = ['true', 'false', 'all'];
const MODERATION_ACTIONS = ['Remove resource', 'Revoke invite', 'Resolve report', 'Dismiss'];

function validateAuditReason(reasonInput, errors) {
  const reason = typeof reasonInput === 'string' ? reasonInput.trim() : '';
  if (reason.length < 2 || reason.length > 400) {
    errors.push({ field: 'reason', message: 'An audit reason (2–400 characters) is required.' });
  }
}

function validateSearchAndPagination(query, errors) {
  if (query.q !== undefined) {
    if (typeof query.q !== 'string' || query.q.trim().length > 100) {
      errors.push({ field: 'q', message: 'Search query must be a string up to 100 characters.' });
    }
  }
  if (query.page !== undefined && query.page !== '') {
    const rawPage = String(query.page).trim();
    const pageNum = Number(rawPage);
    if (!/^\d+$/.test(rawPage) || !Number.isInteger(pageNum) || pageNum < 1 || pageNum > 10000) {
      errors.push({ field: 'page', message: 'Page must be an integer between 1 and 10000.' });
    }
  }
  if (query.limit !== undefined && query.limit !== '') {
    const rawLimit = String(query.limit).trim();
    const limitNum = Number(rawLimit);
    if (!/^\d+$/.test(rawLimit) || !Number.isInteger(limitNum) || limitNum < 1 || limitNum > 100) {
      errors.push({ field: 'limit', message: 'Limit must be an integer between 1 and 100.' });
    }
  }
}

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

  if (!MODERATION_ACTIONS.includes(action)) {
    errors.push({ field: 'action', message: 'Unsupported moderation action.' });
  }
  validateAuditReason(body.reason, errors);
  return errors;
}

export function validateListReportsQuery(query = {}) {
  const errors = [];
  if (query.status !== undefined && query.status !== '' && !REPORT_STATUSES.includes(String(query.status))) {
    errors.push({ field: 'status', message: 'Invalid report status filter.' });
  }
  if (
    query.category !== undefined &&
    query.category !== '' &&
    query.category !== 'all' &&
    !REPORT_CATEGORIES.includes(String(query.category))
  ) {
    errors.push({ field: 'category', message: 'Invalid report category filter.' });
  }
  validateSearchAndPagination(query, errors);
  return errors;
}

export function validateListAuditEventsQuery(query = {}) {
  const errors = [];
  if (query.range !== undefined && query.range !== '' && !AUDIT_RANGES.includes(String(query.range))) {
    errors.push({ field: 'range', message: 'Invalid audit date range filter.' });
  }
  validateSearchAndPagination(query, errors);
  return errors;
}

export function validateListUsersQuery(query = {}) {
  const errors = [];
  if (query.status !== undefined && query.status !== '' && !USER_STATUS_FILTERS.includes(String(query.status))) {
    errors.push({ field: 'status', message: 'Invalid user status filter.' });
  }
  if (query.role !== undefined && query.role !== '' && !USER_ROLE_FILTERS.includes(String(query.role))) {
    errors.push({ field: 'role', message: 'Invalid user role filter.' });
  }
  validateSearchAndPagination(query, errors);
  return errors;
}

export function validateUpdateUserStatus(body = {}) {
  const errors = [];
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  if (!ADMIN_MUTABLE_USER_STATUSES.includes(status)) {
    errors.push({ field: 'status', message: 'User status must be "active" or "suspended".' });
  }
  validateAuditReason(body.reason, errors);
  return errors;
}

export function validateListGroupsQuery(query = {}) {
  const errors = [];
  if (query.status !== undefined && query.status !== '' && !GROUP_STATUS_FILTERS.includes(String(query.status))) {
    errors.push({ field: 'status', message: 'Invalid group status filter.' });
  }
  if (
    query.inviteRevoked !== undefined &&
    query.inviteRevoked !== '' &&
    !GROUP_INVITE_FILTERS.includes(String(query.inviteRevoked))
  ) {
    errors.push({ field: 'inviteRevoked', message: 'Invalid inviteRevoked filter.' });
  }
  validateSearchAndPagination(query, errors);
  return errors;
}

export function validateUpdateGroupInvite(body = {}) {
  const errors = [];
  if (typeof body.inviteRevoked !== 'boolean') {
    errors.push({ field: 'inviteRevoked', message: 'inviteRevoked must be a boolean.' });
  }
  validateAuditReason(body.reason, errors);
  return errors;
}
