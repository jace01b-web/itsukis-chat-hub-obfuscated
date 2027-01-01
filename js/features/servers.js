/* js/features/servers.js - server page, member list, banned screen, create server, invites, channel editor,
 * discover, server settings (overview / roles+permissions / members+moderation / invites / bans / audit log). */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions,C=ICH.Catalog;
const V=ICH.Servers={};
/* ---------- server page ---------- */
function bannedScreen(s,b){
  return '<div class="banned"><div class="banned-card"><div class="banned-ic">'+icon('ban',44)+'</div><h2>You are banned from '+esc(s.name)+'</h2><p>This ban only applies to <b>this server</b>. Your ICH account, your DMs and your other servers are not affected.</p>'+
   '<dl><dt>Reason</dt><dd>'+esc(b.reason||'No reason given')+'</dd><dt>Banned</dt><dd>'+ICH.stamp(b.at)+'</dd><dt>Duration</dt><dd>'+(b.until?'Until '+ICH.stamp(b.until):'Permanent')+'</dd></dl><button class="btn primary" data-act="go" data-to="friends/online">Back to Friends</button></div></div>';
}
let srvDrawn='';const srvSig=sid=>{const s=S().server(sid),me=S().meId();return JSON.stringify([s?Object.assign({},s,{boosts:0,memberCount:0}):0,!!S().isBanned(sid,me),!!S().isMember(sid,me)])};
ICH.pages.server={patch:R=>!!(R.b&&R.b[0]==='@'),
  watch:['servers','members','channels','bans','roles','events','settings'],
  title:R=>{const s=S().server(R.a);return s?ui.srvIcon(s,16)+' '+esc(s.name):'Server'},docTitle:R=>{const s=S().server(R.a);return s?s.name:'Server'},
  top(R){const s=S().server(R.a);if(!s||(S().bannedScreen?S().bannedScreen(s.id,S().meId()):S().isBanned(s.id,S().meId()))||!S().isMember(s.id,S().meId()))return '';const c=S().channel(R.b);
    if(R.b&&R.b[0]==='@')return ICH.ServerPanels.top(s,R.b.slice(1));
    if(!c||c.type==='category')return '<div class="tb-left"><h1>'+esc(s.name)+'</h1></div>';
    if(c.type==='voice')return '<div class="tb-left">'+icon('speaker',22)+'<h1>'+esc(c.name)+'</h1>'+(ICH.MODE==='online'?(n=>n?'<span class="chip vc-n">'+n+' in voice</span>':'')(ICH.voiceOcc?ICH.voiceOcc(c.id).length:0):'<span class="chip sim">Simulated</span>')+'</div><div class="tb-right">'+ui.iconBtn('friends','toggleMembers','','Member List')+'</div>';
    return ICH.Chat.channelPage.top(R)},
  main(R){
    const s=S().server(R.a),me=S().meId();if(!s)return ui.empty('compass','Server not found','It may have been deleted.');
    if(S().bannedScreen?S().bannedScreen(s.id,me):S().isBanned(s.id,me))return bannedScreen(s,S().ban(s.id,me));
    if(!S().isMember(s.id,me))return '<div class="banned"><div class="banned-card"><h2>You are not in '+esc(s.name)+'</h2><p>Use an invite to join.</p><button class="btn primary" data-act="go" data-to="discover">Discover servers</button></div></div>';
    if(R.b&&R.b[0]==='@')return ICH.ServerPanels.main(s,R.b.slice(1));
    const c=S().channel(R.b);
    if(!c||c.type==='category'){const f=S().firstChannel(s.id);if(f){setTimeout(()=>ICH.go('server/'+s.id+'/'+f.id),0)}return ui.empty('hash','No channels','This server has no text channels yet.')}
    if(c.type==='voice')return ICH.Voice.main(c);
    return ICH.Chat.channelPage.main(R);
  },
  aside(R){const s=S().server(R.a);if(!s||(S().bannedScreen?S().bannedScreen(s.id,S().meId()):S().isBanned(s.id,S().meId()))||!S().isMember(s.id,S().meId()))return '';if(R.b&&R.b[0]==='@')return '';const c=S().channel(R.b);if(c&&c.type==='category')return '';return S().pref('memberAside',true)===false?'':V.memberList(s.id)},
  mount(R,page){srvDrawn=srvSig(R.a);const c=S().channel(R.b);if(c&&c.type!=='voice'&&S().isMember(R.a,S().meId())&&!(S().bannedScreen?S().bannedScreen(R.a,S().meId()):S().isBanned(R.a,S().meId())))ICH.Chat.channelPage.mount(R,page)},
  update(R,ch){const c=S().channel(R.b);if(!c||c.type==='voice'||(S().bannedScreen?S().bannedScreen(R.a,S().meId()):S().isBanned(R.a,S().meId())))return false;/* v1.26.1: "servers" also means a boost, a member count, a role somebody won or another server: the whole chat was built again for that
       (a third of a second on a Chromebook, again and again during the event). Now only when THIS server itself, or a ban of yours, changed. */
    if((ch.has('bans')||ch.has('servers')||ch.has('members'))&&srvSig(R.a)!==srvDrawn)return false;
    const r=ICH.Chat.channelPage.update(R,ch);if(ch.has('members')||ch.has('roles')||ch.has('mutes')){const a=$('#aside');if(a){try{const h=this.aside(R);if(a.__h!==h){const k=a.scrollTop;ICH.patchHTML?ICH.patchHTML(a,h):a.innerHTML=h;a.__h=h;a.hidden=!h;if(a.scrollTop!==k)a.scrollTop=k}}catch(e){console.error('[ich] side panel',e)}}}return r}
};
/* v1.30.2: like Discord. Everybody is counted, each group goes by name (signs, 0-9, a-z), and the offline group scrolls through everyone:
   only the rows on screen exist (VW = which ones), the rest is empty space of the right height. */
const ROW=42;let VW={sid:'',a:0,n:40},vT=0,wT=0,vNew=[];
const isICH=sid=>ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.roster&&sid===ICH.Remote.OFFICIAL;
const nmKey=n=>String(n||'').replace(/^[\s\u200b-\u200f\u2060\ufeff]+/,'').toLowerCase();
/* everyone in a server: [{id,m,u,name}], sorted by name */
V.everyone=function(sid){const RM=ICH.Remote,D=ICH.IDB;
  if(isICH(sid)){RM.wantOnline();return RM.roster().map(x=>({id:x.id,name:x.name,m:D.get('members',sid+':'+x.id)||{userId:x.id,roles:[],nick:''},u:D.get('users',x.id)||null}))}
  return S().membersOf(sid).map(m=>{const u=S().user(m.userId);return {id:m.userId,m,u,name:u?m.nick||S().displayName(m.userId):''}}).filter(x=>x.u).map(x=>(x.k=nmKey(x.name),x)).sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:String(a.id)<String(b.id)?-1:1)};
