/* js/db/xmas-config.js - DISPLAY COPY of api/_xmas_config.js (written by tools/sync_xmas.py - edit the api/ file, not this one) */
/* api/_xmas_config.js - Winterfest 2026 + the Christmas Pass: EVERY date and number lives in this one EVENT object.
 *
 * The backend (api/_xmas.js) reads this file and is the only thing that decides anything. The page loads an identical copy
 * (js/db/xmas-config.js, written by `python3 tools/sync_xmas.py`) only to DRAW numbers; it never decides a reward.
 * Change a number here, run tools/sync_xmas.py (build_site.py runs it for you), redeploy. Dates can also be changed live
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
    perMsg: 3, dailyCap: 60, gapMs: 30e3,   /* v1.20: more Snowflakes (was 2 a message, 40 a day) */ minWords: 3, repeatOf: 5,
    lagMs: 25e3,                    // only messages at least this old are counted (the rules let a message be stamped up to 20 s late)
    takebackHours: 48,              // a counted message that disappears (deleted) within this long is taken back
  },
  /* ---- daily login streak: +10, plus +5 for every day of streak after the first, bonus capped at +40 ---- */
  login: { base: 10, perDay: 5, bonusCap: 40 },
  /* ---- quests: 3 random dailies (+25 each), 2 weekly challenges (+150 each) ---- */
  quests: { perDay: 4, sf: 30, weeklyPerWeek: 3, weeklySf: 175 },   /* v1.20: was 25 / 150 */
  /* v1.14: a gift of Snowflakes to collect every hour (up to perDay a day) */
  hourly: { sf: 20, perDay: 10, gapMs: HOUR },   /* v1.20: was 15 x 8 a day */
  /* ---- the Snowball Meter: every counted message from anyone fills it; resets every Monday ---- */
  meter: { goal: 12000, steps: [[25, 50], [50, 75], [75, 100], [100, 200]], minWeekSf: 50 },
  /* ---- snowball fights ---- */
  snow: { sf: 2, perDay: 15, sameTargetMs: HOUR, recent: 8 },   /* v1.20: was 1 x 10 a day */
  /* ---- Secret Santa ---- */
  santa: { signupEnd: ct(2026, 12, 18, 23, 59) + 59e3, pairAt: ct(2026, 12, 19, 0, 0), openAt: ct(2026, 12, 25, 0, 0), min: 100, max: 500, sf: 100 },
  /* ---- the Daily Spin pays this many times more while Winterfest runs (the rules allow up to 25 x spinX) ---- */
  spinX: 5,
  /* ---- v1.18 the Christmas Wheel: one spin every clock hour, unlocked by sending `need` messages in ICH that hour.
     Each counted message must be at least gapMs after the last counted one. The prize is picked by the database's own
     clock (the spin's server time % slots), so nobody can choose it. Already have a role / badge / emoji you land on?
     You get dupOrbs Orbs instead. Spin-count badges: spin the wheel N times. ---- */
  /* v1.18.9: wheel.channels = where messages count for the wheel: the chat channels plus #spam (spam earns no chat Snowflakes) */
  wheel: { channels: ['global', 'chill', 'polls', 'promote', 'winter', 'announcements', 'shitpost', 'spam'], need: 15, gapMs: 3000, slots: 50, dupOrbs: 40, spinBadges: [[10, 'wf26spin10'], [40, 'wf26spin40']] },
  /* ---- v1.18 limited-time badges: open the site (and take part) during the window, US Central ---- */
  dateBadges: {
    wf26eve: [ct(2026, 12, 24, 0, 0), ct(2026, 12, 25, 0, 0)],
    wf26day: [ct(2026, 12, 25, 0, 0), ct(2026, 12, 26, 0, 0)],
    wf27ny: [ct(2026, 12, 31, 0, 0), ct(2027, 1, 2, 0, 0)],
  },
  /* v1.22.9: Orbs count dayOx (5) times on Christmas Day only, and never on the Pass (its rewards always pay the listed amount).
     Before and after that day: ox (1). The Daily Spin already pays x5 all event and stays x5 (not x25). Older notes say x3 / x15. */
  /* ---- v1.18.6 the Christmas boost: from Dec 20 until the event ends, every Snowflake you earn is x (5; was 10 before v1.21.5) and every Orb ox (3)
     (Orbs: on top of the Daily Spin's x5); on Christmas Day (Central) both are dayX (15) instead. Snowball hits stay 1 each
     (they're also the snowball leaderboard) and Secret Santa gifts between players aren't multiplied. The rules check the same numbers. ---- */
  boost: { from: ct(2026, 12, 20, 0, 0), x: 5, ox: 1, day: [ct(2026, 12, 25, 0, 0), ct(2026, 12, 26, 0, 0)], dayX: 15, dayOx: 5 },
  /* ---- v1.18.6 the Christmas present: open it once on Christmas Day: o Orbs and item i ---- */
  gift: { key: 'x25', o: 100, i: 'deco_wfxstar' },
  /* ---- the Christmas Pass ---- */
  /* v1.19: levelOrbs = buy one tier's worth of Snowflakes (the next tier's cost, at most `last`) for this many Orbs */
  pass: { tiers: 50, first: 75, last: 135, bonusTiers: 50, bonusOrbs: 10, goldOrbs: 1500, levelOrbs: 350 },   /* v1.21: 50 bonus tiers (51-100); v1.20: 30 (51-80) */
  /* ---- Advent calendar: door n opens on Dec n; a missed door can still be opened for this many days ---- */
  advent: { doors: 25, missedDays: 3, orbs: [10, 40], sf: [20, 60], specialFrom: 24 },
  /* ---- leaderboards ---- */
  lb: { size: 50, servers: 10, refreshMs: 60e3 },
  /* v1.21.3 leaderboard prizes. Each row: [from rank, to rank, Orbs, item or null]. 'all' and 'hits' are paid once when
     the event ends; 'wk' after every finished week (the week Dec 29 - Jan 1 too). Staff and hidden people aren't ranked. */
  lbPrizes: {
    all: [[1, 1, 20000, 'bd_wf26gold'], [2, 2, 12000, 'bd_wf26silver'], [3, 3, 8000, 'bd_wf26bronze'], [4, 10, 4000, 'bd_wf26top10'], [11, 25, 2000, null], [26, 50, 1000, null]],
    wk: [[1, 1, 3000, 'bd_wf26week'], [2, 2, 2000, null], [3, 3, 1500, null], [4, 10, 750, null], [11, 25, 300, null]],
    hits: [[1, 1, 5000, 'bd_wf26mvp'], [2, 2, 3000, null], [3, 3, 2000, null], [4, 10, 750, null]],
  },
  /* v1.30.5 what the top 10 of the whole event also get, once, from 3000's page (honors() in xmas-fb.js): every badge from their own place
     down (#1 has all four), the top 10 role, and free Nitro. nitroTop = how many places get it. */
  honors: { badges: [[1, 'wf26gold'], [2, 'wf26silver'], [3, 'wf26bronze'], [10, 'wf26top10']], role: 'top10', nitroTop: 10, nitroDays: 14 },
  /* badges for Snowflakes earned in the whole event (spending doesn't lower it). The same numbers are fixed in the database rules
     (tools/rules_v1240.js, part 22): change them in both places. */
  marks: [[5000, 'wf26s5k'], [10000, 'wf26s10k'], [25000, 'wf26s25k'], [50000, 'wf26s50k'], [75000, 'wf26s75k'], [100000, 'wf26s100k']],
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
  bb_wfxmas:      { type: 'bb', key: 'wfxmas', name: 'Christmas Bubble', desc: 'A festive red and green colour on your chat messages.' },
  fr_wfornament:  { type: 'fr', key: 'wfornament', name: 'Ornament', desc: 'A glass bauble frame from the Advent calendar.' },
  /* v1.14: more decorations, effects, nameplates, name styles, frames, themes and bubbles */
  deco_wfscarf:      { type: 'deco', key: 'wfscarf', name: 'Cozy Scarf', desc: 'A chunky knitted scarf with swinging tassels.', anim: true },
  deco_wfearmuffs:   { type: 'deco', key: 'wfearmuffs', name: 'Fluffy Earmuffs', desc: 'Soft pink earmuffs for snowy days.' },
  deco_wfsnowman:    { type: 'deco', key: 'wfsnowman', name: 'Snowman Buddy', desc: 'A snowman who peeks in and waves.', anim: true },
  deco_wflightsring: { type: 'deco', key: 'wflightsring', name: 'String Lights', desc: 'Twinkling lights wrapped round your avatar.', anim: true },
  deco_wfpenguin:    { type: 'deco', key: 'wfpenguin', name: 'Penguin Pal', desc: 'A penguin in a red beanie, waving hello.', anim: true },
  deco_wfstarhalo:   { type: 'deco', key: 'wfstarhalo', name: 'Star Halo', desc: 'A glowing golden halo with circling stars.', anim: true },
  deco_wfsnowfall:   { type: 'deco', key: 'wfsnowfall', name: 'Snow Day', desc: 'A thick cap of snow and flakes drifting past.', anim: true },
  deco_wfpresents:   { type: 'deco', key: 'wfpresents', name: 'Gift Pile', desc: 'A stack of presents at your feet.' },
  deco_wfsantahat:   { type: 'deco', key: 'wfsantahat', name: 'Santa Hat', desc: 'A fluffy red hat with a pompom.' },
  deco_wfxstar:      { type: 'deco', key: 'wfxstar', name: 'Star of Christmas', desc: 'The Christmas Day 2026 present: a shining star over your head.', anim: true },
  deco_wfmistletoe:  { type: 'deco', key: 'wfmistletoe', name: 'Mistletoe', desc: 'A sprig hanging over your head.', anim: true },
  fx_wffireworks:    { type: 'fx', key: 'wffireworks', name: 'New Year Fireworks', desc: 'Bursts of colour that fall and fade.' },
  fx_wfgifts:        { type: 'fx', key: 'wfgifts', name: 'Present Rain', desc: 'Little wrapped presents tumbling down.' },
  fx_wfsparkle:      { type: 'fx', key: 'wfsparkle', name: 'Golden Sparkle', desc: 'Glitter that twinkles and drifts upward.' },
  fx_wfblizzard:     { type: 'fx', key: 'wfblizzard', name: 'Blizzard', desc: 'Driving snow in gusts.' },
  np_wfaurora:       { type: 'np', key: 'wfaurora', name: 'Aurora Sky', desc: 'Polar light across a night sky.', anim: true },
  np_wfginger:       { type: 'np', key: 'wfginger', name: 'Gingerbread Lane', desc: 'Gingerbread friends with icing trim.' },
  np_wffire:         { type: 'np', key: 'wffire', name: 'Fireside', desc: 'A crackling fire.', anim: true },
  np_wfsnowdrift:    { type: 'np', key: 'wfsnowdrift', name: 'Snowdrift', desc: 'Bright fresh snow.' },
  np_wfgarland:      { type: 'np', key: 'wfgarland', name: 'Garland', desc: 'An evergreen garland with baubles.' },
  ns_wfgold:         { type: 'ns', key: 'wfgold', name: 'Gilded', desc: 'A shining gold name.', anim: true },
  ns_wfcandy:        { type: 'ns', key: 'wfcandy', name: 'Peppermint', desc: 'Red and white candy stripes.' },
  ns_wfaurora:       { type: 'ns', key: 'wfaurora', name: 'Aurora', desc: 'Green, teal and violet light.', anim: true },
  fr_wfholly:        { type: 'fr', key: 'wfholly', name: 'Holly Frame', desc: 'An evergreen ring with berries.' },
  fr_wfgold:         { type: 'fr', key: 'wfgold', name: 'Golden Ring', desc: 'A glowing gold frame.' },
  fr_wfice:          { type: 'fr', key: 'wfice', name: 'Ice Ring', desc: 'A frosty frame.' },
  th_wfpine:         { type: 'th', key: 'wfpine', name: 'Evergreen', desc: 'A deep pine-green profile theme.', grad: ['#1f8a48', '#0b2416'] },
  th_wfnight:        { type: 'th', key: 'wfnight', name: 'Silent Night', desc: 'A starry navy profile theme.', grad: ['#2a3f9e', '#070b24'] },
  th_wfgold:         { type: 'th', key: 'wfgold', name: 'Gingerbread Gold', desc: 'A warm gold and brown profile theme.', grad: ['#e6b422', '#3a1d0c'] },
  bb_wfsnow:         { type: 'bb', key: 'wfsnow', name: 'Frosty Bubble', desc: 'An icy blue colour on your chat messages.' },
  bb_wfgold:         { type: 'bb', key: 'wfgold', name: 'Golden Bubble', desc: 'A warm gold colour on your chat messages.' },
  /* v1.20.1 Gold-only rewards on the bonus tiers (51-80) */
  th_wfboreal:       { type: 'th', key: 'wfboreal', name: 'Polar Night', desc: 'Teal northern light over a deep violet sky.', grad: ['#2bd9c5', '#1a1446'] },
  th_wfrose:         { type: 'th', key: 'wfrose', name: 'Frosted Rose', desc: 'Soft rose pink over winter plum.', grad: ['#ffb1c8', '#401333'] },
  th_wfember:        { type: 'th', key: 'wfember', name: 'Yule Ember', desc: 'A fireplace glow, orange into charcoal.', grad: ['#ff7a2f', '#2a0d06'] },
  th_wfsilver:       { type: 'th', key: 'wfsilver', name: 'Silver Bells', desc: 'Polished silver over midnight slate.', grad: ['#d9e2ec', '#2c3440'] },
  bb_wfrose:         { type: 'bb', key: 'wfrose', name: 'Rose Bubble', desc: 'A soft rose colour on your chat messages.' },
  bb_wfaurora:       { type: 'bb', key: 'wfaurora', name: 'Aurora Bubble', desc: 'Northern-light green and violet on your chat messages.' },
  ns_wfice:          { type: 'ns', key: 'wfice', name: 'Glacier', desc: 'An icy blue-white shimmer.', anim: true },
  ns_wfrose:         { type: 'ns', key: 'wfrose', name: 'Rosefrost', desc: 'Pink and pearl, sparkling.', anim: true },
  /* v1.21 tiers 81-100 */
  bb_wfpurple:       { type: 'bb', key: 'wfpurple', name: 'Amethyst Bubble', desc: 'A deep purple glow on your chat messages.' },
  th_wfamethyst:     { type: 'th', key: 'wfamethyst', name: 'Amethyst', desc: 'Glowing violet over a midnight purple.', grad: ['#b26bff', '#1d0b3a'] },
  /* ---- v1.21.6: 57 new Christmas cosmetics (art: js/ui/xmas-art4.js). 16 are extra Pass rewards on tiers 51-100 (EXTRA
     below), the other 41 are in the Snowflake Shop (SHOP). ---- */
  deco_wfcandyhalo:   { type: 'deco', key: 'wfcandyhalo', name: 'Candy Cane Halo', desc: 'A ring of peppermint canes tied with red bows.', anim: true },
  deco_wfgingerhouse: { type: 'deco', key: 'wfgingerhouse', name: 'Gingerbread House', desc: 'A little iced cottage with a smoking chimney.', anim: true },
  deco_wfpolarbear:   { type: 'deco', key: 'wfpolarbear', name: 'Polar Pal', desc: 'A polar bear cub in a striped scarf, hugging your avatar.', anim: true },
  deco_wfcocoa:       { type: 'deco', key: 'wfcocoa', name: 'Hot Cocoa', desc: 'A steaming mug piled with marshmallows.', anim: true },
  deco_wfbellring:    { type: 'deco', key: 'wfbellring', name: 'Jingle Bells', desc: 'Golden bells on a red ribbon that swing and ring.', anim: true },
  deco_wfstocking:    { type: 'deco', key: 'wfstocking', name: 'Christmas Stocking', desc: 'A knitted stocking stuffed with a candy cane.', anim: true },
  deco_wfelfhat:      { type: 'deco', key: 'wfelfhat', name: 'Elf Hat', desc: 'A pointy green elf hat with a jingle bell.', anim: true },
  deco_wficecrown:    { type: 'deco', key: 'wficecrown', name: 'Ice Crown', desc: 'A crown of ice crystals that glitter.', anim: true },
  deco_wfaurorahalo:  { type: 'deco', key: 'wfaurorahalo', name: 'Aurora Halo', desc: 'A ring of northern light with drifting stars.', anim: true },
  deco_wfbaubles:     { type: 'deco', key: 'wfbaubles', name: 'Bauble Garland', desc: 'Shiny glass baubles hanging from a garland.', anim: true },
  deco_wfflakecrown:  { type: 'deco', key: 'wfflakecrown', name: 'Snowflake Crown', desc: 'Big crystal snowflakes turning slowly around you.', anim: true },
  deco_wfsnowfox:     { type: 'deco', key: 'wfsnowfox', name: 'Snow Fox', desc: 'A sleepy white fox curled around your avatar.', anim: true },
  fx_wfsnowglobe:     { type: 'fx', key: 'wfsnowglobe', name: 'Snow Globe Swirl', desc: 'Flakes swirling like a shaken snow globe.' },
  fx_wfcandyrain:     { type: 'fx', key: 'wfcandyrain', name: 'Candy Cane Rain', desc: 'Peppermint canes tumbling down.' },
  fx_wfbaubledrop:    { type: 'fx', key: 'wfbaubledrop', name: 'Bauble Drop', desc: 'Shiny ornaments swinging down on ribbons.' },
  fx_wfstarfall:      { type: 'fx', key: 'wfstarfall', name: 'Wishing Stars', desc: 'Golden shooting stars with sparkling tails.' },
  fx_wfcrystal:       { type: 'fx', key: 'wfcrystal', name: 'Crystal Flakes', desc: 'Big six-sided snowflakes turning as they fall.' },
  fx_wffairy:         { type: 'fx', key: 'wffairy', name: 'Fairy Lights', desc: 'A string of glowing bulbs across your card.' },
  fx_wfgingerrun:     { type: 'fx', key: 'wfgingerrun', name: 'Gingerbread Parade', desc: 'Gingerbread friends running along the bottom.' },
  fx_wfhearth:        { type: 'fx', key: 'wfhearth', name: 'Cozy Hearth', desc: 'A warm fire and sparks rising.' },
  fx_wfsleighride:    { type: 'fx', key: 'wfsleighride', name: 'Sleigh Ride', desc: 'Santa’s sleigh flies past the moon.' },
  fx_wffrost:         { type: 'fx', key: 'wffrost', name: 'Jack Frost', desc: 'Frost creeping in from the corners, glittering.' },
  fx_wfbokeh:         { type: 'fx', key: 'wfbokeh', name: 'Holiday Bokeh', desc: 'Soft red, green and gold lights drifting.' },
  np_wfsweater:       { type: 'np', key: 'wfsweater', name: 'Ugly Sweater', desc: 'A knitted Christmas jumper pattern.' },
  np_wfvillage:       { type: 'np', key: 'wfvillage', name: 'Snowy Village', desc: 'Little houses with warm windows.', anim: true },
  np_wfreindeer:      { type: 'np', key: 'wfreindeer', name: 'Reindeer Night', desc: 'Reindeer under a big moon.' },
  np_wfpeppermint:    { type: 'np', key: 'wfpeppermint', name: 'Peppermint', desc: 'Spinning peppermint swirls.', anim: true },
  np_wficicles:       { type: 'np', key: 'wficicles', name: 'Icicles', desc: 'Icicles that glint along the top.', anim: true },
  np_wfbaubles:       { type: 'np', key: 'wfbaubles', name: 'Baubles', desc: 'Ornaments hanging on ribbons.' },
  np_wfcookies:       { type: 'np', key: 'wfcookies', name: 'Cookie Tray', desc: 'Iced Christmas cookies.' },
  np_wfnorthstar:     { type: 'np', key: 'wfnorthstar', name: 'North Star', desc: 'One bright star over the hills.', anim: true },
  ns_wfholly:         { type: 'ns', key: 'wfholly', name: 'Holly', desc: 'Holly green and berry red.', anim: true },
  ns_wfcocoa:         { type: 'ns', key: 'wfcocoa', name: 'Cocoa', desc: 'Warm chocolate and cream.' },
  ns_wfsnowy:         { type: 'ns', key: 'wfsnowy', name: 'Fresh Snow', desc: 'Bright white with an icy glow.', anim: true },
  ns_wfember:         { type: 'ns', key: 'wfember', name: 'Yule Log', desc: 'Flickering firelight.', anim: true },
  ns_wfmint:          { type: 'ns', key: 'wfmint', name: 'Spearmint', desc: 'Cool mint stripes.' },
  ns_wfstarlight:     { type: 'ns', key: 'wfstarlight', name: 'Starlight', desc: 'Gold and white, twinkling.', anim: true },
  ns_wfruby:          { type: 'ns', key: 'wfruby', name: 'Ruby', desc: 'Deep red, gleaming.', anim: true },
  ns_wfmidnight:      { type: 'ns', key: 'wfmidnight', name: 'Midnight Mass', desc: 'Midnight blue with silver light.', anim: true },
  fr_wfcandy:         { type: 'fr', key: 'wfcandy', name: 'Candy Cane Ring', desc: 'A red and white striped frame.' },
  fr_wfwreath:        { type: 'fr', key: 'wfwreath', name: 'Wreath Ring', desc: 'A pine wreath with berries.' },
  fr_wfruby:          { type: 'fr', key: 'wfruby', name: 'Ruby Ring', desc: 'A glowing ruby frame.' },
  fr_wfaurora:        { type: 'fr', key: 'wfaurora', name: 'Aurora Ring', desc: 'A frame of shifting northern light.', anim: true },
  fr_wfsnowy:         { type: 'fr', key: 'wfsnowy', name: 'Snowbank', desc: 'A soft ring of fresh snow.' },
  fr_wfstar:          { type: 'fr', key: 'wfstar', name: 'Starry Ring', desc: 'A gold frame dotted with stars.' },
  bb_wfcocoa:         { type: 'bb', key: 'wfcocoa', name: 'Cocoa Bubble', desc: 'A warm chocolate colour on your chat messages.' },
  bb_wfmint:          { type: 'bb', key: 'wfmint', name: 'Mint Bubble', desc: 'A cool mint colour on your chat messages.' },
  bb_wfruby:          { type: 'bb', key: 'wfruby', name: 'Ruby Bubble', desc: 'A deep ruby colour on your chat messages.' },
  bb_wfcandy:         { type: 'bb', key: 'wfcandy', name: 'Candy Cane Bubble', desc: 'Red and white stripes on your chat messages.' },
  bb_wfpine:          { type: 'bb', key: 'wfpine', name: 'Pine Bubble', desc: 'An evergreen colour on your chat messages.' },
  bb_wfnight:         { type: 'bb', key: 'wfnight', name: 'Silent Night Bubble', desc: 'A starry navy colour on your chat messages.' },
  th_wfcocoa:         { type: 'th', key: 'wfcocoa', name: 'Hot Cocoa', desc: 'Milk chocolate into dark cocoa.', grad: ['#a8714a', '#1f0f07'] },
  th_wfmint:          { type: 'th', key: 'wfmint', name: 'Candy Mint', desc: 'Fresh mint into deep teal.', grad: ['#5fe3c0', '#0a2a25'] },
  th_wfruby:          { type: 'th', key: 'wfruby', name: 'Ruby Night', desc: 'Ruby red into wine.', grad: ['#e0115f', '#2a0514'] },
  th_wffrost:         { type: 'th', key: 'wffrost', name: 'Hoarfrost', desc: 'Pale ice blue into a winter night.', grad: ['#bfe6ff', '#18283f'] },
  th_wfcranberry:     { type: 'th', key: 'wfcranberry', name: 'Cranberry & Pine', desc: 'Cranberry red into pine green.', grad: ['#b3123c', '#123222'] },
  th_wfstarlit:       { type: 'th', key: 'wfstarlit', name: 'Starlit', desc: 'Star gold into a midnight sky.', grad: ['#f3d36b', '#101838'] },
  bd_wf26:        { type: 'bd', key: 'wf26', name: 'Winterfest 2026', desc: 'You celebrated Winterfest 2026.' },
  bd_wf26gold:    { type: 'bd', key: 'wf26gold', name: 'Gold Snowflake', desc: '#1 of Winterfest 2026.' },
  bd_wf26silver:  { type: 'bd', key: 'wf26silver', name: 'Silver Snowflake', desc: '#2 of Winterfest 2026.' },
  bd_wf26bronze:  { type: 'bd', key: 'wf26bronze', name: 'Bronze Snowflake', desc: '#3 of Winterfest 2026.' },
  bd_wf26top10:   { type: 'bd', key: 'wf26top10', name: 'Top 10 Snowflake', desc: 'Top 10 of Winterfest 2026.' },
  bd_wf26week:    { type: 'bd', key: 'wf26week', name: 'Weekly Champion', desc: '#1 of a Winterfest 2026 week.' },
  bd_wf26mvp:     { type: 'bd', key: 'wf26mvp', name: 'Snowball MVP', desc: 'The most snowball hits of Winterfest 2026.' },
  bd_wf26s5k: { type: 'bd', key: 'wf26s5k', name: '5,000 Snowflakes', desc: 'Earned 5,000 Snowflakes in Winterfest 2026.' },
  bd_wf26s10k: { type: 'bd', key: 'wf26s10k', name: '10,000 Snowflakes', desc: 'Earned 10,000 Snowflakes in Winterfest 2026.' },
  bd_wf26s25k: { type: 'bd', key: 'wf26s25k', name: '25,000 Snowflakes', desc: 'Earned 25,000 Snowflakes in Winterfest 2026.' },
  bd_wf26s50k: { type: 'bd', key: 'wf26s50k', name: '50,000 Snowflakes', desc: 'Earned 50,000 Snowflakes in Winterfest 2026.' },
  bd_wf26s75k: { type: 'bd', key: 'wf26s75k', name: '75,000 Snowflakes', desc: 'Earned 75,000 Snowflakes in Winterfest 2026.' },
  bd_wf26s100k: { type: 'bd', key: 'wf26s100k', name: '100,000 Snowflakes', desc: 'Earned 100,000 Snowflakes in Winterfest 2026.' },
  /* v1.18 limited-time badges: the Christmas Wheel, spinning it, and being here on the holidays */
  bd_wf26lucky:   { type: 'bd', key: 'wf26lucky', name: 'Lucky Spinner', desc: 'Hit the rarest badge on the Christmas Wheel (Winterfest 2026).' },
  bd_wf26bell:    { type: 'bd', key: 'wf26bell', name: 'Jingle Bell', desc: 'Won on the Christmas Wheel (Winterfest 2026).' },
  bd_wf26elf:     { type: 'bd', key: 'wf26elf', name: 'Santa’s Helper', desc: 'Won on the Christmas Wheel (Winterfest 2026).' },
  bd_wf26spin10:  { type: 'bd', key: 'wf26spin10', name: 'Wheel Regular', desc: 'Spun the Christmas Wheel 10 times (Winterfest 2026).' },
  bd_wf26spin40:  { type: 'bd', key: 'wf26spin40', name: 'Wheel Master', desc: 'Spun the Christmas Wheel 40 times (Winterfest 2026).' },
  bd_wf26eve:     { type: 'bd', key: 'wf26eve', name: 'Christmas Eve 2026', desc: 'Here on Christmas Eve 2026.' },
  bd_wf26day:     { type: 'bd', key: 'wf26day', name: 'Christmas Day 2026', desc: 'Here on Christmas Day 2026.' },
  bd_wf27ny:      { type: 'bd', key: 'wf27ny', name: 'New Year 2027', desc: 'Here for New Year’s Eve or Day, 2027.' },
};
/* the event emoji pack: 6 come from the Pass, 6 from the Advent calendar. Typed as :wftree: and so on. */
const EMOJI = { wftree: 'Tree', wfsnowman: 'Snowman', wfcocoa: 'Cocoa', wfstar: 'Star', wfgift: 'Gift', wfcookie: 'Cookie',
  wfbell: 'Bell', wfmitten: 'Mitten', wfcane: 'Candy Cane', wfsock: 'Stocking', wfsled: 'Sled', wfmoon: 'Winter Moon',
  /* v1.14 */
  wfpenguin: 'Penguin', wfreindeer: 'Reindeer', wfsantahat: 'Santa Hat', wfwreath: 'Wreath', wfornament: 'Ornament', wfcandle: 'Candle',
  wfflake: 'Snowflake', wfpresents: 'Presents', wfhouse: 'Gingerbread House', wfpolar: 'Polar Bear', wfskate: 'Ice Skate', wfmistletoe: 'Mistletoe',
  wfpinecone: 'Pine Cone', wflights: 'Fairy Lights', wfglobe: 'Snow Globe', wffirework: 'Firework', wfscarf: 'Scarf', wfmilk: 'Milk & Cookie',
  wfsnowball: 'Snowball', wfpopper: 'Party Popper',
  /* v1.18: only on the Christmas Wheel */
  wfwheel: 'Prize Wheel', wfelf: 'Elf Hat' };
