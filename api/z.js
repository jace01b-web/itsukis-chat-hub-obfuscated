/* api/z.js - the ONE public address of the ICH security backend (v1.11). Every call is a POST with an op code:
 *   s session   r register (sign-up ticket)   m moderation network blocks   o owner tools (3000)   p extra password
 *   i network fingerprint (no sign-in needed)
 * GET runs the auto-mod + clean-up pass (the daily Vercel cron calls it). The handlers live in the _*.js files next to this
 * one, which Vercel never serves on their own. */
'use strict';
const L = require('./_lib');
const OPS = { s: './_session', r: './_register', m: './_mod', o: './_owner', p: './_pin', i: './_ipcheck' };
module.exports = async (req, res) => {
  L.cors(res);
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  try {
    if (req.method === 'GET') return await require('./_cron')(req, res, {});
    if (req.method !== 'POST') return L.send(res, 405, { ok: false });
    const body = await L.readBody(req), op = OPS[String(body && body.o || '')];
    if (!op) return L.send(res, 404, { ok: false });
    await require(op)(req, res, body);
  } catch (e) { console.error('[ich-api]', e && e.stack || e); if (!res.writableEnded) L.send(res, 500, { ok: false, reason: 'server' }); }
};
