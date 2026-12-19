/* op 'x'   Authorization: Bearer <Firebase ID token>   body {a: action, ...}
 * Winterfest 2026 + the Christmas Pass. Every Snowflake, tier, streak, quest, door and reward is decided HERE (admin SDK);
 * the page only reads its own progress (xmas/u/<id>), the meter and the leaderboards. Numbers: api/_xmas_config.js.
 *
 *   status                 counts any chat not counted yet, the daily login, quests, takebacks, meter bonuses -> your progress
 *   claim {track,tier}     claimAll                       openDoor {door}         throw {target}
 *   santaJoin  santaLeave  santaGift {amt}  santaOpen      buyGold (after the page's rule-checked 1,500-Orb write)
 *   hide {on}  snowOk {on} prefs: leave the leaderboards / don't let people throw snowballs at you
 *   owner (owners): oStats oRemove {target,scope,why} oRestore {target} oPause {paused} oSantaRemove {target}
 *   owner (3000 only): oDates {start,end}  oGrant {target, sf | gold}
 *
 * Chat Snowflakes are counted from messages/<key> by score(), which the auto-mod pass (_sentinel.js tick) and every status
 * call run. A cursor per channel (xmas/scan/c/<chan>) plus a cursor per person and channel (state.sc) mean no message is
 * ever counted twice, even if two passes overlap. Nothing here is needed for chatting: if this breaks, the event pauses.
 *
 * The event tree lives at the top-level `xmas/` node (not ich2/xmas): the database rules give every owner write access to
 * all of ich2/, and the brief says only the backend writes progress and only 3000 grants. Only 3000 (and this code) can
 * write xmas/, except xmas/gold/<id>, which a person writes themselves in the same database write that pays 1,500 Orbs
 * (checked by the rules exactly like the shop's prices). */
'use strict';
const crypto = require('crypto');
const L = require('./_lib');
const X = require('./_xmas_config');
const E = X.EVENT;

/* ---------------- small helpers ---------------- */
const ref = p => L.db().ref(p);
const nowMs = () => Date.now();
const clone = o => JSON.parse(JSON.stringify(o));
const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
const roll = tag => parseInt(crypto.createHmac('sha256', L.salt()).update('xmas|' + tag).digest('hex').slice(0, 8), 16) / 4294967296;
const hash8 = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
const PC = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
const pushPrefix = t => { let s = ''; for (let i = 0; i < 8; i++) { s = PC.charAt(t % 64) + s; t = Math.floor(t / 64) } return s };
const keyAfter = (a, b) => a[0] > b[0] || (a[0] === b[0] && String(a[1]) > String(b[1]));   // (at, key) ordering
const cleanId = v => String(v == null ? '' : v).replace(/[^0-9]/g, '').slice(0, 12);

const memo = new Map();
async function cached(key, ms, fn) { const m = memo.get(key), t = nowMs(); if (m && t - m.t < ms) return m.v; const v = await fn(); memo.set(key, { t, v }); if (memo.size > 4000) memo.clear(); return v }
const forget = k => memo.delete(k);
const getC = (p, ms) => cached('g:' + p, ms, () => L.get(p));

/* the live dates (Owner Tools can override start / end / pause) */
async function live() { const o = await getC('xmas/cfgo', 4000) || {}; return { start: num(o.start) || E.start, end: num(o.end) || E.end, paused: o.paused === true } }
async function publishLive(lv) {
  const cur = await getC('xmas/pub/live', 4000);
  if (!cur || cur.start !== lv.start || cur.end !== lv.end || !!cur.paused !== lv.paused) { await ref('xmas/pub/live').set(lv); forget('g:xmas/pub/live') }
}
const roleOf = id => cached('role:' + id, 600e3, () => L.role(id));
const isStaff = async id => L.isStaffRole(await roleOf(id));
/* who may not earn or act right now */
async function blockedWhy(id, t) {
  const [mu, ban, sus, del, rem] = await Promise.all(['muted/' + id, 'ich2/bans/ich/' + id, 'banned/' + id, 'users/' + id + '/deleted', 'xmas/removed/' + id].map(p => L.get(p)));
  if (del === true) return 'deleted';
  if (sus === true) return 'suspended';
  if (ban != null) return 'banned';
  if (typeof mu === 'number' && mu > t) return 'timedout';
  if (rem && rem.event) return 'removed';
  return null;
}
const WHY = { deleted: 'This account was deleted.', suspended: 'Suspended accounts can’t take part.', banned: 'You’re banned from ICH chat, so you can’t earn right now.', timedout: 'You’re timed out, so you can’t earn right now.', removed: 'You were removed from the event by ICH staff.' };

/* ---------------- the per-person state (xmas/u/<id>) ---------------- */
/* every change goes through a transaction, so the chat counter and a button press can never overwrite each other */
async function mutate(id, fn) {
  let ret, created = false, before = 0;
  const r = await ref('xmas/u/' + id).transaction(cur => {
    const s = cur && typeof cur === 'object' ? clone(cur) : { sf: 0 };
    created = !cur; before = num(s.sf);
    ret = fn(s);
    if (ret === false) return;          // abort, nothing changes
    return s;
  });
  if (!r.committed) return { ok: false, ret, s: r.snapshot && r.snapshot.val() };
  const s = r.snapshot.val() || {};
  await afterChange(id, s, num(s.sf) - before, created).catch(e => console.error('[xmas] after', e && e.message));
  return { ok: true, ret, s };
}
async function afterChange(id, s, delta, created) {
  const t = nowMs(), w = X.weekKey(t), up = {};
  const rem = await getC('xmas/removed/' + id, 30e3);
  const hidden = s.hide === true || !!rem;
  up['xmas/lb/all/' + id] = hidden || !s.sf ? null : s.sf;
  up['xmas/lb/wk/' + w + '/' + id] = hidden || !(s.wk && s.wk[w]) ? null : s.wk[w];
  up['xmas/lb/hits/' + id] = hidden || !(s.sb && s.sb.t) ? null : s.sb.t;
  await ref().update(up);
  if (created) await ref('xmas/staff/stats/p').transaction(v => num(v) + 1);
  if (delta > 0) await ref('xmas/staff/stats/d/' + X.dayKey(t)).transaction(v => num(v) + delta);
}
/* add Snowflakes inside a transaction (src: chat login quest weekly meter door snow santa grant) */
function earn(s, n, t, src) {
  if (!n) return;
  const w = X.weekKey(t);
  s.sf = Math.max(0, num(s.sf) + n);
  s.wk = s.wk || {}; s.wk[w] = num(s.wk[w]) + n;
  if (src === 'meter') { s.wb = s.wb || {}; s.wb[w] = num(s.wb[w]) + n }
  Object.keys(s.wk).forEach(k => { if (+k < w - 6) delete s.wk[k] });
  if (s.wb) Object.keys(s.wb).forEach(k => { if (+k < w - 6) delete s.wb[k] });
  s.ev = (s.ev || []).concat([[t, n, src]]).slice(-12);           // the last few earnings, shown as "+25 quest" on the page
}
/* days and weeks only ever roll FORWARD: a late message from yesterday never wipes today's counters (returns false then) */
function rollDay(s, d) {
  if (!s.c || !(s.c.d >= d)) s.c = { d, n: 0, sf: 0, all: 0, gen: 0, win: 0, rep: 0, gif: 0, rpt: 0 };
  if (!s.q || !(s.q.d >= d)) s.q = { d, ids: null, done: {}, p: {}, pv: s.q && s.q.pv || null };
  s.q.done = s.q.done || {}; s.q.p = s.q.p || {};          // the database drops empty objects
  return s.c.d === d;
}
function rollWeek(s, w) { if (!s.wq || !(s.wq.w >= w)) s.wq = { w, done: {}, p: {}, qn: 0, hits: 0, msgs: 0, doors: 0, days: {} };
  s.wq.done = s.wq.done || {}; s.wq.p = s.wq.p || {}; s.wq.days = s.wq.days || {}; return s.wq.w === w }
