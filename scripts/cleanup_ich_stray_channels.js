#!/usr/bin/env node
/* scripts/cleanup_ich_stray_channels.js - remove the accidental #general-2 (and anything like it)
 * from the ICH server. v54.11.
 *
 *   FIREBASE_SA="$(cat sa.json)" node scripts/cleanup_ich_stray_channels.js            DRY RUN (default)
 *   FIREBASE_SA="$(cat sa.json)" node scripts/cleanup_ich_stray_channels.js --apply    really delete
 *   node scripts/cleanup_ich_stray_channels.js --from-file export.json                 dry run on an export
 *
 * WHAT IT CONSIDERS A STRAY  (identical to DModel.isIchStray() in js/discord/model.js - the
 * regression test in test/security/ich-stray.js checks the two agree):
 *   a record under serverChannels/ich/<cid> where <cid> is NOT one of ICH's built-in channel
 *   ids, and whose name equals a built-in channel's name, or a built-in name plus "-<number>"
 *   (general-2, vip-lounge-3 ...), or whose key is one of the built-in message keys.
 *
 * WHAT --apply DELETES, per stray, in ONE atomic PATCH:
 *   serverChannels/ich/<cid>
 *   channelServer/<key>      only if it currently equals "ich"
 *   roomMembers/<key>        only if channelServer/<key> currently equals "ich"
 * WHAT IT NEVER TOUCHES: messages/<key>, any other server, any built-in ICH channel.
 *
 * BACKUP: before --apply writes anything it saves every value it is about to delete to
 * ich-stray-backup-<timestamp>.json in the current directory. If that file cannot be written,
 * nothing is deleted.
 *
 * The browser has the same tool: Owner Control Center -> Repair ICH Channels.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ICH = 'ich';
/* Copied from ICH_CHANNELS in js/discord/model.js. test/security/ich-stray.js fails if they drift. */
const BUILTINS = [
  { id: 'general', name: 'general', key: 'global' },
  { id: 'announcements', name: 'announcements', key: 'announcements' },
  { id: 'shitpost', name: 'shitpost', key: 'shitpost' },
  { id: 'vip', name: 'vip-lounge', key: 'vip' },
  { id: 'mvp', name: 'mvp-lounge', key: 'mvp' },
  { id: 'voice', name: 'General Voice', key: 'voice' }
];

function isIchStray(cid, v) {
  if (!v) return false;
  if (BUILTINS.some(b => b.id === cid)) return false;
  const names = BUILTINS.map(b => b.name.toLowerCase());
  const n = String(v.name || '').toLowerCase().trim();
  const base = n.replace(/-\d+$/, '');
  if (names.includes(n)) return true;
  if (base !== n && names.includes(base)) return true;
  if (v.key && BUILTINS.some(b => b.key === String(v.key))) return true;
  return false;
}

/* Pure: works out the plan from the three values it depends on. */
function plan(serverChannelsIch, channelServer) {
  const rows = [];
  Object.keys(serverChannelsIch || {}).forEach(cid => {
    const v = serverChannelsIch[cid];
    if (!isIchStray(cid, v)) return;
    const key = v && v.key ? String(v.key) : '';
    const mapped = key ? (channelServer || {})[key] : undefined;
    const paths = ['serverChannels/' + ICH + '/' + cid];
    if (key && mapped === ICH && !BUILTINS.some(b => b.key === key)) {
      paths.push('channelServer/' + key, 'roomMembers/' + key);
    }
    rows.push({ cid, name: v && v.name, key, channelServer: mapped === undefined ? null : mapped, record: v, paths });
  });
  return rows;
}

module.exports = { isIchStray, plan, BUILTINS };

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2);
    const apply = args.includes('--apply');
    const fi = args.indexOf('--from-file');
    let chans, cmap, fb = null;
    if (fi >= 0) {
      const dump = JSON.parse(fs.readFileSync(args[fi + 1], 'utf8'));
      chans = (dump.serverChannels || {})[ICH] || {};
      cmap = dump.channelServer || {};
      if (apply) { console.error('--apply cannot be combined with --from-file.'); process.exit(2); }
    } else {
      fb = require('./_fb.js');
      chans = (await fb.db('GET', 'serverChannels/' + ICH)) || {};
      cmap = {};
      for (const cid of Object.keys(chans)) {
        const k = chans[cid] && chans[cid].key;
        if (k) cmap[k] = await fb.db('GET', 'channelServer/' + encodeURIComponent(k));
      }
    }
    const rows = plan(chans, cmap);
    console.log('ICH stray channel records: ' + rows.length);
    rows.forEach(r => {
      console.log('  #' + r.name + '  (record ' + r.cid + ', key ' + (r.key || '-') + ', channelServer -> ' + r.channelServer + ')');
      r.paths.forEach(p => console.log('      delete ' + p));
    });
    if (!rows.length) { console.log('Nothing to do.'); return; }
    if (!apply) { console.log('\nDRY RUN - nothing was changed. Re-run with --apply to delete the paths above.'); return; }

    // backup: the values we are about to delete
    const backup = { kind: 'ich-stray-channel-backup', at: new Date().toISOString(), rows: [] };
    for (const r of rows) {
      const entry = { cid: r.cid, key: r.key, record: r.record, channelServer: r.channelServer, roomMembers: null };
      if (r.paths.includes('roomMembers/' + r.key)) entry.roomMembers = await fb.db('GET', 'roomMembers/' + encodeURIComponent(r.key));
      backup.rows.push(entry);
    }
    const file = path.resolve('ich-stray-backup-' + Date.now() + '.json');
    fs.writeFileSync(file, JSON.stringify(backup, null, 2));
    console.log('\nbackup written: ' + file);

    const patch = {};
    rows.forEach(r => r.paths.forEach(p => { patch[p] = null; }));
    await fb.db('PATCH', '', patch);
    console.log('deleted ' + Object.keys(patch).length + ' path(s). messages/<key> were not touched.');
  })().catch(e => { console.error(e.message || e); process.exit(1); });
}