Object.keys(EMOJI).forEach(k => { ITEMS['em_' + k] = { type: 'em', key: k, name: EMOJI[k] + ' emoji', desc: 'Winterfest emoji :' + k + ':' } });
const ADVENT_EMOJI = ['wfbell', 'wfmitten', 'wfcane', 'wfsock', 'wfsled', 'wfmoon'];

/* v1.22.8: every Orb reward on the Pass is about 90% smaller than before (they were 50-1,500), and Gold gives back less than it costs. */
/* tier -> reward. {o: Orbs} {i: item id} {fz: Streak Freeze tokens}. v1.14: every tier on both tracks has something. */
const FREE = {
  1: { o: 10 }, 2: { i: 'em_wftree' }, 3: { i: 'em_wfflake' }, 4: { o: 10 }, 5: { i: 'bd_wf26' }, 6: { i: 'em_wfsnowman' }, 7: { i: 'em_wfpenguin' },
  8: { i: 'np_wfpines' }, 9: { i: 'em_wfcandle' }, 10: { o: 10 }, 11: { i: 'em_wfscarf' }, 12: { i: 'bb_wfxmas' }, 13: { i: 'em_wfcocoa' },
  14: { i: 'deco_wfscarf' }, 15: { fz: 1 }, 16: { i: 'em_wfornament' }, 17: { o: 10 }, 18: { i: 'ns_wfcandy' }, 19: { i: 'em_wfstar' },
  20: { i: 'ns_wffrost' }, 21: { i: 'em_wfpinecone' }, 22: { o: 10 }, 23: { i: 'fr_wfholly' }, 24: { i: 'em_wfsnowball' }, 25: { i: 'fx_wfsnowdx' },
  26: { i: 'th_wfpine' }, 27: { i: 'em_wfgift' }, 28: { i: 'deco_wfearmuffs' }, 29: { o: 10 }, 30: { fz: 1 }, 31: { i: 'em_wfskate' },
  32: { i: 'em_wfcookie' }, 33: { o: 10 }, 34: { i: 'np_wfsnowdrift' }, 35: { i: 'np_wfcandy' }, 36: { i: 'em_wfmilk' }, 37: { i: 'bb_wfsnow' },
  38: { o: 15 }, 39: { i: 'em_wfwreath' }, 40: { fz: 1 }, 41: { i: 'deco_wfsnowman' }, 42: { i: 'em_wfhouse' }, 43: { o: 15 },
  44: { i: 'fx_wfblizzard' }, 45: { i: 'em_wflights' }, 46: { i: 'fr_wfice' }, 47: { o: 25 }, 48: { i: 'em_wfpolar' }, 49: { i: 'deco_wfsantahat' },
  50: { i: 'deco_wfholly' },
  /* bonus tiers 51-60 */
  51: { o: 10 }, 52: { i: 'em_wfglobe' }, 53: { o: 10 }, 54: { i: 'em_wfmistletoe' }, 55: { o: 10 }, 56: { i: 'em_wfreindeer' },
  57: { o: 10 }, 58: { i: 'em_wfsantahat' }, 59: { o: 10 }, 60: { i: 'deco_wfsnowfall' },
  /* v1.20 bonus tiers 61-80 (everyone): bigger Orb drops and a few things you could only get on the Gold track or the wheel */
  61: { o: 15 }, 62: { i: 'em_wfpopper' }, 63: { o: 15 }, 64: { i: 'fr_wfornament' }, 65: { o: 15 }, 66: { i: 'np_wfgarland' },
  67: { o: 20 }, 68: { i: 'em_wffirework' }, 69: { o: 20 }, 70: { i: 'deco_wfxstar' }, 71: { o: 20 }, 72: { i: 'fx_wfcandle' },
  73: { o: 25 }, 74: { i: 'ns_wftwinkle' }, 75: { fz: 1 }, 76: { i: 'th_wfnight' }, 77: { o: 30 }, 78: { i: 'np_wfstarry' },
  79: { o: 30 }, 80: { i: 'deco_wfstarhalo' },
  /* v1.21 tiers 81-100 (everyone): the purple Amethyst Bubble, Streak Freezes and the biggest Orb drops */
  81: { o: 30 }, 82: { i: 'em_wfelf' }, 83: { o: 30 }, 84: { fz: 1 }, 85: { i: 'bb_wfpurple' }, 86: { o: 35 },
  87: { i: 'fr_wfgold' }, 88: { o: 35 }, 89: { fz: 1 }, 90: { i: 'th_wfamethyst' }, 91: { o: 40 }, 92: { i: 'ns_wfaurora' },
  93: { o: 40 }, 94: { fz: 1 }, 95: { i: 'fx_wfsparkle' }, 96: { o: 45 }, 97: { o: 45 }, 98: { fz: 1 }, 99: { o: 50 }, 100: { o: 100 },
};
const GOLD = {
  1: { o: 10 }, 2: { i: 'em_wfpopper' }, 3: { o: 10 }, 4: { i: 'em_wfpresents' }, 5: { i: 'np_wflights' }, 6: { i: 'bb_wfgold' }, 7: { o: 10 },
  8: { i: 'deco_wfpenguin' }, 9: { i: 'em_wffirework' }, 10: { i: 'deco_wfginger' }, 11: { i: 'ns_wfgold' }, 12: { i: 'th_wfcandy' }, 13: { o: 10 },
  14: { o: 10 }, 15: { i: 'fx_wfnorth' }, 16: { i: 'np_wfaurora' }, 17: { i: 'fr_wfgold' }, 18: { o: 10 }, 19: { i: 'deco_wfmistletoe' },
  20: { i: 'deco_wfglobe' }, 21: { i: 'th_wfnight' }, 22: { i: 'ns_wftwinkle' }, 23: { i: 'fx_wfsparkle' }, 24: { o: 10 }, 25: { i: 'deco_wflightsring' },
  26: { i: 'np_wfginger' }, 27: { o: 10 }, 28: { i: 'deco_wfpresents' }, 29: { i: 'th_wfgold' }, 30: { i: 'deco_wfantlers' }, 31: { i: 'fx_wfgifts' },
  32: { o: 10 }, 33: { i: 'np_wffire' }, 34: { i: 'ns_wfaurora' }, 35: { i: 'np_wfstarry' }, 36: { i: 'deco_wfstarhalo' }, 37: { o: 10 },
  38: { i: 'np_wfgarland' }, 39: { i: 'fx_wffireworks' }, 40: { i: 'deco_wfwreath' }, 41: { o: 10 }, 42: { o: 10 }, 43: { fz: 1 }, 44: { o: 10 },
  45: { i: 'fx_wfcandle' }, 46: { o: 10 }, 47: { o: 10 }, 48: { fz: 1 }, 49: { o: 10 }, 50: { i: 'deco_wfsleigh' },
  /* v1.20.1 Gold bonus tiers 51-80: four themes, two chat bubbles and two name styles only Gold has, Streak Freezes and Orbs */
  51: { o: 15 }, 52: { i: 'th_wfboreal' }, 53: { o: 15 }, 54: { i: 'bb_wfrose' }, 55: { fz: 1 }, 56: { o: 20 }, 57: { i: 'ns_wfice' },
  58: { o: 20 }, 59: { i: 'th_wfrose' }, 60: { o: 25 }, 61: { o: 20 }, 62: { i: 'bb_wfaurora' }, 63: { o: 20 }, 64: { i: 'th_wfember' },
  65: { fz: 1 }, 66: { o: 25 }, 67: { i: 'ns_wfrose' }, 68: { o: 25 }, 69: { i: 'th_wfsilver' }, 70: { o: 30 }, 71: { o: 25 },
  72: { fz: 1 }, 73: { o: 30 }, 74: { o: 30 }, 75: { o: 35 }, 76: { fz: 1 }, 77: { o: 35 }, 78: { o: 40 }, 79: { o: 40 }, 80: { o: 75 },
  /* v1.21 Gold tiers 81-100: the Amethyst Bubble early, the Amethyst theme, more looks and big Orbs */
  81: { i: 'bb_wfpurple' }, 82: { o: 40 }, 83: { i: 'th_wfamethyst' }, 84: { o: 40 }, 85: { fz: 1 }, 86: { i: 'deco_wfsnowfall' },
  87: { o: 45 }, 88: { i: 'fx_wfblizzard' }, 89: { o: 45 }, 90: { fz: 1 }, 91: { o: 50 }, 92: { i: 'fr_wfornament' },
  93: { o: 50 }, 94: { i: 'deco_wfsnowman' }, 95: { fz: 1 }, 96: { o: 60 }, 97: { o: 60 }, 98: { fz: 1 }, 99: { o: 75 }, 100: { o: 150 },
};
/* v1.21.6: new cosmetics on tiers 51-100, ON TOP of what those tiers already give (the Orbs stay). Each is claimed on its own
   (claim key = track + (EXTRA_OFF + tier), e.g. f161 = tier 61's free extra), so people who already claimed a tier still get it. */
