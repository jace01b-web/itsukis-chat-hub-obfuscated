/* js/core/guard.js - the page's side of the security backend (v1.10).
 *   handshake  POST /api/session proves who we are + which build we run; the database rules require a live session before
 *              any message is accepted, and the backend sees our real network (for the IP-hour block after a ban)
 *   tickets    new accounts get a signup ticket from the backend before they can claim an account number
 *   updates    a build older than sec/cfg/minBuild (or than the newest release, with forceLatest) is stopped and updated
 *   ban hooks  after staff ban / suspend / delete someone, the backend blocks their network from official-server chat
 *   integrity  the running page is compared with the published files on every start; a modified copy is replaced, then stopped
 *   build gate (sec/cfg/gate) every new message carries the build that sent it; the rules refuse older ones (v1.24.2, no backend needed)
 * Everything fails OPEN while the switches in sec/cfg are off, so a backend that isn't set up yet never locks anyone out. */
(function(){
'use strict';
const ICH=window.ICH=window.ICH||{};
const G={cfg:{},sess:null,skew:0,blocked:null,h:null,lastActive:Date.now(),started:false};
const C=()=>ICH.CONFIG||{};
const R=()=>ICH.Remote;
const base=()=>String(C().IP_API||'').replace(/\/+$/,'');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const now=()=>Date.now()+G.skew;
['keydown','pointerdown','touchstart'].forEach(ev=>addEventListener(ev,()=>{G.lastActive=Date.now()},{passive:true,capture:true}));

/* ---------- plumbing ---------- */
async function token(){const r=R(),u=r&&r.auth&&r.auth.currentUser;return u?u.getIdToken():null}
const OPS={session:'s',register:'r',mod:'m',owner:'o',pin:'p',ipcheck:'i',xmas:'x',gif:'g'};
/* v1.12: backup backend addresses. School / work filters often block *.vercel.app; the owner can add the same Vercel project
   under other domains (config.js IP_API_ALT, or live: Owner Tools -> Security Center -> Backup backend addresses). Every
   call tries the address that worked last, then the others, and remembers whichever answers. */
const okBase=x=>/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(x);
G.bases=function(){const list=[base()].concat(C().IP_API_ALT||[],String(G.cfg.apiAlt||'').split(',')).map(x=>String(x||'').trim().replace(/\/+$/,'')).filter(okBase);
  const u=[...new Set(list)];let pref=null;try{pref=localStorage.getItem('ich_api_base')}catch(_){}
  if(pref&&u.includes(pref))u.sort((x,y)=>(y===pref)-(x===pref));return u};
async function call1(b,path,{body,auth,timeout}){
  const ctl=('AbortController' in window)?new AbortController():null,t=ctl&&setTimeout(()=>ctl.abort(),timeout);
  try{const headers={'Content-Type':'application/json'};
    if(auth){const tk=await token();if(!tk)return {ok:false,reason:'auth'};headers.Authorization='Bearer '+tk}
    /* v1.11: one endpoint, an op code picks the handler */
    const r=await fetch(b+(C().API_EP||'/api/z'),{method:'POST',headers,body:JSON.stringify(Object.assign({},body||{},{o:OPS[path]||path})),signal:ctl&&ctl.signal});
    let j={};try{j=await r.json()}catch(_){}
    if(!('ok' in j))j.ok=r.ok;j.status=r.status;j.base=b;return j}
  catch(_){return {ok:false,reason:'network',offline:true}}
  finally{if(t)clearTimeout(t)}}
async function call(path,{method='POST',body,auth=true,timeout=9000}={}){
  const list=G.bases();if(!list.length)return {ok:false,reason:'nobackend',offline:true,off:true};
  let last=null;
  for(let i=0;i<list.length;i++){const j=await call1(list[i],path,{body,auth,timeout:i?Math.min(timeout,7000):timeout});
    if(!j.offline){if(i||G.down){try{localStorage.setItem('ich_api_base',list[i])}catch(_){}}G.down=false;return j}last=j}
  G.down=true;G.downAt=Date.now();return last}
G.call=call;
/* v1.13: with no backend address the site runs on Firebase alone: no handshakes, no tickets, nothing to warn about */
G.off=()=>!G.bases().length;
/* Owner Tools -> Check backend: for each address, can this network reach the HOST at all (a no-cors ping, so CORS and server
   errors don't matter), and does the API answer? reach false = this network blocks it; reach true + api false = the
   deployment is broken (missing api files, a crash, FIREBASE_SERVICE_ACCOUNT). */
G.diagnose=async function(){const out=[];
  for(const b of G.bases()){
    const reach=await G.reachable(b),j=await call1(b,'ipcheck',{body:{},auth:false,timeout:8000});
    out.push({base:b,reach,api:!!(j&&!j.offline&&j.status<500&&j.status!==404),status:j&&j.status||0})}
  return out};
/* people whose network blocks the backend can't send messages (the rules want a live session): tell them why, once in a while */
let warnedAt=0;
/* v1.12.1: a no-cors ping tells "this network blocks the address" apart from "the address works but the ICH server isn't
   there / crashed" (then it's not the person's network, and saying so sent people chasing the wrong problem) */
G.reachable=async function(b){const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),6000);try{await fetch(b+'/?ichping='+Date.now(),{mode:'no-cors',cache:'no-store',signal:ctl.signal});return true}catch(_){return false}finally{clearTimeout(t)}};
G.warnBlocked=async function(){if(G.off()||G.cfg.needSession!==true||ICH.MODE==='local'||Date.now()-warnedAt<20*60e3)return;warnedAt=Date.now();
  const b=G.bases()[0];const reach=b?await G.reachable(b):false;G.why=reach?'server':'network';
  const St=ICH.Store,me=St&&St.meId&&St.meId(),owner=me&&(String(me)===String(ICH.SUPER_ID)||(St.isOwner&&St.isOwner(me)));
  ICH.toast&&ICH.toast(reach?(owner?'The ICH backend isn’t answering, so nobody can chat in ICH. Owner Tools → Security Center → Check backend shows what’s wrong; Emergency off lets people chat meanwhile.':'Itsuki’s Chat Hub’s server isn’t answering right now, so messages can’t be sent. It’s not your network. Try again in a few minutes.')
    :'Your network is blocking Itsuki’s Chat Hub’s server, so messages can’t be sent right now. School and work Wi-Fi sometimes do this. Try another network, or ask the site owner about a backup address.','err')};

