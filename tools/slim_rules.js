/* tools/slim_rules.js - v1.24.0: rewrites the database rules so there is ONE owner (account 3000), and makes them much smaller.
 *
 *   node tools/slim_rules.js IN.json OUT.json
 *
 * What it does to every .read / .write / .validate expression:
 *   1. owners/ and secretowner/ no longer give anyone anything: "is in owners" / "is in secretowner" becomes false.
 *   2. The rules' very first line lets account 3000 read and write everything, and in Firebase a yes at the top counts for
 *      everything under it. So "...or it's account 3000" inside a deeper .read / .write never changes the answer, and goes.
 *      (.validate does NOT work like that, so there the 3000 checks stay.)
 *   3. The leftovers are tidied: true && x -> x, false || x -> x, a check already made earlier in the same && / || chain
 *      isn't made twice, extra brackets go.
 *   4. A .read / .write that is plain false is what Firebase does anyway, so it's left out.
 * tests/rules.same.test.js runs the old and the new rules side by side. */
'use strict';
const OPS = ['===', '!==', '==', '!=', '<=', '>=', '&&', '||'];
function lex(s) { const out = []; let i = 0; const W = /[A-Za-z0-9_$.]/;
  while (i < s.length) { const c = s[i]; if (/\s/.test(c)) { i++; continue }
    if (c === "'" || c === '"') { let j = i + 1; while (s[j] !== c) j += s[j] === '\\' ? 2 : 1; out.push({ k: 'lit', v: s.slice(i, j + 1) }); i = j + 1; continue }
    const p = out[out.length - 1];
    if (c === '/' && p && (p.v === '(' || p.v === ',')) { let j = i + 1, cls = false; for (;;) { if (s[j] === '\\') { j += 2; continue } if (s[j] === '[') cls = true; else if (s[j] === ']') cls = false; else if (s[j] === '/' && !cls) break; if (j >= s.length) throw new Error('regex'); j++ } j++; while (/[a-z]/.test(s[j] || '')) j++; out.push({ k: 'lit', v: s.slice(i, j) }); i = j; continue }
    if (/[0-9]/.test(c)) { let j = i; while (/[0-9.]/.test(s[j] || '')) j++; out.push({ k: 'lit', v: s.slice(i, j) }); i = j; continue }
    if (/[A-Za-z_$]/.test(c)) { let j = i; while (/[A-Za-z0-9_$]/.test(s[j] || '')) j++; out.push({ k: 'id', v: s.slice(i, j) }); i = j; continue }
    const op = OPS.find(o => s.startsWith(o, i)); if (op) { out.push({ k: 'op', v: op }); i += op.length; continue }
    out.push({ k: 'op', v: c }); i++ }
  return out }
const T = { t: 'atom', s: 'true' }, F = { t: 'atom', s: 'false' };
function parse(src) { const tk = lex(src); let p = 0; const pk = () => tk[p] ? tk[p].v : null, isOp = v => tk[p] && tk[p].k === 'op' && tk[p].v === v, eat = v => { if (pk() !== v) throw new Error('expected ' + v + ' got ' + pk() + ' in ' + src.slice(0, 90)); p++ };
  const tern = () => { const c = lor(); if (isOp('?')) { p++; const a = tern(); eat(':'); const b = tern(); return { t: 'tern', c, a, b } } return c };
  const chain = (type, op, next) => { const l = [next()]; while (isOp(op)) { p++; l.push(next()) } return l.length > 1 ? { t: type, l } : l[0] };
  const lor = () => chain('or', '||', land), land = () => chain('and', '&&', eq);
  const bin = (ops, next) => () => { let a = next(); while (tk[p] && tk[p].k === 'op' && ops.includes(pk())) { const o = tk[p++].v; a = { t: 'bin', o, a, b: next() } } return a };
  const un = () => { if (isOp('!')) { p++; return { t: 'not', x: un() } } if (isOp('-')) { p++; return { t: 'neg', x: un() } } return post() };
  const post = () => { let x; const t = tk[p]; if (!t) throw new Error('end of ' + src.slice(0, 90)); if (isOp('(')) { p++; x = tern(); eat(')') } else if (isOp('[')) { p++; const l = []; while (!isOp(']')) { l.push(tern()); if (isOp(',')) p++ } p++; x = { t: 'arr', l } } else { p++; x = { t: 'atom', s: t.v } }
    while (isOp('.') || isOp('(')) { if (isOp('.')) { p++; x = { t: 'mem', x, n: tk[p++].v } } else { p++; const l = []; while (!isOp(')')) { l.push(tern()); if (isOp(',')) p++ } p++; x = { t: 'call', f: x, l } } } return x };
  const mul = bin(['*', '/', '%'], un), add = bin(['+', '-'], mul), rel = bin(['<', '>', '<=', '>='], add), eq = bin(['===', '!==', '==', '!='], rel);
  const r = tern(); if (p !== tk.length) throw new Error('trailing ' + pk()); return r }
