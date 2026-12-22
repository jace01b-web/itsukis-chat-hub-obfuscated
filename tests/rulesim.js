/* tests/rulesim.js - a small simulator of Firebase Realtime Database security rules, for tests (there's no emulator here).
 *   const sim = makeSim(rulesJson, treeObject);   sim.update(uid|null, {path: value, ...}, now) -> {ok, why}
 *   sim.set(uid, path, value, now)   sim.read(uid, path, now) -> bool   sim.tree (the data, mutated on success)
 * Semantics (the parts this project uses):
 *   - a write is allowed when, for every location it changes, some .write on the way from the root to that location
 *     (or below it, inside the written data) is true; a true .write grants everything under it (rules cascade);
 *   - every .validate on a changed location (and its ancestors) must be true where the new data exists;
 *   - $wildcards match any key a named sibling doesn't; data/newData/root/now/auth/$vars behave like the real thing;
 *   - an error inside an expression (null.child, auth.uid when signed out) makes that rule false.
 * It is stricter than Firebase in one way: .validate runs on every node of the written value, changed or not. */
'use strict';
const clone = v => v === undefined ? null : JSON.parse(JSON.stringify(v));
const split = p => String(p || '').split('/').filter(Boolean);
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function prune(v) { if (!isObj(v)) return v == null ? null : v; const o = {}; let n = 0; for (const k of Object.keys(v)) { const c = prune(v[k]); if (c != null) { o[k] = c; n++ } } return n ? o : null }
function getAt(tree, ks) { let v = tree; for (const k of ks) { if (!isObj(v) || !(k in v)) return null; v = v[k] } return v == null ? null : v }
function setAt(tree, ks, val) { if (!ks.length) return prune(val); const out = isObj(tree) ? Object.assign({}, tree) : {}; out[ks[0]] = setAt(out[ks[0]], ks.slice(1), val); return prune(out) || {} }
function sv(v, now) { if (isObj(v)) { if (v['.sv'] === 'timestamp') return now; const o = {}; for (const k of Object.keys(v)) o[k] = sv(v[k], now); return o } return v }
/* RuleDataSnapshot */
function Snap(tree, ks) { this._t = tree; this._k = ks }
Snap.prototype.child = function (p) { if (typeof p !== 'string') throw new TypeError('child() needs a string'); return new Snap(this._t, this._k.concat(split(p))) };
Snap.prototype.parent = function () { if (!this._k.length) throw new Error('no parent'); return new Snap(this._t, this._k.slice(0, -1)) };
Snap.prototype.val = function () { return clone(getAt(this._t, this._k)) };
Snap.prototype.exists = function () { return getAt(this._t, this._k) != null };
Snap.prototype.hasChild = function (p) { return getAt(this._t, this._k.concat(split(p))) != null };
Snap.prototype.hasChildren = function (a) { const v = getAt(this._t, this._k); if (!isObj(v)) return false; return a ? a.every(k => v[k] != null) : Object.keys(v).length > 0 };
Snap.prototype.isNumber = function () { return typeof getAt(this._t, this._k) === 'number' };
Snap.prototype.isString = function () { return typeof getAt(this._t, this._k) === 'string' };
Snap.prototype.isBoolean = function () { return typeof getAt(this._t, this._k) === 'boolean' };
Snap.prototype.getPriority = function () { return null };
/* v1.22.5: like real Firebase, `+` on a missing value is a type error (the rule fails), not the text "null".
   Every .val() next to a + is rewritten to .__vp(), which throws when there's no value. */
Snap.prototype.__vp = function () { const v = getAt(this._t, this._k); if (v == null || typeof v === 'object') throw new TypeError('+ on null / object at ' + this._k.join('/')); return v };
function strictPlus(expr) {
  let out = expr, i = out.indexOf('.val()');
  while (i >= 0) {
    /* walk back over the chain this .val() belongs to (identifiers, dots, balanced (...)) */
    let j = i, depth = 0;
    while (j > 0) { const c = out[j - 1]; if (c === ')') { depth++; j--; continue } if (c === '(') { if (!depth) break; depth--; j--; continue } if (depth) { j--; continue } if (/[\w$.]/.test(c)) { j--; continue } break }
    let b = j - 1; while (b >= 0 && out[b] === ' ') b--;
    let a = i + 6; while (a < out.length && out[a] === ' ') a++;
    const plus = (b >= 0 && out[b] === '+' && out[b - 1] !== '+') || (out[a] === '+' && out[a + 1] !== '+');
    if (plus) out = out.slice(0, i) + '.__vp()' + out.slice(i + 6);
    i = out.indexOf('.val()', i + 1);
  }
  return out }
