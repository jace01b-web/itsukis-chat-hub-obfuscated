/* tests/rules.v121.test.js - v1.21 rules, checked against the real firebase/rules.json:
 *   invite links only in #promote-your-server (ICH), polls only in #polls and only from staff / Supporters, #memes,
 *   the Nitro trial banner, tier 100 claims (regex), channel slowmode / polls overrides, welcome message, accent colour,
 *   server stickers, login streak, the Sakura Blossom bundle.
 *   node tests/rules.v121.test.js */
'use strict';
const fs = require('fs'), path = require('path');
const { makeSim } = require('./rulesim');
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase', 'rules.json'), 'utf8'));
let pass = 0, fail = 0; const fails = [];
const ok = (c, name) => { if (c) pass++; else { fail++; fails.push(name); console.log('  ✗ ' + name) } };
const T0 = Date.UTC(2026, 11, 18, 18, 0, 0), DAY = 864e5;
const DK = c => c.repeat(22);
function seed(extra) {
  const s = {
    uidToId: { u101: 101, u102: 102, u103: 103, u3000: 3000 }, idToUid: { 101: 'u101', 102: 'u102', 103: 'u103', 3000: 'u3000' },
    users: { 101: { username: 'alice', createdAt: T0 - 90 * DAY }, 102: { username: 'bob', createdAt: T0 - 90 * DAY }, 103: { username: 'cara', createdAt: T0 - 90 * DAY }, 3000: { username: 'suki' } },
    sec: { cfg: {}, ev: { dv: { 101: { d: DK('a'), at: T0 - 1 }, 102: { d: DK('b'), at: T0 - 1 }, 103: { d: DK('c'), at: T0 - 1 } } } },
    messages: { global: {} }, dmMembers: { dm_101_102: { 101: true, 102: true } },
    supporters: { 103: { at: T0 - DAY } }, mods: { 102: 1 },
    servers: { s1: { name: 'Club', ownerId: 101, createdAt: T0 - DAY } }, serverMembers: { s1: { 101: { at: 1 }, 102: { at: 1 } } },
    serverChannels: { s1: { c1: { name: 'general', key: 'k_s1c1', type: 'text', pos: 0 } } }, channelServer: { k_s1c1: 's1' }, roomMembers: { k_s1c1: { 101: true, 102: true } },
  };
  return Object.assign(s, extra || {});
}
let n = 0;
const at = () => T0 + (++n) * 3000;
const post = (sim, id, key, text, extra) => { const k = '-N' + (++n), t = at(); const p = { ['lastSend/' + id]: { '.sv': 'timestamp' }, ['messages/' + key + '/' + k]: Object.assign({ senderId: id, at: { '.sv': 'timestamp' }, text }, extra || {}) };
  if (key === 'promote') p['ich2/slow/promote/' + id] = { '.sv': 'timestamp' };
  const r = sim.update('u' + id, p, t); return { k, ok: r.ok, why: r.why } };
const sim = makeSim(RULES, seed());

console.log('invite links in ICH');
ok(post(sim, 101, 'global', 'hello').ok, 'baseline: an ordinary message posts in #general');
ok(!post(sim, 101, 'global', 'join https://itsuki.example/#/invite/abc123').ok, 'an ICH invite link is refused in #general');
ok(!post(sim, 101, 'memes', 'come https://discord.gg/xyz').ok, 'a discord.gg link is refused in #memes');
ok(post(sim, 101, 'memes', 'funny meme lol').ok, '#memes takes ordinary messages');
ok(post(sim, 101, 'promote', 'my server https://itsuki.example/#/invite/abc123').ok, 'an invite link is fine in #promote-your-server');
ok(post(sim, 101, 'dm_101_102', 'join https://itsuki.example/#/invite/abc123').ok, 'an invite link is fine in a DM');
ok(post(sim, 101, 'k_s1c1', 'join https://itsuki.example/#/invite/abc123').ok, 'an invite link is fine in a custom server');
const e = post(sim, 101, 'global', 'edit me');
ok(!sim.update('u101', { ['messages/global/' + e.k + '/text']: 'now #/invite/abc123', ['messages/global/' + e.k + '/editedAt']: T0 + 900000 }, T0 + 900000).ok, 'editing an invite link into an ICH message is refused');

console.log('polls');
const P = '\u{1F4CA} **Pizza or tacos?**\n1. Pizza\n2. Tacos';
const pollQ = { text: 'Pizza or tacos?', opts: { 0: 'Pizza', 1: 'Tacos' }, at: T0 };
ok(!post(sim, 101, 'polls', P).ok, 'a member without Supporter can’t post a poll in #polls');
const ps = post(sim, 103, 'polls', P);ok(ps.ok, 'a Supporter can post a poll in #polls');
ok(sim.update('u103', { ['polls/polls/' + ps.k + '/q']: pollQ }, at()).ok, '...and attach its poll');
const pm = post(sim, 102, 'polls', P);ok(pm.ok, 'a mod can post a poll in #polls');
ok(sim.update('u101', { ['polls/polls/' + ps.k + '/v/101']: '1' }, at()).ok, 'anyone can vote');
const g = post(sim, 101, 'global', P);ok(g.ok, '(the poll-looking text itself posts in #general)');
ok(!sim.update('u101', { ['polls/global/' + g.k + '/q']: pollQ }, at()).ok, 'but no poll can be attached outside #polls in ICH');
const cg = post(sim, 101, 'k_s1c1', P);ok(sim.update('u101', { ['polls/k_s1c1/' + cg.k + '/q']: pollQ }, at()).ok, 'custom servers can still have polls anywhere');
const dg = post(sim, 101, 'dm_101_102', P);ok(sim.update('u101', { ['polls/dm_101_102/' + dg.k + '/q']: pollQ }, at()).ok, 'DMs can still have polls');

