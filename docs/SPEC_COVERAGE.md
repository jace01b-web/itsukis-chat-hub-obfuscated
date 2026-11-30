# SPEC_COVERAGE.md — honest status vs. the two Discord 2026 specification prompts
Legend: DONE = built + covered by tests · PARTIAL = built in a reduced form · NOT YET = not built. Bots/Apps/Activities/slash commands are intentionally out of scope for now (per your instruction).

## Visual (Prompt 2)
| Area | Status |
|---|---|
| Real Discord palette, flat surfaces, no tint/glow; themes Light / Ash (default) / Dark / Onyx / Sync | DONE |
| Density (compact/default/spacious) + message display (cozy/compact), chat font scale, accent, reduce motion, high contrast | DONE |
| Title bar w/ back/forward/inbox/help; 72px squircle server rail w/ pills, badges, tooltips, drag-reorder | DONE (folders NOT YET) |
| 240px sidebar (DM + server modes), categories, channel states, floating bottom-left user panel, voice card | DONE |
| 48px headers w/ Discord shadow line, 16px messages, grouping, hover toolbar, reply preview, reactions, composer | DONE |
| Context menus / modals / popouts / tooltips as shared components | DONE (nested menus PARTIAL) |
| Profile popout, full profile, account popout, status menu | DONE |
| Settings workspace (left nav + content, full screen) | PARTIAL (account, profiles, privacy, accounts, notifications, appearance, accessibility, voice, keybinds, advanced; no Connections/Authorized Apps/Family/Games/Clips) |
| Mobile: drawer nav, You Bar (tap = account, long-press avatar = settings), touch sizes, no overflow 320-1920px | PARTIAL (swipe-to-switch NOT YET; no bottom sheets) |
| Skeleton loaders, offline/reconnect state | NOT YET |
| Pixel parity with real Discord | PARTIAL: close in structure/colour/spacing; icons + artwork are my own |

## Product (Prompt 1)
| Area | Status |
|---|---|
| Sign in / sign up with USERNAME + password (no email), hashed, session persistence, log out | DONE (v1.2: two-column login, DOB 13+, animated switch, reset always unavailable; local only) |
| Friends (Online/All/Pending/Add), Active Now, DMs, group DMs, blocks, DM privacy (no request queue) | DONE |
| Messages: reply, edit, delete, pin, reactions, forward, attachments, emoji/GIF/sticker pickers, search, drafts | DONE (GIFs are local placeholders; bookmarks stored (no inbox view); Super Reactions, reminders, scheduled messages NOT YET) |
| Servers: create/templates, channels, categories, invites, discover, roles + permission editor, members, bans/mutes/kicks (server-scoped), audit log | DONE |
| Channel permission overrides, private channels enforcement | NOT YET |
| Threads, forums, media channels, stage channels, announcements publishing | NOT YET (announce channels exist as a type only) |
| Events | DONE (basic: create, interested, cancel) |
| Polls | NOT YET |
| AutoMod, raid protection, verification levels, rules screening, onboarding/welcome/server guide, applications | NOT YET |
| Voice/video/screen share | SIMULATED UI only (no real audio/video) |
| Shop, Nitro Home, Orbs | DONE as local/mock; payments honestly "not connected" |
| Nitro tiers / entitlements (Basic $10 = VIP, Nitro $30 = MVP) | DONE (single table, preview toggle, legacy mapping); some perks listed as "(soon)" |
| Quests | COMING SOON page (engine dormant, by request) |
| Favorites (rail star) | DONE |
| Server nav: Events, Channels & Roles, Server Shop, Members, Server Boosts | DONE (Server Shop = coming soon) |
| Block / Ignore / undeliverable DMs / stripped profiles | DONE |
| Reply @ON/@OFF, hover toolbars, Shift quick actions | DONE |
| Profile effects (9) + nameplates (8) | DONE (original procedural art) |
| Badges directory, per-server profiles, wishlist page, gifting | NOT YET / PARTIAL |
| Real-time multi-user, backend, real file storage, E2EE | NOT YET (single-browser IndexedDB) |
| Existing-data import (read-only) | DONE as a tool; deliberately not a focus right now |
