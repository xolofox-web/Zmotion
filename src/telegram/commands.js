const db = require('../core/database');
const config = require('../core/config');
const response = require('../shared/response');
const actions = require('../shared/actions');
const admin = require('../shared/admin');
const userShared = require('../shared/user');
const { guardInFlight } = require('../core/security');
const { isValidEmail, isValidMagicLink, isValidCookie, normalizeEmail } = require('../utils/validator');
const logger = require('../utils/logger');

function adminOnly(bot, chatId, userId) {
  if (!admin.isAdmin('telegram', userId)) {
    bot.sendMessage(chatId, '⛔ Command ini hanya untuk admin.');
    return false;
  }
  return true;
}

async function cmdStart(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const { created } = db.ensureUser('telegram', userId, {
    name: [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' '),
    username: msg.from.username || '',
  });
  const welcome = [
    '👋 Selamat datang di AM PREM TOOLKIT',
    '',
    created ? '✅ Akun kamu berhasil didaftarkan.' : '✅ Akun kamu sudah terdaftar.',
    '',
    'Gunakan /menu untuk melihat menu.',
    'Gunakan /help untuk panduan.',
  ].join('\n');
  await bot.sendMessage(chatId, welcome, {
    reply_markup: {
      inline_keyboard: [
        [{ text: '📋 Menu', callback_data: 'm:menu' }],
        [{ text: '❓ Help', callback_data: 'm:help' }],
      ],
    },
  });
}

async function cmdMenu(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const isAdm = admin.isAdmin('telegram', userId);
  await bot.sendMessage(chatId, response.menuText(isAdm), {
    reply_markup: {
      inline_keyboard: [
        [{ text: '📊 Stats', callback_data: 'm:stats' }],
        [{ text: '📧 Send Link', callback_data: 'm:send' }],
        [{ text: '🔗 Verify Link', callback_data: 'm:verify' }],
        [{ text: '❓ Help', callback_data: 'm:help' }],
      ],
    },
  });
}

async function cmdStats(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  await bot.sendMessage(chatId, '⏳ Mengambil statistik...');
  const res = await guardInFlight(`tg:stats:${userId}`, () => actions.performStats('telegram', userId));
  if (res.skipped) return bot.sendMessage(chatId, `⚠️ ${res.error}`);
  await bot.sendMessage(chatId, response.statsResponse(res));
}

async function cmdSend(bot, msg, args) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const handlers = require('./handlers');

  if (args.length >= 1) {
    const email = normalizeEmail(args[0]);
    if (!isValidEmail(email)) {
      return bot.sendMessage(chatId, '❌ Email tidak valid. Contoh: /send user@example.com');
    }
    const cookie = args[1];
    if (!isValidCookie(cookie)) return bot.sendMessage(chatId, '❌ Cookie tidak valid.');
    return executeSend(bot, chatId, userId, email, cookie);
  }

  handlers.setPending(chatId, { action: 'send_email' });
  return bot.sendMessage(chatId, '📧 Masukkan email tujuan:', {
    reply_markup: { force_reply: true, selective: true },
  });
}

async function executeSend(bot, chatId, userId, email, cookie) {
  await bot.sendMessage(chatId, '⏳ Mengirim permintaan magic link...');
  const res = await guardInFlight(`tg:send:${userId}`, () =>
    actions.performSend('telegram', userId, email, cookie)
  );
  if (res.skipped) return bot.sendMessage(chatId, `⚠️ ${res.error}`);
  if (res.status) {
    await bot.sendMessage(
      chatId,
      response.successResponse('send-link', email, res.time, { Message: res.message || 'Magic link terkirim.' })
    );
  } else {
    await bot.sendMessage(chatId, response.failureResponse('send-link', res.error || 'unknown'));
  }
}

async function cmdVerify(bot, msg, args) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const handlers = require('./handlers');

  if (args.length >= 2) {
    const email = normalizeEmail(args[0]);
    const link = args[1];
    if (!isValidEmail(email)) return bot.sendMessage(chatId, '❌ Email tidak valid.');
    if (!isValidMagicLink(link)) return bot.sendMessage(chatId, '❌ Magic link tidak valid.');
    const cookie = args[2];
    if (!isValidCookie(cookie)) return bot.sendMessage(chatId, '❌ Cookie tidak valid.');
    return executeVerify(bot, chatId, userId, email, link, cookie);
  }

  handlers.setPending(chatId, { action: 'verify_email' });
  return bot.sendMessage(chatId, '📧 Masukkan email yang akan diverifikasi:', {
    reply_markup: { force_reply: true, selective: true },
  });
}

