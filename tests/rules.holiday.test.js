/* tests/rules.holiday.test.js - v1.21.3 holiday events: ich2/prefs/<id>/hol = {value: {<holiday>: {on, vol}}}, one rule for
 * every holiday, your own only.   node tests/rules.holiday.test.js */
'use strict';
const fs = require('fs'), path = require('path');
const { makeSim } = require('./rulesim');
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase', 'rules.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('  ✗ ' + name + (extra ? ' :: ' + extra : '')) } };
const T = Date.UTC(2026, 11, 19, 18, 0, 0);
const sim = makeSim(RULES, { users: { 101: { username: 'alice', createdAt: 1 }, 102: { username: 'bob', createdAt: 1 } }, idToUid: { 101: 'u101', 102: 'u102' }, uidToId: { u101: 101, u102: 102 } });
const w = (uid, v) => sim.update(uid, { 'ich2/prefs/101/hol': v }, T);
let r = w('u101', { value: { christmas: { on: true, vol: 35 } } }); ok(r.ok, 'save Christmas music on, 35%', r.why);
r = w('u101', { value: { christmas: { on: false, vol: 0 }, halloween: { on: true, vol: 100 } } }); ok(r.ok, 'any holiday id, no rules change (halloween)', r.why);
ok(sim.read('u101', 'ich2/prefs/101/hol', T), 'you read your own');
ok(!sim.read('u102', 'ich2/prefs/101/hol', T), 'nobody else reads it');
ok(!w('u102', { value: { christmas: { on: true } } }).ok, 'nobody else writes it');
ok(!w('u101', { value: { christmas: { on: 'yes' } } }).ok, 'on must be true/false');
ok(!w('u101', { value: { christmas: { vol: 50 } } }).ok, 'on is required');
ok(!w('u101', { value: { christmas: { on: true, vol: 101 } } }).ok, 'volume 0-100 (101 refused)');
ok(!w('u101', { value: { christmas: { on: true, vol: -1 } } }).ok, 'volume 0-100 (-1 refused)');
ok(!w('u101', { value: { christmas: { on: true, big: 'x'.repeat(5000) } } }).ok, 'nothing else can be stored per holiday');
ok(!w('u101', { value: { 'Xmas!': { on: true } } }).ok, 'holiday ids are short lower-case names');
ok(!w('u101', { value: { christmas: { on: true } }, junk: 1 }).ok, 'nothing else beside value');
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