/* rule strings use a few methods JS strings don't have */
const SP = String.prototype; const ADD = { contains(s) { return this.indexOf(s) >= 0 }, beginsWith(s) { return this.startsWith(s) }, matches(re) { return re.test(String(this)) } };
const fnCache = new Map();
function compile(expr, vars) { const key = vars.join(',') + '|' + expr; let f = fnCache.get(key); if (!f) { f = new Function('auth', 'root', 'data', 'newData', 'now', ...vars, '"use strict";return (' + strictPlus(expr) + ');'); fnCache.set(key, f) } return f }
function evalRule(expr, ctx) {
  if (expr === true || expr === false) return expr; if (typeof expr !== 'string') return false;
  const names = Object.keys(ctx.vars); const saved = {};
  for (const k of Object.keys(ADD)) { saved[k] = SP[k]; SP[k] = ADD[k] }
  /* Firebase's string.replace() replaces every match */
  const rep = SP.replace; SP.replace = function (a, b) { return typeof a === 'string' ? this.split(a).join(b) : rep.call(this, a, b) };
  try { return compile(expr, names)(ctx.auth, ctx.root, ctx.data, ctx.newData, ctx.now, ...names.map(n => ctx.vars[n])) === true }
  catch (e) { if (ctx.trace) ctx.trace.push('ERR ' + e.message + ' in ' + expr.slice(0, 120)); return false }
  finally { for (const k of Object.keys(ADD)) { if (saved[k] === undefined) delete SP[k]; else SP[k] = saved[k] } SP.replace = rep }
}
/* rule node for a key: exact name, else the $wildcard */
function childRule(node, key) { if (!isObj(node)) return [null, null]; if (Object.prototype.hasOwnProperty.call(node, key) && key[0] !== '.' && key[0] !== '$') return [node[key], null]; const w = Object.keys(node).find(k => k[0] === '$'); return w ? [node[w], w] : [null, null] }
function makeSim(rulesDoc, tree) {
  const RULES = rulesDoc.rules || rulesDoc; const sim = { tree: prune(clone(tree)) || {}, last: null };
  function authOf(uid, extra) { return uid ? Object.assign({ uid, token: Object.assign({ auth_time: 1000 }, extra || {}) }) : null }
  /* walk to a location collecting rule nodes and $vars */
  function walk(ks) { let node = RULES; const vars = {}; const nodes = [{ node, vars: {} }]; for (const k of ks) { const [n, w] = childRule(node, k); if (w) vars[w] = k; node = n; nodes.push({ node, vars: Object.assign({}, vars) }); if (!node) break } return nodes }
  /* v1.21.3: like the real database, a list is stored as numbered keys ([a, b] -> {"0": a, "1": b}); without this, a message
     with pictures (sent as a list) looked like it had no pictures and was refused here though the live site takes it */
  const unlist = v => Array.isArray(v) ? Object.fromEntries(v.map((x, i) => [String(i), unlist(x)]).filter(e => e[1] != null))
    : (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unlist(x)])) : v);
  sim.update = function (uid, updates0, now, opt) {
    const updates = unlist(updates0);
    opt = opt || {}; now = now == null ? Date.now() : now; const trace = []; const auth = opt.auth !== undefined ? opt.auth : authOf(uid, opt.token);
    let next = sim.tree; const paths = Object.keys(updates).map(p => split(p));
    for (const p of Object.keys(updates)) next = setAt(next, split(p), sv(clone(updates[p]), now));
    const oldR = new Snap(sim.tree, []), newR = new Snap(next, []);
    const ctxAt = (ks, vars) => ({ auth, root: oldR, data: new Snap(sim.tree, ks), newData: new Snap(next, ks), now, vars, trace });
    /* changed locations below each written path */
    const changed = []; const diff = (ks) => { const a = getAt(sim.tree, ks), b = getAt(next, ks); if (JSON.stringify(a) === JSON.stringify(b)) return; if (isObj(a) && isObj(b)) { for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) diff(ks.concat(k)); return } changed.push(ks) };
    paths.forEach(diff);
    if (!changed.length) { return { ok: true, why: 'no change' } }
    /* .write: for each changed location, some .write on the path (root .. location) must be true */
    for (const ks of changed) {
      let granted = false; let node = RULES; const vars = {};
      const tryAt = (n, kk) => { if (n && n['.write'] !== undefined && evalRule(n['.write'], ctxAt(kk, Object.assign({}, vars)))) granted = true };
      tryAt(node, []);
      for (let i = 0; i < ks.length && !granted; i++) { const [n, w] = childRule(node, ks[i]); if (w) vars[w] = ks[i]; node = n; if (!node) break; tryAt(node, ks.slice(0, i + 1)) }
      if (!granted) { sim.last = { ok: false, why: 'write denied at /' + ks.join('/'), trace }; return sim.last }
    }
    /* .validate: every node of the written values (and their ancestors) that exists in the new data */
    const seen = new Set();
    const validateNode = (ks, node, vars) => { const id = ks.join('/'); if (seen.has(id)) return true; seen.add(id); if (!node || getAt(next, ks) == null) return true;
      if (node['.validate'] !== undefined && !evalRule(node['.validate'], ctxAt(ks, vars))) { sim.last = { ok: false, why: 'validate failed at /' + id, trace }; return false } return true };
    const validateTree = (ks, node, vars) => { if (!validateNode(ks, node, vars)) return false; const v = getAt(next, ks); if (!isObj(v) || !node) return true;
      for (const k of Object.keys(v)) { const [n, w] = childRule(node, k); const vv = w ? Object.assign({}, vars, { [w]: k }) : vars; if (n && !validateTree(ks.concat(k), n, vv)) return false } return true };
    for (const ks of paths) {
      let node = RULES; const vars = {}; if (!validateNode([], node, {})) return sim.last;
      let ok = true;
      for (let i = 0; i < ks.length; i++) { const [n, w] = childRule(node, ks[i]); if (w) vars[w] = ks[i]; node = n; if (!node) break; if (i < ks.length - 1 && !validateNode(ks.slice(0, i + 1), node, Object.assign({}, vars))) { ok = false; break } }
      if (!ok) return sim.last;
      if (node && !validateTree(ks, node, Object.assign({}, vars))) return sim.last;
    }
    sim.tree = next; sim.last = { ok: true }; return sim.last;
  };
  sim.set = (uid, path, value, now, opt) => sim.update(uid, { [path]: value }, now, opt);
  sim.read = function (uid, path, now) { const ks = split(path); const auth = authOf(uid); let node = RULES; const vars = {}; const ctx = kk => ({ auth, root: new Snap(sim.tree, []), data: new Snap(sim.tree, kk), newData: new Snap(sim.tree, kk), now: now || Date.now(), vars: Object.assign({}, vars) });
    if (node['.read'] !== undefined && evalRule(node['.read'], ctx([]))) return true;
    for (let i = 0; i < ks.length; i++) { const [n, w] = childRule(node, ks[i]); if (w) vars[w] = ks[i]; node = n; if (!node) return false; if (node['.read'] !== undefined && evalRule(node['.read'], ctx(ks.slice(0, i + 1)))) return true } return false };
  /* ...and, like the real database's SDK, an object whose keys are 0, 1, 2... comes back as a list */
  const relist = v => { if (!v || typeof v !== 'object') return v; const ks = Object.keys(v);
    const o = Object.fromEntries(ks.map(k => [k, relist(v[k])]));
    if (ks.length && ks.every(k => /^(0|[1-9][0-9]*)$/.test(k))) { const mx = Math.max(...ks.map(Number)); if (mx < 2 * ks.length) { const a = []; ks.forEach(k => { a[+k] = o[k] }); return a } }
    return o };
  sim.get = p => relist(clone(getAt(sim.tree, split(p))));
  return sim;
}
module.exports = { makeSim };