function markActive(s, t) { if (rollWeek(s, X.weekKey(t))) s.wq.days[X.dayKey(t)] = 1 }
const tierInfo = sf => { const tier = X.tierOf(sf); return { tier, need: tier < X.MAX_TIER ? X.needFor(tier + 1) : null, from: X.needFor(tier) } };

/* ---------------- daily quests (3 per person per day, picked with a secret, so they can't be re-rolled) ---------------- */
function questIds(id, d, t) {
  const today = X.adventToday(t);
  return X.DAILY.filter(q => !(q.id === 'door' && !today)).map(q => [roll('q|' + id + '|' + d + '|' + q.id), q.id]).sort((a, b) => a[0] - b[0]).slice(0, E.quests.perDay).map(x => x[1]);
}
/* progress of a quest from the state (+ facts the status call looked up) */
function qProgress(s, qid, t) {
  const c = s.c || {}, p = (s.q && s.q.p) || {};
  switch (qid) {
    case 'gen10': return num(c.gen);
    case 'winter5': return num(c.win);
    case 'reply': return num(c.rep);
    case 'gif': return num(c.gif);
    case 'snow3': return s.sb && s.sb.d === X.dayKey(t) ? num(s.sb.n) : 0;
    case 'door': { const n = X.adventToday(t); return n && s.adv && s.adv[n] ? 1 : 0 }
    default: return num(p[qid]);
  }
}
function wProgress(s, qid, t) {
  const wq = s.wq || {};
  switch (qid) {
    case 'days5': return Object.keys(wq.days || {}).length;
    case 'streak7': return s.st && s.st.last >= X.dayKey(t) - 1 ? num(s.st.n) : 0;
    case 'quests8': return num(wq.qn);
    case 'snow15': return num(wq.hits);
    case 'msgs100': return num(wq.msgs);
    case 'doors5': return num(wq.doors);
    default: return num((wq.p || {})[qid]);
  }
}
/* finish whatever is done. netOk = false: another account on this network already earned today (quests still tick, no Snowflakes) */
function settleQuests(s, id, t, netOk, paused) {
  const d = X.dayKey(t), w = X.weekKey(t); rollDay(s, d); rollWeek(s, w);
  if (!s.q.ids) s.q.ids = questIds(id, d, t);
  let n = 0;
  s.q.ids.forEach(qid => { const q = X.DAILY.find(x => x.id === qid); if (!q || s.q.done[qid] || qProgress(s, qid, t) < q.n || paused) return;
    s.q.done[qid] = t; s.wq.qn = num(s.wq.qn) + 1; if (netOk) { earn(s, E.quests.sf, t, 'quest'); n++ } else s.q.done[qid] = -t });
  X.weeklyFor(w).forEach(q => { if (s.wq.done[q.id] || wProgress(s, q.id, t) < q.n || paused) return; s.wq.done[q.id] = t; earn(s, E.quests.weeklySf, t, 'weekly'); n++ });
  return n;
}
/* daily login streak (+10, +5 per streak day, bonus capped); Streak Freezes cover missed days */
function login(s, t) {
  const d = X.dayKey(t), st = s.st = s.st || { n: 0, last: null, fz: 0 };
  markActive(s, t);
  if (st.last === d) return 0;
  const gap = st.last == null ? null : d - st.last - 1;
  if (gap === 0) st.n = num(st.n) + 1;
  else if (gap > 0 && gap <= num(st.fz)) { st.fz -= gap; st.n = num(st.n) + 1; st.used = num(st.used) + gap }
  else st.n = 1;
  st.last = d; st.best = Math.max(num(st.best), st.n);
  const n = X.loginSf(st.n); earn(s, n, t, 'login'); return n;
}

/* ---------------- networks: one account per network per day earns the chat and quest Snowflakes ---------------- */
const uidOf = id => cached('uid:' + id, 600e3, () => L.get('idToUid/' + id));
async function netOf(id) { const uid = await uidOf(id); if (!uid) return null; const h = await getC('sec/sess/' + uid + '/h', 60e3); return h ? String(h).replace(/[^a-z0-9]/gi, '').slice(0, 40) : null }
const staffNet = h => cached('snet:' + h, 600e3, async () => {
  const users = await L.get('sec/ipUsers/' + h) || {}, t = nowMs();
  for (const [u, ts] of Object.entries(users)) if (t - ts < 7 * 86400e3 && await isStaff(u)) return true;
  return false;
});
async function netGate(id, d) {
  if (!E.cheat.onePerNetwork) return true;
  const h = await netOf(id);
  if (!h || await staffNet(h)) return true;
  const k = 'net:' + d + ':' + h; const m = memo.get(k);
  if (m && m.v === id) return true;
  let owner = null;
  await ref('xmas/net/' + d + '/' + h).transaction(cur => { if (cur == null) return Number(id); owner = String(cur); return });
  if (owner == null || owner === String(id)) { memo.set(k, { t: nowMs(), v: id }); return true }
  if (!memo.has('netlog:' + k)) { memo.set('netlog:' + k, { t: nowMs(), v: 1 });
    let first = false; await ref('xmas/flag/' + d + '/' + h).transaction(cur => { if (cur) return; first = true; return nowMs() });
    if (first) await L.autoLog({ kind: 'xmas', why: 'event farming: a 2nd account on one network', uid: Number(id), other: Number(owner), h }) }
  return false;
}

