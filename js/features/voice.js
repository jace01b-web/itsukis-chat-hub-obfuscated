/* js/features/voice.js - voice channels and DM calls, with camera and screen share.
 * v1.20: REAL voice on the live site. Audio goes straight between people's devices (WebRTC, peer-to-peer, everyone in a
 * channel connects to everyone else, up to CONFIG.VOICE.max). Firebase only carries who is in which channel
 * (voice/members/<id>, the same node the old site used) and the short connection notes (vsig/<to>/<from>/<key>), which the
 * receiver deletes as soon as it reads them. Nothing is recorded or stored, so it costs no storage.
 * v1.21.5:
 *   - DM calls (1:1 and group DMs). A call is a voice "channel" called 'call:<hash of the DM id>' in voice/members, so it
 *     uses the same connections and rules. Everyone in the DM gets an Incoming Call window (with a ring) for 40 seconds.
 *   - Camera and screen share, in voice channels and DM calls. Every connection carries 1 audio + 2 video lines from the
 *     start (camera, screen), so turning them on or off just swaps what's sent (no new connection notes). voice/members
 *     says cam / share so everyone knows to show the video. Server channels need the Video permission.
 *   - Discord's call look: tiles on black, the user's banner colour behind their avatar, name tags, LIVE on screens,
 *     click a tile to focus it, the control bar (mic, camera, screen, fullscreen, red hang up), Voice Connected panel
 *     with Camera / Screen buttons.
 * Works on Chromebooks (Chrome has WebRTC) as long as the microphone isn't blocked by the school's admin and the network
 * allows direct calls; for strict networks add a TURN relay in js/core/config.js (VOICE.turn).
 * v1.22.2: screen share with sound. getDisplayMedia asks for audio too (tab audio / system audio, Chrome and Edge). A
 *   connection gets a SECOND audio line (after the two video lines) that carries the screen's sound, swapped in and out
 *   with replaceTrack like the video. Every connection note says {sa:1}; the line is only added (one extra offer) once
 *   the other side's note says so too, because an older build would play it in place of the mic. Audio lines are told
 *   apart by their order in the notes (atx), not creation order, so a listen-only (no mic) person still lines up. Each
 *   viewer can mute a stream's sound on its tile. No database / rules changes.
 * v1.22.3: stream quality. Everyone: 720p at 15 or 30 FPS. Nitro (Entitlements 'hdStreaming', trials too) and 3000: 1080p and
 *   Source (up to 1440p), and 60 FPS, with a higher bitrate. Picked from the arrow next to the screen button (saved in
 *   voice.shareRes / voice.shareFps) and applied live while sharing. The cap is enforced by the sender's own page (calls are
 *   peer-to-peer; nothing on the server can check a stream's quality).
 * v1.22.4: voice moderation, like Discord. Server Mute / Server Deafen (voice/smod/<server>/<id> = {m, d, by, at}) and
 *   Disconnect (removes voice/members/<id>). Who may: in ICH mods and up (roles Mod / Admin / Owner have Mute, Deafen and Move
 *   Members); in other servers the owner and roles with Mute Members / Deafen Members / Move Members, only on people below
 *   them. The rules check the same (tools/xmas_rules.py v1224). The person's own page can't unmute / undeafen (the rules
 *   refuse it too), and everyone else's page silences a server-muted person as well. Right-click someone in voice (the
 *   channel list, a call tile, the member list) for the options.
 * v1.22.5: up to 99 people (CONFIG.VOICE.max). Everyone still connects to everyone (audio is small), but in a channel of more
 *   than CONFIG.VOICE.big (12) people cameras and screens are click-to-watch: a tile shows "Watch Stream" / "Watch Camera",
 *   your row says which one you watch (voice/members/<id>/w = "<id>:cam" / "<id>:scr"), and the sender only sends video
 *   (and a screen's sound) to the people watching it. New connections are made a few at a time. The grid fits up to 25
 *   tiles and scrolls past that, and the control bar always stays on screen. Joining clears an old row of yours first and
 *   sets "remove my row when I disconnect" only after the row is written (it was refused before, so rows were left behind
 *   and the rules refused every later join).
 * v1.22.9: connecting, rewritten (relays that were slow to answer never worked, even though they were fine).
 *   - Addresses are sent as they're found (trickle): a note carries the ones known so far, later ones follow in small notes
 *     {c:[...]} (t 'a', so the rules are unchanged and 1.22.8 pages ignore them). Before, everything found after 2.5 s
 *     was thrown away, and a relay over TCP / TLS on a school network usually takes longer than that.
 *   - Notes from different people are handled side by side (they were answered one by one, ~2.5 s each, so a full
 *     channel took longer than the retry timer and everyone kept starting over).
 *   - Every offer has an id (n) and its answer repeats it (re): a late answer to an older offer is no longer mixed up with
 *     the new one. Every connection has an id (g): from the 2nd retry on a whole new connection is made, on both sides.
 *   - Retries wait longer each time, never stop, and get fresh relay details (looked up at most once a minute, once for all).
 *   - The relay's servers are also saved in voice/relay by 3000's page, for networks that block the Metered link itself.
 * v1.23.0: backup voice, no relay needed. If a direct call to someone isn't up after ~10 s, both pages send their voices through
 *   the database instead (the same connection chat uses): Opus at ~20 kbps in vsig notes {au:[...]}, only while someone is
 *   talking, only between the people who can't reach each other, deleted as soon as it's read. About 0.4 s behind, voice only.
 *   It keeps trying for a direct call and switches over by itself. No rule change. Costs database download (~4 KB/s for each
 *   listener while someone talks), so a page stops after CONFIG.VOICE.backupMB a day; CONFIG.VOICE.backup=false turns it off.
 * The offline preview (?mode=local) keeps the old simulated voice (your own camera / screen still show for you). */
