#!/usr/bin/env python3
"""tools/xmas_rules.py - adds the v1.12 changes to firebase/rules.json (Winterfest + backup backend addresses).

Your build_rules.py isn't in the project zip, so this patches the generated rules.json directly. It is safe to run more than
once (every change checks whether it is already there). It then checks the size limit and that every rule expression has
balanced brackets and quotes.     python3 tools/xmas_rules.py

If you regenerate rules.json with build_rules.py later, run this again afterwards (or copy the same edits into the
generator: 'winter' in ICH_NEW_KEYS / IS_ICH, the xmas tree, and the three ich2 edits listed in CHANGES below)."""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, 'firebase', 'rules.json')
LIMIT = 256 * 1024

ME = "(root.child('uidToId').child(auth.uid).val() + '')"
SIGNED_IN = "(auth != null && root.child('uidToId').child(auth.uid).exists())"
OWNER = ("(auth != null && (root.child('owners').child(" + ME[1:-1] + ").val() === 1 || root.child('owners').child("
         + ME[1:-1] + ").val() === true || " + ME + " === '3000'))")
SELF = SIGNED_IN + " && $id === " + ME
MEMBER_OK = ("(" + SIGNED_IN + " && root.child('users').child(" + ME + ").child('deleted').val() !== true && "
             "root.child('banned').child(" + ME + ").val() !== true)")
PIN_OK = ("(!root.child('sec').child('pinOn').child(" + ME + ").exists() || "
          "root.child('sec').child('pinok').child(auth.uid).child(auth.token.auth_time + '').exists())")
NEW_ROOT = "newData.parent().parent().parent()"
orbs_now = "(root.child('ich2').child('orbs').child($id).child('n').isNumber() ? root.child('ich2').child('orbs').child($id).child('n').val() : 0)"
orbs_new = ("(" + NEW_ROOT + ".child('ich2').child('orbs').child($id).child('n').isNumber() ? " + NEW_ROOT
            + ".child('ich2').child('orbs').child($id).child('n').val() : 0)")
LIVE = "root.child('xmas').child('pub').child('live')"

# The Gold Pass: written by the person themselves in the SAME database write that takes 1,500 Orbs from ich2/orbs/<id>
# (marked last = 'xmas_gold'), exactly like the shop's prices. Once only, only while the event runs, not for Nitro
# (they get Gold free), not while timed out / banned from ICH chat / removed from the event.
GOLD_BUY = " && ".join([
    MEMBER_OK, "$id === " + ME, PIN_OK, "!data.exists()", "newData.isNumber()", "newData.val() === now",
    "$id !== '3000'", "!root.child('mvp').child($id).exists()",
    "!(root.child('muted').child($id).isNumber() && root.child('muted').child($id).val() > now)",
    "!root.child('ich2').child('bans').child('ich').child($id).exists()",
    "!root.child('xmas').child('removed').child($id).exists()",
    LIVE + ".child('start').isNumber()", LIVE + ".child('end').isNumber()",
    "now >= " + LIVE + ".child('start').val()", "now <= " + LIVE + ".child('end').val()",
    NEW_ROOT + ".child('ich2').child('orbs').child($id).child('last').val() === 'xmas_gold'",
    orbs_now + " - " + orbs_new + " >= 1500",
])

XMAS = {
    # everything here is written by the backend (admin SDK) or account 3000; nobody else has write access
    "u": {"$id": {".read": "(" + SELF + ") || " + OWNER}},
    "pub": {".read": SIGNED_IN},
    "gold": {".read": OWNER, "$id": {".read": "(" + SELF + ") || " + OWNER, ".write": GOLD_BUY}},
    "staff": {".read": OWNER},
    "removed": {".read": OWNER},
    "lb": {"all": {".indexOn": [".value"]}, "hits": {".indexOn": [".value"]}, "wk": {"$w": {".indexOn": [".value"]}}},
}

CANDY = ("(root.child('ich2').child('inventory').child($id).child('th_wfcandy').exists() && "
         "newData.child('0').val() === '#c8102e' && newData.child('1').val() === '#2a0a0e' && !newData.child('2').exists())")
BUBBLE = ("newData.isString() && newData.val().matches(/^[a-z0-9]{1,20}$/) && (newData.val() === 'none' || "
          "(auth != null && (root.child('uidToId').child(auth.uid).val() + '') === '3000') || $id === '3000' || "
          "newData.val() === data.val() || "
          "root.child('ich2').child('inventory').child($id).child('bb_' + newData.val()).exists())")
PIN = ("(!root.child('sec').child('pinOn').child((root.child('uidToId').child(auth.uid).val() + '')).exists() || "
       "root.child('sec').child('pinok').child(auth.uid).child(auth.token.auth_time + '').exists())")
PIN_OFF = "root.child('sec').child('cfg').child('needPin').val() === false"
API_ALT = "newData.isString() && newData.val().length <= 300 && newData.val().matches(/^(https:\\/\\/[a-zA-Z0-9.-]+)(,https:\\/\\/[a-zA-Z0-9.-]+){0,3}$/)"

CHANGES = []