/* ---------- the session ---------- */
const expIn=()=>G.sess?G.sess.exp-now():-1;
G.fresh=()=>expIn()>2*60e3;
let inflight=null;
G.session=function(){
  if(G.off())return Promise.resolve({ok:false,reason:'nobackend',off:true});
  if(inflight)return inflight;
  inflight=(async()=>{
    const j=await call('session',{body:{build:ICH.BUILD_N||0}});
    if(j.ok){G.skew=(j.now||Date.now())-Date.now();G.sess={exp:j.exp};G.h=j.h||null;
      if(j.h&&R())R().ipHash=String(j.h).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,64);
      G.setBlocked(j.blocked);G.fails=0}
    else if(j.reason==='old')G.needUpdate(j.need);
    else if(j.offline){G.fails=(G.fails||0)+1;if(G.fails>=2)G.warnBlocked()}
    if(!j.ok&&j.reason!=='old'&&R()&&!R().ipHash){ /* backend session failed: still learn the network hash for per-server IP bans */
      const k=await call('ipcheck',{method:'GET',auth:false,timeout:5000});
      if(k&&k.h)R().ipHash=String(k.h).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,64)}
    return j})().finally(()=>{inflight=null});
  return inflight};
/* called before a message is written: renew when the session is about to run out (a no-op when it's fresh) */
G.ensure=async function(){
  if(!G.started||G.off()||G.cfg.needSession!==true)return;
  if(G.fresh())return;
  await G.session();
  if(!G.fresh()&&G.cfg.needSession===true){await sleep(700);await G.session()}};
/* resolves once the first handshake is done (or after ms) */
G.ready=async function(ms){const t0=Date.now();while(G.started&&!G.h&&!G.sess&&Date.now()-t0<(ms||4000)&&(G.fails||0)<1)await sleep(100)};
G.setBlocked=function(b){
  const was=!!(G.blocked&&G.blocked.until>now());
  G.blocked=b&&b.until>now()?b:null;
  if(G.blocked&&!was&&ICH.toast)ICH.toast('Your network can’t chat in Itsuki’s Chat Hub for '+G.minLeft()+' more minutes because of a ban or suspension on this network. DMs and other servers still work.','err')};
G.minLeft=()=>G.blocked?Math.max(1,Math.ceil((G.blocked.until-now())/6e4)):0;

