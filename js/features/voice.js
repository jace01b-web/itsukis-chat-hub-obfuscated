/* js/features/voice.js - voice channels.
 * v1.20: REAL voice on the live site. Audio goes straight between people's devices (WebRTC, peer-to-peer, everyone in a
 * channel connects to everyone else, up to CONFIG.VOICE.max). Firebase only carries who is in which channel
 * (voice/members/<id>, the same node the old site used) and the short connection notes (vsig/<to>/<from>/<key>), which the
 * receiver deletes as soon as it reads them. Nothing is recorded or stored, so it costs no storage.
 * Works on Chromebooks (Chrome has WebRTC) as long as the microphone isn't blocked by the school's admin and the network
 * allows direct calls; for strict networks add a TURN relay in js/core/config.js (VOICE.turn).
 * The offline preview (?mode=local) keeps the old simulated voice. */
(function(){
'use strict';
const ICH=window.ICH,{$,esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions,v=ICH.voice;
const Voice=ICH.Voice={};
const ONLINE=ICH.MODE==='online';
const R=()=>ICH.Remote;
const CFG=()=>(ICH.CONFIG&&ICH.CONFIG.VOICE)||{max:10,ice:[{urls:'stun:stun.l.google.com:19302'}],turn:[]};
const SV={'.sv':'timestamp'};
/* ---------------- shared state ---------------- */
const VS={members:{},stream:null,peers:new Map(),sid:null,ch:null,key:null,joining:false,beat:0,meter:0,speaking:new Set(),err:null,inbox:null,done:new Set(),ctx:null};
const now=()=>Date.now()+((R()&&+R().skew)||0);
const fresh=m=>m&&typeof m==='object'&&typeof m.seen==='number'&&Math.abs(now()-m.seen)<170e3;
/* who is in a voice channel right now (from voice/members) */
Voice.occupants=function(chId){if(!ONLINE)return v.channel===chId?[S().meId()].concat(ICH.simVoice(chId)):[];
  return Object.entries(VS.members).filter(([id,m])=>fresh(m)&&m.ch===chId).map(([id])=>String(id))};
Voice.memberOf=id=>VS.members[id]||null;
ICH.voiceOcc=Voice.occupants;
ICH.simVoice=chId=>{if(ONLINE)return [];const c=S().channel(chId);if(!c)return[];return S().membersOf(c.serverId).map(m=>m.userId).filter(u=>u!==S().meId()&&S().presence(u)==='online').slice(0,2)};
let watching=false;
function watch(){if(watching||!ONLINE||!R()||!R().ready)return;watching=true;
  R().listenRaw('voice/members',val=>{VS.members=val&&typeof val==='object'?val:{};sync();soft()})}
setInterval(()=>{if(ICH.ready)watch()},1500);
/* redraw only the voice bits (channel rows, the voice page, the panel) */
let sT=0;function soft(){if(sT)return;sT=setTimeout(()=>{sT=0;ICH.refresh&&ICH.refresh(['presence']);const r=ICH.route||{},c=r.page==='server'&&S().channel(r.b);if(c&&c.type==='voice'&&!document.querySelector('#page textarea:focus'))ICH.render()},120)}
/* ---------------- joining / leaving ---------------- */
function rndSid(){const a=new Uint8Array(12);crypto.getRandomValues(a);return [...a].map(x=>x.toString(36).padStart(2,'0')).join('').slice(0,20)}
Voice.join=async function(chId){
  const c=S().channel(chId),me=S().meId();if(!c)return;
  if(S().isBanned(c.serverId,me))return ICH.toast('You are banned from this server','err');
  if(!S().can(c.serverId,me,'connect'))return ICH.toast('You don’t have permission to connect to this channel','err');
  if(!ONLINE){v.channel=chId;v.joinedAt=Date.now();S().track('voice');ICH.go('server/'+c.serverId+'/'+chId);ICH.refresh(['*']);return}
  if(VS.joining)return;if(v.channel===chId)return ICH.go('server/'+c.serverId+'/'+chId);
  if(v.channel)await Voice.leave(true);
  const occ=Voice.occupants(chId);if(occ.length>=(CFG().max||10))return ICH.toast('This voice channel is full ('+(CFG().max||10)+' people).','err');
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||typeof RTCPeerConnection==='undefined')return ICH.toast('This browser can’t do voice calls.','err');
  VS.joining=true;ICH.go('server/'+c.serverId+'/'+chId);
  const dev=S().pref('voice.inDev','');
  try{VS.stream=await navigator.mediaDevices.getUserMedia({audio:Object.assign({echoCancellation:true,noiseSuppression:S().pref('voice.ns',true)!==false,autoGainControl:true},dev?{deviceId:{ideal:dev}}:{}),video:false})}
  catch(e){VS.joining=false;const n=String(e&&e.name||'');ICH.toast(/NotAllowed|Security/.test(n)?'Your microphone is blocked. Allow it with the icon in the address bar. (On a school Chromebook the school may block it.)':/NotFound/.test(n)?'No microphone found.':'Couldn’t start your microphone ('+(n||'error')+').','err');ICH.refresh(['*']);return}
  VS.sid=rndSid();VS.ch=chId;v.channel=chId;v.joinedAt=Date.now();VS.err=null;VS.done=new Set();applyMute();
  try{const r=R(),FB=r.FB,ref=FB.ref(r.db,'voice/members/'+me);try{FB.onDisconnect(ref).remove()}catch(_){}
    await r.update({['voice/members/'+me]:{sid:VS.sid,at:SV,seen:SV,muted:!!v.mute,deaf:!!v.deaf,ch:String(chId).slice(0,64)}});
    await r.update({['vsig/'+me]:null}).catch(()=>{});
    r.listenRaw('vsig/'+me,inbox);
    clearInterval(VS.beat);VS.beat=setInterval(()=>{if(v.channel)R().update({['voice/members/'+me+'/seen']:SV}).catch(()=>{})},50e3)}
  catch(e){VS.joining=false;stopLocal();v.channel=null;ICH.toast(/denied/i.test(e&&e.message||'')?'You can’t join voice right now (timed out, or voice is turned off).':'Couldn’t join voice.','err');ICH.refresh(['*']);return}
  VS.joining=false;S().track('voice');startMeter();sync();ICH.refresh(['*']);playTone(true)};
Voice.leave=async function(quiet){const me=S().meId(),was=v.channel;v.channel=null;v.cam=v.share=false;
  VS.peers.forEach(p=>closePeer(p));VS.peers.clear();stopLocal();clearInterval(VS.beat);stopMeter();
  if(ONLINE&&R()&&was){try{R().unlisten('vsig/'+me)}catch(_){}try{await R().update({['voice/members/'+me]:null,['vsig/'+me]:null})}catch(_){}}
  VS.ch=null;VS.sid=null;if(!quiet){playTone(false);ICH.refresh(['*'])}};
function stopLocal(){if(VS.stream){VS.stream.getTracks().forEach(t=>t.stop());VS.stream=null}}
/* ---------------- peers ---------------- */
const iceServers=()=>{const c=CFG();return (c.ice||[]).concat(c.turn||[])};
function sync(){if(!ONLINE||!v.channel||!VS.sid)return;const me=String(S().meId());
  const want=new Map();Object.entries(VS.members).forEach(([id,m])=>{if(String(id)!==me&&fresh(m)&&m.ch===v.channel&&m.sid)want.set(String(id),m)});
  /* gone (or rejoined with a new session) */
  VS.peers.forEach((p,id)=>{const m=want.get(id);if(!m||m.sid!==p.rsid){closePeer(p);VS.peers.delete(id)}});
  want.forEach((m,id)=>{if(!VS.peers.has(id)){const p=makePeer(id,m.sid);VS.peers.set(id,p);if(VS.sid<m.sid)offer(p)}const p=VS.peers.get(id);if(p&&p.audio)p.audio.muted=!!v.deaf})}
function makePeer(id,rsid){const pc=new RTCPeerConnection({iceServers:iceServers()});const p={id,rsid,pc,audio:null,state:'connecting',an:null};
  if(VS.stream)VS.stream.getTracks().forEach(t=>pc.addTrack(t,VS.stream));
  pc.ontrack=e=>{const st=e.streams&&e.streams[0]||new MediaStream([e.track]);if(!p.audio){p.audio=document.createElement('audio');p.audio.autoplay=true;p.audio.playsInline=true;box().appendChild(p.audio)}
    p.audio.srcObject=st;p.audio.muted=!!v.deaf;p.audio.volume=Math.max(0,Math.min(1,(+S().pref('voice.out',80)||80)/100));const pl=p.audio.play();if(pl&&pl.catch)pl.catch(()=>needClick());p.an=analyser(st)};
  pc.onconnectionstatechange=()=>{p.state=pc.connectionState;if(pc.connectionState==='failed'){VS.err='Couldn’t connect to '+S().displayName(id)+'. Their network (or yours) blocks direct calls; a TURN relay fixes that (see config.js).';if(VS.sid<p.rsid)setTimeout(()=>{if(VS.peers.get(id)===p&&pc.connectionState==='failed'){try{pc.restartIce()}catch(_){}offer(p,true)}},1500)}soft()};
  return p}
function closePeer(p){try{p.pc.close()}catch(_){}if(p.audio){p.audio.srcObject=null;p.audio.remove()}}
let boxEl=null;const box=()=>{if(!boxEl||!boxEl.isConnected){boxEl=document.createElement('div');boxEl.id='voiceAudio';boxEl.hidden=true;document.body.appendChild(boxEl)}return boxEl};
/* the connection notes: sent once ICE gathering is done (or after 2.5 s), so one offer + one answer is all it takes */
function gathered(pc){return new Promise(res=>{if(pc.iceGatheringState==='complete')return res();const t=setTimeout(res,2500);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res()}})})}
async function send(to,t,d){const me=S().meId();try{await R().update({['vsig/'+to+'/'+me+'/'+R().pushId()]:{t,d:JSON.stringify(d).slice(0,12000),s:VS.sid}})}catch(e){console.warn('[voice] signal',e&&e.message)}}
async function offer(p,restart){try{const o=await p.pc.createOffer(restart?{iceRestart:true}:{});await p.pc.setLocalDescription(o);await gathered(p.pc);await send(p.id,'o',p.pc.localDescription)}catch(e){console.warn('[voice] offer',e)}}
async function inbox(val){if(!val||typeof val!=='object'||!v.channel)return;const me=S().meId(),del={};
  for(const [from,msgs] of Object.entries(val)){if(!msgs||typeof msgs!=='object')continue;
    for(const [k,m] of Object.entries(msgs)){del['vsig/'+me+'/'+from+'/'+k]=null;if(VS.done.has(k)||!m||typeof m!=='object')continue;VS.done.add(k);
      let p=VS.peers.get(String(from));const mm=VS.members[from];if(!p&&fresh(mm)&&mm.ch===v.channel&&mm.sid===m.s){p=makePeer(String(from),m.s);VS.peers.set(String(from),p)}
      if(!p||p.rsid!==m.s)continue;let d=null;try{d=JSON.parse(m.d)}catch(_){continue}
      try{if(m.t==='o'){await p.pc.setRemoteDescription(d);const a=await p.pc.createAnswer();await p.pc.setLocalDescription(a);await gathered(p.pc);await send(p.id,'a',p.pc.localDescription)}
        else if(m.t==='a'){if(p.pc.signalingState==='have-local-offer')await p.pc.setRemoteDescription(d)}}catch(e){console.warn('[voice] signal in',e)}}}
  if(Object.keys(del).length)R().update(del).catch(()=>{})}
