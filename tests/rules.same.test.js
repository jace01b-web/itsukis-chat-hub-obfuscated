/* tests/rules.same.test.js - v1.24.0: the slimmed rules say exactly what the old ones said, minus the extra owners.
 * Every expression, old and new, is worked out with thousands of random yes / no answers for the checks inside it. The old one
 * is read as "nobody is in owners / secretowner" and, for .read / .write, "you aren't account 3000" (3000 is let in at the top). */
'use strict';
const fs = require('fs'), path = require('path'), { parse, emit, slimExpr } = require('../tools/slim_rules');
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, '../firebase/backup/rules.v1.23.2-original.json'), 'utf8')).rules;
const h = (s, seed) => { let x = seed | 0; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995); return (x ^ x >>> 15) >>> 0 };
const own = (a, b) => /^root\.child\(\(?'(owners|secretowner)(\/'|')/.test(a) && (b === '1' || b === 'true');
function ev(n, seed, rw) { const V = x => ev(x, seed, rw), B = x => { const v = V(x); return v === true || v === false ? v : h('b' + v, seed) % 2 === 0 };
  switch (n.t) { case 'atom': return n.s === 'true' ? true : n.s === 'false' ? false : n.s; case 'and': return n.l.every(B); case 'or': return n.l.some(B); case 'not': return !B(n.x); case 'neg': return '-' + V(n.x); case 'tern': return B(n.c) ? V(n.a) : V(n.b);
    case 'mem': return V(n.x) + '.' + n.n; case 'call': return V(n.f) + '(' + n.l.map(V) + ')'; case 'arr': return '[' + n.l.map(V) + ']';
    case 'bin': { const a = String(V(n.a)), b = String(V(n.b)); if ('+-*/%'.includes(n.o)) return '(' + a + n.o + b + ')'; const neg = n.o[0] === '!', eq = neg || n.o[0] === '=';
      if (eq && (own(a, b) || rw && b === "'3000'" && a === "(root.child(('uidToId/'+auth.uid)).val()+'')" || rw && a === "root.child('idToUid/3000').val()" && b === 'auth.uid')) return neg; if (eq) return neg !== (h('=' + a + '|' + b, seed) % 2 === 0); return h(n.o + a + '|' + b, seed) % 2 === 0 } } }
let n = 0, bad = 0, both = 0;
(function walk(o, p) { for (const k of Object.keys(o)) { const v = o[k]; if (/^\.(read|write|validate)$/.test(k)) { if (typeof v !== 'string' || !p || v === 'true' || v === 'false') continue; const rw = k !== '.validate', a = parse(v), t = slimExpr(v, rw ? 'rw' : 'v'), b = parse(t); n++; let y = 0;
      if (/owners|secretowner/.test(t)) { bad++; console.log('owners left in ' + p + '/' + k) }
      for (let s = 1; s <= 3000; s++) { const x = ev(a, s * 7919, rw), z = ev(b, s * 7919, rw); if (x === true) y++; if ((x === true) !== (z === true) && !(typeof x === 'string' && x === z)) { bad++; console.log('DIFFERENT ' + p + '/' + k + '\n  ' + v.slice(0, 300) + '\n  ' + t.slice(0, 300)); break } } if (y) both++ }
    else if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, p + '/' + k) } })(OLD, '');
console.log('rules.same: ' + n + ' rules compared, ' + both + ' of them answered yes at least once, ' + bad + ' different'); process.exit(bad ? 1 : 0);
