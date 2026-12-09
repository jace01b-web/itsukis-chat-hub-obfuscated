/* js/features/profile.js - profile card/popout, full profile, profile editor (live preview), notes */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions,C=ICH.Catalog;
const FREE={deco:['none','ice','vines'],fr:['none','glass'],fx:['none','snow'],np:['none','tide'],ns:['default','pixel']};
const owned=(t,id)=>(FREE[t]||[]).includes(id)||S().owns(t+'_'+id);
const P=ICH.Profile={owned,FREE};
const GIF_MAX=2*1048576;/* animated avatars (Nitro); the rules allow a bit more for the base64 text */
const bannerStyle=u=>ICH.Art.bannerCss(u.banner);
/* the card: used by popout, DM sidebar, full profile and the editor preview */
/* friend-state button for cards (updates live when requests change) */
function friendState(uid){const me=S().meId();if(uid===me)return 'self';if(S().iBlocked(uid))return 'blocked';if(S().isFriend(me,uid))return 'friends';
  if(ICH.IDB.get('friendRequests',me+'>'+uid))return 'sent';if(ICH.IDB.get('friendRequests',uid+'>'+me))return 'incoming';return 'none'}
function friendBtn(uid){const st=friendState(uid);
  if(st==='self'||st==='blocked')return '';
  const m={friends:['usercheck','Friends','friendStateInfo'],sent:['userclock','Friend Request Sent','cancelFromCard'],incoming:['usercheck','Accept Friend Request','acceptFromCard'],none:['userplus','Add Friend','addFriendFromCard']}[st];
  return '<button class="pc-btn fs-'+st+'" data-act="'+m[2]+'" data-id="'+uid+'" data-tip="'+m[1]+'" aria-label="'+m[1]+'">'+icon(m[0],16)+'</button>'}
function actsHtml(u){return friendBtn(u.id)+'<button class="pc-btn" data-act="userMore" data-id="'+u.id+'" data-tip="More" aria-label="More">'+icon('moreh',16)+'</button>'}
P.friendState=friendState;
function card(u,o){
  o=o||{};u=S().profileView(u);const me=S().meId(),isMe=u.id===me,sid=o.sid;if(!o.preview&&ICH.wantBanner)try{ICH.wantBanner(u.id)}catch(_){}
  const ms=isMe?[]:S().mutualServers(me,u.id),mf=isMe?[]:S().mutualFriends(me,u.id);
  const look=ICH.Art.profileLook(u,!!o.preview),avs=o.full?120:80;
  const fr=ui.frameId(u),frame=fr?' framed':'',fx=o.fxOuter?'':ui.fxLayer(u.effect);/* v1.15.2: o.fxOuter = the caller puts the profile effect on the whole popup. v1.15: the frame is a layer inside the edge (o.frameOuter: the caller puts it on the popup / window) */
  const roles=sid?S().memberRoles(sid,u.id).filter(r=>r.pos>0):[];
  let h='<div data-uid="'+esc(u.id)+'" class="pcard'+frame+(o.full?' pc-full':'')+(look.themed?' themed':'')+(look.img?' has-img':'')+(o.cls?' '+o.cls:'')+'"'+(look.themed?' style="--th-a:'+esc(look.a)+';--th-b:'+esc(look.b)+'"':'')+'>'+fx+
   '<div class="pc-banner" style="'+look.banner+'">'+(o.noActions?'':'<div class="pc-acts" data-uid="'+u.id+'">'+(isMe?'<button class="pc-btn" data-act="userMore" data-id="'+u.id+'" data-tip="More" aria-label="More">'+icon('moreh',18)+'</button>':actsHtml(u))+'</div>')+'</div>'+
   '<div class="pc-av" style="--avs:'+avs+'px">'+ui.avatar(u,avs,{status:true,cls:'big',anim:o.preview?'force':true})+((u.customStatus||u.statusEmoji)&&!o.noBubble?'<div class="bubble'+(isMe?' mine':'')+'" '+(isMe?'data-act="editStatus" data-tip="Edit status" ':'')+'><span class="bub-t">'+(u.statusEmoji?'<span class="bub-e">'+(ICH.emojiHtml?ICH.emojiHtml(u.statusEmoji,u.id):esc(u.statusEmoji))+'</span>':'')+esc(u.customStatus||'')+'</span></div>':(isMe&&!o.noBubble&&!o.preview?'<div class="bubble mine empty" data-act="editStatus"><span class="bub-t">'+icon('plus',14)+' Add Status</span></div>':''))+'</div><div class="pc-body">'+
   '<div class="pc-name">'+ui.name(u)+(u.limited?'<span class="limwarn" tabindex="0" data-tip="Unable to load profile banner, badges, and about me." aria-label="Unable to load profile banner, badges, and about me.">'+icon('alert',16)+'</span>':'')+'</div><div class="pc-user">'+esc(u.username)+(u.pronouns?' • '+esc(u.pronouns):'')+(u.bot?'<span class="botTag">BOT</span>':'')+ui.badges(u)+(isMe?'':S().iBlocked(u.id)?'<span class="chip blockedchip">Blocked</span>':'')+'</div>';
  if(!isMe&&(ms.length||mf.length))h+='<div class="pc-mut">'+(mf.length?'<span class="avs">'+mf.slice(0,3).map(i=>ui.avatar(S().user(i),16,{deco:false})).join('')+'</span>'+mf.length+' Mutual Friend'+(mf.length>1?'s':''):'')+(mf.length&&ms.length?' • ':'')+(ms.length?ms.length+' Mutual Server'+(ms.length>1?'s':''):'')+'</div>';
  if(roles.length)h+='<div class="pc-roles">'+roles.map(r=>'<span class="rolechip"><i style="background:'+(r.color||'#99aab5')+'"></i>'+esc(r.name)+'</span>').join('')+'</div>';
  if(u.bio)h+='<div class="pc-sec"><div class="pc-bio">'+ICH.md(u.bio,{emoAuthor:u.id})+'</div></div>';
  if(o.full)h+=fullInfo(u,o);else if(u.memberSince>0)h+='<div class="pc-sec"><div class="pc-lbl">Member Since</div><div>'+ICH.dateLong(u.memberSince)+'</div></div>';
  if(u.activity&&S().presence(u)!=='offline'&&!o.noActivity){const a=u.activity;h+='<div class="pc-act"><div class="pc-lbl">'+(a.type==='listening'?'Listening to':'Playing')+'</div><div class="pa-row"><span class="ac-art" style="'+ui.coverStyle({a:'#1e3a8a',b:'#7c3aed',seed:a.name,glyph:'star',w:80,h:80,gs:.8,gx:10,gy:10,n:4})+'"></span><div><b>'+esc(a.name)+'</b><small>'+esc(a.detail||'')+'</small><small class="g">'+icon('gamepad',12)+' '+Math.floor((Date.now()-a.since)/6e4)+'m</small></div></div></div>'}
  return h+'</div>'+(fr&&!o.frameOuter?ui.frameLayer(fr):'')+'</div>';
}
/* keep every open card's friend button in sync with requests / friendships */
ICH.IDB.onChange(st=>{if(!['friends','friendRequests','blocks'].includes(st))return;requestAnimationFrame(()=>{
  document.querySelectorAll('.pc-acts[data-uid]').forEach(el=>{const u=S().user(el.dataset.uid);if(u)el.innerHTML=actsHtml(u)});
  document.querySelectorAll('.fp-actions[data-uid]').forEach(el=>{el.innerHTML=fpActs(el.dataset.uid)})})});
