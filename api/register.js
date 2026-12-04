/* POST /api/register   Authorization: Bearer <ID token of the just-created Firebase Auth user>   body {username}
 * Hands out the signup ticket (sec/reg/<uid>) that the database rules ask for before a new account number can be
 * claimed. Refuses during a lockdown, from networks that are signing up too fast, for slur names and old builds;
 * a refused signup's half-created Auth user is deleted. */
const L = require('./_lib');
const { tick } = require('./_sentinel');

/* fixed-window counter in the database; returns the new count */
async function bump(path, windowMs) {
  const t = Date.now(); let n = 0;
  await L.db().ref(path).transaction(cur => { cur = cur && t - cur.start < windowMs ? cur : { start: t, n: 0 }; cur.n++; n = cur.n; return cur });
  return n;
}
const reject = async (res, uid, code, reason, extra) => { try { await L.authSvc().deleteUser(uid) } catch (_) {} L.send(res, code, Object.assign({ ok: false, reason }, extra || {})) };

module.exports = L.route(async (req, res, body) => {
  const ip = L.clientIp(req), h = L.ipHash(ip);
  if (L.limited('r:' + ip, 30, 60e3)) return L.send(res, 429, { ok: false, reason: 'slow' });
  const tok = await L.verify(req);
  if (!tok) return L.send(res, 401, { ok: false, reason: 'auth' });
  if (await L.idOfUid(tok.uid) != null) return L.send(res, 200, { ok: true, existing: true });   // already has an account
  const c = await L.cfg(), t = Date.now();
  if (c.lockdown || (c.lockUntil && c.lockUntil > t)) return reject(res, tok.uid, 423, 'lockdown');
  const need = await L.requiredBuild(c), build = Math.floor(+body.build || 0);
  if (need && build < need) return reject(res, tok.uid, 426, 'old', { need });
  const key = String(tok.email || '').split('@')[0];
  if (!key || L.badName(key) || L.badName(body.username)) return reject(res, tok.uid, 422, 'name');

  if (await bump('sec/rl/reg/' + h + '/hour', 3600e3) > c.regPerIpHour) return reject(res, tok.uid, 429, 'ratelimit', { retryMin: 60 });
  if (await bump('sec/rl/reg/' + h + '/day', 86400e3) > c.regPerIpDay) return reject(res, tok.uid, 429, 'ratelimit', { retryMin: 1440 });
  /* a sudden wave of signups from everywhere: lock signups for 15 minutes on its own */
  if (await bump('sec/rl/regAll', 600e3) > c.spikeRegs) {
    await L.db().ref('sec/cfg/lockUntil').set(t + 15 * 60e3);
    await L.autoLog({ kind: 'lockdown', why: 'signup spike (' + c.spikeRegs + '+ in 10 min)', until: t + 15 * 60e3 });
    return reject(res, tok.uid, 423, 'lockdown');
  }
  await L.db().ref('sec/reg/' + tok.uid).set({ ok: true, at: t, exp: t + L.TICKET_MS, h });
  await L.db().ref('sec/regIp/' + tok.uid).set({ ip, at: t });
  await tick({ budgetMs: 1500 }).catch(() => {});
  L.send(res, 200, { ok: true, exp: t + L.TICKET_MS });
});