/* ---------------- counting chat (shared by the auto-mod pass and status) ---------------- */
async function score({ budgetMs = 4000, force = false } = {}) {
  const t = nowMs(), lv = await live(), ph = X.phase(t, lv);
  await publishLive(lv).catch(() => null);
  if (ph === 'recap' || ph === 'over') { await finalize(t).catch(e => console.error('[xmas] finalize', e && e.message)); return { skipped: ph } }
  if (ph !== 'live') return { skipped: ph };
  let got = false;
  await ref('xmas/scan/tick').transaction(cur => { if (!force && cur && t - num(cur.at) < E.pace.scanEveryMs) return; got = true; return { at: t } });
  if (!got) return { skipped: 'recent' };
  let timer;
  const work = (async () => {
    const r = await scanChat(lv, t);
    await santaPair(t).catch(e => console.error('[xmas] pair', e && e.message));
    await refreshTop(t).catch(e => console.error('[xmas] top', e && e.message));
    await payWeeks(t, lv).catch(e => console.error('[xmas] week prizes', e && e.message));
    await scanServers(t).catch(e => console.error('[xmas] servers', e && e.message));
    return r;
  })();
  const out = await Promise.race([work, new Promise(r => { timer = setTimeout(() => r({ timeout: true }), budgetMs) })]);
  clearTimeout(timer);
  return out;
}
async function scanChat(lv, t) {
  const upto = t - E.chat.lagMs, byUser = new Map(); let read = 0;
  for (const ch of E.chat.channels) {
    const cp = 'xmas/scan/c/' + ch;
    const cur = await L.get(cp) || { at: Math.max(lv.start, t - 10 * 60e3), k: {} };
    if (upto <= cur.at) continue;
    const snap = await ref('messages/' + ch).orderByChild('at').startAt(cur.at).endAt(upto).limitToFirst(E.pace.scanBatch).get();
    const rows = Object.entries(snap.val() || {}).filter(([k, m]) => m && typeof m.at === 'number' && !(m.at === cur.at && cur.k && cur.k[k]))
      .sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : 1));
    read += rows.length;
    if (!rows.length) { if (!Object.keys(snap.val() || {}).length) await ref(cp).set({ at: upto, k: {} }); continue }
    const last = rows[rows.length - 1][1].at, bk = last === cur.at ? Object.assign({}, cur.k) : {};
    rows.forEach(([k, m]) => { if (m.at === last) bk[k] = 1;
      const id = cleanId(m.senderId); if (!id) return;
      if (!byUser.has(id)) byUser.set(id, []);
      byUser.get(id).push({ ch, k, at: m.at, text: typeof m.text === 'string' ? m.text : '', reply: !!(m.replyTo && String(m.replyTo.senderId) !== id), gif: Array.isArray(m.files) ? m.files.some(f => f && f.kind === 'gif') : !!(m.files && Object.values(m.files).some(f => f && f.kind === 'gif')) });
    });
    await ref(cp).set({ at: last, k: bk });
  }
  let counted = 0, users = 0, sfTotal = 0;
  const meterAdd = {};
  for (const [id, list] of byUser) {
    const why = await blockedWhy(id, t);
    if (why === 'deleted' || why === 'suspended' || why === 'removed') continue;
    list.sort((a, b) => a.at - b.at || (a.k < b.k ? -1 : 1));
    const canEarn = !why && !lv.paused;
    const d = X.dayKey(t);
    const netOk = canEarn && list.some(m => X.realWords(m.text) >= E.chat.minWords) ? await netGate(id, d) : true;
    const r = await mutate(id, s => applyMsgs(s, id, list, { t, canEarn, netOk, paused: lv.paused }));
    if (!r.ok || !r.ret) continue;
    users++; counted += r.ret.counted; sfTotal += r.ret.sf;
    Object.entries(r.ret.weeks).forEach(([w, n]) => { meterAdd[w] = num(meterAdd[w]) + n });
    if (r.ret.flags) for (const f of r.ret.flags) await L.autoLog(Object.assign({ kind: 'xmas', uid: Number(id) }, f));
    if (r.ret.counted) await payMeter(id, t).catch(() => null);
  }
  for (const [w, n] of Object.entries(meterAdd)) if (n) { await ref('xmas/pub/meter/' + w).transaction(v => num(v) + n); forget('g:xmas/pub/meter/' + w) }
  return { read, users, counted, sf: sfTotal };
}
/* runs inside the person's transaction: count their new messages (pure: the same input gives the same result) */
function applyMsgs(s, id, list, o) {
  const C = E.chat, ret = { counted: 0, sf: 0, weeks: {}, flags: [] };
  s.sc = s.sc || {};
  for (const m of list) {
    const pos = s.sc[m.ch];
    if (pos && !keyAfter([m.at, m.k], pos)) continue;        // already seen (an overlapping pass)
    s.sc[m.ch] = [m.at, m.k];
    const d = X.dayKey(m.at); if (!rollDay(s, d)) continue; markActive(s, m.at);
    const c = s.c; c.all++;
    if (m.ch === 'global') c.gen++;
    if (m.ch === 'winter') c.win++;
    if (m.reply) c.rep++;
    if (m.gif) c.gif++;
    const norm = X.normText(m.text), h = norm ? hash8(norm) : null;
    const rep = !!(h && (s.h5 || []).includes(h));
    if (h) s.h5 = [h].concat(s.h5 || []).slice(0, C.repeatOf);
    if (rep) { c.rpt++; if (c.rpt === E.cheat.repeatFlag) ret.flags.push({ why: 'event farming: the same message ' + c.rpt + ' times today', sample: norm.slice(0, 60) }) }
    const words = X.realWords(m.text) >= C.minWords, gapOk = m.at - num(s.last) >= C.gapMs, capOk = c.sf < C.dailyCap;
    if (!o.canEarn || rep || !words || !gapOk || !capOk) continue;
    if (!o.netOk) { c.net = 1; continue }
    c.sf += C.perMsg; c.n++; s.last = m.at; earn(s, C.perMsg, m.at, 'chat');
    ret.counted++; ret.sf += C.perMsg; const w = X.weekKey(m.at); ret.weeks[w] = num(ret.weeks[w]) + 1;
    if (rollWeek(s, w)) s.wq.msgs = num(s.wq.msgs) + 1;
    s.ck = (s.ck || []).concat([[m.ch, m.k, m.at]]).filter(x => x[2] > o.t - C.takebackHours * 3600e3).slice(-60);
    s.mk = (s.mk || []).filter(x => x[2] >= w).concat([[m.ch, m.k, w]]).slice(-150);
    if (c.sf >= C.dailyCap) {                                   // the cap streak signal (5 days in a row at the cap)
      const cs = s.cap = s.cap || { d: null, run: 0 };
      if (cs.d !== d) { cs.run = cs.d === d - 1 ? num(cs.run) + 1 : 1; cs.d = d; if (cs.run === E.cheat.capStreakDays) ret.flags.push({ why: 'event: hit the chat cap ' + cs.run + ' days in a row' }) }
    }
  }
  ret.q = settleQuests(s, id, o.t, o.netOk, o.paused);
  return ret;
}
/* the Snowball Meter: +50/+75/+100/+200 at 25/50/75/100% for everyone who earned 50+ that week (paid the first time we see them) */
async function payMeter(id, t) {
  const s0 = await L.get('xmas/u/' + id); if (!s0 || !s0.wk) return 0;
  const due = [];
  for (const w of Object.keys(s0.wk)) {
    const m = num(await getC('xmas/pub/meter/' + w, 10e3)), pct = m / E.meter.goal * 100;
    const base = num(s0.wk[w]) - num((s0.wb || {})[w]);
    if (base < E.meter.minWeekSf) continue;
    X.meterBonus(pct).forEach(([p, n]) => { if (!((s0.mb || {})[w] || {})[p]) due.push([w, p, n]) });
  }
  if (!due.length) return 0;
  const r = await mutate(id, s => { let n = 0; s.mb = s.mb || {};
    due.forEach(([w, p, amt]) => { s.mb[w] = s.mb[w] || {}; if (s.mb[w][p]) return; s.mb[w][p] = 1; earn(s, amt, t, 'meter'); n += amt });
    Object.keys(s.mb).forEach(k => { if (+k < X.weekKey(t) - 6) delete s.mb[k] });
    return n || false });
  return r.ok ? r.ret : 0;
}
/* a counted message that disappeared (deleted by staff, or by the author) within 48 h is taken back */
async function verifyCounted(id, t) {
  const s0 = await L.get('xmas/u/' + id); if (!s0 || !Array.isArray(s0.ck)) return 0;
  const todo = s0.ck.filter(x => x[2] < t - 60e3 && x[2] > t - E.chat.takebackHours * 3600e3).slice(-E.pace.verifyCap);
  const gone = [];
  await Promise.all(todo.map(async x => { const v = await cached('ex:' + x[0] + '/' + x[1], 90e3, () => L.get('messages/' + x[0] + '/' + x[1] + '/senderId')); if (v == null) gone.push(x[1]) }));
  if (!gone.length) return 0;
  const r = await mutate(id, s => { let n = 0; const g = new Set(gone);
    s.ck = (s.ck || []).filter(x => { if (!g.has(x[1])) return true; n++;
      s.sf = Math.max(0, num(s.sf) - E.chat.perMsg); const w = X.weekKey(x[2]); s.wk = s.wk || {}; s.wk[w] = Math.max(0, num(s.wk[w]) - E.chat.perMsg);
      if (s.c && s.c.d === X.dayKey(x[2])) s.c.sf = Math.max(0, num(s.c.sf) - E.chat.perMsg);
      s.ev = (s.ev || []).concat([[t, -E.chat.perMsg, 'takeback']]).slice(-12); return false });
    s.tb = num(s.tb) + n; return n || false });
  if (r.ok && r.ret) { const w = X.weekKey(t); await ref('xmas/pub/meter/' + w).transaction(v => Math.max(0, num(v) - r.ret)) }
  return r.ok ? r.ret : 0;
}

