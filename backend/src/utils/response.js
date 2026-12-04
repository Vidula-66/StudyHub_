export function sendSuccess(res, statusCode, data, message) {
  const payload = { success: true, data };
  if (message) payload.message = message;
  return res.status(statusCode).json(payload);
}