function fpActs(uid){const st=friendState(uid);
  const fb={friends:'',blocked:'<button class="btn secondary" data-act="unblockFromProfile" data-id="'+uid+'">Unblock</button>',sent:'<button class="btn secondary" data-act="cancelFromCard" data-id="'+uid+'">'+icon('userclock',16)+' Pending</button>',incoming:'<button class="btn success" data-act="acceptFromCard" data-id="'+uid+'">'+icon('usercheck',16)+' Accept</button>',none:'<button class="btn primary" data-act="addFriendFromCard" data-id="'+uid+'">'+icon('userplus',16)+' Add Friend</button>'}[st]||'';
  return '<button class="btn secondary" data-act="msgUser" data-id="'+uid+'">'+icon('chat',16)+' Message</button>'+fb+(st==='friends'?'<button class="btn secondary icon-only" data-act="friendStateInfo" data-id="'+uid+'" data-tip="Friends" aria-label="Friends">'+icon('usercheck',16)+'</button>':'')+(ICH.modButton?ICH.modButton(uid):'')+'<button class="btn secondary icon-only" data-act="userMore" data-id="'+uid+'" aria-label="More">'+icon('moreh',16)+'</button>'}
P.fpActs=fpActs;
function fullInfo(u,o){
  const me=S().meId(),f=S().friendRow(me,u.id);
  /* v1.11: dates the database doesn't have (old accounts, friendships made on the old site) are left out instead of showing 1970 */
  let h=u.memberSince>0?'<div class="pc-sec"><div class="pc-lbl">Member Since</div><div>'+ICH.dateLong(u.memberSince)+'</div></div>':'';
  if(f&&u.id!==me&&f.since>0)h+='<div class="pc-sec"><div class="pc-lbl">Friends Since</div><div>'+ICH.dateLong(f.since)+'</div></div>';
  /* v1.15.2: Connections are hidden for now */
  if(!(o&&o.preview))h+='<div class="pc-sec"><div class="pc-lbl">Note <small>(only visible to you)</small></div><div class="notebox" data-act="editNote" data-id="'+u.id+'">'+(S().note(u.id)?esc(S().note(u.id)):'<i>Click to add a note</i>')+'</div></div>';
  return h;
}
P.card=card;
/* a banner that arrives after the card was drawn (they load on demand) slides into every open card */
window.addEventListener('ich-banner',e=>{const id=String(e.detail);document.querySelectorAll('.pcard[data-uid="'+id+'"]:not(.preview)').forEach(el=>{const u=S().user(id);if(!u)return;const look=ICH.Art.profileLook(S().profileView(u),false),b=el.querySelector('.pc-banner');if(b)b.setAttribute('style',look.banner);el.classList.toggle('has-img',!!look.img)})});
/* v1.15: an animated avatar that loads after the card was drawn (they load on demand, like banners) starts playing in it */
window.addEventListener('ich-avgif',e=>{const id=String(e.detail);document.querySelectorAll('.pcard[data-uid="'+id+'"]:not(.preview) .pc-av').forEach(el=>{const u=S().user(id);if(!u)return;
  const st=el.querySelector('.av.big>.st');const tmp=document.createElement('div');tmp.innerHTML=ui.avatar(S().profileView(u),+(el.style.getPropertyValue('--avs')||'80').replace('px',''),{status:!!st,cls:'big',anim:true});
  const old=el.querySelector('.av.big');if(old&&tmp.firstChild)old.replaceWith(tmp.firstChild)})});
