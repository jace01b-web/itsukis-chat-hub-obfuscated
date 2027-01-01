/* js/features/online.js - everything that only exists when the site runs against Firebase (v1.5):
 *  - sign in / register with the SAME accounts as v54 (Firebase Auth, username -> usernameLogin alias)
 *  - first visit on the new site: your ich2 profile is created from your v54 profile, you join the
 *    official server, and you are asked for your date of birth once (13+)
 *  - suspended (owner-deleted) accounts get a "suspended" screen with Log Out
 *  - Owner Tools: grant decorations / effects / nameplates / Nitro, suspend users, clean up retired v54 nodes
 *  - everything else runs straight on the v54 data (see js/db/remote.js), so both sites show the same chats
 *  - store tweaks: official-server bans only stop chatting, invite LINKS only, Orbs purchases off.
 * Nothing here runs in ?mode=local. */
(function(){
'use strict';
const ICH=window.ICH;if(ICH.MODE!=='online')return;
const {$,esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,R=ICH.Remote,C=()=>ICH.CONFIG,A=ICH.actions;
const OFFICIAL=()=>C().OFFICIAL_SERVER;
let DB_MSG='Can’t reach the chat database right now. Your network may be blocking it (school Wi-Fi often does) or it’s very slow. Try again, or try another network.';
/* v1.14: say which it is. Blocked: the database's address can't be reached at all from this network. Otherwise the live
   connection got stuck: switch this browser to long-polling (works on most filtered networks) and reload. */
const BLOCKED_MSG='This network blocks firebaseio.com, the database Itsuki’s Chat Hub runs on, so you can’t sign in here. It isn’t your account. Try mobile data or another Wi-Fi.';
async function dbTrouble(){if(navigator.onLine===false)return 'You’re offline. Connect to the internet and try again.';const reach=await R.dbReachable();if(reach===false)return BLOCKED_MSG;
  if(!R.longPoll()){R.setLongPoll();setTimeout(()=>location.reload(),2500);return 'The connection got stuck on this network. Switching to a compatible mode and reloading… then log in again.'}
  return DB_MSG}
document.addEventListener('ich:dbblocked',()=>{if(navigator.onLine===false)return;DB_MSG=BLOCKED_MSG;const f=document.querySelector('.auth-card,.auth-box,form');if(f&&!document.querySelector('.ich-dbwarn')){const d=document.createElement('div');d.className='ich-dbwarn';d.textContent=BLOCKED_MSG;f.prepend(d)}});
const authMsg=e=>{const c=String(e&&(e.code||e.message)||'');if(c==='db-timeout')return DB_MSG;if(c==='auth-timeout')return 'Signing in is taking too long. Check your connection and try again.';if(c==='sdk-timeout')return 'Couldn’t load the sign-in system (www.gstatic.com). A network filter or ad blocker may be blocking it.';if(/wrong-password|invalid-credential|user-not-found|invalid-login/.test(c))return 'Login or password is invalid.';if(/too-many-requests/.test(c))return 'Too many attempts. Wait a minute and try again.';if(/email-already-in-use/.test(c))return 'Username is unavailable. Try adding numbers, letters, underscores _, or periods.';if(/network/.test(c))return 'Network error. Check your connection.';return 'Something went wrong ('+c.replace(/^auth\//,'')+').'};
/* ---------------- auth (replaces the local PBKDF2 auth) ---------------- */
const Auth=ICH.Auth;
Auth.validateUsername=u=>{u=String(u||'').trim();if(!u)return 'This field is required';if(!C().USERNAME_RE.test(u))return 'Use 1-20 letters, numbers, ".", "_" or "-"';if(ICH.Filter&&ICH.Filter.badName(u))return 'That username isn’t allowed. Pick another one.';return null};
Auth.validatePassword=p=>{if(!p)return 'This field is required';if(p.length<6)return 'Must be at least 6 characters';if(p.length>128)return 'Must be 128 or fewer in length';return null};
Auth.login=async function(username,password){
  username=String(username||'').trim();const e={};if(!username)e.username='This field is required';if(!password)e.password='This field is required';if(Object.keys(e).length)return {ok:false,errors:e};
  try{await R.within(R.loadSdk(),20000,'sdk-timeout')}catch(err){return {ok:false,errors:{form:authMsg(err)}}}
  const FB=R.FB;let email=username;
  /* v1.18.8: only the public parts of the login record can be read now (alias / server). Older accounts that sign in with
     a real email keep it private, so for those the person types the email. */
  if(!username.includes('@')){const key=username.toLowerCase();let alias=null,server=null,taken=null;
    /* v1.18.10: each part is read on its own (one refused read used to blank the others), and most username accounts keep
       their login as email = <name>@itsuki.local rather than alias, so that is read too (the rules let anyone read an
       @itsuki.local one; real emails stay private and come back refused) */
    let em=null,timedOut=false;const rd=p=>R.getT(p,12000).catch(err=>{if(err&&err.code==='db-timeout')timedOut=true;return null});
    [alias,server,em]=await Promise.all([rd('usernameLogin/'+key+'/alias'),rd('usernameLogin/'+key+'/server'),rd('usernameLogin/'+key+'/email')]);
    if(typeof alias==='string'&&alias)email=alias.toLowerCase()+C().ALIAS_DOMAIN;
    else if(typeof em==='string'&&/@itsuki\.local$/i.test(em))email=em.toLowerCase();
    else if(remembered(key))email=remembered(key);
    else{if(timedOut)return {ok:false,errors:{form:await dbTrouble()}};
      try{taken=await R.getT('usernames/'+key,12000)}catch(_){}
      if(taken==null)return {ok:false,errors:{form:'Login or password is invalid.'}};
      /* nothing public to go on (an older account, or rules not published yet): try the usual username login first */
      email=key+C().ALIAS_DOMAIN;
      try{await R.within(FB.signInWithEmailAndPassword(R.auth,email,password),25000,'auth-timeout');Auth.watchdog();return {ok:true,id:'pending'}}
      catch(err){const c=String(err&&(err.code||err.message)||'');if(/timeout|network/i.test(c))return {ok:false,errors:{form:authMsg(err)}};
        return {ok:false,errors:{form:'Login or password is invalid. (If this is an old account that signs in with a real email address, type that email instead.)'}}}}}
  try{await R.within(FB.signInWithEmailAndPassword(R.auth,email,password),25000,'auth-timeout');Auth.watchdog();rememberLogin(username,email);return {ok:true,id:'pending'}}catch(err){
    /* v1.20: an account that moved to a recovery email signs in with that email (this device remembers it after once) */
    if(!username.includes('@')&&/invalid|wrong|not-found/i.test(String(err&&(err.code||err.message)||''))){let re=null;try{re=await R.getT('usernameLogin/'+username.toLowerCase()+'/re',8000)}catch(_){}
      if(re===true)return {ok:false,errors:{form:'This account signs in with its recovery email now. Type your email address instead of your username (with the same password).'}}}
    return {ok:false,errors:{form:authMsg(err)}}}
};
/* v1.20: after you sign in with a recovery email once, this device lets you use your username again */
function rememberLogin(typed,email){try{if(!/@/.test(typed)||/@itsuki\.local$/i.test(email))return;const k='ich-login-map',m=JSON.parse(localStorage.getItem(k)||'{}');
  setTimeout(()=>{try{const me=St.me&&St.me();if(me&&me.username){m[String(me.username).toLowerCase()]=String(email).toLowerCase();localStorage.setItem(k,JSON.stringify(m))}}catch(_){}},6000)}catch(_){}}
function remembered(key){try{return JSON.parse(localStorage.getItem('ich-login-map')||'{}')[key]||null}catch(_){return null}}
Auth.register=async function({username,display,password,dob}){
  username=String(username||'').trim();const e={};
  if(display&&display.length>32)e.display='Must be 32 or fewer in length';
  const eu=Auth.validateUsername(username);if(eu)e.username=eu;const ep=Auth.validatePassword(password);if(ep)e.password=ep;const ed=Auth.validateDob(dob);if(ed)e.dob=ed;
  if(Object.keys(e).length)return {ok:false,errors:e};
  try{await R.within(R.loadSdk(),20000,'sdk-timeout')}catch(err){return {ok:false,errors:{username:authMsg(err)}}}
  const FB=R.FB,key=username.toLowerCase();
  try{if(await R.getT('usernames/'+key,12000)!=null||await R.getT('usernameLogin/'+key+'/alias',12000))return {ok:false,errors:{username:'Username is unavailable. Try adding numbers, letters, underscores _, or periods.'}}}catch(err){if(err&&err.code==='db-timeout')return {ok:false,errors:{username:await dbTrouble()}}}
  let cred;R.registering={display:(display||'').trim(),dob,username};
  try{cred=await R.within(FB.createUserWithEmailAndPassword(R.auth,key+C().ALIAS_DOMAIN,password),25000,'auth-timeout')}catch(err){R.registering=null;return {ok:false,errors:{username:authMsg(err)}}}
  /* v1.10: the backend checks the network, the name and any lockdown, and hands out the signup ticket the database rules ask for.
     If the backend can't be reached the signup carries on (the rules decide, once the owner has switched tickets on). */
  if(ICH.Guard){const tk=await ICH.Guard.ticket(username);
    /* v1.11: tickets are always required (unless account 3000 switched them off in an emergency) */
    let need=true;if(!tk.ok&&(tk.offline||tk.reason==='nobackend')){try{need=(await R.get('sec/cfg/needTicket'))===true}catch(_){}}
    if(!tk.ok&&tk.reason!=='auth'&&(need||!(tk.offline||tk.reason==='nobackend'))){R.registering=null;try{await FB.deleteUser&&FB.deleteUser(cred.user)}catch(_){}
      if(tk.reason==='old')ICH.Guard.needUpdate(tk.need);return {ok:false,errors:{username:tk.offline||tk.reason==='nobackend'?'Couldn’t reach the ICH sign-up check. Some school and work networks block it. Try again in a minute, or make the account on another network (like home Wi-Fi), then log in here.':ICH.Guard.signupMessage(tk)}}}}
  try{
    /* same id claim + account plumbing as v54 (counters / idToUid / uidToId, then usernames + users + usernameLogin) */
    let id=await R.getT('uidToId/'+cred.user.uid,12000);
    for(let i=0;i<8&&id==null;i++){const n=((await R.getT('counters/userId',12000))||0)+1;try{await R.within(R.update({'counters/userId':n,['idToUid/'+n]:cred.user.uid,['uidToId/'+cred.user.uid]:n}),15000,'db-timeout');id=n}catch(e){if(e&&e.code==='db-timeout')throw e;await new Promise(r=>setTimeout(r,200+Math.random()*300))}}
    if(id==null)throw new Error('Could not reserve a user ID. Try again.');
    await R.within(R.update({['usernames/'+key]:id,['users/'+id]:{username,createdAt:Date.now(),lastNameChange:0,provider:'password'},['usernameLogin/'+key]:{alias:key}}),15000,'db-timeout');
    /* v1.16: the database stamps when the account was made (new-account limits, ICH minimum age). Best effort: it's retried at sign-in. */
    R.update({['sec/reg/'+cred.user.uid+'/at']:{'.sv':'timestamp'}}).catch(()=>{});
    R.newProfile={id:String(id)};Auth.watchdog();return {ok:true,id:String(id)};
  }catch(err){R.registering=null;try{await FB.deleteUser&&FB.deleteUser(cred.user)}catch(_){}return {ok:false,errors:{username:err&&err.code==='db-timeout'?DB_MSG:/permission/i.test(err.message)?'That username was just taken. Try another.':err.message}}}
};
/* v1.12: after a successful sign-in the account loads in the background (onAuthStateChanged). If that stalls or fails while
   the login form is still up, the button used to spin forever: the error went to the boot screen, which was already gone. */
let wdT=0;
Auth.watchdog=function(){clearTimeout(wdT);wdT=setTimeout(()=>{if(ICH.ready)return;bootFail('Still loading your account','The chat database is answering very slowly or is blocked on this network. Try again, or try another network.')},35000)};
function bootFail(title,msg){
  const loading=$('#boot');
  if(loading&&loading.isConnected){loading.innerHTML='<div class="boot-err"><h2>'+esc(title)+'</h2><p>'+esc(msg)+'</p><button class="btn primary" onclick="location.reload()">Reload</button></div>';return}
  const f=$('#authForm'),btn=f&&f.querySelector('button[type=submit]');
  if(btn){btn.classList.remove('loading');btn.disabled=false;btn.removeAttribute('aria-busy');
    const l=$('#l_auUser');if(l){l.classList.add('bad');l.dataset.err=msg}
    const c=$('#authCard');if(c){c.classList.remove('shake');void c.offsetWidth;c.classList.add('shake')}return}
  const app=$('#app');if(app&&!ICH.ready)app.innerHTML='<div id="boot"><div class="boot-err"><h2>'+esc(title)+'</h2><p>'+esc(msg)+'</p><button class="btn primary" onclick="location.reload()">Reload</button></div></div>';
  else if(ICH.toast)ICH.toast(msg,'err')}
ICH.bootFail=bootFail;
Auth.enter=async function(){/* onAuthStateChanged does the rest */};
const loginPre=()=>R._pre?{username:R._pre}:undefined;/* v1.16: Switch Accounts fills the username in */
Auth.logout=async function(){ICH.ready=false;try{ICH.MsgSearch&&ICH.MsgSearch.forget&&ICH.MsgSearch.forget()}catch(_){}R._dob=null;R._dobAsk=0;try{R.stop();await R.FB.signOut(R.auth)}catch(_){}ICH.setHash('');Auth.show('login',loginPre())};
/* ---------------- boot ---------------- */
ICH.onlineBoot=async function(){
  const loading=$('#boot');const say=t=>{const p=loading&&loading.querySelector('p');if(p)p.textContent=t};
  try{say('Connecting…');await R.loadSdk();R.connCheck()}catch(e){if(loading)loading.innerHTML='<div class="boot-err"><h2>Couldn’t connect</h2><p>'+esc(e.message)+'</p><button class="btn primary" onclick="location.reload()">Reload</button></div>';return}
  ICH.IDB.onChange(store=>{if(ICH.ready)ICH.refresh([store])});
  window.addEventListener('hashchange',()=>{if(!/^#\/(settings|serversettings)/.test(location.hash))ICH.lastMain=location.hash});
  R.FB.onAuthStateChanged(R.auth,async user=>{
    if(!user){R.stop();if(loading)loading.remove();Auth.show('login',loginPre());if(R._pre)setTimeout(()=>{R._pre=null;const p=$('#auPass');if(p)p.focus()},60);return}
    try{say('Loading your account…');
      let id=null;for(let i=0;i<20&&id==null;i++){id=await R.getT('uidToId/'+user.uid,15000);if(id==null)await new Promise(r=>setTimeout(r,250))}
      if(id==null){await R.FB.signOut(R.auth);Auth.show('login');setTimeout(()=>bootFail('Account not set up','This sign-in has no ICH account attached (the sign-up didn’t finish). Make the account again with Sign up.'),50);return}
      id=String(id);
      await R.start(id,user.uid);ICH.IDB.meta.set('me',id);ICH.IDB.meta.set('session',id);ICH.initMeta();
      await waitFor(()=>S().user(id),10000);
      if(loading)loading.remove();
      const me=S().user(id);
      if(me&&me.deleted)return suspended(me);
      {const sp=await R.within(checkSusp(id),15000,'db-timeout');if(sp)return suspended(me||{username:''},sp)}
      const dob=R.registering&&R.registering.dob;if(R.registering&&ICH.ipNote)ICH.ipNote(id,'s').catch(()=>{});R.registering=null;
      if(dob)await R.update({['ich2/private/'+id+'/dob']:fmtDob(dob)}).catch(()=>{});
      else if(!(await R.getT('ich2/private/'+id+'/dob',15000).catch(e=>{if(e&&e.code==='db-timeout')throw e;return null}))){const ok=await dobGate(id);if(!ok)return}
      /* v1.11 extra password: a 6-digit code checked by the backend after the password (the rules need it too) */
      if(ICH.Pin){let j=await ICH.Pin.call('status').catch(()=>null);
        if(!j||!j.ok){let on=false;try{on=(await R.getT('sec/pin2On/'+id,12000))===true}catch(_){}j={ok:true,on,verified:false}}
        ICH.Pin.state.on=!!j.on;ICH.Pin.state.ok=!!j.verified;
        /* v1.12.2: Security Center's emergency switch (sec/cfg/needPin false) skips the code while the backend is down */
        if(j.on&&!j.verified){let off=false;try{off=(await R.getT('sec/cfg/needPin',8000))===false}catch(_){}if(off)j.on=false}
        if(j.on&&!j.verified){if(loading&&loading.isConnected)loading.remove();const ok=await ICH.pinGate();if(!ok)return}}
      ICH.IDB.put('accounts',{id});ICH.startApp();
    }catch(e){console.error(e);bootFail('Couldn’t load your account',e&&e.code==='db-timeout'?DB_MSG:String(e&&e.message||e))}
  });
};
const waitFor=(fn,ms)=>new Promise(res=>{const t0=Date.now();(function tick(){if(fn()||Date.now()-t0>ms)return res();setTimeout(tick,60)})()});
const fmtDob=d=>d.y+'-'+String(d.m).padStart(2,'0')+'-'+String(d.d).padStart(2,'0');
/* ---------------- date of birth (asked once, for everyone) ---------------- */
function dobGate(id){return new Promise(res=>{
  const y=new Date().getFullYear(),opt=(v,t)=>'<option value="'+v+'">'+t+'</option>';
  $('#app').innerHTML='<div class="auth" id="authRoot"><main class="auth-card mode-register"><form id="dobForm" class="ac-form" novalidate><h1>One more thing</h1><p class="sub">Enter your date of birth to keep using Itsuki’s Chat Hub. Only you can see it.</p>'+
    '<div class="af"><label id="l_auDob">DATE OF BIRTH <i class="req">*</i></label><div class="dob"><div class="sel"><select id="auDobM" required><option value="" disabled selected hidden>Month</option>'+ICH.MONTHS.map((m,i)=>opt(i+1,m)).join('')+'</select></div><div class="sel"><select id="auDobD" required><option value="" disabled selected hidden>Day</option>'+Array.from({length:31},(_,i)=>opt(i+1,i+1)).join('')+'</select></div><div class="sel"><select id="auDobY" required><option value="" disabled selected hidden>Year</option>'+Array.from({length:120},(_,i)=>opt(y-3-i,y-3-i)).join('')+'</select></div></div></div>'+
    '<button class="btn primary w100 big" type="submit">Continue</button><p class="au-switch"><a href="#" id="dobOut">Log out</a></p></form></main></div>';
  document.body.classList.add('auth-ready');
  $('#dobOut').onclick=e=>{e.preventDefault();Auth.logout();res(false)};
  $('#dobForm').onsubmit=async e=>{e.preventDefault();const d={y:+$('#auDobY').value||0,m:+$('#auDobM').value||0,d:+$('#auDobD').value||0},err=Auth.validateDob(d),l=$('#l_auDob');
    if(err){l.classList.add('bad');l.dataset.err=err;if(/13/.test(err)){setTimeout(()=>Auth.logout(),2500)}return}
    try{await R.update({['ich2/private/'+id+'/dob']:fmtDob(d)});document.body.classList.remove('auth-ready');res(true)}catch(x){l.classList.add('bad');l.dataset.err='Couldn’t save. Try again.'}};
})}
ICH.dobGate=dobGate;
/* ---------------- suspensions ----------------
 * banned/<id> = true is the v54 account ban (both sites honour it, and the rules stop a suspended account writing).
 * ich2/suspensions/<id> = {at, by, reason, until} says why and until when (until 0 = permanent).
 * A timed suspension that has run out is lifted by the account itself on its next sign-in. */
async function checkSusp(id){let b=null;try{b=await R.get('banned/'+id)}catch(_){}if(b!==true)return null;
  let d=null;try{d=await R.get('ich2/suspensions/'+id)}catch(_){}d=d&&typeof d==='object'?d:{};
  const until=+d.until||0;if(until&&until<=Date.now()+(+R.skew||0)){try{await R.update({['banned/'+id]:null,['ich2/suspensions/'+id]:null});return null}catch(_){}}
  return {reason:String(d.reason||''),until,at:+d.at||0}}
function suspended(me,sp){document.body.classList.remove('ready');document.body.dataset.page='auth';sp=sp||{};
  /* v1.15.2: a timed suspension ends by itself: reload then, so signing in lifts it (and you show as online again) */
  if(sp.until){const left=sp.until-(Date.now()+(+R.skew||0));clearTimeout(R._suspT);if(left<20*864e5)R._suspT=setTimeout(()=>location.reload(),Math.max(1500,left+2500))}try{ICH.onSuspended&&ICH.onSuspended(me,sp)}catch(_){}
  const del=!sp.at&&me&&me.deleted,until=sp.until?new Date(sp.until-(+R.skew||0)):null;
  $('#app').innerHTML='<div class="auth"><main class="auth-card mode-register susp"><div class="susp-ic">'+icon('lock',40)+'</div><h1>'+(del?'Account deleted':'Account suspended')+'</h1>'+
    '<p class="sub">'+(del?'Your account <b>'+esc(me.username)+'</b> was removed by the Itsuki’s Chat Hub owners and can’t be used anymore.':'Your account <b>'+esc(me.username||'')+'</b> has been suspended by the Itsuki’s Chat Hub owners.')+'</p>'+
    (del?'':'<div class="susp-box"><div><small>Reason</small><b>'+esc(sp.reason||'No reason given')+'</b></div><div><small>'+(until?'Ends':'Length')+'</small><b>'+(until?esc(until.toLocaleString([], {dateStyle:'medium',timeStyle:'short'})):'Permanent')+'</b></div></div><p class="muted sm">While suspended you can’t chat, send friend requests or change your profile on either version of the site.'+(until?' Sign in again after it ends.':'')+'</p>')+
    '<button class="btn primary w100 big" id="suspOut">Log Out</button></main></div>';
  document.body.classList.add('auth-ready');$('#suspOut').onclick=()=>{clearInterval(R._suspPoll);Auth.logout()};
  /* v1.23.2: unsuspended while this screen is up: it lets you straight back in (it used to stay until you logged out) */
  clearInterval(R._suspPoll);if(!del){const mine=R.me;R._suspPoll=setInterval(async()=>{if(R.me!==mine||!R.me){clearInterval(R._suspPoll);return}
    try{if((await R.get('banned/'+mine))===true)return}catch(_){return}clearInterval(R._suspPoll);location.reload()},15000)}}
ICH.IDB.onChange(st=>{if(st!=='users'||!ICH.ready)return;const me=S().me();if(me&&me.deleted){ICH.ready=false;suspended(me)}});
/* get kicked to the screen the moment an owner suspends you */
setInterval(async()=>{if(!ICH.ready||!S().meId())return;const sp=await checkSusp(S().meId());if(sp&&ICH.ready){ICH.ready=false;suspended(S().me()||{},sp)}},20000);
const fmtLeft=ms=>{const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5);return d?d+'d '+h+'h':h?h+'h':Math.max(1,Math.ceil(ms/6e4))+'m'};
/* ---------------- store tweaks for the shared (v54) database ---------------- */
const St=S(),OFF=R.OFFICIAL,DK=R.dmKey;
const fail=e=>({ok:false,error:e}),okr=x=>Object.assign({ok:true},x||{});
St.dmKey=DK;
/* online = connected right now (onlineUsers, same marker the v54 site uses); then your chosen status */
St.presence=function(u){u=typeof u==='string'?St.user(u):u;if(!u)return 'offline';if(u.status==='invisible')return 'offline';if(R.online&&!R.online.has(String(u.id)))return 'offline';return u.status&&u.status!=='offline'?u.status:'online'};
/* v1.12: subscribe to everyone the page shows, cached or not. Only people missing from the cache used to be subscribed, and
   the cache survives reloads, so someone you had seen before never got their new name, bio or picture again. */
const _user=St.user;St.user=function(id){const u=_user.call(St,id);if(id&&R.ready)R.wantUser(id);return u};
const _byName=St.userByName;St.userByName=function(n){const u=_byName.call(St,n);if(u)return u;const id=R.idOf(n);if(id){R.wantUser(id);return St.user(id)}return u};
/* v1.16: switching accounts on the live site is a real sign-in. It used to change only which account the PAGE showed while
   the database still saw the account you were signed in with, so your messages failed ("Failed to send"), typing showed the
   other account, and your servers, DMs and Orbs looked gone or reset (the page was reading the other account's). Nothing was
   lost: the rules refused every write. Now: sign out, then the login form opens with that username filled in. */
St.switchAccount=function(id){id=String(id||'');if(!id||id===String(R.me))return okr();const u=St.user(id),name=u&&u.username||'';
  R._pre=name||null;(async()=>{try{await Auth.logout()}catch(_){}if(name)ICH.toast('Log in as @'+name+' to switch to that account.')})();
  return okr({relogin:true})};
/* ...and if the page and the sign-in ever disagree about who you are, the sign-in wins */
setInterval(()=>{if(!ICH.ready||!R.ready||!R.me)return;const me=String(S().meId()||'');if(me&&me!==String(R.me)){console.warn('[account] page showed',me,'but signed in as',R.me);
  ICH.IDB.meta.set('me',String(R.me));ICH.IDB.meta.set('session',String(R.me));ICH.applyAppearance&&ICH.applyAppearance();ICH.refresh&&ICH.refresh(['*'])}},2000);
St.suspendAccount=async function(target,{reason,ms}={}){if(!St.isOwner(St.meId()))throw new Error('Only the site owner can suspend accounts.');if(St.isOwner(target))throw new Error('Owners can’t be suspended.');
  const t=Math.round(Date.now()+(+R.skew||0)),rec={at:t,by:Number(St.meId())||St.meId(),reason:String(reason||'').slice(0,300),until:ms?t+ms:0};
  await R.update({['banned/'+target]:true,['ich2/suspensions/'+target]:rec});try{ICH.Guard&&ICH.Guard.ipBlock(target,'suspend')}catch(_){}return rec};
St.unsuspendAccount=async function(target){if(!St.isOwner(St.meId()))throw new Error('Only the site owner can do that.');await R.update({['banned/'+target]:null,['ich2/suspensions/'+target]:null});try{ICH.Guard&&ICH.Guard.ipUnblock(target)}catch(_){}};
St.suspensionOf=async function(target){const b=await R.get('banned/'+target).catch(()=>null);if(b!==true)return null;const d=await R.get('ich2/suspensions/'+target).catch(()=>null);return Object.assign({reason:'',until:0,at:0},d||{})};
/* ---------- the site owner (account 3000): Nitro, every item and unlimited Orbs, hardcoded (the rules agree) ---------- */
const SUPER=String(ICH.SUPER_ID||'3000'),isSuper=id=>String(id)===SUPER;
{const E=ICH.Entitlements,_row=E.row.bind(E);E.row=id=>isSuper(id)?{id:SUPER,tier:'nitro',since:(St.user(SUPER)||{}).memberSince||0,source:'site owner'}:_row(id);}
{const _owns=St.owns;St.owns=id=>isSuper(St.meId())||_owns.call(St,id);}
ICH.isSuper=isSuper;
St.isOfficial=sid=>sid===OFF;
/* official server: a ban keeps you in the server, you just can't chat; no kick, no IP ban there */
const _ban=St.banMember;St.banMember=function(sid,target,o){if(sid!==OFF)return _ban.call(St,sid,target,o);
  if(!St.can(OFF,St.meId(),'ban'))return fail('Only ICH staff can ban here.');if(St.isOwner(target))return fail('Owners can’t be banned.');if(target===St.meId())return fail('You can’t ban yourself.');
  ICH.IDB.put('bans',{id:OFF+':'+target,serverId:OFF,userId:target,by:St.meId(),reason:(o&&o.reason)||'',at:Date.now(),until:null});return okr()};
const _kick=St.kickMember;St.kickMember=function(sid,t){if(sid===OFF)return fail('Nobody can be kicked from the official server. Ban them from chatting instead.');return _kick.call(St,sid,t)};
const _leave=St.leaveServer;St.leaveServer=function(sid){if(sid===OFF)return fail('You can’t leave the official server.');return _leave.call(St,sid)};
St.bannedScreen=(sid,u)=>sid!==OFF&&St.isBanned(sid,u);
St.ownerDeleteAccount=function(actor,target){if(!St.isOwner(actor))return fail('Only the site owner can delete accounts.');const t=St.user(target);if(!t)return fail('No such account.');
  if(St.isOwner(target))return fail('Owners can’t be deleted here.');ICH.IDB.put('users',Object.assign({},t,{deleted:true}));try{ICH.Guard&&ICH.Guard.ipBlock(target,'delete')}catch(_){}return okr()};
/* servers: created and joined in the same stages v54 uses (its rules need them in this order) */
const LEGACY_EVERYONE={view:true,send:true,files:true,react:true,history:true,changeNick:true,invite:true,voiceJoin:true,voiceSpeak:true};
const chanKey=(sid,cid)=>'c'+String(sid).replace(/[^A-Za-z0-9]/g,'').slice(-12)+'_'+String(cid).replace(/[^A-Za-z0-9]/g,'').slice(0,10)+'_'+Math.random().toString(36).slice(2,6);
const bad=(e,msg)=>{console.warn(e);ICH.toast(msg||((e&&/permission/i.test(e.message))?'The database refused that.':'Something went wrong. Try again.'),'err')};
St.createServer=function({name,icon,template}){name=String(name||'').trim().slice(0,40);if(name.length<2)return fail('Server names need at least 2 characters.');
  const me=St.meId(),sid=R.pushId(),now=Math.round(Date.now()+R.skew),gen=chanKey(sid,'general'),genv=chanKey(sid,'voice');
  /* v1.20: the template you pick (Gaming, Study Group, School Club, Artists & Creators) is used online too. Before, every
     new server got only #general and one voice channel, whatever you picked. */
  const T=template&&template!=='scratch'&&St.TEMPLATES&&St.TEMPLATES[template];
  const tpl=T?(()=>{const cats={},chans={},keys=[],used=new Set();let first=null;T.cats.forEach(([cat,list],ci)=>{const cid='c'+ci;cats[cid]={name:String(cat).slice(0,40),pos:ci};
      list.forEach(([n,ty],i)=>{let c=String(n).toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,20)||('ch'+i);while(used.has(c))c=c.slice(0,17)+'-'+i;used.add(c);
        const key=chanKey(sid,c),type=ty==='voice'?'voice':ty==='announce'?'announce':'text';chans[c]={name:String(n).slice(0,40),key,cat:cid,type,pos:i,topic:''};keys.push(key);if(!first&&type!=='voice')first=key})});return {cats,chans,keys,first}})():null;
  const ic=icon&&icon.text?String(icon.text).slice(0,8):name.split(/\s+/).filter(Boolean).slice(0,3).map(w=>ICH.first(w)).join('').toUpperCase();
  (async()=>{try{
    await R.update({['servers/'+sid]:{name,icon:ic,ownerId:+me,createdAt:now}});
    await R.update({['serverMembers/'+sid+'/'+me]:{at:now,roles:{}},['userServers/'+me+'/'+sid]:true});
    if(tpl){const up={['serverRoles/'+sid+'/everyone']:{name:'@everyone',color:'',pos:0,perms:LEGACY_EVERYONE,hoist:false,mentionable:false}};
      Object.entries(tpl.cats).forEach(([k,v])=>up['serverCats/'+sid+'/'+k]=v);Object.entries(tpl.chans).forEach(([k,v])=>{up['serverChannels/'+sid+'/'+k]=v;up['channelServer/'+v.key]=sid});
      await R.update(up);const rm={};tpl.keys.forEach(k=>rm['roomMembers/'+k+'/'+me]=true);await R.update(rm)}
    else{await R.update({['serverCats/'+sid+'/text']:{name:'Text Channels',pos:0},['serverCats/'+sid+'/voice']:{name:'Voice Channels',pos:1},
      ['serverChannels/'+sid+'/general']:{name:'general',key:gen,cat:'text',type:'text',pos:0,topic:''},['serverChannels/'+sid+'/voice']:{name:'General',key:genv,cat:'voice',type:'voice',pos:0,topic:''},
      ['serverRoles/'+sid+'/everyone']:{name:'@everyone',color:'',pos:0,perms:LEGACY_EVERYONE,hoist:false,mentionable:false},['channelServer/'+gen]:sid,['channelServer/'+genv]:sid});
    await R.update({['roomMembers/'+gen+'/'+me]:true,['roomMembers/'+genv+'/'+me]:true})}
    const go1=tpl&&tpl.first||gen;
    setTimeout(()=>{R.syncPerms(sid,[me]);if(ICH.route&&ICH.route.page==='server'&&ICH.route.a===sid)ICH.go('server/'+sid+'/'+go1)},600);
  }catch(e){bad(e,'The database refused to create that server.');R.update({['servers/'+sid]:null,['serverMembers/'+sid]:null,['userServers/'+me+'/'+sid]:null,['serverCats/'+sid]:null,['serverChannels/'+sid]:null,['serverRoles/'+sid]:null}).catch(()=>{})}})();
  St.track&&St.track('serverCreate');return okr({server:{id:sid,name,ownerId:me,icon:{text:ic}},firstChannel:tpl&&tpl.first||gen})};
St.deleteServer=function(sid){const s=St.server(sid),me=St.meId();if(!s||s.ownerId!==me)return fail('Only the server owner can delete a server.');
  const p={['servers/'+sid]:null,['serverMembers/'+sid]:null,['serverChannels/'+sid]:null,['serverCats/'+sid]:null,['serverRoles/'+sid]:null,['serverBans/'+sid]:null,['serverMutes/'+sid]:null,['invites/'+sid]:null,['serverDiscovery/'+sid]:null,['userServers/'+me+'/'+sid]:null};
  St.channels(sid).forEach(c=>{if(c.type!=='category')p['channelServer/'+c.id]=null});
  /* v1.21.4: its tag is free for other servers, and your own boosts on it come back (other boosters' pages free theirs: ICH.Stags.heal) */
  if(s.tag&&/^[A-Za-z0-9]{2,4}$/.test(s.tag))R.get('stagOwn/'+String(s.tag).toUpperCase()).then(v=>{if(v===sid)R.update({['stagOwn/'+String(s.tag).toUpperCase()]:null}).catch(()=>{})}).catch(()=>{});
  const mine=R.myBoosts?R.myBoosts():{};Object.entries(mine).forEach(([slot,x])=>{if(x===sid){p['ich2/boostSlots/'+me+'/'+slot]=null;p['ich2/boosts/'+sid+'/'+me+'_'+slot]=null}});
  R.update(p).catch(e=>bad(e));R.unwatchServer(sid);return okr()};
async function joinStage(sid,extra){const me=St.meId();if(await R.isIpBanned(sid))throw Object.assign(new Error('ipban'),{ipban:true});
  const chans=await R.get('serverChannels/'+sid).catch(()=>null)||{};
  await R.update(Object.assign({['serverMembers/'+sid+'/'+me]:Object.assign({at:Math.round(Date.now()+R.skew),roles:{}},extra&&extra.via?{via:extra.via}:{}),['userServers/'+me+'/'+sid]:true},extra&&extra.patch||{}));
  const acc={};Object.values(chans).forEach(c=>{if(c&&c.key)acc['roomMembers/'+c.key+'/'+me]=true});if(Object.keys(acc).length)await R.update(acc).catch(()=>{});
  const first=Object.values(chans).filter(c=>c&&c.type!=='voice').sort((a,b)=>(a.pos||0)-(b.pos||0))[0];return first&&first.key}
const banMsg=sid=>{const s=St.server(sid);ICH.modal.open({title:'You’re banned',cls:'sm',html:'<p>You can’t join <b>'+esc(s?s.name:'this server')+'</b>: you or an account on your network is banned from it. You’ll be able to join once that account is unbanned.</p>',footer:'<button class="btn primary" data-close>Okay</button>'})};
St.joinPublic=function(sid){const me=St.meId();if(St.isMember(sid,me))return okr({server:St.server(sid)});
  joinStage(sid).then(k=>{ICH.toast('Joined '+((St.server(sid)||{}).name||'the server'),'ok');setTimeout(()=>ICH.go('server/'+sid+(k?'/'+k:'')),500)}).catch(e=>e.ipban?banMsg(sid):bad(e,'Couldn’t join: you may be banned from that server.'));
  return okr({server:St.server(sid),pending:true})};
/* v1.20.3: join from a server tag (public servers with a tag; the rules refuse private ones) */
St.joinTag=function(sid,name){const me=St.meId();if(St.isMember(sid,me)){ICH.go('server/'+sid);return okr({})}
  joinStage(sid).then(k=>{ICH.toast('Joined '+(name||(St.server(sid)||{}).name||'the server'),'ok');setTimeout(()=>ICH.go('server/'+sid+(k?'/'+k:'')),500)}).catch(e=>e.ipban?banMsg(sid):bad(e,'Couldn’t join: it may be private now, or you’re banned from it.'));return okr({pending:true})};
/* invites are LINKS only: SITE_URL#/invite/<code> (v54 inviteCodes + invites/<server>/<code>) */
St.inviteLink=code=>C().SITE_URL.replace(/\/?$/,'/')+'#/invite/'+code;
const codeOf=raw=>{const m=/\/invite\/([A-Za-z0-9_-]+)/.exec(String(raw||''));return m&&m[1]};
St.createInvite=(function(orig){return function(sid,o){if(sid===OFF)return fail('The official server doesn’t need invites: everyone is already in it.');const r=orig.call(St,sid,o);if(r.ok)r.link=St.inviteLink(r.invite.code);return r}})(St.createInvite);
const _prev=St.previewInvite;St.previewInvite=function(raw){const c=codeOf(raw);if(!c)return {state:'invalid',linkOnly:true};return _prev.call(St,c)};
St.joinByInvite=function(raw){const c=codeOf(raw);if(!c)return fail('Paste the full invite link.');const p=_prev.call(St,c);if(p.state!=='ok')return Object.assign(fail('Cannot join: '+p.state),{state:p.state});
  const sid=p.server.id,inv=p.invite;
  joinStage(sid,{via:c,patch:{['invites/'+sid+'/'+c+'/uses']:(inv.uses||0)+1}}).then(k=>{ICH.toast('Joined '+p.server.name,'ok');setTimeout(()=>ICH.go('server/'+sid+(k?'/'+k:'')),500)}).catch(e=>e.ipban?banMsg(sid):bad(e,'That invite didn’t work (used up, expired or you’re banned).'));
  return okr({server:p.server,pending:true})};
/* other people's privacy lives on their public profile */
const _prefOf=St.prefOf;St.prefOf=function(u,k,d){if(u!==St.meId()&&/^privacy\./.test(k)){const x=St.user(u);const v=x&&x.privacy&&x.privacy[k.slice(8)];return v||d}return _prefOf.call(St,u,k,d)};
const _msgs=St.messages;St.messages=function(ch){const d=ICH.IDB.get('dms',ch);if(d&&d.request&&!(St.isMsgRequest&&St.isMsgRequest(d))){/* v1.14.6: a pending message request is only accepted with Accept */ICH.IDB.put('dms',Object.assign({},d,{request:null}))}R.watch(ch);return _msgs.call(St,ch)};
/* DMs the rules would refuse (blocked / privacy) stay local so the failure looks like Discord's */
const _open=St.openDm;St.openDm=function(other){const me=St.meId(),id=DK(me,other),r=St.canDm(me,other);
  if(!ICH.IDB.get('dms',id)&&r.undeliverable){const dm={id,type:'dm',members:[me,other].sort((a,b)=>a-b),lastAt:Date.now(),hidden:{},created:Date.now(),local:true};ICH.IDB.put('dms',dm);return {ok:true,dm}}
  return _open.call(St,other)};
const ICH_KEYS_RE=/(^| )messages\/(global|announcements|staffann|shitpost|chill|winter|spam|gamenight|music|art|memes|ytvids|anime|polls|staffpolls|promote|suggestions|reports|vip|mvp)\//;
R.onDenied=function(patch){const keys=Object.keys(patch).join(' ');
  if(/(^| )messages\//.test(keys)){if(/(^| )messages\/(global|announcements|staffann|shitpost|vip|mvp)\//.test(keys)&&St.isBanned(OFF,St.meId()))return ICH.toast('You’re banned from chatting in Itsuki’s Chat Hub.','err');const G=ICH.Guard;
    if(G&&G.blocked&&G.blocked.until>Date.now()+G.skew&&/(^| )messages\/(global|announcements|staffann|shitpost|vip|mvp)\//.test(keys))return ICH.toast('Your network can’t chat in Itsuki’s Chat Hub for '+G.minLeft()+' more minutes because of a ban or suspension on this network. DMs and other servers still work.','err');
    let txt='';Object.values(patch).forEach(v=>{if(v&&typeof v==='object'&&typeof v.text==='string')txt=v.text});
    if(txt&&ICH.Vus&&ICH.Vus.text(txt))return ICH.toast(ICH.Vus.MSG,'err');
    if(txt&&ICH.Filter&&ICH.Filter.badText(txt))return ICH.toast('Public chat doesn’t allow addresses, phone numbers or IP addresses.','err');
    if(txt&&ICH.Filter&&ICH.Filter.hasLink(txt))return ICH.toast('Brand-new accounts can’t post links or files for the first few minutes. Hang out a bit first.','err');
    if(G&&G.cfg&&G.cfg.needSession===true&&!G.off()&&!(G.fresh&&G.fresh())&&ICH_KEYS_RE.test(keys))return ICH.toast(G.why==='network'?'Message not sent: your network is blocking Itsuki’s Chat Hub’s server, and ICH chat needs it. DMs and other servers may still work.':'Message not sent: Itsuki’s Chat Hub’s server isn’t answering, and ICH chat needs it. Try again in a few minutes.','err');
    return ICH.toast('Your message could not be sent. You may be muted, sending too fast, or the site needs an update.','err')}
  if(/friendRequests\//.test(keys))return ICH.toast(St.NOT_FOUND,'err');
  if(/(^| )(users|ich2\/users|avatars)\//.test(keys)){if(/\/stag[TEC]?( |$)/.test(keys)&&ICH.STag){ICH.STag.diagnose(patch);return}const NAMES={b:'banner',a:'avatar',description:'about me',customStatus:'status',displayName:'display name',pronouns:'pronouns',nameFont:'name font',nameEffect:'name effect',nameColors:'name colours',themeColors:'profile theme',deco:'decoration',effect:'profile effect',nameplate:'nameplate',frame:'frame',statusEmoji:'status emoji'};
    const what=[...new Set(Object.keys(patch).map(k=>NAMES[k.split('/').pop()]||k.split('/').pop()))].join(', ');return ICH.toast('Couldn’t save: '+what+'. The database refused it — make sure the latest rules are published.','err')}
  ICH.toast('You don’t have permission to do that.','err')};
/* the demo-only bits */

if(ICH.Chat)ICH.Chat.simReply=()=>{};/* no demo bot replies on the real site */
/* buying = DM Suki (one-time payments are handled outside the app; Suki then grants it in Owner Tools) */
St.seller=()=>St.users().find(u=>(u.username||'').toLowerCase()===C().SELLER_USERNAME)||St.users().find(u=>St.isOwner(u.id)&&u.id!==St.meId());
ICH.dmSeller=function(what){const s=St.seller();if(!s)return ICH.toast('Couldn\u2019t find Suki\u2019s account. Try again in a moment.','err');
  if(s.id===St.meId())return ICH.toast('That\u2019s you. Grant it from Owner Tools.');
  const r=St.openDm(s.id);if(!r.ok)return ICH.toast(r.error||'Couldn\u2019t open the DM','err');ICH.go('dm/'+r.dm.id);
  if(what)setTimeout(()=>{const t=document.getElementById('composer');if(t&&(!t.value||/^Hi! I\u2019d like to buy [^\n]*$/.test(t.value))){t.value='Hi! I\u2019d like to buy '+what+'.';t.dispatchEvent(new Event('input'));t.focus()}},300)};
ICH.noPayments=function(what){const s=St.seller(),name=s?St.displayName(s.id):'Suki';
  ICH.modal.open({cls:'sm pay-modal',raw:true,html:'<div class="fp-body"><div class="fp-ic">'+icon('nitro',44)+'</div><h2>Buy from '+esc(name)+'</h2><p>'+esc(what||'This')+' is a <b>one-time payment</b>. DM <b>'+esc(name)+'</b> to pay; once it\u2019s paid it\u2019s added to your account.</p></div><div class="modal-foot"><button class="btn ghost" data-close>Not now</button><button class="btn primary" data-dmseller>Message '+esc(name)+'</button></div>',
    mount:(el,close)=>{el.querySelector('[data-dmseller]').onclick=()=>{close();ICH.dmSeller(what)}}})};
St.purchase=(it)=>{ICH.noPayments(it&&it.name?'"'+it.name+'"':'this item');return {ok:false,silent:true}};
St.addOrbs=()=>{};
/* ---------------- Settings > My Account (real account info) ---------------- */
const SP=ICH.settingsSections;
if(SP){SP.account=function(){const me=St.me(),dob=R._dob,age=dob?Math.floor((Date.now()-new Date(dob+'T00:00:00').getTime())/31557600000):null;
  const offBan=St.ban&&St.ban(OFFICIAL(),me.id);
  const r=(l,v,b)=>'<div class="acc-row"><b>'+l+'</b><span class="v">'+v+'</span>'+(b||'')+'</div>';
  return '<h2>Account</h2>'+
   '<h3>Account Info</h3><div class="acc-sec">'+r('Username',esc(me.username),'<button class="btn secondary sm" data-act="editUsername">Edit</button>')+r('Display Name',esc(me.display||me.username),'<button class="btn secondary sm" data-act="editProfile">Edit</button>')+r('User ID','<code>'+esc(me.id)+'</code>')+r('Member Since',esc(new Date(me.memberSince||Date.now()).toLocaleDateString()))+'</div>'+
   '<h3>Password &amp; Security</h3><div class="acc-sec">'+r('Password','\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022'+(realEmail()?' <small class="muted">changes are confirmed by email</small>':''),'<button class="btn secondary sm" data-act="changePw">Edit</button>')+r('Recovery Email',realEmail()?esc(maskEmail(realEmail())):'<span class="muted">None. Add one so you can reset a forgotten password.</span>','<button class="btn '+(realEmail()?'secondary':'primary')+' sm" data-act="recoveryEmail">'+(realEmail()?'Change':'Add')+'</button>')+r('Log Out','Sign out on this device','<button class="btn danger sm" data-act="logout">Log Out</button>')+'</div>'+
   '<h3>Account Status</h3><div class="acc-sec"><div class="acc-stat"><span class="si">'+icon('user',22)+'</span><div><b>Age Group</b><small>'+(age==null?'Loading\u2026':age>=18?'You\u2019re in the adult age group (18+).':'You\u2019re in the teen age group (13\u201317).')+'</small></div><span class="v">'+(age==null?'':age>=18?'Adult':'Teen')+'</span></div>'+
   '<div class="acc-stat"><span class="si">'+icon('shield',22)+'</span><div><b>Account Standing</b><small>'+(offBan?'You can\u2019t chat in the Itsuki\u2019s Chat Hub server right now'+(offBan.reason?' ('+esc(offBan.reason)+')':'')+'.':'You\u2019re in good standing. Thanks for following the rules.')+'</small></div><span class="v">'+(offBan?'Limited':'All good')+'</span></div></div>'+
   '<h3>Account Removal</h3><div class="acc-sec"><p class="muted">Only the site owner can delete accounts. Server staff can mute, kick and ban only inside their own server.</p></div>'};}
ICH.IDB.onChange(()=>{if(!R._dob&&!R._dobAsk&&ICH.ready&&St.meId()){R._dobAsk=1;R.get('ich2/private/'+St.meId()+'/dob').then(v=>{if(v&&!R._dob){R._dob=v;if(ICH.route&&ICH.route.page==='settings')ICH.render()}}).catch(()=>{})}});
A.logout=()=>Auth.logout();
/* ---------------- v1.20 recovery email, forgot password, email-confirmed password changes ----------------
   Accounts made with a username sign in with a made-up address (<name>@itsuki.local), so there was nowhere to send a reset
   link. Now you can add a real email (Settings > Account > Recovery Email): Firebase emails you a link to confirm it, and from
   then on "Forgot your password?" can email you a reset link, and changing your password is confirmed by email too. The
   emails come from Firebase itself (noreply@itsuki-chat.firebaseapp.com) and their links open Firebase's own page, so they
   work whatever address the site is opened from. */
const realEmail=()=>{const u=R.auth&&R.auth.currentUser,e=(u&&u.email)||'';return /@itsuki\.local$/i.test(e)?'':e};
const maskEmail=e=>{const [a,d]=String(e||'').split('@');if(!d)return '';return (a.length<=2?a.slice(0,1)+'*':a.slice(0,2)+'•••')+'@'+d};
const fbErr=x=>{const c=String(x&&(x.code||x.message)||'');return /wrong-password|invalid-credential/.test(c)?'Your password is wrong.':/invalid-email/.test(c)?'That email address doesn’t look right.':/email-already-in-use/.test(c)?'That email is already used by another account.':/too-many-requests/.test(c)?'Too many tries. Wait a few minutes.':/requires-recent-login/.test(c)?'Sign out and in again, then try once more.':/operation-not-allowed/.test(c)?'Email changes are switched off in the Firebase console (Authentication > Settings > User actions).':authMsg(x)};
function confirmPw(text){return new Promise(res=>{let done=false;ICH.modal.open({title:'Confirm it’s you',cls:'sm',html:'<p class="muted">'+esc(text)+'</p><label class="lbl">Password</label><input class="input" type="password" id="cfPw" autocomplete="current-password"><p class="err-t" id="cfErr"></p>',
  footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-cfok>Confirm</button>',onClose:()=>{if(!done)res(false)},
  mount:(el,close)=>{const b=el.querySelector('[data-cfok]'),go=async()=>{const pw=$('#cfPw',el).value;if(!pw)return;b.disabled=true;
      try{const FB=R.FB,u=R.auth.currentUser;await FB.reauthenticateWithCredential(u,FB.EmailAuthProvider.credential(u.email,pw));done=true;close();res(true)}catch(x){b.disabled=false;$('#cfErr',el).textContent=fbErr(x)}};
    b.onclick=go;$('#cfPw',el).onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};setTimeout(()=>$('#cfPw',el).focus(),50)}})})}
A.recoveryEmail=()=>{const cur=realEmail();ICH.modal.open({title:cur?'Change recovery email':'Add a recovery email',cls:'sm',
  html:'<p class="muted">'+(cur?'Your recovery email is <b>'+esc(maskEmail(cur))+'</b>. ':'')+'We’ll email you a link to confirm it. Once you click it you can reset a forgotten password by email, and password changes are confirmed by email. You then sign in with your email (this device remembers your username after once).</p>'+
    '<label class="lbl">Email</label><input class="input" type="email" id="reMail" autocomplete="email" maxlength="254"><label class="lbl">Your password</label><input class="input" type="password" id="rePw" autocomplete="current-password"><p class="err-t" id="reErr"></p>',
  footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-reok>Send link</button>',
  mount:(el,close)=>{const b=el.querySelector('[data-reok]');b.onclick=async()=>{const m=$('#reMail',el).value.trim(),pw=$('#rePw',el).value,er=$('#reErr',el);
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m))return er.textContent='Type a real email address.';if(/@itsuki\.local$/i.test(m))return er.textContent='Use a real email address.';if(!pw)return er.textContent='Type your password.';
    b.disabled=true;er.textContent='';
    try{const FB=R.FB,u=R.auth.currentUser;await FB.reauthenticateWithCredential(u,FB.EmailAuthProvider.credential(u.email,pw));
      if(!FB.verifyBeforeUpdateEmail)throw new Error('This browser’s Firebase can’t do that.');await FB.verifyBeforeUpdateEmail(u,m);
      const me=St.me();if(me&&me.username)R.update({['usernameLogin/'+String(me.username).toLowerCase()+'/re']:true}).catch(()=>{});
      close();ICH.modal.open({title:'Check your email',cls:'sm',html:'<p>We sent a link to <b>'+esc(m)+'</b> (from noreply@itsuki-chat.firebaseapp.com, check spam too). Click it to confirm.</p><p class="muted">After that you’ll be signed out everywhere. Sign in with <b>'+esc(m)+'</b> and your same password.</p>',footer:'<button class="btn primary" data-close>OK</button>'})}
    catch(x){b.disabled=false;er.textContent=fbErr(x)}}}})};
A.changePw=()=>{const em=realEmail();if(em)return ICH.modal.open({title:'Change your password',cls:'sm',html:'<p>To keep your account safe, password changes are confirmed by email. We’ll send a link to <b>'+esc(maskEmail(em))+'</b>; click it and choose your new password there.</p><p class="muted">The email comes from noreply@itsuki-chat.firebaseapp.com. Nothing changes until you use the link.</p><p class="err-t" id="cpErr"></p>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-cpok>Email me the link</button>',
    mount:(el,close)=>{const b=el.querySelector('[data-cpok]');b.onclick=async()=>{b.disabled=true;try{await R.FB.sendPasswordResetEmail(R.auth,em);close();ICH.toast('Link sent to '+maskEmail(em)+'. Check your inbox (and spam).','ok')}catch(x){b.disabled=false;$('#cpErr',el).textContent=fbErr(x)}}}});
  return changePwOld()};
const changePwOld=()=>{ICH.modal.open({title:'Update your password',cls:'sm',html:'<p class="muted">Enter your current password and a new password.</p><label class="lbl">Current password</label><input class="input" type="password" id="pwOld" autocomplete="current-password"><label class="lbl">New password</label><input class="input" type="password" id="pwNew" autocomplete="new-password"><label class="lbl">Confirm new password</label><input class="input" type="password" id="pwNew2" autocomplete="new-password"><p class="err-t" id="pwErr"></p>',
  footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-pwok>Done</button>',mount:(el,close)=>{el.querySelector('[data-pwok]').onclick=async()=>{const o=$('#pwOld',el).value,n=$('#pwNew',el).value,n2=$('#pwNew2',el).value,er=$('#pwErr',el);
    const e=Auth.validatePassword(n);if(e)return er.textContent='New password: '+e;if(n!==n2)return er.textContent='Passwords don\u2019t match.';
    try{const FB=R.FB,u=R.auth.currentUser;await FB.reauthenticateWithCredential(u,FB.EmailAuthProvider.credential(u.email,o));await FB.updatePassword(u,n);close();ICH.toast('Password updated','ok')}catch(x){er.textContent=/wrong-password|invalid-credential/.test(x.code||x.message)?'Current password is wrong.':authMsg(x)}}}})};
ICH.actions.forgotPw=()=>ICH.modal.open({title:'Reset your password',cls:'sm fp-modal',
  html:'<p class="muted">Type the <b>recovery email</b> on your account and we’ll email you a link to choose a new password. (Accounts get a recovery email in Settings > Account.)</p><label class="lbl">Email or username</label><input class="input" id="fpMail" autocomplete="email" maxlength="254" value="'+esc((($('#auUser')||{}).value)||'')+'"><p class="err-t" id="fpErr"></p><p class="ok-t" id="fpOk"></p>',
  footer:'<button class="btn ghost" data-close>Close</button><button class="btn primary" data-fpok>Send reset link</button>',
  mount:(el)=>{const b=el.querySelector('[data-fpok]'),er=$('#fpErr',el),okT=$('#fpOk',el);b.onclick=async()=>{const v=$('#fpMail',el).value.trim();er.textContent='';okT.textContent='';if(!v)return er.textContent='Type your recovery email.';
    if(!v.includes('@')){let re=null,there=null;try{await R.within(R.loadSdk(),20000,'sdk-timeout');re=await R.getT('usernameLogin/'+v.toLowerCase()+'/re',8000);there=await R.getT('usernames/'+v.toLowerCase(),8000)}catch(_){}
      if(there==null)return er.textContent='There’s no account called '+v+'.';
      if(re===true)return er.textContent='That account has a recovery email. Type the email (not the username) to get the link.';
      return er.textContent='That account has no recovery email, so there’s nowhere to send a reset link. If you get back in, add one in Settings > Account. Otherwise you’ll need a new account.'}
    if(/@itsuki\.local$/i.test(v))return er.textContent='Type a real email address.';
    b.disabled=true;try{await R.within(R.loadSdk(),20000,'sdk-timeout');await R.FB.sendPasswordResetEmail(R.auth,v);okT.textContent='If an account uses '+v+', a reset link is on its way (from noreply@itsuki-chat.firebaseapp.com). Check spam too.'}catch(x){const c=String(x&&(x.code||x.message)||'');if(/user-not-found/.test(c))okT.textContent='If an account uses '+v+', a reset link is on its way. Check spam too.';else er.textContent=fbErr(x)}finally{b.disabled=false}}}});
/* ---------------- friends with people who haven't opened the new site yet ---------------- */
const _sendReq=A.sendReq;
A.sendReq=async function(){const el=$('#addName'),v=el&&el.value.trim().replace(/^@/,'');if(v&&!St.userByName(v)){el.disabled=true;await R.findLegacyName(v);el.disabled=false}return _sendReq.apply(this,arguments)};
/* ---------------- Owner Tools (v1.9): look someone up, then every action for them in one card ---------------- */
const ui=ICH.ui;
const OT={uid:null,susp:undefined,lists:null,loading:false,q:''};
const SUSP_LEN=[['1 day',864e5],['3 days',3*864e5],['7 days',6048e5],['30 days',2592e6],['Permanent',0]];
const isStaff=(id,r)=>{const m=St.member(OFF,id);return !!(m&&m.roles&&m.roles.includes(r))};
async function loadLists(){if(OT.loading)return;OT.loading=true;try{const [b,sp,ib,mu]=await Promise.all(['banned','ich2/suspensions','ich2/bans/ich','muted'].map(p=>R.get(p).catch(()=>null)));
  const now=Date.now()+(+R.skew||0);const ids=new Set();
  const susp=Object.keys(b||{}).filter(k=>b[k]===true).map(id=>{ids.add(id);return Object.assign({id,reason:'',until:0,at:0},(sp||{})[id]||{})});
  const bans=Object.entries(ib||{}).map(([id,x])=>{ids.add(id);return Object.assign({id},x)});
  const mutes=Object.entries(mu||{}).filter(([,u])=>+u>now).map(([id,u])=>{ids.add(id);return {id,until:+u}});
  ids.forEach(id=>R.wantUser(id));OT.lists={susp,bans,mutes}}finally{OT.loading=false;if(ICH.route&&ICH.route.page==='settings')ICH.render()}}
const who=id=>{const u=St.user(id);return u?'<span class="ot-who">'+ui.avatar(u,24,{deco:false})+'<b>'+esc(St.displayName(id))+'</b><small>@'+esc(u.username||id)+'</small></span>':'<span class="ot-who"><b>#'+esc(id)+'</b></span>'};
const left=ms=>{const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.ceil(ms%36e5/6e4);return d?d+'d '+h+'h':h?h+'h '+m+'m':m+'m'};
/* v1.20.3 (3000 only): where the account was made from, for legal requests */
const ipDate=t=>t?new Date(t).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):'';
function ipHtml(v){if(!v)return 'No IP on record yet (it’s saved the next time they sign in, unless their network blocks the lookup).';
  const row=(l,ip,at)=>ip?'<span class="ot-ipr"><b>'+l+'</b> <code>'+esc(ip)+'</code>'+(at?' <small>'+esc(ipDate(at))+'</small>':'')+' <button class="lnk" data-act="otCopyIp" data-ip="'+esc(ip)+'">Copy</button></span>':'';
  return row('Made from',v.s,v.sa)+(v.s?'':row('First seen',v.f,v.fa))+row('Latest',v.l,v.la)}
A.otCopyIp=el=>ICH.copy(el.dataset.ip).then(()=>ICH.toast('Copied','ok'));
async function loadIp(id){if(St.meId()!==String(ICH.SUPER_ID)||!ICH.Guardian||!ICH.Guardian.ipOf)return;const v=await ICH.Guardian.ipOf(id);OT.ip={id,v};const el=$('#otIp');if(el&&el.dataset.id===id)el.querySelector('span').innerHTML=ipHtml(v)}
function userCard(id){if(St.meId()===String(ICH.SUPER_ID)&&(!OT.ip||OT.ip.id!==id)&&OT.ipLoading!==id){OT.ipLoading=id;setTimeout(()=>loadIp(id).finally(()=>{OT.ipLoading=null}),0)}const u=St.user(id);if(!u)return '<div class="ot-card muted">Loading that account…</div>';
  const now=Date.now(),own=St.isOwner(id),adm=isStaff(id,'ich_admin'),mod=isStaff(id,'ich_mod'),tier=ICH.Entitlements.tier(id),ban=St.isBanned(OFF,id),mute=St.isMuted(OFF,id),sp=OT.susp;
  const mrow=ICH.IDB.get('mutes',OFF+':'+id);
  const chip=(c,t)=>'<span class="ot-chip '+c+'">'+t+'</span>';
  const items=(ICH.Shop&&ICH.Shop.items||[]).filter(i=>i.type!=='bundle');
  return '<div class="ot-card"><div class="ot-uh">'+ui.avatar(u,64,{status:true})+'<div class="ot-un"><b>'+esc(St.displayName(id))+'</b><small>@'+esc(u.username||'')+' · ID '+esc(id)+'</small><div class="ot-chips">'+
      (own?chip('own','Owner'):'')+(adm?chip('adm','Admin'):'')+(mod?chip('mod','Mod'):'')+(tier==='nitro'?chip('nit','Nitro'):tier==='basic'?chip('nit','Nitro Basic'):'')+
      (sp?chip('bad','Suspended'+(sp.until?' · '+left(sp.until-now)+' left':' · permanent')):'')+(ban?chip('bad','Banned from ICH chat'):'')+(mute?chip('warn','Timed out'+(mrow&&mrow.until?' · '+left(mrow.until-now)+' left':'')):'')+(u.deleted?chip('bad','Deleted'):'')+'</div></div>'+
      '<button class="ibtn" data-act="otClose" aria-label="Close">'+icon('x',18)+'</button></div>'+
    (sp&&sp.reason?'<div class="ot-note">'+icon('info',16)+' Suspended for: <b>'+esc(sp.reason)+'</b></div>':'')+
    (ICH.Guardian&&ICH.Guardian.cardHtml?ICH.Guardian.cardHtml(id):'')+
    (St.meId()===String(ICH.SUPER_ID)?'<div class="ot-ip" id="otIp" data-id="'+esc(id)+'">'+icon('globe',16)+' <span>'+(OT.ip&&OT.ip.id===id?ipHtml(OT.ip.v):'Loading IP record…')+'</span></div>':'')+
    (St.meId()===String(ICH.SUPER_ID)&&id!==String(ICH.SUPER_ID)?'<div class="ot-super"><h4>'+icon('crown',16)+' Site owner only</h4><div class="ot-btns"><button class="btn secondary sm" data-act="otPinReset">Reset their extra password</button></div></div>':'')+
    (own?'<p class="muted">Owners can’t be moderated, suspended or deleted from here.</p>':
    '<div class="ot-grid">'+
      '<section><h4>'+icon('shield',16)+' ICH moderation</h4><p>Only affects chatting in Itsuki’s Chat Hub.</p><div class="ot-btns">'+
        (mute?'<button class="btn secondary" data-act="otUnmute">Remove timeout</button>':'<button class="btn secondary" data-act="otTimeout">Timeout…</button>')+
        (ban?'<button class="btn secondary" data-act="otUnban">Unban from chat</button>':'<button class="btn danger" data-act="otBan">Ban from chat…</button>')+'</div></section>'+
      '<section><h4>'+icon('lock',16)+' Account</h4><p>A suspension locks them out of the whole site (old and new) until it ends.</p><div class="ot-btns">'+
        (sp?'<button class="btn green" data-act="otUnsuspend">Unsuspend</button>':'<button class="btn danger" data-act="otSuspend">Suspend…</button>')+
        (u.deleted?'':'<button class="btn ghost danger-t" data-act="otDelete">Delete forever…</button>')+'</div></section>'+
      (St.meId()!==SUPER?'<section class="ot-wide"><h4>'+icon('info',16)+' Site owner only</h4><p>Only account 3000 can give Orbs, Nitro, staff roles or cosmetics.</p></section>':'<section><h4>'+icon('crown',16)+' ICH staff</h4><p>Mods time people out. Admins also ban from chat.</p><div class="ot-seg">'+
        [['none','Member'],['mod','Mod'],['admin','Admin']].map(([k,l])=>'<button class="'+((k==='admin'&&adm)||(k==='mod'&&mod&&!adm)||(k==='none'&&!adm&&!mod)?'on':'')+'" data-act="otStaff" data-k="'+k+'">'+l+'</button>').join('')+'</div></section>'+
      '<section><h4>'+icon('nitro',16)+' Plan</h4><p>One-time purchases. Set it after they pay you.</p><div class="ot-seg">'+
        [['','None'],['basic','Nitro Basic'],['nitro','Nitro']].map(([k,l])=>'<button class="'+((tier||'')===k?'on':'')+'" data-act="otPlan" data-k="'+k+'">'+l+'</button>').join('')+'</div></section>'+
      '<section><h4>'+icon('gift',16)+' Give a cosmetic</h4><div class="ot-row"><select class="input" id="ogItem">'+items.map(i=>'<option value="'+i.id+'">'+esc(i.label+': '+i.name)+(St.owns&&false?'':'')+'</option>').join('')+'</select><button class="btn primary" data-act="ownGrant">Give</button><button class="btn ghost" data-act="ownRevoke">Take back</button></div></section>'+
      '<section><h4>'+ui.orb(null,16)+' Orbs</h4><div class="ot-row"><input class="input" id="ogOrbs" type="number" placeholder="Amount (minus takes away)"><button class="btn primary" data-act="ownOrbs">Give Orbs</button></div></section>')+
    '</div>')+'</div>'}
/* v1.20: Owner Tools are tabs, with the member search always at the top (it used to be under the Security Center,
   ban-evasion and Supporters panels, and every list was one long scroll). Other files add their parts to ICH.ownerParts. */
const OP=ICH.ownerParts=ICH.ownerParts||{};
const otRow=(id,inner)=>{const u=St.user(id)||{};return '<div class="ot-li" data-s="'+esc((String(u.username||'')+' '+String(u.display||'')+' '+id).toLowerCase())+'">'+inner+'</div>'};
const otFilter=(k,n)=>n>6?'<div class="ot-filter">'+icon('search',14)+'<input class="input sm" data-otf="'+k+'" placeholder="Filter these '+n+'…" autocomplete="off"></div>':'';
OP.members={label:'Members',icon:'friends',order:0,html(){const users=St.users().filter(u=>!u.deleted);
  return (OT.uid?userCard(OT.uid):'<p class="muted">'+(St.meId()===SUPER?'Look someone up to time them out, ban them from ICH chat, suspend them, change their staff role or plan, or give them items and Orbs.':'Look someone up to time them out, ban them from ICH chat, suspend or delete their account. (You can also right-click anyone, or use the ⋯ on their profile.)')+'</p>')+
    '<h3>Online now ('+((R.online&&R.online.size)||0)+')</h3><div class="ot-online">'+[...(R.online||[])].slice(0,60).map(id=>{const u=St.user(id);return u?'<button class="ot-chip" data-act="otPick" data-id="'+esc(id)+'">'+ui.avatar(u,20,{deco:false})+'<span>'+esc(St.displayName(id))+'</span></button>':''}).join('')+((R.online&&R.online.size>60)?'<span class="muted sm">and '+(R.online.size-60)+' more…</span>':'')+'</div>'+
    (St.meId()===SUPER?'<h3>Give Orbs to everyone online</h3><div class="ot-gift"><p class="muted">Everyone online right now except you ('+Math.max(0,((R.online&&R.online.size)||0)-(R.online&&R.online.has(SUPER)?1:0))+' people) gets this many Orbs. They see a “You got Orbs” message.</p><div class="ot-find">'+icon('nitro',18)+'<input class="input" id="otGiftN" type="number" min="1" max="100000" step="1" placeholder="Amount, e.g. 500"><button class="btn primary" data-act="otGiftOnline">Give Orbs</button></div></div>':'')}};
OP.mod={label:'Moderation',icon:'shield',order:1,html(){const L=OT.lists;
  const list=(k,rows,empty,fn)=>rows&&rows.length?otFilter(k,rows.length)+'<div class="ot-list" data-otl="'+k+'">'+rows.map(fn).join('')+'</div>':'<p class="muted pad">'+(rows?empty:'Loading…')+'</p>';
  return '<h3>Suspended accounts <button class="lnk" data-act="otReload">Refresh</button></h3>'+list('susp',L&&L.susp,'Nobody is suspended.',x=>otRow(x.id,who(x.id)+'<span class="ot-meta">'+esc(x.reason||'No reason')+' · '+(x.until?left(x.until-Date.now())+' left':'permanent')+'</span><button class="btn secondary sm" data-act="otUnsuspend" data-id="'+esc(x.id)+'">Unsuspend</button>'))+
    '<h3>Banned from chatting in ICH</h3>'+list('bans',L&&L.bans,'Nobody is banned.',x=>otRow(x.id,who(x.id)+'<span class="ot-meta">'+esc(x.reason||'No reason')+(x.by?' · by '+esc(St.displayName(String(x.by))):'')+'</span><button class="btn secondary sm" data-act="otUnban" data-id="'+esc(x.id)+'">Unban</button>'))+
    '<h3>Timed out in ICH</h3>'+list('mutes',L&&L.mutes,'Nobody is timed out.',x=>otRow(x.id,who(x.id)+'<span class="ot-meta">'+left(x.until-Date.now()-(+R.skew||0))+' left</span><button class="btn secondary sm" data-act="otUnmute" data-id="'+esc(x.id)+'">Remove</button>'))}};
OP.danger={label:'Clean-up',icon:'trash',order:9,only:()=>St.meId()===SUPER,html(){return '<div class="ot-danger"><h3>Danger zone</h3><p class="muted">Deletes the retired v54 IP bans, IP logs and old rules/TOS logs. Suspensions, accounts, messages and servers are not touched.</p><button class="btn danger" data-act="ownCleanup">Delete retired data</button></div>'}};
OT.tab=OT.tab||'members';
ICH.ownerPage=function(){if(!OT.lists||Date.now()-(OT.at||0)>15000){OT.at=Date.now();loadLists()}const L=OT.lists,users=St.users().filter(u=>!u.deleted);
  const stat=(n,l,ic,tab)=>'<button class="ot-stat" data-act="otTab" data-k="'+tab+'">'+icon(ic,18)+'<b>'+n+'</b><small>'+l+'</small></button>';
  const tabs=Object.entries(OP).filter(([k,t])=>k.slice(0,2)!=='__'&&t&&t.html&&(!t.only||t.only())).sort((a,b)=>(a[1].order||0)-(b[1].order||0));if(!tabs.some(([k])=>k===OT.tab))OT.tab='members';
  let body='';try{body=OP[OT.tab].html()}catch(e){body=ICH.renderError?ICH.renderError(OP[OT.tab].label,e):''}
  return '<h2>Owner Tools</h2>'+
    '<div class="ot-find ot-top">'+icon('search',18)+'<input class="input" id="ogName" placeholder="Find a member: username, display name or account number" value="'+esc(OT.q)+'" autocomplete="off" aria-label="Find a member"><button class="btn primary" data-act="otFind">Look up</button><div class="ot-sugg" id="ogSugg" hidden></div></div>'+
    '<div class="ot-stats">'+stat(Object.keys(users).length,'accounts loaded','friends','members')+stat((R.online&&R.online.size)||0,'online now','compass','members')+
      stat(L?L.susp.length:'…','suspended','lock','mod')+stat(L?L.bans.length:'…','banned from ICH chat','shield','mod')+stat(L?L.mutes.length:'…','timed out','clock','mod')+'</div>'+
    '<div class="ot-tabs" role="tablist">'+tabs.map(([k,t])=>'<button class="ot-tab'+(OT.tab===k?' on':'')+'" role="tab" aria-selected="'+(OT.tab===k)+'" data-act="otTab" data-k="'+k+'">'+icon(t.icon||'cog',16)+'<span>'+esc(t.label)+'</span></button>').join('')+'</div>'+
    '<div class="ot-body">'+body+'</div>'};
A.otTab=el=>{OT.tab=el.dataset.k;ICH.render()};
A.otPick=async el=>{const id=String(el.dataset.id);OT.tab='members';R.wantUser(id);OT.uid=id;const sg=$('#ogSugg');if(sg)sg.hidden=true;const u=St.user(id);if(u){OT.q=u.username||'';}OT.susp=await St.suspensionOf(id);ICH.render();await waitFor(()=>St.user(id),3000);ICH.render()};
/* the search box suggests people as you type (from everyone this page has loaded, plus an exact username / number) */
document.addEventListener('input',e=>{const t=e.target;if(!t)return;
  if(t.dataset&&t.dataset.otf){const q=t.value.trim().toLowerCase(),box=document.querySelector('[data-otl="'+t.dataset.otf+'"]');if(box)box.querySelectorAll('.ot-li,.mmrow').forEach(r=>{r.hidden=!!q&&!(r.dataset.s||'').includes(q)});return}
  if(t.id!=='ogName')return;const q=t.value.trim().replace(/^@/,'').toLowerCase(),sg=$('#ogSugg');if(!sg)return;if(!q){sg.hidden=true;return}
  const hits=[];for(const u of St.users()){if(u.deleted)continue;const un=String(u.username||'').toLowerCase(),dn=String(u.display||'').toLowerCase();
    const sc=un===q||String(u.id)===q?0:un.startsWith(q)?1:dn.startsWith(q)?2:un.includes(q)||dn.includes(q)?3:9;if(sc<9)hits.push([sc,u]);if(hits.length>400)break}
  hits.sort((a,b)=>a[0]-b[0]||String(a[1].username).localeCompare(String(b[1].username)));
  sg.innerHTML=hits.slice(0,8).map(([,u])=>'<button class="ot-sg" data-act="otPick" data-id="'+esc(u.id)+'">'+ui.avatar(u,24,{deco:false})+'<b>'+esc(St.displayName(u.id))+'</b><small>@'+esc(u.username||'')+' · #'+esc(u.id)+(R.online&&R.online.has(String(u.id))?' · online':'')+'</small></button>').join('')||'<div class="ot-sg muted">No one loaded matches. Press Enter to look up “'+esc(q)+'”.</div>';sg.hidden=false});
document.addEventListener('click',e=>{const sg=$('#ogSugg');if(sg&&!sg.hidden&&!(e.target.closest&&e.target.closest('.ot-top')))sg.hidden=true});
ICH.ownerExtra=null;
/* v1.15.2: 3000 gives everyone online some Orbs (ich2/orbs/<id>; only 3000's account can write other people's) */
A.otGiftOnline=async()=>{if(!superOnly())return;const amt=Math.round(+(($('#otGiftN')||{}).value||0));if(!(amt>=1&&amt<=100000))return ICH.toast('Type an amount from 1 to 100,000.','err');
  const ids=[...(R.online||[])].map(String).filter(id=>id!==SUPER&&/^[0-9]+$/.test(id));if(!ids.length)return ICH.toast('Nobody else is online right now.','err');
  if(!await ICH.modal.confirm({title:'Give '+amt.toLocaleString()+' Orbs?',text:'Each of the '+ids.length+' people online right now gets '+amt.toLocaleString()+' Orbs ('+(amt*ids.length).toLocaleString()+' in total).',ok:'Give Orbs'}))return;
  const tag='gift:'+amt+':'+Date.now().toString(36),patch={};let i=0;
  const cur={};await Promise.all(Array.from({length:Math.min(8,ids.length)},async()=>{while(i<ids.length){const id=ids[i++];try{cur[id]=+(await R.get('ich2/orbs/'+id+'/n'))||0}catch(_){cur[id]=null}}}));
  ids.forEach(id=>{if(cur[id]==null)return;patch['ich2/orbs/'+id+'/n']=Math.min(10000000,cur[id]+amt);patch['ich2/orbs/'+id+'/last']=tag});
  const n=Object.keys(patch).length/2;if(!n)return ICH.toast('Couldn’t read anyone’s Orbs. Try again.','err');
  try{await R.update(patch);ICH.toast('Gave '+amt.toLocaleString()+' Orbs to '+n+' '+(n===1?'person':'people')+' online.','ok');const f=$('#otGiftN');if(f)f.value=''}catch(e){ICH.toast('Couldn’t give the Orbs: '+(e&&e.message||e),'err')}};
/* ...and they hear about it */
{const SEEN='ich-orb-gifts';ICH.IDB.onChange(st=>{if(st!=='wallet')return;const w=ICH.IDB.get('wallet',St.meId());const m=w&&/^gift:(\d+):([0-9a-z]+)$/.exec(w.last||'');if(!m)return;
  let seen=[];try{seen=JSON.parse(localStorage.getItem(SEEN)||'[]')}catch(_){}if(seen.includes(m[2]))return;seen=seen.concat(m[2]).slice(-20);try{localStorage.setItem(SEEN,JSON.stringify(seen))}catch(_){}
  if(Date.now()-parseInt(m[2],36)<864e5)ICH.toast('🎁 You got '+(+m[1]).toLocaleString()+' Orbs from Itsuki’s Chat Hub!','ok')})}
/* v1.21.3 Winterfest leaderboard prizes: last = 'lb:<w1|e>:<rank, h = snowballs>:<Orbs>:<time>' */
{const SEEN='ich-lb-prizes';ICH.IDB.onChange(st=>{if(st!=='wallet')return;const w=ICH.IDB.get('wallet',St.meId());const m=w&&/^lb:(w\d+|e):(h?)(\d+):(\d+):([0-9a-z]+)$/.exec(w.last||'');if(!m)return;
  let seen=[];try{seen=JSON.parse(localStorage.getItem(SEEN)||'[]')}catch(_){}const k=m[1]+m[5];if(seen.includes(k))return;seen=seen.concat(k).slice(-20);try{localStorage.setItem(SEEN,JSON.stringify(seen))}catch(_){}
  if(Date.now()-parseInt(m[5],36)>7*864e5)return;const board=m[1]==='e'?(m[2]?'the Snowball MVP board':'the Winterfest leaderboard'):'the Winterfest leaderboard for week '+m[1].slice(1);
  ICH.toast('🏆 You placed #'+m[3]+' on '+board+': +'+(+m[4]).toLocaleString()+' Orbs'+(m[1]==='e'&&!m[2]&&+m[3]<=10?', badges, the Winterfest 2026 Top 10 role and 2 weeks of Nitro':m[3]==='1'?' and a badge':'')+'!','ok')})}
const otId=el=>(el&&el.dataset&&el.dataset.id)||OT.uid;
/* v1.11: Orbs, Nitro, staff roles, owners, cosmetics and clean-up are the site owner's (3000) alone. The rules say the same. */
const superOnly=()=>{if(St.meId()===SUPER)return true;ICH.toast('Only the site owner (account 3000) can do that.','err');return false};
const otDone=(msg)=>{ICH.toast(msg,'ok');OT.lists=null;if(OT.uid)St.suspensionOf(OT.uid).then(x=>{OT.susp=x;ICH.render()});ICH.render()};
const otFail=e=>ICH.toast(/denied/i.test(e&&e.message||'')?'The database refused that. Publish the latest rules.':(e&&e.message)||'Couldn’t do that','err');
/* v1.27.3: a username first (some are only digits: @11), then a display name nobody else has, then an account number. #11 = always the number */
ICH.findAccount=async q=>{q=String(q||'').trim();const num=/^#?(\d{1,9})$/.exec(q),hash=q[0]==='#',k=q.replace(/^@/,'').toLowerCase();if(!k)return null;
  const byNum=async()=>num&&(St.user(num[1])||await R.get('idToUid/'+num[1]).catch(()=>null))?num[1]:null;if(hash)return byNum();
  if(!/[.#$\[\]\/]/.test(k)){const id=await R.findLegacyName(k);if(id)return id}
  const l=St.users().filter(u=>!u.deleted&&(String(u.username||'').toLowerCase()===k||String(St.displayName(u.id)||'').toLowerCase()===k));if(l.length===1)return String(l[0].id);return byNum()};
A.otFind=async()=>{OT.at=0;OT.tab='members';const q=($('#ogName').value||'').trim().replace(/^@/,'');OT.q=q;if(!q)return ICH.toast('Type a username.','err');const id=await ICH.findAccount(q);if(!id)return ICH.toast('No account called '+q,'err');
  R.wantUser(id);OT.uid=String(id);OT.susp=await St.suspensionOf(OT.uid);ICH.render();await waitFor(()=>St.user(OT.uid),3000);ICH.render()};
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='ogName'){e.preventDefault();A.otFind()}});
document.addEventListener('input',e=>{if(e.target&&e.target.id==='ogName')OT.q=e.target.value});
A.otClose=()=>{OT.uid=null;OT.susp=undefined;ICH.render()};A.otReload=()=>{OT.lists=null;loadLists()};
A.otTimeout=()=>ICH.Servers.modDialog(OFF,OT.uid,'mute');A.otBan=()=>ICH.Servers.modDialog(OFF,OT.uid,'ban');
ICH.ownerLookup=async id=>{OT.uid=String(id);OT.susp=await St.suspensionOf(OT.uid);ICH.go('settings/owner')};
ICH.IDB.onChange(st=>{if((st==='mutes'||st==='bans')&&OT.lists&&ICH.route&&ICH.route.page==='settings'&&ICH.route.a==='owner'){OT.lists=null;loadLists()}});
A.otUnban=async el=>{const id=otId(el);try{await R.update({['ich2/bans/ich/'+id]:null});try{ICH.Guard&&ICH.Guard.ipUnblock(id)}catch(_){}otDone('Unbanned')}catch(e){otFail(e)}};
A.otUnmute=async el=>{const id=otId(el);try{await R.update({['muted/'+id]:null});otDone('Timeout removed')}catch(e){otFail(e)}};
A.otUnsuspend=async el=>{const id=otId(el);try{await St.unsuspendAccount(id);otDone(St.displayName(id)+' is unsuspended')}catch(e){otFail(e)}};
A.otSuspend=(el)=>{const id=(el&&el.dataset&&el.dataset.id)||OT.uid,nm=St.displayName(id);ICH.modal.open({title:'Suspend '+nm,cls:'sm moddlg',
  html:'<div class="md-user">'+ui.avatar(St.user(id),40,{deco:false})+'<div><b>'+esc(nm)+'</b><small>@'+esc((St.user(id)||{}).username||'')+'</small></div></div><p class="md-p">They’re signed out of both versions of the site and see why, and until when. They can’t chat, add friends or edit their profile while suspended.</p><label class="lbl">Length</label><div class="to-grid">'+SUSP_LEN.map(([l,ms],i)=>'<button class="to-opt'+(i===2?' on':'')+'" data-ms="'+ms+'">'+l+'</button>').join('')+'</div><label class="lbl">Reason (they’ll see this)</label><textarea class="input" id="spReason" maxlength="300" rows="2" placeholder="e.g. Spamming"></textarea>',
  footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn danger" data-ok>Suspend</button>',
  mount:(el,close)=>{let ms=6048e5;el.querySelectorAll('.to-opt').forEach(b=>b.onclick=()=>{el.querySelectorAll('.to-opt').forEach(x=>x.classList.toggle('on',x===b));ms=+b.dataset.ms});
    $('[data-ok]',el).onclick=async()=>{try{await St.suspendAccount(id,{reason:$('#spReason',el).value,ms});close();otDone(nm+' is suspended')}catch(e){otFail(e)}}}})};
A.otDelete=async(el)=>{const id=(el&&el.dataset&&el.dataset.id)||OT.uid,u=St.user(id);if(!u)return;const v=await ICH.modal.prompt({title:'Delete '+St.displayName(id)+' forever?',label:'Type their username ('+u.username+') to confirm. Their name becomes “Deleted User” and they can’t sign in. Use Suspend if you might want them back.',placeholder:u.username});
  if(v===null)return;if(v.trim().toLowerCase()!==String(u.username).toLowerCase())return ICH.toast('Username didn’t match','err');const r=St.ownerDeleteAccount(St.meId(),id);r.ok?otDone('Account deleted'):ICH.toast(r.error,'err')};
A.otStaff=async el=>{if(!superOnly())return;const id=OT.uid,k=el.dataset.k;try{await R.update({['admin/'+id]:k==='admin'?1:null,['mods/'+id]:k==='mod'?1:null});otDone(k==='none'?'Staff role removed':St.displayName(id)+' is now '+(k==='admin'?'an Admin':'a Mod'))}catch(e){otFail(e)}};
A.otPinReset=async()=>{if(!superOnly())return;const id=OT.uid;if(!await ICH.modal.confirm({title:'Reset '+St.displayName(id)+'’s extra password?',text:'Their 6-digit extra password is turned off, so they can sign in with just their password. Only do this when you’re sure it’s really them asking.',ok:'Reset',danger:true}))return;
  /* v1.13: straight to the database (3000 can write anywhere); the old backend copy is cleared too */
  try{await R.update({['sec/pin2/'+id]:null,['sec/pin2On/'+id]:null,['sec/pinOn/'+id]:null});ICH.toast('Extra password reset','ok')}catch(e){ICH.toast('The database refused that. Publish the latest rules.','err')}};
A.otPlan=el=>{if(!superOnly())return;const id=OT.uid,t=el.dataset.k;t?ICH.Entitlements.grant(id,t,'owner'):ICH.Entitlements.revoke(id);otDone(t?'Plan set':'Plan removed')};
async function ogUser(){if(OT.uid)return OT.uid;const n=(($('#ogName')||{}).value||'').trim().replace(/^@/,'');if(!n){ICH.toast('Type a username first.','err');return null}const id=await R.findLegacyName(n);if(!id){ICH.toast('No account called '+n,'err');return null}return id}
A.ownGrant=async()=>{if(!superOnly())return;const u=await ogUser();if(!u)return;const i=$('#ogItem').value,it=ICH.Shop.items.find(x=>x.id===i);ICH.IDB.put('inventory',{id:u+':'+i,userId:u,itemId:i,type:it.type,at:Date.now(),by:St.meId()});ICH.toast('Gave '+it.name+' to '+St.displayName(u),'ok')};
A.ownRevoke=async()=>{if(!superOnly())return;const u=await ogUser();if(!u)return;const i=$('#ogItem').value;R.update({['ich2/inventory/'+u+'/'+R.enc(i)]:null}).then(()=>ICH.toast('Taken back','ok'),()=>ICH.toast('Not allowed','err'))};
A.ownPlan=async()=>{if(!superOnly())return;const u=await ogUser();if(!u)return;const t=$('#ogPlan').value;t?ICH.Entitlements.grant(u,t,'owner'):ICH.Entitlements.revoke(u);ICH.toast(t?'Plan set':'Plan removed','ok')};
A.ownOrbs=async()=>{if(!superOnly())return;const u=await ogUser();if(!u)return;try{const n=await ICH.Orbs.give(u,$('#ogOrbs').value);ICH.toast(St.displayName(u)+' now has '+n.toLocaleString()+' Orbs','ok')}catch(e){ICH.toast(e.message,'err')}};
const LEGACY_CLEANUP=['ipBans','ipSeen','serverIpBans','tosLog','tosAccepted','rulesAgreed','attest','sessions','spinWin','spinClaims','spinPayouts','lastSpin','customroleLog','ownerLog'];
A.ownCleanup=async()=>{if(!superOnly())return;if(!await ICH.modal.confirm({title:'Delete retired v54 data?',text:'Unbans everyone (site bans and IP bans) and deletes the old IP and rules/TOS logs. This can’t be undone.',ok:'Delete',danger:true}))return;
  const p={};LEGACY_CLEANUP.forEach(k=>p[k]=null);try{await R.update(p);ICH.toast('Retired data deleted','ok')}catch(e){ICH.toast('Refused: '+e.message,'err')}};
/* ---------------- read state = v54 lastRead/$me/$key (shared with the old site) ---------------- */
const readLocal={},readForce={};
St.reads=()=>{const lr=R.readsMap?R.readsMap():{},o=Object.assign({},lr);Object.entries(readLocal).forEach(([k,v])=>{if(!(o[k]>=v))o[k]=v});Object.assign(o,readForce);return o};
/* anything older than your first visit to the new site counts as read, so old DMs don't all light up */
St.readBase=()=>{let b=St.pref('readsBase',0);if(!b&&St.meId()&&ICH.ready){b=Date.now();St.setPref('readsBase',b)}return b||Date.now()};
St.markRead=chId=>{const list=ICH.IDB.all('messages').filter(m=>m.chId===chId&&!m.failed&&!m.cached);if(!list.length)return;
  const newest=Math.max(...list.map(m=>m.at||0));if(St.readOf(chId)>=newest)return;if(readForce[chId]!=null){if(ICH.Chat&&ICH.Chat.keepUnread===chId)return;delete readForce[chId]}readLocal[chId]=newest;
  R.update({['lastRead/'+St.meId()+'/'+chId]:newest}).catch(()=>{})};
St.markUnread=(chId,at)=>{delete readLocal[chId];readForce[chId]=at-1;if(ICH.Chat)ICH.Chat.keepUnread=chId;R.update({['lastRead/'+St.meId()+'/'+chId]:at-1}).catch(()=>{});ICH.refresh(['settings'])};
/* profile banners load when a profile is shown, not for every person up front */
ICH.wantBanner=id=>R.wantBanner(id);
if(ICH.Profile&&ICH.Profile.card){const _card=ICH.Profile.card;ICH.Profile.card=function(u,o){try{u&&R.wantBanner(u.id)}catch(_){}return _card.apply(this,arguments)}}
/* ---------------- invite links: #/invite/<code> ---------------- */
const V=ICH.Servers,_preview=V.invitePreview;
async function loadInvite(code){const sid=await R.get('inviteCodes/'+code).catch(()=>null);if(!sid)return null;const inv=await R.get('invites/'+sid+'/'+code).catch(()=>null);if(!inv)return null;
  await R.peekServer(sid);const row={id:code,code,serverId:sid,by:String(inv.by||''),at:+inv.at||0,uses:+inv.uses||0,max:+inv.max||0,exp:+inv.exp||null};
  if(!ICH.IDB.get('invites',code))R.seg('invites','peekinv:'+code,[row]);return {sid,row}}
ICH.loadInvite=loadInvite;
V.invitePreview=async function(raw){const c=codeOf(raw);if(!c)return _preview.call(V,String(raw||''));
  const got=await loadInvite(c);
  if(got&&!St.isMember(got.sid,St.meId())&&await R.isIpBanned(got.sid))return banMsg(got.sid);
  return _preview.call(V,St.inviteLink(c))};
const openHashInvite=()=>{const m=/^#\/invite\/([A-Za-z0-9_-]+)/.exec(location.hash);if(m&&ICH.ready){ICH.setHash('#/friends/online');V.invitePreview(St.inviteLink(m[1]))}};

/* v1.10.3: change your username (same rules as the old site: once every 7 days, the old name is freed, you keep signing in the same way) */
A.editUsername=async()=>{
  const me=S().me(),id=String(S().meId());if(!me)return;
  let last=0;try{last=+(await R.get('users/'+id+'/lastNameChange'))||0}catch(_){}
  const now=Date.now()+(+(R.SKEW||R.skew)||0),wait=last+604800000-now;
  if(last>0&&wait>0&&!S().isOwner(id))return ICH.toast('You can change your username again in '+(wait>=864e5?Math.ceil(wait/864e5)+' day(s)':Math.ceil(wait/36e5)+' hour(s)')+'.','err');
  const v=await ICH.modal.prompt({title:'Change username',label:'New username (you can change it once every 7 days)',value:me.username,max:20,ok:'Change'});
  if(!v)return;const nu=String(v).trim();if(nu===me.username)return;
  const bad=Auth.validateUsername(nu);if(bad)return ICH.toast(bad,'err');
  /* v1.20: changing your username needs your password (someone using your open laptop can't take your name) */
  if(!(await confirmPw('Changing your username to '+nu+'. Type your password to confirm.')))return;
  const oldKey=String(me.username).toLowerCase(),key=nu.toLowerCase();
  try{
    if(key!==oldKey&&(await R.get('usernames/'+key)!=null||await R.get('usernameLogin/'+key+'/alias')))return ICH.toast('That username is taken.','err');
    let rec=null;try{rec=await R.get('usernameLogin/'+oldKey)}catch(_){}
    const login=rec&&(rec.email||rec.alias||rec.server)?rec:{alias:oldKey};
    const patch={['users/'+id+'/username']:nu,['users/'+id+'/lastNameChange']:Math.round(now),['usernames/'+key]:Number(id)||id,['usernameLogin/'+key]:login};
    if(key!==oldKey){patch['usernames/'+oldKey]=null;patch['usernameLogin/'+oldKey]=null}
    await R.update(patch);ICH.toast('Username changed to '+nu,'ok');
  }catch(e){ICH.toast(/denied/i.test(String(e&&e.message))?'That username can\u2019t be used (or you changed it too recently).':'Couldn\u2019t change the username. Try again.','err')}};
window.addEventListener('hashchange',openHashInvite);
ICH.IDB.onChange(()=>{if(ICH.ready&&/^#\/invite\//.test(location.hash))openHashInvite()});
})();