/* how many members, or null while the list is still loading */
V.total=sid=>isICH(sid)?(l=>ICH.Remote.rosterReady()?l.length:null)(ICH.Remote.roster()):S().membersOf(sid).length;
V.memberList=function(sid){
  const ms=V.everyone(sid),groups=[],used=new Set(),on=[],off=[],owner=(S().server(sid)||{}).ownerId;
  if(VW.sid!==sid)VW={sid,a:0,n:40};
  ms.forEach(x=>(x.u&&S().presence(x.u)!=='offline'?on:off).push(x));
  S().roles(sid).filter(r=>r.pos>0&&r.hoist).forEach(r=>{const l=on.filter(x=>!used.has(x.id)&&(x.m.roles||[]).includes(r.id));l.forEach(x=>used.add(x.id));if(l.length)groups.push([r.name+' \u2014 '+l.length,l,r.color,r])});
  const rest=on.filter(x=>!used.has(x.id));if(rest.length)groups.push(['Online \u2014 '+rest.length,rest]);
  const row0=x=>{const tr=S().memberRoles(sid,x.u.id).filter(r=>r.color)[0],col=(tr||{}).color,muted=S().isMuted(sid,x.u.id);
    const np=x.u.nameplate&&x.u.nameplate!=='none'&&S().presence(x.u)!=='offline';return '<div class="mrow'+(S().presence(x.u)==='offline'?' off':'')+(np?' np np-'+x.u.nameplate:'')+'" data-act="profile" data-id="'+x.u.id+'" data-sid="'+sid+'" data-ctx="member:'+sid+':'+x.u.id+'">'+(np?ui.nameplateBg(x.u.nameplate):'')+ui.avatar(x.u,32,{status:true,lite:true})+'<div class="mr-t"><span class="mr-n" style="'+(col?'color:'+col:'')+'">'+ui.roleName(x.u,{nick:x.m.nick},tr)+ui.tag(x.u)+(x.u.bot?'<span class="botTag">BOT</span>':'')+(owner===x.u.id?'<span class="crown" data-tip="Server Owner">'+icon('crown',14)+'</span>':'')+(muted?'<span class="mutedic" data-tip="Muted in this server">'+icon('micoff',13)+'</span>':'')+'</span>'+(x.u.activity&&S().presence(x.u)!=='offline'?'<small>'+(x.u.activity.type==='listening'?ui.lisLine(x.u):esc(x.u.activity.name))+'</small>':'')+'</div></div>'};
  /* v1.18.10: one member that can't be drawn gets a plain row instead of taking the whole list down */
  const row=x=>{try{return row0(x)}catch(e){console.error('[ich] member row',x&&x.u&&x.u.id,e);const id=esc(String(x.u.id));
    return '<div class="mrow" data-act="profile" data-id="'+id+'" data-sid="'+esc(sid)+'"><span class="av" style="--s:32px"></span><div class="mr-t"><span class="mr-n">'+esc(String(x.u.username||('user'+x.u.id)))+'</span></div></div>'}};
  /* v1.10: a big server has thousands of members; drawing them all froze weak laptops. Show the first rows of each group. */
  const cap=150,head=g=>'<div class="mg-h" style="'+(g[2]?'color:'+g[2]:'')+'">'+(g[3]&&ui.roleFx?ui.roleFx('<span>'+esc(g[0])+'</span>',g[3]):esc(g[0]))+'</div>';
  let h=groups.map(g=>head(g)+g[1].slice(0,cap).map(row).join('')+(g[1].length>cap?'<div class="mg-more muted" style="padding:4px 16px;font-size:12px">and '+(g[1].length-cap)+' more\u2026</div>':'')).join('');
  if(off.length){const a=Math.max(0,Math.min(VW.a,off.length-1)),l=off.slice(a,a+VW.n);
    vNew=l.filter(x=>!x.u).map(x=>x.id);
    h+=head(['Offline'+(isICH(sid)&&!ICH.Remote.rosterReady()?'':' \u2014 '+off.length)])+'<div class="mg-virt" data-id="mgOff" data-n="'+off.length+'" style="height:'+off.length*ROW+'px;padding-top:'+a*ROW+'px">'+
      l.map(x=>row(x.u?x:Object.assign({},x,{u:ICH.Remote.stubUser(x.id,x.name),m:Object.assign({},x.m,{nick:x.name})}))).join('')+'</div>'}
  if(!vT)vT=requestAnimationFrame(vCheck);
  return '<div class="members" data-keep="members">'+h+'</div>';
};
/* after a scroll or a redraw: are the offline rows on screen the ones that exist? */
function vCheck(){vT=0;const as=$('#aside'),el=as&&as.querySelector('.mg-virt');if(!el||as.hidden)return;
  const N=+el.dataset.n,r=el.getBoundingClientRect(),v=as.getBoundingClientRect(),rh=r.height/N;if(!rh||!v.height)return;
  const a=Math.max(0,Math.min(N,Math.floor((v.top-r.top)/rh))),z=Math.max(0,Math.min(N,Math.ceil((v.bottom-r.top)/rh)));
  if(z>a&&(a<VW.a||z>VW.a+VW.n)){VW={sid:VW.sid,a:Math.max(0,a-15),n:z-a+30};
    const pg=ICH.pages.server,R=ICH.route;if(ICH.currentPage===pg)try{const h=pg.aside(R),m=as.querySelector('.members'),t=m.scrollTop;if(as.__h!==h){ICH.patchHTML(as,h);as.__h=h;if(m.isConnected&&m.scrollTop!==t)m.scrollTop=t}}catch(e){console.error('[ich] member list',e)}}
  /* stopped here: load the profiles of the people you're looking at */
  clearTimeout(wT);if(vNew.length&&z>a)wT=setTimeout(()=>{if($('#aside .mg-virt'))vNew.forEach(id=>ICH.Remote.wantUser(id))},200)}
document.addEventListener('scroll',e=>{const t=e.target;if(!vT&&t&&t.nodeType===1&&(t.id==='aside'||t.classList.contains('members')))vT=requestAnimationFrame(vCheck)},{capture:true,passive:true});
window.addEventListener('resize',()=>{if(!vT)vT=requestAnimationFrame(vCheck)},{passive:true});
ICH.ctx.member=(arg,e)=>{
  const [sid,uid]=arg.split(':'),me=S().meId(),u=S().user(uid);if(!u)return memberMenu(sid,uid,e);memberMenu(sid,uid,e)};
V.memberMenu=(sid,uid,e)=>memberMenu(sid,uid,e);
function memberMenu(sid,uid,e){
  const me=S().meId(),u=S().user(uid),muted=S().isMuted(sid,uid),canMod=S().canManageMember(sid,me,uid);
  const canRoles=S().can(sid,me,'manageRoles')&&(canMod||uid===me);/* v1.15.2: your own roles too (below your highest), like Discord */
  ICH.menu.open([{label:'Profile',icon:'user',onClick:()=>ICH.Profile.openFull(u)},uid!==me&&{label:'Message',icon:'chat',onClick:()=>A.msgUser({dataset:{id:uid}})},{sep:1},
    {label:'Change Nickname',icon:'edit',onClick:async()=>{const v=await ICH.modal.prompt({title:'Change nickname',label:'Nickname',value:(S().member(sid,uid)||{}).nick||'',max:32});if(v!==null){const r=S().setNick(sid,uid,v);if(!r.ok)ICH.toast(r.error,'err')}}},
    {label:'Roles',icon:'shield',disabled:!canRoles,sub:S().roles(sid).filter(r=>r.pos>0).map(r=>({label:r.name,dot:r.color||'#99aab5',checked:S().member(sid,uid)&&S().member(sid,uid).roles.includes(r.id),keepOpen:false,onClick:()=>{const has=S().member(sid,uid).roles.includes(r.id),x=S().assignRole(sid,uid,r.id,!has);if(!x.ok)ICH.toast(x.error,'err')}}))},{sep:1},
    ICH.Voice&&ICH.Voice.modItems?ICH.Voice.modItems(sid,uid):[],/* v1.22.4: Server Mute / Server Deafen / Disconnect */
    (()=>{const off=!!(S().server(sid)||{}).official,nm=S().displayName(uid),banned=S().isBanned(sid,uid),self=uid===me;
      return [muted?{label:'Remove Timeout',icon:'clock',disabled:!S().can(sid,me,'timeout'),onClick:()=>{const r=S().unmuteMember(sid,uid);r.ok?ICH.toast('Timeout removed','ok'):ICH.toast(r.error,'err')}}
          :{label:'Timeout '+nm,icon:'clock',danger:true,disabled:self||!S().can(sid,me,'timeout')||!canMod,onClick:()=>V.modDialog(sid,uid,'mute')},
        !off&&{label:'Kick '+nm,icon:'logout',danger:true,disabled:self||!S().can(sid,me,'kick')||!canMod,onClick:()=>V.modDialog(sid,uid,'kick')},
        banned?{label:off?'Unban (let them chat)':'Unban',icon:'ban',disabled:!S().can(sid,me,'ban'),onClick:()=>{const r=S().unbanMember(sid,uid);r.ok?ICH.toast('Unbanned','ok'):ICH.toast(r.error,'err')}}
          :{label:off?'Ban '+nm+' from Chatting':'Ban '+nm,icon:'ban',danger:true,disabled:self||!S().can(sid,me,'ban')||!canMod,onClick:()=>V.modDialog(sid,uid,'ban')}]})(),
    uid!==me&&{label:'Report',icon:'flag',danger:true,onClick:()=>ICH.Reports&&ICH.Reports.open('u',uid)},
    {sep:1},{label:'Copy User ID',icon:'id',onClick:()=>ICH.copy(uid)}].flat().filter(Boolean),e.clientX,e.clientY)}