(function(){
'use strict';
const ICH=window.ICH,{$,esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions,v=ICH.voice;
const Voice=ICH.Voice={};
const ONLINE=ICH.MODE==='online';
const R=()=>ICH.Remote;
const CFG=()=>(ICH.CONFIG&&ICH.CONFIG.VOICE)||{max:10,ice:[{urls:'stun:stun.l.google.com:19302'}],turn:[]};
const SV={'.sv':'timestamp'};
Object.assign(ICH.ICONS,{
  videooff:'<path d="M10.66 6H14a2 2 0 0 1 2 2v2.34l1 1L22 8v8"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="m2 2 20 20"/>',
  screenoff:'<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path d="m9 8 6 6M15 8l-6 6"/>',
  fullscreen:'<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
  unfullscreen:'<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>',
  signal:'<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16"/>',
  speakeroff:'<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/>'});
/* ---------------- shared state ---------------- */
const VS={members:{},stream:null,peers:new Map(),sid:null,key:null,info:null,joining:false,beat:0,meter:0,speaking:new Set(),err:null,inbox:null,done:new Set(),ctx:null,
  cam:null,scr:null,focus:null,ring:null,dismissed:new Set(),left:new Map(),relay:null,ice:null,iceAt:0,iceServers:null,relayErr:null,dog:0,saOff:new Set(),saHint:false,smod:{},smSt:'',forced:null,seenMe:false,hold:[],iceErr:{},relaySeen:false,relayWait:null};
const now=()=>Date.now()+((R()&&+R().skew)||0);
const fresh=m=>m&&typeof m==='object'&&typeof m.seen==='number'&&Math.abs(now()-m.seen)<170e3;
const meId=()=>String(S().meId());
/* a DM call's channel name: the DM id isn't readable from it */
const callKey=dmId=>'call:'+ICH.hash('ich-call:'+dmId).toString(36);
Voice.callKey=callKey;
const isCall=k=>typeof k==='string'&&k.indexOf('call:')===0;
function myDms(){const me=meId();try{return (ICH.IDB.all('dms')||[]).filter(d=>d&&Array.isArray(d.members)&&d.members.map(String).includes(me))}catch(_){return []}}
function dmOfKey(k){if(!isCall(k))return null;if(VS.info&&VS.info.kind==='dm'&&VS.key===k)return VS.info.dmId;const d=myDms().find(x=>callKey(x.id)===k);return d?d.id:null}
/* who is in a voice channel / call right now (from voice/members) */
function occupantsOf(key){if(!ONLINE)return v.channel===key?[meId()].concat(isCall(key)?[]:ICH.simVoice(key)):[];
  return Object.entries(VS.members).filter(([id,m])=>fresh(m)&&m.ch===key).map(([id])=>String(id))}
Voice.occupants=occupantsOf;
Voice.memberOf=id=>VS.members[id]||null;
ICH.voiceOcc=Voice.occupants;
ICH.simVoice=chId=>{if(ONLINE)return [];const c=S().channel(chId);if(!c)return[];return S().membersOf(c.serverId).map(m=>m.userId).filter(u=>u!==S().meId()&&S().presence(u)==='online').slice(0,2)};
let watching=0;
function watch(){if(!ONLINE||!R()||!R().ready||watching===R().gen)return;watching=R().gen;
  R().listenRaw('voice/members',val=>{VS.members=val&&typeof val==='object'?val:{};kicked();sync();soft();checkRing()});
  R().listenRaw('.info/connected',c=>{if(c===true){VS.upAt=Date.now();setTimeout(kicked,1500)}else VS.lostAt=Date.now()},null,'conn:voice');
  R().listenRaw('voice/smod',(val,err)=>{if(err)return;VS.smod=val&&typeof val==='object'?val:{};enforce();VS.peers.forEach(audioMute);soft()});
  R().listenRaw('voice/relay',(val,err)=>{if(err)return;VS.relay=val&&typeof val==='object'?val:null;VS.ice=null;VS.iceAt=0;shareRelay()})}
setInterval(()=>{if(ICH.ready){watch();checkRing()}},1500);
/* redraw only the voice bits (channel rows, the call stages, the panel) */
let sT=0;function soft(){if(sT)return;sT=setTimeout(()=>{sT=0;ICH.refresh&&ICH.refresh(['presence']);paint();const r=ICH.route||{},c=r.page==='server'&&S().channel(r.b);
  if(c&&c.type==='voice'&&!document.querySelector('[data-vstage="'+c.id+'"]')&&!document.querySelector('#page textarea:focus'))ICH.render()},120)}
/* ---------------- big channels (v1.22.5) ---------------- */
const BIG=()=>Math.max(2,+(CFG().big)||12);
function isBig(){if(!v.channel)return false;return occupantsOf(v.channel).length>BIG()}
/* the stream key ("<id>:cam" / "<id>:scr") person u is watching */
const watchOf=u=>{const m=VS.members[String(u)];return m&&typeof m.w==='string'?m.w:''};
/* should my camera / screen go to peer p? (everyone in a small channel; only the people watching it in a big one) */
const sendTo=(p,kind)=>!isBig()||watchOf(p.id)===meId()+':'+kind;
const watchers=kind=>{const me=meId()+':'+kind;let n=0;VS.peers.forEach(p=>{if(watchOf(p.id)===me)n++});return n};
function setWatch(k){k=k||'';if(VS.watch===k)return;VS.watch=k;paint();if(ONLINE&&v.channel)R().update({['voice/members/'+meId()+'/w']:k}).catch(e=>{console.warn('[voice] watch',e&&e.message);ICH.toast('Couldn’t start watching (the site owner may need to publish the v1.22.5 rules).','err')})}
A.vWatch=el=>{const k=String(el.dataset.w||''),t=String(el.dataset.k||'');if(!k)return;setWatch(k);VS.focus=t||VS.focus;paint()};
A.vStopWatch=()=>{setWatch('');VS.focus=null;paint()};
/* ---------------- voice moderation (v1.22.4) ---------------- */
const sidOfKey=k=>{if(!k||isCall(k))return null;const c=S().channel(k);return c?String(c.serverId):null};
/* is this person server muted / deafened in the server of channel k (default: the channel they're in)? */
function smodOf(u,k){u=String(u);if(k===undefined)k=u===meId()?v.channel:(VS.members[u]||{}).ch;const sid=sidOfKey(k),x=sid&&VS.smod[sid]&&VS.smod[sid][u];
  return {m:!!(x&&x.m===true),d:!!(x&&x.d===true),sid}}
Voice.smod=smodOf;
/* a server-muted (or deafened) person is silenced on every page, not only their own */
function audioMute(p){bLevel(p);if(p&&p.audio){const x=smodOf(p.id);p.audio.muted=!!v.deaf||x.m||x.d}}
/* your own page follows it: forced muted / deafened, and back to how you were when it's lifted */
function enforce(noWrite){if(!v.channel||!ONLINE)return;const x=smodOf(meId(),v.channel),st=(x.m?'m':'')+(x.d?'d':'');if(st===VS.smSt)return;const was=VS.smSt;VS.smSt=st;
  if(st&&!VS.forced)VS.forced={mute:!!v.mute,deaf:!!v.deaf};
  if(st){v.mute=true;v.deaf=x.d?true:VS.forced.deaf}else if(VS.forced){v.mute=VS.noMic?true:VS.forced.mute;v.deaf=VS.forced.deaf;VS.forced=null}
  applyMute(noWrite);if(noWrite)return;paint();ICH.refresh(['presence']);
  ICH.toast(x.d?'You were server deafened by a moderator.':x.m?(was==='md'?'You’re no longer server deafened, but you’re still server muted.':'You were server muted by a moderator.'):'You’re no longer server '+(was.indexOf('d')>=0?'deafened':'muted')+'.',st?'err':'ok')}
/* your voice row was removed while you were in the channel: a moderator disconnected you
   (unless your connection just dropped: then Firebase removed it, and it's put back) */
function kicked(){if(!v.channel||!VS.sid||VS.joining||VS.rejoining)return;const mine=VS.members[meId()];
  if(mine&&mine.sid===VS.sid){VS.seenMe=true;return}
  if(mine&&VS.seenMe&&fresh(mine)){VS.seenMe=false;Voice.leave(true).then(()=>{paint();ICH.refresh(['*'])});ICH.toast('You joined voice in another tab or on another device, so you left here.');return}
  if(!VS.seenMe||mine)return;
  const blip=!!VS.lostAt&&(!VS.upAt||VS.upAt<VS.lostAt||Date.now()-VS.upAt<20e3);
  if(blip){if(VS.upAt>VS.lostAt)rejoinRow();return}
  VS.seenMe=false;Voice.leave();ICH.toast('You were disconnected from voice by a moderator.','err')}
async function rejoinRow(){const me=meId();VS.rejoining=true;try{const r=R(),ref=r.FB.ref(r.db,'voice/members/'+me);
    await r.update({['voice/members/'+me]:Object.assign({sid:VS.sid,at:SV,seen:SV,muted:!!v.mute,deaf:!!v.deaf,ch:String(v.channel).slice(0,64),cam:!!v.cam,share:!!v.share},VS.watch?{w:VS.watch}:{})});
    try{r.FB.onDisconnect(ref).remove().catch(()=>{})}catch(_){}}
  catch(_){VS.seenMe=false;Voice.leave();ICH.toast('You were disconnected from voice.','err')}finally{VS.rejoining=false;VS.lostAt=0}}
/* can I do this (mute / deaf / move) to them in that server? the server's own permissions + role order (the rules check too) */
const MODP={mute:'muteMembers',deaf:'deafenMembers',move:'moveMembers'};
function canVMod(sid,u,kind){const me=meId();u=String(u);if(!ONLINE||!sid||u===me)return false;
  /* ICH: staff ranks, the same ladder the rules use (mods over members, admins over mods, owners over admins; never an owner) */
  if(sid==='ich'||(S().server(sid)||{}).official){const tr=ICH.ichRole?ICH.ichRole(u):null;return !!(ICH.ichRole&&ICH.ichRole(me)&&ICH.ichOutranks(me,u)&&tr!=='owner'&&tr!=='super')}
  if(!S().can(sid,me,MODP[kind]))return false;return S().canManageMember(sid,me,u)}
Voice.canMod=canVMod;
async function setSmod(sid,u,k,on){const cur=(VS.smod[sid]||{})[u]||{},n={m:k==='m'?!!on:cur.m===true,d:k==='d'?!!on:cur.d===true};
  const val=(n.m||n.d||sid!=='ich')?{m:n.m,d:n.d,by:+meId(),at:SV}:null;/* outside ICH the entry is never deleted (the rules want the flags set false) */
  try{await R().update({['voice/smod/'+sid+'/'+u]:val});ICH.toast((on?'':'Un-')+(k==='m'?'server muted ':'server deafened ')+S().displayName(u)+'.','ok')}
  catch(e){ICH.toast(/denied/i.test(e&&e.message||'')?'You don’t have permission to do that (publish the v1.22.4 rules if this keeps happening).':'Couldn’t change that.','err')}}
Voice.serverMute=(sid,u,on)=>setSmod(sid,String(u),'m',on);
Voice.serverDeafen=(sid,u,on)=>setSmod(sid,String(u),'d',on);
Voice.disconnect=async(sid,u)=>{u=String(u);if(!canVMod(sid,u,'move'))return ICH.toast('You don’t have permission to disconnect them.','err');
  try{await R().update({['voice/members/'+u]:null});ICH.toast('Disconnected '+S().displayName(u)+' from voice.','ok')}
  catch(e){ICH.toast(/denied/i.test(e&&e.message||'')?'You don’t have permission to disconnect them (publish the v1.22.4 rules if this keeps happening).':'Couldn’t disconnect them.','err')}};
/* the menu items for someone, in server sid: Server Mute / Server Deafen (also when already set, so you can lift it), and
   Disconnect while they're in one of that server's voice channels */
Voice.modItems=function(sid,u){if(!ONLINE||!sid)return [];u=String(u);const m=VS.members[u],ch=fresh(m)?m.ch:null,inSrv=!!ch&&sidOfKey(ch)===String(sid),x=(VS.smod[sid]||{})[u]||{};
  const cm=canVMod(sid,u,'mute'),cd=canVMod(sid,u,'deaf'),cv=canVMod(sid,u,'move'),out=[];
  if(cm&&(inSrv||x.m===true))out.push({label:'Server Mute',icon:'micoff',checked:x.m===true,onClick:()=>Voice.serverMute(sid,u,x.m!==true)});
  if(cd&&(inSrv||x.d===true))out.push({label:'Server Deafen',icon:'deaf',checked:x.d===true,onClick:()=>Voice.serverDeafen(sid,u,x.d!==true)});
  if(cv&&inSrv)out.push({label:'Disconnect',icon:'phone',danger:true,onClick:()=>Voice.disconnect(sid,u)});
  return out.length?[{sep:1}].concat(out):[]};
/* ---------------- asking for the microphone / camera (v1.21.5) ----------------
   Before the browser's own question, a window like Discord's says what's about to be asked and why. If it was blocked
   earlier, it says how to unblock it; if ICH is inside another page that doesn't allow it (a launcher frame), it says so. */
const PERM={microphone:{icon:'mic',name:'microphone',title:'Allow microphone access',why:'so people can hear you when you talk in voice and calls'},
  camera:{icon:'video',name:'camera',title:'Allow camera access',why:'so people in the call can see you'}};
const policyBlocks=f=>{try{const fp=document.permissionsPolicy||document.featurePolicy;return !!(fp&&fp.allowsFeature&&!fp.allowsFeature(f))}catch(_){return false}};
const permOk=k=>{try{localStorage.setItem('ich-perm-'+k,'1')}catch(_){}};
function permModal(o){return new Promise(res=>{let done=false;ICH.modal.open({title:o.title,cls:'sm vperm',
  html:'<div class="vp-ic'+(o.bad?' bad':'')+'">'+icon(o.icon,34)+'</div><p>'+o.text+'</p>'+(o.steps?'<ol class="vp-steps">'+o.steps.map(x=>'<li>'+x+'</li>').join('')+'</ol>':'')+(o.note?'<p class="muted sm">'+o.note+'</p>':''),
  footer:'<button class="btn ghost" data-close>'+esc(o.cancel||'Cancel')+'</button>'+(o.ok?'<button class="btn primary" data-ok autofocus>'+esc(o.ok)+'</button>':''),
  onClose:v=>{if(!done)res(!!v)},mount:(el,close)=>{const b=el.querySelector('[data-ok]');if(b)b.onclick=()=>{done=true;res(true);close(true);o.onOk&&o.onOk()}}})})}
function framedHelp(kind){const P=PERM[kind]||{icon:'screen',name:'screen sharing'},here=/^https?:/.test(location.href)?location.href.split('#')[0]:(ICH.CONFIG&&ICH.CONFIG.SITE_URL)||'';
  return permModal({icon:P.icon,bad:true,title:'Can’t use your '+P.name+' here',text:'ICH is open inside another page (like a launcher) that doesn’t let it use your '+esc(P.name)+'. Open ICH in its own tab to use it.',
    ok:here?'Open in a New Tab':'',onOk:()=>{try{window.open(here,'_blank','noopener')}catch(_){}},cancel:'Close'}).then(()=>false)}
function blockedHelp(kind){const P=PERM[kind];
  return permModal({icon:P.icon,bad:true,title:(kind==='camera'?'Camera':'Microphone')+' blocked',text:'Your browser is blocking ICH from using your '+P.name+'. To fix it:',
    steps:['Click the icon at the left of the web address (a lock or sliders).','Set <b>'+(kind==='camera'?'Camera':'Microphone')+'</b> to <b>Allow</b>.','Press <b>Try Again</b> (or reload the page).'],
    note:'On a school Chromebook, your school may block it. Then only they can turn it on.',ok:'Try Again',cancel:'Close'})}
/* o: other words for the window ({why, note}), e.g. the camera for photos (js/features/camera.js) */
async function ensurePerm(kind,o){const P=Object.assign({},PERM[kind],o);if(policyBlocks(kind))return framedHelp(kind);
  let st='unknown';try{st=(await navigator.permissions.query({name:kind})).state}catch(_){}
  if(st==='granted')return true;
  if(st==='denied')return blockedHelp(kind);
  try{if(st==='unknown'&&localStorage.getItem('ich-perm-'+kind)==='1')return true}catch(_){}
  return permModal({icon:P.icon,title:P.title,text:'ICH needs your '+P.name+' '+P.why+'. Your browser will ask next: choose <b>Allow</b>.',note:P.note||'Calls go straight between devices. Nothing is recorded.',ok:'Continue'})}
Voice.ensurePerm=ensurePerm;Voice.permOk=permOk;Voice.blockedHelp=blockedHelp;
/* ---------------- relay (TURN) for networks that block direct calls ----------------
   voice/relay (set by 3000 in Settings -> Voice & Video): {api} a Metered "TURN credentials" address (free 20 GB a month), or
   {urls, username, credential} for any TURN server. Without one, people on school networks, hotspots or VPNs often can't
   connect to anyone (they sit on "Connecting…"). */
const baseIce=()=>{const c=CFG();return (c.ice||[]).concat(c.turn||[])};
const relayOn=()=>!!(VS.relay&&(VS.relay.api||VS.relay.urls))||!!(CFG().turn||[]).length;
const okServer=x=>x&&x.urls&&[].concat(x.urls).length>0;
/* the relay's servers from the Metered link: one look-up at a time for everyone, at most once a minute */
function apiIce(){if(VS.relayWait)return VS.relayWait;if(VS.ice&&Date.now()-VS.iceAt<60e3)return Promise.resolve(VS.ice);
  const api=VS.relay&&VS.relay.api;if(!api)return Promise.resolve([]);
  return VS.relayWait=(async()=>{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),6000);
    try{const res=await fetch(api,{signal:ctl.signal,cache:'no-store'});if(!res.ok)throw new Error('HTTP '+res.status);const j=await res.json();const l=(Array.isArray(j)?j:(j&&j.iceServers)||[]).filter(okServer);
      if(!l.length)throw new Error('empty');VS.ice=l;VS.iceAt=Date.now();VS.relayErr=null;return l}
    catch(e){VS.relayErr=/HTTP 4/.test(e&&e.message||'')?'The relay link was refused ('+e.message+'). It may be wrong, or its free limit is used up':'Couldn’t reach the relay link from this network';console.warn('[voice] relay',e&&e.message);return VS.ice||[]}finally{clearTimeout(t);VS.relayWait=null}})()}
const savedIce=r=>r&&r.urls?[{urls:String(r.urls).split(/[\s,]+/).filter(Boolean),username:String(r.username||''),credential:String(r.credential||'')}]:[];
async function iceList(force){const base=baseIce();
  /* the relay setting may not be here yet right after the page opens (without it, only direct connections were tried) */
  if(!VS.relay&&ONLINE&&R())try{const x=await Promise.race([R().getT('voice/relay',5000),new Promise(z=>setTimeout(()=>z(null),5000))]);if(x&&typeof x==='object'&&!VS.relay)VS.relay=x}catch(_){}
  const r=VS.relay;if(!r||typeof r!=='object')return base;const saved=savedIce(r);
  if(r.api&&(force||!saved.length)){if(!force&&VS.ice&&Date.now()-VS.iceAt<30*60e3)return base.concat(VS.ice);const l=await apiIce();return base.concat(l.length?l:saved)}
  return base.concat(saved)}
/* 3000's page looks the Metered link up once and saves the servers next to it, so people whose network blocks metered.live
   (but not the relay itself) can use it too. Refreshed every time 3000 opens the site. */
let sharedApi='';
async function relayRow(api){const l=(await apiIce()).filter(x=>x.username&&[].concat(x.urls).some(u=>/^turns?:/.test(u)));if(!l.length)return null;const u=l[0].username,c=l[0].credential;
  const urls=[...new Set(l.filter(x=>x.username===u&&x.credential===c).flatMap(x=>[].concat(x.urls)).filter(y=>/^turns?:/.test(y)))];let out='';for(const y of urls)if((out+' '+y).length<=590)out+=(out?' ':'')+y;
  return out&&String(u).length<=200&&String(c).length<=200?{api,urls:out,username:String(u),credential:String(c),at:Date.now()}:null}
async function shareRelay(){const r=VS.relay;if(!r||!r.api||sharedApi===r.api||meId()!==String(ICH.SUPER_ID||'3000'))return;sharedApi=r.api;
  try{const n=await relayRow(r.api);if(n&&(n.urls!==r.urls||n.username!==r.username||n.credential!==r.credential))await R().update({'voice/relay':n})}catch(e){console.warn('[voice] share relay',e&&e.message)}}
Voice.iceList=iceList;
/* v1.22.4: why the database refused a join, in words (each check the rules make) */
async function whyNoVoice(){const me=meId(),r=R(),g=p=>Promise.race([r.getT(p,5000).catch(()=>undefined),new Promise(z=>setTimeout(()=>z(undefined),5500))]);
  try{const [on,ban,mu,kick]=await Promise.all([g('modSettings/voiceEnabled'),g('banned/'+me),g('muted/'+me),g('voice/kick/'+me)]),t=Date.now()+(+r.skew||0);
    if(on===false)return 'Voice is turned off for the whole site right now.';
    if(ban===true)return 'You can’t join voice while your account is banned.';
    if(mu!=null&&!(typeof mu==='number'&&mu<=t))return 'You can’t join voice while you’re timed out'+(typeof mu==='number'?' (until '+new Date(mu-(+r.skew||0)).toLocaleTimeString([],{timeStyle:'short'})+')':'')+'.';
    if(typeof kick==='number'&&kick>t-120000)return 'A moderator disconnected you. You can rejoin in '+Math.max(1,Math.ceil((kick+120000-t)/60000))+' min.';
    const link=await g('idToUid/'+me);if(link===undefined)return 'Your account’s login link looks broken, so voice refuses it. (Owner: check idToUid/'+me+' in Firebase.)'}catch(_){}
  return 'The database refused the join. If the site owner just updated, they may need to publish the new rules.'}
/* ---------------- joining / leaving ---------------- */
function rndSid(){const a=new Uint8Array(12);crypto.getRandomValues(a);return [...a].map(x=>x.toString(36).padStart(2,'0')).join('').slice(0,20)}
const micErr=e=>{const n=String(e&&e.name||'');return /NotAllowed|Security/.test(n)?'Your microphone is blocked. Allow it with the icon in the address bar. (On a school Chromebook the school may block it.)':/NotFound/.test(n)?'No microphone found.':'Couldn’t start your microphone ('+(n||'error')+').'};
/* join a voice channel (info.kind 'server') or a DM call (info.kind 'dm') */
async function connect(key,info,o){o=o||{};const me=meId();
  if(ICH.Guard&&ICH.Guard.outdated)return false;/* v1.23.1: too old, the update screen is up */
  if(!ONLINE){if(v.channel)await Voice.leave(true);v.channel=key;VS.key=key;VS.info=info;v.joinedAt=Date.now();S().track('voice');paint();ICH.refresh(['*']);if(o.video)startCam();return true}
  if(VS.joining)return false;if(v.channel===key){if(o.video&&!v.cam)startCam();return true}
  if(v.channel)await Voice.leave(true);
  const occ=occupantsOf(key);if(occ.length>=(CFG().max||10)){ICH.toast('This '+(info.kind==='dm'?'call':'voice channel')+' is full ('+(CFG().max||10)+' people).','err');return false}
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||typeof RTCPeerConnection==='undefined'){ICH.toast('This browser can’t do voice calls.','err');return false}
  /* v1.21.6: no microphone at all (or it can't be opened): you still join, muted, and can't unmute (listen only) */
  let noMic=false;try{const ds=await navigator.mediaDevices.enumerateDevices();noMic=Array.isArray(ds)&&ds.length>0&&!ds.some(d=>d.kind==='audioinput')}catch(_){}
  if(!noMic&&!await ensurePerm('microphone'))return false;
  if(VS.joining||v.channel===key)return v.channel===key;
  VS.joining=true;VS.key=key;VS.info=info;paint();ICH.refresh(['presence']);
  const dev=S().pref('voice.inDev','');
  VS.noMic=false;
  if(noMic)VS.stream=null;else try{VS.stream=await navigator.mediaDevices.getUserMedia({audio:Object.assign({echoCancellation:true,noiseSuppression:S().pref('voice.ns',true)!==false,autoGainControl:true},dev?{deviceId:{ideal:dev}}:{}),video:false})}
  catch(e){const n=String(e&&e.name||'');
    if(/NotAllowed|Security/.test(n)){VS.joining=false;VS.key=null;VS.info=null;paint();ICH.refresh(['*']);if(await blockedHelp('microphone'))return connect(key,info,o);return false}
    noMic=true;VS.stream=null}
  if(noMic){VS.noMic=true;VS.muteBefore=!!v.mute;v.mute=true;ICH.toast('No microphone found. You joined muted and can listen, but can’t talk.')}
  else permOk('microphone');
  VS.iceServers=await iceList();
  if(ICH.Guard&&ICH.Guard.outdated){VS.joining=false;stopLocal();VS.key=null;VS.info=null;return false}
  VS.sid=rndSid();v.channel=key;v.joinedAt=Date.now();VS.err=null;VS.done=new Set();VS.hold=[];VS.iceErr={};VS.relaySeen=false;VS.focus=null;VS.seenMe=false;VS.smSt='';VS.forced=null;applyMute(true);enforce(true);/* the row below carries muted / deaf */
  try{const r=R(),FB=r.FB,ref=FB.ref(r.db,'voice/members/'+me);
    /* v1.22.4 fix: an old row of yours (another tab or device, or one left behind when a laptop slept / the internet dropped)
       used to make every join fail. Clear it first. */
    let old=VS.members[me];try{old=await Promise.race([r.getT('voice/members/'+me,6000),new Promise(z=>setTimeout(()=>z(old),6500))])}catch(_){}
    if(old)await r.update({['voice/members/'+me]:null}).catch(e=>console.warn('[voice] couldn’t clear old row',e&&e.message));
    /* v1.22.9: old notes go BEFORE people can see you (this used to come after, and could delete their first notes to you) */
    await r.update({['vsig/'+me]:null}).catch(()=>{});
    await r.update({['voice/members/'+me]:{sid:VS.sid,at:SV,seen:SV,muted:!!v.mute,deaf:!!v.deaf,ch:String(key).slice(0,64),cam:false,share:false}});
    /* only now: Firebase checks "remove it when I disconnect" against the rules when it's set up, and the row has to exist.
       (Set up before the row existed, it was refused, so rows were left behind and blocked the next join.) */
    try{FB.onDisconnect(ref).remove().catch(e=>console.warn('[voice] auto-leave refused',e&&e.message))}catch(_){}
    r.listenRaw('vsig/'+me,inbox);
    clearInterval(VS.beat);VS.beat=setInterval(()=>{if(v.channel)R().update({['voice/members/'+me+'/seen']:SV}).catch(()=>{})},50e3)}
  catch(e){VS.joining=false;stopLocal();v.channel=null;VS.key=null;VS.info=null;const denied=/denied/i.test(e&&e.message||'');console.warn('[voice] join refused',e&&e.message);
    paint();ICH.refresh(['*']);ICH.toast(denied?await whyNoVoice():'Couldn’t join voice ('+String(e&&e.message||'error').slice(0,80)+').','err');return false}
  VS.joining=false;S().track('voice');startMeter();clearInterval(VS.dog);VS.dog=setInterval(watchdog,3000);sync();paint();ICH.refresh(['*']);playTone(true);if(o.video)startCam();return true}
