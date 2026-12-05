/* tests/fakefb.browser.js - a fake Firebase v10 modular SDK for the ONLINE end-to-end test. remote.js uses
 * window.__ICH_FAKE_FB when it exists. Reads and writes go to the test runner (Node) through two exposed functions,
 * __fbGet(path, cons) and __fbWrite(updates), which hold ONE in-memory database shared with the real backend handlers;
 * the runner calls window.__fbNotify(paths) after every write so live listeners (onValue) fire, like the real SDK.
 * No security rules here: the rules are checked separately (tools/xmas_rules.py). */
(function(){
'use strict';
const L=new Map();let lid=0;
const norm=p=>String(p||'').split('/').filter(Boolean).join('/');
const ref=(db,path)=>({path:norm(path),key:norm(path).split('/').pop()||null,__ref:true});
const query=(r,...cons)=>({path:r.path,cons:(r.cons||[]).concat(cons),key:r.key});
const limitToLast=n=>({t:'last',n}),limitToFirst=n=>({t:'first',n}),startAt=v=>({t:'start',v}),endAt=v=>({t:'end',v}),orderByKey=()=>({t:'key'}),orderByChild=k=>({t:'child',k}),orderByValue=()=>({t:'value'}),equalTo=v=>({t:'eq',v});
const snap=(key,v)=>({key,val:()=>v==null?null:JSON.parse(JSON.stringify(v)),exists:()=>v!=null,forEach(fn){if(v&&typeof v==='object')Object.keys(v).forEach(k=>fn(snap(k,v[k])))}});
const fetchV=(r)=>window.__fbGet(r.path,r.cons||[],auth.currentUser&&auth.currentUser.uid).then(x=>{if(x&&x.__denied){const e=new Error('permission_denied at /'+r.path);e.code='PERMISSION_DENIED';throw e}return x});
async function get(r){return snap(r.key,await fetchV(r))}
function onValue(r,cb,err){const id=++lid,l={id,r,cb,last:undefined,alive:true};L.set(id,l);
  (async()=>{try{const v=await fetchV(r);if(!l.alive)return;l.last=JSON.stringify(v);cb(snap(r.key,v))}catch(e){err&&err(e)}})();
  return ()=>{l.alive=false;L.delete(id)}}
window.__fbNotify=async function(paths){for(const l of [...L.values()]){const p=l.r.path;
  if(!paths.some(c=>c===p||c.startsWith(p+'/')||p.startsWith(c+'/')||!p||!c))continue;
  try{const v=await fetchV(l.r);const s=JSON.stringify(v);if(!l.alive||s===l.last)continue;l.last=s;l.cb(snap(l.r.key,v))}catch(_){}}};
const serverTimestamp=()=>({'.sv':'timestamp'});
async function W(up){const res=await window.__fbWrite(up,auth.currentUser&&auth.currentUser.uid);if(res&&res.denied){const e=new Error('PERMISSION_DENIED: '+res.why);e.code='PERMISSION_DENIED';throw e}}
async function update(r,obj){const up={};Object.entries(obj).forEach(([k,v])=>{up[norm((r.path?r.path+'/':'')+k)]=v===undefined?null:v});await W(up)}
async function set(r,v){await W({[r.path]:v===undefined?null:v})}
async function remove(r){await W({[r.path]:null})}
function push(r){const id='-T'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);return ref(null,r.path+'/'+id)}
const onDisconnect=()=>({set:async()=>{},remove:async()=>{},update:async()=>{},cancel:async()=>{}});
/* auth */
const users=window.__FAKE_USERS||{};
const auth={currentUser:null,cbs:[]};
const mkUser=(uid,email)=>({uid,email,getIdToken:async()=>'tok:'+uid,getIdTokenResult:async()=>({claims:{auth_time:window.__AUTH_TIME||1000}})});
function fire(){auth.cbs.forEach(cb=>{try{cb(auth.currentUser)}catch(e){console.error(e)}})}
function onAuthStateChanged(a,cb){auth.cbs.push(cb);setTimeout(()=>cb(auth.currentUser),0);return ()=>{auth.cbs=auth.cbs.filter(x=>x!==cb)}}
async function signInWithEmailAndPassword(a,email,pw){const u=users[String(email).toLowerCase()];if(!u||u.pw!==pw){const e=new Error('auth/invalid-credential');e.code='auth/invalid-credential';throw e}
  auth.currentUser=mkUser(u.uid,email);setTimeout(fire,0);return {user:auth.currentUser}}
async function createUserWithEmailAndPassword(a,email,pw){email=String(email).toLowerCase();if(users[email]){const e=new Error('auth/email-already-in-use');e.code='auth/email-already-in-use';throw e}
  const uid='u'+Math.random().toString(36).slice(2,10);users[email]={uid,pw};auth.currentUser=mkUser(uid,email);setTimeout(fire,0);return {user:auth.currentUser}}
async function signOut(){auth.currentUser=null;setTimeout(fire,0)}
async function deleteUser(){auth.currentUser=null}
window.__ICH_FAKE_FB={initializeApp:()=>({}),initializeAuth:()=>auth,getAuth:()=>auth,indexedDBLocalPersistence:{},browserLocalPersistence:{},inMemoryPersistence:{},
  onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,deleteUser,updatePassword:async()=>{},reauthenticateWithCredential:async()=>{},EmailAuthProvider:{credential:()=>({})},
  getDatabase:()=>({}),ref,query,limitToLast,limitToFirst,startAt,endAt,orderByKey,orderByChild,orderByValue,equalTo,get,onValue,update,set,remove,push,serverTimestamp,onDisconnect};
})();
