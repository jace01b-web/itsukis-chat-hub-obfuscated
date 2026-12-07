/* tests/rules.ichsend.test.js - v1.18.3 who can post in ICH, checked against the real firebase/rules.json.
 *   node tests/rules.ichsend.test.js */
'use strict';
const fs = require('fs'), path = require('path');
const { makeSim } = require('./rulesim');
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase', 'rules.json'), 'utf8'));
let pass = 0, fail = 0; const fails = [];
const ok = (c, name) => { if (c) pass++; else { fail++; fails.push(name); console.log('  ✗ ' + name) } };
const T0 = Date.UTC(2026, 11, 10, 18, 0, 0), DAY = 864e5;
const DK = c => c.repeat(22);
function seed(extra) {
  const s = {
    uidToId: { u101: 101, u102: 102, u3000: 3000 }, idToUid: { 101: 'u101', 102: 'u102', 3000: 'u3000' },
    users: { 101: { username: 'alice', createdAt: T0 - 90 * DAY }, 102: { username: 'bob', createdAt: T0 - 90 * DAY }, 3000: { username: 'suki' } },
    sec: { cfg: {}, ev: { dv: { 101: { d: DK('a'), at: T0 - 1 }, 102: { d: DK('b'), at: T0 - 1 } } },
      /* left over from the backend era (v1.10-1.12): alice's last session was on network "school1", which got blocked */
      sess: { u101: { h: 'school1', exp: T0 - 30 * DAY, b: 1 } }, ipBlocks: { school1: { until: T0 + 365 * DAY } } },
    messages: { global: {} }, dmMembers: {},
  };
  return Object.assign(s, extra || {});
}
let n = 0;
const post = (sim, id, key, at) => { at = at || T0; const k = '-M' + (++n); return sim.update('u' + id, { ['lastSend/' + id]: { '.sv': 'timestamp' }, ['messages/' + key + '/' + k]: { senderId: id, at: { '.sv': 'timestamp' }, text: 'hello there' } }, at + n * 2000).ok };

console.log('Who can post in ICH (simulated)');
{ const sim = makeSim(RULES, seed());
  ok(post(sim, 101, 'global'), 'an old backend network block no longer stops posting in ICH (no backend sessions)');
  ok(post(sim, 102, 'global'), 'someone else on another network can post');
  ok(post(sim, 101, 'chill'), '…and #chill too'); }
{ const s = seed(); s.sec.cfg.needSession = true; s.sec.sess.u101 = { h: 'school1', exp: T0 + DAY, b: 1 };
  const sim = makeSim(RULES, s);
  ok(!post(sim, 101, 'global'), 'with sessions switched on (a backend running), the network block still applies'); }
{ const s = seed(); s.ich2 = { bans: { ich: { 101: { by: 3000 } } } };
  ok(!post(makeSim(RULES, s), 101, 'global'), 'an ICH ban still stops posting in ICH'); }
{ const s = seed(); s.muted = { 101: T0 + DAY };
  ok(!post(makeSim(RULES, s), 101, 'global'), 'a timeout still stops posting in ICH'); }
{ const s = seed(); s.sec.ev.dk = { [DK('a')]: { u: 102, t: 0, at: T0 - 5 } };
  ok(!post(makeSim(RULES, s), 101, 'global'), 'a locked browser still stops posting in ICH'); }
{ const s = seed(); delete s.sec.ev.dv[101];
  ok(!post(makeSim(RULES, s), 101, 'global'), 'no browser key on file still stops posting in ICH'); }

console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
