/* Surge Relay for Itsuki's Chat Hub (v1.20) - a free Google Apps Script that lets the Surge AI in ICH work on school
 * Chromebooks where every AI site is blocked. School filters almost never block script.google.com (schools run on
 * Google), and Google's servers make the call to Groq, so the Chromebook never talks to an AI site itself.
 *
 * SET UP (about 3 minutes, free, one time):
 *  1. Go to script.google.com (any Google account) > New project. Delete what's there and paste this whole file.
 *  2. Project Settings (gear) > Script Properties > Add property: GROQ_API_KEY = your Groq key (gsk_...). Save.
 *  3. Deploy > New deployment > type: Web app. Execute as: Me. Who has access: Anyone. Deploy, allow access.
 *  4. Copy the Web app URL (https://script.google.com/macros/s/.../exec) into js/core/config.js > AI > relay,
 *     then run tools/build_launch.py and upload. 3000 can also paste it live: Surge AI page > Routes (owner only).
 * Limits: Google allows ~20,000 fetches a day per account; this relay also caps itself at 150 answers a minute.
 * Answers come back whole (not word by word). Nothing is stored. */
var MODELS = ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'llama-3.1-8b-instant', 'meta-llama/llama-4-maverick-17b-128e-instruct', 'meta-llama/llama-4-scout-17b-16e-instruct'];
// v1.20.1: a message can be text or a list of parts (text + pictures as data: URLs, for the vision models)
function part_(p) {
  if (p && p.type === 'text') return { type: 'text', text: String(p.text || '').slice(0, 130000) };
  var u = p && p.type === 'image_url' && p.image_url ? String(p.image_url.url || '') : '';
  return /^data:image\/(jpeg|png|webp|gif);base64,/.test(u) && u.length <= 4200000 ? { type: 'image_url', image_url: { url: u } } : null;
}
function content_(c) { if (Object.prototype.toString.call(c) === '[object Array]') return c.map(part_).filter(function (x) { return x; }).slice(0, 6); return String(c || '').slice(0, 130000); }
function doGet() { return out({ ok: true, name: 'Surge Relay' }); }
function doPost(e) {
  var body; try { body = JSON.parse(e.postData.contents); } catch (x) { return out({ error: { message: 'Bad request' } }); }
  if (body && body.ping) return out({ ok: true, name: 'Surge Relay' });
  var key = PropertiesService.getScriptProperties().getProperty('GROQ_API_KEY');
  if (!key) return out({ error: { message: 'The relay has no GROQ_API_KEY yet (Project Settings > Script Properties).' } });
  var cache = CacheService.getScriptCache(), slot = 'm' + Math.floor(Date.now() / 60000), n = Number(cache.get(slot) || 0);
  if (n > 150) return out({ error: { message: 'Lots of people are asking right now. Try again in a minute.' }, status: 429 });
  cache.put(slot, String(n + 1), 120);
  if (body.model && MODELS.indexOf(body.model) < 0) return out({ error: { message: 'The model ' + String(body.model).slice(0, 80) + ' is not available on this relay.' }, status: 400 });
  var model = MODELS.indexOf(body.model) >= 0 ? body.model : MODELS[0];
  var msgs = (body.messages || []).slice(-20).map(function (m) { return { role: m.role === 'assistant' || m.role === 'system' ? m.role : 'user', content: content_(m.content) }; }).filter(function (m) { return m.content && m.content.length; });
  var r = UrlFetchApp.fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'post', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + key }, muteHttpExceptions: true,
    payload: JSON.stringify({ model: model, messages: msgs, temperature: 0.7, max_completion_tokens: 4096 }) });
  var code = r.getResponseCode(), j = {}; try { j = JSON.parse(r.getContentText()); } catch (x) {}
  if (code !== 200) return out({ error: { message: (j.error && j.error.message) || ('The AI service answered ' + code) }, status: code });
  return out({ text: (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '' });
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