/* ---------- start / stop (called from remote.js once signed in) ---------- */
G.start=function(){
  if(G.started)return;G.started=true;G.fails=0;
  /* v1.24.2: this used to sit behind the backend check, so without a backend it never ran */
  setTimeout(()=>{if(G.started)G.integrity().catch(()=>{})},G.intWait||12e3);
  if(ICH.sealHit)setTimeout(()=>G.tamper(ICH.sealHit),4e3);
  if(G.off())return;
  G.session();
  G._timer=setInterval(()=>{
    if(!R()||!R().ready)return;
    const idle=Date.now()-G.lastActive>25*60e3;
    if(!idle&&expIn()<8*60e3)G.session();
    else if(G.sess==null&&(G.fails||0)>0&&(G.fails||0)<6)G.session()},60e3)};
G.stop=function(){G.started=false;G.sess=null;G.h=null;G.blocked=null;clearInterval(G._timer)};
/* sec/cfg arrives live from the database */
G.setCfg=function(v){
  G.cfg=v&&typeof v==='object'?v:{};
  if(ICH.Shield){const m=G.cfg.devtools;if(m)ICH.Shield.setMode(m)}
  if(+G.cfg.minBuild>(+ICH.BUILD_N||0))G.needUpdate(+G.cfg.minBuild);
  if(G.cfg.forceLatest===true)G.checkLatest()};
/* v1.23.1: "Always require the newest version" works without a backend: 10 minutes after this page finds out about a newer
   release (the update bar shows meanwhile), it's stopped and updated like a build under minBuild */
let newer=null,forceT=0;
G.checkLatest=function(v){if(v&&+v.n>(+ICH.BUILD_N||0)){if(!newer)newer={at:Date.now()};newer.n=+v.n}
  if(!newer||forceT||updating||G.cfg.forceLatest!==true)return;const left=Math.max(0,newer.at+(G.forceGrace||600e3)-Date.now());
  if(left>5e3&&ICH.toast&&ICH.voice&&ICH.voice.channel)ICH.toast('A new version is required. You’ll be disconnected and updated in '+Math.max(1,Math.ceil(left/6e4))+' min. Restart now to rejoin sooner.');
  forceT=setTimeout(()=>{forceT=0;if(G.cfg.forceLatest===true)G.needUpdate(newer.n)},left)};
/* leave the call and go offline: an old version must not stay in voice (or online) behind the update screen */
async function cutOff(){try{if(ICH.modal&&ICH.modal.closeAll)ICH.modal.closeAll()}catch(_){}
  try{if(ICH.Voice&&ICH.Voice.leave&&((ICH.voice&&ICH.voice.channel)||(ICH.Voice._state&&ICH.Voice._state.joining)))await Promise.race([ICH.Voice.leave(true),new Promise(r=>setTimeout(r,2500))])}catch(_){}
  try{const r=R();if(r&&r.lockOut)r.lockOut()}catch(_){}}

/* ---------- too old: update, never let it carry on ---------- */
let updating=false;
G.needUpdate=function(need){
  if(updating||ICH.MODE==='local')return;updating=true;G.outdated=true;cutOff();
  const el=document.createElement('div');el.id='ichUpdateGate';
  el.setAttribute('style','position:fixed;inset:0;z-index:2147483646;background:#1e1f22;color:#f2f3f5;display:flex;align-items:center;justify-content:center;text-align:center;font:600 16px/1.5 "Noto Sans",system-ui,sans-serif;padding:24px');
  el.innerHTML='<div><div style="font-size:42px;margin-bottom:8px">⬆️</div><div style="font-size:20px;font-weight:800;margin-bottom:6px">Update required</div><div id="ichUpdMsg" style="opacity:.8;max-width:420px;margin-bottom:14px">This version of Itsuki’s Chat Hub is out of date, so you were disconnected. Updating now…</div><button id="ichUpdBtn" style="background:#5865f2;color:#fff;border:0;border-radius:6px;padding:10px 20px;font:700 15px system-ui;cursor:pointer">Reload</button></div>';
  (document.body||document.documentElement).appendChild(el);
  /* v1.11: only restart when a newer build really is published, and at most twice in 3 minutes. (A minimum build set
     higher than anything published used to reload the page over and over.) */
  const say=t=>{const m=document.getElementById('ichUpdMsg');if(m)m.textContent=t};
  let tries=[];try{tries=JSON.parse(sessionStorage.getItem('ich_gate_tries')||'[]').filter(t=>Date.now()-t<180e3)}catch(_){}
  const go=async()=>{const U=ICH.Updater;
    try{if(U){await U.check();const l=U.latest&&U.latest();if(l&&+l.n>(+ICH.BUILD_N||0)&&(!need||+l.n>=+need)){tries.push(Date.now());try{sessionStorage.setItem('ich_gate_tries',JSON.stringify(tries))}catch(_){}await U.restart(true);return}}}catch(_){}
    say('The update isn’t available yet. This page checks again every minute — you don’t need to do anything.');setTimeout(go,60e3)};
  el.querySelector('#ichUpdBtn').onclick=()=>{try{sessionStorage.removeItem('ich_gate_tries')}catch(_){}location.reload()};
  if(tries.length>=2)say('The update didn’t load automatically. Close this tab and open Itsuki’s Chat Hub from the launcher again, or press Reload.');else go()};

