export function validateUpdateProfile(body) {
  const errors = [];
  if (body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 100) {
      errors.push({ field: 'name', message: 'Full name must be between 2 and 100 characters.' });
    }
  }
  if (body.academicContext !== undefined) {
    if (typeof body.academicContext !== 'string' || body.academicContext.trim().length > 160) {
      errors.push({ field: 'academicContext', message: 'Academic context must be at most 160 characters.' });
    }
  }
  if (body.theme !== undefined && !['light', 'dark'].includes(body.theme)) {
    errors.push({ field: 'theme', message: 'Theme must be light or dark.' });
  }
  if (body.onboardingCompleted !== undefined && typeof body.onboardingCompleted !== 'boolean') {
    errors.push({ field: 'onboardingCompleted', message: 'onboardingCompleted must be a boolean.' });
  }
  if (body.avatarUrl !== undefined && typeof body.avatarUrl !== 'string') {
    errors.push({ field: 'avatarUrl', message: 'avatarUrl must be a string.' });
  }
  return errors;
}
