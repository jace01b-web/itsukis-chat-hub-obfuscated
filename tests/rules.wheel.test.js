/* tests/rules.wheel.test.js - v1.18 the Christmas Wheel, winter roles and limited-time badges, checked against the real
 * firebase/rules.json in tests/rulesim.js.     node tests/rules.wheel.test.js */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { makeSim } = require('./rulesim');
const X = require('../api/_xmas_config.js'), E = X.EVENT, W = E.wheel;
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase', 'rules.json'), 'utf8'));
let pass = 0, fail = 0; const fails = [];
const ok = (c, name, extra) => { if (c) pass++; else { fail++; fails.push(name + (extra ? ' :: ' + extra : '')); console.log('  ✗ ' + name + (extra ? ' :: ' + extra : '')) } };
const DAY = 864e5, HOUR = 36e5;
const T0 = Date.UTC(2026, 11, 10, 18, 0, 0);   // Thu Dec 10, noon Central (the start of a clock hour)
const DK = n => String(n).repeat(22).slice(0, 22);
function seed() {
  return {
    uidToId: { u101: 101, u102: 102, u103: 103, u3000: 3000 }, idToUid: { 101: 'u101', 102: 'u102', 103: 'u103', 3000: 'u3000' },
    users: { 101: { username: 'alice', createdAt: T0 - 90 * DAY }, 102: { username: 'bob', createdAt: T0 - 90 * DAY }, 103: { username: 'carol', createdAt: T0 - 90 * DAY }, 3000: { username: 'suki' } },
    owners: { 103: 1 }, sec: { cfg: {}, ev: { dv: { 101: { d: DK('a'), at: T0 - 1 }, 102: { d: DK('b'), at: T0 - 1 }, 103: { d: DK('c'), at: T0 - 1 } } } },
    ich2: { orbs: { 101: { n: 100 }, 102: { n: 100 } } }, xmas: { rw: X.wheelTable() }, messages: { global: {} },
  };
}
const NUMS = ['sf', 'sc', 'ca', 'cd', 'cn', 'xw', 'sl', 'ld', 'st', 'fz', 'sq', 'qd', 'qn', 'sw', 'wk', 'wn', 'sm', 'mw', 'sb', 'sbd', 'sbn', 'sd', 'dt', 'ss', 'sg', 'ct', 'ww', 'wb', 'sh', 'ha', 'hd', 'hn'];
const SRC = ['sc', 'sl', 'sq', 'sw', 'sm', 'sb', 'ss', 'sd', 'sg', 'sh', 'sk'];
const ZERO = () => { const z = {}; NUMS.forEach(k => z[k] = 0); z.cls = ','; z.drs = ','; z.mbs = ','; return z };
let sim = makeSim(RULES, seed());
const U = id => sim.get('xmas/u/' + id) || ZERO();
const withSum = u => { u.sf = SRC.reduce((a, k) => a + (u[k] || 0), 0); return u };
const put = (id, u, extra, at) => sim.update('u' + id, Object.assign({ ['xmas/u/' + id]: withSum(u) }, extra || {}), at);
function send(id, chan, text, at) { const key = '-M' + crypto.randomBytes(6).toString('hex');
  const r = sim.update('u' + id, { ['rate/' + id + '/' + (at - 300)]: at - 300, ['lastSend/' + id]: { '.sv': 'timestamp' }, ['messages/' + chan + '/' + key]: { senderId: id, at: at - 300, text } }, at);
  return r.ok ? chan + '/' + key : null }
/* count a message for the wheel, the way the page does */
function count(id, ref, at, tweak) { const u = U(id), m = sim.get('messages/' + ref) || {}, h = X.hourKey(at);
  u.ka = m.at; u.km = ref; u.kn = u.kh === h ? (u.kn || 0) + 1 : 1; u.kh = h; if (tweak) tweak(u); return put(id, u, null, at) }
function spin(id, at) { const u = U(id); u.kt = { '.sv': 'timestamp' }; u.kz = (u.kz || 0) + 1; return put(id, u, null, at) }
/* claim the prize of the last spin (opts.prize overrides what the page says it won) */
function claim(id, at, opts) { opts = opts || {}; const u = U(id), p = opts.prize || X.wheelPrize(u.kt), extra = {};
  u.kc = u.kt;
  const dup = (p.r && sim.get('xmas/role/' + id + '/' + p.r)) || (p.i && sim.get('ich2/inventory/' + id + '/' + p.i));
  const orbs = opts.orbs != null ? opts.orbs : dup ? W.dupOrbs : p.o;
  if (orbs) { u.ol = { at: { '.sv': 'timestamp' }, n: orbs, k: 'w' }; const w = sim.get('ich2/orbs/' + id) || { n: 0 }; extra['ich2/orbs/' + id] = Object.assign({}, w, { n: (w.n || 0) + orbs, last: 'xmas' }) }
  if (p.s && !opts.noSf) u.sk = (u.sk || 0) + (opts.sf || p.s);
  if (!dup && p.r) extra['xmas/role/' + id + '/' + p.r] = true;
  if (!dup && p.i) { extra['ich2/inventory/' + id + '/' + p.i] = { at: at, type: p.i.split('_')[0], ev: 'wf26', src: 'wheel' }; if (p.b) extra['ich2/users/' + id + '/badges/' + p.b] = p.b }
  Object.assign(extra, opts.extra || {});
  return put(id, u, extra, at) }
