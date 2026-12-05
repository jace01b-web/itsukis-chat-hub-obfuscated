/* tests/api.misc.test.js - v1.12 backend bits outside the event: the GIF fallback.   node tests/api.misc.test.js */
'use strict';
const path = require('path');
const { makeDb, fakeAuth } = require('./fakedb');
const L = require(path.join(__dirname, '..', 'api', '_lib.js'));
L._inject(makeDb({ uidToId: { u1: 1 }, idToUid: { 1: 'u1' }, users: { 1: { username: 'a' } } }), fakeAuth);
const handler = require(path.join(__dirname, '..', 'api', 'z.js'));
let pass = 0, fail = 0; const ok = (c, n) => { if (c) pass++; else { fail++; console.log('  ✗ ' + n) } };
const fetched = [];
global.fetch = async u => { fetched.push(u);
  if (/api\.giphy\.com/.test(u)) return { ok: true, status: 200, json: async () => ({ data: [{ id: 'abcDEF123', title: 'cat', images: { fixed_width: { url: 'https://media1.giphy.com/media/abcDEF123/200w.gif', width: 200, height: 150 }, downsized_medium: { url: 'https://media1.giphy.com/media/abcDEF123/giphy-downsized-medium.gif', width: 400, height: 300 } } }] }) };
  if (/i\.giphy\.com\/media\/abcDEF123\/200w\.gif/.test(u)) return { ok: true, status: 200, headers: { get: () => 'image/gif' }, arrayBuffer: async () => new Uint8Array([71, 73, 70]).buffer };
  return { ok: false, status: 404 } };
const run = async (req) => { let out = null, code = 0; const hdr = {}; await handler(req, { set statusCode(v) { code = v }, get statusCode() { return code }, setHeader(k, v) { hdr[k] = v }, end(b) { out = b } }); return { code: code || 200, out, hdr } };
(async () => {
  let r = await run({ method: 'POST', headers: { 'x-real-ip': '1.1.1.1' }, body: { o: 'g', q: 'cat' } });
  ok(r.code === 401, 'search needs sign-in');
  r = await run({ method: 'POST', headers: { authorization: 'Bearer tok:u1', 'x-real-ip': '1.1.1.1' }, body: { o: 'g', q: 'cat' } });
  const j = JSON.parse(r.out); ok(j.ok && j.list.length === 1 && j.list[0].id === 'abcDEF123' && /giphy\.com/.test(j.list[0].url), 'search returns GIPHY results through the backend');
  r = await run({ method: 'GET', url: '/api/z?g=abcDEF123&s=t', headers: { 'x-real-ip': '1.1.1.2' } });
  ok(r.code === 200 && Buffer.isBuffer(r.out) && r.out.length === 3 && /s-maxage/.test(r.hdr['Cache-Control']) && r.hdr['Access-Control-Allow-Origin'] === '*', 'image fallback streams the GIF with CDN caching');
  r = await run({ method: 'GET', url: '/api/z?g=../../etc', headers: { 'x-real-ip': '1.1.1.2' } });
  ok(r.code === 400, 'only GIPHY ids');
  ok(!fetched.some(u => !/giphy\.com/.test(u)), 'never fetches anything but GIPHY');
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) process.exit(1);
})().catch(e => { console.error(e); process.exit(1) });
