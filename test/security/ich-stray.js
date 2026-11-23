#!/usr/bin/env node
/* test/security/ich-stray.js - v54.11 regression test for the accidental #general-2 on ICH.
 *
 *     node test/security/ich-stray.js
 *
 * Proves, without a browser or a database:
 *   1. js/discord/model.js and scripts/cleanup_ich_stray_channels.js agree on what ICH's built-in
 *      channels are (the script carries a copy; a drift would make the two disagree on what to
 *      remove).
 *   2. DModel.isIchStray() flags #general-2 and its kind, and NOTHING else: not the built-ins'
 *      own override records, not a legitimately named channel, not any other server's general-2.
 *   3. DModel.channels('ich') no longer lists a stray, even when it is in the live cache - which
 *      is the user-visible bug.
 *   4. createChannel('ich', ...) is still refused, so a new one cannot be made.
 *   5. The cleanup plan deletes only the stray's record, and its mapping/access ONLY when the
 *      mapping points at ICH; it never names a messages/ path.
 *   6. Channel-override layering (v54.11): a role deny beats an @everyone allow.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const pre = require('./preflight.js');

const ROOT = path.resolve(__dirname, '..', '..');
let checks = 0, fails = 0;
const ok = (name, cond, extra) => {
  checks++; if (!cond) fails++;
  console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (cond ? '' : '   <- ' + JSON.stringify(extra)));
};

/* ---- load model.js in a sandbox with just enough stubs for it to define DModel ---- */
const writes = [];
const sandbox = {
  console, Promise, setTimeout, clearTimeout, Date, Math, JSON, Object, Array, String, Number, Error, Set, Map,
  SKEW: 0, rtdb: {},
  ref: () => ({}), R: p => ({ p }), push: () => ({ key: 'newid' }),
  update: async (_r, patch) => { writes.push(patch); }, set: async () => {}, get: async () => ({ val: () => null }),
  onValue: () => () => {}, runTransaction: async () => ({}),
  isOwner: id => Number(id) === 1, isMod: () => false, isAdmin: () => false, isMvp: () => false,
  isShownOwner: id => Number(id) === 1, isStaff: () => false, hasMvpPerks: () => false,
  customRoleList: () => [], hasCustomRole: () => false, OWNERS_CACHE: { 1: 1 },
  DB: { isBanned: () => false, vipInfo: () => null, allUsers: () => [], getUser: () => null },
  toast: () => {}, randomCode: () => 'ABCD'
};
vm.createContext(sandbox);
const src = fs.readFileSync(path.join(ROOT, 'js/discord/model.js'), 'utf8');
vm.runInContext(src + '\n;this.DModel=DModel;this.ICH_CHANNELS=ICH_CHANNELS;', sandbox);
const DModel = sandbox.DModel;
const script = require(path.join(ROOT, 'scripts/cleanup_ich_stray_channels.js'));

console.log('--- 1. one definition of ICH\'s built-in channels');
ok('the script\'s copy matches ICH_CHANNELS in model.js',
  JSON.stringify(sandbox.ICH_CHANNELS.map(c => ({ id: c.id, name: c.name, key: c.key }))) ===
  JSON.stringify(script.BUILTINS),
  { model: sandbox.ICH_CHANNELS.map(c => c.id), script: script.BUILTINS.map(c => c.id) });

console.log('--- 2. what counts as a stray');
const cases = [
  ['general-2 (push id)', 'ich', '-Nx123', { name: 'general-2', key: 'cich_general_ABCD' }, true],
  ['a second "general"', 'ich', '-Nx124', { name: 'general', key: 'cich_general_EFGH' }, true],
  ['vip-lounge-3', 'ich', '-Nx125', { name: 'vip-lounge-3', key: 'cich_vip_IJKL' }, true],
  ['a record pointing at the global history', 'ich', '-Nx126', { name: 'lobby', key: 'global' }, true],
  ['the built-in general\'s own override record', 'ich', 'general', { name: 'general', key: 'global', topic: 'x' }, false],
  ['the built-in vip override record', 'ich', 'vip', { name: 'vip-lounge', key: 'vip' }, false],
  ['a legitimately named extra ICH channel', 'ich', '-Nx127', { name: 'memes', key: 'cich_memes_MNOP' }, false],
  ['"general-chat" is not "general-<number>"', 'ich', '-Nx128', { name: 'general-chat', key: 'cich_gc_QRST' }, false],
  ['general-2 on somebody else\'s server', 'srvA', '-Nx129', { name: 'general-2', key: 'csrvA_g_UVWX' }, false]
];
cases.forEach(([n, sid, cid, v, want]) => {
  ok('model: ' + n + ' -> ' + (want ? 'stray' : 'kept'), DModel.isIchStray(sid, cid, v) === want);
  if (sid === 'ich') ok('script agrees: ' + n, script.isIchStray(cid, v) === want);
});