/* Discord-style Timeout / Kick / Ban. In ICH: timeouts (mods+) go up to 7 days; a ban (admins+) only stops them chatting in ICH. */
const TIMEOUTS=[['60 secs',60e3],['5 mins',5*60e3],['10 mins',10*60e3],['1 hour',3600e3],['1 day',864e5],['1 week',6048e5]];
V.modDialog=function(sid,uid,kind){
  const s=S().server(sid),name=S().displayName(uid),off=!!s.official;
  const head='<div class="md-user">'+ui.avatar(S().user(uid),40,{deco:false})+'<div><b>'+esc(name)+'</b><small>@'+esc((S().user(uid)||{}).username||'')+'</small></div></div>';
  let body,title,okl;
  if(kind==='mute'){title='Timeout '+name;okl='Timeout';
    body=head+'<p class="md-p">Members who are timed out can still read'+(off?' Itsuki’s Chat Hub':' the server')+' but can’t send messages or react until it ends.</p><label class="lbl">Duration</label><div class="to-grid">'+TIMEOUTS.map(([l,ms],i)=>'<button class="to-opt'+(i===3?' on':'')+'" data-ms="'+ms+'">'+l+'</button>').join('')+'</div>'}
  else if(kind==='ban'){title=off?'Ban '+name+' from chatting':'Ban '+name;okl='Ban';
    body=head+'<p class="md-p">'+(off?'They stay in Itsuki’s Chat Hub and can still read it, but can’t send messages there until someone unbans them. DMs and other servers are not affected.':'They’re removed from '+esc(s.name)+' and can’t rejoin until unbanned. Their account, DMs and other servers stay untouched.')+'</p>'+
      (off?'':'<label class="lbl">Ban length</label><select class="input" id="mdDur"><option value="0">Permanent</option><option value="86400000">1 day</option><option value="604800000">7 days</option><option value="2592000000">30 days</option></select><label class="chk"><input type="checkbox" id="mdEv" checked> Also ban their network from '+esc(s.name)+'</label>')}
  else{title='Kick '+name+' from '+s.name;okl='Kick';body=head+'<p class="md-p">They can rejoin with a new invite.</p>'}
  ICH.modal.open({title,cls:'sm moddlg',html:body+'<label class="lbl">Reason</label><textarea class="input" id="mdReason" maxlength="200" rows="2" placeholder="Shows in the audit log"></textarea>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn danger" data-ok>'+okl+'</button>',
    mount:(el,close)=>{let ms=3600e3;el.querySelectorAll('.to-opt').forEach(b=>b.onclick=()=>{el.querySelectorAll('.to-opt').forEach(x=>x.classList.toggle('on',x===b));ms=+b.dataset.ms});
      $('[data-ok]',el).onclick=()=>{const o={reason:$('#mdReason',el).value,ms:kind==='mute'?ms:+(($('#mdDur',el)||{}).value||0),evasion:!!($('#mdEv',el)&&$('#mdEv',el).checked)};
        const r=kind==='mute'?S().muteMember(sid,uid,o):kind==='ban'?S().banMember(sid,uid,o):S().kickMember(sid,uid);if(!r.ok)return ICH.toast(r.error,'err');close();
        ICH.toast(kind==='mute'?name+' is timed out for '+TIMEOUTS.find(t=>t[1]===ms)[0]:kind==='ban'?(off?name+' can’t chat in ICH now':name+' was banned'):name+' was kicked','ok')}}});
};

/* ---------- server header menu ---------- */
A.serverMenu=el=>{const sid=el.dataset.id,me=S().meId(),s=S().server(sid);
  ICH.menu.openFor(el,[{label:'Invite People',icon:'userplus',disabled:!S().can(sid,me,'createInvite'),onClick:()=>V.inviteModal(sid)},{sep:1},{label:'Server Settings',icon:'settings',disabled:!(S().can(sid,me,'manageServer')||S().can(sid,me,'manageRoles')||S().can(sid,me,'ban')),onClick:()=>ICH.go('serversettings/'+sid+'/overview')},
   {label:'Create Channel',icon:'plus',disabled:!S().can(sid,me,'manageChannels'),onClick:()=>V.channelModal(sid)},{label:'Create Category',icon:'plus',disabled:!S().can(sid,me,'manageChannels'),onClick:()=>V.channelModal(sid,null,'category')},{sep:1},
   {label:'Change Nickname',icon:'edit',disabled:!S().can(sid,me,'changeNickname'),onClick:async()=>{const v=await ICH.modal.prompt({title:'Change nickname',label:'Nickname',value:(S().member(sid,me)||{}).nick||'',max:32});if(v!==null)S().setNick(sid,me,v)}},
   {label:'Leave Server',icon:'logout',danger:true,disabled:s.ownerId===me,onClick:()=>ICH.ctx.server(sid,{clientX:el.getBoundingClientRect().left,clientY:el.getBoundingClientRect().bottom})}],{cls:'srvmenu'})};
A.newChannel=(el,e)=>{e.stopPropagation();V.channelModal(el.dataset.id,el.dataset.parent)};
A.editChannel=(el,e)=>{e.stopPropagation();V.editChannel(el.dataset.id)};
A.invite=(el,e)=>{e.stopPropagation();V.inviteModal(el.dataset.id)};
V.channelModal=function(sid,parent,forceType){
  let type=forceType||'text';
  const draw=()=>'<div class="typepick">'+(forceType?'':[['text','hash','Text','Send messages, images and GIFs'],['voice','speaker','Voice',ICH.MODE==='online'?'Hang out and talk with voice':'Hang out with voice and video (simulated here)'],['announce','mega','Announcement','Important updates for your members']].map(([k,i,l,d])=>'<button class="opt'+(type===k?' sel':'')+'" data-t="'+k+'">'+icon(i,22)+'<span><b>'+l+'</b><small>'+d+'</small></span><i class="radio"></i></button>').join(''))+'</div><label class="lbl">Channel name</label><input class="input" id="chName" placeholder="new-channel" maxlength="50" autofocus><label class="lbl">Topic (optional)</label><input class="input" id="chTopic" maxlength="120"><label class="chk"><input type="checkbox" id="chPriv"> Private channel (only selected roles)</label>';
  ICH.modal.open({title:forceType==='category'?'Create Category':'Create Channel',sub:parent?'in '+(S().channel(parent)||{}).name:'',cls:'sm',html:draw(),footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>Create Channel</button>',
   mount:(el,close)=>{ICH.on(el,'click','.opt',b=>{type=b.dataset.t;$$('.opt',el).forEach(x=>x.classList.toggle('sel',x===b))});
     $('[data-ok]',el).onclick=()=>{const r=S().createChannel(sid,{name:$('#chName',el).value,type,parent:parent||null,topic:$('#chTopic',el).value,priv:$('#chPriv',el).checked});if(!r.ok)return ICH.toast(r.error,'err');close();ICH.toast('Channel created','ok');if(type!=='voice'&&type!=='category')ICH.go('server/'+sid+'/'+r.channel.id)}}});
};
V.editChannel=function(id){const c=S().channel(id);if(!c)return;
  ICH.modal.open({title:'Edit '+(c.type==='category'?'Category':'Channel'),sub:c.name,cls:'sm',html:'<label class="lbl">Name</label><input class="input" id="ecName" value="'+esc(c.name)+'" maxlength="50"><label class="lbl">Topic</label><input class="input" id="ecTopic" value="'+esc(c.topic||'')+'" maxlength="120"><label class="chk"><input type="checkbox" id="ecPriv" '+(c.priv?'checked':'')+'> Private channel</label>',
   footer:'<button class="btn danger left" data-del>Delete</button><button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>Save</button>',
   mount:(el,close)=>{$('[data-ok]',el).onclick=()=>{const r=S().updateChannel(id,{name:$('#ecName',el).value.trim()||c.name,topic:$('#ecTopic',el).value,priv:$('#ecPriv',el).checked});r.ok?(close(),ICH.toast('Saved','ok')):ICH.toast(r.error,'err')};
     $('[data-del]',el).onclick=async()=>{if(await ICH.modal.confirm({title:'Delete '+c.name+'?',text:'This cannot be undone.',ok:'Delete',danger:true})){const r=S().deleteChannel(id);r.ok?(close(),ICH.route.b===id&&ICH.go('server/'+c.serverId)):ICH.toast(r.error,'err')}}}})};
