/* api/_lib.js - shared helpers for the ICH security backend (Vercel serverless, Node 18+).
 *
 * Environment variables (Vercel > Project > Settings > Environment Variables):
 *   FIREBASE_SERVICE_ACCOUNT  REQUIRED  the whole service-account JSON (Firebase console > Project settings > Service accounts > Generate new private key). Base64 of it also works.
 *   IP_SALT                   optional  any long random text; scrambles the stored network fingerprints. (Defaults to a value derived from the service account.)
 *   FIREBASE_DB_URL           optional  defaults to https://itsuki-chat-default-rtdb.firebaseio.com
 *   GITHUB_REPO               optional  owner/repo that serves version.json (default jace01b-web/itsukis-chat-hub-obfuscated)
 *
 * The admin SDK bypasses the database rules, so this is the ONLY code that can write sec/reg, sec/sess, sec/ipBlocks,
 * sec/ipLog and the muted/ entries made by the auto-mod. Nothing here trusts the request body about who someone is:
 * identity always comes from a verified Firebase ID token. */
'use strict';
const crypto = require('crypto');
const FILTER = require('./_filter.json');

const SUPER_ID = '3000';
const SESSION_MS = 30 * 60 * 1000;
const TICKET_MS = 10 * 60 * 1000;
/* v1.11: 15-minute network block after any ICH punishment, 6 sign-ups per network per hour */
const DEFAULTS = { ipBlockMs: 15 * 60e3, regPerIpHour: 6, regPerIpDay: 30, spikeRegs: 40, ipLogDays: 30, newAcctMs: 600e3 };

let _admin = null, _db = null, _auth = null;
function admin() {
  if (_admin) return _admin;
  const a = require('firebase-admin');
  if (!a.apps.length) {
    let raw = process.env.FIREBASE_SERVICE_ACCOUNT || '';
    if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
    raw = raw.trim();
    if (raw[0] !== '{') raw = Buffer.from(raw, 'base64').toString('utf8');
    const cred = JSON.parse(raw);
    if (cred.private_key) cred.private_key = cred.private_key.replace(/\\n/g, '\n');
    a.initializeApp({ credential: a.credential.cert(cred), databaseURL: process.env.FIREBASE_DB_URL || 'https://itsuki-chat-default-rtdb.firebaseio.com' });
  }
  return (_admin = a);
}
const db = () => _db || (_db = admin().database());
const authSvc = () => _auth || (_auth = admin().auth());
/* tests plug in an in-memory database / auth */
function _inject(d, a) { _db = d; _auth = a || null; _admin = _admin || {}; saltCache = null; memo.clear(); }

let saltCache = null;
function salt() {
  if (saltCache) return saltCache;
  const base = process.env.IP_SALT || process.env.FIREBASE_SERVICE_ACCOUNT || 'ich-dev-salt';
  return (saltCache = crypto.createHash('sha256').update('ich-ip|' + base).digest('hex'));
}

/* ---------- request helpers ---------- */
function clientIp(req) {
  const h = req.headers || {};
  const raw = h['x-vercel-forwarded-for'] || h['x-real-ip'] || (h['x-forwarded-for'] || '').split(',')[0] || (req.socket && req.socket.remoteAddress) || '';
  return String(raw).trim().replace(/^::ffff:/, '') || '0.0.0.0';
}
/* IPv6: one household / device gets a whole /64, so fingerprint the first 4 groups */
function netKey(ip) {
  if (ip.includes(':')) {
    const parts = ip.split('::')[0].split(':');
    while (parts.length < 4) parts.push('0');
    return parts.slice(0, 4).map(x => x || '0').join(':').toLowerCase();
  }
  return ip;
}
const ipHash = ip => crypto.createHmac('sha256', salt()).update(netKey(ip)).digest('hex').slice(0, 24);

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.setHeader('Cache-Control', 'no-store');
}
function send(res, code, body) { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); }
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body) } catch (_) { return {} } }
  return await new Promise(resolve => {
    let s = ''; req.on('data', c => { s += c; if (s.length > 20000) { req.destroy(); resolve({}) } });
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')) } catch (_) { resolve({}) } }); req.on('error', () => resolve({}));
  });
}
/* wraps a handler: CORS, OPTIONS, JSON body, one catch-all so a crash never leaks details */
/* v1.11: every endpoint answers on ONE obscure address (api/z.js) and is picked by an op code in the body */
const route = (fn, { method = 'POST' } = {}) => async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method !== method) return send(res, 405, { ok: false, reason: 'method' });
  try { const body = method === 'POST' ? await readBody(req) : {}; await fn(req, res, body); }
  catch (e) { console.error('[ich-api]', e && e.stack || e); if (!res.writableEnded) send(res, 500, { ok: false, reason: 'server', msg: String(e && e.message || e).slice(0, 120) }); }
};

/* tiny per-instance rate limiter (best effort; the database counters are the real limit where it matters) */
const buckets = new Map();
function limited(key, max, ms) {
  const t = Date.now(); let b = buckets.get(key);
  if (!b || t - b.t > ms) { b = { t, n: 0 }; buckets.set(key, b) }
  b.n++; if (buckets.size > 5000) for (const [k, v] of buckets) if (t - v.t > ms) buckets.delete(k);
  return b.n > max;
}

