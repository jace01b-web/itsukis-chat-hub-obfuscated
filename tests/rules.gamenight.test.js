/* tests/rules.gamenight.test.js - v1.19 game night votes: only during Friday's 6-7 PM Central poll. */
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


console.log('Game night rules');
const A = Date.UTC(2026, 11, 12, 0, 0), WK = 7 * 864e5;           // Fri Dec 11 2026 6 PM CST
const CDT = Date.UTC(2027, 5, 18, 23, 0);                         // Fri Jun 18 2027 6 PM CDT
const vote = (id, P, o, t) => sim.update('u' + id, { ['gamenight/' + P + '/' + id]: { w: P, o } }, t);
ok(vote(101, A, 2, A + 15 * 60e3).ok, 'a vote during the poll counts');
ok(vote(101, A, 0, A + 40 * 60e3).ok, 'you can change it while it’s open');
ok(!vote(101, A, 1, A - 60e3).ok, 'not before 6 PM');
ok(!vote(101, A, 1, A + 3600e3).ok, 'not after 7 PM');
ok(vote(102, A + 4 * WK, 1, A + 4 * WK + 60e3).ok, 'a later Friday works');
ok(vote(102, CDT, 1, CDT + 60e3).ok, 'in summer time (CDT) too');
ok(!vote(102, A + 864e5, 1, A + 864e5 + 60e3).ok, 'a made-up poll on a Saturday is refused');
ok(!sim.update('u101', { ['gamenight/' + A + '/102']: { w: A, o: 1 } }, A + 60e3).ok, 'you can’t vote for someone else');
ok(!vote(101, A, 9, A + 60e3).ok, 'only real options');
ok(!sim.update('u101', { ['gamenight/' + A + '/101']: { w: A + WK, o: 1 } }, A + WK + 60e3).ok, 'a vote has to match its poll');
console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