P.popout=function(uid_,anchor,sid){
  const u=S().user(uid_);if(!u)return;const me=S().meId();
  const html='<div class="pp-in">'+card(u,{sid,frameOuter:true,fxOuter:true})+(u.id!==me?'<div class="pc-msg"><input class="input" id="pcMsg" placeholder="Message @'+esc(u.display)+'" autocomplete="off"></div>':'<div class="pc-msg"><button class="btn secondary w100" data-act="editProfile">Edit Profile</button></div>')+'<div class="pc-foot"><button class="linkbtn" data-act="viewFull" data-id="'+u.id+'">View Full Profile</button></div></div>';
  const p=ICH.popout.open(html,anchor,{cls:'profilepop'});{const pv=S().profileView(u);/* the effect covers the whole popup, down to "View Full Profile" */p.insertAdjacentHTML('beforeend',ui.fxLayer(pv.effect));ui.frameOn(p,ui.frameId(pv))}{const pc=$('.pcard',p);if(pc&&pc.classList.contains('themed'))p.style.setProperty('--th-b',pc.style.getPropertyValue('--th-b'))}const i=$('#pcMsg',p);
  if(i)i.onkeydown=e=>{if(e.key==='Enter'&&i.value.trim()){const r=S().openDm(u.id);if(!r.ok)return ICH.toast(r.error,'err');const m=S().sendMessage(r.dm.id,{text:i.value});ICH.popout.close();m.ok?(ICH.go('dm/'+r.dm.id),ICH.Chat&&ICH.Chat.simReply(r.dm.id)):ICH.toast(m.error,'err')}};
};
P.openFull=function(u){
  u=typeof u==='string'?S().user(u):u;if(!u)return;u=S().profileView(u);const me=S().meId(),isMe=u.id===me;ICH.popout.close();
  const ms=isMe?[]:S().mutualServers(me,u.id),mf=isMe?[]:S().mutualFriends(me,u.id);
  /* v1.15.2: Activity and Wishlist are gone for now: your own full profile is just the card, others' show mutual friends / servers */
  const tabs=isMe?[]:[['friends',(mf.length||'No')+' Mutual Friend'+(mf.length===1?'':'s')],['servers',ms.length+' Mutual Server'+(ms.length===1?'':'s')]];
  let tab=tabs.length?tabs[0][0]:'';
  const body=()=>{
    if(tab==='board')return boardHtml(u,false);
    if(tab==='activity'){const a=u.activity&&S().presence(u)!=='offline';return a?'<div class="act-big"><span class="ac-art lg" style="'+ui.coverStyle({a:'#1e3a8a',b:'#7c3aed',seed:u.activity.name,glyph:'star',w:120,h:120,n:5})+'"></span><div><small>'+(u.activity.type==='listening'?'Listening':'Playing')+'</small><h3>'+esc(u.activity.name)+'</h3><p>'+esc(u.activity.detail||'')+'</p></div></div>':'<div class="empty-act"><b>'+esc(u.display)+' doesn\u2019t have any activity to share here</b><p>Guess they\u2019re cosplaying as a ghost \uD83D\uDC7B leave some cookies to lure them out</p>'+(!isMe?'<button class="btn secondary" data-act="msgUser" data-id="'+u.id+'">'+icon('chat',14)+' Message</button>':'')+'</div>'}
    if(tab==='wish')return ui.empty('gift','Your wishlist is empty','Heart items in the Shop and they\u2019ll appear here.');
    if(tab==='friends')return mf.length?mf.map(i=>{const x=S().user(i);return '<div class="frow" data-act="profile" data-id="'+i+'">'+ui.avatar(x,32,{status:true})+'<div class="frow-t"><div class="frow-n">'+ui.name(x)+'</div></div></div>'}).join(''):ui.empty('friends','No mutual friends','');
    return ms.length?ms.map(s=>'<div class="frow" data-act="openServerFrom" data-id="'+s.id+'">'+ui.srvIcon(s,32)+'<div class="frow-t"><div class="frow-n">'+esc(s.name)+'</div></div></div>').join(''):ui.empty('compass','No mutual servers','');
  };
  const m=ICH.modal.open({raw:true,cls:'fullprofile'+(tabs.length?'':' fp-solo'),html:'<button class="modal-x" data-close aria-label="Close">'+icon('x',18)+'</button><div class="fp-left">'+card(u,{full:true,noBubble:false,noActions:true,noActivity:true,frameOuter:true})+'</div>'+(tabs.length?'<div class="fp-right"><nav class="tabs fp-tabs">'+tabs.map(([k,l],i)=>'<button class="tab'+(i?'':' active')+'" data-t="'+k+'">'+esc(l)+'</button>').join('')+'</nav><div class="fp-body" id="fpBody">'+body()+'</div></div>':''),
    mount:(el,close)=>{ICH.on(el,'click','.fp-tabs .tab',t=>{tab=t.dataset.t;$$('.fp-tabs .tab',el).forEach(x=>x.classList.toggle('active',x===t));$('#fpBody',el).innerHTML=body()});
      ICH.on(el,'click','[data-act]',t=>{if(['profile','msgUser','openServerFrom'].includes(t.dataset.act))close()})}});
  {const box=m.el&&(m.el.classList.contains('fullprofile')?m.el:m.el.querySelector('.fullprofile'));ui.frameOn(box,ui.frameId(u))}
  if(!isMe){const row=document.createElement('div');row.className='fp-actions';row.dataset.uid=u.id;row.innerHTML=fpActs(u.id);const nm=$('.pc-user',m.el);nm&&nm.after(row)}
  else{const row=document.createElement('div');row.className='fp-actions';row.innerHTML='<button class="btn secondary" data-act="editProfile">'+icon('edit',16)+' Edit Profile</button><button class="btn secondary icon-only" data-act="userMore" data-id="'+esc(u.id)+'" aria-label="More">'+icon('moreh',16)+'</button>';const nm=$('.pc-user',m.el);nm&&nm.after(row)}
};
A.profile=el=>P.popout(el.dataset.id,el.classList.contains('frow')?(el.querySelector('.av')||el):el,el.dataset.sid||null);
A.viewFull=el=>{P.openFull(el.dataset.id)};
A.openServerFrom=el=>{ICH.modal.closeAll();A.openServer({dataset:{id:el.dataset.id}})};
A.addFriendFromCard=el=>{const u=S().user(el.dataset.id),r=S().sendFriendRequest(u.username,'');ICH.toast(r.ok?(r.accepted?'You\u2019re now friends with '+S().displayName(u.id):'Friend request sent'):r.error,r.ok?'ok':'err')};
A.cancelFromCard=async el=>{const id=el.dataset.id;if(await ICH.modal.confirm({title:'Cancel friend request?',text:'Your request to '+S().displayName(id)+' will be withdrawn.',ok:'Cancel Request',cancel:'Keep',danger:true})){S().cancelRequest(id);ICH.toast('Friend request cancelled')}};
A.acceptFromCard=el=>{S().acceptRequest(el.dataset.id);ICH.toast('You\u2019re now friends with '+S().displayName(el.dataset.id),'ok')};
A.friendStateInfo=el=>{const id=el.dataset.id;ICH.menu.openFor(el,[{header:'You\u2019re friends'},{label:'Remove Friend',icon:'x',danger:true,onClick:async()=>{if(await ICH.modal.confirm({title:'Remove \u2018'+S().displayName(id)+'\u2019',text:'Are you sure you want to remove them as a friend?',ok:'Remove Friend',danger:true}))S().removeFriend(id)}}],{align:'right'})};
A.unblockFromProfile=el=>{S().unblock(el.dataset.id);ICH.toast('Unblocked '+S().displayName(el.dataset.id),'ok');ICH.modal.closeAll();P.openFull(el.dataset.id)};
A.editNote=el=>P.editNote(el.dataset.id);
P.editNote=async function(id){const v=await ICH.modal.prompt({title:'Note about '+S().displayName(id),label:'Only visible to you',value:S().note(id),max:256});if(v!==null){S().setNote(id,v);ICH.toast('Note saved','ok');const nb=$('.notebox[data-id="'+id+'"]');if(nb)nb.innerHTML=v?esc(v):'<i>Click to add a note</i>'}};
A.addConn=async()=>{const v=await ICH.modal.prompt({title:'Add Connection',label:'Handle (demo only, not verified)',max:40});if(v){const me=S().me();S().updateMe({connections:(me.connections||[]).concat({type:'custom',name:v})});ICH.toast('Connection added (not verified, demo)','ok')}};
A.editStatus=()=>{const me=S().me();let emo=me.statusEmoji||'';ICH.popout.close();
  const eh=()=>emo?(ICH.emojiHtml?ICH.emojiHtml(emo):esc(emo)):icon('smile',22);
  ICH.modal.open({title:'Set a custom status',cls:'sm csmodal',html:'<div class="cs-prev">'+ui.avatar(me,40,{status:true,deco:false})+'<div><b>'+esc(S().displayName(me.id))+'</b><small id="csPv"></small></div></div><label class="lbl">What’s cookin’?</label><div class="cs-row"><button class="cs-emo" id="csE" data-tip="Pick an emoji (optional)">'+eh()+'</button><input class="input" id="csT" maxlength="128" placeholder="Support has arrived!" value="'+esc(me.customStatus||'')+'"><button class="cs-x" id="csX" aria-label="Clear">'+icon('x',14)+'</button></div>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>Save</button>',
    mount:(el,close)=>{const t=$('#csT',el),pv=$('#csPv',el),E=$('#csE',el);const upd=()=>{pv.innerHTML=(emo?'<span class="bub-e">'+eh()+'</span> ':'')+esc(t.value||'No status')};upd();t.oninput=upd;setTimeout(()=>t.focus(),30);
      E.onclick=()=>{const p=ICH.popout.open('<div class="expick rpick">'+ICH.EmojiPicker.html()+'</div>',E,{place:'bottom',cls:'expop rpop'});ICH.EmojiPicker.bind(p,v=>{ICH.popout.close();emo=v;E.innerHTML=eh();upd()})};
      $('#csX',el).onclick=()=>{emo='';t.value='';E.innerHTML=eh();upd();t.focus()};
      t.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('[data-ok]',el).click()}};
      $('[data-ok]',el).onclick=()=>{const r=S().updateMe({customStatus:t.value.trim(),statusEmoji:emo});if(r&&r.ok===false)return ICH.toast(r.error,'err');close();ICH.toast(t.value.trim()||emo?'Status set':'Status cleared','ok')}}})};