/* a time in the same clock hour whose (ms % 50) lands on the first slot holding this prize */
function atFor(prizeId, from) { const want = X.WHEEL_SLOTS.indexOf(prizeId); let t = from; while (X.wheelSlot(t) !== want) t++; return t }
/* send + count n messages, 5 s apart, from `at` */
function chatN(id, n, at, chan) { let t = at, okN = 0; for (let i = 0; i < n; i++) { t += 5000; const ref = send(id, chan || 'global', 'wheel message number ' + i, t); if (ref && count(id, ref, t).ok) okN++ } return { t, okN } }

console.log('Christmas Wheel rules (simulated)');
/* ---------- counting messages ---------- */
let t = T0 + 1000;
let ref = send(101, 'global', 'hi', t); ok(!!ref, 'a message goes through');
ok(count(101, ref, t).ok && U(101).kn === 1, 'a message I just sent in ICH counts for the wheel (even a one-word one)');
ok(!count(101, ref, t + 5000).ok, 'the same message can’t count twice');
t += 1500; ref = send(101, 'global', 'again', t); ok(!count(101, ref, t).ok, 'messages closer than ' + (W.gapMs / 1000) + ' s apart don’t both count');
t += 5000; ref = send(102, 'global', 'bob talking', t); ok(!count(101, ref, t).ok, 'someone else’s message doesn’t count');
{ const r2 = send(101, 'global', 'an old one', t - 5 * 60e3 + 400); ok(!count(101, r2, t).ok, 'a message older than 2 minutes doesn’t count') }
t += 5000; ref = send(101, 'global', 'two at once', t); ok(!count(101, ref, t, u => { u.kn += 1 }).ok, 'the count can only go up by one');
ok(!count(101, ref, t, u => { u.kh += 1 }).ok, 'the hour must be the current one');
{ const u = U(101); u.kn = W.need; ok(!put(101, u, null, t).ok, 'the count can’t be set without a message') }
{ const u = U(101); delete u.ka; ok(!put(101, u, null, t).ok, 'the last counted message can’t be deleted (it stops recounting)') }
{ sim.update('u101', { 'dm_101_102/x': 1 }, t); const key = '-Mdm' + crypto.randomBytes(4).toString('hex');
  const r = sim.update('u101', { ['messages/dm_101_102/' + key]: { senderId: 101, at: t - 300, text: 'secret dm' } }, t);
  ok(!r.ok || !count(101, 'dm_101_102/' + key, t).ok, 'DM messages don’t count') }
ok(count(101, ref, t).ok && U(101).kn === 2, 'second counted message: 2');

/* ---------- spinning ---------- */
ok(!spin(101, t + 1000).ok, 'can’t spin with ' + U(101).kn + ' of ' + W.need + ' messages');
{ const r = chatN(101, W.need - 2, t); t = r.t; ok(r.okN === W.need - 2 && U(101).kn === W.need, W.need + ' messages counted this hour') }
let spinAt = atFor('o50', t + 1000);
ok(spin(101, spinAt).ok && U(101).kt === spinAt && U(101).kz === 1, 'spin: the database’s time is the ticket');
ok(!spin(101, spinAt + 60e3).ok, 'only one spin per clock hour');
{ const u = U(101); u.kt = spinAt + 5; ok(!put(101, u, null, spinAt + 5).ok, 'the spin time can’t be picked by the page') }
{ const u = U(101); u.kz += 5; ok(!put(101, u, null, spinAt + 7).ok, 'the spin count can’t be raised without spinning') }