ICH.ctx.channel0=null;
/* ---------- invites ---------- */
V.inviteModal=function(sid){
  const s=S().server(sid);let opt={ms:604800000,max:0},inv=S().invites(sid).find(i=>(!i.exp||i.exp>Date.now())&&(!i.max||i.uses<i.max));
  const url=i=>S().inviteLink?S().inviteLink(i.code):(location.origin==='null'||location.protocol==='file:'?'ich.local':location.host)+'/invite/'+i.code;
  const draw=()=>(inv?'<label class="lbl">Send an invite link to a friend</label><div class="copyrow"><input class="input" readonly value="'+esc(url(inv))+'" id="invUrl"><button class="btn primary" data-copy>Copy</button></div><p class="muted sm">'+(inv.exp?'Expires '+ICH.stamp(inv.exp):'Never expires')+' \u2022 '+inv.uses+(inv.max?'/'+inv.max:'')+' uses</p>':'<p class="muted">No active invite.</p>')+
   '<div class="hr"></div><label class="lbl">Expire after</label><select class="input" id="invExp"><option value="1800000">30 minutes</option><option value="3600000">1 hour</option><option value="86400000">1 day</option><option value="604800000" selected>7 days</option><option value="0">Never</option></select><label class="lbl">Max number of uses</label><select class="input" id="invMax"><option value="0">No limit</option><option value="1">1 use</option><option value="5">5 uses</option><option value="25">25 uses</option></select>';
  ICH.modal.open({title:'Invite friends to '+s.name,html:draw(),cls:'sm',footer:'<button class="btn ghost" data-close>Done</button><button class="btn secondary" data-new>Generate new link</button>',
   mount:(el,close)=>{const bind=()=>{const b=$('[data-copy]',el);if(b)b.onclick=()=>ICH.copy($('#invUrl',el).value).then(()=>{b.textContent='Copied';ICH.toast('Invite copied','ok')})};bind();
    $('[data-new]',el).onclick=()=>{const r=S().createInvite(sid,{ms:+$('#invExp',el).value,max:+$('#invMax',el).value});if(!r.ok)return ICH.toast(r.error,'err');inv=r.invite;$('.modal-body',el).innerHTML=draw();bind()}}});
};
A.joinInvite=()=>ICH.modal.prompt({title:'Join a Server',label:ICH.MODE==='online'?'Invite link':'Invite link or code',max:120,ok:'Join Server'}).then(v=>{if(v)V.invitePreview(v)});
V.invitePreview=function(raw){
  const p=S().previewInvite(raw);
  const msgs={invalid:['Invalid Invite',p.linkOnly?'Paste the full invite link (codes on their own don\u2019t work).':'This invite is invalid or has expired.'],expired:['Invite Expired','This invite has expired. Ask for a new one.'],maxed:['Invite Maxed Out','This invite reached its maximum number of uses.'],banned:['You\u2019re banned','You are banned from this server.'],member:['Already a member','You are already in this server.']};
  if(p.state!=='ok'&&p.state!=='member'){const [t,d]=msgs[p.state];
    return ICH.modal.open({title:t,cls:'sm',html:'<div class="inv-bad">'+icon(p.state==='banned'?'ban':'link',40)+'<p>'+esc(d)+'</p>'+(p.state==='banned'&&p.ban?'<small class="muted">Reason: '+esc(p.ban.reason||'No reason given')+'</small>':'')+'</div>',footer:'<button class="btn primary" data-close>OK</button>'})}
  ICH.modal.open({title:'You\u2019ve been invited to join',cls:'sm',html:'<div class="inv-card">'+ui.srvIcon(p.server,56)+'<div><b>'+esc(p.server.name)+'</b><small><i class="dotg"></i>'+p.members+' Members</small></div></div>',footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn success" data-ok>'+(p.state==='member'?'Open Server':'Accept Invite')+'</button>',
   mount:(el,close)=>{$('[data-ok]',el).onclick=()=>{if(p.state==='member'){close();return A.openServer({dataset:{id:p.server.id}})}const r=S().joinByInvite(raw);if(!r.ok)return ICH.toast(r.error,'err');close();ICH.toast('Joined '+p.server.name,'ok');A.openServer({dataset:{id:p.server.id}})}}});
};
/* ---------- create server ---------- */
A.createServer=()=>{
  const T=S().TEMPLATES;let step=0,tpl='scratch';
  const m=ICH.modal.open({cls:'createsrv',raw:true,html:'<button class="modal-x" data-close aria-label="Close">'+icon('x',18)+'</button><div id="csBody"></div>',mount:(el,close)=>{
    const draw=()=>{const b=$('#csBody',el);
      if(step===0)b.innerHTML='<div class="cs-h"><h2>Create Your Server</h2><p>Your server is where you and your friends hang out. Make yours and start talking.</p></div><div class="cs-list">'+Object.entries(T).map(([k,v])=>'<button class="cs-opt" data-t="'+k+'"><span class="cs-ic">'+icon(k==='gaming'?'gamepad':k==='friends'?'friends':k==='study'?'text':k==='club'?'badge':k==='creators'?'palette':'plus',22)+'</span><b>'+v.label+'</b>'+icon('right',16)+'</button>').join('')+'</div><div class="cs-foot"><b>Have an invite already?</b><button class="btn secondary w100" data-join>Join a Server</button></div>';
      else b.innerHTML='<div class="cs-h"><h2>Customize Your Server</h2><p>Give your new server a personality with a name and an icon. You can always change it later.</p></div><div class="cs-form"><label class="iconup" id="csIcon"><span id="csPrev">'+icon('image',28)+'</span><small>UPLOAD</small><input type="file" accept="image/*" hidden id="csFile"></label><label class="lbl">Server name</label><input class="input" id="csName" value="'+esc(S().me().display)+'\u2019s server" maxlength="100"><p class="muted sm">By creating a server, you agree to the community guidelines.</p></div><div class="cs-actions"><button class="btn ghost" data-back>Back</button><button class="btn primary" data-create>Create</button></div>'};
    draw();let iconData=null;
    ICH.on(el,'click','[data-t]',b=>{tpl=b.dataset.t;step=1;draw()});ICH.on(el,'click','[data-back]',()=>{step=0;draw()});
    ICH.on(el,'click','[data-join]',()=>{close();A.joinInvite()});
    el.addEventListener('change',e=>{if(e.target.id==='csFile'){const f=e.target.files[0];if(!f)return;const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=128;const r=Math.max(128/im.width,128/im.height);c.getContext('2d').drawImage(im,(128-im.width*r)/2,(128-im.height*r)/2,im.width*r,im.height*r);iconData=c.toDataURL('image/jpeg',.85);$('#csPrev',el).innerHTML='<img src="'+iconData+'" alt="">'};im.src=fr.result};fr.readAsDataURL(f)}});
    ICH.on(el,'click','[data-create]',()=>{const r=S().createServer({name:$('#csName',el).value,template:tpl});if(!r.ok)return ICH.toast(r.error,'err');
      if(iconData)S().updateServer(r.server.id,{icon:Object.assign({},r.server.icon,{img:iconData})});close();ICH.toast('Server created','ok');A.openServer({dataset:{id:r.server.id}})});
  }});
};
/* ---------- discover ---------- */
const DCATS=[['home','Home'],['gaming','Gaming'],['music','Music'],['entertainment','Entertainment'],['tech','Science & Tech'],['education','Education'],['community','Community'],['other','Other']];
let dcat='home',dq='';
const catOf=s=>{const c=String(s.category||'').toLowerCase();if(!c)return 'other';if(/game/.test(c))return 'gaming';if(/music/.test(c))return 'music';if(/tech|science|code/.test(c))return 'tech';if(/edu|school|study/.test(c))return 'education';if(/entertain|anime|movie|tv/.test(c))return 'entertainment';if(/commun|social|chat|hang/.test(c))return 'community';return 'other'};
const statsOf=s=>{const R=ICH.Remote;if(R&&R.srvStats&&ICH.MODE==='online')return R.srvStats(s.id);return {members:S().membersOf(s.id).length,online:S().membersOf(s.id).filter(m=>S().presence(m.userId)!=='offline').length}};
const fmtN=n=>Number(n||0).toLocaleString();
function dcards(){const me=S().meId();let list=S().discoverable().filter(s=>!s.official&&s.id!=='ich');
  if(dcat!=='home')list=list.filter(s=>catOf(s)===dcat);if(dq)list=list.filter(s=>(s.name+' '+(s.desc||'')+' '+(s.tags||'')).toLowerCase().includes(dq));
  const RM=ICH.MODE==='online'?ICH.Remote:null;/* v1.28.0: featured (bought), then boost level, then members */
  list=list.map(s=>({s,st:statsOf(s),lv:RM&&RM.boostsOf?ICH.boostLv(RM.boostsOf(s.id)):0,ft:RM&&RM.featured?RM.featured(s.id):false})).sort((a,b)=>(b.ft-a.ft)||(b.lv-a.lv)||(b.st.members||0)-(a.st.members||0));
  if(!list.length)return '<div class="dempty">'+icon('compass',40)+'<b>No servers here yet</b><p>Try another category or search.</p></div>';
  return list.map(({s,st,lv,ft})=>{const b=S().isBanned(s.id,me),mem=S().isMember(s.id,me),img=s.icon&&s.icon.img;
    return '<button class="dcard2'+(lv>2?' lv3':'')+(ft?' feat':'')+'" data-act="'+(mem?'openServer':'tryJoin')+'" data-id="'+s.id+'"><div class="dc2-ban"'+(img?' style="background-image:url('+esc(img)+')"':' style="'+ui.coverStyle({a:s.icon.c1,b:s.icon.c2,seed:s.id,w:400,h:160,n:8})+'"')+'></div>'+
      '<div class="dc2-ic">'+(img?'<img src="'+esc(img)+'" alt="">':ui.srvIcon(s,48))+'</div><div class="dc2-b"><b'+(lv>1?' class="srv-l'+lv+'"':'')+'>'+esc(s.name)+'</b>'+(ui.srvBoost?ui.srvBoost(lv):'')+'<p>'+esc(s.desc||'')+'</p></div>'+
      '<div class="dc2-f">'+(st.online!=null?'<span><i class="dotg"></i>'+fmtN(st.online)+' Online</span>':'')+'<span><i class="dotm"></i>'+fmtN(st.members)+' Members</span>'+(ft?'<span class="dc2-tag ft">Featured</span>':'')+(mem?'<span class="dc2-tag">Joined</span>':b?'<span class="dc2-tag bad">Banned</span>':'')+'</div></button>'}).join('')}
