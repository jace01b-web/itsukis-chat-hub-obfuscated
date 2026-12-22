/* tests/api.xmas.test.js - the Winterfest backend (api/_xmas.js) against an in-memory database and a fake clock.
 *   node tests/api.xmas.test.js            (no network, no Firebase, no packages needed) */
'use strict';
const path = require('path');
const { makeDb, fakeAuth } = require('./fakedb');
const API = path.join(__dirname, '..', 'api');
const X = require(path.join(API, '_xmas_config.js'));
/* v1.20: this tests the old v1.11 backend (api/_xmas.js, unused since v1.13), with the v1.19 amounts it was written for.
   The live amounts (the database rules) are tested in rules.fbonly / rules.boost. */
Object.assign(X.EVENT.chat, { perMsg: 2, dailyCap: 40 }); Object.assign(X.EVENT.quests, { sf: 25, weeklySf: 150 });
Object.assign(X.EVENT.snow, { sf: 1, perDay: 10 }); Object.assign(X.EVENT.hourly, { sf: 15, perDay: 8 });
const L = require(path.join(API, '_lib.js'));
let pass = 0, fail = 0; const fails = [];
const ok = (c, name) => { if (c) pass++; else { fail++; fails.push(name); console.log('  ✗ ' + name) } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');

/* ---------- a fake clock ---------- */
let T = X.ct(2026, 12, 10, 12, 0);
global.fetch = async () => ({ ok: false });   // no GitHub in tests
const realNow = Date.now; Date.now = () => T;
const at = (d, h, m) => X.ct(2026, 12, d, h, m || 0);

/* ---------- the database ---------- */
const PEOPLE = { 3000: 'suki', 101: 'alice', 102: 'bob', 103: 'carol', 104: 'dave', 105: 'eve', 106: 'mutey', 107: 'banny', 108: 'sus', 109: 'frank', 110: 'gina' };
function seed() {
  const init = { users: {}, idToUid: {}, uidToId: {}, owners: { 103: 1 }, mods: { 104: 1 }, sec: { sess: {}, ipUsers: { netS: { 104: T } } }, ich2: { orbs: {}, bans: { ich: { 107: { at: 1 } } } }, banned: { 108: true }, muted: { 106: T + 3600e3 }, messages: {}, blocked: { 110: { 101: true } } };
  for (const [id, name] of Object.entries(PEOPLE)) { init.users[id] = { username: name, createdAt: 1 }; init.idToUid[id] = 'u' + id; init.uidToId['u' + id] = Number(id) }
  Object.assign(init.sec.sess, { u101: { h: 'netA' }, u105: { h: 'netA' }, u102: { h: 'netB' }, u104: { h: 'netS' }, u109: { h: 'netC' }, u110: { h: 'netD' }, u3000: { h: 'netZ' } });
  init.ich2.orbs = { 101: { n: 2000 }, 102: { n: 300 }, 109: { n: 50 } };
  return init;
}
let db = makeDb(seed());
const reset = () => { db = makeDb(seed()); L._inject(db, fakeAuth); XM._t.memo.clear() };
L._inject(db, fakeAuth);
const XM = require(path.join(API, '_xmas.js'));
const handler = require(path.join(API, 'z.js'));

let ipN = 0;
async function call(id, body) {
  const req = { method: 'POST', headers: { authorization: 'Bearer tok:u' + id, 'x-real-ip': '10.0.' + (ipN++ % 200) + '.1' }, body: Object.assign({ o: 'x' }, body) };
  let out = ''; const res = { statusCode: 200, setHeader() {}, end(b) { out = b || '' } };
  await handler(req, res);
  T += 2500;                                              // keep under the per-person rate limits
  return Object.assign({ status: res.statusCode }, out ? JSON.parse(out) : {});
}
const PC = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
let mN = 0;
function addMsg(ch, id, text, when, extra) { let k = '', n = when; for (let i = 0; i < 8; i++) { k = PC.charAt(n % 64) + k; n = Math.floor(n / 64) } k += String(++mN).padStart(12, 'a');
  db.write('messages/' + ch + '/' + k, Object.assign({ senderId: Number(id), at: when, text }, extra || {})); return k }
const st = id => db.read('xmas/u/' + id) || {};
const sf = id => st(id).sf || 0;
const orbs = id => (db.read('ich2/orbs/' + id + '/n') || 0);
const score = async () => { T += 20e3; const r = await XM.score({ force: true, budgetMs: 10000 }); return r };

(async () => {
  console.log('Winterfest backend tests');

  /* ---------- the config ---------- */
  ok(X.ESTIMATE.total() >= X.needFor(50), 'a regular player finishes the free track by Dec 31 (estimate ' + X.ESTIMATE.total() + ' >= ' + X.needFor(50) + ')');
  ok(X.tierCost(1) < X.tierCost(50), 'tiers get more expensive');
  ok(Object.keys(X.ITEMS).every(k => k.includes('_wf')), 'every event item id contains _wf (the rules keep them out of the shop)');
  ok([X.FREE, X.GOLD].every(tb => Object.values(tb).every(r => !r.i || X.ITEMS[r.i])), 'every Pass reward item exists');
  eq([1, 5, 50, 51, X.MAX_TIER, X.MAX_TIER + 1].map(n => !!X.rewardOf('f', n)), [true, true, true, true, true, false], 'free track + bonus tiers 51-' + X.MAX_TIER);
  ok(Object.values(X.GOLD).reduce((a, r) => a + (r.o || 0), 0) >= 1000, 'Gold gives at least 1,000 Orbs back');
  ok(['wfginger', 'wfglobe', 'wfantlers', 'wfwreath', 'wfsleigh'].every(k => Object.values(X.GOLD).some(r => r.i === 'deco_' + k)), 'all 5 Gold decorations are on the Gold track');
  eq(X.rewardOf('f', 50).i, 'deco_wfholly', 'Holly Crown is the free tier-50 reward');
  eq(X.rewardOf('f', 15).fz, 1, 'a Streak Freeze at tier 15');
  eq(new Date(X.EVENT.end).toISOString(), '2027-01-02T05:59:59.000Z', 'ends Jan 1, 11:59 PM Central');
  eq([X.realWords('hi hi hi'), X.realWords('how are you'), X.realWords('ok lol https://a.b xd')], [1, 3, 3], 'real-word counting');

  /* ---------- chat Snowflakes ---------- */
  reset();
  await XM.score({ force: true });                                 // first pass sets the cursors (10 minutes back)
  const t0 = T;
  addMsg('global', 101, 'hello everyone how are you', t0 + 1000);
  addMsg('global', 101, 'this one is too soon after', t0 + 5000);   // < 30 s
  addMsg('global', 101, 'lol', t0 + 40e3);                           // < 3 words
  addMsg('global', 101, 'hello everyone how are you', t0 + 80e3);    // a repeat
  addMsg('global', 101, 'what are we doing today', t0 + 120e3);
  addMsg('chill', 101, 'semi moderated chat is nice', t0 + 160e3);
  T = t0 + 200e3; await score();
  eq(sf(101), 6, 'counts 3 of 6 messages (+2 each): too soon / too short / repeat skipped');
  eq(db.read('xmas/pub/meter/' + X.weekKey(T)), 3, 'counted messages fill the Snowball Meter');
  await XM.score({ force: true }); db.write('xmas/scan/c/global', { at: t0, k: {} });   // rewind a cursor (an overlapping pass)
  await score();
  eq(sf(101), 6, 'a re-read message is never counted twice (per-person cursor)');
  ok(Array.isArray(st(101).ck) && st(101).ck.length === 3, 'counted messages are remembered for takebacks');

  /* the 40-a-day cap */
  let tt = T;
  for (let i = 0; i < 30; i++) addMsg('global', 102, 'message number ' + i + ' for the cap test', tt + i * 31e3);
  T = tt + 31 * 31e3 + 30e3; await score();
  eq(sf(102), 40, 'chat earns at most 40 a day');
  eq(st(102).c.n, 20, '20 counted messages');

  /* timed out / banned / suspended earn nothing */
  tt = T;
  [106, 107, 108].forEach((id, i) => addMsg('global', id, 'trying to earn snowflakes now', tt + i * 1000));
  T = tt + 60e3; await score();
  eq([sf(106), sf(107), sf(108)], [0, 0, 0], 'timed out, banned and suspended accounts earn nothing');

  /* one account per network per day */
  tt = T;
  addMsg('global', 105, 'second account on the same network', tt + 1000);
  T = tt + 60e3; await score();
  eq(sf(105), 0, 'a 2nd account on the same network earns no chat Snowflakes');
  ok(Object.values(db.read('sec/auto/log') || {}).some(e => e.kind === 'xmas' && /2nd account/.test(e.why)), 'alt farming lands in the Security Center auto-mod log');
  db.write('sec/sess/u104', { h: 'netA' }); db.write('sec/ipUsers/netA', { 104: T });   // a mod uses network A too
  XM._t.memo.clear(); tt = T;
  addMsg('global', 105, 'staff networks are exempt from this', tt + 1000);
  T = tt + 60e3; await score();
  eq(sf(105), 2, 'staff networks are exempt');

  /* deleted later -> taken back */
  const keys = Object.keys(db.read('messages/global')).filter(k => db.read('messages/global/' + k).senderId === 101);
  db.write('messages/global/' + keys[0], null);
  T += 120e3; XM._t.memo.clear();
  const r1 = await call(101, { a: 'status' });
  eq(r1.sf, 4 + X.loginSf(1) + r1.quests.filter(q => q.done && !q.noSf).length * 25 + r1.weekly.filter(q => q.done).length * 150, 'a deleted counted message is taken back (6 - 2, + login)');
  ok(st(101).tb === 1, 'takeback recorded');

  /* ---------- status, login streak, quests ---------- */
  eq(r1.quests.length, X.EVENT.quests.perDay, X.EVENT.quests.perDay + ' daily quests');
  ok(r1.weekly.length === X.EVENT.quests.weeklyPerWeek, X.EVENT.quests.weeklyPerWeek + ' weekly challenges');
  ok(r1.tier && typeof r1.tier.tier === 'number', 'tier info');
  eq(r1.streak.n, 1, 'streak starts at 1');
  const q2 = await call(101, { a: 'status' });
  eq(q2.quests.map(q => q.id), r1.quests.map(q => q.id), 'quests can’t be re-rolled');
  reset();
  T = at(10, 9); await XM.onSession('109', T); eq(sf(109), 10, 'day 1 login +10');
  T = at(11, 9); await XM.onSession('109', T); eq(sf(109), 10 + 15, 'day 2 login +15');
  await XM.onSession('109', T + 1000); eq(sf(109), 25, 'only once a day');
  T = at(13, 9); await XM.onSession('109', T); eq(st(109).st.n, 1, 'a missed day resets the streak');
  db.write('xmas/u/109/st/fz', 1); T = at(15, 9); await XM.onSession('109', T); eq([st(109).st.n, st(109).st.fz], [2, 0], 'a Streak Freeze covers one missed day');
  T = at(16, 9); for (let d = 16; d <= 26; d++) { T = at(d, 9); await XM.onSession('109', T) }
  eq(st(109).ev.slice(-1)[0][1], 50, 'streak bonus caps at +40 (50 a day)');

  /* quests from chat */
  reset(); T = at(12, 10);
  await XM.score({ force: true });
  const qs = (await call(102, { a: 'status' })).quests.map(q => q.id);
  db.write('xmas/u/102/q/ids', ['gen10', 'reply', 'gif']);
  tt = T;
  for (let i = 0; i < 10; i++) addMsg('global', 102, 'general chat message ' + i + ' here', tt + i * 31e3, i === 3 ? { replyTo: { id: 'x', senderId: 101 } } : i === 5 ? { files: [{ kind: 'gif', url: 'u' }] } : null);
  T = tt + 400e3; await score();
  const s102 = st(102);
  eq(Object.keys(s102.q.done).sort(), ['gen10', 'gif', 'reply'], 'gen10, reply and gif quests complete from chat');
  ok(s102.ev.some(e => e[2] === 'quest' && e[1] === 25), 'a quest gives +25');
  ok(qs.length === X.EVENT.quests.perDay, 'status picks ' + X.EVENT.quests.perDay);
  /* facts: Daily Spin and a poll vote */
  db.write('xmas/u/102/q/ids', ['spin', 'poll', 'gen10']);
  db.write('xmas/u/102/q/done', { gen10: 1 });
  db.write('polls/polls', { p1: { v: { 102: '0' } } });
  await call(102, { a: 'status' });
  ok(!st(102).q.done.poll, 'an old vote doesn’t finish the poll quest');
  db.write('polls/polls/p2', { v: { 102: '1' } }); db.write('ich2/orbs/102/spinAt', T); XM._t.memo.clear();
  await call(102, { a: 'status' });
  ok(st(102).q.done.poll && st(102).q.done.spin, 'a new poll vote and today’s Daily Spin finish their quests');
  const before = sf(102); await call(102, { a: 'status' }); eq(sf(102), before, 'quests pay once');

  /* ---------- the Pass ---------- */
  reset(); T = at(14, 12);
  await call(3000, { a: 'oGrant', target: '101', sf: 400 });
  const tier = X.tierOf(sf(101)); ok(tier >= 4, 'grant moves tiers (' + tier + ')');
  let c = await call(101, { a: 'claim', track: 'f', tier: 1 });
  eq([c.ok, orbs(101)], [true, 2000 + X.rewardOf('f', 1).o], 'claim tier 1 -> its Orbs');
  c = await call(101, { a: 'claim', track: 'f', tier: 1 }); eq(c.reason, 'claimed', 'can’t claim twice');
  c = await call(101, { a: 'claim', track: 'f', tier: 40 }); eq(c.reason, 'locked', 'can’t claim a tier you haven’t reached');
  c = await call(101, { a: 'claim', track: 'g', tier: 1 }); eq([c.status, c.reason], [403, 'gold'], 'no Gold, no Gold rewards');
  c = await call(101, { a: 'buyGold' }); eq(c.reason, 'notbought', 'buyGold needs the paid write first');
  db.write('xmas/gold/101', T);          /* what the page's rule-checked write (1,500 Orbs) creates */
  db.write('ich2/orbs/101/n', orbs(101) - 1500);
  c = await call(101, { a: 'buyGold' });
  ok(c.ok && c.got.length === Object.keys(X.GOLD).filter(n => +n <= tier).length, 'buying Gold later gives every Gold reward already reached at once (' + (c.got || []).length + ')');
  c = await call(101, { a: 'claimAll' });
  ok(c.ok && c.claimable === 0, 'Claim all takes everything left');
  ok(db.read('ich2/inventory/101/em_wftree') && db.read('ich2/inventory/101/em_wftree').ev === 'wf26', 'items land in ich2/inventory with the Winterfest tag');
  ok(db.read('ich2/users/101/badges/wf26') === 'wf26', 'the Winterfest 2026 badge goes on the profile');
  await call(3000, { a: 'oGrant', target: '102', sf: 300 });
  db.write('mvp/102', T);
  c = await call(102, { a: 'claim', track: 'g', tier: 1 }); ok(c.ok, 'Nitro gets Gold for free');
  /* all 60 tiers */
  await call(3000, { a: 'oGrant', target: '109', sf: 5000 }); await call(3000, { a: 'oGrant', target: '109', sf: 2000 });
  c = await call(109, { a: 'claimAll' });
  ok(db.read('ich2/inventory/109/deco_wfholly') && !db.read('ich2/inventory/109/deco_wfsleigh'), 'tier 50 free = Holly Crown; no Gold = no Sleigh');
  { const tf = X.tierOf(st(109).sf); let o = 0, fz = 0; for (let n = 1; n <= tf; n++) { const r = X.rewardOf('f', n); if (r && r.o) o += r.o; if (r && r.fz) fz++ }
    eq(orbs(109), 50 + o, 'free Orbs incl. the bonus tiers (to tier ' + tf + ')'); eq(st(109).st.fz, fz, fz + ' Streak Freezes on the free track') }

  /* ---------- advent ---------- */
  reset(); T = at(14, 12);
  c = await call(101, { a: 'openDoor', door: 14 }); ok(c.ok && c.prize, 'open today’s door');
  const p1 = c.prize;
  c = await call(101, { a: 'openDoor', door: 14 }); eq(c.reason, 'opened', 'a door opens once');
  c = await call(101, { a: 'openDoor', door: 15 }); eq(c.reason, 'early', 'tomorrow’s door is locked');
  c = await call(101, { a: 'openDoor', door: 11 }); ok(c.ok, 'a door missed 3 days ago still opens');
  c = await call(101, { a: 'openDoor', door: 10 }); eq(c.reason, 'missed', 'older than 3 days is gone');
  eq(XM._t.doorPrize('101', 14, {}), p1, 'door contents are fixed by the backend (can’t be forced)');
  T = at(24, 10); c = await call(101, { a: 'openDoor', door: 24 }); eq(c.prize, { i: 'fr_wfornament' }, 'Dec 24 has the Ornament frame');
  T = at(25, 10); c = await call(101, { a: 'openDoor', door: 25 }); ok(c.ok && !c.prize.i, 'Dec 25 gives something else once you have it');

  /* ---------- snowballs ---------- */
  reset(); T = at(15, 12);
  c = await call(101, { a: 'throw', target: '102' }); ok(c.ok && sf(101) === 1, 'throw: +1 Snowflake');
  ok((st(102).sbr || []).length === 1 && st(102).sb.h === 1, 'the target gets a hit (shown as a splash)');
  c = await call(101, { a: 'throw', target: '102' }); eq(c.reason, 'again', 'same person once an hour');
  c = await call(101, { a: 'throw', target: '106' }); eq(c.reason, 'targetBlocked', 'not at someone timed out');
  c = await call(101, { a: 'throw', target: '107' }); eq(c.reason, 'targetBlocked', 'not at someone banned');
  c = await call(101, { a: 'throw', target: '110' }); eq(c.reason, 'blocked', 'not at someone who blocked you');
  c = await call(101, { a: 'throw', target: '101' }); eq(c.status, 400, 'not at yourself');
  for (const id of [103, 104, 105, 109, 3000, 102]) { T += 3600e3 / 6; await call(101, { a: 'throw', target: String(id) }) }
  T += 3600e3; for (const id of [103, 104, 105]) await call(101, { a: 'throw', target: String(id) });
  c = await call(101, { a: 'throw', target: '109' }); eq(c.reason, 'cap', '10 throws a day');
  eq(st(101).sb.t, 10, 'thrown stat');
  await call(109, { a: 'snowOk', on: false }); T += 4000e3;
  c = await call(102, { a: 'throw', target: '109' }); eq(c.reason, 'snowOff', 'people can turn snowball fights off');
  c = await call(106, { a: 'throw', target: '102' }); eq(c.status, 403, 'timed-out people can’t throw');

  /* ---------- the meter ---------- */
  reset(); T = at(15, 12);
  db.write('xmas/pub/meter/' + X.weekKey(T), 6000);
  db.write('xmas/u/102', { sf: 60, wk: { [X.weekKey(T)]: 60 } });
  db.write('xmas/u/109', { sf: 30, wk: { [X.weekKey(T)]: 30 } });
  await call(102, { a: 'status' }); await call(109, { a: 'status' });
  ok(st(102).mb && st(102).mb[X.weekKey(T)][25] && st(102).mb[X.weekKey(T)][50], 'meter at 50%: +50 and +75 for people with 50+ that week');
  ok(!st(109).mb || !Object.keys(st(109).mb).length, 'under 50 that week: no meter bonus');

  /* ---------- Secret Santa ---------- */
  reset(); T = at(15, 12);
  for (const id of [101, 102, 109]) { c = await call(id, { a: 'santaJoin' }); ok(c.ok && c.santa.joined, 'santa join ' + id) }
  c = await call(101, { a: 'santaGift', amt: 200 }); eq(c.reason, 'nomatch', 'no gifting before pairing');
  T = at(19, 0, 5); await XM.score({ force: true });
  const to = db.read('xmas/santa/to') || {};
  eq(Object.keys(to).sort(), ['101', '102', '109'], 'everyone is paired on Dec 19');
  ok(new Set(Object.values(to).map(String)).size === 3 && Object.entries(to).every(([g, r]) => g !== String(r)), 'a cycle: everyone gives one and gets one');
  c = await call(101, { a: 'status' }); ok(c.santa.match && c.santa.match.username && !c.santa.match.email, 'you only see your match’s username');
  c = await call(101, { a: 'santaGift', amt: 50 }); eq(c.reason, 'amt', 'gift 100-500');
  c = await call(101, { a: 'santaGift', amt: 300 }); ok(c.ok && orbs(101) === 1700, 'gift: Orbs leave in one checked step');
  c = await call(101, { a: 'santaGift', amt: 300 }); eq(c.reason, 'gave', 'one gift');
  c = await call(109, { a: 'santaGift', amt: 100 }); eq([c.reason, orbs(109)], ['orbs', 50], 'can’t gift Orbs you don’t have');
  const rcv = String(to[101]);
  c = await call(rcv, { a: 'santaOpen' }); eq(c.reason, 'early', 'gifts open on Dec 25');
  T = at(25, 8); const ob = orbs(rcv), sb = sf(rcv), sg = sf(101);
  c = await call(rcv, { a: 'santaOpen' }); ok(c.ok && orbs(rcv) === ob + 300, 'the gift opens on Dec 25');
  ok(sf(rcv) >= sb + 100 && sf(101) >= sg + 100, 'both get +100 Snowflakes');
  c = await call(rcv, { a: 'santaOpen' }); ok(!c.ok, 'opens once');
  /* staff remove someone after pairing */
  reset(); T = at(15, 12); for (const id of [101, 102, 109]) await call(id, { a: 'santaJoin' });
  T = at(19, 1); await XM.score({ force: true }); const to2 = db.read('xmas/santa/to');
  const victim = '102', giverOfVictim = Object.keys(to2).find(g => String(to2[g]) === victim);
  await call(101, { a: 'santaGift', amt: 150 }).catch(() => null);
  await call(103, { a: 'oSantaRemove', target: victim });
  const to3 = db.read('xmas/santa/to') || {};
  ok(!to3[victim] && Object.values(to3).every(r => String(r) !== victim), 'a removed person leaves the cycle');
  eq(String(to3[giverOfVictim]), String(to2[victim]), 'their giver now gives to whoever they had');

  /* ---------- owner tools ---------- */
  reset(); T = at(16, 12);
  c = await call(101, { a: 'oStats' }); eq(c.status, 403, 'members can’t use Event owner tools');
  c = await call(103, { a: 'oStats' }); ok(c.ok && 'participants' in c && 'goldBuyers' in c, 'owners see live stats');
  c = await call(103, { a: 'oGrant', target: '101', sf: 100 }); eq([c.status, c.reason], [403, 'super'], 'other owners can’t grant (3000 only)');
  c = await call(103, { a: 'oDates', end: at(30, 0) }); eq(c.status, 403, 'other owners can’t change dates');
  c = await call(3000, { a: 'oGrant', target: '101', gold: true }); ok(c.ok && db.read('xmas/u/101/gg') === true, '3000 grants Gold');
  ok(Object.values(db.read('xmas/staff/log') || {}).some(e => e.act === 'grantGold'), 'grants are logged');
  await call(103, { a: 'oPause', paused: true });
  await XM.score({ force: true }); tt = T; addMsg('global', 102, 'paused messages do not earn', tt + 1000); T = tt + 60e3; await score();
  eq(sf(102), 0, 'pause stops earning');
  c = await call(102, { a: 'openDoor', door: 16 }); eq(c.reason, 'paused', 'doors wait while paused');
  await call(103, { a: 'oPause', paused: false });
  await call(3000, { a: 'oGrant', target: '102', sf: 500 }); await call(3000, { a: 'oGrant', target: '109', sf: 400 }); await call(3000, { a: 'oGrant', target: '104', sf: 900 });
  await XM.refreshTop(T, true); let top = db.read('xmas/pub/top');
  ok(top.all.length && top.all[0].id === '102', 'all-event leaderboard');
  ok(!top.all.some(x => x.id === '104' || x.id === '3000'), 'staff and 3000 are left off the leaderboards');
  await call(103, { a: 'oRemove', target: '102', scope: 'lb', why: 'cheating' });
  top = db.read('xmas/pub/top'); ok(!(top.all || []).some(x => x.id === '102'), 'removed from the leaderboards');
  ok(Object.values(db.read('xmas/staff/log') || {}).some(e => e.act === 'removeLb' && e.why === 'cheating'), 'removal is logged');
  await call(109, { a: 'hide', on: true }); await XM.refreshTop(T, true);
  ok(!(db.read('xmas/pub/top').all || []).some(x => x.id === '109'), '"Hide me from leaderboards" works');
  await call(103, { a: 'oRemove', target: '101', scope: 'event' });
  c = await call(101, { a: 'openDoor', door: 16 }); eq(c.reason, 'removed', 'removed from the event = can’t take part');
  c = await call(3000, { a: 'oDates', end: at(20, 0) }); ok(c.ok && db.read('xmas/pub/live/end') === at(20, 0), '3000 changes the dates (published for the rules)');
  c = await call(3000, { a: 'oDates', start: at(21, 0), end: at(20, 0) }); eq(c.reason, 'dates', 'end must be after start');

  /* ---------- the end ---------- */
  await call(3000, { a: 'oGrant', target: '105', sf: 300 });
  T = at(20, 0) + 3600e3; await call(3000, { a: 'oDates', end: null }); await call(3000, { a: 'oDates', end: at(20, 0) });
  T = at(21, 0); XM._t.memo.clear();
  c = await call(109, { a: 'status' }); eq(c.phase, 'recap', 'after the end: recap');
  c = await call(104, { a: 'throw', target: '109' }); eq(c.reason, 'over', 'no throwing after the end');
  ok(db.read('xmas/final') && db.read('xmas/pub/final'), 'the event is finalized once');
  const winners = (db.read('xmas/pub/final').top3 || []).map(x => x.id);
  ok(winners.length && !winners.includes('104') && !winners.includes('102'), 'top-3 skips staff and removed people');
  ok(db.read('ich2/inventory/' + winners[0] + '/bd_wf26gold'), 'the #1 gets the Gold Snowflake badge');
  /* v1.21.3 leaderboard prizes */
  ok(String(db.read('ich2/orbs/' + winners[0] + '/last') || '').startsWith('lb:e:1:'), 'the #1 is told about the prize (wallet tag lb:e:1:...)');
  ok(Number(String(db.read('ich2/orbs/' + winners[0] + '/last')).split(':')[3]) >= X.EVENT.lbPrizes.all[0][2], 'the #1 gets at least ' + X.EVENT.lbPrizes.all[0][2] + ' Orbs');
  ok(db.read('ich2/users/' + winners[0] + '/badges/wf26gold') === 'wf26gold', 'the Gold Snowflake shows on the profile');
  const wp = db.read('xmas/wpay') || {};
  ok(Object.keys(wp).length >= 1 && Object.values(wp).every(w => w && w.at), 'every finished week is paid once (' + Object.keys(wp).join(',') + ')');
  c = await call(winners[0], { a: 'claimAll' }); ok(c.ok, 'claiming still works during the recap');

  /* ---------- wiring: the auto-mod pass and the session handshake ---------- */
  reset(); T = at(17, 12);
  const SN = require(path.join(API, '_sentinel.js'));
  await XM.score({ force: true }); tt = T; addMsg('winter', 102, 'winter chat counts like general', tt + 1000); T = tt + 60e3;
  const tk = await SN.tick({ force: true, budgetMs: 8000 });
  ok(tk && tk.xmas, 'the auto-mod pass runs the event scoring');
  eq(sf(102), 2, '#winter-chat counts');
  let sout = ''; await handler({ method: 'POST', headers: { authorization: 'Bearer tok:u109', 'x-real-ip': '7.7.7.7' }, body: { o: 's', build: 1 } }, { statusCode: 200, setHeader() {}, end(b) { sout = b } });
  ok(JSON.parse(sout).ok && st(109).st && st(109).st.n === 1, 'the session handshake records the daily login');

  /* ---------- the backend check ---------- */
  reset(); T = at(16, 12);
  const req = { method: 'POST', headers: { authorization: 'Bearer tok:u3000', 'x-real-ip': '9.9.9.9' }, body: { o: 'o', action: 'health' } };
  let out = ''; await handler(req, { statusCode: 200, setHeader() {}, end(b) { out = b } });
  const h = JSON.parse(out); ok(h.checks.some(x => x.k === 'event backend' && x.ok), 'Check backend reports the event backend');

  Date.now = realNow;
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(fails.join('\n')); process.exit(1) }
})().catch(e => { console.error(e); process.exit(1) });
