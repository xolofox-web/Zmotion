const TelegramBot = require('node-telegram-bot-api');
const config = require('../core/config');
const logger = require('../utils/logger');
const commands = require('./commands');
const handlers = require('./handlers');

let bot = null;

function init() {
  if (!config.enableTelegram) {
    logger.info('Telegram disabled via env.');
    return null;
  }
  if (!config.botToken) {
    logger.warn('BOT_TOKEN not set; Telegram bot disabled.');
    return null;
  }

  bot = new TelegramBot(config.botToken, { polling: true });
  logger.info('Telegram bot started.');

  bot.on('message', msg => handlers.handleMessage(bot, msg));
  bot.on('callback_query', q => handlers.handleCallback(bot, q));
  bot.on('polling_error', err => logger.error('Telegram polling error:', err.message));

  return bot;
}

function getBot() {
  return bot;
}

module.exports = { init, getBot, commands };