ICH.pages.discover={patch:true,watch:['servers','members','bans','users'],title:()=>icon('compass',16)+' Discover',docTitle:()=>'Discover',
  top:()=>'<div class="dtop"><nav class="dtabs">'+icon('compass',22)+DCATS.map(([k,l])=>'<button class="dtab'+(dcat===k?' on':'')+'" data-act="dcat" data-k="'+k+'">'+l+'</button>').join('')+'</nav><div class="dsearch">'+icon('search',16)+'<input id="dq" placeholder="Search" autocomplete="off" value="'+esc(dq)+'"></div></div>',
  main(){return '<div class="discover2"><div class="dhero2"><h1>FIND YOUR COMMUNITY<br>ON ICH</h1><p>From gaming, to music, to learning, there’s a place for you.</p></div><div class="dwrap"><h3>'+(dcat==='home'?'Featured Servers':esc((DCATS.find(c=>c[0]===dcat)||[])[1]||''))+'</h3><div class="dgrid2" id="dgrid">'+dcards()+'</div>'+
    '<div class="dinvite"><b>Have an invite link?</b><button class="btn secondary sm" data-act="joinInvite">Join with an invite</button></div></div></div>'},
  update(R){const g=document.getElementById('dgrid');if(!g)return false;g.innerHTML=dcards();return true},
  mount(R,p){const i=document.getElementById('dq');if(i)i.oninput=()=>{dq=i.value.trim().toLowerCase();const g=document.getElementById('dgrid');if(g)g.innerHTML=dcards()}}};
A.dcat=el=>{dcat=el.dataset.k;ICH.render()};
A.tryJoin=el=>{const r=S().joinPublic(el.dataset.id);if(r.ok){ICH.toast('Joined '+r.server.name,'ok');A.openServer({dataset:{id:r.server.id}})}else if(r.state==='banned'){const s=S().server(el.dataset.id);ICH.go('server/'+s.id)}else ICH.toast(r.error,'err')};
/* ---------- server settings ---------- */
const SSEC=[['overview','Overview','settings'],['welcome','Welcome & Rules','sparkle'],['tag','Server Tag','badge'],['roles','Roles','shield'],['members','Members','friends'],['channels','Channels','hash'],['invites','Invites','link'],['emoji','Emoji','smile'],['stickers','Stickers','image'],['moderation','Moderation','ban'],['bans','Bans','ban'],['audit','Audit Log','file']];
let roleSel=null;
/* v1.21: "Server Settings keeps going in and out": every redraw (someone came online, a member list update) rebuilt the
   whole window, and the window's open animation (fade + scale) played again each time, several times a second on a busy
   server. Now a redraw only swaps the open section's contents (never while you're typing in it); the window stays put. */
let ssLast='',ssDefer=false;
ICH.pages.serversettings={watch:['emoji','settings','servers','roles','members','bans','mutes','invites','modLog','channels','users'],
  update(R,ch){if(ch&&!ch.has('*')&&!this.watch.some(k=>ch.has(k)||(k==='users'&&ch.has('presence'))))return true;return this.bgSoft(R)},
  /* background redraws only (an explicit ICH.render() after something you did still rebuilds the section) */
  bgSoft(R){const page=$('#page'),shell=page&&$('.settings-shell',page);if(!shell||shell.dataset.sid!==R.a||shell.dataset.sec!==(SS[R.b]?R.b:'overview'))return false;
    const inner=$('.sinner',shell);if(!inner)return false;const ae=document.activeElement;
    if(ae&&inner.contains(ae)&&(/^(TEXTAREA|SELECT)$/.test(ae.tagName)||(ae.tagName==='INPUT'&&!/^(checkbox|radio|button|submit|range|color)$/.test(ae.type)))){
      if(!ssDefer){ssDefer=true;ae.addEventListener('blur',()=>{ssDefer=false;setTimeout(()=>{if(ICH.route.page==='serversettings')ICH.refresh(['servers'])},0)},{once:true})}return true}
    if(ICH.modal&&ICH.modal.count&&ICH.modal.count())return true;
    const s=S().server(R.a);if(!s)return true;let html;try{html=SS[SS[R.b]?R.b:'overview'](s)}catch(e){console.error('[server settings]',e);return true}
    if(html===ssLast)return true;ssLast=html;const body=$('.sbody',shell),top=body?body.scrollTop:0;inner.innerHTML=html;if(body)body.scrollTop=top;
    try{this.mount(R,page)}catch(e){console.error(e)}return true},
  title:R=>{const s=S().server(R.a);return icon('settings',16)+' '+(s?esc(s.name):'')+' Settings'},docTitle:()=>'Server Settings',top:()=>'',
  main(R){const s=S().server(R.a),me=S().meId();if(!s)return ui.empty('settings','Not found','');
    const allowed=S().can(s.id,me,'manageExpressions')||S().can(s.id,me,'manageServer')||S().can(s.id,me,'manageRoles')||S().can(s.id,me,'ban')||S().can(s.id,me,'viewAuditLog')||S().can(s.id,me,'kick');
    if(!allowed)return '<div class="banned"><div class="banned-card"><h2>No access</h2><p>You need a moderation or management permission in '+esc(s.name)+'.</p><button class="btn primary" data-act="go" data-to="server/'+s.id+'">Back</button></div></div>';
    const sec=SS[R.b]?R.b:'overview';ssLast=SS[sec](s);
    const again=!!document.querySelector('#page .settings-shell[data-sid="'+s.id+'"]');
    return '<div class="settings-shell'+(again?' noanim':'')+'" data-sid="'+esc(s.id)+'" data-sec="'+sec+'"><nav class="snav"><div class="snav-h">'+esc(s.name).toUpperCase()+'</div>'+SSEC.map(([k,l,i])=>'<button class="snav-i'+(sec===k?' active':'')+'" data-act="go" data-to="serversettings/'+s.id+'/'+k+'">'+icon(i,16)+l+'</button>').join('')+'<div class="snav-sep"></div>'+(s.ownerId===me?'<button class="snav-i danger" data-act="delServer" data-id="'+s.id+'">'+icon('trash',16)+'Delete Server</button>':'')+'</nav><div class="sbody" data-keep="sbody"><div class="sinner">'+ssLast+'</div><button class="esc-btn" data-act="go" data-to="server/'+s.id+'" aria-label="Close settings">'+icon('x',20)+'<small>ESC</small></button></div></div>'},
  mount(R,p){if(ICH.bindServerEmoji)ICH.bindServerEmoji(p,R.a);if(ICH.SrvX&&ICH.SrvX.mount)ICH.SrvX.mount(R,p);const i=$('#ovName',p);if(i){const save=()=>{const r=S().updateServer(R.a,{name:i.value.trim()||S().server(R.a).name,desc:$('#ovDesc',p).value});r.ok?ICH.toast('Saved','ok'):ICH.toast(r.error,'err')};$('#ovSave',p).onclick=save}
    const q=$('#memQ',p);if(q)q.oninput=()=>$$('.mmrow',p).forEach(r=>r.hidden=!r.dataset.q.includes(q.value.toLowerCase()));
    const rn=$('#roleName',p);if(rn){const R2=()=>{const r=S().role(roleSel);return r};rn.onchange=()=>{const x=S().updateRole(roleSel,{name:rn.value});if(!x.ok)ICH.toast(x.error,'err')};
      const rc=$('#roleColor',p);rc&&(rc.onchange=()=>{const x=S().updateRole(roleSel,{color:rc.value});if(!x.ok)ICH.toast(x.error,'err')});const rd=$('#roleDesc',p);rd&&(rd.onchange=()=>S().updateRole(roleSel,{desc:rd.value}))}}};
