# Itsuki's Chat Hub — Discord-style rebuild (standalone)

## v1.11.0: moderation from profiles, image safety, new ICH channels, extra password, always-on security
**Publish `firebase/rules.json` again, and re-upload the `api` folder (see SETUP_SECURITY.md: the backend moved to ONE address, `api/z.js`; delete the old `api/session.js`, `register.js`, `mod.js`, `owner.js`, `sentinel.js`, `ipcheck.js` from GitHub).**
- **Settings no longer "reload"**: the page used to be rebuilt every time anyone came online, a read marker moved or a preference changed (every few seconds), which reset sliders and wiped what you were typing. It now only patches what changed, and never while you're typing in it. An update that isn't published yet can no longer put the page in a reload loop either.
- **Moderation from anywhere**: right-click a person (chat avatar/name, member list, friends, DMs) or use the shield / ⋯ on their profile.
  Mods: timeout + delete their messages. Admins: timeout + ban from ICH chat. Owners: timeout, ban, delete messages, suspend and delete accounts.
  Only account 3000 gives Orbs, Nitro, staff roles and cosmetics (Owner Tools hides those for other owners, and the rules refuse them).
- **Sensitive images are blurred** ("Sensitive content – Click to show"): every picture is checked on the sender's device before it's sent (NSFWJS, runs in the browser), older ones on the viewer's device; messages mentioning drugs/gore/nudity blur their pictures; the author or staff can "Mark as Sensitive".
- **Pictures in one message sit in one Discord-style grid** instead of a stack that looked like separate messages.
- **Invite links join straight away** when clicked (no launcher, no extra Join button).
- **Chat locks are remembered by the browser**: if an account is timed out, banned from ICH chat or suspended, nobody on that browser can post in ICH until it runs out / is lifted (re-checked every minute). Staff aren't affected.
- **Nitro includes 2 Server Boosts** (Settings → Server Boost, or Boost on a server). **Custom emoji and custom emoji reactions are Nitro / Nitro Basic only**; anyone can still add to a custom reaction that's already on a message.
- **ICH server**: #vip-lounge and #mvp-lounge are gone. New: **#semi-moderated** (looser rules), **#polls** (polls only), **#promote-your-server** (1 message every 6 hours).
- **Shop: cosmetics are Orbs only.** 2,000 Orbs = $10, bought by DMing Suki ("Get Orbs").
- **Christmas** button under Quests (coming-soon page). **Default banner colour is black.** Full profiles no longer show duplicate buttons or "1970" dates.
- **Extra Password** (Settings → Account): an optional 6-digit code asked for at every sign-in, checked by the backend and required by the rules for chat, profile, friend-request and Orbs writes. Account 3000 can reset it from Owner Tools.
- **Drag the edge** of the channel/DM sidebar or the member/profile panel to resize it (double-click resets).
- **Security is always on** (Security Center has an emergency off for 3000 only): backend session for chat, sign-up tickets (6 accounts per network per hour), any ICH timeout/ban/suspension blocks that network from ICH chat for 15 minutes, presence heals itself after a reset and only counts tabs seen in the last 3 minutes, and the auto-mod escalates 5 min → 30 min → 6 h → 1-day → 7-day suspension.
- **Faster everywhere**: unread/mention counts use a per-channel index, profile caching is lighter, off-screen list rows aren't drawn, animations pause in background tabs.

## v1.10.0: anti-raid / anti-hack system
Backend (Vercel `api/`) + database rules + browser shield. **Read `SETUP_SECURITY.md` first** - four steps, no commands.
Tests: `tests/security.rules.test.js` (83), `tests/api.test.js` (59), plus the existing suites.

This folder IS the whole new app. `index.html` is at the root, there are no old files, no Firebase SDK, no build step.