/* ---------- signup ---------- */
G.ticket=async function(username){
  /* v1.12: just signed in, so the backup addresses the owner set can be read now (before sign-in nobody can read sec/cfg) */
  if(!G.cfg.apiAlt&&R()&&R().getT){try{const v=await R().getT('sec/cfg/apiAlt',5000);if(v)G.cfg=Object.assign({},G.cfg,{apiAlt:v})}catch(_){}}
  return call('register',{body:{username,build:ICH.BUILD_N||0}})};
G.signupMessage=function(j){
  switch(j&&j.reason){
    case 'lockdown':return 'Sign-ups are paused for a few minutes. Please try again soon.';
    case 'ratelimit':return 'Too many accounts have been made from your network. Try again in about '+(j.retryMin>=1440?'a day':'an hour')+'.';
    case 'name':return 'That username isn’t allowed. Pick another one.';
    case 'old':return 'Your copy of the site is out of date. Reload it and try again.';
    case 'slow':return 'Slow down a little, then try again.';
    default:return 'Couldn’t create the account right now. Try again in a minute.'}};

/* ---------- moderation hooks ---------- */
G.ipBlock=async function(target,why){
  if(!base())return;
  for(let i=0;i<5;i++){
    const j=await call('mod',{body:{action:'ipblock',target:String(target),why}});
    if(j.ok||j.offline||j.status===403)return j;
    await sleep(1300)}};   // 409 = the ban hasn't reached the database yet
G.ipUnblock=function(target){return base()?call('mod',{body:{action:'ipunblock',target:String(target)}}):null};
G.owner=(action,extra)=>call('owner',{body:Object.assign({action},extra||{}),timeout:25000});

/* ---------- the build gate (v1.24.2) ---------- */
/* While sec/cfg/gate is set, a write that creates a message also writes sec/bld/<uid> = {n: build, at: now}, and the rules only take
   the message with it. A copy from before this version doesn't, so the database refuses its messages. */
G.stamp=function(p){const u=R()&&R().auth&&R().auth.currentUser;
  if(typeof G.cfg.gate!=='number'||!u||!Object.keys(p).some(k=>p[k]&&/^messages\/[^/]+\/[^/]+$/.test(k)))return p;
  p['sec/bld/'+u.uid]={n:+ICH.BUILD_N||0,at:{'.sv':'timestamp'}};return p};

/* ---------- tamper evidence ---------- */
let lastTamper=0;
G.tamper=function(why){
  if(Date.now()-lastTamper<60e3)return;lastTamper=Date.now();
  const r=R();if(!r||!r.ready||!r.FB||!r.db||!r.me)return;
  try{r.FB.set(r.FB.ref(r.db,'sec/tamper/'+r.me),{at:r.FB.serverTimestamp?r.FB.serverTimestamp():Date.now(),why:String(why).slice(0,80)}).catch(()=>{})}catch(_){}};

/* ---------- is this still the published page? ---------- */
/* v1.24.0: launch.html is gone. The running scripts are compared with the list in index.html (size + SHA-256 of every file), and
   that list and the loader with the published index.html. */
