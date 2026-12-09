/* tests/rules.theme.test.js - v1.19.1: a Winterfest profile theme you unlocked can be saved without Nitro.
 *   node tests/rules.theme.test.js
 * Before v1.19.1 the page saved the theme as a list [a,b]; the rules only take a non-Nitro theme as "#a,#b", so it was refused
 * ("Couldn't save: profile theme. The database refused it"). The page now writes the string for Winterfest themes. */
'use strict';
const fs = require('fs'), path = require('path');
const { makeSim } = require('./rulesim');
const X = require('../api/_xmas_config.js');
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase', 'rules.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('  ✗ ' + name + (extra ? ' :: ' + extra : '')) } };
const T0 = Date.UTC(2026, 11, 10, 18, 0, 0);
const thc = {}; Object.entries(X.ITEMS).forEach(([id, it]) => { if (it.type === 'th' && it.grad) thc[it.grad.slice(0, 2).join(',').replace(/#/g, '').replace(',', '_')] = id });
const seed = () => ({
  uidToId: { u101: 101, u102: 102, u3000: 3000 }, idToUid: { 101: 'u101', 102: 'u102', 3000: 'u3000' },
  users: { 101: { username: 'faith' }, 102: { username: 'nitro' }, 3000: { username: 'suki' } },
  mvp: { 102: 1 }, sec: { cfg: {} }, xmas: { rw: { thc } },
  ich2: { inventory: { 101: { th_wfnight: { at: T0 - 1 }, th_wfcandy: { at: T0 - 1 } } } },
});
const NIGHT = X.ITEMS.th_wfnight.grad, CANDY = X.ITEMS.th_wfcandy.grad, PINE = X.ITEMS.th_wfpine.grad;
const str = g => g[0] + ',' + g[1];
const w = (sim, who, id, v) => sim.update(who, { ['ich2/users/' + id + '/themeColors']: v }, T0);

{ const s = makeSim(RULES, seed());
  ok(!w(s, 'u101', 101, NIGHT.slice()).ok, 'the old way (a list) is refused without Nitro: the bug in the video');
  const r = w(s, 'u101', 101, str(NIGHT)); ok(r.ok, 'Silent Night as "#a,#b": saved without Nitro (they own it)', r.why);
  ok(w(s, 'u101', 101, str(CANDY)).ok, 'Candy Cane too');
  ok(!w(s, 'u101', 101, str(PINE)).ok, 'Evergreen, not owned: refused');
  ok(!w(s, 'u101', 101, '#1b0505,#c40000').ok, 'a Nitro theme (Ember) as a string: refused without Nitro');
  ok(!w(s, 'u101', 101, ['#1b0505', '#c40000']).ok, 'a Nitro theme (Ember) as a list: refused without Nitro');
  ok(!w(s, 'u102', 101, str(NIGHT)).ok, 'nobody else can set it on your profile');
  ok(w(s, 'u101', 101, null).ok, 'removing your theme is fine'); }
{ const s = makeSim(RULES, seed());
  ok(w(s, 'u102', 102, ['#1b0505', '#c40000']).ok, 'Nitro: any theme as a list');
  ok(w(s, 'u102', 102, str(NIGHT)).ok, 'Nitro: a Winterfest theme as a string is fine too'); }

console.log('rules.theme: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
