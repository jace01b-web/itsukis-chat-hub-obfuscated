#!/usr/bin/env python3
"""tools/xmas_rules.py - builds firebase/rules.json from tools/rules.base.json (the v1.11 rules) for v1.13: everything
runs on Firebase alone, with the rules doing the checking a server used to do.

  python3 tools/xmas_rules.py

What it changes (nothing else is touched):
  1. #winter-chat is an ICH channel like #general.
  2. Backend protections are OFF unless switched on (sec/cfg/needSession / needTicket must be true to apply): there is no
     backend to hand out sessions or sign-up tickets.
  3. The extra password is checked by the rules: sec/pin2/<id> holds a SHA-256 of the code that no page can read; a
     sign-in is "passed" when it writes the same hash to sec/pin2ok/<uid>/<auth_time>. Guesses need a "try" first
     (sec/pin2try: one every 4 s, 12 an hour) and must land within 2 s of it. sec/cfg/needPin false skips it.
  4. Winterfest: every Snowflake, Orb and item is validated by the rules (xmas/...): chat Snowflakes only for a real
     3-word message you sent in an ICH channel in the last 2 minutes (+2, 30 s apart, 40 a day), one login reward a day
     (streak maths checked), +25 quests (3 a day), +150 weekly (2 a week), +1 snowballs (10 a day, same person once an
     hour, written to the target's hit list in the same write), Advent doors (one per day, within 3 days, prize ranges
     checked), tier claims from the reward table xmas/rw (written by 3000's page), Orbs only in the same write as a
     valid claim / door / Secret Santa opening, items and the badge likewise.
  5. Event items still can't be bought; the Candy Cane theme and the chat bubble work for their owners.
  6. v1.14.7: #suggestions is an ICH channel with the same 6-hour slowmode as #promote-your-server (ich2/slow/suggestions).
  7. v1.15: uploaded files (GIFs, videos, audio, anything up to 50 MB) live in 512 KB pieces under ich2/files/<fid>
     (js/db/files.js): only signed-in people can read one, and only by its random id (the folder can't be listed); the
     uploader writes the details and the pieces (each once, within 3 hours); the uploader or a site owner can delete it.
     A message may point at one (files/<i>/url = 'ich2f:<fid>'). Nitro animated avatars: avatars/<id>/g (a GIF, 2.9 MB of
     text at most), allowed for Nitro (mvp or a running Nitro trial) and owners, like the banner.
  8. v1.15.2: a reaction may hold the database's time it was added (so "reacted by" lists the newest), or `true` as before.
  9. v1.15.2: 3000 has unlimited snowballs (no daily limit, no once-an-hour-per-person limit). Only 3000, set here.
 10. v1.15.2: people banned from ICH can't mark themselves online (sec/pres), like suspended accounts already couldn't.
 11. v1.16: anti ban evasion + anti raid, for the ICH server only, by BROWSER (never by network, so a school is never caught):
     (all under sec/ev, which only ICH staff can read as a whole)
     sec/dv/<id> = {d, at}    the browser ("device key", 22 random characters kept by the page) the account uses now; it
                              can't move to another key while its current one is locked
     sec/ud/<id>/<d>, sec/dl/<d>/<id> = time   which browsers an account used / which accounts used a browser (staff read)
     sec/dk/<d> = {u, t, at}  a browser locked from ICH chat because account u was timed out / banned / suspended
                              (t = until, 0 = until lifted). Admins+ lock any browser u used; mods only for as long as u's
                              timeout; a punished account may lock its own browser. Staff (or anyone, once expired) lift it.
     sec/reg/<uid>/at         the account's creation time, stamped by the database (the page writes it once, at sign-up).
                              This switches the existing new-account limits on without a backend.
     sec/ev/c: from (accounts numbered from here must have reg/at), age (minimum age to chat in ICH, default 10 min,
              6 h while locked down), dev (false = no browser check). sec/cfg/lockUntil: raid lockdown, staff may set <= 6 h.
     A new ICH message (not staff) needs: a device key on file that isn't locked, and the account old enough.
 13. v1.18.3: old network blocks (sec/ipBlocks via the backend-era sec/sess/<uid>/h) only apply when sec/cfg/needSession
     is true, like the other backend protections. They used to silently stop some people posting in ICH.
 12. v1.18 the Christmas Wheel (xmas/u/<id> fields k*, xmas/role, badges): every message you send in an ICH event channel
     can be counted (ka = its time, newer than the last counted one and gapMs after it; km = its path; kh/kn = the clock
     hour and the count in it). With `need` counted this hour you may spin once that hour: kt = now (the database's time);
     the prize is the reward-table slot rw/k<kt % slots>, so the page can't choose it. Claiming (kc = kt, in a later write)
     is the only write that may add its Orbs (ol k='w'), Snowflakes (sk), item / badge, or role (xmas/role/<id>/<role>);
     a role / item you already have pays dupOrbs Orbs instead. ka, kt and kc can't be deleted once set.
     Limited-time badges (rw/bx/<badge> = {a, b} date window or {k} spins needed) can be claimed by people taking part.
     The v54 Halloween rules (halloween/, tot/) are removed to make room.
15. v1.19.4: the custom cursor setting (ich2/prefs/<id>/cursor) is checked: on / fancy (the Fancy Cursor) true or false,
     size 16-40, click point tl / c, and the two pictures only as file ids (from file / link, link <= 500 characters).
14. v1.18.9: #spam is an ICH channel like #general; messages there count for the Christmas Wheel (KCHAN_RE) but not
     for chat Snowflakes or the meter.
16. v1.20: announcement channels (serverChannels type 'announce'); Winterfest emoji reactions anyone can add to once
     they're on a message; the cursor setting's preset name and Text picture (x); contributors/ (like supporters/);
     ich2/users tz (time zone) and stag / stagT / stagE (the server tag someone wears, checked against the server);
     servers tag / tagE; usernameLogin/<name>/re (has a recovery email); #music-suggestions (music) and #art (art) as
     ICH channels; the Snowflake Shop (xmas/sp prices, xmas/u sx = spent <= sf, sxi = the purchase, the role / item in
     the same write); the Special Snowflake role only until the end of Christmas Day (then the wheel pays dupOrbs);
     vsig/<to>/<from>/<key>: voice connection notes between two people who are both in voice.
Checks: size under 256 KB and balanced brackets / quotes in every rule.
"""
import json, re, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import minify_rules  # v1.21.2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'tools', 'rules.base.json')
PATH = os.path.join(ROOT, 'firebase', 'backup', 'rules.v1.23.2-original.json')   # v1.24.0: then run  node tools/rules_v1240.js  (makes firebase/rules.json from it)
LIMIT = 256 * 1024

CFG = json.loads(subprocess.check_output(['node', '-e', """
const X=require(%r),E=X.EVENT;
console.log(JSON.stringify({start:E.start,end:E.end,recap:E.recapDays*864e5,signupEnd:E.santa.signupEnd,openAt:E.santa.openAt,
  gold:E.pass.goldOrbs,lvl:E.pass.levelOrbs,lvlMax:E.pass.last,chatSf:E.chat.perMsg,gap:E.chat.gapMs,cap:E.chat.dailyCap,qsf:E.quests.sf,qn:E.quests.perDay,
  wsf:E.quests.weeklySf,wn:E.quests.weeklyPerWeek,snowN:E.snow.perDay,snowGap:E.snow.sameTargetMs,santaSf:E.santa.sf,
  smin:E.santa.min,smax:E.santa.max,chans:E.chat.channels,emoji:X.ADVENT_EMOJI,spinX:E.spinX||1,hsf:E.hourly.sf,hn:E.hourly.perDay,hgap:E.hourly.gapMs,
  wchans:E.wheel.channels||E.chat.channels,wneed:E.wheel.need,wgap:E.wheel.gapMs,wslots:E.wheel.slots,wdup:E.wheel.dupOrbs,
  b0:E.boost.from,bx:E.boost.x,box:E.boost.ox,bd0:E.boost.day[0],bd1:E.boost.day[1],bdx:E.boost.dayX,bdox:E.boost.dayOx||E.boost.dayX,bend:E.end,gk:E.gift.key}))""" % os.path.join(ROOT, 'api', '_xmas_config.js')]).decode())

ME = "(root.child('uidToId').child(auth.uid).val() + '')"
# v1.18.6 the Christmas boost: every Snowflake amount is multiplied by M (x5 from Dec 20 since v1.21.5, was x10; x15 on Christmas Day), Orbs by MO (x3, x15)
M = ("(now>=%d&&now<%d?%d:(now>=%d&&now<=%d?%d:1))" % (CFG['bd0'], CFG['bd1'], CFG['bdx'], CFG['b0'], CFG['bend'], CFG['bx']))
XDAY = "(now>=%d&&now<%d)" % (CFG['bd0'], CFG['bd1'])
def mx(a):
    return "(" + str(a) + ")*" + M
# ...Orbs: boost.ox / boost.dayOx (x5 on Christmas Day; the Pass and the Daily Spin don't use it)
MO = ("(now>=%d&&now<%d?%d:(now>=%d&&now<=%d?%d:1))" % (CFG['bd0'], CFG['bd1'], CFG['bdox'], CFG['b0'], CFG['bend'], CFG['box']))
def mo(a):
    if CFG['box'] == 1 and CFG['bdox'] == 1: return "(" + str(a) + ")*1"   # *1: a reward without Orbs (null) still fails, as before
    return "(" + str(a) + ")*" + MO
SIGNED_IN = "(auth != null && root.child('uidToId').child(auth.uid).exists())"
OWNER = ("(auth != null && (root.child('owners').child(" + ME[1:-1] + ").val() === 1 || root.child('owners').child("
         + ME[1:-1] + ").val() === true || " + ME + " === '3000'))")
SUPER = "(auth != null && " + ME + " === '3000')"
SELF = SIGNED_IN + " && $id === " + ME
MEMBER_OK = ("(" + SIGNED_IN + " && root.child('users').child(" + ME + ").child('deleted').val() !== true && "
             "root.child('banned').child(" + ME + ").val() !== true)")
OLD_PIN = ("(!root.child('sec').child('pinOn').child(" + ME + ").exists() || "
           "root.child('sec').child('pinok').child(auth.uid).child(auth.token.auth_time + '').exists())")
PIN2_SESSION = "root.child('sec').child('pin2ok').child(auth.uid).child(auth.token.auth_time + '').exists()"
PIN2_OK = ("(root.child('sec').child('cfg').child('needPin').val() === false || !root.child('sec').child('pin2On').child("
           + ME + ").exists() || " + PIN2_SESSION + ")")

X = "root.child('xmas')"
def cfgo(k, d):
    return "(" + X + ".child('cfgo').child('" + k + "').isNumber() ? " + X + ".child('cfgo').child('" + k + "').val() : " + str(d) + ")"
START, END = cfgo('start', CFG['start']), cfgo('end', CFG['end'])
LIVE = "(now >= " + START + " && now <= " + END + " && " + X + ".child('cfgo').child('paused').val() !== true)"
CLAIM_OK = "(now >= " + START + " && now <= " + END + " + " + str(int(CFG['recap'])) + ")"
def elig(v):
    return ("(root.child('users').child(" + v + ").child('deleted').val() !== true && root.child('banned').child(" + v + ").val() !== true"
            " && !root.child('ich2').child('bans').child('ich').child(" + v + ").exists()"
            " && " + X + ".child('removed').child(" + v + ").child('event').val() !== true)")
ELIG = elig('$id')
def today(x):
    return "(" + x + " * 86400000 + 21600000 <= now && now < " + x + " * 86400000 + 108000000)"
def week(x):   # Monday-to-Sunday weeks in US Central; week w covers days 7w-3 .. 7w+3
    return "(" + x + " * 604800000 - 237600000 <= now && now < " + x + " * 604800000 + 367200000)"

# inside xmas/u/$id/<field>: P = the person's new state, Q = the old one. Every number field is always present in the
# new state (the node's .validate asks for all of them), so n() reads it directly; old values may be missing (0).
NUMS = ['sf', 'sc', 'ca', 'cd', 'cn', 'xw', 'sl', 'ld', 'st', 'fz', 'sq', 'qd', 'qn', 'sw', 'wk', 'wn', 'sm', 'mw', 'sb', 'sbd', 'sbn',
        'sd', 'dt', 'ss', 'sg', 'ct', 'ww', 'wb', 'sh', 'ha', 'hd', 'hn']
STRS = ['cls', 'drs', 'mbs']
def fld(depth=1):
    P = "newData" + ".parent()" * depth
    Q = "data" + ".parent()" * depth
    n = lambda k: P + ".child('" + k + "').val()"
    o = lambda k: "(" + Q + ".child('" + k + "').isNumber() ? " + Q + ".child('" + k + "').val() : 0)"
    grew = lambda k: "(" + n(k) + " > " + o(k) + ")"
    return P, Q, n, o, grew
P, Q, n, o, grew = fld(1)
OD = "(data.exists() ? data.val() : 0)"
UNCH = "newData.val() === " + OD
NUM = "newData.isNumber() && "
SOURCES = ['sc', 'sl', 'sq', 'sw', 'sm', 'sb', 'ss', 'sd', 'sg', 'sh', 'sk', 'sp']
def olds(k):
    return "(" + Q + ".child('" + k + "').isString() ? " + Q + ".child('" + k + "').val() : ',')"
def changed(k):
    return "(" + P + ".child('" + k + "').val() !== " + olds(k) + ")"
def appended(k, key):   # the list string k gains exactly ",key," at the end, and didn't have it
    return "newData.val() === " + olds(k) + " + " + key + " + ',' && !" + olds(k) + ".contains(',' + " + key + " + ',')"
LIVE = "(" + X + ".child('cfgo').child('paused').val() !== true && now <= " + END + ")"

