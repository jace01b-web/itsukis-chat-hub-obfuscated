/* GET /api/sentinel  (also called by the daily Vercel cron): run the auto-mod pass and the clean-up now. */
const L = require('./_lib');
const { tick, prune } = require('./_sentinel');
module.exports = L.route(async (req, res) => {
  if (L.limited('sn:' + L.clientIp(req), 10, 60e3)) return L.send(res, 429, { ok: false, reason: 'slow' });
  const r = await tick({ budgetMs: 8000, force: false });
  const p = await prune({}).catch(() => null);
  L.send(res, 200, { ok: true, scan: r, pruned: p });
}, { method: 'GET' });
