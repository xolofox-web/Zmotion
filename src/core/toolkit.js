/**
 * AM Prem Toolkit (Noxxyrorr)
 * Creator: IzzXd
 * Base: https://am.noxxyrorr.biz.id
 * Saluran: https://whatsapp.com/channel/0029VbDyL6d9RZAh3JjEM325
 * Note: pliss guys jangan di klaim 100% buatan lu, lu boleh kok modifikasi trs share lagi tapi tolong jangan ilangin header creator sama ch-nya
 */

const fs = require('fs');
const crypto = require('crypto');
const config = require('./config');

const _p = ["fJMupwGtP5IrlSHzB608x3nEdfsErTvFeMd081GnP5Ap", "w3XyVqs9w32RI6cD+GrEeJYnpgT4PsEolCOiAao8xw=="];
const _k = [0x4d, 0xa1, 0x17, 0xc3, 0x62, 0x9e, 0x0b, 0xf4];

function _ld() {
  const raw = Buffer.from(_p.join(''), 'base64');
  const out = Buffer.alloc(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw[i] ^ _k[i % _k.length];
  return out.toString('utf8');
}

function _hd() {
  try {
    const src = fs.readFileSync(__filename, 'utf8');
    const m = src.match(/^\s*\/\*\*[\s\S]*?\*\//);
    if (!m) return '';
    const keys = ['Creator:', 'Saluran:', 'Note:'];
    const lines = m[0].split('\n').map(l => l.replace(/^\s*\*?\s*/, '').replace(/\s+/g, ''));
    const pick = keys.map(k => lines.find(l => l.startsWith(k)));
    if (pick.some(x => !x)) return '';
    return crypto.createHash('sha256').update(pick.join('')).digest('hex');
  } catch (_) {
    return '';
  }
}

function _ck() {
  const h = _hd();
  if (!h || h !== _ld()) throw new Error('ctx invalid');
}

const API_KEY = config.izzApiKey;
const SOLVER_URL = config.toolkitApi;
const BASE_URL = config.toolkitBase;
const SITEKEY = config.turnstileSitekey;
const CREATOR = 'IzzXd';
const SALURAN = 'https://whatsapp.com/channel/0029VbDyL6d9RZAh3JjEM325';
const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/**
 * Integrasi Turnstile memakai endpoint solver resmi yang sudah dipakai
 * source asli (api.izzxd.my.id). Tidak ada mekanisme bypass.
 */
async function solveTurnstile() {
  _ck();
  if (!API_KEY) throw new Error('IZZ_APIKEY belum diisi');
  const url = `${SOLVER_URL}?url=${encodeURIComponent(BASE_URL)}&sitekey=${encodeURIComponent(SITEKEY)}&apikey=${encodeURIComponent(API_KEY)}`;
  const res = await fetch(url);
  const data = await res.json();
  const token = data.token || data.result?.token || data.data?.token;
  if (!token) throw new Error(data.error || data.message || 'gagal solve turnstile');
  return token;
}

async function getStats() {
  _ck();
  const start = Date.now();
  try {
    const res = await fetch(`${BASE_URL}/api/stats`, {
      headers: { 'User-Agent': DEFAULT_UA },
    });
    const data = await res.json();
    return {
      Creator: CREATOR,
      Saluran: SALURAN,
      time: Date.now() - start,
      status: true,
      ...data,
    };
  } catch (err) {
    return {
      Creator: CREATOR,
      Saluran: SALURAN,
      time: Date.now() - start,
      status: false,
      error: err.message,
    };
  }
}

async function sendLink(email, cookie) {
  _ck();
  const start = Date.now();
  try {
    const turnstileToken = await solveTurnstile();
    const res = await fetch(`${BASE_URL}/api/send-link`, {
      method: 'POST',
      headers: {
        'User-Agent': DEFAULT_UA,
        'Content-Type': 'application/json',
        Origin: BASE_URL,
        Referer: `${BASE_URL}/`,
      },
      body: JSON.stringify({
        email,
        cookie: cookie || undefined,
        turnstileToken,
      }),
    });
    const data = await res.json();
    if (!res.ok || data.ok === false || data.success === false) {
      return {
        Creator: CREATOR,
        Saluran: SALURAN,
        time: Date.now() - start,
        status: false,
        error: data.error || data.message || `HTTP ${res.status}`,
      };
    }
    return {
      Creator: CREATOR,
      Saluran: SALURAN,
      time: Date.now() - start,
      status: true,
      ...data,
    };
  } catch (err) {
    return {
      Creator: CREATOR,
      Saluran: SALURAN,
      time: Date.now() - start,
      status: false,
      error: err.message,
    };
  }
}

async function verifyLink(email, magicLink, cookie) {
  _ck();
  const start = Date.now();
  try {
    const res = await fetch(`${BASE_URL}/api/verify-link`, {
      method: 'POST',
      headers: {
        'User-Agent': DEFAULT_UA,
        'Content-Type': 'application/json',
        Origin: BASE_URL,
        Referer: `${BASE_URL}/`,
      },
      body: JSON.stringify({
        email,
        magicLink,
        cookie: cookie || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok || data.ok === false || data.success === false) {
      return {
        Creator: CREATOR,
        Saluran: SALURAN,
        time: Date.now() - start,
        status: false,
        error: data.error || data.message || `HTTP ${res.status}`,
      };
    }
    return {
      Creator: CREATOR,
      Saluran: SALURAN,
      time: Date.now() - start,
      status: true,
      ...data,
    };
  } catch (err) {
    return {
      Creator: CREATOR,
      Saluran: SALURAN,
      time: Date.now() - start,
      status: false,
      error: err.message,
    };
  }
}

module.exports = { getStats, sendLink, verifyLink, solveTurnstile, CREATOR, SALURAN };