/* ---------------- facts the daily quests need (looked up only for quests you have and haven't finished) ---------------- */
const RX_CHANS = ['global', 'chill', 'winter', 'promote', 'polls'];
const rxSince = (ch, from) => cached('rx:' + ch + ':' + from, 90e3, async () => (await ref('reactions/' + ch).orderByKey().startAt(pushPrefix(from)).get()).val() || {});
async function reactionsBy(id, from) { let n = 0; for (const ch of RX_CHANS) { const all = await rxSince(ch, from); Object.values(all).forEach(em => { if (em && Object.values(em).some(u => u && u[id])) n++ }) } return n }
async function reactionsOn(id, s, w) {
  const mine = new Set((s.mk || []).filter(x => x[2] === w).map(x => x[0] + '/' + x[1])); if (!mine.size) return 0;
  const from = X.weekStart(w); let n = 0;
  for (const ch of RX_CHANS) { const all = await rxSince(ch, from); Object.entries(all).forEach(([k, em]) => { if (!mine.has(ch + '/' + k) || !em) return; Object.values(em).forEach(us => { Object.keys(us || {}).forEach(u => { if (u !== String(id)) n++ }) }) }) }
  return n;
}
async function pollVotes(id) { const p = await cached('polls', 60e3, async () => (await ref('polls/polls').limitToLast(40).get()).val() || {});
  return Object.entries(p).filter(([, x]) => x && x.v && x.v[id] != null).map(([k]) => k) }
async function saidHiElsewhere(id, from) {
  const mine = await L.get('userServers/' + id) || {}; let q = 0;
  for (const sid of Object.keys(mine).filter(x => x !== 'ich').slice(0, 6)) {
    const chans = await getC('serverChannels/' + sid, 300e3) || {};
    const keys = Object.values(chans).filter(c => c && c.key && c.type !== 'voice').map(c => String(c.key)).slice(0, 3);
    for (const k of keys) { if (q++ >= 12) return false;
      const v = (await ref('messages/' + k).orderByChild('at').startAt(from).limitToLast(40).get()).val() || {};
      if (Object.values(v).some(m => m && String(m.senderId) === String(id))) return true }
  }
  return false;
}
async function facts(id, s, t) {
  const d = X.dayKey(t), from = X.dayStart(d), need = (s.q && s.q.ids || []).filter(q => !(s.q.done || {})[q]), out = {}, w = X.weekKey(t);
  if (need.includes('react5')) out.react5 = await reactionsBy(id, from);
  if (need.includes('spin')) { const sa = await L.get('ich2/orbs/' + id + '/spinAt'); out.spin = num(sa) >= from ? 1 : 0 }
  if (need.includes('promote')) { const [lr, last] = await Promise.all([L.get('lastRead/' + id + '/promote'), cached('promoteLast', 60e3, async () => { const v = (await ref('messages/promote').limitToLast(1).get()).val() || {}; const m = Object.values(v)[0]; return m ? num(m.at) : 0 })]);
    out.promote = last && num(lr) >= last ? 1 : 0 }
  if (need.includes('otherhi')) out.otherhi = await saidHiElsewhere(id, from) ? 1 : 0;
  let votes = null;
  if (need.includes('poll')) { votes = await pollVotes(id); const pv = s.q && s.q.pv; out.poll = pv ? (votes.some(k => !pv.includes(k)) ? 1 : 0) : 0 }
  const wk = X.weeklyFor(w).map(q => q.id);
  if (wk.includes('rx20') && !(s.wq && s.wq.w === w && s.wq.done && s.wq.done.rx20)) out.rx20 = await reactionsOn(id, s, w);
  return { out, votes };
}

/* ---------------- Orbs and items ---------------- */
async function orbsAdd(id, n) { await ref('ich2/orbs/' + id + '/n').transaction(v => Math.max(0, num(v) + n)) }
async function giveItem(id, itemId, src) {
  const it = X.ITEMS[itemId]; if (!it) return;
  const up = { ['ich2/inventory/' + id + '/' + itemId]: { at: nowMs(), type: it.type, ev: E.id, src } };
  if (it.type === 'bd') up['ich2/users/' + id + '/badges/' + it.key] = it.key;
  await ref().update(up);
}
async function grant(id, rw, src) { if (rw.o) await orbsAdd(id, rw.o); if (rw.i) await giveItem(id, rw.i, src) }
const goldOf = async (id, s) => String(id) === L.SUPER_ID || !!(s && s.gg) || (await L.get('xmas/gold/' + id)) != null || (await L.get('mvp/' + id)) != null;
async function goldVia(id, s) { if (String(id) === L.SUPER_ID) return 'owner'; if ((await L.get('mvp/' + id)) != null) return 'nitro'; if ((await L.get('xmas/gold/' + id)) != null) return 'bought'; if (s && s.gg) return 'gift'; return null }

/* ---------------- claiming ---------------- */
function claimable(s, gold) {
  const tier = X.tierOf(num(s.sf)), out = [], cl = s.cl || {};
  for (let n = 1; n <= tier; n++) {
    if (X.rewardOf('f', n) && !(cl.f || {})[n]) out.push(['f', n]);
    if (gold && X.rewardOf('g', n) && !(cl.g || {})[n]) out.push(['g', n]);
  }
  return out;
}
async function claimList(id, list, t) {
  if (!list.length) return { ok: true, got: [] };
  const r = await mutate(id, s => { const tier = X.tierOf(num(s.sf)); s.cl = s.cl || { f: {}, g: {} }; s.cl.f = s.cl.f || {}; s.cl.g = s.cl.g || {}; const ok = [];
    list.forEach(([tr, n]) => { if (n > tier || s.cl[tr][n] || !X.rewardOf(tr, n)) return; s.cl[tr][n] = t; ok.push([tr, n]); const rw = X.rewardOf(tr, n); if (rw.fz) { s.st = s.st || { n: 0, last: null, fz: 0 }; s.st.fz = num(s.st.fz) + rw.fz } });
    return ok.length ? ok : false });
  if (!r.ok) return { ok: true, got: [] };
  const got = [], failed = [];
  for (const [tr, n] of r.ret) { const rw = X.rewardOf(tr, n); try { await grant(id, rw, 'pass'); got.push({ track: tr, tier: n, rw }) } catch (e) { failed.push([tr, n]) } }
  if (failed.length) await mutate(id, s => { failed.forEach(([tr, n]) => { if (s.cl && s.cl[tr]) delete s.cl[tr][n] }) });
  return { ok: true, got, failed: failed.length };
}

