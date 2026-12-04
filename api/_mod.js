/* op 'm'   Authorization: Bearer <ID token>   body {action, target, why}
 *   ipblock   after a staff member banned / suspended / deleted someone: block that person's network(s) from chatting
 *             in the official server for ipBlockMs (default 1 hour). It re-checks the database first, so it can only
 *             ever block someone who really is banned / suspended / deleted, and only if the caller may do that.
 *   ipunblock after an unban / unsuspend: lift the blocks that account caused. */
const L = require('./_lib');

/* v1.11: a timeout blocks the network too (mods and up); bans: admins and up; suspensions / deletions: owners */
const MAY = { mute: ['mod', 'admin', 'owner', 'super'], icban: ['admin', 'owner', 'super'], suspend: ['owner', 'super'], delete: ['owner', 'super'] };
async function stateHolds(why, target) {
  if (why === 'mute') { const v = await L.get('muted/' + target); return typeof v === 'number' && v > Date.now(); }
  if (why === 'icban') return (await L.get('ich2/bans/ich/' + target)) != null;
  if (why === 'suspend') return (await L.get('banned/' + target)) === true;
  if (why === 'delete') return (await L.get('users/' + target + '/deleted')) === true;
  return false;
}
module.exports = async (req, res, body) => {
  if (L.limited('m:' + L.clientIp(req), 60, 60e3)) return L.send(res, 429, { ok: false, reason: 'slow' });
  const tok = await L.verify(req);
  if (!tok) return L.send(res, 401, { ok: false, reason: 'auth' });
  const me = await L.idOfUid(tok.uid);
  if (me == null) return L.send(res, 403, { ok: false, reason: 'noaccount' });
  const myRole = await L.role(me), target = String(body.target || '').replace(/[^0-9]/g, '');
  if (!target) return L.send(res, 400, { ok: false, reason: 'target' });
  if (!L.isStaffRole(myRole)) return L.send(res, 403, { ok: false, reason: 'forbidden' });
  const tRole = await L.role(target);
  if (tRole === 'super' || tRole === 'owner' || (tRole === 'admin' && (myRole === 'admin' || myRole === 'mod')) || (tRole === 'mod' && myRole === 'mod')) return L.send(res, 403, { ok: false, reason: 'protected' });
  const c = await L.cfg(), t = Date.now();

  if (body.action === 'ipblock') {
    const why = String(body.why || '');
    if (!MAY[why] || !MAY[why].includes(myRole)) return L.send(res, 403, { ok: false, reason: 'forbidden' });
    if (!(await stateHolds(why, target))) return L.send(res, 409, { ok: false, reason: 'not-banned' });
    const nets = await L.networksOf(target);
    const n = await L.blockHashes(nets.safe, { until: t + c.ipBlockMs, uid: target, by: me, why });
    await L.autoLog({ kind: 'ipblock', uid: Number(target), by: Number(me), why, nets: n, skippedStaffNets: nets.all.length - nets.safe.length, until: t + c.ipBlockMs });
    return L.send(res, 200, { ok: true, blocked: n, until: n ? t + c.ipBlockMs : 0, skipped: nets.all.length - nets.safe.length });
  }
  if (body.action === 'ipunblock') {
    if (!['mod', 'admin', 'owner', 'super'].includes(myRole)) return L.send(res, 403, { ok: false, reason: 'forbidden' });
    /* a mod lifting a timeout never lifts a ban's or a suspension's network block */
    if (myRole === 'mod' && ((await L.get('ich2/bans/ich/' + target)) != null || (await L.get('banned/' + target)) === true)) return L.send(res, 200, { ok: true, lifted: 0 });
    const snap = await L.db().ref('sec/ipBlocks').orderByChild('uid').equalTo(Number(target)).get();
    const up = {}; const v = snap.val() || {};
    Object.keys(v).forEach(h => { up['sec/ipBlocks/' + h] = null });
    if (Object.keys(up).length) await L.db().ref().update(up);
    return L.send(res, 200, { ok: true, lifted: Object.keys(up).length });
  }
  L.send(res, 400, { ok: false, reason: 'action' });
};