/* ---------- widgets ---------- */
const WIDGETS={games:{label:'Games I Like',desc:'Add up to 20 games'},favorite:{label:'Favorite Game',desc:'Choose 1 game'},activity:{label:'Activity',desc:'Show what you are doing'},note:{label:'Quote Board',desc:'A line you like'}};
const GAMEART=g=>ui.coverStyle({a:'hsl('+(ICH.hash(g)%360)+',60%,30%)',b:'hsl('+((ICH.hash(g)+60)%360)+',70%,45%)',seed:g,w:120,h:160,n:6});
function widgetHtml(w,edit,idx,len){
  let h='<div class="widget"><div class="w-head"><div><b>'+esc(w.title||WIDGETS[w.type].label)+'</b>'+(w.type!=='note'?'<small>'+esc(WIDGETS[w.type].desc)+'</small>':'')+'</div>'+(edit?'<div class="w-ctl"><button class="ibtn sm" data-act="wUp" data-id="'+w.id+'" '+(idx===0?'disabled':'')+' aria-label="Move up">'+icon('up',14)+'</button><button class="ibtn sm" data-act="wDown" data-id="'+w.id+'" '+(idx===len-1?'disabled':'')+' aria-label="Move down">'+icon('down',14)+'</button>'+(w.type==='games'?'<button class="ibtn sm" data-act="wAddGame" data-id="'+w.id+'" aria-label="Add game">'+icon('plus',14)+'</button>':'')+'<button class="ibtn sm" data-act="wDel" data-id="'+w.id+'" aria-label="Remove widget">'+icon('trash',14)+'</button></div>':'')+'</div>';
  if(w.type==='games')h+='<div class="w-games">'+(w.games||[]).map(g=>'<div class="gcover" style="'+GAMEART(g)+'" title="'+esc(g)+'"><span>'+esc(g)+'</span>'+(edit?'<button class="gx" data-act="wRemGame" data-id="'+w.id+'" data-g="'+esc(g)+'" aria-label="Remove '+esc(g)+'">'+icon('x',12)+'</button>':'')+'</div>').join('')+'</div>';
  if(w.type==='favorite')h+='<div class="w-fav"><div class="gcover" style="'+GAMEART(w.game||'x')+'"><span>'+esc(w.game||'?')+'</span></div><div><b>'+esc(w.game||'Pick a game')+'</b><i>'+esc(w.blurb||'')+'</i><div class="tagrow">'+(w.tags||[]).map(t=>'<span class="tagc">'+esc(t)+'</span>').join('')+'</div></div></div>';
  if(w.type==='activity')h+='<div class="w-note">'+esc(ui.activityText(S().me())||'Nothing right now')+'</div>';
  if(w.type==='note')h+='<div class="w-note">'+esc(w.text||'')+'</div>';
  return h+'</div>';
}
function boardHtml(u,edit){const ws=u.widgets||[];return (edit?'<div class="board-h"><b>Your Widgets</b><button class="btn secondary sm" data-act="wAdd">'+icon('plus',14)+' Add Widget</button></div>':'')+(ws.length?ws.map((w,i)=>widgetHtml(w,edit,i,ws.length)).join(''):ui.empty('layout','No widgets yet',edit?'Add a widget to show off your games.':u.display+' hasn\u2019t added any widgets.'))}
/* ---------- editor ---------- */
let draft=null,sec=null,eroot=null,lockedPicked={};
/* v1.18.6: did you change the banner image / avatar in this editor? If not, saving keeps whatever is on your profile NOW.
   (Banners and animated avatars load on demand: one that arrived after the editor opened used to be wiped on save.) */
let touched={banner:false,avatar:false};
const SECTIONS=[['about','Profile','user','Your names, pronouns, about me and status.'],['avatar','Avatar','image','Your picture and the decoration around it.'],['ns','Name Style','text','How your display name looks everywhere it shows.'],
  ['theme','Banner & Theme','palette','The top of your profile and the colours of the card.'],['fxfr','Effect & Frame','sparkle','A moving effect over your profile and a frame around it.'],['np','Nameplate','layout','The background behind your name in member lists.']];
function syncLazy(){if(!draft)return;const me=S().me()||{};if(!touched.banner){const b=Object.assign({},draft.banner),mi=(me.banner||{}).img;if(mi)b.img=mi;else delete b.img;draft.banner=b}
  if(!touched.avatar){draft.avatarImg=me.avatarImg||null;draft.avatarGif=me.avatarGif||null}}
function previewUser(){syncLazy();return Object.assign({},S().me(),draft,{__preview:true})}
/* your banner / animated avatar arriving while the editor is open */
['ich-banner','ich-avgif'].forEach(ev=>window.addEventListener(ev,e=>{if(eroot&&String(e.detail)===String(S().meId()))requestAnimationFrame(()=>{prevAll();updSave()})}));
const CLASSIC=[['','None',''],['ring','Simple Ring',''],['dots','Dotted',''],['dash','Dashed',''],['glow','Soft Glow',''],['leaf','Leaves',''],['spark','Sparkle','vip'],['frost','Frost','vip'],['flame','Ember','vip'],['bloom','Bloom','vip'],['crown','Crowned','mvp'],['prism','Prism','mvp'],['aurora','Aurora','mvp'],['gold','Gold Trim','mvp']];
const tierNow=()=>ICH.Entitlements.tier(S().meId());
const classicOk=t=>!t||S().isOwner(S().meId())||tierNow()==='nitro'||(t==='vip'&&tierNow()==='basic');
const canStyle=()=>S().isOwner(S().meId())||tierNow()==='nitro';
/* v1.19.1: themes are split in two: Winterfest themes you unlocked (free to wear, no Nitro needed) and Nitro themes.
   Each tile says which it is, so nobody thinks an unlocked theme needs Nitro (or that a Nitro one is free). */
