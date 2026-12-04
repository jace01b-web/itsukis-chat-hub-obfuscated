# REBUILD_PROGRESS.md

## v1.10.0 - security system
- Rules: sign-up tickets, sessions, IP network blocks, new-account limits, lockdown, name / dox filters (`firebase/filter.json` is the single source; `tools/sync_filter.py` copies it to `api/` and `js/`, run by `build_launch.py`).
- Backend `api/`: session, register, mod (ipblock / ipunblock), owner (health, purgeNames, purgeNetwork), sentinel (auto-mod + prune), ipcheck.
- Client: `shield.js`, `guard.js`, presence per tab (`sec/pres`), Owner Security Center (`security-center.js`), CSP meta, IP disclosure on sign-up.
- Speed pass (tests/perf.e2e.js: 4000 users, 400 online, CPU 4x slower): the sidebar/rail no longer rebuild on every message, presence updates are throttled (3 s) and no longer repaint the chat, the member list shows the first rows per group, only changed users are rebuilt, avatars load 6 at a time, the whole usernames/ map is no longer downloaded at start. App code time in the load test dropped about 4x.
- v1.10.2 speed: lite mode (auto on Chromebooks/weak devices, Settings > Appearance > Performance), redraws limited to ~5/s during floods, reactions only downloaded for loaded messages, fonts no longer block first paint, stricter devtools detection (3 checks in a row).
- v1.10.3: custom emoji need Nitro / Nitro Basic outside the server they belong to: enforced in the rules (message text codes + reactions), when sending (pasted codes become :name:), on reactions, and when drawing (other servers' emoji from free accounts show as text).
- v1.10.4: username change works online (once per 7 days, old name freed, slur names refused); mobile: member list opens from the people button, Settings gear in the bottom bar.
- Tests: rules 96, security rules 83, api 59, online e2e 140, v1.9.5 e2e 36, main e2e 263 (+1 sandbox-only network font failure).

## v1.4.0 (latest) - avatar decorations + composer
- 14 avatar decorations redrawn as original inline SVG (`js/ui/decos.js`) at Discord's 1.2x ratio, ink/"noir" style with moving parts: Midnight Cat (ears twitch), Moth Waltz (wings flap), Thorn Crown, Bone Garden (smoke), Snow Fox Hood (tail), Love Garden (hearts beat), Seraph (halo bobs, wings sway), Sakura Drift (petals fall), Hellfire (flicker), Neon Sigil (runes turn), Signal Loss, Frostbite, Overgrowth, Starfall. Like Discord they animate in profiles, pickers and the shop, and only on hover in lists; reduced motion freezes them.
- Shop decoration tiles use a grey default avatar with the decoration on top; hovering a tile swaps the price for a "Buy for $x" button (honest no-payments dialog).
- Composer redone like Discord: one rounded bar, filled + / GIF / sticker / emoji icons, no send button on desktop (kept on mobile); the emoji/GIF/sticker picker now opens fully above the bar, right-aligned (it used to be cut off).
- Seed v5. Tests: 254 passing.

## v1.3.0 (latest) - profile + shop polish
- Profile cards use Discord's proportions: popout 300px, 60px colour banner (105px with a banner image), 80px avatar inside a 6px ring; full profile has a 17:6 banner and a 120px avatar.
- **Banner image = Nitro only** (`profileBanner`, $30 tier); **banner colour = free** (presets + custom colour picker). Two-colour **profile themes** (Nitro) now wash the whole card like Discord, with a dark veil for readable text. Gating lives in `ICH.Art.profileLook()` + `Entitlements`; the editor previews Nitro looks but only saves what you're entitled to. Users store `banner:{color,img?}` and `themeColors:[a,b]` (old `banner.grad` is read as a theme).
- Friend button on cards is live: Add Friend -> Friend Request Sent (click to cancel) -> Friends; incoming requests show Accept. Updates without reopening (IDB change listener). Same states on the full profile.
- Avatar decorations redrawn as original SVG art at 1.2x the avatar (Discord's ratio). Profile effects are sparse and sit around the card edges (no full-card tints). The odd nameplate band inside profiles was removed.
- Shop: Browse has Discord's filter sidebar (item type, orbs eligible, on sale, owned) + sort; product modal = left info/buy panel + right live preview (your card, a chat line, nameplate row). Neutral tiles instead of generated art.
- Seed v4 (demo data re-seeded once). Tests: 251 passing.

## v1.2.0 pass (latest) — M1-M7 of the v1.2 prompt
All seven milestones implemented; `tests/e2e.js` now has 239 assertions (was 115), green via file:// and the subpath server, zero network requests, zero console errors. Screens were captured at 1920x1080, 1280x720 and 390x844 and reviewed.
- **M1 auth**: two-column login (honest "QR coming soon" panel, no fake code), Register with Month/Day/Year DOB (under-13 blocked, impossible dates rejected; DOB stored next to the hash in `credentials`, never exported), FLIP card morph between modes (focus moves, art keeps floating), spinner while hashing, shake on bad credentials, "Forgot your password?" ALWAYS says reset is unavailable. Original floating SVG art, hidden/shrunk on narrow screens, frozen under reduced motion.
- **M2 shell**: rail star = Favorites (`#/favorites[/<id>]`, own sidebar, channels grouped by server, empty state, ctx-menu add/remove, unread badge, persisted in settings `favs`). Quests removed from the rail. Home sidebar restyled (Find button, OFFER chip, tag chips, N Members, pin icons, nameplate rows). Server sidebar: header + invite button, nav rows Events / Channels & Roles / Server Shop / Members / Server Boosts (`js/features/server-panels.js`, routes `#/server/<sid>/@events` etc.), collapsible categories with chevron + plus, channel hover actions, voice occupancy pills. Title bar: app icon + "Direct Messages", friends icon + "Friends", server icon + server name. Activity card (ALT C to clip + 3 honest buttons) and user panel with mic/headphone chevrons.
- **M3 premium**: `js/db/entitlements.js` single table (Basic $10 = vip, Nitro $30 = mvp; LIMITS for uploads/message length). Live gated perks: badge, upload size, 4,000-char messages, profile themes, banner image, animated avatar. Others listed as "(soon)". Nitro Home = plans page; Settings → Nitro / Server Boost / Subscriptions (mapping table + preview-only activate toggle, owners/demo only). No gifting anywhere; every money button opens "Payments aren't connected". Shop no longer grants items for "$". Legacy importer maps vip/mvp to entitlements. Quests = Coming soon, engine dormant (`ICH.QUESTS_ENABLED` unset).
- **M4 social**: Store owns the rules: `NOT_FOUND` generic error (unknown / blocked-you / requests off), `canDm` returns `{undeliverable}` with ONE generic text, failed copies + ephemeral notices are `visibleTo` the sender only, `retryMessage`, `ignore/unignore`, `profileView` (stripped when they blocked you), block removes friendship + pending requests. UI: green/red Add Friend box, collapsed "N blocked/ignored message(s) — Show/Hide", blocked composer bar + Unblock, "Failed to send message. Hold for options." with Retry/Delete (click, right-click, long-press).
- **M5 messages**: reply bar with @ON/@OFF, reply preview (connector, tiny avatar, @mention, truncated text, jump+highlight, "Original message was deleted"), gold bar for replies-to-me/mentions, Discord hover toolbars (own = 3 recent emoji + react/edit/forward/more), Shift-held quick actions (ID, link, mark unread, bookmark, pin, reply, react, edit, forward, red trash; Shift+click = no confirm; Manage Messages checked in `Store.deleteMessage`), reordered "more" menu, keyboard alternatives (focus list, arrows, R/E/P/F/+/Delete/Enter).
- **M6 cosmetics**: `js/ui/fx.js` canvas particle engine (9 effects: Moonlit, Stardust, Shooting Stars, Rising Embers, First Snow, Neon Rain, Sakura Fall, Fireflies, Deep Sea), shared rAF, paused offscreen, single static frame under reduced motion. 8 nameplates (gradient + original SVG motif + drift + shimmer, left scrim, white text on every theme) on DM, friend, member rows, user panel, profile, editor and shop. Decorations scale with avatar size.
- **M7 sweep**: profile editor "unsaved changes" bar only when dirty; fixed class collisions, perk list stretching, boost progress maths; overflow sweep extended to favorites/server panels.
- Seed bumped to **v3** (demo data only is backed up + re-seeded once; imported data untouched). IndexedDB v4 adds `events`, `ignores`, `entitlements`.

### Assumptions (tell the owner)
- Perk split: Basic = badge, 50 MB uploads, emoji/stickers anywhere; Nitro = all Basic + 500 MB, 4,000-char messages, profile themes, banner image, animated avatar, per-server profiles, Super Reactions, HD streaming, 2 boosts. Edit PLANS in `js/db/entitlements.js`.
- Free message limit is now 2,000 characters (Discord's), Nitro 4,000. Free uploads 10 MB.
- Demo cast added LOUDMOUTH (you blocked him) and nervousrockstar now blocks you; ibeenhere is ignored. These exist only to show the flows.

## v1.1.0 Discord visual pass + login (latest)
Re-skinned to the real Discord palette/layout (themes Ash default/Dark/Onyx/Light), floating bottom-left user panel, squircle rail, Discord menus/modals/tooltips, mobile You Bar; added Log In / Register (username+password, PBKDF2 hashes, session); removed bots from demo data; fixed intermittent crash when a UI refresh fired after logout/import. 115 e2e assertions pass (file:// and subpath-http). See docs/SPEC_COVERAGE.md for what the two big spec prompts still require.

## v1.0.0 restructure
The project was restarted as a STANDALONE app with `index.html` at the repo root and zero legacy files (previously it was nested in `rebuild/` inside the old repo, so GitHub still served the old index). Added: read-only legacy importer (js/db/legacy-import.js + UI), version stamp, stale-cache cleanup, tests for import / zero-network / subpath hosting (102 assertions, file:// and http subpath both pass), docs/DATA_SAFETY.md, README deploy + test steps.
NOT verified: a real export of YOUR database (only a synthetic fixture built from the real rules' shapes), real GitHub Pages hosting, Firefox/Safari.

## NEXT SESSION START HERE
0. The owner will attach the OLD online site + its Firebase rules next. Plan: port this rebuild onto it (FirebaseAdapter implementing the Store surface, rules rewritten for servers/roles/entitlements/blocks/ignores, vip->Nitro Basic, mvp->Nitro), keeping production data safe (dry-run + backup first).
1. Run `NODE_PATH=$(npm root -g) node tests/e2e.js` (and with `ICH_URL=http://127.0.0.1:PORT/itsukis-chat-hub/` after `node tests/serve.js`). Everything must be green before touching anything.
2. Not done / known gaps after v1.2:
   a. Perks marked "(soon)" have no feature yet: custom emoji/stickers anywhere, per-server profiles, Super Reactions, HD streaming, assigning the 2 included boosts.
   b. Server Shop is a "coming soon" panel; Events have no edit/RSVP list view beyond "Interested".
   c. Bookmarks are stored but there is no Bookmarks inbox view yet. "Mark Unread" only moves the NEW line.
   d. Only Chromium tested (no Firefox/WebKit). Pixel parity with Discord is close, not 1:1. Light theme was reviewed on DM/server/settings, not every modal.
   e. Older items still open: channel permission overrides, mention autocomplete, group DM rename/leave, cross-tab sync, account popout ordering.
3. Next big step when asked: the Firebase adapter implementing the Store surface (see docs/DATA_COMPATIBILITY.md, incl. the vip/mvp → entitlements mapping and the server-side DM delivery rule). No bots/apps/slash commands/Activities until the owner asks.

## Status: Phase 1 implemented and tested. NOT finished/1:1. See gaps.
Milestones 0-8 were done in one session at "first working version" depth. Everything below was exercised by the E2E suite (81 assertions, 0 failures, 0 console errors, Chromium).

### Done (implemented + tested)
- IndexedDB engine: versioned schema (v2, migrations map), write-through cache, export/import (validated), auto-backups (keeps 8), restore, reset. Seeds once.
- Shell: title bar with back/forward + inbox, server rail (unread pills, badges, tooltips, context menu, drag-reorder code), home sidebar (Friends/Nitro/Shop/Quests, DM list with pins/unread/nameplates/close), server sidebar (categories, text/voice/announce, collapse), user panel, activity card, drawer layout < 900px.
- Friends: Online/All/Pending/Add Friend (validation, personalized message, errors), search, Active Now panel, accept/decline/cancel, context menus. No DM-request inbox.
- DMs/chat: grouping, date separators, NEW divider, replies, edit, delete, pin, reactions, forward, attachments (images resized into IndexedDB, files as metadata), emoji/GIF/sticker pickers (GIFs are locally generated placeholders), in-channel search, pinned list, drafts persisted, simulated friend replies (toggle), lightbox, markdown-lite.
- Profiles: card/popout, full profile (tabs), editor with live preview: avatar presets/upload, decoration, effect, frame, nameplate, name style, banner/theme/upload, about/pronouns/status, widgets (add/remove/reorder/games). Locked cosmetics preview but are rejected on save.
- Account popout, status menu (4 states), account switcher (2 local accounts), add/remove local accounts.
- Shop (Featured/Browse/Orbs/Games/Sale/Favorites, product modal, mock Orbs purchase, simulated checkout), Quests (real progress tracking from actions, claim, claimed tab, sort/filter, expiry timers), Nitro Home.
- Servers: create (6 templates + icon), channels/categories CRUD + reorder, invites (create/copy/preview/join/expired/maxed/invalid/banned/member), discover, member list, roles + permission editor (hierarchy enforced, name != permission), members, moderation, bans, audit log.
- Moderation is server-scoped (tested): mute/ban/kick/unban never touch other servers or the account; banned screen; banned user cannot rejoin by invite; hierarchy checks; owner-only account deletion with last-owner protection (simulated).
- DM privacy (everyone/servermates/friends/nobody) + blocks replace the request queue.
- Settings: account, profiles, privacy, accounts, notifications, appearance (dark/light/system, accent, density, font scale), accessibility (reduce motion, contrast, saturation), voice (simulated), keybinds, advanced/data, owner tools.
- Quick switcher / global search (Ctrl+K) with filters and prefixes. Voice channel UI (simulated, labelled).
- Responsive: overflow sweep at 320/360/390/430/768/900/1024/1280/1440/1920 on 6 pages found no horizontal overflow.

### Known gaps (be honest with the user)
- Not 1:1 pixel parity with screenshots; icons are my own set; artwork is generated SVG (no real images); Discord trademarks/logo not used.
- Channel permission overrides / private channels not enforced. Server notification overrides are cosmetic prefs. Evasion hash on bans is a stub (a real one needs a trusted backend).
- Voice, calls, camera, screen share, payments, Nitro gifting: simulated only (labelled).
- Editor tabs Activity/Wishlist and "Clips" are placeholders. Password/MFA/email in My Account are demo-only.
- Cross-tab: two open tabs do not live-sync (IndexedDB blocked-upgrade is handled, but no BroadcastChannel yet).
- Only Chromium tested.
- Large-list performance not benchmarked (message list renders last 150 with "load older"; member list not virtualized).

### Files
- Created: everything under `` (index.html, 11 css, 22 js, tests/e2e.js, tests/screenshots, docs/ x4, README.md, this file).
- Modified/removed: nothing outside ``. Legacy app, api/, Firebase rules, tests untouched.

### Architecture decisions
- Classic scripts + `window.ICH` namespace (no bundler) so it runs from file:// and matches the legacy no-build constraint.
- `Store` (js/db/store.js) is the only data interface; views never touch IndexedDB directly except settings/backup screens. Business rules live in Store so a Firebase adapter can reuse the same contract.
- Delegated `data-act` actions + shared menu/modal/popout systems; page objects `{top, main, aside, mount, update, watch}`; change events from IDB drive coalesced rAF refresh.


## v1.5.0 (2026-11-29): online
- Runs against the real Firebase project by default (`?mode=local` keeps the offline demo). `js/db/remote.js` mirrors the local DB API onto `ich2/` with optimistic writes + rollback.
- Same accounts as v54 (usernameLogin aliases, id counter). New profiles are built from v54 profiles on first visit; DOB asked once; suspended screen.
- Rules: `firebase/build_rules.py` → `rules.testing.json` (v54 + ich2) and `rules.final.json` (login nodes + ich2). `tests/rules.test.js` 51/51.
- Official-server bans keep membership (chat blocked); other servers: ban + per-server network IP ban, cleared by unbanning any linked account.
- Owner Tools: item/Nitro grants, suspend/restore, v54 export migration, legacy cleanup. Invite links only. GIPHY GIFs.
- `tests/online.e2e.js`: 58 checks against a fake Firebase whose every read/write is checked by targaryen with `rules.testing.json`. `tests/e2e.js` (local mode): 254/254.
- Deferred until after testing: raw-GitHub loader + auto-update with API-limit fallback.

## v1.5.1 (2026-11-29)
- Owner Tools → "Copy from the live database" (no export file; reads users/1..N, servers, room history).
- Each person copies their own v54 friends / blocks / notes / DMs (+ last 300 messages) on first visit; rules allow it only when it matches the old data (5 new rules tests).
- People not migrated yet show their v54 name instead of "Unknown".
- Settings opens as a centered window over the app; My Account shows real info, password change, age group, standing.
- Nitro = one-time; Buy → DM Suki. Rules files are pretty-printed.

## v1.5.2 (2026-11-29)
- Official server is created by whoever opens the site first (rules allow it only once, only owned by an ICH owner).
- Presence through `onlineUsers` (shared with v54; onDisconnect removes it). Status dots use it.
- Friend bridge with v54: requests/friendships read from and mirrored to `friends`, `friendRequests`, `sentRequests`; add-by-username finds people who never opened the new site.
- Writes are normalized (no ancestor/descendant paths, no undefined) and the test fake now refuses those like the real SDK.
- Settings rebuilt to match Discord's settings window (groups, sub-sections under the active page, title bar, Log Out, Gift Inventory, Billing).
- Seller = Suki. Tests: rules 62/62, online 78/78, local 254/254.

## v1.6.0 (2026-11-29): v54-native
- js/db/remote.js rewritten: the online engine maps the app's stores straight onto the v54 nodes (no ich2 copies, no migration). Official server = v54 rooms; servers/discovery/DMs/friends/presence/VIP-MVP are the v54 ones. ich2 keeps only extras.
- Writes follow v54's rules: messages with rate slots + lastSend server time, staged server creation, invite joins that bump `uses`, roomMembers channel access, flattened member permissions (`p`).
- firebase/rules.json = v54 rules + edits (no TOS/attest gate on messages, ICH chat ban, GIPHY files, owner cleanup) + ich2. tests/rules.test.js 33/33.
- tests/online.e2e.js rewritten against a v54-shaped database: 53/53. Local suite 254/254.

## v1.6.1 (2026-11-29)
- ICH roles like v54's member list: Owner / Admin / Mod, custom roles (customroles/), Daily Spin flairs (roles/ + flair/). Nitro/Nitro Basic are badges only (tooltip "Subscriber since ...").
- Discover rebuilt like Discord's (sidebar, category tabs, search, big hero, 4-up cards with banner/icon/online/members); counts from serverMembers + onlineUsers; the official server is not listed.
- Noto Sans (Discord's fallback font) + Archivo Black hero font; solid icon set in Discord's style (own drawings).
- ICH owners can't be blocked or ignored (UI + rules).
- Tests: rules 35/35, online 59/59, local 260/260.
