/* tests/rules.vus.test.js - v1.20.6 VUS (VUS Unblocked Hub) is refused in every message, checked against the real firebase/rules.json.
 *   node tests/rules.vus.test.js */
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
const post = (sim, id, key, text, extra) => { const k = '-M' + (++n); return { k, ok: sim.update('u' + id, { ['lastSend/' + id]: { '.sv': 'timestamp' }, ['messages/' + key + '/' + k]: Object.assign({ senderId: id, at: { '.sv': 'timestamp' }, text }, extra || {}) }, T0 + n * 2000).ok } };
console.log('VUS in messages (simulated)');
const sim = makeSim(RULES, seed({ dmMembers: { dm_101_102: { 101: true, 102: true } }, friends: { 101: { 102: true }, 102: { 101: true } } }));
const fine = post(sim, 101, 'global', 'hello there');ok(fine.ok, 'baseline: an ordinary message posts');
['join VUS now', 'vus', 'VUS!!', 'go to vus hub', 'vushub.netlify.app', 'https://vus-unblocked.github.io/', 'www.vus.lol', 'V.U.S hub', 'v u s', 'VU$ hub', 'vusgames', 'look: https://example.com/vus/play']
  .forEach(t => ok(!post(sim, 101, 'global', t).ok, 'refused: “' + t + '”'));
['I was nervous, obviously', 'the virus is gone', 'Novus is a word', 'vs us', 'vusi is a name', 'avus'].forEach(t => ok(post(sim, 101, 'global', t).ok, 'allowed: “' + t + '”'));
ok(!sim.update('u101', { ['messages/global/' + fine.k + '/text']: 'edited to say vus', ['messages/global/' + fine.k + '/editedAt']: T0 + 900000 }, T0 + 900000).ok, 'editing a message to say VUS is refused');
ok(sim.update('u101', { ['messages/global/' + fine.k + '/text']: 'edited normally', ['messages/global/' + fine.k + '/editedAt']: T0 + 900000 }, T0 + 900000).ok, 'an ordinary edit is fine');
ok(!post(sim, 101, 'global', 'replying', { replyTo: { id: fine.k, senderId: 101, preview: 'vus hub' } }).ok, 'a reply preview saying VUS is refused');
ok(post(sim, 101, 'global', 'replying', { replyTo: { id: fine.k, senderId: 101, preview: 'edited normally' } }).ok, 'an ordinary reply is fine');
const dmOk = post(sim, 101, 'dm_101_102', 'hi bob');ok(dmOk.ok, 'baseline: a DM posts');
ok(!post(sim, 101, 'dm_101_102', 'vus hub has games').ok, 'VUS is refused in DMs too');
ok(sim.update('u101', { ['messages/global/' + fine.k]: null }, T0 + 950000).ok, 'deleting still works');

console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