function themePicker(nT){const C=ICH.Catalog,cur=JSON.stringify(draft.themeColors||null);
  const tile=(t,tag)=>{const sel=cur===JSON.stringify(t.grad?t.grad.slice(0,2):null),lock=tag==='nitro'&&!nT;
    return '<button class="pick th-pick'+(sel?' sel':'')+(lock?' locked':'')+'" data-act="pickTheme" data-t="'+esc(t.id)+'" aria-label="'+esc(t.name)+(tag==='ev'?' (unlocked)':tag==='nitro'?' (Nitro)':'')+'" aria-pressed="'+sel+'">'+
      '<div class="pick-prev"><div class="sw" style="'+(t.grad?'background:linear-gradient(180deg,'+t.grad.join(',')+')':'background:var(--bg-float)')+'"></div></div><span>'+esc(t.name)+'</span>'+
      (tag==='ev'?'<i class="th-tag th-ev">'+icon('check',9)+' UNLOCKED</i>':tag==='nitro'?'<i class="th-tag th-nitro">'+icon('nitro',9)+' NITRO</i>':'')+(lock?'<i class="lk">'+icon('lock',12)+'</i>':'')+'</button>'};
  const ev=C.THEMES.filter(t=>t.event&&S().owns('th_'+t.id)),nitro=C.THEMES.filter(t=>!t.event);
  let h='<div class="sub-h">Profile Theme</div><p class="ed-hint">Two colours that wash over your whole profile card.</p>';
  if(ev.length)h+='<div class="th-group"><div class="th-gh">'+icon('check',12)+' Unlocked <small>yours to wear, no Nitro needed</small></div><div class="pick-grid">'+tile({id:'',name:'None',grad:null},'')+ev.map(t=>tile(t,'ev')).join('')+'</div></div>';
  h+='<div class="th-group"><div class="th-gh">'+icon('nitro',12)+' Nitro themes <small>'+(nT?'included with your Nitro':'preview only without Nitro')+'</small></div><div class="pick-grid">'+(ev.length?'':tile({id:'',name:'None',grad:null},''))+nitro.map(t=>tile(t,'nitro')).join('')+'</div></div>';
  return h}
function pickItem(type,list,key,label){
  /* v1.12: event items (Winterfest) only show once you own them */
  list=list.filter(it=>!it.event||owned(type,it.id)||draft[key]===it.id);
  return '<div class="pick-grid">'+list.map(it=>{const own=owned(type,it.id),sel=draft[key]===it.id;
    return '<button class="pick'+(sel?' sel':'')+(own?'':' locked')+'" data-act="pick" data-type="'+type+'" data-key="'+key+'" data-v="'+it.id+'" aria-label="'+esc(it.name)+'" aria-pressed="'+sel+'"><div class="pick-prev">'+previewFor(type,it)+'</div><span>'+esc(it.name)+'</span>'+(own?'':'<i class="lk">'+icon('lock',12)+'</i>')+'</button>'}).join('')+'</div>';
}
function previewFor(type,it){const u=Object.assign({},previewUser());
  if(type==='deco')return ui.avatar(Object.assign({},u,{deco:it.id}),44,{});
  if(type==='np')return ui.npSample(u,it.id);
  if(type==='ns')return '<span class="nm ns-'+it.id+'">'+esc(u.display)+'</span>';
  if(type==='fr')return '<div class="fr-sample'+(it.id!=='none'?' frame-'+it.id:'')+'"></div>';
  if(type==='fx')return '<div class="fx-sample">'+ui.fxLayer(it.id)+'</div>';return ''}
