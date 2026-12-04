/* api/_sentinel.js - the auto-mod ("sentinel") and the housekeeping.
 *
 * There is no server that stays running, so the pass is run opportunistically: any session / signup / mod call (and the
 * daily cron, and GET /api/sentinel) starts one if the last pass was more than 25 s ago. A database transaction on
 * sec/auto/tick makes sure only one runs at a time. A pass looks at the last ~65 s of #general and, with the admin SDK,
 * times people out (muted/<id>, the same node the staff timeout uses) and blocks the networks of swarms:
 *   flooding        7+ messages in 15 s                                    -> 10 min
 *   new-account     account under 10 min old, 4+ messages in 20 s          -> 20 min
 *   repeating       the same text 3+ times in 60 s                         -> 10 min
 *   link spam       account under 1 h old, 2+ messages with links in 60 s  -> 30 min
 *   swarm           the same text from 3+ different accounts in 60 s       -> 30 min each + their networks blocked 1 h;
 *                                                                              5+ accounts also starts a 15 min signup lockdown
 *   bad username    a slur in the username                                 -> 7 days (until the owner purges it)
 * Staff (mods and up) are never touched. Turn the whole thing off with sec/cfg/autoMod = false. */
'use strict';
const L = require('./_lib');

const WINDOW = 65e3;
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const nameMemo = new Map();

async function tick({ budgetMs = 2500, force = false } = {}) {
  const c = await L.cfg();
  if (c.autoMod === false && !force) return { skipped: 'off' };
  const t = Date.now(); let got = false;
  await L.db().ref('sec/auto/tick').transaction(cur => { if (!force && cur && t - cur.at < 25e3) return; got = true; return { at: t } });
  if (!got) return { skipped: 'recent' };
  let timer;
  const out = await Promise.race([scan(c, t), new Promise(r => { timer = setTimeout(() => r({ timeout: true }), budgetMs) })]);
  clearTimeout(timer);
  return out;
}

async function scan(c, t) {
  const snap = await L.db().ref('messages/global').orderByChild('at').startAt(t - WINDOW).get();
  const raw = snap.val() || {};
  const msgs = Object.values(raw).filter(m => m && m.senderId != null && m.at <= t + 5e3).map(m => ({ id: String(m.senderId), at: +m.at, text: String(m.text || ''), media: !!(m.images || m.files) }));
  if (!msgs.length) return { scanned: 0, muted: 0 };
  const by = new Map(); msgs.forEach(m => { if (!by.has(m.id)) by.set(m.id, []); by.get(m.id).push(m) });

  const roleMemo = new Map(), info = new Map();
  const who = async id => {
    if (info.has(id)) return info.get(id);
    if (!roleMemo.has(id)) roleMemo.set(id, await L.role(id));
    let name = nameMemo.get(id);
    if (name == null) { name = (await L.get('users/' + id + '/username')) || ''; nameMemo.set(id, name); if (nameMemo.size > 3000) nameMemo.clear() }
    const uid = await L.get('idToUid/' + id);
    const [regAt, sess, mutedUntil] = await Promise.all([uid ? L.get('sec/reg/' + uid + '/at') : null, uid ? L.get('sec/sess/' + uid) : null, L.get('muted/' + id)]);
    const v = { role: roleMemo.get(id), name, uid, age: regAt ? t - regAt : Infinity, h: sess && sess.h || null, mutedUntil: +mutedUntil || 0 };
    info.set(id, v); return v;
  };

  const flags = new Map();                              // id -> {dur, why}
  const flag = (id, dur, why) => { const f = flags.get(id); if (!f || dur > f.dur) flags.set(id, { dur, why }) };
  const textSenders = new Map();                        // normalized text -> Set(ids)

  for (const [id, list] of by) {
    const u = await who(id);
    if (L.isStaffRole(u.role)) continue;
    const n15 = list.filter(m => m.at >= t - 15e3).length, n20 = list.filter(m => m.at >= t - 20e3).length;
    if (n15 >= 7) flag(id, 10 * 60e3, 'flooding (' + n15 + ' messages in 15 s)');
    if (u.age < 10 * 60e3 && n20 >= 4) flag(id, 20 * 60e3, 'new account flooding');
    const counts = new Map();
    list.forEach(m => { const k = norm(m.text); if (k.length >= 2) counts.set(k, (counts.get(k) || 0) + 1); if (k.length >= 4) { if (!textSenders.has(k)) textSenders.set(k, new Set()); textSenders.get(k).add(id) } });
    for (const [k, n] of counts) if (n >= 3) { flag(id, 10 * 60e3, 'repeating the same message'); break }
    if (u.age < 3600e3 && list.filter(m => L.hasLink(m.text)).length >= 2) flag(id, 30 * 60e3, 'link spam from a new account');
    if (L.badName(u.name)) flag(id, 7 * 86400e3, 'offensive username');
  }
  let swarm = new Set();
  for (const [k, ids] of textSenders) if (ids.size >= 3) ids.forEach(id => { if (!L.isStaffRole(info.get(id) && info.get(id).role)) { flag(id, 30 * 60e3, 'raid: same message from ' + ids.size + ' accounts'); swarm.add(id) } });

  const up = {}; let muted = 0;
  for (const [id, f] of flags) {
    const u = info.get(id), until = t + f.dur;
    if (u.mutedUntil >= until - 1000) continue;                // already muted at least that long
    up['muted/' + id] = until; muted++;
    const sample = (by.get(id).find(m => m.text) || {}).text || '';
    up['sec/auto/log/' + L.pushKey()] = { at: t, kind: 'mute', uid: Number(id), name: String(u.name).slice(0, 24), why: f.why, until, h: u.h || null, sample: sample.slice(0, 80) };
  }
  if (Object.keys(up).length) await L.db().ref().update(up);

  /* networks: 3+ flagged accounts on one network, or any swarm -> block those networks for the usual hour */
  const perNet = new Map();
  for (const id of flags.keys()) { const h = info.get(id).h; if (h) perNet.set(h, (perNet.get(h) || 0) + 1) }
  const toBlock = [...perNet].filter(([h, n]) => n >= 3).map(([h]) => h);
  swarm.forEach(id => { const h = info.get(id).h; if (h && !toBlock.includes(h)) toBlock.push(h) });
  let blocked = 0;
  if (toBlock.length) {
    const ok = [];
    for (const h of toBlock) {                                 // never block a network a staff member is on
      const users = await L.get('sec/ipUsers/' + h) || {}; let staff = false;
      for (const [uid2, ts] of Object.entries(users)) { if (t - ts < 24 * 3600e3 && L.isStaffRole(await L.role(uid2))) { staff = true; break } }
      if (!staff) ok.push(h);
    }
    blocked = await L.blockHashes(ok, { until: t + c.ipBlockMs, uid: 0, by: 'auto', why: 'raid' });
    if (blocked) await L.autoLog({ kind: 'ipblock', why: 'raid', nets: blocked, until: t + c.ipBlockMs });
  }
  if (swarm.size >= 5 && !(c.lockUntil > t)) {
    await L.db().ref('sec/cfg/lockUntil').set(t + 15 * 60e3);
    await L.autoLog({ kind: 'lockdown', why: 'raid: ' + swarm.size + ' accounts posting the same message', until: t + 15 * 60e3 });
  }
  return { scanned: msgs.length, senders: by.size, muted, blocked, swarm: swarm.size };
}

