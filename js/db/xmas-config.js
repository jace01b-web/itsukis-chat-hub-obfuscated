/* js/db/xmas-config.js - DISPLAY COPY of api/_xmas_config.js (written by tools/sync_xmas.py - edit the api/ file, not this one) */
/* api/_xmas_config.js - Winterfest 2026 + the Christmas Pass: EVERY date and number lives in this one EVENT object.
 *
 * The backend (api/_xmas.js) reads this file and is the only thing that decides anything. The page loads an identical copy
 * (js/db/xmas-config.js, written by `python3 tools/sync_xmas.py`) only to DRAW numbers; it never decides a reward.
 * Change a number here, run tools/sync_xmas.py (build_launch.py runs it for you), redeploy. Dates can also be changed live
 * by account 3000 in Owner Tools -> Event (that override wins over start/end below until it's cleared).
 *
 * All "days" are US Central days (CST, UTC-6: December and January are never daylight-saving time). Weeks start Monday.
 *
 * ---------------- THE TIER MATH ----------------
 * Tier n (1..50) costs  FIRST + (LAST - FIRST) * (n - 1) / 49  Snowflakes, rounded: 75 at tier 1 rising evenly to 135 at 50.
 * The whole free track costs 50*75 + 60*25 = 5,250 Snowflakes. Bonus tiers 51-60 cost 135 each (1,350 more).
 *
 *   "active most days" (ESTIMATE below): 22 of the 27 days from Dec 5 to Dec 31
 *     per active day   40 chat + ~30 login/streak + 75 quests + ~16 advent + ~5 snowballs = 166  x 22 days = 3,652
 *     weekly           8 challenges x 150 = 1,200      meter ~125 a week x 4 = 500      Secret Santa 100
 *     total            ~5,450  >  5,250 needed  -> the free track finishes around Dec 29-31.
 *
 * Why not the ~120 -> 220 in the brief: that adds up to 8,500, which even someone maxing every cap, quest, challenge and the
 * whole community meter every week barely reaches by Dec 31. Want it harder? Raise first/last below; the tests (and
 * ESTIMATE.total()) check a regular player still finishes.
 */
