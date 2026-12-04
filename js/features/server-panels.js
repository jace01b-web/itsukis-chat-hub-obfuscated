/* js/features/server-panels.js - the server sidebar nav rows (v1.2): Events, Channels & Roles, Server Shop,
 * Members, Server Boosts. Routes: #/server/<sid>/@events | @channels | @shop | @members | @boosts.
 * All data goes through ICH.Store (events store, hidden-channel pref, boosts on the server record). */
(function(){
'use strict';
const ICH=window.ICH,{$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
const TITLES={events:['calendar','Events'],channels:['chlist','Channels & Roles'],shop:['shop','Server Shop'],members:['friends','Members'],boosts:['boost','Server Boosts']};
const P=ICH.ServerPanels={
  top(s,k){const t=TITLES[k]||TITLES.events;return '<div class="tb-left">'+icon(t[0],22)+'<h1>'+t[1]+'</h1></div>'},
  main(s,k){const f=({events,channels,shop,members,boosts})[k];return '<div class="spanel">'+(f?f(s):ui.empty('compass','Not found',''))+'</div>'}
};
/* honest payments notice, shared with Nitro / Shop / Boosts */
ICH.noPayments=function(what){ICH.modal.open({cls:'sm pay-modal',raw:true,html:'<div class="fp-body"><div class="fp-ic">'+icon('lock',44)+'</div><h2>Payments aren’t connected</h2><p>'+esc(what||'This purchase')+' can’t be bought in the preview. No payment method is connected and nothing was charged or granted.</p></div><div class="modal-foot"><button class="btn primary" data-close autofocus>Got it</button></div>'})};
const fmt=t=>{const d=new Date(t);return d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})+' • '+ICH.time(t)};
function events(s){
  const me=S().meId(),can=S().can(s.id,me,'manageEvents'),list=S().events(s.id),up=list.filter(e=>e.at>Date.now()-36e5),past=list.filter(e=>e.at<=Date.now()-36e5);
  const card=e=>{const ch=e.channelId&&S().channel(e.channelId),mine=(e.interested||[]).includes(me);
    return '<article class="evcard" data-ev="'+e.id+'"><div class="ev-when">'+icon('calendar',16)+' '+fmt(e.at)+'</div><h3>'+esc(e.name)+'</h3>'+(e.desc?'<p>'+esc(e.desc)+'</p>':'')+
      '<div class="ev-meta">'+(ch?icon('speaker',16)+' '+esc(ch.name):e.location?icon('globe',16)+' '+esc(e.location):'')+'<span>'+icon('friends',16)+' '+(e.interested||[]).length+' interested</span></div>'+
      '<div class="ev-acts"><button class="btn sm '+(mine?'success':'secondary')+'" data-act="evInterested" data-id="'+e.id+'">'+icon(mine?'check':'bell',16)+(mine?'Interested':'Mark Interested')+'</button>'+((e.by===me||can)?'<button class="btn sm ghost" data-act="evDelete" data-id="'+e.id+'">Cancel Event</button>':'')+'</div></article>'};
  return '<div class="sp-head"><div><h2>'+up.length+' Event'+(up.length===1?'':'s')+'</h2><p class="muted">Scheduled hangouts, game nights and calls for '+esc(s.name)+'.</p></div>'+(can?'<button class="btn primary" data-act="evCreate" data-id="'+s.id+'">'+icon('plus',16)+'Create Event</button>':'')+'</div>'+
    (up.length?'<div class="evlist">'+up.map(card).join('')+'</div>':ui.empty('calendar','There are no upcoming events.',can?'Schedule an event for any planned activity in your server.':'When a moderator schedules something, it shows up here.'))+
    (past.length?'<h4 class="sp-sub">Past</h4><div class="evlist past">'+past.map(card).join('')+'</div>':'');
}
A.evCreate=el=>{const sid=el.dataset.id,voices=S().channels(sid).filter(c=>c.type==='voice');
  const d=new Date(Date.now()+864e5);d.setMinutes(0,0,0);const local=new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,16);
  ICH.modal.open({title:'Create Event',sub:'Members are notified in the Events list.',cls:'sm',html:'<label class="lbl" for="evName">Event Topic</label><input class="input" id="evName" maxlength="100" autofocus placeholder="What’s your event?">'+
    '<label class="lbl" for="evAt">Start Date &amp; Time</label><input class="input" id="evAt" type="datetime-local" value="'+local+'">'+
    '<label class="lbl" for="evCh">Where</label><select class="input" id="evCh"><option value="">Somewhere else</option>'+voices.map(c=>'<option value="'+c.id+'">🔊 '+esc(c.name)+'</option>').join('')+'</select>'+
    '<label class="lbl" for="evLoc">Location (if somewhere else)</label><input class="input" id="evLoc" maxlength="100" placeholder="Add a location, link or something">'+
    '<label class="lbl" for="evDesc">Description</label><textarea class="input" id="evDesc" rows="3" maxlength="1000"></textarea><p class="ferr" id="evErr"></p>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>Create Event</button>',
    mount:(m,close)=>{m.querySelector('[data-ok]').onclick=()=>{const r=S().createEvent(sid,{name:$('#evName').value,at:new Date($('#evAt').value).getTime(),channelId:$('#evCh').value,location:$('#evLoc').value,desc:$('#evDesc').value});
      if(!r.ok){$('#evErr').textContent=r.error;return}close();ICH.toast('Event created','ok')}}})};