def walk_strings(o, fn, path=''):
    if isinstance(o, dict):
        for k in list(o.keys()):
            if isinstance(o[k], str):
                o[k] = fn(o[k], path + '/' + k)
            else:
                walk_strings(o[k], fn, path + '/' + k)
    elif isinstance(o, list):
        for i, v in enumerate(o):
            if isinstance(v, str):
                o[i] = fn(v, path + '/' + str(i))


def balanced(expr):
    """brackets balance outside string/regex literals, and quotes close"""
    stack, i, n = [], 0, len(expr)
    pairs = {')': '(', ']': '[', '}': '{'}
    while i < n:
        c = expr[i]
        if c in "'\"":
            j = i + 1
            while j < n and expr[j] != c:
                j += 2 if expr[j] == '\\' else 1
            if j >= n:
                return False, 'unclosed quote at %d' % i
            i = j + 1
            continue
        if c == '/' and i + 1 < n and expr[i - 1:i] in ('(', ' ', ',', '') and expr[i + 1] not in ' /':
            # a regex literal like /^[a-z]+$/ : skip to its closing slash
            j = i + 1
            while j < n and expr[j] != '/':
                j += 2 if expr[j] == '\\' else 1
            if j >= n:
                return False, 'unclosed regex at %d' % i
            i = j + 1
            continue
        if c in '([{':
            stack.append(c)
        elif c in ')]}':
            if not stack or stack[-1] != pairs[c]:
                return False, 'unbalanced %s at %d' % (c, i)
            stack.pop()
        i += 1
    return (not stack), ('unclosed ' + ''.join(stack) if stack else 'ok')


def main():
    doc = json.load(open(PATH, encoding='utf-8'))
    r = doc['rules']

    # 1. #winter-chat is an ICH channel read and written like #general: add 'winter' wherever 'chill' is listed
    def add_winter(s, p):
        if "$key === 'chill'" in s and "$key === 'winter'" not in s:
            CHANGES.append('winter channel in ' + p)
            return s.replace("$key === 'chill'", "$key === 'chill' || $key === 'winter'")
        return s
    walk_strings(r, add_winter)

    # 2. the event tree (top level, so ich2/'s owner-wide write access doesn't reach it)
    if r.get('xmas') != XMAS:
        r['xmas'] = XMAS
        CHANGES.append('xmas tree')

    # 3. Winterfest items ("_wf" in the id) can't be bought: only the backend hands them out
    item = r['ich2']['inventory']['$id']['$item']
    if "!$item.contains('_wf')" not in item['.write']:
        item['.write'] = "!$item.contains('_wf') && (" + item['.write'] + ")"
        CHANGES.append('event items are not for sale')

    # 4. the Candy Cane profile theme can be worn by its owners without Nitro; the Christmas chat bubble
    u = r['ich2']['users']['$id']
    if CANDY not in u['themeColors']['.validate']:
        u['themeColors']['.validate'] = u['themeColors']['.validate'] + " || " + CANDY
        CHANGES.append('Candy Cane theme')
    if u.get('bubble', {}).get('.validate') != BUBBLE:
        u['bubble'] = {".validate": BUBBLE}
        CHANGES.append('chat bubble field')

    # 5. backup backend addresses (Security Center), written by 3000 only (root write)
    cfg = r['sec']['cfg']
    if cfg.get('apiAlt', {}).get('.validate') != API_ALT:
        cfg['apiAlt'] = {".validate": API_ALT}
        CHANGES.append('sec/cfg/apiAlt')

    # 6. v1.12.2: the Security Center emergency switch also covers the extra password (needPin false). The code is
    #    checked by the backend; with no backend nobody who turned it on could chat, edit their profile or spend Orbs.
    if cfg.get('needPin', {}).get('.validate') != "newData.isBoolean()":
        cfg['needPin'] = {".validate": "newData.isBoolean()"}
        CHANGES.append('sec/cfg/needPin')
    def pinwrap(x, path):
        if PIN in x and PIN_OFF not in x and not path.startswith('/rules/xmas'):
            CHANGES.append('extra password emergency switch')
            return x.replace(PIN, "(" + PIN_OFF + " || " + PIN + ")")
        return x
    walk_strings(doc, pinwrap)
    r = doc['rules']

    out = json.dumps(doc, separators=(',', ':'), ensure_ascii=False)
    size = len(out.encode('utf-8'))
    bad = []

    def check(s, p):
        if p.split('/')[-1] in ('.read', '.write', '.validate'):
            ok, why = balanced(s)
            if not ok:
                bad.append(p + ': ' + why)
        return s
    walk_strings(json.loads(out), check)
    if bad:
        print('UNBALANCED rule expressions:\n  ' + '\n  '.join(bad[:20]))
        sys.exit(1)
    if size >= LIMIT:
        print('rules.json would be %d bytes, over Firebase\'s %d limit' % (size, LIMIT))
        sys.exit(1)
    open(PATH, 'w', encoding='utf-8').write(out)
    print('rules.json: %d bytes (%.1f KB of 256 KB), %d change(s): %s' % (size, size / 1024, len(CHANGES), ', '.join(sorted(set(CHANGES))) or 'already up to date'))
    print('every rule expression has balanced brackets and quotes')


if __name__ == '__main__':
    main()