CM = P + ".child('cm').val()"
MSG = "root.child('messages').child(" + CM + ")"
CHAN_RE = "/^(" + "|".join(CFG['chans']) + ")\\/[-_A-Za-z0-9]{1,40}$/"
# v1.18.9: the wheel counts in its own list (the chat channels + #spam)
KCHAN_RE = "/^(" + "|".join(CFG['wchans']) + ")\\/[-_A-Za-z0-9]{1,40}$/"
# three words of 2+ letters anywhere in the message (anchored at both ends so it means the same however matches() works)
# (any character is written ([^a-zA-Z']|[a-zA-Z']) so only regex features the v1.11 rules already use are needed)
_C = "([^a-zA-Z']|[a-zA-Z'])*"
_W, _ANY = "[a-zA-Z']{2,}", "(" + _C + "[^a-zA-Z'])?"
WORDS_RE = "/^" + _ANY + _W + "[^a-zA-Z']" + _ANY + _W + "[^a-zA-Z']" + _ANY + _W + "([^a-zA-Z']" + _C + ")?$/"
CHAT = " && ".join([
    "newData.val() === " + OD + " + " + mx(CFG['chatSf']),
    n('ca') + " === now", o('ca') + " + " + str(CFG['gap']) + " <= now",
    today(n('cd')), week(n('xw')),
    n('cn') + " === (" + o('cd') + " === " + n('cd') + " ? " + o('cn') + " + " + str(CFG['chatSf']) + " : " + str(CFG['chatSf']) + ")",
    n('cn') + " <= " + str(CFG['cap']),
    P + ".child('cm').isString()", CM + " !== " + Q + ".child('cm').val()", CM + ".matches(" + CHAN_RE + ")",
    MSG + ".child('senderId').val() + '' === $id", MSG + ".child('at').val() >= now - 120000",
    MSG + ".child('text').val().matches(" + WORDS_RE + ")", LIVE])
LSF = "(" + n('st') + " >= 9 ? 50 : 5 + 5 * " + n('st') + ")"
STREAK = ("((" + n('st') + " === 1 && " + n('fz') + " === " + o('fz') + ") || (" + n('st') + " === " + o('st') + " + 1 && "
          + n('fz') + " <= " + o('fz') + " && " + o('ld') + " === " + n('ld') + " - 1 - (" + o('fz') + " - " + n('fz') + ")))")
LOGIN = " && ".join(["newData.val() === " + OD + " + " + mx(LSF), today(n('ld')), n('ld') + " > " + o('ld'), STREAK, LIVE])
def counted(day, cnt, amount, per, when):
    return " && ".join(["newData.val() === " + OD + " + " + mx(amount), when(n(day)),
                        n(cnt) + " === (" + o(day) + " === " + n(day) + " ? " + o(cnt) + " + 1 : 1)", n(cnt) + " <= " + str(per), LIVE])
# v1.14: the hourly gift: +sf once an hour, perDay a day
HOURLY = " && ".join(["newData.val() === " + OD + " + " + mx(CFG['hsf']), n('ha') + " === now", o('ha') + " + " + str(int(CFG['hgap'])) + " <= now",
    today(n('hd')), n('hn') + " === (" + o('hd') + " === " + n('hd') + " ? " + o('hn') + " + 1 : 1)", n('hn') + " <= " + str(CFG['hn']), LIVE])
QUEST = counted('qd', 'qn', CFG['qsf'], CFG['qn'], today)
WEEKLY = counted('wk', 'wn', CFG['wsf'], CFG['wn'], week)
MK = P + ".child('mk').val()"
METER_LIST = " && ".join([
    appended('mbs', MK), P + ".child('mk').isString()", MK + ".matches(/^[0-9]{3,6}_[1-4]$/)", week(n('mw')), MK + ".beginsWith(" + n('mw') + " + '_')",
    n('cd') + " >= " + n('mw') + " * 7 - 3", LIVE])
METER_SF = changed('mbs') + " && newData.val() === " + OD + " + " + mx(MK + ".endsWith('_1') ? 50 : (" + MK + ".endsWith('_2') ? 75 : (" + MK + ".endsWith('_3') ? 100 : 200))")
TGT = P + ".child('sbl').val()"
SNOW = " && ".join([
    "newData.val() === " + OD + " + 1", today(n('sbd')),
    n('sbn') + " === (" + o('sbd') + " === " + n('sbd') + " ? " + o('sbn') + " + 1 : 1)", "(" + n('sbn') + " <= " + str(CFG['snowN']) + " || $id === '3000')",
    P + ".child('sbl').isString()", TGT + " !== $id", "root.child('users').child(" + TGT + ").exists()",
    "root.child('users').child(" + TGT + ").child('deleted').val() !== true",
    "!root.child('blocked').child(" + TGT + ").child($id).exists()", "!root.child('blocked').child($id).child(" + TGT + ").exists()",
    P + ".child('sbt').child(" + TGT + ").val() === now",
    "(!" + Q + ".child('sbt').child(" + TGT + ").exists() || " + Q + ".child('sbt').child(" + TGT + ").val() + " + str(CFG['snowGap']) + " <= now || $id === '3000')",
    "newData.parent().parent().parent().child('hits').child(" + TGT + ").child($id).val() === now", LIVE])
DL = P + ".child('dl').val()"
DK, DV = P + ".child('dk').val()", P + ".child('dv').val()"
RWD = X + ".child('rw').child('d' + " + DL + ")"
PRIZE = ("((" + DK + " === 'o' && " + DV + " >= 10 && " + DV + " <= 40) || (" + DK + " === 's' && " + DV + " >= 20 && " + DV + " <= 60) || ("
         + DK + " === 'f' && " + DV + " === 1) || (" + DK + " === 'i' && " + DV + ".matches(/^em_wf(" + "|".join(e.replace('wf', '') for e in CFG['emoji']) + ")$/)) || ("
         + DK + " === 'i' && " + DV + " === 'fr_wfornament' && " + RWD + ".child('orn').val() === true))")
# v1.22.5: the isString check goes FIRST: real Firebase treats `null + ...` as an error, which refuses the whole write
DOORS = " && ".join([P + ".child('dl').isString()", appended('drs', DL), DL + ".matches(/^([1-9]|1[0-9]|2[0-5])$/)", RWD + ".child('at').isNumber()",
                     "now >= " + RWD + ".child('at').val()", "now < " + RWD + ".child('at').val() + 345600000", PRIZE, n('dt') + " === now", LIVE])
DOOR_NOW = changed('drs')
SO_NEW = "(" + n('so') + " === now && !" + Q + ".child('so').exists())" if False else "(" + P + ".child('so').val() === now && !" + Q + ".child('so').exists())"
FROM = X + ".child('santa').child('from').child($id).val() + ''"
TO = X + ".child('santa').child('to').child($id).val() + ''"
SANTA = " && ".join(["newData.val() === " + OD + " + " + mx(CFG['santaSf']), "now >= " + str(CFG['openAt']),
    "((" + SO_NEW + " && " + X + ".child('santa').child('g').child(" + FROM + ").child('amt').isNumber()) || "
    "(" + P + ".child('sv').val() === now && !" + Q + ".child('sv').exists() && " + X + ".child('u').child(" + TO + ").child('so').exists() && "
    + X + ".child('santa').child('g').child($id).exists()))"])
CK = P + ".child('ck').val()"
GOLD_OK = "(" + X + ".child('gold').child($id).exists() || root.child('mvp').child($id).exists() || $id === '3000')"
RWK = X + ".child('rw').child(" + CK + ")"
# v1.22.7: a tier that pays Orbs needs EARNED Snowflakes (sf - sp): levels bought with Orbs never pay Orbs back
EARNED_NEED = ("(" + RWK + ".child('o').exists() && " + P + ".child('sp').isNumber() ? " + n('sp') + " : 0)")
CLAIMS = " && ".join([appended('cls', CK), P + ".child('ck').isString()", CK + ".matches(/^([fg][0-9]{1,3}|x25)$/)", "(" + CK + " === 'x25' ? " + XDAY + " : true)", RWK + ".child('need').isNumber()",
                      RWK + ".child('need').val() <= " + n('sf') + " - " + EARNED_NEED, "(" + CK + ".beginsWith('g') ? " + GOLD_OK + " : true)", n('ct') + " === now"])
CLAIM_NOW = changed('cls')
# v1.18: sk (the wheel's Snowflakes) is new, so a state written before it existed may not have it yet
SUM = " + ".join(n(k) for k in SOURCES if k not in ('sk', 'sp')) + " + (" + P + ".child('sk').isNumber() ? " + n('sk') + " : 0)"
# v1.19: sp = Snowflakes bought with Orbs (one tier's worth at a time); older states don't have it yet
SUM += " + (" + P + ".child('sp').isNumber() ? " + n('sp') + " : 0)"

# ---------------- v1.18 the Christmas Wheel (see 12. above) ----------------
def hour_in(x):
    return "(" + x + " * 3600000 <= now && now < " + x + " * 3600000 + 3600000)"
KM = P + ".child('km').val()"
KMSG = "root.child('messages').child(" + KM + ")"
KA_CH = "(" + n('ka') + " !== " + o('ka') + ")"          # a message was counted for the wheel in this write
KC_CH = "(" + n('kc') + " !== " + o('kc') + ")"          # a spin's prize is claimed in this write
KCOUNT = " && ".join(["newData.val() >= " + OD + " + " + str(int(CFG['wgap'])), P + ".child('km').isString()", KM + ".matches(" + KCHAN_RE + ")",
    KMSG + ".child('senderId').val() + '' === $id", KMSG + ".child('at').val() === newData.val()", "newData.val() >= now - 120000", LIVE])
KSPIN = " && ".join(["newData.val() === now", n('kn') + " >= " + str(CFG['wneed']), hour_in(n('kh')), OD + " < " + n('kh') + " * 3600000", LIVE])
KSLOT = X + ".child('rw').child('k' + (" + n('kt') + " % " + str(CFG['wslots']) + "))"
KCLAIM = "newData.val() === " + n('kt') + " && " + Q + ".child('kt').val() === " + n('kt')
def kw_now(xu):     # another node, written together with a wheel claim
    return "(" + xu + ".child('kc').isNumber() && " + xu + ".child('kc').val() !== root.child('xmas').child('u').child($id).child('kc').val())"
def kw_slot(xu):
    return X + ".child('rw').child('k' + (" + xu + ".child('kt').val() % " + str(CFG['wslots']) + "))"
OLDU_X = "root.child('xmas').child('u').child($id)"
def bx(k):          # a limited-time badge: in its date window (a..b), or after k spins; for people taking part
    b = X + ".child('rw').child('bx').child(" + k + ")"
    return ("(((" + b + ".child('a').isNumber() && " + b + ".child('a').val() <= now && now < " + b + ".child('b').val()) || (" + b + ".child('k').isNumber() && "
            + OLDU_X + ".child('kz').isNumber() && " + b + ".child('k').val() <= " + OLDU_X + ".child('kz').val())) && " + OLDU_X + ".exists() && "
            + X + ".child('removed').child($id).child('event').val() !== true)")

LSAME = "(data.isString() ? data.val() : ',')"
def keep_or(cond):
    return NUM + "(" + UNCH + " || (" + cond + "))"
def follows(cond, typ=NUM):   # may only change in a write that also does `cond`
    return typ + "(" + UNCH + " || " + cond + ")"
def sfollows(cond):
    return "newData.isString() && (newData.val() === data.val() || " + cond + ")"
