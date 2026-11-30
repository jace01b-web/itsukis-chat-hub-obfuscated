# REBUILD_PLAN.md
- App lives in `rebuild/` (open `rebuild/index.html`, or serve the folder). Classic scripts, no bundler, works from file://.
- Storage: IndexedDB `ich-rebuild-db` (versioned, migrations in js/db/idb.js), in-memory read cache, write-through. Seeds ONCE (meta.seeded). Export/Import/Backup/Restore in Settings > Advanced.
- Layers: db/ (idb, store adapter, seed) -> core/ (util, icons, art, router) -> ui/ (menu, modal, toast, avatar) -> features/ (one file per area).
- No Firebase SDK, no network calls, no external fonts/images.
- Progress: REBUILD_PROGRESS.md.
