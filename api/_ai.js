/* api/_ai.js - v1.20 Surge AI through the ICH Vercel project (POST /api/z with {o:'a', model, messages}).
 * One more road to the AI for school Chromebooks: the address has no "openai" / "chat" in it and lives on the same
 * project as the launcher. Needs the env var GROQ_API_KEY on Vercel (Settings > Environment Variables > Redeploy).
 * Not streamed (the whole answer comes back at once). Light limits: 15 a minute per network, 120 a minute in all. */
'use strict';
const MODELS = ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'llama-3.1-8b-instant', 'meta-llama/llama-4-maverick-17b-128e-instruct', 'meta-llama/llama-4-scout-17b-16e-instruct'];
/* v1.20.1: a message can be text or a list of parts (text + up to 5 pictures as data: URLs, for the vision models) */
const part = p => p && p.type === 'text' ? { type: 'text', text: String(p.text || '').slice(0, 130000) }
  : p && p.type === 'image_url' && p.image_url && /^data:image\/(jpeg|png|webp|gif);base64,/.test(String(p.image_url.url || '')) && String(p.image_url.url).length <= 4.2e6 ? { type: 'image_url', image_url: { url: String(p.image_url.url) } } : null;
const content = c => Array.isArray(c) ? (a => a.length ? a : '')(c.map(part).filter(Boolean).slice(0, 6)) : String(c || '').slice(0, 130000);
const hits = new Map(); let all = { n: 0, reset: 0 };
const send = (res, code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
module.exports = async (req, res, body) => {
  const key = process.env.GROQ_API_KEY;
  if (body && body.ping) return send(res, 200, { ok: !!key, name: 'ICH AI relay' });
  if (!key) return send(res, 503, { error: { message: 'This server has no GROQ_API_KEY yet.' } });
  const now = Date.now(), ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'anon').split(',')[0].trim();
  let h = hits.get(ip); if (!h || now > h.reset) { h = { n: 0, reset: now + 60000 }; hits.set(ip, h); }
  if (now > all.reset) all = { n: 0, reset: now + 60000 };
  if (++h.n > 15 || ++all.n > 120) return send(res, 429, { error: { message: 'Slow down a little: try again in a minute.' } });
  if (hits.size > 5000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
  const msgs = (Array.isArray(body && body.messages) ? body.messages : []).slice(-20).map(m => ({ role: m && (m.role === 'assistant' || m.role === 'system') ? m.role : 'user', content: content(m && m.content) })).filter(m => m.content && m.content.length);
  if (!msgs.length) return send(res, 400, { error: { message: 'Nothing to answer.' } });
  const model = MODELS.includes(body.model) ? body.model : MODELS[0];
  if (body.model && !MODELS.includes(body.model)) return send(res, 400, { error: { message: 'The model ' + String(body.model).slice(0, 80) + ' is not available on this server.' } });
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ model, messages: msgs, temperature: 0.7, max_completion_tokens: 4096 }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return send(res, r.status === 429 ? 429 : r.status === 400 || r.status === 404 ? r.status : 502, { error: { message: (j.error && j.error.message) || ('The AI service answered ' + r.status) } });
    return send(res, 200, { text: (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '' });
  } catch (e) { return send(res, 502, { error: { message: 'Couldn’t reach the AI service.' } }); }
};
