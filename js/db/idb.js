/* js/db/idb.js - IndexedDB engine: versioned schema, migrations, write-through cache,
 * export / import / backup / restore. Everything the app persists goes through here. */
(function(){
'use strict';
const DB_NAME='ich-rebuild-db', DB_VERSION=4, APP='ich-discord-rebuild';
/* store -> {key, indexes}. Every schema change = a new MIGRATIONS entry, never an edit of an old one. */
const MIGRATIONS={
  1(db){
    const mk=(n,key,idx)=>{const s=db.createObjectStore(n,{keyPath:key||'id'});(idx||[]).forEach(i=>s.createIndex(i,i))};
    mk('meta','key');mk('accounts');mk('users');mk('friends',0,['a','b']);mk('friendRequests',0,['to','from']);
    mk('blocks');mk('notes');mk('dms');mk('messages',0,['chId']);mk('servers');mk('channels',0,['serverId']);
    mk('members',0,['serverId','userId']);mk('roles',0,['serverId']);mk('bans',0,['serverId']);mk('mutes',0,['serverId']);
    mk('modLog',0,['serverId']);mk('invites',0,['serverId']);mk('wallet');mk('inventory');mk('favorites');
    mk('quests');mk('notifications',0,['userId']);mk('settings');mk('owners');mk('backups');
  },
  2(db){ db.createObjectStore('drafts',{keyPath:'id'}); },   /* composer drafts persist across reloads */
  3(db){ db.createObjectStore('credentials',{keyPath:'id'}); },   /* salted password hashes (never exported) */
  4(db){ const e=db.createObjectStore('events',{keyPath:'id'});e.createIndex('serverId','serverId');   /* v1.2: server scheduled events */
         db.createObjectStore('ignores',{keyPath:'id'});      /* v1.2: "Ignore" (separate from Block); id = me>them */
         db.createObjectStore('entitlements',{keyPath:'id'}); }   /* v1.2: Nitro Basic / Nitro (legacy vip / mvp); id = userId */
};
const STORES=[];let db=null;const cache={};let queue=Promise.resolve();let pending=0;
const listeners=new Set();
function emit(store,op,id){listeners.forEach(f=>{try{f(store,op,id)}catch(e){console.error(e)}})}

function open(){return new Promise((res,rej)=>{
  if(!window.indexedDB)return rej(new Error('IndexedDB unavailable'));
  const r=indexedDB.open(DB_NAME,DB_VERSION);
  r.onupgradeneeded=e=>{const d=r.result;for(let v=e.oldVersion+1;v<=e.newVersion;v++)MIGRATIONS[v](d,r.transaction)};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('DB blocked by another tab'));
})}
function loadAll(store){return new Promise((res,rej)=>{
  const out=new Map();const tx=db.transaction(store,'readonly');const c=tx.objectStore(store).openCursor();
  c.onsuccess=()=>{const cur=c.result;if(cur){out.set(cur.key,cur.value);cur.continue()}else res(out)};c.onerror=()=>rej(c.error)})}
async function init(){
  db=await open();db.onversionchange=()=>{db.close()};
  STORES.length=0;[...db.objectStoreNames].forEach(n=>STORES.push(n));
  for(const s of STORES)cache[s]=await loadAll(s);
  return api;
}
function write(store,op,val){
  pending++;
  queue=queue.then(()=>new Promise((res)=>{
    const tx=db.transaction(store,'readwrite');const os=tx.objectStore(store);
    if(op==='put')os.put(val);else if(op==='del')os.delete(val);else if(op==='clear')os.clear();
    tx.oncomplete=()=>{pending--;res()};tx.onerror=tx.onabort=()=>{pending--;console.error('IDB write failed',store,tx.error);res()};
  }));
  return queue;
}
const kp=s=>s==='meta'?'key':'id';
const api={
  NAME:DB_NAME,VERSION:DB_VERSION,init,
  get:(s,id)=>cache[s]&&cache[s].get(id),
  all:s=>cache[s]?[...cache[s].values()]:[],
  where:(s,fn)=>api.all(s).filter(fn),
  put(s,o){cache[s].set(o[kp(s)],o);emit(s,'put',o[kp(s)]);return write(s,'put',o)},
  del(s,id){cache[s].delete(id);emit(s,'del',id);return write(s,'del',id)},
  /* update helper: merge a patch into an existing row */
  patch(s,id,p){const o=Object.assign({},cache[s].get(id)||{[kp(s)]:id},p);return api.put(s,o)},
  clear(s){cache[s].clear();emit(s,'clear');return write(s,'clear')},
  /* one transaction for many rows (used by the legacy importer; thousands of rows in one go) */
  bulkPut(s,rows){const k=kp(s);rows.forEach(r=>cache[s].set(r[k],r));pending++;
    queue=queue.then(()=>new Promise(res=>{const tx=db.transaction(s,'readwrite'),os=tx.objectStore(s);rows.forEach(r=>os.put(r));
      tx.oncomplete=()=>{pending--;res()};tx.onerror=tx.onabort=()=>{pending--;console.error('IDB bulk failed',s,tx.error);res()}}));emit(s,'bulk');return queue},
  flush:()=>queue,pendingWrites:()=>pending,
  onChange(fn){listeners.add(fn);return()=>listeners.delete(fn)},
  meta:{get:(k,d)=>{const r=cache.meta.get(k);return r?r.value:d},set:(k,v)=>api.put('meta',{key:k,value:v})},
  storeNames:()=>STORES.slice(),
  /* ---- export / import / backup ---- */
  exportData(includeBackups){
    const stores={};STORES.forEach(s=>{if(s==='credentials')return;if(s==='backups'&&!includeBackups)return;stores[s]=api.all(s)});
    return {app:APP,dbVersion:DB_VERSION,exportedAt:Date.now(),stores};
  },
  validateImport(obj){
    if(!obj||obj.app!==APP)return 'Not an ICH rebuild export (wrong "app" field).';
    if(typeof obj.dbVersion!=='number'||obj.dbVersion>DB_VERSION)return 'Export was made by a newer version ('+obj.dbVersion+').';
    if(!obj.stores||typeof obj.stores!=='object')return 'Missing stores.';
    for(const [k,v] of Object.entries(obj.stores)){
      if(!STORES.includes(k))return 'Unknown store: '+k;if(!Array.isArray(v))return 'Store '+k+' is not a list.';
      const key=kp(k);if(v.some(r=>!r||r[key]===undefined))return 'Row without key in '+k;
    }
    return null;
  },
  async importData(obj,{backup=true}={}){
    const err=api.validateImport(obj);if(err)throw new Error(err);
    if(backup)await api.createBackup('Before import');
    for(const s of STORES){if(s==='backups'||s==='credentials')continue;await api.clear(s);}
    await api.flush();
    for(const [s,rows] of Object.entries(obj.stores)){if(s==='backups')continue;for(const r of rows){cache[s].set(r[kp(s)],r);write(s,'put',r)}}
    await api.flush();emit('*','import');
  },
  async createBackup(label){
    const snap=JSON.stringify(api.exportData(false));
    const b={id:'bk_'+Date.now(),at:Date.now(),label:label||'Manual backup',size:snap.length,data:snap};
    await api.put('backups',b);
    const all=api.all('backups').sort((x,y)=>y.at-x.at);for(const old of all.slice(8))await api.del('backups',old.id);
    return b;
  },
  listBackups:()=>api.all('backups').sort((a,b)=>b.at-a.at),
  async restoreBackup(id){const b=api.get('backups',id);if(!b)throw new Error('Backup not found');
    await api.createBackup('Before restore');await api.importData(JSON.parse(b.data),{backup:false});},
  async wipeAll(){await api.createBackup('Before reset');for(const s of STORES){if(s==='backups')continue;await api.clear(s)}await api.flush()},
};
window.ICH=window.ICH||{};window.ICH.IDB=api;
})();