async function verify(req) {
  const m = /^Bearer (.+)$/.exec((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  if (!m) return null;
  try { return await authSvc().verifyIdToken(m[1]) } catch (_) { return null }
}
const get = async p => (await db().ref(p).get()).val();
const memo = new Map();
async function memoGet(p, ms) { const m = memo.get(p), t = Date.now(); if (m && t - m.t < ms) return m.v; const v = await get(p); memo.set(p, { t, v }); return v }
const cfg = async () => Object.assign({}, DEFAULTS, await memoGet('sec/cfg', 8000) || {});
const idOfUid = async uid => { const v = await get('uidToId/' + uid); return v == null ? null : String(v) };
async function role(id) {
  id = String(id);
  if (id === SUPER_ID) return 'super';
  const [o, s, a, m] = await Promise.all(['owners/' + id, 'secretowner/' + id, 'admin/' + id, 'mods/' + id].map(get));
  if (o === 1 || o === true || s === 1) return 'owner';
  if (a === 1) return 'admin';
  if (m === 1) return 'mod';
  return 'member';
}
const isStaffRole = r => r === 'super' || r === 'owner' || r === 'admin' || r === 'mod';

/* ---------- newest published build, to refuse clients that are too old ---------- */
let latestMemo = null;
async function latestBuild() {
  if (latestMemo && Date.now() - latestMemo.t < 120e3) return latestMemo.v;
  let v = null;
  try {
    const repo = process.env.GITHUB_REPO || 'jace01b-web/itsukis-chat-hub-obfuscated';
    const r = await fetch('https://raw.githubusercontent.com/' + repo + '/main/version.json?t=' + Date.now(), { headers: { 'Cache-Control': 'no-cache' } });
    if (r.ok) { const j = await r.json(); if (j && +j.n) v = { n: +j.n, at: Date.parse(j.at) || 0, version: j.version }; }
  } catch (_) {}
  latestMemo = { t: Date.now(), v: v || (latestMemo && latestMemo.v) || null };
  return latestMemo.v;
}
/* the oldest build allowed right now: the owner's minBuild, or (with forceLatest) the newest release once it has been out 10 minutes */
async function requiredBuild(c) {
  let need = +c.minBuild || 0;
  if (c.forceLatest) { const l = await latestBuild(); if (l && l.n && Date.now() - l.at > 10 * 60e3) need = Math.max(need, l.n); }
  return need;
}

/* ---------- name / text filters (same source as the database rules) ---------- */
const NAME_RE = new RegExp(FILTER.name);
const squash = s => String(s || '').toLowerCase().replace(/[._\- ]/g, '');
const badName = s => NAME_RE.test(squash(s));
const TEXT_RES = ['ipv4', 'phone', 'street'].map(k => new RegExp(FILTER[k]));
const LINK_RE = new RegExp(FILTER.link);
const badText = s => { const t = String(s || '').toLowerCase() + ' '; return TEXT_RES.some(r => r.test(t)) };
const hasLink = s => LINK_RE.test(String(s || '').toLowerCase() + ' ');

/* ---------- IP bookkeeping ---------- */
/* remember that this account used this network (raw IP for account 3000 only; hash everywhere else) */
async function logIp(id, uid, ip, h, ua) {
  const t = Date.now(), p = 'sec/ipLog/' + id + '/' + h;
  const cur = await get(p);
  if (cur && t - (cur.last || 0) < 10 * 60e3) return cur;
  const up = {};
  up[p + '/ip'] = ip; up[p + '/last'] = t; up[p + '/ua'] = String(ua || '').slice(0, 140);
  if (!cur) { up[p + '/first'] = t; up[p + '/n'] = 1 } else up[p + '/n'] = (cur.n || 1) + 1;
  up['sec/ipUsers/' + h + '/' + id] = t;
  up['sec/ipHashes/' + h] = { ip, last: t };
  up['ich2/userIps/' + id + '/' + h] = { at: t };
  up['ich2/ipOf/' + uid] = h;
  await db().ref().update(up);
  return cur || up;
}
/* block networks from the official server chat for a while */
async function blockHashes(hashes, { until, uid, by, why }) {
  const up = {}, t = Date.now();
  for (const h of hashes) up['sec/ipBlocks/' + h] = { until, uid: Number(uid) || String(uid), by: String(by), why: String(why).slice(0, 24), at: t };
  if (Object.keys(up).length) await db().ref().update(up);
  return hashes.length;
}
/* the networks an account was recently seen on (last 6 h, or its newest one) minus any a staff account also used in the last day */
async function networksOf(id, { lookbackMs = 6 * 3600e3 } = {}) {
  const log = await get('sec/ipLog/' + id) || {}, t = Date.now();
  let list = Object.entries(log).filter(([, v]) => v && t - (v.last || 0) <= lookbackMs).map(([h]) => h);
  if (!list.length) { const newest = Object.entries(log).sort((a, b) => (b[1].last || 0) - (a[1].last || 0))[0]; if (newest) list = [newest[0]] }
  const safe = [];
  for (const h of list) {
    const users = await get('sec/ipUsers/' + h) || {};
    let staffShares = false;
    for (const [u, ts] of Object.entries(users)) { if (String(u) === String(id) || t - ts > 24 * 3600e3) continue; if (isStaffRole(await role(u))) { staffShares = true; break } }
    if (!staffShares) safe.push(h);
  }
  return { all: list, safe };
}

const pushKey = () => db().ref('sec/auto/log').push().key;
async function autoLog(entry) { try { await db().ref('sec/auto/log/' + pushKey()).set(Object.assign({ at: Date.now() }, entry)) } catch (_) {} }

module.exports = { SUPER_ID, SESSION_MS, TICKET_MS, DEFAULTS, admin, db, authSvc, _inject, salt, clientIp, netKey, ipHash, cors, send, readBody, route, limited, verify, get, memoGet, cfg, idOfUid, role, isStaffRole,
  latestBuild, requiredBuild, badName, badText, hasLink, squash, logIp, blockHashes, networksOf, autoLog, pushKey };
