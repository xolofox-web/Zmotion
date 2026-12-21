const db = require('../core/database');

function formatProfile(platform, id) {
  const u = db.getUser(platform, id);
  if (!u) return 'User belum terdaftar.';
  const s = db.getUserStats(platform, id);
  return [
    'USER PROFILE',
    '',
    `Platform: ${u.platform}`,
    `ID: ${u.id}`,
    `Name: ${u.name || '-'}`,
    `Username: ${u.username || '-'}`,
    `Requests: ${s.requests}`,
    `History: ${s.historyCount}`,
    `Created: ${new Date(s.createdAt).toISOString()}`,
    `Last Seen: ${new Date(s.lastSeen).toISOString()}`,
  ].join('\n');
}

function getHistory(platform, id, limit = 5) {
  const u = db.getUser(platform, id);
  if (!u || !u.history?.length) return [];
  return u.history.slice(-limit).reverse();
}

module.exports = { formatProfile, getHistory };