/* ---------------- advent ---------------- */
function doorPrize(id, n, s) {
  const A = E.advent;
  if (n >= A.specialFrom) { const has = s.adv && Object.values(s.adv).some(x => x && x.i === 'fr_wfornament'); if (!has) return { i: 'fr_wfornament' }; return { sf: A.sf[1], o: A.orbs[1] } }
  const r = roll('door|' + id + '|' + n), v = roll('doorv|' + id + '|' + n), step = (lo, hi) => lo + Math.round(v * (hi - lo) / 5) * 5;
  if (r < 0.4) return { o: step(A.orbs[0], A.orbs[1]) };
  if (r < 0.8) return { sf: step(A.sf[0], A.sf[1]) };
  if (r < 0.9) return { fz: 1 };
  const have = new Set(Object.values(s.adv || {}).map(x => x && x.i));
  const left = X.ADVENT_EMOJI.map(k => 'em_' + k).filter(k => !have.has(k));
  return left.length ? { i: left[Math.floor(v * left.length)] } : { sf: 40 };
}

/* ---------------- Secret Santa ---------------- */
async function santaPair(t) {
  if (t < E.santa.pairAt) return null;
  let go = false; await ref('xmas/santa/paired').transaction(cur => { if (cur) return; go = true; return { at: t, n: 0 } });
  if (!go) return null;
  const pool = Object.keys(await L.get('xmas/santa/in') || {}), removed = await L.get('xmas/removed') || {};
  const ids = []; for (const id of pool) { if (removed[id]) continue; const why = await blockedWhy(id, t); if (why === 'deleted' || why === 'suspended') continue; ids.push(id) }
  for (let i = ids.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [ids[i], ids[j]] = [ids[j], ids[i]] }
  const up = { 'xmas/santa/paired': { at: t, n: ids.length } };
  if (ids.length >= 2) ids.forEach((g, i) => { const r = ids[(i + 1) % ids.length]; up['xmas/santa/to/' + g] = Number(r); up['xmas/santa/from/' + r] = Number(g) });
  await ref().update(up);
  await L.autoLog({ kind: 'xmas', why: 'Secret Santa paired ' + ids.length + ' people' });
  return ids.length;
}
async function santaInfo(id, t) {
  const [inn, to, g, from, paired] = await Promise.all(['xmas/santa/in/' + id, 'xmas/santa/to/' + id, 'xmas/santa/g/' + id, 'xmas/santa/from/' + id, 'xmas/santa/paired'].map(p => L.get(p)));
  const out = { joined: inn != null, signupOpen: t <= E.santa.signupEnd, paired: !!paired, signupEnd: E.santa.signupEnd, pairAt: E.santa.pairAt, openAt: E.santa.openAt, min: E.santa.min, max: E.santa.max };
  if (to != null) { out.match = { id: String(to), username: String(await L.get('users/' + to + '/username') || 'someone') } }
  if (g) out.gave = { amt: g.amt, st: g.st };
  if (from != null && t >= E.santa.openAt) {
    const fg = await L.get('xmas/santa/g/' + from);
    out.gift = fg && String(fg.to) === String(id) ? { amt: fg.amt, st: fg.st, from: fg.st === 'open' ? { id: String(from), username: String(await L.get('users/' + from + '/username') || 'someone') } : null } : { none: true };
  }
  return out;
}
async function santaOpenFor(receiver, t, auto) {
  const from = await L.get('xmas/santa/from/' + receiver); if (from == null) return { ok: false, reason: 'nogift' };
  const gp = 'xmas/santa/g/' + from; let gift = null;
  await ref(gp).transaction(cur => { if (!cur || cur.st !== 'held' || String(cur.to) !== String(receiver)) return; gift = cur; return Object.assign({}, cur, { st: 'open', openAt: t, auto: !!auto }) });
  if (!gift) return { ok: false, reason: 'nogift' };
  await orbsAdd(receiver, num(gift.amt));
  await mutate(receiver, s => { earn(s, E.santa.sf, t, 'santa'); s.santaGot = num(gift.amt) });
  await mutate(String(from), s => { earn(s, E.santa.sf, t, 'santa') });
  return { ok: true, amt: gift.amt, from: String(from) };
}
async function santaRemove(target, t) {
  const up = { ['xmas/santa/in/' + target]: null };
  const [to, from] = await Promise.all([L.get('xmas/santa/to/' + target), L.get('xmas/santa/from/' + target)]);
  if (to != null && from != null && String(to) !== String(from)) { up['xmas/santa/to/' + from] = Number(to); up['xmas/santa/from/' + to] = Number(from) }
  else if (from != null) up['xmas/santa/to/' + from] = null;
  up['xmas/santa/to/' + target] = null; up['xmas/santa/from/' + target] = null;
  await ref().update(up);
  /* their own held gift goes back to them; a gift someone already made FOR them goes back to that giver (who can gift again) */
  for (const [g, who] of [[target, target], [from, from]]) { if (g == null) continue; let back = null;
    await ref('xmas/santa/g/' + g).transaction(cur => { if (!cur || cur.st !== 'held' || (g !== target && String(cur.to) !== String(target))) return; back = cur; return null });
    if (back) await orbsAdd(String(who), num(back.amt)) }
}

