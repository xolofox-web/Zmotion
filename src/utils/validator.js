const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_RE.test(email.trim()) && email.length <= 254;
}

function isValidMagicLink(link) {
  if (typeof link !== 'string') return false;
  try {
    const u = new URL(link.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidCookie(cookie) {
  if (cookie === undefined || cookie === null || cookie === '') return true;
  return (
    typeof cookie === 'string' &&
    cookie.length > 0 &&
    cookie.length <= 4096 &&
    !/[\r\n]/.test(cookie)
  );
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

module.exports = { isValidEmail, isValidMagicLink, isValidCookie, normalizeEmail };