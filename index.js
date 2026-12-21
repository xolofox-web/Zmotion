require('dotenv').config();
const logger = require('./src/utils/logger');
const config = require('./src/core/config');
const telegram = require('./src/telegram');
const whatsapp = require('./src/whatsapp');

async function main() {
  logger.info('=== AM Prem Toolkit — Multi-platform Bot ===');
  logger.info('Creator: IzzXd');
  logger.info(`Telegram: ${config.enableTelegram ? 'enabled' : 'disabled'}`);
  logger.info(`WhatsApp: ${config.enableWhatsapp ? 'enabled' : 'disabled'}`);

  const boot = [];

  if (config.enableTelegram) {
    boot.push(
      Promise.resolve()
        .then(() => telegram.init())
        .catch(err => logger.error('Telegram init failed:', err.message))
    );
  }

  if (config.enableWhatsapp) {
    boot.push(
      Promise.resolve()
        .then(() => whatsapp.init())
        .catch(err => logger.error('WhatsApp init failed:', err.message))
    );
  }

  await Promise.allSettled(boot);
  logger.info('Bots initialized.');
}

process.on('unhandledRejection', err => logger.error('Unhandled rejection:', err?.message || err));
process.on('uncaughtException', err => logger.error('Uncaught exception:', err?.message || err));

main().catch(err => {
  logger.error('Fatal:', err.message);
  process.exit(1);
});