Voice.join=async function(chId,o){
  const c=S().channel(chId),me=S().meId();if(!c)return;
  if(S().isBanned(c.serverId,me))return ICH.toast('You are banned from this server','err');
  if(!S().can(c.serverId,me,'connect'))return ICH.toast('You don’t have permission to connect to this channel','err');
  ICH.go('server/'+c.serverId+'/'+chId);
  return connect(chId,{kind:'server',sid:c.serverId,chId},o)};
/* v1.21.5: start (or join) the call in a DM */
Voice.call=async function(dmId,o){o=o||{};const d=S().dm(dmId);if(!d)return;
  if(d.type==='dm'){const other=S().dmOther(d);if(other&&S().iBlocked(other))return ICH.toast('You can’t call someone you’ve blocked.','err')}
  if(!(ICH.route&&ICH.route.page==='dm'&&ICH.route.a===dmId))ICH.go('dm/'+dmId);
  hideRing(true);return connect(callKey(dmId),{kind:'dm',dmId},o)};
Voice.leave=async function(quiet){const me=meId(),was=v.channel;v.channel=null;VS.watch='';clearTimeout(VS.syncT);VS.syncT=0;VS.seenMe=false;VS.smSt='';if(VS.forced){v.mute=VS.forced.mute;v.deaf=VS.forced.deaf;VS.forced=null}if(VS.noMic){VS.noMic=false;v.mute=!!VS.muteBefore;applyMute(true)}if(isCall(was))VS.left.set(was,now());/* no ring from a call you just left (only from people who join it later) */
  stopCam(true);stopShare(true);v.cam=v.share=false;
  VS.peers.forEach(p=>closePeer(p));VS.peers.clear();bMicOff();stopLocal();clearInterval(VS.beat);clearInterval(VS.dog);stopMeter();
  if(ONLINE&&R()&&was){try{R().unlisten('vsig/'+me)}catch(_){}try{await R().update({['voice/members/'+me]:null,['vsig/'+me]:null})}catch(_){}}
  VS.key=null;VS.info=null;VS.sid=null;VS.focus=null;VS.err=null;
  if(document.fullscreenElement&&document.fullscreenElement.closest&&document.fullscreenElement.closest('.vcall'))document.exitFullscreen().catch(()=>{});
  paint();if(!quiet){playTone(false);ICH.refresh(['*'])}};
function stopLocal(){if(VS.stream){VS.stream.getTracks().forEach(t=>t.stop());VS.stream=null}}
/* what the current call is, for the panel */
Voice.label=function(){const i=VS.info;if(!i)return '';if(i.kind==='dm'){const d=S().dm(i.dmId);return d?S().dmTitle(d):'Call'}
  const c=S().channel(i.chId),s=c&&S().server(c.serverId);return (c?c.name:'')+(s?' / '+s.name:'')};
Voice.info=()=>VS.info;
/* ---------------- camera and screen share ---------------- */
const camTrack=()=>VS.cam&&VS.cam.getVideoTracks()[0]||null,scrTrack=()=>VS.scr&&VS.scr.getVideoTracks()[0]||null,scrAudio=()=>VS.scr&&VS.scr.getAudioTracks()[0]||null;
function canVideo(){const i=VS.info;if(!i)return false;if(i.kind==='dm')return true;const me=S().meId();return S().can(i.sid,me,'video')!==false}
function pubFlags(){if(ONLINE&&v.channel&&R())R().update({['voice/members/'+meId()+'/cam']:!!v.cam,['voice/members/'+meId()+'/share']:!!v.share}).catch(()=>{})}
async function startCam(){if(!v.channel||v.cam)return;if(!canVideo())return ICH.toast('You don’t have permission to use video in this channel.','err');
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return ICH.toast('This browser can’t use a camera.','err');
  if(!await ensurePerm('camera'))return;if(!v.channel||v.cam)return;
  const dev=S().pref('voice.camDev','');
  try{VS.cam=await navigator.mediaDevices.getUserMedia({video:Object.assign({width:{ideal:640},height:{ideal:360},frameRate:{ideal:24,max:30}},dev?{deviceId:{ideal:dev}}:{}),audio:false})}
  catch(e){const n=String(e&&e.name||'');if(/NotAllowed|Security/.test(n)){if(await blockedHelp('camera'))return startCam();return}return ICH.toast(/NotFound|Overconstrained/.test(n)?'No camera found.':/NotReadable/.test(n)?'Your camera is being used by another app.':'Couldn’t start your camera ('+(n||'error')+').','err')}
  permOk('camera');if(!v.channel){VS.cam.getTracks().forEach(t=>t.stop());VS.cam=null;return}
  const t=camTrack();if(t)t.onended=()=>stopCam();
  v.cam=true;media(meId()+':cam').srcObject=VS.cam;VS.peers.forEach(feed);pubFlags();paint();ICH.refresh(['presence'])}
function stopCam(silent){if(VS.cam){VS.cam.getTracks().forEach(t=>t.stop());VS.cam=null}const was=v.cam;v.cam=false;dropMedia(meId()+':cam');
  if(silent)return;VS.peers.forEach(feed);if(was)pubFlags();paint();ICH.refresh(['presence'])}
/* ---------------- stream quality (v1.22.3) ---------------- */
const RES={'720':{w:1280,h:720,bps:2.5e6,label:'720p'},'1080':{w:1920,h:1080,bps:4.5e6,label:'1080p',hd:true},source:{w:2560,h:1440,bps:7e6,label:'Source',hd:true}};
const FPS={15:{k:.6,label:'15 FPS'},30:{k:1,label:'30 FPS'},60:{k:1.5,label:'60 FPS',hd:true}};
const hdOk=()=>{const me=meId();if(me===String(ICH.SUPER_ID||'3000'))return true;try{return !!ICH.Entitlements.has(me,'hdStreaming')}catch(_){return false}};
/* what this person's stream runs at: their pick, brought down to 720p / 30 FPS without Nitro */
function shareQ(){const hd=hdOk();let r=String(S().pref('voice.shareRes',hd?'1080':'720')),f=+S().pref('voice.shareFps',hd?60:30);
  if(!RES[r]||(RES[r].hd&&!hd))r='720';if(!FPS[f]||(FPS[f].hd&&!hd))f=30;
  /* many people at once: each one gets their own copy of the stream, so the bitrate is shared out */
  const n=Math.max(1,isBig()?watchers('scr'):VS.peers.size),bps=Math.round(RES[r].bps*FPS[f].k*(n>3?3/n:1));return {r,f,w:RES[r].w,h:RES[r].h,bps,hd}}
Voice.shareQ=shareQ;
function shareVideo(q){return {width:{max:q.w},height:{max:q.h},frameRate:{ideal:q.f,max:q.f}}}
/* 60 FPS is for games and video (keep it smooth); otherwise keep text sharp */
function hintFor(t,q){if(t)try{t.contentHint=q.f>=60?'motion':'detail'}catch(_){}}
async function requality(){const q=shareQ(),t=scrTrack();if(!t)return;hintFor(t,q);try{await t.applyConstraints(shareVideo(q))}catch(_){}VS.peers.forEach(p=>{const tx=vtx(p)[1];if(tx&&tx.sender)tuneSender(tx.sender,q.bps,q)});paint()}
function setQ(k,val){const o=(k==='res'?RES:FPS)[val];if(!o)return;if(o.hd&&!hdOk())return nitroUp(o.label);S().setPref(k==='res'?'voice.shareRes':'voice.shareFps',k==='res'?String(val):+val);if(v.share)requality();else ICH.toast('Your next stream: '+shareLabel(shareQ())+'.')}
const shareLabel=q=>RES[q.r].label+' '+q.f+' FPS';
function nitroUp(what){ICH.modal.open({title:'Stream in HD with Nitro',cls:'sm',html:'<p>'+esc(what)+' streaming is a Nitro perk. With Nitro your screen share can go up to 1080p or Source quality and 60 FPS.</p><p class="muted sm">Everyone can stream at 720p and up to 30 FPS.</p>',
  footer:'<button class="btn ghost" data-close>Not Now</button><button class="btn primary" data-ok>'+icon('nitro',16)+' Get Nitro</button>',mount:(el,close)=>{const b=el.querySelector('[data-ok]');if(b)b.onclick=()=>{close(true);ICH.go('nitro')}}})}
A.vShareMenu=el=>{const q=shareQ(),hd=q.hd,lock=o=>o.hd&&!hd;
  const item=(k,val,o)=>({labelHtml:esc(o.label)+(o.hd?' <span class="vq-nitro" data-tip="Nitro">'+icon('nitro',12)+'</span>':''),checked:String(k==='res'?q.r:q.f)===String(val),desc:lock(o)?'Nitro':undefined,onClick:()=>setQ(k,val)});
  ICH.menu.openFor(el,[{header:'Stream Quality'}].concat(['720','1080','source'].map(r=>item('res',r,RES[r])),[{sep:1},{header:'Frame Rate'}],[15,30,60].map(f=>item('fps',f,FPS[f])),
    hd?[]:[{sep:1},{label:'Get Nitro for 1080p / 60 FPS',icon:'nitro',onClick:()=>ICH.go('nitro')}]),{up:true})};
