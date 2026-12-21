const db = require('../core/database');

function isAdmin(platform, id) {
  return db.isAdmin(platform, id);
}

function formatAdminList() {
  const list = db.listAdmins();
  if (!list.length) return 'Belum ada admin tambahan.';
  return [
    'ADMIN LIST',
    '',
    ...list.map((a, i) => `${i + 1}. [${a.platform}] ${a.id}`),
  ].join('\n');
}

function formatBotStats() {
  const g = db.getGlobalStats();
  return [
    'BOT STATS',
    '',
    `Total Users: ${g.totalUsers}`,
    `Total Requests: ${g.totalRequests}`,
    `Total Admins: ${g.totalAdmins}`,
    `Maintenance: ${g.maintenance ? 'ON' : 'OFF'}`,
  ].join('\n');
}

module.exports = { isAdmin, formatAdminList, formatBotStats };