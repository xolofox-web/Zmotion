const logger = require('../utils/logger');

/**
 * Guard supaya request yang sama tidak dijalankan ganda (double submit).
 */
const inFlight = new Set();

async function guardInFlight(key, fn) {
  if (inFlight.has(key)) {
    return { skipped: true, error: 'Request masih diproses, tunggu sebentar.' };
  }
  inFlight.add(key);
  try {
    return await fn();
  } finally {
    inFlight.delete(key);
  }
}

/**
 * Sanitize text untuk ditampilkan ulang di chat.
 */
function sanitizeForDisplay(text, maxLen = 500) {
  if (typeof text !== 'string') return '';
  return text.replace(/[\x00-\x08\x0B-\x1F\x7F]/g, '').slice(0, maxLen);
}

module.exports = { guardInFlight, sanitizeForDisplay };