async function startShare(){if(!v.channel||v.share)return;if(!canVideo())return ICH.toast('You don’t have permission to share your screen in this channel.','err');
  if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia)return ICH.toast('This browser can’t share the screen (phones and some Chromebooks can’t).','err');
  if(policyBlocks('display-capture'))return framedHelp('screen');
  const q=shareQ(),opts={video:shareVideo(q),audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},systemAudio:'include',selfBrowserSurface:'exclude'};
  /* v1.23.2 echo: "Share system audio" on an entire screen records everything the computer plays, the call included, so everyone
     heard themselves come back. Browsers that can leave this page's own sound out (restrictOwnAudio) are told to. The others aren't
     offered system sound (a tab's sound still works), and if it comes anyway while others are in the call, it isn't sent. */
  let ownOut=false;try{ownOut=!!navigator.mediaDevices.getSupportedConstraints().restrictOwnAudio}catch(_){}
  if(ownOut)opts.audio.restrictOwnAudio=true;else opts.systemAudio='exclude';
  try{try{VS.scr=await navigator.mediaDevices.getDisplayMedia(opts)}catch(e){if(e&&e.name==='TypeError'){delete opts.systemAudio;delete opts.selfBrowserSurface;VS.scr=await navigator.mediaDevices.getDisplayMedia(opts)}else throw e}}
  catch(e){if(/NotAllowed|Abort/.test(String(e&&e.name||'')))return;return ICH.toast('Couldn’t share your screen.','err')}
  if(!v.channel){VS.scr.getTracks().forEach(t=>t.stop());VS.scr=null;return}
  const t=scrTrack();if(t){hintFor(t,q);t.onended=()=>stopShare()}
  let cut=false;{const s0=scrAudio();if(s0){let surf='',own;try{surf=t&&t.getSettings().displaySurface||''}catch(_){}try{own=s0.getSettings().restrictOwnAudio}catch(_){}
    if(surf==='monitor'&&(!ownOut||own===false)&&occupantsOf(v.channel).length>1){cut=true;VS.scr.removeTrack(s0);s0.stop();ICH.toast('Sharing without sound: this browser can’t keep the call out of your screen’s sound, so everyone would hear an echo. Share a tab instead for sound, or update your browser.')}}}
  const sa=scrAudio();if(sa){try{sa.contentHint='music'}catch(_){}}
  else if(!cut&&!VS.saHint&&/Chrome|Edg/.test(navigator.userAgent||'')){VS.saHint=true;ICH.toast('Sharing without sound. For sound, share a tab (turn on “Share tab audio”) or your entire screen (turn on “Share system audio”).')}
  v.share=true;media(meId()+':scr').srcObject=VS.scr;VS.focus=meId()+':scr';VS.peers.forEach(feed);pubFlags();paint();ICH.refresh(['presence'])}
function stopShare(silent){if(VS.scr){VS.scr.getTracks().forEach(t=>t.stop());VS.scr=null}const was=v.share;v.share=false;dropMedia(meId()+':scr');if(VS.focus===meId()+':scr')VS.focus=null;
  if(silent)return;VS.peers.forEach(feed);if(was)pubFlags();paint();ICH.refresh(['presence'])}
Voice.startCam=startCam;Voice.stopCam=stopCam;Voice.startShare=startShare;Voice.stopShare=stopShare;
/* ---------------- peers ---------------- */
const iceServers=()=>VS.iceServers||baseIce();
function sync(){if(!ONLINE||!v.channel||!VS.sid)return;const me=meId();
  const want=new Map();Object.entries(VS.members).forEach(([id,m])=>{if(String(id)!==me&&fresh(m)&&m.ch===v.channel&&m.sid)want.set(String(id),m)});
  /* gone (or rejoined with a new session) */
  VS.peers.forEach((p,id)=>{const m=want.get(id);if(!m||m.sid!==p.rsid){closePeer(p);VS.peers.delete(id)}});
  /* v1.22.5: at most 8 new connections at a time (a full channel is 98 of them); the rest follow a moment later */
  let made=0,more=false;
  want.forEach((m,id)=>{if(!VS.peers.has(id)){if(made>=8){more=true;return}made++;const p=makePeer(id,m.sid);VS.peers.set(id,p);if(VS.sid<m.sid)offer(p)}const p=VS.peers.get(id);audioMute(p);saLevel(p);feed(p)});
  if(VS.hold.length){const h=VS.hold;VS.hold=[];h.forEach(x=>{if(Date.now()-x.t<20e3)take(x.from,x.m,x.t)})}
  if(more&&!VS.syncT)VS.syncT=setTimeout(()=>{VS.syncT=0;sync()},600);
  /* the stream I'm watching ended (or they left): stop watching */
  if(VS.watch){const [wu,wk]=VS.watch.split(':'),wm=wu===me?null:VS.members[wu];if(!wm||wm.ch!==v.channel||!(wk==='scr'?wm.share:wm.cam))setWatch('')}}
/* the two video lines of a connection: [camera, screen] (in the order they were made, the same on both sides) */
const vtx=p=>p.pc.getTransceivers().filter(t=>t.receiver&&t.receiver.track&&t.receiver.track.kind==='video'&&!t.stopped);
function codecs(t){try{if(!t.setCodecPreferences||!RTCRtpReceiver.getCapabilities)return;let seen264=false;
  const l=RTCRtpReceiver.getCapabilities('video').codecs.filter(c=>{const m=String(c.mimeType).toLowerCase();if(m==='video/h264'){if(seen264)return false;seen264=true;return true}return /vp8|rtx|red|ulpfec/.test(m)});
  if(l.some(c=>/vp8/i.test(c.mimeType)))t.setCodecPreferences(l)}catch(_){}}
/* send what you have on (camera / screen) on a connection, or nothing */
/* v1.22.2: the audio lines in the order of the connection notes: [microphone, screen sound]. A line with no place in the
   notes yet goes last, in the order it was made. */
function atx(p){const sdp=String((p.pc.remoteDescription||p.pc.localDescription||{}).sdp||''),mids=[];sdp.replace(/^a=mid:(\S+)/gm,(_,m)=>{mids.push(m);return ''});const all=p.pc.getTransceivers();
  return all.filter(t=>t.receiver&&t.receiver.track&&t.receiver.track.kind==='audio'&&!t.stopped).map(t=>{const i=t.mid!=null?mids.indexOf(String(t.mid)):-1;return {t,o:i>=0?i:1000+all.indexOf(t)}}).sort((a,b)=>a.o-b.o).map(x=>x.t)}
function tuneSender(sd,bps,q){try{const pr=sd.getParameters();if(!pr.encodings||!pr.encodings.length)pr.encodings=[{}];pr.encodings[0].maxBitrate=bps;
    if(q){pr.encodings[0].maxFramerate=q.f;pr.encodings[0].scaleResolutionDownBy=1;pr.degradationPreference=q.f>=60?'maintain-framerate':'maintain-resolution'}
    sd.setParameters(pr).catch(()=>{if(q){delete pr.degradationPreference;sd.setParameters(pr).catch(()=>{})}})}catch(_){}}
function feed(p){const tx=vtx(p),ax=atx(p),q=v.share?shareQ():null,cam=sendTo(p,'cam'),scr=sendTo(p,'scr'),pair=[[tx[0],cam?camTrack():null,500e3],[tx[1],scr?scrTrack():null,q?q.bps:2.5e6,q],[ax[1],scr?scrAudio():null,128e3]];
  pair.forEach(([t,track,bps,q])=>{if(!t||!t.sender)return;if(t.sender.track===track)return;t.sender.replaceTrack(track).then(()=>{if(track)tuneSender(t.sender,bps,q)}).catch(()=>{})})}
function makePeer(id,rsid){const p={id,rsid,pc:null,audio:null,state:'connecting',an:null,q:Promise.resolve(),out:[],pend:[],tr:false};wire(p);return p}
const rid=()=>rndSid().slice(0,8);
/* a (new) connection for this person. p.g = this connection's id, p.rg = theirs */
function wire(p){const id=p.id;if(p.pc){const o=p.pc;o.ontrack=o.onicecandidate=o.onicecandidateerror=o.onconnectionstatechange=null;try{o.close()}catch(_){}p.saTrack=p.saRx=null;p.an=null}
  const pc=p.pc=new RTCPeerConnection({iceServers:iceServers(),bundlePolicy:'max-bundle'});p.g=rid();p.rg=null;p.oid=null;p.out=[];p.noted=false;clearTimeout(p.outT);p.outT=0;
  if(VS.stream)VS.stream.getTracks().forEach(t=>pc.addTrack(t,VS.stream));else try{pc.addTransceiver('audio',{direction:'recvonly'})}catch(_){}/* v1.21.6: no mic: still hear everyone */
  pc.onicecandidate=e=>{const c=e.candidate;if(!c||!c.candidate)return;if(/ typ relay /.test(c.candidate))VS.relaySeen=true;if(/tcptype active/.test(c.candidate))return;
    p.out.push({c:c.candidate,m:c.sdpMid,i:c.sdpMLineIndex,u:c.usernameFragment||(/ ufrag (\S+)/.exec(c.candidate)||[])[1]||''});flush(p)};
  pc.onicecandidateerror=e=>{if(/^turns?:/.test(e.url||''))VS.iceErr[e.url]={code:e.errorCode,text:String(e.errorText||'').slice(0,80)}};
  pc.ontrack=e=>{
    if(e.track.kind==='video'){const i=vtx(p).indexOf(e.transceiver),k=id+':'+(i===1?'scr':'cam'),el=media(k);el.srcObject=new MediaStream([e.track]);el.play().catch(()=>{});
      e.track.onunmute=()=>{el.play().catch(()=>{});paint()};return}
    const ai=atx(p).indexOf(e.transceiver);
    if(ai===1){/* v1.22.2: a shared screen's sound */
      if(!p.sa){p.sa=document.createElement('audio');p.sa.autoplay=true;p.sa.playsInline=true;box().appendChild(p.sa)}
      p.sa.srcObject=new MediaStream([e.track]);p.saTrack=e.track;p.saRx=e.transceiver.receiver;saLevel(p);const pl=p.sa.play();if(pl&&pl.catch)pl.catch(()=>needClick());
      e.track.onmute=e.track.onunmute=()=>{if(!e.track.muted)p.sa.play().catch(()=>{});paint()};return}
    if(ai>1)return;
    const st=new MediaStream([e.track]);if(!p.audio){p.audio=document.createElement('audio');p.audio.autoplay=true;p.audio.playsInline=true;box().appendChild(p.audio)}
    p.audio.srcObject=st;audioMute(p);p.audio.volume=Math.max(0,Math.min(1,(+S().pref('voice.out',80)||80)/100));const pl=p.audio.play();if(pl&&pl.catch)pl.catch(()=>needClick());p.an=analyser(st)};
  pc.onconnectionstatechange=()=>{if(p.pc!==pc)return;p.state=pc.connectionState;if(pc.connectionState==='connected'){p.tries=0;p.badAt=0;p.gaveUp=false;p.was=true;backup(p);if(![...VS.peers.values()].some(x=>x.gaveUp))VS.err=null}soft()};
  return p}
function closePeer(p){p.dead=true;bStop(p);clearTimeout(p.outT);try{p.pc.close()}catch(_){}if(p.audio){p.audio.srcObject=null;p.audio.remove()}if(p.sa){p.sa.srcObject=null;p.sa.remove()}dropMedia(p.id+':cam');dropMedia(p.id+':scr')}
let boxEl=null;const box=()=>{if(!boxEl||!boxEl.isConnected){boxEl=document.createElement('div');boxEl.id='voiceAudio';boxEl.hidden=true;document.body.appendChild(boxEl)}return boxEl};
/* v1.22.9: a note goes out as soon as there's something useful in it (a public or relay address), or after a short wait; the
   addresses found later follow by themselves (flush). An older page can't read those, so it still gets a longer wait. */
function gathered(p){const pc=p.pc;return new Promise(res=>{let done=false,t=0,iv=0;const end=()=>{if(!done){done=true;clearTimeout(t);clearInterval(iv);res()}};const chk=()=>{const sdp=String((pc.localDescription||{}).sdp||'');if(pc.iceGatheringState==='complete'||pc.signalingState==='closed'||(p.tr&&/ typ (relay|srflx) /.test(sdp)))end()};
  t=setTimeout(end,p.tr?400:Math.min(8000,1200+(p.tries||0)*2500));iv=setInterval(chk,100);chk()})}
function flush(p){if(!p.noted||p.outT||p.dead)return;p.outT=setTimeout(()=>{p.outT=0;if(p.dead||!p.out.length||!v.channel)return;const l=p.out.splice(0,40);raw(p.id,'a',JSON.stringify({c:l,g:p.g}));if(p.out.length)flush(p)},200)}
/* an address of theirs: used once the offer / answer it belongs to is in, kept until then */
function addCands(p){const d=p.pc.remoteDescription;if(!d||!p.pend.length)return;const keep=[];p.pend.forEach(c=>{if(c.g!==p.rg||(c.u&&d.sdp.indexOf('a=ice-ufrag:'+c.u)<0)){if(Date.now()-c.t<30e3)keep.push(c);return}
    p.pc.addIceCandidate({candidate:c.c,sdpMid:c.m,sdpMLineIndex:c.i,usernameFragment:c.u||undefined}).catch(()=>{})});p.pend=keep.slice(-120)}
/* v1.21.5: the note is trimmed so it always fits the rules (30,000): useless "tcptype active" addresses go first, then
   IPv6 local ones, then all TCP ones, then local addresses (a PC with VPN / Hyper-V / WSL adapters lists dozens).
   Before, a note over 12,000 was cut off mid-way, couldn't be read, and that person stayed on "Connecting…" for good. */
