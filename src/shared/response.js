const { CREATOR, SALURAN } = require('../core/toolkit');

function fmt(v) {
  if (v === null || v === undefined) return '-';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function statsResponse(data) {
  if (data.status) {
    const extra = Object.entries(data)
      .filter(([k]) => !['Creator', 'Saluran', 'time', 'status'].includes(k))
      .map(([k, v]) => `${k}: ${fmt(v)}`)
      .join('\n');
    return [
      'AM PREM TOOLKIT — SERVICE STATUS',
      '',
      'Status: Connected',
      'Service: AM Premium',
      `Response Time: ${data.time}ms`,
      `Creator: ${CREATOR}`,
      '',
      '--- Details ---',
      extra || '(tidak ada data tambahan)',
    ].join('\n');
  }
  return [
    'AM PREM TOOLKIT — SERVICE STATUS',
    '',
    'Status: Disconnected',
    `Reason: ${data.error || 'unknown'}`,
    `Response Time: ${data.time}ms`,
    `Creator: ${CREATOR}`,
  ].join('\n');
}

function successResponse(action, email, time, extra = {}) {
  const extraLines = Object.entries(extra)
    .filter(([k, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${k}: ${fmt(v)}`)
    .join('\n');
  return [
    'REQUEST STATUS — SUCCESS',
    '',
    'Permintaan berhasil diproses.',
    '',
    `Action: ${action}`,
    `Email: ${email}`,
    'Status: Successful',
    `Response Time: ${time}ms`,
    extraLines ? `\n${extraLines}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function failureResponse(action, error) {
  return [
    'REQUEST STATUS — FAILED',
    '',
    'Permintaan tidak dapat diproses.',
    '',
    `Action: ${action}`,
    `Reason: ${error}`,
    'Status: Failed',
  ].join('\n');
}

function menuText(isAdmin = false) {
  const base = [
    'AM PREM TOOLKIT — MENU',
    '',
    'Core Commands:',
    '• stats — cek status layanan',
    '• send — kirim magic link',
    '• verify — verifikasi magic link',
    '• ping — cek bot',
    '• help — panduan',
  ];
  if (isAdmin) {
    base.push('', 'Admin Commands:', '• addadmin / deladmin / listadmin', '• broadcast / userinfo', '• statsbot / maintenance / unmaintenance');
  }
  base.push('', `Creator: ${CREATOR}`, `Channel: ${SALURAN}`);
  return base.join('\n');
}

function helpText(isAdmin = false) {
  const lines = [
    'AM PREM TOOLKIT — HELP',
    '',
    'Cara pakai:',
    '1. stats — melihat status koneksi & layanan',
    '2. send <email> [cookie] — meminta magic link',
    '3. verify <email> <magic_link> [cookie] — verifikasi',
    '',
    'Tips:',
    '• Cookie opsional, tidak disimpan.',
    '• Rate limit aktif; jangan spam.',
  ];
  if (isAdmin) {
    lines.push('', 'Admin:', '• addadmin <id>', '• deladmin <id>', '• listadmin', '• broadcast <text>', '• userinfo <platform> <id>', '• statsbot', '• maintenance / unmaintenance');
  }
  lines.push('', `Creator: ${CREATOR}`);
  return lines.join('\n');
}

module.exports = {
  statsResponse,
  successResponse,
  failureResponse,
  menuText,
  helpText,
};