const PREC = { tern: 0, or: 1, and: 2, bin: 0, not: 7, neg: 7, atom: 9, mem: 9, call: 9, arr: 9 }, BP = { '===': 3, '!==': 3, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
const prec = n => n.t === 'bin' ? BP[n.o] : PREC[n.t];
function emit(n) { const w = (x, min) => { const s = emit(x); return prec(x) < min ? '(' + s + ')' : s };
  switch (n.t) { case 'atom': return n.s; case 'tern': return w(n.c, 1) + '?' + w(n.a, 1) + ':' + w(n.b, 1); case 'or': return n.l.map(x => w(x, 2)).join('||'); case 'and': return n.l.map(x => w(x, 3)).join('&&');
    case 'bin': return w(n.a, BP[n.o]) + n.o + w(n.b, BP[n.o] + 1); case 'not': return '!' + w(n.x, 7); case 'neg': return '-' + w(n.x, 7); case 'mem': return w(n.x, 9) + '.' + n.n; case 'call': return w(n.f, 9) + '(' + n.l.map(x => emit(x)).join(',') + ')'; case 'arr': return '[' + n.l.map(emit).join(',') + ']' } }
const ME = "root.child('uidToId/'+auth.uid).val()";
const NEG = { '===': '!==', '!==': '===', '==': '!=', '!=': '==' };
/* replace the owner checks. mode 'rw' = .read/.write, 'v' = .validate */
function subst(n, mode) { const r = x => subst(x, mode);
  switch (n.t) {
    case 'bin': { const a = emit(n.a), b = emit(n.b), eqq = n.o === '===' || n.o === '==', ne = n.o === '!==' || n.o === '!=';
      if ((eqq || ne) && /^root\.child\('(owners|secretowner)(\/'|')/.test(a) && /\.val\(\)$/.test(a) && (b === '1' || b === 'true')) return eqq ? F : T;
      if ((eqq || ne) && mode === 'rw' && a === ME + "+''" && b === "'3000'") return eqq ? F : T;
      if ((eqq || ne) && mode === 'rw' && a === "root.child('idToUid/3000').val()" && b === 'auth.uid') return eqq ? F : T;
      return { t: 'bin', o: n.o, a: r(n.a), b: r(n.b) } }
    case 'tern': return { t: 'tern', c: r(n.c), a: r(n.a), b: r(n.b) }; case 'or': case 'and': return { t: n.t, l: n.l.map(r) };
    case 'not': case 'neg': return { t: n.t, x: r(n.x) }; case 'mem': return { t: 'mem', x: r(n.x), n: n.n }; case 'call': return { t: 'call', f: r(n.f), l: n.l.map(r) }; default: return n } }
const isT = n => n.t === 'atom' && n.s === 'true', isF = n => n.t === 'atom' && n.s === 'false';
const learn = (k, n, v) => { k = new Map(k); const add = (x, val) => { if (x.t === 'not') return add(x.x, !val); if (val && x.t === 'and') return x.l.forEach(y => add(y, true)); if (!val && x.t === 'or') return x.l.forEach(y => add(y, false)); k.set(emit(x), val); if (x.t === 'bin' && NEG[x.o]) k.set(emit({ t: 'bin', o: NEG[x.o], a: x.a, b: x.b }), !val) }; add(n, v); return k };
/* bool = this place only cares about true / not true */
function simp(n, k) { k = k || new Map(); const key = emit(n); if (n.t !== 'atom' && k.has(key)) return k.get(key) ? T : F;
  if (n.t === 'and' || n.t === 'or') { const and = n.t === 'and', out = []; let kk = k; const flat = []; n.l.forEach(x => x.t === n.t ? flat.push(...x.l) : flat.push(x));
    for (const x0 of flat) { const x = simp(x0, kk); if (and ? isT(x) : isF(x)) continue; if (and ? isF(x) : isT(x)) { if (!and) return T; return F } if (x.t === n.t) out.push(...x.l); else out.push(x); kk = learn(kk, x, and) }
    return !out.length ? (and ? T : F) : out.length === 1 ? out[0] : { t: n.t, l: out } }
  if (n.t === 'not') { const x = simp(n.x, k); if (isT(x)) return F; if (isF(x)) return T; if (x.t === 'not') return x.x; if (x.t === 'bin' && NEG[x.o]) return { t: 'bin', o: NEG[x.o], a: x.a, b: x.b }; return { t: 'not', x } }
  if (n.t === 'tern') { const c = simp(n.c, k); if (isT(c)) return simp(n.a, k); if (isF(c)) return simp(n.b, k); const a = simp(n.a, learn(k, c, true)), b = simp(n.b, learn(k, c, false));
    if (isT(a) && isF(b)) return c; if (isF(b)) return simp({ t: 'and', l: [c, a] }, k); if (isT(a)) return simp({ t: 'or', l: [c, b] }, k); return { t: 'tern', c, a, b } }
  if (n.t === 'bin') return { t: 'bin', o: n.o, a: n.a.t === 'tern' ? simp(n.a, k) : deep(n.a, k), b: deep(n.b, k) };
  return deep(n, k) }
const deep = (n, k) => n.t === 'bin' ? { t: 'bin', o: n.o, a: deep(n.a, k), b: deep(n.b, k) } : n.t === 'call' ? { t: 'call', f: deep(n.f, k), l: n.l.map(x => deep(x, k)) } : n.t === 'mem' ? { t: 'mem', x: deep(n.x, k), n: n.n } : n.t === 'tern' ? simp(n, k) : n;
const slimExpr = (e, mode) => { let n = parse(e); if (emit(parse(emit(n))) !== emit(n)) throw new Error('round trip: ' + e.slice(0, 100)); if (mode) n = subst(n, mode); for (let i = 0; i < 4; i++) n = simp(n); return emit(n) };
function slim(doc) { doc = JSON.parse(JSON.stringify(doc)); const top = doc.rules;
  const walk = (o, root) => { for (const k of Object.keys(o)) { const v = o[k];
    if (k === '.read' || k === '.write' || k === '.validate') { const s = v === false || v === 'false' ? 'false' : v === true || v === 'true' ? 'true' : slimExpr(v, root ? null : k === '.validate' ? 'v' : 'rw');
      if (k === '.validate') o[k] = s === 'false' ? false : s === 'true' ? true : s; else if (s === 'false') { delete o[k]; continue } else o[k] = s === 'true' ? true : s;
      if (k === '.validate' && s === 'true') delete o[k] }
    else if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, false) } };
  walk(top, true); return doc }
module.exports = { slim, slimExpr, parse, emit, simp };
if (require.main === module) { const fs = require('fs'); const [, , a, b] = process.argv; const s = JSON.stringify(slim(JSON.parse(fs.readFileSync(a, 'utf8')))); fs.writeFileSync(b, s); console.log(fs.statSync(a).size, '->', Buffer.byteLength(s)) }