console.log('--- 3. the channel list');
DModel._state.channels.ich = {
  '-Nx123': { name: 'general-2', key: 'cich_general_ABCD', cat: 'text', type: 'text', pos: 9 },
  '-Nx127': { name: 'memes', key: 'cich_memes_MNOP', cat: 'text', type: 'text', pos: 8 }
};
const names = DModel.channels('ich').map(c => c.name);
ok('#general-2 is not listed on ICH', names.indexOf('general-2') < 0, names);
ok('exactly one #general is listed', names.filter(n => n === 'general').length === 1, names);
ok('every built-in is still listed', sandbox.ICH_CHANNELS.every(c => names.indexOf(c.name) >= 0), names);
ok('an unrelated extra channel is untouched', names.indexOf('memes') >= 0, names);
ok('ichStrayChannels() reports exactly the stray',
  JSON.stringify(DModel.ichStrayChannels().map(r => r.cid)) === '["-Nx123"]', DModel.ichStrayChannels());

console.log('--- 4. it cannot be recreated');
(async () => {
  let refused = false;
  try { await DModel.createChannel('ich', { name: 'general', type: 'text' }); } catch (_) { refused = true; }
  ok('createChannel on ICH is refused', refused);
  ok('and it wrote nothing', writes.length === 0, writes);

  console.log('--- 5. the cleanup plan');
  const rows = script.plan({
    general: { name: 'general', key: 'global', topic: 'override' },
    '-Nx123': { name: 'general-2', key: 'cich_general_ABCD' },
    '-Nx124': { name: 'general', key: 'cich_shared_KEY' },
    '-Nx127': { name: 'memes', key: 'cich_memes_MNOP' }
  }, { cich_general_ABCD: 'ich', cich_shared_KEY: 'srvZ' });
  const paths = rows.flatMap(r => r.paths);
  ok('two strays found', rows.length === 2, rows.map(r => r.cid));
  ok('the general-2 record, mapping and access are removed',
    ['serverChannels/ich/-Nx123', 'channelServer/cich_general_ABCD', 'roomMembers/cich_general_ABCD'].every(p => paths.includes(p)), paths);
  ok('a mapping that points at another server is left alone',
    !paths.includes('channelServer/cich_shared_KEY') && !paths.includes('roomMembers/cich_shared_KEY'), paths);
  ok('the built-in general\'s override record is not touched', !paths.includes('serverChannels/ich/general'), paths);
  ok('the legitimate extra channel is not touched', !paths.some(p => p.indexOf('-Nx127') >= 0), paths);
  ok('no messages/ path is ever deleted', !paths.some(p => p.indexOf('messages/') === 0), paths);

  console.log('--- 6. channel-override layering');
  const R = DModel.resolveOverride;
  ok('role deny beats @everyone allow', R(true, { everyone: { allow: { send: true } }, muted: { deny: { send: true } } }, ['everyone', 'muted'], 'send') === false);
  ok('role allow beats @everyone deny (private channel)', R(false, { everyone: { deny: { view: true } }, staff: { allow: { view: true } } }, ['everyone', 'staff'], 'view') === true);
  ok('between two roles, allow wins (Discord)', R(true, { a: { deny: { send: true } }, b: { allow: { send: true } } }, ['a', 'b'], 'send') === true);
  ok('@everyone deny alone removes the base permission', R(true, { everyone: { deny: { send: true } } }, ['everyone'], 'send') === false);
  ok('no override keeps the base answer', R(true, null, ['everyone'], 'send') === true && R(false, null, [], 'send') === false);

  pre.tally({ discovered: checks, executed: checks, passed: checks - fails, failed: fails, skipped: 0 });
  console.log(fails ? 'RESULT: ' + fails + ' failure(s)' : 'RESULT: the accidental #general-2 cannot come back');
  process.exit(fails ? 1 : 0);
})();