## v1.9.5: emoji, message loading, DMs, banners, themed controls
**No rules change** (nothing to publish). Upload the files as usual.
- Custom emoji: reacting with one works now (it was refused by the database, and its `<:name:id:id>` code then got
  drawn over every message's hover toolbar). Reactions are stored under the emoji's id, which the current rules accept.
- Custom emoji use their server name everywhere you type them: `:test1:`. If two of your servers both have `:test1:`,
  the second is `:test1_1:` (then `_2`...), for you only. A custom emoji named like a standard one (`:skull:`) becomes `:skull_1:`.
  The picker, `:` autocomplete and the edit box show names, never codes.
- Messages: the list is patched instead of rebuilt, so pictures don't re-load and collapse, new messages / reactions /
  older messages loading never move what you're reading, and sending (DMs included) always takes you to the bottom.
- A dropped or refused database listener no longer wipes what it fed: DMs stopped vanishing and chats stopped emptying
  for a moment. Listeners reconnect on their own.
- DMs are ordered by their newest message; "Close DM" is remembered and a new message reopens it; favourites don't touch the DM list.
- Banners: your new banner stays on screen while it uploads (it used to snap back to the old one), and banner uploads
  are shrunk under the 150 KB limit before saving.
- Every colour input opens the site's own colour picker (square, hue bar, hex/RGB, eyedropper, recent colours); every
  dropdown opens a themed list; checkboxes, radios, sliders, number boxes and scrollbars are restyled. No OS pickers left.
- Typing isn't interrupted any more when the DM list updates (the composer was rebuilt and lost your caret).
- New test: `tests/v195.e2e.js` (36 checks, same fake Firebase as `tests/online.e2e.js`).

## v1.9.3: banners, site owner perks, typing anywhere
**Publish `firebase/rules.json` again.**
- Account 3000: counts as Nitro in every rule (banner, longer bio, lounges, name styles, themes) and owns every cosmetic;
  on the site it always has Nitro, every item and unlimited Orbs.
- Banners: shrunk under the 150 KB the rules allow, loaded live, and shown on mini and full profiles.
- A refused profile save now saves every allowed field and names the one that was refused.
- Old-site decorations no longer drawn. Add-reaction icon fixed (was a grey blob).
- Enter on an empty box does nothing; typing anywhere goes into the message box; the DM button opens your last DM.

## v1.9.2: site owner 3000, name styles, profiles
**Publish `firebase/rules.json` again.**
- Account 3000 (Suki) is the site owner in the rules: full read/write on the whole database, passes every owner check
  (Nitro, decorations, Orbs, suspensions...), can't be banned/suspended/blocked, and is the only one who adds/removes owners.
  Owner checks now also accept `owners/<id> = true` (old-site style).
- Display Name Styles (Nitro): font, effect (solid / gradient / neon / toon / pop) and two colours, picked separately.
- Custom status with an optional emoji; Discord-style status bubble on popouts and full profiles.
- Old-site decorations (`users/<id>/style/deco`) and profile themes (`style/theme`) show here, and can be picked again ("Classic decorations").
- Your own profile has a ⋯ menu (Copy User ID, Edit Profile, Set Custom Status). Widgets removed for now.
- Add-reaction icon redrawn (filled face, cut-out eyes and smile).

## v1.9.1: read only when you're looking
- A channel / DM only counts as read when this tab is visible and focused, you did something in it in the last minute,
  and you're at the bottom of the chat. Background tabs and an idle open tab leave messages unread; touching the window reads them.
  Mark As Read and sending still count. No rules change (still v54 `lastRead`).
- Add a Server / Discover buttons look like Discord's (grey round icons, blurple on hover).

## v1.9.0: typing, Discord toolbar, ICH moderation, suspensions, new Owner Tools
**Publish `firebase/rules.json` again.**
- "<name> is typing…" under the composer (v54 `typing/<channel>/<id>`, shared with the old site).
- Discord's message toolbar (quick reactions on every message, solid icons) and composer emoji button.
- Server sidebar: no icon next to the name, only Server Boosts under it (Events / Server Shop / Members moved to the name dropdown).
- ICH: Mods time out (any length up to 7 days, `muted/<id>`); Admins and Owners also ban from chatting (`ich2/bans/ich`). Discord-style Timeout window.
- Suspensions: owners only. `banned/<id>` (the v54 account ban, both sites honour it) + `ich2/suspensions/<id>` {reason, until}. Timed ones lift themselves.
  Admins can no longer write `banned/`. "Delete forever" (Deleted User) is still there, separate from Suspend.
- Owner Tools rebuilt: member lookup card with every action, lists of suspensions / ICH bans / timeouts with undo, staff roles (`admin/`, `mods/` now owner-writable).
- Fixed: title bar icons drawn too big, clicking a friend request opens their profile, the user-panel cog.

## v1.8.0: polls, invite cards, every emoji, faster messages
**Publish `firebase/rules.json` again.**
- Polls (v54 `polls/<channel>/<msg>`) show as Discord-style poll cards you can vote on; + -> Create Poll.
- Invite links show an invite card with Join / Joined / Invalid Invite.
- All 1,870 standard emoji with Discord names (`:sob:`, `:v:`, `:skull:`, `:flag_us:`), `:` autocomplete, Discord-style picker.
- Custom server emoji (v54 `serverEmoji`): usable in that server by everyone; Nitro / Nitro Basic can use them anywhere and everyone sees them.
- Messages: last 50 load first (cached for instant re-open), older ones load as you scroll up, and the list stays at the bottom while images load.
- Unread state uses v54 `lastRead` (shared with the old site); the rail shows server pictures; "Nitro Home" is now "Nitro".
- Servers with no stored @everyone role or category records work like v54 (default role, default categories).

## v1.7.0: Daily Spin, Orbs, muting, general-2 removed
**Publish `firebase/rules.json` again** (Firebase console -> Realtime Database -> Rules -> paste -> Publish).
- Quests: Daily Spin, 10-25 Orbs once every 24 hours (stored in `ich2/orbs/<id>`; the rules refuse anything outside 10-25 or a second spin).
- Orbs buy: avatar decorations 1200, profile effects 900, nameplates 700, frames 600, name styles 450, bundles 3200 / 2500,
  and 3 days of Nitro for 1000 (`ich2/nitroTrial/<id>`, never touches the old `mvp/` node). Prices are enforced by the rules.
- Owner Tools -> Give Orbs.
- Mute servers, categories, channels and DMs (right-click, the server dropdown, or the bell). Muted = no white unread pill.
- Discord-style server dropdown, sentence-case categories, 40px rail icons, white unread nubs.
- The glitched #general-2 in ICH is hidden for everyone and its record is deleted the next time an owner signs in
  (same test as v54's "Repair ICH channels"; messages are never deleted).
- `ich2/` rules trimmed to only what the site uses.

## v1.6.0: the new site runs on the SAME data as the old site
Nothing is copied or migrated any more. The new site reads and writes the exact nodes v54 uses, so both sites show the same things at the same time:
- **#general / #announcements / #shitpost / #vip-lounge / #mvp-lounge** in the official *Itsuki's Chat Hub* server are the old `global`, `announcements`, `shitpost`, `vip`, `mvp` chats (full history, live both ways).
- **Your servers** (`userServers`, `servers`, `serverChannels`, `serverMembers`, `serverRoles`…), **Discover** (`serverDiscovery`), **DMs** (`dmMembers` + `messages/dm_…`), **friends / requests / blocks / notes** and **online status** (`onlineUsers`) are all the v54 ones.
- **Nitro = old MVP, Nitro Basic = old VIP** (`mvp/`, `vip/`). Owners grant them in Owner Tools (or on the old site, same thing).
- Only the new-site extras live under `ich2/`: profile decorations/effects/nameplates, items people own, date of birth, ICH chat bans and the network list used for per-server IP bans.

### Rules: one file
Publish **`firebase/rules.json`** (Firebase console → Realtime Database → Rules → paste → Publish). It is your current v54 rules with these edits, so **the old site keeps working**:
- messages no longer need the old rules/TOS acceptance or the TOS/IP server check;
- a ban in the official server (made on the new site) only stops chatting in the official server's channels; DMs and other servers still work;
- GIFs from GIPHY are allowed in messages;
- owners can wipe the retired nodes (site bans, IP bans, IP logs, TOS logs) from Owner Tools → *Clean up*.

### Testing
1. Publish `firebase/rules.json`.
2. Open the new `index.html` and log in with any existing account (username or email + password). New accounts register exactly like v54.
3. Everyone is asked for their date of birth once (13+). Deleted accounts see "Account suspended" with Log Out.

### Moderation
- **Official server:** owners/admins/mods ban people from chatting there (they stay in it, can read and DM). No kicks, no IP bans. Owners can't be banned.
- **Other servers:** a ban writes `serverBans` and removes them, and bans every network that account used (`serverIpBans`). Other accounts on that network are told they're banned when they open an invite. Unbanning any of those accounts lifts the network ban.
- **Deleting accounts** is owners only (same as v54's owner delete).
- **Invites are links only:** `https://itsukis-chat-hub.vercel.app/#/invite/<code>` (stored in v54 `invites` + `inviteCodes`).

### Buying things
Nitro Basic ($10) and Nitro ($30) are one-time payments. Buy opens a DM with **Suki** (`SELLER_USERNAME` in `js/core/config.js`). After they pay, give it in Owner Tools.

### Known limits
- Images are sent the v54 way (JPEG inside the message, max 5). Other file uploads aren't wired up yet.
- The member list of the official server shows people who are online or who you've seen, not all 4000+ accounts at once.
- Per-server IP bans need the Vercel `api/ipcheck` endpoint (same one the old site uses).

## Offline demo (`?mode=local`)

1. Unzip. Double-click `index.html` and add `?mode=local` to the address (or serve the folder: `node tests/serve.js` then open the printed URL).
2. You get a Discord-style **Log In / Register** screen (username + password, no email). Preview account: `aniitsuki` / `demo1234` — or Register your own (it's stored only in this browser; passwords are kept as salted hashes).
3. You should land on **Friends**. Confirm you're running the new build: Settings (gear, bottom-left) → **Advanced / Data** shows `v1.6.1`.
3. Everything you create persists in this browser (IndexedDB `ich-rebuild-db`). Refresh, close, reopen: it's all still there. Demo data is created ONCE.

## Put it on GitHub (replaces the old site)
The live data is in Firebase, not in your repo, so changing repo files cannot change your data.
1. In your repo, make a safety branch first: `git checkout -b legacy-v54 && git push -u origin legacy-v54`, then go back to `main`.
2. On `main`, delete every old file and copy in the **contents** of this zip (so `index.html` sits at the repo root next to `.nojekyll`). Commit + push.
3. GitHub → Settings → Pages → Source: branch `main`, folder `/ (root)`.
4. Open your site and hard-refresh (Ctrl+Shift+R). Check Settings → Advanced shows `v1.6.1`. The browser console also prints "ITSUKI'S CHAT HUB 1.5.0".
Heads-up: the old `api/` folder (Vercel functions) is gone. The new app doesn't call it.

## What's new in 1.2.0
- Discord-style Log In / Register: illustrated background (original art), two-column login with an honest "QR coming soon" panel, date of birth (13+), animated switch between the two, loading spinner, shake on wrong password. "Forgot your password?" always says reset is unavailable.
- Rail star = **Favorites** (right-click a DM or channel → Add to Favorites). Server sidebar: Events, Channels & Roles, Server Shop (coming soon), Members, Server Boosts; voice occupancy pills; activity card; title bar shows "Direct Messages" / the server name.
- Plans: **Nitro Basic $10 (= old VIP)** and **Nitro $30 (= old MVP)** via one table in `js/db/entitlements.js`.
- Block / Ignore like Discord (collapsed "N blocked messages" rows, blocked composer bar, stripped profile when someone blocked you, failed sends with a local-only notice). Friend requests to someone who blocked you get the normal "Hm, didn't work" error.
- Replies with @ON/@OFF, Discord hover toolbars, **Shift-held quick actions** (Shift+click trash = instant delete; mods can delete others' messages).
- 9 animated profile effects and 8 patterned nameplates (all original).

## Using your existing data (read-only, nothing is ever written to Firebase)
1. Firebase console → Realtime Database → ⋮ → **Export JSON** (this only downloads a file; it changes nothing).
2. In the app: Settings → Advanced / Data → **Import export file** → choose it.
3. You get a **dry-run report** first (counts, warnings, what is deliberately left out). Pick which account is you, then Import.
4. A backup of the current browser data is made first (Advanced → Backups → Restore).
What is imported: accounts, `vip`/`mvp` as Nitro Basic / Nitro entitlements, (profile fields), friends + requests, blocks, notes, DMs + messages, servers, channels, categories, roles (permissions mapped 1:1), members, server bans/mutes, invites, owners.
What is never copied: emails (`userPrivate`), sessions/tokens, IP bans/seen, tos logs, DM requests (retired), spin data, rooms.
Accounts flagged `deleted` are imported exactly as they are (not restored); the reviewed reset plan is in `docs/REMOVALS_AND_MIGRATIONS.md`.

## Important limits (read this)
- Phase 1 is single-browser: your data lives in the browser you use. Other people can't see it, and it doesn't sync with your live Firebase. A live multi-user version needs the Firebase adapter (Phase 2, not started).
- Voice, calls, camera and screen share are simulated and labelled. Payments are NOT connected: every Buy/Subscribe/Boost button says so honestly and grants nothing. Nitro gifting/sending was removed.
- Quests are "Coming soon" (the old quest engine is dormant).
- Test premium perks with Settings → Subscriptions → **Preview-only: activate a plan** (owners / demo data only).
- Imported data turns the demo's fake friend replies OFF.

## Tests
`NODE_PATH=$(npm root -g) node tests/e2e.js` (needs Playwright + Chromium). Env: `ICH_URL=http://127.0.0.1:8123/itsukis-chat-hub/` to test under a subpath like GitHub Pages. Screenshots: `tests/screenshots/`.
Docs: `docs/` and `REBUILD_PROGRESS.md`.

## v1.9.4 — launcher + auto-update
- `launch.html` is a single-file build of the whole site (run `python3 tools/build_launch.py` after any change; it also writes `version.json`).
- The launcher loads `launch.html` from raw GitHub; if that fails it asks the GitHub API (or jsDelivr if the API is rate-limited) for the latest commit and loads it from jsDelivr, then tries other CDNs, then uses the last copy it saved.
- The site checks for a newer build every 4 minutes, shows an update bar and restarts itself (auto when the tab is in the background).
- Routing works inside the launcher's frame (no more history errors).
