const toolkit = require('../core/toolkit');
const db = require('../core/database');
const logger = require('../utils/logger');

async function performSend(platform, userId, email, cookie) {
  try {
    const result = await toolkit.sendLink(email, cookie);
    db.addHistory(platform, userId, {
      action: 'send',
      email,
      success: result.status,
      time: result.time,
      error: result.status ? undefined : result.error,
    });
    return result;
  } catch (err) {
    logger.error('performSend error:', err.message);
    db.addHistory(platform, userId, { action: 'send', email, success: false, error: err.message });
    return { status: false, error: err.message, time: 0 };
  }
}

async function performVerify(platform, userId, email, magicLink, cookie) {
  try {
    const result = await toolkit.verifyLink(email, magicLink, cookie);
    db.addHistory(platform, userId, {
      action: 'verify',
      email,
      success: result.status,
      time: result.time,
      error: result.status ? undefined : result.error,
    });
    return result;
  } catch (err) {
    logger.error('performVerify error:', err.message);
    db.addHistory(platform, userId, { action: 'verify', email, success: false, error: err.message });
    return { status: false, error: err.message, time: 0 };
  }
}

async function performStats(platform, userId) {
  const result = await toolkit.getStats();
  db.addHistory(platform, userId, {
    action: 'stats',
    success: result.status,
    time: result.time,
    error: result.status ? undefined : result.error,
  });
  return result;
}

module.exports = { performSend, performVerify, performStats };