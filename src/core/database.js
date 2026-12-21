const fs = require('fs');
const path = require('path');
const config = require('./config');
const logger = require('../utils/logger');

class Database {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.filePath)) {
        return JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      }
    } catch (e) {
      logger.error('DB load error:', e.message);
    }
    return { users: {}, admins: [], settings: { maintenance: false } };
  }

  _save() {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2));
    } catch (e) {
      logger.error('DB save error:', e.message);
    }
  }

  // ---------- USER ----------
  _key(platform, id) {
    return `${platform}:${id}`;
  }

  getUser(platform, id) {
    return this.data.users[this._key(platform, id)] || null;
  }

  ensureUser(platform, id, meta = {}) {
    const key = this._key(platform, id);
    if (!this.data.users[key]) {
      this.data.users[key] = {
        platform,
        id: String(id),
        name: meta.name || '',
        username: meta.username || '',
        createdAt: Date.now(),
        lastSeen: Date.now(),
        requests: 0,
        history: [],
      };
      this._save();
      return { user: this.data.users[key], created: true };
    }
    const u = this.data.users[key];
    u.lastSeen = Date.now();
    if (meta.name) u.name = meta.name;
    if (meta.username) u.username = meta.username;
    this._save();
    return { user: u, created: false };
  }

  addHistory(platform, id, entry) {
    const key = this._key(platform, id);
    const u = this.data.users[key];
    if (!u) return;
    u.history.push({ ...entry, timestamp: Date.now() });
    if (u.history.length > 100) u.history = u.history.slice(-100);
    u.requests = (u.requests || 0) + 1;
    this._save();
  }

  getUserStats(platform, id) {
    const u = this.getUser(platform, id);
    if (!u) return null;
    return {
      requests: u.requests || 0,
      historyCount: (u.history || []).length,
      createdAt: u.createdAt,
      lastSeen: u.lastSeen,
    };
  }

  // ---------- ADMIN ----------
  _variants(id) {
    const s = String(id);
    return s.includes('@') ? [s, s.split('@')[0]] : [s];
  }

  isAdmin(platform, id) {
    const variants = this._variants(id);
    if (variants.includes(String(config.ownerId))) return true;
    if (config.adminIds.some(a => variants.includes(a))) return true;
    return this.data.admins.some(
      a => a.platform === platform && variants.includes(String(a.id))
    );
  }

  addAdmin(platform, id, addedBy) {
    if (this.isAdmin(platform, id) && String(id) === String(addedBy)) return false;
    if (this.data.admins.some(a => a.platform === platform && String(a.id) === String(id))) {
      return false;
    }
    this.data.admins.push({
      platform,
      id: String(id),
      addedBy: String(addedBy),
      addedAt: Date.now(),
    });
    this._save();
    return true;
  }

  removeAdmin(platform, id) {
    const before = this.data.admins.length;
    this.data.admins = this.data.admins.filter(
      a => !(a.platform === platform && String(a.id) === String(id))
    );
    if (this.data.admins.length !== before) {
      this._save();
      return true;
    }
    return false;
  }

  listAdmins() {
    return this.data.admins;
  }

  // ---------- SETTINGS ----------
  getSetting(key, def = null) {
    return this.data.settings[key] !== undefined ? this.data.settings[key] : def;
  }

  setSetting(key, value) {
    this.data.settings[key] = value;
    this._save();
  }

  // ---------- GLOBAL STATS ----------
  getGlobalStats() {
    const users = Object.values(this.data.users);
    return {
      totalUsers: users.length,
      totalRequests: users.reduce((s, u) => s + (u.requests || 0), 0),
      totalAdmins: this.data.admins.length,
      maintenance: this.getSetting('maintenance', false),
    };
  }

  getAllUsers() {
    return Object.values(this.data.users);
  }
}

module.exports = new Database(config.databaseUrl);