const EXTRA_OFF = 100;
const EXTRA = {
  f: { 51: 'ns_wfmint', 57: 'bb_wfpine', 63: 'np_wfcookies', 69: 'fr_wfsnowy', 77: 'deco_wfelfhat', 83: 'fx_wfbokeh', 91: 'th_wfcranberry', 99: 'deco_wfsnowfox' },
  g: { 53: 'bb_wfnight', 58: 'np_wfnorthstar', 66: 'fr_wfstar', 73: 'th_wfstarlit', 78: 'fx_wfstarfall', 87: 'deco_wfaurorahalo', 93: 'ns_wfstarlight', 100: 'fx_wfsleighride' },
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
  /* v1.14 */
  { id: 'hourly3', n: 3, t: 'Collect 3 hourly gifts' },
  { id: 'chat20', n: 20, t: 'Earn 20 Snowflakes from chatting' },
  { id: 'chans2', n: 2, t: 'Chat in 2 different ICH channels' },
  { id: 'snowpals2', n: 2, t: 'Hit 2 different people with snowballs' },
  { id: 'emoji1', n: 1, t: 'Use a Winterfest emoji in a message' },
  { id: 'wear1', n: 1, t: 'Wear a Winterfest cosmetic' },
  { id: 'claim1', n: 1, t: 'Claim a Christmas Pass reward' },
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
  { id: 'hourly20', n: 20, t: 'Collect 20 hourly gifts' },
  { id: 'claims6', n: 6, t: 'Claim 6 Christmas Pass rewards' },
];
const WEEKLY_ROTA = [['days5', 'hourly20', 'rx20'], ['streak7', 'snow15', 'claims6'], ['quests8', 'msgs100', 'hourly20'], ['days5', 'doors5', 'claims6'], ['rx20', 'streak7', 'hourly20']];