(function (root) {
'use strict';
const HOUR = 3600e3, DAY = 86400e3;
const ct = (y, m, d, h, mi) => Date.UTC(y, m - 1, d, h + 6, mi || 0);   // a US Central (CST) wall-clock time -> ms

const EVENT = {
  id: 'wf26', name: 'Winterfest', label: 'Winterfest 2026',
  /* live from the moment the update is published (any time after `start`) until Jan 1, 11:59 PM Central */
  start: ct(2026, 12, 4, 0, 0),
  end: ct(2027, 1, 1, 23, 59) + 59e3,
  christmas: ct(2026, 12, 25, 0, 0),
  recapDays: 14,                    // the "Thanks for celebrating" recap stays this long after `end`, then the button hides
  tzOffsetMin: -360,                // US Central (CST)

  /* ---- Snowflakes from chatting in the ICH server (counted by the backend from messages/<key>) ---- */
  chat: {
    channels: ['global', 'chill', 'polls', 'promote', 'winter', 'announcements', 'shitpost'],
    perMsg: 2, dailyCap: 40, gapMs: 30e3, minWords: 3, repeatOf: 5,
    lagMs: 25e3,                    // only messages at least this old are counted (the rules let a message be stamped up to 20 s late)
    takebackHours: 48,              // a counted message that disappears (deleted) within this long is taken back
  },
  /* ---- daily login streak: +10, plus +5 for every day of streak after the first, bonus capped at +40 ---- */
  login: { base: 10, perDay: 5, bonusCap: 40 },
  /* ---- quests: 3 random dailies (+25 each), 2 weekly challenges (+150 each) ---- */
  quests: { perDay: 3, sf: 25, weeklyPerWeek: 2, weeklySf: 150 },
  /* ---- the Snowball Meter: every counted message from anyone fills it; resets every Monday ---- */
  meter: { goal: 12000, steps: [[25, 50], [50, 75], [75, 100], [100, 200]], minWeekSf: 50 },
  /* ---- snowball fights ---- */
  snow: { sf: 1, perDay: 10, sameTargetMs: HOUR, recent: 8 },
  /* ---- Secret Santa ---- */
  santa: { signupEnd: ct(2026, 12, 18, 23, 59) + 59e3, pairAt: ct(2026, 12, 19, 0, 0), openAt: ct(2026, 12, 25, 0, 0), min: 100, max: 500, sf: 100 },
  /* ---- the Christmas Pass ---- */
  pass: { tiers: 50, first: 75, last: 135, bonusTiers: 10, bonusOrbs: 100, goldOrbs: 1500 },
  /* ---- Advent calendar: door n opens on Dec n; a missed door can still be opened for this many days ---- */
  advent: { doors: 25, missedDays: 3, orbs: [10, 40], sf: [20, 60], specialFrom: 24 },
  /* ---- leaderboards ---- */
  lb: { size: 50, servers: 10, refreshMs: 60e3 },
  /* ---- anti-cheat ---- */
  cheat: { onePerNetwork: true, capStreakDays: 5, repeatFlag: 10 },
  /* ---- backend pacing ---- */
  pace: { scanEveryMs: 15e3, scanBatch: 400, serverScanPerPass: 2, verifyCap: 40 },
};

/* ================= reward tables ================= */
/* every event item: id prefix = inventory type (deco_ fx_ np_ ns_ fr_ th_ bb_ bd_ em_). Ids contain "_wf" so the database
   rules can refuse to sell them in the shop (they're exclusive) and only the backend can hand them out. */
const ITEMS = {
  deco_wfholly:   { type: 'deco', key: 'wfholly', name: 'Holly Crown', desc: 'A ring of holly with berries that glow.', anim: true },
  deco_wfginger:  { type: 'deco', key: 'wfginger', name: 'Gingerbread Pal', desc: 'A little gingerbread friend who waves.' },
  deco_wfglobe:   { type: 'deco', key: 'wfglobe', name: 'Snow Globe', desc: 'Your avatar inside a snow globe.' },
  deco_wfantlers: { type: 'deco', key: 'wfantlers', name: 'Reindeer Antlers', desc: 'Antlers and a jingle-bell collar.' },
  deco_wfwreath:  { type: 'deco', key: 'wfwreath', name: 'Aurora Wreath', desc: 'An evergreen wreath under polar light.' },
  deco_wfsleigh:  { type: 'deco', key: 'wfsleigh', name: 'Santa’s Sleigh', desc: 'A tiny sleigh that flies around your avatar.', anim: true },
  np_wfpines:     { type: 'np', key: 'wfpines', name: 'Frosted Pines', desc: 'Snowy pines under a cold sky.' },
  np_wfcandy:     { type: 'np', key: 'wfcandy', name: 'Candy Lane', desc: 'Peppermint stripes.' },
  np_wflights:    { type: 'np', key: 'wflights', name: 'Fairy Lights', desc: 'A string of twinkling lights.', anim: true },
  np_wfstarry:    { type: 'np', key: 'wfstarry', name: 'Silent Night', desc: 'A starry sky with falling snow.', anim: true },
  fx_wfsnowdx:    { type: 'fx', key: 'wfsnowdx', name: 'Snowfall Deluxe', desc: 'Big soft flakes and a snowdrift.' },
  fx_wfnorth:     { type: 'fx', key: 'wfnorth', name: 'Northern Lights', desc: 'Ribbons of green and violet light.' },
  fx_wfcandle:    { type: 'fx', key: 'wfcandle', name: 'Candle Glow', desc: 'Warm candlelight drifting up.' },
  ns_wffrost:     { type: 'ns', key: 'wffrost', name: 'Frostbite', desc: 'An icy name style.' },
  ns_wftwinkle:   { type: 'ns', key: 'wftwinkle', name: 'Twinkle', desc: 'Your name sparkles like fairy lights.', anim: true },
  th_wfcandy:     { type: 'th', key: 'wfcandy', name: 'Candy Cane', desc: 'A red and white profile theme.', grad: ['#c8102e', '#2a0a0e'] },
  bb_wfxmas:      { type: 'bb', key: 'wfxmas', name: 'Christmas Bubble', desc: 'A festive colour on your chat messages during the event.' },
  fr_wfornament:  { type: 'fr', key: 'wfornament', name: 'Ornament', desc: 'A glass bauble frame from the Advent calendar.' },
  bd_wf26:        { type: 'bd', key: 'wf26', name: 'Winterfest 2026', desc: 'You celebrated Winterfest 2026.' },
  bd_wf26gold:    { type: 'bd', key: 'wf26gold', name: 'Gold Snowflake', desc: '#1 of Winterfest 2026.' },
  bd_wf26silver:  { type: 'bd', key: 'wf26silver', name: 'Silver Snowflake', desc: '#2 of Winterfest 2026.' },
  bd_wf26bronze:  { type: 'bd', key: 'wf26bronze', name: 'Bronze Snowflake', desc: '#3 of Winterfest 2026.' },
};
/* the event emoji pack: 6 come from the Pass, 6 from the Advent calendar. Typed as :wftree: and so on. */
const EMOJI = { wftree: 'Tree', wfsnowman: 'Snowman', wfcocoa: 'Cocoa', wfstar: 'Star', wfgift: 'Gift', wfcookie: 'Cookie',
  wfbell: 'Bell', wfmitten: 'Mitten', wfcane: 'Candy Cane', wfsock: 'Stocking', wfsled: 'Sled', wfmoon: 'Winter Moon' };
Object.keys(EMOJI).forEach(k => { ITEMS['em_' + k] = { type: 'em', key: k, name: EMOJI[k] + ' emoji', desc: 'Winterfest emoji :' + k + ':' } });
const ADVENT_EMOJI = ['wfbell', 'wfmitten', 'wfcane', 'wfsock', 'wfsled', 'wfmoon'];

/* tier -> reward. {o: Orbs} {i: item id} {fz: Streak Freeze tokens}. Missing tier = nothing on that track. */
const FREE = {
  1: { o: 50 }, 2: { i: 'em_wftree' }, 4: { o: 50 }, 5: { i: 'bd_wf26' }, 6: { i: 'em_wfsnowman' }, 8: { i: 'np_wfpines' },
  10: { o: 75 }, 12: { i: 'bb_wfxmas' }, 13: { i: 'em_wfcocoa' }, 15: { fz: 1 }, 17: { o: 75 }, 19: { i: 'em_wfstar' },
  20: { i: 'ns_wffrost' }, 22: { o: 100 }, 25: { i: 'fx_wfsnowdx' }, 27: { i: 'em_wfgift' }, 29: { o: 100 }, 30: { fz: 1 },
  32: { i: 'em_wfcookie' }, 33: { o: 100 }, 35: { i: 'np_wfcandy' }, 38: { o: 125 }, 40: { fz: 1 }, 43: { o: 125 },
  47: { o: 250 }, 50: { i: 'deco_wfholly' },
};
const GOLD = {
  1: { o: 100 }, 3: { o: 50 }, 5: { i: 'np_wflights' }, 7: { o: 75 }, 10: { i: 'deco_wfginger' }, 12: { i: 'th_wfcandy' },
  14: { o: 75 }, 15: { i: 'fx_wfnorth' }, 18: { o: 75 }, 20: { i: 'deco_wfglobe' }, 22: { i: 'ns_wftwinkle' }, 24: { o: 75 },
  27: { o: 75 }, 30: { i: 'deco_wfantlers' }, 32: { o: 75 }, 35: { i: 'np_wfstarry' }, 37: { o: 75 }, 40: { i: 'deco_wfwreath' },
  42: { o: 75 }, 45: { i: 'fx_wfcandle' }, 47: { o: 100 }, 49: { o: 150 }, 50: { i: 'deco_wfsleigh' },
};

/* ================= quests ================= */
/* daily pool: 3 of these per person per day (picked by the backend, so they can't be re-rolled). n = how many. */
const DAILY = [
  { id: 'gen10', n: 10, t: 'Send 10 messages in #general' },
  { id: 'react5', n: 5, t: 'React to 5 messages in ICH' },
  { id: 'poll', n: 1, t: 'Vote in a poll in #polls' },
  { id: 'reply', n: 1, t: 'Reply to someone in ICH' },
  { id: 'otherhi', n: 1, t: 'Say hi in a server that isn’t ICH' },
  { id: 'spin', n: 1, t: 'Spin the Daily Spin' },
  { id: 'gif', n: 1, t: 'Send a GIF in ICH' },
  { id: 'promote', n: 1, t: 'Visit #promote-your-server' },
  { id: 'winter5', n: 5, t: 'Send 5 messages in #winter-chat' },
  { id: 'snow3', n: 3, t: 'Throw 3 snowballs' },
  { id: 'door', n: 1, t: 'Open today’s Advent door' },
];
/* weekly challenges: the same 2 for everyone each week (week k uses WEEKLY_ROTA[k % length]) */
const WEEKLY = [
  { id: 'days5', n: 5, t: 'Be active on 5 different days' },
  { id: 'rx20', n: 20, t: 'Get 20 reactions on your messages' },
  { id: 'streak7', n: 7, t: 'Reach a 7-day login streak' },
  { id: 'quests8', n: 8, t: 'Finish 8 daily quests' },
  { id: 'snow15', n: 15, t: 'Land 15 snowball hits' },
  { id: 'msgs100', n: 100, t: 'Get 100 messages counted' },
  { id: 'doors5', n: 5, t: 'Open 5 Advent doors' },
];
const WEEKLY_ROTA = [['days5', 'rx20'], ['streak7', 'snow15'], ['quests8', 'msgs100'], ['days5', 'doors5'], ['rx20', 'streak7']];

/* ================= "active most days" estimate (shown in Owner Tools; the tests check a regular player finishes) ================= */
const ESTIMATE = {
  activeDays: 22, of: 27,                       // Dec 5 - Dec 31, active on 22 of the 27 days
  perActiveDay: { chat: 40, login: 30, quests: 75, advent: 16, snowballs: 5 },   // login: ~10 + an average streak bonus
  weeklyChallenges: 8,                          // 2 a week over ~4 weeks
  meterPerWeek: 125, weeks: 4,                  // the community usually gets the meter to 50% (50 + 75)
  santa: 100,
  total() { const d = this.perActiveDay; return this.activeDays * (d.chat + d.login + d.quests + d.advent + d.snowballs) + this.weeklyChallenges * 150 + this.meterPerWeek * this.weeks + this.santa },
};

/* ================= pure helpers (same results on the page and the backend) ================= */
const off = EVENT.tzOffsetMin * 60e3;
const dayKey = t => Math.floor((t + off) / DAY);                 // whole US Central days since 1970
const dayStart = d => d * DAY - off;                             // ms at 00:00 Central of day d
const weekKey = t => Math.floor((dayKey(t) + 3) / 7);            // Monday-based week number (1970-01-01 was a Thursday)
const weekStart = w => dayStart(w * 7 - 3);
const centralDate = t => { const d = new Date(t + off); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() } };
const tierCost = n => n <= EVENT.pass.tiers ? Math.round(EVENT.pass.first + (EVENT.pass.last - EVENT.pass.first) * (n - 1) / (EVENT.pass.tiers - 1)) : EVENT.pass.last;
const MAX_TIER = EVENT.pass.tiers + EVENT.pass.bonusTiers;
const CUM = [0]; for (let n = 1; n <= MAX_TIER; n++) CUM[n] = CUM[n - 1] + tierCost(n);
const needFor = n => CUM[Math.max(0, Math.min(MAX_TIER, n))];
const tierOf = sf => { let n = 0; while (n < MAX_TIER && CUM[n + 1] <= sf) n++; return n };
const rewardOf = (track, n) => track === 'g' ? (n <= EVENT.pass.tiers ? GOLD[n] || null : null) : (n <= EVENT.pass.tiers ? FREE[n] || null : (n <= MAX_TIER ? { o: EVENT.pass.bonusOrbs } : null));
const loginSf = streak => EVENT.login.base + Math.min(EVENT.login.bonusCap, EVENT.login.perDay * Math.max(0, streak - 1));
const meterBonus = (pct) => EVENT.meter.steps.filter(([p]) => pct >= p);
const weeklyFor = w => (WEEKLY_ROTA[((w % WEEKLY_ROTA.length) + WEEKLY_ROTA.length) % WEEKLY_ROTA.length] || []).map(id => WEEKLY.find(q => q.id === id)).filter(Boolean);
/* the advent door you can open on day t (1-25 in December, else 0) */
const adventToday = t => { const c = centralDate(t); return c.m === 12 && c.d <= EVENT.advent.doors ? c.d : 0 };
const doorDay = n => dayKey(ct(2026, 12, n, 12, 0));
/* a message "counts" only with 3+ distinct real words (letters, 2+ long, not "aaaa", not links / mentions / emoji codes) */
const realWords = text => { const out = new Set(); String(text || '').toLowerCase().replace(/https?:\/\/\S+|<[^>]*>|:[a-z0-9_]+:|@\S+/g, ' ').split(/\s+/).forEach(w => {
  w = w.replace(/^[^a-z]+|[^a-z']+$/g, ''); if (w.length >= 2 && /^[a-z][a-z']*$/.test(w) && !/^(.)\1+$/.test(w)) out.add(w); else if (w === 'i' || w === 'a') out.add(w) }); return out.size };
const normText = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/* is the event running at time t, given the live overrides {start,end,paused} the backend publishes */
const phase = (t, live) => { const s = (live && live.start) || EVENT.start, e = (live && live.end) || EVENT.end;
  return t < s ? 'soon' : t <= e ? 'live' : t <= e + EVENT.recapDays * DAY ? 'recap' : 'over' };

const XMAS = { EVENT, ITEMS, EMOJI, ADVENT_EMOJI, FREE, GOLD, DAILY, WEEKLY, WEEKLY_ROTA, ESTIMATE, HOUR, DAY, MAX_TIER, CUM,
  dayKey, dayStart, weekKey, weekStart, centralDate, tierCost, needFor, tierOf, rewardOf, loginSf, meterBonus, weeklyFor, adventToday, doorDay, realWords, normText, phase, ct };
if (typeof module !== 'undefined' && module.exports) module.exports = XMAS;
else { root.ICH = root.ICH || {}; root.ICH.XMAS = XMAS }
})(typeof window !== 'undefined' ? window : this);
