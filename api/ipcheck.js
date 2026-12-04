/* GET /api/ipcheck -> {h}  (kept for compatibility with older builds; v1.10 uses /api/session instead) */
const L = require('./_lib');
module.exports = L.route(async (req, res) => {
  const ip = L.clientIp(req);
  if (L.limited('ipc:' + ip, 60, 60e3)) return L.send(res, 429, { ok: false, reason: 'slow' });
  L.send(res, 200, { ok: true, h: L.ipHash(ip) });
}, { method: 'GET' });
