import { env } from './env.js';

const LEVEL_PRIORITY = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const REDACT_KEYS = new Set(['password', 'passwordHash', 'token', 'authorization', 'jwtSecret', 'JWT_SECRET']);

function sanitize(value) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(sanitize);
  const clean = {};
  for (const [k, v] of Object.entries(value)) {
    clean[k] = REDACT_KEYS.has(k) ? '[REDACTED]' : sanitize(v);
  }
  return clean;
}

function writeLog(level, message, meta = {}) {
  if (env.isTest && level !== 'error') return;
  const threshold = LEVEL_PRIORITY[env.logLevel] ?? LEVEL_PRIORITY.info;
  if ((LEVEL_PRIORITY[level] ?? 20) < threshold) return;

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...sanitize(meta),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  debug: (message, meta) => writeLog('debug', message, meta),
  info: (message, meta) => writeLog('info', message, meta),
  warn: (message, meta) => writeLog('warn', message, meta),
  error: (message, meta) => writeLog('error', message, meta),
};