/* a browser that won't play sound until you click somewhere */
let clickWait=false;function needClick(){if(clickWait)return;clickWait=true;ICH.toast('Click anywhere to hear voice.','err');const go=()=>{clickWait=false;VS.peers.forEach(p=>{if(p.audio)p.audio.play().catch(()=>{})});removeEventListener('pointerdown',go,true)};addEventListener('pointerdown',go,true)}
/* ---------------- mute / deafen ---------------- */
function applyMute(){const on=!v.mute&&!v.deaf;if(VS.stream)VS.stream.getAudioTracks().forEach(t=>t.enabled=on);VS.peers.forEach(p=>{if(p.audio)p.audio.muted=!!v.deaf});
  if(ONLINE&&v.channel&&R())R().update({['voice/members/'+S().meId()+'/muted']:!on,['voice/members/'+S().meId()+'/deaf']:!!v.deaf}).catch(()=>{})}
const prevMute=A.toggleMute,prevDeaf=A.toggleDeaf;
A.toggleMute=()=>{prevMute();applyMute();if(ICH.route.page==='server')ICH.render()};A.toggleDeaf=()=>{prevDeaf();applyMute();if(ICH.route.page==='server')ICH.render()};
/* ---------------- who's speaking (a light level meter, only while you're in a call) ---------------- */
function analyser(stream){try{VS.ctx=VS.ctx||new (window.AudioContext||window.webkitAudioContext)();const src=VS.ctx.createMediaStreamSource(stream),an=VS.ctx.createAnalyser();an.fftSize=256;src.connect(an);return {an,buf:new Uint8Array(an.fftSize)}}catch(_){return null}}
let localAn=null;
function level(a){if(!a)return 0;a.an.getByteTimeDomainData(a.buf);let s=0;for(let i=0;i<a.buf.length;i+=4){const x=a.buf[i]-128;s+=x*x}return Math.sqrt(s/(a.buf.length/4))}
function startMeter(){stopMeter();localAn=VS.stream?analyser(VS.stream):null;VS.meter=setInterval(()=>{if(document.hidden)return;const me=String(S().meId()),on=new Set();
    if(!v.mute&&!v.deaf&&level(localAn)>6)on.add(me);VS.peers.forEach((p,id)=>{if(level(p.an)>6)on.add(id)});
    if([...on].join()!==[...VS.speaking].join()){VS.speaking=on;document.querySelectorAll('[data-vu]').forEach(el=>el.classList.toggle('speaking',on.has(el.dataset.vu)))}},180)}
