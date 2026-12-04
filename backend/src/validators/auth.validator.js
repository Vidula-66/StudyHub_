const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegister(body) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const academicContext = typeof body.academicContext === 'string' ? body.academicContext.trim() : '';

  if (name.length < 2 || name.length > 100) {
    errors.push({ field: 'name', message: 'Full name must be between 2 and 100 characters.' });
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Enter a valid campus email address.' });
  }
  if (password.length < 8 || password.length > 128) {
    errors.push({ field: 'password', message: 'Password must be between 8 and 128 characters.' });
  }
  if (academicContext.length > 160) {
    errors.push({ field: 'academicContext', message: 'Academic context must be at most 160 characters.' });
  }
  return errors;
}

export function validateLogin(body) {
  const errors = [];
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Enter a valid campus email address.' });
  }
  if (password.length < 6) {
    errors.push({ field: 'password', message: 'Invalid campus email or password.' });
  }
  return errors;
}
