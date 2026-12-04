function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateCreateLinkResource(body, hasFile = false) {
  const errors = [];
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const urlOrRef = typeof body.urlOrRef === 'string' ? body.urlOrRef.trim() : '';

  if (!hasFile) {
    if (!title || title.length > 200) {
      errors.push({ field: 'title', message: 'Resource title is required (max 200 characters).' });
    }
    if (!urlOrRef || !isHttpUrl(urlOrRef)) {
      errors.push({ field: 'urlOrRef', message: 'Enter a valid http:// or https:// resource URL, or upload a file.' });
    }
  } else if (title.length > 200) {
    errors.push({ field: 'title', message: 'Resource title must be at most 200 characters.' });
  }
  return errors;
}

export function validateUpdateResource(body) {
  const errors = [];
  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 200) {
      errors.push({ field: 'title', message: 'Resource title cannot be empty (max 200 characters).' });
    }
  }
  if (body.urlOrRef !== undefined) {
    const urlOrRef = typeof body.urlOrRef === 'string' ? body.urlOrRef.trim() : '';
    if (!urlOrRef || urlOrRef.length > 1000 || !isHttpUrl(urlOrRef)) {
      errors.push({ field: 'urlOrRef', message: 'Enter a valid http:// or https:// resource URL.' });
    }
  }
  return errors;
}
