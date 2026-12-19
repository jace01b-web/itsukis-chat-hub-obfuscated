# Firebase rules size report (v1.21.2, updated for v1.21.3)

**v1.21.3 changes on top of v1.21.2** (now 246,536 bytes, 240.8 KB of 256 KB):
- `messages/$key/$msg/images/$i` and `files/$i`: slots 0-9 instead of 0-4 (10 attachments); `scan`: up to 10 results. Every
  other check on a picture or file is unchanged.
- `#staff-polls`: everyone signed in reads it and votes (like any ICH channel); posting a poll there is still mods and up.
- Nitro (`mvp/<id>` or a running Nitro trial): files up to 104,857,600 bytes / 200 pieces (everyone else still 50 MB / 100).
- Owner (3000) only: `ich2/files/$fid/m/size` up to 5,242,880,000, `m/n` up to 9,999 pieces, `c/$i` 0-9999, and
  `avatars/$id/g` (animated avatar) up to 9,900,000 characters. Everyone else's limits are unchanged.
- Holiday events (new, +266 bytes): `ich2/prefs/$id/hol/value/$ev` = `{on: boolean, vol: 0-100}` and nothing else, `$ev` a
  short lower-case id (`christmas`, later `halloween`, `newyear`...). One rule for every holiday, so a new holiday needs no
  rules change. Read/write stay your own (the `prefs/$id` rules above it are unchanged).
- Leaderboard prizes need **no** rule change: only 3000's page writes them (Orbs, badges, `xmas/wpay`, `xmas/final`), which
  the root rule already allows, and every `.validate` (wallet 0-10,000,000, badge/inventory shapes) still applies.


**v1.21.4** (now 247,926 bytes, 242.1 KB of 256 KB): `stagOwn/$t` (one server per tag; read when signed in; write: that
server's owner when the tag is free / already theirs / no longer used by its holder, release by the holder's owner or when its
server is deleted, site owners always), and `servers/$sid/tag` now needs that claim unless the tag is unchanged (letter case
aside), so existing duplicates keep theirs.

**Not deployed.** Publish `firebase/rules.json` yourself in the Firebase console (Realtime Database → Rules) when you're ready.

| | Size | Of Firebase's 256 KB |
|---|---|---|
| v1.21.1 (what you're running now): `firebase/backup/rules.v1.21.1-original.json` | 259,822 bytes (253.7 KB) | 99.1% |
| v1.21.2 (`firebase/rules.json`) | 247,374 bytes (241.6 KB) | 94.4% |

That's 12.1 KB smaller even with #reports and #staff-polls added (the space removal alone saved 16.6 KB), and 14.4 KB of room left.

## What changed

### 1. Spaces inside rule expressions were removed (989 of the 990 rules, all of the size saving)

The only space-saving change: the spaces inside each `.read` / `.write` / `.validate` expression. Firebase ignores
spaces outside quotes and regexes, so a rule means the same with or without them. Example (`/idToUid/$id/.write`):

```
before: auth != null && !data.exists() && newData.val() === auth.uid && (newData.parent().parent().child('counters/userId').val() + '' === $id || root.child('uidToId/'+auth.uid).val() + '' === $id)
after:  auth!=null&&!data.exists()&&newData.val()===auth.uid&&(newData.parent().parent().child('counters/userId').val()+''===$id||root.child('uidToId/'+auth.uid).val()+''===$id)
```

Nothing else was touched: no rule was moved, merged, dropped, loosened or rewritten. JSON structure, keys, every
`.indexOn` (5), every string ('…') and every regex (/…/, 134 of them) are byte-for-byte the same.

**How this was proven, not just assumed:** `tools/minify_rules.py` splits every rule into its pieces (names, numbers,
strings, regexes, operators) before and after, and refuses to write the file unless the two lists are identical for every
rule. A separate check confirms the whole file (structure, keys, `.indexOn`, every other value) is identical apart from those
spaces. It also confirmed that every `/` in the rules belongs to a regex and every `.matches()` keeps its regex whole.

### 2. What changed on purpose (you asked for these)

A meaning-by-meaning comparison with v1.21.1 finds 14 rules that differ, plus one new timer folder:

- **#reports (10 rules + `ich2/slow/reports`)**: the new channel was added to the same lists #suggestions is in: who can read
  it, post, type, react, the "it's an ICH channel" checks, and the 6-hour timer. A check that strips `reports` out of each of
  these rules gets back exactly the v1.21.1 rule, so nothing else in them changed. `ich2/slow/reports` is an exact copy of
  `ich2/slow/suggestions`.
- **Polls (`messages/$key/$msg/.write`)**: #polls takes polls from **anyone** (as in v1.21.0 and before). New **#staff-polls**
  (key `staffpolls`) takes polls only from mods and up: owners, secret owners, admins, mods, with the role saved as `1` or
  `true` (v1.21.1 only accepted `1` for its staff checks).
- **#staff-polls is staff-only everywhere**: reading its messages (`messages/$key/.read`), reading its polls
  (`polls/$key/.read`) and voting (`polls/$key/$msg/v/$uid/.write`) all require mods and up. Every other channel reads and votes
  exactly as before.
- **Where a poll's answers can be attached (`polls/$key/$msg/q/.write`)**: in ICH, before only in #polls; now also in any other
  ICH channel **for mods and up** (that's how 3000 can poll anywhere). Members still can't attach one outside #polls in ICH. DMs
  and your own servers are unchanged.

### 3. Nothing else

No permission was moved to a parent path, nothing was removed, and nothing became public.

## Tests run

- All 14 rule test suites (491 checks) against the new file: owners, admins, mods, members, bans, mutes, DMs, groups,
  channels, pins, reports, polls, shop / Orbs / Winterfest, files, theme, etc. All pass.
- `rules.v121` (71) also checks #staff-polls (members can't read, post or vote; staff can), members polling in #polls, roles saved as `true` / `false`, Supporters can't post polls, staff polls in #general, and
  #reports' 6-hour limit (refused at 1 minute and 5.9 hours, allowed after 6, per person, 3000 exempt).
- Browser tests with the new rules: `e2e.v121` 50, `e2e.v1212` 29, `e2e.polls` 37,
  `e2e.profile20` 16, `e2e.santa` 7, `e2e.sidebar206` 17, `e2e.reports` 24, `e2e.history` 31. All pass.
- These use the project's own rules simulator (`tests/rulesim.js`), not Google's Firebase Emulator: the emulator couldn't be
  downloaded here. To check with it yourself: `npm i -g firebase-tools`, then `firebase emulators:start --only database`
  with this `rules.json` (Java needed).

## If something goes wrong

Paste `firebase/backup/rules.v1.21.1-original.json` back into the console and publish it. (With the old rules, #reports and staff polls
outside #polls won't save; everything else on the v1.21.2 site works.)

## For future rule changes

`python3 tools/xmas_rules.py` now runs the same space removal and checks automatically every time it builds the rules.
