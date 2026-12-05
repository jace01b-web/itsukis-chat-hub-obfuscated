/* GIF fallback for networks that block GIPHY (v1.12). Only used when the page can't reach GIPHY itself.
 *   POST {o:'g', q}         search (signed-in only) -> the same list the page builds from GIPHY's API
 *   GET  /api/z?g=<id>&s=t  one GIF image (s=t small thumbnail, otherwise the chat size), cached by Vercel's CDN
 * Only GIPHY ids go through it, and both are rate-limited per network, so it can't be used to fetch anything else. */
'use strict';
const L = require('./_lib');
const un = a => a.map(c => String.fromCharCode(c ^ 23)).join('');
/* the same key the page uses (config.js GIPHY_KEY); set GIPHY_KEY on Vercel to use a different one */
const KEY = () => process.env.GIPHY_KEY || un([101, 68, 113, 90, 120, 113, 122, 47, 117, 114, 71, 64, 124, 83, 47, 36, 98, 79, 82, 69, 103, 109, 94, 70, 46, 103, 93, 71, 94, 111, 113, 83]);
const ID = /^[A-Za-z0-9]{6,40}$/;
const cache = new Map();
async function search(req, res, body) {
  if (L.limited('gs:' + L.clientIp(req), 30, 60e3)) return L.send(res, 429, { ok: false, reason: 'slow' });
  const tok = await L.verify(req); if (!tok) return L.send(res, 401, { ok: false, reason: 'auth' });
  const q = String(body.q || '').trim().toLowerCase().slice(0, 50), k = q || '__trending';
  const hit = cache.get(k); if (hit && Date.now() - hit.t < 30 * 60e3) return L.send(res, 200, { ok: true, list: hit.list, cached: true });
  const u = q ? 'https://api.giphy.com/v1/gifs/search?api_key=' + KEY() + '&q=' + encodeURIComponent(q) + '&limit=24&rating=pg-13' : 'https://api.giphy.com/v1/gifs/trending?api_key=' + KEY() + '&limit=24&rating=pg-13';
  const r = await fetch(u); if (!r.ok) return L.send(res, 502, { ok: false, reason: r.status === 429 ? 'busy' : 'giphy' });
  const j = await r.json();
  const list = (j.data || []).map(g => { const f = g.images && (g.images.fixed_width || g.images.downsized) || {}, o = g.images && (g.images.downsized_medium || g.images.original) || f;
    return { id: g.id, title: String(g.title || 'GIF').slice(0, 120), thumb: f.url, url: o.url || f.url, w: +(o.width || f.width) || 300, h: +(o.height || f.height) || 200 } }).filter(g => g.thumb && ID.test(g.id));
  cache.set(k, { t: Date.now(), list }); if (cache.size > 300) cache.clear();
  return L.send(res, 200, { ok: true, list });
}
async function image(req, res, id, small) {
  L.cors(res);
  if (!ID.test(id)) { res.statusCode = 400; return res.end() }
  if (L.limited('gi:' + L.clientIp(req), 240, 60e3)) { res.statusCode = 429; return res.end() }
  const names = small ? ['200w.gif', '200.gif', 'giphy.gif'] : ['giphy-downsized-medium.gif', 'giphy-downsized.gif', 'giphy.gif'];
  for (const n of names) {
    const r = await fetch('https://i.giphy.com/media/' + id + '/' + n).catch(() => null);
    if (!r || !r.ok) continue;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) continue;
    res.statusCode = 200; res.setHeader('Content-Type', r.headers.get('content-type') || 'image/gif');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, immutable');
    return res.end(buf);
  }
  res.statusCode = 404; return res.end();
}
module.exports = search;
module.exports.image = image;