/* ---------- claiming ---------- */
const orbs0 = sim.get('ich2/orbs/101/n');
ok(!claim(101, spinAt + 10, { orbs: 250 }).ok, 'can’t take more Orbs than the slot gives');
ok(!claim(101, spinAt + 10, { prize: { o: 50, s: 120 } }).ok, 'can’t add Snowflakes to an Orbs slot');
ok(!claim(101, spinAt + 10, { prize: { r: 'northstar' } }).ok, 'can’t take a role from an Orbs slot');
ok(claim(101, spinAt + 10).ok && sim.get('ich2/orbs/101/n') === orbs0 + 50, 'claim: +50 Orbs, in the same write');
ok(!claim(101, spinAt + 20).ok, 'can’t claim the same spin twice');
{ const u = U(101); delete u.kc; ok(!put(101, u, null, spinAt + 30).ok, 'the claim marker can’t be deleted') }
{ const u = U(101); u.ol = { at: spinAt + 40, n: 50, k: 'w' }; const w = sim.get('ich2/orbs/101'); ok(!put(101, u, { 'ich2/orbs/101': Object.assign({}, w, { n: w.n + 50, last: 'xmas' }) }, spinAt + 40).ok, 'no wheel Orbs without a new claim') }

/* ---------- next hour: the count starts again ---------- */
t = T0 + HOUR + 1000;
ref = send(101, 'global', 'new hour', t); ok(!count(101, ref, t, u => { u.kn = W.need + 1 }).ok, 'last hour’s count doesn’t carry over');
ok(count(101, ref, t).ok && U(101).kn === 1, 'a new hour starts at 1');
ok(!spin(101, t + 2000).ok, 'no spin until ' + W.need + ' this hour');
{ const r = chatN(101, W.need - 1, t); t = r.t }
/* a spin and its claim can't be one write (the page would just retry until the jackpot) */
{ const at = atFor('o250', t + 1000), u = U(101); u.kt = at; u.kz += 1; u.kc = at; u.ol = { at, n: 250, k: 'w' }; const w = sim.get('ich2/orbs/101');
  ok(!put(101, u, { 'ich2/orbs/101': Object.assign({}, w, { n: w.n + 250, last: 'xmas' }) }, at).ok, 'spin and claim in one write is refused') }
/* Snowflakes */
spinAt = atFor('s60', t + 1000); ok(spin(101, spinAt).ok, 'spin (hour 2)');
{ const sf0 = U(101).sf; ok(!claim(101, spinAt + 5, { sf: 120 }).ok, 'can’t take more Snowflakes than the slot gives');
  ok(claim(101, spinAt + 5).ok && U(101).sk === 60 && U(101).sf === sf0 + 60, 'claim: +60 Snowflakes (they count on the Pass)') }

/* ---------- roles ---------- */
const hourSpin = (prize) => { t = T0 + (++hourN) * HOUR + 1000; const r = chatN(101, W.need, t); t = r.t; const at = atFor(prize, t + 1000); const s = spin(101, at); return { at, ok: s.ok && r.okN === W.need } };
let hourN = 1;
{ ok(!sim.update('u101', { 'xmas/role/101/northstar': true }, t).ok, 'a role can’t be taken without a wheel claim');
  const s = hourSpin('rsnowangel'); ok(s.ok, 'spin (hour 3)');
  ok(!claim(101, s.at + 5, { prize: { r: 'northstar' } }).ok, 'can’t claim a different role than the slot');
  ok(!claim(101, s.at + 5, { extra: { 'xmas/role/102/snowangel': true } }).ok, 'can’t give the role to someone else');
  ok(claim(101, s.at + 5).ok && sim.get('xmas/role/101/snowangel') === true, 'claim: the Snow Angel role');
  ok(sim.read('u102', 'xmas/role', s.at) && !sim.read(null, 'xmas/role', s.at), 'everyone signed in can see winter roles');
  const s2 = hourSpin('rsnowangel'); ok(s2.ok, 'spin (hour 4)');
  const o0 = sim.get('ich2/orbs/101/n');
  ok(!claim(101, s2.at + 5, { orbs: 250 }).ok, 'a duplicate pays ' + W.dupOrbs + ' Orbs, not more');
  ok(claim(101, s2.at + 5).ok && sim.get('ich2/orbs/101/n') === o0 + W.dupOrbs, 'landing on a role you have: +' + W.dupOrbs + ' Orbs instead') }

/* ---------- badges and emoji from the wheel ---------- */
{ const s = hourSpin('blucky'); ok(s.ok, 'spin (hour 5)');
  ok(!claim(101, s.at + 5, { prize: { i: 'bd_wf26bell', b: 'wf26bell' } }).ok, 'can’t swap the badge for another');
  ok(claim(101, s.at + 5).ok && sim.get('ich2/users/101/badges/wf26lucky') === 'wf26lucky' && !!sim.get('ich2/inventory/101/bd_wf26lucky'), 'claim: the Lucky Spinner badge');
  ok(!sim.update('u101', { 'ich2/users/101/badges/wf26elf': 'wf26elf' }, s.at + 9).ok, 'a wheel badge can’t be added without landing on it');
  const s2 = hourSpin('ewheel'); ok(s2.ok, 'spin (hour 6)');
  ok(claim(101, s2.at + 5).ok && !!sim.get('ich2/inventory/101/em_wfwheel'), 'claim: the Prize Wheel emoji');
  const s3 = hourSpin('o25'); const o0 = sim.get('ich2/orbs/101/n');
  ok(!claim(101, s3.at + 5, { orbs: W.dupOrbs }).ok, 'the duplicate payout only applies to things you already have'); ok(claim(101, s3.at + 5).ok && sim.get('ich2/orbs/101/n') === o0 + 25, '+25 Orbs') }

