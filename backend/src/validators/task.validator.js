import { isValidObjectId } from '../middlewares/validate.js';

const TASK_STATUSES = ['overdue', 'in_progress', 'completed'];

export function validateCreateTask(body) {
  const errors = [];
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';

  if (!title || title.length > 200) {
    errors.push({ field: 'title', message: 'Task title is required (max 200 characters).' });
  }
  if (description.length > 1000) {
    errors.push({ field: 'description', message: 'Description must be at most 1000 characters.' });
  }
  if (body.assigneeId !== undefined && body.assigneeId !== null && body.assigneeId !== '' && !isValidObjectId(body.assigneeId)) {
    errors.push({ field: 'assigneeId', message: 'Invalid assignee identifier.' });
  }
  if (dueDate.length > 40) {
    errors.push({ field: 'dueDate', message: 'Due date must be at most 40 characters.' });
  }
  return errors;
}

export function validateUpdateTask(body) {
  const errors = [];
  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 200) {
      errors.push({ field: 'title', message: 'Task title cannot be empty (max 200 characters).' });
    }
  }
  if (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 1000)) {
    errors.push({ field: 'description', message: 'Description must be at most 1000 characters.' });
  }
  if (body.status !== undefined && !TASK_STATUSES.includes(body.status)) {
    errors.push({ field: 'status', message: 'Status must be overdue, in_progress, or completed.' });
  }
  if (body.assigneeId !== undefined && body.assigneeId !== null && body.assigneeId !== '' && !isValidObjectId(body.assigneeId)) {
    errors.push({ field: 'assigneeId', message: 'Invalid assignee identifier.' });
  }
  if (body.dueDate !== undefined) {
    const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';
    if (!dueDate || dueDate.length > 40) {
      errors.push({ field: 'dueDate', message: 'Due date must be between 1 and 40 characters.' });
    }
  }
  return errors;
}