function editorTabs(){return SECTIONS.map(([k,l,ic])=>'<button class="ed2-tab'+(sec===k?' on':'')+'" data-act="eSec" data-id="'+k+'" role="tab" aria-selected="'+(sec===k)+'">'+icon(ic,16)+'<span>'+esc(l)+'</span></button>').join('')}
function editorLeft(){
  const S0=SECTIONS.find(x=>x[0]===sec)||SECTIONS[0];let h='<div class="ed2-sh"><h3>'+esc(S0[1])+'</h3><p>'+esc(S0[3])+'</p></div>';
  if(sec==='np')h+='<div class="np-grid-wrap">'+pickItem('np',C.NAMEPLATES,'nameplate')+'</div>';
  if(sec==='ns'){const NF=ICH.NameFX,ok=canStyle(),u=previewUser(),cs=draft.nameColors||[],nch=ok?'':'<span class="chip nitro-chip">'+icon('nitro',10)+' NITRO</span>';
    h+='<p class="ed-hint">'+(ok?'Pick a font, an effect and colours. They show everywhere your name does.':'Display name styles are a Nitro perk. You can try them here, but they won’t be saved.')+'</p>'+
      '<div class="sub-h">Font '+nch+'</div><div class="nf-grid">'+NF.FONTS.map(([k,l,f])=>'<button class="nf-opt'+((draft.nameFont||'')===k?' sel':'')+'" data-act="nfFont" data-v="'+k+'" style="'+(f?'font-family:'+esc(f):'')+'"><b>Aa</b><small>'+esc(l)+'</small></button>').join('')+'</div>'+
      '<div class="sub-h">Effect '+nch+'</div><div class="nf-chips">'+NF.EFFECTS.map(([k,l])=>'<button class="nf-chip'+((draft.nameEffect||'solid')===k?' sel':'')+'" data-act="nfEffect" data-v="'+k+'"><span style="'+esc(NF.css(Object.assign({},u,{nameEffect:k,nameColors:cs.length?cs:['#ffffff','#5865f2']})))+'">'+l+'</span></button>').join('')+'</div>'+
      '<div class="sub-h">Colors '+nch+'</div><div class="nf-colors"><label class="nf-col"><span>Primary</span><input type="color" id="nfC1" value="'+esc(cs[0]||'#ffffff')+'"></label><label class="nf-col'+(['gradient','neon','toon','pop'].includes(draft.nameEffect)?'':' dim')+'"><span>Secondary</span><input type="color" id="nfC2" value="'+esc(cs[1]||cs[0]||'#5865f2')+'"></label><button class="btn ghost sm" data-act="nfReset">Reset style</button></div>'+
      '<div class="colors">'+NF.SWATCHES.map(c=>'<button class="colordot'+(cs[0]===c?' sel':'')+'" style="background:'+c+'" data-act="nfSwatch" data-c="'+c+'" aria-label="'+c+'"></button>').join('')+'</div>'+
      '<div class="sub-h">Shop name styles</div><p class="ed-hint">Used when you haven’t picked a font, effect or colour above.</p>'+pickItem('ns',C.NAMESTYLES,'nameStyle')}
  if(sec==='avatar')h+='<div class="sub-h">Avatar</div><div class="av-presets">'+C.AVATAR_PRESETS.map((p,i)=>'<button class="presetav" data-act="pickAv" data-i="'+i+'" aria-label="Preset avatar '+(i+1)+'"><img src="'+ICH.Art.avatarUri({id:'p'+i,avatar:p,display:previewUser().display})+'" alt=""></button>').join('')+'</div><label class="btn secondary sm up">Upload image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" id="avUp" hidden></label> <button class="btn ghost sm" data-act="pickAv" data-i="-1">Remove image</button>'+
    '<p class="av-gifnote">'+(S().hasPerk('animatedAvatar')?icon('nitro',14)+' Nitro: upload a GIF (up to 2 MB) and it plays on your profile. Chats show its first frame.':icon('nitro',14)+' Animated GIF avatars are a Nitro perk.')+'</p><div class="sub-h">Avatar Decoration</div>'+pickItem('deco',C.DECOS,'deco');
  if(sec==='theme'){const nT=S().hasPerk('profileThemes'),nB=S().hasPerk('profileBanner'),bn=draft.banner||{},nch='<span class="chip nitro-chip">'+icon('nitro',10)+' NITRO</span>';
    h+='<div class="sub-h">Banner Color</div><p class="ed-hint">Shown when you don’t have a banner image. Free for everyone.</p><div class="colors">'+C.BANNER_COLORS.map(c=>'<button class="colordot'+(bn.color===c?' sel':'')+'" style="background:'+c+'" data-act="pickBanner" data-c="'+c+'" aria-label="Color '+c+'"></button>').join('')+'<label class="colordot custom" data-tip="Custom color"><input type="color" id="bnColor" value="'+esc(/^#[0-9a-f]{6}$/i.test(bn.color||'')?bn.color:'#000000')+'" aria-label="Custom banner color"></label></div>'+
    '<div class="sub-h">Banner Image '+(nB?'':nch)+'</div><p class="ed-hint">Recommended 680×240 (17:6). '+(nB?'':'Nitro members only. You can preview one here, but it won’t be saved.')+'</p><div class="ed-row"><label class="btn '+(nB?'primary':'secondary')+' sm up">'+icon('image',14)+' '+(bn.img?'Change Banner':'Upload Banner')+'<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" id="bnUp" hidden></label>'+(bn.img?'<button class="btn ghost sm" data-act="rmBanner">Remove Banner</button>':'')+'</div>'+
    themePicker(nT)}
  if(sec==='fxfr')h+='<div class="sub-h">Profile Effect</div>'+pickItem('fx',C.EFFECTS,'effect')+'<div class="sub-h">Profile Frame</div>'+pickItem('fr',C.FRAMES,'frame');
  if(sec==='about')h+='<div class="ed2-field"><label class="lbl" for="eDisp">Display name</label><input class="input" id="eDisp" maxlength="32" value="'+esc(draft.display)+'"><small class="ed-hint">What people see. Doesn’t have to be unique. You can also click your name in the preview.</small></div>'+
    '<div class="ed2-field"><label class="lbl">Username</label><div class="ed2-un"><span>@'+esc(S().me().username)+'</span><button class="btn secondary sm" data-act="editUsername">'+icon('edit',14)+' Change</button></div><small class="ed-hint">Unique, used to sign in and to ping you. Change it here.</small></div>'+
    '<label class="lbl">Pronouns</label><input class="input" id="ePro" maxlength="40" value="'+esc(draft.pronouns||'')+'"><label class="lbl">About me</label><textarea class="input" id="eBio" maxlength="190" rows="4">'+esc(draft.bio||'')+'</textarea><label class="lbl">Custom status</label><div class="cs-row"><button class="cs-emo" data-act="csEmoji" data-tip="'+(draft.statusEmoji?'Change emoji':'Add an emoji (optional)')+'">'+(draft.statusEmoji?(ICH.emojiHtml?ICH.emojiHtml(draft.statusEmoji):esc(draft.statusEmoji)):icon('smile',20))+'</button><input class="input" id="eCs" maxlength="128" placeholder="What’s happening?" value="'+esc(draft.customStatus||'')+'">'+((draft.customStatus||draft.statusEmoji)?'<button class="cs-x" data-act="csClear" aria-label="Clear status">'+icon('x',14)+'</button>':'')+'</div>';
  return h;
}
function baseDraft0(){const me=S().me();return {nameFont:me.nameFont||null,nameEffect:me.nameEffect||null,nameColors:me.nameColors||null,statusEmoji:me.statusEmoji||'',display:me.display,pronouns:me.pronouns,bio:me.bio,customStatus:me.customStatus,avatar:me.avatar,avatarImg:me.avatarImg||null,avatarGif:me.avatarGif||null,banner:me.banner,deco:me.deco,frame:me.frame,effect:me.effect,nameplate:me.nameplate,nameStyle:me.nameStyle,widgets:me.widgets||[],themeColors:me.themeColors||((me.banner||{}).grad?me.banner.grad.slice(0,2):null)}}
function baseDraft(){return baseDraft0()}
function isDirty(){syncLazy();return !!draft&&JSON.stringify(draft)!==JSON.stringify(Object.assign({},draft,JSON.parse(JSON.stringify(baseDraft()))))}
function updSave(){const b=eroot&&$('#eSave',eroot);if(b){const d=isDirty();b.hidden=!d;eroot.classList.toggle('dirty',d)}}
function boardPrev(){const pv=previewUser(),fr=ui.frameId(pv);return '<div class="profilepop prev'+(fr?' has-pfr pfo-'+fr:'')+'">'+card(pv,{noActions:true,preview:true,frameOuter:true,fxOuter:true})+ui.fxLayer(pv.effect)+ui.frameLayer(fr)+'</div>'}
function npPrev(){const u=previewUser(),now=new Date();return '<div class="ed2-np"><div class="ed2-ml"><div class="ed2-mh">Online — 1</div>'+ui.npSample(u,u.nameplate,true)+'</div>'+
  '<div class="ed2-msg">'+ui.avatar(u,40)+'<div class="ed2-mb"><div class="ed2-mn"><span class="ed2-name" data-tip="Click to change your display name">'+ui.name(u)+'</span><time>Today at '+now.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'</time></div><div>This is how you look in chat.</div></div></div></div>'}
function prevHtml(){return {ePrev:card(previewUser(),{noActions:true,full:true,noActivity:true,cls:'preview',preview:true}),eBoard:boardPrev(),eNp:npPrev()}}
function prevAll(){if(!eroot)return;const h=prevHtml();Object.keys(h).forEach(id=>{const el=$('#'+id,eroot);if(el)el.innerHTML=h[id]})}
/* v1.18.6: typing (name, pronouns, about me, status) only patches the text that changed in the previews. Redrawing them
   on every key restarted the avatar decoration, the frame and the profile effect (a new random snowfall each time) and lagged. */
const KEEP='.av,.fx,.pfr,canvas';
const sameKeep=(a,b)=>(a.getAttribute('style')||'')===(b.getAttribute('style')||'')&&(b.getAttribute('class')||'').split(/\s+/).filter(Boolean).every(c=>a.classList.contains(c));
function morph(a,b){
  if(a.nodeType!==b.nodeType||a.nodeName!==b.nodeName){a.replaceWith(b);return}
  if(a.nodeType!==1){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return}
  if(a.classList.contains('ed2-editing'))return;          /* the name you're typing into, right there in the preview */
  if(a.matches(KEEP)&&sameKeep(a,b))return;
  [...a.attributes].forEach(x=>{if(!b.hasAttribute(x.name))a.removeAttribute(x.name)});[...b.attributes].forEach(x=>{if(a.getAttribute(x.name)!==x.value)a.setAttribute(x.name,x.value)});
  const ac=[...a.childNodes],bc=[...b.childNodes];bc.forEach((n,i)=>{if(i<ac.length)morph(ac[i],n);else a.appendChild(n)});for(let i=bc.length;i<ac.length;i++)ac[i].remove()}
function patchPrev(){if(!eroot)return;const h=prevHtml();Object.keys(h).forEach(id=>{const el=$('#'+id,eroot);if(!el)return;const t=document.createElement('div');t.innerHTML=h[id];
  if(!el.firstChild){el.innerHTML=h[id];return}const ac=[...el.childNodes],bc=[...t.childNodes];bc.forEach((n,i)=>{if(i<ac.length)morph(ac[i],n);else el.appendChild(n)});for(let i=bc.length;i<ac.length;i++)ac[i].remove()})}
let typeT=0;const typed=()=>{clearTimeout(typeT);typeT=setTimeout(()=>{patchPrev();updSave()},60)};
function rerender(keepInputs){if(!eroot)return;const t=$('#eTabs',eroot);if(t)t.innerHTML=editorTabs();$('#eLeft',eroot).innerHTML=editorLeft();prevAll();bindInputs();updSave()}
function bindInputs(){
  const g=id=>$('#'+id,eroot);
  [['eDisp','display'],['ePro','pronouns'],['eBio','bio'],['eCs','customStatus']].forEach(([id,k])=>{const i=g(id);if(i)i.oninput=()=>{draft[k]=i.value;typed()}});
  const read=(id,cb,w,h)=>{const i=g(id);if(i)i.onchange=()=>{const f=i.files[0];if(!f)return;if(f.size>6e6)return ICH.toast('Image too large (6MB max)','err');
    const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),r=Math.max(w/im.width,h/im.height);c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(im,(w-im.width*r)/2,(h-im.height*r)/2,im.width*r,im.height*r);let out=c.toDataURL('image/jpeg',.88);for(let q=.8;out.length>140000&&q>.3;q-=.08)out=c.toDataURL('image/jpeg',q);cb(out);rerender()};im.onerror=()=>ICH.toast('Not a valid image','err');im.src=fr.result};fr.readAsDataURL(f)}};
  read('avUp',d=>{draft.avatarImg=d;draft.avatarGif=null;touched.avatar=true},256,256);
  /* v1.15: a GIF keeps its animation for Nitro (profile cards only); the still above is still made from its first frame */
  {const i=g('avUp');if(i){const still=i.onchange;i.onchange=()=>{const f=i.files[0];if(!f||!(f.type==='image/gif'||/\.gif$/i.test(f.name)))return still();
    if(f.size>GIF_MAX)return ICH.toast('That GIF is too big. Animated avatars can be '+(GIF_MAX/1048576)+' MB at most.','err');
    const fr=new FileReader();fr.onload=()=>{const gif=String(fr.result).replace(/^data:[^;,]*/,'data:image/gif');const im=new Image();
      im.onload=()=>{const c=document.createElement('canvas'),w=256,h=256,r=Math.max(w/im.width,h/im.height);c.width=w;c.height=h;c.getContext('2d').drawImage(im,(w-im.width*r)/2,(h-im.height*r)/2,im.width*r,im.height*r);
        let out=c.toDataURL('image/jpeg',.88);for(let q=.8;out.length>140000&&q>.3;q-=.08)out=c.toDataURL('image/jpeg',q);draft.avatarImg=out;draft.avatarGif=gif;touched.avatar=true;
        if(!S().hasPerk('animatedAvatar'))ICH.toast('Animated avatars are a Nitro perk. Preview only: saving keeps the first frame.');rerender()};
      im.onerror=()=>ICH.toast('Not a valid image','err');im.src=gif};fr.readAsDataURL(f)}}}read('bnUp',d=>{draft.banner=Object.assign({},draft.banner,{img:d});delete draft.banner.grad;touched.banner=true;if(!S().hasPerk('profileBanner'))ICH.toast('Banner images are a Nitro perk. Preview only.')},680,240);
  ['nfC1','nfC2'].forEach((id,i)=>{const c=g(id);if(c)c.oninput=()=>{const l=(draft.nameColors||[]).slice();l[i]=c.value;if(!l[0])l[0]=c.value;draft.nameColors=l;prevAll();updSave()}});
  const bc=g('bnColor');if(bc)bc.oninput=()=>{draft.banner=Object.assign({},draft.banner,{color:bc.value});delete draft.banner.grad;prevAll();updSave()};
}
P.openEditor=function(){
  const me=S().me();draft=JSON.parse(JSON.stringify(baseDraft()));sec='about';touched={banner:false,avatar:false};
  try{if(ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.wantBanner)ICH.Remote.wantBanner(me.id)}catch(_){}
  ICH.popout.close();
  /* v1.15.2: tabs instead of click-into sections, previews side by side, and the nameplate + chat look under them */
  const m=ICH.modal.open({raw:true,cls:'editor ed2',dismissable:false,html:'<div class="ed2-head"><h2>Edit Profile</h2><button class="modal-x" data-act="editorClose" aria-label="Close">'+icon('x',18)+'</button></div>'+
    '<div class="ed2-body"><div class="ed2-form"><nav class="ed2-tabs" id="eTabs" role="tablist"></nav><div id="eLeft" class="ed2-scroll"></div></div>'+
    '<div class="ed2-prev"><div class="ed2-cards"><div class="ed2-col"><div class="ed2-lbl">Full profile</div><div id="ePrev"></div></div><div class="ed2-col"><div class="ed2-lbl">Profile popout</div><div id="eBoard" class="ed-pop"></div></div></div>'+
    '<div class="ed2-lbl">Nameplate &amp; chat</div><div id="eNp"></div></div></div>'+
    '<div class="ed-save" id="eSave"><span>Careful \u2014 you have unsaved changes!</span><button class="btn ghost" data-act="editorReset">Reset</button><button class="btn success" data-act="editorSave">Save Changes</button></div>',
    mount:el=>{eroot=el;rerender();
      /* v1.18.6: click your name in a preview to change your DISPLAY name right there (no window) */
      el.addEventListener('click',e=>{if(e.target.closest('.ed2-inline'))return;const n=e.target.closest('.ed2-prev .pc-name,.ed2-prev .ed2-name');if(n)inlineName(n)})},onClose:()=>{eroot=null;clearTimeout(typeT)}});
};
function inlineName(n){if(!eroot||n.classList.contains('ed2-editing'))return;n.classList.add('ed2-editing');
  const i=document.createElement('input');i.className='ed2-inline';i.maxLength=32;i.value=draft.display||'';i.setAttribute('aria-label','Display name');i.spellcheck=false;
  n.replaceChildren(i);i.focus();i.select();
  const field=()=>$('#eDisp',eroot);
  i.oninput=()=>{draft.display=i.value;const f=field();if(f&&f!==document.activeElement)f.value=i.value;typed()};
  let done=false;const finish=(cancel)=>{if(done)return;done=true;if(cancel){draft.display=i.dataset.old;const f=field();if(f)f.value=draft.display}
    if(!String(draft.display||'').trim()){draft.display=S().me().display;const f=field();if(f)f.value=draft.display}
    n.classList.remove('ed2-editing');prevAll();updSave()};
  i.dataset.old=draft.display||'';
  i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();finish(false)}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(true)}};
  i.onblur=()=>finish(false)}
