const pino = require('pino');
const QRCode = require('qrcode-terminal');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} = require('@whiskeysockets/baileys');
const config = require('../core/config');
const logger = require('../utils/logger');
const handlers = require('./handlers');

let sock = null;

async function init() {
  if (!config.enableWhatsapp) {
    logger.info('WhatsApp disabled via env.');
    return null;
  }

  const { state, saveCreds } = await useMultiFileAuthState(config.waSessionDir);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', update => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      QRCode.generate(qr, { small: true });
      logger.info('Scan QR code di atas untuk login WhatsApp.');
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      logger.warn(`WhatsApp closed. Reconnect: ${shouldReconnect}`);
      if (shouldReconnect) {
        setTimeout(() => init().catch(e => logger.error('WA reconnect error:', e.message)), 3000);
      }
    } else if (connection === 'open') {
      logger.info('WhatsApp connected.');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      try {
        await handlers.handleMessage(sock, m);
      } catch (err) {
        logger.error('WA message handler error:', err.message);
      }
    }
  });

  return sock;
}

function getSock() {
  return sock;
}

module.exports = { init, getSock };