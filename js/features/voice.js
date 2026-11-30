/* js/features/voice.js - voice channel UI. SIMULATED: no microphone, camera, screen capture or network is used. */
(function(){
'use strict';
const ICH=window.ICH,{$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions,v=ICH.voice;
const Voice=ICH.Voice={};
ICH.simVoice=chId=>{const c=S().channel(chId);if(!c)return[];return S().membersOf(c.serverId).map(m=>m.userId).filter(u=>u!==S().meId()&&S().presence(u)==='online').slice(0,2)};
Voice.join=function(chId){
  const c=S().channel(chId),me=S().meId();if(!c)return;
  if(S().isBanned(c.serverId,me))return ICH.toast('You are banned from this server','err');
  if(!S().can(c.serverId,me,'connect'))return ICH.toast('You don\u2019t have permission to connect to this channel','err');
  v.channel=chId;v.joinedAt=Date.now();v.cam=false;v.share=false;S().track('voice');ICH.go('server/'+c.serverId+'/'+chId);ICH.refresh(['*']);
};
Voice.main=function(c){
  const me=S().meId(),joined=v.channel===c.id,sid=c.serverId;
  const people=joined?[me].concat(ICH.simVoice(c.id)):[];
  const canSpeak=S().can(sid,me,'speak')&&!S().isMuted(sid,me),canVideo=S().can(sid,me,'video');
  let h='<div class="voice"><div class="v-banner">'+icon('info',16)+' Simulated voice channel \u2014 no audio, camera or screen is captured or transmitted in this preview.</div>';
  if(!joined)return h+'<div class="v-join"><div class="gicon big">'+icon('speaker',40)+'</div><h2>'+esc(c.name)+'</h2><p class="muted">No one is currently in voice. '+ (S().can(sid,me,'connect')?'Hop in!':'You don\u2019t have permission to connect.')+'</p><button class="btn success" data-act="joinVoice" data-id="'+c.id+'" '+(S().can(sid,me,'connect')?'':'disabled')+'>Join Voice</button></div></div>';
  h+='<div class="v-grid">'+people.map((u,i)=>{const U=S().user(u),isMe=u===me;return '<div class="vtile'+(!isMe&&i===1?' speaking':'')+'">'+(isMe&&v.share?'<div class="vshare">'+icon('monitor',48)+'<span>Screen share (simulated)</span></div>':isMe&&v.cam?'<div class="vcam">'+icon('video',48)+'<span>Camera preview (simulated)</span></div>':'<div class="vav">'+ui.avatar(U,96)+'</div>')+'<div class="vname">'+(isMe&&(v.mute||!canSpeak)?icon('micoff',14):'')+esc(S().displayName(u))+'</div></div>'}).join('')+'</div>';
  h+='<div class="v-ctl"><button class="vbtn'+(v.mute?' off':'')+'" data-act="toggleMute" aria-label="Mute" data-tip="'+(v.mute?'Unmute':'Mute')+'">'+icon(v.mute?'micoff':'mic',22)+'</button><button class="vbtn'+(v.deaf?' off':'')+'" data-act="toggleDeaf" aria-label="Deafen" data-tip="'+(v.deaf?'Undeafen':'Deafen')+'">'+icon(v.deaf?'deaf':'headphones',22)+'</button><button class="vbtn'+(v.cam?' on':'')+'" data-act="toggleCam" '+(canVideo?'':'disabled')+' aria-label="Camera" data-tip="Camera">'+icon('video',22)+'</button><button class="vbtn'+(v.share?' on':'')+'" data-act="toggleShare" '+(canVideo?'':'disabled')+' aria-label="Share screen" data-tip="Share Your Screen">'+icon('monitor',22)+'</button><button class="vbtn leave" data-act="leaveVoice" aria-label="Disconnect" data-tip="Disconnect">'+icon('phone',22)+'</button></div></div>';
  return h;
};
A.joinVoice=el=>Voice.join(el.dataset.id);
A.leaveVoice=()=>{v.channel=null;v.cam=v.share=false;ICH.refresh(['*']);ICH.render()};
A.toggleCam=()=>{v.cam=!v.cam;ICH.render()};A.toggleShare=()=>{v.share=!v.share;ICH.render()};
const prevMute=A.toggleMute,prevDeaf=A.toggleDeaf;A.toggleMute=()=>{prevMute();if(ICH.route.page==='server')ICH.render()};A.toggleDeaf=()=>{prevDeaf();if(ICH.route.page==='server')ICH.render()};
})();
