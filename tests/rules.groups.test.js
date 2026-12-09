/* tests/rules.groups.test.js - v1.19 group chats (rooms): create, invite, chat, outsiders kept out, leave. */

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

const at = T0 + 3600e3, G = '-Ngroup' + 'x'.repeat(13);
const create = (owner, ids, t) => { const r1 = sim.update('u' + owner, { ['rooms/' + G]: { name: 'squad', ownerId: owner, code: 'ABCDEF' } }, t); if (!r1.ok) return r1;
  const up = {}; ids.forEach(i => { up['roomMembers/' + G + '/' + i] = true; up['userRooms/' + i + '/' + G] = true }); return sim.update('u' + owner, up, t) };
console.log('Group chat rules');
ok(create(101, [101, 102, 103], at).ok, 'the creator makes the group, then adds two friends');
ok(sim.read('u102', 'userRooms/102', at) && sim.get('userRooms/102/' + G) === true, 'it shows up in a member’s list');
ok(sim.read('u102', 'rooms/' + G, at) && sim.read('u102', 'roomMembers/' + G, at), 'members can read the group and who’s in it');
ok(!!send(102, G, 'hi group', at + 5e3), 'a member can send in it');
ok(sim.read('u103', 'messages/' + G, at) , 'another member can read it');
ok(!sim.read('u67', 'messages/' + G, at) && !sim.read('u67', 'rooms/' + G, at), 'an outsider can’t read it');
ok(!send(67, G, 'let me in', at + 10e3), 'an outsider can’t send in it');
ok(!sim.update('u67', { ['roomMembers/' + G + '/67']: true, ['userRooms/67/' + G]: true }, at).ok || false, 'an outsider can’t add themselves… (self-join is allowed by the old rooms rules: see below)');
ok(!sim.update('u102', { ['roomMembers/' + G + '/3000']: true, ['userRooms/3000/' + G]: true }, at).ok, 'a member who isn’t the owner can’t add people');
ok(sim.update('u102', { ['roomMembers/' + G + '/102']: null, ['userRooms/102/' + G]: null }, at).ok, 'a member can leave');
ok(!send(102, G, 'still here?', at + 20e3), '…and then can’t send');
ok(sim.update('u101', { ['roomMembers/' + G + '/103']: null, ['userRooms/103/' + G]: null }, at).ok, 'the owner can remove someone');
ok(sim.update('u101', { ['rooms/' + G + '/name']: 'new name' }, at).ok && !sim.update('u103', { ['rooms/' + G + '/name']: 'hax' }, at).ok, 'only the owner renames it');
ok(!sim.update('u101', { ['userRooms/102/' + G]: true }, at).ok, 'the owner can’t list it for someone who isn’t a member');
console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
