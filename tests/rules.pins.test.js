/* tests/rules.pins.test.js - v1.20.6 who can pin (messages/<key>/<id>/pin), checked against the real firebase/rules.json.
 *   node tests/rules.pins.test.js */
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
console.log('Pins (simulated)');
const s = seed({ dmMembers: { dm_101_102: { 101: true, 102: true } } });
s.uidToId.u103 = 103; s.idToUid[103] = 'u103'; s.users[103] = { username: 'carol', createdAt: T0 - 90 * DAY };
s.uidToId.u104 = 104; s.idToUid[104] = 'u104'; s.users[104] = { username: 'dan', createdAt: T0 - 90 * DAY };
s.mods = { 103: 1 };
s.servers = { s1: { name: 'Cool', ownerId: 102 } }; s.channelServer = { c1: 's1' };
s.serverMembers = { s1: { 101: { p: { manageMsg: false } }, 102: {}, 104: { p: { manageMsg: true } } } };
s.messages = { global: { '-G1': { senderId: 101, at: T0 - 5000, text: 'hi' } }, dm_101_102: { '-D1': { senderId: 102, at: T0 - 5000, text: 'yo' } }, c1: { '-C1': { senderId: 101, at: T0 - 5000, text: 'hey' } } };
const sim = makeSim(RULES, s);
const pin = (who, key, id, v) => sim.update('u' + who, { ['messages/' + key + '/' + id + '/pin']: v === undefined ? T0 : v }, T0).ok;
ok(pin(101, 'dm_101_102', '-D1'), 'DM: you can pin in your own DM');
ok(pin(102, 'dm_101_102', '-D1', null), 'DM: the other person can unpin');
ok(!pin(103, 'dm_101_102', '-D1'), 'DM: someone outside it can’t');
ok(!pin(101, 'global', '-G1'), 'ICH: a regular member can’t pin');
ok(pin(103, 'global', '-G1'), 'ICH: a mod can');
ok(pin(102, 'c1', '-C1'), 'another server: its owner can');
ok(pin(104, 'c1', '-C1', null), 'another server: someone with Manage Messages can');
ok(!pin(101, 'c1', '-C1'), 'another server: a member without it can’t');
ok(!pin(103, 'dm_101_102', '-D1', 'yes'), 'the value must be a time');
ok(!sim.update('u101', { ['messages/dm_101_102/-D1/pin']: T0 - 864e5 }, T0).ok, 'a time far from now is refused');
ok(!pin(101, 'dm_101_102', '-NOPE'), 'can’t create a message by pinning one that isn’t there');
console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
