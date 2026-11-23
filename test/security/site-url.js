#!/usr/bin/env node
/* test/security/site-url.js - v54.11: ICHUrl, the launcher / about:blank fix.
 *
 *     node test/security/site-url.js
 *
 * Loads the real js/core/config.js against a series of fake `location`s - the shapes ICH actually
 * runs in - and checks that invite links and API bases never come from the launcher window.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const pre = require('./preflight.js');
const ROOT = path.resolve(__dirname, '..', '..');
const SRC = fs.readFileSync(path.join(ROOT, 'js/core/config.js'), 'utf8');
let checks = 0, fails = 0;
const ok = (n, c, x) => { checks++; if (!c) fails++; console.log((c ? '  PASS  ' : '  FAIL  ') + n + (c ? '' : '   <- ' + JSON.stringify(x))); };

function load(loc, cfg) {
  const sb = { location: loc, console, URL };
  vm.createContext(sb);
  vm.runInContext(SRC + '\n;this.ICHUrl=ICHUrl;this.CFG=CFG;', sb);
  Object.assign(sb.CFG, cfg || {});
  return sb;
}
const SITE = 'https://itsukis-chat-hub.vercel.app/';
const shapes = {
  'about:blank opened by the launcher (origin "null")': { protocol: 'about:', host: '', origin: 'null', pathname: 'blank', href: 'about:blank' },
  'about:blank inheriting the launcher origin (Chromium)': { protocol: 'about:', host: '', origin: 'https://launcher.example', pathname: 'blank', href: 'about:blank' },
  'blob: URL created by the launcher': { protocol: 'blob:', host: '', origin: 'https://launcher.example', pathname: 'https://launcher.example/uuid', href: 'blob:https://launcher.example/uuid' },
  'the launcher page itself, app written into it': { protocol: 'https:', host: 'launcher.example', origin: 'https://launcher.example', pathname: '/', href: 'https://launcher.example/' }
};
console.log('--- invite links never point at the launcher');
Object.keys(shapes).forEach(n => {
  const { ICHUrl } = load(shapes[n]);
  const u = ICHUrl.invite('ABCD1234');
  ok(n + ': invite uses SITE_URL', u === SITE + '#invite=ABCD1234', u);
  ok(n + ': not reported as the ICH site', ICHUrl.pageIsCanonical() === false);
  ok(n + ': API base is the configured deployment', ICHUrl.api('TOS_API') === 'https://itsukis-chat-hub.vercel.app', ICHUrl.api('TOS_API'));
});
console.log('--- the real site');
{
  const { ICHUrl } = load({ protocol: 'https:', host: 'itsukis-chat-hub.vercel.app', origin: 'https://itsukis-chat-hub.vercel.app', pathname: '/', href: SITE });
  ok('opened directly in a normal tab: canonical', ICHUrl.pageIsCanonical() === true);
  ok('invite link on the real site', ICHUrl.invite('ZZZZ') === SITE + '#invite=ZZZZ', ICHUrl.invite('ZZZZ'));
}
console.log('--- configuration edge cases');
{
  const { ICHUrl } = load(shapes['about:blank opened by the launcher (origin "null")'], { SITE_URL: '' });
  ok('no SITE_URL in about:blank: no link at all (never "null#invite=")', ICHUrl.invite('ABCD') === '', ICHUrl.invite('ABCD'));
}
{
  const { ICHUrl } = load(shapes['about:blank opened by the launcher (origin "null")'], { TOS_API: '/api' });
  ok('a RELATIVE API base is refused, not resolved against the launcher', ICHUrl.api('TOS_API') === '', ICHUrl.api('TOS_API'));
}
{
  const { ICHUrl } = load(shapes['about:blank opened by the launcher (origin "null")'], { TOS_API: 'https://x.vercel.app/', NSFW_API: '' });
  ok('an empty NSFW_API falls back to TOS_API', ICHUrl.api('NSFW_API') === 'https://x.vercel.app', ICHUrl.api('NSFW_API'));
  ok('missing endpoint is described as not deployed', /not deployed/.test(ICHUrl.explain(null, { status: 404 }, 'https://x.vercel.app').msg));
  ok('a network failure mentions CORS', /CORS/.test(ICHUrl.explain(new TypeError('Failed to fetch'), null, 'https://x.vercel.app').msg));
  ok('503 is reported as unconfigured', ICHUrl.explain(null, { status: 503 }, 'https://x').kind === 'unconfigured');
  ok('no base is reported as unconfigured', ICHUrl.explain(null, null, '').kind === 'unconfigured');
}
{
  const { ICHUrl } = load(shapes['the launcher page itself, app written into it'], { SITE_URL: 'javascript:alert(1)' });
  ok('a non-http SITE_URL is ignored', ICHUrl.invite('ABCD').indexOf('javascript:') !== 0, ICHUrl.invite('ABCD'));
}
{
  const { CFG } = load(shapes['the launcher page itself, app written into it']);
  /* v54.11.1: ON, for exactly the launcher's own address - never a wildcard, never 'null' */
  ok('the launcher handshake trusts only exact https origins (no *, no null)', Array.isArray(CFG.LAUNCHER_ORIGINS) &&
    CFG.LAUNCHER_ORIGINS.every(o => /^https:\/\/[a-z0-9.-]+$/i.test(o)) && JSON.stringify(CFG.LAUNCHER_ORIGINS) === JSON.stringify(['https://itsukis-chat-hub.vercel.app']), CFG.LAUNCHER_ORIGINS);
  ok('non-image uploads are OFF by default', CFG.FILE_UPLOADS_ENABLED === false);
}
pre.tally({ discovered: checks, executed: checks, passed: checks - fails, failed: fails, skipped: 0 });
console.log(fails ? 'RESULT: ' + fails + ' failure(s)' : 'RESULT: links and API calls use the ICH deployment, never the launcher');
process.exit(fails ? 1 : 0);
