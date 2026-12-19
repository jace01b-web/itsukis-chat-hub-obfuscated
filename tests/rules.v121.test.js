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
ok(post(sim, 101, 'polls', P).ok, 'v1.21.2: a member can post a poll in #polls again (anyone can)');
ok(post(sim, 103, 'polls', P).ok, '...and a Supporter');
const ps = post(sim, 102, 'polls', P);ok(ps.ok, 'a mod can post a poll in #polls');
ok(sim.update('u102', { ['polls/polls/' + ps.k + '/q']: pollQ }, at()).ok, '...and attach its poll');
const pm = post(sim, 3000, 'polls', P);ok(pm.ok, '3000 can post a poll in #polls');
ok(sim.update('u101', { ['polls/polls/' + ps.k + '/v/101']: '1' }, at()).ok, 'anyone can vote');
ok(sim.update('u103', { ['polls/polls/' + ps.k + '/v/103']: '0' }, at()).ok, '...Supporters too');
{ /* v1.21.3: the owner (3000) uploads any size; everyone else keeps 50 MB / 100 pieces */
  const t = makeSim(RULES, seed());
  const meta = (id, fid, size) => t.update('u' + id, { ['ich2/files/' + fid + '/m']: { by: id, name: 'big.mp4', size, type: 'video/mp4', n: Math.ceil(size / 524288), at: { '.sv': 'timestamp' } } }, at());
  ok(meta(3000, 'OwnerBigFile00000001', 200 * 1048576).ok, '3000 can store a 200 MB file');
  ok(meta(3000, 'OwnerHugeFile0000002', 4 * 1073741824).ok, '3000 can store a 4 GB file');
  ok(!meta(3000, 'OwnerTooBig000000003', 6 * 1073741824).ok, '...but not over ~5 GB');
  ok(!meta(101, 'MemberBigFile0000001', 200 * 1048576).ok, 'a member can’t store a 200 MB file');
  ok(meta(101, 'MemberOkFile00000001', 40 * 1048576).ok, 'a member can still store 40 MB');
  const tn = makeSim(RULES, seed({ mvp: { 102: true } }));
  const metaN = (id, fid, size) => tn.update('u' + id, { ['ich2/files/' + fid + '/m']: { by: id, name: 'n.mp4', size, type: 'video/mp4', n: Math.ceil(size / 524288), at: { '.sv': 'timestamp' } } }, at());
  ok(metaN(102, 'NitroFile0000000001', 95 * 1048576).ok, 'Nitro can store a 95 MB file');
  ok(!metaN(102, 'NitroFile0000000002', 120 * 1048576).ok, '...but not 120 MB');
  ok(tn.update('u102', { 'ich2/files/NitroFile0000000001/c/150': 'x' }, at()).ok, 'Nitro can write piece 150');
  ok(!metaN(101, 'FreeFile00000000001', 60 * 1048576).ok, 'without Nitro, not 60 MB');
  ok(t.update('u3000', { 'ich2/files/OwnerBigFile00000001/c/350': 'x' }, at()).ok, '3000 can write piece 350');
  ok(!t.update('u101', { 'ich2/files/MemberOkFile00000001/c/150': 'x' }, at()).ok, 'a member can’t write piece 150');
  ok(t.update('u101', { 'ich2/files/MemberOkFile00000001/c/79': 'x' }, at()).ok, 'a member can write piece 79');
  const gif = n => 'data:image/gif;base64,' + 'A'.repeat(n);
  ok(t.update('u3000', { 'avatars/3000/g': gif(6000000) }, at()).ok, '3000 can save a ~6 MB animated avatar');
}
{ /* #staff-polls (key staffpolls): v1.21.3: everyone reads it and votes; only mods and up post polls */
  const t = makeSim(RULES, seed());
  ok(!post(t, 101, 'staffpolls', P).ok, '#staff-polls: a member can’t post');
  ok(!post(t, 103, 'staffpolls', P).ok, '#staff-polls: a Supporter can’t post');
  const sp = post(t, 102, 'staffpolls', P); ok(sp.ok, '#staff-polls: a mod can post a poll');
  ok(t.update('u102', { ['polls/staffpolls/' + sp.k + '/q']: pollQ }, at()).ok, '#staff-polls: ...and attach its answers');
  ok(!post(t, 102, 'staffpolls', 'just chatting').ok, '#staff-polls only takes polls');
  ok(post(t, 3000, 'staffpolls', P).ok, '#staff-polls: 3000 can post');
  ok(t.read('u101', 'messages/staffpolls', at()), '#staff-polls: a member can read the messages (v1.21.3)');
  ok(t.read('u102', 'messages/staffpolls', at()), '#staff-polls: a mod can read them');
  ok(t.read('u101', 'polls/staffpolls', at()), '#staff-polls: a member can read the polls');
  ok(t.read('u102', 'polls/staffpolls', at()), '#staff-polls: a mod can read the polls');
  ok(t.update('u101', { ['polls/staffpolls/' + sp.k + '/v/101']: '0' }, at()).ok, '#staff-polls: a member can vote');
  ok(!t.update('u101', { ['polls/staffpolls/' + sp.k + '/v/102']: '0' }, at()).ok, '#staff-polls: ...but not for someone else');
  ok(!t.read(null, 'messages/staffpolls', at()), '#staff-polls: not readable signed out');
  ok(t.update('u3000', { ['polls/staffpolls/' + sp.k + '/v/3000']: '0' }, at()).ok, '#staff-polls: staff vote');
  ok(t.read('u101', 'messages/polls', at()) && t.read('u101', 'messages/global', at()), 'members still read #polls and #general');
}
{ /* v1.21.2: mods and up can attach a poll in any ICH channel; members only... nowhere in ICH (and not in #polls) */
  const t = makeSim(RULES, seed());
  const g1 = post(t, 102, 'global', P); ok(t.update('u102', { ['polls/global/' + g1.k + '/q']: pollQ }, at()).ok, 'v1.21.2: a mod can attach a poll in #general');
  const g3 = post(t, 3000, 'global', P); ok(t.update('u3000', { ['polls/global/' + g3.k + '/q']: pollQ }, at()).ok, 'v1.21.2: 3000 can attach a poll in #general');
  const gm = post(t, 101, 'global', P); ok(!t.update('u101', { ['polls/global/' + gm.k + '/q']: pollQ }, at()).ok, 'a member still can’t attach a poll in #general');
  ok(!t.update('u102', { ['polls/global/' + gm.k + '/q']: pollQ }, at()).ok, 'a mod can’t attach a poll to someone else’s message');
  ok(t.update('u101', { ['polls/global/' + g1.k + '/v/101']: '1' }, at()).ok, 'members vote on it');
}
{ /* v1.21.2: #reports, 1 message every 6 hours like #suggestions */
  const t = makeSim(RULES, seed());
  const rp = (id, text, stamp, when) => { const k = '-R' + (++n), tt = when || at(); const up = { ['lastSend/' + id]: { '.sv': 'timestamp' }, ['messages/reports/' + k]: { senderId: id, at: { '.sv': 'timestamp' }, text } };
    if (stamp) up['ich2/slow/reports/' + id] = { '.sv': 'timestamp' }; return t.update('u' + id, up, tt).ok };
  ok(!rp(101, 'the site is broken on my phone', false), '#reports: a message without the slowmode stamp is refused');
  const t0 = at();
  ok(rp(101, 'the site is broken on my phone', true, t0), '#reports: a member can post a report');
  ok(!rp(101, 'and another thing', true, t0 + 60e3), '#reports: a second one a minute later is refused');
  ok(!rp(101, 'and another thing', true, t0 + 5.9 * 3600e3), '...and 5.9 hours later');
  ok(rp(101, 'and another thing', true, t0 + 6 * 3600e3 + 5000), '...but fine after 6 hours');
  ok(rp(102, 'bob also reports', true, t0 + 2000), '#reports: the timer is per person');
  ok(rp(3000, 'owner note', false, t0 + 3000), '#reports: 3000 has no slowmode');
  ok(!t.update('u101', { 'ich2/slow/reports/102': { '.sv': 'timestamp' } }, at()).ok, '#reports: you can’t touch someone else’s timer');
  ok(!rp(101, 'join https://itsuki.example/#/invite/abc123', true, t0 + 13 * 3600e3), '#reports: invite links are refused like other ICH channels');
}
{ /* v1.21.2: staff saved as true (not 1) were refused every poll even though the page showed them Create Poll */
  const t = makeSim(RULES, seed({ mods: { 102: true }, admin: { 103: true }, owners: { 101: true }, supporters: {} }));
  ok(post(t, 102, 'staffpolls', P).ok, 'a mod saved as true can post a poll in #staff-polls');
  ok(post(t, 103, 'staffpolls', P).ok, 'an admin saved as true can post a poll in #staff-polls');
  ok(post(t, 101, 'staffpolls', P).ok, 'an owner saved as true can post a poll in #staff-polls');
  const t2 = makeSim(RULES, seed({ mods: { 102: false }, supporters: {} }));
  ok(!post(t2, 102, 'staffpolls', P).ok, 'a role saved as false doesn’t count');
  ok(!post(t, 102, 'polls', 'just chatting').ok, '#polls still only takes polls, even from staff');
}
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
