/* js/db/remote.js - ONLINE storage engine (v1.6, "v54-native").
 * Same surface as js/db/idb.js (get / all / where / put / del / meta / onChange ...) so ICH.Store and every view
 * run unchanged, but the rows ARE the live v54 data the old site uses - nothing is copied or migrated:
 *   users/$id (+avatars/$id)        -> users          messages/$key (+reactions/$key) -> messages
 *   global/announcements/shitpost/vip/mvp -> channels of the official "ich" server (defined here, like v54 did)
 *   userServers, servers, serverChannels, serverCats, serverRoles, serverMembers, serverBans, serverMutes,
 *   invites/inviteCodes, auditLog, serverDiscovery -> servers / channels / roles / members / bans / mutes / invites / modLog
 *   dmMembers + dmRequests -> dms     friends / friendRequests / sentRequests / blocked / blockedBy / notes
 *   vip / mvp -> entitlements          owners / admin / mods -> ICH staff roles       sec/pres (one slot per tab) -> presence
 * Only things v54 never had live under ich2/: profile cosmetics, inventory, prefs, DOB, ICH chat bans, IP list.
 * Reads are synchronous against a cache kept fresh by onValue listeners; writes are optimistic and rolled back
 * if the database rules refuse them. */
(function(){
'use strict';
const ICH=window.ICH;const FAKE=()=>ICH.DEV?window.__ICH_FAKE_FB:null;/* tests only */
const stampB=p=>{try{return ICH.Guard?ICH.Guard.stamp(p):p}catch(_){return p}};
const STORES=['meta','accounts','users','friends','friendRequests','blocks','notes','dms','messages','servers','channels','members','roles','bans','mutes','modLog','invites','wallet','inventory','favorites','quests','notifications','settings','owners','backups','drafts','credentials','events','ignores','entitlements'];
const LOCAL=new Set(['meta','accounts','drafts','quests','backups','credentials','events']);
const cache={};STORES.forEach(s=>cache[s]=new Map());
const segs={},unsubs=new Map(),listeners=new Set(),gNew=new Map(),roomSubs=new Set();let FB=null,db=null,auth=null,ME=null,UID=null,SKEW=0;
const emit=(s,op,id)=>listeners.forEach(f=>{try{f(s,op,id)}catch(e){console.error(e)}});
const kp=s=>s==='meta'?'key':'id';
const enc=k=>String(k).replace(/[.#$\[\]\/]/g,c=>'~'+c.charCodeAt(0).toString(16)+'~');
const dec=k=>String(k).replace(/~([0-9a-f]+)~/g,(_,h)=>String.fromCharCode(parseInt(h,16)));
const clean=o=>JSON.parse(JSON.stringify(o,(k,v)=>v===undefined?null:v));
const clean2=v=>v===undefined?null:clean(v);
const strip=(o,keys)=>{const r=Object.assign({},o);keys.forEach(k=>delete r[k]);return r};
const sp=id=>{const i=String(id).indexOf(':');return [id.slice(0,i),id.slice(i+1)]};
const arr=v=>Array.isArray(v)?v.filter(x=>x!=null):(v&&typeof v==='object'?Object.keys(v).sort((a,b)=>a-b).map(k=>v[k]).filter(x=>x!=null):[]);
const asMap=l=>{const o={};(l||[]).forEach(x=>o[x]=true);return o};
const N=x=>Number(x);
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const hue=s=>{let h=0;s=String(s||'');for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h%360};
const colors=s=>{const h=hue(s);return {c1:'hsl('+h+',65%,42%)',c2:'hsl('+((h+55)%360)+',70%,52%)'}};
/* ---------- v1.8 local cache: last messages per channel + people, so channels open instantly ---------- */
const KV=(()=>{let dbp=null;const open=()=>dbp||(dbp=new Promise((res,rej)=>{try{const r=indexedDB.open('ich-cache',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
  const tx=(mode,fn)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction('kv',mode),st=t.objectStore('kv');const q=fn(st);t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}));
  return {get:k=>tx('readonly',st=>st.get(k)).catch(()=>null),set:(k,v)=>tx('readwrite',st=>st.put(v,k)).catch(()=>null),wipe:p=>tx('readwrite',st=>st.delete(IDBKeyRange.bound(p,p+'\uffff'))).catch(()=>null)}})();
const kvTimers={};const kvSave=(k,fn,ms)=>{clearTimeout(kvTimers[k]);kvTimers[k]=setTimeout(()=>{if(ME)KV.set(ME+':'+k,fn())},ms||1500)};
/* ---------- constants shared with v54 ---------- */
const OFFICIAL='ich';
const ICH_CHANNELS=[
  {id:'global',cid:'general',name:'general',cat:'text',type:'text',pos:0,topic:'The main chat. Everyone is here.'},
  {id:'announcements',cid:'announcements',name:'announcements',cat:'text',type:'announce',pos:1,topic:'Updates from the owners.',locked:true,gate:'owner'},
  /* v1.30.4: #staff-announcements: everyone reads, mods and up and Sakura Royalty post (the rules check it) */
  {id:'staffann',cid:'staff-announcements',name:'staff-announcements',cat:'text',type:'announce',pos:1.5,topic:'News from the staff and Sakura Royalty. Everyone reads and reacts.',locked:true,royal:true},
  /* v1.21.2: #reports, in its own Support category: bugs, problems with the site and rule-breakers. 1 message every 6 hours,
     like #suggestions (the rules keep the timer in ich2/slow/reports). Reporting someone privately is still Report on a message. */
  {id:'reports',cid:'reports',name:'reports',cat:'support',type:'text',pos:0,topic:'Report bugs, problems with the site and rule-breakers. Slowmode: 1 message every 6 hours.',slow:21600000,hint:'One report per message: what happened, where, and who (a screenshot helps). To report someone privately, use Report on their message instead.'},
  {id:'shitpost',cid:'shitpost',name:'shitpost',cat:'text',type:'text',pos:2,topic:'Staff post, everyone reads.',locked:true,gate:'staff'},
  /* v1.11: the VIP / MVP lounges are gone; three community channels instead (the database rules know these keys too) */
  {id:'chill',cid:'semi-moderated',name:'semi-moderated',cat:'text',type:'text',pos:3,topic:'Looser rules, lighter moderation. Still no slurs, threats, NSFW, doxxing or raids.',semi:true},
  /* v1.18.9: #spam, so people unlocking the hourly Christmas Wheel don't flood #general (counts for the wheel, not for chat Snowflakes / the meter) */
  {id:'spam',cid:'spam',name:'spam',cat:'text',type:'text',pos:4,topic:'Spam away. Counts toward the hourly Christmas Wheel. Still no slurs, threats, NSFW, doxxing or raids.',spam:true},
  {id:'polls',cid:'polls',name:'polls',cat:'community',type:'text',pos:0,topic:'Polls only. Anyone can make one, everyone votes.',pollsOnly:true},
  /* v1.21.3: #staff-polls, polls from the staff: everyone sees it and votes, only mods, admins and owners make polls (the rules check it) */
  {id:'staffpolls',cid:'staff-polls',name:'staff-polls',cat:'community',type:'text',pos:0.1,topic:'Polls from the staff. Everyone votes; only mods, admins and owners make polls here.',pollsOnly:true,staffPolls:true},
  /* v1.19: #game-night. Every Friday a poll (6-7 PM Central) picks the game; game night starts 7:30. js/features/gamenight.js */
  {id:'gamenight',cid:'game-night',name:'game-night',cat:'community',type:'text',pos:0.5,topic:'Friday game night: vote 6–7 PM Central on what to play, we start at 7:30.',gamenight:true},
  {id:'promote',cid:'promote',name:'promote-your-server',cat:'community',type:'text',pos:1,topic:'Share your ICH servers and invites. Slowmode: 1 message every 6 hours.',slow:21600000},
  /* v1.14.7: #suggestions, 1 message every 6 hours like #promote-your-server (the rules keep the timer in ich2/slow/suggestions) */
  {id:'suggestions',cid:'suggestions',name:'suggestions',cat:'community',type:'text',pos:3,topic:'Ideas to make ICH better. Slowmode: 1 message every 6 hours.',slow:21600000,hint:'One idea per message, with enough detail that the owners can act on it.'},
  /* v1.12: #winter-chat while Winterfest runs (read and written like #general; the rules and the auto-mod know it too) */
  {id:'winter',cid:'winter-chat',name:'winter-chat',cat:'community',type:'text',pos:2,topic:'❄ Winterfest chat. Same rules as #general. Messages here earn Snowflakes too.',event:true},
  /* v1.20: two more community channels (the rules know these keys too) */
  {id:'music',cid:'music-suggestions',name:'music-suggestions',cat:'community',type:'text',pos:3.5,topic:'Share songs, albums and playlists. Links get a player when the site allows it.',music:true},
  {id:'art',cid:'art',name:'art',cat:'community',type:'text',pos:3.6,topic:'Post your art, edits and creations. Drawings, pixel art, builds, photos: show what you made.',art:true},
  /* v1.21: #memes (the rules know this key too) */
  {id:'memes',cid:'memes',name:'memes',cat:'community',type:'text',pos:3.7,topic:'Random memes, funny pics and GIFs. Same rules as #general: no NSFW, gore or slurs.',memes:true},
  /* v1.30.0: #yt-videos and #anime (the rules know these keys too) */
  {id:'ytvids',cid:'yt-videos',name:'yt-videos',cat:'community',type:'text',pos:3.8,topic:'Share YouTube videos: paste the link and it plays right here. Same rules as #general.',yt:true},
  {id:'anime',cid:'anime',name:'anime',cat:'community',type:'text',pos:3.9,topic:'Anime and manga: what you’re watching, recommendations, fan art. Put spoilers in ||spoiler tags||.',anime:true},
  {id:'ich_voice',cid:'voice',name:'General Voice',cat:'voice',type:'voice',pos:0,topic:'Talk with everyone.'}];
const ICH_CATS=[['text','Text Channels',0],['community','Community',1],['support','Support',2],['voice','Voice Channels',3]];   /* v1.21.2: Support (#reports) */
const ICH_TEXT_KEYS=['global','announcements','staffann','shitpost','chill','spam','polls','gamenight','promote','suggestions','reports','staffpolls','winter','music','art','memes','ytvids','anime'];
const SLOW_KEYS=new Set(['promote','suggestions','reports']);/* channels with a 6-hour slowmode (timer: ich2/slow/<key>/<id>) */
/* is #winter-chat open? (Winterfest is live; the live dates come from xmas/pub/live via R.setXmasLive) */
const winterOn=()=>{const X=ICH.XMAS;return !!(X&&X.phase(Date.now()+SKEW,R.xmasLive)==='live')};
const RESERVED=new Set(ICH_TEXT_KEYS.concat(['vip','mvp']));
const PERM_MAP={admin:'administrator',view:'viewChannels',manageCh:'manageChannels',manageRoles:'manageRoles',manageSrv:'manageServer',invite:'createInvite',changeNick:'changeNickname',manageNick:'manageNicknames',kick:'kick',ban:'ban',timeout:'timeout',send:'sendMessages',files:'attachFiles',react:'addReactions',history:'readHistory',mentionAll:'mentionEveryone',manageMsg:'manageMessages',voiceJoin:'connect',voiceSpeak:'speak',voiceMute:'muteMembers',voiceDeaf:'deafenMembers',voiceMove:'moveMembers',manageEmoji:'manageExpressions',manageEvents:'manageEvents',viewAudit:'viewAuditLog'};
const REV_PERM=Object.fromEntries(Object.entries(PERM_MAP).map(([a,b])=>[b,a]));
/* v1.21 channel overrides: ov/<role id>/{allow,deny}/<perm key> = true, only keys the rules know */
const OV_KEYS=new Set(['view','send','files','react','history','mentionAll','polls']);
const ovClean=ov=>{const o={};Object.entries(ov||{}).forEach(([rid,x])=>{if(!isObj(x)||!/^[A-Za-z0-9_-]{1,40}$/.test(rid))return;const e={};['allow','deny'].forEach(k=>{if(!isObj(x[k]))return;const m={};Object.entries(x[k]).forEach(([p,v])=>{if(v===true&&OV_KEYS.has(p))m[p]=true});if(Object.keys(m).length)e[k]=m});if(Object.keys(e).length)o[rid]=e});return Object.keys(o).length?o:null};
const permsIn=p=>{const o={};if(isObj(p))Object.entries(p).forEach(([k,v])=>{if(v&&PERM_MAP[k])o[PERM_MAP[k]]=true});return o};
const permsOut=p=>{const o={};Object.entries(p||{}).forEach(([k,v])=>{if(REV_PERM[k])o[REV_PERM[k]]=!!v});return o};
const roleId=(sid,rid)=>rid==='everyone'?'r_everyone_'+sid:'r:'+sid+':'+rid;
const ridOf=(sid,id)=>id==='r_everyone_'+sid?'everyone':String(id).replace('r:'+sid+':','');
const catId=(sid,c)=>'cat:'+sid+':'+c;
const dmKey=(a,b)=>'dm_'+[N(a),N(b)].sort((x,y)=>x-y).join('_');
/* ---------- push ids (same ordering as Firebase push keys, so the v54 site sorts them right) ---------- */
const PC='-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';let lastPush=0,lastRand=[];
function pushId(){let now=Date.now()+SKEW;const dup=now===lastPush;lastPush=now;const t=new Array(8);for(let i=7;i>=0;i--){t[i]=PC.charAt(now%64);now=Math.floor(now/64)}let id=t.join('');
  if(!dup)for(let i=0;i<12;i++)lastRand[i]=Math.floor(Math.random()*64);else{let i=11;for(;i>=0&&lastRand[i]===63;i--)lastRand[i]=0;if(i>=0)lastRand[i]++}
  for(let i=0;i<12;i++)id+=PC.charAt(lastRand[i]);return id}
/* ---------- localStorage-backed local stores ---------- */
const LSK='ich-online:';
function lsLoad(s){try{const a=JSON.parse(localStorage.getItem(LSK+s)||'[]');a.forEach(r=>cache[s].set(r[kp(s)],r))}catch(_){}}
const lsTimers={};function lsPersist(s){clearTimeout(lsTimers[s]);lsTimers[s]=setTimeout(()=>{try{localStorage.setItem(LSK+s,JSON.stringify([...cache[s].values()]))}catch(_){}},150)}
/* ---------- raw state that several stores are built from ---------- */
const raw={pod:null,act:{},xboost:{},feat:{},rxh:{},contrib:{},banned:{},flags:{},boosts:{},slots:{},croles:{},lroles:{},flair:{},xroles:{},users:{},extras:{},avatars:{},admin:{},mods:{},vip:{},mvp:{},discovery:{},mySrv:{},srv:{},chans:{},cats:{},ichBans:{},muted:{},dmm:{},dmReq:{},urooms:{},rooms:{},rmem:{},supp:{},msgs:{},rx:{},online:new Set(),names:{},trial:{},polls:{},emoji:{},lastRead:null};
const isOwnerId=id=>String(id)===String(ICH.SUPER_ID||'3000');/* v1.24.0: one owner. The owners/ and secretowner/ lists are gone (page and rules) */
const isAdminId=id=>raw.admin[id]===1||raw.admin[id]===true;
const isModId=id=>raw.mods[id]===1||raw.mods[id]===true;
const modUp=id=>isOwnerId(id)||isAdminId(id)||isModId(id);   /* v1.21.2: who sees #staff-polls */
const mvpOn=id=>{const v=raw.mvp[id];return v===true||v===1||(typeof v==='number'&&v>0)};
const vipOn=id=>{const v=raw.vip[id];return !!(v&&(v.perm===true||(typeof v.until==='number'&&v.until>Date.now()+SKEW)))};
const firstOwner=()=>String(ICH.SUPER_ID||'3000');
/* ---------- users ---------- */
/* v54 profile themes (users/<id>/style/theme) so old-site themes show here too */
const LEGACY_THEMES={midnight:['#1e2a4a','#0d1326'],dusk:['#4a2a52','#1b1030'],ember:['#6b2a1e','#2a0f0c'],forest:['#1f4435','#0c1c16'],ocean:['#15486b','#07202f'],rose:['#6d2742','#2a0d1a'],sand:['#6b5a33','#2a2314'],mono:['#3a3d44','#17181b'],candy:['#b14fa0','#4a1d6b'],lagoon:['#1c6b63','#08282a'],violet:['#4b3fa8','#191544']};
/* v1.18.10: one profile with an odd value (a display name saved as a number, name colours saved as text...) used to crash
   the member list for everyone who could see that person. Every text field is now a string and every list a list. */
const txt=(v,d)=>typeof v==='string'?ICH.wf(v):(typeof v==='number'&&isFinite(v)?String(v):(d||''));
/* v1.19.1: a theme is saved as "#aaaaaa,#bbbbbb" (Winterfest themes: what the rules check) or as a list (Nitro): always read as a list */
const HEX=/^#[0-9a-f]{3,8}$/i;
const themeIn=v=>{const l=typeof v==='string'?v.split(','):strs(v);const c=l.map(x=>String(x).trim()).filter(x=>HEX.test(x)).slice(0,2);return c.length?c:null};
/* ...and a Winterfest theme is written as that string, so its owner can wear it without Nitro */
const themeOut=v=>{const t=themeIn(v);if(!t)return null;return ICH.Art&&ICH.Art.isEventTheme&&ICH.Art.isEventTheme(t)?t[0].toLowerCase()+','+(t[1]||t[0]).toLowerCase():t};
const strs=v=>(Array.isArray(v)?v:(isObj(v)?Object.values(v):[])).filter(c=>typeof c==='string');
/* v1.29.0: activity/<id> = what somebody plays in Halcyon's Music app (written by js/features/listening.js). A row whose song is over
   (its page died before it could take it away) doesn't count, and covers only load from Apple's and Tidal's picture servers. */
const ART_OK=/^https:\/\/([a-z0-9-]+\.mzstatic\.com|resources\.tidal\.com\/images)\/[A-Za-z0-9._\/:%+~-]+$/;
function actOf(id){const a=raw.act&&raw.act[id];if(!isObj(a)||a.kind!=='listening'||typeof a.name!=='string'||!a.name||typeof a.at!=='number')return null;
  const t=Date.now()+SKEW,dur=typeof a.dur==='number'&&a.dur>0?a.dur:0;if(a.at>t+60e3||t>a.at+(dur?dur*1000+30e3:900e3))return null;
  return {type:'listening',name:txt(a.name).slice(0,80),detail:txt(a.detail).slice(0,80),since:a.at-SKEW,dur,art:typeof a.art==='string'&&a.art.length<=300&&ART_OK.test(a.art)?a.art:''}}
let actT=0,actLast=0;
function actSync(){let hit=false;cache.users.forEach((r,id)=>{if(!r.activity&&!(raw.act&&raw.act[id]))return;const n=actOf(id);if(JSON.stringify(n)===JSON.stringify(r.activity))return;cache.users.set(id,Object.assign({},r,{activity:n}));hit=true});
  if(!hit||actT)return;actT=setTimeout(()=>{actT=0;actLast=Date.now();emit('presence','sync');emit('members','sync')},Math.max(150,3000-(Date.now()-actLast)))}
function userRow(id){const u=raw.users[id];if(!u)return null;const st=isObj(u.style)?u.style:{},x=isObj(raw.extras[id])?raw.extras[id]:{},av=raw.avatars[id]||{},set=isObj(u.settings)?u.settings:{};
  const uname=u.deleted?'Deleted User':(txt(u.username)||('user'+id));
  const thc=themeIn(x.themeColors);
  const banner=Object.assign({color:x.bannerColor||(/^#[0-9a-f]{3,8}$/i.test(st.accent||'')?st.accent:(/^#[0-9a-f]{3,8}$/i.test(set.bannerColor||'')?set.bannerColor:'#000000'))},thc?{grad:thc}:{});
  const bimg=av.b||(typeof st.banner==='string'&&st.banner?st.banner:'');if(bimg)banner.img=bimg;
  const aimg=av.a||(typeof st.avatar==='string'&&st.avatar?st.avatar:''),agif=typeof av.g==='string'&&av.g?av.g:null;
  const status=st.status==='invisible'?'invisible':(['online','idle','dnd'].includes(st.status)?st.status:'online');
  return {id,username:uname,display:u.deleted?'Deleted User':(txt(st.displayName)||uname),pronouns:txt(st.pronouns),bio:txt(st.description),avatar:Object.assign({glyph:null},colors(uname)),avatarImg:aimg||null,avatarGif:agif,banner,
    nameFont:txt(x.nameFont)||null,nameEffect:txt(x.nameEffect)||null,nameColors:(x.nameColors!=null&&strs(x.nameColors).length)?strs(x.nameColors):null,statusEmoji:typeof x.statusEmoji==='string'?ICH.wf(x.statusEmoji):'',streak:typeof x.streak==='string'&&/^\d{1,5},\d{1,6}$/.test(x.streak)?x.streak:'',
    pbg:typeof x.pbg==='string'?x.pbg.slice(0,40):'none',deco:txt(x.deco)||'none',frame:txt(x.frame)||'none',effect:txt(x.effect)||'none',nameplate:txt(x.nameplate)||'none',nameStyle:txt(x.nameStyle)||'default',bubble:typeof x.bubble==='string'?x.bubble:'none',status,customStatus:txt(st.customStatus),activity:actOf(id),
    badges:arr(x.badges).concat(isObj(raw.contrib&&raw.contrib[id])&&!arr(x.badges).includes('contributor')?['contributor']:[]).concat(typeof x.halcyon==='number'&&!arr(x.badges).includes('halcyon')?['halcyon']:[]),halcyonAt:typeof x.halcyon==='number'?x.halcyon:0,badgeAt:isObj(x.bdAt)?x.bdAt:null,tz:typeof x.tz==='string'?x.tz.slice(0,40):'',stag:typeof x.stag==='string'?x.stag.slice(0,40):'',stagT:typeof x.stagT==='string'&&/^[A-Za-z0-9]{2,4}$/.test(x.stagT)?x.stagT.toUpperCase():'',stagE:typeof x.stagE==='string'?ICH.cut(x.stagE,16):'',stagC:typeof x.stagC==='string'&&/^#[0-9a-fA-F]{6}$/.test(x.stagC)?x.stagC:'',connections:arr(x.connections),widgets:arr(x.widgets),themeColors:thc||LEGACY_THEMES[st.theme]||null,privacy:x.privacy||null,memberSince:N(u.createdAt)||0,deleted:!!u.deleted,legacy:{style:st}}}
function refreshUser(id){const r=userRow(id);if(!r)return;{const o=cache.users.get(id);if(!o||o.display!==r.display||o.deleted!==r.deleted)ro.list=null}cache.users.set(id,r);
  /* everybody is in the official server */
  const roles=ichRolesOf(id);
  cache.members.set(OFFICIAL+':'+id,{id:OFFICIAL+':'+id,serverId:OFFICIAL,userId:id,roles,nick:'',joinedAt:N(raw.users[id].createdAt)||0,virtual:true});
  emit('users','sync',id);emit('members','sync',id)}
/* ---------- v1.30.2 everybody in the official server ----------
   Everyone with an account is in it, but a page only has the profiles it happened to load, and the member list counted those: 840 on
   one computer, 2246 on another. The whole list is the usernames/ map. It's read once, only when ICH's member list is on screen,
   and kept on the device for 6 hours; accounts made after that are added one by one (counters/userId goes up).
   Display names (what the list is sorted by) of people whose profile isn't loaded are read slowly in the background and kept 3 days. */
const RO_KEEP=6*36e5,RO_NAMES=3*864e5;
const ro={on:false,ready:false,n:new Map(),d:new Map(),gone:new Set(),list:null,at:0,dAt:0,top:0,seen:0,bumpT:0,topT:0,q:[]};
function roReset(){clearTimeout(ro.bumpT);clearTimeout(ro.topT);Object.assign(ro,{on:false,ready:false,n:new Map(),d:new Map(),gone:new Set(),list:null,at:0,dAt:0,top:0,seen:0,bumpT:0,topT:0,q:[]})}
const roSave=()=>kvSave('roster',()=>({at:ro.at,dAt:ro.dAt,top:ro.top,n:[...ro.n],d:[...ro.d],g:[...ro.gone]}),4000);
const roBump=ms=>{ro.list=null;if(!ro.bumpT)ro.bumpT=setTimeout(()=>{ro.bumpT=0;emit('presence','names')},ms)};
/* sorted like Discord: ! and other signs, then 0-9, then a-z (big or small letters don't matter), then everything else */
const nameKey=n=>String(n||'').replace(/^[\s\u200b-\u200f\u2060\ufeff]+/,'').toLowerCase();
const byName=(a,b)=>a.k<b.k?-1:a.k>b.k?1:a.id<b.id?-1:a.id>b.id?1:0;
/* [{id, name, k}], sorted. Never go through Store.user() for all of them: that starts a live listener for each one */
function roster(){roStart();if(ro.list)return ro.list;const l=[],add=(id,name)=>l.push({id,name,k:nameKey(name)});
  cache.users.forEach((u,id)=>{if(!u.deleted&&cache.members.has(OFFICIAL+':'+id))add(id,u.display||u.username)});
  ro.n.forEach((name,id)=>{if(!cache.users.has(id)&&!ro.gone.has(id))add(id,ro.d.get(id)||name)});
  return ro.list=l.sort(byName)}
/* the online ones need their profile (name colour, role, invisible or not) */
const wantOnline=()=>{let n=0;for(const id of raw.online){if(n++>=400)break;wantUser(id)}};
/* a person whose profile isn't here yet: just the name */
const stubUser=(id,name)=>({id,username:ro.n.get(id)||name,display:name,avatar:Object.assign({glyph:null},colors(ro.n.get(id)||name)),status:'invisible',badges:[]});
const roGet=(p,ms)=>Promise.race([FB.get(FB.ref(db,p)).then(s=>s.val()),new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),ms))]);
async function roStart(){if(ro.on||!FB||!ME)return;ro.on=true;const g=R.gen,live=()=>g===R.gen&&!!ME;
  const c=await Promise.race([KV.get(ME+':roster'),new Promise(r=>setTimeout(()=>r(null),1500))]);if(!live())return;
  if(isObj(c)&&Array.isArray(c.n)&&c.n.length){ro.at=+c.at||0;ro.top=+c.top||0;c.n.forEach(([i,n])=>ro.n.set(i,n));(c.g||[]).forEach(i=>ro.gone.add(i));
    if(Date.now()-c.dAt<RO_NAMES){ro.dAt=c.dAt;(c.d||[]).forEach(([i,n])=>ro.d.set(i,n))}}
  const fresh=Date.now()-ro.at<RO_KEEP&&ro.at<=Date.now();
  if(fresh){ro.ready=true;roBump(0);roNames(live)}else await roLoad(live);
  if(!live())return;
  listenRaw('counters/userId',v=>{v=+v||0;if(!v)return;ro.seen=v;if(ro.ready&&v>ro.top&&!ro.topT)ro.topT=setTimeout(()=>{ro.topT=0;if(live())roTop(live)},6000)},null,'ro:top')}
async function roLoad(live){try{const top=+(await roGet('counters/userId',15000))||0,v=await roGet('usernames',30000);if(!live())return;
    if(!v||typeof v!=='object')throw new Error('empty');const m=new Map();Object.entries(v).forEach(([n,i])=>{if(i!=null)m.set(String(i),n)});
    ro.n=m;ro.top=top;ro.at=Date.now();ro.gone=new Set([...ro.gone].filter(i=>m.has(i)));ro.ready=true;roSave();roBump(0);
    /* profiles kept on this device whose name isn't in the list any more: look again, they may be deleted */
    let k=0;for(const id of cache.users.keys()){if(!m.has(id)&&k++<200)wantUser(id)}
    roNames(live)}
  catch(e){console.warn('[remote] member list',e&&e.message);if(live())setTimeout(()=>{if(live())roLoad(live)},60e3)}}
/* new accounts since the list was read */
async function roTop(live){const from=ro.top+1,to=ro.seen;if(to<from)return;if(to-from>=40)return roLoad(live);
  for(let i=from;i<=to;i++){try{const n=await roGet('users/'+i+'/username',10000);if(!live())return;if(typeof n==='string'&&!ro.n.has(String(i)))ro.n.set(String(i),n)}catch(_){return}ro.top=i}
  roSave();roBump(0);if(ro.seen>ro.top)roTop(live)}
async function roNames(live){if(ro.n.size>12000)return;if(!ro.dAt)ro.dAt=Date.now();
  const ids=[...ro.n.keys()].filter(i=>!cache.users.has(i)&&(!ro.d.has(i)||raw.banned[i]===true)&&!ro.gone.has(i));let hit=false;
  ids.sort((a,b)=>(raw.banned[b]===true)-(raw.banned[a]===true));/* deleted ones first: they change the count */
  for(let k=0;k<ids.length;k+=12){while(document.hidden&&live())await new Promise(r=>setTimeout(r,3000));if(!live())return;
    try{await Promise.all(ids.slice(k,k+12).map(async i=>{if(cache.users.has(i))return;
      /* only suspended accounts can be deleted ones whose name is still taken */
      if(raw.banned[i]===true&&await roGet('users/'+i+'/deleted',15000)===true){ro.gone.add(i);hit=true;return}
      const n=await roGet('users/'+i+'/style/displayName',15000);if(!live())return;ro.d.set(i,txt(n));if(n)hit=true}))}
    catch(_){await new Promise(r=>setTimeout(r,5000))}
    if(!live())return;if(hit){hit=false;roBump(2500)}roSave();await new Promise(r=>setTimeout(r,150))}}
const nameAsked=new Set();let presT=0,presLast=0;
const userWant=new Set();
function wantUser(id){id=String(id);if(!FB||!/^[0-9]+$/.test(id)||userWant.has(id))return;userWant.add(id);
  const off=FB.onValue(FB.ref(db,'users/'+id),s=>{const v=s.val();if(v){raw.users[id]=v;refreshUser(id);saveUsers()}else{delete raw.users[id];cache.users.delete(id);ro.gone.add(id);ro.list=null;emit('users','del',id)}},()=>{});
  unsubs.set('u:'+id,off);
  avQ.push(id);if(!avT)avT=setTimeout(avPump,0)}
/* avatar pictures can be big: fetch them a few at a time instead of hundreds at once */
const avQ=[];let avT=0;
/* v1.12: live, so a new profile picture shows up for everyone without a reload (it was read once and then never again) */
function avPump(){avT=0;const batch=avQ.splice(0,6);batch.forEach(id=>{const off=FB.onValue(FB.ref(db,'avatars/'+id+'/a'),s=>{const v=s.val(),cur=(raw.avatars[id]||{}).a||'';const nv=typeof v==='string'?v:'';if(nv===cur)return;
  raw.avatars[id]=Object.assign({},raw.avatars[id],{a:nv});refreshUser(id);saveUsers()},()=>{});unsubs.set('av:'+id,off)});
  if(avQ.length)avT=setTimeout(avPump,120)}
const bannerWant=new Set(),bannerPending={};
const gifWant=new Set();
function wantGif(id){if(gifWant.has(id)||!(id===ME||nitroOn(id)||isOwnerId(id)))return;gifWant.add(id);
  listenRaw('avatars/'+id+'/g',(v,err)=>{if(err)return;const nv=typeof v==='string'?v:'';if(nv===((raw.avatars[id]||{}).g||''))return;
    raw.avatars[id]=Object.assign({},raw.avatars[id],{g:nv});refreshUser(id);try{window.dispatchEvent(new CustomEvent('ich-avgif',{detail:id}))}catch(_){}})}
function wantBanner(id){id=String(id);if(FB&&/^[0-9]+$/.test(id))wantGif(id);if(!FB||!/^[0-9]+$/.test(id)||bannerWant.has(id))return;bannerWant.add(id);
  /* live, so a banner someone sets after you looked at them still shows up */
  listenRaw('avatars/'+id+'/b',(v,err)=>{if(err)return;const cur=(raw.avatars[id]||{}).b||'';const nv=typeof v==='string'?v:'';if(nv===cur)return;
    if(bannerPending[id]!=null&&nv!==bannerPending[id])return;/* an older value arriving while yours is still uploading */raw.avatars[id]=Object.assign({},raw.avatars[id],{b:nv});refreshUser(id);try{window.dispatchEvent(new CustomEvent('ich-banner',{detail:id}))}catch(_){}})}
const saveUsers=()=>kvSave('users',()=>{const o={};Object.keys(raw.users).forEach(id=>{o[id]={u:raw.users[id],a:(raw.avatars[id]||{}).a||null}});return o},15000);/* v1.11: every 15 s at most - this copies every loaded profile picture, which was heavy while people load */
/* ---------- the official server, built from v54's own nodes ---------- */
/* staff (owners/admin/mods), custom roles (customroles/) and the Daily Spin flairs (roles/ + flair/), like v54's member list.
   Nitro / Nitro Basic are badges, not roles. */
const FLAIRS=[['confetti','Confetti Blast','#ff5fc0'],['gold','Golden Flair','#e6a91f'],['rainbow','Rainbow Flair','#5aa9ff'],['crown','Crown Flair','#8b78ff'],['neon','Neon Flair','#27d8f0'],['lucky','Lucky Flair','#22a95e'],['ice','Ice Flair','#3f86f5'],['fire','Fire Flair','#ff4a0f']];
const crList=()=>Object.entries(raw.croles||{}).filter(([k,v])=>isObj(v)&&/^(?=.*[^\s])[A-Za-z0-9 _-]{1,40}$/.test(k)).map(([k,v])=>({id:k,name:String(v.name==null?k:v.name).trim().slice(0,24)||k,color:/^#[0-9a-fA-F]{3,8}$/.test(v.color||'')?v.color:'#7c6cff',rank:Number(v.rank)||0,members:isObj(v.members)?v.members:{},expires:isObj(v.expires)?v.expires:{},shop:/^shop_\d+$/.test(k)?{pk:v.pk,at:+v.at||0}:null})).sort((a,b)=>b.rank-a.rank||a.name.localeCompare(b.name));
/* v1.20.6: during the Christmas event the site owner's (3000) Owner role is "Santa Suki" (same powers); other owners keep Owner */
const santaFor=id=>winterOn()&&String(id)===String(ICH.SUPER_ID||'3000');
const tierLook=pk=>{const p=ICH.Paid&&ICH.Paid.PACKS[pk];return p&&p.look||null};
function ichRolesOf(id){const out=[];if(isOwnerId(id))out.push(santaFor(id)?'ich_santa':'ich_owner');else if(isAdminId(id))out.push('ich_admin');else if(isModId(id))out.push('ich_mod');
  const now=Date.now()+SKEW;crList().forEach(r=>{const m=r.members[id];if((m===1||m===true)&&!(typeof r.expires[id]==='number'&&r.expires[id]<=now)){/* v1.28.1: a bought role is one role for everybody who has it */if(r.shop&&tierLook(r.shop.pk))out.push('ich_pd_'+r.shop.pk);else out.push('ich_cr_'+r.id.replace(/\s+/g,'_'))}});
  const lr=raw.lroles[id]||{},f=raw.flair[id];FLAIRS.forEach(([k])=>{if(lr[k]===true||(isObj(f)&&f.preset===k&&typeof f.until==='number'&&f.until>now))out.push('ich_fl_'+k)});
  /* v1.18: winter roles won on the Christmas Wheel (xmas/role/<id>/<role> = true) */
  const xr=raw.xroles[id];if(isObj(xr))WINTER().forEach(([k])=>{if(xr[k]===true)out.push('ich_wr_'+k)});
  /* v1.19 Supporter (supporters/<id>, set by 3000 only) */if(isObj(raw.supp[id]))out.push('ich_supporter');
  /* v1.20 Contributor (contributors/<id>, set by 3000 only) */if(isObj(raw.contrib[id]))out.push('ich_contributor');
  return out}
const WINTER=()=>ICH.XMAS&&ICH.XMAS.ROLES?Object.entries(ICH.XMAS.ROLES).map(([k,r])=>[k,r.name,r.color,r]):[];
function buildOfficial(){const sid=OFFICIAL;
  setSeg('servers','ich:server',[{id:sid,name:'Itsuki’s Chat Hub',ownerId:String(ICH.SUPER_ID||'3000'),official:true,open:true,community:true,createdAt:0,desc:'The official server.',icon:{c1:'#7f1d1d',c2:'#ef4444',text:'ICH'},boosts:boostCount(OFFICIAL),memberCount:ro.ready?roster().length:undefined,
    /* v1.20.1: ICH's own tag is [SUKI] with a blossom until an owner changes it */
    tag:raw.ichTag&&typeof raw.ichTag.t==='string'&&/^[A-Za-z0-9]{2,4}$/.test(raw.ichTag.t)?raw.ichTag.t.toUpperCase():(raw.ichTag&&raw.ichTag.t===''?'':'SUKI'),tagE:raw.ichTag&&typeof raw.ichTag.e==='string'?ICH.cut(raw.ichTag.e,16):(raw.ichTag&&raw.ichTag.t?'':'🌸'),tagC:raw.ichTag&&typeof raw.ichTag.c==='string'&&/^#[0-9a-fA-F]{6}$/.test(raw.ichTag.c)?raw.ichTag.c:(raw.ichTag&&raw.ichTag.t?'':'#ff8fc8')}]);
  const me=ME,can=g=>g==='vip'?(isOwnerId(me)||vipOn(me)||mvpOn(me)):g==='mvp'?(isOwnerId(me)||mvpOn(me)):g==='mod'?modUp(me):true;
  const rows=[];ICH_CATS.forEach(([c,n,p])=>rows.push({id:catId(sid,c),catId:c,serverId:sid,name:n,type:'category',pos:p,parent:null,builtin:true}));
  ICH_CHANNELS.forEach(c=>{if(c.gate&&!can(c.gate))return;if(c.event&&!winterOn())return;rows.push({id:c.id,cid:c.cid,serverId:sid,name:c.name,type:c.type,pos:c.pos,parent:catId(sid,c.cat),topic:c.topic,locked:!!c.locked,royal:!!c.royal,gate:c.gate||null,builtin:true,pollsOnly:!!c.pollsOnly,staffPolls:!!c.staffPolls,slow:c.slow||0,hint:c.hint||'',semi:!!c.semi,spam:!!c.spam,gamenight:!!c.gamenight,art:!!c.art,music:!!c.music,memes:!!c.memes,yt:!!c.yt,anime:!!c.anime})});
  setSeg('channels','ich:builtin',rows);
  const R0={viewChannels:true,sendMessages:true,readHistory:true,addReactions:true,attachFiles:true,embedLinks:true,connect:true,speak:true,video:true/* v1.21.5: camera + screen share in ICH voice */,changeNickname:false,createInvite:false};
  setSeg('roles','ich:roles',[{id:'r_everyone_'+sid,serverId:sid,name:'@everyone',color:'',pos:0,perms:R0},
    /* v1.11 ICH staff: mods time out + delete messages, admins time out + ban from chat, owners also suspend / delete
       accounts. Only the site owner (3000, the server's owner) hands out Orbs, Nitro, roles and cosmetics. */
    {id:'ich_owner',serverId:sid,name:'Owner',color:'#ff5c5c',pos:1000,hoist:true,perms:{timeout:true,ban:true,manageMessages:true,viewAuditLog:true,muteMembers:true,deafenMembers:true,moveMembers:true}},
    ...(winterOn()?[{id:'ich_santa',serverId:sid,name:'Santa Suki',color:'#e8323c',pos:1001,hoist:true,perms:{timeout:true,ban:true,manageMessages:true,viewAuditLog:true,muteMembers:true,deafenMembers:true,moveMembers:true},winter:true}]:[]),

    {id:'ich_admin',serverId:sid,name:'Admin',color:'#ffa23e',pos:990,hoist:true,perms:{ban:true,timeout:true,manageMessages:true,viewAuditLog:true,muteMembers:true,deafenMembers:true,moveMembers:true}},
    {id:'ich_mod',serverId:sid,name:'Mod',color:'#3ba55d',pos:980,hoist:true,perms:{timeout:true,manageMessages:true,muteMembers:true,deafenMembers:true,moveMembers:true}},
    {id:'ich_supporter',serverId:sid,name:'Supporter',color:'#f5c542',pos:950,hoist:true,perms:{},supporter:true},
    {id:'ich_contributor',serverId:sid,name:'Contributor',color:'#3fd0c9',pos:945,hoist:true,perms:{},contributor:true},
  ].concat(['r3','r2','r1'].filter(tierLook).map((k,i)=>Object.assign({},tierLook(k),{id:'ich_pd_'+k,serverId:sid,pos:954-i/* over the Supporter role their owners also have */,hoist:true,perms:{}})),crList().filter(r=>!r.shop).map((r,i)=>({id:'ich_cr_'+r.id.replace(/\s+/g,'_'),serverId:sid,name:r.name,color:r.color,pos:900-i,hoist:true,perms:{}})),
    WINTER().map(([k,n,c,r],i)=>Object.assign({},r.look,{id:'ich_wr_'+k,serverId:sid,name:n,color:c,pos:r.rank?951/* under the bought roles, over Supporter */:k==='special'?610:600-i,hoist:true,perms:{},winter:true}))/* v1.20.1: Special Snowflake is the top Christmas role */,
    FLAIRS.map(([k,n,c],i)=>({id:'ich_fl_'+k,serverId:sid,name:n,color:c,pos:500-i,hoist:true,perms:{}}))));
  Object.keys(raw.users).forEach(refreshUser)}
/* ---------- v1.11 server boosts: Nitro includes 2. ich2/boostSlots/<me>/<0|1> = server, ich2/boosts/<server>/<me>_<slot> = true.
   A boost only counts while the slot really points at that server and the booster still has Nitro. ---------- */
const nitroOn=id=>mvpOn(id)||(typeof raw.trial[id]==='number'&&raw.trial[id]>Date.now()+SKEW)||String(id)===String(ICH.SUPER_ID||'3000');
function boostCount(sid){let n=0;Object.keys(raw.boosts[sid]||{}).forEach(k=>{const m=/^(\d+)_([01])$/.exec(k);if(m&&raw.boosts[sid][k]===true&&(raw.slots[m[1]]||{})[m[2]]===sid&&nitroOn(m[1]))n++});return n+xb(sid)}
/* v1.28.0: bought boosts (ich2/xboost/<server>, only 3000 writes it) */
const xb=sid=>{const n=raw.xboost[sid];return typeof n==='number'&&n>0?Math.floor(n):0};
const boostSubs=new Set();
function watchBoosts(sid){if(!FB||boostSubs.has(sid))return;boostSubs.add(sid);listenRaw('ich2/boosts/'+sid,v=>{raw.boosts[sid]=isObj(v)?v:{};boostsChanged(sid)})}
/* v1.26.1: a boost counts while its booster has Nitro, but the counts were only added up again when a BOOST changed. When someone's
   Nitro (or trial) arrived or changed after that, their boosts stayed uncounted on everyone else's page until a reload. Now every
   change to who has Nitro adds them up again; a server is only redrawn when its number really changed. */
const boostSeen={};
function boostsAll(){[OFFICIAL,...srvSubs].forEach(sid=>{const n=boostCount(sid);if(boostSeen[sid]!==n)boostsChanged(sid)})}
function boostsChanged(sid){boostSeen[sid]=boostCount(sid);if(sid===OFFICIAL){buildOfficial();return}if(raw.srv[sid]&&srvSubs.has(sid))setSeg('servers','srv:'+sid,[serverRow(sid,raw.srv[sid])]);else emit('servers','boosts',sid)}
/* ---------- servers ---------- */
function serverRow(sid,s){const nm=String(s.name||'Server');const ico=Object.assign({text:typeof s.icon==='string'&&s.icon&&!/^data:/.test(s.icon)?s.icon:nm.split(/\s+/).filter(Boolean).slice(0,3).map(w=>ICH.first(w)).join('').toUpperCase()},colors(nm));
  if(typeof s.img==='string'&&s.img)ico.img=s.img;const d=raw.discovery[sid];
  return {id:sid,name:nm,ownerId:String(s.ownerId),boosts:boostCount(sid),createdAt:N(s.createdAt)||0,desc:s.desc||(d&&d.desc)||'',icon:ico,community:!!d,tags:d&&d.tags||'',category:d&&d.cat||'',memberCount:d&&d.members||undefined,sys:s.sys||null,welcome:s.welcome,
    /* v1.20: banner, default notifications, the server tag (clan tag) */
    priv:s.priv===true,banner:typeof s.banner==='string'&&s.banner?s.banner:'',defNotif:s.defNotif==='mentions'?'mentions':'all',tag:typeof s.tag==='string'&&/^[A-Za-z0-9]{2,4}$/.test(s.tag)?s.tag.toUpperCase():'',tagE:typeof s.tagE==='string'?ICH.cut(s.tagE,16):'',tagC:typeof s.tagC==='string'&&/^#[0-9a-fA-F]{6}$/.test(s.tagC)?s.tagC:'',
    /* v1.21: welcome message, accent colour, rules shown to new members */
    wmsg:typeof s.wmsg==='string'?ICH.cut(s.wmsg,200):'',acc:typeof s.acc==='string'&&/^#[0-9a-fA-F]{6}$/.test(s.acc)?s.acc:'',srules:typeof s.srules==='string'?ICH.cut(s.srules,2000):'',screenOn:s.screenOn===true}}
/* ICH strays (the accidental #general-2 and the like): same test as v54's DModel.isIchStray - a record under
 * serverChannels/ich that copies a builtin's name (optionally with -N) or points at a builtin's history.
 * Builtin override records (cid = builtin id) are hidden too: they are settings for a builtin, not channels. */
const ICH_NAMES=ICH_CHANNELS.map(c=>c.name.toLowerCase()),ICH_KEYS=ICH_TEXT_KEYS.concat(['vip','mvp','voice','ich_voice']);
const ichOverride=(sid,cid)=>sid===OFFICIAL&&ICH_CHANNELS.some(c=>c.cid===cid||c.id===cid);
function ichStray(sid,cid,x){if(sid!==OFFICIAL||!isObj(x)||ichOverride(sid,cid))return false;const n=String(x.name||'').toLowerCase().trim(),base=n.replace(/-\d+$/,'');
  return ICH_NAMES.includes(n)||(base!==n&&ICH_NAMES.includes(base))||(x.key!=null&&ICH_KEYS.includes(String(x.key)))}
const isJunk=(sid,cid,x)=>ichOverride(sid,cid)||ichStray(sid,cid,x);
let junkDone=false;
/* owners remove the stray RECORD for good (never messages/<key>); channelServer/roomMembers only when they map to ICH */
async function purgeJunk(){if(junkDone||!ME||!isOwnerId(ME))return;const cs=raw.chans[OFFICIAL]||{},list=Object.entries(cs).filter(([cid,x])=>ichStray(OFFICIAL,cid,x));if(!list.length)return;junkDone=true;
  const p={};for(const [cid,x] of list){p['serverChannels/'+OFFICIAL+'/'+cid]=null;const k=x.key!=null?String(x.key):'';
    if(k&&!ICH_KEYS.includes(k)){let m=null;try{m=await R.get('channelServer/'+k)}catch(_){}if(m===OFFICIAL)p['channelServer/'+k]=null}}
  R.update(p).then(()=>console.info('[remote] removed stray ICH channels',Object.keys(p))).catch(e=>{junkDone=false;console.warn('[remote] purge',e&&e.message)})}
function channelRows(sid){const out=[];const cs=raw.chans[sid]||{},ks=raw.cats[sid]||{};
  Object.entries(ks).forEach(([c,x])=>{if(isObj(x))out.push({id:catId(sid,c),catId:c,serverId:sid,name:String(x.name||'category'),type:'category',pos:N(x.pos)||0,parent:null})});
  /* a channel whose category record is missing still shows (v54 keeps it): text/voice get their default category, others sit at the top */
  const made=new Set();const parentOf=c=>{if(!c)return null;c=String(c);if(isObj(ks[c]))return catId(sid,c);
    if((c==='text'||c==='voice')&&sid!==OFFICIAL){if(!made.has(c)){made.add(c);out.push({id:catId(sid,c),catId:c,serverId:sid,name:c==='text'?'Text Channels':'Voice Channels',type:'category',pos:c==='text'?0:1,parent:null,virtual:true})}return catId(sid,c)}
    return sid===OFFICIAL?catId(sid,c):null};
  Object.entries(cs).forEach(([cid,x])=>{if(!isObj(x)||isJunk(sid,cid,x))return;const key=x.key||cid;const t=String(x.type||'text');
    out.push({id:key,cid,serverId:sid,name:String(x.name||cid),type:t==='voice'?'voice':(t==='announce'||t==='news')?'announce':'text',pos:N(x.pos)||0,parent:parentOf(x.cat),topic:String(x.topic||''),nsfw:!!x.nsfw,ov:isObj(x.ov)?x.ov:null,slowS:Math.max(0,Math.min(21600,Math.round(N(x.slow)||0)))})});
  return out}
const srvSubs=new Set();
function watchServer(sid){if(srvSubs.has(sid)||sid===OFFICIAL)return;srvSubs.add(sid);watchEmoji(sid);watchBoosts(sid);
  discRows();listenRaw('servers/'+sid,v=>{if(v)raw.srv[sid]=v;else delete raw.srv[sid];setSeg('servers','srv:'+sid,v?[serverRow(sid,v)]:[])});
  listenRaw('serverChannels/'+sid,v=>{raw.chans[sid]=v||{};setSeg('channels','ch:'+sid,channelRows(sid));grantAccess(sid)});
  listenRaw('serverCats/'+sid,v=>{raw.cats[sid]=v||{};setSeg('channels','ch:'+sid,channelRows(sid))});
  listen('serverRoles/'+sid,'roles',v=>{const rows=Object.entries(v).filter(([,x])=>isObj(x)).map(([r,x])=>({id:roleId(sid,r),rid:r,serverId:sid,name:String(x.name||'role'),color:String(x.color||''),pos:r==='everyone'?0:Math.max(1,N(x.pos)||1),hoist:!!x.hoist,mentionable:!!x.mentionable,perms:permsIn(x.perms)}));
    /* v54 DModel.roles(): a server with no stored @everyone gets the default one (view, send, files, react, history, nick, invite, voice) */
    if(!rows.some(r=>r.rid==='everyone'))rows.push({id:roleId(sid,'everyone'),rid:'everyone',serverId:sid,name:'@everyone',color:'',pos:0,hoist:false,mentionable:false,virtual:true,perms:permsIn({view:true,send:true,files:true,react:true,history:true,changeNick:true,invite:true,voiceJoin:true,voiceSpeak:true})});
    return rows});
  listen('serverMembers/'+sid,'members',v=>Object.entries(v).map(([u,x])=>{x=isObj(x)?x:{};wantUser(u);return {id:sid+':'+u,serverId:sid,userId:u,roles:Object.keys(isObj(x.roles)?x.roles:{}).filter(r=>x.roles[r]).map(r=>roleId(sid,r)),nick:String(x.nick||''),joinedAt:N(x.at)||0,p:x.p||null}}));
  listen('serverBans/'+sid,'bans',v=>Object.entries(v).map(([u,x])=>({id:sid+':'+u,serverId:sid,userId:u,by:String((x||{}).by||''),reason:String((x||{}).reason||''),at:N((x||{}).at)||0,until:null})));
  listen('serverMutes/'+sid,'mutes',v=>Object.entries(v).map(([u,x])=>({id:sid+':'+u,serverId:sid,userId:u,until:typeof x==='number'?x:null,at:0,by:'',reason:''})));
  listen('invites/'+sid,'invites',v=>Object.entries(v).filter(([,x])=>isObj(x)).map(([c,x])=>({id:c,code:c,serverId:sid,by:String(x.by||''),at:N(x.at)||0,uses:N(x.uses)||0,max:N(x.max)||0,exp:N(x.exp)||null})));
  listen('auditLog/'+sid,'modLog',v=>Object.entries(v).filter(([,x])=>isObj(x)).map(([k,x])=>({id:k,serverId:sid,type:String(x.act||''),actor:String(x.by||''),target:String(x.target||''),detail:String(x.reason||x.extra||x.name||''),at:N(x.at)||0})),{last:150})}
function unwatchServer(sid){if(!srvSubs.has(sid))return;srvSubs.delete(sid);Object.values(raw.chans[sid]||{}).forEach(c=>{const k=c&&c.key;if(!k)return;['messages/'+k,'reactions/'+k,'prev:'+k].forEach(unlistenKey);unlisten('m:'+k);unlisten('p:'+k);msgSubs.delete(k);prevSubs.delete(k)});['servers/','serverChannels/','serverCats/','serverRoles/','serverMembers/','serverBans/','serverMutes/','invites/','auditLog/'].forEach(p=>unlisten(p+sid));
  unlisten('ch:'+sid);unlisten('srv:'+sid);discRows()}
/* v54's message rules let you read a server channel once roomMembers/<key>/<you> exists; members write their own */
const accessDone={};
function grantAccess(sid){if(!ME||sid===OFFICIAL||!raw.mySrv[sid])return;const keys=Object.values(raw.chans[sid]||{}).map(c=>c&&c.key).filter(Boolean).sort();if(!keys.length)return;
  const text=Object.values(raw.chans[sid]||{}).filter(c=>c&&c.key&&c.type!=='voice').map(c=>c.key);
  const sig=keys.join(',');if(accessDone[sid]===sig){text.forEach(watchPreview);return}accessDone[sid]=sig;const p={};keys.forEach(k=>p['roomMembers/'+k+'/'+ME]=true);
  FB.update(FB.ref(db),p).then(()=>text.forEach(watchPreview),()=>{delete accessDone[sid]})}
/* ---------- messages ---------- */
/* v1.15.2: adding a reaction stores when (so "reacted by" can list the newest). Until the new rules are published the
   database only takes `true`: then it falls back to that, and stays on it for this visit. */
let rxMode='ts';
function rxAdd(path){const plain=()=>R.update({[path]:true}).catch(e=>{console.warn('[remote] reaction refused',e&&e.message);R.onDenied&&R.onDenied({[path]:true},e)});
  if(rxMode==='true')return plain();R.update({[path]:{'.sv':'timestamp'}}).then(()=>{rxMode='ts'},e=>{if(denied(e)){rxMode='true';plain()}else plain()})}
/* v1.19.2: on some school computers the live connection handed back your OWN new message with its time still a
   "server time goes here" placeholder instead of a number. The page read that as 0, drew the message in 1969 (the top of
   the channel, out of sight: "it sent but I can't see it") and the Christmas Wheel couldn't count it. The database always
   has the right time (the rules only take a number), so: never trust a time that isn't one. Until the real one arrives the
   message uses the time you sent it (or the time inside its id), and the real time is asked for straight from the database. */
const okAt=v=>typeof v==='number'&&isFinite(v)&&v>1e12;
const sentAt=new Map();
const PCI={};for(let i=0;i<64;i++)PCI['-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'.charAt(i)]=i;
function idTime(id){id=String(id||'');let m=/^m_([0-9a-z]{8})/.exec(id);if(m){const t=parseInt(m[1],36);return okAt(t)?t:0}
  if(id.length===20&&id[0]==='-'){let t=0;for(let i=0;i<8;i++){const c=PCI[id[i]];if(c==null)return 0;t=t*64+c}return okAt(t)?t:0}return 0}
const atAsk=new Map();
function fixAt(key,mid){const k=key+'/'+mid,n=atAsk.get(k)||0;if(n<0||n>=6)return;atAsk.set(k,n+1);
  setTimeout(async()=>{let v=null;try{v=await R.getFresh('messages/'+k+'/at',8000,okAt)}catch(_){}
    if(!okAt(v)){if(atAsk.get(k)>0)fixAt(key,mid);return}atAsk.set(k,-1);
    ['m:','r:','p:'].forEach(pre=>{const o=raw.msgs[pre+key];if(o&&isObj(o[mid])&&!okAt(o[mid].at)){o[mid]=Object.assign({},o[mid],{at:v});pushMsgs(key,pre+key)}})},n?1500*n:300)}
/* v1.19.3: a friend's school PC: his own message showed, then vanished as soon as anyone else posted. The channel's
   live listener handed his page a list without it (or without its time), though it was saved and everyone else saw it.
   Messages you sent this visit no longer vanish on the listener's word: when one drops out, the page asks the database
   itself (plain HTTPS where possible). Still there: it stays, with its real time. Really deleted: it goes.
   What the listener did is written to the Ctrl+Shift+D report, so the cause can be found. */
const mine=new Map();   /* id -> {key, at: when sent} */
const MINE_MS=30*60e3,ownAsk=new Map();
const ownNote=s=>{try{(ICH.__errs=ICH.__errs||[]).push(new Date().toTimeString().slice(0,8)+' own message: '+s);if(ICH.__errs.length>25)ICH.__errs.shift()}catch(_){}};
function keepMine(id){const o=mine.get(id);if(!o)return false;if(Date.now()-o.t>MINE_MS){mine.delete(id);return false}checkMine(id);return true}
function checkMine(id){const o=mine.get(id);if(!o)return;const last=ownAsk.get(id)||0;if(Date.now()-last<4000)return;ownAsk.set(id,Date.now());
  const key=o.key,p='messages/'+key+'/'+id;
  (async()=>{let x=null,how='';
    if(restOk()){try{x=await restCall(p,{ms:9000});how='https'}catch(e){how='https failed: '+(e&&(e.code||e.message))}}
    if(!isObj(x)){try{const v=await R.getT(p,9000);if(isObj(v)){x=v;how+=(how?', ':'')+'live read'}}catch(_){}}
    if(!mine.has(id))return;
    if(!isObj(x)||x.senderId==null){if((how.startsWith('https')&&!/failed/.test(how))||!restOk()){ownNote(id+' gone from the database: removed');mine.delete(id);gone.add(id);goneAsk.set(id,'gone');
        const oo=raw.msgs['o:'+key];if(oo&&oo[id]){delete oo[id];pushMsgs(key,'o:'+key)}cache.messages.delete(id);emit('messages','del',id)}
      return}
    const lx=(raw.msgs['m:'+key]||{})[id];ownNote(id+' kept: listener '+(lx?'had at='+JSON.stringify(lx.at):'didn’t have it')+', database at='+x.at+' ('+how+')');
    const oo=raw.msgs['o:'+key]=raw.msgs['o:'+key]||{};oo[id]=x;pushMsgs(key,'o:'+key)})()}
/* the listener has it again (with a real time): no need to hold it */
/* every listener update: any message I sent that it's missing, or has without a real time, gets checked */
function mineList(key){const m=raw.msgs['m:'+key]||{};mine.forEach((o,id)=>{if(o.key!==key||pendingMsgs.has(id))return;const x=m[id];
  if(!isObj(x)||!(typeof x.at==='number'&&x.at>1e12))checkMine(id)})}
function mineSeen(key){const m=raw.msgs['m:'+key]||{},oo=raw.msgs['o:'+key];if(!oo)return;let ch=false;
  Object.keys(oo).forEach(id=>{const x=m[id];if(isObj(x)&&typeof x.at==='number'&&x.at>1e12){delete oo[id];ch=true}});if(ch)pushMsgs(key,'o:'+key)}
function msgRow(key,mid,x){const attach=[];arr(x.images).forEach(i=>{if(typeof i==='string')attach.push({type:'image',src:i,name:'image',w:520,h:300})});
  arr(x.files).forEach(f=>{if(!isObj(f))return;const up=/^ich2f:([A-Za-z0-9_-]{16,32})$/.exec(typeof f.url==='string'?f.url:'');
    /* v1.15: a file stored in the database (js/db/files.js); preview = "w:480,h:270,d:12.5,t:video/mp4,s:c" */
    if(up){const pv={};String(f.preview||'').split(',').forEach(kv=>{const i=kv.indexOf(':');if(i>0)pv[kv.slice(0,i)]=kv.slice(i+1)});
      /* v1.15.3: r:1 = the file belongs to an earlier message (a favorite GIF sent again, or a forward): deleting this one keeps the file */
      attach.push(Object.assign({type:['gif','video','audio'].includes(f.kind)?f.kind:'file',fid:up[1],name:ICH.wf(String(f.name||'file')),size:N(f.size)||0,mime:String(pv.t||'').slice(0,100),w:N(pv.w)||0,h:N(pv.h)||0,dur:Number(pv.d)||0,sv:/^[cnd]$/.test(pv.s||'')?pv.s:''},pv.r==='1'?{re:1}:{}));return}
    attach.push(f.kind==='gif'?{type:'gif',url:f.url,title:ICH.wf(f.name||'GIF'),w:300,h:220,src:'giphy'}:{type:f.kind==='video'?'video':'file',url:f.url,name:ICH.wf(f.name||'file'),size:f.size?String(f.size):''})});
  /* v1.15.2: a reaction holds the time it was added (older ones just `true`, counted as oldest): oldest first */
  const rx={};Object.entries((raw.rx[key]||{})[mid]||((raw.rxh[key]||{})[mid])||{}).forEach(([e,m])=>{const l=Object.keys(m||{}).filter(u=>m[u]).map((u,i)=>[u,typeof m[u]==='number'?m[u]:0,i]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]).map(x=>x[0]);if(l.length){const k=rxIn(dec(e));rx[k]=(rx[k]||[]).concat(l.filter(u=>!(rx[k]||[]).includes(u)))}});
  const fl=(raw.flags[key]||{})[mid];
  let at=N(x.at);if(!okAt(at)){at=sentAt.get(mid)||idTime(mid)||Date.now()+SKEW;fixAt(key,mid)}
  return {id:mid,chId:key,authorId:String(x.senderId),at,text:typeof x.text==='string'?ICH.wf(x.text):'',attach,reactions:rx,scan:typeof x.scan==='string'?x.scan:null,flag:typeof fl==='string'?fl:null,replyTo:isObj(x.replyTo)?String(x.replyTo.id):null,replyPv:isObj(x.replyTo)?{a:x.replyTo.senderId!=null?String(x.replyTo.senderId):'',t:typeof x.replyTo.preview==='string'?ICH.wf(x.replyTo.preview):''}:undefined,editedAt:N(x.editedAt)||undefined,pinned:N(x.pin)>0||undefined,pinAt:N(x.pin)||undefined,sys:x.sys?String(x.sys):undefined,pings:arr(x.pings),sending:pendingMsgs.has(mid)||undefined}}
function pushMsgs(key,seg){const v=raw.msgs[seg]||{};setSeg('messages',seg,Object.entries(v).filter(([,x])=>isObj(x)&&x.senderId!=null).map(([k,x])=>{wantUser(String(x.senderId));return msgRow(key,k,x)}))}
const msgSubs=new Set(),prevSubs=new Set();
/* v1.20.6: replies to a deleted message kept showing the original's saved preview, because only the newest messages are
   loaded and a missing original looked like an older one that just wasn't loaded yet. Now the page knows when one is gone:
   - a message that drops out of the open channel while it's still inside the loaded window was deleted (live);
   - you deleted it yourself;
   - otherwise, for an original that isn't loaded, the database is asked once whether it still exists. */
const gone=new Set(),goneAsk=new Map();
function noteGone(prev,next){if(!isObj(prev)||!isObj(next))return;let lo=null;
  for(const k in next){if(gone.delete(k))goneAsk.delete(k);const x=next[k];if(isObj(x)&&okAt(x.at)&&(lo===null||x.at<lo))lo=x.at}
  if(lo===null)return;
  for(const k in prev){if(k in next)continue;const x=prev[k];if(isObj(x)&&okAt(x.at)&&x.at>=lo&&!pendingMsgs.has(k)){gone.add(k);goneAsk.set(k,'gone')}}}
function checkGone(key,id){if(!FB||!ME||!key||!id)return;id=String(id);if(gone.has(id))return;
  const a=goneAsk.get(id);if(a==='here'||a==='gone'||a==='asking')return;if(typeof a==='number'&&Date.now()-a<30000)return;
  goneAsk.set(id,'asking');const p='messages/'+key+'/'+id+'/senderId';
  (async()=>{let v=null,known=false;
    try{v=await R.getT(p,9000);known=true}catch(_){}
    if(!known&&restOk()){try{v=await restCall(p,{ms:9000});known=true}catch(_){}}
    if(!known){goneAsk.set(id,Date.now());return}
    if(v==null){gone.add(id);goneAsk.set(id,'gone');emit('messages','sync','gone:'+key)}else goneAsk.set(id,'here')})()}
/* the database refuses to read a DM before you're in dmMembers, and a server channel before roomMembers has you -
   a refused listener never comes back, so make sure first */
const pendingDm=new Set();
const msgLimit={},msgLoaded=new Set(),msgMore={};
function watchMsgs(key){if(key&&FB){openKey=key;if(!rpT)rpSchedule()}if(!FB||!key||msgSubs.has(key))return;
  if(/^dm_/.test(key)&&!(raw.dmm[key]&&raw.dmm[key][ME])&&!reqFrom(key)){pendingDm.add(key);return}
  if(/^gdm_/.test(key)&&!(raw.rmem[key]&&raw.rmem[key][ME]===true)){pendingDm.add(key);return}
  msgSubs.add(key);const seg='m:'+key;msgLimit[key]=msgLimit[key]||50;
  if(!msgLoaded.has(key))KV.get(ME+':msgs:'+key).then(rows=>{if(Array.isArray(rows)&&!msgLoaded.has(key)&&msgSubs.has(key)){setSeg('messages','c:'+key,rows.map(r=>Object.assign({},r,{cached:true})));emit('messages','cache',key)}});
  listenRaw('polls/'+key,v=>{raw.polls[key]=v||{};emit('messages','polls',key)});
  listenRaw('ich2/flags/'+key,v=>{raw.flags[key]=isObj(v)?v:{};const sg='m:'+key;if(raw.msgs[sg])pushMsgs(key,sg)});
  const go=()=>{rawListen('messages/'+key,(v,err)=>{if(err)return;const was=raw.msgs[seg];raw.msgs[seg]=v||{};noteGone(was,raw.msgs[seg]);pruneR(key);mineSeen(key);mineList(key);const n=Object.keys(raw.msgs[seg]).length;msgMore[key]=n>=msgLimit[key];onLive(key,was,raw.msgs[seg]);
      if(!msgLoaded.has(key)){msgLoaded.add(key);setSeg('messages','c:'+key,[])}rxWatch(key,seg);pushMsgs(key,seg);
      kvSave('msgs:'+key,()=>cache.messages?[...cache.messages.values()].filter(m=>m.chId===key&&!m.cached&&!m.failed&&!m.sending).sort((a,b)=>a.at-b.at).slice(-50):[],2500)},{last:msgLimit[key],byAt:true});
    };
  const c=cache.channels.get(key);
  if(c&&c.type!=='voice'&&!RESERVED.has(key))FB.update(FB.ref(db),{['roomMembers/'+key+'/'+ME]:true}).catch(()=>{}).then(go);else go()}
/* v1.14.5: on a poor live connection (compatible mode, or not connected) new messages in the open channel could take ages to
   show up. While that's the case, the open channel is also checked every few seconds with a small plain HTTPS request
   (REST API, only messages newer than the newest one on screen). The live listener stays the source of truth: anything it
   already has is dropped from this list. */
let openKey=null,rpT=0,rpBusy=false;
function rpSchedule(){clearTimeout(rpT);rpT=setTimeout(restPoll,4000)}
/* by message time, not key: new-site ids (m_...) and v54 push ids (-...) don't sort together */
const newestAt=o=>{let t=null;for(const k in o){const x=o[k];if(isObj(x)&&typeof x.at==='number'&&(t===null||x.at>t))t=x.at}return t};
function pruneR(key){const rr=raw.msgs['r:'+key];if(!rr)return;const m=raw.msgs['m:'+key]||{},top=newestAt(m);let ch=false;
  Object.keys(rr).forEach(k=>{const x=rr[k];if(k in m||(top!==null&&isObj(x)&&typeof x.at==='number'&&x.at<top-60000)){delete rr[k];ch=true}});if(ch)pushMsgs(key,'r:'+key)}
async function restPoll(){rpT=0;if(!ME)return;const key=openKey;
  if(rpBusy||!key||!msgSubs.has(key)||document.hidden||!restOk()||!poorLink())return rpSchedule();
  rpBusy=true;try{const m=raw.msgs['m:'+key]||{},rr=raw.msgs['r:'+key]||{};const a=newestAt(m),b=newestAt(rr),top=a===null?b:(b===null||a>b?a:b);
    const qs='orderBy='+encodeURIComponent('"at"')+(top!==null?'&startAt='+Math.floor(top-30000)+'&limitToFirst=80':'&limitToLast=50');
    const v=await restCall('messages/'+key,null,qs);if(key!==openKey||!ME)return;
    const add=isObj(v)?Object.entries(v).filter(([k,x])=>isObj(x)&&x.senderId!=null&&!(k in m)&&!(k in rr)):[];
    if(add.length){const o=Object.assign({},rr);add.forEach(([k,x])=>o[k]=x);const ks=Object.keys(o).sort((x,y)=>(N(o[x].at)||0)-(N(o[y].at)||0));ks.slice(0,Math.max(0,ks.length-60)).forEach(k=>delete o[k]);raw.msgs['r:'+key]=o}
    if(!msgLoaded.has(key)){msgLoaded.add(key);setSeg('messages','c:'+key,[])}
    if(add.length)pushMsgs(key,'r:'+key);else emit('messages','sync','r:'+key)}
  catch(e){if(!(e&&e.code==='rest-network'))console.warn('[remote] REST check',key,e&&(e.code||e.message))}
  finally{rpBusy=false;if(ME)rpSchedule()}}
/* the newest message of each DM / channel, for previews, ordering and unread dots (v54 did the same) */
function watchPreview(key){if(!FB||!key||prevSubs.has(key)||msgSubs.has(key))return;if(/^dm_/.test(key)&&!(raw.dmm[key]&&raw.dmm[key][ME]))return;prevSubs.add(key);const seg='p:'+key;rawListen('messages/'+key,(v,err)=>{if(err)return;raw.msgs[seg]=v||{};pushMsgs(key,seg)},{last:1},'prev:'+key)}
/* ---------- DMs ---------- */
/* v1.14.6 message requests: who is asking to DM me in this conversation (null if nobody / ignored) */
function reqFrom(key){const mm=/^dm_(\d+)_(\d+)$/.exec(key||'');if(!mm||!ME)return null;const o=mm[1]===ME?mm[2]:mm[2]===ME?mm[1]:null;const x=o&&raw.dmReq[o];return isObj(x)&&!x.ignored?o:null}
/* the sender's side: while the other person hasn't accepted (isn't in dmMembers) and you aren't friends, every message you
   send refreshes your request with its text, so it shows up (with a preview) in their Message Requests */
function reqPing(key,r){const mm=/^dm_(\d+)_(\d+)$/.exec(key||'');if(!mm||!ME||!FB)return;const o=mm[1]===ME?mm[2]:mm[2]===ME?mm[1]:null;if(!o)return;
  if((raw.dmm[key]||{})[o]||cache.friends.has([ME,o].sort().join('|')))return;
  const msg=ICH.cut(String(ICH.Mentions?ICH.Mentions.plain(r.text||''):(r.text||'')).trim()||((r.attach||[]).length?'Sent an attachment':''),200);
  const base='dmRequests/'+o+'/'+ME+'/';/* field by field, so an 'ignored' mark is never overwritten (owners can write anywhere) */
  FB.update(FB.ref(db),prep(Object.assign({[base+'at']:Math.round(Date.now()+SKEW)},msg?{[base+'msg']:msg}:{}))).catch(()=>{/* ignored / blocked: say nothing, like Discord */})}
function watchRoom(k){if(roomSubs.has(k))return;roomSubs.add(k);
  listenRaw('rooms/'+k,(v,err)=>{if(err)return;raw.rooms[k]=v||null;dmRows()},null,'room:'+k);
  listenRaw('roomMembers/'+k,(v,err)=>{if(err)return;raw.rmem[k]=v||{};dmRows()},null,'rmem:'+k)}
function unwatchRoom(k){roomSubs.delete(k);['room:'+k,'rmem:'+k].forEach(u=>{const f=unsubs.get(u);if(typeof f==='function')try{f()}catch(_){}unsubs.delete(u)});delete raw.rooms[k];delete raw.rmem[k]}
function dmRows(){const rows=[];const me=ME;
  Object.entries(raw.dmm).forEach(([k,m])=>{if(!isObj(m)||!m[me])return;const mm=/^dm_(\d+)_(\d+)$/.exec(k);if(!mm)return;const members=[mm[1],mm[2]];members.forEach(wantUser);
    rows.push({id:k,type:'dm',members,name:'',lastAt:0,hidden:{},created:0,otherJoined:!!m[members.find(x=>x!==me)]});watchPreview(k)});
  Object.entries(raw.dmReq).forEach(([from,x])=>{if(!isObj(x)||x.ignored)return;const k=dmKey(from,me);if(rows.some(r=>r.id===k))return;wantUser(from);
    rows.push({id:k,type:'dm',members:[String(from),me].sort((a,b)=>a-b),name:'',lastAt:N(x.at)||0,hidden:{},created:N(x.at)||0,request:{from:String(from),msg:String(x.msg||''),at:N(x.at)||0}})});
  /* v1.19: group chats are rooms: userRooms/<me> lists them, rooms/<key> has the name and owner, roomMembers/<key> who's in */
  Object.keys(raw.urooms||{}).forEach(k=>{const rm=raw.rooms[k],mem=raw.rmem[k];if(!isObj(rm)||!isObj(mem)||mem[me]!==true)return;
    const members=Object.keys(mem).filter(i=>mem[i]===true);members.forEach(wantUser);
    rows.push({id:k,type:'group',members,name:String(rm.name||'').trim(),ownerId:String(rm.ownerId||''),lastAt:0,hidden:{},created:0});watchPreview(k)});
  const sig=JSON.stringify(rows.map(r=>[r.id,r.otherJoined,r.request&&r.request.at,r.type==='group'?[r.members.join(','),r.name,r.ownerId]:0]));
  /* rows that are already in the cache keep their local fields (lastAt), so nothing re-sorts or flickers */
  rows.forEach((r,i)=>{const c=cache.dms.get(r.id);if(c&&!c.local)rows[i]=Object.assign({},c,{members:r.members,otherJoined:r.otherJoined,request:r.request||null,hidden:c.hidden||{}},r.type==='group'?{type:'group',name:r.name,ownerId:r.ownerId}:{})});
  if(sig!==dmRows.sig||!segs.dms){dmRows.sig=sig;setSeg('dms','dms',rows)}[...pendingDm].forEach(k=>{if((raw.dmm[k]&&raw.dmm[k][me])||(raw.rmem[k]&&raw.rmem[k][me]===true)){pendingDm.delete(k);watchMsgs(k)}})}
/* ---------- MAP: app rows -> v54 paths ---------- */
const MAP={
  users:{write(r,p){const out={},id=r.id;if(id!==ME&&!isOwnerId(ME))return null;
      if(r.deleted&&!(p&&p.deleted)){return {['users/'+id]:{username:'Deleted User',deleted:true,createdAt:N((raw.users[id]||{}).createdAt)||Date.now()}}}
      const st={displayName:ICH.cut(r.display||'',32),pronouns:ICH.cut(r.pronouns||'',30),description:p&&(p.bio||'')===(r.bio||'')?p.bio:ICH.cut(r.bio||'',nitroOn(id)?600:190),customStatus:ICH.cut(r.customStatus||'',128),status:r.status==='offline'?'invisible':(['online','idle','dnd','invisible'].includes(r.status)?r.status:'online')};
      const pst=p&&{displayName:p.display,pronouns:p.pronouns,description:p.bio,customStatus:p.customStatus,status:p.status==='offline'?'invisible':p.status};
      Object.keys(st).forEach(k=>{if(!pst||pst[k]!==st[k])out['users/'+id+'/style/'+k]=st[k]});
      if((r.avatarImg||null)!==((p&&p.avatarImg)||null)){if(!r.avatarImg)out['avatars/'+id+'/a']='';else if(/^data:image\/jpeg;base64,/.test(r.avatarImg))out['avatars/'+id+'/a']=r.avatarImg;else toJpeg(r.avatarImg,400,0.85).then(j=>R.update({['avatars/'+id+'/a']:j})).catch(()=>ICH.toast&&ICH.toast('Couldn’t save that picture.','err'))}
      /* v1.15: Nitro animated avatar (avatars/<id>/g). Only profiles play it; everywhere else uses the still in avatars/<id>/a */
      if((r.avatarGif||null)!==((p&&p.avatarGif)||null)){const g=typeof r.avatarGif==='string'&&/^data:image\/gif;base64,/.test(r.avatarGif)?r.avatarGif:'';out['avatars/'+id+'/g']=g;raw.avatars[id]=Object.assign({},raw.avatars[id],{g})}
      const bi=r.banner&&r.banner.img||'',pbi=p&&p.banner&&p.banner.img||'';if(bi!==pbi){
        /* v1.9.5: the new banner is shown straight away and stays shown. It used to snap back to the old one (or to
           none) whenever any profile update arrived before the slow resize+upload had finished. */
        const oldB=(raw.avatars[id]||{}).b||'';raw.avatars[id]=Object.assign({},raw.avatars[id],{b:bi});bannerPending[id]=bi;
        if(!bi){out['avatars/'+id+'/b']='';delete bannerPending[id]}else if(/^data:image\/(jpeg|png|webp);base64,/.test(bi)&&bi.length<=150000){out['avatars/'+id+'/b']=bi;setTimeout(()=>{if(bannerPending[id]===bi)delete bannerPending[id]},4000)}
        else toJpeg(bi,1000,0.82,145000).then(j=>R.update({['avatars/'+id+'/b']:j}).then(()=>{if(bannerPending[id]!==bi)return;delete bannerPending[id];raw.avatars[id]=Object.assign({},raw.avatars[id],{b:j});refreshUser(id)}))
          .catch(e=>{if(bannerPending[id]===bi){delete bannerPending[id];raw.avatars[id]=Object.assign({},raw.avatars[id],{b:oldB});refreshUser(id)}ICH.toast&&ICH.toast('Couldn’t save the banner'+(/denied/i.test(e&&e.message||'')?' (the database refused it).':'.'),'err')})}
      const x={pbg:r.pbg&&r.pbg!=='none'?r.pbg:null,nameFont:r.nameFont||null,nameEffect:r.nameEffect||null,nameColors:Array.isArray(r.nameColors)?r.nameColors.slice(0,2):null,statusEmoji:r.statusEmoji||null,deco:r.deco||'none',frame:r.frame||'none',effect:r.effect||'none',nameplate:r.nameplate||'none',nameStyle:r.nameStyle||'default',widgets:r.widgets||[],connections:r.connections||[],themeColors:themeOut(r.themeColors),bannerColor:r.banner&&r.banner.color||null,privacy:r.privacy||null,bubble:r.bubble&&r.bubble!=='none'?r.bubble:null,tz:r.tz||null,stag:r.stag||null,stagT:r.stag&&r.stagT||null,stagE:r.stag&&r.stagE||null,stagC:r.stag&&r.stagC||null};
      const px=p&&{pbg:p.pbg&&p.pbg!=='none'?p.pbg:null,tz:p.tz||null,stag:p.stag||null,stagT:p.stag&&p.stagT||null,stagE:p.stag&&p.stagE||null,stagC:p.stag&&p.stagC||null,nameFont:p.nameFont||null,nameEffect:p.nameEffect||null,nameColors:Array.isArray(p.nameColors)?p.nameColors.slice(0,2):null,statusEmoji:p.statusEmoji||null,deco:p.deco||'none',frame:p.frame||'none',effect:p.effect||'none',nameplate:p.nameplate||'none',nameStyle:p.nameStyle||'default',widgets:p.widgets||[],connections:p.connections||[],themeColors:themeOut(p.themeColors),bannerColor:p.banner&&p.banner.color||null,privacy:p.privacy||null,bubble:p.bubble&&p.bubble!=='none'?p.bubble:null};
      Object.keys(x).forEach(k=>{if(!px||JSON.stringify(px[k])!==JSON.stringify(x[k]))out['ich2/users/'+id+'/'+k]=clean2(x[k])});
      return out}},
  friends:{write(r){const o=r.a===ME?r.b:r.a;return {['friends/'+ME+'/'+o]:true,['friends/'+o+'/'+ME]:true,['dmMembers/'+dmKey(ME,o)+'/'+ME]:true}},
    del(r){const o=r.a===ME?r.b:r.a;return {['friends/'+ME+'/'+o]:null}}},
  friendRequests:{write(r){return r.from===ME?{['friendRequests/'+r.to+'/'+ME]:Object.assign({at:r.at||Date.now()},r.msg?{msg:String(r.msg).slice(0,120)}:{}),['sentRequests/'+ME+'/'+r.to]:true}:null},
    del(r){return r.from===ME?{['friendRequests/'+r.to+'/'+ME]:null,['sentRequests/'+ME+'/'+r.to]:null}:{['friendRequests/'+ME+'/'+r.from]:null,['sentRequests/'+r.from+'/'+ME]:null}}},
  blocks:{write(r){return r.a===ME?{['blocked/'+ME+'/'+r.b]:true,['blockedBy/'+r.b+'/'+ME]:true}:null},del(r){return r.a===ME?{['blocked/'+ME+'/'+r.b]:null,['blockedBy/'+r.b+'/'+ME]:null}:null}},
  ignores:{write(r){return {['ich2/ignores/'+r.a+'/'+r.b]:{at:r.at||Date.now()}}},del(r){return {['ich2/ignores/'+r.a+'/'+r.b]:null}}},
  notes:{write(r){const [,t]=sp(r.id);return {['notes/'+ME+'/'+t]:String(r.text||'').slice(0,400)||null}},del(r){const [,t]=sp(r.id);return {['notes/'+ME+'/'+t]:null}}},
  settings:{write(r){const [u,k]=sp(r.id);if(u==='global'||u!==ME)return null;const o={['ich2/prefs/'+u+'/'+enc(k)]:{value:r.value===undefined?null:r.value}};
      if(k==='privacy.dm'||k==='privacy.friendRequests')o['ich2/users/'+u+'/privacy/'+k.slice(8)]=r.value;return o},
    del(r){const [u,k]=sp(r.id);if(u==='global'||u!==ME)return null;return {['ich2/prefs/'+u+'/'+enc(k)]:null}}},
  dms:{write(r,p){if(r.local)return null;
      if(r.type==='group'){if(!/^gdm_[A-Za-z0-9_-]{4,40}$/.test(r.id))return null;const nm=String(r.name||'').trim().slice(0,30)||' ';
        if(!p){gNew.set(r.id,(r.members||[]).slice());const C='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code='';for(let i=0;i<6;i++)code+=C[Math.floor(Math.random()*C.length)];
          return {['rooms/'+r.id]:{name:nm,ownerId:+ME,code}}}
        const out={};if(String(r.name||'').trim()!==String(p.name||'').trim())out['rooms/'+r.id+'/name']=nm;
        const was=new Set(p.members||[]),now=new Set(r.members||[]);
        now.forEach(i=>{if(!was.has(i)){out['roomMembers/'+r.id+'/'+i]=true;out['userRooms/'+i+'/'+r.id]=true}});
        was.forEach(i=>{if(!now.has(i)&&i!==ME){out['roomMembers/'+r.id+'/'+i]=null;out['userRooms/'+i+'/'+r.id]=null}});
        return Object.keys(out).length?out:null}
      if(r.type!=='dm')return null;const o=r.members.find(x=>x!==ME);const out={['dmMembers/'+r.id+'/'+ME]:true};
      if(!p&&o&&!cache.friends.has([ME,o].sort().join('|')))out['dmRequests/'+o+'/'+ME]={at:Date.now()};if(p&&p.request)out['dmRequests/'+ME+'/'+p.request.from]=null;return out},
    /* v1.19: a new group: the room is written first (the rules need it to exist), then everyone is added */
    after(op,r){if(op!=='put'||!gNew.has(r.id))return;const ids=gNew.get(r.id);gNew.delete(r.id);
      setTimeout(()=>Promise.resolve(inflight).then(()=>{const out={};[ME].concat(ids.filter(i=>i!==ME)).forEach(i=>{out['roomMembers/'+r.id+'/'+i]=true;out['userRooms/'+i+'/'+r.id]=true});return R.update(out)})
        .catch(e=>{console.error('[ich] group',e);ICH.toast&&ICH.toast('Couldn’t set up the group. Try again.','err')}),0)},
    del(){return null}},
  messages:{write(r,p){if(r.visibleTo||r.failed||r.local||r.ephemeral)return null;const key=r.chId;if(p&&p.failed)p=null;/* Retry on a failed message = a new send */
      if(!p){const m={senderId:N(r.authorId)};if(r.text)m.text=ICH.wf(r.text);if(typeof r.scan==='string'&&/^[cnd](,[cnd]){0,9}$/.test(r.scan))m.scan=r.scan;
        const imgs=(r.attach||[]).filter(a=>a.type==='image'&&a.src).map(a=>a.src).slice(0,10),files=[];/* v1.21.3: 10, like Discord */
        /* v1.15: uploads (a.up = picked in the composer, a.fid = already stored, e.g. forwarded) keep their place in the list */
        const ups=[];
        (r.attach||[]).forEach(a=>{if(a.up||a.fid){ups.push(files.length);files.push(a);return}
          if(a.type==='gif'&&a.url)files.push({url:a.url,name:ICH.cut(a.title||'GIF',120),size:0,kind:'gif'});else if(a.url&&a.type!=='image')files.push({url:a.url,name:ICH.cut(a.name||'file',120),size:N(a.size)||0,kind:a.type==='video'?'video':'file'})});
        if(files.length)m.files=files.slice(0,10);
        if(r.replyTo){const t=findMsg(r.replyTo)||(r.replyPv&&r.replyPv.a?{id:r.replyTo,authorId:r.replyPv.a,text:r.replyPv.t}:null);if(t){let pv=ICH.cut(t.text||'',200);
          /* v1.26.2: replying to account 3000's VUS message: the database refuses that text from anyone else, so the reply goes without it */
          if(ICH.Filter&&ICH.Filter.isVus(pv)&&!ICH.textFree(r.authorId))pv='';m.replyTo={id:t.id,senderId:N(t.authorId),preview:pv}}}
        if(!m.text&&!imgs.length&&!m.files)return null;
        /* v1.14.5: a new message is sent on its own (see sendNew), not in a batch with other writes */
        const imgReady=imgs.length?Promise.all(imgs.map(x=>/^data:image\/jpeg;base64,/.test(x)&&x.length<900000?x:toJpeg(x,1600,0.82))).then(js=>{m.images=js;return m},e=>{throw Object.assign(e||new Error('bad image'),{img:true})}):Promise.resolve(m);
        const ready=!ups.length?imgReady:imgReady.then(()=>Promise.all(ups.filter(i=>i<5).map(async i=>{const a=m.files[i];
          const fid=a.fid||await ICH.Files.putStaged(a.up,{poster:a.poster});
          const pv=[a.w?'w:'+Math.round(a.w):'',a.h?'h:'+Math.round(a.h):'',a.dur?'d:'+(+a.dur).toFixed(1):'',a.mime&&/^[\w.+-]+\/[\w.+-]+$/.test(a.mime)?'t:'+a.mime.slice(0,60):'',/^[cnd]$/.test(a.sv||'')?'s:'+a.sv:'',a.fid&&!a.up?'r:1':''].filter(Boolean).join(',');
          m.files[i]=Object.assign({url:'ich2f:'+fid,name:ICH.cut(String(a.name||'file').replace(/[\u0000-\u001f]/g,''),120)||'file',size:Math.min(52428800,N(a.size)||0),kind:['gif','video','audio'].includes(a.type)?a.type:'file'},pv?{preview:pv.slice(0,500)}:{})}))).then(()=>m,e=>{throw Object.assign(e||new Error('upload failed'),{file:true})});
        /* files go up as {0:..,1:..}: what Firebase stores for a list anyway (and what the rules simulator expects) */
        sendNew(r,key,ready.then(x=>{if(Array.isArray(x.files))x.files=Object.assign({},x.files);return x}),SLOW_KEYS.has(key)&&!modUp(ME)/* v1.24.0: mods and admins aren't slowed down, so they can answer people */?'ich2/slow/'+key+'/'+r.authorId:null);
        return null}
      const out={},copy={};
      if((r.text||'')!==(p.text||'')&&r.authorId===ME){out['messages/'+key+'/'+r.id+'/text']=r.text;out['messages/'+key+'/'+r.id+'/editedAt']=copy.editedAt=Math.round(Date.now()+SKEW);copy.text=r.text}
      /* v1.20.6: pins are saved (they only ever changed your own page before) */
      if(!!r.pinned!==!!p.pinned){const t=Math.round(Date.now()+SKEW);out['messages/'+key+'/'+r.id+'/pin']=r.pinned?t:null;copy.pin=r.pinned?t:null}
      if(Object.keys(copy).length)['h:','pn:'].forEach(pre=>{const o=raw.msgs[pre+key];if(o&&isObj(o[r.id])){const x=Object.assign({},o[r.id],copy);if(copy.pin===null)delete x.pin;o[r.id]=x}});
      const a=r.reactions||{},b=p.reactions||{};new Set(Object.keys(a).concat(Object.keys(b))).forEach(e=>{const had=(b[e]||[]).includes(ME),has=(a[e]||[]).includes(ME);if(had===has)return;const path='reactions/'+key+'/'+r.id+'/'+enc(rxOut(e))+'/'+ME;
        if(!has)out[path]=null;else rxAdd(path)});
      return out},
    del(r){mine.delete(r.id);if(!r.visibleTo&&!r.failed&&!r.local&&!r.ephemeral){gone.add(String(r.id));goneAsk.set(String(r.id),'gone')}{const oo=raw.msgs['o:'+r.chId];if(oo&&oo[r.id])delete oo[r.id]}if(r.visibleTo||r.failed||r.local||r.ephemeral)return null;
      (r.attach||[]).forEach(a=>{if(a.fid&&!a.re&&ICH.Files&&(r.authorId===ME||isOwnerId(ME)))setTimeout(()=>ICH.Files.del(a.fid),1500)});
      return {['messages/'+r.chId+'/'+r.id]:null}}},
  servers:{write(r,p){if(!p)return null;if(r.id===OFFICIAL){/* v1.20.1: the official server's tag is saved online too (it was only kept in the owner's browser) */
      const o={};if((r.tag||'')!==(p.tag||''))o['ich2/ichTag/t']=r.tag||null;if((r.tagE||'')!==(p.tagE||''))o['ich2/ichTag/e']=r.tagE||null;if((r.tagC||'')!==(p.tagC||''))o['ich2/ichTag/c']=r.tagC||null;return Object.keys(o).length?o:null}
      const out={};
      if(r.name!==p.name)out['servers/'+r.id+'/name']=String(r.name).slice(0,40);
      const pi=p.icon||{},ri=r.icon||{};if((ri.img||'')!==(pi.img||''))out['servers/'+r.id+'/img']=ri.img||null;
      /* v1.20: these were only kept in your own browser before (the description never reached anyone else) */
      if((r.desc||'')!==(p.desc||''))out['servers/'+r.id+'/desc']=String(r.desc||'').slice(0,300)||null;
      if((r.banner||'')!==(p.banner||''))out['servers/'+r.id+'/banner']=r.banner||null;
      if(!!r.priv!==!!p.priv)out['servers/'+r.id+'/priv']=r.priv?true:null;
      if((r.defNotif||'all')!==(p.defNotif||'all'))out['servers/'+r.id+'/defNotif']=r.defNotif==='mentions'?'mentions':null;
      if((r.tag||'')!==(p.tag||''))out['servers/'+r.id+'/tag']=r.tag||null;
      if((r.tagE||'')!==(p.tagE||''))out['servers/'+r.id+'/tagE']=r.tagE||null;if((r.tagC||'')!==(p.tagC||''))out['servers/'+r.id+'/tagC']=r.tagC||null;if((ri.text||'')!==(pi.text||'')&&!ri.img)out['servers/'+r.id+'/icon']=String(ri.text||'').slice(0,8);
      /* v1.21: welcome message (wmsg + the channel it goes to: sys, on/off: welcome), accent colour, rules screen */
      [['wmsg',200],['srules',2000]].forEach(([k,n])=>{if((r[k]||'')!==(p[k]||''))out['servers/'+r.id+'/'+k]=String(r[k]||'').slice(0,n)||null});
      if((r.sys||'')!==(p.sys||''))out['servers/'+r.id+'/sys']=r.sys?String(r.sys).slice(0,64):null;
      if(!!r.welcome!==!!p.welcome)out['servers/'+r.id+'/welcome']=r.welcome?true:null;
      if(!!r.screenOn!==!!p.screenOn)out['servers/'+r.id+'/screenOn']=r.screenOn?true:null;
      if((r.acc||'')!==(p.acc||''))out['servers/'+r.id+'/acc']=/^#[0-9a-fA-F]{6}$/.test(r.acc||'')?r.acc:null;
      if(!!r.community!==!!p.community||(r.community&&((r.desc||'')!==(p.desc||'')||r.name!==p.name))){out['serverDiscovery/'+r.id]=r.community?{name:String(r.name).slice(0,40),desc:String(r.desc||'').slice(0,200),icon:String(ri.text||'').slice(0,8),at:Date.now(),members:Object.values(Object.fromEntries([...cache.members].filter(([k])=>k.startsWith(r.id+':')))).length}:null}
      return out},
    del(r){return r.id===OFFICIAL?null:{['servers/'+r.id]:null,['serverDiscovery/'+r.id]:null}}},
  channels:{write(r,p){const sid=r.serverId;if(r.builtin)return null;
      if(r.type==='category'){const c=r.catId||String(r.id).replace(/^cat:[^:]+:/,'')||String(r.id);if(!r.catId)r.catId=c;return {['serverCats/'+sid+'/'+c]:{name:String(r.name).slice(0,40),pos:N(r.pos)||0}}}
      const cid=r.cid||String(r.id).replace(/[^A-Za-z0-9_-]/g,'').slice(0,20);if(!r.cid)r.cid=cid;
      const cat=r.parent?String(r.parent).replace(/^cat:[^:]+:/,''):null;
      const v={name:String(r.name).slice(0,40),key:r.id,type:r.type==='voice'?'voice':r.type==='announce'?'announce':'text',pos:N(r.pos)||0,topic:String(r.topic||'').slice(0,200)};if(cat)v.cat=cat;
      const out={};if(!p){out['channelServer/'+r.id]=sid;out['serverChannels/'+sid+'/'+cid]=v}else Object.keys(v).forEach(k=>{const pv={name:p.name,key:p.id,type:p.type==='voice'?'voice':p.type==='announce'?'announce':'text',pos:N(p.pos)||0,topic:String(p.topic||''),cat:p.parent?String(p.parent).replace(/^cat:[^:]+:/,''):undefined};if(pv[k]!==v[k])out['serverChannels/'+sid+'/'+cid+'/'+k]=v[k]});
      if(p&&p.parent&&!r.parent)out['serverChannels/'+sid+'/'+cid+'/cat']=null;
      /* v1.21: per-channel role permissions (ov) and slowmode in seconds (slow) */
      const ovs=x=>JSON.stringify(isObj(x)?x:null),sl=x=>Math.max(0,Math.min(21600,Math.round(N(x&&x.slowS)||0)));
      if(ovs(r.ov)!==ovs(p&&p.ov))out['serverChannels/'+sid+'/'+cid+'/ov']=isObj(r.ov)&&Object.keys(r.ov).length?ovClean(r.ov):null;
      if(sl(r)!==sl(p))out['serverChannels/'+sid+'/'+cid+'/slow']=sl(r)||null;
      if(!p){delete out['serverChannels/'+sid+'/'+cid+'/ov'];delete out['serverChannels/'+sid+'/'+cid+'/slow'];if(isObj(r.ov)&&Object.keys(r.ov).length)v.ov=ovClean(r.ov);if(sl(r))v.slow=sl(r)}
      return out},
    after(op,r){if(op==='put'&&r.type!=='category'&&!r.builtin)setTimeout(()=>R.update({['roomMembers/'+r.id+'/'+ME]:true}).catch(()=>{}),400)},
    del(r){if(r.builtin)return null;if(r.type==='category')return {['serverCats/'+r.serverId+'/'+(r.catId||String(r.id).replace(/^cat:[^:]+:/,''))]:null};return {['serverChannels/'+r.serverId+'/'+(r.cid||r.id)]:null,['channelServer/'+r.id]:null}}},
  roles:{write(r,p){if(r.serverId===OFFICIAL)return null;const rid=r.rid||ridOf(r.serverId,r.id);const v={name:String(r.name).slice(0,40),color:String(r.color||''),pos:rid==='everyone'?0:Math.max(1,N(r.pos)||1),perms:permsOut(r.perms),hoist:!!r.hoist,mentionable:!!r.mentionable};
      setTimeout(()=>syncPerms(r.serverId),300);return {['serverRoles/'+r.serverId+'/'+rid]:v}},
    del(r){if(r.serverId===OFFICIAL)return null;setTimeout(()=>syncPerms(r.serverId),300);return {['serverRoles/'+r.serverId+'/'+(r.rid||ridOf(r.serverId,r.id))]:null}}},
  members:{write(r,p){if(r.serverId===OFFICIAL||r.virtual)return null;const sid=r.serverId,out={};
      if(!p){out['serverMembers/'+sid+'/'+r.userId]={at:Math.round(Date.now()+SKEW),roles:{}};if(r.userId===ME)out['userServers/'+ME+'/'+sid]=true;return out}
      const ar=asMap((r.roles||[]).map(x=>ridOf(sid,x))),pr=asMap((p.roles||[]).map(x=>ridOf(sid,x)));
      if(JSON.stringify(ar)!==JSON.stringify(pr)){out['serverMembers/'+sid+'/'+r.userId+'/roles']=ar;setTimeout(()=>syncPerms(sid,[r.userId]),300)}
      if((r.nick||'')!==(p.nick||''))out['serverMembers/'+sid+'/'+r.userId+'/nick']=r.nick||null;return out},
    del(r){if(r.serverId===OFFICIAL||r.virtual)return null;const sid=r.serverId,out={['serverMembers/'+sid+'/'+r.userId]:null,['userServers/'+r.userId+'/'+sid]:null};
      Object.values(raw.chans[sid]||{}).forEach(c=>{if(c&&c.key)out['roomMembers/'+c.key+'/'+r.userId]=null});return out}},
  bans:{write(r){if(r.serverId===OFFICIAL)return {['ich2/bans/ich/'+r.userId]:{at:Date.now(),by:ME,reason:String(r.reason||'').slice(0,200)}};
      return {['serverBans/'+r.serverId+'/'+r.userId]:{at:Math.round(Date.now()+SKEW),by:N(ME),reason:String(r.reason||'').slice(0,200)}}},
    del(r){return r.serverId===OFFICIAL?{['ich2/bans/ich/'+r.userId]:null}:{['serverBans/'+r.serverId+'/'+r.userId]:null}},after:ipBanHook},
  mutes:{after(op,row){if(row.serverId!==OFFICIAL)return;if(op==='put'&&ICH.Stats)ICH.Stats.countMute(row.userId);/* v1.24.0 */try{if(ICH.Guard){op==='put'?ICH.Guard.ipBlock(row.userId,'mute'):ICH.Guard.ipUnblock(row.userId)}}catch(_){}},
    write(r){const until=r.until||Date.now()+3600e3;if(r.serverId===OFFICIAL)return {['muted/'+r.userId]:Math.round(until+SKEW)};return {['serverMutes/'+r.serverId+'/'+r.userId]:Math.min(Math.round(until+SKEW),Date.now()+SKEW+2419100000)}},
    del(r){return r.serverId===OFFICIAL?{['muted/'+r.userId]:null}:{['serverMutes/'+r.serverId+'/'+r.userId]:null}}},
  modLog:{write(r){if(r.serverId===OFFICIAL||r.serverId==='platform')return null;const e={by:N(ME),at:Math.round(Date.now()+SKEW),act:String(r.type||'action').slice(0,32)};if(r.target)e.target=String(r.target).slice(0,64);if(r.detail)e.reason=String(r.detail).slice(0,200);
      return {['auditLog/'+r.serverId+'/'+pushId()]:e}},del(){return null}},
  invites:{write(r,p){if(p)return {['invites/'+r.serverId+'/'+r.id+'/uses']:N(r.uses)||0};const v={by:N(ME),at:Math.round(Date.now()+SKEW),uses:0};if(r.max)v.max=N(r.max);if(r.exp)v.exp=N(r.exp);
      return {['invites/'+r.serverId+'/'+r.id]:v,['inviteCodes/'+r.id]:r.serverId}},
    del(r){return {['invites/'+r.serverId+'/'+r.id]:null,['inviteCodes/'+r.id]:null}}},
  inventory:{write(r){const [u,i]=sp(r.id);return {['ich2/inventory/'+u+'/'+enc(i)]:strip(r,['id','userId','itemId'])}},del(r){const [u,i]=sp(r.id);return {['ich2/inventory/'+u+'/'+enc(i)]:null}}},
  favorites:{write(r){const [u,i]=sp(r.id);return {['ich2/shopFavs/'+u+'/'+enc(i)]:{at:r.at||Date.now()}}},del(r){const [u,i]=sp(r.id);return {['ich2/shopFavs/'+u+'/'+enc(i)]:null}}},
  notifications:{write(r){return r.userId===ME?{['ich2/notifs/'+r.userId+'/'+r.id]:strip(r,['id','userId'])}:null},del(r){return {['ich2/notifs/'+r.userId+'/'+r.id]:null}}},
  /* Nitro = v54 MVP, Nitro Basic = v54 VIP (owners grant them, exactly where the old site keeps them) */
  entitlements:{write(r){return r.tier==='nitro'||r.tier==='mvp'?{['mvp/'+r.id]:Date.now(),['vip/'+r.id]:null}:{['vip/'+r.id]:{perm:true},['mvp/'+r.id]:null}},del(r){return {['vip/'+r.id]:null,['mvp/'+r.id]:null}}},
  owners:{write(){return null},del(){return null}},
};
function findMsg(id){return cache.messages.get(id)||null}
/* flattened permission cache v54 keeps on each member (serverMembers/$sid/$uid/p) - the rules check it */
function syncPerms(sid,uids){if(!ICH.Store||sid===OFFICIAL)return;const St=ICH.Store,me=ME;if(!(St.can(sid,me,'manageRoles')||(St.server(sid)||{}).ownerId===me))return;
  const list=uids||St.membersOf(sid).map(m=>m.userId);const patch={};
  list.forEach(u=>{const eff=St.perms(sid,u);Object.keys(PERM_MAP).forEach(k=>{patch['serverMembers/'+sid+'/'+u+'/p/'+k]=!!eff[PERM_MAP[k]]})});
  if(Object.keys(patch).length)R.update(patch).catch(()=>{})}
/* ban on a normal server -> every network that account used is banned from that server too (v54 serverIpBans);
   unbanning ANY account lifts the network bans it caused. The official server never IP-bans. */
function ipBanHook(op,row){if(row.serverId===OFFICIAL){try{if(ICH.Guard){op==='put'?ICH.Guard.ipBlock(row.userId,'icban'):ICH.Guard.ipUnblock(row.userId)}}catch(_){}return}
  if(op==='put')R.get('ich2/userIps/'+row.userId).then(v=>{const p={};Object.keys(v||{}).forEach(h=>p['serverIpBans/'+row.serverId+'/'+h]={at:Math.round(Date.now()+SKEW),by:N(ME),uid:N(row.userId)});if(Object.keys(p).length)R.update(p).catch(()=>{})}).catch(()=>{});
  else R.get('serverIpBans/'+row.serverId).then(v=>{const p={};Object.entries(v||{}).forEach(([h,x])=>{if(x&&String(x.uid)===String(row.userId))p['serverIpBans/'+row.serverId+'/'+h]=null});if(Object.keys(p).length)R.update(p).catch(()=>{})}).catch(()=>{})}
/* pictures must be JPEG data URLs for v54's rules */
function toJpeg(src,max,q,lim){lim=lim||380000;return new Promise((res,rej)=>{const im=new Image();im.onload=()=>{let w=im.naturalWidth,h=im.naturalHeight;const s=Math.min(1,max/Math.max(w,h));w=Math.max(1,Math.round(w*s));h=Math.max(1,Math.round(h*s));
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,w,h);x.drawImage(im,0,0,w,h);let out=c.toDataURL('image/jpeg',q);for(let qq=q-0.1;out.length>lim&&qq>0.25;qq-=0.1)out=c.toDataURL('image/jpeg',qq);if(out.length>lim){const c2=document.createElement('canvas');c2.width=Math.round(w*.7);c2.height=Math.round(h*.7);c2.getContext('2d').drawImage(c,0,0,c2.width,c2.height);out=c2.toDataURL('image/jpeg',.6)}res(out)};im.onerror=()=>rej(new Error('bad image'));im.src=src})}
/* ---------- batching ---------- */
let batch=null;
function queue(store,patch,undo,newMsg){if(!patch||!Object.keys(patch).length)return;if(!batch){batch={patch:{},undo:[],msgs:[]};Promise.resolve().then(flushBatch)}Object.assign(batch.patch,patch);batch.undo.push(undo);if(newMsg)batch.msgs.push(newMsg)}
/* v1.12: the rules refuse a message sent within 1.5 s of your last one (4 s for new accounts). Those are retried.
   v1.14.5: messages "just disappeared" for people on slow / filtered networks (the long-polling "compatible mode"):
   - the message's time was the browser's clock and the rules wanted it within 20 s of the server's, but on those networks a
     write can take longer than that to arrive, so it was refused; and every retry re-sent the SAME old time.
     Now the message is stamped with the server's own time (rules: at === now), so a slow arrival is fine. Until the new
     rules are published, the old way is used automatically (with a fresh time on every try, and a 2-minute window).
   - when the database refused a message, its live listener took it off the screen before the "Failed to send" mark could
     be put on it, so it simply vanished. A message being sent now stays on screen until it is saved or marked failed.
   - with a poor live connection (compatible mode, or not connected) a message is sent with one plain HTTPS request
     (the database's REST API, same rules, same sign-in) instead of waiting in the live connection's queue. */
const denied=e=>/permission|denied/i.test(String(e&&(e.code||e.message)||''));
const pendingMsgs=new Map();let sendMode=null,CONNECTED=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function writeRetry(build){let err;for(const wait of [0,1700,4300]){if(wait)await sleep(wait);
  try{if(ICH.Guard)await ICH.Guard.ensure().catch(()=>{});await FB.update(FB.ref(db),prep(build()));return}catch(e){err=e;if(!denied(e))break}}throw err}
function markFailed(id,row){const m=cache.messages.get(id)||row;if(!m)return;const n=Object.assign({},m,{failed:true});delete n.sending;cache.messages.set(id,n);emit('messages','put',id)}
/* v1.19.4: a message waiting to be sent (files uploading, a slow network, the 1.5 s send limit) is only on your screen. It is
   drawn grey, always below everyone else's messages, with the time it will go out at. When it actually goes out it is
   stamped with that moment (the database stamps it with its own clock), so it lands as the newest message instead of being
   left behind above messages that arrived while it was uploading. */
function setSending(id,on){const m=cache.messages.get(id);if(!m)return;if(on){if(m.sending&&m.at>=Date.now()+SKEW-1000)return;cache.messages.set(id,Object.assign({},m,{sending:true,at:Math.max(okAt(m.at)?m.at:0,Math.round(Date.now()+SKEW))}))}
  else{if(!m.sending)return;const n=Object.assign({},m);delete n.sending;cache.messages.set(id,n)}emit('messages','put',id)}
/* the database's REST API: plain HTTPS requests that work on networks where the live connection is slow or stuck */
const restOk=()=>!!(auth&&auth.currentUser&&typeof fetch==='function'&&ICH.CONFIG&&ICH.CONFIG.FIREBASE&&ICH.CONFIG.FIREBASE.databaseURL)&&(!FAKE()||!!window.__ICH_TEST_REST);
const poorLink=()=>R.longPoll()||!CONNECTED;
async function restCall(path,opt,qs){const tk=await auth.currentUser.getIdToken();const ctl=('AbortController' in window)?new AbortController():null,t=ctl&&setTimeout(()=>ctl.abort(),(opt&&opt.ms)||12000);
  const url=ICH.CONFIG.FIREBASE.databaseURL.replace(/\/+$/,'')+'/'+(path?path.split('/').map(encodeURIComponent).join('/'):'')+'.json?'+(qs?qs+'&':'')+'auth='+encodeURIComponent(tk);
  let res;try{res=await fetch(url,Object.assign({cache:'no-store',signal:ctl&&ctl.signal},opt||{}))}catch(e){throw Object.assign(new Error('network'),{code:'rest-network'})}finally{if(t)clearTimeout(t)}
  let j=null;try{j=await res.json()}catch(_){}
  if(!res.ok)throw Object.assign(new Error((j&&j.error)||('HTTP '+res.status)),{code:res.status===401||res.status===403?'PERMISSION_DENIED':'rest-'+res.status});return j}
async function writeAny(patch,ms,msg){if(restOk()&&poorLink()){try{await restCall('',{method:'PATCH',body:JSON.stringify(normalize(patch)),ms});return}
    catch(e){if(denied(e))throw e;console.warn('[remote] REST write failed, using the live connection',e&&e.message)}}
  /* v1.20.1: a message on a live connection that has quietly died (a Chromebook waking up, Wi-Fi changing, the about:blank tab
     frozen in the background) used to wait forever, and every message after it waited behind it until you refreshed.
     Now after 7 s the same write goes out over HTTPS (same rules), and the live connection is restarted. */
  const live=FB.update(FB.ref(db),prep(patch));if(!msg||!restOk()){await live;return}
  let done=false;const lv=live.then(()=>{done=true});lv.catch(()=>{});
  const first=await Promise.race([lv.then(()=>'ok',e=>{throw e}),sleep(7000).then(()=>'slow')]);if(first==='ok')return;
  ownNote(msg.id+' live write stuck for 7 s: sending over HTTPS');kick('a message write hung');
  try{await restCall('',{method:'PATCH',body:JSON.stringify(normalize(patch)),ms:12000});return}
  catch(e){if(done)return;if(denied(e)){/* the live write may have landed in the meantime */if(await landed(msg))return;throw e}
    await lv}}
async function landed(msg){try{const x=await restCall('messages/'+msg.key+'/'+msg.id,{ms:8000});return isObj(x)&&String(x.senderId)===String(ME)}catch(_){return false}}
/* restart the live connection (at most every 20 s): goOffline + goOnline opens a fresh socket and re-sends what's queued */
let locked=false;/* v1.23.1: this build is too old: stay offline */
let kickAt=0;function kick(why){if(locked||!FB||!db||!FB.goOffline||!FB.goOnline||Date.now()-kickAt<20000)return;kickAt=Date.now();ownNote('reconnecting: '+why);try{FB.goOffline(db);setTimeout(()=>{if(!locked)try{FB.goOnline(db)}catch(_){}},250)}catch(_){}}

/* back from sleep / a frozen background tab / the network coming back: make sure the connection is fresh */
(function(){let hidAt=0;document.addEventListener('visibilitychange',()=>{if(document.hidden){hidAt=Date.now();return}if(hidAt&&Date.now()-hidAt>120e3&&ME&&!CONNECTED)kick('back after '+Math.round((Date.now()-hidAt)/1000)+' s away');hidAt=0});
  window.addEventListener('online',()=>{if(ME)setTimeout(()=>{if(!CONNECTED)kick('network came back')},1500)})})();
function buildSend(r,key,m,slowK,mode){const mm=Object.assign({},m),me=String(r.authorId),out={};
  if(mode==='sv')mm.at={'.sv':'timestamp'};else{const at=Math.round(Date.now()+SKEW-1000);mm.at=at;out['rate/'+me+'/'+at]=at}
  out['lastSend/'+me]={'.sv':'timestamp'};out['messages/'+key+'/'+r.id]=mm;if(slowK)out[slowK]={'.sv':'timestamp'};if(key.startsWith('dm_'))out['dmMembers/'+key+'/'+ME]=true;return stampB(out)}
/* v1.20.1: the rules refuse a message sent within 1.5 s of your last one. Sending it anyway made it appear, vanish when it was
   refused, then come back on the retry. Now the next message simply waits until it's allowed (owners have no limit). */
let lastSendAt=0;async function pace(){if(isOwnerId(ME))return;const w=1650-(Date.now()-lastSendAt);if(w>0)await sleep(w)}
async function sendRetry(build,msg){let err;const waits=[0,1700,4300];
  for(let i=0;i<waits.length;i++){if(waits[i])await sleep(waits[i]);
    const modes=sendMode&&i===0?[sendMode]:(sendMode==='legacy'?['legacy','sv']:['sv','legacy']);
    for(const mode of modes){try{if(ICH.Guard)await ICH.Guard.ensure().catch(()=>{});lastSendAt=Date.now();await writeAny(build(mode),undefined,msg);sendMode=mode;return}catch(e){err=e;if(!denied(e))throw e}}}
  throw err}
function sendNew(r,key,ready,slowK){const id=r.id;pendingMsgs.set(id,r);sentAt.set(id,okAt(r.at)?r.at:Math.round(Date.now()+SKEW));mine.set(id,{key,t:Date.now()});pending++;ready.catch(()=>{});setSending(id,true);
  inflight=inflight.then(()=>ready).then(m=>{const t=Math.round(Date.now()+SKEW);sentAt.set(id,t);setSending(id,true);return pace().then(()=>{sentAt.set(id,Math.round(Date.now()+SKEW));return sendRetry(mode=>buildSend(r,key,m,slowK,mode),{key,id})})}).then(()=>{pending--;pendingMsgs.delete(id);setSending(id,false);if(key.startsWith('dm_'))reqPing(key,r)},err=>{pending--;const row=pendingMsgs.get(id);pendingMsgs.delete(id);
    console.warn('[remote] message not sent',key,err&&(err.code||err.message));markFailed(id,row);
    if(err&&err.img)return ICH.toast&&ICH.toast('Your image couldn’t be sent. Press Retry on it.','err');
    if(err&&err.file&&!denied(err))return ICH.toast&&ICH.toast((err.message&&!/^(network|timeout|HTTP)/i.test(err.message)?err.message+' ':'Your file couldn’t be uploaded. ')+'Press Retry on it.','err');
    if(denied(err))return R.onDenied&&R.onDenied({['messages/'+key+'/'+id]:{text:r.text||''}},err);
    ICH.toast&&ICH.toast('Your message couldn’t reach the chat database. Check your connection, then press Retry on it.','err')})}
function normalize(patch){const keys=Object.keys(patch).sort(),out={};
  keys.forEach(k=>{let anc=null;for(const a of Object.keys(out)){if(k.startsWith(a+'/')){anc=a;break}}const v=clean2(patch[k]);if(anc==null){out[k]=v;return}
    let base=out[anc];if(base==null||typeof base!=='object'){if(v===null)return;base=out[anc]={}}
    const segsK=k.slice(anc.length+1).split('/');let o=base;for(let i=0;i<segsK.length-1;i++){if(o[segsK[i]]==null||typeof o[segsK[i]]!=='object')o[segsK[i]]={};o=o[segsK[i]]}
    if(v===null)delete o[segsK[segsK.length-1]];else o[segsK[segsK.length-1]]=v});return out}
const sv=v=>{if(isObj(v)&&v['.sv']==='timestamp')return FB.serverTimestamp?FB.serverTimestamp():v;if(isObj(v)){const o={};Object.keys(v).forEach(k=>o[k]=sv(v[k]));return o}return v};
const prep=p=>{const n=normalize(p),o={};Object.keys(n).forEach(k=>o[k]=sv(n[k]));return o};
let inflight=Promise.resolve(),pending=0;
function flushBatch(){const b=batch;batch=null;if(!b)return;pending++;
  const hasMsg=Object.keys(b.patch).some(k=>k.startsWith('messages/'));
  inflight=inflight.then(async()=>{if(hasMsg)return writeRetry(()=>stampB(Object.assign({},b.patch)));return FB.update(FB.ref(db),prep(b.patch))}).then(()=>{pending--},async err=>{pending--;console.warn('[remote] write refused',Object.keys(b.patch),err&&err.message);
    if(hasMsg&&b.msgs.length){b.msgs.forEach(markFailed);R.onDenied&&R.onDenied(b.patch,err);return}
    /* a profile save is many fields: save what the rules allow one by one, and only report the ones refused */
    const keys=Object.keys(b.patch);if(keys.length>1&&keys.every(k=>/^(users\/|ich2\/users\/|avatars\/)/.test(k))){const bad={};
      for(const k of keys){try{await FB.update(FB.ref(db),prep({[k]:b.patch[k]}))}catch(e){bad[k]=b.patch[k]}}
      if(!Object.keys(bad).length)return;console.warn('[remote] refused fields',Object.keys(bad));b.undo.reverse().forEach(f=>{try{f()}catch(_){}});R.onDenied&&R.onDenied(bad,err);return}
    b.undo.reverse().forEach(f=>{try{f()}catch(_){}});R.onDenied&&R.onDenied(b.patch,err)})}
/* ---------- the IDB-compatible API ---------- */
const api={
  NAME:'firebase:v54',VERSION:1,ONLINE:true,
  get:(s,id)=>cache[s]&&cache[s].get(id),
  all:s=>cache[s]?[...cache[s].values()]:[],
  where:(s,fn)=>api.all(s).filter(fn),
  put(s,o){const id=o[kp(s)],prev=cache[s].get(id);cache[s].set(id,o);emit(s,'put',id);
    if(LOCAL.has(s)){lsPersist(s);return Promise.resolve()}
    const m=MAP[s];if(!m||!FB)return Promise.resolve();
    const patch=m.write(o,prev);queue(s,patch,()=>{prev?cache[s].set(id,prev):cache[s].delete(id);emit(s,'revert',id)},s==='messages'&&(!prev||prev.failed)?id:null);
    if(m.after)m.after('put',o,prev);return inflight},
  del(s,id){const prev=cache[s].get(id);cache[s].delete(id);emit(s,'del',id);
    if(LOCAL.has(s)){lsPersist(s);return Promise.resolve()}
    const m=MAP[s];if(!m||!prev||!FB)return Promise.resolve();
    queue(s,m.del(prev),()=>{cache[s].set(id,prev);emit(s,'revert',id)});if(m.after)m.after('del',prev);return inflight},
  patch(s,id,p){return api.put(s,Object.assign({},cache[s].get(id)||{[kp(s)]:id},p))},
  clear(s){cache[s].clear();emit(s,'clear');if(LOCAL.has(s))lsPersist(s);return Promise.resolve()},
  bulkPut(s,rows){rows.forEach(r=>api.put(s,r));return inflight},
  flush:()=>{if(batch)flushBatch();return inflight},pendingWrites:()=>pending,
  onChange(fn){listeners.add(fn);return()=>listeners.delete(fn)},
  meta:{get:(k,d)=>{const r=cache.meta.get(k);return r?r.value:d},set:(k,v)=>api.put('meta',{key:k,value:v})},
  storeNames:()=>STORES.slice(),
  exportData(){const stores={};STORES.forEach(s=>{if(!LOCAL.has(s))stores[s]=api.all(s)});return {app:'ich-discord-rebuild',dbVersion:4,exportedAt:Date.now(),online:true,stores}},
  validateImport:()=>'Importing isn’t available on the live site.',
  async importData(){throw new Error('Not available online.')},
  listBackups:()=>[],async createBackup(){return {id:'none'}},async restoreBackup(){throw new Error('Backups are local-only.')},async wipeAll(){},
};
/* ---------- listeners ---------- */
function setSeg(store,path,rows){const seg=segs[path]||(segs[path]={store,ids:new Set()});const next=new Set();
  rows.forEach(r=>{const id=r[kp(store)];next.add(id);cache[store].set(id,r)});
  seg.ids.forEach(id=>{if(!next.has(id)){if(store==='messages'&&(pendingMsgs.has(id)||keepMine(id)))return;let elsewhere=false;for(const p in segs)if(p!==path&&segs[p].store===store&&segs[p].ids.has(id))elsewhere=true;if(!elsewhere)cache[store].delete(id)}});
  /* v1.21.9: a role or category made before this version was kept twice: once under the id this browser made up and once
     under the database's id. Rows of this server that aren't in the database's list and don't use its ids are dropped. */
  if(store==='roles'||store==='channels'){const m=/^(?:serverRoles\/|ch:)(.+)$/.exec(path),sid=m&&m[1];
    if(sid&&sid!==OFFICIAL)[...cache[store].values()].forEach(r=>{if(!r||r.serverId!==sid||next.has(r.id))return;
      const canon=store==='roles'?(String(r.id).startsWith('r:'+sid+':')||r.id==='r_everyone_'+sid):(r.type!=='category'||String(r.id).startsWith('cat:'+sid+':'));
      if(!canon)cache[store].delete(r.id)})}
  seg.ids=next;emit(store,'sync',path)}
function onv(path,cb,opts,tries){let q=FB.ref(db,path);
  /* v1.19.1: byAt = the newest by message time (the database's clock), so a sender's wrong computer clock can't hide a message */
  if(opts&&opts.last&&opts.byAt&&FB.query&&FB.orderByChild)q=FB.query(q,FB.orderByChild('at'),FB.limitToLast(opts.last));
  else if(opts&&opts.last&&FB.query)q=FB.query(q,FB.limitToLast(opts.last));
  else if(opts&&opts.from&&opts.to&&FB.query&&FB.orderByKey&&FB.startAt&&FB.endAt)q=FB.query(q,FB.orderByKey(),FB.startAt(opts.from),FB.endAt(opts.to));
  else if(opts&&opts.from&&FB.query&&FB.orderByKey&&FB.startAt)q=FB.query(q,FB.orderByKey(),FB.startAt(opts.from));tries=tries||0;
  let inner=null,dead=false,got=!!(opts&&opts.__got);
  /* v1.9.5: a listener that errors (a token refresh, a dropped connection, a rules hiccup) used to hand back null,
     which wiped everything it fed - every DM vanished from the list and whole chats emptied for a moment. Now the
     last good value stays on screen and the listener quietly reconnects. Only a listener that never got anything
     reports the error. */
  inner=FB.onValue(q,s=>{got=true;cb(s.val())},err=>{console.warn('[remote] cannot read',path,err&&err.message);if(!got)cb(null,err);
    if(tries<8&&!dead)setTimeout(()=>{if(dead||!ME)return;inner=onv(path,cb,Object.assign({},opts,{__got:got}),tries+1)},Math.min(15000,1500*(tries+1)))});
  return ()=>{dead=true;try{inner&&inner()}catch(_){}}}
function listen(path,store,toRows,opts){if(unsubs.has(path))return;unsubs.set(path,onv(path,(v,err)=>{if(err&&segs[path])return;setSeg(store,path,toRows(isObj(v)?v:{}))},opts))}
function listenRaw(path,cb,opts,key){key=key||path;if(unsubs.has(key))return;unsubs.set(key,onv(path,(v,err)=>cb(v,err),opts))}
const rawListen=listenRaw;
function unlistenKey(k){const off=unsubs.get(k);if(off){try{off()}catch(_){}unsubs.delete(k)}}
function unlisten(path){const off=unsubs.get(path);if(off){try{off()}catch(_){}unsubs.delete(path)}const seg=segs[path];if(seg){setSeg(seg.store,path,[]);delete segs[path]}}
/* v1.10: reactions are only downloaded for the messages that are loaded (they used to be the whole channel's history) */
const rxFrom={};
function rxWatch(key,seg){const ks=Object.keys(raw.msgs[seg]||{}),from=ks.length?ks.reduce((a,b)=>a<b?a:b):null,k='reactions/'+key;
  if(unsubs.has(k)&&rxFrom[key]===from)return;if(unsubs.has(k))unlistenKey(k);rxFrom[key]=from;
  rawListen(k,(v,err)=>{if(err)return;raw.rx[key]=v||{};pushMsgs(key,seg);if(raw.msgs['p:'+key])pushMsgs(key,'p:'+key)},from?{from}:undefined)}
/* v1.20.6 history, like Discord. The live listener only ever holds the newest 50 messages of a channel. Everything older is
   fetched in pages of 50 ("h:" segment) as you scroll up, or as a window of ~50 around a message you jump to (a pin, a
   search result, a reply's original), with more fetched as you scroll either way. blk[key] is the stretch of the channel
   that is loaded with no gaps: lo..hi (by message time), hi = Infinity when it runs on into the live messages ("joined"),
   start = nothing older exists. While joined, messages that slide out of the live 50 are kept, so nothing vanishes above you.
   The old way (re-listening to the newest 150, 250, ... messages) re-downloaded the whole lot every time and the list only
   ever showed the newest 150, so "Load older messages" looked like it did nothing. */
const HP=50,blk={},histBusy=new Set();
function liveInfo(key){const m=raw.msgs['m:'+key]||{};let lo=null,n=0;for(const k in m){const x=m[k];if(!isObj(x)||x.senderId==null)continue;n++;const a=N(x.at);if(okAt(a)&&(lo===null||a<lo))lo=a}
  return {lo,n,full:n>=(msgLimit[key]||HP)}}
/* v1.21: "sometimes a channel opens empty". On a slow / compatible-mode connection the quick HTTPS check could mark a channel
   loaded before the live listener had answered. The window was then fixed as "nothing loaded, nothing older" (lo = Infinity,
   start = true) and the first live answer (was = undefined) returned before widening it, so every message stayed outside the
   window and the channel showed only "Welcome to #channel" until a reload. Now no window is fixed before the live answer,
   and the live answer always widens it. */
function blockOf(key){if(blk[key])return blk[key];if(raw.msgs['m:'+key]===undefined)return {lo:-Infinity,hi:Infinity,start:false};
  const L=liveInfo(key);const b={lo:L.lo===null?Infinity:L.lo,hi:Infinity,start:msgLoaded.has(key)&&!L.full};if(msgLoaded.has(key))blk[key]=b;return b}
function onLive(key,was,now){const L=liveInfo(key);let b=blk[key];
  if(!b){blk[key]=b={lo:L.lo===null?Infinity:L.lo,hi:Infinity,start:!L.full};return}
  if(b.hi===Infinity&&L.lo!==null&&L.lo<b.lo){b.lo=L.lo;if(!isObj(was))b.start=!L.full}
  if(b.hi!==Infinity){if(L.lo!==null&&b.hi>=L.lo){b.hi=Infinity;emit('messages','sync','join:'+key)}return}
  if(!L.full)b.start=true;
  /* joined: messages paged out of the live 50 (not deleted) are kept in the history segment */
  if(!isObj(was))return;let moved=false;const h=raw.msgs['h:'+key]=raw.msgs['h:'+key]||{};
  for(const k in was){if(k in now||gone.has(k)||k in h)continue;const x=was[k];if(!isObj(x)||x.senderId==null)continue;const a=N(x.at);if(L.lo!==null&&okAt(a)&&a<=L.lo){h[k]=x;moved=true}}
  if(L.lo!==null&&L.lo<b.lo)b.lo=L.lo;
  if(moved){trimHist(key);pushMsgs(key,'h:'+key);rxHist(key)}}
/* one page of messages by time: before (and including) `at`, or from `at` on */
async function qget(key,how,at,n,by){const p='messages/'+key,o=by||'at';
  try{if(!FB.endAt||!FB.limitToFirst)throw new Error('old sdk');
    const q=FB.query(FB.ref(db,p),FB.orderByChild(o),how==='before'?FB.endAt(at):FB.startAt(at),how==='before'?FB.limitToLast(n):FB.limitToFirst(n));
    let t;const s=await Promise.race([FB.get(q),new Promise((_,rej)=>{t=setTimeout(()=>rej(Object.assign(new Error('timeout'),{code:'db-timeout'})),R.longPoll&&R.longPoll()?25000:15000)})]).finally(()=>clearTimeout(t));
    const v=s.val();return isObj(v)?v:{}}
  catch(e){if(!restOk())throw e;const qs='orderBy='+encodeURIComponent('"'+o+'"')+'&'+(how==='before'?'endAt':'startAt')+'='+at+'&'+(how==='before'?'limitToLast':'limitToFirst')+'='+n;
    const v=await restCall(p,{ms:12000},qs);return isObj(v)?v:{}}}
const realOf=v=>Object.keys(v).filter(k=>isObj(v[k])&&v[k].senderId!=null&&!gone.has(k));
function addHist(key,v){const h=raw.msgs['h:'+key]=raw.msgs['h:'+key]||{};realOf(v).forEach(k=>{h[k]=v[k];wantUser(String(v[k].senderId))});trimHist(key);pushMsgs(key,'h:'+key);rxHist(key)}
/* at most ~1500 older messages are kept per channel; the ones farthest from the newest go first */
function trimHist(key){const h=raw.msgs['h:'+key];if(!h)return;const ks=Object.keys(h);if(ks.length<=1500)return;
  ks.sort((a,b)=>(N(h[a].at)||0)-(N(h[b].at)||0));const b=blk[key];const cut=ks.slice(0,ks.length-1200);cut.forEach(k=>delete h[k]);
  if(b){const a=N(h[ks[ks.length-1200]].at);if(okAt(a)){b.lo=a;b.start=false}}}
/* reactions on the older messages: one listener for exactly their range of ids */
const rxhRange={};
function rxHist(key){const ks=Object.keys(raw.msgs['h:'+key]||{});const k='rxh:'+key;if(!ks.length){unlistenKey(k);delete rxhRange[key];raw.rxh[key]={};return}
  let from=ks[0],to=ks[0];ks.forEach(x=>{if(x<from)from=x;if(x>to)to=x});const r=from+'|'+to;if(rxhRange[key]===r&&unsubs.has(k))return;
  clearTimeout(rxHist['t'+key]);rxHist['t'+key]=setTimeout(()=>{unlistenKey(k);rxhRange[key]=r;
    listenRaw('reactions/'+key,(v,err)=>{if(err)return;raw.rxh[key]=v||{};pushMsgs(key,'h:'+key)},{from,to},k)},250)}
async function older(key){if(!FB||!ME||!msgLoaded.has(key))return false;const b=blockOf(key);if(b.start||histBusy.has('o'+key))return false;histBusy.add('o'+key);emit('messages','sync','busy:'+key);
  try{const lo=b.lo===Infinity?Math.round(Date.now()+SKEW+6e4):b.lo;const v=await qget(key,'before',lo,HP+1);if(blk[key]!==b)return false;
    const ks=realOf(v),known=k=>cache.messages.has(k)&&(cache.messages.get(k).chId===key);let nl=b.lo,fresh=0;
    ks.forEach(k=>{const a=N(v[k].at);if(okAt(a)&&a<nl)nl=a;if(!known(k))fresh++});
    b.lo=nl;if(Object.keys(v).length<HP+1||!fresh)b.start=true;addHist(key,v);return true}
  catch(e){console.warn('[remote] older messages',key,e&&(e.code||e.message));return false}
  finally{histBusy.delete('o'+key);emit('messages','sync','busy:'+key)}}
async function newer(key){if(!FB||!ME)return false;const b=blockOf(key);if(b.hi===Infinity||histBusy.has('n'+key))return false;histBusy.add('n'+key);emit('messages','sync','busy:'+key);
  try{const v=await qget(key,'after',b.hi,HP+1);if(blk[key]!==b)return false;const ks=realOf(v);let nh=b.hi;ks.forEach(k=>{const a=N(v[k].at);if(okAt(a)&&a>nh)nh=a});
    const L=liveInfo(key);addHist(key,v);b.hi=(Object.keys(v).length<HP+1||(L.lo!==null&&nh>=L.lo)||nh===b.hi)?Infinity:nh;if(b.hi===Infinity)emit('messages','sync','join:'+key);return true}
  catch(e){console.warn('[remote] newer messages',key,e&&(e.code||e.message));return false}
  finally{histBusy.delete('n'+key);emit('messages','sync','busy:'+key)}}
const inBlock=(b,at)=>okAt(at)&&at>=b.lo&&at<=b.hi;
/* load the messages around one message (about 25 each side) and make that the loaded stretch */
async function around(key,id){if(!FB||!ME||!key||!id)return {ok:false};id=String(id);
  const have=cache.messages.get(id),b0=blockOf(key);if(have&&have.chId===key&&!have.cached&&inBlock(b0,have.at))return {ok:true,at:have.at};
  if(gone.has(id))return {ok:false,gone:true};
  let x=null,known=false;try{x=await R.getT('messages/'+key+'/'+id,12000);known=true}catch(_){}
  if(!known&&restOk()){try{x=await restCall('messages/'+key+'/'+id,{ms:9000});known=true}catch(_){}}
  if(!known)return {ok:false,error:'The chat database didn’t answer. Try again.'};
  if(!isObj(x)||x.senderId==null){gone.add(id);goneAsk.set(id,'gone');emit('messages','sync','gone:'+key);return {ok:false,gone:true}}
  const at=N(x.at);if(!okAt(at))return {ok:false};
  const L=liveInfo(key);if((L.lo!==null&&at>=L.lo)||inBlock(blockOf(key),at))return {ok:true,at};
  histBusy.add('a'+key);emit('messages','sync','busy:'+key);
  try{const [bv,av]=await Promise.all([qget(key,'before',at,26),qget(key,'after',at,26)]);
    let lo=at,hi=at;realOf(bv).forEach(k=>{const a=N(bv[k].at);if(okAt(a)&&a<lo)lo=a});realOf(av).forEach(k=>{const a=N(av[k].at);if(okAt(a)&&a>hi)hi=a});
    const L2=liveInfo(key),joined=Object.keys(av).length<26||(L2.lo!==null&&hi>=L2.lo);
    blk[key]={lo,hi:joined?Infinity:hi,start:Object.keys(bv).length<26};raw.msgs['h:'+key]={};
    addHist(key,Object.assign({},bv,av,{[id]:x}));return {ok:true,at}}
  catch(e){console.warn('[remote] around',key,e&&(e.code||e.message));return {ok:false,error:'Couldn’t load that part of the chat. Try again.'}}
  finally{histBusy.delete('a'+key);emit('messages','sync','busy:'+key)}}
/* back to the newest messages: a window far back is dropped (a joined stretch is kept) */
function present(key){const b=blk[key];if(!b||b.hi===Infinity)return;const L=liveInfo(key);raw.msgs['h:'+key]={};pushMsgs(key,'h:'+key);rxHist(key);
  blk[key]={lo:L.lo===null?Infinity:L.lo,hi:Infinity,start:!L.full}}
function loadOlder(key){older(key);return true}
/* pinned messages: messages/<key>/<id>/pin holds when it was pinned (indexed), so every pin can be listed, however old */
async function pinsOf(key){if(!FB||!ME)return null;try{const v=await qget(key,'before',9e15,50,'pin');const ok=realOf(v).filter(k=>N(v[k].pin)>0);
    const o={};ok.forEach(k=>o[k]=v[k]);raw.msgs['pn:'+key]=o;pushMsgs(key,'pn:'+key);return ok.sort((a,b)=>N(v[b].pin)-N(v[a].pin))}catch(e){console.warn('[remote] pins',key,e&&(e.code||e.message));return null}}
/* search: pages of older messages, read but not kept (each 200, newest first) */
async function scan(key,before,n){const v=await qget(key,'before',before,n||200);return realOf(v).map(k=>{wantUser(String(v[k].senderId));return msgRow(key,k,v[k])}).sort((a,b)=>b.at-a.at)}
/* v1.23.1: one page for the search copy: also how many rows the database really had (deleted leftovers count too: a page with
   one in it used to look like the last page) and how far back it goes */
async function scanPage(key,before,n){const v=await qget(key,'before',before,n);let lo=null,c=0;for(const k in v){c++;const a=isObj(v[k])?N(v[k].at):NaN;if(okAt(a)&&(lo===null||a<lo))lo=a}
  return {rows:realOf(v).map(k=>msgRow(key,k,v[k])),more:c>=n&&lo!==null,lo}}
/* one message as it is now: a row, null (deleted) or undefined (couldn't tell) */
async function msgNow(key,id){try{const x=await R.getT('messages/'+key+'/'+id,8000);if(!isObj(x)||x.senderId==null){gone.add(id);return null}wantUser(String(x.senderId));return msgRow(key,id,x)}catch(_){return undefined}}
/* polls (v54 shape): polls/$key/$msg = {q:{text,opts,multi,ends,at}, v:{$id:"0,2"}} */
function pollOf(key,mid){const r=(raw.polls[key]||{})[mid],q=r&&r.q;if(!isObj(q)||typeof q.text!=='string'||!q.opts)return null;const opts=[];
  for(let i=0;i<10;i++){const v=q.opts[i]!==undefined?q.opts[i]:q.opts[String(i)];if(typeof v==='string'&&v)opts.push(v)}if(opts.length<2)return null;
  return {text:String(q.text).slice(0,200),opts,multi:q.multi===true,ends:N(q.ends)||0,at:N(q.at)||0,votes:isObj(r.v)?r.v:{}}}
/* custom server emoji (v54 shape): serverEmoji/$sid/$eid = {name,img,by,at}; readable by everyone signed in */
const emoSubs=new Set();
const safeEmoImg=s=>typeof s==='string'&&s.length>30&&s.length<=120000&&/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s);
function watchEmoji(sid){if(!FB||!sid||sid===OFFICIAL||emoSubs.has(sid))return;emoSubs.add(sid);listenRaw('serverEmoji/'+sid,v=>{raw.emoji[sid]=v||{};emit('emoji','emoji',sid)})}
function emojiOf(sid){return Object.entries(raw.emoji[sid]||{}).map(([id,e])=>Object.assign({id,sid},e)).filter(e=>!e.st&&/^[a-zA-Z0-9_]{2,32}$/.test(String(e.name||''))&&safeEmoImg(e.img)).sort((a,b)=>String(a.name).localeCompare(String(b.name)))}
/* v1.21 server stickers: serverEmoji/<sid>/<id> with st: true (kept out of the emoji lists) */
function stickersOf(sid){return Object.entries(raw.emoji[sid]||{}).map(([id,e])=>Object.assign({id,sid},e)).filter(e=>e&&e.st===true&&/^[a-zA-Z0-9_]{2,32}$/.test(String(e.name||''))&&safeEmoImg(e.img)).sort((a,b)=>(N(a.at)||0)-(N(b.at)||0))}
/* v1.9.5 custom emoji REACTIONS. The rules only accept reaction keys that are a unicode emoji or 1-20 of [0-9a-zA-Z_+-],
   so '<:name:sid:id>' was refused (the reaction vanished and its code stuck around on screen). A custom emoji is now
   stored under its id alone (a 20-character push id, which the rules already allow) and turned back into
   '<:name:sid:id>' when read. Ids from servers you're not in are looked up once from serverEmoji. */
const EID=/^-[A-Za-z0-9_-]{19}$/;
function emojiById(id){for(const sid in raw.emoji){const e=(raw.emoji[sid]||{})[id];if(isObj(e))return Object.assign({id,sid},e)}const x=emoAll[id];return x?Object.assign({id},x):null}
const emoAll={};let emoAllAsked=false;
function askAllEmoji(){if(emoAllAsked||!FB||!ME)return;emoAllAsked=true;FB.get(FB.ref(db,'serverEmoji')).then(sn=>{const v=sn.val()||{};Object.entries(v).forEach(([sid,list])=>{if(isObj(list))Object.entries(list).forEach(([id,e])=>{if(isObj(e)&&/^[a-zA-Z0-9_]{2,32}$/.test(String(e.name||''))&&safeEmoImg(e.img))emoAll[id]=Object.assign({sid},e)})});
  Object.keys(raw.msgs).forEach(seg=>{const key=seg.replace(/^[mp]:/,'');pushMsgs(key,seg)});emit('emoji','all')}).catch(()=>{emoAllAsked=false})}
/* v1.18.6: Winterfest emoji react as their bare key (wfcane): the rules don't allow ':' in a reaction key */
const WFK=/^wf[a-z]{2,14}$/;
function rxIn(k){if(WFK.test(k)&&ICH.XMAS&&ICH.XMAS.EMOJI[k])return ':'+k+':';if(!EID.test(k))return k;const e=emojiById(k);if(e)return '<:'+e.name+':'+e.sid+':'+k+'>';askAllEmoji();return '<:emoji:_:'+k+'>'}
function rxOut(v){const w=/^:(wf[a-z]{2,14}):$/.exec(v);if(w)return w[1];const m=/^<:[a-zA-Z0-9_]{2,32}:[A-Za-z0-9_-]+:([A-Za-z0-9_-]+)>$/.exec(v);return m&&EID.test(m[1])?m[1]:v}
/* v54 read markers: lastRead/$me/$key = newest message time read */
function readsMap(){return raw.lastRead||{}}
const R=ICH.Remote={
  loadOlder,hasOlder:k=>msgLoaded.has(k)&&!blockOf(k).start,isLoaded:k=>msgLoaded.has(k),older,newer,around,present,pinsOf,scan,scanPage,msgNow,block:k=>{const b=blockOf(k);return {lo:b.lo,hi:b.hi,start:b.start,joined:b.hi===Infinity,busy:histBusy.has('o'+k)||histBusy.has('n'+k)||histBusy.has('a'+k),busyOld:histBusy.has('o'+k),busyNew:histBusy.has('n'+k)}},isGone:id=>gone.has(String(id)),checkGone,pollOf,watchEmoji,emojiOf,stickersOf,emojiById,rxIn,rxOut,emojiServers:()=>Object.keys(raw.emoji),readsMap,wantBanner,KV,
  api,ready:false,onDenied:null,enc,dec,MAP,OFFICIAL,dmKey,pushId,raw,reqFrom,
  get me(){return ME},get uid(){return UID},get skew(){return SKEW},
  watch:watchMsgs,watchPreview,wantUser,watchServer,unwatchServer,
  loaded:k=>msgSubs.has(k),lastOf:()=>null,
  isOwnerId,isAdminId,isModId,mvpOn,vipOn,firstOwner,
  get:async p=>{const s=await FB.get(FB.ref(db,p));return s.val()},
  getLast:async(p,n)=>{const s=await FB.get(FB.query(FB.ref(db,p),FB.limitToLast(n)));return s.val()},
  update:patch=>FB.update(FB.ref(db),prep(stampB(Object.assign({},patch)))),
  /* v1.15: uploads (js/db/files.js) - plain HTTPS on a poor live connection, like new messages */
  writeAny:(patch,ms)=>writeAny(patch,ms),
  rest:(p,opt,qs)=>restCall(p,opt,qs),restOk,/* v1.24.0 */
  toJpeg,syncPerms,grantAccess,seg:(st,k,rows)=>setSeg(st,k,rows),
  /* v1.10: the whole usernames/ map (every account ever made) is no longer downloaded at start; names are looked up one at a time */
  idOf:name=>{const k=String(name||'').trim().toLowerCase();if(!k||!FB)return null;if(raw.names[k]!=null)return String(raw.names[k]);
    if(!nameAsked.has(k)&&nameAsked.size<400){nameAsked.add(k);FB.get(FB.ref(db,'usernames/'+k.replace(/[.#$\[\]\/]/g,'_'))).then(s=>{const v=s.val();if(v!=null){raw.names[k]=v;wantUser(v);emit('users','names')}}).catch(()=>{})}return null},
};
/* v1.23.2: which sign-in this is. Features that listen once (voice, Winterfest, reports, Surge, game night) compare it, so
   logging out and back in without a reload starts them again (their listeners died with the log out and nothing was live). */
R.gen=0;
R.start=async function(me,uid){ME=String(me);UID=uid;R.gen++;
  try{const cu=await Promise.race([KV.get(ME+':users'),new Promise(r=>setTimeout(()=>r(null),600))]);if(isObj(cu))Object.entries(cu).forEach(([id,x])=>{if(isObj(x)&&isObj(x.u)&&!raw.users[id]){raw.users[id]=x.u;if(x.a)raw.avatars[id]={a:x.a};refreshUser(id)}})}catch(_){}
  ['meta','accounts','drafts','quests','events'].forEach(s=>{cache[s].clear();lsLoad(s)});
  ICH.Store&&(ICH.Store.dmKey=dmKey);
  listenRaw('.info/serverTimeOffset',v=>{SKEW=Number(v)||0});
  /* v1.14.6: its own key. listenRaw skips a second listener on the same key, and in v1.14.5 this one (on '.info/connected')
     took the key first, so the presence code below never heard 'connected' and nobody on 1.14.5 showed as online. */
  listenRaw('.info/connected',v=>{CONNECTED=v===true},null,'conn:flag');
  wantUser(ME);
  setSeg('owners','owners',[{id:String(ICH.SUPER_ID||'3000')}]);purgeJunk();buildOfficial();
  listenRaw('admin',v=>{raw.admin=v||{};buildOfficial()});listenRaw('mods',v=>{raw.mods=v||{};buildOfficial()});
  listenRaw('mvp',v=>{raw.mvp=v||{};entRows();buildOfficial();boostsAll()});listenRaw('vip',v=>{raw.vip=v||{};entRows();buildOfficial()});
  listenRaw('customroles',v=>{raw.croles=v||{};buildOfficial()});listenRaw('roles',v=>{raw.lroles=v||{};buildOfficial()});listenRaw('flair',v=>{raw.flair=v||{};buildOfficial()});
  /* v1.19 Supporter role */listenRaw('supporters',(v,err)=>{if(err)return;raw.supp=isObj(v)?v:{};buildOfficial()});
  /* v1.20.1 the official server's tag */listenRaw('ich2/ichTag',(v,err)=>{if(err)return;raw.ichTag=isObj(v)?v:null;buildOfficial()});
  /* v1.20 Contributor role (+ badge) */listenRaw('contributors',(v,err)=>{if(err)return;const was=raw.contrib;raw.contrib=isObj(v)?v:{};buildOfficial();new Set(Object.keys(was||{}).concat(Object.keys(raw.contrib))).forEach(id=>{if(raw.users[id])refreshUser(id)})});
  /* v1.30.5 who placed where in Winterfest (xmas/pod, 3000 only writes it): the badges' text */listenRaw('xmas/pod',(v,err)=>{if(err)return;raw.pod=isObj(v)?v:null;entRows();emit('presence','names')});
  /* v1.18 winter roles (the Christmas Wheel) */listenRaw('xmas/role',(v,err)=>{if(err)return;raw.xroles=isObj(v)?v:{};buildOfficial()});
  raw.names=raw.names||{};
  listenRaw('ich2/users',v=>{v=v||{};const prev=raw.extras||{};raw.extras=v;
    /* only the users whose cosmetics really changed are rebuilt (this used to rebuild every account on every change) */
    Object.keys(raw.users).forEach(id=>{if(prev[id]!==v[id]&&JSON.stringify(prev[id])!==JSON.stringify(v[id]))refreshUser(id)})});
  listenRaw('ich2/bans/ich',v=>{raw.ichBans=v||{};if(R._presAgain)R._presAgain();setSeg('bans','ichbans',Object.entries(raw.ichBans).map(([u,x])=>({id:OFFICIAL+':'+u,serverId:OFFICIAL,userId:u,by:String((x||{}).by||''),reason:String((x||{}).reason||''),at:N((x||{}).at)||0,until:null})))});
  listenRaw('muted',v=>{raw.muted=v||{};setSeg('mutes','ichmutes',Object.entries(raw.muted).filter(([,t])=>typeof t==='number'&&t>Date.now()+SKEW).map(([u,t])=>({id:OFFICIAL+':'+u,serverId:OFFICIAL,userId:u,until:t-SKEW,at:0,by:'',reason:''})))});
  listen('friends/'+ME,'friends',v=>Object.entries(v).filter(([o,x])=>x&&o!==ME).map(([o])=>{wantUser(o);const s=[ME,o].sort();return {id:s.join('|'),a:s[0],b:s[1],since:0}}));
  listen('friendRequests/'+ME,'friendRequests',v=>Object.entries(v).filter(([,x])=>isObj(x)).map(([f,x])=>{wantUser(f);return {id:f+'>'+ME,from:f,to:ME,at:N(x.at)||0,msg:String(x.msg||'')}}));
  listen('sentRequests/'+ME,'friendRequests',v=>Object.entries(v).filter(([,x])=>x).map(([t])=>{wantUser(t);return {id:ME+'>'+t,from:ME,to:t,at:0,msg:''}}));
  listen('blocked/'+ME,'blocks',v=>Object.keys(v).filter(b=>v[b]).map(b=>{wantUser(b);return {id:ME+'>'+b,a:ME,b,at:0}}));/* v1.19: load their profiles for Settings > Blocked Users */
  listen('blockedBy/'+ME,'blocks',v=>Object.keys(v).filter(a=>v[a]).map(a=>({id:a+'>'+ME,a,b:ME,at:0})));
  listen('notes/'+ME,'notes',v=>Object.entries(v).filter(([,x])=>typeof x==='string').map(([t,x])=>({id:ME+':'+t,text:x})));
  listen('ich2/ignores/'+ME,'ignores',v=>Object.entries(v).map(([b,x])=>{wantUser(b);return {id:ME+'>'+b,a:ME,b,at:(x||{}).at||0}}));
  listen('ich2/prefs/'+ME,'settings',v=>Object.entries(v).map(([k,x])=>({id:ME+':'+dec(k),value:(x||{}).value})));
  listenRaw('ich2/nitroTrial',v=>{raw.trial=v||{};entRows();boostsAll()});
  listenRaw('ich2/xboost',v=>{raw.xboost=isObj(v)?v:{};boostsAll();emit('servers','boosts')});listenRaw('ich2/feat',v=>{raw.feat=isObj(v)?v:{};emit('servers','feat')});
  listenRaw('ich2/boostSlots',v=>{raw.slots=isObj(v)?v:{};boostsAll();emit('settings','boosts')});watchBoosts(OFFICIAL);
  wantBanner(ME);listenRaw('lastRead/'+ME,v=>{raw.lastRead=isObj(v)?v:{};emit('settings','reads')});
  listen('ich2/orbs/'+ME,'wallet',v=>[{id:ME,orbs:N(v.n)||0,spinAt:typeof v.spinAt==='number'?v.spinAt:null,last:v.last||null}]);
  /* v1.30.0: when today's second (Nitro) spin was used. null = the rules in Firebase are older than v1.30, so there's no second spin */
  R.spin2=null;listenRaw('ich2/spin2/'+ME,(v,err)=>{R.spin2=err?null:typeof v==='number'?v:0;emit('wallet','sync')});
  listen('ich2/inventory/'+ME,'inventory',v=>Object.entries(v).map(([i,x])=>Object.assign({id:ME+':'+dec(i),userId:ME,itemId:dec(i)},x)));
  listen('ich2/shopFavs/'+ME,'favorites',v=>Object.entries(v).map(([i,x])=>({id:ME+':'+dec(i),userId:ME,itemId:dec(i),at:(x||{}).at||0})));
  listen('ich2/notifs/'+ME,'notifications',v=>Object.entries(v).map(([k,x])=>Object.assign({id:k,userId:ME},x)),{last:60});
  listenRaw('serverDiscovery',v=>{raw.discovery=v||{};discRows();Object.keys(raw.srv).forEach(sid=>{if(srvSubs.has(sid))setSeg('servers','srv:'+sid,[serverRow(sid,raw.srv[sid])])})});
  listenRaw('userServers/'+ME,v=>{raw.mySrv=v||{};const want=new Set(Object.keys(raw.mySrv).filter(k=>raw.mySrv[k]));want.forEach(watchServer);[...srvSubs].forEach(sid=>{if(!want.has(sid))unwatchServer(sid)})});
  listenRaw('dmMembers',(v,err)=>{if(err)return;raw.dmm=v||{};dmRows();
    /* a friend opened a DM with me: join it (v54's ensureDmMemberships) */
    const p={};Object.entries(raw.dmm).forEach(([k,m])=>{if(!isObj(m)||m[ME])return;const mm=/^dm_(\d+)_(\d+)$/.exec(k);if(!mm||(mm[1]!==ME&&mm[2]!==ME))return;const o=mm[1]===ME?mm[2]:mm[1];if(cache.friends.has([ME,o].sort().join('|')))p['dmMembers/'+k+'/'+ME]=true});
    if(Object.keys(p).length)R.update(p).catch(()=>{})});
  listenRaw('dmRequests/'+ME,(v,err)=>{if(err)return;raw.dmReq=v||{};dmRows()});
  /* v1.19: my group chats */
  listenRaw('userRooms/'+ME,(v,err)=>{if(err)return;raw.urooms={};Object.entries(v||{}).forEach(([k,x])=>{if(x===true&&/^gdm_/.test(k))raw.urooms[k]=true});
    Object.keys(raw.urooms).forEach(watchRoom);[...roomSubs].forEach(k=>{if(!raw.urooms[k])unwatchRoom(k)});dmRows()});
  ICH_TEXT_KEYS.filter(k=>k!=='winter'||winterOn()).forEach(watchPreview);
  /* channels owners added to the official server (v54 kept them in serverChannels/ich) */
  listenRaw('serverChannels/'+OFFICIAL,v=>{raw.chans[OFFICIAL]=v||{};setSeg('channels','ch:'+OFFICIAL,channelRows(OFFICIAL));purgeJunk()});
  listenRaw('serverCats/'+OFFICIAL,v=>{raw.cats[OFFICIAL]=v||{};setSeg('channels','ch:'+OFFICIAL,channelRows(OFFICIAL))});
  buildOfficial();
  /* v1.29.0 what people listen to on Halcyon: only the row that changed is downloaded */
  listenRaw('activity',(v,err)=>{if(err)return;raw.act=v&&typeof v==='object'?v:{};actSync()});
  clearInterval(R._actT);R._actT=setInterval(()=>{if(ME)actSync()},10e3);
  /* presence, shared with the v54 site */
  /* v1.10 presence: one slot per open tab (sec/pres/<me>/<2 hex>), each removed by the server when that tab's connection drops.
     (v1.9 used one shared flag, so closing one of two tabs - or a ghost left by a dead connection - made people look offline/online wrongly.)
     Suspended / deleted accounts and slots older than a day are ignored. */
  /* v1.11 presence that heals itself: every tab rewrites its slot once a minute, puts it back straight away if it vanishes
     (for example when sec/pres was wiped from the Firebase console) and only slots refreshed in the last 3 minutes count
     as online - so the count is right even after a reset, and dead connections stop showing as online within minutes. */
  if(FB.onDisconnect&&FB.set){const slot=Math.floor(Math.random()*256).toString(16).padStart(2,'0'),pref=FB.ref(db,'sec/pres/'+ME+'/'+slot);R._pres=pref;let live=false,healT=0;
    const put=(n)=>{if(ME!==String(me))return;FB.set(pref,FB.serverTimestamp?FB.serverTimestamp():Date.now()).catch(e=>{ /* a brand-new account's idToUid may land a moment later: retry a few times */
      if(n<3&&ME===String(me))setTimeout(()=>put(n+1),[1500,4000,9000][n]);else console.warn('[remote] presence',e&&e.message)})};
    const claim=()=>{try{FB.onDisconnect(pref).remove().catch(()=>{})}catch(_){}put(0)};
    listenRaw('.info/connected',c=>{live=c===true;if(live&&ME===String(me))claim()});
    listenRaw('sec/pres/'+ME+'/'+slot,v=>{if(v==null&&live&&ME===String(me)&&!healT)healT=setTimeout(()=>{healT=0;if(live&&ME===String(me))claim()},400+Math.random()*1600)});
    clearInterval(R._hb);R._hb=setInterval(()=>{if(live&&ME===String(me))put(0)},60e3)}
  const PRES_MS=180e3;
  /* v1.15.2: suspended accounts (banned/<id>) and people banned from ICH (ich2/bans/ich/<id>) always show as offline, even
     while signed in, until the suspension ends or they're unbanned (the rules also stop them saying they're online) */
  const benched=id=>raw.banned[id]===true||!!raw.ichBans[id];
  const presCompute=()=>{const v=raw.presRaw||{},t=Date.now()+SKEW,on=new Set();
    Object.keys(v).forEach(id=>{const u=raw.users[id];if(u&&u.deleted)return;if(benched(id))return;if(Object.values(v[id]||{}).some(ts=>typeof ts==='number'&&t-ts<PRES_MS&&ts-t<PRES_MS))on.add(id)});
    if(ME&&!benched(ME))on.add(ME);const same=raw.online&&raw.online.size===on.size&&[...on].every(x=>raw.online.has(x));raw.online=on;R.online=on;return !same};
  const presAgain=()=>{if(presCompute())emit('presence','sync')};
  listenRaw('banned',v=>{raw.banned=v&&typeof v==='object'?v:{};presAgain()});
  R._presAgain=presAgain;
  listenRaw('sec/pres',v=>{raw.presRaw=v||{};presCompute();let n=0;for(const id of raw.online){if(n++>=60)break;wantUser(id)}
    /* v1.10: presence churns constantly on a busy site, so redraw at most every 3 s and never repaint the chat for it */
    if(!presT){const run=()=>{presT=0;emit('presence','sync')};presT=setTimeout(run,Date.now()-presLast>3000?150:3000);presLast=Date.now()}});
  clearInterval(R._presT);R._presT=setInterval(()=>{if(ME&&presCompute())emit('presence','sync')},30e3);
  listenRaw('sec/cfg',v=>{try{ICH.Guard&&ICH.Guard.setCfg(v)}catch(_){}});
  R.ready=true;
  /* v1.10: the backend handshake gives us a session AND records the real network (clients can no longer write their own fingerprint) */
  try{ICH.Guard&&ICH.Guard.start();if(ICH.Shield&&String(me)===String(ICH.SUPER_ID||'3000'))ICH.Shield.release()}catch(_){}
};
function discRows(){setSeg('servers','disc',Object.entries(raw.discovery).filter(([sid,x])=>isObj(x)&&!srvSubs.has(sid)).map(([sid,x])=>({id:sid,name:String(x.name||'Server'),desc:String(x.desc||''),ownerId:'',createdAt:N(x.at)||0,community:true,discoverOnly:true,memberCount:N(x.members)||0,tags:String(x.tags||''),category:String(x.cat||''),
  icon:Object.assign({text:typeof x.icon==='string'&&x.icon?x.icon:String(x.name||'S').slice(0,2).toUpperCase()},colors(x.name),typeof x.img==='string'&&x.img?{img:x.img}:{})})))}
/* this Nitro is the top 10 prize (not the 3 days bought with Orbs) */
const podNitro=(id,u)=>{const p=raw.pod&&isObj(raw.pod.r)&&raw.pod.r[id];return !!p&&p.nt===u};
function entRows(){const rows=[];new Set(Object.keys(raw.vip).concat(Object.keys(raw.mvp))).forEach(id=>{if(mvpOn(id))rows.push({id,tier:'nitro',legacy:'mvp',since:typeof raw.mvp[id]==='number'?raw.mvp[id]:0,source:'v54'});else if(vipOn(id))rows.push({id,tier:'basic',legacy:'vip',since:0,source:'v54'})});
  const t=Date.now()+SKEW,have=new Set(rows.filter(r=>r.tier==='nitro').map(r=>r.id));
  Object.entries(raw.trial).forEach(([id,u])=>{if(typeof u!=='number'||u<=t||have.has(id))return;const i=rows.findIndex(r=>r.id===id);if(i>=0)rows.splice(i,1);rows.push({id,tier:'nitro',legacy:'trial',since:podNitro(id,u)?raw.pod.at-SKEW:u-259200000-SKEW,until:u-SKEW,source:podNitro(id,u)?'prize':'orbs'})});
  setSeg('entitlements','ent',rows)}
R.online=new Set();
R.pod=()=>raw.pod||null;
/* v1.30.2: ICH's member list (js/features/servers.js) */
Object.assign(R,{roster,wantOnline,stubUser,rosterReady:()=>ro.ready});
/* v1.19: the Supporter role. Only the site owner (3000) can change it; the database refuses anyone else. */
R.supporters=()=>Object.assign({},raw.supp);
R.setSupporter=(id,note)=>{id=String(id);const prev=raw.supp[id],v=note===null?null:{at:Math.round(Date.now()+SKEW),note:String(note||'').slice(0,80)};
  raw.supp=Object.assign({},raw.supp);if(v)raw.supp[id]=v;else delete raw.supp[id];buildOfficial();
  return R.update({['supporters/'+id]:v}).catch(e=>{raw.supp=Object.assign({},raw.supp);if(prev)raw.supp[id]=prev;else delete raw.supp[id];buildOfficial();throw e})};
/* v1.20: the Contributor role (and its badge). Only the site owner (3000) can change it. */
R.contributors=()=>Object.assign({},raw.contrib);
R.setContributor=(id,note)=>{id=String(id);const prev=raw.contrib[id],v=note===null?null:{at:Math.round(Date.now()+SKEW),note:String(note||'').slice(0,80)};
  raw.contrib=Object.assign({},raw.contrib);if(v)raw.contrib[id]=v;else delete raw.contrib[id];buildOfficial();if(raw.users[id])refreshUser(id);
  return R.update({['contributors/'+id]:v}).catch(e=>{raw.contrib=Object.assign({},raw.contrib);if(prev)raw.contrib[id]=prev;else delete raw.contrib[id];buildOfficial();throw e})};
/* v1.19: leave a group chat. The owner hands it to the next member first; the last one out deletes it. */
R.leaveGroup=async function(k){const rm=raw.rooms[k],mem=Object.keys(raw.rmem[k]||{}).filter(i=>(raw.rmem[k]||{})[i]===true);
  const out={['roomMembers/'+k+'/'+ME]:null,['userRooms/'+ME+'/'+k]:null};
  if(rm&&String(rm.ownerId)===ME){const next=mem.find(i=>i!==ME);if(next)await R.update({['rooms/'+k+'/ownerId']:+next});else out['rooms/'+k]=null}
  await R.update(out);cache.dms.delete(k);emit('dms','del',k)};
R.myBoosts=()=>Object.assign({},raw.slots[ME]||{});
R.boostCount=boostCount;
/* v1.28.0: any server, also one this page isn't in (Discover): everybody's boost slots are already here */
R.boostsOf=sid=>{let n=xb(sid);Object.keys(raw.slots).forEach(id=>{const s=raw.slots[id];if(s&&typeof s==='object'&&nitroOn(id))['0','1'].forEach(k=>{if(s[k]===sid)n++})});return n};
R.featured=sid=>+raw.feat[sid]>Date.now()+SKEW;
R.shopRoles=()=>crList().filter(r=>r.shop).map(r=>Object.assign({},r.shop,tierLook(r.shop.pk)||{name:'Unknown role',color:'#99aab5'},{uid:r.id.slice(5)}));R.shopRole=id=>R.shopRoles().find(r=>r.uid===String(id))||null;R.nitroOn=nitroOn;
/* v1.18.12: @everyone / @here in ICH: Nitro (incl. a trial), Nitro Basic, and mods and up */
/* v1.21.3: only mods and up ping @everyone / @here in ICH (it used to include Nitro and Nitro Basic) */
R.canEveryone=id=>modUp(String(id));
R.boost=function(sid,slot){slot=String(slot);const cur=(raw.slots[ME]||{})[slot],p={['ich2/boostSlots/'+ME+'/'+slot]:sid,['ich2/boosts/'+sid+'/'+ME+'_'+slot]:true};if(cur&&cur!==sid)p['ich2/boosts/'+cur+'/'+ME+'_'+slot]=null;return R.update(p)};
R.unboost=function(slot){slot=String(slot);const cur=(raw.slots[ME]||{})[slot],p={['ich2/boostSlots/'+ME+'/'+slot]:null};if(cur)p['ich2/boosts/'+cur+'/'+ME+'_'+slot]=null;return R.update(p)};
R.trialOf=id=>{const u=raw.trial[id];return typeof u==='number'&&u>Date.now()+SKEW?u-SKEW:0};
/* member + online counts for Discover (the stored count in serverDiscovery goes stale, so count serverMembers) */
const stats={},statWant=new Set();
R.srvStats=function(sid){if(sid===OFFICIAL){const l=roster();return {members:ro.ready?l.length:0,online:l.reduce((n,x)=>n+(raw.online.has(x.id)&&(cache.users.get(x.id)||{}).status!=='invisible'?1:0),0)}}const st=stats[sid];
  if(!statWant.has(sid)&&FB&&ME){statWant.add(sid);FB.get(FB.ref(db,'serverMembers/'+sid)).then(sn=>{const v=sn.val()||{};stats[sid]={ids:Object.keys(v)};emit('servers','stats',sid)}).catch(()=>{stats[sid]={ids:null};emit('servers','stats',sid)})}
  const d=raw.discovery[sid]||{};if(!st||!st.ids)return {members:N(d.members)||0,online:null};
  let on=0;st.ids.forEach(u=>{if(raw.online.has(u))on++});return {members:st.ids.length,online:on}};
/* v1.21.6 mutual friends: only your own friend list is loaded, so ask, for each of your friends, whether they're on the
   other person's list too (friends/<them>/<your friend>, readable because that person is your friend). Kept for a minute. */
const mutual=new Map();
R.mutualOf=function(uid){uid=String(uid);if(!FB||!ME||uid===String(ME))return null;const c=mutual.get(uid);
  if(c&&(c.busy||Date.now()-c.at<60000))return c.ids;
  const mine=Object.keys(raw.friendsMine||{});const ids0=(ICH.Store&&ICH.Store.friendIds?ICH.Store.friendIds(ME):mine).map(String).filter(x=>x&&x!==uid&&x!==String(ME));
  mutual.set(uid,{at:Date.now(),busy:true,ids:c?c.ids:null});
  Promise.all(ids0.map(x=>FB.get(FB.ref(db,'friends/'+uid+'/'+x)).then(sn=>sn.val()===true?x:null).catch(()=>null))).then(r=>{
    const ids=r.filter(Boolean);mutual.set(uid,{at:Date.now(),busy:false,ids});
    try{window.dispatchEvent(new CustomEvent('ich-mutual',{detail:uid}))}catch(_){}});
  return c?c.ids:null};
Object.defineProperty(R,'skew',{get:()=>SKEW});
/* my own row: taken away by the server when this page's connection drops. null = not listening any more. */
R.actRow=()=>raw.act&&raw.act[ME]||null;
R.setAct=async function(row){if(!FB||!db||!ME)return;const r=FB.ref(db,'activity/'+ME);
  if(!row){R._act=null;try{FB.onDisconnect&&FB.onDisconnect(r).cancel().catch(()=>{})}catch(_){}return FB.remove(r)}
  R._act=r;try{if(FB.onDisconnect)await FB.onDisconnect(r).remove()}catch(_){}return FB.set(r,row)};
R.stop=function(){roReset();try{R._act&&FB.remove&&FB.remove(R._act).catch(()=>{})}catch(_){}R._act=null;clearInterval(R._actT);clearTimeout(actT);actT=0;raw.act={};mine.clear();ownAsk.clear();try{ICH.Guard&&ICH.Guard.stop()}catch(_){}clearTimeout(rpT);rpT=0;openKey=null;pendingMsgs.clear();boostSubs.clear();clearInterval(R._hb);clearInterval(R._presT);junkDone=false;dmRows.sig=null;emoAllAsked=false;Object.keys(emoAll).forEach(k=>delete emoAll[k]);emoSubs.clear();bannerWant.clear();gifWant.clear();msgLoaded.clear();Object.keys(msgLimit).forEach(k=>delete msgLimit[k]);try{R._pres&&FB.remove&&FB.remove(R._pres).catch(()=>{})}catch(_){};R._pres=null;unsubs.forEach(off=>{try{off()}catch(_){}});unsubs.clear();Object.keys(segs).forEach(k=>delete segs[k]);
  Object.keys(blk).forEach(k=>delete blk[k]);histBusy.clear();Object.keys(rxhRange).forEach(k=>delete rxhRange[k]);
  srvSubs.clear();msgSubs.clear();prevSubs.clear();pendingDm.clear();statWant.clear();Object.keys(stats).forEach(k=>delete stats[k]);userWant.clear();Object.keys(accessDone).forEach(k=>delete accessDone[k]);
  Object.keys(raw).forEach(k=>{raw[k]=raw[k] instanceof Set?new Set():{}});STORES.forEach(s=>{if(!LOCAL.has(s))cache[s].clear()});ME=null;UID=null;R.ready=false};
R.isIpBanned=async sid=>{if(sid===OFFICIAL)return false;if(!R.ipHash&&ICH.Guard)await ICH.Guard.ready(4000);if(!R.ipHash)return false;try{return !!(await R.get('serverIpBans/'+sid+'/'+R.ipHash))}catch(_){return false}};
R.peekServer=async sid=>{try{const s=await R.get('servers/'+sid);if(s){raw.srv[sid]=s;setSeg('servers','peek:'+sid,[serverRow(sid,s)])}const b=await R.get('serverBans/'+sid).catch(()=>null);
  setSeg('bans','peek:'+sid,Object.entries(b||{}).map(([u,x])=>({id:sid+':'+u,serverId:sid,userId:u,by:String((x||{}).by||''),reason:'',at:N((x||{}).at)||0})));return s}catch(_){return null}};
/* v1.12: Winterfest's live dates (xmas/pub/live) arrive: open or close #winter-chat */
/* v1.12: small live listeners for the event page (cleared on sign-out like every other listener) */
/* v1.23.1: a forced update cuts this page off (the database then takes you off the online list and out of voice) */
R.lockOut=()=>{locked=true;try{FB.goOffline(db)}catch(_){}};
R.listenRaw=(path,cb)=>listenRaw(path,cb,null,'x:'+path);
/* v1.21.9 report console (js/features/modview.js): raw message rows -> message objects, a few messages around one key,
   and a live view of a chat that you haven't joined (returns its stop function) */
R.rowOf=(key,mid,x)=>{try{return msgRow(key,mid,x)}catch(_){return null}};
R.getQ=async(path,o)=>{o=o||{};if(!FB||!db)throw new Error('offline');let q=FB.ref(db,path);
  if(o.before!=null)q=FB.query(q,FB.orderByKey(),FB.endAt(String(o.before)),FB.limitToLast(o.n||10));
  else if(o.after!=null)q=FB.query(q,FB.orderByKey(),FB.startAt(String(o.after)),FB.limitToFirst(o.n||10));
  else if(o.last)q=FB.query(q,FB.limitToLast(o.last));
  const sn=await FB.get(q);return sn&&sn.val?sn.val():null};
R.watchPath=(path,cb,opts)=>onv(path,(v,err)=>cb(v,err),opts||null);
R.unlisten=path=>{const k='x:'+path,u=unsubs.get(k);if(u){try{u()}catch(_){}unsubs.delete(k)}};
/* v1.20.6: the event also starts / ends by the clock: rebuild the official server's roles and channels when it does */
{let wasW=null;setInterval(()=>{if(!ME)return;const w=winterOn();if(wasW!==null&&w!==wasW){buildOfficial();if(w)watchPreview('winter')}wasW=w},60000)}
R.setXmasLive=function(v){const before=winterOn();R.xmasLive=v&&typeof v==='object'?v:null;if(winterOn()!==before&&ME){buildOfficial();if(winterOn())watchPreview('winter')}};
R.findLegacyName=async name=>{const k=String(name||'').trim().toLowerCase();if(!k||!FB)return null;let id=raw.names[k];if(id==null){try{id=await R.get('usernames/'+k)}catch(_){}}if(id==null)return null;id=String(id);wantUser(id);
  for(let i=0;i<30&&!cache.users.has(id);i++)await new Promise(r=>setTimeout(r,100));return id};
R.wantLegacyUser=id=>wantUser(id);
/* ---------- SDK ---------- */
/* v1.9 typing (v54 shape): typing/<key>/<myId> = timestamp, refreshed every 3 s while typing, removed when done */
R.watchTyping=function(key,cb){if(!FB||!key)return ()=>{};let off=null;try{off=FB.onValue(FB.ref(db,'typing/'+key),s=>cb(s.val()||{}),()=>cb({}))}catch(_){}return ()=>{try{off&&off()}catch(_){}}};
R.setTyping=function(key,on){if(!FB||!ME||!key)return Promise.resolve();const r=FB.ref(db,'typing/'+key+'/'+ME);
  if(!on)return FB.remove?FB.remove(r).catch(()=>{}):Promise.resolve();
  try{FB.onDisconnect&&FB.onDisconnect(r).remove().catch(()=>{})}catch(_){}return FB.set(r,Math.round(Date.now()+SKEW)).catch(()=>{})};
R.loadSdk=async function(){
  if(FB)return FB;
  if(FAKE()){FB=FAKE()}
  else{const v=(ICH.CONFIG&&ICH.CONFIG.FIREBASE_SDK)||'10.12.2',base='https://www.gstatic.com/firebasejs/'+v+'/';
    const mods=await Promise.all(['firebase-app','firebase-auth','firebase-database'].map(n=>import(base+n+'.js').catch(e=>{throw new Error('Could not load Firebase from www.gstatic.com. A network filter, an ad blocker or being offline can cause this.')})));
    FB=Object.assign({},...mods)}
  const app=FB.initializeApp(ICH.CONFIG.FIREBASE);
  auth=FB.initializeAuth?FB.initializeAuth(app,{persistence:[FB.indexedDBLocalPersistence,FB.browserLocalPersistence,FB.inMemoryPersistence].filter(Boolean)}):FB.getAuth(app);
  /* v1.14: some school / work networks let the database's normal connection (a WebSocket) start and then hang, so the
     sign-in timed out every time. After that happens once, this browser uses long-polling (plain HTTPS requests) instead. */
  if(R.longPoll()&&FB.forceLongPolling){try{FB.forceLongPolling()}catch(_){}}
  db=FB.getDatabase(app);R.FB=FB;R.auth=auth;R.db=db;return FB};
/* v1.14.4: until now long-polling could never connect: the page's Content-Security-Policy blocked the scripts it loads from
   firebaseio.com. Worse, the switch was permanent, so a browser that had it on once (one bad Wi-Fi) failed on EVERY network
   afterwards, hotspots included. Now the CSP allows it, and the switch lasts 3 days, then the normal connection is tried again
   (if it still hangs, connCheck turns it back on). An old '1' from v1.14.0-1.14.3 counts as expired. */
const LP_KEY='ich_db_lp',LP_MS=3*864e5;
R.longPoll=()=>{try{const v=+localStorage.getItem(LP_KEY)||0;if(v>1&&Date.now()-v<LP_MS)return true;if(localStorage.getItem(LP_KEY)!=null)localStorage.removeItem(LP_KEY);return false}catch(_){return false}};
R.setLongPoll=()=>{try{localStorage.setItem(LP_KEY,String(Date.now()))}catch(_){}};
/* can this network reach the database server at all? (a plain HTTPS request, no WebSocket) */
R.dbReachable=async function(){const u=(ICH.CONFIG.FIREBASE&&ICH.CONFIG.FIREBASE.databaseURL)||'';if(!u)return null;const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),9000);
  try{await fetch(u+'/.json?shallow=true&ichping='+Date.now(),{cache:'no-store',signal:ctl.signal});return true}catch(_){return false}finally{clearTimeout(t)}};
/* watch the live connection; if it doesn't come up, find out why and switch to long-polling once (with a reload) */
R.connCheck=function(){if(!FB||!db||FAKE()||R._cc)return;R._cc=1;let up=false;
  try{FB.onValue(FB.ref(db,'.info/connected'),s=>{if(s.val()===true){up=true;R.connState='up'}})}catch(_){return}
  setTimeout(async()=>{if(up)return;const reach=await R.dbReachable();if(up)return;R.connState=reach?'stuck':'blocked';
    if(reach&&!R.longPoll()){R.setLongPoll();ICH.toast&&ICH.toast('Your network is slowing down the chat connection. Switching to a compatible mode…');setTimeout(()=>location.reload(),1800)}
    else if(!reach)document.dispatchEvent(new CustomEvent('ich:dbblocked'))},R.longPoll()?20000:9000)};
/* v1.12: a database read that gives up. FB.get() waits forever when the database can't be reached (a school filter, a
   captive Wi-Fi page), which left the login button spinning. err.code === 'db-timeout' then. */
R.getT=(p,ms)=>{let t;return Promise.race([R.get(p),new Promise((_,rej)=>{t=setTimeout(()=>rej(Object.assign(new Error('The chat database didn’t answer.'),{code:'db-timeout'})),Math.max(ms||12000,R.longPoll()?25000:0))})]).finally(()=>clearTimeout(t))};
/* v1.19.1: a value straight from the database. The live connection can answer a read from what a channel listener already
   holds (only the newest messages), so a message outside that showed as missing; the REST API always asks the database. */
R.getFresh=async(p,ms,good)=>{const ok=good||(v=>v!=null);let v=null;try{v=await R.getT(p,ms)}catch(_){}if(ok(v))return v;if(restOk()){try{const w=await restCall(p,{ms:ms||8000});if(ok(w))return w}catch(_){}}return null};
R.okAt=v=>okAt(v);
R.segLoaded=p=>!!segs[p];
R.kick=kick;
R.within=(pr,ms,code)=>{let t;return Promise.race([pr,new Promise((_,rej)=>{t=setTimeout(()=>rej(Object.assign(new Error('timeout'),{code:code||'timeout'})),ms)})]).finally(()=>clearTimeout(t))};
})();