async function executeVerify(bot, chatId, userId, email, magicLink, cookie) {
  await bot.sendMessage(chatId, '⏳ Memverifikasi magic link...');
  const res = await guardInFlight(`tg:verify:${userId}`, () =>
    actions.performVerify('telegram', userId, email, magicLink, cookie)
  );
  if (res.skipped) return bot.sendMessage(chatId, `⚠️ ${res.error}`);
  if (res.status) {
    await bot.sendMessage(
      chatId,
      response.successResponse('verify-link', email, res.time, { Message: res.message || 'Verifikasi berhasil.' })
    );
  } else {
    await bot.sendMessage(chatId, response.failureResponse('verify-link', res.error || 'unknown'));
  }
}

async function cmdHelp(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const isAdm = admin.isAdmin('telegram', userId);
  await bot.sendMessage(chatId, response.helpText(isAdm));
}

async function cmdPing(bot, msg) {
  const chatId = msg.chat.id;
  const start = Date.now();
  const latency = Math.max(0, Date.now() - start);
  await bot.sendMessage(chatId, `🏓 Pong!\nLatency: ${latency}ms`);
}

// ====== ADMIN COMMANDS ======

async function cmdAddAdmin(bot, msg, args) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  if (!adminOnly(bot, chatId, userId)) return;
  if (!args[0]) return bot.sendMessage(chatId, 'Usage: /addadmin <telegram_id>');
  const ok = db.addAdmin('telegram', args[0], userId);
  return bot.sendMessage(chatId, ok ? `✅ Admin ${args[0]} ditambahkan.` : `ℹ️ ${args[0]} sudah admin.`);
}

async function cmdDelAdmin(bot, msg, args) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  if (!adminOnly(bot, chatId, userId)) return;
  if (!args[0]) return bot.sendMessage(chatId, 'Usage: /deladmin <telegram_id>');
  const ok = db.removeAdmin('telegram', args[0]);
  return bot.sendMessage(chatId, ok ? `✅ Admin ${args[0]} dihapus.` : `ℹ️ ${args[0]} tidak ditemukan.`);
}

async function cmdListAdmin(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  if (!adminOnly(bot, chatId, userId)) return;
  await bot.sendMessage(chatId, admin.formatAdminList());
}

async function cmdBroadcast(bot, msg, args) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  if (!adminOnly(bot, chatId, userId)) return;
  const text = args.join(' ').trim();
  if (!text) return bot.sendMessage(chatId, 'Usage: /broadcast <text>');

  const users = db.getAllUsers().filter(u => u.platform === 'telegram');
  let ok = 0;
  let fail = 0;
  for (const u of users) {
    try {
      await bot.sendMessage(u.id, `📢 BROADCAST\n\n${text}`);
      ok++;
    } catch {
      fail++;
    }
    await new Promise(r => setTimeout(r, 50));
  }
  await bot.sendMessage(chatId, `✅ Broadcast selesai. Success: ${ok}, Failed: ${fail}`);
}

async function cmdUserInfo(bot, msg, args) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  if (!adminOnly(bot, chatId, userId)) return;
  if (args.length < 2) return bot.sendMessage(chatId, 'Usage: /userinfo <platform> <id>');
  await bot.sendMessage(chatId, userShared.formatProfile(args[0], args[1]));
}

async function cmdStatsBot(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  if (!adminOnly(bot, chatId, userId)) return;
  await bot.sendMessage(chatId, admin.formatBotStats());
}

async function cmdMaintenance(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  if (!adminOnly(bot, chatId, userId)) return;
  db.setSetting('maintenance', true);
  await bot.sendMessage(chatId, '🛠️ Maintenance mode: ON');
}

async function cmdUnmaintenance(bot, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  if (!adminOnly(bot, chatId, userId)) return;
  db.setSetting('maintenance', false);
  await bot.sendMessage(chatId, '✅ Maintenance mode: OFF');
}

module.exports = {
  cmdStart, cmdMenu, cmdStats, cmdSend, cmdVerify, cmdHelp, cmdPing,
  executeSend, executeVerify,
  cmdAddAdmin, cmdDelAdmin, cmdListAdmin, cmdBroadcast, cmdUserInfo,
  cmdStatsBot, cmdMaintenance, cmdUnmaintenance,
};