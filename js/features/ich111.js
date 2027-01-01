/* js/features/ich111.js - v1.11 additions.
 *   moderation     ICH staff moderate from anyone's profile, right-click menu and member row. What each rank may do:
 *                    Mod   - time out, delete messages
 *                    Admin - time out, ban from ICH chat
 *                    Owner - time out, ban from ICH chat, delete messages, suspend / delete accounts
 *                    3000  - everything, and the only one who gives Orbs, Nitro, staff roles and cosmetics
 *                  (the database rules enforce the same split; this file only decides what the menus offer)
 *   chat locks     a timeout / ICH ban / suspension is remembered by this browser, so switching to another account doesn't
 *                  get around it: nobody on this browser can post in ICH until it runs out or that account is unbanned
 *   ICH channels   #polls (polls only), #promote-your-server and #suggestions (1 message every 6 hours each)
 *   invites        clicking an invite link joins the server straight away (no launcher, no extra Join button)
 *   Christmas      the tree icon (v1.12: the event page moved to xmas.js)
 *   extra password an optional 6-digit code asked for at every sign-in (checked by the backend, required by the rules)
 *   boosts         Nitro includes 2 Server Boosts you can put on any server
 *   layout         the sidebar and the member / profile panel can be resized by dragging their edge */
(function(){
'use strict';
const ICH=window.ICH;const {$,esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,A=ICH.actions;
const ONLINE=ICH.MODE==='online';
const R=()=>ICH.Remote;
const OFF=()=>(ICH.CONFIG&&ICH.CONFIG.OFFICIAL_SERVER)||'ich';
const SUPER=String(ICH.SUPER_ID||'3000');
const skew=()=>ONLINE&&R()?(+R().skew||0):0;
const fail=e=>({ok:false,error:e});
const ui=()=>ICH.ui;
/* v1.26.1: rounded up to whole minutes FIRST. 5 h 59 min 58 s was cut to 5 h, and its "60 minutes" to 0: "5h 0m" right after posting */
const fmtLeft=ms=>{const t=Math.max(1,Math.ceil(Math.max(0,ms)/6e4)),d=Math.floor(t/1440),h=Math.floor(t%1440/60),m=t%60;return d?d+'d '+h+'h':h?h+'h '+m+'m':m+'m'};
const whenTxt=t=>new Date(t).toLocaleString([],{dateStyle:'medium',timeStyle:'short'});

/* =============================== ICH staff ranks =============================== */
function ichRole(id){id=String(id||'');if(!id)return null;if(id===SUPER)return 'super';
  if(!ONLINE)return S().isOwner&&S().isOwner(id)?'owner':null;
  const r=R();if(!r||!r.isOwnerId)return null;if(r.isOwnerId(id))return 'owner';if(r.isAdminId(id))return 'admin';if(r.isModId(id))return 'mod';return null}
const RANK={super:4,owner:3,admin:2,mod:1};
const CAN={mute:['mod','admin','owner','super'],deleteMsgs:['mod','owner','super'],icBan:['admin','owner','super'],suspend:['owner','super'],deleteAcct:['owner','super'],grant:['super']};
const can=(what,actor)=>!!CAN[what]&&CAN[what].includes(ichRole(actor||S().meId()));
const outranks=(a,t)=>(RANK[ichRole(a)]||0)>(RANK[ichRole(t)]||0);
ICH.ichRole=ichRole;ICH.ichCan=can;ICH.ichOutranks=outranks;

/* =============================== moderation menu =============================== */
const suspCache=new Map();
async function suspOf(id){if(!ONLINE||!can('suspend'))return null;const c=suspCache.get(id);if(c&&Date.now()-c.at<20e3)return c.v;
  let v=null;try{v=await Promise.race([S().suspensionOf(id),new Promise(r=>setTimeout(()=>r(undefined),900))])}catch(_){}
  if(v!==undefined)suspCache.set(id,{at:Date.now(),v});return v||null}
function modItems(t,sp){const me=S().meId();t=String(t);if(!ONLINE||!t||t===me)return [];const role=ichRole(me);if(!role)return [];
  const u=S().user(t)||{},nm=S().displayName(t),off=OFF();
  if(!outranks(me,t))return [{sep:1},{header:'ICH Moderation'},{label:'You can’t moderate '+(ichRole(t)?'this staff member':'this account'),icon:'shield',disabled:true}];
  const muted=S().isMuted(off,t),banned=S().isBanned(off,t),out=[{sep:1},{header:'ICH Moderation'}];
  /* v1.22.4: Server Mute / Server Deafen / Disconnect (while they're in ICH voice) */
  if(ICH.Voice&&ICH.Voice.modItems)ICH.Voice.modItems(off,t).filter(x=>!x.sep).forEach(x=>out.push(x));
  if(can('mute'))out.push(muted?{label:'Remove Timeout',icon:'clock',onClick:()=>{const r=S().unmuteMember(off,t);r.ok?ICH.toast('Timeout removed','ok'):ICH.toast(r.error,'err')}}
    :{label:'Timeout '+nm+'…',icon:'clock',danger:true,onClick:()=>ICH.Servers.modDialog(off,t,'mute')});
  if(can('deleteMsgs'))out.push({label:'Delete Their Messages…',icon:'trash',danger:true,onClick:()=>purgeDialog(t)});
  if(can('icBan'))out.push(banned?{label:'Unban From ICH Chat',icon:'ban',onClick:()=>{const r=S().unbanMember(off,t);r.ok?ICH.toast(nm+' can chat in ICH again','ok'):ICH.toast(r.error,'err')}}
    :{label:'Ban '+nm+' From ICH Chat…',icon:'ban',danger:true,onClick:()=>ICH.Servers.modDialog(off,t,'ban')});
  if(can('suspend')&&!u.deleted)out.push(sp?{label:'Unsuspend Account',icon:'lock',onClick:async()=>{try{await S().unsuspendAccount(t);suspCache.delete(t);ICH.toast(nm+' is unsuspended','ok')}catch(e){ICH.toast(e.message||'Couldn’t do that','err')}}}
    :{label:'Suspend Account…',icon:'lock',danger:true,onClick:()=>{suspCache.delete(t);A.otSuspend&&A.otSuspend({dataset:{id:t}})}});
  if(can('deleteAcct')&&!u.deleted)out.push({label:'Delete Account Forever…',icon:'trash',danger:true,onClick:()=>A.otDelete&&A.otDelete({dataset:{id:t}})});
  if(role==='super'||role==='owner')out.push({label:'Open in Owner Tools',icon:'crown',onClick:()=>ICH.ownerLookup&&ICH.ownerLookup(t)});
  return out}
ICH.modItems=modItems;
/* right-click a person anywhere (friends, DMs, chat avatars and names, member list, profile ⋯) */
if(ICH.ctx.user){const _u=ICH.ctx.user;
  ICH.ctx.user=async function(id,e,el){const me=S().meId();const sp=(ONLINE&&id!==me&&ichRole(me))?await suspOf(id):null;
    const _open=ICH.menu.open;ICH.menu.open=function(items,x,y,cls){ICH.menu.open=_open;return _open(items.concat(modItems(id,sp)),x,y,cls)};
    try{_u.call(this,id,e,el)}finally{ICH.menu.open=_open}}}
/* the official server's member list uses the same menu (moderation there is ICH moderation) */
if(ICH.ctx.member&&ONLINE){const _m=ICH.ctx.member;ICH.ctx.member=function(arg,e,el){const [sid,uid]=String(arg).split(':');if(sid===OFF())return ICH.ctx.user(uid,e,el);return _m.apply(this,arguments)}}
/* a "Moderate" button on full profiles (and the DM profile panel) for staff */
ICH.modButton=uid=>ONLINE&&String(uid)!==String(S().meId())&&ichRole(S().meId())?'<button class="btn secondary icon-only modbtn" data-act="modMenu" data-id="'+esc(uid)+'" data-tip="Moderate" aria-label="Moderate">'+icon('shield',16)+'</button>':'';
A.modMenu=async el=>{const id=el.dataset.id,sp=await suspOf(id),items=modItems(id,sp).filter(x=>!x.sep);if(!items.length)return;ICH.menu.openFor(el,items,{align:'right'})};

/* delete someone's messages that are loaded in the ICH channels */
function purgeDialog(t){const off=OFF(),nm=S().displayName(t),now=Date.now();
  const chans=S().channels(off).filter(c=>c.type!=='category'&&c.type!=='voice');
  const mine=w=>{const out=[];chans.forEach(c=>S().byChannel(c.id).forEach(m=>{if(m.authorId===String(t)&&!m.cached&&!m.failed&&!m.ephemeral&&(!w||now-m.at<=w))out.push(m)}));return out};
  const opts=[['600000','Last 10 minutes'],['3600000','Last hour'],['86400000','Last 24 hours'],['0','Everything loaded']];
  ICH.modal.open({title:'Delete '+nm+'’s messages',cls:'sm moddlg',html:'<div class="md-user">'+ui().avatar(S().user(t),40,{deco:false})+'<div><b>'+esc(nm)+'</b><small>@'+esc((S().user(t)||{}).username||'')+'</small></div></div><p class="md-p">Deletes their messages in Itsuki’s Chat Hub’s channels that are loaded on your screen (open a channel and scroll up to load older ones). This can’t be undone.</p><label class="lbl">Which messages</label><div class="to-grid">'+opts.map(([v,l],i)=>'<button class="to-opt'+(i===1?' on':'')+'" data-w="'+v+'">'+l+' <small>('+mine(+v).length+')</small></button>').join('')+'</div>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn danger" data-ok>Delete</button>',
    mount:(el,close)=>{let w=3600000;el.querySelectorAll('.to-opt').forEach(b=>b.onclick=()=>{el.querySelectorAll('.to-opt').forEach(x=>x.classList.toggle('on',x===b));w=+b.dataset.w});
      $('[data-ok]',el).onclick=async()=>{const list=mine(w);if(!list.length){close();return ICH.toast('Nothing to delete.')}
        const p={};list.slice(0,400).forEach(m=>{p['messages/'+m.chId+'/'+m.id]=null});
        try{await R().update(p);list.forEach(m=>ICH.IDB.get('messages',m.id)&&ICH.Remote.api.del('messages',m.id));close();ICH.toast('Deleted '+Math.min(400,list.length)+' message'+(list.length===1?'':'s'),'ok')}
        catch(e){ICH.toast(/denied/i.test(e&&e.message||'')?'The database refused that (staff messages can’t be deleted by mods).':'Couldn’t delete them','err')}}}})}

/* chat avatars and names open the person menu on right-click, like Discord */
if(ICH.Chat){document.addEventListener('contextmenu',e=>{const t=e.target.closest&&e.target.closest('.msg .avwrap[data-id],.msg .mname[data-id]');if(!t||!ICH.ctx.user)return;e.preventDefault();e.stopPropagation();ICH.menu.close();ICH.ctx.user(t.dataset.id,e,t)},true)}

/* =============================== chat locks (remembered by this browser) =============================== */
const LK='ich_locks_v1';
const readLocks=()=>{try{const o=JSON.parse(localStorage.getItem(LK)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch(_){return {}}};
const writeLocks=o=>{try{localStorage.setItem(LK,JSON.stringify(o))}catch(_){}};
function noteLock(id,k,until){if(!id)return;const o=readLocks(),key=id+':'+k,cur=o[key];until=Math.round(+until||0);if(cur&&cur.until===until)return;
  o[key]={id:String(id),k,until,at:Date.now(),name:String(S().displayName?S().displayName(id):id).slice(0,40)};writeLocks(o);softRefresh()}
function clearLock(id,k){const o=readLocks(),key=id+':'+k;if(!o[key])return;delete o[key];writeLocks(o);softRefresh()}
function activeLock(){const o=readLocks(),t=Date.now();let best=null,dirty=false;/* the database decides about this browser once it has answered; the notes only fill the seconds before that */const mine=(ICH.NetCheck&&ICH.NetCheck.allowed())||(ICH.Guardian&&ICH.Guardian.clear&&ICH.Guardian.clear())?String(S().meId()):null;/* v1.27.3: allowed by 3000: only my own punishment counts */
  Object.entries(o).forEach(([key,l])=>{if(!l||typeof l!=='object'||(l.until&&l.until<=t)){delete o[key];dirty=true;return}if(mine&&l.k!=='net'&&String(l.id)!==mine)return;if(!best||!l.until||(best.until&&l.until>best.until))best=l});
  if(dirty)writeLocks(o);return best}
ICH.chatLock=activeLock;ICH.noteLock=noteLock;
const LOCK_WHY={mute:'is timed out',ban:'is banned from chatting in ICH',susp:'is suspended',net:'was punished on this network'};
function lockText(l){if(l.k==='net')return 'Someone on your network was timed out, banned or suspended in Itsuki’s Chat Hub, so nobody here can chat in ICH for '+fmtLeft(l.until-Date.now())+'. DMs and other servers still work.';const me=S().meId(),who=l.id===String(me)?'Your account':(l.name||('Account #'+l.id));
  return who+' '+(LOCK_WHY[l.k]||'is restricted')+', so nobody can chat in Itsuki’s Chat Hub from this browser '+(l.until?'for '+fmtLeft(l.until-Date.now())+' (until '+whenTxt(l.until)+')':'until it’s unbanned')+'. DMs and other servers still work.'}
let softT=0;function softRefresh(){if(softT)return;softT=setTimeout(()=>{softT=0;if(ICH.ready&&ICH.Chat&&ICH.Chat.recomposer)ICH.Chat.recomposer()},120)}
/* watch my own state */
function watchMine(){if(!ONLINE||!ICH.ready)return;const me=S().meId(),off=OFF();if(!me)return;
  const mu=S().isMuted(off,me)&&S().mute(off,me);if(mu)noteLock(me,'mute',mu.until||0);else clearLock(me,'mute');
  if(S().isBanned(off,me))noteLock(me,'ban',0);else clearLock(me,'ban');
  clearLock(me,'susp');/* v1.23.2: you're in, so you aren't suspended. This note about YOUR account was never cleared, so ICH chat stayed locked forever after an unsuspend */
  const G=ICH.Guard;if(G&&G.blocked&&G.blocked.until)noteLock('net','net',G.blocked.until-(+G.skew||0))}
ICH.IDB.onChange(st=>{if(st==='mutes'||st==='bans')watchMine()});
/* other accounts that left a lock on this browser: lift it once the database says they're free again */
async function verifyLocks(){if(!ONLINE||!ICH.ready||!R()||!R().ready)return;const o=readLocks(),me=String(S().meId());
  for(const l of Object.values(o)){if(!l||l.id===me||l.k==='net')continue;
    try{if(l.k==='mute'){const v=await R().get('muted/'+l.id);if(!(typeof v==='number'&&v>Date.now()+skew()))clearLock(l.id,'mute');else if(Math.round(v-skew())!==l.until)noteLock(l.id,'mute',v-skew())}
      else if(l.k==='ban'){const v=await R().get('ich2/bans/ich/'+l.id);if(v==null)clearLock(l.id,'ban')}
      else if(l.k==='susp'){const [b,d]=await Promise.all([R().get('banned/'+l.id),R().get('users/'+l.id+'/deleted')]);if(b!==true&&d!==true)clearLock(l.id,'susp')}}catch(_){}}}
setInterval(()=>{watchMine();verifyLocks()},60e3);
const readyTick=setInterval(()=>{if(!ICH.ready)return;clearInterval(readyTick);watchMine();setTimeout(verifyLocks,3000)},500);
ICH.onSuspended=function(me,sp){try{if(me&&me.id)noteLock(String(me.id),'susp',sp&&sp.until?sp.until-skew():0)}catch(_){}};

/* =============================== ICH channel rules in the composer =============================== */
const isPollBody=o=>!!(o&&typeof o.text==='string'&&/^\u{1F4CA} \*\*/u.test(o.text));
/* v1.14.7: one slowmode timer per channel (#promote-your-server, #suggestions), read from ich2/slow/<channel>/<me> */
const slow={};let slowGen=0;
function watchSlow(k){if(!ONLINE||!R()||!R().ready)return;if(slowGen!==R().gen){slowGen=R().gen;Object.keys(slow).forEach(x=>{try{slow[x].off&&slow[x].off()}catch(_){}delete slow[x]})}const w=slow[k]||(slow[k]={at:null,asked:false,off:null});if(w.asked)return;w.asked=true;
  try{const FB=R().FB;w.off=FB.onValue(FB.ref(R().db,'ich2/slow/'+k+'/'+S().meId()),s=>{const v=s.val();w.at=typeof v==='number'?v-skew():0;softRefresh()},()=>{w.at=0})}catch(_){w.at=0}}
const slowAt=k=>(slow[k]&&slow[k].at)||0;
function gate(ctx){const c=ctx.ch;if(!c||c.serverId!==OFF())return null;const me=S().meId(),role=ichRole(me);
  if(ONLINE&&!role){const l=activeLock();if(l)return lockText(l)}/* staff are never locked by someone else's punishment */
  if(c.pollsOnly)return {custom:'<div class="cin special-bar"><span class="sb-ic">'+icon('chart',20)+'</span><span class="sb-t"><b>#'+esc(c.name)+' only takes polls.</b><small>'+(c.staffPolls?'Polls from the staff: ask everyone something. Only staff make polls here; everyone votes.':'Ask the community something. Everyone can vote; results show after you vote.')+'</small></span><button class="btn primary sm" data-act="createPoll">Create Poll</button></div>'};
  if(c.slow&&ONLINE&&!role){/* v1.24.0: no wait for mods and admins either */watchSlow(c.id);if(slowAt(c.id)){const left=Math.min(c.slow,slowAt(c.id)+c.slow-Date.now());if(left>0)return 'Slowmode is on in #'+c.name+'. You can post again in '+fmtLeft(left)+'.'}}
  return null}
function note(ctx){const c=ctx.ch;if(!c||c.serverId!==OFF())return '';
  if(c.slow&&ONLINE&&ichRole(S().meId()))return '<div class="cnote">'+icon('shield',14)+' Members can post here once every '+Math.round(c.slow/36e5)+' hours. You’re staff, so you can reply as often as you need.</div>';
  if(c.slow)return '<div class="cnote">'+icon('clock',14)+' Slowmode: 1 message every '+Math.round(c.slow/36e5)+' hours. '+esc(c.hint||'Make it count: your server, what it’s about, and the invite link.')+'</div>';
  if(c.gamenight)return ICH.GameNight?ICH.GameNight.card():'';
  if(c.art)return '<div class="cnote">'+icon('palette',14)+' Your own work only, and credit anyone who helped. Same rules as #general: no NSFW. Press + to attach a picture.</div>';
  if(c.yt)return '<div class="cnote">'+icon('video',14)+' Paste a YouTube link and say why it’s worth watching. Nothing NSFW or gory. Same rules as #general.</div>';
  if(c.anime)return '<div class="cnote">'+icon('sparkle',14)+' Anime and manga talk. Hide spoilers like ||this||, and no NSFW. Same rules as #general.</div>';
  if(c.music)return '<div class="cnote">'+icon('music',14)+' One song or playlist per message, with what you like about it. Same rules as #general.</div>';
  if(c.spam)return '<div class="cnote">'+icon('sparkle',14)+' Spam channel: post as much as you like, e.g. to unlock the Christmas Wheel. Slurs, threats, NSFW, doxxing and raids are still not allowed.</div>';
  if(c.semi)return '<div class="cnote">'+icon('shield',14)+' Semi-moderated: looser rules here. Slurs, threats, NSFW, doxxing and raids are still not allowed.</div>';
  return ''}
if(ICH.Chat){ICH.Chat.gate=gate;ICH.Chat.note=note;setInterval(()=>{if(ICH.route&&ICH.route.page==='server'){const c=S().channel(ICH.route.b);if(c&&c.slow)softRefresh()}},30e3)}
/* the same checks when sending (the database refuses these too) */
/* v1.18.12: in ICH only mods and up (v1.21.3; Nitro used to too) can ping @everyone / @here. Everyone's page checks the AUTHOR
   before it highlights or notifies, so a modified page can't get around it; the author is told when theirs won't ping. */
{const St=S(),_can=St.can;const live=()=>ONLINE&&ICH.Remote&&ICH.Remote.canEveryone?ICH.Remote:null;
  const _ok=St.everyoneOk;St.everyoneOk=function(sid,u){const R=live();if(sid===OFF()&&R)return R.canEveryone(u);return _ok.apply(this,arguments)};
  St.can=function(sid,u,p){const R=live();if(p==='mentionEveryone'&&sid===OFF()&&R)return R.canEveryone(u);return _can.apply(this,arguments)}}
{const _send=S().sendMessage;S().sendMessage=function(chId,o){const r=_send.apply(this,arguments);try{const c=S().channel?S().channel(chId):null;
  if(r&&r.ok&&c&&c.serverId===OFF()&&o&&/(^|[^\w@])@(everyone|here)(?![\w-])/i.test(String(o.text||''))&&!S().everyoneOk(OFF(),S().meId()))
    ICH.toast('Sent, but @everyone / @here didn’t notify anyone: in Itsuki’s Chat Hub only staff can ping everyone.','err')}catch(_){}return r}}
{const _send=S().sendMessage;S().sendMessage=function(chId,o){const c=S().channel?S().channel(chId):null;
  if(c&&c.serverId===OFF()){if(c.pollsOnly&&!isPollBody(o))return fail('Only polls can be posted in #'+c.name+'. Use Create Poll.');
    const g=gate({ch:c});if(g&&!(c.pollsOnly&&typeof g==='object'))return fail(typeof g==='string'?g:'You can’t post here right now.');
    if(c.slow&&ONLINE){const r=_send.call(this,chId,o);if(r&&r.ok){watchSlow(c.id);if(slow[c.id])slow[c.id].at=Date.now()}return r}}
  return _send.call(this,chId,o)}}

/* =============================== invite links join straight away =============================== */
const INV=/#\/invite\/([A-Za-z0-9_-]{4,40})/;
const joining=new Set();
async function joinCode(code){if(!ICH.ready||joining.has(code))return;joining.add(code);setTimeout(()=>joining.delete(code),4000);
  const link=S().inviteLink?S().inviteLink(code):code;
  try{if(ONLINE&&ICH.loadInvite){const g=await ICH.loadInvite(code);if(!g)return ICH.toast('That invite is invalid or has expired.','err')}}catch(_){}
  const p=S().previewInvite(ONLINE?link:code)||{};const s=p.server;
  if(s&&S().isMember(s.id,S().meId())){A.openServer({dataset:{id:s.id}});return}
  if(p.state==='banned')return ICH.toast('You’re banned from '+(s?s.name:'that server')+'.','err');
  if(p.state&&p.state!=='ok')return ICH.toast(p.state==='expired'?'That invite has expired.':p.state==='maxed'?'That invite has been used up.':'That invite is invalid.','err');
  ICH.toast('Joining '+(s?s.name:'the server')+'…');
  const r=S().joinByInvite(ONLINE?link:code);if(r&&r.ok===false)return ICH.toast(r.error||'Couldn’t join','err');
  if(r&&!r.pending&&r.server){ICH.toast('Joined '+r.server.name,'ok');A.openServer({dataset:{id:r.server.id}})}}
ICH.joinInviteCode=joinCode;
document.addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey)return;const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const m=INV.exec(a.getAttribute('href')||'');if(!m)return;
  e.preventDefault();e.stopPropagation();joinCode(m[1])},true);
/* links handed over by the launcher or typed into the address bar join too */
if(ICH.Servers&&ICH.Servers.invitePreview){const _p=ICH.Servers.invitePreview;ICH.Servers.invitePreview=function(raw){const m=INV.exec(String(raw||''))||/^([A-Za-z0-9_-]{4,40})$/.exec(String(raw||''));if(m&&ICH.ready){joinCode(m[1]);return}return _p.apply(this,arguments)}}
window.addEventListener('hashchange',()=>{const m=/^#\/invite\/([A-Za-z0-9_-]{4,40})/.exec(location.hash);if(m&&ICH.ready){setTimeout(()=>joinCode(m[1]),50)}});

/* =============================== Christmas: the tree icon (the event itself is xmas.js) =============================== */
const TREE='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 1.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 7.5 9.6 8.7l.5-2.6L8.2 4.3l2.6-.4L12 1.5Zm-1 7.6h2l4.6 5.4h-2.4l3.8 4.5H5l3.8-4.5H6.4L11 9.1Zm-.5 10.9h3v2.5h-3V20Z"/></svg>';
ICH.TREE_SVG=TREE;
/* v1.12: the real event page (Winterfest + the Christmas Pass) is js/features/xmas.js */

/* =============================== Extra Password (6-digit code at sign-in) =============================== */
const G=()=>ICH.Guard;
const PIN={on:null,ok:false};
/* v1.13: checked by the database rules, no server. sec/pin2/<id> holds sha256("<id>:<code>"), which no page can read; a
   sign-in is "passed" once it writes the same hash to sec/pin2ok/<uid>/<auth_time>. Each guess needs a "try" first
   (sec/pin2try: one every 4 s, 12 an hour) and must land within 2 s of it, so codes can't be guessed by spamming. */
const RM=()=>ICH.Remote;
async function sha(id,code){const d=new TextEncoder().encode(String(id)+':'+String(code));const b=await crypto.subtle.digest('SHA-256',d);return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function who(){const r=RM(),u=r&&r.auth&&r.auth.currentUser;if(!u)return null;let t=null;
  try{if(u.getIdTokenResult){const x=await u.getIdTokenResult();t=x&&x.claims&&x.claims.auth_time}}catch(_){}
  return {uid:u.uid,id:String(S().meId()),t:t==null?null:String(t)}}
const denied=e=>/denied|permission/i.test(String(e&&(e.code||e.message)||''));
const SV={'.sv':'timestamp'};
async function takeTry(w){const r=RM();let old=null;try{old=await r.getT('sec/pin2try/'+w.uid,8000)}catch(_){}
  const sn=Date.now()+(+r.skew||0);const same=old&&+old.h+3600e3>sn+3000;
  if(same&&+old.n>=12)return {ok:false,reason:'locked',retryMin:Math.max(1,Math.ceil((+old.h+3600e3-sn)/6e4))};
  if(old&&+old.at+4000>sn)await new Promise(res=>setTimeout(res,+old.at+4200-sn));
  try{await r.update({['sec/pin2try/'+w.uid]:same?{at:SV,h:+old.h,n:+old.n+1}:{at:SV,h:SV,n:1}});return {ok:true,left:12-(same?+old.n+1:1)}}
  catch(e){if(!denied(e))return {ok:false,offline:true};
    try{await r.update({['sec/pin2try/'+w.uid]:{at:SV,h:SV,n:1}});return {ok:true,left:11}}catch(_){return {ok:false,reason:'locked',retryMin:5}}}}
async function verify(w,code){if(!w.t)return {ok:false,reason:'token'};const tr=await takeTry(w);if(!tr.ok)return tr;
  try{await RM().update({['sec/pin2ok/'+w.uid+'/'+w.t]:await sha(w.id,code)});return {ok:true}}catch(e){return denied(e)?{ok:false,reason:'wrong',left:tr.left}:{ok:false,offline:true}}}
async function pinCall(op,extra){extra=extra||{};const w=await who();if(!w)return {ok:false,reason:'auth'};const r=RM();
  try{
    if(op==='status'){const on=(await r.getT('sec/pin2On/'+w.id,10000))===true;return {ok:true,on,verified:!!PIN.ok}}
    if(op==='verify')return await verify(w,extra.pin);
    if(op==='set'){const h=await sha(w.id,extra.pin);
      if(!extra.old){if(!w.t)return {ok:false,reason:'token'};await r.update({['sec/pin2/'+w.id]:h,['sec/pin2On/'+w.id]:true,['sec/pin2ok/'+w.uid+'/'+w.t]:h});return {ok:true}}
      const v=await verify(w,extra.old);if(!v.ok)return v;
      const tr=await takeTry(w);if(!tr.ok)return tr;await r.update({['sec/pin2/'+w.id]:h,['sec/pin2ok/'+w.uid+'/'+w.t]:h});return {ok:true}}
    if(op==='off'){const v=await verify(w,extra.old);if(!v.ok)return v;await r.update({['sec/pin2/'+w.id]:null,['sec/pin2On/'+w.id]:null});return {ok:true}}
  }catch(e){return denied(e)?{ok:false,reason:'denied'}:{ok:false,offline:true}}
  return {ok:false,reason:'op'}}
ICH.Pin={state:PIN,call:pinCall};
/* v1.18.8: the digits show as dots (type=password), so nobody can read the code over your shoulder */
const pinBoxes=(id)=>'<div class="pin-boxes" id="'+id+'">'+Array.from({length:6},(_,i)=>'<input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="off" aria-label="Digit '+(i+1)+'" data-i="'+i+'">').join('')+'</div>';
function bindBoxes(root,onFull){const ins=[...root.querySelectorAll('input')];const val=()=>ins.map(i=>i.value).join('');
  ins.forEach((inp,i)=>{inp.oninput=()=>{inp.value=inp.value.replace(/\D/g,'').slice(-1);if(inp.value&&ins[i+1])ins[i+1].focus();if(val().length===6&&onFull)onFull(val())};
    inp.onkeydown=e=>{if(e.key==='Backspace'&&!inp.value&&ins[i-1]){ins[i-1].focus();ins[i-1].value=''}};
    inp.onpaste=e=>{const t=(e.clipboardData.getData('text')||'').replace(/\D/g,'').slice(0,6);if(!t)return;e.preventDefault();t.split('').forEach((c,j)=>{if(ins[j])ins[j].value=c});(ins[t.length]||ins[5]).focus();if(t.length===6&&onFull)onFull(t)}});
  setTimeout(()=>ins[0]&&ins[0].focus(),40);return {val,clear(){ins.forEach(i=>i.value='');ins[0]&&ins[0].focus()}}}
/* the sign-in gate: shown after the password, before the app opens */
/* v1.20 the third password: a second secret (letters and numbers, 8+), asked for together with the 6-digit code. Nothing
   new in the database: sec/pin2 then holds sha256("<id>:<code>|<third password>"), so the code alone no longer opens the
   account. ich2/prefs/<id>/pin3 only tells the sign-in screen to ask for it. */
const comb=(pin,third)=>third?String(pin)+'|'+String(third):String(pin);
async function hasThird(){try{const w=await who();if(!w)return false;const v=await RM().getT('ich2/prefs/'+w.id+'/pin3',8000);return !!(v&&v.value===true)}catch(_){return false}}
PIN.third=null;
ICH.pinGate=function(){return new Promise(async res=>{const third=await hasThird();PIN.third=third;
  $('#app').innerHTML='<div class="auth" id="authRoot"><main class="auth-card mode-register pin-card"><div class="pin-ic">'+icon('lock',34)+'</div><h1>Enter your extra password'+(third?'s':'')+'</h1><p class="sub">This account has a 6-digit extra password'+(third?' and a third password':'')+'. Type '+(third?'both':'it')+' to finish signing in.</p>'+pinBoxes('pinIn')+(third?'<input class="input pin3-in" id="pin3In" type="password" autocomplete="off" placeholder="Third password" aria-label="Third password">':'')+'<p class="err-t" id="pinErr"></p><button class="btn primary w100 big" id="pinGo">Continue</button><p class="au-switch"><a href="#" id="pinOut">Log out</a></p></main></div>';
  document.body.classList.add('auth-ready');const b=bindBoxes($('#pinIn'),v=>{if(third){const t=$('#pin3In');if(t&&!t.value)return t.focus()}go(v)});let busy=false;
  if(third)$('#pin3In').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
  const go=async v=>{v=v||b.val();if(busy)return;if(!/^\d{6}$/.test(v)){$('#pinErr').textContent='Type all 6 digits.';return}const t3=third?($('#pin3In').value||''):'';if(third&&!t3){$('#pinErr').textContent='Type your third password too.';return}busy=true;$('#pinGo').disabled=true;$('#pinErr').textContent='';
    const j=await pinCall('verify',{pin:comb(v,t3)});busy=false;$('#pinGo').disabled=false;
    if(j&&j.ok){PIN.ok=true;document.body.classList.remove('auth-ready');res(true);return}
    $('#pinErr').textContent=j&&j.reason==='locked'?'Too many tries. Wait '+(j.retryMin||15)+' minutes and try again.':j&&j.reason==='wrong'?(third?'The code or the third password is wrong.':'That code is wrong.')+(j.left!=null?' '+j.left+' tries left this hour.':''):j&&j.offline?'Couldn’t reach the database. Check your connection and try again.':'Couldn’t check the code ('+((j&&j.reason)||'error')+').';b.clear();if(third)$('#pin3In').value=''};
  $('#pinGo').onclick=()=>go();$('#pinOut').onclick=e=>{e.preventDefault();res(false);ICH.Auth.logout()}})};
/* Settings > Account > Extra Password */
function pinModal(mode){/* mode: set | change | off */
  const steps=mode==='set'?[['new','Choose a 6-digit code'],['again','Type it again']]:mode==='change'?[['old','Your current code'],['new','New 6-digit code'],['again','Type the new code again']]:[['old','Your current code']];
  let i=0;const vals={};
  ICH.modal.open({title:mode==='off'?'Turn off extra password':mode==='change'?'Change extra password':'Set up extra password',cls:'sm pin-modal',
    html:'<p class="muted" id="pmSub">'+(mode==='set'?'Every time someone signs in to your account they’ll also need this code. Pick numbers you’ll remember but others won’t guess (not 123456 or your birthday).':'Enter the code to continue.')+'</p><label class="lbl" id="pmLbl">'+steps[0][1]+'</label>'+pinBoxes('pmBox')+'<p class="err-t" id="pmErr"></p>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>Next</button>',
    mount:(el,close)=>{const box=bindBoxes($('#pmBox',el),()=>{});const err=t=>{$('#pmErr',el).textContent=t};
      $('[data-ok]',el).onclick=async()=>{const v=box.val();if(!/^\d{6}$/.test(v))return err('Type all 6 digits.');
        if(steps[i][0]==='new'&&/^(\d)\1{5}$|^(012345|123456|234567|345678|456789|987654|876543|765432|654321|543210)$/.test(v))return err('That code is too easy to guess. Pick another.');
        vals[steps[i][0]]=v;err('');
        if(steps[i][0]==='again'&&vals.again!==vals.new){i=steps.findIndex(s=>s[0]==='new');vals.new=null;$('#pmLbl',el).textContent=steps[i][1];box.clear();return err('The codes didn’t match. Choose your code again.')}
        if(i<steps.length-1){i++;$('#pmLbl',el).textContent=steps[i][1];box.clear();return}
        const btn=$('[data-ok]',el);btn.disabled=true;const j=await pinCall(mode==='off'?'off':'set',{pin:vals.new||null,old:vals.old||null});btn.disabled=false;
        if(j&&j.ok){PIN.on=mode!=='off';PIN.ok=true;close();ICH.toast(mode==='off'?'Extra password turned off':'Extra password saved. You’ll need it next time you sign in.','ok');ICH.render();return}
        i=0;Object.keys(vals).forEach(k=>delete vals[k]);$('#pmLbl',el).textContent=steps[0][1];box.clear();
        err(j&&j.reason==='wrong'?'Your current code is wrong.':j&&j.reason==='locked'?'Too many tries. Wait '+(j.retryMin||15)+' minutes.':j&&j.offline?'Couldn’t reach the database right now.':j&&j.reason==='denied'?'The database refused it. Make sure the latest rules are published.':'Couldn’t save it ('+((j&&j.reason)||'error')+').')}}})}
A.pinSet=()=>pinModal('set');A.pinChange=()=>PIN.third?ICH.toast('Remove your third password first, then change the code.','err'):pinModal('change');A.pinOff=()=>PIN.third?ICH.toast('Remove your third password first.','err'):pinModal('off');
/* the third password: set (needs the code) / remove (needs both) */
function thirdModal(mode){ICH.modal.open({title:mode==='off'?'Remove third password':'Add a third password',cls:'sm pin-modal',
  html:'<p class="muted">'+(mode==='off'?'Type your 6-digit code and your third password.':'A second secret, asked for together with your 6-digit code at every sign-in. Letters and numbers, at least 8 characters. Don’t reuse your normal password.')+'</p><label class="lbl">Your 6-digit code</label>'+pinBoxes('t3Box')+
    '<label class="lbl">'+(mode==='off'?'Your third password':'Third password')+'</label><input class="input" id="t3A" type="password" autocomplete="new-password" maxlength="64">'+(mode==='off'?'':'<label class="lbl">Type it again</label><input class="input" id="t3B" type="password" autocomplete="new-password" maxlength="64">')+'<p class="err-t" id="t3Err"></p>',
  footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>'+(mode==='off'?'Remove':'Save')+'</button>',
  mount:(el,close)=>{const box=bindBoxes($('#t3Box',el),()=>{$('#t3A',el).focus()});const err=t=>{$('#t3Err',el).textContent=t};
    $('[data-ok]',el).onclick=async()=>{const code=box.val(),a=$('#t3A',el).value;if(!/^\d{6}$/.test(code))return err('Type all 6 digits of your code.');
      if(mode!=='off'){if(a.length<8||!/[a-zA-Z]/.test(a)||!/[0-9]/.test(a))return err('Use at least 8 characters, with letters and numbers.');if(a!==$('#t3B',el).value)return err('The two don’t match.');if(/\|/.test(a))return err('Don’t use the | character.')}
      else if(!a)return err('Type your third password.');
      const btn=$('[data-ok]',el);btn.disabled=true;
      const j=mode==='off'?await pinCall('set',{old:comb(code,a),pin:code}):await pinCall('set',{old:code,pin:comb(code,a)});btn.disabled=false;
      if(!j||!j.ok)return err(j&&j.reason==='wrong'?'That isn’t right.':j&&j.reason==='locked'?'Too many tries. Wait '+(j.retryMin||15)+' minutes.':j&&j.offline?'Couldn’t reach the database right now.':'Couldn’t save it ('+((j&&j.reason)||'error')+').');
      try{await S().setPref('pin3',mode!=='off')}catch(_){}PIN.third=mode!=='off';close();ICH.toast(mode==='off'?'Third password removed.':'Third password saved. You’ll need it with your code next time you sign in.','ok');ICH.render()}}})}
A.pin3Set=()=>thirdModal('set');A.pin3Off=()=>thirdModal('off');
if(ONLINE&&ICH.settingsSections){const SP=ICH.settingsSections,_acc=SP.account;
  SP.account=function(){let h=_acc.apply(this,arguments);if(PIN.on===null&&!PIN.asking){PIN.asking=true;pinCall('status').then(j=>{PIN.asking=false;if(j&&j.ok){PIN.on=!!j.on;PIN.ok=!!j.verified}else PIN.on=false;if(ICH.route.page==='settings')ICH.render()})}
    const row='<div class="acc-row"><b>Extra Password</b><span class="v">'+(PIN.on===null?'Checking…':PIN.on?'<span class="chip ok">'+icon('lock',12)+' On</span> A 6-digit code is asked for at every sign-in.':'Off. Add a 6-digit code that’s asked for every time someone signs in, so a stolen password isn’t enough.')+'</span>'+
      (PIN.on===null?'':PIN.on?'<button class="btn secondary sm" data-act="pinChange">Change</button><button class="btn ghost sm danger-t" data-act="pinOff">Turn off</button>':'<button class="btn primary sm" data-act="pinSet">Set up</button>')+'</div>'+
      (PIN.on?'<div class="acc-row"><b>Third Password</b><span class="v">'+(PIN.third===null?(hasThird().then(v=>{PIN.third=v;if(ICH.route.page==='settings')ICH.render()}),PIN.third=false,'Checking…'):PIN.third?'<span class="chip ok">'+icon('lock',12)+' On</span> Asked for together with your code at every sign-in.':'Off. A second secret on top of your code, for even more safety.')+'</span>'+(PIN.third?'<button class="btn ghost sm danger-t" data-act="pin3Off">Remove</button>':'<button class="btn secondary sm" data-act="pin3Set">Add</button>')+'</div>':'');
    return h.replace(/(<h3>Password &amp; Security<\/h3><div class="acc-sec">)/,'$1'+row)}}

/* =============================== Server Boosts (Nitro includes 2) =============================== */
const hasNitro=()=>ICH.Entitlements.tier(S().meId())==='nitro';
async function boostFlow(sid){const s=S().server(sid);if(!s)return;
  if(!ONLINE)return ICH.toast('Boosting needs the online site.');
  if(!hasNitro())return ICH.go('shop/server');
  const slots=R().myBoosts(),srvName=x=>{const v=S().server(x);return v?v.name:'another server'};
  ICH.modal.open({title:'Boost '+s.name,cls:'sm boost-modal',html:'<p class="muted">Nitro comes with 2 Server Boosts. Put them on any server, and move them whenever you like.</p><div class="bslots">'+['0','1'].map(k=>{const on=slots[k];return '<button class="bslot'+(on===sid?' here':'')+'" data-k="'+k+'"><span class="bs-ic">'+icon('boost',22)+'</span><span><b>Boost '+(+k+1)+'</b><small>'+(on?(on===sid?'Boosting this server':'On '+esc(srvName(on))):'Not used')+'</small></span><span class="bs-act">'+(on===sid?'Remove':on?'Move here':'Use here')+'</span></button>'}).join('')+'</div>',
    footer:'<button class="btn secondary" data-close data-act="buyBoosts">Buy more</button><button class="btn ghost" data-close>Done</button>',
    mount:(el,close)=>{el.querySelectorAll('.bslot').forEach(b=>b.onclick=async()=>{const k=b.dataset.k,on=slots[k];b.disabled=true;
      try{if(on===sid){await R().unboost(k);ICH.toast('Boost removed','ok')}else{await R().boost(sid,k);ICH.toast('Thanks for boosting '+s.name+'!','ok');ICH.fx&&ICH.fx.confetti&&ICH.fx.confetti()}close()}
      catch(e){b.disabled=false;ICH.toast(/denied/i.test(e&&e.message||'')?'The database refused that. Your Nitro may have ended.':'Couldn’t boost right now.','err')}})}})}
A.boostServer=el=>boostFlow((el&&el.dataset&&el.dataset.id)||(ICH.route&&ICH.route.a));
if(ICH.settingsSections){const SP=ICH.settingsSections;SP.boost=function(){const me=S().meId(),n=hasNitro(),slots=ONLINE?R().myBoosts():{};
  const used=Object.values(slots).filter(Boolean).length;
  return '<h2>Server Boost</h2><div class="sub-hero">'+icon('boost',28)+'<div><b>'+(n?'You have 2 Server Boosts with Nitro':'Nitro includes 2 Server Boosts')+'</b><small>'+(n?used+' of 2 in use. Boosts unlock perks for everyone in a server.':'Get Nitro, or buy boosts that stay on a server for good.')+'</small></div>'+(n?'':'<button class="btn primary sm" data-act="buyBoosts">Buy boosts</button>')+'</div>'+
    (n?'<h3>Your boosts</h3>'+['0','1'].map(k=>{const sid=slots[k],s=sid&&S().server(sid);return '<div class="srow"><div><b>'+icon('boost',14)+' Boost '+(+k+1)+'</b><small>'+(sid?'Boosting '+esc(s?s.name:'a server'):'Not used yet')+'</small></div><div class="sctl">'+(sid?'<button class="btn secondary sm" data-act="unboostSlot" data-k="'+k+'">Remove</button>':'')+'</div></div>'}).join(''):'')+
    '<h3>Your servers</h3>'+S().serversOf().map(s=>'<div class="srow"><div><b class="bsrv">'+ui().srvIcon(s,24)+'<span>'+esc(s.name)+'</span></b><small>'+(s.boosts||0)+' Boost'+((s.boosts||0)===1?'':'s')+' • Level '+S().boostLevel(s.id)+'</small></div><div class="sctl"><button class="btn '+(n?'primary':'secondary')+' sm" data-act="boostServer" data-id="'+esc(s.id)+'">'+icon('boost',14)+' Boost</button></div></div>').join('')};}
A.unboostSlot=async el=>{try{await R().unboost(el.dataset.k);ICH.toast('Boost removed','ok')}catch(e){ICH.toast('Couldn’t remove it','err')}};
if(ICH.Entitlements&&ICH.Entitlements.PERKS.serverBoosts&&ONLINE)ICH.Entitlements.PERKS.serverBoosts.live=true;

/* =============================== resizable sidebar + side panel =============================== */
const SZ='ich_panes_v1';
const sizes=(()=>{try{return JSON.parse(localStorage.getItem(SZ)||'{}')||{}}catch(_){return {}}})();
const LIM={sidebar:[180,420,240],aside:[220,520,340],members:[180,420,240]};
function applySizes(){const r=document.documentElement;if(sizes.sidebar)r.style.setProperty('--sidebar-w',sizes.sidebar+'px');if(sizes.aside)r.style.setProperty('--aside-w',sizes.aside+'px');if(sizes.members)r.style.setProperty('--members-w',sizes.members+'px')}
applySizes();
function handle(kind,host,side){if(!host)return;const exists=side==='left'?(host.previousElementSibling&&host.previousElementSibling.classList.contains('pane-grip')):host.querySelector(':scope>.pane-grip');if(exists)return;
  const g=document.createElement('div');g.className='pane-grip '+side;g.title='Drag to resize · double-click to reset';g.setAttribute('aria-hidden','true');
  if(side==='left')host.parentNode.insertBefore(g,host);else host.appendChild(g);
  g.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();g.setPointerCapture(e.pointerId);document.body.classList.add('resizing');const x0=e.clientX,w0=host.getBoundingClientRect().width,[mn,mx]=LIM[kind];
    const mv=ev=>{const w=Math.round(Math.max(mn,Math.min(mx,w0+(side==='right'?ev.clientX-x0:x0-ev.clientX))));sizes[kind]=w;if(kind==='aside'){sizes.members=Math.min(LIM.members[1],w)}applySizes()};
    const up=()=>{g.removeEventListener('pointermove',mv);g.removeEventListener('pointerup',up);g.removeEventListener('pointercancel',up);document.body.classList.remove('resizing');try{localStorage.setItem(SZ,JSON.stringify(sizes))}catch(_){}};
    g.addEventListener('pointermove',mv);g.addEventListener('pointerup',up);g.addEventListener('pointercancel',up)});
  g.addEventListener('dblclick',()=>{delete sizes[kind];if(kind==='aside')delete sizes.members;const r=document.documentElement;r.style.removeProperty(kind==='sidebar'?'--sidebar-w':'--aside-w');if(kind==='aside')r.style.removeProperty('--members-w');try{localStorage.setItem(SZ,JSON.stringify(sizes))}catch(_){}})}
function grips(){handle('sidebar',document.getElementById('sidebar'),'right');handle('aside',document.getElementById('aside'),'left')}
new MutationObserver(()=>{if(document.getElementById('layout'))grips()}).observe(document.getElementById('app')||document.body,{childList:true});
})();
/* v1.23.2: the 'tab-hidden' class is gone. Browsers already stop animations in a hidden tab, and adding / removing it made the
   browser restyle every element on the page each time you switched tabs (up to half a second on a Chromebook). */
