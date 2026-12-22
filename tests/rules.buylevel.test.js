/* tests/rules.buylevel.test.js - v1.19 buying one tier's worth of Snowflakes for 350 Orbs (counts on the leaderboards). */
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
    ich2: { orbs: { 101: { n: 1000 }, 102: { n: 300 } } }, xmas: { rw: X.wheelTable() }, messages: { global: {} },
  };
}
const NUMS = ['sf', 'sc', 'ca', 'cd', 'cn', 'xw', 'sl', 'ld', 'st', 'fz', 'sq', 'qd', 'qn', 'sw', 'wk', 'wn', 'sm', 'mw', 'sb', 'sbd', 'sbn', 'sd', 'dt', 'ss', 'sg', 'ct', 'ww', 'wb', 'sh', 'ha', 'hd', 'hn'];
const SRC = ['sc', 'sl', 'sq', 'sw', 'sm', 'sb', 'ss', 'sd', 'sg', 'sh', 'sk', 'sp'];
const ZERO = () => { const z = {}; NUMS.forEach(k => z[k] = 0); z.cls = ','; z.drs = ','; z.mbs = ','; return z };
let sim = makeSim(RULES, seed());
const U = id => sim.get('xmas/u/' + id) || ZERO();
const withSum = u => { u.sf = SRC.reduce((a, k) => a + (u[k] || 0), 0); return u };
const put = (id, u, extra, at) => sim.update('u' + id, Object.assign({ ['xmas/u/' + id]: withSum(u) }, extra || {}), at);
function send(id, chan, text, at) { const key = '-M' + crypto.randomBytes(6).toString('hex');
  const r = sim.update('u' + id, { ['rate/' + id + '/' + (at - 300)]: at - 300, ['lastSend/' + id]: { '.sv': 'timestamp' }, ['messages/' + chan + '/' + key]: { senderId: id, at: at - 300, text } }, at);
  return r.ok ? chan + '/' + key : null }

console.log('Buy a level rules');
const at = T0 + 3600e3, P = E.pass.levelOrbs, MAXS = E.pass.last;
const orbs = id => (sim.get('ich2/orbs/' + id) || {}).n;
const buy = (id, sf, take, last, t) => { const u = U(id); u.sp = (u.sp || 0) + sf; withSum(u);
  return sim.update('u' + id, { ['xmas/u/' + id]: u, ['ich2/orbs/' + id]: { n: orbs(id) - take, last: last || 'xmas_lvl' }, ['xmas/lb/' + id]: u.sf }, t || at) };
ok(buy(101, X.tierCost(1), P).ok, 'Alice buys a level: ' + X.tierCost(1) + ' Snowflakes for ' + P + ' Orbs');
ok(orbs(101) === 1000 - P && U(101).sp === X.tierCost(1) && U(101).sf === X.tierCost(1), '…her Orbs went down and her Snowflakes up');
ok(sim.get('xmas/lb/101') === U(101).sf, '…and it counts on the leaderboard');
ok(!buy(101, MAXS + 1, P).ok, 'more than one tier’s worth (' + (MAXS + 1) + ') is refused');
ok(!buy(101, 50, P - 1).ok, 'paying less than ' + P + ' Orbs is refused');
ok(!buy(101, 50, 0).ok, 'Snowflakes without paying are refused');
ok(!buy(101, 50, P, 'xmas_gold').ok, 'it has to be marked as a level purchase');
ok(!buy(102, 50, P).ok, 'Bob, with only 300 Orbs, can’t (the wallet can’t go below 0)');
ok(buy(101, MAXS, P).ok, 'a second level works (' + MAXS + ' Snowflakes)');
{ const u = U(101); u.sp = u.sp + 10; ok(!put(101, u, null, at).ok, 'bought Snowflakes can’t be added without Orbs in the same write') }
ok(!buy(101, 50, P, 'xmas_lvl', E.end + 3 * HOUR).ok, 'after the event: refused');

/* v1.22.7: bought levels never pay Orbs */
{ const row = (tr, k) => { const r = X.rewardOf(tr, k), c = { need: X.needFor(k > X.EXTRA_OFF ? k - X.EXTRA_OFF : k) }; ['o', 'i', 'fz'].forEach(f => { if (r[f]) c[f] = r[f] }); return c };
  const fresh = (sf, sp, gold) => { const s = seed(), rw = X.wheelTable(); ['f', 'g'].forEach(tr => { for (let k = 1; k <= 200; k++) if (X.rewardOf(tr, k)) rw[tr + k] = row(tr, k) });
    s.xmas.rw = rw; const u = ZERO(); u.sq = sf; if (sp != null) u.sp = sp; s.xmas.u = { 101: withSum(u) }; if (gold) s.xmas.gold = { 101: 1 }; sim = makeSim(RULES, s) };
  let tick = 0;   /* each claim is its own moment, like real writes */
  const claim = (k, t0, orbsAmt) => { const t = t0 + (++tick) * 10, u = U(101), r = X.rewardOf(k[0], +k.slice(1)), ex = {}; u.cls += k + ','; u.ck = k; u.ct = t; delete u.ol; if (r.fz) u.fz += 1;
    const o = orbsAmt == null ? (r.o || 0) * X.orbBoostAt(t) : orbsAmt; if (o) { u.ol = { at: t, n: o, k }; ex['ich2/orbs/101'] = { n: orbs(101) + o, last: 'xmas' } }
    if (r.i) ex['ich2/inventory/101/' + r.i] = { at: t, type: X.ITEMS[r.i].type, ev: E.id, src: 'pass' }; return sim.update('u101', Object.assign({ ['xmas/u/101']: withSum(u) }, ex), t) };
  const top = X.needFor(X.MAX_TIER), now2 = Date.UTC(2026, 11, 22, 18), xday = Date.UTC(2026, 11, 25, 18);
  for (const t of [at, now2, xday]) { fresh(0, top, true); let paid = 0, items = 0, bad = [];
    for (const tr of ['f', 'g']) for (let k = 1; k <= 200; k++) { const r = X.rewardOf(tr, k); if (!r) continue; const c = claim(tr + k, t);
      if (r.o) { if (c.ok) paid++ } else if (c.ok || sim.get('ich2/inventory/101/' + r.i)) items++; else bad.push(tr + k + ' ' + c.why) }
    ok(paid === 0 && orbs(101) === 1000, 'every level bought, Gold: no Orb tier pays (' + new Date(t).toISOString().slice(0, 10) + ')', paid + ' paid');
    ok(items > 0 && !bad.length, '\u2026but every item and Streak Freeze can be claimed', bad.slice(0, 3).join(', ')) }
  fresh(0, top, true); ok(!claim('f100', now2, 0).ok, 'a bought Orb tier can\u2019t be marked claimed without Orbs either');
  fresh(X.needFor(10), top - X.needFor(10), true); ok(claim('f10', now2).ok && claim('g7', now2).ok, 'tiers she earned pay Orbs, even with bought levels on top');
  ok(!claim('f17', now2).ok, '\u2026the next Orb tier doesn\u2019t');
  fresh(X.needFor(17) - 1, 500, true); ok(!claim('f17', now2).ok, 'one Snowflake short: refused');
  fresh(X.needFor(17), 500, true); ok(claim('f17', now2).ok, 'earned enough: it opens');
  fresh(top, null, true); ok(claim('f100', now2).ok && claim('g100', now2).ok, 'someone who never bought a level isn\u2019t affected') }
console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