console.log('Nitro trial banner');
const B = 'data:image/jpeg;base64,AAAA';
ok(!sim.update('u101', { 'avatars/101/b': B }, at()).ok, 'no Nitro, no trial: banner image refused');
const s2 = makeSim(RULES, seed({ ich2: { nitroTrial: { 101: T0 + 2 * DAY } } }));
ok(s2.update('u101', { 'avatars/101/b': B }, T0 + 1000).ok, 'a running 3-day trial allows the banner image');
ok(!s2.update('u101', { 'avatars/101/b': B + 'BBBB' }, T0 + 3 * DAY).ok, 'an expired trial doesn’t');
ok(s2.update('u101', { 'avatars/101/b': '' }, T0 + 3 * DAY).ok, 'clearing the banner after the trial is fine');

console.log('servers and channels');
ok(sim.update('u101', { 'serverChannels/s1/c1/slow': 30 }, at()).ok, 'owner sets a 30 s slowmode');
ok(!sim.update('u101', { 'serverChannels/s1/c1/slow': 99999 }, at()).ok, 'slowmode over 6 hours is refused');
ok(sim.update('u101', { 'serverChannels/s1/c1/ov': { everyone: { deny: { polls: true, files: true, send: true } } } }, at()).ok, 'channel overrides can switch off polls / files / sending');
ok(!sim.update('u101', { 'serverChannels/s1/c1/ov': { everyone: { deny: { polls: 'yes' } } } }, at()).ok, 'override values must be true / false');
ok(!sim.update('u102', { 'serverChannels/s1/c1/slow': 5 }, at()).ok, 'a member without Manage Channels can’t');
ok(sim.update('u101', { 'servers/s1/wmsg': 'Welcome {user}! Read #rules.', 'servers/s1/sys': 'k_s1c1', 'servers/s1/welcome': true, 'servers/s1/acc': '#ff66aa' }, at()).ok, 'owner saves a welcome message, its channel and an accent colour');
ok(!sim.update('u101', { 'servers/s1/acc': 'pink' }, at()).ok, 'accent must be #rrggbb');
ok(!sim.update('u101', { 'servers/s1/wmsg': 'x'.repeat(201) }, at()).ok, 'welcome message max 200');
ok(sim.update('u101', { 'serverEmoji/s1/-Stk0000000000000001': { name: 'wave', img: 'data:image/png;base64,AAAA', st: true, by: 101, at: T0 } }, at()).ok, 'owner adds a server sticker');
ok(!sim.update('u102', { 'serverEmoji/s1/-Stk0000000000000002': { name: 'wave2', img: 'data:image/png;base64,AAAA', st: true, by: 102, at: T0 } }, at()).ok, 'a member without Manage Expressions can’t');

console.log('login streak');
ok(sim.update('u101', { 'ich2/users/101/streak': '4,20805' }, at()).ok, 'saving your own streak');
ok(!sim.update('u101', { 'ich2/users/101/streak': 'lots' }, at()).ok, 'streak must be "days,day"');
ok(!sim.update('u101', { 'ich2/users/102/streak': '4,20805' }, at()).ok, 'not someone else’s');

console.log('Sakura Blossom bundle');
const buy = (s, id, n0, n1, items) => s.update('u' + id, Object.assign({ ['ich2/orbs/' + id]: { n: n1, last: 'bundle_sakura', spinAt: 1 } }, Object.fromEntries(items.map(i => ['ich2/inventory/' + id + '/' + i, { at: T0 }]))), at());
const s3 = makeSim(RULES, seed({ ich2: { orbs: { 101: { n: 5000, spinAt: 1 }, 102: { n: 3000, spinAt: 1 } } } }));
ok(buy(s3, 101, 5000, 1600, ['bundle_sakura', 'deco_sakura', 'fx_petals', 'np_sakura', 'fr_sakura', 'ns_sakura']).ok, 'buying the bundle for 3,400 Orbs gives all five items');
ok(!buy(s3, 102, 3000, 0, ['bundle_sakura', 'fr_sakura']).ok, 'paying less than 3,400 is refused');
const s4 = makeSim(RULES, seed({ ich2: { orbs: { 101: { n: 5000, spinAt: 1 } } } }));
ok(!buy(s4, 101, 5000, 1600, ['bundle_sakura', 'deco_glitch']).ok, 'the bundle can’t carry an item that isn’t in it');

console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(fails.join('\n')); process.exit(1) }