/* ---------- limited-time badges ---------- */
{ const xmasDay = E.dateBadges.wf26day[0] + 3 * HOUR, early = E.dateBadges.wf26day[0] - 3 * HOUR;
  const take = (id, k, at) => sim.update('u' + id, { ['ich2/users/' + id + '/badges/' + k]: k, ['ich2/inventory/' + id + '/bd_' + k]: { at, type: 'bd', ev: 'wf26', src: 'date' } }, at);
  ok(!take(101, 'wf26day', early).ok, 'Christmas Day badge: not before Christmas Day');
  ok(take(101, 'wf26day', xmasDay).ok, 'Christmas Day badge: on Christmas Day');
  ok(!take(101, 'wf26day', xmasDay + 9).ok, '…once');
  ok(!take(101, 'wf26eve', xmasDay).ok, 'Christmas Eve badge: not on Christmas Day');
  ok(!take(102, 'wf26day', xmasDay).ok, 'only people taking part in Winterfest');
  ok(take(101, 'wf27ny', E.dateBadges.wf27ny[0] + 10 * HOUR).ok, 'New Year badge on New Year’s Eve');
  ok(!take(101, 'wf26spin10', xmasDay).ok, 'Wheel Regular: not before 10 spins (' + U(101).kz + ')');
  { const u = U(101); u.kz = 10; ok(!sim.update('u3000', { 'xmas/u/101': u }, xmasDay).ok, 'the spin count only goes up by spinning (even for 3000)') }
  while (U(101).kz < 10 && hourN < 25) { const s = hourSpin('o25'); claim(101, s.at + 5) }
  ok(take(101, 'wf26spin10', xmasDay + 20).ok, 'Wheel Regular after 10 spins');
  ok(!take(101, 'wf26spin40', xmasDay + 30).ok, 'Wheel Master needs 40');
  ok(!sim.update('u101', { 'ich2/inventory/101/bd_wf26gold': { at: xmasDay, type: 'bd' } }, xmasDay + 40).ok, 'other event badges still can’t be taken') }

/* ---------- v1.18.9 #spam: anyone can post, it counts for the wheel, but not for chat Snowflakes ---------- */
{ const keep = sim; sim = makeSim(RULES, seed()); const at = T0 + 50 * HOUR + 1000;
  const r = send(101, 'spam', 'spam spam spam', at); ok(!!r, '#spam: anyone can post');
  ok(!!r && count(101, r, at).ok && U(101).kn === 1, '#spam: a message there counts for the wheel');
  const s = chatN(101, W.need - 1, at, 'spam'); ok(s.okN === W.need - 1 && spin(101, s.t + 1000).ok, '#spam: ' + W.need + ' messages there unlock a spin');
  const chatSf = (chan, t2) => { const ref3 = send(102, chan, 'three real words here', t2), u = U(102), d = Math.floor((t2 - 21600000) / DAY);
    u.sc = (u.sc || 0) + E.chat.perMsg * X.boostAt(t2); u.ca = t2; u.cn = E.chat.perMsg; u.cd = d; u.xw = Math.floor((t2 + 237600000) / 604800000); u.cm = ref3; return put(102, u, null, t2) };
  ok(!chatSf('spam', at + 40e3).ok, '#spam: no chat Snowflakes for it');
  sim = keep }

/* ---------- paused / ended ---------- */
{ hourN = 30; const r = chatN(101, W.need, T0 + 30 * HOUR + 1000); t = r.t;
  ok(sim.update('u103', { 'xmas/cfgo/paused': true }, t).ok, '(an owner pauses earning)');
  ok(!spin(101, t + 1000).ok, 'no spins while earning is paused');
  sim.update('u103', { 'xmas/cfgo/paused': false }, t);
  ok(spin(101, t + 2000).ok, 'spinning works again after resuming') }
{ const s2 = makeSim(RULES, seed()); sim = s2; t = E.end + 3 * HOUR;
  const ref2 = send(101, 'global', 'after the event', t); ok(!ref2 || !count(101, ref2, t).ok, 'nothing counts after the event ends') }

console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