/* ---------------- leaderboards ---------------- */
async function topOf(path, excl) {
  const v = (await ref(path).orderByValue().limitToLast(E.lb.size + 40).get()).val() || {};
  const rows = Object.entries(v).filter(([, n]) => num(n) > 0).sort((a, b) => b[1] - a[1]);
  const out = [];
  for (const [id, n] of rows) { if (out.length >= E.lb.size) break; if (excl[id] || id === L.SUPER_ID || await isStaff(id)) continue;
    out.push({ id, n: num(n), u: String(await getC('users/' + id + '/username', 600e3) || '') }) }
  return out;
}
async function refreshTop(t, force) {
  let go = false; await ref('xmas/pub/topAt').transaction(cur => { if (!force && cur && t - num(cur) < E.lb.refreshMs) return; go = true; return t });
  if (!go) return null;
  const w = X.weekKey(t), excl = await L.get('xmas/removed') || {};
  const srvRaw = await L.get('xmas/srv/' + w) || {};
  const srv = Object.entries(srvRaw).map(([id, x]) => ({ id, n: num(x && x.n), name: String(x && x.name || 'Server').slice(0, 40) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, E.lb.servers);
  const top = { at: t, w, all: await topOf('xmas/lb/all', excl), wk: await topOf('xmas/lb/wk/' + w, excl), hits: await topOf('xmas/lb/hits', excl), srv };
  await ref('xmas/pub/top').set(top);
  return top;
}
/* most active Discover servers this week (public servers only, so private server names never show up) */
async function scanServers(t) {
  const list = Object.keys(await getC('serverDiscovery', 600e3) || {}).filter(x => x !== 'ich').sort();
  if (!list.length) return 0;
  let i = 0; await ref('xmas/srvscan').transaction(cur => { i = num(cur); return (i + E.pace.serverScanPerPass) % Math.max(1, list.length) });
  const w = X.weekKey(t), from = X.weekStart(w), disc = await getC('serverDiscovery', 600e3) || {};
  for (let k = 0; k < Math.min(E.pace.serverScanPerPass, list.length); k++) {
    const sid = list[(i + k) % list.length], chans = await getC('serverChannels/' + sid, 300e3) || {};
    const keys = Object.values(chans).filter(c => c && c.key && c.type !== 'voice').map(c => String(c.key)).slice(0, 4);
    let n = 0; for (const key of keys) { const v = (await ref('messages/' + key).orderByChild('at').startAt(from).limitToLast(300).get()).val() || {}; n += Object.values(v).filter(m => m && m.senderId != null).length }
    await ref('xmas/srv/' + w + '/' + sid).set({ n, name: String((disc[sid] || {}).name || 'Server').slice(0, 40), at: t });
  }
  return 1;
}
/* after the event: top-3 badges, open any Secret Santa gifts nobody opened. Runs once. */
/* v1.21.3 leaderboard prizes: E.lbPrizes rows [from, to, Orbs, item]. The page shows the same table. */
const prizeOf = (tab, rank) => { for (const [a, b, o, i] of ((E.lbPrizes || {})[tab] || [])) if (rank >= a && rank <= b) return { o: num(o), i: i || null }; return null };
function addPrizes(pay, list, tab) {
  list.forEach((x, k) => { const p = prizeOf(tab, k + 1); if (!p) return; const e = pay[x.id] || (pay[x.id] = { o: 0, items: [], rank: 0, tab: '' });
    e.o += p.o; if (p.i) e.items.push(p.i); if (!e.rank || tab !== 'hits') { e.rank = k + 1; e.tab = tab } });
}
async function payPrizes(pay, src, code, t) {
  const ts = Number(t).toString(36);
  for (const [id, e] of Object.entries(pay)) {
    for (const it of e.items) await giveItem(id, it, src);
    if (e.o > 0) { await orbsAdd(id, e.o); await ref('ich2/orbs/' + id + '/last').set(('lb:' + code + ':' + (e.tab === 'hits' ? 'h' : '') + e.rank + ':' + e.o + ':' + ts).slice(0, 40)) }
  }
}
/* every finished week of the event, each paid once (a transaction claims it) */
async function payWeeks(t, lv) {
  const start = num(lv && lv.start) || E.start, end = num(lv && lv.end) || E.end, first = X.weekKey(start), endW = X.weekKey(end);
  const last = t > end ? endW : Math.min(endW, X.weekKey(t) - 1); if (last < first) return;
  const excl = await L.get('xmas/removed') || {};
  for (let w = first; w <= last; w++) {
    let go = false; await ref('xmas/wpay/' + w).transaction(cur => { if (cur) return; go = true; return { at: t } });
    if (!go) continue;
    const list = await topOf('xmas/lb/wk/' + w, excl), pay = {}; addPrizes(pay, list, 'wk');
    await payPrizes(pay, 'week', 'w' + (w - first + 1), t);
    await ref('xmas/wpay/' + w).update({ top: list.slice(0, 10).map(x => ({ id: x.id, u: x.u, n: x.n })) });
  }
}
async function finalize(t) {
  let go = false; await ref('xmas/final').transaction(cur => { if (cur) return; go = true; return { at: t } });
  if (!go) return null;
  const top = await refreshTop(t, true), excl = await L.get('xmas/removed') || {};
  const all = (top && top.all || []).filter(x => !excl[x.id]), best = all.slice(0, 3);
  /* v1.21.3: the prizes in E.lbPrizes (Orbs + badges for the top 50 and the top snowball throwers), and any unpaid week */
  const pay = {}; addPrizes(pay, (top && top.hits || []).filter(x => !excl[x.id]), 'hits'); addPrizes(pay, all, 'all');
  /* unpaid weeks first, so the end-of-event notice is the one people see */
  await payWeeks(t, await live()).catch(e => console.error('[xmas] week prizes', e && e.message));
  await payPrizes(pay, 'top', 'e', t);
  const gifts = await L.get('xmas/santa/g') || {};
  for (const [, g] of Object.entries(gifts)) if (g && g.st === 'held') await santaOpenFor(String(g.to), t, true).catch(() => null);
  await ref('xmas/pub/final').set({ at: t, top3: best.map(x => ({ id: x.id, u: x.u, n: x.n })) });
  await L.autoLog({ kind: 'xmas', why: 'Winterfest ended: leaderboard prizes given' });
  return best;
}

/* ---------------- the daily login, from the session handshake (so you don't have to open the event page) ---------------- */
async function onSession(id, t) {
  t = t || nowMs(); const d = X.dayKey(t), k = 'login:' + id;
  const m = memo.get(k); if (m && m.v === d) return 0;
  const lv = await live(); if (X.phase(t, lv) !== 'live' || lv.paused) return 0;
  if (await blockedWhy(id, t)) return 0;
  const r = await mutate(id, s => { if (s.st && s.st.last === d) return false; const n = login(s, t); settleQuests(s, id, t, true, false); return n });
  memo.set(k, { t, v: d });
  return r.ok ? r.ret : 0;
}

/* ---------------- what the page gets back ---------------- */
async function view(id, s, t, lv, extra) {
  s = s || {}; const w = X.weekKey(t), d = X.dayKey(t), gold = await goldOf(id, s);
  const meterN = num(await getC('xmas/pub/meter/' + w, 10e3));
  const qs = (s.q && s.q.d === d && s.q.ids || questIds(id, d, t)).map(qid => { const q = X.DAILY.find(x => x.id === qid); return { id: qid, t: q.t, n: q.n, have: Math.min(q.n, qProgress(s, qid, t)), done: !!(s.q && s.q.done && s.q.done[qid]), noSf: !!(s.q && s.q.done && s.q.done[qid] < 0) } });
  const wq = X.weeklyFor(w).map(q => ({ id: q.id, t: q.t, n: q.n, have: Math.min(q.n, s.wq && s.wq.w === w ? wProgress(s, q.id, t) : 0), done: !!(s.wq && s.wq.w === w && (s.wq.done || {})[q.id]) }));
  return Object.assign({ ok: true, now: t, phase: X.phase(t, lv), live: lv, id: String(id), sf: num(s.sf), tier: tierInfo(num(s.sf)), gold, goldVia: gold ? await goldVia(id, s) : null,
    claimable: claimable(s, gold).length, quests: qs, weekly: wq, meter: { w, n: meterN, goal: E.meter.goal },
    streak: s.st || { n: 0, fz: 0 }, chat: { today: s.c && s.c.d === d ? num(s.c.sf) : 0, cap: E.chat.dailyCap, net: !!(s.c && s.c.d === d && s.c.net) },
    snow: { thrown: num(s.sb && s.sb.t), hitBy: num(s.sb && s.sb.h), today: s.sb && s.sb.d === d ? num(s.sb.n) : 0, recent: s.sbr || [], off: s.noSnow === true },
    adv: s.adv || {}, cl: s.cl || {}, hide: s.hide === true, tb: num(s.tb) }, extra || {});
}

/* ---------------- the handler ---------------- */
const fail = (res, code, reason, extra) => L.send(res, code, Object.assign({ ok: false, reason }, extra || {}));
module.exports = async (req, res, body) => {
  const ip = L.clientIp(req);
  if (L.limited('x:' + ip, 150, 60e3)) return fail(res, 429, 'slow');
  const tok = await L.verify(req);
  if (!tok) return fail(res, 401, 'auth');
  const id = await L.idOfUid(tok.uid);
  if (id == null) return fail(res, 403, 'noaccount');
  if (L.limited('xu:' + tok.uid, 40, 60e3)) return fail(res, 429, 'slow');
  const a = String(body.a || 'status'), t = nowMs(), lv = await live(), ph = X.phase(t, lv);
  if (/^o[A-Z]/.test(a)) return owner(req, res, body, id, a, t, lv);
  const why = await blockedWhy(id, t);
  if (why === 'deleted' || why === 'suspended') return fail(res, 403, why, { msg: WHY[why] });

  if (a === 'status') {
    await publishLive(lv).catch(() => null);
    await score({ budgetMs: 3500 }).catch(e => console.error('[xmas] score', e && e.message));
    if (ph === 'live' && !why) {
      await verifyCounted(id, t).catch(() => null);
      const s0 = await L.get('xmas/u/' + id) || {};
      const f = await facts(id, Object.assign({}, s0, { q: s0.q && s0.q.d === X.dayKey(t) ? s0.q : { ids: questIds(id, X.dayKey(t), t), done: {} } }), t).catch(() => ({ out: {} }));
      const netOk = lv.paused ? true : await netGate(id, X.dayKey(t));
      await mutate(id, s => { if (!lv.paused) login(s, t); rollDay(s, X.dayKey(t)); rollWeek(s, X.weekKey(t)); if (!s.q.ids) s.q.ids = questIds(id, X.dayKey(t), t);
        Object.entries(f.out).forEach(([k, v]) => { if (k === 'rx20') s.wq.p.rx20 = Math.max(num(s.wq.p.rx20), v); else s.q.p[k] = Math.max(num(s.q.p[k]), v) });
        if (f.votes) s.q.pv = f.votes.slice(-40);           // the next new vote (after this check) is what counts
        settleQuests(s, id, t, netOk, lv.paused); return true });
      await payMeter(id, t).catch(() => null);
    }
    const s = await L.get('xmas/u/' + id);
    return L.send(res, 200, await view(id, s, t, lv, { blocked: why ? { why, msg: WHY[why] } : null, santa: await santaInfo(id, t).catch(() => null) }));
  }
  if (L.limited('xa:' + tok.uid, 25, 60e3)) return fail(res, 429, 'slow');
  if (why) return fail(res, 403, why, { msg: WHY[why] });
  if (ph !== 'live' && ph !== 'recap') return fail(res, 409, ph === 'soon' ? 'notyet' : 'over');

  if (a === 'claim' || a === 'claimAll') {
    if (ph === 'live') await verifyCounted(id, t).catch(() => null);
    const s = await L.get('xmas/u/' + id) || {}, gold = await goldOf(id, s);
    let list = claimable(s, gold);
    if (a === 'claim') { const tr = body.track === 'g' ? 'g' : 'f', n = Math.floor(+body.tier || 0);
      if (tr === 'g' && !gold) return fail(res, 403, 'gold');
      list = list.filter(x => x[0] === tr && x[1] === n);
      if (!list.length) return fail(res, 409, n > X.tierOf(num(s.sf)) ? 'locked' : 'claimed') }
    const r = await claimList(id, list, t);
    return L.send(res, 200, Object.assign({ ok: true, got: r.got, failed: r.failed || 0 }, await view(id, await L.get('xmas/u/' + id), t, lv)));
  }
  if (a === 'buyGold') {
    /* the 1,500 Orbs were paid by the page in the same database write that created xmas/gold/<id> (the rules check the
       price); here we only hand over every Gold reward already reached */
    const s = await L.get('xmas/u/' + id) || {};
    if (!(await goldOf(id, s))) return fail(res, 409, 'notbought');
    const r = await claimList(id, claimable(s, true).filter(x => x[0] === 'g'), t);
    await L.autoLog({ kind: 'xmas', why: 'Gold Pass', uid: Number(id), via: await goldVia(id, s) });
    return L.send(res, 200, Object.assign({ ok: true, got: r.got }, await view(id, await L.get('xmas/u/' + id), t, lv)));
  }
  if (a === 'hide' || a === 'snowOk') {
    const on = !!body.on;
    await mutate(id, s => { if (a === 'hide') s.hide = on; else s.noSnow = !on; return true });
    return L.send(res, 200, await view(id, await L.get('xmas/u/' + id), t, lv));
  }
  if (a === 'santaOpen') {
    if (t < E.santa.openAt) return fail(res, 409, 'early');
    const r = await santaOpenFor(String(id), t, false);
    if (!r.ok) return fail(res, 409, r.reason);
    return L.send(res, 200, Object.assign({ ok: true, opened: { amt: r.amt, from: { id: r.from, username: String(await L.get('users/' + r.from + '/username') || '') } }, santa: await santaInfo(id, t) }));
  }
  if (ph !== 'live') return fail(res, 409, 'over');
  if (lv.paused && ['openDoor', 'throw'].includes(a)) return fail(res, 409, 'paused');

  if (a === 'openDoor') {
    const n = Math.floor(+body.door || 0), diff = X.dayKey(t) - X.doorDay(n);
    if (!(n >= 1 && n <= E.advent.doors)) return fail(res, 400, 'door');
    if (diff < 0) return fail(res, 409, 'early');
    if (diff > E.advent.missedDays) return fail(res, 409, 'missed');
    const s0 = await L.get('xmas/u/' + id) || {};
    if (s0.adv && s0.adv[n]) return fail(res, 409, 'opened');
    const prize = doorPrize(id, n, s0);
    const r = await mutate(id, s => { s.adv = s.adv || {}; if (s.adv[n]) return false; s.adv[n] = Object.assign({ at: t }, prize);
      rollWeek(s, X.weekKey(t)); s.wq.doors = num(s.wq.doors) + 1;
      if (prize.sf) earn(s, prize.sf, t, 'door'); if (prize.fz) { s.st = s.st || { n: 0, last: null, fz: 0 }; s.st.fz = num(s.st.fz) + prize.fz }
      settleQuests(s, id, t, true, false); return true });
    if (!r.ok) return fail(res, 409, 'opened');
    if (prize.o) await orbsAdd(id, prize.o);
    if (prize.i) await giveItem(id, prize.i, 'advent');
    return L.send(res, 200, Object.assign({ ok: true, door: n, prize }, await view(id, r.s, t, lv)));
  }
  if (a === 'throw') {
    const target = cleanId(body.target);
    if (!target || target === String(id)) return fail(res, 400, 'target');
    if (L.limited('xt:' + id, 6, 10e3)) return fail(res, 429, 'slow');
    const tWhy = await blockedWhy(target, t);
    if (tWhy) return fail(res, 409, 'targetBlocked', { msg: 'You can’t throw snowballs at someone who is ' + (tWhy === 'timedout' ? 'timed out' : tWhy === 'banned' ? 'banned' : 'not taking part') + '.' });
    const [b1, b2, ex, tState] = await Promise.all([L.get('blocked/' + target + '/' + id), L.get('blocked/' + id + '/' + target), L.get('users/' + target + '/username'), L.get('xmas/u/' + target)]);
    if (b1 || b2) return fail(res, 409, 'blocked', { msg: 'You can’t throw snowballs at this person.' });
    if (ex == null) return fail(res, 404, 'target');
    if (tState && tState.noSnow === true) return fail(res, 409, 'snowOff', { msg: 'They turned off snowball fights.' });
    const d = X.dayKey(t), S = E.snow;
    const r = await mutate(id, s => { const sb = s.sb = s.sb || { t: 0, h: 0 };
      if (sb.d !== d) { sb.d = d; sb.n = 0; sb.last = {} }
      if (num(sb.n) >= S.perDay) return 'cap';
      if (sb.last && num(sb.last[target]) > t - S.sameTargetMs) return 'again';
      sb.n = num(sb.n) + 1; sb.t = num(sb.t) + 1; sb.last = sb.last || {}; sb.last[target] = t;
      rollWeek(s, X.weekKey(t)); s.wq.hits = num(s.wq.hits) + 1;
      earn(s, S.sf, t, 'snow'); settleQuests(s, id, t, true, false); return 'ok' });
    if (r.ret === 'cap') return fail(res, 429, 'cap', { msg: 'You’ve thrown all ' + S.perDay + ' snowballs for today.' });
    if (r.ret === 'again') return fail(res, 429, 'again', { msg: 'You already hit them this hour. Try someone else!' });
    if (!r.ok) return fail(res, 409, 'busy');
    await mutate(target, s => { s.sb = s.sb || { t: 0, h: 0 }; s.sb.h = num(s.sb.h) + 1; s.sbr = (s.sbr || []).concat([[Number(id), t]]).slice(-S.recent); return true });
    return L.send(res, 200, Object.assign({ ok: true, hit: { id: target, u: String(ex) } }, await view(id, r.s, t, lv)));
  }
  if (a === 'santaJoin' || a === 'santaLeave') {
    if (t > E.santa.signupEnd) return fail(res, 409, 'closed');
    await ref('xmas/santa/in/' + id).set(a === 'santaJoin' ? t : null);
    return L.send(res, 200, { ok: true, santa: await santaInfo(id, t) });
  }
  if (a === 'santaGift') {
    const amt = Math.floor(+body.amt || 0);
    if (!(amt >= E.santa.min && amt <= E.santa.max)) return fail(res, 400, 'amt');
    const to = await L.get('xmas/santa/to/' + id); if (to == null) return fail(res, 409, 'nomatch');
    let fresh = false;
    await ref('xmas/santa/g/' + id).transaction(cur => { if (cur) return; fresh = true; return { to: Number(to), amt, at: t, st: 'pending' } });
    if (!fresh) return fail(res, 409, 'gave');
    let paid = false;
    await ref('ich2/orbs/' + id + '/n').transaction(v => { if (num(v) < amt) { paid = false; return } paid = true; return num(v) - amt });
    if (!paid) { await ref('xmas/santa/g/' + id).set(null); return fail(res, 409, 'orbs', { msg: 'You don’t have ' + amt + ' Orbs.' }) }
    await ref('xmas/santa/g/' + id + '/st').set('held');
    await L.autoLog({ kind: 'xmas', why: 'Secret Santa gift', uid: Number(id), to: Number(to), amt });
    return L.send(res, 200, { ok: true, santa: await santaInfo(id, t) });
  }
  return fail(res, 400, 'action');
};

/* ---------------- Owner Tools -> Event ---------------- */
async function owner(req, res, body, me, a, t, lv) {
  const role = await L.role(me);
  if (role !== 'owner' && role !== 'super') return fail(res, 403, 'forbidden');
  const sup = role === 'super';
  const log = async e => { await ref('xmas/staff/log/' + L.pushKey()).set(Object.assign({ at: t, by: Number(me) }, e)) };
  const target = cleanId(body.target);
  if (a === 'oStats') {
    const d = X.dayKey(t), w = X.weekKey(t);
    const [p, sfd, meter, gold, santa, removed, logs, top] = await Promise.all(['xmas/staff/stats/p', 'xmas/staff/stats/d/' + d, 'xmas/pub/meter/' + w, 'xmas/gold', 'xmas/santa/in', 'xmas/removed', 'xmas/staff/log', 'xmas/pub/top'].map(x => L.get(x)));
    return L.send(res, 200, { ok: true, live: lv, phase: X.phase(t, lv), participants: num(p), sfToday: num(sfd), meter: { n: num(meter), goal: E.meter.goal }, goldBuyers: Object.keys(gold || {}).length,
      santa: Object.keys(santa || {}).length, removed: Object.entries(removed || {}).map(([id, x]) => Object.assign({ id }, x)), log: Object.values(logs || {}).sort((x, y) => y.at - x.at).slice(0, 30),
      estimate: X.ESTIMATE.total(), freeTrack: X.needFor(E.pass.tiers), super: sup, topAt: top && top.at || 0 });
  }
  if (a === 'oRemove' || a === 'oRestore') {
    if (!target) return fail(res, 400, 'target');
    if (target === L.SUPER_ID) return fail(res, 403, 'protected');
    if (a === 'oRestore') { await ref('xmas/removed/' + target).set(null); forget('g:xmas/removed/' + target); await log({ act: 'restore', target: Number(target) }); return L.send(res, 200, { ok: true }) }
    const scope = body.scope === 'lb' ? 'lb' : 'event', why = String(body.why || '').slice(0, 120);
    await ref().update({ ['xmas/removed/' + target]: { event: scope === 'event', lb: true, by: Number(me), at: t, why }, ['xmas/lb/all/' + target]: null, ['xmas/lb/wk/' + X.weekKey(t) + '/' + target]: null, ['xmas/lb/hits/' + target]: null });
    forget('g:xmas/removed/' + target);
    if (scope === 'event') await santaRemove(target, t).catch(() => null);
    await log({ act: scope === 'event' ? 'remove' : 'removeLb', target: Number(target), why });
    await L.autoLog({ kind: 'xmas', why: 'removed from the event' + (scope === 'lb' ? ' leaderboards' : ''), uid: Number(target), by: Number(me) });
    await refreshTop(t, true).catch(() => null);
    return L.send(res, 200, { ok: true });
  }
  if (a === 'oSantaRemove') { if (!target) return fail(res, 400, 'target'); await santaRemove(target, t); await log({ act: 'santaRemove', target: Number(target) }); return L.send(res, 200, { ok: true }) }
  if (a === 'oPause') { const p = !!body.paused; await ref('xmas/cfgo/paused').set(p || null); forget('g:xmas/cfgo'); await publishLive(Object.assign({}, lv, { paused: p })); await log({ act: p ? 'pause' : 'resume' }); return L.send(res, 200, { ok: true, paused: p }) }
  if (!sup) return fail(res, 403, 'super');
  if (a === 'oDates') {
    const s = body.start == null ? null : Math.floor(+body.start), e = body.end == null ? null : Math.floor(+body.end);
    const ns = s || E.start, ne = e || E.end;
    if ((s && !(s > 1.7e12 && s < 2e12)) || (e && !(e > 1.7e12 && e < 2e12)) || ne <= ns) return fail(res, 400, 'dates');
    await ref().update({ 'xmas/cfgo/start': s || null, 'xmas/cfgo/end': e || null }); forget('g:xmas/cfgo');
    await publishLive(await live()); await log({ act: 'dates', start: ns, end: ne });
    return L.send(res, 200, { ok: true, live: await live() });
  }
  if (a === 'oGrant') {
    if (!target) return fail(res, 400, 'target');
    if ((await L.get('users/' + target + '/username')) == null) return fail(res, 404, 'target');
    if (body.gold) { await mutate(target, s => { s.gg = true; return true }); await log({ act: 'grantGold', target: Number(target), why: String(body.why || '').slice(0, 120) }); return L.send(res, 200, { ok: true }) }
    const n = Math.floor(+body.sf || 0);
    if (!n || Math.abs(n) > 5000) return fail(res, 400, 'sf');
    await mutate(target, s => { earn(s, n, t, 'grant'); return true });
    await log({ act: 'grantSf', target: Number(target), n, why: String(body.why || '').slice(0, 120) });
    return L.send(res, 200, { ok: true });
  }
  return fail(res, 400, 'action');
}

module.exports.score = score;
module.exports.onSession = onSession;
module.exports.finalize = finalize;
module.exports.refreshTop = refreshTop;
module.exports._t = { applyMsgs, settleQuests, login, doorPrize, claimable, questIds, pushPrefix, memo, live, earn, santaPair, verifyCounted, payMeter };