function stopMeter(){clearInterval(VS.meter);VS.meter=0;VS.speaking=new Set();localAn=null}
/* a soft blip when you join / leave */
function playTone(up){try{const c=VS.ctx=VS.ctx||new (window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.frequency.value=up?660:440;o.frequency.linearRampToValueAtTime(up?880:330,c.currentTime+.12);g.gain.value=.06;g.gain.linearRampToValueAtTime(0,c.currentTime+.18);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.2)}catch(_){}}
/* ---------------- the voice channel page ---------------- */
Voice.main=function(c){
  const me=S().meId(),joined=v.channel===c.id,sid=c.serverId;
  const people=ONLINE?Voice.occupants(c.id):(joined?[me].concat(ICH.simVoice(c.id)):[]);
  const canSpeak=S().can(sid,me,'speak')&&!S().isMuted(sid,me);
  let h='<div class="voice"><div class="v-banner">'+icon('info',16)+(ONLINE?' Voice goes straight between your devices (peer-to-peer). Nothing is recorded or stored.':' Simulated voice channel — no audio is captured or transmitted in the offline preview.')+'</div>';
  if(!joined){h+='<div class="v-join"><div class="gicon big">'+icon('speaker',40)+'</div><h2>'+esc(c.name)+'</h2><p class="muted">'+(people.length?people.length+' in voice':'No one is currently in voice.')+' '+(S().can(sid,me,'connect')?'Hop in!':'You don’t have permission to connect.')+'</p>'+
      (people.length?'<div class="v-who">'+people.slice(0,8).map(id=>ui.avatar(S().user(id),32,{deco:false})).join('')+'</div>':'')+
      '<button class="btn success" data-act="joinVoice" data-id="'+c.id+'"'+(S().can(sid,me,'connect')&&!VS.joining?'':' disabled')+'>'+(VS.joining?'Connecting…':'Join Voice')+'</button></div></div>';return h}
  h+='<div class="v-grid">'+people.map(u=>{const U=S().user(u),m=ONLINE?VS.members[u]||{}:{},isMe=u===me,p=VS.peers.get(String(u));
      const muted=isMe?(v.mute||v.deaf):!!m.muted,deaf=isMe?v.deaf:!!m.deaf;
      return '<div class="vtile'+(VS.speaking.has(String(u))?' speaking':'')+'" data-vu="'+esc(u)+'">'+ui.avatar(U,80,{deco:false})+'<div class="vt-name">'+esc(S().displayName(u))+(deaf?' '+icon('deaf',14):muted?' '+icon('micoff',14):'')+'</div>'+
        (!isMe&&ONLINE&&p&&p.state!=='connected'?'<small class="vt-st">'+(p.state==='failed'?'Can’t connect':'Connecting…')+'</small>':'')+'</div>'}).join('')+'</div>';
  if(VS.err)h+='<p class="v-err">'+icon('alert',14)+' '+esc(VS.err)+'</p>';
  h+='<div class="v-ctl"><button class="vbtn'+(v.mute?' off':'')+'" data-act="toggleMute" aria-label="Mute" data-tip="'+(v.mute?'Unmute':'Mute')+'"'+(canSpeak?'':' disabled')+'>'+icon(v.mute?'micoff':'mic',22)+'</button><button class="vbtn'+(v.deaf?' off':'')+'" data-act="toggleDeaf" aria-label="Deafen" data-tip="'+(v.deaf?'Undeafen':'Deafen')+'">'+icon(v.deaf?'deaf':'headphones',22)+'</button><button class="vbtn leave" data-act="leaveVoice" aria-label="Disconnect" data-tip="Disconnect">'+icon('phone',22)+'</button></div>';
  return h+'</div>'};
