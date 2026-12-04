/* op 'p' - the "Extra Password": an optional 6-digit code asked for at every sign-in.
 *   status            {on, verified}  verified = this sign-in (the ID token's auth_time) already passed the code
 *   set   {pin, old}  turn it on / change it (old needed when it's already on)
 *   off   {pin}       turn it off
 *   verify {pin}      after signing in: marks this sign-in as passed (sec/pinok/<uid>/<auth_time>), which the database
 *                     rules ask for before chat, profile, friend-request and Orbs writes once sec/pinOn/<id> exists
 * The code is stored only as a salted PBKDF2 hash that no page can read (sec/pin has no client rule). 5 wrong tries lock
 * it for 15 minutes. Account 3000 can reset someone's code from Owner Tools (op 'o', action 'pinReset'). */
'use strict';
const crypto = require('crypto');
const L = require('./_lib');
const TRIES = 5, LOCK_MS = 15 * 60e3;
const hash = (pin, salt, id) => crypto.pbkdf2Sync(String(pin), salt + ':' + id + ':' + L.salt().slice(0, 16), 120000, 32, 'sha256').toString('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y) };
const okPin = p => typeof p === 'string' && /^\d{6}$/.test(p);
async function attempt(id, pin, rec) {
  const t = Date.now(), tp = 'sec/pinTry/' + id, tr = await L.get(tp) || { n: 0, at: 0 };
  if (tr.n >= TRIES && t - tr.at < LOCK_MS) return { ok: false, reason: 'locked', retryMin: Math.ceil((LOCK_MS - (t - tr.at)) / 60e3) };
  if (okPin(pin) && rec && same(hash(pin, rec.s, id), rec.h)) { await L.db().ref(tp).remove(); return { ok: true } }
  const n = (t - tr.at < LOCK_MS ? tr.n : 0) + 1;
  await L.db().ref(tp).set({ n, at: t });
  return n >= TRIES ? { ok: false, reason: 'locked', retryMin: 15 } : { ok: false, reason: 'wrong', left: TRIES - n };
}
module.exports = async (req, res, body) => {
  const ip = L.clientIp(req);
  if (L.limited('p:' + ip, 40, 60e3)) return L.send(res, 429, { ok: false, reason: 'slow' });
  const tok = await L.verify(req);
  if (!tok) return L.send(res, 401, { ok: false, reason: 'auth' });
  const id = await L.idOfUid(tok.uid);
  if (id == null) return L.send(res, 403, { ok: false, reason: 'noaccount' });
  const at = String(tok.auth_time || ''), rec = await L.get('sec/pin/' + id), op = String(body.op || '');
  const markOk = () => L.db().ref('sec/pinok/' + tok.uid + '/' + at).set(Date.now());
  if (op === 'status') {
    const v = rec ? (await L.get('sec/pinok/' + tok.uid + '/' + at)) != null : true;
    return L.send(res, 200, { ok: true, on: !!rec, verified: v });
  }
  if (op === 'verify') {
    if (!rec) return L.send(res, 200, { ok: true, on: false });
    const r = await attempt(id, body.pin, rec);
    if (r.ok) await markOk();
    return L.send(res, r.ok ? 200 : 403, r);
  }
  if (op === 'set') {
    if (!okPin(body.pin)) return L.send(res, 400, { ok: false, reason: 'format' });
    if (rec) { const r = await attempt(id, body.old, rec); if (!r.ok) return L.send(res, 403, r) }
    const s = crypto.randomBytes(16).toString('hex');
    await L.db().ref().update({ ['sec/pin/' + id]: { h: hash(body.pin, s, id), s, at: Date.now() }, ['sec/pinOn/' + id]: true, ['sec/pinok/' + tok.uid]: null });
    await markOk();
    return L.send(res, 200, { ok: true, on: true });
  }
  if (op === 'off') {
    if (!rec) return L.send(res, 200, { ok: true, on: false });
    const r = await attempt(id, body.pin, rec);
    if (!r.ok) return L.send(res, 403, r);
    await L.db().ref().update({ ['sec/pin/' + id]: null, ['sec/pinOn/' + id]: null, ['sec/pinok/' + tok.uid]: null, ['sec/pinTry/' + id]: null });
    return L.send(res, 200, { ok: true, on: false });
  }
  L.send(res, 400, { ok: false, reason: 'op' });
};
