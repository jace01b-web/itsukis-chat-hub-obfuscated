/* tests/rules.boost.test.js - v1.18.6 the Christmas boost (Snowflakes x5 from Dec 20 since v1.21.5 (was x10), x15 on Christmas Day; Orbs x5 on Christmas Day, not on the Pass) and the Christmas present,
 * run in tests/rulesim.js.   node tests/rules.boost.test.js */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { makeSim } = require('./rulesim');
const X = require('../api/_xmas_config.js'), E = X.EVENT;
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase', 'rules.json'), 'utf8'));
let pass = 0, fail = 0; const fails = [];
const ok = (c, name, extra) => { if (c) pass++; else { fail++; fails.push(name); console.log('  ✗ ' + name + (extra ? ' :: ' + extra : '')) } };
const DAY = 864e5, dayNum = t => Math.floor((t - 216e5) / DAY), weekNum = t => Math.floor((dayNum(t) + 3) / 7);
const D19 = X.ct(2026, 12, 19, 12, 0), D21 = X.ct(2026, 12, 21, 12, 0), D25 = X.ct(2026, 12, 25, 12, 0), D24 = X.ct(2026, 12, 24, 12, 0);
function table() { const rw = {}; for (let n = 1; n <= E.pass.tiers + E.pass.bonusTiers; n++) { const r = X.rewardOf('f', n); if (r) { const o = { need: X.needFor(n) }; if (r.o) o.o = r.o; if (r.i) o.i = r.i; if (r.fz) o.fz = r.fz; rw['f' + n] = o } }
  for (let d = 1; d <= 25; d++) rw['d' + d] = { at: X.ct(2026, 12, d, 0, 0) };
  rw.f1.need = 0;   /* so tier 1 can be claimed straight away here */
  rw[E.gift.key] = { need: 0, o: E.gift.o, i: E.gift.i }; return rw }
const DK = n => String(n).repeat(22).slice(0, 22);
const seed = () => ({ uidToId: { u101: 101, u3000: 3000 }, idToUid: { 101: 'u101', 3000: 'u3000' }, users: { 101: { username: 'alice', createdAt: D19 - 90 * DAY }, 3000: { username: 'suki' } },
  sec: { cfg: {}, ev: { dv: { 101: { d: DK('a'), at: D19 - 9 * DAY } } } }, ich2: { orbs: { 101: { n: 1000 } } }, xmas: { rw: table() }, messages: { global: {} } });
const ZERO = () => { const z = {}; ['sf', 'sc', 'ca', 'cd', 'cn', 'xw', 'sl', 'ld', 'st', 'fz', 'sq', 'qd', 'qn', 'sw', 'wk', 'wn', 'sm', 'mw', 'sb', 'sbd', 'sbn', 'sd', 'dt', 'ss', 'sg', 'ct', 'ww', 'wb', 'sh', 'ha', 'hd', 'hn'].forEach(k => z[k] = 0); z.cls = ','; z.drs = ','; z.mbs = ','; return z };
const SUMK = ['sc', 'sl', 'sq', 'sw', 'sm', 'sb', 'ss', 'sd', 'sg', 'sh'];
function run(at, fn) { const sim = makeSim(RULES, seed()); const U = () => sim.get('xmas/u/101') || ZERO();
  const put = (u, extra, t) => { u.sf = SUMK.reduce((a, k) => a + (u[k] || 0), 0) + (u.sk || 0); return sim.update('u101', Object.assign({ 'xmas/u/101': u }, extra || {}), t || at) };
  return fn({ sim, U, put }) }
const send = (sim, at, text) => { const key = '-M' + crypto.randomBytes(6).toString('hex'); const r = sim.update('u101', { ['rate/101/' + (at - 300)]: at - 300, ['lastSend/101']: { '.sv': 'timestamp' }, ['messages/global/' + key]: { senderId: 101, at: at - 300, text } }, at); return r.ok ? 'global/' + key : null };