A.editProfile=()=>P.openEditor();
A.nfFont=el=>{draft.nameFont=el.dataset.v||null;rerender()};
A.nfEffect=el=>{draft.nameEffect=el.dataset.v==='solid'?null:el.dataset.v;if(!draft.nameColors||!draft.nameColors.length)draft.nameColors=['#ffffff','#5865f2'];rerender()};
A.nfSwatch=el=>{const c=(draft.nameColors||[]).slice();c[0]=el.dataset.c;if(!c[1])c[1]=el.dataset.c;draft.nameColors=c;rerender()};
A.nfReset=()=>{draft.nameFont=null;draft.nameEffect=null;draft.nameColors=null;rerender()};
A.pickClassic=el=>{const v=el.dataset.v,t=(CLASSIC.find(x=>x[0]===v)||[])[2];draft.legacyDeco=v;if(!classicOk(t))ICH.toast((t==='mvp'?'Nitro':'Nitro Basic')+' decoration. Preview only.');rerender()};
A.csEmoji=el=>{const p=ICH.popout.open('<div class="expick rpick">'+ICH.EmojiPicker.html()+'</div>',el,{place:'bottom',cls:'expop rpop'});ICH.EmojiPicker.bind(p,v=>{ICH.popout.close();draft.statusEmoji=v;rerender()})};
A.csClear=()=>{draft.customStatus='';draft.statusEmoji='';rerender()};
A.toastSoon=()=>ICH.toast('Nothing to configure here in the preview');
A.eSec=el=>{sec=el.dataset.id||'about';rerender();const sc=eroot&&$('#eLeft',eroot);if(sc)sc.scrollTop=0};
A.pick=el=>{const t=el.dataset.type,v=el.dataset.v;draft[el.dataset.key]=v;if(!owned(t,v))ICH.toast('Preview only \u2014 get it in the Shop to keep it','');rerender()};
A.pickAv=el=>{const i=+el.dataset.i;touched.avatar=true;if(i<0){draft.avatarImg=null}else{draft.avatar=C.AVATAR_PRESETS[i];draft.avatarImg=null}draft.avatarGif=null;rerender()};
A.pickBanner=el=>{draft.banner=Object.assign({},draft.banner,{color:el.dataset.c});delete draft.banner.grad;rerender()};
const eventTheme=g=>C.THEMES.some(t=>t.event&&S().owns('th_'+t.id)&&JSON.stringify(t.grad.slice(0,2))===JSON.stringify(g||null));
A.pickTheme=el=>{const t=C.THEMES.find(x=>x.id===el.dataset.t);draft.themeColors=t?t.grad.slice(0,2):null;if(draft.banner&&draft.banner.grad){draft.banner=Object.assign({},draft.banner,{color:draft.banner.grad[0]});delete draft.banner.grad}if(t&&!S().hasPerk('profileThemes')&&!eventTheme(draft.themeColors))ICH.toast('Profile themes are a Nitro perk. Preview only.');rerender()};
A.rmBanner=()=>{draft.banner={color:(draft.banner||{}).color||'#000000'};touched.banner=true;rerender()};
A.wAdd=()=>{const m=ICH.modal.open({title:'Add Widget',cls:'sm',html:'<div class="wchoices">'+Object.entries(WIDGETS).map(([k,v])=>'<button class="wch" data-k="'+k+'"><b>'+v.label+'</b><small>'+v.desc+'</small></button>').join('')+'</div>',mount:(el,close)=>ICH.on(el,'click','.wch',b=>{const k=b.dataset.k;
  draft.widgets=(draft.widgets||[]).concat({id:ICH.uid('w'),type:k,title:WIDGETS[k].label,games:k==='games'?[]:undefined,game:k==='favorite'?'Riftrunner':undefined,blurb:k==='favorite'?'Tell everyone why':undefined,tags:k==='favorite'?['Love it']:undefined,text:k==='note'?'Edit me':undefined});close();rerender()})})};
