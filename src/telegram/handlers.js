const db = require('../core/database');
const logger = require('../utils/logger');
const rateLimit = require('../shared/rate-limit');
const commands = require('./commands');
const admin = require('../shared/admin');
const { isValidEmail, isValidMagicLink, isValidCookie, normalizeEmail } = require('../utils/validator');

const pending = new Map();

function setPending(chatId, state) {
  pending.set(chatId, state);
}

function clearPending(chatId) {
  pending.delete(chatId);
}

async function handleMessage(bot, msg) {
  if (!msg.text) return;
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const text = msg.text.trim();

  try {
    db.ensureUser('telegram', userId, {
      name: [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' '),
      username: msg.from.username || '',
    });

    const maintenance = db.getSetting('maintenance', false);
    const isAdm = admin.isAdmin('telegram', userId);

    if (maintenance && !isAdm && !text.startsWith('/start')) {
      await bot.sendMessage(chatId, '⚠️ Bot sedang dalam maintenance. Silakan coba lagi nanti.');
      return;
    }

    // Pending conversation
    if (pending.has(chatId)) {
      if (text.startsWith('/')) {
        if (text === '/cancel') {
          clearPending(chatId);
          await bot.sendMessage(chatId, '❌ Dibatalkan.');
          return;
        }
        clearPending(chatId);
      } else {
        await handlePending(bot, chatId, userId, text);
        return;
      }
    }

    if (!text.startsWith('/')) return;

    const [cmdRaw, ...args] = text.split(/\s+/);
    const cmd = cmdRaw.replace(/@\w+$/, '').toLowerCase();

    // rate limit
    if (!['/start', '/help', '/ping', '/menu'].includes(cmd)) {
      const rl = rateLimit.checkRateLimit(`tg:${userId}`);
      if (!rl.allowed) {
        const sec = Math.ceil(rl.retryAfter / 1000);
        await bot.sendMessage(chatId, `⏳ Terlalu banyak request. Coba lagi dalam ${sec}s.`);
        return;
      }
    }

    switch (cmd) {
      case '/start': return commands.cmdStart(bot, msg);
      case '/menu': return commands.cmdMenu(bot, msg);
      case '/stats': return commands.cmdStats(bot, msg);
      case '/send': return commands.cmdSend(bot, msg, args);
      case '/verify': return commands.cmdVerify(bot, msg, args);
      case '/help': return commands.cmdHelp(bot, msg);
      case '/ping': return commands.cmdPing(bot, msg);
      case '/addadmin': return commands.cmdAddAdmin(bot, msg, args);
      case '/deladmin': return commands.cmdDelAdmin(bot, msg, args);
      case '/listadmin': return commands.cmdListAdmin(bot, msg);
      case '/broadcast': return commands.cmdBroadcast(bot, msg, args);
      case '/userinfo': return commands.cmdUserInfo(bot, msg, args);
      case '/statsbot': return commands.cmdStatsBot(bot, msg);
      case '/maintenance': return commands.cmdMaintenance(bot, msg);
      case '/unmaintenance': return commands.cmdUnmaintenance(bot, msg);
      default:
        return bot.sendMessage(chatId, '❓ Command tidak dikenal. Gunakan /help');
    }
  } catch (err) {
    logger.error('Telegram message handler error:', err.message);
    bot.sendMessage(chatId, `❌ Terjadi kesalahan: ${err.message}`).catch(() => {});
  }
}

async function handlePending(bot, chatId, userId, text) {
  const state = pending.get(chatId);
  if (!state) return;

  if (state.action === 'send_email') {
    const email = normalizeEmail(text);
    if (!isValidEmail(email)) {
      return bot.sendMessage(chatId, '❌ Email tidak valid. Coba lagi:');
    }
    pending.set(chatId, { action: 'send_cookie', email });
    return bot.sendMessage(chatId, '🍪 Cookie (opsional, kirim "-" untuk skip):', {
      reply_markup: { force_reply: true, selective: true },
    });
  }

  if (state.action === 'send_cookie') {
    const cookie = text === '-' ? undefined : text;
    if (!isValidCookie(cookie)) {
      return bot.sendMessage(chatId, '❌ Cookie tidak valid. Coba lagi atau kirim "-":');
    }
    clearPending(chatId);
    return commands.executeSend(bot, chatId, userId, state.email, cookie);
  }

  if (state.action === 'verify_email') {
    const email = normalizeEmail(text);
    if (!isValidEmail(email)) {
      return bot.sendMessage(chatId, '❌ Email tidak valid. Coba lagi:');
    }
    pending.set(chatId, { action: 'verify_link', email });
    return bot.sendMessage(chatId, '🔗 Masukkan magic link:', {
      reply_markup: { force_reply: true, selective: true },
    });
  }

  if (state.action === 'verify_link') {
    const link = text.trim();
    if (!isValidMagicLink(link)) {
      return bot.sendMessage(chatId, '❌ Magic link tidak valid. Coba lagi:');
    }
    pending.set(chatId, { action: 'verify_cookie', email: state.email, magicLink: link });
    return bot.sendMessage(chatId, '🍪 Cookie (opsional, kirim "-" untuk skip):', {
      reply_markup: { force_reply: true, selective: true },
    });
  }

  if (state.action === 'verify_cookie') {
    const cookie = text === '-' ? undefined : text;
    if (!isValidCookie(cookie)) {
      return bot.sendMessage(chatId, '❌ Cookie tidak valid. Coba lagi atau kirim "-":');
    }
    clearPending(chatId);
    return commands.executeVerify(bot, chatId, userId, state.email, state.magicLink, cookie);
  }
}

async function handleCallback(bot, query) {
  const chatId = query.message.chat.id;
  const userId = query.from.id;
  const data = query.data;

  try {
    await bot.answerCallbackQuery(query.id).catch(() => {});

    switch (data) {
      case 'm:stats':
        return commands.cmdStats(bot, { chat: { id: chatId }, from: query.from });
      case 'm:send':
        setPending(chatId, { action: 'send_email' });
        return bot.sendMessage(chatId, '📧 Masukkan email tujuan:', {
          reply_markup: { force_reply: true, selective: true },
        });
      case 'm:verify':
        setPending(chatId, { action: 'verify_email' });
        return bot.sendMessage(chatId, '📧 Masukkan email yang akan diverifikasi:', {
          reply_markup: { force_reply: true, selective: true },
        });
      case 'm:help':
        return commands.cmdHelp(bot, { chat: { id: chatId }, from: query.from });
      case 'm:menu':
      default:
        return commands.cmdMenu(bot, { chat: { id: chatId }, from: query.from });
    }
  } catch (err) {
    logger.error('Callback handler error:', err.message);
  }
}

module.exports = { handleMessage, handleCallback, setPending, clearPending };