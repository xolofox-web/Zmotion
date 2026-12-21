const db = require('../core/database');
const response = require('../shared/response');
const actions = require('../shared/actions');
const admin = require('../shared/admin');
const userShared = require('../shared/user');
const { guardInFlight } = require('../core/security');
const { isValidEmail, isValidMagicLink, isValidCookie, normalizeEmail } = require('../utils/validator');

async function sendText(sock, jid, text) {
  return sock.sendMessage(jid, { text });
}

async function adminOnly(sock, jid, userId) {
  if (!admin.isAdmin('whatsapp', userId)) {
    await sendText(sock, jid, '⛔ Command ini hanya untuk admin.');
    return false;
  }
  return true;
}

async function cmdMenu(sock, jid, userId) {
  const isAdm = admin.isAdmin('whatsapp', userId);
  await sendText(sock, jid, response.menuText(isAdm));
}

async function cmdStats(sock, jid, userId) {
  await sendText(sock, jid, '⏳ Mengambil statistik...');
  const res = await guardInFlight(`wa:stats:${userId}`, () => actions.performStats('whatsapp', userId));
  if (res.skipped) return sendText(sock, jid, `⚠️ ${res.error}`);
  await sendText(sock, jid, response.statsResponse(res));
}

async function cmdSend(sock, jid, userId, args) {
  const handlers = require('./handlers');

  if (args.length >= 1) {
    const email = normalizeEmail(args[0]);
    if (!isValidEmail(email)) {
      return sendText(sock, jid, '❌ Email tidak valid. Contoh: .send user@example.com');
    }
    const cookie = args[1];
    if (!isValidCookie(cookie)) return sendText(sock, jid, '❌ Cookie tidak valid.');
    return executeSend(sock, jid, userId, email, cookie);
  }

  handlers.setPending(jid, { action: 'send_email' });
  return sendText(sock, jid, '📧 Masukkan email tujuan:');
}

async function executeSend(sock, jid, userId, email, cookie) {
  await sendText(sock, jid, '⏳ Mengirim permintaan magic link...');
  const res = await guardInFlight(`wa:send:${userId}`, () =>
    actions.performSend('whatsapp', userId, email, cookie)
  );
  if (res.skipped) return sendText(sock, jid, `⚠️ ${res.error}`);
  if (res.status) {
    await sendText(
      sock,
      jid,
      response.successResponse('send-link', email, res.time, { Message: res.message || 'Magic link terkirim.' })
    );
  } else {
    await sendText(sock, jid, response.failureResponse('send-link', res.error || 'unknown'));
  }
}

async function cmdVerify(sock, jid, userId, args) {
  const handlers = require('./handlers');

  if (args.length >= 2) {
    const email = normalizeEmail(args[0]);
    const link = args[1];
    if (!isValidEmail(email)) return sendText(sock, jid, '❌ Email tidak valid.');
    if (!isValidMagicLink(link)) return sendText(sock, jid, '❌ Magic link tidak valid.');
    const cookie = args[2];
    if (!isValidCookie(cookie)) return sendText(sock, jid, '❌ Cookie tidak valid.');
    return executeVerify(sock, jid, userId, email, link, cookie);
  }

  handlers.setPending(jid, { action: 'verify_email' });
  return sendText(sock, jid, '📧 Masukkan email yang akan diverifikasi:');
}

async function executeVerify(sock, jid, userId, email, magicLink, cookie) {
  await sendText(sock, jid, '⏳ Memverifikasi magic link...');
  const res = await guardInFlight(`wa:verify:${userId}`, () =>
    actions.performVerify('whatsapp', userId, email, magicLink, cookie)
  );
  if (res.skipped) return sendText(sock, jid, `⚠️ ${res.error}`);
  if (res.status) {
    await sendText(
      sock,
      jid,
      response.successResponse('verify-link', email, res.time, { Message: res.message || 'Verifikasi berhasil.' })
    );
  } else {
    await sendText(sock, jid, response.failureResponse('verify-link', res.error || 'unknown'));
  }
}

async function cmdHelp(sock, jid, userId) {
  const isAdm = admin.isAdmin('whatsapp', userId);
  await sendText(sock, jid, response.helpText(isAdm));
}

async function cmdPing(sock, jid) {
  await sendText(sock, jid, '🏓 Pong!');
}

// ====== ADMIN ======

async function cmdAddAdmin(sock, jid, userId, args) {
  if (!(await adminOnly(sock, jid, userId))) return;
  if (!args[0]) return sendText(sock, jid, 'Usage: .addadmin <nomor/jid>');
  const ok = db.addAdmin('whatsapp', args[0], userId);
  return sendText(sock, jid, ok ? `✅ Admin ${args[0]} ditambahkan.` : `ℹ️ ${args[0]} sudah admin.`);
}

async function cmdDelAdmin(sock, jid, userId, args) {
  if (!(await adminOnly(sock, jid, userId))) return;
  if (!args[0]) return sendText(sock, jid, 'Usage: .deladmin <nomor/jid>');
  const ok = db.removeAdmin('whatsapp', args[0]);
  return sendText(sock, jid, ok ? `✅ Admin ${args[0]} dihapus.` : `ℹ️ ${args[0]} tidak ditemukan.`);
}

async function cmdListAdmin(sock, jid, userId) {
  if (!(await adminOnly(sock, jid, userId))) return;
  await sendText(sock, jid, admin.formatAdminList());
}

async function cmdBroadcast(sock, jid, userId, args) {
  if (!(await adminOnly(sock, jid, userId))) return;
  const text = args.join(' ').trim();
  if (!text) return sendText(sock, jid, 'Usage: .broadcast <text>');

  const users = db.getAllUsers().filter(u => u.platform === 'whatsapp');
  let ok = 0;
  let fail = 0;
  for (const u of users) {
    try {
      await sock.sendMessage(u.id, { text: `📢 BROADCAST\n\n${text}` });
      ok++;
    } catch {
      fail++;
    }
    await new Promise(r => setTimeout(r, 80));
  }
  await sendText(sock, jid, `✅ Broadcast selesai. Success: ${ok}, Failed: ${fail}`);
}

async function cmdUserInfo(sock, jid, userId, args) {
  if (!(await adminOnly(sock, jid, userId))) return;
  if (args.length < 2) return sendText(sock, jid, 'Usage: .userinfo <platform> <id>');
  await sendText(sock, jid, userShared.formatProfile(args[0], args[1]));
}

async function cmdStatsBot(sock, jid, userId) {
  if (!(await adminOnly(sock, jid, userId))) return;
  await sendText(sock, jid, admin.formatBotStats());
}

async function cmdMaintenance(sock, jid, userId) {
  if (!(await adminOnly(sock, jid, userId))) return;
  db.setSetting('maintenance', true);
  await sendText(sock, jid, '🛠️ Maintenance mode: ON');
}

async function cmdUnmaintenance(sock, jid, userId) {
  if (!(await adminOnly(sock, jid, userId))) return;
  db.setSetting('maintenance', false);
  await sendText(sock, jid, '✅ Maintenance mode: OFF');
}

module.exports = {
  cmdMenu, cmdStats, cmdSend, cmdVerify, cmdHelp, cmdPing,
  executeSend, executeVerify,
  cmdAddAdmin, cmdDelAdmin, cmdListAdmin, cmdBroadcast, cmdUserInfo,
  cmdStatsBot, cmdMaintenance, cmdUnmaintenance,
};