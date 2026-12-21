const REDACT_KEYS = ['apikey', 'api_key', 'cookie', 'token', 'magic', 'password', 'secret', 'authorization'];

function redact(value) {
  if (typeof value === 'string') {
    if (value.length > 64) return value.slice(0, 8) + '...[redacted]';
    return value;
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const lk = k.toLowerCase();
      if (REDACT_KEYS.some(rk => lk.includes(rk))) {
        out[k] = '[redacted]';
      } else {
        out[k] = redact(v);
      }
    }
    return out;
  }
  return value;
}

const logger = {
  info: (...args) => console.log('[INFO]', new Date().toISOString(), ...args.map(redact)),
  warn: (...args) => console.warn('[WARN]', new Date().toISOString(), ...args.map(redact)),
  error: (...args) => console.error('[ERROR]', new Date().toISOString(), ...args.map(redact)),
  debug: (...args) => {
    if ((process.env.LOG_LEVEL || '').toLowerCase() === 'debug') {
      console.log('[DEBUG]', new Date().toISOString(), ...args.map(redact));
    }
  },
};

module.exports = logger;