U_FIELDS = {
    "sf": {".validate": NUM + "newData.val() === " + SUM},
    "sc": {".validate": keep_or(CHAT)}, "ca": {".validate": follows(grew('sc'))}, "cd": {".validate": follows(grew('sc'))},
    "cn": {".validate": follows(grew('sc'))}, "xw": {".validate": follows(grew('sc'))}, "cm": {".validate": sfollows(grew('sc'))},
    "sl": {".validate": keep_or(LOGIN)}, "ld": {".validate": follows(grew('sl'))}, "st": {".validate": follows(grew('sl'))},
    "fz": {".validate": NUM + "newData.val() >= 0 && (" + UNCH + " || " + grew('sl') + " || (newData.val() === " + OD + " + 1 && (("
           + CLAIM_NOW + " && " + RWK + ".child('fz').val() === 1) || (" + DOOR_NOW + " && " + DK + " === 'f'))))"},
    "sq": {".validate": keep_or(QUEST)}, "qd": {".validate": follows(grew('sq'))}, "qn": {".validate": follows(grew('sq'))},
    "sw": {".validate": keep_or(WEEKLY)}, "wk": {".validate": follows(grew('sw'))}, "wn": {".validate": follows(grew('sw'))},
    "mbs": {".validate": "newData.isString() && (newData.val() === " + LSAME + " || (" + METER_LIST + "))"},
    "sm": {".validate": keep_or(METER_SF)}, "mk": {".validate": sfollows(changed('mbs'))}, "mw": {".validate": follows(changed('mbs'))},
    "sb": {".validate": keep_or(SNOW)}, "sbd": {".validate": follows(grew('sb'))}, "sbn": {".validate": follows(grew('sb'))},
    "sbl": {".validate": sfollows(grew('sb'))},
    "sbt": {"$t": {".validate": NUM + "(" + UNCH + " || (newData.val() === now && " + fld(2)[4]('sb') + "))"}},
    "drs": {".validate": "newData.isString() && (newData.val() === " + LSAME + " || (" + DOORS + "))"},
    "dl": {".validate": sfollows(DOOR_NOW)}, "dk": {".validate": sfollows(DOOR_NOW)},
    "dv": {".validate": "(newData.isNumber() || newData.isString()) && (newData.val() === data.val() || " + DOOR_NOW + ")"},
    "dt": {".validate": follows(DOOR_NOW)},
    "sd": {".validate": keep_or(DOOR_NOW + " && " + DK + " === 's' && newData.val() === " + OD + " + " + mx(DV))},
    "ss": {".validate": keep_or(SANTA)},
    "so": {".validate": NUM + "((data.exists() && newData.val() === data.val()) || (!data.exists() && newData.val() === now && " + grew('ss') + "))"},
    "sv": {".validate": NUM + "((data.exists() && newData.val() === data.val()) || (!data.exists() && newData.val() === now && " + grew('ss') + "))"},
    "sg": {".validate": NUM + "(" + UNCH + " || " + SUPER + ")"},
    "sh": {".validate": keep_or(HOURLY)}, "ha": {".validate": follows(grew('sh'))}, "hd": {".validate": follows(grew('sh'))}, "hn": {".validate": follows(grew('sh'))},
    "cls": {".validate": "newData.isString() && (newData.val() === " + LSAME + " || (" + CLAIMS + "))"},
    "ck": {".validate": sfollows(CLAIM_NOW)}, "ct": {".validate": follows(CLAIM_NOW)},
    "ol": {".validate": None},
    "ww": {".validate": NUM + "(" + UNCH + " || (" + week("newData.val()") + " && " + n('wb') + " === " + o('sf') + "))"},
    "wb": {".validate": NUM + "(" + UNCH + " || " + n('ww') + " !== " + o('ww') + ")"},
    "x": {".validate": "newData.hasChildren() || newData.isString()"},
    # v1.18 the Christmas Wheel: kh/kn = the clock hour and how many messages were counted in it, ka/km = the last counted
    # message's time / path (each one newer, gap apart), kt = the last spin (the database's time), kz = spins, kc = the spin
    # whose prize was taken, sk = the wheel's Snowflakes
    "ka": {".validate": NUM + "(" + UNCH + " || (" + KCOUNT + "))"},
    "km": {".validate": sfollows(KA_CH)},
    "kh": {".validate": NUM + "(" + UNCH + " || (" + KA_CH + " && " + hour_in("newData.val()") + "))"},
    "kn": {".validate": NUM + "(" + UNCH + " || (" + KA_CH + " && newData.val() === (" + o('kh') + " === " + n('kh') + " ? " + o('kn') + " + 1 : 1)))"},
    "kt": {".validate": NUM + "(" + UNCH + " || (" + KSPIN + "))"},
    "kz": {".validate": NUM + "(" + UNCH + " || (" + n('kt') + " !== " + o('kt') + " && newData.val() === " + OD + " + 1))"},
    "kc": {".validate": NUM + "(" + UNCH + " || (" + KCLAIM + "))"},
    "sk": {".validate": keep_or(KC_CH + " && newData.val() === " + OD + " + " + mx(KSLOT + ".child('s').val()"))},
    "$other": {".validate": False},
}
# ol = the Orbs this write may add to ich2/orbs (the Orbs rule checks the same write): a claim, a door or Secret Santa
OLN = "newData.child('n').val()"
OL_CLAIM = "(newData.child('k').val() === " + CK + " && " + CLAIM_NOW + " && " + OLN + " === " + RWK + ".child('o').val()*(" + CK + " === 'x25' ? " + MO + " : 1))"   # v1.22.9: x25 = the Christmas present; Pass tiers never boosted
OL_DOOR = "(" + P + ".child('dl').isString() && newData.child('k').val() === 'd' + " + DL + " && " + DOOR_NOW + " && " + DK + " === 'o' && " + OLN + " === " + mo(DV) + ")"
OL_SANTA = "(newData.child('k').val() === 'santa' && " + SO_NEW + " && " + OLN + " === " + X + ".child('santa').child('g').child(" + FROM + ").child('amt').val())"
# v1.18: the wheel's Orbs (or, for a role / badge / emoji you already have, dupOrbs instead)
DUP = ("((" + KSLOT + ".child('r').isString() && root.child('xmas').child('role').child($id).child(" + KSLOT + ".child('r').val()).exists()) || ("
       + KSLOT + ".child('i').isString() && root.child('ich2').child('inventory').child($id).child(" + KSLOT + ".child('i').val()).exists()))")
# v1.20: the Special Snowflake role can be won / bought until the end of Christmas Day; after that it pays dupOrbs
SPECIAL_END = CFG['bd1']
DUP = DUP[:-1] + " || (" + KSLOT + ".child('r').val() === 'special' && now >= " + str(SPECIAL_END) + "))"
OL_WHEEL = ("(newData.child('k').val() === 'w' && " + KC_CH + " && (" + OLN + " === " + mo(KSLOT + ".child('o').val()") + " || (" + OLN + " === " + mo(CFG['wdup']) + " && " + DUP + ")))")
U_FIELDS['ol']['.validate'] = ("(data.exists() && newData.child('at').val() === data.child('at').val()) || (newData.child('at').val() === now && newData.child('n').isNumber() && "
                               + OLN + " > 0 && (" + OL_CLAIM + " || " + OL_DOOR + " || " + OL_SANTA + " || " + OL_WHEEL + "))")
# v1.20 the Snowflake Shop: sx = Snowflakes spent (never more than sf, the total earned; the Pass still counts sf, so
# shopping never costs tiers), sxi = what the last purchase was. sx may only grow by that thing's price (xmas/sp/<key>,
# written by 3000's page from SHOP in api/_xmas_config.js); the role / item itself is given in the same write (rules below).
SX_GREW = "(" + n('sx') + " > " + o('sx') + ")"
U_FIELDS['sx'] = {".validate": NUM + "(" + UNCH + " || (" + P + ".child('sxi').isString() && newData.val() === " + OD + " + " + X + ".child('sp').child(" + P + ".child('sxi').val()).val() && newData.val() <= " + n('sf') + "))"}
U_FIELDS['sxi'] = {".validate": "newData.isString() && newData.val().length <= 40 && (newData.val() === data.val() || " + SX_GREW + ")"}
U_HAS = "newData.hasChildren(['" + "','".join(NUMS + STRS) + "'])"
# v1.18: the wheel's counters can't be deleted once there (that would allow a second spin or claim)
U_HAS += "".join(" && (!data.child('" + k + "').exists() || newData.child('" + k + "').exists())" for k in ['ka', 'kt', 'kc'])

NEWROOT4 = "newData.parent().parent().parent().parent()"
SANTA_GIFT = " && ".join([
    "!data.exists()", "newData.child('amt').isNumber()", "newData.child('amt').val() >= " + str(CFG['smin']), "newData.child('amt').val() <= " + str(CFG['smax']),
    "newData.child('amt').val() % 1 === 0", "newData.child('at').val() === now", X + ".child('santa').child('to').child($id).exists()", "now <= " + END,
    NEWROOT4 + ".child('ich2').child('orbs').child($id).child('n').val() === root.child('ich2').child('orbs').child($id).child('n').val() - newData.child('amt').val()",
    NEWROOT4 + ".child('ich2').child('orbs').child($id).child('last').val() === 'santa'", ELIG])

orbs_now = "(root.child('ich2').child('orbs').child($id).child('n').isNumber() ? root.child('ich2').child('orbs').child($id).child('n').val() : 0)"
NEW3 = "newData.parent().parent().parent()"
orbs_new = "(" + NEW3 + ".child('ich2').child('orbs').child($id).child('n').isNumber() ? " + NEW3 + ".child('ich2').child('orbs').child($id).child('n').val() : 0)"
GOLD_BUY = " && ".join([
    MEMBER_OK, "$id === " + ME, PIN2_OK, "!data.exists()", "newData.isNumber()", "newData.val() === now",
    "$id !== '3000'", "!root.child('mvp').child($id).exists()", "now >= " + START, LIVE, ELIG,
    NEW3 + ".child('ich2').child('orbs').child($id).child('last').val() === 'xmas_gold'",
    orbs_now + " - " + orbs_new + " >= " + str(CFG['gold'])])

# v1.19: sp = Snowflakes bought with Orbs. It may only grow by 1..lvlMax (one tier's worth), in a write that also takes at
# least lvl Orbs from ich2/orbs with last = 'xmas_lvl', while the event is live.
NEWROOT_U = "newData.parent().parent().parent().parent()"
orbs_new_u = "(" + NEWROOT_U + ".child('ich2').child('orbs').child($id).child('n').isNumber() ? " + NEWROOT_U + ".child('ich2').child('orbs').child($id).child('n').val() : 0)"
LVL_BUY = " && ".join([
    "newData.val() - " + OD + " >= 1", "newData.val() - " + OD + " <= " + str(CFG['lvlMax']), "newData.val() % 1 === 0", LIVE,
    NEWROOT_U + ".child('ich2').child('orbs').child($id).child('last').val() === 'xmas_lvl'",
    orbs_now + " - " + orbs_new_u + " >= " + str(CFG['lvl'])])
XMAS_U_SP = {".validate": keep_or(LVL_BUY)}

def lb_entry(expr):
    return {".write": SIGNED_IN + " && $id === " + ME, ".validate": "newData.isNumber() && newData.val() === " + expr}
def SHOP_GOT(xu, key):   # v1.20: this write is the Snowflake Shop purchase of `key`
    return ("(" + xu + ".child('sxi').val() === " + key + " && " + xu + ".child('sx').val() > (root.child('xmas').child('u').child($id).child('sx').isNumber() ? root.child('xmas').child('u').child($id).child('sx').val() : 0))")
XU2 = "newData.parent().parent().child('u').child($id)"
XU3 = "newData.parent().parent().parent().child('u').child($id)"
XMAS = {
    "u": {".read": OWNER, "$id": dict({"sp": XMAS_U_SP, ".read": "(" + SELF + ") || " + OWNER, ".write": SIGNED_IN + " && $id === " + ME + " && newData.exists() && " + ELIG
                       + " && now >= " + START + " && now <= " + END + " + " + str(int(CFG['recap'])), ".validate": U_HAS}, **U_FIELDS)},
    "gold": {".read": OWNER, "$id": {".read": "(" + SELF + ") || " + OWNER, ".write": GOLD_BUY}},
    "rw": {".read": SIGNED_IN},
    "cfgo": {".read": SIGNED_IN, "paused": {".write": OWNER, ".validate": "newData.isBoolean()"},
             "start": {".validate": "newData.isNumber()"}, "end": {".validate": "newData.isNumber()"}},
    "removed": {".read": SIGNED_IN, "$id": {".write": OWNER}},
    "staff": {".read": OWNER, "log": {"$k": {".write": OWNER + " && !data.exists()"}}},
    "hits": {"$t": {".read": "(" + SIGNED_IN + " && $t === " + ME + ") || " + OWNER,
                    "$f": {".write": SIGNED_IN + " && ($f === " + ME + " || ($t === " + ME + " && !newData.exists()))",
                           ".validate": "newData.val() === now && newData.parent().parent().parent().child('u').child($f).child('sbl').val() === $t && "
                                        "newData.parent().parent().parent().child('u').child($f).child('sbt').child($t).val() === now"}}},
    "mt": {".read": SIGNED_IN, "$w": {"$id": {".write": SIGNED_IN + " && $id === " + ME,
           ".validate": "newData.isNumber() && newData.val() === (data.isNumber() ? data.val() : 0) + " + str(CFG['chatSf']) + " && "
                        + XU3 + ".child('ca').val() === now && " + XU3 + ".child('xw').val() + '' === $w"}}},
    "lb": {".read": SIGNED_IN, ".indexOn": [".value"], "$id": lb_entry(XU2 + ".child('sf').val()")},
    "lbs": {".read": SIGNED_IN, ".indexOn": [".value"], "$id": lb_entry("(" + XU2 + ".child('sb').isNumber() ? " + XU2 + ".child('sb').val() : 0)")},
    "lbw": {".read": SIGNED_IN, "$w": {".indexOn": [".value"], "$id": {".write": SIGNED_IN + " && $id === " + ME,
            ".validate": "newData.isNumber() && " + XU3 + ".child('ww').val() + '' === $w && newData.val() === " + XU3 + ".child('sf').val() - " + XU3 + ".child('wb').val()"}}},
    "lbh": {".read": SIGNED_IN, "$id": {".write": SIGNED_IN + " && $id === " + ME, ".validate": "newData.isBoolean()"}},
    # v1.18: winter roles won on the wheel (xmas/role/<id>/<role> = true), shown in the ICH member list
    "role": {".read": SIGNED_IN, "$id": {"$r": {".write": SIGNED_IN + " && $id === " + ME + " && !data.exists() && ($r !== 'special' || now < " + str(CFG['bd1']) + ") && ((" + kw_now("newData.parent().parent().parent().child('u').child($id)")
                                                  + " && " + kw_slot("newData.parent().parent().parent().child('u').child($id)") + ".child('r').val() === $r) || " + SHOP_GOT("newData.parent().parent().parent().child('u').child($id)", "'r_' + $r") + ")",
                                                  ".validate": "newData.val() === true"}}},
    "santa": {".write": OWNER,
              "in": {".read": OWNER, "$id": {".read": SELF, ".write": SIGNED_IN + " && $id === " + ME + " && now <= " + str(CFG['signupEnd']),
                                              ".validate": "newData.val() === true && " + LIVE + " && " + ELIG}},
              "to": {".read": OWNER, "$id": {".read": SELF}},
              "from": {".read": OWNER, "$id": {".read": SELF + " && now >= " + str(CFG['openAt'])}},
              "paired": {".read": SIGNED_IN},
              "op": {".read": SIGNED_IN, "$id": {".write": SIGNED_IN + " && $id === " + ME, ".validate": "newData.val() === now && newData.parent().parent().parent().child('u').child($id).child('so').val() === now"}},
              "g": {".read": OWNER, "$id": {".read": "(" + SELF + ") || (" + SIGNED_IN + " && " + X + ".child('santa').child('to').child($id).val() + '' === " + ME
                                             + " && now >= " + str(CFG['openAt']) + ")",
                                             ".write": SIGNED_IN + " && $id === " + ME, ".validate": SANTA_GIFT}}},
}

# Orbs: added only in the same write as a valid claim / door / Santa opening (xmas/u/<id>/ol, checked above)
XU_ORBS = "newData.parent().parent().parent().child('xmas').child('u').child($id)"
ORBS_XMAS = " && ".join([SIGNED_IN, "$id === " + ME, "newData.child('last').val() === 'xmas'",
    XU_ORBS + ".child('ol').child('at').val() === now", "root.child('xmas').child('u').child($id).child('ol').child('at').val() !== now",
    "newData.child('n').val() === " + orbs_now + " + " + XU_ORBS + ".child('ol').child('n').val()",
    "newData.child('spinAt').val() === data.child('spinAt').val()"])
XU_INV = "newData.parent().parent().parent().parent().child('xmas').child('u').child($id)"
OLDU = "root.child('xmas').child('u').child($id)"
def claim_now(xu):
    return "(" + xu + ".child('ct').val() === now && " + OLDU + ".child('ct').val() !== now)"
