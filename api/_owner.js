/* op 'o'   Authorization: Bearer <ID token of account 3000>   body {action, ...}
 *   health        checks the backend is wired up (env vars, database write, IP hashing)
 *   purgeNames    find (and with dryRun:false disable) accounts whose username is a slur
 *   purgeNetwork  disable the accounts created from one network recently (a bot swarm)  {h, sinceMs, dryRun}
 *   trim          delete old logs now
 * Only account 3000 may call it. Reading raw IPs does not need this: account 3000's page reads sec/ipLog directly. */
const L = require('./_lib');
const { prune } = require('./_sentinel');

async function disable(ids, why) {
  const up = {}, done = [];
  for (const id of ids) {
    if ((await L.role(id)) !== 'member') continue;
    const [name, uid, u] = await Promise.all([L.get('users/' + id + '/username'), L.get('idToUid/' + id), L.get('users/' + id)]);
    up['users/' + id] = { username: 'Deleted User', deleted: true, createdAt: (u && u.createdAt) || Date.now() };
    up['banned/' + id] = true;
    up['ich2/suspensions/' + id] = { at: Date.now(), by: 3000, reason: String(why).slice(0, 100) };
    if (name) { up['usernames/' + String(name).toLowerCase()] = null; up['usernameLogin/' + String(name).toLowerCase()] = null }
    up['sec/pres/' + id] = null;
    done.push({ id, uid, name });
  }
  if (Object.keys(up).length) await L.db().ref().update(up);
  for (const d of done) { if (d.uid) { try { await L.authSvc().updateUser(d.uid, { disabled: true }) } catch (_) {} } }
  return done;
}

module.exports = async (req, res, body) => {
  const tok = await L.verify(req);
  if (!tok) return L.send(res, 401, { ok: false, reason: 'auth' });
  const me = await L.idOfUid(tok.uid);
  if (me !== L.SUPER_ID) return L.send(res, 403, { ok: false, reason: 'forbidden' });
  const act = body.action;

  if (act === 'health') {
    const checks = [];
    const add = (k, ok, msg) => checks.push({ k, ok: !!ok, msg });
    add('service account', !!process.env.FIREBASE_SERVICE_ACCOUNT, process.env.FIREBASE_SERVICE_ACCOUNT ? 'found' : 'FIREBASE_SERVICE_ACCOUNT is missing');
    try { await L.db().ref('sec/auto/health').set({ at: Date.now() }); add('database write', true, 'ok') } catch (e) { add('database write', false, String(e.message).slice(0, 100)) }
    add('IP salt', !!process.env.IP_SALT, process.env.IP_SALT ? 'custom' : 'using the default (set IP_SALT for extra safety)');
    const ip = L.clientIp(req); add('your IP is visible', ip && ip !== '0.0.0.0', ip ? 'ok' : 'could not read an IP');
    const l = await L.latestBuild(); add('GitHub version.json', !!l, l ? 'newest build ' + l.n : 'could not read it (forceLatest will do nothing)');
    /* v1.12: the Winterfest backend (op x) is deployed and can write its tree */
    try { const XM = require('./_xmas'), XC = require('./_xmas_config'), t0 = Date.now(), lv = await XM._t.live();
      await L.db().ref('xmas/staff/health').set({ at: t0 }); await L.db().ref('xmas/pub/live').set(lv);
      add('event backend', true, XC.EVENT.label + ' is ' + XC.phase(t0, lv) + (lv.paused ? ' (earning paused)' : '') + ', ends ' + new Date(lv.end).toISOString().slice(0, 16).replace('T', ' ') + ' UTC') }
    catch (e) { add('event backend', false, 'api/_xmas.js: ' + String(e && e.message || e).slice(0, 100)) }
    return L.send(res, 200, { ok: checks.filter(c => !/IP salt|GitHub/.test(c.k)).every(c => c.ok), checks, h: L.ipHash(ip) });
  }
  if (act === 'purgeNames') {
    const names = await L.get('usernames') || {};
    const hits = Object.entries(names).filter(([n]) => L.badName(n)).map(([, id]) => String(id));
    if (body.dryRun !== false) return L.send(res, 200, { ok: true, dryRun: true, count: hits.length, sample: hits.slice(0, 5) });
    const batch = hits.slice(0, 300), done = await disable(batch, 'Offensive username');
    await L.autoLog({ kind: 'purge', why: 'names', count: done.length, by: 3000 });
    return L.send(res, 200, { ok: true, disabled: done.length, remaining: Math.max(0, hits.length - batch.length) });
  }
  if (act === 'purgeNetwork') {
    const h = String(body.h || '').replace(/[^a-f0-9]/g, '');
    if (!h) return L.send(res, 400, { ok: false, reason: 'h' });
    const since = Date.now() - Math.min(+body.sinceMs || 86400e3, 30 * 86400e3);
    const users = await L.get('sec/ipUsers/' + h) || {};
    const ids = [];
    for (const id of Object.keys(users)) { const ca = await L.get('users/' + id + '/createdAt'); if (ca && ca >= since) ids.push(id) }
    if (body.dryRun !== false) return L.send(res, 200, { ok: true, dryRun: true, count: ids.length });
    const done = await disable(ids.slice(0, 300), 'Spam network');
    await L.autoLog({ kind: 'purge', why: 'network', count: done.length, by: 3000 });
    return L.send(res, 200, { ok: true, disabled: done.length, remaining: Math.max(0, ids.length - 300) });
  }
  if (act === 'trim') { const r = await prune({ force: true }); return L.send(res, 200, { ok: true, removed: r }) }
  /* v1.11: someone forgot their extra password - account 3000 turns it off for them (they sign in with just the password) */
  if (act === 'pinReset') {
    const id = String(body.id || '').replace(/[^0-9]/g, ''); if (!id) return L.send(res, 400, { ok: false, reason: 'id' });
    const uid = await L.get('idToUid/' + id);
    await L.db().ref().update({ ['sec/pin/' + id]: null, ['sec/pinOn/' + id]: null, ['sec/pinTry/' + id]: null, ...(uid ? { ['sec/pinok/' + uid]: null } : {}) });
    await L.autoLog({ kind: 'pinReset', uid: Number(id), by: 3000 });
    return L.send(res, 200, { ok: true });
  }
  L.send(res, 400, { ok: false, reason: 'action' });
};