const shaOf=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),b=>b.toString(16).padStart(2,'0')).join('');
const MINE=window.ICH_FILES;
const flat=t=>String(t||'').replace(/\r\n?/g,'\n').trim();
G.integrity=async function(){const M=MINE,U=ICH.Updater;
  if((ICH.DEV&&!G.intTest)||ICH.MODE==='local'||!M||!U||!crypto.subtle)return;
  const html=await U.repoText('index.html',t=>/<\/html>/i.test(t)&&/name="ich-build"/.test(t));
  const off=new DOMParser().parseFromString(html,'text/html');
  const offBuild=(off.querySelector('meta[name="ich-build"]')||{}).content;
  if(offBuild!==ICH.BUILD_ID)return;                       // another build is published: the updater and the build gate handle that
  const ld=d=>flat((d.querySelector('script[data-ich="loader"]')||{}).textContent);let same=ld(document)===ld(off);
  if(same){const want=new Map(M.files.map(f=>[f[0],f[2]])),run=Array.from(document.querySelectorAll('script[data-src]'));
    if(run.length!==M.files.filter(f=>/\.js$/.test(f[0])).length)same=false;
    for(const s of run){if(!same)break;const p=s.dataset.src,t=s.textContent.replace(/\n\/\/# sourceURL=[^\n]*$/,'');if(await shaOf(t)===want.get(p))continue;
      /* not the listed copy. If the site itself was uploaded like this (build_site.py wasn't run), it isn't the visitor's doing */
      let pub=null;try{pub=await U.repoText(p)}catch(_){}
      if(want.has(p)&&(pub==null||flat(pub)===flat(t)))continue;same=false}}
  if(same){try{sessionStorage.removeItem('ich_int_swap')}catch(_){}return}
  G.tamper('modified copy of the site');
  let again=false;try{again=sessionStorage.getItem('ich_int_swap')==='1';sessionStorage.setItem('ich_int_swap','1')}catch(_){}
  if(!again){ICH.toast&&ICH.toast('This copy of the site was modified. Loading the official version…','err');setTimeout(()=>U.restart(),1200);return}
  /* the official version was loaded once and it came back modified: stop here (never for 3000, or with Developer tools = Allowed) */
  if(G.cfg.devtools==='off'||String(R()&&R().me)===String(ICH.SUPER_ID))return;
  cutOff();if(document.getElementById('ichModGate'))return;
  const el=document.createElement('div');el.id='ichModGate';
  el.setAttribute('style','position:fixed;inset:0;z-index:2147483646;background:#1e1f22;color:#f2f3f5;display:flex;align-items:center;justify-content:center;text-align:center;font:600 16px/1.5 "Noto Sans",system-ui,sans-serif;padding:24px');
  el.innerHTML='<div><div style="font-size:42px;margin-bottom:8px">🛡️</div><div style="font-size:20px;font-weight:800;margin-bottom:6px">This is a modified copy</div><div style="opacity:.8;max-width:420px;margin-bottom:14px">Its code isn’t the code of Itsuki’s Chat Hub, so you were disconnected. Your account is fine: open Chat Hub from the official site or launcher.</div><button style="background:#5865f2;color:#fff;border:0;border-radius:6px;padding:10px 20px;font:700 15px system-ui;cursor:pointer">Try the official version</button></div>';
  el.querySelector('button').onclick=()=>U.restart(true);
  (document.body||document.documentElement).appendChild(el)};

/* ---------- name / text filters (same rules the database enforces) ---------- */
(function(){const F=ICH.FILTER_SRC;if(!F){ICH.textFree=()=>false;ICH.Filter={badName:()=>false,badText:()=>false,hasLink:()=>false,isVus:()=>false};return}
  const name=new RegExp(F.name),vus=F.vus?new RegExp(F.vus):null,isVus=s=>!!(vus&&s&&vus.test(' '+String(s).toLowerCase()+' ')),txt=['ipv4','phone','street'].map(k=>new RegExp(F[k])),link=new RegExp(F.link);
  /* v1.20.6: VUS (VUS Unblocked Hub) is blocked everywhere: messages (the rules refuse it too), usernames */
  /* v1.26.2: the site owner's own messages aren't checked for VUS or invite links (the rules allow the same, for that account only) */
  ICH.textFree=id=>String(id==null?ICH.Store&&ICH.Store.meId&&ICH.Store.meId():id)===String(ICH.SUPER_ID||'3000');
  ICH.Filter={isVus,badName:s=>isVus(s)||name.test(String(s||'').toLowerCase().replace(/[._\- ]/g,'')),badText:s=>{const t=String(s||'').toLowerCase()+' ';return txt.some(r=>r.test(t))},hasLink:s=>link.test(String(s||'').toLowerCase()+' ')}})();

try{Object.defineProperty(ICH,'Guard',{value:G,writable:false,configurable:false})}catch(_){ICH.Guard=G}
})();
