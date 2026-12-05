/* op 's'   Authorization: Bearer <Firebase ID token>   body {build}
 * The "handshake": the page proves who it is (ID token), says which build it is, and the backend - which sees the
 * real connection - answers with a short session that the database rules require before any message is accepted.
 * It also records the network (raw IP for account 3000 only), refuses builds that are too old, and nudges the auto-mod. */
const L = require('./_lib');
const { tick, prune } = require('./_sentinel');

module.exports = async (req, res, body) => {
  const ip = L.clientIp(req), h = L.ipHash(ip);
  if (L.limited('s:' + ip, 120, 60e3)) return L.send(res, 429, { ok: false, reason: 'slow' });
  const tok = await L.verify(req);
  if (!tok) return L.send(res, 401, { ok: false, reason: 'auth' });
  const id = await L.idOfUid(tok.uid);
  if (id == null) return L.send(res, 403, { ok: false, reason: 'noaccount' });
  if (L.limited('su:' + tok.uid, 20, 60e3)) return L.send(res, 429, { ok: false, reason: 'slow' });

  const c = await L.cfg(), t = Date.now();
  const build = Math.floor(+body.build || 0);
  const need = await L.requiredBuild(c);
  if (need && build < need) return L.send(res, 426, { ok: false, reason: 'old', need, build });

  const [banned, deleted] = await Promise.all([L.get('banned/' + id), L.get('users/' + id + '/deleted')]);
  if (banned === true || deleted === true) return L.send(res, 403, { ok: false, reason: 'suspended' });

  /* renewals from the same network inside 20 s don't rewrite anything */
  const cur = await L.get('sec/sess/' + tok.uid);
  let exp;
  if (cur && cur.h === h && cur.b === build && cur.exp - t > L.SESSION_MS - 20e3) exp = cur.exp;
  else {
    exp = t + L.SESSION_MS;
    await L.logIp(id, tok.uid, ip, h, req.headers['user-agent']);
    await L.db().ref('sec/sess/' + tok.uid).set({ h, b: build, exp, at: t, id: Number(id) });
  }
  /* v1.12: Winterfest daily login streak (once a day, never blocks the session) */
  try { await require('./_xmas').onSession(String(id), t) } catch (e) { console.error('[xmas] login', e && e.message) }
  const blk = await L.get('sec/ipBlocks/' + h);
  const blocked = blk && blk.until > t ? { until: blk.until, why: blk.why || '' } : null;
  await tick({ budgetMs: 2500 }).catch(e => console.error('[tick]', e && e.message));
  await prune({}).catch(() => null);   // hourly at most (it guards itself); keeps dead presence slots out of the online count
  L.send(res, 200, { ok: true, exp, now: t, h, blocked, lock: !!(c.lockdown || (c.lockUntil && c.lockUntil > t)), need: need || 0 });
};