/* ================= "active most days" estimate (shown in Owner Tools; the tests check a regular player finishes) ================= */
const ESTIMATE = {
  activeDays: 22, of: 27,                       // Dec 5 - Dec 31, active on 22 of the 27 days
  perActiveDay: { chat: 60, login: 30, quests: 90, advent: 16, snowballs: 15 },   // login: ~10 + an average streak bonus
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
/* v1.20: bonus tiers give what FREE lists for them (51-60 always gave 100 Orbs, so their emoji / decoration never came) */
/* v1.20.1: the Gold track goes all the way to 80 too */
const extraOf = (track, n) => { const e = EXTRA[track === 'g' ? 'g' : 'f']; return e && e[n] ? { i: e[n], extra: true } : null };
/* v1.21.6: tiers above EXTRA_OFF are the extras (tier 161 = tier 61's extra) */
const rewardOf = (track, n) => n > EXTRA_OFF ? (n <= EXTRA_OFF + MAX_TIER ? extraOf(track, n - EXTRA_OFF) : null) :
  track === 'g' ? (n <= MAX_TIER ? GOLD[n] || null : null) : (n <= EVENT.pass.tiers ? FREE[n] || null : (n <= MAX_TIER ? FREE[n] || { o: EVENT.pass.bonusOrbs } : null));
const loginSf = streak => EVENT.login.base + Math.min(EVENT.login.bonusCap, EVENT.login.perDay * Math.max(0, streak - 1));
const meterBonus = (pct) => EVENT.meter.steps.filter(([p]) => pct >= p);
const weeklyFor = w => (WEEKLY_ROTA[((w % WEEKLY_ROTA.length) + WEEKLY_ROTA.length) % WEEKLY_ROTA.length] || []).map(id => WEEKLY.find(q => q.id === id)).filter(Boolean);
/* the advent door you can open on day t (1-25 in December, else 0) */
const adventToday = t => { const c = centralDate(t); return c.m === 12 && c.d <= EVENT.advent.doors ? c.d : 0 };
const doorDay = n => dayKey(ct(2026, 12, n, 12, 0));
/* can door n be opened on day d? For missedDays after its own day; doors 24 and 25 until the event ends (v1.26.1: they didn't
   open on Christmas Eve and Christmas Day). The rules check the same. */
const doorOpen = (n, d) => { const late = d - doorDay(n); return late >= 0 && (n >= EVENT.advent.specialFrom || late <= EVENT.advent.missedDays) };
/* a message "counts" only with 3+ distinct real words (letters, 2+ long, not "aaaa", not links / mentions / emoji codes) */
const realWords = text => { const out = new Set(); String(text || '').toLowerCase().replace(/https?:\/\/\S+|<[^>]*>|:[a-z0-9_]+:|@\S+/g, ' ').split(/\s+/).forEach(w => {
  w = w.replace(/^[^a-z]+|[^a-z']+$/g, ''); if (w.length >= 2 && /^[a-z][a-z']*$/.test(w) && !/^(.)\1+$/.test(w)) out.add(w); else if (w === 'i' || w === 'a') out.add(w) }); return out.size };
const normText = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/* is the event running at time t, given the live overrides {start,end,paused} the backend publishes */
const phase = (t, live) => { const s = (live && live.start) || EVENT.start, e = (live && live.end) || EVENT.end;
  return t < s ? 'soon' : t <= e ? 'live' : t <= e + EVENT.recapDays * DAY ? 'recap' : 'over' };

/* ================= v1.18 the Christmas Wheel ================= */
/* winter roles for the ICH server (won on the wheel, kept for good; shown in the member list like the Daily Spin flairs) */
const ROLES = {
  snowangel: { name: 'Snow Angel', color: '#bfe6ff' },
  jollyelf:  { name: 'Jolly Elf', color: '#43c46b' },
  reindeer:  { name: 'Reindeer Rider', color: '#d08a4c' },
  sugarplum: { name: 'Sugarplum Fairy', color: '#ff7eb6' },
  frost:     { name: 'Jack Frost', color: '#5fb3ff' },
  northstar: { name: 'North Star', color: '#ffd54a' },
  /* v1.20: light blue, only until the end of Christmas Day (wheel 4%, the Snowflake Shop, or given by 3000) */
  special:   { name: 'Special Snowflake', color: '#8fd8ff', until: ct(2026, 12, 26, 0, 0) },
  /* v1.21: the Snowflake Shop's Hot Chocolate role */
  cocoa:     { name: 'Hot Chocolate', color: '#b5713f' },
  /* v1.30.5: only for the top 10 of the event, given by honors(). Not on the wheel, not in the shop. */
  top10:     { name: 'Winterfest 2026 Top 10', color: '#8fd8ff', rank: true, look: { c2: '#ffffff', c3: '#b9a2ff', fx: 'shine', ic: '❄️' } },
};
/* prizes: o = Orbs, s = Snowflakes, r = a winter role, i = an item (b = the badge key when the item is a badge) */
const WHEEL_PRIZES = {
  o25: { o: 25 }, o50: { o: 50 }, o100: { o: 100 }, o250: { o: 250 },
  s30: { s: 30 }, s60: { s: 60 }, s120: { s: 120 },
  rspecial: { r: 'special' }, rsnowangel: { r: 'snowangel' }, rjollyelf: { r: 'jollyelf' }, rreindeer: { r: 'reindeer' }, rsugarplum: { r: 'sugarplum' }, rfrost: { r: 'frost' }, rnorthstar: { r: 'northstar' },
  blucky: { i: 'bd_wf26lucky', b: 'wf26lucky' }, bbell: { i: 'bd_wf26bell', b: 'wf26bell' }, belf: { i: 'bd_wf26elf', b: 'wf26elf' },
  ewheel: { i: 'em_wfwheel' }, eelf: { i: 'em_wfelf' },
};
/* the wheel, clockwise from the top: [prize, slots]. 50 slots of 2% each; a prize's chance = its slots x 2%. */
const WHEEL = [['o25', 2], ['rspecial', 2], ['rsnowangel', 2], ['s30', 4], ['o50', 3], ['bbell', 2], ['s60', 3], ['o100', 2],
  ['rjollyelf', 2], ['o25', 4], ['ewheel', 1], ['s30', 4], ['rnorthstar', 1], ['o50', 3], ['blucky', 1],
  ['s60', 2], ['rreindeer', 2], ['o250', 1], ['s120', 2], ['belf', 2], ['o100', 1], ['rsugarplum', 2], ['eelf', 1], ['rfrost', 1]];
const WHEEL_SLOTS = []; WHEEL.forEach(([p, n]) => { for (let i = 0; i < n; i++) WHEEL_SLOTS.push(p) });
if (WHEEL_SLOTS.length !== EVENT.wheel.slots) throw new Error('the Christmas Wheel needs exactly ' + EVENT.wheel.slots + ' slots');
const hourKey = t => Math.floor(t / HOUR);                                  // whole clock hours (Central is a whole-hour offset)
const wheelSlot = t => ((Math.floor(t) % EVENT.wheel.slots) + EVENT.wheel.slots) % EVENT.wheel.slots;   // the spin's server time picks the slot
const wheelPrize = t => WHEEL_PRIZES[WHEEL_SLOTS[wheelSlot(t)]];
const wheelOdds = id => WHEEL_SLOTS.filter(x => x === id).length / EVENT.wheel.slots;
/* v1.18.6: how many times Snowflakes and Orbs count at time t (1, the boost's x, or dayX on Christmas Day) */
const boostAt = t => { const b = EVENT.boost; if (!b) return 1; return t >= b.day[0] && t < b.day[1] ? b.dayX : (t >= b.from && t <= EVENT.end ? b.x : 1) };
/* ...and for Orbs (ox before / after, dayOx on Christmas Day; not for the Pass) */
const orbBoostAt = t => { const b = EVENT.boost; if (!b) return 1; return t >= b.day[0] && t < b.day[1] ? (b.dayOx || b.dayX) : (t >= b.from && t <= EVENT.end ? (b.ox || b.x) : 1) };
const giftNow = t => !!EVENT.gift && t >= EVENT.boost.day[0] && t < EVENT.boost.day[1];
const dateBadgeNow = (k, t) => { const w = EVENT.dateBadges[k]; return !!w && t >= w[0] && t < w[1] };
/* what the database rules read (3000's page writes it into xmas/rw with the Pass table): k<slot> = the slot's prize,
   bx/<badge> = a limited-time badge's window {a, b} or the spins it needs {k} */
const wheelTable = () => { const out = { bx: {} }; WHEEL_SLOTS.forEach((p, i) => { out['k' + i] = Object.assign({}, WHEEL_PRIZES[p]) });
  Object.entries(EVENT.dateBadges).forEach(([k, w]) => { out.bx[k] = { a: w[0], b: w[1] } });
  EVENT.wheel.spinBadges.forEach(([n, k]) => { out.bx[k] = { k: n } }); return out };

/* ================= v1.20 the Snowflake Shop =================
   Spend Snowflakes on winter roles and Winterfest items. Spending never costs Pass tiers: the Pass counts every Snowflake
   you EARNED (sf); the shop spends from what's left (sf - sx). 3000's page writes the prices to xmas/sp (the rules read
   them there). key: 'r_<role>' for a role, else an item id. Prices are in Snowflakes. */
const SHOP = {
  r_special: 1200, r_snowangel: 1500, r_jollyelf: 1500, r_reindeer: 1800, r_sugarplum: 1800, r_frost: 2200, r_northstar: 3000, r_cocoa: 1600,
  em_wfbell: 250, em_wfmitten: 250, em_wfcane: 250, em_wfsock: 250, em_wfsled: 300, em_wfmoon: 300, em_wfwheel: 400, em_wfelf: 400,
  em_wfglobe: 300, em_wfmistletoe: 300, em_wfreindeer: 300, em_wfsantahat: 300,
  deco_wfsnowfall: 1600, deco_wfwreath: 2200, deco_wfsleigh: 2600, np_wfgarland: 2000, fx_wffireworks: 2400, fr_wfornament: 1400, bb_wfgold: 1200, bb_wfpurple: 1500,
  /* v1.21.6: 41 new Christmas exclusives */
  deco_wfcandyhalo: 2200, deco_wfgingerhouse: 2600, deco_wfpolarbear: 2800, deco_wfcocoa: 1800, deco_wfbellring: 2000, deco_wfstocking: 1800, deco_wficecrown: 3000, deco_wfbaubles: 2400, deco_wfflakecrown: 2600,
  fx_wfsnowglobe: 2800, fx_wfcandyrain: 2400, fx_wfbaubledrop: 2600, fx_wfcrystal: 2600, fx_wffairy: 2400, fx_wfgingerrun: 2800, fx_wfhearth: 2600, fx_wffrost: 3000,
  np_wfsweater: 2000, np_wfvillage: 2400, np_wfreindeer: 2200, np_wfpeppermint: 1800, np_wficicles: 2000, np_wfbaubles: 2000,
  ns_wfholly: 1600, ns_wfcocoa: 1400, ns_wfsnowy: 1600, ns_wfember: 1800, ns_wfruby: 1800, ns_wfmidnight: 1800,
  fr_wfcandy: 1400, fr_wfwreath: 1400, fr_wfruby: 1600, fr_wfaurora: 1800,
  bb_wfcocoa: 1100, bb_wfmint: 1100, bb_wfruby: 1200, bb_wfcandy: 1300,
  th_wfcocoa: 1500, th_wfmint: 1500, th_wfruby: 1600, th_wffrost: 1600,
};
const XMAS = { SHOP, EXTRA, EXTRA_OFF, extraOf, EVENT, boostAt, orbBoostAt, giftNow, ROLES, WHEEL, WHEEL_PRIZES, WHEEL_SLOTS, hourKey, wheelSlot, wheelPrize, wheelOdds, dateBadgeNow, wheelTable, ITEMS, EMOJI, ADVENT_EMOJI, FREE, GOLD, DAILY, WEEKLY, WEEKLY_ROTA, ESTIMATE, HOUR, DAY, MAX_TIER, CUM,
  dayKey, dayStart, weekKey, weekStart, centralDate, tierCost, needFor, tierOf, rewardOf, loginSf, meterBonus, weeklyFor, adventToday, doorDay, doorOpen, realWords, normText, phase, ct };
if (typeof module !== 'undefined' && module.exports) module.exports = XMAS;
else { root.ICH = root.ICH || {}; root.ICH.XMAS = XMAS }
})(typeof window !== 'undefined' ? window : this);