A.wDel=el=>{draft.widgets=draft.widgets.filter(w=>w.id!==el.dataset.id);rerender()};
function wMove(id,d){const l=draft.widgets,i=l.findIndex(w=>w.id===id),j=i+d;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];rerender()}
A.wUp=el=>wMove(el.dataset.id,-1);A.wDown=el=>wMove(el.dataset.id,1);
A.wAddGame=async el=>{const g=await ICH.modal.prompt({title:'Add a game',label:'Game name',max:30,ok:'Add'});if(!g)return;const w=draft.widgets.find(x=>x.id===el.dataset.id);if((w.games||[]).length>=20)return ICH.toast('Up to 20 games','err');w.games=(w.games||[]).concat(g);rerender()};
A.wRemGame=el=>{const w=draft.widgets.find(x=>x.id===el.dataset.id);w.games=w.games.filter(g=>g!==el.dataset.g);rerender()};
A.editorReset=()=>{const me=S().me();draft=JSON.parse(JSON.stringify(baseDraft()));touched={banner:false,avatar:false};rerender()};
A.editorSave=()=>{const rejected=[];
  [['deco','deco'],['fr','frame'],['fx','effect'],['np','nameplate'],['ns','nameStyle']].forEach(([t,k])=>{if(!owned(t,draft[k])){rejected.push(k);draft[k]=S().me()[k]}});
  if(!draft.display.trim())draft.display=S().me().display;
  {const me0=S().me();if(!canStyle()&&(draft.nameFont!==(me0.nameFont||null)||draft.nameEffect!==(me0.nameEffect||null)||JSON.stringify(draft.nameColors||null)!==JSON.stringify(me0.nameColors||null))){rejected.push('display name style (Nitro)');draft.nameFont=me0.nameFont||null;draft.nameEffect=me0.nameEffect||null;draft.nameColors=me0.nameColors||null}
}
  /* premium perks are gated through Entitlements (never a tier check here) */
  const meNow=S().me(),oldB=meNow.banner||{};
  if(!touched.banner){draft.banner=Object.assign({},draft.banner);if(oldB.img)draft.banner.img=oldB.img;else delete draft.banner.img}
  if(!touched.avatar){draft.avatarImg=meNow.avatarImg||null;draft.avatarGif=meNow.avatarGif||null}
  if(draft.banner&&draft.banner.img&&draft.banner.img!==oldB.img&&!S().hasPerk('profileBanner')){rejected.push('banner image (Nitro)');draft.banner=Object.assign({},draft.banner);if(oldB.img)draft.banner.img=oldB.img;else delete draft.banner.img}
  const oldT=meNow.themeColors||(oldB.grad?oldB.grad.slice(0,2):null);
  if(JSON.stringify(draft.themeColors||null)!==JSON.stringify(oldT)&&draft.themeColors&&!S().hasPerk('profileThemes')&&!eventTheme(draft.themeColors)){rejected.push('profile theme (Nitro)');draft.themeColors=oldT}
  if(draft.avatarGif&&draft.avatarGif!==meNow.avatarGif&&!S().hasPerk('animatedAvatar')){rejected.push('animation (Nitro): your avatar is the GIF’s first frame');draft.avatarGif=null}
  S().updateMe(Object.assign({},draft,{display:draft.display.trim()}));S().track('profile');
  ICH.toast(rejected.length?'Saved. Locked items were not applied: '+rejected.join(', '):'Profile saved',rejected.length?'':'ok');const m=ICH.modal;m.closeAll()};
A.editorClose=async()=>{const dirty=isDirty();
  if(!dirty||await ICH.modal.confirm({title:'Discard changes?',text:'Your unsaved profile changes will be lost.',ok:'Discard',danger:true}))ICH.modal.closeAll()};
P.boardHtml=boardHtml;
})();
