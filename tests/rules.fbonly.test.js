/* tests/rules.fbonly.test.js - the v1.13 rules (Firebase only, no backend), run in tests/rulesim.js.
 *   node tests/rules.fbonly.test.js */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { makeSim } = require('./rulesim');
const X = require('../api/_xmas_config.js'), E = X.EVENT;
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase', 'rules.json'), 'utf8'));
let pass = 0, fail = 0; const fails = [];
const ok = (c, name, extra) => { if (c) pass++; else { fail++; fails.push(name + (extra ? ' :: ' + extra : '')); console.log('  ✗ ' + name + (extra ? ' :: ' + extra : '')) } };
const DAY = 864e5, dayNum = t => Math.floor((t - 216e5) / DAY), weekNum = t => Math.floor((dayNum(t) + 3) / 7);
const T0 = Date.UTC(2026, 11, 10, 18, 0, 0);   // Thu Dec 10, noon Central
/* the reward table 3000's page writes (js/features/xmas-fb.js builds the same thing) */
function table() {
  const rw = {}; const conv = (rwd, need) => { if (!rwd) return undefined; const o = { need }; if (rwd.o) o.o = rwd.o; if (rwd.fz) o.fz = rwd.fz; if (rwd.i) { o.i = rwd.i; if (rwd.i === 'bd_wf26') o.b = 'wf26' } return o };
  for (let n = 1; n <= E.pass.tiers + E.pass.bonusTiers; n++) { const c = conv(X.rewardOf('f', n), X.needFor(n)); if (c) rw['f' + n] = c }
  for (let n = 1; n <= E.pass.tiers; n++) { const c = conv(X.rewardOf('g', n), X.needFor(n)); if (c) rw['g' + n] = c }
  for (let d = 1; d <= 25; d++) rw['d' + d] = Object.assign({ at: X.ct(2026, 12, d, 0, 0) }, d >= E.advent.specialFrom ? { orn: true } : {});
  rw.thc = {}; Object.entries(X.ITEMS).forEach(([id, it]) => { if (it.type === 'th' && it.grad) rw.thc[it.grad.slice(0, 2).join(',').replace(/#/g, '').replace(',', '_')] = id });
  return rw;
}
/* v1.16: up-to-date pages keep a browser key on file (sec/ev/dv), which ICH chat needs */
const DK = n => String(n).repeat(22).slice(0, 22), DV0 = () => ({ 101: { d: DK('a'), at: T0 - 1 }, 102: { d: DK('b'), at: T0 - 1 }, 103: { d: DK('c'), at: T0 - 1 } });
function seed() {
  return {
    uidToId: { u101: 101, u102: 102, u103: 103, u3000: 3000 }, idToUid: { 101: 'u101', 102: 'u102', 103: 'u103', 3000: 'u3000' },
    users: { 101: { username: 'alice', createdAt: T0 - 90 * DAY }, 102: { username: 'bob', createdAt: T0 - 90 * DAY }, 103: { username: 'carol', createdAt: T0 - 90 * DAY }, 3000: { username: 'suki' } },
    owners: { 103: 1 }, sec: { cfg: {}, ev: { dv: DV0() } }, ich2: { orbs: { 101: { n: 2000 }, 102: { n: 300 } } }, xmas: { rw: table() }, messages: { global: {} },
  };
}
const ZERO = () => { const z = {}; ['sf', 'sc', 'ca', 'cd', 'cn', 'xw', 'sl', 'ld', 'st', 'fz', 'sq', 'qd', 'qn', 'sw', 'wk', 'wn', 'sm', 'mw', 'sb', 'sbd', 'sbn', 'sd', 'dt', 'ss', 'sg', 'ct', 'ww', 'wb', 'sh', 'ha', 'hd', 'hn'].forEach(k => z[k] = 0); z.cls = ','; z.drs = ','; z.mbs = ','; return z };
const sim = makeSim(RULES, seed());
let now = T0;
const U = id => sim.get('xmas/u/' + id) || ZERO();
const SUMK = ['sc', 'sl', 'sq', 'sw', 'sm', 'sb', 'ss', 'sd', 'sg', 'sh'];
const withSum = u => { u.sf = SUMK.reduce((a, k) => a + (u[k] || 0), 0); return u };
/* write my whole state (plus extra paths) the way the page does */
function put(id, u, extra, at) { const up = Object.assign({ ['xmas/u/' + id]: withSum(u) }, extra || {}); return sim.update('u' + id, up, at || now) }
function send(id, chan, text, at) { at = at || now; const key = '-M' + crypto.randomBytes(6).toString('hex'); const r = sim.update('u' + id, { ['rate/' + id + '/' + (at - 300)]: at - 300, ['lastSend/' + id]: { '.sv': 'timestamp' }, ['messages/' + chan + '/' + key]: { senderId: id, at: at - 300, text } }, at); return r.ok ? chan + '/' + key : null }
function chat(id, ref, at) { at = at || now; const u = U(id), d = dayNum(at); u.sc += E.chat.perMsg; u.ca = at; u.cn = u.cd === d ? u.cn + E.chat.perMsg : E.chat.perMsg; u.cd = d; u.xw = weekNum(at); u.cm = ref; return put(id, u, null, at) }

console.log('Firebase-only rules (simulated)');
/* ---------- plain chat no longer needs a backend session ---------- */
ok(!!send(101, 'global', 'hello there everyone'), 'a chat message goes through with no backend session');
{ const s2 = makeSim(RULES, Object.assign(seed(), { sec: { cfg: { needSession: true } } })); const r = s2.update('u101', { ['rate/101/' + (T0 - 300)]: T0 - 300, 'lastSend/101': { '.sv': 'timestamp' }, 'messages/global/-Mx': { senderId: 101, at: T0 - 300, text: 'hi all' } }, T0); ok(!r.ok, 'needSession = true still turns the session check on'); }

/* ---------- login ---------- */
{ const u = ZERO(); u.ld = dayNum(now); u.st = 1; u.sl = 10; ok(put(101, u).ok, 'first login: +10'); }
{ const u = U(101); u.sl += 10; ok(!put(101, u).ok, 'a second login reward the same day is refused'); }
{ const u = U(101); u.sl += 15; u.ld = dayNum(now) + 1; u.st = 2; ok(!put(101, u).ok, 'a login reward for tomorrow is refused'); }
now += DAY; { const u = U(101); u.sl += 15; u.ld = dayNum(now); u.st = 2; ok(put(101, u).ok, 'next day: streak 2 = +15'); }
{ const u = U(101); u.sl += 15; u.ld = dayNum(now); u.st = 3; ok(!put(101, u).ok, 'can’t claim the same day twice by bumping the streak'); }
now += 3 * DAY; { const u = U(101); u.sl += 20; u.ld = dayNum(now); u.st = 3; ok(!put(101, u).ok, 'a missed gap without freezes can’t keep the streak'); u.sl -= 10; u.st = 1; ok(put(101, u).ok, 'streak restarts at 1 (+10)'); }

/* ---------- chat Snowflakes ---------- */
let ref = send(101, 'global', 'merry christmas everyone here');
ok(chat(101, ref).ok, 'chat: +2 for a real message just sent');
ok(!chat(101, ref, now + 31e3).ok, 'the same message can’t be counted twice');
ref = send(101, 'global', 'snow day is the best day', now + 10e3);
ok(!chat(101, ref, now + 10e3).ok, '30-second gap enforced');
now += 40e3; ref = send(101, 'global', 'ok cool', now); ok(!chat(101, ref).ok, 'two-word messages don’t count');
ref = send(102, 'global', 'bob says hello to all', now); ok(!chat(101, ref).ok, 'someone else’s message doesn’t count');
{ const r2 = send(101, 'global', 'old message from earlier today', now - 5 * 60e3); ok(!chat(101, r2).ok, 'a message older than 2 minutes doesn’t count'); }
ref = send(101, 'winter', 'building a big snowman now'); { const r = chat(101, ref); ok(r.ok, '#winter-chat counts', ref + ' ' + r.why) }
{ const u = U(101); u.sc += 4; u.ca = now + 1; ok(!put(101, u, null, now + 31e3).ok, '+4 in one go is refused'); }
/* daily cap */
{ const s3 = makeSim(RULES, sim.tree); let t = now, okN = 0; const save = sim.tree; sim.tree = s3.tree;
  for (let i = 0; i < 25; i++) { t += 31e3; const r = send(101, 'global', 'chatting away message number ' + i, t); if (chat(101, r, t).ok) okN++ }
  ok(U(101).cn <= E.chat.dailyCap && okN === Math.floor((E.chat.dailyCap - 2 * E.chat.perMsg) / E.chat.perMsg), 'daily cap: stops at ' + E.chat.dailyCap + ' (' + okN + ' more counted)'); sim.tree = save; }
/* ---------- the counters can't be reset ---------- */
{ const u = U(101); u.cn = 0; ok(!put(101, u).ok, 'can’t reset today’s chat count'); }
{ const u = U(101); delete u.cn; ok(!put(101, u).ok, 'can’t delete a counter'); }
{ const u = U(101); u.sf += 500; ok(!sim.update('u101', { 'xmas/u/101': u }, now).ok, 'sf must equal the sum of its sources'); }
{ const u = U(101); u.sg += 500; ok(!put(101, u).ok, 'only 3000 can grant Snowflakes'); ok(put(101, u, null).ok === false, '…still refused'); }
{ const u = U(101); u.sg += 500; ok(sim.update('u3000', { 'xmas/u/101': withSum(u) }, now).ok, '3000 can grant Snowflakes'); }
{ ok(!sim.update('u102', { 'xmas/u/101/sg': 9999 }, now).ok, 'nobody else can write my state'); }

/* ---------- quests / weekly ---------- */
for (let i = 1; i <= E.quests.perDay; i++) { const u = U(101); u.sq += E.quests.sf; u.qn = u.qd === dayNum(now) ? u.qn + 1 : 1; u.qd = dayNum(now); ok(put(101, u).ok, 'quest ' + i + ': +' + E.quests.sf) }
{ const u = U(101); u.sq += E.quests.sf; u.qn = E.quests.perDay + 1; ok(!put(101, u).ok, 'one quest too many a day is refused') }
for (let i = 1; i <= E.quests.weeklyPerWeek; i++) { const u = U(101); u.sw += E.quests.weeklySf; u.wn = u.wk === weekNum(now) ? u.wn + 1 : 1; u.wk = weekNum(now); ok(put(101, u).ok, 'weekly ' + i + ': +' + E.quests.weeklySf) }
{ const u = U(101); u.sw += E.quests.weeklySf; u.wn = E.quests.weeklyPerWeek + 1; ok(!put(101, u).ok, 'one weekly too many is refused') }
/* ---------- the hourly gift ---------- */
{ const hr = (at) => { const u = U(101), d = dayNum(at); u.sh += E.hourly.sf; u.hn = u.hd === d ? u.hn + 1 : 1; u.hd = d; u.ha = at; return put(101, u, null, at) };
  ok(hr(now).ok, 'hourly gift: +' + E.hourly.sf);
  ok(!hr(now + 30 * 60e3).ok, 'not again within the hour');
  let t = now, got = 1; for (let i = 0; i < 12; i++) { t += 3601e3; if (dayNum(t) !== dayNum(now)) break; if (hr(t).ok) got++ }
  ok(got <= E.hourly.perDay, 'at most ' + E.hourly.perDay + ' a day (' + got + ')');
  const u = U(101); u.sh += 100; u.ha = now + 9e6; ok(!put(101, u, null, now + 9e6).ok, 'a bigger gift is refused'); }

/* ---------- Snowball Meter bonus: once per step per week, only after chatting that week ---------- */
{ const w = weekNum(now), u = U(101); u.mbs = (u.mbs || ',') + w + '_1,'; u.mk = w + '_1'; u.mw = w; u.sm += 50; ok(put(101, u).ok, 'meter step 1 bonus: +50');
  const v = U(101); v.mbs += w + '_1,'; v.sm += 50; ok(!put(101, v).ok, 'the same step can’t be claimed twice');
  const z = U(101); z.mbs += w + '_2,'; z.mk = w + '_2'; z.mw = w; z.sm += 200; ok(!put(101, z).ok, 'step 2 pays 75, not 200');
  const q = U(102); Object.assign(q, ZERO()); q.mbs = ',' + w + '_1,'; q.mk = w + '_1'; q.mw = w; q.sm = 50; ok(!put(102, q).ok, 'no bonus without chatting this week'); }
{ ok(sim.update('u101', { ['xmas/mt/' + weekNum(now) + '/101']: 2 }, now + 7).ok === false, 'meter points only come with a counted message'); }

/* ---------- claims, Orbs, items, badge ---------- */
function claim(id, k, opts) { opts = opts || {}; const u = U(id), rw = sim.get('xmas/rw/' + k); u.cls = (u.cls || ',') + k + ','; u.ck = k; u.ct = now; const extra = {};
  if (rw.fz) u.fz += 1;
  if (rw.o && !opts.noOrbs) { u.ol = { at: now, n: opts.orbs || rw.o, k }; const w = sim.get('ich2/orbs/' + id) || { n: 0 }; extra['ich2/orbs/' + id] = Object.assign({}, w, { n: (w.n || 0) + (opts.orbs || rw.o), last: 'xmas' }) }
  if (rw.i) extra['ich2/inventory/' + id + '/' + (opts.item || rw.i)] = { at: now, type: 'event', ev: 'wf26', src: 'pass' };
  if (rw.b) extra['ich2/users/' + id + '/badges/wf26'] = 'wf26';
  return put(id, u, extra) }
const orbs0 = sim.get('ich2/orbs/101/n');
ok(claim(101, 'f1').ok && sim.get('ich2/orbs/101/n') === orbs0 + X.rewardOf('f', 1).o, 'claim tier 1: its Orbs in the same write');
ok(!claim(101, 'f1').ok, 'can’t claim a tier twice');
now += 1; ok(!claim(101, 'f4', { orbs: 500 }).ok, 'can’t take more Orbs than the tier gives');
{ const w = sim.get('ich2/orbs/101'); ok(!sim.update('u101', { 'ich2/orbs/101': Object.assign({}, w, { n: w.n + 100, last: 'xmas' }) }, now + 1).ok, 'Orbs can’t go up without a claim'); }
now += 1; ok(claim(101, 'f2').ok, 'claim tier 2');
now += 1; ok(claim(101, 'f5').ok && sim.get('ich2/inventory/101/bd_wf26') && sim.get('ich2/users/101/badges/wf26') === 'wf26', 'tier 5: badge item + profile badge');
now += 1; ok(!claim(101, 'f8', { item: 'deco_wfsleigh' }).ok, 'can’t swap a tier’s item for another');
ok(!claim(101, 'f50').ok, 'can’t claim a tier you haven’t reached');
now += 1; ok(!claim(101, 'g1').ok, 'Gold rows need Gold');
{ const w = sim.get('ich2/orbs/101'); const r = sim.update('u101', { 'ich2/orbs/101': { n: w.n - E.pass.goldOrbs, last: 'xmas_gold' }, 'xmas/gold/101': { '.sv': 'timestamp' } }, now); ok(r.ok, 'buy Gold: 1,500 Orbs in the same write', r.why); }
{ const w = sim.get('ich2/orbs/102'); ok(!sim.update('u102', { 'ich2/orbs/102': { n: w.n - 10, last: 'xmas_gold' }, 'xmas/gold/102': { '.sv': 'timestamp' } }, now).ok, 'Gold for 10 Orbs is refused'); }
now += 1; ok(claim(101, 'g1').ok, 'Gold row claimed after buying');
ok(!sim.update('u101', { 'ich2/inventory/101/deco_wfsleigh': { at: now } }, now + 5).ok, 'event items can’t be written without a claim');
ok(!sim.update('u101', { 'ich2/users/101/badges/wf26gold': 'wf26gold' }, now + 5).ok, 'top-3 badges can’t be self-given');

/* ---------- Advent ---------- */
function door(id, n, k, v, at) { at = at || now; const u = U(id); u.drs = (u.drs || ',') + n + ','; u.dl = String(n); u.dk = k; u.dv = v; u.dt = at; const extra = {};
  if (k === 's') u.sd += v; if (k === 'f') u.fz += 1; if (k === 'o') { u.ol = { at, n: v, k: 'd' + n }; const w = sim.get('ich2/orbs/' + id); extra['ich2/orbs/' + id] = Object.assign({}, w, { n: w.n + v, last: 'xmas' }) }
  if (k === 'i') extra['ich2/inventory/' + id + '/' + v] = { at, type: 'event', ev: 'wf26', src: 'advent' };
  return put(id, u, extra, at) }
const dNow = new Date(now - 216e5).getUTCDate();
now += 1; ok(door(101, dNow, 's', 40).ok, 'today’s door: +40 Snowflakes');
now += 1; ok(!door(101, dNow, 's', 40).ok, 'a door opens once');
now += 1; ok(!door(101, dNow - 1, 's', 99).ok, 'prize sizes are checked');
now += 1; ok(door(101, dNow - 2, 'o', 25).ok, 'a missed door (2 days ago) still opens, Orbs added');
now += 1; ok(!door(101, dNow - 5, 's', 30).ok, 'a door missed more than 3 days is closed');
now += 1; ok(!door(101, dNow + 1, 's', 30).ok, 'tomorrow’s door is shut');
now += 1; ok(!door(101, dNow - 1, 'i', 'fr_wfornament').ok, 'the ornament frame only comes from doors 24–25');
now += 1; ok(door(101, dNow - 1, 'i', 'em_wfbell').ok && sim.get('ich2/inventory/101/em_wfbell'), 'emoji from a door');

/* ---------- snowballs ---------- */
function snow(from, to, at) { at = at || now; const u = U(from); const d = dayNum(at); u.sb += 1; u.sbn = u.sbd === d ? u.sbn + 1 : 1; u.sbd = d; u.sbl = String(to); u.sbt = Object.assign({}, u.sbt || {}, { [to]: at });
  return put(from, u, { ['xmas/hits/' + to + '/' + from]: at, ['xmas/lbs/' + from]: u.sb }, at) }
now += 1; ok(snow(101, 102).ok && sim.get('xmas/hits/102/101') === now, 'snowball at bob: +1 and bob’s hit list');
ok(!snow(101, 102, now + 60e3).ok, 'same person again within the hour is refused');
ok(snow(101, 102, now + 3601e3).ok, '…fine an hour later');
ok(!snow(101, 101, now + 2).ok, 'can’t hit yourself');
ok(!sim.update('u102', { 'xmas/hits/101/102': now + 3 }, now + 3).ok, 'a hit without the throw is refused');
/* v1.15.2: 3000 has unlimited snowballs */
{ let all = true; for (let i = 0; i < 12; i++) { const r = snow(3000, i % 2 ? '101' : '102', now + 10 + i * 1000); if (!r.ok) { all = false; break } }
  ok(all && U(3000).sbn === 12, '3000: 12 snowballs in a row (no daily limit)');
  ok(snow(3000, '102', now + 20e3).ok, '3000: the same person again within the hour'); }
ok(!snow(101, 102, now + 3602e3 + 30e3).ok, 'everyone else keeps the once-an-hour limit');

/* ---------- leaderboards ---------- */
ok(sim.update('u101', { 'xmas/lb/101': U(101).sf }, now).ok, 'leaderboard entry = my real total');
ok(!sim.update('u101', { 'xmas/lb/101': U(101).sf + 1 }, now).ok, 'a padded leaderboard entry is refused');
{ const u = U(101); u.ww = weekNum(now); u.wb = u.sf; ok(put(101, u, { ['xmas/lbw/' + weekNum(now) + '/101']: 0 }).ok, 'weekly board starts from this week’s base'); }

/* ---------- removal / pause / timeout ---------- */
ok(sim.update('u103', { 'xmas/removed/102': { event: true, by: '103', at: now } }, now).ok, 'an owner removes someone from the event');
ok(!snow(102, 101, now + 5).ok, 'a removed person can’t earn');
ok(sim.update('u103', { 'xmas/cfgo/paused': true }, now).ok, 'an owner pauses earning');
{ const r = send(101, 'global', 'paused but still chatting fine', now + 31e3 * 4); ok(!chat(101, r, now + 31e3 * 4).ok, 'paused: no chat Snowflakes'); }
now += 1; ok(claim(101, 'f6').ok, 'paused: claims still work');
ok(sim.update('u103', { 'xmas/cfgo/paused': false }, now).ok, 'resume');
ok(!sim.update('u103', { 'xmas/cfgo/end': now }, now).ok, 'only 3000 changes the dates');

/* ---------- Secret Santa ---------- */
{ const s4 = makeSim(RULES, seed()); const at = E.santa.signupEnd - DAY;
  ok(s4.update('u101', { 'xmas/santa/in/101': true }, at).ok, 'Santa: sign up');
  ok(!s4.update('u102', { 'xmas/santa/in/102': true }, E.santa.signupEnd + 1).ok, 'Santa: sign-ups close on time');
  ok(s4.update('u103', { 'xmas/santa/to/101': '102', 'xmas/santa/from/102': '101', 'xmas/santa/to/102': '101', 'xmas/santa/from/101': '102' }, E.santa.pairAt + 1).ok, 'an owner’s page pairs people');
  ok(!s4.update('u101', { 'xmas/santa/to/101': '103' }, E.santa.pairAt + 2).ok, 'you can’t pick your own match');
  const g = (id, amt, n) => ({ ['xmas/santa/g/' + id]: { amt, at: E.santa.pairAt + 5 }, ['ich2/orbs/' + id]: { n, last: 'santa' } });
  ok(!s4.update('u101', g(101, 300, 2000 - 100), E.santa.pairAt + 5).ok, 'gift must take exactly its Orbs');
  ok(s4.update('u101', g(101, 300, 1700), E.santa.pairAt + 5).ok, 'gift of 300 Orbs held');
  const SX = E.santa.sf * X.boostAt(E.santa.openAt);   /* v1.18.6: Christmas Day is x15 */
  const open = Object.assign(ZERO(), { ss: SX, so: E.santa.openAt + 10, ol: { at: E.santa.openAt + 10, n: 300, k: 'santa' } }); open.sf = SX;
  ok(!s4.update('u102', { 'xmas/u/102': open, 'ich2/orbs/102': { n: 600, last: 'xmas' } }, E.santa.openAt - 10).ok, 'can’t open before Christmas');
  const r = s4.update('u102', { 'xmas/u/102': open, 'ich2/orbs/102': { n: 600, last: 'xmas' } }, E.santa.openAt + 10); ok(r.ok, 'open on Dec 25: +300 Orbs (a gift isn’t boosted), +100 x15 Snowflakes', r.why);
  const giver = Object.assign(ZERO(), { ss: SX, sv: E.santa.openAt + 20 }); giver.sf = SX; ok(s4.update('u101', { 'xmas/u/101': giver }, E.santa.openAt + 20).ok, 'the giver gets +100 x15 once opened'); }

/* ---------- the Daily Spin pays 5x during Winterfest ---------- */
{ const s6 = makeSim(RULES, seed()); const sp = (n, at) => s6.update('u102', { 'ich2/orbs/102': { n: 300 + n, spinAt: { '.sv': 'timestamp' }, last: 'spin' } }, at);
  ok(sp(125, T0).ok, 'spin +125 during the event');
  const s7 = makeSim(RULES, seed()); ok(!s7.update('u102', { 'ich2/orbs/102': { n: 300 + 126, spinAt: { '.sv': 'timestamp' }, last: 'spin' } }, T0).ok, '+126 is too much');
  const s8 = makeSim(RULES, seed()); ok(!s8.update('u102', { 'ich2/orbs/102': { n: 300 + 60, spinAt: { '.sv': 'timestamp' }, last: 'spin' } }, E.end + 30 * DAY).ok, 'after the event it’s back to 10-25'); }
/* ---------- Winterfest themes without Nitro, for their owners ---------- */
{ ok(sim.update('u101', { 'ich2/users/101/themeColors': '#1f8a48,#0b2416' }, now).ok === false, 'the Evergreen theme needs the item');
  sim.update('u3000', { 'ich2/inventory/101/th_wfpine': { at: now } }, now);
  const r = sim.update('u101', { 'ich2/users/101/themeColors': '#1f8a48,#0b2416' }, now); ok(r.ok, 'owners wear Evergreen without Nitro', r.why); }
/* ---------- extra password ---------- */
{ const s5 = makeSim(RULES, seed()); const H = c => crypto.createHash('sha256').update('101:' + c).digest('hex'); const tok = { auth_time: 5000 };
  ok(s5.update('u101', { 'sec/pin2/101': H('123456'), 'sec/pin2On/101': true, 'sec/pin2ok/u101/5000': H('123456') }, T0, { token: tok }).ok, 'turn the extra password on');
  ok(!s5.read('u101', 'sec/pin2/101') && !s5.read('u103', 'sec/pin2/101'), 'nobody can read the stored code (not even owners)');
  const t2 = { auth_time: 9000 }; const msg = { ['rate/101/' + (T0 - 300)]: T0 - 300, 'lastSend/101': { '.sv': 'timestamp' }, 'messages/global/-Mp': { senderId: 101, at: T0 - 300, text: 'hi there friends' } };
  ok(!s5.update('u101', msg, T0, { token: t2 }).ok, 'a new sign-in can’t chat before the code');
  ok(!s5.update('u101', { 'sec/pin2ok/u101/9000': H('123456') }, T0 + 10, { token: t2 }).ok, 'a guess needs a try first');
  ok(s5.update('u101', { 'sec/pin2try/u101': { at: T0 + 20, h: T0 + 20, n: 1 } }, T0 + 20, { token: t2 }).ok, 'take a try');
  ok(!s5.update('u101', { 'sec/pin2ok/u101/9000': H('000000') }, T0 + 30, { token: t2 }).ok, 'wrong code refused');
  ok(!s5.update('u101', { 'sec/pin2try/u101': { at: T0 + 1000, h: T0 + 20, n: 2 } }, T0 + 1000, { token: t2 }).ok, 'tries are 4 s apart');
  ok(!s5.update('u101', { 'sec/pin2try/u101': null }, T0 + 1000, { token: t2 }).ok, 'tries can’t be reset');
  ok(s5.update('u101', { 'sec/pin2try/u101': { at: T0 + 5000, h: T0 + 20, n: 2 } }, T0 + 5000, { token: t2 }).ok && s5.update('u101', { 'sec/pin2ok/u101/9000': H('123456') }, T0 + 5500, { token: t2 }).ok, 'right code within 2 s of a try');
  ok(s5.update('u101', msg, T0 + 6000, { token: t2 }).ok, 'then chat works');
  let n = 2, t = T0 + 5000, okTries = 0; for (let i = 0; i < 15; i++) { t += 4001; if (s5.update('u101', { 'sec/pin2try/u101': { at: t, h: T0 + 20, n: n + 1 } }, t, { token: t2 }).ok) { n++; okTries++ } }
  ok(okTries === 10, 'at most 12 tries an hour (' + okTries + ' more allowed)');
  ok(s5.update('u3000', { 'sec/pin2/101': null, 'sec/pin2On/101': null }, T0).ok, '3000 can reset it');
  ok(makeSim(RULES, Object.assign(seed(), { sec: { cfg: { needPin: false }, ev: { dv: DV0() }, pin2On: { 101: true }, pin2: { 101: 'x'.repeat(64) } } })).update('u101', msg, T0, { token: t2 }).ok, 'Emergency off skips it'); }

/* ---------- v1.14.7: #suggestions, 1 message every 6 hours (same rule as #promote-your-server) ---------- */
{ const s6 = makeSim(RULES, seed()); const H6 = 6 * 3600e3;
  const post = (id, chan, at, slow) => { const k = '-S' + crypto.randomBytes(6).toString('hex'), up = { ['rate/' + id + '/' + (at - 300)]: at - 300, ['lastSend/' + id]: { '.sv': 'timestamp' }, ['messages/' + chan + '/' + k]: { senderId: id, at: at - 300, text: 'add a dark mode toggle to settings' } };
    if (slow !== false) up['ich2/slow/' + chan + '/' + (slow || id)] = { '.sv': 'timestamp' }; return s6.update('u' + id, up, at).ok };
  ok(!post(101, 'suggestions', T0, false), '#suggestions: a post without the slowmode timer is refused');
  ok(post(101, 'suggestions', T0), '#suggestions: first post (timer stamped in the same write) goes through');
  ok(s6.read('u102', 'messages/suggestions', T0 + 1) === true && s6.read('nobody', 'messages/suggestions', T0 + 1) === false, '#suggestions: everyone signed in can read it (and only them)');
  ok(!post(101, 'suggestions', T0 + 3600e3), '#suggestions: a second post 1 hour later is refused');
  ok(!post(101, 'suggestions', T0 + H6 - 60e3), '#suggestions: still refused a minute before 6 hours');
  ok(!s6.update('u101', { 'ich2/slow/suggestions/101': null }, T0 + 7200e3).ok, '#suggestions: the timer can’t be cleared');
  ok(!s6.update('u102', { 'ich2/slow/suggestions/101': { '.sv': 'timestamp' } }, T0 + 7200e3).ok, '#suggestions: nobody can touch someone else’s timer');
  ok(post(101, 'promote', T0 + 7200e3), '#suggestions and #promote-your-server have separate timers');
  ok(!post(101, 'suggestions', T0 + 7200e3 + 1000, false) && !post(101, 'suggestions', T0 + 7200e3 + 2000, 'promote'), '#suggestions can’t borrow the #promote-your-server timer');
  ok(post(101, 'suggestions', T0 + H6 + 1000), '#suggestions: allowed again after 6 hours');
  ok(post(102, 'suggestions', T0 + 3000), '#suggestions: each person has their own timer');
  ok(post(103, 'suggestions', T0 + 4000) && post(103, 'suggestions', T0 + 5000, false), '#suggestions: owners aren’t slowed down'); }

/* ---------- v1.15: uploaded files (ich2/files) and Nitro animated avatars (avatars/<id>/g) ---------- */
{ const s7 = makeSim(RULES, Object.assign(seed(), { mvp: { 102: 1 }, banned: { 104: true }, uidToId: Object.assign(seed().uidToId, { u104: 104 }), idToUid: Object.assign(seed().idToUid, { 104: 'u104' }) }));
  const FID = 'AbCdEfGhIjKlMnOpQrSt', B64 = 'QUJD'.repeat(10);
  const meta = (by, o) => Object.assign({ by, name: 'clip.mp4', size: 900000, type: 'video/mp4', n: 2, at: { '.sv': 'timestamp' } }, o || {});
  const up = (uid, fid, m, chunks, at) => { const u = {}; if (m) u['ich2/files/' + fid + '/m'] = m; (chunks || []).forEach(([i, v]) => u['ich2/files/' + fid + '/c/' + i] = v); return s7.update(uid, u, at || T0).ok };
  ok(up('u101', FID, meta(101), [[0, B64]]), 'files: details + first piece in one write');
  ok(up('u101', FID, null, [[1, B64]], T0 + 60e3), 'files: the next piece a minute later');
  ok(!up('u101', FID, null, [[1, B64 + 'x']], T0 + 61e3), 'files: a piece can’t be overwritten');
  ok(!up('u101', FID, meta(101, { name: 'other.mp4' }), [], T0 + 62e3), 'files: the details can’t be changed');
  ok(!up('u102', FID, null, [[2, B64]], T0 + 63e3), 'files: someone else can’t add pieces to your file');
  ok(!up('u101', FID, null, [[3, B64]], T0 + 4 * 3600e3), 'files: no pieces more than 3 hours after the upload started');
  ok(!up('u101', 'Zz9Zz9Zz9Zz9Zz9Zz9Zz', meta(102), [[0, B64]]), 'files: can’t upload in someone else’s name');
  ok(!up('u101', 'Yy8Yy8Yy8Yy8Yy8Yy8Yy', meta(101, { size: 52428801, n: 100 }), [[0, B64]]), 'files: over 50 MB is refused');
  ok(!up('u101', 'Xx7Xx7Xx7Xx7Xx7Xx7Xx', meta(101, { size: 5000000, n: 2 }), [[0, B64]]), 'files: the piece count must cover the size');
  ok(!up('u101', 'Ww6Ww6Ww6Ww6Ww6Ww6Ww', meta(101, { at: T0 - 9e6 }), [[0, B64]]), 'files: the upload time must be the database’s time');
  ok(!up('u101', 'Vv5Vv5Vv5Vv5Vv5Vv5Vv', meta(101, { evil: 1 }), [[0, B64]]), 'files: no extra fields');
  ok(!up('u101', 'Uu4Uu4Uu4Uu4Uu4Uu4Uu', meta(101), [['abc', B64]]), 'files: piece numbers only');
  ok(!up('u101', 'Tt3Tt3Tt3Tt3Tt3Tt3Tt', meta(101), [[0, 'A'.repeat(700001)]]), 'files: pieces are 700,000 characters at most');
  ok(!up('u101', 'bad/id', meta(101), [[0, B64]]) && !up('u101', 'short', meta(101), [[0, B64]]), 'files: ids must be 16-32 safe characters');
  ok(!up('u104', 'Ss2Ss2Ss2Ss2Ss2Ss2Ss', meta(104), [[0, B64]]), 'files: banned accounts can’t upload');
  ok(up('u101', 'Rr1Rr1Rr1Rr1Rr1Rr1Rr', meta(101, { p: 'data:image/jpeg;base64,' + B64 }), [[0, B64]]), 'files: a video can carry a JPEG still');
  ok(!up('u101', 'Qq0Qq0Qq0Qq0Qq0Qq0Qq', meta(101, { p: 'data:image/png;base64,' + B64 }), [[0, B64]]), 'files: the still must be a JPEG');
  ok(s7.read('u102', 'ich2/files/' + FID, T0 + 1) === true && s7.read('nobody', 'ich2/files/' + FID, T0 + 1) === false, 'files: anyone signed in can open a file by its id (and nobody else)');
  ok(s7.read('u102', 'ich2/files', T0 + 1) === false, 'files: the folder can’t be listed');
  ok(!s7.update('u102', { ['ich2/files/' + FID]: null }, T0 + 2).ok, 'files: someone else can’t delete your file');
  ok(s7.update('u103', { ['ich2/files/Rr1Rr1Rr1Rr1Rr1Rr1Rr']: null }, T0 + 2).ok, 'files: a site owner can delete any file');
  ok(s7.update('u101', { ['ich2/files/' + FID]: null }, T0 + 3).ok, 'files: the uploader can delete their file');
  /* a message pointing at a stored file */
  let mt = T0; const msg = (url, kind) => { mt += 5000; const rr = s7.update('u101', { ['rate/101/' + (mt - 300)]: mt - 300, 'lastSend/101': { '.sv': 'timestamp' }, ['messages/global/-Mf' + mt]: { senderId: 101, at: mt - 300, files: { 0: { url, name: 'song.mp3', size: 1234, kind, preview: 'd:14.0,t:audio/mpeg,s:c' } } } }, mt); return rr.ok };
  ok(msg('ich2f:' + FID, 'audio'), 'files: a message can carry a stored file (audio)');
  ok(msg('ich2f:' + FID, 'gif') && msg('ich2f:' + FID, 'video') && msg('ich2f:' + FID, 'file'), 'files: ...and GIFs, videos and other files');
  ok(!msg('ich2f:../../x', 'file') && !msg('https://evil.example/x.exe', 'file'), 'files: a message can’t point anywhere else');
  ok(msg('https://media.giphy.com/media/abc/giphy.gif', 'gif'), 'files: GIPHY GIFs still work');
  /* animated avatars */
  const G = 'data:image/gif;base64,R0lGODlh' + 'A'.repeat(100);
  ok(!s7.update('u101', { 'avatars/101/g': G }, T0).ok, 'avatar GIF: refused without Nitro');
  ok(s7.update('u102', { 'avatars/102/g': G }, T0).ok, 'avatar GIF: allowed with Nitro');
  ok(s7.update('u103', { 'avatars/103/g': G }, T0).ok, 'avatar GIF: allowed for owners');
  ok(!s7.update('u102', { 'avatars/102/g': 'data:image/png;base64,AAAA' }, T0).ok, 'avatar GIF: only GIFs');
  ok(!s7.update('u102', { 'avatars/102/g': 'data:image/gif;base64,' + 'A'.repeat(2900001) }, T0).ok, 'avatar GIF: 2.9 MB of text at most');
  ok(s7.update('u101', { 'avatars/101/g': '' }, T0).ok, 'avatar GIF: anyone can clear theirs');
  { const s8 = makeSim(RULES, Object.assign(seed(), { ich2: Object.assign(seed().ich2, { nitroTrial: { 101: T0 + 86400e3 } }) })); ok(s8.update('u101', { 'avatars/101/g': G }, T0).ok, 'avatar GIF: allowed during a Nitro trial'); ok(!s8.update('u101', { 'avatars/101/g': G + 'B' }, T0 + 2 * 86400e3).ok, 'avatar GIF: refused once the trial ends'); } }

/* ---------- v1.15.2: reactions stamped with the time ---------- */
{ const s9 = makeSim(RULES, seed()); const at = T0 + 5000;
  s9.update('u101', { ['rate/101/' + (at - 300)]: at - 300, 'lastSend/101': { '.sv': 'timestamp' }, 'messages/global/-Mrx1': { senderId: 101, at: at - 300, text: 'react to this' } }, at);
  ok(s9.update('u102', { 'reactions/global/-Mrx1/fire/102': { '.sv': 'timestamp' } }, at + 1000).ok, 'reactions: can be stamped with the database time');
  ok(s9.update('u103', { 'reactions/global/-Mrx1/fire/103': true }, at + 2000).ok, 'reactions: `true` (older builds) still works');
  ok(!s9.update('u101', { 'reactions/global/-Mrx1/fire/101': at - 9e6 }, at + 3000).ok, 'reactions: a made-up time is refused');
  ok(!s9.update('u101', { 'reactions/global/-Mrx1/fire/102': { '.sv': 'timestamp' } }, at + 4000).ok, 'reactions: nobody can react as someone else'); }

/* ---------- v1.15.2: suspended / ICH-banned people can't mark themselves online ---------- */
{ const s10 = makeSim(RULES, Object.assign(seed(), { banned: { 102: true }, ich2: Object.assign(seed().ich2, { bans: { ich: { 101: { at: T0, by: '103', reason: 'x' } } } }) }));
  ok(!s10.update('u101', { 'sec/pres/101/a1': T0 }, T0).ok, 'presence: someone banned from ICH can’t mark themselves online');
  ok(!s10.update('u102', { 'sec/pres/102/a1': T0 }, T0).ok, 'presence: a suspended account can’t either');
  ok(s10.update('u103', { 'sec/pres/103/a1': T0 }, T0).ok, 'presence: everyone else can');
  ok(s10.update('u103', { 'ich2/bans/ich/101': null }, T0 + 1).ok && s10.update('u101', { 'sec/pres/101/a1': T0 + 2 }, T0 + 2).ok, 'presence: once unbanned, online again'); }


/* ---------- v1.16: anti ban evasion (browser locks, ICH only) + account age + raid lockdown ---------- */
{ const KA = DK('a'), KB = DK('b'), KN = 'N'.repeat(22), KX = 'X'.repeat(22);
  const base = seed(); Object.assign(base.uidToId, { u104: 104, u105: 105, u201: 201, u202: 202 }); Object.assign(base.idToUid, { 104: 'u104', 105: 'u105', 201: 'u201', 202: 'u202' });
  Object.assign(base.users, { 104: { username: 'adam' }, 105: { username: 'mo' }, 201: { username: 'newbie' }, 202: { username: 'fresh' } });
  base.admin = { 104: 1 }; base.mods = { 105: 1 };
  base.sec.ev.dv[104] = { d: DK('d'), at: T0 - 1 }; base.sec.ev.dv[105] = { d: DK('e'), at: T0 - 1 };
  base.sec.ev.ud = { 101: { [KA]: T0 - 5 }, 102: { [KB]: T0 - 5 } }; base.sec.ev.dl = { [KA]: { 101: T0 - 5 }, [KB]: { 102: T0 - 5 } };
  base.dmMembers = { dm_101_102: { 101: true, 102: true } }; base.channelServer = { csrv_x: 'srvx' }; base.roomMembers = { csrv_x: { 101: true, 102: true } };
  base.servers = { srvx: { name: 'Other', ownerId: 101, createdAt: T0 } }; base.serverMembers = { srvx: { 101: { at: T0 }, 102: { at: T0 } } };
  const ev = makeSim(RULES, base); let t = T0 + 10000;
  const post = (id, chan, at) => { at = at || (t += 5000); const key = '-M' + crypto.randomBytes(6).toString('hex'); return ev.update('u' + id, { ['rate/' + id + '/' + (at - 300)]: at - 300, ['lastSend/' + id]: { '.sv': 'timestamp' }, ['messages/' + chan + '/' + key]: { senderId: id, at: at - 300, text: 'hello there friends' } }, at).ok };
  /* recording which browser an account uses */
  ok(ev.update('u101', { 'sec/ev/dv/101': { d: KA, at: { '.sv': 'timestamp' } }, ['sec/ev/ud/101/' + KA]: { '.sv': 'timestamp' }, ['sec/ev/dl/' + KA + '/101']: { '.sv': 'timestamp' } }, t).ok, 'evasion: an account records its browser key (stamped by the database)');
  ok(!ev.update('u101', { 'sec/ev/dv/102': { d: KA, at: { '.sv': 'timestamp' } } }, t).ok, 'evasion: …only its own');
  ok(!ev.update('u101', { 'sec/ev/dv/101': { d: 'short', at: { '.sv': 'timestamp' } } }, t).ok && !ev.update('u101', { 'sec/ev/dv/101': { d: KA, at: 5 } }, t).ok, 'evasion: bad keys and made-up times are refused');
  ok(!ev.update('u102', { ['sec/ev/dl/' + KA + '/101']: { '.sv': 'timestamp' } }, t + 7).ok, 'evasion: nobody can link someone else to a browser');
  ok(!ev.read('u101', 'sec/ev/dl', t) && !ev.read('u102', 'sec/ev/ud', t) && ev.read('u105', 'sec/ev/dl', t) && ev.read('u103', 'sec/ev/ud', t), 'evasion: only ICH staff can see which accounts share a browser');
  /* bob (102) uses alice's browser too */
  ok(ev.update('u102', { 'sec/ev/dv/102': { d: KA, at: { '.sv': 'timestamp' } }, ['sec/ev/ud/102/' + KA]: { '.sv': 'timestamp' }, ['sec/ev/dl/' + KA + '/102']: { '.sv': 'timestamp' } }, t += 1000).ok, 'evasion: a second account on the same browser');
  ok(post(102, 'global'), 'evasion: chat works before anything is locked');
  /* who may lock */
  ok(!ev.update('u102', { ['sec/ev/dk/' + KA]: { u: 101, t: 0, at: { '.sv': 'timestamp' } } }, t).ok, 'lock: a regular member can’t lock someone’s browser');
  ok(!ev.update('u104', { ['sec/ev/dk/' + KX]: { u: 101, t: 0, at: { '.sv': 'timestamp' } } }, t).ok, 'lock: an admin can’t lock a browser the account never used');
  ok(!ev.update('u104', { ['sec/ev/dk/' + DK('e')]: { u: 105, t: 0, at: { '.sv': 'timestamp' } } }, t).ok, 'lock: staff browsers can’t be locked');
  ok(ev.update('u104', { ['sec/ev/dk/' + KA]: { u: 101, t: 0, at: { '.sv': 'timestamp' } } }, t += 1000).ok, 'lock: an admin locks alice’s browser (she was banned)');
  ok(!post(102, 'global'), 'lock: bob, on the same browser, can’t chat in ICH');
  ok(post(102, 'dm_101_102') && post(102, 'csrv_x'), 'lock: …but DMs and other servers still work');
  ok(!ev.update('u102', { 'sec/ev/dv/102': { d: KN, at: { '.sv': 'timestamp' } } }, t += 1000).ok, 'lock: his account can’t switch to a new browser key while the old one is locked');
  ok(post(104, 'global'), 'lock: staff are never locked out');
  ok(ev.read('u102', 'sec/ev/dk/' + KA, t) && !ev.read('u102', 'sec/ev/dk', t), 'lock: anyone can check one browser key, nobody but staff can list them');
  ok(!ev.update('u102', { ['sec/ev/dk/' + KA]: null }, t).ok, 'lock: a member can’t lift it');
  ok(ev.update('u105', { ['sec/ev/dk/' + KA]: null }, t += 1000).ok && post(102, 'global'), 'lock: staff lift it, chat works again');
  /* mods: only as long as the timeout */
  ev.update('u105', { 'muted/101': t + 600000 }, t);
  ok(!ev.update('u105', { ['sec/ev/dk/' + KA]: { u: 101, t: t + 9e6, at: { '.sv': 'timestamp' } } }, t).ok && !ev.update('u105', { ['sec/ev/dk/' + KA]: { u: 101, t: 0, at: { '.sv': 'timestamp' } } }, t).ok, 'lock: a mod can’t lock longer than the timeout');
  ok(ev.update('u105', { ['sec/ev/dk/' + KA]: { u: 101, t: t + 600000, at: { '.sv': 'timestamp' } } }, t).ok, 'lock: a mod locks it for the timeout');
  ok(!post(102, 'global', t + 1000) && post(102, 'global', t + 700000), 'lock: it ends by itself with the timeout');
  ok(ev.update('u102', { ['sec/ev/dk/' + KA]: null }, t + 700001).ok, 'lock: anyone may clear an expired lock');
  t += 800000;
  /* a punished account locking its own browser */
  ok(ev.update('u101', { ['sec/ev/dk/' + KA]: { u: 101, t: 0, at: { '.sv': 'timestamp' } } }, t).ok, 'self lock: an account can lock its own browser');
  ok(!ev.update('u101', { ['sec/ev/dk/' + KA]: { u: 101, t: t + 1000, at: { '.sv': 'timestamp' } } }, t += 10).ok, 'self lock: …but can’t shorten a lock that’s on');
  ok(!ev.update('u101', { ['sec/ev/dk/' + KB]: { u: 102, t: 0, at: { '.sv': 'timestamp' } } }, t).ok, 'self lock: …and can’t lock someone else’s');
  ev.update('u103', { ['sec/ev/dk/' + KA]: null }, t += 10);
  /* a modded page that never sends a browser key */
  ok(!post(201, 'global'), 'evasion: an account with no browser key on file can’t chat in ICH');
  ok(ev.update('u103', { 'sec/ev/c/dev': false }, t).ok && post(201, 'global') && ev.update('u103', { 'sec/ev/c/dev': null }, t).ok, 'evasion: owners can switch the browser check off');
  ok(!ev.update('u104', { 'sec/ev/c/dev': false }, t).ok, 'evasion: …admins can’t');
  /* account age */
  ev.update('u201', { 'sec/ev/dv/201': { d: KN, at: { '.sv': 'timestamp' } } }, t);
  ev.update('u202', { 'sec/ev/dv/202': { d: DK('f'), at: { '.sv': 'timestamp' } } }, t);
  ok(ev.update('u103', { 'sec/ev/c/from': 200 }, t).ok && !ev.update('u101', { 'sec/ev/c/from': 1 }, t).ok, 'age: owners set where “new accounts” start');
  ok(!post(201, 'global'), 'age: a new account that never stamped its creation time can’t chat in ICH');
  ok(post(101, 'global'), 'age: older accounts aren’t affected');
  ok(!ev.update('u201', { 'sec/reg/u201': { at: t - 9e6 } }, t).ok, 'age: the creation time can’t be backdated');
  ok(!ev.update('u201', { 'sec/reg/u201': { at: { '.sv': 'timestamp' }, ok: true, exp: t + 9e9 } }, t).ok, 'age: …or carry a sign-up ticket');
  ok(ev.update('u201', { 'sec/reg/u201': { at: { '.sv': 'timestamp' } } }, t).ok, 'age: stamped by the database');
  ok(!ev.update('u201', { 'sec/reg/u201': { at: { '.sv': 'timestamp' } } }, t + 999).ok, 'age: …once');
  ok(!post(201, 'global', t + 60000), 'age: under 10 minutes old: no ICH chat');
  ok(post(201, 'global', t + 600000 + 5000), 'age: after 10 minutes it can chat');
  ok(ev.update('u103', { 'sec/ev/c/age': 3600000 }, t).ok && !post(201, 'global', t + 1800000) && post(201, 'global', t + 3600000 + 9000), 'age: owners can change the minimum (1 hour)');
  ev.update('u103', { 'sec/ev/c/age': null }, t);
  /* raid lockdown */
  const tr = t + 5 * 3600000;
  ok(!ev.update('u101', { 'sec/cfg/lockUntil': tr + 1800000 }, tr).ok, 'raid: members can’t start a lockdown');
  ok(!ev.update('u105', { 'sec/cfg/lockUntil': tr + 7 * 3600000 }, tr).ok, 'raid: staff can’t lock down for more than 6 hours');
  ok(ev.update('u105', { 'sec/cfg/lockUntil': tr + 1800000 }, tr).ok, 'raid: a mod starts a 30-minute lockdown');
  ok(!post(201, 'global', tr + 1000), 'raid: during a lockdown accounts under 6 hours old can’t chat in ICH');
  ok(post(101, 'global', tr + 2000) && post(105, 'global', tr + 3000), 'raid: older accounts and staff still can');
  ok(post(201, 'global', tr + 1800000 + 5000), 'raid: when the lockdown ends, the normal minimum applies again');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
