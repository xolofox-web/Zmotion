const db = require('../core/database');
const logger = require('../utils/logger');
const rateLimit = require('../shared/rate-limit');
const admin = require('../shared/admin');
const commands = require('./commands');
const { isValidEmail, isValidMagicLink, isValidCookie, normalizeEmail } = require('../utils/validator');

const pending = new Map();

function setPending(jid, state) {
  pending.set(jid, state);
}

function clearPending(jid) {
  pending.delete(jid);
}

function extractText(m) {
  return (
    m.message?.conversation ||
    m.message?.extendedTextMessage?.text ||
    m.message?.imageMessage?.caption ||
    m.message?.videoMessage?.caption ||
    ''
  );
}

async function handleMessage(sock, m) {
  const jid = m.key.remoteJid;
  if (!jid) return;
  if (m.key.fromMe) return;
  if (jid === 'status@broadcast') return;
  if (jid.endsWith('@g.us')) return; // abaikan grup

  const text = extractText(m).trim();
  if (!text) return;

  try {
    db.ensureUser('whatsapp', jid, { name: m.pushName || '' });

    const maintenance = db.getSetting('maintenance', false);
    const isAdm = admin.isAdmin('whatsapp', jid);

    if (maintenance && !isAdm) {
      await sock.sendMessage(jid, { text: '⚠️ Bot sedang dalam maintenance. Silakan coba lagi nanti.' });
      return;
    }

    // Pending conversation
    if (pending.has(jid)) {
      if (text.startsWith('.')) {
        if (text.toLowerCase() === '.cancel') {
          clearPending(jid);
          await sock.sendMessage(jid, { text: '❌ Dibatalkan.' });
          return;
        }
        clearPending(jid);
      } else {
        await handlePending(sock, jid, text);
        return;
      }
    }

    if (!text.startsWith('.')) return;

    const [cmdRaw, ...args] = text.slice(1).split(/\s+/);
    const cmd = cmdRaw.toLowerCase();

    if (!['menu', 'help', 'ping'].includes(cmd)) {
      const rl = rateLimit.checkRateLimit(`wa:${jid}`);
      if (!rl.allowed) {
        const sec = Math.ceil(rl.retryAfter / 1000);
        await sock.sendMessage(jid, { text: `⏳ Terlalu banyak request. Coba lagi dalam ${sec}s.` });
        return;
      }
    }

    switch (cmd) {
      case 'menu': return commands.cmdMenu(sock, jid, jid);
      case 'stats': return commands.cmdStats(sock, jid, jid);
      case 'send': return commands.cmdSend(sock, jid, jid, args);
      case 'verify': return commands.cmdVerify(sock, jid, jid, args);
      case 'help': return commands.cmdHelp(sock, jid, jid);
      case 'ping': return commands.cmdPing(sock, jid);
      case 'addadmin': return commands.cmdAddAdmin(sock, jid, jid, args);
      case 'deladmin': return commands.cmdDelAdmin(sock, jid, jid, args);
      case 'listadmin': return commands.cmdListAdmin(sock, jid, jid);
      case 'broadcast': return commands.cmdBroadcast(sock, jid, jid, args);
      case 'userinfo': return commands.cmdUserInfo(sock, jid, jid, args);
      case 'statsbot': return commands.cmdStatsBot(sock, jid, jid);
      case 'maintenance': return commands.cmdMaintenance(sock, jid, jid);
      case 'unmaintenance': return commands.cmdUnmaintenance(sock, jid, jid);
      default:
        return sock.sendMessage(jid, { text: '❓ Command tidak dikenal. Gunakan .help' });
    }
  } catch (err) {
    logger.error('WhatsApp handler error:', err.message);
    sock.sendMessage(jid, { text: `❌ Terjadi kesalahan: ${err.message}` }).catch(() => {});
  }
}

async function handlePending(sock, jid, text) {
  const state = pending.get(jid);
  if (!state) return;

  if (state.action === 'send_email') {
    const email = normalizeEmail(text);
    if (!isValidEmail(email)) {
      return sock.sendMessage(jid, { text: '❌ Email tidak valid. Coba lagi:' });
    }
    pending.set(jid, { action: 'send_cookie', email });
    return sock.sendMessage(jid, { text: '🍪 Cookie (opsional, kirim "-" untuk skip):' });
  }

  if (state.action === 'send_cookie') {
    const cookie = text === '-' ? undefined : text;
    if (!isValidCookie(cookie)) {
      return sock.sendMessage(jid, { text: '❌ Cookie tidak valid. Coba lagi atau kirim "-":' });
    }
    clearPending(jid);
    return commands.executeSend(sock, jid, jid, state.email, cookie);
  }

  if (state.action === 'verify_email') {
    const email = normalizeEmail(text);
    if (!isValidEmail(email)) {
      return sock.sendMessage(jid, { text: '❌ Email tidak valid. Coba lagi:' });
    }
    pending.set(jid, { action: 'verify_link', email });
    return sock.sendMessage(jid, { text: '🔗 Masukkan magic link:' });
  }

  if (state.action === 'verify_link') {
    const link = text.trim();
    if (!isValidMagicLink(link)) {
      return sock.sendMessage(jid, { text: '❌ Magic link tidak valid. Coba lagi:' });
    }
    pending.set(jid, { action: 'verify_cookie', email: state.email, magicLink: link });
    return sock.sendMessage(jid, { text: '🍪 Cookie (opsional, kirim "-" untuk skip):' });
  }

  if (state.action === 'verify_cookie') {
    const cookie = text === '-' ? undefined : text;
    if (!isValidCookie(cookie)) {
      return sock.sendMessage(jid, { text: '❌ Cookie tidak valid. Coba lagi atau kirim "-":' });
    }
    clearPending(jid);
    return commands.executeVerify(sock, jid, jid, state.email, state.magicLink, cookie);
  }
}

module.exports = { handleMessage, setPending, clearPending };