function slim(d){let sdp=String(d&&d.sdp||'');const size=()=>JSON.stringify({type:d.type,sdp}).length;
  const drop=fn=>{sdp=sdp.split('\r\n').filter(l=>{if(l.indexOf('a=candidate:')!==0)return true;const f=l.split(' ');return !fn(f)}).join('\r\n')};
  drop(f=>/tcp/i.test(f[2])&&f.join(' ').indexOf('tcptype active')>=0);
  if(size()>29000)drop(f=>f[7]==='host'&&f[4].indexOf(':')>=0);
  if(size()>29000)drop(f=>/tcp/i.test(f[2]));
  if(size()>29000)drop(f=>f[7]==='host');
  return {type:d.type,sdp}}
async function raw(to,t,s){try{await R().update({['vsig/'+to+'/'+S().meId()+'/'+R().pushId()]:{t,d:s,s:VS.sid}})}catch(e){console.warn('[voice] signal',e&&e.message)}}
/* sa: this build can carry a screen's sound; tr: it reads addresses sent later; g / n / re: see the top */
function send(p,t,x){const d=slim(p.pc.localDescription);p.out=[];p.noted=true;const s=JSON.stringify(Object.assign(d,Object.assign({sa:1,tr:1,g:p.g},canBackup()?{fa:1}:{}),x));if(s.length>30000)console.warn('[voice] connection note too long',s.length);return raw(p.id,t,s)}
/* everything about one person happens in order; different people don't wait for each other */
function inTurn(p,fn){const q=p.q.then(()=>{if(!p.dead&&v.channel)return fn()}).catch(e=>console.warn('[voice]',e&&e.message||e));p.q=q;return q}
function offer(p,restart,anew){if(p.offering)return p.q;p.offering=true;return inTurn(p,async()=>{
    if(anew&&p.pc.connectionState!=='connected')wire(p);const pc=p.pc;if(pc.signalingState==='have-remote-offer')return;
    if(vtx(p).length<2)for(let i=vtx(p).length;i<2;i++)codecs(pc.addTransceiver('video',{direction:'sendrecv'}));
    if(p.saOk&&atx(p).length<2)try{pc.addTransceiver('audio',{direction:'sendrecv'})}catch(_){}/* v1.22.2: the screen's sound, only once they're on 1.22.2+ too */
    feed(p);p.noted=false;const n=p.oid=rid(),o=await pc.createOffer(restart&&!anew?{iceRestart:true}:{});await pc.setLocalDescription(o);await gathered(p);if(p.dead||p.pc!==pc||p.oid!==n)return;send(p,'o',{n})}).finally(()=>{p.offering=false})}
/* one connection note from someone */
async function note(p,t,d){
  if(d.sa)p.saOk=true;if(d.tr)p.tr=true;if(d.fa)p.fa=true;
  if(Array.isArray(d.c)){d.c.slice(0,60).forEach(c=>{if(c&&typeof c.c==='string')p.pend.push({c:c.c,m:c.m,i:c.i,u:String(c.u||''),g:d.g||null,t:Date.now()})});addCands(p);return}
  const desc={type:d.type,sdp:d.sdp},g=d.g||null;
  if(t==='o'){
    /* both sides offered at once: the "polite" one (bigger session id) gives way, the other ignores the clash */
    const polite=VS.sid>p.rsid,clash=p.pc.signalingState!=='stable';if(clash&&!polite)return;
    /* they started over with a new connection, or neither of us got anywhere yet: a clean one here too */
    if((p.rg&&g!==p.rg)||(clash&&!p.pc.currentRemoteDescription))wire(p);
    else if(clash)try{await p.pc.setLocalDescription({type:'rollback'})}catch(_){}
    const pc=p.pc;p.oid=null;p.noted=false;await pc.setRemoteDescription(desc);p.rg=g;addCands(p);
    vtx(p).concat(atx(p).slice(1,2)).forEach(t=>{try{if(t.direction!=='sendrecv')t.direction='sendrecv'}catch(_){}});feed(p);
    const a=await pc.createAnswer();await pc.setLocalDescription(a);if(p.pc.connectionState!=='connected'&&p.badAt)p.badAt=Date.now();await gathered(p);if(p.dead||p.pc!==pc)return;await send(p,'a',{re:d.n||null})}
  else if(t==='a'){if(p.pc.signalingState!=='have-local-offer'||(d.re&&d.re!==p.oid))return;
    if(p.rg&&g!==p.rg){setTimeout(()=>offer(p,true,true),0);return}
    await p.pc.setRemoteDescription(desc);p.rg=g;p.oid=null;addCands(p);feed(p);
    if(p.saOk&&atx(p).length<2)setTimeout(()=>{if(!p.dead)offer(p)},50)/* add the screen-sound line now we know they can take it */}}
function take(from,m,at){const mm=VS.members[from];let p=VS.peers.get(from);
  if(!p&&fresh(mm)&&mm.ch===v.channel&&mm.sid===m.s){p=makePeer(from,m.s);VS.peers.set(from,p)}
  /* their note got here before their row did: keep it until sync() sees them */
  if(!p||p.rsid!==m.s){if(VS.hold.length<200)VS.hold.push({from,m,t:at||Date.now()});return}
  let d=null;try{d=JSON.parse(m.d)}catch(_){}if(!d||typeof d!=='object'){console.warn('[voice] damaged note from',from);p.badAt=1;return}
  if(Array.isArray(d.au))return bPlay(p,d,m.d.length+160);
  if(d.want){p.fa=true;const first=!(p.wantAt>Date.now()-25e3);p.wantAt=Date.now();if(p.pc.connectionState!=='connected'){backup(p);bMic();if(first)soft()}return}
  inTurn(p,()=>note(p,m.t,d))}
function inbox(val){if(!val||typeof val!=='object'||!v.channel)return;const me=S().meId(),del={};
  for(const [from,msgs] of Object.entries(val)){if(!msgs||typeof msgs!=='object')continue;
    for(const k of Object.keys(msgs).sort()){const m=msgs[k];if(VS.done.has(k))continue;del['vsig/'+me+'/'+from+'/'+k]=null;VS.done.add(k);if(VS.done.size>4000){let n=2000;for(const x of VS.done){if(!n--)break;VS.done.delete(x)}}if(m&&typeof m==='object')take(String(from),m)}}
  if(Object.keys(del).length)R().update(del).catch(()=>{})}
/* v1.21.5: anyone not connected after ~10 s is tried again (fresh relay details, new addresses), by EITHER side.
   v1.22.9: it waits longer each time (a slow relay needs time) and never stops; after 4 tries it also says what's wrong. Before, only one side could retry and only after "failed", so a lost or damaged note meant "Connecting…" forever. */
function watchdog(){if(!v.channel)return;const t=Date.now();VS.peers.forEach((p,id)=>{backup(p);const st=p.pc.connectionState;if(st==='connected'){p.tries=0;p.badAt=0;return}
  if(!p.badAt){p.badAt=t;return}
  /* the side that made the first offer goes first, so both don't start over at the same moment */
  const n=p.tries||0,wait=(st==='failed'?1500:st==='disconnected'?5000:12000+Math.min(n,4)*4000)+(st==='failed'?Math.min(n,6)*2500:0)+(VS.sid>p.rsid?4000:0);if(t-p.badAt<wait)return;
  if(n>=4&&!p.gaveUp&&!onBackup(p)){p.gaveUp=true;VS.err='Couldn’t connect to '+S().displayName(id)+' yet, still trying. '+(relayOn()?relayWhy()||'Their network may be blocking calls.':'Their network or yours blocks direct calls (school Wi-Fi, hotspots and VPNs often do). A relay fixes this: '+(meId()===String(ICH.SUPER_ID||'3000')?'set one up in Settings → Voice & Video.':'ask the site owner to set one up.'))}
  p.tries=n+1;p.badAt=t;p.state='retry';soft();
  (async()=>{const list=await iceList(p.tries>=2);if(p.dead||p.pc.connectionState==='connected')return;VS.iceServers=list;try{p.pc.setConfiguration(Object.assign({},p.pc.getConfiguration(),{iceServers:list}))}catch(_){}offer(p,true,p.tr&&p.tries>=2)})()})}
/* ---------------- backup voice through the database (v1.23.0) ---------------- */
const B={ctx:null,enc:null,node:null,src:null,buf:[],loud:0,seq:0,day:'',bytes:0};
const canBackup=()=>CFG().backup!==false&&typeof AudioDecoder==='function'&&typeof AudioEncoder==='function'&&typeof AudioData==='function';
const bCtx=()=>{if(!B.ctx)B.ctx=new (window.AudioContext||window.webkitAudioContext)({sampleRate:48000});if(B.ctx.state==='suspended'){B.ctx.resume().catch(()=>{});setTimeout(()=>{if(B.ctx&&B.ctx.state==='suspended')needClick()},800)}return B.ctx};
const today=()=>new Date().toISOString().slice(0,10);
function bCount(n){const d=today();if(B.day!==d){B.day=d;B.bytes=0;try{const x=JSON.parse(localStorage.getItem('ich-voice-backup')||'{}');if(x.d===d)B.bytes=+x.n||0}catch(_){}}
  if(n){const was=Math.floor(B.bytes/1e6);B.bytes+=n;if(Math.floor(B.bytes/1e6)!==was)try{localStorage.setItem('ich-voice-backup',JSON.stringify({d,n:B.bytes}))}catch(_){}}return B.bytes}
const bFull=()=>bCount(0)>(+CFG().backupMB||150)*1e6;
/* is this person reached through the backup right now? (they asked for my voice in the last 25 s, and I asked for theirs) */
const onBackup=p=>!!p&&!p.dead&&p.pc.connectionState!=='connected'&&(p.wantAt||0)>Date.now()-25e3&&(p.askedAt||0)>Date.now()-25e3;
const reached=p=>p.state==='connected'||onBackup(p);
Voice.onBackup=u=>onBackup(VS.peers.get(String(u)));
/* called every 3 s for each person: ask for their voice while there's no direct connection */
function backup(p){if(p.pc.connectionState==='connected'){p.stuckAt=0;p.askedAt=0;p.wantAt=0;bStop(p);return}
  const t=Date.now();if(!p.stuckAt)p.stuckAt=t;if(!p.fa||!canBackup()||bFull())return;
  if(t-p.stuckAt<(p.was?4000:9000)&&!((p.wantAt||0)>t-25e3))return;
  if(t-(p.askedAt||0)>=9000){p.askedAt=t;raw(p.id,'a',JSON.stringify({want:1,g:p.g}));bMic();soft()}}
/* my voice: only while someone needs it */
const bTargets=()=>[...VS.peers.values()].filter(onBackup);
function bMic(){if(B.enc||!VS.stream||!canBackup())return;try{const c=bCtx(),src=c.createMediaStreamSource(VS.stream),node=c.createScriptProcessor(2048,1,1),mute=c.createGain();mute.gain.value=0;
    const enc=new AudioEncoder({output:ch=>{const u=new Uint8Array(ch.byteLength);ch.copyTo(u);let x='';u.forEach(z=>{x+=String.fromCharCode(z)});B.buf.push(btoa(x));if(B.buf.length>=4)bSend()},error:e=>{console.warn('[voice] backup encoder',e&&e.message);bMicOff()}});
    const conf={codec:'opus',sampleRate:48000,numberOfChannels:1,bitrate:20000};try{enc.configure(Object.assign({opus:{frameDuration:60000}},conf))}catch(_){enc.configure(conf)}
    let ts=0;node.onaudioprocess=e=>{if(B.enc!==enc)return;const d=e.inputBuffer.getChannelData(0);let m=0;for(let i=0;i<d.length;i+=8)m=Math.max(m,Math.abs(d[i]));const t=Date.now();if(m>.012)B.loud=t;
      if(t-B.loud>700||v.mute||v.deaf){if(B.buf.length)bSend();return}
      if(!bTargets().length)return;const a=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:d.length,numberOfChannels:1,timestamp:ts,data:new Float32Array(d)});ts+=Math.round(d.length/48000*1e6);enc.encode(a);a.close()};
    src.connect(node);node.connect(mute);mute.connect(c.destination);B.enc=enc;B.node=node;B.src=src;B.buf=[]}catch(e){console.warn('[voice] backup mic',e&&e.message);bMicOff()}}
function bMicOff(){try{if(B.node){B.node.onaudioprocess=null;B.node.disconnect()}if(B.src)B.src.disconnect();if(B.enc&&B.enc.state!=='closed')B.enc.close()}catch(_){}B.enc=B.node=B.src=null;B.buf=[]}
function bSend(){const au=B.buf;B.buf=[];const to=bTargets();if(!au.length||!to.length||!v.channel)return;const me=meId(),d=JSON.stringify({au,q:++B.seq}),up={};
  to.forEach(p=>{up['vsig/'+p.id+'/'+me+'/'+R().pushId()]={t:'a',d,s:VS.sid}});R().update(up).catch(e=>{console.warn('[voice] backup',e&&e.message)})}
/* their voice: decoded and played ~0.4 s behind, so uneven delivery doesn't make gaps */
function bLevel(p){if(p&&p.bg){const x=smodOf(p.id);p.bg.gain.value=v.deaf||x.m||x.d?0:outVol()}}
function bPlay(p,d,size){bCount(size);if(p.pc.connectionState==='connected'||bFull())return;try{const c=bCtx();
    if(!p.bg){p.bg=c.createGain();p.bg.connect(c.destination);const an=c.createAnalyser();an.fftSize=256;p.ban={an,buf:new Uint8Array(256)};bLevel(p);p.next=0;p.bts=0}
    if(!p.dec||p.dec.state==='closed'){p.dec=new AudioDecoder({output:a=>{try{const b=c.createBuffer(1,a.numberOfFrames,a.sampleRate);a.copyTo(b.getChannelData(0),{planeIndex:0,format:'f32-planar'});const s=c.createBufferSource();s.buffer=b;s.connect(p.bg);s.connect(p.ban.an);
          const n=c.currentTime;if(p.next<n+.02)p.next=n+.35;else if(p.next>n+2.5)return;s.start(p.next);p.next+=b.duration;p.heard=(p.heard||0)+1}catch(e){console.warn('[voice] backup play',e&&e.message)}finally{a.close()}},error:e=>console.warn('[voice] backup decoder',e&&e.message)});
      p.dec.configure({codec:'opus',sampleRate:48000,numberOfChannels:1})}
    d.au.slice(0,40).forEach(x=>{const y=atob(String(x)),u=new Uint8Array(y.length);for(let i=0;i<y.length;i++)u[i]=y.charCodeAt(i);p.dec.decode(new EncodedAudioChunk({type:'key',timestamp:p.bts,data:u}));p.bts+=60000})}catch(e){console.warn('[voice] backup in',e&&e.message)}}
