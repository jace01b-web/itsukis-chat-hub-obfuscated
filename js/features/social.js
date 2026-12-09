/* js/features/social.js - Friends (Online/All/Pending/Add Friend), Active Now, user context menu, new-DM picker */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
let query='',addResult=null,addValue='';
const Social=ICH.Social={};
const mmss=ms=>{const s=Math.floor(ms/1000),m=Math.floor(s/60);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const TABS=[['online','Online'],['all','All'],['pending','Pending']];
function friendRow(u,o){
  o=o||{};const np=u.nameplate&&u.nameplate!=='none'?' np np-'+u.nameplate:'';
  return '<div class="frow'+np+'" data-id="'+u.id+'" data-q="'+esc((u.display+' '+u.username).toLowerCase())+'" data-ctx="user:'+u.id+'" data-act="friendRowClick" role="button" tabindex="0">'+(np?ui.nameplateBg(u.nameplate):'')+
   '<span data-act="profile" data-id="'+u.id+'" class="frow-av">'+ui.avatar(u,32,{status:true})+'</span><div class="frow-t"><div class="frow-n">'+ui.name(u)+'<small class="uname">'+esc(u.username)+'</small>'+(u.bot?'<span class="botTag">BOT</span>':'')+ui.badges(u)+'</div><div class="frow-s">'+ui.sub(u)+'</div></div>'+
   '<div class="frow-a">'+ICH.ui.iconBtn('chat','msgUser',u.id,'Message','data-round="1"')+ICH.ui.iconBtn('more','userMore',u.id,'More','data-round="1"')+'</div></div>';
}
function reqRow(r,kind){
  const u=S().user(kind==='in'?r.from:r.to);if(!u)return '';
  return '<div class="frow req" data-act="profile" data-id="'+u.id+'" data-ctx="user:'+u.id+'" role="button" tabindex="0"><span>'+ui.avatar(u,32,{status:true})+'</span><div class="frow-t"><div class="frow-n">'+ui.name(u)+'<small class="uname">'+esc(u.username)+'</small></div><div class="frow-s">'+(r.msg?'\u201C'+esc(r.msg)+'\u201D':kind==='in'?'Incoming Friend Request':'Outgoing Friend Request')+'</div></div>'+
   '<div class="frow-a">'+(kind==='in'?ICH.ui.iconBtn('check','acceptReq',u.id,'Accept','data-round="1" data-ok="1"')+ICH.ui.iconBtn('x','declineReq',u.id,'Ignore','data-round="1" data-bad="1"'):ICH.ui.iconBtn('x','cancelReq',u.id,'Cancel','data-round="1" data-bad="1"'))+'</div></div>';
}
function topBar(tab){
  return '<div class="tb-left">'+icon('friends',22)+'<h1>Friends</h1><span class="dotsep"></span><nav class="tabs">'+TABS.map(([k,l])=>'<button class="tab'+(tab===k?' active':'')+'" data-act="friendTab" data-id="'+k+'">'+l+(k==='pending'&&S().incoming().length?'<span class="nbadge inline">'+S().incoming().length+'</span>':'')+'</button>').join('')+'<button class="tab addf'+(tab==='add'?' active':'')+'" data-act="friendTab" data-id="add">Add Friend</button></nav></div><div class="tb-right">'+ICH.ui.iconBtn('chat','newGroup','','New Group DM')+'</div>';
}
ICH.pages.friends={
  watch:['friends','friendRequests','users','dms','blocks'],
  title:R=>R.page==='friends'?icon('friends',16)+' Friends':ICH.APP_ICON+' Direct Messages',docTitle:()=>'Friends',
  top:R=>topBar(R.a||'online'),
  main(R){
    const tab=R.a||'online',me=S().meId();
    if(tab==='add')return addPage();
    if(tab==='pending'){
      const inn=S().incoming(),out=S().outgoing();
      return '<div class="list-wrap">'+searchBox()+(inn.length?'<div class="lh">Received \u2014 '+inn.length+'</div>'+inn.map(r=>reqRow(r,'in')).join(''):'')+(out.length?'<div class="lh">Sent \u2014 '+out.length+'</div>'+out.map(r=>reqRow(r,'out')).join(''):'')+(!inn.length&&!out.length?ui.empty('friends','No pending requests','There are no pending friend requests. Here\u2019s a Wumpus-sized hole where they would be.'):'')+'</div>';
    }
    let list=S().friendIds().map(S().user).filter(Boolean).filter(u=>!S().iBlocked(u.id));
    if(tab==='online')list=list.filter(u=>S().presence(u)!=='offline');
    list.sort((a,b)=>(S().presence(a)==='offline')-(S().presence(b)==='offline')||(a.display||'').localeCompare(b.display||''));
    return '<div class="list-wrap">'+searchBox()+'<div class="lh">'+(tab==='online'?'Online':'All friends')+' \u2014 '+list.length+'</div><div class="flist" data-keep="flist">'+list.map(friendRow).join('')+'</div>'+
      (!list.length?ui.empty('friends',tab==='online'?'No one\u2019s around to play with':'No friends yet',tab==='online'?'When friends are online they\u2019ll show up here.':'Add a friend to get started.'):'<div class="no-match" hidden>'+ui.empty('search','No matches','Nothing matches your search.')+'</div>')+'</div>';
  },
  aside(R){
    const act=S().friendIds().map(S().user).filter(u=>u&&u.activity&&S().presence(u)!=='offline'&&!u.bot);
    return '<h2 class="aside-h">Active Now</h2>'+(act.length?act.map(u=>{const a=u.activity,el=mmss(Date.now()-a.since);
      return '<div class="actcard" data-ctx="user:'+u.id+'"><div class="ac-top" data-act="profile" data-id="'+u.id+'">'+ui.avatar(u,32,{status:true})+'<div><b>'+esc(S().displayName(u.id))+'</b><small>'+esc(a.type==='listening'?'Listening to '+a.name:a.name+' \u2013 '+ICH.ago(a.since))+'</small></div><span class="ac-ic">'+icon(a.type==='listening'?'music':'gamepad',18)+'</span></div><div class="ac-body"><span class="ac-art" style="'+ui.coverStyle({a:'#1e3a8a',b:'#7c3aed',seed:a.name,glyph:'star',w:80,h:80,gs:.8,gx:10,gy:10,n:4})+'"></span><div><b>'+esc(a.detail||a.name)+'</b><small>'+esc(a.name)+'</small><small>'+el+' elapsed</small></div></div></div>'}).join(''):'<div class="aside-empty"><b>It\u2019s quiet for now...</b><p>When a friend starts an activity\u2014like playing a game or hanging out on voice\u2014we\u2019ll show it here!</p></div>');
  },
  mount(R,page){const i=$('#fsearch',page);if(i){i.value=query;i.oninput=()=>{query=i.value.toLowerCase();filter(page)};filter(page)}
    const t=$('#addName',page),b=$('#addBtn',page);if(t){const upd=()=>{b.disabled=!t.value.trim()};t.oninput=()=>{upd();addValue=t.value;const box=t.closest('.add-box');if(box&&addResult){box.classList.remove('okb','errb');const rp=$('#addRes',page);rp&&(rp.hidden=true);addResult=null}};upd();t.onkeydown=e=>{if(e.key==='Enter'&&!b.disabled)A.sendReq()};const m=$('#addMsg',page);m.oninput=()=>{$('#addCount',page).textContent=120-m.value.length}}}
};
function filter(page){const rows=$$('.frow',page);let shown=0;rows.forEach(r=>{const ok=!query||(r.dataset.q||'').includes(query)||(r.textContent||'').toLowerCase().includes(query);r.hidden=!ok;if(ok)shown++});const nm=$('.no-match',page);if(nm)nm.hidden=shown>0||!rows.length}
const searchBox=()=>'<div class="search-in">'+icon('search',16)+'<input id="fsearch" placeholder="Search" aria-label="Search friends" autocomplete="off"></div>';
function addPage(){
  return '<div class="add-page"><div class="add-hero"><h2>Add Friend</h2><p>You can add friends with their ICH username.</p></div><div class="add-box'+(addResult?(addResult.ok?' okb':' errb'):'')+'"><div class="add-row"><input id="addName" placeholder="You can add friends with their username." maxlength="32" autocomplete="off" aria-label="Username" value="'+esc(addValue)+'"'+(addResult?' aria-invalid="'+!addResult.ok+'" aria-describedby="addRes"':'')+'><button id="addBtn" class="btn primary" data-act="sendReq" disabled>Send Friend Request</button></div><div class="add-msg"><textarea id="addMsg" maxlength="120" placeholder="Personalize your request (Optional)" aria-label="Personalized message"></textarea><span id="addCount">120</span></div></div>'+
   (addResult?'<p id="addRes" role="status" class="'+(addResult.ok?'okt':'errt')+'">'+addResult.html+'</p>':'<p class="muted sm">What you write here will also show up in your DM if you become friends.</p>')+
   '<div class="hr"></div><h3>Other Places to Make Friends</h3><p>Don\u2019t have a username on hand? Check out our list of public servers that includes everything from gaming to cooking, music, anime and more.</p><button class="card-link" data-act="go" data-to="discover"><span class="gicon-g">'+icon('compass',20)+'</span><b>Explore Discoverable Servers</b>'+icon('right',18)+'</button></div>';
}
A.friendTab=el=>{const t=el.dataset.id;if(t!=='add')S().setPref('friendsTab',t);addResult=null;addValue='';ICH.go('friends/'+t)};
A.friendRowClick=(el,e)=>{if(e.target.closest('.ibtn')||e.target.closest('[data-act="profile"]'))return;A.msgUser({dataset:{id:el.dataset.id}})};
A.msgUser=el=>{const r=S().openDm(el.dataset.id);if(!r.ok)return ICH.toast(r.error,'err');ICH.go('dm/'+r.dm.id)};
A.userMore=(el,e)=>{e.stopPropagation();const r=el.getBoundingClientRect();ICH.ctx.user(el.dataset.id,{clientX:r.left,clientY:r.bottom+4})};
A.acceptReq=el=>{S().acceptRequest(el.dataset.id);ICH.toast('Friend added','ok')};
A.declineReq=el=>{S().declineRequest(el.dataset.id)};A.cancelReq=el=>{S().cancelRequest(el.dataset.id)};
A.sendReq=()=>{const v=$('#addName').value,r=S().sendFriendRequest(v,$('#addMsg').value);
  addResult=r.ok?{ok:true,html:r.accepted?'You\u2019re now friends with <b>'+esc(r.user.username)+'</b>!':'Success! Your friend request to <b>'+esc(r.user.username)+'</b> was sent.'}:{ok:false,html:esc(r.error)};
  addValue=r.ok?'':v;ICH.render();const i=$('#addName');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
A.newGroup=()=>Social.newDmPicker($('#topbar .ibtn'),true);
ICH.ctx.user=(id,e)=>{const u=S().user(id),me=S().meId();if(!u)return;const isMe=id===me,fr=S().isFriend(me,id);
  ICH.menu.open([{label:'Profile',icon:'user',onClick:()=>ICH.Profile.openFull(u)},isMe&&{label:'Edit Profile',icon:'edit',onClick:()=>{ICH.popout.close();ICH.modal.closeAll&&ICH.modal.closeAll();ICH.Profile.openEditor()}},isMe&&{label:'Set Custom Status',icon:'smile',onClick:()=>A.editStatus()},!isMe&&{label:'Message',icon:'chat',onClick:()=>A.msgUser({dataset:{id}})},!isMe&&{label:'Call',icon:'phone',onClick:()=>ICH.toast('Calls are simulated in this preview. No real call was started.')},{label:'Add Note',icon:'edit',onClick:()=>ICH.Profile.editNote(id)},{sep:1},
   !isMe&&!fr&&{label:'Add Friend',icon:'userplus',onClick:()=>{const r=S().sendFriendRequest(u.username,'');ICH.toast(r.ok?'Friend request sent':r.error,r.ok?'ok':'err')}},
   !isMe&&fr&&{label:'Remove Friend',icon:'x',danger:true,onClick:async()=>{if(await ICH.modal.confirm({title:'Remove '+u.display+'?',text:'You will no longer be friends.',ok:'Remove Friend',danger:true}))S().removeFriend(id)}},
   !isMe&&{label:S().isIgnored(id)?'Unignore':'Ignore',icon:'eyeoff',onClick:()=>Social.toggleIgnore(id)},
   !isMe&&(S().iBlocked(id)||!S().isOwner(id))&&{label:S().iBlocked(id)?'Unblock':'Block',icon:'ban',danger:!S().iBlocked(id),onClick:()=>Social.toggleBlock(id)},{sep:1},
   {label:'Copy User ID',icon:'id',onClick:()=>ICH.copy(id).then(()=>ICH.toast('Copied User ID','ok'))}],e.clientX,e.clientY)};
Social.toggleBlock=async function(id){const u=S().user(id);if(S().iBlocked(id)){S().unblock(id);return ICH.toast('Unblocked '+S().displayName(id),'ok')}
  if(S().isOwner(id)&&!S().iBlocked(id))return ICH.toast('ICH owners can\u2019t be blocked.','err');if(await ICH.modal.confirm({title:'Block \u2018'+S().displayName(id)+'\u2019?',text:'They won\u2019t be able to message you or send you friend requests, and their messages will be hidden behind \u201cblocked messages\u201d. Blocking also removes them as a friend. They won\u2019t be notified.',ok:'Block',danger:true})){S().block(id);ICH.toast('Blocked '+S().displayName(id))}};
Social.toggleIgnore=function(id){if(S().isIgnored(id)){S().unignore(id);ICH.toast('Unignored '+S().displayName(id),'ok')}else{S().ignore(id);ICH.toast('Ignored '+S().displayName(id)+'. They won\u2019t be notified and can still message you.')}};
/* v1.19: the picker could crash when a friend's profile hadn't loaded yet (online, profiles load as needed), didn't
   enforce the 9-friend limit, and "Add Friends" in a group started a new group. opts: {addTo:groupId} or {with:userId}. */
Social.newDmPicker=function(anchor,group,opts){opts=opts||{};
  const me=S().meId(),addTo=opts.addTo?S().dm(opts.addTo):null,already=new Set(addTo?addTo.members:[]),fixed=opts.with?[String(opts.with)]:[];
  const room=10-1-(addTo?addTo.members.length-1:0)-fixed.length; /* how many more you can pick */
  const ids=S().friendIds().filter(i=>!S().iBlocked(i)&&!already.has(i)&&!fixed.includes(i)&&!((S().user(i)||{}).bot));
  const nm=i=>{const u=S().user(i);return u?{d:String(u.display||u.username||('user'+i)),u:String(u.username||''),o:u}:{d:'user'+i,u:'',o:null}};
  const title=addTo?'Add friends to '+esc(S().dmTitle(addTo)):(group?'Select friends for a group DM':'Select Friends');
  const sub=room<=0?'This group is full (10 people).':(addTo||group?'You can add '+room+' more friend'+(room===1?'':'s')+'.':'Start a conversation');
  const rows=ids.map(i=>{const n=nm(i);return '<label class="pk-row" data-q="'+esc((n.d+' '+n.u).toLowerCase())+'">'+(n.o?ui.avatar(n.o,28):'<span class="av" style="--s:28px"></span>')+'<span>'+esc(n.d)+(n.u?' <small>'+esc(n.u)+'</small>':'')+'</span><input type="checkbox" value="'+esc(i)+'"></label>'}).join('');
  const html='<div class="picker"><b>'+title+'</b><small id="pksub">'+sub+'</small><input class="input" id="pkq" placeholder="Type the username of a friend" autocomplete="off"><div class="pk-list">'+(rows||'<div class="pk-empty muted">'+(addTo?'All your friends are already in it.':'No friends to add yet. Add some from the Friends page.')+'</div>')+'</div><button class="btn primary w100" id="pkgo"'+(rows&&room>0?'':' disabled')+'>'+(addTo?'Add to Group':'Create DM')+'</button></div>';
  const p=ICH.popout.open(html,anchor,{cls:'pickerpop'});if(!p)return;
  const qi=$('#pkq',p),go=$('#pkgo',p),checked=()=>$$('input[type=checkbox]:checked',p).map(x=>x.value);
  if(qi){qi.focus();qi.oninput=()=>$$('.pk-row',p).forEach(r=>r.hidden=!r.dataset.q.includes(qi.value.toLowerCase()))}
  const sync=()=>{const n=checked().length;$$('input[type=checkbox]',p).forEach(x=>{if(!x.checked)x.disabled=n>=room});
    if(go&&!addTo)go.textContent=n+fixed.length>=2?'Create Group DM':'Create DM';const sb=$('#pksub',p);if(sb&&room>0)sb.textContent=n?n+' of '+room+' picked':sub};
  $$('input[type=checkbox]',p).forEach(x=>x.onchange=sync);sync();
  if(go)go.onclick=()=>{const v=checked();
    if(!v.length)return ICH.toast('Pick at least one friend','err');
    if(addTo){const r=S().addToGroup(addTo.id,v);ICH.popout.close();return r.ok?ICH.toast('Added to the group','ok'):ICH.toast(r.error,'err')}
    const all=fixed.concat(v);
    if(all.length===1){const r=S().openDm(all[0]);ICH.popout.close();return r.ok?ICH.go('dm/'+r.dm.id):ICH.toast(r.error,'err')}
    const r=S().createGroupDm(all);ICH.popout.close();r.ok?ICH.go('dm/'+r.dm.id):ICH.toast(r.error,'err')};
};
})();
