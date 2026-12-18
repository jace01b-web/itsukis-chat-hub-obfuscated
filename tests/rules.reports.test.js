/* tests/rules.reports.test.js - v1.20.6 reports: anyone can file one per target, only 3000 reads / clears them; 3000 can delete
 *   any server and any message. Checked against the real firebase/rules.json.  node tests/rules.reports.test.js */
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
console.log('Reports (simulated)');
const s = seed({});
s.uidToId.u3000 = 3000; s.idToUid[3000] = 'u3000'; s.users[3000] = { username: 'suki', createdAt: T0 - 90 * DAY };
s.uidToId.u103 = 103; s.idToUid[103] = 'u103'; s.users[103] = { username: 'carol', createdAt: T0 - 90 * DAY };
s.owners = { 103: 1 }; s.banned = { 104: true };
s.uidToId.u104 = 104; s.idToUid[104] = 'u104'; s.users[104] = { username: 'dan', createdAt: T0 - 90 * DAY };
s.servers = { s1: { name: 'Bad Place', ownerId: 102 } }; s.serverDiscovery = { s1: { name: 'Bad Place' } }; s.channelServer = { c1: 's1' };
s.messages = { c1: { '-C1': { senderId: 102, at: T0 - 5000, text: 'mean stuff' } }, dm_101_102: { '-D1': { senderId: 102, at: T0 - 5000, text: 'mean dm' } } };
const sim = makeSim(RULES, s);
const rep = (who, rid, extra) => sim.update('u' + who, { ['reports/' + rid]: Object.assign({ k: 'm', by: who, at: { '.sv': 'timestamp' }, r: 'Harassment: being mean', t: '-C1', c: 'c1', g: 's1', a: '102', x: 'mean stuff' }, extra || {}) }, T0).ok;
ok(rep(101, '101_m_-C1'), 'a member reports a message with a reason');
ok(!rep(101, '101_m_-C1', { r: 'Spam: again' }), 'reporting the same thing twice is refused');
ok(!rep(101, '102_m_-C1'), 'can’t file a report under someone else’s number');
ok(!rep(101, '101_m_-C2', { by: 102 }), 'can’t claim it’s from someone else');
ok(!rep(101, '101_m_-C3', { r: 'x' }), 'a reason is required');
ok(!rep(101, '101_m_-C4', { r: 'y'.repeat(501) }), 'a reason over 500 characters is refused');
ok(!rep(101, '101_m_-C5', { k: 'z' }), 'only messages, servers and people can be reported');
ok(!rep(101, '101_m_-C6', { evil: 1 }), 'no extra fields');
ok(!rep(104, '104_m_-C1'), 'someone banned can’t report');
ok(rep(101, '101_s_s1', { k: 's', t: 's1', c: undefined, x: 'Bad Place' }), 'a member reports a server');
ok(rep(101, '101_u_102', { k: 'u', t: '102', c: undefined, g: undefined, x: undefined }), 'a member reports a person');
ok(!sim.read('u101', 'reports', T0), 'members can’t read reports');
ok(!sim.read('u103', 'reports', T0), 'other owners can’t read them either');
ok(sim.read('u3000', 'reports', T0), '3000 reads them');
ok(!sim.update('u101', { 'reports/101_m_-C1': null }, T0).ok, 'the reporter can’t delete a report');
ok(sim.update('u3000', { 'reports/101_m_-C1': null }, T0).ok, '3000 clears a report');
ok(sim.update('u3000', { 'messages/dm_101_102/-D1': null }, T0).ok, '3000 can delete a message anywhere (a DM too)');
ok(sim.update('u3000', { 'messages/c1/-C1': null }, T0).ok, '3000 can delete a message in someone else’s server');
ok(!sim.update('u101', { 'servers/s1': null, 'serverDiscovery/s1': null }, T0).ok, 'a member can’t delete someone else’s server');
ok(sim.update('u3000', { 'servers/s1': null, 'serverDiscovery/s1': null }, T0).ok, '3000 can delete any server');
console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