def door_now(xu):
    return "(" + xu + ".child('dt').val() === now && " + OLDU + ".child('dt').val() !== now)"
WF_ITEM = " && ".join(["$item.contains('_wf')", SIGNED_IN, "$id === " + ME, "!data.exists()", "newData.exists()",
    "((" + claim_now(XU_INV) + " && root.child('xmas').child('rw').child(" + XU_INV + ".child('ck').val() + '').child('i').val() === $item) || ("
    + door_now(XU_INV) + " && " + XU_INV + ".child('dk').val() === 'i' && " + XU_INV + ".child('dv').val() === $item) || ("
    + kw_now(XU_INV) + " && " + kw_slot(XU_INV) + ".child('i').val() === $item) || ($item.beginsWith('bd_') && " + bx("$item.replace('bd_', '')") + ") || " + SHOP_GOT(XU_INV, "$item") + ")"])
XU_B = "newData.parent().parent().parent().parent().parent().child('xmas').child('u').child($id)"
BADGE_WF = ("($i === 'wf26' && newData.val() === 'wf26' && " + claim_now(XU_B) + " && "
            "root.child('xmas').child('rw').child(" + XU_B + ".child('ck').val() + '').child('b').val() === 'wf26') || "
            # v1.18: a badge won on the wheel, or a limited-time badge (date window / spin count)
            "(newData.val() === $i && ((" + kw_now(XU_B) + " && " + kw_slot(XU_B) + ".child('b').val() === $i) || " + bx("$i") + "))")
# v1.14: any Winterfest theme its owner has, without Nitro: the reward table maps "rrggbb_rrggbb" -> the theme's item id
CANDY = ("(newData.isString() && root.child('ich2').child('inventory').child($id).child(root.child('xmas').child('rw').child('thc')"
         ".child(newData.val().replace('#', '').replace(',', '_')).val() + '').exists())")
BUBBLE = ("newData.isString() && newData.val().matches(/^[a-z0-9]{1,20}$/) && (newData.val() === 'none' || "
          "(auth != null && (root.child('uidToId').child(auth.uid).val() + '') === '3000') || $id === '3000' || "
          "newData.val() === data.val() || "
          "root.child('ich2').child('inventory').child($id).child('bb_' + newData.val()).exists())")
API_ALT = "newData.isString() && newData.val().length <= 300 && newData.val().matches(/^(https:\\/\\/[a-zA-Z0-9.-]+)(,https:\\/\\/[a-zA-Z0-9.-]+){0,3}$/)"
SEC_PIN2 = {
    "pin2": {"$id": {".write": SIGNED_IN + " && $id === " + ME + " && (!data.exists() || " + PIN2_SESSION + ") && (newData.exists() || !newData.parent().parent().child('pin2On').child($id).exists())",
                     ".validate": "newData.isString() && newData.val().matches(/^[0-9a-f]{64}$/)"}},
    "pin2On": {"$id": {".read": "(" + SELF + ") || " + OWNER, ".write": SIGNED_IN + " && $id === " + ME + " && (!data.exists() || " + PIN2_SESSION + ")",
                       ".validate": "newData.val() === true && newData.parent().parent().child('pin2').child($id).exists()"}},
    "pin2try": {"$uid": {".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid && newData.exists()",
                         ".validate": "newData.child('at').val() === now && (!data.exists() || data.child('at').val() + 4000 <= now) && ((data.exists() && data.child('h').val() + 3600000 > now) ? "
                                      "(newData.child('h').val() === data.child('h').val() && newData.child('n').val() === data.child('n').val() + 1 && newData.child('n').val() <= 12) : "
                                      "(newData.child('h').val() === now && newData.child('n').val() === 1))"}},
    "pin2ok": {"$uid": {"$t": {".write": "auth != null && auth.uid === $uid && $t === auth.token.auth_time + ''",
                               ".validate": "newData.isString() && newData.val() === newData.parent().parent().parent().child('pin2').child(" + ME + ").val() && "
                                            "(!root.child('sec').child('pin2').child(" + ME + ").exists() || root.child('sec').child('pin2try').child($uid).child('at').val() + 2000 >= now)"}}},
}


# ---------------- v1.16: anti ban evasion + anti raid (see 11. above) ----------------
DKEY = "/^[A-Za-z0-9_-]{22}$/"
def staff_of(x):   # x = an id expression (string): is that account ICH staff?
    return ("(root.child('owners').child(" + x + ").val() === 1 || " + x + " === '3000' || root.child('secretowner').child(" + x + ").val() === 1 || "
            "root.child('admin').child(" + x + ").val() === 1 || root.child('mods').child(" + x + ").val() === 1)")
STAFF_ME = "(auth != null && " + staff_of(ME) + ")"
def mod_up(x):     # v1.21.2: ICH mod or above, the role saved as 1 or true (for #polls)
    v = lambda k: "root.child('" + k + "').child(" + x + ")"
    return ("(" + x + " === '3000' || " + " || ".join("(" + v(k) + ".val() === 1 || " + v(k) + ".val() === true)" for k in ('owners', 'secretowner', 'admin', 'mods')) + ")")
BANNER_ME = ("(" + OWNER + " || root.child('secretowner').child(" + ME + ").val() === 1 || root.child('admin').child(" + ME + ").val() === 1)")
EV = "root.child('sec').child('ev')"
def locked(d):     # browser key expression d is locked right now
    k = EV + ".child('dk').child(" + d + ")"
    return "(" + k + ".exists() && (" + k + ".child('t').val() === 0 || " + k + ".child('t').val() > now))"
CFG_ = "root.child('sec').child('cfg')"
EVC = EV + ".child('c')"
LOCK_ON = ("(" + CFG_ + ".child('lockdown').val() === true || (" + CFG_ + ".child('lockUntil').isNumber() && " + CFG_ + ".child('lockUntil').val() > now))")
SELF_ID = "auth != null && root.child('idToUid').child($id).val() === auth.uid"
DK_U = "newData.child('u').val() + ''"
STAMP = {".write": SELF_ID, ".validate": "newData.val() === now && $d.matches(" + DKEY + ")"}
SEC_EV = {".read": STAFF_ME,
    # c = settings: from (accounts numbered from here need sec/reg/<uid>/at), age (ICH minimum account age), dev (false = no browser check)
    "c": {".read": "auth != null", ".write": OWNER,
          "from": {".validate": "newData.isNumber() && newData.val() >= 1"},
          "age": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 2592000000"},
          "dev": {".validate": "newData.isBoolean()"},
          "$other": {".validate": False}},
    "dv": {"$id": {
        ".read": SELF_ID,
        ".write": SELF_ID + " && newData.exists() && (!data.exists() || data.child('d').val() === newData.child('d').val() || !" + locked("data.child('d').val()") + ")",
        ".validate": "newData.child('d').isString() && newData.child('d').val().matches(" + DKEY + ") && newData.child('at').val() === now"}},
    "ud": {"$id": {"$d": STAMP}},
    "dl": {"$d": {"$id": STAMP}},
    "dk": {"$d": {
        ".read": "auth != null",
        ".write": "auth != null && (newData.exists() ? (" + EV + ".child('ud').child(" + DK_U + ").child($d).exists() && !" + staff_of(DK_U) + " && ("
                  + BANNER_ME + " || (root.child('mods').child(" + ME + ").val() === 1 && newData.child('t').val() > 0 && newData.child('t').val() <= root.child('muted').child(" + DK_U + ").val()) || "
                  "(" + DK_U + " === " + ME + " && !" + locked("$d") + "))) : (" + STAFF_ME + " || (data.child('t').val() > 0 && data.child('t').val() <= now)))",
        ".validate": "newData.hasChildren(['u','t','at']) && newData.child('t').isNumber() && newData.child('t').val() >= 0 && newData.child('at').val() === now"}},
}
REG_AT = "root.child('sec').child('reg').child(auth.uid).child('at')"
S_ID = "newData.child('senderId').val() + ''"
DV_S = EV + ".child('dv').child(" + S_ID + ")"
ICH_AGE = "(" + LOCK_ON + " ? 21600000 : (" + EVC + ".child('age').isNumber() ? " + EVC + ".child('age').val() : 600000))"
EVADE_MSG = (" && ($key.beginsWith('dm_') || (root.child('channelServer').child($key).exists() && root.child('channelServer').child($key).val() !== 'ich') || " + staff_of(S_ID) + " || ("
             "(" + EVC + ".child('dev').val() === false || (" + DV_S + ".child('d').isString() && !" + locked(DV_S + ".child('d').val()") + ")) && "
             "(!(" + EVC + ".child('from').isNumber() && newData.child('senderId').val() >= " + EVC + ".child('from').val()) || (" + REG_AT + ".isNumber() && now - " + REG_AT + ".val() >= " + ICH_AGE + "))))")
ICHBAN_MSG = ("(!root.child('ich2').child('bans').child('ich').child(newData.child('senderId').val() + '').exists() || $key.beginsWith('dm_') || "
              "(root.child('channelServer').child($key).exists() && root.child('channelServer').child($key).val() !== 'ich'))")


def walk(o, fn, path=''):
    if isinstance(o, dict):
        for k in list(o.keys()):
            if isinstance(o[k], str):
                o[k] = fn(o[k], path + '/' + k)
            else:
                walk(o[k], fn, path + '/' + k)


def balanced(expr):
    st, q, i = [], None, 0
    pairs = {')': '(', ']': '[', '}': '{'}
    while i < len(expr):
        c = expr[i]
        if q:
            if c == '\\':
                i += 2
                continue
            if c == q:
                q = None
        elif c == '/' and i + 1 < len(expr) and (expr[i - 1:i] in ('(', ' ', ',') or i == 0):
            j = i + 1   # a regex literal
            while j < len(expr) and expr[j] != '/':
                j += 2 if expr[j] == '\\' else 1
            i = j + 1
            continue
        elif c in '\'"':
            q = c
        elif c in '([{':
            st.append(c)
        elif c in ')]}':
            if not st or st.pop() != pairs[c]:
                return False, 'unbalanced ' + c + ' at ' + str(i)
        i += 1
    if q:
        return False, 'unclosed quote'
    if st:
        return False, 'unclosed ' + ''.join(st)
    return True, ''


SLOW_OLD = "($key === 'promote' && (newData.parent().parent().parent().child('ich2').child('slow').child('promote')"
SLOW_NEW = "(($key === 'promote' || $key === 'suggestions' || $key === 'reports') && (newData.parent().parent().parent().child('ich2').child('slow').child($key)"