const SS={
welcome(s){return ICH.SrvX?ICH.SrvX.welcomePage(s):''},
stickers(s){return ICH.SrvX?ICH.SrvX.stickerPage(s):''},
tag(s){return V.tagPage?V.tagPage(s):''},
emoji(s){return ICH.serverEmojiSection?ICH.serverEmojiSection(s):''},
overview(s){const me=S().meId(),can=S().can(s.id,me,'manageServer');return '<h2>Server Overview</h2><div class="ov"><div class="ov-icon">'+ui.srvIcon(s,88)+(can?'<div class="ov-ibtns"><label class="btn secondary sm">'+icon('upload',14)+' Change Icon<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-srvimg="icon" hidden></label>'+(s.icon&&s.icon.img?'<button class="btn ghost sm" data-act="srvImgRm" data-k="icon">Remove</button>':'')+'</div>':'')+'</div><div class="ov-f"><label class="lbl">Server name</label><input class="input" id="ovName" value="'+esc(s.name)+'" '+(can?'':'disabled')+' maxlength="100"><label class="lbl">Description</label><textarea class="input" id="ovDesc" rows="3" '+(can?'':'disabled')+' maxlength="300">'+esc(s.desc||'')+'</textarea><label class="chk"><input type="checkbox" '+(s.community?'checked':'')+' '+(can&&!s.priv?'':'disabled')+' data-act="toggleCommunity" data-id="'+s.id+'"> Community / listed in Discover'+(s.priv?' <small class="muted">(not while the server is private)</small>':'')+'</label>'+(can?'<button class="btn success" id="ovSave">Save Changes</button>':'<p class="muted">You need Manage Server to edit this.</p>')+'</div></div>'+
  '<div class="hr"></div><h3>Server Banner</h3><p class="muted sm">Shown at the top of the channel list and on invites. Recommended 960×540.</p><div class="ov-banner"'+(s.banner?' style="background-image:url('+esc(s.banner)+')"':'')+'>'+(s.banner?'':'<span class="muted">No banner</span>')+'</div>'+(can?'<div class="ov-ibtns"><label class="btn secondary sm">'+icon('upload',14)+' '+(s.banner?'Change':'Upload')+' Banner<input type="file" accept="image/png,image/jpeg,image/webp" data-srvimg="banner" hidden></label>'+(s.banner?'<button class="btn ghost sm" data-act="srvImgRm" data-k="banner">Remove</button>':'')+'</div>':'')+
  (s.id!=='ich'?'<div class="hr"></div><h3>Privacy</h3><p class="muted sm">Who can join this server.</p><div class="opts">'+[['pub','Public','Anyone can join from the server’s tag, Discover (if it’s listed) or an invite link.'],['priv','Private','Invite links only. It’s taken out of Discover, and its tag card has no Join button.']].map(([k,l,d])=>'<button class="opt'+((s.priv?'priv':'pub')===k?' sel':'')+'" data-act="srvPrivacy" data-v="'+k+'"'+(can?'':' disabled')+'><span>'+icon(k==='priv'?'lock':'globe',18)+'<b>'+l+'</b><small>'+d+'</small></span><i class="radio"></i></button>').join('')+'</div>':'')+
  '<div class="hr"></div><h3>Default Notification Settings</h3><p class="muted sm">What members get notified about unless they change it themselves.</p><div class="opts">'+[['all','All Messages'],['mentions','Only @mentions']].map(([k,l])=>'<button class="opt'+((s.defNotif||'all')===k?' sel':'')+'" data-act="srvDefNotif" data-v="'+k+'"'+(can?'':' disabled')+'><span><b>'+l+'</b></span><i class="radio"></i></button>').join('')+'</div>'+
  '<div class="hr"></div><h3>Server Tag</h3><p class="muted sm">'+(s.tag?'This server’s tag: '+(ui.stagChip?ui.stagChip({t:s.tag,e:s.tagE,c:s.tagC}):esc(s.tag))+' ':'A short clan tag members can wear next to their name. ')+'<button class="lnk" data-act="go" data-to="serversettings/'+s.id+'/tag">Open Server Tag settings</button></p>'+
  '<div class="hr"></div><dl class="facts"><dt>Owner</dt><dd>'+esc(S().displayName(s.ownerId))+'</dd><dt>Members</dt><dd>'+(V.total(s.id)==null?'\u2026':V.total(s.id))+'</dd><dt>Created</dt><dd>'+ICH.dateLong(s.createdAt)+'</dd><dt>Template</dt><dd>'+esc(s.template||'Custom')+'</dd><dt>Server ID</dt><dd><code>'+s.id+'</code></dd></dl>'},
roles(s){
  const me=S().meId(),rs=S().roles(s.id),can=S().can(s.id,me,'manageRoles');if(!roleSel||!S().role(roleSel)||S().role(roleSel).serverId!==s.id)roleSel=(rs[0]||{}).id;
  const r=S().role(roleSel),mine=S().topPos(s.id,me),locked=!can||(s.ownerId!==me&&r.pos>0&&r.pos>=mine);
  const members=S().membersOf(s.id).filter(m=>m.roles.includes(roleSel));
  return '<div class="roles-wrap"><div class="rl-list"><div class="rl-h"><h2>Roles</h2><button class="btn primary sm" data-act="newRole" data-id="'+s.id+'" '+(can?'':'disabled')+'>'+icon('plus',14)+' Create Role</button></div><p class="muted sm">Use roles to group members and assign permissions. Higher roles outrank lower ones. A role\u2019s <b>name</b> never grants permissions.</p>'+rs.map(x=>'<div class="rl-row'+(x.id===roleSel?' sel':'')+'" data-act="selRole" data-id="'+x.id+'"><i class="rdot" style="background:'+(x.color||'#99aab5')+'"></i><span>'+esc(x.name)+'</span><small>'+(x.pos===0?'Default':S().membersOf(s.id).filter(m=>m.roles.includes(x.id)).length+' members')+'</small>'+(x.perms&&x.perms.administrator?'<span class="chip adm">ADMIN</span>':'')+(x.pos>0?'<button class="ibtn sm" data-act="roleUp" data-id="'+x.id+'" aria-label="Raise role">'+icon('up',14)+'</button><button class="ibtn sm" data-act="roleDown" data-id="'+x.id+'" aria-label="Lower role">'+icon('down',14)+'</button>':'')+'</div>').join('')+'</div>'+
  '<div class="rl-edit"><div class="rl-eh"><h3>Edit Role \u2014 '+esc(r.name)+'</h3>'+(r.pos>0?'<button class="btn danger sm" data-act="delRole" data-id="'+r.id+'" '+(locked?'disabled':'')+'>'+icon('trash',14)+' Delete</button>':'')+'</div>'+(locked&&can?'<div class="scope-note">'+icon('lock',16)+' This role is at or above your highest role. You can\u2019t edit it.</div>':'')+
  '<label class="lbl">Role name</label><input class="input" id="roleName" value="'+esc(r.name)+'" '+(locked||r.pos===0?'disabled':'')+' maxlength="40"><label class="lbl">Role color</label><div class="colors">'+['#f23f43','#f0b232','#23a55a','#00b0f4','#5865f2','#f47fff','#faa61a','#99aab5'].map(c=>'<button class="colordot'+(r.color===c?' sel':'')+'" style="background:'+c+'" data-act="roleColor" data-id="'+r.id+'" data-c="'+c+'" '+(locked||r.pos===0?'disabled':'')+' aria-label="'+c+'"></button>').join('')+'<input type="color" id="roleColor" value="'+(r.color||'#99aab5')+'" '+(locked||r.pos===0?'disabled':'')+' aria-label="Custom color"></div><label class="lbl">Description</label><input class="input" id="roleDesc" value="'+esc(r.desc||'')+'" '+(locked?'disabled':'')+' maxlength="120"><label class="chk"><input type="checkbox" '+(r.hoist?'checked':'')+' '+(locked||r.pos===0?'disabled':'')+' data-act="roleHoist" data-id="'+r.id+'"> Display role members separately</label>'+(r.pos===0?'':'<label class="chk"><input type="checkbox" '+(r.mentionable?'checked':'')+' '+(locked?'disabled':'')+' data-act="roleMentionable" data-id="'+r.id+'"> Allow anyone to @mention this role</label><small class="muted">Members with “Mention @everyone, @here, and All Roles” can always ping it.</small>')+
  '<h4 class="perm-title">Permissions</h4>'+C.PERM_GROUPS.map(g=>'<div class="pgroup"><div class="pg-h">'+g.name+'</div>'+g.perms.map(([k,l,d])=>'<div class="prow'+(k==='administrator'?' danger':'')+'"><div><b>'+l+'</b><small>'+d+'</small></div>'+ui.toggle(!!(r.perms||{})[k],'togglePerm',r.id+'|'+k,locked)+'</div>').join('')+'</div>').join('')+
  '<h4 class="perm-title">Members with this role ('+members.length+')'+(r.pos>0&&!locked?' <button class="btn primary sm rl-add" data-act="roleAddMembers" data-id="'+r.id+'">'+icon('userplus',14)+' Add Members</button>':'')+'</h4><div class="chips">'+(members.map(m=>'<span class="rolechip">'+esc(S().displayName(m.userId))+(r.pos>0&&can?'<button data-act="unassign" data-id="'+r.id+'|'+m.userId+'" aria-label="Remove">'+icon('x',10)+'</button>':'')+'</span>').join('')||'<small class="muted">No members yet.</small>')+'</div></div></div>'},
members(s){
  const me=S().meId(),ms=S().membersOf(s.id);
  return '<h2>Members <small>'+ms.length+'</small></h2><div class="search-in">'+icon('search',16)+'<input id="memQ" placeholder="Search members" aria-label="Search members"></div><div class="mtable">'+ms.map(m=>{const u=S().user(m.userId);if(!u)return '';const rr=S().memberRoles(s.id,u.id).filter(r=>r.pos>0);
    return '<div class="mmrow" data-q="'+esc((u.display+u.username).toLowerCase())+'">'+ui.avatar(u,32,{status:true})+'<div class="mm-n"><b>'+ui.name(u)+'</b><small>'+esc(u.username)+(s.ownerId===u.id?' \u2022 Owner':'')+'</small></div><div class="mm-r">'+rr.map(r=>'<span class="rolechip"><i style="background:'+(r.color||'#99aab5')+'"></i>'+esc(r.name)+'</span>').join('')+(S().isMuted(s.id,u.id)?'<span class="chip warn">MUTED</span>':'')+'</div>'+(S().can(s.id,me,'manageRoles')&&(u.id===me||S().canManageMember(s.id,me,u.id))?'<button class="ibtn mm-addrole" data-act="memberAddRole" data-sid="'+s.id+'" data-id="'+u.id+'" data-tip="Add role" aria-label="Add role">'+icon('plus',16)+'</button>':'')+'<button class="ibtn" data-act="memberMore" data-sid="'+s.id+'" data-id="'+u.id+'" aria-label="Member actions">'+icon('more',18)+'</button></div>'}).join('')+'</div>'},
channels(s){const me=S().meId(),mg=S().can(s.id,me,'manageChannels');return '<h2>Channels</h2>'+(mg?'<button class="btn primary sm" data-act="newChannel" data-id="'+s.id+'">'+icon('plus',14)+' Create Channel</button>':'')+'<div class="mtable">'+S().channels(s.id).map(c=>'<div class="mmrow">'+icon(c.type==='category'?'down':c.type==='voice'?'speaker':c.type==='announce'?'mega':'hash',18)+'<div class="mm-n"><b>'+esc(c.name)+'</b><small>'+c.type+(c.priv?' \u2022 private':'')+'</small></div><div class="mm-r"></div>'+(mg?'<button class="ibtn" data-act="chUp" data-id="'+c.id+'" aria-label="Move up">'+icon('up',16)+'</button><button class="ibtn" data-act="chDown" data-id="'+c.id+'" aria-label="Move down">'+icon('down',16)+'</button><button class="ibtn" data-act="editChannel" data-id="'+c.id+'" aria-label="Edit">'+icon('edit',16)+'</button>':'')+'</div>').join('')+'</div>'},
invites(s){return '<h2>Invites</h2><button class="btn primary sm" data-act="invite" data-id="'+s.id+'">'+icon('plus',14)+' Create Invite</button><div class="mtable">'+(S().invites(s.id).map(i=>{const st=i.exp&&i.exp<Date.now()?'Expired':i.max&&i.uses>=i.max?'Maxed out':'Active';return '<div class="mmrow"><div class="mm-n"><b><code>'+i.code+'</code></b><small>by '+esc(S().displayName(i.by))+' \u2022 '+i.uses+(i.max?'/'+i.max:'')+' uses \u2022 '+(i.exp?'expires '+ICH.stamp(i.exp):'never expires')+'</small></div><div class="mm-r"><span class="chip '+(st==='Active'?'ok':'warn')+'">'+st+'</span></div><button class="ibtn" data-act="copyInv" data-id="'+i.code+'" aria-label="Copy">'+icon('copy',16)+'</button><button class="ibtn" data-act="delInv" data-id="'+i.code+'" aria-label="Revoke">'+icon('trash',16)+'</button></div>'}).join('')||ui.empty('link','No invites','Create one to bring people in.'))+'</div>'},
moderation(s){const mu=S().mutes(s.id);return '<h2>Moderation</h2><div class="scope-note">'+icon('info',16)+' Mutes and bans here are <b>scoped to '+esc(s.name)+'</b>. They never affect a person\u2019s account, DMs or other servers. Only ICH owners can delete accounts, and that is a separate platform action.</div><h3 class="sec-h">Muted members ('+mu.length+')</h3><div class="mtable">'+(mu.map(m=>'<div class="mmrow">'+ui.avatar(S().user(m.userId),32)+'<div class="mm-n"><b>'+esc(S().displayName(m.userId))+'</b><small>'+esc(m.reason||'No reason')+' \u2022 '+(m.until?'until '+ICH.stamp(m.until):'permanent')+'</small></div><div class="mm-r"></div><button class="btn secondary sm" data-act="unmute" data-sid="'+s.id+'" data-id="'+m.userId+'">Unmute</button></div>').join('')||'<p class="muted">Nobody is muted.</p>')+'</div><h3 class="sec-h">Verification & filters</h3><div class="prow"><div><b>Explicit media filter</b><small>Scan media from members without roles (demo setting).</small></div>'+ui.toggle(S().pref('srv.'+s.id+'.filter',true),'prefToggle','srv.'+s.id+'.filter')+'</div><div class="prow"><div><b>Require verified email</b><small>Members must verify before chatting (demo setting).</small></div>'+ui.toggle(S().pref('srv.'+s.id+'.verify',false),'prefToggle','srv.'+s.id+'.verify')+'</div>'},
bans(s){const b=S().bans(s.id);return '<h2>Bans <small>'+b.length+'</small></h2><p class="muted">People banned here can\u2019t rejoin <b>this</b> server. Evasion association is a keyed hash scoped to this server; raw IP addresses are never visible.</p><div class="mtable">'+(b.map(x=>'<div class="mmrow">'+ui.avatar(S().user(x.userId),32)+'<div class="mm-n"><b>'+esc(S().displayName(x.userId))+'</b><small>'+esc(x.reason||'No reason')+' \u2022 '+ICH.stamp(x.at)+' \u2022 '+(x.until?'until '+ICH.stamp(x.until):'permanent')+(x.evasionHash?' \u2022 evasion link on':'')+'</small></div><div class="mm-r"></div><button class="btn secondary sm" data-act="unban" data-sid="'+s.id+'" data-id="'+x.userId+'" '+(S().can(s.id,S().meId(),'ban')?'':'disabled')+'>Revoke Ban</button></div>').join('')||ui.empty('ban','No bans','Nobody is banned from this server.'))+'</div>'},
audit(s){const l=S().modLog(s.id);return '<h2>Audit Log</h2>'+(S().can(s.id,S().meId(),'viewAuditLog')?'<div class="mtable">'+(l.map(x=>'<div class="mmrow"><span class="chip '+(['ban','kick','mute'].includes(x.type)?'warn':'ok')+'">'+x.type.replace('_',' ')+'</span><div class="mm-n"><b>'+esc(S().displayName(x.actor))+' \u2192 '+esc(S().displayName(x.target))+'</b><small>'+esc(x.detail||'')+'</small></div><div class="mm-r"><small>'+ICH.stamp(x.at)+'</small></div></div>').join('')||ui.empty('file','Nothing yet',''))+'</div>':'<p class="muted">You need View Audit Log.</p>')}
};
const rerr=r=>{if(r&&!r.ok)ICH.toast(r.error,'err');return r};
A.selRole=el=>{roleSel=el.dataset.id;ICH.render()};
A.newRole=el=>{const r=rerr(S().createRole(el.dataset.id,{name:'new role'}));if(r.ok){roleSel=r.role.id;ICH.render()}};
A.delRole=async el=>{const r=S().role(el.dataset.id);if(await ICH.modal.confirm({title:'Delete '+r.name+'?',text:'Members will lose this role and its permissions.',ok:'Delete Role',danger:true})){rerr(S().deleteRole(r.id));roleSel=null;ICH.render()}};
A.roleUp=(el,e)=>{e.stopPropagation();rerr(S().moveRole(el.dataset.id,1))};A.roleDown=(el,e)=>{e.stopPropagation();rerr(S().moveRole(el.dataset.id,-1))};
A.roleColor=el=>rerr(S().updateRole(el.dataset.id,{color:el.dataset.c}));A.roleHoist=el=>rerr(S().updateRole(el.dataset.id,{hoist:el.checked}));A.roleMentionable=el=>rerr(S().updateRole(el.dataset.id,{mentionable:el.checked}));/* v1.24.0 */
A.togglePerm=el=>{const [rid,k]=el.dataset.id.split('|'),r=S().role(rid);const x=S().updateRole(rid,{perms:Object.assign({},r.perms,{[k]:!(r.perms||{})[k]})});rerr(x)};
/* v1.15.2: give roles from the role page ("Add Members") and from the Members list (+), like Discord */
const assignable=(sid,r)=>{const me=S().meId(),s=S().server(sid);return r&&r.pos>0&&(s.ownerId===me||r.pos<S().topPos(sid,me))&&(!(r.perms||{}).administrator||S().isAdmin(sid,me))};
A.memberAddRole=el=>{const sid=el.dataset.sid,uid=el.dataset.id,m=S().member(sid,uid),me=S().meId();if(!m)return;
  const list=S().roles(sid).filter(r=>assignable(sid,r));if(!list.length)return ICH.toast('There are no roles you can give. Create one in Roles first.','err');
  ICH.menu.openFor(el,[{header:'Roles'}].concat(list.map(r=>({label:r.name,dot:r.color||'#99aab5',checked:(S().member(sid,uid)||{roles:[]}).roles.includes(r.id),keepOpen:false,onClick:()=>{const has=S().member(sid,uid).roles.includes(r.id);rerr(S().assignRole(sid,uid,r.id,!has))}}))),{align:'right'})};
