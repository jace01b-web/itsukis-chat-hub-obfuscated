/* test/security/integrity.js  (v54.11.1)
 *
 *     node test/security/integrity.js
 *
 * File-integrity checks for what gets pushed to GitHub. Offline; no browser.
 *   1. build.json matches the files on disk and the build label in index.html. A stale
 *      build.json makes every visitor's page treat the push as "a different version".
 *   2. The checksum in index.html (sig) and in tools/build-integrity.js are the SAME function,
 *      run over every file - if they ever drifted, every file would look mismatched.
 *   3. index.html's CSS/JS lists and js/manifest.js agree, and every listed file exists.
 *   4. firebase-rules.min.json parses to exactly firebase-rules.json, and the rollback copy exists.
 *   5. Every shipped .js file parses (syntax), and the single-file build is not stale.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const pre = require('./preflight.js');
const I = require('../../tools/build-integrity.js');
const ROOT = path.join(__dirname, '..', '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let checks = 0, fails = 0;
const ok = (n, c, x) => { checks++; if (!c) fails++; console.log((c ? '  PASS  ' : '  FAIL  ') + n + (c ? '' : '   <- ' + JSON.stringify(x).slice(0, 300))); };

console.log('--- build.json');
const html = rd('index.html');
const want = I.compute(ROOT);
let have = null; try { have = JSON.parse(rd('build.json')); } catch (_) {}
ok('build.json exists and parses', !!have);
ok('its build label is index.html’s', have && have.build === want.build, have && [have.build, want.build]);
const stale = have ? Object.keys(want.files).filter(f => have.files[f] !== want.files[f]) : ['(all)'];
ok('every listed file’s checksum is current (else run: npm run build:integrity)', !stale.length, stale);
ok('it lists nothing that is no longer loaded', have && Object.keys(have.files).every(f => want.files[f]), have && Object.keys(have.files).filter(f => !want.files[f]));

console.log('--- the page and the tool compute the same checksum');
{
  const m = /function norm\(t\)\{[^\n]*\}\n\s*function sig\(t\)\{[\s\S]*?\n  \}/.exec(html);
  ok('index.html contains sig()', !!m);
  if (m) {
    const sb = {}; vm.runInNewContext(m[0] + ';this.sig=sig;', sb);
    const diff = Object.keys(want.files).filter(f => sb.sig(rd(f)) !== I.sig(rd(f)));
    ok('the browser sig() equals the tool’s on all ' + Object.keys(want.files).length + ' files', !diff.length, diff);
    ok('CRLF line endings do not change the checksum', sb.sig('a\r\nb') === sb.sig('a\nb') && I.sig('a\r\nb') === I.sig('a\nb'));
    ok('a one-character edit does change it', sb.sig('a\nb') !== sb.sig('a\nc'));
  }
}

console.log('--- load lists');
{
  const sandbox = { window: {} }; vm.runInNewContext(rd('js/manifest.js'), sandbox);
  const M = sandbox.window.APP_MANIFEST;
  const L = I.loaderLists(html);
  ok('index.html CSS list === js/manifest.js css list (same order)', JSON.stringify(L.css) === JSON.stringify(M.css.map(f => 'css/' + f)), { idx: L.css.length, man: M.css.length });
  const special = new Set(['js/loader.js', 'js/manifest.js', 'js/early/anti-lag-boot.js', ...L.late]);
  const idxJs = new Set(L.js.filter(f => !special.has(f)));
  const manJs = new Set(M.js.map(f => 'js/' + f));
  ok('index.html prefetch list covers exactly the manifest scripts', idxJs.size === manJs.size && [...manJs].every(f => idxJs.has(f)),
    { onlyIndex: [...idxJs].filter(f => !manJs.has(f)), onlyManifest: [...manJs].filter(f => !idxJs.has(f)) });
  ok('every STATIC_LATE file is also prefetched', L.late.every(f => L.js.includes(f)), L.late.filter(f => !L.js.includes(f)));
  const missing = [...L.css, ...L.js].filter(f => !fs.existsSync(path.join(ROOT, f)));
  ok('every listed file exists (exact case)', !missing.length, missing);
  /* case-sensitivity: GitHub is case-sensitive even when a Windows/macOS disk is not */
  const caseBad = [...L.css, ...L.js].filter(f => {
    const parts = f.split('/'); let dir = ROOT;
    for (const p of parts) { if (!fs.readdirSync(dir).includes(p)) return true; dir = path.join(dir, p); }
    return false;
  });
  ok('every listed path matches the on-disk case exactly', !caseBad.length, caseBad);
  ok('build-single.js uses the same STATIC_LATE set as index.html',
    (() => { const b = rd('build-single.js'); const m = /const LATE=\[([\s\S]*?)\];/.exec(b); if (!m) return false;
      const late = m[1].match(/'([^']+)'/g).map(x => x.slice(1, -1)); return late.every(f => L.late.includes(f)) && L.late.filter(f => f !== 'js/loader.js').every(f => late.includes(f)); })());
}

console.log('--- database rules files');
{
  let a = null, b = null, c = null;
  try { a = JSON.parse(rd('firebase-rules.json')); } catch (e) {}
  try { b = JSON.parse(rd('firebase-rules.min.json')); } catch (e) {}
  try { c = JSON.parse(rd('firebase-rules.v54.10-published.json')); } catch (e) {}
  ok('firebase-rules.json parses', !!a);
  ok('firebase-rules.min.json parses to exactly the same object', !!a && !!b && JSON.stringify(a) === JSON.stringify(b));
  ok('the rollback copy (v54.10 published) is present and parses', !!c);
  ok('the minified copy really is minified (no newlines)', !/\n./.test(rd('firebase-rules.min.json').trim()));
}

console.log('--- syntax of every shipped script');
{
  const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : (e.name.endsWith('.js') ? [d + '/' + e.name] : []));
  const files = [...walk('js'), ...walk('api'), ...walk('tools'), 'build-single.js'];
  const bad = [];
  files.forEach(f => {
    const src = rd(f);
    try { new vm.Script(src, { filename: f }); }
    catch (e) {
      /* the api/ handlers are CommonJS with top-level await-free code; ESM syntax would fail here */
      bad.push(f + ': ' + e.message);
    }
  });
  ok('all ' + files.length + ' files parse', !bad.length, bad);
  /* the inline scripts of index.html */
  const inl = [...html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<script(?: id="[^"]*")?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const inlBad = inl.map((s, i) => { try { new vm.Script(s); return null; } catch (e) { return i + ': ' + e.message; } }).filter(Boolean);
  ok('the ' + inl.length + ' inline scripts in index.html parse', inl.length >= 3 && !inlBad.length, inlBad);
}

console.log('--- the single-file build');
{
  const p = path.join(ROOT, 'dist', 'index.single.html');
  if (!fs.existsSync(p)) {
    console.log('  (dist/index.single.html not present - it is a separate deliverable; run `npm run build:single`)');
  } else {
    const d = fs.readFileSync(p, 'utf8');
    const label = (/<meta name="build-version" content="([^"]+)">/.exec(d) || [])[1];
    ok('dist carries the same build label as index.html', label === want.build, [label, want.build]);
    const sandbox = { window: {} }; vm.runInNewContext(rd('js/manifest.js'), sandbox);
    const M = sandbox.window.APP_MANIFEST;
    /* every source file's text must be in it verbatim (with </script escaped the way the build does) */
    const missing = M.js.map(f => 'js/' + f).concat(M.css.map(f => 'css/' + f))
      .filter(f => d.indexOf(rd(f).replace(/<\/script/gi, '<\\/script')) < 0);
    ok('dist contains the CURRENT text of every manifest file (not a stale build)', !missing.length, missing.slice(0, 5));
    ok('dist has no raw-link bootstrap left in it', d.indexOf('RAW-BOOTSTRAP:START') < 0);
  }
}

pre.tally({ discovered: checks, executed: checks, passed: checks - fails, failed: fails, skipped: 0 });
console.log(fails ? 'RESULT: ' + fails + ' failure(s)' : 'RESULT: build.json, load lists, rules copies and syntax are all consistent');
process.exit(fails ? 1 : 0);
