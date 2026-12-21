const path = require('path');

const config = {
  botToken: process.env.BOT_TOKEN || '',

  izzApiKey: process.env.IZZ_APIKEY || '',

  ownerId: process.env.OWNER_ID || '',
  adminIds: (process.env.ADMIN_IDS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean),

  databaseUrl: process.env.DATABASE_URL || path.join(__dirname, '../../data/db.json'),

  toolkitBase: process.env.TOOLKIT_BASE || 'https://am.noxxyrorr.biz.id',
  toolkitApi: process.env.TOOLKIT_API || 'https://api.izzxd.my.id/api/tools/turnstile',
  turnstileSitekey: process.env.TURNSTILE_SITEKEY || '0x4AAAAAAGrHbCwXXVpUVR9e',

  waSessionDir: process.env.WA_SESSION_DIR || path.join(__dirname, '../../data/wa-session'),

  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '5', 10),

  enableTelegram: process.env.ENABLE_TELEGRAM !== 'false',
  enableWhatsapp: process.env.ENABLE_WHATSAPP !== 'false',
};

module.exports = config;