const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function validateCreateStudyTarget(body) {
  const errors = [];
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const mins = Number(body.plannedMinutes);
  const targetDate = typeof body.targetDate === 'string' ? body.targetDate.trim() : '';

  if (!subject || subject.length > 120) {
    errors.push({ field: 'subject', message: 'Subject is required (max 120 characters).' });
  }
  if (!title || title.length > 200) {
    errors.push({ field: 'title', message: 'Study target description is required (max 200 characters).' });
  }
  if (!Number.isInteger(mins) || mins < 5 || mins > 600) {
    errors.push({ field: 'plannedMinutes', message: 'Planned duration must be an integer between 5 and 600 minutes.' });
  }
  if (targetDate && !ISO_DATE_REGEX.test(targetDate)) {
    errors.push({ field: 'targetDate', message: 'Target date must use YYYY-MM-DD format.' });
  }
  return errors;
}

export function validateUpdateStudyTarget(body) {
  const errors = [];
  if (body.subject !== undefined) {
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    if (!subject || subject.length > 120) {
      errors.push({ field: 'subject', message: 'Subject cannot be empty (max 120 characters).' });
    }
  }
  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 200) {
      errors.push({ field: 'title', message: 'Study target cannot be empty (max 200 characters).' });
    }
  }
  if (body.plannedMinutes !== undefined) {
    const mins = Number(body.plannedMinutes);
    if (!Number.isInteger(mins) || mins < 5 || mins > 600) {
      errors.push({ field: 'plannedMinutes', message: 'Planned duration must be an integer between 5 and 600 minutes.' });
    }
  }
  if (body.targetDate !== undefined) {
    const targetDate = typeof body.targetDate === 'string' ? body.targetDate.trim() : '';
    if (!ISO_DATE_REGEX.test(targetDate)) {
      errors.push({ field: 'targetDate', message: 'Target date must use YYYY-MM-DD format.' });
    }
  }
  if (body.completed !== undefined && typeof body.completed !== 'boolean') {
    errors.push({ field: 'completed', message: 'completed must be a boolean.' });
  }
  return errors;
}
