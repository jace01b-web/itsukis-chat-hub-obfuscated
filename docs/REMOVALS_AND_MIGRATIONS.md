# REMOVALS_AND_MIGRATIONS.md  (nothing here runs in Phase 1)
## Removed from the new UI
- DM Requests inbox/workflow. Friend requests stay. DM creation is gated by privacy settings + blocks (`Store.canDm`).
- Spin the Wheel (spin parts of js/features/vip-and-spin.js, css/12-vip-spin.css, api/spin.js, `lastSpin/spinClaims/spinPayouts/spinWin`). VIP/MVP/Orbs code shares that file and must be split first. Balances/rewards are NOT deleted.
- Global IP-ban workflow (`tosIpBanUser`, `ipBans`, `ipSeen`). Replaced by server-scoped bans with hashed per-server evasion association done by a trusted backend; raw IPs never reach clients.
## Moderation behaviour (modelled in rebuild)
- Server mute = row in `mutes` for that server only. Server ban = row in `bans` for that server only. Neither touches `users`.
- Account deletion = owner-only, separate (`Store.ownerDeleteAccount`: owner-gated, refuses last owner, audited).
## Future migration (dry-run first, backup, rollback)
1. Export `users/*/deleted`. 2. Classify: set by old ban flow vs legitimate owner deletion. 3. Dry-run report. 4. Back up affected records. 5. Restore only the first class, never overwrite profile data. 6. Rollback = the backup.
Production rules must be rewritten and tested (targaryen + emulator) before anything ships.