console.log('Christmas boost rules (simulated)');
ok(X.orbBoostAt(D21) === 1 && X.orbBoostAt(D25) === 5 && X.boostAt(D19) === 1 && X.boostAt(D21) === 5 && X.boostAt(D25) === 15 && X.boostAt(E.end + 1) === 1, 'boostAt: 1 / 5 / 15 / 1 (Snowflakes x5 since v1.21.5, was x10)');
for (const [at, m, om] of [[D19, 1, 1], [D21, 5, 1], [D25, 15, 5]]) {
  const tag = ' (x' + m + ', Orbs x' + om + ')';
  run(at, ({ sim, U, put }) => {
    /* chat */
    const ref = send(sim, at, 'merry christmas to everyone here'); ok(!!ref, 'message sent' + tag);
    const c = (amt) => { const u = U(), d = dayNum(at); u.sc += amt; u.ca = at; u.cn = E.chat.perMsg; u.cd = d; u.xw = weekNum(at); u.cm = ref; return put(u) };
    if (m !== 1) ok(!c(E.chat.perMsg).ok, 'chat: the plain +' + E.chat.perMsg + ' is refused' + tag);
    ok(c(E.chat.perMsg * m).ok, 'chat: +' + E.chat.perMsg * m + tag);
    /* login */
    { const u = U(); u.ld = dayNum(at); u.st = 1; u.sl = 10 * m; ok(put(u).ok, 'login: +' + 10 * m + tag) }
    /* quest */
    { const u = U(); u.sq += E.quests.sf * m; u.qn = 1; u.qd = dayNum(at); ok(put(u).ok, 'quest: +' + E.quests.sf * m + tag) }
    /* hourly */
    { const u = U(); u.sh += E.hourly.sf * m; u.hn = 1; u.hd = dayNum(at); u.ha = at; ok(put(u).ok, 'hourly: +' + E.hourly.sf * m + tag) }
    /* claim tier 1: Orbs x m */
    { const u = U(), rw = sim.get('xmas/rw/f1'); u.cls += 'f1,'; u.ck = 'f1'; u.ct = at; u.ol = { at, n: rw.o, k: 'f1' }; const w = sim.get('ich2/orbs/101');
      const r = put(u, { 'ich2/orbs/101': Object.assign({}, w, { n: w.n + rw.o, last: 'xmas' }) }); ok(r.ok, 'claim tier 1: +' + rw.o + ' Orbs' + tag, r.why)
      if (m > 1) { const om0 = om > 1 ? om : m, v = U(); v.cls += 'f1,'; v.ck = 'f1'; v.ct = at; v.ol = { at, n: rw.o * om0, k: 'f1' }; const w2 = sim.get('ich2/orbs/101'); ok(!makeSim(RULES, seed()).update('u101', { 'xmas/u/101': v, 'ich2/orbs/101': Object.assign({}, w2, { n: w2.n + rw.o * om0, last: 'xmas' }) }, at).ok, 'a boosted Pass reward is refused' + tag) } }
    /* daily spin: up to 125 x m */
    { const w = sim.get('ich2/orbs/101'); ok(sim.update('u101', { 'ich2/orbs/101': { n: w.n + 125, spinAt: { '.sv': 'timestamp' }, last: 'spin' } }, at).ok, 'spin: up to +' + 125 + tag);
      if (om < m) ok(!makeSim(RULES, seed()).update('u101', { 'ich2/orbs/101': { n: 1000 + 125 + 1, spinAt: { '.sv': 'timestamp' }, last: 'spin' } }, at).ok, 'spin: not more' + tag) }
    /* the Christmas present */
    { const u = U(), k = E.gift.key, o = E.gift.o * om; u.cls += k + ','; u.ck = k; u.ct = at + 5; u.ol = { at: at + 5, n: o, k }; const w = sim.get('ich2/orbs/101');
      const r = put(u, { 'ich2/orbs/101': Object.assign({}, w, { n: w.n + o, last: 'xmas' }), ['ich2/inventory/101/' + E.gift.i]: { at: at + 5, type: 'deco', ev: 'wf26', src: 'gift' } }, at + 5);
      ok(m === 15 ? r.ok : !r.ok, (m === 15 ? 'Christmas Day: the present opens (+' + o + ' Orbs, Star of Christmas)' : 'the present stays shut before Christmas') + tag, r.why);
      if (m === 15) { const v = U(); v.cls += k + ','; ok(!put(v, null, at + 9).ok, 'the present opens once') } }
  });
}
/* doors (Dec 24) and the wheel's Snowflakes */
run(D24, ({ sim, U, put }) => { const u = U(); u.drs += '24,'; u.dl = '24'; u.dk = 's'; u.dv = 40; u.dt = D24; u.sd = 200;
  ok(put(u).ok, 'Advent door on Dec 24: 40 Snowflakes x5 = 200') });
/* v1.18.6 Winterfest emoji reactions and the public "who owns which" list */
/* v1.22.9: a door's Orbs: x5 on Christmas Day, x1 before */
for (const [at, n, x] of [[D24, 24, 1], [D25, 25, 5]]) for (const mult of [1, 5, 15]) run(at, ({ sim, U, put }) => { const u = U(); u.drs += n + ','; u.dl = String(n); u.dk = 'o'; u.dv = 20; u.dt = at; u.ol = { at, n: 20 * mult, k: 'd' + n };
  ok(put(u, { 'ich2/orbs/101': { n: 1000 + 20 * mult, last: 'xmas' } }).ok === (mult === x), 'door ' + n + ': Orbs x' + mult + (mult === x ? ' pays' : ' is refused')) });
run(D21, ({ sim }) => {
  const ref = send(sim, D21, 'hello there all'), RX = 'reactions/' + ref + '/';
  ok(!sim.update('u101', { 'ich2/wfe/101/wfcane': true }, D21).ok, 'can’t claim to own an emoji you don’t have');
  ok(!sim.update('u101', { [RX + 'wfcane/101']: true }, D21).ok, 'can’t react with a Winterfest emoji you don’t own');
  ok(sim.update('u3000', { 'ich2/inventory/101/em_wfcane': { at: 1, type: 'em' } }, D21).ok, '(3000 gives alice the emoji)');
  ok(sim.update('u101', { 'ich2/wfe/101/wfcane': true }, D21).ok, 'owning it: listed');
  ok(!sim.update('u101', { 'ich2/wfe/102/wfcane': true }, D21).ok, 'can’t list for someone else');
  ok(sim.update('u101', { [RX + 'wfcane/101']: true }, D21).ok, 'react with an emoji you own');
  ok(sim.update('u101', { [RX + '🔥/101']: true }, D21).ok, 'normal reactions unchanged');
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