A.evInterested=el=>{const r=S().toggleInterested(el.dataset.id);if(!r.ok)ICH.toast(r.error,'err')};
A.evDelete=async el=>{if(await ICH.modal.confirm({title:'Cancel Event?',text:'The event is removed for everyone in this server.',ok:'Cancel Event',danger:true,cancel:'Never mind'})){const r=S().deleteEvent(el.dataset.id);if(!r.ok)ICH.toast(r.error,'err')}};
function channels(s){
  const hidden=S().hiddenChannels(),chs=S().channels(s.id),cats=chs.filter(c=>c.type==='category'),me=S().meId();
  const row=c=>{const h=hidden.includes(c.id);return '<div class="cr-row'+(h?' off':'')+'">'+icon(c.type==='voice'?'speaker':c.type==='announce'?'mega':'hash',20)+'<div><b>'+esc(c.name)+'</b>'+(c.topic?'<small>'+esc(c.topic)+'</small>':'')+'</div><label class="cr-tog"><span>'+(h?'Hidden':'Shown')+'</span>'+ui.toggle(!h,'crToggle',c.id)+'</label></div>'};
  const loose=chs.filter(c=>!c.parent&&c.type!=='category');
  const roles=S().roles(s.id).filter(r=>r.pos>0),mine=new Set((S().member(s.id,me)||{}).roles||[]);
  return '<div class="sp-head"><div><h2>Channels &amp; Roles</h2><p class="muted">Choose which channels show up in your sidebar. Hidden channels are only hidden for you.</p></div><button class="btn secondary" data-act="crShowAll" data-id="'+s.id+'">Show All</button></div>'+
    '<section class="sp-sec"><h4 class="sp-sub">Browse Channels</h4>'+(loose.length?loose.map(row).join(''):'')+cats.map(cat=>'<div class="cr-cat">'+esc(cat.name)+'</div>'+chs.filter(c=>c.parent===cat.id).map(row).join('')).join('')+'</section>'+
    '<section class="sp-sec"><h4 class="sp-sub">Roles</h4>'+(roles.length?roles.map(r=>{const n=S().membersOf(s.id).filter(m=>(m.roles||[]).includes(r.id)).length;return '<div class="cr-row role"><i class="rdot" style="background:'+esc(r.color||'#99aab5')+'"></i><div><b>'+esc(r.name)+'</b>'+(r.desc?'<small>'+esc(r.desc)+'</small>':'')+'</div><span class="muted sm">'+n+' member'+(n===1?'':'s')+(mine.has(r.id)?' • <b class="you">You</b>':'')+'</span></div>'}).join(''):'<p class="muted">This server only has @everyone.</p>')+'</section>';
}
A.crToggle=el=>{const id=el.dataset.id,hid=S().hiddenChannels().includes(id);S().setChannelHidden(id,!hid)};
A.crShowAll=el=>{S().channels(el.dataset.id).forEach(c=>S().setChannelHidden(c.id,false));ICH.toast('All channels shown','ok')};
function shop(s){return '<div class="soon">'+'<div class="soon-art">'+icon('shop',56)+'</div><span class="chip soon-chip">COMING SOON</span><h2>Server Shop</h2><p>Server subscriptions and premium roles for '+esc(s.name)+' aren’t available in the preview yet. Nothing here can be bought.</p></div>'}
function members(s){
  const q=(P.mq||'').toLowerCase(),list=S().membersOf(s.id).map(m=>({m,u:S().user(m.userId)})).filter(x=>x.u&&(!q||(S().displayName(x.u.id)+' '+x.u.username).toLowerCase().includes(q))).sort((a,b)=>a.m.joinedAt-b.m.joinedAt);
  return '<div class="sp-head"><div><h2>Members</h2><p class="muted">'+S().membersOf(s.id).length+' members in '+esc(s.name)+'</p></div><div class="tsearch big"><input id="spMq" placeholder="Search members" value="'+esc(P.mq||'')+'" aria-label="Search members">'+icon('search',16)+'</div></div>'+
    '<div class="mtable"><div class="mt-h"><span>Name</span><span>Member Since</span><span>Roles</span></div>'+list.map(x=>{const rs=S().memberRoles(s.id,x.u.id);
      return '<div class="mt-r" data-act="profile" data-id="'+x.u.id+'" data-sid="'+s.id+'" data-ctx="member:'+s.id+':'+x.u.id+'" role="button" tabindex="0"><span class="mt-n">'+ui.avatar(x.u,32,{status:true})+'<span><b>'+ui.name(x.u,{nick:x.m.nick})+(s.ownerId===x.u.id?'<span class="crown">'+icon('crown',14)+'</span>':'')+'</b><small>'+esc(x.u.username)+'</small></span></span><span class="muted">'+ICH.dateLong(x.m.joinedAt)+'</span><span class="mt-roles">'+(rs.length?rs.map(r=>'<span class="rolechip"><i style="background:'+esc(r.color||'#99aab5')+'"></i>'+esc(r.name)+'</span>').join(''):'<span class="muted sm">No roles</span>')+'</span></div>'}).join('')+(list.length?'':'<p class="muted pad">No members match.</p>')+'</div>';
}
document.addEventListener('input',ICH.debounce(e=>{if(e.target.id==='spMq'){P.mq=e.target.value;const pos=e.target.selectionStart;ICH.render();const i=$('#spMq');if(i){i.focus();i.setSelectionRange(pos,pos)}}},180));
const LEVELS=[[0,'No Level',[]],[2,'Level 1',['100 emoji slots','128 Kbps audio','Animated server icon','Custom invite background']],[7,'Level 2',['150 emoji slots','256 Kbps audio','Server banner','50 MB uploads for everyone','Custom role icons']],[14,'Level 3',['250 emoji slots','384 Kbps audio','100 MB uploads for everyone','Animated server banner','Vanity URL']]];
function boosts(s){
  const b=s.boosts||0,lvl=S().boostLevel(s.id),next=LEVELS[Math.min(3,lvl+1)];
  const pct=lvl>=3?100:Math.round((lvl+(b-LEVELS[lvl][0])/(next[0]-LEVELS[lvl][0]))/3*100);
  return '<div class="boost-hero"><div class="bh-ic">'+icon('boost',40)+'</div><div><h2>'+esc(s.name)+'</h2><p>'+b+' Boost'+(b===1?'':'s')+' • '+LEVELS[lvl][1]+'</p></div><button class="btn primary" data-act="boostServer" data-id="'+s.id+'">'+icon('boost',16)+'Boost This Server</button></div>'+
    '<div class="boost-bar"><div class="bb-track"><i style="width:'+pct+'%"></i></div><div class="bb-steps">'+LEVELS.slice(1).map(l=>'<span class="'+(b>=l[0]?'on':'')+'">'+l[1]+'<small>'+l[0]+' Boosts</small></span>').join('')+'</div></div>'+
    '<div class="perk-grid">'+LEVELS.slice(1).map((l,i)=>'<div class="perk-col'+(lvl>=i+1?' on':'')+'"><h4>'+icon('boost',16)+l[1]+(lvl>=i+1?'<span class="chip ok">UNLOCKED</span>':'')+'</h4><ul>'+l[2].map(p=>'<li>'+icon(lvl>=i+1?'check':'lock',14)+p+'</li>').join('')+'</ul></div>').join('')+'</div>'+
    '<p class="muted sm pad">'+(ICH.MODE==='online'?'Every <b>Nitro</b> member has 2 Server Boosts to put on any server (Settings → Server Boost to move them).':'Boost counts are local demo data.')+'</p>';
}
A.boostServer=()=>ICH.noPayments('Server Boosts');
})();