A.joinVoice=el=>Voice.join(el.dataset.id);
A.leaveVoice=()=>{Voice.leave();ICH.render()};
A.toggleCam=()=>{v.cam=!v.cam;ICH.render()};A.toggleShare=()=>{v.share=!v.share;ICH.render()};
addEventListener('pagehide',()=>{if(v.channel&&ONLINE)try{R().update({['voice/members/'+S().meId()]:null})}catch(_){}});
/* Settings > Voice & Video (real on the live site) */
let devs=null;async function listDevs(){try{if(!navigator.mediaDevices||!navigator.mediaDevices.enumerateDevices)return;devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput');if(ICH.route&&ICH.route.page==='settings')ICH.render()}catch(_){}}
Voice.settingsHtml=(row,sw)=>{if(!devs){devs=[];listDevs()}const cur=S().pref('voice.inDev','');
  return '<h2>Voice & Video</h2><div class="scope-note">'+icon('info',16)+' Voice goes straight between your devices (peer-to-peer). Nothing is recorded or stored. Your browser asks for the microphone the first time you join a voice channel.</div>'+
    row('Microphone','Used the next time you join a voice channel.','<select class="input sm" data-vdev>'+'<option value="">Default</option>'+devs.map((d,i)=>'<option value="'+esc(d.deviceId)+'"'+(d.deviceId===cur?' selected':'')+'>'+esc(d.label||('Microphone '+(i+1)))+'</option>').join('')+'</select>')+
    row('Output volume','How loud other people are.','<input type="range" min="0" max="100" value="'+S().pref('voice.out',80)+'" data-act="rangePref" data-id="voice.out" aria-label="Output volume">')+
    row('Noise suppression','Filters out background noise (fans, typing).',sw('voice.ns',true))+
    row('Echo cancellation','Always on, so people on speakers don\u2019t hear themselves.','<span class="muted sm">On</span>')+
    row('If voice won\u2019t connect','Some school networks block direct calls. The site owner can add a relay (TURN) server in config.js.','')};
document.addEventListener('change',e=>{const t=e.target;if(t&&t.hasAttribute&&t.hasAttribute('data-vdev'))S().setPref('voice.inDev',t.value)});
document.addEventListener('input',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.id==='voice.out'){const v=Math.max(0,Math.min(1,(+t.value||0)/100));VS.peers.forEach(p=>{if(p.audio)p.audio.volume=v})}});
Voice._state=VS;
})();
