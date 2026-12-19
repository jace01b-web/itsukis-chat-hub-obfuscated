#!/usr/bin/env python3
"""tools/minify_rules.py - v1.21.2: takes the spaces out of every .read / .write / .validate expression in the rules, and
nothing else. "a === b && c" becomes "a===b&&c".

Why this can't change what the rules allow: the rules language ignores spaces outside quotes and regex literals, so a rule
means the same thing as long as it splits into the same pieces ("tokens": names, numbers, 'strings', /regexes/, operators)
in the same order. This tool splits every expression into tokens, joins them back with no spaces (a space is kept only
where two tokens would otherwise run together, like `a - -b`), then splits the result again and refuses to write anything
unless the two token lists are identical for every single rule. Strings, regexes, .indexOn lists, keys and the JSON
structure are never touched.

  python3 tools/minify_rules.py firebase/rules.json            (rewrites the file in place)
  python3 tools/minify_rules.py IN.json OUT.json --check       (only reports)
"""
import json, re, sys

OPS = ['===', '!==', '==', '!=', '<=', '>=', '&&', '||']
WORD = re.compile(r'[A-Za-z0-9_$]')


def tokens(s):
    """split a rule expression into tokens; spaces between tokens are dropped, everything else is kept exactly"""
    out, i, n = [], 0, len(s)
    while i < n:
        c = s[i]
        if c in ' \t\r\n':
            i += 1
            continue
        if c in "'\"":                                   # string literal, with \ escapes
            j = i + 1
            while j < n and s[j] != c:
                j += 2 if s[j] == '\\' else 1
            if j >= n:
                raise ValueError('unclosed string at %d' % i)
            out.append(s[i:j + 1]); i = j + 1
            continue
        if c == '/' and (not out or out[-1] in ('(', ',')):   # regex literal: only ever an argument (.matches(/.../))
            j, cls = i + 1, False
            while j < n:
                if s[j] == '\\':
                    j += 2; continue
                if s[j] == '[':
                    cls = True
                elif s[j] == ']':
                    cls = False
                elif s[j] == '/' and not cls:
                    break
                j += 1
            if j >= n:
                raise ValueError('unclosed regex at %d' % i)
            j += 1
            while j < n and s[j].isalpha():           # flags
                j += 1
            out.append(s[i:j]); i = j
            continue
        if WORD.match(c):
            j = i
            while j < n and WORD.match(s[j]):
                j += 1
            out.append(s[i:j]); i = j
            continue
        for op in OPS:
            if s.startswith(op, i):
                out.append(op); i += len(op)
                break
        else:
            out.append(c); i += 1
    return out


def join(toks):
    """join tokens with no spaces, except where two of them would run together and change the split"""
    s, prev = '', None
    for t in toks:
        if prev is not None and tokens(prev + t) != [prev, t]:
            s += ' '
        s += t
        prev = t
    return s


def minify_expr(e):
    t = tokens(e)
    m = join(t)
    if tokens(m) != t:
        raise AssertionError('token mismatch, refusing: ' + e[:120])
    return m


def walk(o, fn, path=''):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ('.read', '.write', '.validate') and isinstance(v, str):
                o[k] = fn(v, path + '/' + k)
            else:
                walk(v, fn, path + '/' + k)


def minify_doc(doc):
    n = [0]
    def fn(v, p):
        n[0] += 1
        return minify_expr(v)
    walk(doc, fn)
    return n[0]


def same_meaning(a, b):
    """every rule expression in a and b splits into identical tokens, and everything else is identical"""
    if isinstance(a, dict):
        return isinstance(b, dict) and list(a.keys()) == list(b.keys()) and all(
            (tokens(a[k]) == tokens(b[k]) if k in ('.read', '.write', '.validate') and isinstance(a[k], str) else same_meaning(a[k], b[k]))
            for k in a)
    return a == b


if __name__ == '__main__':
    src = sys.argv[1]
    dst = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else src
    raw = open(src, encoding='utf-8').read()
    doc = json.loads(raw)
    orig = json.loads(raw)
    count = minify_doc(doc)
    assert same_meaning(orig, doc), 'meaning check failed'
    out = json.dumps(doc, separators=(',', ':'), ensure_ascii=False)
    print('%d rule expressions: %d -> %d bytes (%.1f KB -> %.1f KB of 256 KB), every one splits into the same tokens'
          % (count, len(raw.encode()), len(out.encode()), len(raw.encode()) / 1024, len(out.encode()) / 1024))
    if '--check' not in sys.argv:
        open(dst, 'w', encoding='utf-8').write(out)