/* ---------- housekeeping (hourly): keep the security tree small and drop old IP logs ---------- */
async function prune({ force = false } = {}) {
  const t = Date.now(); let run = false;
  await L.db().ref('sec/auto/prune').transaction(cur => { if (!force && cur && t - cur.at < 3600e3) return; run = true; return { at: t } });
  if (!run) return { skipped: true };
  const c = await L.cfg(), day = 86400e3, up = {}, n = { pres: 0, sess: 0, reg: 0, ip: 0, blocks: 0, rl: 0, log: 0, tamper: 0 };
  const del = (p, k) => { up[p] = null; n[k]++ };
  const pres = await L.get('sec/pres') || {};
  for (const [id, conns] of Object.entries(pres)) for (const [k, ts] of Object.entries(conns || {})) if (t - ts > day) del('sec/pres/' + id + '/' + k, 'pres');
  const sess = await L.get('sec/sess') || {};
  for (const [uid, s] of Object.entries(sess)) if (!s || t - (s.exp || 0) > day) del('sec/sess/' + uid, 'sess');
  const reg = await L.get('sec/reg') || {};
  for (const [uid, r] of Object.entries(reg)) if (!r || t - (r.at || 0) > 2 * day) { del('sec/reg/' + uid, 'reg'); up['sec/regIp/' + uid] = null }
  const keep = (c.ipLogDays || 30) * day;
  const log = await L.get('sec/ipLog') || {};
  for (const [id, hs] of Object.entries(log)) for (const [h, v] of Object.entries(hs || {})) if (!v || t - (v.last || 0) > keep) { del('sec/ipLog/' + id + '/' + h, 'ip'); up['sec/ipUsers/' + h + '/' + id] = null }
  const hashes = await L.get('sec/ipHashes') || {};
  for (const [h, v] of Object.entries(hashes)) if (!v || t - (v.last || 0) > keep) up['sec/ipHashes/' + h] = null;
  const blocks = await L.get('sec/ipBlocks') || {};
  for (const [h, b] of Object.entries(blocks)) if (!b || t - (b.until || 0) > day) del('sec/ipBlocks/' + h, 'blocks');
  const rl = await L.get('sec/rl/reg') || {};
  for (const [h, w] of Object.entries(rl)) { if (!w || (!w.hour || t - w.hour.start > day) && (!w.day || t - w.day.start > day)) del('sec/rl/reg/' + h, 'rl') }
  const alog = await L.get('sec/auto/log') || {}, keys = Object.keys(alog).sort();
  if (keys.length > 500) keys.slice(0, keys.length - 500).forEach(k => del('sec/auto/log/' + k, 'log'));
  const tam = await L.get('sec/tamper') || {};
  for (const [id, v] of Object.entries(tam)) if (!v || t - (v.at || 0) > 30 * day) del('sec/tamper/' + id, 'tamper');
  if (Object.keys(up).length) await L.db().ref().update(up);
  return n;
}

module.exports = { tick, scan, prune, norm };
