# Firebase rules size report (v1.21.2)

**Not deployed.** Publish `firebase/rules.json` yourself in the Firebase console (Realtime Database → Rules) when you're ready.

| | Size | Of Firebase's 256 KB |
|---|---|---|
| v1.21.1 (what you're running now): `firebase/backup/rules.v1.21.1-original.json` | 259,822 bytes (253.7 KB) | 99.1% |
| v1.21.2 (`firebase/rules.json`) | 244,851 bytes (239.1 KB) | 93.4% |

That's 14.6 KB smaller even with #reports added (the space removal alone saved 16.6 KB), and 16.9 KB of room left.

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

A meaning-by-meaning comparison with v1.21.1 finds 12 rules that differ, plus one new timer folder:

- **#reports (10 rules + `ich2/slow/reports`)**: the new channel was added to the same lists #suggestions is in: who can read
  it, post, type, react, the "it's an ICH channel" checks, and the 6-hour timer. A check that strips `reports` out of each of
  these rules gets back exactly the v1.21.1 rule, so nothing else in them changed. `ich2/slow/reports` is an exact copy of
  `ich2/slow/suggestions`.
- **Who can post a poll in #polls (`messages/$key/$msg/.write`)**:

| Who | v1.21.1 | v1.21.2 |
|---|---|---|
| 3000, owners, secret owners, admins, mods (role saved as `1`) | can post polls | can post polls |
| The same roles saved as `true` | **refused** | can post polls |
| Supporters | could post polls | **can't** (mods and up only) |
| Members | can't | can't |

- **Where a poll's answers can be attached (`polls/$key/$msg/q/.write`)**: in ICH, before only in #polls; now also in any other
  ICH channel **for mods and up** (that's how 3000 can poll anywhere). Members still can't attach one in any ICH channel. DMs and
  your own servers are unchanged. Voting is unchanged: everyone can vote.

### 3. Nothing else

No permission was moved to a parent path, nothing was removed, and nothing became public.

## Tests run

- All 14 rule test suites (491 checks) against the new file: owners, admins, mods, members, bans, mutes, DMs, groups,
  channels, pins, reports, polls, shop / Orbs / Winterfest, files, theme, etc. All pass.
- `rules.v121` (58) also checks roles saved as `true` / `false`, Supporters can't post polls, staff polls in #general, and
  #reports' 6-hour limit (refused at 1 minute and 5.9 hours, allowed after 6, per person, 3000 exempt).
- Browser tests with the new rules: `e2e.v121` 50, `e2e.v1212` 29, `e2e.polls` 28,
  `e2e.profile20` 16, `e2e.santa` 7, `e2e.sidebar206` 17, `e2e.reports` 24, `e2e.history` 31. All pass.
- These use the project's own rules simulator (`tests/rulesim.js`), not Google's Firebase Emulator: the emulator couldn't be
  downloaded here. To check with it yourself: `npm i -g firebase-tools`, then `firebase emulators:start --only database`
  with this `rules.json` (Java needed).

## If something goes wrong

Paste `firebase/backup/rules.v1.21.1-original.json` back into the console and publish it. (With the old rules, #reports and staff polls
outside #polls won't save; everything else on the v1.21.2 site works.)

## For future rule changes

`python3 tools/xmas_rules.py` now runs the same space removal and checks automatically every time it builds the rules.
