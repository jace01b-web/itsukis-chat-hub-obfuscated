/* js/features/guardian.js - v1.16 anti ban evasion + anti raid, for the ICH server only. The database rules enforce all of
 * it (tools/xmas_rules.py, part 11); this file keeps the records up to date and explains to people why they can't post.
 *
 *   Browser key   every browser gets a random 22-character key, kept in three places (local storage, IndexedDB, a cookie)
 *                 so it survives most clean-ups. Each sign-in records it: sec/ev/dv/<id> (the browser this account is on),
 *                 sec/ev/ud/<id>/<key> and sec/ev/dl/<key>/<id> (who used which browser; only ICH staff can read those).
 *   Browser lock  when someone is timed out, banned from ICH chat or suspended, every browser that account ever used is
 *                 locked from chatting in ICH (sec/ev/dk/<key>): any other account on those browsers can't post in ICH
 *                 either, until it ends or staff lift it. DMs and other servers are never affected. It's by browser, never
 *                 by network, so a whole school or house is never caught by one person.
 *   Account age   the database stamps when each account was made (sec/reg/<uid>/at). New accounts can chat in ICH after
 *                 10 minutes (owners can change it), 6 hours during a raid lockdown. Accounts older than this version
 *                 aren't affected. This also switches the older new-account limits back on (no DM / friend requests,
 *                 links or files for the first 10 minutes, 4 s between messages) - they used to need the backend.
 *   Raids         a burst of new accounts (8 in 5 minutes) or of new accounts posting in ICH (5 in 2 minutes) turns
 *                 lockdown on for 30 minutes from any ICH staff member's page: no new accounts can be made and accounts
 *                 under 6 hours old can't post in ICH. Staff can start / end it from the ICH server menu.
 *   Staff (mods, admins, owners) are never locked. */