function bStop(p){if(p.dec){try{if(p.dec.state!=='closed')p.dec.close()}catch(_){}p.dec=null}if(p.bg){try{p.bg.disconnect()}catch(_){}p.bg=null;p.ban=null}if(B.enc&&!bTargets().length)bMicOff()}
Voice._backup=B;
/* why the relay isn't helping, in words (the relay's own answers) */
function relayWhy(){if(VS.relaySeen)return '';const l=Object.values(VS.iceErr),c=k=>l.some(x=>k.includes(x.code));
  if(c([401,403,441]))return 'The relay refused its password. The site owner needs to save it again in Settings → Voice & Video.';
  if(c([486,508])||l.some(x=>/quota|limit/i.test(x.text)))return 'The relay is full or its free limit is used up. The site owner needs to check it.';
  if(VS.relayErr)return VS.relayErr+'.';return l.length?'Your network can’t reach the relay.':''}
Voice.relayWhy=relayWhy;
A.vRetry=()=>{VS.err=null;VS.peers.forEach(p=>{p.tries=0;p.gaveUp=false;p.badAt=1});VS.iceErr={};watchdog();paint()};
/* connection details (click "Voice Connected"): how each person is connected, and what your network allows */
A.vDetails=async()=>{const rows=[],mine=new Set();
  for(const [id,p] of VS.peers){let via='',rtt=null;try{const st=await p.pc.getStats();let sel=null;st.forEach(r=>{if(r.type==='transport'&&r.selectedCandidatePairId)sel=st.get(r.selectedCandidatePairId)});
      if(!sel)st.forEach(r=>{if(r.type==='candidate-pair'&&r.nominated&&r.state==='succeeded')sel=r});if(sel){const l=st.get(sel.localCandidateId),rm=st.get(sel.remoteCandidateId);via=(l&&l.candidateType==='relay')||(rm&&rm.candidateType==='relay')?'relay':'direct';rtt=sel.currentRoundTripTime}}catch(_){}
    String(p.pc.localDescription&&p.pc.localDescription.sdp||'').split('\n').forEach(l=>{if(l.indexOf('a=candidate:')===0)mine.add(l.split(' ')[7])});
    try{(await p.pc.getStats()).forEach(r=>{if(r.type==='local-candidate')mine.add(r.candidateType)})}catch(_){}
    const st=p.pc.connectionState,bk=onBackup(p);rows.push('<tr><td>'+esc(nameOf(id))+'</td><td class="'+(st==='connected'||bk?'ok':st==='failed'||p.gaveUp?'bad':'wait')+'">'+(st==='connected'?'Connected'+(via?' ('+via+')':''):bk?'Connected (backup, voice only)':!p.tr&&(p.tries||0)>=1?'No answer yet (they may need to reload)':p.gaveUp?'Can’t connect yet (try '+p.tries+')':'Connecting…'+(p.tries?' (try '+p.tries+')':''))+'</td><td>'+(rtt!=null?Math.round(rtt*1000)+' ms':'')+'</td></tr>')}
  const tips=[],stuck=[...VS.peers.values()].some(p=>p.pc.connectionState!=='connected');if(stuck&&!mine.has('srflx')&&!mine.has('relay'))tips.push('Your network blocks the connection check (STUN). Direct calls can’t work here: a relay is needed.');
  if([...VS.peers.values()].some(onBackup))tips.push('No direct connection to some people, so your voices go through ICH itself. It’s a little delayed, and cameras and screens don’t work this way.');if(bFull())tips.push('You used all of today’s backup voice.');
  if(!stuck);else if(!relayOn())tips.push('No relay is set up. People on school Wi-Fi, hotspots or VPNs often can’t connect without one.');else if(!mine.has('relay'))tips.push(relayWhy()||'The relay didn’t answer from your network.');else tips.push('The relay works from your network. If one person stays stuck, it’s their network or an old tab: ask them to reload.');
  const own=meId()===String(ICH.SUPER_ID||'3000');
  ICH.modal.open({title:'Voice Connection',cls:'sm vdet',html:(rows.length?'<table class="vdet-t"><tr><th>Person</th><th>Status</th><th>Ping</th></tr>'+rows.join('')+'</table>':'<p class="muted">No one else is in this call yet.</p>')+
    '<p class="muted sm">Relay: '+(relayOn()?'on':'off')+' · Your network: '+(mine.size?[...mine].map(x=>({host:'local',srflx:'public',relay:'relay',prflx:'public'})[x]||x).join(', '):'not checked yet')+'</p>'+tips.map(t=>'<p class="v-tip">'+icon('info',14)+' '+esc(t)+'</p>').join(''),
    footer:(own&&!relayOn()?'<button class="btn ghost" data-act="vRelayGo">Set Up Relay</button>':'')+'<button class="btn secondary" data-act="vRetry" data-close>Reconnect</button><button class="btn primary" data-close>Done</button>'})};
A.vRelayGo=()=>{ICH.modal.closeAll();ICH.go('settings/voice')};
/* a browser that won't play sound until you click somewhere */
let clickWait=false;function needClick(){if(clickWait)return;clickWait=true;ICH.toast('Click anywhere to hear voice.','err');const go=()=>{clickWait=false;if(B.ctx)B.ctx.resume().catch(()=>{});VS.peers.forEach(p=>{if(p.audio)p.audio.play().catch(()=>{});if(p.sa)p.sa.play().catch(()=>{})});pool.forEach(el=>el.play().catch(()=>{}));removeEventListener('pointerdown',go,true)};addEventListener('pointerdown',go,true)}
/* ---------------- video elements: kept here, moved into the tiles after every redraw ---------------- */
const pool=new Map();
function media(k){let el=pool.get(k);if(!el){el=document.createElement('video');el.autoplay=true;el.playsInline=true;el.muted=true;el.setAttribute('playsinline','');el.className='vt-vid';pool.set(k,el)}return el}
function dropMedia(k){const el=pool.get(k);if(el){el.srcObject=null;el.remove();pool.delete(k)}}
function attach(){document.querySelectorAll('[data-vm]').forEach(ph=>{const el=pool.get(ph.dataset.vm);if(el&&el.parentNode!==ph){ph.appendChild(el);el.play().catch(()=>{})}})}
let aT=0;const later=()=>{if(aT)return;aT=requestAnimationFrame(()=>{aT=0;fillSlots();attach();lightSpeakers()})};
new MutationObserver(later).observe(document.documentElement,{childList:true,subtree:true});
/* v1.22.2: a stream's sound follows Deafen, the output volume, and the speaker button on its tile */
const outVol=()=>Math.max(0,Math.min(1,(+S().pref('voice.out',80)||80)/100));
function saLevel(p){if(!p||!p.sa)return;p.sa.muted=!!v.deaf||VS.saOff.has(p.id);p.sa.volume=outVol()}
/* is sound arriving on this person's screen-sound line? (packets in the last 1.5 s; Chrome doesn't always mark the track muted) */
const hasSa=u=>{const p=VS.peers.get(String(u));if(!(p&&p.saTrack&&p.saTrack.readyState==='live'&&p.saRx))return false;
  try{const l=p.saRx.getSynchronizationSources();if(l)return l.some(x=>{const ts=+x.timestamp||0;return (ts>1e12?Date.now():performance.now())-ts<1500})}catch(_){}return !p.saTrack.muted};
let saSeen='';
A.vStreamSound=el=>{const u=String(el.dataset.u||'');if(!u)return;if(VS.saOff.has(u))VS.saOff.delete(u);else VS.saOff.add(u);saLevel(VS.peers.get(u));paint()};
/* ---------------- mute / deafen ---------------- */
function applyMute(noWrite){const on=!v.mute&&!v.deaf;if(VS.stream)VS.stream.getAudioTracks().forEach(t=>t.enabled=on);VS.peers.forEach(p=>{audioMute(p);saLevel(p)});
  if(!noWrite&&ONLINE&&v.channel&&VS.sid&&!VS.joining&&R())R().update({['voice/members/'+S().meId()+'/muted']:!on,['voice/members/'+S().meId()+'/deaf']:!!v.deaf}).catch(()=>{})}
const prevMute=A.toggleMute,prevDeaf=A.toggleDeaf;
A.toggleMute=()=>{if(v.channel&&VS.smSt){return ICH.toast(VS.smSt.indexOf('d')>=0?'You’ve been server deafened. A moderator has to undeafen you.':'You’ve been server muted. A moderator has to unmute you.','err')}if(VS.noMic&&v.channel){v.mute=true;return ICH.toast('No microphone found, so you can’t unmute. Plug one in, then leave and join again.','err')}prevMute();applyMute();paint();ICH.refresh(['presence'])};A.toggleDeaf=()=>{if(v.channel&&VS.smSt.indexOf('d')>=0)return ICH.toast('You’ve been server deafened. A moderator has to undeafen you.','err');prevDeaf();if(v.channel&&VS.smSt){if(VS.forced)VS.forced.deaf=!!v.deaf;v.mute=true}applyMute();paint();ICH.refresh(['presence'])};
/* ---------------- who's speaking (a light level meter, only while you're in a call) ---------------- */
function analyser(stream){try{VS.ctx=VS.ctx||new (window.AudioContext||window.webkitAudioContext)();const src=VS.ctx.createMediaStreamSource(stream),an=VS.ctx.createAnalyser();an.fftSize=256;src.connect(an);return {an,buf:new Uint8Array(an.fftSize)}}catch(_){return null}}
let localAn=null;
function level(a){if(!a)return 0;a.an.getByteTimeDomainData(a.buf);let s=0;for(let i=0;i<a.buf.length;i+=4){const x=a.buf[i]-128;s+=x*x}return Math.sqrt(s/(a.buf.length/4))}
function lightSpeakers(){document.querySelectorAll('[data-vu]').forEach(el=>el.classList.toggle('speaking',VS.speaking.has(el.dataset.vu)))}
function startMeter(){stopMeter();localAn=VS.stream?analyser(VS.stream):null;VS.meter=setInterval(()=>{if(document.hidden)return;const me=meId(),on=new Set();
    if(!v.mute&&!v.deaf&&level(localAn)>6)on.add(me);VS.peers.forEach((p,id)=>{if(level(p.an)>6||level(p.ban)>6)on.add(id)});
    if([...on].join()!==[...VS.speaking].join()){VS.speaking=on;lightSpeakers()}
    const sa=[...VS.peers.keys()].filter(hasSa).join();if(sa!==saSeen){saSeen=sa;paint()}},180)}