A.roleAddMembers=el=>{const r=S().role(el.dataset.id);if(!r)return;const sid=r.serverId,me=S().meId();
  const cands=()=>S().membersOf(sid).filter(m=>!m.roles.includes(r.id)&&(m.userId===me||S().canManageMember(sid,me,m.userId)));const pick=new Set();
  const rows=q=>{q=String(q||'').toLowerCase();const l=cands().map(m=>S().user(m.userId)).filter(u=>u&&(!q||(u.display+' '+u.username).toLowerCase().includes(q))).slice(0,100);
    return l.length?l.map(u=>'<label class="ram-row"><input type="checkbox" data-u="'+esc(u.id)+'"'+(pick.has(u.id)?' checked':'')+'><span class="cbx"></span>'+ui.avatar(u,32,{status:true})+'<span class="ram-n"><b>'+esc(u.display||u.username)+'</b><small>'+esc(u.username)+'</small></span></label>').join(''):'<p class="muted pad">'+(cands().length?'Nobody matches that.':'Everyone you can give this role to already has it.')+'</p>'};
  ICH.modal.open({title:'Add Members',sub:'to '+r.name,cls:'sm ram',html:'<div class="search-in">'+icon('search',16)+'<input id="ramQ" placeholder="Search members" autocomplete="off" aria-label="Search members"></div><div class="ram-list" id="ramList">'+rows('')+'</div>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="ramGo">Add</button>',
    mount:(m,close)=>{const L=$('#ramList',m),Q=$('#ramQ',m);Q.focus();Q.oninput=()=>{L.innerHTML=rows(Q.value)};
      m.addEventListener('change',e=>{const c=e.target.closest('[data-u]');if(c){c.checked?pick.add(c.dataset.u):pick.delete(c.dataset.u)}});
      $('#ramGo',m).onclick=()=>{if(!pick.size)return ICH.toast('Pick at least one member.','err');let n=0,err=null;pick.forEach(u=>{const x=S().assignRole(sid,u,r.id,true);if(x.ok)n++;else err=x.error});
        close();ICH.toast(n?'Gave '+r.name+' to '+n+' member'+(n===1?'':'s')+(err?' (some were skipped: '+err+')':''):err,n?'ok':'err');ICH.render()}}})};
