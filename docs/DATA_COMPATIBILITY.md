# DATA_COMPATIBILITY.md
Derived from reading `firebase-rules.json`, `js/core/database.js`, `js/discord/model.js`, `js/moderation/*`, `js/social/*`.
Phase 1 reads NONE of this. The rebuild talks to a `Store` adapter (`js/db/store.js`) backed by IndexedDB.
A future `FirebaseAdapter` must implement the same methods.

| Feature | Legacy RTDB path (shape) | Rebuild IndexedDB store | Migration / old records |
|---|---|---|---|
| Accounts/identity | `users/$id` {username, createdAt, provider, deleted, style{avatar,banner,pronouns,description,status,customStatus,displayName,accent,theme,deco,...}, settings}; `usernames`, `uidToId`, `idToUid` | `users`, `accounts` | IDs and usernames unchanged. `style.*` maps to user.{avatar,banner,pronouns,bio,status,customStatus,display,deco}. No reset. |
| Private data | `userPrivate/$uid` (email) | never mirrored | stays server-side |
| Friends | `friends/$a/$b` (symmetric), `friendRequests/$to/$from` {at,msg}, `sentRequests` | `friends`, `friendRequests` | Friend requests untouched; `msg` kept. |
| DMs | `dmMembers/$key/$id`, key `dm_<idA>_<idB>` (numeric ids sorted); `messages/$key/$msg` {senderId,at,text,editedAt,images,files,pings,replyTo,sys} | `dms`, `messages` | Message ids/timestamps preserved. |
| DM requests | `dmRequests/$to/$from` {at,msg,ignored} | **not implemented** | Retire in a separate reviewed step. Replaced by privacy + block checks (`Store.canDm`). friendRequests NOT deleted. |
| Blocks / notes | `blocked`, `blockedBy`, `notes/$uid/$target` | `blocks`, `notes` | 1:1 |
| Servers | `servers/$sid`, `serverChannels/$sid/$cid`, `serverCats`, `serverMembers/$sid/$id` {at,nick,roles,p,via}, `serverRoles/$sid/$rid` {name,color,pos,hoist,perms,desc,icon}, `userServers`, `serverOrder` | `servers`,`channels`,`members`,`roles` | IDs preserved. Role `perms` is a key->bool map like legacy. |
| Invites | `invites/$sid/$code` {by,at,uses,max,exp} | `invites` | same fields |
| Server bans/mutes | `serverBans/$sid/$id`, `serverMutes/$sid/$id`, `serverIpBans` | `bans`,`mutes`,`modLog` | Scoped per server (id `sid:uid`). Legacy global `ipBans`/`ipSeen` cleared in a later reviewed migration. Rebuild models only hashed per-server evasion association (hash, never raw IP). |
| Legacy deleted flag | `users/$id/deleted` + "Deleted User" (old ban impl.) | `users.deleted` (demo) | See REMOVALS_AND_MIGRATIONS.md |
| Owners | `owners/$id`, `secretowner/$id` | `owners` | Phase 1 fake; production = backend-verified only (api/ownership.js). |
| VIP / MVP | `vip/{id}`, `mvp/{id}` | `entitlements` (`{id, tier, legacy, since, source}`) | **`vip/{id}` ⇒ Nitro Basic ($10/mo), `mvp/{id}` ⇒ Nitro ($30/mo).** mvp wins if a user has both. The legacy key is stored on the row (`legacy:'vip'|'mvp'`) and the raw node under `raw`. Perks come only from `js/db/entitlements.js` (`Entitlements.has(uid, perk)`). |
| Orbs / spin | `lastSpin`, `spinClaims`, `spinPayouts`, `spinWin` | `wallet`, `inventory` | Spin paths retired; balances kept. |
| Cosmetics | `users/$id/style.deco`, `flair`, `customroles/*` (client write:false), `serverEmoji` | `inventory`, user cosmetics fields | Ownership kept. |
| Audit | `auditLog`, `customroleLog`, `ownerLog` | `modLog` | append-only |
| Prefs | `users/$id/settings`, `notifPrefs` | `settings` | 1:1 conceptually |


## v1.2 additions
- IndexedDB v4 adds stores `events` (server scheduled events), `ignores` (`me>them`, separate from `blocks`) and `entitlements`.
- Favorites live in `settings` as `<uid>:favs` = `[{kind:'dm'|'channel', id, at}]`. Hidden channels: `<uid>:hiddenCh`. Bookmarks: `<uid>:bookmarks`. Recent emoji: `<uid>:recentEmoji`.
- Messages may carry `failed:true` + `visibleTo:<uid>` (undeliverable DM copies) and `sys:'notice', ephemeral:true` (local-only platform notices). Neither may ever be written to the shared backend.
- `mentionReply:false` on a reply = the @OFF toggle (no ping).
- Phase 2 (online): the Firebase adapter must enforce the DM delivery rule server-side and return the same generic `undeliverable` result for blocks and privacy, and must enforce Manage Messages on delete.
