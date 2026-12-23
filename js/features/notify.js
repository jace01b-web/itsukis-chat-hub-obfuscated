/* js/features/notify.js - v1.7 Discord-style server dropdown, mute menus and Notification Settings.
 * A muted server/channel/DM never shows the white unread pill or bold name (mentions still count unless set to Nothing). */
(function(){
'use strict';
const ICH=window.ICH,{$,esc,icon}=ICH,S=()=>ICH.Store,A=ICH.actions,ui=ICH.ui;
const DUR=[['For 15 Minutes',15*60e3],['For 1 Hour',3600e3],['For 3 Hours',3*3600e3],['For 8 Hours',8*3600e3],['For 24 Hours',24*3600e3],['Until I turn it back on',0]];
const left=id=>{const l=S().muteLeft(id);if(l===Infinity)return 'Muted';if(!l)return '';const h=Math.floor(l/3600e3),m=Math.ceil(l%3600e3/60e3);return 'Muted for '+(h?h+'h ':'')+(m&&h<10?m+'m':'')};
function muteItem(id,noun){const on=S().notifMuted(id)&&S().notifOf(id).muted!=null;
  if(on)return {label:'Unmute '+noun,icon:'bell',desc:left(id),onClick:()=>{S().unmuteNotif(id);ICH.toast(noun+' unmuted','ok')}};
  return {label:'Mute '+noun,icon:'belloff',sub:DUR.map(([l,ms])=>({label:l,onClick:()=>{S().muteNotif(id,ms);ICH.toast(noun+' muted','ok')}}))}}
const lvlItems=(id,sid)=>{const cur=S().notifOf(id).level||(sid&&sid!==id?'default':'all');
  return (sid&&sid!==id?[['default','Use Server Default']]:[]).concat([['all','All Messages'],['mentions','Only @mentions'],['nothing','Nothing']]).map(([k,l])=>({label:l,checked:cur===k,onClick:()=>S().setNotif(id,{level:k==='default'?null:k})}))};
function copyMenu(s){return [{label:'Copy Server ID',icon:'id',onClick:()=>ICH.copy(s.id).then(()=>ICH.toast('Copied ID','ok'))},{label:'Copy Server Name',icon:'text',onClick:()=>ICH.copy(s.name).then(()=>ICH.toast('Copied name','ok'))}]}
function leave(s){return async()=>{if(await ICH.modal.confirm({title:'Leave ‘'+s.name+'’',text:'Are you sure you want to leave '+s.name+'? You won’t be able to rejoin this server unless you are re-invited.',ok:'Leave Server',danger:true})){const r=S().leaveServer(s.id);if(r.ok){ICH.toast('You left '+s.name);if(ICH.route.a===s.id)ICH.go('friends/online')}else ICH.toast(r.error,'err')}}}
const hideMuted=sid=>!!S().pref('hideMuted',{})[sid];
const toggleHideMuted=sid=>{const h=Object.assign({},S().pref('hideMuted',{}));h[sid]?delete h[sid]:h[sid]=true;S().setPref('hideMuted',h)};
/* ---------- the server name dropdown (Discord order) ---------- */
A.serverMenu=el=>{const sid=el.dataset.id,me=S().meId(),s=S().server(sid);if(!s)return;const can=p=>S().can(sid,me,p),off=!!s.official;
  el.classList.add('open');
  ICH.menu.openFor(el,[
   {label:'Server Boost',icon:'boost',onClick:()=>ICH.go('server/'+sid+'/@boosts')},{sep:1},
   {label:'Invite to Server',icon:'userplus',disabled:!can('createInvite'),onClick:()=>ICH.Servers.inviteModal(sid)},
   (can('manageServer')||can('manageRoles')||can('ban'))&&{label:'Server Settings',icon:'settings',onClick:()=>ICH.go('serversettings/'+sid+'/overview')},
   can('manageChannels')&&!off&&{label:'Create Channel',icon:'plus',onClick:()=>ICH.Servers.channelModal(sid)},
   can('manageChannels')&&!off&&{label:'Create Category',icon:'chlist',onClick:()=>ICH.Servers.channelModal(sid,null,'category')},
   {label:'Events',icon:'calendar',onClick:()=>ICH.go('server/'+sid+'/@events')},{label:'Server Shop',icon:'shop',onClick:()=>ICH.go('server/'+sid+'/@shop')},{label:'Members',icon:'friends',onClick:()=>ICH.go('server/'+sid+'/@members')},{sep:1},
   {label:'Notification Settings',icon:'bell',onClick:()=>notifModal(sid)},
   {label:'Hide Muted Channels',checked:hideMuted(sid),onClick:()=>toggleHideMuted(sid)},{sep:1},
   {label:'Edit Per-server Profile',icon:'edit',disabled:!can('changeNickname'),onClick:async()=>{const v=await ICH.modal.prompt({title:'Edit Per-server Profile',label:'Server Nickname',value:(S().member(sid,me)||{}).nick||'',max:32,placeholder:S().displayName(me)});if(v!==null)S().setNick(sid,me,v)}},
   !off&&s.ownerId!==me&&{sep:1},!off&&s.ownerId!==me&&{label:'Leave Server',icon:'logout',danger:true,onClick:leave(s)},
   !off&&s.ownerId!==me&&{label:'Report Server',icon:'flag',danger:true,onClick:()=>ICH.Reports&&ICH.Reports.open('s',sid)},
   !off&&s.ownerId!==me&&String(S().meId())===String(ICH.SUPER_ID||'3000')&&{label:'Delete Server',icon:'trash',danger:true,onClick:()=>ICH.Reports&&ICH.Reports.deleteServer(sid)},{sep:1},
   {label:'Copy Server Info',icon:'info',sub:copyMenu(s)}],{cls:'srvmenu'});
  const t=setInterval(()=>{if(!document.querySelector('.menu.srvmenu')){el.classList.remove('open');clearInterval(t)}},150)};
/* ---------- right-click a server icon ---------- */
ICH.ctx.server=(id,e)=>{const s=S().server(id),me=S().meId();if(!s)return;const off=!!s.official;
  ICH.menu.open([{label:'Mark As Read',icon:'check',onClick:()=>S().channels(id).forEach(c=>S().markRead(c.id))},{sep:1},
    {label:'Invite to Server',icon:'userplus',disabled:!S().can(id,me,'createInvite'),onClick:()=>ICH.Servers.inviteModal(id)},{sep:1},
    muteItem(id,'Server'),{label:'Notification Settings',icon:'bell',sub:lvlItems(id).concat([{sep:1},{label:'More settings…',onClick:()=>notifModal(id)}])},{label:'Hide Muted Channels',checked:hideMuted(id),onClick:()=>toggleHideMuted(id)},{sep:1},
    (S().can(id,me,'manageServer')||S().can(id,me,'manageRoles'))&&{label:'Server Settings',icon:'settings',onClick:()=>ICH.go('serversettings/'+id+'/overview')},
    {label:'Move Up',icon:'up',onClick:()=>S().moveServer(id,-1)},{label:'Move Down',icon:'down',onClick:()=>S().moveServer(id,1)},
    !off&&s.ownerId!==me&&{sep:1},!off&&s.ownerId!==me&&{label:'Leave Server',icon:'logout',danger:true,onClick:leave(s)},
    !off&&s.ownerId!==me&&{label:'Report Server',icon:'flag',danger:true,onClick:()=>ICH.Reports&&ICH.Reports.open('s',id)},
    !off&&s.ownerId!==me&&String(S().meId())===String(ICH.SUPER_ID||'3000')&&{label:'Delete Server',icon:'trash',danger:true,onClick:()=>ICH.Reports&&ICH.Reports.deleteServer(id)},{sep:1},
    {label:'Copy Server ID',icon:'id',onClick:()=>ICH.copy(id).then(()=>ICH.toast('Copied ID','ok'))}],e.clientX,e.clientY)};
/* ---------- right-click a channel / category: real muting ---------- */
const _ch=ICH.ctx.channel;
ICH.ctx.channel=(id,e)=>{const c=S().channel(id);if(!c)return _ch(id,e);const me=S().meId(),sid=c.serverId,mg=S().can(sid,me,'manageChannels'),cat=c.type==='category';
  ICH.menu.open([!cat&&{label:'Mark As Read',icon:'check',onClick:()=>S().markRead(id)},cat&&{label:'Mark As Read',icon:'check',onClick:()=>S().channels(sid).filter(x=>x.parent===id).forEach(x=>S().markRead(x.id))},{sep:1},
   !cat&&{label:S().isFavorite(id)?'Remove from Favorites':'Add to Favorites',icon:'star',onClick:()=>{const r=S().toggleFavorite('channel',id);ICH.toast(r.on?'Added to Favorites':'Removed from Favorites','ok')}},
   muteItem(id,cat?'Category':'Channel'),!cat&&c.type!=='voice'&&{label:'Notification Settings',icon:'bell',sub:lvlItems(id,sid)},{sep:1},
   {label:cat?'Edit Category':'Edit Channel',icon:'settings',disabled:!mg,onClick:()=>ICH.Servers.editChannel(id)},{label:'Move Up',icon:'up',disabled:!mg,onClick:()=>S().moveChannel(id,-1)},{label:'Move Down',icon:'down',disabled:!mg,onClick:()=>S().moveChannel(id,1)},
   mg&&{label:cat?'Delete Category':'Delete Channel',icon:'trash',danger:true,onClick:async()=>{if(await ICH.modal.confirm({title:'Delete '+(cat?'Category':'Channel'),text:'Are you sure you want to delete '+(cat?'':'#')+c.name+'? This cannot be undone.',ok:'Delete',danger:true})){const r=S().deleteChannel(id);if(!r.ok)ICH.toast(r.error,'err');else if(ICH.route.b===id)ICH.go('server/'+sid)}}},{sep:1},
   {label:'Copy Link',icon:'link',onClick:()=>ICH.copy(location.origin+location.pathname+'#/server/'+sid+'/'+id).then(()=>ICH.toast('Copied link','ok'))},{label:'Copy Channel ID',icon:'id',onClick:()=>ICH.copy(id).then(()=>ICH.toast('Copied ID','ok'))}],e.clientX,e.clientY)};
/* ---------- right-click a DM: add Mute ---------- */
const _dm=ICH.ctx.dm;
ICH.ctx.dm=(id,e)=>{_dm(id,e);const m=document.querySelector('.menu:not(.sub)');if(!m)return;const d=ICH.IDB.get('dms',id);if(!d)return;
  const noun=d.type==='group'?'Conversation':'@'+S().displayName(S().dmOther(d)),it=muteItem(id,d.type==='group'?'Conversation':'DM');
  const b=document.createElement('div');b.className='mi';b.tabIndex=-1;b.innerHTML='<span class="ml"><span class="mt">'+esc(it.label.replace(/DM$/,noun))+'</span>'+(it.desc?'<span class="md">'+esc(it.desc)+'</span>':'')+'</span><span class="mic">'+icon(it.icon,16)+'</span>';
  b.onclick=()=>{ICH.menu.close&&ICH.menu.close();if(it.sub){S().muteNotif(id,0);ICH.toast('Muted','ok')}else it.onClick()};
  const seps=m.querySelectorAll('.msep');(seps[0]?seps[0]:m.lastChild).after(b)};
/* ---------- the bell in a channel header ---------- */
A.chNotif=el=>{const c=S().channel(ICH.route.b);if(!c)return;const sid=c.serverId;
  ICH.menu.openFor(el,[muteItem(c.id,'Channel'),{sep:1}].concat(lvlItems(c.id,sid)),{align:'right'})};
/* ---------- Notification Settings modal (server) ---------- */
function notifModal(sid){const s=S().server(sid);if(!s)return;const n=S().notifOf(sid),lvl=n.level||'all';
  const radio=(k,l,d)=>'<label class="nm-radio'+(lvl===k?' on':'')+'"><input type="radio" name="nmLvl" value="'+k+'"'+(lvl===k?' checked':'')+'><span class="rdot"></span><span><b>'+l+'</b>'+(d?'<small>'+d+'</small>':'')+'</span></label>';
  const tg=(id,l,d,on)=>'<div class="nm-tg"><div><b>'+l+'</b>'+(d?'<small>'+d+'</small>':'')+'</div><label class="switch"><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'><span></span></label></div>';
  ICH.modal.open({title:'Notification Settings',sub:esc(s.name),cls:'notif-modal',
    html:tg('nmMute','Mute '+esc(s.name),'Muting a server prevents unread indicators and notifications from appearing unless you are mentioned.',S().notifMuted(sid))+
      '<select class="input nm-dur" id="nmDur"'+(S().notifMuted(sid)?'':' hidden')+'>'+DUR.map(([l,ms])=>'<option value="'+ms+'"'+(n.muted===true&&!ms?' selected':'')+'>'+l+'</option>').join('')+'</select>'+(S().notifMuted(sid)&&left(sid)!=='Muted'?'<p class="muted sm">'+esc(left(sid))+'</p>':'')+
      '<h4 class="nm-h">Server Notification Settings</h4>'+radio('all','All Messages')+radio('mentions','Only @mentions')+radio('nothing','Nothing')+
      '<div class="nm-sep"></div>'+tg('nmEvery','Suppress @everyone and @here','',!!n.noEveryone)+tg('nmRoles','Suppress All Role @mentions','',!!n.noRoles)+tg('nmHide','Hide Muted Channels','Muted channels disappear from the channel list until you open them from search.',hideMuted(sid)),
    footer:'<button class="btn primary" data-close>Done</button>',
    mount:el=>{const m=$('#nmMute',el),d=$('#nmDur',el);
      m.onchange=()=>{d.hidden=!m.checked;m.checked?S().muteNotif(sid,+d.value):S().unmuteNotif(sid)};
      d.onchange=()=>{if(m.checked)S().muteNotif(sid,+d.value)};
      el.querySelectorAll('input[name=nmLvl]').forEach(r=>r.onchange=()=>{S().setNotif(sid,{level:r.value==='all'?null:r.value});el.querySelectorAll('.nm-radio').forEach(x=>x.classList.toggle('on',x.contains(r)))});
      $('#nmEvery',el).onchange=e=>S().setNotif(sid,{noEveryone:e.target.checked||null});
      $('#nmRoles',el).onchange=e=>S().setNotif(sid,{noRoles:e.target.checked||null});
      $('#nmHide',el).onchange=()=>toggleHideMuted(sid)}})}
ICH.Notify={notifModal,muteItem};
/* muted-until timers expire on their own: re-render once a minute so pills come back */
setInterval(()=>{const all=S().pref&&S().meId()?S().pref('notifSet',{}):{};if(Object.values(all).some(n=>typeof n.muted==='number'&&n.muted<=Date.now()&&n.muted>Date.now()-61000))ICH.refresh(['*'])},60000);
})();