# v1.15: uploaded files (see 7. above)
FID_OK = "$fid.matches(/^[A-Za-z0-9_-]{16,32}$/)"
FILE_M = "newData.parent().parent().child('m')"
FILES = {"$fid": {
    ".read": SIGNED_IN,
    ".write": "auth != null && data.exists() && !newData.exists() && (data.child('m').child('by').val() + '' === " + ME + " || " + OWNER + ")",
    "m": {
        ".write": MEMBER_OK + " && !data.exists() && " + FID_OK + " && newData.child('by').val() + '' === " + ME,
        ".validate": "newData.hasChildren(['by','name','size','type','n','at']) && newData.child('at').val() === now && newData.child('n').val() * 524288 >= newData.child('size').val()",
        "by": {".validate": "newData.isNumber()"},
        "name": {".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 120"},
        "size": {".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 52428800"},
        "type": {".validate": "newData.isString() && newData.val().length <= 100"},
        "n": {".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 100"},
        "at": {".validate": "newData.isNumber()"},
        "p": {".validate": "newData.isString() && newData.val().length <= 60000 && newData.val().beginsWith('data:image/jpeg;base64,')"},
        "$other": {".validate": False}},
    "c": {"$i": {
        ".write": "auth != null && !data.exists() && " + FILE_M + ".child('by').val() + '' === " + ME + " && " + FILE_M + ".child('at').val() > now - 10800000",
        ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 700000 && $i.matches(/^([0-9]|[1-9][0-9])$/)"}},
    "$other": {".validate": False}}}
FILE_URL = "(newData.isString() && newData.val().matches(/^ich2f:[A-Za-z0-9_-]{16,32}$/))"
NITRO_ID = ("(root.child('mvp').child($id).exists() || (root.child('ich2').child('nitroTrial').child($id).isNumber() && root.child('ich2').child('nitroTrial').child($id).val() > now)"
            " || root.child('owners').child($id).val() === 1 || root.child('owners').child($id).val() === true || $id === '3000' || root.child('secretowner').child($id).val() === 1)")
AV_GIF = "newData.isString() && (newData.val() === '' || (newData.val().length <= 2900000 && newData.val().beginsWith('data:image/gif;base64,') && " + NITRO_ID + "))"


_ARG = r"(?:'[^'\\]*'|auth\.uid|\$[A-Za-z0-9_]+)"
_CHAIN = re.compile(r"(?:\.child\(" + _ARG + r"\)){2,}")
_ONE = re.compile(r"\.child\((" + _ARG + r")\)")
def compact(expr):
    """v1.19: .child('a').child(auth.uid).child('b') -> .child('a/'+auth.uid+'/b'). Fixed names, auth.uid and $vars only."""
    def merge(m):
        parts = _ONE.findall(m.group(0))
        lits, out = [], []
        for a in parts:
            if a.startswith("'"):
                lits.append(a[1:-1])
            else:
                out.append(('lit', '/'.join(lits)) if lits else None); lits = []
                out.append(('var', a))
        if lits:
            out.append(('lit', '/'.join(lits)))
        out = [x for x in out if x]
        # build: literal pieces get the '/' joints
        expr_parts = []
        for i, (kind, v) in enumerate(out):
            if kind == 'lit':
                pre = '/' if i > 0 else ''
                post = '/' if i < len(out) - 1 else ''
                expr_parts.append("'" + pre + v + post + "'")
            else:
                if i > 0 and out[i - 1][0] == 'var':
                    expr_parts.append("'/'")
                expr_parts.append(v)
        return '.child(' + '+'.join(expr_parts) + ')'
    return _CHAIN.sub(merge, expr)

def _close(s, i):
    """index just past the bracket group opening at s[i] (quotes and regex literals are skipped)"""
    depth, q, j = 0, None, i
    while j < len(s):
        c = s[j]
        if q:
            if c == '\\':
                j += 2; continue
            if c == q:
                q = None
        elif c in "'\"":
            q = c
        elif c == '(':
            depth += 1
        elif c == ')':
            depth -= 1
            if depth == 0:
                return j + 1
        j += 1
    raise ValueError('unbalanced at %d' % i)


def slim(doc):
    """v1.21: the same rules in fewer bytes, so the new checks fit under Firebase's 256 KB.
    1. messages .validate asked "is this an ICH channel?" three times in a row, `(!(ICH) || A) && (!(ICH) || B) &&
       (!(ICH) || C)`; now once: `(!(ICH) || (A && B && C))`.
    2. clauses that are always true are dropped: `(true) && `, `(... || true)`, `(... || !false)`."""
    m = doc['rules']['messages']['$key']['$msg']
    v = m['.validate']
    key = "(!($key === 'global' ||"
    starts = []
    i = v.find(key)
    while i >= 0:
        starts.append(i); i = v.find(key, i + 1)
    assert len(starts) == 3, 'expected the ICH check 3 times in messages .validate, found %d' % len(starts)
    parts = []
    for st in starts:
        inner_open = st + 1                      # the "(" of "!(...)"
        neg = v.index('(', inner_open + 1)       # "!(" -> the list's own bracket
        lst_end = _close(v, neg)
        assert v[lst_end:lst_end + 4] == ' || '
        end = _close(v, st)
        parts.append((st, end, v[neg:lst_end], v[lst_end + 4:end - 1]))
    assert parts[0][2] == parts[1][2] == parts[2][2]
    for a, b in zip(parts, parts[1:]):
        assert v[a[1]:b[0]] == ' && ', 'the three ICH checks are not next to each other'
    merged = '(!' + parts[0][2] + ' || (' + ' && '.join('(' + p[3] + ')' for p in parts) + '))'
    m['.validate'] = v[:parts[0][0]] + merged + v[parts[2][1]:]
    w = m['.write']
    assert w.startswith('(true) && ')
    w = w[len('(true) && '):]
    dead = (" && (root.child('owners').child(newData.child('senderId').val() + '').val() === 1 || "
            "root.child('secretowner').child(newData.child('senderId').val() + '').val() === 1 || true)")
    assert w.count(dead) == 1
    m['.write'] = w.replace(dead, '')
    # 3. a run of 4+ `$key === 'a' || $key === 'b' || ...` becomes `$key.matches(/^(a|b|...)$/)` (only where the run is a
    #    whole OR group: "(" or "|| " before it and ")" or " ||" after it, so && precedence can't change the meaning)
    RUN = re.compile(r"\$key === '([a-z_]+)'(?: \|\| \$key === '[a-z_]+'){3,}")
    def regexify(s):
        out, i = [], 0
        for mt in RUN.finditer(s):
            a, b = mt.start(), mt.end()
            pre, post = s[max(0, a - 3):a], s[b:b + 3]
            if not (pre.endswith('(') or pre == '|| ') or not (post.startswith(')') or post == ' ||'):
                continue
            names = re.findall(r"\$key === '([a-z_]+)'", mt.group(0))
            out.append(s[i:a]); out.append("$key.matches(/^(" + '|'.join(names) + ")$/)"); i = b
        out.append(s[i:])
        return ''.join(out)
    def walk_all(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if isinstance(v, str) and k in ('.read', '.write', '.validate'):
                    o[k] = regexify(v)
                else:
                    walk_all(v)
    walk_all(doc)
    t = m['text']['.validate']
    dead2 = (" && ($key.beginsWith('dm_') || (root.child('owners').child((newData.parent().child('senderId').val() + '')).val() === 1 || "
             "(newData.parent().child('senderId').val() + '') === '3000') || !false)")
    assert t.count(dead2) == 1
    m['text']['.validate'] = t.replace(dead2, '')


# v1.21: "is $key an ICH channel?" (the built-in text channels and any channel recorded as ICH's). #promote-your-server is
# left out on purpose: it is the one ICH channel where invite links may be posted.
ICHX = ("($key.matches(/^(global|chill|winter|spam|gamenight|music|art|memes|suggestions|reports|shitpost|polls|staffpolls|announcements)$/) || "
        "root.child('channelServer/'+$key).val() === 'ich')")


def swap1(expr, old, new):
    """replace exactly one occurrence of `old` in a rule expression, whatever the spacing between its pieces"""
    pat = r'\s*'.join(re.escape(t) for t in minify_rules.tokens(old))
    hits = list(re.finditer(pat, expr))
    assert len(hits) == 1, (old, len(hits))
    h = hits[0]
    return expr[:h.start()] + new + expr[h.end():]


def v1213(r):
    """v1.21.3: up to 10 pictures and 10 files in one message, like Discord (was 5 each). Only the slot numbers allowed
    (images/$i, files/$i: 0-4 -> 0-9) and the picture-check result (scan: up to 10 letters) change; every other check on a
    picture or file (type, size, where it's stored) stays exactly as it was."""
    m = r['messages']['$key']['$msg']
    for k in ('images', 'files'):
        v = m[k]['$i']['.validate']
        assert v.count("$i.matches(/^[0-4]$/)") == 1, k
        m[k]['$i']['.validate'] = v.replace("$i.matches(/^[0-4]$/)", "$i.matches(/^[0-9]$/)")
    sv = m['scan']['.validate']
    assert sv.count("(,[cnd]){0,4}") == 1
    m['scan']['.validate'] = sv.replace("(,[cnd]){0,4}", "(,[cnd]){0,9}")
    # v1.21.3: file sizes: everyone up to 50 MB (100 pieces of 512 KB; the page holds free accounts to 20 MB), Nitro up to
    # 100 MB (200 pieces), the site owner (3000, hard-coded) up to ~5 GB (9,999 pieces). A piece is still at most 700,000
    # characters, and only the file's uploader writes it.
    f = r['ich2']['files']['$fid']
    # v1.21.3: Nitro uploads up to 100 MB (200 pieces); Nitro = the same test the banner rule uses (mvp/<id> or a running trial)
    NITRO = lambda x: ("(root.child('mvp/'+" + x + ").exists()||(root.child('ich2/nitroTrial/'+" + x + ").isNumber()&&root.child('ich2/nitroTrial/'+" + x + ").val()>now))")
    BY = "(newData.parent().child('by').val()+'')"
    OWN = BY + "==='3000'"
    sz = f['m']['size']
    sz['.validate'] = swap1(sz['.validate'], "newData.val()<=52428800", "(newData.val()<=52428800||(" + NITRO(BY) + "&&newData.val()<=104857600)||(" + OWN + "&&newData.val()<=5242880000))")
    nn = f['m']['n']
    nn['.validate'] = swap1(nn['.validate'], "newData.val()<=100", "(newData.val()<=100||(" + NITRO(BY) + "&&newData.val()<=200)||(" + OWN + "&&newData.val()<=9999))")
    ci = f['c']['$i']
    CBY = "(newData.parent().parent().child('m/by').val()+'')"
    ci['.validate'] = swap1(ci['.validate'], "$i.matches(/^([0-9]|[1-9][0-9])$/)", "($i.matches(/^([0-9]|[1-9][0-9])$/)||(" + NITRO(CBY) + "&&$i.matches(/^(1[0-9][0-9])$/))||(" + CBY + "==='3000'&&$i.matches(/^(0|[1-9][0-9]{0,3})$/)))")
    # ...and an animated avatar up to ~9.9 MB (the database's limit for one value) instead of 2.9 MB
    g = r['avatars']['$id']['g']
    g['.validate'] = swap1(g['.validate'], "newData.val().length<=2900000", "(newData.val().length<=2900000||($id==='3000'&&newData.val().length<=9900000))")
    # v1.21.3 holiday events (js/holiday/): one small rule shared by every holiday, reused each year. Your own settings
    # only (the prefs node's read/write rules stay as they are): ich2/prefs/<you>/hol = {value: {<event>: {on, vol}}}.
    # A new holiday (halloween, newyear...) needs no rules change at all.
    r['ich2']['prefs']['$id']['hol'] = {'value': {'$ev': {
        '.validate': "$ev.matches(/^[a-z0-9]{2,20}$/)&&newData.hasChild('on')",
        'on': {'.validate': "newData.isBoolean()"},
        'vol': {'.validate': "newData.isNumber()&&newData.val()>=0&&newData.val()<=100"},
        '$o': {'.validate': False}}}, '$o': {'.validate': False}}


def v1215(r):
    """v1.21.5 calls: camera and screen share in voice channels and DM calls.
    1. voice/members/<id> may say cam / share (true or false) so everyone in the call knows to show your video.
       ch already takes any short string: a DM call is 'call:<hash of the DM>' (the DM itself isn't readable from it).
    2. vsig connection notes up to 30,000 characters (12,000 before): a note with video in it is ~6-10 KB, and networks with
       many addresses add more. They are still deleted by the receiver as soon as it reads them."""
    m = r['voice']['members']['$id']
    m['cam'] = {'.validate': "newData.isBoolean()"}
    m['share'] = {'.validate': "newData.isBoolean()"}
    k = r['vsig']['$to']['$from']['$k']
    k['.validate'] = swap1(k['.validate'], "newData.child('d').val().length <= 12000", "newData.child('d').val().length <= 30000")
    # 3. voice/relay: the TURN relay for networks that block direct calls (schools, hotspots, VPNs). Only 3000 sets it (in
    #    Settings -> Voice & Video); everyone signed in reads it, because every call needs it. Either api = a Metered
    #    "TURN credentials" address (https://<app>.metered.live/api/v1/turn/credentials?apiKey=...) or urls + username +
    #    credential of any TURN server.
    r['voice']['relay'] = {
        '.read': "auth != null && root.child('uidToId/'+auth.uid).exists()",
        '.write': "auth != null && (root.child('uidToId/'+auth.uid).val()+'') === '3000'",
        'api': {'.validate': "newData.isString() && newData.val().length <= 600 && newData.val().beginsWith('https://')"},
        'urls': {'.validate': "newData.isString() && newData.val().length <= 600 && newData.val().matches(/^turns?:/)"},
        'username': {'.validate': "newData.isString() && newData.val().length <= 200"},
        'credential': {'.validate': "newData.isString() && newData.val().length <= 200"},
        'at': {'.validate': "newData.isNumber()"},
        '$other': {'.validate': False}}



def v1216(r):
    """v1.21.6 mutual friends: friends/<a>/<b> (is a friends with b?) can be read by anyone who is friends with b themselves.
    So a profile can show the friends you share with someone, without anyone seeing friends of theirs you don't know."""
    r['friends']['$a']['$b']['.read'] = "auth!=null&&root.child('friends/'+root.child('uidToId/'+auth.uid).val()+'/'+$b).exists()"



def v1218(r):
    """v1.21.8 emoji style setting: ich2/prefs/<you>/emojiPack = {value: one of the five packs}"""
    r['ich2']['prefs']['$id']['emojiPack'] = {
        'value': {'.validate': "newData.isString()&&newData.val().matches(/^(twemoji|fluent|fluent3d|google|system)$/)"},
        '$x': {'.validate': 'false'}}



def v122(r):
    """v1.22.1 Sodium: ich2/users/<id>/sodium = the database's time the account was first linked with Sodium (made there,
    linked there, or signed in there): shows the "Linked with Sodium" badge. Only the account itself can set it (the $id
    write rule), only as the database's own time, only once; after that only 3000 can change it. The rules can't see Sodium,
    so a modified page could set it too: it's a badge, not a permission. The "no password yet" note lives in
    ich2/private/<id>/sodium, which the existing private rules already cover."""
    r['ich2']['users']['$id']['sodium'] = {'.validate': "(auth!=null&&(root.child('uidToId/'+auth.uid).val()+'')==='3000')||(!data.exists()&&newData.val()===now)"}



def v1225(r):
    """v1.22.5 voice fixes.
    1. voice/members/<id>: a join with a NEW session (a new sid) is a fresh join: its start time is checked against now, not
       against an old row of yours. An old row (another tab, or one left behind when a laptop slept or the internet dropped)
       made every later join fail, so some accounts could never connect.
    2. voice/members/<id>/w: the camera / screen you're watching ("<id>:cam" / "<id>:scr", or ""), in channels over 12 people.
    (View Votes on polls needs nothing new: polls/<channel>/<poll>/v is already readable by signed-in people.)"""
    m = r['voice']['members']['$id']
    # 1. joining with a NEW session (a new sid) is a fresh join: the start time is checked against now, not against an old
    #    row of yours. An old row (another tab, or one left behind) used to make every later join fail.
    old = "data.exists() ? newData.child('at').val() === data.child('at').val() :"
    assert m['.validate'].count(old) == 1, 'voice/members validate changed'
    m['.validate'] = m['.validate'].replace(old, "(data.exists() && data.child('sid').val() === newData.child('sid').val()) ? newData.child('at').val() === data.child('at').val() :")
    # 2. w: the stream you're watching in a big channel ("<id>:cam" / "<id>:scr", or "")
    m['w'] = {'.validate': "newData.isString() && newData.val().length <= 40"}


def v1232(r):
    """v1.23.2: a timeout in ICH only stops chatting in ICH.
    1. DMs and group chats: messages/<dm_...|gdm_...> were refused while you're timed out in ICH (the page said "you can still use
       DMs"). Group chats were also refused by an ICH ban, a browser lock and the new-account wait; those are for ICH chat only.
    2. Winterfest (the Pass, doors, the shop, gifts): no longer refused while timed out (elig() above). An ICH ban still stops it."""
    m = r['messages']['$key']['$msg']
    w = m['.write']
    S = "newData.child('senderId').val() + ''"
    old = "(!root.child('muted').child(" + S + ").exists() || root.child('muted').child(" + S + ").val() <= now)"
    assert w.count(old) == 1, 'messages write: timeout check changed'
    w = w.replace(old, "($key.matches(/^g?dm_/) || " + old[1:-1] + ")")
    for a, b in [(".exists() || $key.beginsWith('dm_') || (root.child('channelServer')", ".exists() || $key.matches(/^g?dm_/) || (root.child('channelServer')"),
                 ("&& ($key.beginsWith('dm_') || (root.child('channelServer')", "&& ($key.matches(/^g?dm_/) || (root.child('channelServer')")]:
        assert w.count(a) == 1, 'messages write changed: ' + a + ' ' + str(w.count(a))
        w = w.replace(a, b)
    m['.write'] = w


def v1224(r):
    """v1.22.4 voice moderation: Server Mute, Server Deafen and Disconnect, in ICH (mods and up) and in every server.
    1. voice/smod/<server>/<id> = {m, d, by, at}: m = server muted, d = server deafened (server 'ich' = ICH). Everyone signed
       in reads it (to show the icons and silence that person). Who writes it:
       - ICH: the same staff ladder as voice/forceMuted (owners over everyone but owners, admins over non-admins, mods over
         non-staff).
       - Other servers: the server owner, a site owner, or someone whose role has Mute Members (m) / Deafen Members (d)
         (serverMembers/<server>/<id>/p/voiceMute / voiceDeaf, or the @everyone role). Never on the server's owner.
         Clearing a flag needs the same permission as setting it (the entry is
         rewritten with m / d false, never deleted, outside ICH). Role order is checked by the page (like Timeout).
    2. voice/members/<id>: while that person is server muted (or deafened) in the server of the channel they're in, muted
       must be true; while server deafened, deaf must be true. A page can't write itself unmuted.
    3. voice/members/<id> may be removed (Disconnect) by the server owner or someone with Move Members (p/voiceMove) in the
       server of the channel that person is in, never the owner. ICH staff could already do this.
    4. Role permissions / channel overrides / the member permission copy take voiceDeaf and voiceMove."""
    MEID = ME
    def can(k, S):   # the person writing has permission k in server S (an expression)
        # v1.22.5: never `+` on a value that may be missing (real Firebase treats null + '' as an error, which refuses the write)
        return ("((root.child('servers').child(" + S + ").child('ownerId').exists() && root.child('idToUid').child(root.child('servers').child(" + S + ").child('ownerId').val() + '').val() === auth.uid) || " + OWNER + " || "
                "root.child('serverMembers').child(" + S + ").child(" + MEID + ").child('p').child('" + k + "').val() === true || "
                "(root.child('serverRoles').child(" + S + ").child('everyone').child('perms').child('" + k + "').val() === true && "
                "root.child('serverMembers').child(" + S + ").child(" + MEID + ").exists()))")
    LADDER = r['voice']['forceMuted']['$id']['.write']
    NOT_SOWNER = "(!root.child('servers').child($sid).child('ownerId').exists() || $id !== root.child('servers').child($sid).child('ownerId').val() + '')"
    SRV = "($sid !== 'ich' && root.child('servers').child($sid).exists() && " + NOT_SOWNER + ")"
    r['voice']['smod'] = {
        '.read': "auth != null && root.child('uidToId/'+auth.uid).exists()",
        '$sid': {'$id': {
            # other servers never delete the entry (lifting both writes m and d false), so each flag's own check covers it
            '.write': "auth != null && (($sid === 'ich' && (" + LADDER + ")) || (" + SRV + " && newData.exists() && (" + can('voiceMute', '$sid') + " || " + can('voiceDeaf', '$sid') + ")))",
            '.validate': "newData.hasChildren(['by']) && newData.child('by').val() + '' === " + MEID,
            'm': {'.validate': "newData.isBoolean() && ($sid === 'ich' || newData.val() === (data.val() === true) || " + can('voiceMute', '$sid') + ")"},
            'd': {'.validate': "newData.isBoolean() && ($sid === 'ich' || newData.val() === (data.val() === true) || " + can('voiceDeaf', '$sid') + ")"},
            'by': {'.validate': "newData.isNumber()"},
            'at': {'.validate': "newData.isNumber()"},
            '$other': {'.validate': False}}}}
    m = r['voice']['members']['$id']
    # the server of the channel in this row: ICH's General Voice, else channelServer/<channel>
    # v1.22.5 fix: ICH General Voice / calls have no channelServer entry; `null + ''` made this an error, which refused
    # EVERY join. Each lookup is now checked to exist first.
    def flag(k, ch):
        return ("(newData.parent().child('ch').isString() && ((" + ch + " === 'ich_voice' && root.child('voice').child('smod').child('ich').child($id).child('" + k + "').val() === true) || "
                "(root.child('channelServer').child(" + ch + ").isString() && root.child('voice').child('smod').child(root.child('channelServer').child(" + ch + ").val()).child($id).child('" + k + "').val() === true)))")
    NCH = "newData.parent().child('ch').val()"
    m['muted']['.validate'] = "(" + m['muted']['.validate'] + ") && (newData.val() === true || !(" + flag('m', NCH) + " || " + flag('d', NCH) + "))"
    m['deaf']['.validate'] = "newData.isBoolean() && (newData.val() === true || !" + flag('d', NCH) + ")"
    OS = "root.child('channelServer').child(data.child('ch').val()).val()"
    m['.write'] = "(" + m['.write'] + ") || (auth != null && !newData.exists() && data.exists() && data.child('ch').isString() && root.child('channelServer').child(data.child('ch').val()).isString() && root.child('servers').child(" + OS + ").exists() && "
    m['.write'] += "(!root.child('servers').child(" + OS + ").child('ownerId').exists() || $id !== root.child('servers').child(" + OS + ").child('ownerId').val() + '') && " + can('voiceMove', OS) + ")"
    # 4. the new permission keys
    for k in ('voiceDeaf', 'voiceMove'):
        r['serverMembers']['$sid']['$id']['p'][k] = {'.validate': "newData.isBoolean()"}
        perms = r['serverRoles']['$sid']['$rid']['perms']
        if '$other' in perms:
            perms[k] = {'.validate': "newData.isBoolean()"}
        ov = r['serverChannels']['$sid']['$cid'].get('ov')
        if ov:
            for a in ('allow', 'deny'):
                if '$other' in ov['$rid'][a]:
                    ov['$rid'][a][k] = {'.validate': 'newData.isBoolean()'}



def v121(r):
    """v1.21 additions (all small, to stay under 256 KB):
    1. ICH channels other than #promote-your-server refuse invite links (ICH's #/invite/ links and discord.gg) in message
       text, new or edited. The page takes the link out before sending, so this only stops old or modified pages.
    2. Polls in ICH only in #polls (polls/<key>/<msg>/q can't be made for another ICH channel), and in #polls only mods and
       up may post one (everyone still votes). (v1.21.1 also let Supporters; v1.21.2 is mods and up, role saved as 1 or true.)
    3. Nitro trial: the banner image (avatars/<id>/b) is allowed during a running trial, like the animated avatar.
    4. Pass claims up to tier 100 (f100 / g100).
    5. Channels: slowmode in seconds (slow, 0-21600) and a 'polls' switch in channel permission overrides (ov).
    6. Servers: a welcome message (wmsg) and an accent colour (acc). Server stickers: serverEmoji entries with st = true.
    7. ich2/users/<id>/streak = "<days>,<day number>": the login streak shown on profiles.
    8. The Sakura Blossom bundle (3,400 Orbs): Sakura Drift, Sakura Fall, the Sakura nameplate, the Cherry Blossom frame and
       the Sakura Script name style."""
    m = r['messages']['$key']['$msg']
    m['text']['.validate'] += (" && !(" + ICHX + " && (newData.val().contains('invite/') || newData.val().contains('discord.gg/')))")
    w = m['.write']
    POLL_IN = "($key === 'polls' && (newData.child('text').isString() && newData.child('text').val().beginsWith('\U0001F4CA **') && !newData.child('images').exists() && !newData.child('files').exists()))"
    assert w.count(POLL_IN) == 1, 'polls branch not found'
    # v1.21.2: #polls takes polls from anyone again; #staff-polls (key staffpolls) takes them only from mods and up (owners,
    # secret owners, admins, mods, the role saved as 1 or true: the page counts both as staff).
    STAFF_IN = POLL_IN.replace("($key === 'polls' &&", "($key === 'staffpolls' &&", 1)[:-1] + " && " + mod_up("newData.child('senderId').val() + ''") + ")"
    m['.write'] = w.replace(POLL_IN, "(" + POLL_IN + " || " + STAFF_IN + ")")
    # v1.21.3: everyone signed in reads #staff-polls and votes in it, like any ICH channel (it isn't in the base rules' ICH
    # lists, so it gets the same check they use); only making a poll there is staff-only (above)
    k = r['messages']['$key']
    k['.read'] = "($key === 'staffpolls' ? (auth != null && root.child('uidToId').child(auth.uid).exists()) : (" + k['.read'] + "))"
    q = r['polls']['$key']['$msg']['q']
    # v1.21.2: mods and up (3000 included) may attach a poll in any ICH channel; everyone else only in #polls (where only mods
    # and up can post one), so in ICH members still never make polls
    q['.write'] = "(" + q['.write'] + ") && ($key === 'polls' || !" + ICHX + " || " + mod_up("root.child('uidToId/'+auth.uid).val() + ''") + ")"
    b = r['avatars']['$id']['b']
    TRIAL = "(root.child('ich2/nitroTrial/'+$id).isNumber() && root.child('ich2/nitroTrial/'+$id).val() > now)"
    assert b['.validate'].count("(root.child('mvp').child($id).exists() || $id === '3000')") == 1 or b['.validate'].count("root.child('mvp/'+$id).exists()") >= 1
    b['.validate'] = b['.validate'].replace("$id === '3000') ||", "$id === '3000') || " + TRIAL + " ||", 1)
    assert TRIAL in b['.validate'], 'banner trial clause not added'
    ch = r['serverChannels']['$sid']['$cid']
    ch['slow'] = {'.validate': 'newData.isNumber() && newData.val() >= 0 && newData.val() <= 21600'}
    for k in ('allow', 'deny'):
        ch['ov']['$rid'][k]['polls'] = {'.validate': 'newData.isBoolean()'}
    sv = r['servers']['$sid']
    sv['wmsg'] = {'.validate': 'newData.isString() && newData.val().length <= 200'}
    sv['acc'] = {'.validate': "newData.isString() && newData.val().matches(/^#[0-9a-fA-F]{6}$/)"}
    r['serverEmoji']['$sid']['$eid']['st'] = {'.validate': 'newData.isBoolean()'}
    r['ich2']['users']['$id']['streak'] = {'.validate': "newData.isString() && newData.val().matches(/^[0-9]{1,5},[0-9]{1,6}$/)"}
    it = r['ich2']['inventory']['$id']['$item']
    t = it['.write']
    assert t.count(": 999999999)") == 1
    t = t.replace(": 999999999)", ": ($item === 'bundle_sakura' ? 3400 : 999999999))")
    LAST = "newData.parent().parent().parent().child('orbs').child($id).child('last').val()"
    assert t.count(LAST + " === 'bundle_reverie'") == 1
    SAK = ("(" + LAST + " === 'bundle_sakura' && $item.matches(/^(deco_sakura|fx_petals|np_sakura|fr_sakura|ns_sakura)$/) && "
           "newData.parent().child('bundle_sakura').exists() && !data.parent().child('bundle_sakura').exists())")
    t = t.replace("(" + LAST + " === 'bundle_reverie'", SAK + " || (" + LAST + " === 'bundle_reverie'")
    it['.write'] = t


def main():
    doc = json.load(open(BASE, encoding='utf-8'))
    r = doc['rules']
    changes = []

    def edit(s, p):
        t = s
        if "$key === 'chill'" in t:
            # v1.18.9: + #spam, an ICH channel like #general (anyone posts; the wheel counts it)
            t = t.replace("$key === 'chill'", "$key === 'chill' || $key === 'winter' || $key === 'spam' || $key === 'gamenight' || $key === 'music' || $key === 'art' || $key === 'memes'")
        # v1.14.7: #suggestions is an ICH channel (read / presence / typing / reactions / protections like #promote-your-server)
        # v1.21.2: + #reports (bugs, problems, rule-breakers), the same 6-hour slowmode (ich2/slow/reports)
        t = t.replace("$key === 'promote' ||", "$key === 'promote' || $key === 'suggestions' || $key === 'reports' ||")
        t = t.replace("$key === 'promote')", "$key === 'promote' || $key === 'suggestions' || $key === 'reports')")
        # ...and shares its slowmode check: posting needs ich2/slow/<channel>/<sender> stamped with now in the same write
        t = t.replace(SLOW_OLD, SLOW_NEW)
        t = t.replace("root.child('sec').child('cfg').child('needSession').val() === false", "root.child('sec').child('cfg').child('needSession').val() !== true")
        t = t.replace("root.child('sec').child('cfg').child('needTicket').val() === false", "root.child('sec').child('cfg').child('needTicket').val() !== true")
        t = t.replace(OLD_PIN, PIN2_OK)
        # v1.18.3: old network blocks (sec/ipBlocks, matched through the backend-era session's network hash sec/sess/<uid>/h)
        # only apply while sessions are switched on. With no backend, those session records never change, so anyone whose
        # last backend session was on a blocked network (a whole school, say) was silently unable to post in ICH, forever.
        t = t.replace("|| !(root.child('sec').child('ipBlocks')", "|| root.child('sec').child('cfg').child('needSession').val() !== true || !(root.child('sec').child('ipBlocks')")
        if t != s:
            changes.append(p)
        return t
    walk(r, edit)
    if not any('needSession' in c or True for c in changes):
        pass

    # v1.14.7: #suggestions' 6-hour slowmode timer, the same rule as #promote-your-server's
    slow = r['ich2']['slow']
    slow['suggestions'] = json.loads(json.dumps(slow['promote']))
    slow['reports'] = json.loads(json.dumps(slow['promote']))   # v1.21.2: #reports
    r['xmas'] = XMAS
    item = r['ich2']['inventory']['$id']['$item']
    item['.write'] = "(!$item.contains('_wf') && (" + item['.write'] + ")) || (" + WF_ITEM + ")"
    orb = r['ich2']['orbs']['$id']
    SPIN_MAX = "(newData.child('n').isNumber() ? newData.child('n').val() : 0) - (data.child('n').isNumber() ? data.child('n').val() : 0) <= 25"
    assert orb['.write'].count(SPIN_MAX) == 1
    # v1.14: the Daily Spin pays 5x while Winterfest runs (50-125)
    orb['.write'] = orb['.write'].replace(SPIN_MAX, SPIN_MAX[:-2] + "(now >= " + START + " && now <= " + END + " ? " + str(25 * CFG['spinX']) + " : 25)")
    orb['.write'] = "(" + orb['.write'] + ") || (" + ORBS_XMAS + ")"
    u = r['ich2']['users']['$id']
    u['themeColors']['.validate'] = u['themeColors']['.validate'] + " || " + CANDY
    u['bubble'] = {".validate": BUBBLE}
    u['badges']['$i']['.validate'] = u['badges']['$i']['.validate'] + " || " + BADGE_WF
    cfg = r['sec']['cfg']
    cfg['apiAlt'] = {".validate": API_ALT}
    cfg['needPin'] = {".validate": "newData.isBoolean()"}
    r['sec'].update(SEC_PIN2)
    # v1.15: uploaded files, messages pointing at them, Nitro animated avatars
    r['ich2']['files'] = FILES
    fu = r['messages']['$key']['$msg']['files']['$i']['url']
    fu['.validate'] = '(' + fu['.validate'] + ') || ' + FILE_URL
    r['avatars']['$id']['g'] = {".validate": AV_GIF}
    # v1.15.2: suspended accounts (already) and people banned from ICH can't mark themselves online
    pw = r['sec']['pres']['$id']['$conn']
    assert "root.child('banned').child($id).val() !== true" in pw['.write']
    pw['.write'] = pw['.write'] + " && !root.child('ich2').child('bans').child('ich').child($id).exists()"
    # v1.15.2: reactions may be stamped with the database's time
    rx = r['reactions']['$key']['$msg']['$emoji']['$id']
    assert rx['.validate'] == "newData.val() === true", rx['.validate']
    rx['.validate'] = "newData.val() === true || newData.val() === now"
    # v1.18.6: a Winterfest emoji reaction (key wfcane) only from someone who owns it (ich2/wfe below)
    rx['.validate'] = "(" + rx['.validate'] + ") && (!$emoji.matches(/^wf[a-z]{2,14}$/) || root.child('ich2').child('wfe').child($id).child($emoji).val() === true)"
    # v1.18.6: ich2/wfe/<id>/<key> = true: the Winterfest emoji someone owns, readable by everyone (inventories aren't), so pages
    # only draw :wfcane: for people who have it. Each one needs the item in the person's inventory.
    r['ich2']['wfe'] = {".read": SIGNED_IN, "$id": {"$k": {".write": SIGNED_IN + " && $id === " + ME,
        ".validate": "newData.val() === true && $k.matches(/^wf[a-z]{2,14}$/) && root.child('ich2').child('inventory').child($id).child('em_' + $k).exists()"}}}
    # v1.16: anti ban evasion + anti raid (11. above)
    r['sec']['ev'] = SEC_EV
    reg = r['sec']['reg']['$uid']
    reg['.write'] = "auth != null && auth.uid === $uid && !data.exists() && newData.child('at').val() === now && !newData.child('ok').exists()"
    cfg['lockUntil'] = {".write": STAFF_ME, ".validate": "newData.isNumber() && newData.val() <= now + 21600000"}
    mw = r['messages']['$key']['$msg']
    assert mw['.write'].count(ICHBAN_MSG) == 1, 'ICH ban clause not found in the message rule'
    mw['.write'] = mw['.write'].replace(ICHBAN_MSG, ICHBAN_MSG + EVADE_MSG)

    # v1.18: the old v54 site's Halloween 2025 event (halloween/, tot/) isn't used by this site; its rules made room for the
    # Christmas Wheel (without them only 3000 can read or write those nodes; nothing is deleted)
    for k in ('halloween', 'tot'):
        r.pop(k, None)

    # v1.18.8: older (v54) accounts keep their REAL email in usernameLogin/<name>/email, and the whole record was readable by
    # anyone, signed in or not. Now only the account itself (and 3000, who reads everything) can read the record; the
    # login page reads just the public parts: alias / server (how to sign in) and usernames/<name> (is the name taken).
    ul = r['usernameLogin']['$name']
    ul['.read'] = "auth != null && root.child('usernames').child($name).val() + '' === root.child('uidToId').child(auth.uid).val() + ''"
    ul['alias']['.read'] = True
    ul['server']['.read'] = True
    # v1.18.10: most username accounts keep their login as email = <name>@itsuki.local (not alias). That isn't a real
    # address, so it stays readable for the login page; real emails stay private.
    ul['email']['.read'] = "data.isString() && data.val().endsWith('@itsuki.local')"
    r['usernames']['$name']['.read'] = True

    # v1.19: the Supporter role (people who bought stuff or gave Suki stuff). Everyone can read it; only 3000 writes it
    # (through the root rule), so other owners can't hand it out.
    r['supporters'] = {'.read': 'auth != null', '$id': {'.validate': "$id.matches(/^[0-9]{1,12}$/) && newData.hasChildren(['at']) && newData.child('at').isNumber() && (!newData.child('note').exists() || (newData.child('note').isString() && newData.child('note').val().length <= 80))"}}
    # v1.19 game night: gamenight/<poll start ms>/<id> = {w: poll start, o: option}. The poll start must be a Friday 6:00 PM
    # Central (CST or CDT: the anchor 1797033600000 is Fri Dec 11 2026 6 PM CST), and votes only count while it's open (one hour).
    GW = "newData.child('w').val()"
    r['gamenight'] = {'.read': 'auth != null', '$t': {'$id': {
        '.write': "auth != null && $id === (root.child('uidToId/'+auth.uid).val() + '') && root.child('users/'+$id+'/deleted').val() !== true && root.child('banned/'+$id).val() !== true && (!newData.exists() || (" + GW + " + '' === $t && now >= " + GW + " && now < " + GW + " + 3600000 && ((" + GW + " - 1797033600000) % 604800000 === 0 || (" + GW + " - 1797033600000 + 3600000) % 604800000 === 0)))",
        '.validate': "newData.hasChildren(['w','o']) && newData.child('w').isNumber() && newData.child('o').isNumber() && newData.child('o').val() >= 0 && newData.child('o').val() < 8 && newData.child('o').val() % 1 === 0"}}}
    # v1.19: group chats are rooms (rooms/<key> {name, ownerId, code}). The group's owner can add / remove members
    # (roomMembers) and put the group in their list (userRooms); members still add / remove only themselves.
    RO = "(root.child('rooms/'+$room).exists() && root.child('idToUid').child(root.child('rooms/'+$room+'/ownerId').val() + '').val() === auth.uid)"
    rm = r['roomMembers']['$room']['$id']
    rm['.write'] = "(" + rm['.write'] + ") || (auth != null && " + RO + ")"
    ur = r['userRooms']['$id']['$room']
    ur['.write'] = "(" + ur['.write'] + ") || (auth != null && " + RO + ")"
    # a member can leave: removing their own userRooms entry is already theirs; the owner's list entry for others is the owner's
    # v1.19.4: Settings > Custom Cursor (pref "cursor"): checked so only a real cursor setting can be saved there.
    # {on, size 16-40, hot 'tl'|'c', t, fancy (the Fancy Cursor), n / p = the Normal / Pointer pictures by file id}.
    # The pictures themselves are files (ich2/files), so the setting stays a few dozen bytes.
    B = {'.validate': 'newData.isBoolean()'}
    SLOT = {'.validate': "newData.hasChildren(['fid','from'])",
            'fid': {'.validate': "newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{16,32}$/)"},
            'from': {'.validate': "newData.val() === 'file' || newData.val() === 'link'"},
            'url': {'.validate': "newData.isString() && newData.val().length <= 500 && newData.val().matches(/^https?:\\/\\//)"},
            '$x': {'.validate': 'false'}}
    r['ich2']['prefs']['$id']['cursor'] = {'value': {
        '.validate': "newData.hasChildren(['on','size','hot','t'])",
        'on': B, 'fancy': B,
        'size': {'.validate': 'newData.isNumber() && newData.val() >= 16 && newData.val() <= 40'},
        'hot': {'.validate': "newData.val() === 'tl' || newData.val() === 'c'"},
        't': {'.validate': 'newData.isNumber()'},
        'n': SLOT, 'p': SLOT, '$x': {'.validate': 'false'}}, '$x': {'.validate': 'false'}}

    # ---------------- v1.20 ----------------
    # server channels: Announcement channels could never be made ("no permission", even for the owner): only text / voice passed
    sct = r['serverChannels']['$sid']['$cid']['type']
    assert sct['.validate'] == "newData.val() === 'text' || newData.val() === 'voice'", sct['.validate']
    sct['.validate'] = "newData.val() === 'text' || newData.val() === 'voice' || newData.val() === 'announce'"
    # Winterfest emoji reactions: anyone can add to one that's already on the message (like other servers' emoji)
    rx = r['reactions']['$key']['$msg']['$emoji']['$id']
    WFR = "(!$emoji.matches(/^wf[a-z]{2,14}$/) || root.child('ich2').child('wfe').child($id).child($emoji).val() === true)"
    assert WFR in rx['.validate']
    rx['.validate'] = rx['.validate'].replace(WFR, WFR[:-1] + " || data.parent().exists())")
    # v1.20.3: timed out / muted, banned from ICH chat, or on a browser locked from ICH chat: no reacting either (not even
    # adding to a reaction that's already there). Taking your own reaction off is still fine (that's a delete: no validate).
    CS = "root.child('channelServer').child($key)"
    SMU = "root.child('serverMutes').child(" + CS + ".val() + '').child($id)"
    DVR = EV + ".child('dv').child($id).child('d')"
    rx['.validate'] = ("(" + rx['.validate'] + ") && ($key.beginsWith('dm_') || " + staff_of("$id") + " || ((" + CS + ".exists() && " + CS + ".val() !== 'ich') ? "
        "(!(" + SMU + ".isNumber() && " + SMU + ".val() > now) && !root.child('serverBans').child(" + CS + ".val() + '').child($id).exists()) : "
"(!(root.child('muted').child($id).isNumber() && root.child('muted').child($id).val() > now) && !root.child('ich2').child('bans').child('ich').child($id).exists() && "
        "(" + EVC + ".child('dev').val() === false || (" + DVR + ".isString() && !" + locked(DVR + ".val()") + ")))))")
    # v1.20.5: like messages, reacting in ICH needs this account's browser on record (an alt with no browser record, or one
    # that cleared it, used to slip past the browser lock left by a suspended / banned main)
    # Custom Cursor: a preset's name and a third picture (x = over text boxes)
    cv = r['ich2']['prefs']['$id']['cursor']['value']
    cv['x'] = SLOT
    cv['preset'] = {'.validate': "newData.isString() && newData.val().matches(/^[a-z0-9-]{0,20}$/)"}
    # Contributor role + badge (like Supporters: everyone reads it, only 3000 writes it, through the root rule)
    r['contributors'] = json.loads(json.dumps(r['supporters']))
    # profiles: time zone (an IANA name like America/Chicago) and the server tag someone wears (a server they're in that has a tag)
    u = r['ich2']['users']['$id']
    u['tz'] = {'.validate': "newData.isString() && newData.val().length <= 40 && newData.val().matches(/^[A-Za-z_]+(\\/[A-Za-z0-9_+-]+){0,2}$/)"}
    # v1.20.1 server tags: wear the tag of a server you're in (or own), or the official server's tag (everyone is in ICH, its
    # tag lives at ich2/ichTag). The text must be that server's tag (any letter case); the badge / colour are only looks.
    STAG = "newData.parent().child('stag').val()"
    u['stag'] = {'.validate': "newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{1,60}$/) && ((newData.val() === 'ich') || (newData.val() !== 'ich' && (root.child('serverMembers/'+newData.val()+'/'+$id).exists() || (root.child('servers/'+newData.val()+'/ownerId').val() + '') === $id) && root.child('servers/'+newData.val()+'/tag').isString()))"}
    u['stagT'] = {'.validate': "newData.isString() && newData.val().matches(/^[A-Za-z0-9]{2,4}$/) && ((" + STAG + " === 'ich' && ((root.child('ich2/ichTag/t').isString() && newData.val().toUpperCase() === (root.child('ich2/ichTag/t').val() + '').toUpperCase()) || (!root.child('ich2/ichTag/t').exists() && newData.val().toUpperCase() === 'SUKI'))) || (" + STAG + " !== 'ich' && newData.val().toUpperCase() === (root.child('servers/'+" + STAG + "+'/tag').val() + '').toUpperCase()))"}
    u['stagE'] = {'.validate': "newData.isString() && newData.val().length <= 16"}
    u['stagC'] = {'.validate': "newData.isString() && newData.val().matches(/^#[0-9a-fA-F]{6}$/)"}
    # server tags (clan tags): 2-4 letters / numbers, a badge (emoji) and a colour
    sv = r['servers']['$sid']
    sv['tag'] = {'.validate': "newData.isString() && newData.val().matches(/^[A-Za-z0-9]{2,4}$/)"}
    # v1.21.4 one server per tag (letter case doesn't matter): stagOwn/<TAG> = the server that owns it. Setting a NEW tag
    # needs that claim (written first, or in the same update); a server whose tag doesn't change keeps it, so servers
    # that already share a tag keep theirs. A claim can be taken over only when its server no longer has that tag.
    UP = "newData.val().toUpperCase()"
    sv['tag']['.validate'] += (" && ((data.isString() && data.val().toUpperCase() === " + UP + ") || root.child('stagOwn/' + " + UP + ").val() === $sid"
                               " || newData.parent().parent().parent().child('stagOwn/' + " + UP + ").val() === $sid)")
    SITE_OWN = "(root.child('owners').child(root.child('uidToId/'+auth.uid).val()+'').val() === 1 || root.child('owners').child(root.child('uidToId/'+auth.uid).val()+'').val() === true || (root.child('uidToId/'+auth.uid).val()+'') === '3000' || root.child('secretowner').child(root.child('uidToId/'+auth.uid).val()+'').val() === 1)"
    OWNS = lambda x: "root.child('idToUid').child(root.child('servers/' + " + x + " + '/ownerId').val() + '').val() === auth.uid"
    STALE = ("((data.val() === 'ich' && !(root.child('ich2/ichTag/t').isString() && root.child('ich2/ichTag/t').val().toUpperCase() === $t))"
             " || (data.val() !== 'ich' && !(root.child('servers/' + data.val() + '/tag').isString() && root.child('servers/' + data.val() + '/tag').val().toUpperCase() === $t)))")
    r['stagOwn'] = {'.read': "auth != null", '$t': {
        '.write': "auth != null && (" + SITE_OWN + " || (newData.exists() && newData.val() !== 'ich' && " + OWNS("newData.val()") + " && (!data.exists() || data.val() === newData.val() || " + STALE + "))"
                  " || (!newData.exists() && data.exists() && data.val() !== 'ich' && (!root.child('servers/' + data.val() + '/ownerId').exists() || " + OWNS("data.val()") + ")))",  # v1.22.5: gone-server check first (null + '' errors)
        '.validate': "$t.matches(/^[A-Z0-9]{2,4}$/) && newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{1,60}$/)"}}
    sv['tagE'] = {'.validate': "newData.isString() && newData.val().length <= 16"}
    sv['tagC'] = {'.validate': "newData.isString() && newData.val().matches(/^#[0-9a-fA-F]{6}$/)"}
    # the official server's tag (ICH owners write it through the ich2 write rule)
    # v1.20.3 sec/ip/<id> (for legal requests): s = the IP an account was made from, f = the first IP seen for accounts made
    # before this was recorded, l = the latest. Only account 3000 can read it. Each account writes its own; s / f only once.
    IPV = "newData.isString() && newData.val().matches(/^[0-9a-fA-F:.]{3,45}$/)"
    r['sec']['ip'] = {'$id': {'.read': "auth != null && (root.child('uidToId/'+auth.uid).val() + '') === '3000'", '.write': SELF_ID,
        's': {'.validate': IPV + " && !data.exists()"}, 'sa': {'.validate': "newData.val() === now && !data.exists()"},
        'f': {'.validate': IPV + " && !data.exists()"}, 'fa': {'.validate': "newData.val() === now && !data.exists()"},
        'l': {'.validate': IPV}, 'la': {'.validate': "newData.val() === now"}, '$x': {'.validate': False}}}
    # v1.20.3 private servers: servers/<id>/priv = true means invite links only. A server that isn't private and has a tag can be
    # joined from its tag card; Discovery can't list a private server (and listing doesn't let people in while it's private).
    sv['priv'] = {'.validate': "newData.isBoolean()"}
    NOT_PRIV = "root.child('servers/'+$sid+'/priv').val() !== true"
    smv = r['serverMembers']['$sid']['$id']
    old = "root.child('serverDiscovery').child($sid).exists() ||"
    assert smv['.validate'].count(old) == 1, 'serverMembers join clause moved'
    smv['.validate'] = smv['.validate'].replace(old, "(" + NOT_PRIV + " && (root.child('serverDiscovery/'+$sid).exists() || root.child('servers/'+$sid+'/tag').isString())) ||")
    sd = r['serverDiscovery']['$sid']
    sd['.validate'] = "(" + sd['.validate'] + ") && (!newData.exists() || " + NOT_PRIV + ")"
    r['ich2']['ichTag'] = {'.read': SIGNED_IN, 't': {'.validate': "newData.isString() && newData.val().matches(/^[A-Za-z0-9]{2,4}$/)"},
                           'e': {'.validate': "newData.isString() && newData.val().length <= 16"}, 'c': {'.validate': "newData.isString() && newData.val().matches(/^#[0-9a-fA-F]{6}$/)"},
                           '$x': {'.validate': False}}
    # recovery email: usernameLogin/<name>/re = true tells the login page this account signs in with its (private) email now
    r['usernameLogin']['$name']['re'] = {'.validate': 'newData.isBoolean()', '.read': True}
    # v1.20 voice: vsig/<to>/<from>/<key> = {t: 'o' offer | 'a' answer, d: the connection note, s: session}. Only between two
    # people who are both in voice right now; the receiver reads and deletes them (nothing is kept).
    IDU = lambda v: "root.child('idToUid/'+" + v + ").val() === auth.uid"
    r['vsig'] = {'$to': {'.read': "auth != null && " + IDU('$to'), '.write': "auth != null && !newData.exists() && " + IDU('$to'),
        '$from': {'$k': {'.write': "auth != null && ((newData.exists() && " + IDU('$from') + " && root.child('voice/members/'+$from).exists() && root.child('voice/members/'+$to).exists()) || (!newData.exists() && (" + IDU('$to') + " || " + IDU('$from') + ")))",
            '.validate': "newData.hasChildren(['t','d','s']) && newData.child('t').isString() && newData.child('t').val().matches(/^[oa]$/) && newData.child('d').isString() && newData.child('d').val().length <= 12000 && newData.child('s').isString() && newData.child('s').val().length <= 40"}}}}
    # v1.20 Surge AI for school Chromebooks. ai/cfg: extra AI addresses 3000 sets live (root rule). The last-resort road is a
    # relay through trusted people's open ICH tabs (3000, or accounts 3000 puts in ai/relays) whose network reaches the AI:
    # ai/q/<id>/<r> = a question (only its asker writes it, once; relays read and delete it), ai/c/<id>/<r> = the relay that
    # took it (first one wins), ai/a/<id>/<r> = the answer (only a relay writes it; only the asker reads and deletes it).
    RELAY_ME = "(auth != null && (" + ME + " === '3000' || root.child('ai/relays/'+" + ME + ").val() === true))"
    r['ai'] = {
        'cfg': {'.read': SIGNED_IN, 'relay': {'.validate': "newData.isString() && newData.val().length <= 300 && newData.val().beginsWith('https://')"},
                'extra': {'.validate': "newData.isString() && newData.val().length <= 600"}, '$x': {'.validate': False}},
        'relays': {'.read': SIGNED_IN, '$id': {'.validate': 'newData.val() === true'}},
        'live': {'.read': SIGNED_IN, '$id': {'.write': RELAY_ME + " && $id === " + ME, '.validate': 'newData.val() === now'}},
        'q': {'.read': RELAY_ME, '$id': {'.read': SELF, '$r': {
            '.write': "(" + SELF + " && (!data.exists() || !newData.exists())) || (" + RELAY_ME + " && !newData.exists())",
            '.validate': "newData.hasChildren(['m','at']) && newData.child('m').isString() && newData.child('m').val().length <= 24000 && newData.child('at').val() === now && $r.matches(/^[A-Za-z0-9_-]{6,24}$/)"}}},
        'c': {'.read': RELAY_ME, '$id': {'$r': {'.write': RELAY_ME + " && ((!data.exists() && newData.val() === " + ME + ") || !newData.exists())", '.validate': 'newData.isString()'}}},
        'a': {'$id': {'.read': SELF, '$r': {
            '.write': "(" + RELAY_ME + " && newData.exists() && root.child('ai/c/'+$id+'/'+$r).val() === " + ME + ") || (" + SELF + " && !newData.exists())",
            '.validate': "newData.hasChildren(['t']) && newData.child('t').isString() && newData.child('t').val().length <= 24000",
            'e': {'.validate': "newData.isString() && newData.val().length <= 600"}}}}}
    # the Snowflake Shop's price list (3000's page writes it from SHOP; root rule)
    r['xmas']['sp'] = {'.read': SIGNED_IN, '$k': {'.validate': 'newData.isNumber() && newData.val() > 0'}}

    # v1.20.6: VUS (VUS Unblocked Hub) is blocked in every message, in every server and DM: sent or edited text, and a reply's
    # preview. One pattern for the page and the rules: api/_filter.json "vus", tested on ' ' + the lowercased text + ' '.
    VUS = json.load(open(os.path.join(ROOT, 'api', '_filter.json'), encoding='utf-8'))['vus']
    NO_VUS = "!(' ' + newData.val().toLowerCase() + ' ').matches(/" + VUS + "/)"
    mt = r['messages']['$key']['$msg']['text']
    mt['.validate'] = '(' + mt['.validate'] + ') && ' + NO_VUS
    pv = r['messages']['$key']['$msg']['replyTo']['preview']
    pv['.validate'] = '(' + pv['.validate'] + ') && ' + NO_VUS

    # v1.20.6 pins: messages/<key>/<id>/pin = when it was pinned (indexed, so every pin can be listed however old).
    # DMs: either person; group DMs: members; other servers: the owner or Manage Messages; ICH: site staff.
    MEID = "(root.child('uidToId/'+auth.uid).val() + '')"
    CSV = "root.child('channelServer/'+$key)"
    SM = "root.child('serverMembers').child(" + CSV + ".val()).child(" + MEID + ")"
    PIN_WHO = ("auth != null && root.child('banned').child(" + MEID + ").val() !== true && ($key.beginsWith('dm_') ? root.child('dmMembers/'+$key).child(" + MEID + ").exists() : "
        "($key.beginsWith('gdm_') ? root.child('roomMembers/'+$key).child(" + MEID + ").val() === true : "
        "((" + CSV + ".exists() && " + CSV + ".val() !== 'ich') ? (root.child('idToUid').child(root.child('servers').child(" + CSV + ".val()).child('ownerId').val() + '').val() === auth.uid || "
        + SM + ".child('p/manageMsg').val() === true || " + SM + ".child('p/admin').val() === true || (root.child('serverRoles').child(" + CSV + ".val()).child('everyone/perms/manageMsg').val() === true && " + SM + ".exists())) : "
        + staff_of(MEID) + ")))")
    msg = r['messages']['$key']['$msg']
    msg['pin'] = {'.write': PIN_WHO, '.validate': 'newData.isNumber() && newData.val() > now - 120000 && newData.val() < now + 120000'}
    ix = r['messages']['$key'].get('.indexOn', [])
    if 'pin' not in ix:
        r['messages']['$key']['.indexOn'] = list(ix) + ['pin']

    # v1.20.6 reports: anyone signed in can report a message, a server or a person, once each (the id starts with their
    # account number), with a reason. Only the site owner (3000) can read them, and clear them.
    RME = "(root.child('uidToId/'+auth.uid).val() + '')"
    RSUP = "root.child('idToUid/3000').val() === auth.uid"
    RS = lambda n: "newData.isString() && newData.val().length <= " + str(n)
    r['reports'] = {
        '.read': 'auth != null && ' + RSUP,
        '$rid': {
            '.write': "auth != null && (newData.exists() ? (!data.exists() && $rid.beginsWith(" + RME + " + '_') && root.child('banned').child(" + RME + ").val() !== true) : " + RSUP + ")",
            '.validate': "newData.hasChildren(['k','by','at','r','t'])",
            'k': {'.validate': "newData.isString() && newData.val().matches(/^[msu]$/)"},
            'by': {'.validate': "newData.val() + '' === " + RME},
            'at': {'.validate': 'newData.isNumber() && newData.val() <= now && newData.val() > now - 60000'},
            'r': {'.validate': RS(500) + ' && newData.val().length > 2'},
            't': {'.validate': RS(80)}, 'c': {'.validate': RS(80)}, 'g': {'.validate': RS(80)}, 'a': {'.validate': RS(20)},
            'x': {'.validate': RS(500)},
            '$other': {'.validate': False},
        },
    }

    v121(r)
    v1213(r)
    v1215(r)
    v1216(r)
    v1218(r)
    v122(r)
    v1224(r)
    v1225(r)
    v1232(r)

    out = json.dumps(doc, separators=(',', ':'), ensure_ascii=False)
    raw_out = out
    # v1.19: merge chained child() calls into one path (root.child('uidToId').child(auth.uid) -> root.child('uidToId/'+auth.uid)).
    # Firebase takes a path in child(); only fixed names, auth.uid and $variables are merged (never a value from the data,
    # which could hold a '/'). Same rules, ~10% smaller.
    doc = json.loads(out)
    def compact_all(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if isinstance(v, str) and k in ('.read', '.write', '.validate'):
                    o[k] = compact(v)
                else:
                    compact_all(v)
    compact_all(doc)
    slim(doc)
    # v1.21.2: the spaces inside every rule expression go ("a === b && c" -> "a===b&&c"), ~16 KB. tools/minify_rules.py
    # refuses unless each expression still splits into exactly the same tokens, so what the rules allow can't change.
    before = json.loads(json.dumps(doc))
    minify_rules.minify_doc(doc)
    assert minify_rules.same_meaning(before, doc), 'minified rules differ in meaning'
    out = json.dumps(doc, separators=(',', ':'), ensure_ascii=False)
    size = len(out.encode('utf-8'))
    bad = []
    def check(s, p):
        if p.split('/')[-1] in ('.read', '.write', '.validate'):
            ok, why = balanced(s)
            if not ok:
                bad.append(p + ': ' + why)
        return s
    walk(json.loads(out), check)
    if bad:
        print('UNBALANCED rule expressions:\n  ' + '\n  '.join(bad[:20]))
        sys.exit(1)
    if size >= LIMIT:
        print("rules.json would be %d bytes, over Firebase's %d limit" % (size, LIMIT))
        sys.exit(1)
    out, cout = raw_out, out   # the checks below are written against the un-merged text
    assert out.count("|| $id === '3000')") >= 2, 'the 3000 snowball exception is missing'
    assert out.count("needSession').val() !== true || !(root.child('sec').child('ipBlocks')") == 1, 'the old network-block fix is missing'
    for need in ["child('dk')", "child('from')", "needSession').val() !== true", "needTicket').val() !== true", "pin2ok", SLOW_NEW, "ich2f:", "data:image/gif;base64,"]:
        if need not in out:
            print('expected change missing: ' + need)
            sys.exit(1)
    if out.count("toLowerCase() + ' ').matches(/") < 2:
        print('the VUS block is missing')
        sys.exit(1)
    if OLD_PIN in out:
        print('old extra-password check still present')
        sys.exit(1)
    open(PATH, 'w', encoding='utf-8').write(cout)
    print('rules.json: %d bytes (%.1f KB of 256 KB), %d rules edited + event / extra password trees (raw %d)' % (size, size / 1024, len(changes), len(raw_out.encode('utf-8'))))
    print('every rule expression has balanced brackets and quotes')


if __name__ == '__main__':
    main()
