/* tests/rules.stags.test.js - v1.21.4 one server per tag (stagOwn/<TAG>); servers that already share a tag keep it.
 *   node tests/rules.stags.test.js */
'use strict';
const fs = require('fs'), path = require('path');
const { makeSim } = require('./rulesim');
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase', 'rules.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('  ✗ ' + name + (extra ? ' :: ' + extra : '')) } };
const T = Date.UTC(2026, 11, 19, 18, 0, 0);
const users = { 101: 'alice', 102: 'bob', 3000: 'suki' }, seed = { users: {}, idToUid: {}, uidToId: {}, owners: {},
  servers: { s1: { name: 'Goats', ownerId: 101, createdAt: 1, tag: 'GOAT', tagC: '#ff0000' }, s2: { name: 'Goats too', ownerId: 101, createdAt: 2, tag: 'goat' }, s3: { name: 'Bob', ownerId: 102, createdAt: 3 } } };
for (const [id, n] of Object.entries(users)) { seed.users[id] = { username: n, createdAt: 1 }; seed.idToUid[id] = 'u' + id; seed.uidToId['u' + id] = +id }
const sim = makeSim(RULES, seed);
const u = (who, up) => sim.update(who, up, T);
/* before 3000's page registers anything */
let r = u('u101', { 'servers/s2/tagC': '#00ff00', 'servers/s2/tag': 'goat' }); ok(r.ok, 'a server that already had GOAT keeps it (and can change its colour)', r.why);
r = u('u101', { 'servers/s2/tag': 'GOAT' }); ok(r.ok, '…or just its letter case', r.why);
ok(!u('u102', { 'servers/s3/tag': 'GOAT' }).ok, 'a new tag without a claim is refused');
/* 3000 registers the existing tags */
r = u('u3000', { 'stagOwn/GOAT': 's1' }); ok(r.ok, '3000 registers GOAT for the oldest server', r.why);
ok(sim.read('u102', 'stagOwn/GOAT', T) && !sim.read(null, 'stagOwn/GOAT', T), 'signed-in people read the claims (not signed out)');
ok(!u('u102', { 'stagOwn/GOAT': 's3' }).ok, 'bob can’t take GOAT while s1 uses it');
ok(!u('u102', { 'stagOwn/GOAT': 's3', 'servers/s3/tag': 'GOAT' }).ok, '…not even in one update');
ok(!u('u102', { 'stagOwn/GOAT': null }).ok, 'bob can’t delete s1’s claim');
ok(!u('u102', { 'stagOwn/WOLF': 's1' }).ok, 'bob can’t claim a tag for a server he doesn’t own');
ok(!u('u102', { 'stagOwn/goat': 's3' }).ok, 'claims are upper-case only');
/* a free tag */
r = u('u102', { 'stagOwn/FOX': 's3' }); ok(r.ok, 'bob claims FOX for his server', r.why);
r = u('u102', { 'servers/s3/tag': 'fox' }); ok(r.ok, '…then sets it (any letter case)', r.why);
r = u('u102', { 'stagOwn/BEAR': 's3', 'servers/s3/tag': 'BEAR' }); ok(r.ok, 'claim + tag in one update works too', r.why);
/* s3 moved on to BEAR, so FOX is free again even though bob didn't release it */
r = u('u101', { 'stagOwn/FOX': 's1' }); ok(r.ok, 'a tag its server stopped using can be claimed by another server', r.why);
ok(!u('u101', { 'stagOwn/BEAR': 's1' }).ok, 'BEAR (in use by s3) can’t be taken');
r = u('u102', { 'stagOwn/BEAR': null }); ok(r.ok, 'a server’s owner can release its own claim', r.why);
/* site owners can always fix things; ICH's claim is theirs alone */
r = u('u3000', { 'stagOwn/SUKI': 'ich' }); ok(r.ok, '3000 claims ICH’s own tag', r.why);
ok(!u('u102', { 'stagOwn/ZZZ': 'ich' }).ok, 'nobody else can claim for ICH');
ok(!u('u102', { 'stagOwn/SUKI': null }).ok, 'nobody else can release ICH’s claim');
/* a deleted server's leftover claim: anyone may clear it */
r = u('u3000', { 'stagOwn/OLD': 's9' }); ok(r.ok, '(a claim for a server that’s gone)', r.why);
r = u('u102', { 'stagOwn/OLD': null }); ok(r.ok, 'anyone can clear a deleted server’s leftover claim', r.why);
ok(!u('u102', { 'stagOwn/GOAT': null }).ok, '…but not a live server’s');
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