function stopMeter(){clearInterval(VS.meter);VS.meter=0;VS.speaking=new Set();localAn=null}
/* a soft blip when you join / leave */
function playTone(up){try{const c=VS.ctx=VS.ctx||new (window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.frequency.value=up?660:440;o.frequency.linearRampToValueAtTime(up?880:330,c.currentTime+.12);g.gain.value=.06;g.gain.linearRampToValueAtTime(0,c.currentTime+.18);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.2)}catch(_){}}
/* ---------------- the call view (Discord's look) ---------------- */
const nameOf=u=>S().displayName(u);
function tileBg(U){const c=U&&U.banner&&U.banner.color;return /^#[0-9a-f]{6}$/i.test(c||'')&&c.toLowerCase()!=='#000000'?'color-mix(in srgb,'+c+' 55%,#111214)':'#2b2d31'}
/* the tiles of a call: one per person, and one more for each shared screen */
function tilesOf(key,people){const me=meId(),out=[];
  people.forEach(u=>{u=String(u);const m=u===me?{cam:v.cam,share:v.share}:(VS.members[u]||{});out.push({k:u+':u',u,scr:false,vid:!!m.cam&&(u!==me||!!VS.cam)});
    if(m.share&&(u!==me||VS.scr))out.push({k:u+':scr',u,scr:true,vid:true})});return out}
function tileHtml(t,o){o=Object.assign({},o,{ringing:o.ringing||t.ring});const U=S().user(t.u)||{id:t.u},me=meId(),isMe=t.u===me,m=isMe?{}:(VS.members[t.u]||{}),p=VS.peers.get(t.u);
  const sm=smodOf(t.u),muted=isMe?(v.mute||v.deaf):!!m.muted||sm.m||sm.d,deaf=isMe?v.deaf:!!m.deaf||sm.d,srvTip=sm.d?'Server Deafened':sm.m?'Server Muted':'';
  const wkey=t.u+':'+(t.scr?'scr':'cam'),watchingThis=VS.watch===wkey,gated=!!t.vid&&!isMe&&ONLINE&&isBig()&&!watchingThis;
  const st=!isMe&&ONLINE&&p&&!reached(p)&&!t.scr?(p.gaveUp?'Can’t connect yet, still trying':p.tries?'Reconnecting…':'Connecting…'):'';
  return '<div class="vtile'+(t.vid?' has-vid':'')+(gated?' gated':'')+(t.scr?' is-scr':'')+(o.ringing?' ringing':'')+(VS.focus===t.k?' foc':'')+'" data-vu="'+(t.scr?'':esc(t.u))+'" data-act="vFocus" data-k="'+esc(t.k)+'"'+(VS.info&&VS.info.kind==='server'&&!t.ring?' data-ctx="member:'+esc(VS.info.sid)+':'+esc(t.u)+'"':'')+' role="button" tabindex="0" aria-label="'+esc(nameOf(t.u)+(t.scr?'’s screen':''))+'">'+
    (t.vid&&!gated?'<div class="vt-media'+(isMe&&!t.scr?' mirror':'')+'" data-vm="'+esc(t.u+':'+(t.scr?'scr':'cam'))+'"></div>':'<div class="vt-bg" style="background:'+tileBg(U)+'"></div><div class="vt-av">'+ui.avatar(U,o.big?96:80,{deco:false})+'</div>')+
    (gated?'<button class="vt-watch" data-act="vWatch" data-w="'+esc(wkey)+'" data-k="'+esc(t.k)+'">'+icon(t.scr?'screen':'video',16)+' '+(t.scr?'Watch Stream':'Watch Camera')+'</button>':'')+
    (watchingThis&&VS.focus===t.k?'<button class="vt-unwatch" data-act="vStopWatch" data-tip="Stop Watching" aria-label="Stop watching">'+icon('x',16)+'</button>':'')+
    '<div class="vt-tag">'+(t.scr?icon('screen',14)+' ':'')+esc(nameOf(t.u))+(t.scr?'’s screen':'')+(!t.scr&&(deaf||muted)?' <span class="vt-mi'+(srvTip?' srv':'')+'"'+(srvTip?' data-tip="'+srvTip+'"':'')+'>'+icon(deaf?'deaf':'micoff',14)+'</span>':'')+'</div>'+
    (t.scr?'<span class="vt-tl">':'')+(t.scr?'<span class="vt-live">LIVE'+(isMe&&VS.scr?' '+esc(RES[shareQ().r].label.toUpperCase())+(shareQ().f!==30?' '+shareQ().f:''):'')+'</span>':'')+
    (t.scr&&isMe&&scrAudio()?'<span class="vt-snd" data-tip="Sharing sound">'+icon('speaker',16)+'</span>':'')+
    (t.scr&&!isMe&&hasSa(t.u)?'<button class="vt-snd btn-snd'+(VS.saOff.has(t.u)?' off':'')+'" data-act="vStreamSound" data-u="'+esc(t.u)+'" data-tip="'+(VS.saOff.has(t.u)?'Unmute Stream':'Mute Stream')+'" aria-label="'+(VS.saOff.has(t.u)?'Unmute stream sound':'Mute stream sound')+'">'+icon(VS.saOff.has(t.u)?'speakeroff':'speaker',16)+'</button>':'')+(t.scr?'</span>':'')+(st?'<span class="vt-st" data-tip="'+st+'" aria-label="'+st+'">'+st+'</span>':'')+(o.ringing?'<span class="vt-st">Ringing…</span>':'')+'</div>'}
/* the control bar */
function barHtml(o){const i=VS.info||{},canSpeak=i.kind==='server'?(S().can(i.sid,S().meId(),'speak')&&!S().isMuted(i.sid,S().meId())):true,vid=canVideo();
  return '<div class="vbar">'+
    '<div class="vgrp"><button class="vb'+(v.mute?' red':'')+(VS.noMic?' nomic':'')+'" data-act="toggleMute" data-tip="'+(VS.noMic?'No microphone found':v.mute?'Unmute':'Mute')+'" aria-label="'+(VS.noMic?'No microphone found':v.mute?'Unmute':'Mute')+'"'+(canSpeak?'':' disabled')+'>'+icon(v.mute?'micoff':'mic',22)+'</button><button class="vb chev" data-act="devMenu" data-k="input" data-tip="Input Options" aria-label="Input options">'+icon('down',14)+'</button></div>'+
    '<div class="vgrp"><button class="vb'+(v.cam?' on':'')+'" data-act="vCam" data-tip="'+(v.cam?'Turn Off Camera':'Turn On Camera')+'" aria-label="Camera" aria-pressed="'+!!v.cam+'"'+(vid?'':' disabled')+'>'+icon(v.cam?'video':'videooff',22)+'</button><button class="vb chev" data-act="vCamMenu" data-tip="Video Options" aria-label="Video options">'+icon('down',14)+'</button></div>'+
    '<div class="vgrp"><button class="vb'+(v.share?' on':'')+'" data-act="vShare" data-tip="'+(v.share?'Stop Streaming':'Share Your Screen')+'" aria-label="Share your screen" aria-pressed="'+!!v.share+'"'+(vid?'':' disabled')+'>'+icon(v.share?'screenoff':'screen',22)+'</button><button class="vb chev" data-act="vShareMenu" data-tip="Stream Quality ('+esc(shareLabel(shareQ()))+')" aria-label="Stream quality"'+(vid?'':' disabled')+'>'+icon('down',14)+'</button><button class="vb" data-act="toggleDeaf" data-tip="'+(v.deaf?'Undeafen':'Deafen')+'" aria-label="Deafen">'+icon(v.deaf?'deaf':'headphones',22)+'</button><button class="vb" data-act="vFull" data-tip="Full Screen" aria-label="Full screen">'+icon(document.fullscreenElement?'unfullscreen':'fullscreen',22)+'</button></div>'+
    '<button class="vb hang" data-act="leaveVoice" data-tip="Disconnect" aria-label="Disconnect">'+icon('phone',24)+'</button></div>'}
function gridHtml(tiles,o){if(!tiles.length)return '';const foc=VS.focus&&tiles.find(t=>t.k===VS.focus);
  if(foc){const rest=tiles.filter(t=>t!==foc);return '<div class="v-grid focused"><div class="v-main">'+tileHtml(foc,Object.assign({big:true},o))+'</div>'+(rest.length?'<div class="v-strip">'+rest.map(t=>tileHtml(t,o)).join('')+'</div>':'')+'</div>'}
  return '<div class="v-grid '+gridCls(tiles.length)+'">'+tiles.map(t=>tileHtml(t,o)).join('')+'</div>'}
/* v1.22.5: up to 9 the old sizes; 10-25 a fitted 4 or 5 across grid; more than 25 fixed-size tiles that scroll */
function gridCls(n){if(n<=9)return 'n'+n;if(n>25)return 'many scroll';const c=n<=16?4:5,r=Math.ceil(n/c);return 'many c'+c+' r'+r}
/* a voice channel you're in */
function chanStage(c){const people=occupantsOf(c.id),me=meId();if(v.channel===c.id&&!people.includes(me))people.unshift(me);const tiles=tilesOf(c.id,people);
  let h=gridHtml(tiles,{});
  if(people.length<2&&!VS.focus)h=h.replace('<div class="v-grid n1">','<div class="v-grid n2">').replace(/<\/div>$/,'<div class="vtile v-invite"><div class="vi-art">'+icon('voice',56)+'</div><b>It’s quiet in here</b><small>Invite friends to hang out in '+esc(c.name)+'.</small><button class="btn secondary sm" data-act="vInvite">'+icon('userplus',16)+' Invite to Voice</button></div></div>');
  if(VS.err)h+='<p class="v-err">'+icon('alert',14)+' '+esc(VS.err)+'</p>';
  return h+barHtml({})}
/* the call area at the top of a DM */
function dmStage(dmId){const d=S().dm(dmId);if(!d)return '';const key=callKey(dmId),me=meId(),joined=v.channel===key,people=occupantsOf(key);
  if(joined&&!people.includes(me))people.unshift(me);
  if(!people.length&&!(VS.joining&&VS.key===key))return '';
  const others=d.members.map(String).filter(x=>x!==me);
  let tiles=tilesOf(key,people);const ringing=joined?others.filter(x=>!people.includes(x)):[];
  const anyVid=tiles.some(t=>t.vid);
  let h='<div class="vdm-head">'+icon('phone',16)+' <b>'+esc(S().dmTitle(d))+'</b>'+(joined?'':' <span class="muted">· '+people.length+' in call</span>')+'</div>';
  const ringTiles=ringing.map(u=>({k:u+':ring',u,scr:false,vid:false,ring:true}));
  h+='<div class="vdm-tiles'+(anyVid?' vid':'')+'">'+gridHtml(tiles.concat(ringTiles),{})+'</div>';
  if(VS.err&&joined)h+='<p class="v-err">'+icon('alert',14)+' '+esc(VS.err)+'</p>';
  if(joined)h+=barHtml({dm:true});
  else if(VS.joining&&VS.key===key)h+='<div class="vbar"><span class="muted">Connecting…</span></div>';
  else h+='<div class="vbar"><button class="btn success" data-act="vJoinCall" data-id="'+esc(dmId)+'">'+icon('phone',16)+' Join Call</button><button class="btn secondary" data-act="vJoinCall" data-id="'+esc(dmId)+'" data-video="1">'+icon('video',16)+' Join with Video</button></div>';
  return h}
Voice.dmSlot=dmId=>'<div class="vdm-slot" data-vdm="'+esc(dmId)+'"></div>';
/* redraw every call view on the screen (only when what it shows changed) */
function fillSlots(){document.querySelectorAll('[data-vdm]').forEach(el=>{const h=dmStage(el.dataset.vdm);if(el.__h===h)return;el.__h=h;
    el.innerHTML=h?'<div class="vcall vdm'+(h.indexOf('has-vid')>=0?' tall':'')+'">'+h+'</div>':'';el.classList.toggle('on',!!h)});
  document.querySelectorAll('[data-vstage]').forEach(el=>{const c=S().channel(el.dataset.vstage);if(!c)return;const h=chanStage(c);if(el.__h===h)return;el.__h=h;el.innerHTML=h})}
function paint(){fillSlots();attach();lightSpeakers();const pc=document.querySelector('.vc-card');if(pc&&ICH.Shell){const n=document.createElement('div');n.innerHTML=Voice.panelHtml();if(n.firstChild&&pc.outerHTML!==n.firstChild.outerHTML)pc.replaceWith(n.firstChild)}}
Voice.paint=paint;
/* the voice channel page */
Voice.main=function(c){
  const me=S().meId(),joined=v.channel===c.id,sid=c.serverId;
  const people=ONLINE?Voice.occupants(c.id):(joined?[me].concat(ICH.simVoice(c.id)):[]);
  if(joined)return '<div class="vcall vchan"><div class="vstage" data-vstage="'+esc(c.id)+'"></div>'+(ONLINE?'':'<div class="v-banner">'+icon('info',16)+' Simulated voice channel: no audio is sent in the offline preview.</div>')+'</div>';
  const connecting=VS.joining&&VS.key===c.id;
  return '<div class="vcall vchan"><div class="v-join">'+
    (people.length?'<div class="v-who">'+people.slice(0,8).map(id=>ui.avatar(S().user(id),48,{deco:false})).join('')+'</div>':'<div class="vi-art">'+icon('voice',56)+'</div>')+
    '<h2>'+esc(c.name)+'</h2><p class="muted">'+(people.length?people.slice(0,3).map(nameOf).map(esc).join(', ')+(people.length>3?' and '+(people.length-3)+' more':'')+(people.length===1?' is':' are')+' in voice.':'No one is currently in voice.')+'</p>'+
    '<button class="btn success" data-act="joinVoice" data-id="'+c.id+'"'+(S().can(sid,me,'connect')&&!connecting?'':' disabled')+'>'+(connecting?'Connecting…':'Join Voice')+'</button>'+
    (S().can(sid,me,'connect')?'':'<p class="muted sm">You don’t have permission to connect.</p>')+'</div></div>'};
/* the Voice Connected panel above your name */
Voice.panelHtml=function(){if(!v.channel&&!VS.joining)return '';
  /* v1.22.5: with many people one slow connection kept the whole panel on "Connecting…". Now: connected once anyone is
     (or nobody else is here); "Can't Connect" only when nobody could be reached; the rest is in the tooltip. */
  const ps=[...VS.peers.values()],up=ps.filter(reached).length,gave=ps.filter(p=>p.gaveUp&&!reached(p)).length,waitN=ps.length-up-gave;
  const bad=ps.length>0&&up===0&&gave>0&&waitN===0,cn=VS.joining||(ps.length>0&&up===0&&!bad);
  const tip='Connection details'+(waitN&&up?' ('+waitN+' still connecting)':'')+(gave&&up?' ('+gave+' can’t connect)':'');
  const vid=canVideo();
  return '<div class="vc-card"><div class="vc-top"><button class="vc-ok'+(bad?' bad':cn?' wait':'')+'" data-act="vDetails" data-tip="'+esc(tip)+'">'+icon('signal',16)+(bad?' Can’t Connect':cn?' Connecting…':' Voice Connected')+(ONLINE?'':' <em>(simulated)</em>')+'</button><button class="ibtn sm" data-act="leaveVoice" data-tip="Disconnect" aria-label="Disconnect">'+icon('phone',18)+'</button></div>'+
    '<button class="vc-where" data-act="vGo">'+esc(Voice.label())+(VS.noMic?' · No mic, listening only':'')+'</button>'+
    '<div class="vc-btns"><button class="vcb'+(v.cam?' on':'')+'" data-act="vCam" data-tip="'+(v.cam?'Turn Off Camera':'Turn On Camera')+'" aria-label="Camera"'+(vid?'':' disabled')+'>'+icon(v.cam?'video':'videooff',18)+'</button><button class="vcb'+(v.share?' on':'')+'" data-act="vShare" data-tip="'+(v.share?'Stop Streaming':'Share Your Screen')+'" aria-label="Share your screen"'+(vid?'':' disabled')+'>'+icon('screen',18)+'</button></div></div>'};
/* ---------------- incoming calls ---------------- */
let ringT=0,ringStop=0;
function checkRing(){if(!ONLINE||!ICH.ready||!S().me())return;const me=meId();let best=null;const keys=new Map(myDms().map(d=>[callKey(d.id),d]));
  Object.entries(VS.members).forEach(([id,m])=>{id=String(id);if(id===me||!fresh(m)||!isCall(m.ch)||m.ch===v.channel)return;const d=keys.get(m.ch);if(!d||!d.members.map(String).includes(id))return;
    if(S().iBlocked(id))return;if(now()-(+m.at||0)>40e3)return;const lt=VS.left.get(m.ch);if(lt&&(+m.at||0)<=lt)return;const tag=m.ch+'|'+id+'|'+m.at;if(VS.dismissed.has(tag))return;
    if(occupantsOf(m.ch).includes(me))return;if(!best||(+m.at||0)<(+best.m.at||0))best={id,m,d,tag}});
  if(best){if(!VS.ring||VS.ring.tag!==best.tag)showRing(best)}else if(VS.ring)hideRing()}
function showRing(b){hideRing(true);VS.ring=b;const U=S().user(b.id)||{id:b.id},grp=b.d.type==='group';
  const el=document.createElement('div');el.id='vRing';el.className='vring';el.setAttribute('role','alertdialog');el.setAttribute('aria-label','Incoming call from '+nameOf(b.id));
  el.innerHTML='<div class="vr-av">'+ui.avatar(U,80,{deco:false})+'</div><b>'+esc(grp?S().dmTitle(b.d):nameOf(b.id))+'</b><small>'+(grp?esc(nameOf(b.id))+' is calling…':'Incoming call…')+'</small>'+
    '<div class="vr-btns"><button class="vr-b no" data-act="vRingNo" data-tip="Decline" aria-label="Decline">'+icon('phone',22)+'</button><button class="vr-b vid" data-act="vRingYes" data-video="1" data-tip="Join with Video" aria-label="Join with video">'+icon('video',22)+'</button><button class="vr-b yes" data-act="vRingYes" data-tip="Join Call" aria-label="Join call">'+icon('phone',22)+'</button></div>';
  document.body.appendChild(el);ringTone();clearInterval(ringT);ringT=setInterval(ringTone,2600);clearTimeout(ringStop);ringStop=setTimeout(()=>{if(VS.ring===b){VS.dismissed.add(b.tag);hideRing()}},40e3)}
function hideRing(dismiss){if(dismiss&&VS.ring)VS.dismissed.add(VS.ring.tag);VS.ring=null;clearInterval(ringT);ringT=0;clearTimeout(ringStop);const el=document.getElementById('vRing');if(el)el.remove()}
function ringTone(){if(S().pref('voice.ring',true)===false)return;try{const c=VS.ctx=VS.ctx||new (window.AudioContext||window.webkitAudioContext)(),t=c.currentTime;
  [[0,784],[.18,988],[.5,784],[.68,988]].forEach(([d,f])=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t+d);g.gain.linearRampToValueAtTime(.08,t+d+.02);g.gain.linearRampToValueAtTime(0,t+d+.16);o.connect(g);g.connect(c.destination);o.start(t+d);o.stop(t+d+.18)})}catch(_){}}