A.unassign=el=>{const [rid,uid]=el.dataset.id.split('|');rerr(S().assignRole(ICH.route.a,uid,rid,false))};
A.memberMore=el=>{const r=el.getBoundingClientRect();memberMenu(el.dataset.sid,el.dataset.id,{clientX:r.left-180,clientY:r.bottom})};
A.unmute=el=>rerr(S().unmuteMember(el.dataset.sid,el.dataset.id));A.unban=el=>{const r=rerr(S().unbanMember(el.dataset.sid,el.dataset.id));r.ok&&ICH.toast('Ban revoked','ok')};
A.chUp=el=>S().moveChannel(el.dataset.id,-1);A.chDown=el=>S().moveChannel(el.dataset.id,1);
A.copyInv=el=>ICH.copy(el.dataset.id).then(()=>ICH.toast('Copied code','ok'));A.delInv=el=>S().deleteInvite(el.dataset.id);
A.toggleCommunity=el=>rerr(S().updateServer(ICH.route.a,{community:el.checked}));
/* v1.20: server icon / banner uploads, default notifications */
function srvPic(file,kind){return new Promise((res,rej)=>{if(file.size>10e6)return rej(new Error('Image too large (10MB max)'));const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{const w=kind==='icon'?256:960,h=kind==='icon'?256:540,c=document.createElement('canvas'),r=Math.max(w/im.width,h/im.height);c.width=w;c.height=h;c.getContext('2d').drawImage(im,(w-im.width*r)/2,(h-im.height*r)/2,im.width*r,im.height*r);
  let out=c.toDataURL('image/jpeg',.86);for(let q=.78;out.length>(kind==='icon'?120000:300000)&&q>.3;q-=.08)out=c.toDataURL('image/jpeg',q);res(out)};im.onerror=()=>rej(new Error('Not a valid image'));im.src=fr.result};fr.onerror=()=>rej(fr.error);fr.readAsDataURL(file)})}
document.addEventListener('change',async e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.srvimg)return;const f=t.files&&t.files[0];t.value='';if(!f)return;const sid=ICH.route.a,s=S().server(sid);if(!s)return;
  try{const d=await srvPic(f,t.dataset.srvimg);const r=t.dataset.srvimg==='icon'?S().updateServer(sid,{icon:Object.assign({},s.icon,{img:d})}):S().updateServer(sid,{banner:d});r.ok?ICH.toast('Saved','ok'):ICH.toast(r.error,'err')}catch(x){ICH.toast(x.message||'Couldn’t use that image','err')}});
A.srvImgRm=el=>{const sid=ICH.route.a,s=S().server(sid);if(!s)return;const r=el.dataset.k==='icon'?S().updateServer(sid,{icon:Object.assign({},s.icon,{img:null})}):S().updateServer(sid,{banner:''});r.ok?ICH.toast('Removed','ok'):ICH.toast(r.error,'err')};
/* v1.20.3: private servers (invite links only; the rules check it too) */
A.srvPrivacy=el=>{const priv=el.dataset.v==='priv',s=S().server(ICH.route.a);if(!s)return;const r=S().updateServer(s.id,priv?{priv:true,community:false}:{priv:false});rerr(r);if(r&&r.ok!==false)ICH.toast(priv?'Private: only people with an invite link can join now.':'Public: people can join from the server’s tag and Discover.','ok')};
A.srvDefNotif=el=>rerr(S().updateServer(ICH.route.a,{defNotif:el.dataset.v==='mentions'?'mentions':'all'}));
A.prefToggle=el=>{S().setPref(el.dataset.id,!S().pref(el.dataset.id,false));ICH.render()};
A.delServer=async el=>{const s=S().server(el.dataset.id);if(await ICH.modal.confirm({title:'Delete '+s.name+'?',text:'This deletes the server, its channels and messages from this browser database. This cannot be undone.',ok:'Delete Server',danger:true})){const r=S().deleteServer(s.id);if(r.ok){ICH.toast('Server deleted');ICH.go('friends/online')}else ICH.toast(r.error,'err')}};
})();
