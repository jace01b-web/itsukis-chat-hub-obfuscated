/* tests/fakedb.js - a small in-memory stand-in for the firebase-admin Realtime Database (just what the api/ code uses):
 * ref(path).get/set/update/remove/transaction/push, and orderByChild/orderByKey/orderByValue + startAt/endAt/equalTo/
 * limitToFirst/limitToLast queries. {'.sv':'timestamp'} becomes Date.now(). Values are deep-copied in and out. */
'use strict';
const copy = v => v === undefined ? null : JSON.parse(JSON.stringify(v));
const parts = p => String(p || '').split('/').filter(Boolean);
function prune(o) { if (!o || typeof o !== 'object') return o; for (const k of Object.keys(o)) { o[k] = prune(o[k]); if (o[k] == null || (typeof o[k] === 'object' && !Object.keys(o[k]).length)) delete o[k] } return o }
const sv = v => { if (v && typeof v === 'object') { if (v['.sv'] === 'timestamp') return Date.now(); const o = Array.isArray(v) ? [] : {}; for (const k of Object.keys(v)) o[k] = sv(v[k]); return o } return v };
const keyCmp = (a, b) => { const na = /^-?\d+$/.test(a), nb = /^-?\d+$/.test(b); if (na && nb) return Number(a) - Number(b); if (na) return -1; if (nb) return 1; return a < b ? -1 : a > b ? 1 : 0 };
const rank = v => v == null ? 0 : v === false ? 1 : v === true ? 2 : typeof v === 'number' ? 3 : typeof v === 'string' ? 4 : 5;
const valCmp = (a, b) => { const ra = rank(a), rb = rank(b); if (ra !== rb) return ra - rb; if (ra === 3) return a - b; if (ra === 4) return a < b ? -1 : a > b ? 1 : 0; return 0 };
function makeDb(init) {
  const db = { root: copy(init || {}), writes: 0 };
  const read = p => { let o = db.root; for (const k of parts(p)) { if (o == null || typeof o !== 'object') return null; o = o[k] } return o === undefined ? null : o };
  const write = (p, v) => { db.writes++; if (db.onWrite) db.onWrite(parts(p).join('/')); const ks = parts(p); v = sv(copy(v)); if (!ks.length) { db.root = prune(v || {}); return }
    let o = db.root; for (const k of ks.slice(0, -1)) { if (o[k] == null || typeof o[k] !== 'object') o[k] = {}; o = o[k] }
    if (v == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v; db.root = prune(db.root) || {} };
  const snap = (key, v) => ({ key, val: () => copy(v), exists: () => v != null, forEach(fn) { if (v && typeof v === 'object') Object.keys(v).sort(keyCmp).forEach(k => fn(snap(k, v[k]))) } });
  function query(path, q) {
    const api = {
      orderByChild: k => query(path, Object.assign({}, q, { by: 'child', k })), orderByKey: () => query(path, Object.assign({}, q, { by: 'key' })),
      orderByValue: () => query(path, Object.assign({}, q, { by: 'value' })), startAt: v => query(path, Object.assign({}, q, { s: v })), endAt: v => query(path, Object.assign({}, q, { e: v })),
      equalTo: v => query(path, Object.assign({}, q, { s: v, e: v })), limitToFirst: n => query(path, Object.assign({}, q, { first: n })), limitToLast: n => query(path, Object.assign({}, q, { last: n })),
      async get() {
        const v = read(path); if (!q || (!q.by && !q.first && !q.last)) return snap(parts(path).pop() || null, v);
        if (!v || typeof v !== 'object') return snap(parts(path).pop(), null);
        const val = k => q.by === 'child' ? (v[k] && typeof v[k] === 'object' ? (v[k][q.k] === undefined ? null : v[k][q.k]) : null) : q.by === 'value' ? v[k] : k;
        let ks = Object.keys(v).sort((a, b) => q.by === 'key' || !q.by ? keyCmp(a, b) : (valCmp(val(a), val(b)) || keyCmp(a, b)));
        if (q.s !== undefined) ks = ks.filter(k => q.by === 'key' ? keyCmp(k, String(q.s)) >= 0 : valCmp(val(k), q.s) >= 0);
        if (q.e !== undefined) ks = ks.filter(k => q.by === 'key' ? keyCmp(k, String(q.e)) <= 0 : valCmp(val(k), q.e) <= 0);
        if (q.first) ks = ks.slice(0, q.first); if (q.last) ks = ks.slice(-q.last);
        const o = {}; ks.forEach(k => o[k] = v[k]); return snap(parts(path).pop(), ks.length ? o : null) },
    };
    return api;
  }
  let pushN = 0;
  function ref(path) {
    path = parts(path).join('/');
    const r = Object.assign(query(path, null), {
      key: parts(path).pop() || null, toString: () => path,
      child: c => ref(path + '/' + c),
      async set(v) { write(path, v) },
      async remove() { write(path, null) },
      async update(o) { for (const [k, v] of Object.entries(o)) write(path ? path + '/' + k : k, v) },
      async transaction(fn) { const cur = copy(read(path)); const nv = fn(cur); if (nv === undefined) return { committed: false, snapshot: snap(r.key, read(path)) }; write(path, nv); return { committed: true, snapshot: snap(r.key, read(path)) } },
      push() { const t = Date.now(); let id = '', n = t; const PC = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'; for (let i = 0; i < 8; i++) { id = PC.charAt(n % 64) + id; n = Math.floor(n / 64) } id += String(++pushN).padStart(12, '0'); return ref(path + '/' + id) },
    });
    return r;
  }
  db.ref = ref; db.read = p => copy(read(p)); db.write = write;
  return db;
}
const fakeAuth = { verifyIdToken: async tk => { const m = /^tok:(.+)$/.exec(tk); if (!m) throw new Error('bad token'); return { uid: m[1], auth_time: 1 } }, updateUser: async () => ({}) };
module.exports = { makeDb, fakeAuth };