(function(){
'use strict';
const ICH=window.ICH;if(ICH.MODE!=='online')return;
const {esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,R=ICH.Remote,A=ICH.actions;
const OFF=()=>(ICH.CONFIG&&ICH.CONFIG.OFFICIAL_SERVER)||'ich',SUPER=String(ICH.SUPER_ID||'3000');
const EV='sec/ev/',KEYRE=/^[A-Za-z0-9_-]{22}$/,SV={'.sv':'timestamp'};
const AGE_DEF=600000,AGE_RAID=21600000,RAID_MIN=30;
const skew=()=>+R.skew||0,now=()=>Date.now()+skew();
const fmtLeft=ms=>{ms=Math.max(0,ms);const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.ceil(ms%36e5/6e4);return d?d+'d '+h+'h':h?h+'h '+(m%60)+'m':Math.max(1,m)+' min'};
const isStaff=id=>{id=String(id||'');return !!id&&(id===SUPER||R.isOwnerId(id)||R.isAdminId(id)||R.isModId(id))};
const isBanner=id=>{id=String(id||'');return !!id&&(id===SUPER||R.isOwnerId(id)||R.isAdminId(id))};

/* ---------------- this browser's key (three copies: any one brings back the others) ---------------- */
const LS='ich_dk';
const cookieKey=()=>{try{const m=/(?:^|;\s*)ich_dk=([A-Za-z0-9_-]{22})/.exec(document.cookie||'');return m?m[1]:null}catch(_){return null}};
function idbOpen(){return new Promise(res=>{try{const r=indexedDB.open('ich-dk',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(_){res(null)}})}
async function idbGet(){const db=await idbOpen();if(!db)return null;return new Promise(res=>{try{const q=db.transaction('k').objectStore('k').get('d');q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)}catch(_){res(null)}})}
async function idbSet(v){const db=await idbOpen();if(!db)return;try{db.transaction('k','readwrite').objectStore('k').put(v,'d')}catch(_){}}
function newKey(){const a=new Uint8Array(16);crypto.getRandomValues(a);return btoa(String.fromCharCode.apply(null,a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
let KEY=null;
async function deviceKey(){if(KEY)return KEY;let k=null;try{k=localStorage.getItem(LS)}catch(_){}
  if(!KEYRE.test(k||''))k=cookieKey();if(!KEYRE.test(k||''))k=await idbGet();if(!KEYRE.test(k||''))k=newKey();
  KEY=k;try{localStorage.setItem(LS,k)}catch(_){}
  try{document.cookie='ich_dk='+k+';max-age=315360000;path=/;SameSite=Lax'+(location.protocol==='https:'?';Secure':'')}catch(_){}
  idbSet(k);return k}

/* ---------------- what the database says about me ---------------- */
const G={me:null,d:null,dv:null,lk:null,lkKey:null,lkSeen:null,c:{},reg:undefined,lockUntil:0,lockdown:false,subs:[],started:false};
const lockOn=()=>G.lockdown||G.lockUntil>now();
const active=l=>!!(l&&typeof l==='object'&&(+l.t===0||+l.t>now()));
function listen(path,cb){try{const FB=R.FB;const off=FB.onValue(FB.ref(R.db,path),s=>cb(s.val()),()=>cb(null));G.subs.push(off);return off}catch(_){return null}}
let lkOff=null;
function watchLock(d){if(G.lkKey===d)return;G.lkKey=d;G.lkSeen=null;if(lkOff){try{lkOff()}catch(_){}lkOff=null}G.lk=null;if(!d)return;lkOff=listen(EV+'dk/'+d,v=>{const was=active(G.lk);G.lk=v;G.lkSeen=d;if(was&&!active(v)&&G.d&&d!==G.d)again();repaint()})}
/* the browser I was tied to was locked and isn't any more, or I'm tied to none: put this one on record. Only then, or two devices on one
   account would keep taking it from each other */
let agT=0;function again(){if(agT)return;agT=setTimeout(async()=>{agT=0;const me=G.me,ok=()=>G.started&&G.me===me&&me===String(R.me)&&G.d&&!(G.dv&&G.dv.d===G.d);if(!ok())return;
  /* not onto a locked browser: whoever was in this account there doesn't get it back */const l=await R.get(EV+'dk/'+G.d).catch(()=>null);if(!active(l)&&ok())record(me)},1200)}
let rpT=0;function repaint(){if(rpT)return;rpT=setTimeout(()=>{rpT=0;if(ICH.ready&&ICH.Chat&&ICH.Chat.recomposer)ICH.Chat.recomposer()},150)}

/* record this browser for my account (every sign-in, also while suspended) */
async function record(me){const d=await deviceKey();G.me=String(me);G.d=d;
  const links={[EV+'ud/'+me+'/'+d]:SV,[EV+'dl/'+d+'/'+me]:SV};
  try{await R.update(Object.assign({[EV+'dv/'+me]:{d,at:SV}},links))}
  catch(e){/* refused: my account is on another browser that is locked (it can't move away from it). Keep the links. */
    try{await R.update(links)}catch(_){}}}
/* a punished account locks its own browser (the rules allow that; staff lock the others) */
async function selfLock(me){if(isStaff(me)||!G.d)return;let t=null;
  try{const [b,sp,ban,mu]=await Promise.all([R.get('banned/'+me),R.get('ich2/suspensions/'+me),R.get('ich2/bans/ich/'+me),R.get('muted/'+me)]);
    if(b===true)t=sp&&+sp.until>0?+sp.until:0;
    else if(ban!=null)t=0;
    else if(typeof mu==='number'&&mu>now())t=mu}catch(_){return}
  if(t===null)return;
  try{const cur=await R.get(EV+'dk/'+G.d);if(active(cur))return;await R.update({[EV+'dk/'+G.d]:{u:Number(me)||me,t:Math.round(t),at:SV}})}catch(_){}}
/* new accounts: make sure the database has stamped when the account was made */
async function regCheck(me){if(!(+G.c.from>0)||Number(me)<+G.c.from){G.reg=null;return}
  let v=null;try{v=await R.get('sec/reg/'+R.uid+'/at')}catch(_){return}
  if(typeof v==='number'){G.reg=v;repaint();return}
  try{await R.update({['sec/reg/'+R.uid+'/at']:SV});G.reg=await R.get('sec/reg/'+R.uid+'/at')}catch(_){G.reg=undefined}repaint()}
/* owners: start counting "new accounts" from the next account number, once */
async function setFrom(me){if(!(String(me)===SUPER||R.isOwnerId(String(me)))||+G.c.from>0)return;
  try{const n=+(await R.get('counters/userId'))||0;if(n>0&&!(+G.c.from>0))await R.update({[EV+'c/from']:n+1})}catch(_){}}

async function start(){if(G.started||!R.ready)return;const me=String(S().meId()||'');if(!me||me!==String(R.me))return;G.started=true;G.me=me;
  listen(EV+'c',v=>{G.c=v&&typeof v==='object'?v:{};regCheck(me);repaint()});
  listen('sec/cfg/lockUntil',v=>{G.lockUntil=typeof v==='number'?v:0;repaint()});
  listen('sec/cfg/lockdown',v=>{G.lockdown=v===true;repaint()});
  listen(EV+'dv/'+me,v=>{G.dv=v&&typeof v==='object'?v:null;if(!G.dv&&G.d)again();watchLock(G.dv&&KEYRE.test(G.dv.d||'')?G.dv.d:null);repaint()});
  await record(me);await selfLock(me);setTimeout(()=>setFrom(me),4000);setTimeout(()=>ipNote(me,'l').catch(()=>{}),6000);
  if(isStaff(me))raidWatch(me)}
/* (re)start whenever someone is signed in: also after logging out and into another account without reloading */
function reset(){G.subs.forEach(off=>{try{off&&off()}catch(_){}});G.subs=[];if(lkOff){try{lkOff()}catch(_){}lkOff=null}
  Object.assign(G,{started:false,me:null,dv:null,lk:null,lkKey:null,lkSeen:null,c:{},reg:undefined,lockUntil:0,lockdown:false})}
setInterval(()=>{if(!ICH.ready||!R.ready)return;if(G.started&&G.me!==String(R.me))reset();if(!G.started)start()},500);
/* suspended accounts never reach "ready": record + lock from the suspended screen */
{const _s=ICH.onSuspended;ICH.onSuspended=function(me,sp){try{_s&&_s.apply(this,arguments)}catch(_){}
  const id=String(me&&me.id||S().meId()||'');if(id&&id===String(R.me))record(id).then(()=>selfLock(id)).catch(()=>{})}}

/* the database answered and this browser isn't locked (any more): what ich111.js noted here about other accounts doesn't count then */
const clear=()=>G.started&&G.me===String(R.me)&&!!G.dv&&(G.c.dev===false||G.lkSeen===G.dv.d&&!active(G.lk));

/* ---------------- why I can't post in ICH (the composer bar and sending) ---------------- */
const okd=()=>!!(ICH.NetCheck&&ICH.NetCheck.allowed());   /* v1.27.3: account 3000 pressed Allow */
function whyNot(){const me=String(S().meId()||'');if(!me||isStaff(me)||me!==String(R.me)||okd())return null;
  if(G.c.dev!==false&&active(G.lk)){const l=G.lk,u=String(l.u),who=u===me?'Your account':(S().displayName?S().displayName(u):'An account')+' (an account used on this browser)';
    const what=l.t?'for '+fmtLeft(+l.t-now()):'until staff lift it';
    return who+' was timed out, banned or suspended in Itsuki’s Chat Hub, so this browser can’t chat in ICH '+what+'. DMs and other servers still work.'}
  if(+G.c.from>0&&Number(me)>=+G.c.from){const need=lockOn()?AGE_RAID:(typeof G.c.age==='number'?G.c.age:AGE_DEF);
    if(G.reg===undefined)return null;
    if(typeof G.reg==='number'){const left=G.reg+need-now();if(left>0)return (lockOn()?'Raid protection is on: accounts need to be '+fmtLeft(need)+' old to chat in ICH.':'New accounts can chat in ICH once they’re '+fmtLeft(need)+' old.')+' You can chat here in '+fmtLeft(left)+'. DMs and other servers work now.'}}
  return null}
if(ICH.Chat){const _gate=ICH.Chat.gate;ICH.Chat.gate=function(ctx){const g=_gate?_gate.apply(this,arguments):null;if(g)return g;const c=ctx&&ctx.ch;if(!c||c.serverId!==OFF())return null;return whyNot()}}
{const St=S(),_send=St.sendMessage;St.sendMessage=function(chId,o){const c=St.channel?St.channel(chId):null;
  if(c&&c.serverId===OFF()){const w=whyNot();if(w)return {ok:false,error:w}}
  return _send.apply(this,arguments)}}
setInterval(()=>{if(G.started&&(active(G.lk)||typeof G.reg==='number'))repaint()},30e3);

/* ---------------- v1.18.3: a message to ICH was refused: find out why, fix what this page can, say the rest ---------------- */
const ICH_KEYS=/(^| )messages\/(global|announcements|staffann|shitpost|chill|winter|spam|gamenight|music|art|memes|ytvids|anime|polls|staffpolls|promote|suggestions|reports|vip|mvp)\/([^\/ ]+)/;
async function diagnose(){const me=String(S().meId()||'');if(!me||isStaff(me))return {};const g=async p=>{try{return await R.get(p)}catch(_){return undefined}};
  const [mu,ban,dv,c,reg]=await Promise.all([g('muted/'+me),g('ich2/bans/ich/'+me),g(EV+'dv/'+me),g(EV+'c'),g('sec/reg/'+R.uid)]);
  if(typeof mu==='number'&&mu>now())return {why:'You’re timed out in Itsuki’s Chat Hub for '+fmtLeft(mu-now())+'. DMs and other servers still work.'};
  if(ban!=null)return {why:'You’re banned from chatting in Itsuki’s Chat Hub. DMs and other servers still work.'};
  if(okd())return {};
  const cc=c&&typeof c==='object'?c:{};
  if(cc.dev!==false){const d=await deviceKey();
    if(!dv||!KEYRE.test(dv.d||'')||dv.d!==d){await record(me);const dv2=await g(EV+'dv/'+me);
      if(dv2&&dv2.d===d)return {fixed:true,why:'This browser wasn’t registered for ICH chat yet. Fixed, sending again.'};
      if(dv2&&dv2.d){const l=await g(EV+'dk/'+dv2.d);if(active(l))return {why:'Your account was last used on a browser that’s locked from ICH chat (a timeout, ban or suspension of an account on it), and it can’t move to this one until that ends'+(+l.t?' in '+fmtLeft(+l.t-now()):'')+'. Ask ICH staff to lift it. (Code BK)'}}
      return {why:'This browser couldn’t be registered for ICH chat. Reload the page and try again. (Code BK2)'}}
    const l=await g(EV+'dk/'+dv.d);if(active(l))return {why:(String(l.u)===me?'Your account':'An account used on this browser')+' was timed out, banned or suspended in Itsuki’s Chat Hub, so this browser can’t chat in ICH '+(+l.t?'for '+fmtLeft(+l.t-now()):'until staff lift it')+'. DMs and other servers still work.'}}
  if(+cc.from>0&&Number(me)>=+cc.from){const at=reg&&typeof reg.at==='number'?reg.at:null;
    if(at==null){try{await R.update({['sec/reg/'+R.uid+'/at']:SV})}catch(_){}const v=await g('sec/reg/'+R.uid+'/at');
      if(typeof v==='number'){G.reg=v;repaint();return {fixed:true,why:'Your account’s start time wasn’t recorded. Fixed.'}}
      return {why:'Your account’s start time is missing, so ICH chat refuses new accounts’ messages. Ask Suki to check your account in Owner Tools. (Code REG)'}}
    const need=lockOn()?AGE_RAID:(typeof cc.age==='number'?cc.age:AGE_DEF),left=at+need-now();if(left>0)return {why:'New accounts can chat in ICH once they’re '+fmtLeft(need)+' old. You can chat here in '+fmtLeft(left)+'.'}}
  return {}}
ICH.Guardian=Object.assign(ICH.Guardian||{},{diagnose});
{const _den=R.onDenied;let busy=0;R.onDenied=function(patch,err){const keys=Object.keys(patch||{}).join(' '),m=ICH_KEYS.exec(keys);
  if(!m||busy)return _den&&_den.apply(this,arguments);const self=this,args=arguments,id=m[3];busy=1;
  diagnose().then(r=>{busy=0;if(r&&r.fixed){ICH.toast(r.why,'ok');setTimeout(()=>{try{const x=S().retryMessage(id);if(x&&x.ok===false)throw 0}catch(_){ICH.toast('Press Retry on your message.','err')}},600);return}
    if(r&&r.why)return ICH.toast(r.why,'err');return _den&&_den.apply(self,args)},()=>{busy=0;return _den&&_den.apply(self,args)})}}

/* ---------------- staff: lock / unlock every browser an account used ---------------- */
async function devicesOf(uid){const v=await R.get(EV+'ud/'+uid).catch(()=>null);return Object.keys(v||{}).filter(k=>KEYRE.test(k))}
async function lockFor(uid,t){uid=String(uid);if(isStaff(uid))return 0;if(ICH.NetCheck)await ICH.NetCheck.lock(uid,t).catch(()=>{});const fr=await R.get(EV+'free').catch(()=>null)||{},ds=(await devicesOf(uid)).filter(d=>!fr[d]||String(fr[d].u)===uid);if(!ds.length)return 0;
  const row={u:Number(uid)||uid,t:Math.round(+t||0),at:SV};const up={};ds.forEach(d=>up[EV+'dk/'+d]=row);
  try{await R.update(up);return ds.length}catch(_){let n=0;for(const d of ds){try{await R.update({[EV+'dk/'+d]:row});n++}catch(__){}}return n}}
/* lift every lock this account caused. Read from the locks themselves: an account can wipe its own list of browsers */
async function unlockFor(uid){uid=String(uid);if(ICH.NetCheck)await ICH.NetCheck.unlock(uid).catch(()=>{});
  const all=await R.get(EV+'dk').catch(()=>null)||{},up={};Object.keys(all).forEach(d=>{if(all[d]&&String(all[d].u)===uid)up[EV+'dk/'+d]=null});return wipe(up)}
/* -> how many really went */
async function wipe(up){const ks=Object.keys(up);if(!ks.length)return 0;try{await R.update(up);return ks.length}catch(_){let n=0;for(const k of ks)try{await R.update({[k]:null});n++}catch(__){}return n}}
/* the browsers a punished account itself is on: where its account is tied to, and the last one it signed in on */
async function homeOf(uid){const [dv,ud]=await Promise.all([R.get(EV+'dv/'+uid).catch(()=>null),R.get(EV+'ud/'+uid).catch(()=>null)]),l=Object.entries(ud||{}).sort((a,b)=>b[1]-a[1]);
  return new Set([dv&&dv.d,l.length?l[0][0]:null].filter(Boolean))}
/* what locks one person, whoever caused it: [{d, u: who caused it, mine: it's the browser this person is on, home: it's also the one the punished account is on}] */
async function locksOn(uid){uid=String(uid);const dv=await R.get(EV+'dv/'+uid).catch(()=>null),cur=dv&&dv.d||null,ds=new Set(await devicesOf(uid));if(KEYRE.test(cur||''))ds.add(cur);const out=[],homes=new Map();
  await Promise.all([...ds].map(async d=>{const l=await R.get(EV+'dk/'+d).catch(()=>null);if(active(l))out.push({d,u:String(l.u),t:+l.t||0,mine:d===cur})}));
  for(const l of out){if(l.u===uid){l.home=false;continue}if(!homes.has(l.u))homes.set(l.u,await stillPunished(l.u)?await homeOf(l.u):new Set());l.home=homes.get(l.u).has(l.d)}
  return out}
/* give one person their browsers back. how: 'share' = they use the same browser as the punished account, unlock that too;
   'moved' = that one isn't theirs (somebody was in their account): it stays locked and their account is cut loose from it */
async function freePerson(uid,how,locks){uid=String(uid);locks=locks||await locksOn(uid);const sup=String(S().meId())===SUPER,up={},cut={},keep={};
  for(const l of locks){if(l.home&&(how==='moved'||!l.mine)){if(how==='moved'&&sup){cut[EV+'ud/'+uid+'/'+l.d]=null;cut[EV+'dl/'+l.d+'/'+uid]=null;if(l.mine)cut[EV+'dv/'+uid]=null}continue}
    up[EV+'dk/'+l.d]=null;if(sup)keep[EV+'free/'+l.d]={u:Number(uid)||uid,at:SV}}
  const n=await wipe(up),m=Object.keys(cut).length?await wipe(cut):0;if(n&&sup)await R.update(keep).catch(()=>{});
  /* the same for the computer lock (it only ever stops accounts under 3 days old) */
  const st=sup?await R.get('sec/net/st/'+uid).catch(()=>null):null,hk=st&&st.h?await R.get('sec/net/hk/'+st.h).catch(()=>null):null;if(how!=='moved'&&hk&&String(hk.u)!==uid)await R.update({['sec/net/hk/'+st.h]:null}).catch(()=>{});
  return {n,moved:m>0,want:Object.keys(up).length}}
/* anything else that stops this person from chatting in ICH, in words ('' = nothing found) */
async function otherWhy(uid){const g=p=>R.get(p).catch(()=>null),[b,ban,mu,ok,st,nc]=await Promise.all(['banned/'+uid,'ich2/bans/ich/'+uid,'muted/'+uid,'sec/net/ok/'+uid,'sec/net/st/'+uid,'sec/net/c'].map(g));
  if(b===true)return 'their own account is suspended';if(ban!=null)return 'they’re banned from ICH chat themselves';if(typeof mu==='number'&&mu>now())return 'they’re timed out themselves for '+fmtLeft(mu-now());
  const on=k=>{const v=+(nc&&nc[k]);return v>0&&v<=now()};
  if(!ok&&st&&on('vpn')&&st.v===1)return 'the VPN check stops them (press Allow under VPNs & fake devices)';if(!ok&&st&&on('dev')&&st.d===1)return 'the fake device check stops them (press Allow under VPNs & fake devices)';return ''}
/* still punished some other way? then keep their browsers locked */
async function stillPunished(uid){try{const [b,ban,mu]=await Promise.all([R.get('banned/'+uid),R.get('ich2/bans/ich/'+uid),R.get('muted/'+uid)]);return b===true||ban!=null||(typeof mu==='number'&&mu>now())}catch(_){return true}}
const later=(fn,ms)=>setTimeout(()=>{Promise.resolve().then(fn).catch(e=>console.warn('[guardian]',e))},ms||1500);
{const St=S(),off=OFF;
  const _mute=St.muteMember;St.muteMember=function(sid,target){const r=_mute.apply(this,arguments);
    if(sid===off()&&r&&r.ok)later(async()=>{const v=await R.get('muted/'+target);if(typeof v==='number'&&v>now())await lockFor(target,v)},2500);return r};
  const _unmute=St.unmuteMember;St.unmuteMember=function(sid,target){const r=_unmute.apply(this,arguments);
    if(sid===off()&&r&&r.ok)later(async()=>{if(!(await stillPunished(target)))await unlockFor(target)},2500);return r};
  const _ban=St.banMember;St.banMember=function(sid,target){const r=_ban.apply(this,arguments);
    if(sid===off()&&r&&r.ok&&isBanner(St.meId()))later(()=>lockFor(target,0),2500);return r};
  const _unban=St.unbanMember;St.unbanMember=function(sid,target){const r=_unban.apply(this,arguments);
    if(sid===off()&&r&&r.ok)later(async()=>{if(!(await stillPunished(target)))await unlockFor(target)},2500);return r};
  if(St.suspendAccount){const _sus=St.suspendAccount;St.suspendAccount=async function(target){const rec=await _sus.apply(this,arguments);later(()=>lockFor(target,rec&&rec.until||0),800);return rec}}
  if(St.unsuspendAccount){const _uns=St.unsuspendAccount;St.unsuspendAccount=async function(target){const r=await _uns.apply(this,arguments);later(async()=>{if(!(await stillPunished(target)))await unlockFor(target)},1500);return r}}
  if(St.ownerDeleteAccount){const _del=St.ownerDeleteAccount;St.ownerDeleteAccount=function(actor,target){const r=_del.apply(this,arguments);if(r&&r.ok)later(()=>lockFor(target,0),1500);return r}}}

/* which accounts share a browser with this one (staff only: the database refuses everyone else) */
async function linked(uid){uid=String(uid);const ds=await devicesOf(uid),out=new Map();
  await Promise.all(ds.map(async d=>{const v=await R.get(EV+'dl/'+d).catch(()=>null);Object.keys(v||{}).forEach(id=>{if(id!==uid){const x=out.get(id)||{id,n:0,at:0};x.n++;x.at=Math.max(x.at,+v[id]||0);out.set(id,x)}})}));
  const locks=await Promise.all(ds.map(d=>R.get(EV+'dk/'+d).catch(()=>null)));
  return {devices:ds.length,locked:locks.filter(active).length,accounts:[...out.values()].sort((a,b)=>b.at-a.at)}}

/* ---------------- raids: detected by any ICH staff member's page ---------------- */
async function lockdown(min){const until=min>0?now()+Math.min(min,355)*6e4:0;await R.update({'sec/cfg/lockUntil':until});return until}
let raidStarted=false;
function raidWatch(me){if(raidStarted)return;raidStarted=true;const seen=[];
  G.subs.push(()=>{raidStarted=false;seen.length=0});
  /* 1. a burst of sign-ups: 8 new accounts within 5 minutes */
  listen('counters/userId',v=>{v=+v||0;if(!v)return;const t=Date.now();seen.push([t,v]);while(seen.length&&t-seen[0][0]>5*6e4)seen.shift();
    if(seen.length>1&&v-seen[0][1]>=8)trigger('a burst of new accounts ('+(v-seen[0][1])+' in '+Math.max(1,Math.round((t-seen[0][0])/6e4))+' min)')});
  /* 2. many new accounts posting in ICH: 5 different ones within 2 minutes */
  const recent=new Map();let scanT=0;ICH.IDB.onChange(st=>{if(st!=='messages'||scanT||!G.started||!isStaff(G.me))return;scanT=setTimeout(scan,2000)});
  function scan(){scanT=0;const top=+((seen[seen.length-1]||[])[1])||0;if(!top)return;const t=Date.now();
    const off=OFF();ICH.IDB.all('messages').forEach(m=>{if(!m||m.failed||m.local||!m.at||t-(m.at-skew())>2*6e4)return;const c=S().channel(m.chId);if(!c||c.serverId!==off)return;
      const a=String(m.authorId);if(isStaff(a)||!(+a>top-40))return;recent.set(a,m.at)});
    recent.forEach((at,a)=>{if(t-(at-skew())>2*6e4)recent.delete(a)});
    if(recent.size>=5)trigger(recent.size+' new accounts posting in ICH at once')}}
let lastTrig=0;
async function trigger(why){if(lockOn()||Date.now()-lastTrig<10*6e4)return;lastTrig=Date.now();
  try{await lockdown(RAID_MIN);ICH.toast('Raid protection: '+why+'. Lockdown is on for '+RAID_MIN+' minutes (no new accounts; accounts under 6 hours can’t post in ICH). End it from the ICH server menu.','ok')}catch(e){lastTrig=0}}

/* the ICH server menu: staff can start / end a lockdown */
{const _menu=A.serverMenu;A.serverMenu=function(el){const sid=el&&el.dataset&&el.dataset.id;
  if(sid!==OFF()||!isStaff(S().meId()))return _menu.apply(this,arguments);
  const M=ICH.menu,_of=M.openFor;M.openFor=function(anchor,items,o){M.openFor=_of;const on=lockOn();
    const add=[{sep:1},on?{label:'End Raid Lockdown',icon:'lock',onClick:async()=>{try{await lockdown(0);ICH.toast('Lockdown ended','ok')}catch(e){ICH.toast(G.lockdown?'Lockdown is switched on in Security Center (owners).':'The database refused that.','err')}}}
      :{label:'Raid Lockdown (30 min)',icon:'lock',danger:true,onClick:async()=>{try{await lockdown(RAID_MIN);ICH.toast('Lockdown on for 30 minutes: no new accounts, and accounts under 6 hours old can’t post in ICH.','ok')}catch(e){ICH.toast('The database refused that.','err')}}}];
    return _of.call(M,anchor,(items||[]).concat(add),o)};
  try{return _menu.apply(this,arguments)}finally{M.openFor=_of}}}


/* ---------------- Owner Tools: "Ban evasion & raids" card + "Same browser" on each account ---------------- */
const P={at:0,loading:false,locks:null,c:{},link:new Map(),busy:'',inn:null,innAt:0,innBusy:false,q:''};
const isOwnerMe=()=>{const me=String(S().meId());return me===SUPER||R.isOwnerId(me)};
const nm=id=>{const u=S().user(String(id));return u?esc(S().displayName(String(id))):'#'+esc(id)};
const rerender=()=>{if(ICH.route&&ICH.route.page==='settings')ICH.render()};
async function loadPanel(){if(P.loading)return;P.loading=true;P.at=Date.now();
  try{const [dk,c]=await Promise.all([R.get(EV+'dk').catch(()=>null),R.get(EV+'c').catch(()=>null)]);P.c=c||{};
    P.locks=Object.entries(dk||{}).filter(([,l])=>active(l)).map(([d,l])=>Object.assign({d},l));
    const by=new Map();P.locks.forEach(l=>{const k=String(l.u);const x=by.get(k)||{u:k,t:l.t,n:0,at:l.at};x.n++;if(+l.t===0||(+x.t!==0&&+l.t>+x.t))x.t=l.t;by.set(k,x)});
    P.byUser=[...by.values()].sort((a,b)=>(b.at||0)-(a.at||0));P.byUser.forEach(x=>R.wantUser(x.u))}
  finally{P.loading=false;rerender()}}
/* people who can't chat only because of somebody else: on a locked browser right now, not punished themselves */
async function pool(list,n,fn){const q=list.slice();await Promise.all(Array.from({length:n},async()=>{while(q.length){const x=q.shift();try{await fn(x)}catch(_){}}}))}
async function findInnocent(){if(P.innBusy)return;P.innBusy=true;P.innAt=Date.now();rerender();
  try{const dk=await R.get(EV+'dk')||{},locked=Object.entries(dk).filter(([,l])=>active(l)),who=new Map(),homes=new Map(),bad=new Map(),rows=[];
    await pool(locked,8,async([d,l])=>{Object.keys(await R.get(EV+'dl/'+d)||{}).forEach(id=>{if(!isStaff(id))(who.get(id)||who.set(id,[]).get(id)).push([d,String(l.u)])})});
    await pool([...new Set(locked.map(x=>String(x[1].u)))],6,async u=>{const p=await stillPunished(u);bad.set(u,p);homes.set(u,p?await homeOf(u):new Set())});
    await pool([...who.keys()],8,async id=>{const dv=await R.get(EV+'dv/'+id),x=dv&&who.get(id).find(e=>e[0]===dv.d);if(!x)return;
      if(bad.has(id)?bad.get(id):await stillPunished(id))return;if(await R.get('users/'+id+'/deleted').catch(()=>null)===true)return;if(String(S().meId())===SUPER&&await R.get('sec/net/ok/'+id).catch(()=>null))return;
      rows.push({id,u:x[1],at:+dv.at||0,home:x[1]!==id&&homes.get(x[1]).has(x[0])})});
    rows.sort((a,b)=>a.home-b.home||b.at-a.at);rows.forEach(r=>{R.wantUser(r.id);R.wantUser(r.u)});P.inn=rows}
  catch(e){console.warn('[guardian]',e&&e.message);P.inn=P.inn||[];ICH.toast('Couldn’t read the locks. Try again.','err')}finally{P.innBusy=false;rerender()}}
function innHtml(){if(!P.innAt)setTimeout(findInnocent,0);const l=P.inn||[],easy=l.filter(r=>!r.home).length;
  return '<h4 style="margin-top:14px">'+icon('lock',16)+' Locked, but not punished'+(l.length?' ('+l.length+')':'')+' <button class="lnk" data-act="gdFind">Refresh</button></h4>'+
    '<p class="muted" style="margin:0 0 8px">People who can’t chat in ICH only because someone else was punished on their browser. The punished account stays punished.</p>'+
    '<div style="display:flex;gap:8px;margin:0 0 8px"><input class="input" id="gdName" placeholder="Username to unlock" value="'+esc(P.q)+'" autocomplete="off" aria-label="Account to unlock"><button class="btn primary" data-act="gdName">Unlock</button></div>'+
    (l.length?(easy>1?'<button class="btn primary sm" style="margin:0 0 8px" data-act="gdFreeAll">Unlock all '+easy+'</button>':'')+
      '<div class="ot-list" id="gdInn">'+l.slice(0,200).map(r=>'<div class="ot-li"><span class="ot-who" style="flex:1;min-width:0;max-width:none"><b>'+nm(r.id)+'</b><small>'+(r.u===r.id?'an old lock of their own':'because of '+nm(r.u)+(r.home?' · <b style="color:#f0b232">same browser as the punished account</b>':''))+'</small></span><button class="btn secondary sm" data-act="gdFree" data-u="'+esc(r.id)+'">Unlock</button></div>').join('')+'</div>'
      :'<p class="muted pad">'+(P.innBusy||!P.inn?'Checking…':'Nobody is locked because of someone else.')+'</p>')}
const AGES=[[0,'Off'],[600000,'10 minutes (default)'],[1800000,'30 minutes'],[3600000,'1 hour'],[21600000,'6 hours'],[86400000,'1 day'],[259200000,'3 days']];
function panelHtml(){if(!isStaff(S().meId()))return '';if(!P.locks||Date.now()-P.at>20000)loadPanel();
  const own=isOwnerMe(),on=lockOn(),devOn=P.c.dev!==false,age=typeof P.c.age==='number'?P.c.age:AGE_DEF;
  let h='<section class="sc"><div class="ot-card"><h4>'+icon('shield',16)+' Ban evasion &amp; raids (ICH only)</h4>'+
    '<div class="ot-note">'+icon('info',16)+' Checked by the database rules. A timeout, ICH ban or suspension also locks every <b>browser</b> that account used, so its alts on those browsers can’t chat in ICH either. It goes by browser, never by network, so a school or a house is never blocked because of one person. DMs and other servers are never affected. Staff are never locked.</div>'+
    '<div class="sc-row"><span><b>Raid lockdown '+(on?'<span class="chip bad">ON</span>':'<span class="chip">off</span>')+'</b><small>'+(on?(G.lockdown?'Switched on in Security Center below.':'Ends in '+fmtLeft(G.lockUntil-now())+'.')+' ':'')+'No new accounts can be made, and accounts under 6 hours old can’t post in ICH. Turns itself on for 30 minutes when a staff member’s page sees a burst of new accounts.</small></span><span class="ot-btns" style="display:flex;flex-direction:row;flex-wrap:nowrap;gap:6px;flex:none">'+
      (on&&!G.lockdown?'<button class="btn secondary sm" data-act="gdRaid" data-m="0">End</button>':'')+(on?'':'<button class="btn danger sm" data-act="gdRaid" data-m="30">30 min</button><button class="btn secondary sm" data-act="gdRaid" data-m="120">2 h</button><button class="btn secondary sm" data-act="gdRaid" data-m="355">6 h</button>')+'</span></div>'+
    '<label class="sc-row'+(own?'':' dis')+'"><span><b>Browser locks</b><small>Off = only the punished account itself is blocked (alts on the same browser can chat). Owners only.</small></span><button type="button" class="sc-sw'+(devOn?' on':'')+'" '+(own?'':'disabled ')+'data-act="gdDev" aria-pressed="'+devOn+'"><i></i></button></label>'+
    '<div class="sc-row'+(own?'':' dis')+'"><span><b>New accounts in ICH</b><small>How old an account must be before it can chat in ICH (6 hours during a lockdown). Accounts made before v1.16'+(+P.c.from>0?' (numbers below '+esc(String(P.c.from))+')':'')+' aren’t affected. Owners only.</small></span><select class="input sc-sel" '+(own?'':'disabled ')+'data-act="gdAge">'+AGES.map(([v,l])=>'<option value="'+v+'"'+(v===age?' selected':'')+'>'+l+'</option>').join('')+'</select></div>'+
    '<h4 style="margin-top:14px">'+icon('lock',16)+' Locked browsers <button class="lnk" data-act="gdReload">Refresh</button></h4>'+
    (P.byUser&&P.byUser.length?'<div class="ot-list">'+P.byUser.map(x=>'<div class="ot-li"><span class="ot-who"><b>'+nm(x.u)+'</b><small>'+x.n+' browser'+(x.n>1?'s':'')+' · '+(+x.t?'ends in '+fmtLeft(x.t-now()):'until lifted')+'</small></span><button class="btn secondary sm" data-act="gdLift" data-u="'+esc(x.u)+'">Lift</button></div>').join('')+'</div>'
      :'<p class="muted pad">'+(P.byUser?'No browsers are locked.':'Loading…')+'</p>')+innHtml()+'</div></section>';
  return h}
function cardHtml(id){id=String(id);if(!isStaff(S().meId())||isStaff(id))return '';const L=P.link.get(id);
  if(!L||Date.now()-L.at>30000){P.link.set(id,Object.assign({},L||{},{at:Date.now()}));linked(id).then(r=>{P.link.set(id,Object.assign(r,{at:Date.now()}));r.accounts.forEach(a=>R.wantUser(a.id));rerender()},()=>{})}
  const r=L&&L.accounts?L:null;
  return '<div class="ot-note">'+icon('compass',16)+' <b>Same browser:</b> '+(!r?'checking…':r.devices?(r.accounts.length?r.accounts.slice(0,12).map(a=>'<button class="lnk" data-act="otPick" data-id="'+esc(a.id)+'">'+nm(a.id)+'</button>').join(', ')+(r.accounts.length>12?' and '+(r.accounts.length-12)+' more':''):'no other accounts')+' · '+r.devices+' browser'+(r.devices>1?'s':'')+(r.locked?', '+r.locked+' locked from ICH':''):'no browsers on record yet (they haven’t signed in since v1.16)')+
    (r&&r.devices?' <span class="ot-btns" style="display:inline-flex;margin-left:6px">'+(r.locked?'<button class="btn secondary sm" data-act="gdUnlock" data-u="'+esc(id)+'">Unlock browsers</button>':isBanner(S().meId())?'<button class="btn secondary sm" data-act="gdLock" data-u="'+esc(id)+'">Lock their browsers from ICH</button>':'')+'</span>':'')+'</div>'}
A.gdRaid=async el=>{const m=+el.dataset.m||0;try{await lockdown(m);ICH.toast(m?'Lockdown on for '+(m>=60?Math.round(m/60)+' h':m+' min'):'Lockdown ended','ok')}catch(e){ICH.toast('The database refused that.','err')}setTimeout(rerender,400)};
A.gdDev=async()=>{if(!isOwnerMe())return;const off=P.c.dev!==false;try{await R.update({[EV+'c/dev']:off?false:null});P.c.dev=off?false:undefined;ICH.toast(off?'Browser locks are off':'Browser locks are on','ok')}catch(e){ICH.toast('The database refused that.','err')}rerender()};
ICH.on(document,'change','[data-act="gdAge"]',async el=>{if(!isOwnerMe())return;const v=+el.value;try{await R.update({[EV+'c/age']:v===AGE_DEF?null:v});P.c.age=v===AGE_DEF?undefined:v;ICH.toast('Saved','ok')}catch(e){ICH.toast('The database refused that.','err')}});
A.gdReload=()=>{P.at=0;loadPanel()};
A.otPick=el=>{if(ICH.ownerLookup)ICH.ownerLookup(el.dataset.id)};
const many=n=>n+' browser'+(n===1?'':'s');
const fresh=u=>{if(u)P.link.delete(String(u));P.at=0;loadPanel();findInnocent()};
/* the list of punished accounts: everything that account locked */
A.gdLift=async el=>{const u=el.dataset.u,n=await unlockFor(u);if(n){/* somebody else's lock on them as well? */if(!(await stillPunished(u))&&(await locksOn(u)).length)return A.gdFree(el);ICH.toast('Lifted ('+many(n)+')','ok');return fresh(u)}return A.gdFree(el)};
/* one person, whoever caused the lock */
A.gdFree=async el=>{const u=String(el.dataset.u),name=S().displayName(u);if(P.busy)return;P.busy=u;
  try{const locks=await locksOn(u),own=locks.some(l=>l.u===u)&&await stillPunished(u);
    if(own){ICH.toast(name+' is locked because of their own punishment: '+(await otherWhy(u)||'lift that first')+'.','err');return}
    const h=locks.find(l=>l.home&&l.mine);let how='share';
    if(h){how=await askHow(u,h.u);if(!how)return}
    const r=await freePerson(u,how,locks),w=await otherWhy(u);
    if(r.n<r.want)ICH.toast('The database refused to unlock '+(r.want-r.n===r.want?'it':'some of them')+'.','err');
    else if(w)ICH.toast((r.n||r.moved?'Unlocked, but ':'No browser lock on '+name+', but ')+w+'.','err');
    else ICH.toast(r.n||r.moved?name+' can chat in ICH again'+(r.n?' ('+many(r.n)+' unlocked)':''):'Nothing is stopping '+name+' from chatting in ICH. Ask them to reload the page.','ok');
    fresh(u)}
  catch(e){ICH.toast('That didn’t work. Try again.','err')}finally{P.busy=''}};
function askHow(u,by){return new Promise(res=>{let out=null;const sup=String(S().meId())===SUPER,a=esc(S().displayName(u)),b=esc(S().displayName(by));
  const m=ICH.modal.open({title:'Is this '+S().displayName(u)+'’s browser?',cls:'sm',html:'<p class="md-p"><b>'+a+'</b> was last signed in on the browser that <b>'+b+'</b> uses, and '+b+' is punished.</p>'+
      (sup?'<button class="btn primary" style="width:100%;margin-top:8px" data-how="moved">No, '+a+' was hacked</button><p class="muted" style="margin:6px 0 12px">Frees '+a+'’s account. '+b+'’s browser stays locked. '+a+' should change their password.</p>':'')+
      '<button class="btn secondary" style="width:100%" data-how="share">Yes, they share it</button><p class="muted" style="margin:6px 0 0">Unlocks that browser. '+b+' could use another account on it.</p>',
    footer:'<button class="btn ghost" data-close>Cancel</button>',mount:(el,close)=>{el.querySelectorAll('[data-how]').forEach(x=>x.onclick=()=>{out=x.dataset.how;close()})},onClose:()=>res(out)});return m})}
A.gdFreeAll=async()=>{const l=(P.inn||[]).filter(r=>!r.home);if(!l.length||P.busy)return;
  if(!await ICH.modal.confirm({title:'Unlock '+l.length+' people?',text:'They aren’t punished themselves. One of them could still be a second account of somebody who is, so look through the list first. People on the same browser as the punished account aren’t included.',ok:'Unlock all'}))return;
  P.busy='all';let n=0;try{await pool(l,4,async r=>{const x=await freePerson(r.id,'share');if(x.n>=x.want)n++})}finally{P.busy=''}ICH.toast('Unlocked '+n+' of '+l.length+' people',n===l.length?'ok':'err');P.link.clear();fresh()};
A.gdFind=()=>findInnocent();
A.gdName=async()=>{const q=((document.getElementById('gdName')||{}).value||'').trim();if(!q)return ICH.toast('Type a username.','err');const id=await ICH.findAccount(q);
  if(!id)return ICH.toast('No account called '+q+'. Use their @username.','err');if(isStaff(id))return ICH.toast('Staff are never locked.','ok');P.q='';const f=document.getElementById('gdName');if(f)f.value='';R.wantUser(String(id));for(let i=0;i<20&&!S().user(String(id));i++)await new Promise(r=>setTimeout(r,100));return A.gdFree({dataset:{u:String(id)}})};
document.addEventListener('input',e=>{if(e.target&&e.target.id==='gdName')P.q=e.target.value});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='gdName'){e.preventDefault();A.gdName()}});
A.gdUnlock=A.gdLift;
A.gdLock=async el=>{const u=el.dataset.u;if(!await ICH.modal.confirm({title:'Lock '+S().displayName(u)+'’s browsers?',text:'Every account on the browsers this account used can’t chat in ICH until you lift it. DMs and other servers keep working.',ok:'Lock',danger:true}))return;
  const n=await lockFor(u,0);ICH.toast(n?'Locked '+n+' browser'+(n>1?'s':''):'Couldn’t lock (no browsers on record, or the database refused).',n?'ok':'err');P.link.delete(u);P.at=0;rerender()};
if(ICH.ownerPage){const OP=ICH.ownerParts=ICH.ownerParts||{};if(OP.security){OP.__guard=panelHtml}else OP.security={label:'Security',icon:'lock',order:3,html:panelHtml}}

/* anti-hack: the classic "paste this in the console" account theft (it can hand over your sign-in) */
setTimeout(()=>{try{console.log('%cStop!','color:#ed4245;font:800 44px sans-serif;-webkit-text-stroke:1px #000');
  console.log('%cThis is a browser feature for developers. If someone told you to copy and paste something here, it’s a scam: it can give them your Itsuki’s Chat Hub account.','font:16px sans-serif')}catch(_){}},2500);

/* v1.20.3 IP record for legal requests (sec/ip/<id>, only account 3000 can read it): the address an account is made from (s),
   the first one seen for older accounts (f) and the latest (l). Looked up with ipify (school filters may block it: then it's
   simply skipped and tried again next time). */
async function myIp(){const tries=[['https://api.ipify.org?format=json','j'],['https://api64.ipify.org?format=json','j'],['https://www.cloudflare.com/cdn-cgi/trace','t']];
  for(const [u,k] of tries){try{const ac=new AbortController(),t=setTimeout(()=>ac.abort(),6000);const x=await fetch(u,{cache:'no-store',signal:ac.signal});clearTimeout(t);if(!x.ok)continue;
      const ip=k==='j'?String((await x.json()).ip||''):((/(?:^|\n)ip=([^\n]+)/.exec(await x.text())||[])[1]||'');if(/^[0-9a-fA-F:.]{3,45}$/.test(ip))return ip}catch(_){}}return null}
async function ipNote(me,kind){me=String(me||'');if(!me)return;const ip=await myIp();if(!ip)return;const b='sec/ip/'+me+'/';
  if(kind==='s'){try{await R.update({[b+'s']:ip,[b+'sa']:SV})}catch(_){}return}
  const fk='ich-ipf:'+me;let had=false;try{had=localStorage.getItem(fk)==='1'}catch(_){}
  if(!had){try{await R.update({[b+'f']:ip,[b+'fa']:SV})}catch(_){}try{localStorage.setItem(fk,'1')}catch(_){}}
  const lk='ich-ipl:'+me;let last='';try{last=sessionStorage.getItem(lk)||''}catch(_){}if(last===ip)return;
  try{await R.update({[b+'l']:ip,[b+'la']:SV});sessionStorage.setItem(lk,ip)}catch(_){}}
ICH.ipNote=ipNote;
async function ipOf(id){try{return await R.get('sec/ip/'+id)}catch(_){return null}}
/* v1.20.3: just the browser lock (no new-account wait): used to stop reactions in ICH while locked */
function lockWhy(){const me=String(S().meId()||'');if(!me||isStaff(me)||me!==String(R.me)||okd())return null;if(G.c.dev!==false&&active(G.lk))return 'This browser is locked from chatting in Itsuki’s Chat Hub '+(+G.lk.t?'for '+fmtLeft(+G.lk.t-now()):'until staff lift it')+', so you can’t react there either.';return null}
ICH.Guardian=Object.assign(ICH.Guardian||{},{ipOf,myIp,fmtLeft,lockWhy,cardHtml,panelHtml,deviceKey,lockFor,unlockFor,locksOn,freePerson,clear,linked,lockdown,whyNot,state:G,active,lockOn,diagnose});
})();
