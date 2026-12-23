/* js/core/seal.js - v1.24.2: the LAST file. Every file has taken its own private reference to ICH by now, so the public one goes.
 * Mods and pasted code worked by swapping functions on window.ICH (ICH.Store, ICH.Remote ...): from here on it's undefined for
 * everyone else, on the page and in the page around it (Sodium, a launcher). Asking for it is noted for Tamper reports.
 * A new file must keep its own reference (const ICH=window.ICH at the top) and never read window.ICH later.
 * On localhost / file: it stays open, for the tests. Someone who edits the site's files can still undo this: see guard.js. */
(function(){
'use strict';
const ICH=window.ICH;if(!ICH||ICH.DEV)return;
const hit=()=>{if(!ICH.sealHit){ICH.sealHit='something tried to reach into ICH (possible mod)';try{ICH.Guard&&ICH.Guard.tamper(ICH.sealHit)}catch(_){}}};
try{delete window.ICH;Object.defineProperty(window,'ICH',{get(){hit();return undefined},set(){hit()},enumerable:false,configurable:false})}catch(_){}
try{delete window.ICH_FILES}catch(_){}
})();
