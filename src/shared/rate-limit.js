const config = require('../core/config');

const buckets = new Map();

function checkRateLimit(key, opts = {}) {
  const windowMs = opts.windowMs || config.rateLimitWindowMs;
  const max = opts.max || config.rateLimitMax;
  const now = Date.now();

  let bucket = buckets.get(key);
  if (!bucket || now - bucket.start > windowMs) {
    bucket = { start: now, count: 0 };
    buckets.set(key, bucket);
  }

  bucket.count += 1;
  if (bucket.count > max) {
    return {
      allowed: false,
      retryAfter: windowMs - (now - bucket.start),
      remaining: 0,
    };
  }

  return {
    allowed: true,
    remaining: max - bucket.count,
    resetIn: windowMs - (now - bucket.start),
  };
}

function resetRateLimit(key) {
  buckets.delete(key);
}

setInterval(() => {
  const now = Date.now();
  for (const [key, b] of buckets) {
    if (now - b.start > config.rateLimitWindowMs) buckets.delete(key);
  }
}, 60000).unref();

module.exports = { checkRateLimit, resetRateLimit };