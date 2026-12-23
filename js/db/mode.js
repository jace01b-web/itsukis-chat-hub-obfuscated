/* js/db/mode.js - online: the app's data comes from Firebase (js/db/remote.js); ?mode=local: from this browser (js/db/idb.js) */
if(ICH.MODE==='online')ICH.IDB=ICH.Remote.api;