A.vRingYes=el=>{const b=VS.ring;if(!b)return;const video=!!(el&&el.dataset.video);hideRing(true);Voice.call(b.d.id,{video})};
A.vRingNo=()=>hideRing(true);
/* ---------------- actions ---------------- */
A.joinVoice=el=>Voice.join(el.dataset.id);
A.leaveVoice=()=>{Voice.leave();const r=ICH.route||{};if(r.page==='server')ICH.render()};
A.vJoinCall=el=>Voice.call(el.dataset.id,{video:!!el.dataset.video});
A.startCall=el=>{const id=(el&&el.dataset&&el.dataset.id)||(ICH.route&&ICH.route.a);if(id)Voice.call(id)};
A.startVideo=el=>{const id=(el&&el.dataset&&el.dataset.id)||(ICH.route&&ICH.route.a);if(id)Voice.call(id,{video:true})};
A.toggleCam=A.vCam=()=>{if(!v.channel)return;if(v.cam)stopCam();else startCam()};
A.toggleShare=A.vShare=()=>{if(!v.channel)return;if(v.share)stopShare();else startShare()};
A.vFocus=el=>{const k=el.dataset.k;if(!k||/:ring$/.test(k))return;VS.focus=VS.focus===k?null:k;if(VS.watch&&isBig()){const wk=VS.watch.split(':'),tk=k.split(':');if(VS.focus!==k||wk[0]!==tk[0])setWatch('')}paint()};
A.vFull=el=>{const box=el.closest('.vcall')||document.querySelector('.vcall');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else if(box&&box.requestFullscreen)box.requestFullscreen().catch(()=>{})};
document.addEventListener('fullscreenchange',()=>{document.querySelectorAll('[data-vdm],[data-vstage]').forEach(el=>el.__h=null);paint()});
A.vGo=()=>{const i=VS.info;if(!i)return;if(i.kind==='dm')ICH.go('dm/'+i.dmId);else ICH.go('server/'+i.sid+'/'+i.chId)};
A.vInvite=()=>{const i=VS.info;if(i&&i.kind==='server'&&A.invitePeople)return A.invitePeople({dataset:{id:i.sid}});const s=i&&S().server(i.sid);ICH.toast('Use “Invite People” in '+(s?s.name:'the server')+'’s menu to invite friends.')};
A.vCamMenu=async el=>{let cams=[];try{cams=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput')}catch(_){}const cur=S().pref('voice.camDev','');
  ICH.menu.openFor(el,[{header:'Camera'},{label:'Default',checked:!cur,onClick:()=>setCam('')}].concat(cams.map((d,i)=>({label:d.label||('Camera '+(i+1)),checked:d.deviceId===cur,onClick:()=>setCam(d.deviceId)})),[{sep:1},{label:'Video Settings',icon:'settings',onClick:()=>ICH.go('settings/voice')}]),{up:true})};
function setCam(id){S().setPref('voice.camDev',id);if(v.cam){stopCam(true);v.cam=false;startCam()}}
/* the call ends for this tab when it closes */
addEventListener('pagehide',()=>{if(v.channel&&ONLINE)try{R().update({['voice/members/'+S().meId()]:null})}catch(_){}});
/* Settings > Voice & Video (real on the live site) */
let devs=null,cams=null;async function listDevs(){try{if(!navigator.mediaDevices||!navigator.mediaDevices.enumerateDevices)return;const all=await navigator.mediaDevices.enumerateDevices();devs=all.filter(d=>d.kind==='audioinput');cams=all.filter(d=>d.kind==='videoinput');if(ICH.route&&ICH.route.page==='settings')ICH.render()}catch(_){}}
Voice.settingsHtml=(row,sw)=>{if(!devs){devs=[];cams=[];listDevs()}const cur=S().pref('voice.inDev',''),cc=S().pref('voice.camDev','');
  return '<h2>Voice & Video</h2><div class="scope-note">'+icon('info',16)+' Calls go straight between your devices (peer-to-peer). Nothing is recorded or stored. Your browser asks for the microphone the first time you join a call, and for the camera the first time you turn it on.</div>'+
    row('Microphone','Used the next time you join a call.','<select class="input sm" data-vdev>'+'<option value="">Default</option>'+devs.map((d,i)=>'<option value="'+esc(d.deviceId)+'"'+(d.deviceId===cur?' selected':'')+'>'+esc(d.label||('Microphone '+(i+1)))+'</option>').join('')+'</select>')+
    row('Camera','Used when you turn your camera on in a call.','<select class="input sm" data-vcam>'+'<option value="">Default</option>'+(cams||[]).map((d,i)=>'<option value="'+esc(d.deviceId)+'"'+(d.deviceId===cc?' selected':'')+'>'+esc(d.label||('Camera '+(i+1)))+'</option>').join('')+'</select>')+
    row('Output volume','How loud other people are.','<input type="range" min="0" max="100" value="'+S().pref('voice.out',80)+'" data-act="rangePref" data-id="voice.out" aria-label="Output volume">')+
    row('Noise suppression','Filters out background noise (fans, typing).',sw('voice.ns',true))+
    row('Ring for incoming calls','Play a ringtone when someone calls you in a DM.',sw('voice.ring',true))+
    row('Echo cancellation','Always on, so people on speakers don\u2019t hear themselves.','<span class="muted sm">On</span>')+
    (meId()===String(ICH.SUPER_ID||'3000')?relayHtml(row):row('If calls won\u2019t connect','Some networks (school Wi-Fi, hotspots, VPNs) block direct calls. '+(relayOn()?'A relay is set up, so calls go through it when they have to.':'The site owner can set up a relay.'),''))};
/* the relay setup (3000 only; voice/relay) */
function relayHtml(row){const r=VS.relay||{},own=!r.api,mode=r.urls&&own?'turn':'api';
  return '<div class="vrelay"><div class="vr-h">Call Relay (TURN)</div><p class="muted sm">People on school Wi-Fi, mobile hotspots or VPNs often can\u2019t connect directly and sit on \u201cConnecting\u2026\u201d. A relay passes their call along (still encrypted end to end). '+
    'Free option: make a free account at <b>metered.ca</b> \u2192 TURN Server (Open Relay, 20 GB a month) \u2192 copy the <b>credentials API</b> link (it looks like https://yourapp.metered.live/api/v1/turn/credentials?apiKey=\u2026) and paste it here.</p>'+
    '<div class="vr-st '+(relayOn()?'on':'off')+'">'+icon(relayOn()?'shield':'alert',14)+' Relay is '+(relayOn()?'ON':'OFF')+'</div>'+
    '<label class="lbl" for="vrApi">Metered credentials link</label><input class="input" id="vrApi" maxlength="600" placeholder="https://yourapp.metered.live/api/v1/turn/credentials?apiKey=..." value="'+esc(r.api||'')+'">'+
    '<details'+(mode==='turn'?' open':'')+'><summary>Or any TURN server</summary><label class="lbl" for="vrUrls">TURN address(es)</label><input class="input" id="vrUrls" maxlength="600" placeholder="turn:relay.example.com:443?transport=tcp" value="'+esc(own&&r.urls||'')+'">'+
    '<label class="lbl" for="vrUser">Username</label><input class="input" id="vrUser" maxlength="200" value="'+esc(own&&r.username||'')+'"><label class="lbl" for="vrCred">Password</label><input class="input" id="vrCred" type="password" maxlength="200" value="'+esc(own&&r.credential||'')+'"></details>'+
    '<div class="vr-btns"><button class="btn primary sm" data-act="vRelaySave">Save Relay</button><button class="btn secondary sm" data-act="vRelayTest">Test</button>'+(relayOn()?'<button class="btn ghost sm" data-act="vRelayOff">Remove</button>':'')+'</div></div>'}
const relayIn=()=>{const g=id=>String((document.getElementById(id)||{}).value||'').trim();const api=g('vrApi'),urls=g('vrUrls');
  if(urls)return {urls,username:g('vrUser'),credential:g('vrCred'),at:Date.now()};if(api)return {api,at:Date.now()};return null};
A.vRelaySave=async()=>{const r=relayIn();if(!r)return ICH.toast('Paste the Metered link (or a TURN address) first.','err');
  if(r.api&&!/^https:\/\//.test(r.api))return ICH.toast('The link has to start with https://','err');if(r.urls&&!/^turns?:/.test(r.urls))return ICH.toast('A TURN address starts with turn: or turns:','err');
  try{let n=r;if(r.api){VS.relay=r;VS.ice=null;VS.iceAt=0;n=await relayRow(r.api)||r;if(!n.urls)ICH.toast((VS.relayErr||'That link gave no relay servers')+'. Saved anyway, but check it with Test.','err')}
    sharedApi=r.api||'';await R().update({'voice/relay':n});VS.relay=n;VS.ice=null;ICH.toast('Relay saved. Everyone’s next call uses it.','ok');ICH.render()}catch(e){ICH.toast('Couldn’t save the relay'+(/denied/i.test(e&&e.message||'')?' (publish the v1.21.5 rules first).':'.'),'err')}};
A.vRelayOff=async()=>{try{await R().update({'voice/relay':null});VS.relay=null;VS.ice=null;ICH.toast('Relay removed.');ICH.render()}catch(_){ICH.toast('Couldn’t remove it.','err')}};
/* gathers addresses through the relay only: a "relay" address back means it works from this network */
A.vRelayTest=async()=>{const r=relayIn()||VS.relay;if(!r)return ICH.toast('Paste the Metered link (or a TURN address) first.','err');const keep=VS.relay;VS.relay=r;VS.ice=null;VS.iceAt=0;
  ICH.toast('Testing the relay… (up to 20 seconds)');let ms=0,why='',pc=null;const errs=[],t0=Date.now();try{const l=(await iceList(true)).filter(x=>[].concat(x.urls).some(u=>/^turns?:/.test(u)));if(!l.length)throw new Error(VS.relayErr||'no relay servers in the answer');
    pc=new RTCPeerConnection({iceServers:l,iceTransportPolicy:'relay'});pc.createDataChannel('t');pc.onicecandidateerror=e=>errs.push(e.errorCode);
    const got=new Promise(res=>{const t=setTimeout(()=>res(0),20000);pc.onicecandidate=e=>{if(e.candidate&&/ typ relay /.test(e.candidate.candidate)){clearTimeout(t);res(Date.now()-t0)}else if(!e.candidate){clearTimeout(t);res(0)}}});
    await pc.setLocalDescription(await pc.createOffer());ms=await got;
    if(!ms)why=errs.some(c=>c===401||c===403)?'it refused the username / password':errs.some(c=>c===486||c===508)?'it’s full, or its free limit is used up':'this network can’t reach it'}catch(e){why=e&&e.message||''}
  if(pc)pc.close();VS.relay=keep;VS.ice=null;VS.iceAt=0;ICH.toast(ms?'The relay works from this network (answered in '+(ms/1000).toFixed(1)+' s).':'The relay didn’t work'+(why?': '+why:'')+'.',ms?'ok':'err')};
document.addEventListener('change',e=>{const t=e.target;if(!t||!t.hasAttribute)return;if(t.hasAttribute('data-vdev'))S().setPref('voice.inDev',t.value);if(t.hasAttribute('data-vcam'))setCam(t.value)});
document.addEventListener('input',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.id==='voice.out'){const x=Math.max(0,Math.min(1,(+t.value||0)/100));VS.peers.forEach(p=>{if(p.audio)p.audio.volume=x;bLevel(p);saLevel(p)})}});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.matches&&e.target.matches('.vtile[data-act="vFocus"]')){e.preventDefault();A.vFocus(e.target)}});
Voice._state=VS;
})();
