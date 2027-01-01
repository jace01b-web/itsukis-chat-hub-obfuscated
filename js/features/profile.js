/* js/features/profile.js - profile card/popout, full profile, profile editor (live preview), notes */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions,C=ICH.Catalog;
const FREE={deco:['none','ice','vines'],fr:['none','glass'],fx:['none','snow'],np:['none','tide'],ns:['default','pixel']};
const owned=(t,id)=>(FREE[t]||[]).includes(id)||S().owns(t+'_'+id);
const P=ICH.Profile={owned,FREE,extra:{},editor:{get draft(){return draft},rerender:()=>rerender()}};/* v1.24.0: extra = editor sections added by v124.js (backgrounds, style presets) */
const GIF_MAX0=2*1048576;
/* v1.21.3: the owner (3000, hard-coded) can use any picture for avatar and banner; an animated avatar up to ~7 MB (its base64
   text is the database's ~10 MB limit for one value, which the rules allow only 3000) */
const OWN=()=>{try{return String(ICH.Store.meId())===String(ICH.SUPER_ID||'3000')}catch(_){return false}};
const GIF_MAX_OF=()=>OWN()?7.2*1048576:GIF_MAX0;/* animated avatars (Nitro); the rules allow a bit more for the base64 text */

/* v1.20: time zone on profiles (ich2/users/<id>/tz, an IANA name like America/Chicago): shows their local time */
const tzOk=z=>{try{new Intl.DateTimeFormat('en-US',{timeZone:z});return true}catch(_){return false}};
function tzNow(z){try{const d=new Date();const t=d.toLocaleTimeString([],{timeZone:z,hour:'numeric',minute:'2-digit'});
  const ab=(new Intl.DateTimeFormat('en-US',{timeZone:z,timeZoneName:'short'}).formatToParts(d).find(p=>p.type==='timeZoneName')||{}).value||'';
  const mine=new Date(d.toLocaleString('en-US',{timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone})),theirs=new Date(d.toLocaleString('en-US',{timeZone:z})),diff=Math.round((theirs-mine)/36e5);
  return {t,ab,diff}}catch(_){return null}}
function tzSec(z){if(!z||!tzOk(z))return '';const n=tzNow(z);if(!n)return '';const city=z.split('/').pop().replace(/_/g,' ');
  return '<div class="pc-sec pc-tz"><div class="pc-lbl">Local Time</div><div>'+ICH.icon('clock',14)+' <b>'+esc(n.t)+'</b> <span class="muted">'+esc(n.ab||city)+(n.diff?' · '+(n.diff>0?n.diff+'h ahead of you':(-n.diff)+'h behind you'):' · same as you')+'</span></div></div>'}
const TZS=['Pacific/Honolulu','America/Anchorage','America/Los_Angeles','America/Phoenix','America/Denver','America/Chicago','America/New_York','America/Puerto_Rico','America/Halifax','America/St_Johns','America/Mexico_City','America/Bogota','America/Sao_Paulo','America/Argentina/Buenos_Aires','Atlantic/Azores','Europe/London','Europe/Dublin','Europe/Lisbon','Europe/Paris','Europe/Berlin','Europe/Madrid','Europe/Rome','Europe/Amsterdam','Europe/Stockholm','Europe/Warsaw','Europe/Athens','Europe/Helsinki','Europe/Istanbul','Europe/Moscow','Africa/Lagos','Africa/Cairo','Africa/Johannesburg','Africa/Nairobi','Asia/Dubai','Asia/Karachi','Asia/Kolkata','Asia/Dhaka','Asia/Bangkok','Asia/Jakarta','Asia/Manila','Asia/Singapore','Asia/Shanghai','Asia/Hong_Kong','Asia/Seoul','Asia/Tokyo','Australia/Perth','Australia/Brisbane','Australia/Sydney','Pacific/Auckland'];
const myTz=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(_){return ''}};const bannerStyle=u=>ICH.Art.bannerCss(u.banner);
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
/* v1.24.1: a long row of badges ran off the card. The first 7 show; "+X" opens the rest right there (exactly 8 all fit). */
const BDG_MAX=7;
function badgeRow(u,pv){const h=ui.badges(u);if(!h)return h;const t=document.createElement('template');t.innerHTML=h;const box=t.content.querySelector('.bdgs');if(!box||(pv&&box.children.length<=BDG_MAX+1))return h;
  /* v1.30.7: a short row gets "All", so everybody's badges can be opened */
  if(box.children.length<=BDG_MAX){box.insertAdjacentHTML('beforeend','<button class="bdg-more" type="button" data-act="bdgMore" data-n="0" aria-label="See all badges">All</button>');return t.innerHTML}
  const n=box.children.length-BDG_MAX;[...box.children].slice(BDG_MAX).forEach(x=>x.classList.add('bdg-x'));
  box.insertAdjacentHTML('beforeend','<button class="bdg-more" type="button" data-act="bdgMore" data-n="'+n+'" aria-expanded="false" aria-label="Show '+n+' more badges">+'+n+'</button>');return t.innerHTML}
/* v1.30.6: "+X" opens the full profile on its Badges tab (js/features/badge-case.js). In the editor's preview it still just unfolds. */
A.bdgMore=el=>{const pc=el.closest('.pcard'),fp=el.closest('.fullprofile'),pick=!!(fp||pc)&&!el.closest('.preview,.ed3-main')&&ICH.BadgeCase;
  if(pick){const t=fp&&fp.querySelector('.fp-tabs [data-t="badges"]');if(t){t.click();t.scrollIntoView({block:'nearest'});return}const id=pc.dataset.uid;if(fp)ICH.modal.closeAll();P.openFull(id,'badges');return}
  const box=el.closest('.bdgs'),on=box.classList.toggle('open');el.textContent=on?'Less':'+'+el.dataset.n;el.setAttribute('aria-expanded',String(on));el.setAttribute('aria-label',on?'Show fewer badges':'Show '+el.dataset.n+' more badges')};
function card(u,o){
  o=o||{};u=S().profileView(u);const me=S().meId(),isMe=u.id===me,sid=o.sid;if(!o.preview&&ICH.wantBanner)try{ICH.wantBanner(u.id)}catch(_){}
  const ms=isMe?[]:S().mutualServers(me,u.id),mf=isMe?[]:S().mutualFriends(me,u.id);
  const look=ICH.Art.profileLook(u,!!o.preview),avs=o.full?120:80;
  const fr=ui.frameId(u),frame=fr?' framed':'',fx=o.fxOuter?'':ui.fxLayer(u.effect);/* v1.15.2: o.fxOuter = the caller puts the profile effect on the whole popup. v1.15: the frame is a layer inside the edge (o.frameOuter: the caller puts it on the popup / window) */
  const roles=sid?S().memberRoles(sid,u.id).filter(r=>r.pos>0):[];
  const pbg=ICH.ProfileBg&&!u.limited&&ICH.ProfileBg.on(u)&&(o.preview||ICH.ProfileBg.can(u.id));/* v1.30.0: Nitro; the editor lets everyone try one */
  let h='<div data-uid="'+esc(u.id)+'" class="pcard'+(pbg?' has-pbg':'')+frame+(o.full?' pc-full':'')+(look.themed?' themed':'')+(look.img?' has-img':'')+(o.cls?' '+o.cls:'')+'"'+(look.themed||pbg?' style="'+(look.themed?'--th-a:'+esc(look.a)+';--th-b:'+esc(look.b)+';':'')+(pbg?'--pbg:'+esc(ICH.ProfileBg.css(u)||'none'):'')+'"':'')+'>'+fx+
   '<div class="pc-banner" style="'+look.banner+'">'+(o.noActions?'':'<div class="pc-acts" data-uid="'+u.id+'">'+(isMe?'<button class="pc-btn" data-act="userMore" data-id="'+u.id+'" data-tip="More" aria-label="More">'+icon('moreh',18)+'</button>':actsHtml(u))+'</div>')+'</div>'+
   '<div class="pc-av" style="--avs:'+avs+'px">'+ui.avatar(u,avs,{status:true,cls:'big',anim:o.preview?'force':true})+((u.customStatus||u.statusEmoji)&&!o.noBubble?'<div class="bubble'+(isMe?' mine':'')+'" '+(isMe?'data-act="editStatus" data-tip="Edit status" ':'')+'><span class="bub-t">'+(u.statusEmoji?'<span class="bub-e">'+(ICH.emojiHtml?ICH.emojiHtml(u.statusEmoji,u.id):esc(u.statusEmoji))+'</span>':'')+esc(u.customStatus||'')+'</span></div>':(isMe&&!o.noBubble&&!o.preview?'<div class="bubble mine empty" data-act="editStatus"><span class="bub-t">'+icon('plus',14)+' Add Status</span></div>':''))+'</div><div class="pc-body">'+
   '<div class="pc-name">'+ui.name(u)+(ICH.streakChip?ICH.streakChip(u):'')+(u.limited?'<span class="limwarn" tabindex="0" data-tip="Unable to load profile banner, badges, and about me." aria-label="Unable to load profile banner, badges, and about me.">'+icon('alert',16)+'</span>':'')+'</div><div class="pc-user">'+esc(u.username)+(u.pronouns?' • '+esc(u.pronouns):'')+(u.bot?'<span class="botTag">BOT</span>':'')+(o.preview&&o.full?'<button class="ed3-stag'+(u.stagT?' has':'')+'" data-ed="stag" type="button" data-tip="Change your server tag">'+(u.stagT?ui.tag(u).replace(/ data-act="[^"]*"/,''):ICH.icon('plus',12)+'<span>Add Server Tag</span>')+'<span class="ed3-stag-c">'+ICH.icon('down',12)+'</span></button>':ui.tag(u))+badgeRow(u,o.preview)+(isMe?'':S().iBlocked(u.id)?'<span class="chip blockedchip">Blocked</span>':'')+'</div>';
  /* v1.21.6: the DM panel (o.side) lists them like Discord: "Mutual Servers — 2 ›" rows that open the full profile there */
  if(o.side&&!isMe&&(ms.length||mf.length))h+='<div class="pc-rows">'+(ms.length?'<button class="pc-row" type="button" data-act="viewFullTab" data-id="'+esc(u.id)+'" data-tab="servers"><span>Mutual Servers — '+ms.length+'</span><span class="pc-row-r">'+ms.slice(0,3).map(x=>ui.srvIcon(x,20)).join('')+icon('right',16)+'</span></button>':'')+(mf.length?'<button class="pc-row" type="button" data-act="viewFullTab" data-id="'+esc(u.id)+'" data-tab="friends"><span>Mutual Friends — '+mf.length+'</span><span class="pc-row-r"><span class="avs">'+mf.slice(0,3).map(i=>ui.avatar(S().user(i),20,{deco:false})).join('')+'</span>'+icon('right',16)+'</span></button>':'')+'</div>';
  else if(!o.full&&!isMe&&(ms.length||mf.length))h+='<div class="pc-mut">'+(mf.length?'<span class="avs">'+mf.slice(0,3).map(i=>ui.avatar(S().user(i),16,{deco:false})).join('')+'</span>'+mf.length+' Mutual Friend'+(mf.length>1?'s':''):'')+(mf.length&&ms.length?' • ':'')+(ms.length?ms.length+' Mutual Server'+(ms.length>1?'s':''):'')+'</div>';
  if(roles.length)h+='<div class="pc-roles">'+roles.map(ui.roleChip).join('')+'</div>';
  if(u.bio){const long=!o.full&&!o.preview&&(u.bio.length>190||(u.bio.match(/\n/g)||[]).length>5);h+='<div class="pc-sec"><div class="pc-bio'+(long?' clamp':'')+'">'+ICH.md(u.bio,{emoAuthor:u.id})+'</div>'+(long?'<button class="linkbtn pc-more" type="button" data-act="viewFull" data-id="'+esc(u.id)+'">View Full Bio</button>':'')+'</div>'}
  if(!o.preview&&!o.noBubble)h+='<div class="lis-slot" data-lisof="'+esc(u.id)+'">'+(ICH.Listen?ICH.Listen.card(u):'')+'</div>';/* v1.29.0 */
  if(o.full)h+=fullInfo(u,o);else if(u.memberSince>0&&!o.noSince)h+='<div class="pc-sec"><div class="pc-lbl">Member Since</div><div>'+ICH.dateLong(u.memberSince)+'</div></div>';
  if(u.tz&&!o.full)h+=tzSec(u.tz);
  if(u.activity&&u.activity.type!=='listening'&&S().presence(u)!=='offline'&&!o.noActivity){const a=u.activity;h+='<div class="pc-act"><div class="pc-lbl">'+(a.type==='listening'?'Listening to':'Playing')+'</div><div class="pa-row"><span class="ac-art" style="'+ui.coverStyle({a:'#1e3a8a',b:'#7c3aed',seed:a.name,glyph:'star',w:80,h:80,gs:.8,gx:10,gy:10,n:4})+'"></span><div><b>'+esc(a.name)+'</b><small>'+esc(a.detail||'')+'</small><small class="g">'+icon('gamepad',12)+' '+Math.floor((Date.now()-a.since)/6e4)+'m</small></div></div></div>'}
  return h+'</div>'+(fr&&!o.frameOuter?ui.frameLayer(fr):'')+'</div>';
}
/* keep every open card's friend button in sync with requests / friendships */
ICH.IDB.onChange(st=>{if(!['friends','friendRequests','blocks'].includes(st))return;requestAnimationFrame(()=>{
  document.querySelectorAll('.pc-acts[data-uid]').forEach(el=>{const u=S().user(el.dataset.uid);if(u)el.innerHTML=actsHtml(u)});
  document.querySelectorAll('.fp-actions[data-uid]').forEach(el=>{el.innerHTML=fpActs(el.dataset.uid)})})});
function fpActs(uid){const st=friendState(uid);
  const fb={friends:'',blocked:'<button class="btn secondary" data-act="unblockFromProfile" data-id="'+uid+'">Unblock</button>',sent:'<button class="btn secondary" data-act="cancelFromCard" data-id="'+uid+'">'+icon('userclock',16)+' Pending</button>',incoming:'<button class="btn success" data-act="acceptFromCard" data-id="'+uid+'">'+icon('usercheck',16)+' Accept</button>',none:'<button class="btn secondary icon-only" data-act="addFriendFromCard" data-id="'+uid+'" data-tip="Add Friend" aria-label="Add Friend">'+icon('userplus',16)+'</button>'}[st]||'';
  return '<button class="btn primary" data-act="msgUser" data-id="'+uid+'">'+icon('chat',16)+' Message</button>'+fb+(st==='friends'?'<button class="btn secondary icon-only" data-act="friendStateInfo" data-id="'+uid+'" data-tip="Friends" aria-label="Friends">'+icon('usercheck',16)+'</button>':'')+(ICH.modButton?ICH.modButton(uid):'')+'<button class="btn secondary icon-only" data-act="userMore" data-id="'+uid+'" aria-label="More">'+icon('moreh',16)+'</button>'}
P.fpActs=fpActs;
function fullInfo(u,o){
  const me=S().meId(),f=S().friendRow(me,u.id);
  /* v1.11: dates the database doesn't have (old accounts, friendships made on the old site) are left out instead of showing 1970 */
  let h=(u.memberSince>0?'<div class="pc-sec"><div class="pc-lbl">Member Since</div><div>'+ICH.dateLong(u.memberSince)+'</div></div>':'')+(u.tz?tzSec(u.tz):'');
  if(!(o&&o.preview)&&P.statsHtml)h=P.statsHtml(u)+h;/* v1.24.0 */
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
/* v1.21.6 full profile, like Discord's: the profile on the left; on the right Mutual Friends / Mutual Servers lists that take
   the profile's theme colours. No Activity tab. Your own profile is just the card. Mutual friends load from the database
   (Remote.mutualOf), so the lists fill in a moment after opening. */
function mutualRow(x){return '<div class="frow fp-mrow" data-act="profile" data-id="'+esc(x.id)+'" role="button" tabindex="0">'+ui.avatar(x,40,{status:true})+'<div class="frow-t"><div class="frow-n">'+ui.name(x)+'</div><small class="fp-sub">'+esc(x.username||'')+'</small></div>'+icon('right',16)+'</div>'}
function srvRow(sv){let n=0;try{n=(S().membersOf(sv.id)||[]).length}catch(_){}return '<div class="frow fp-mrow" data-act="openServerFrom" data-id="'+esc(sv.id)+'" role="button" tabindex="0">'+ui.srvIcon(sv,40)+'<div class="frow-t"><div class="frow-n">'+esc(sv.name)+'</div>'+(n?'<small class="fp-sub">'+n+' member'+(n===1?'':'s')+'</small>':'')+'</div>'+icon('right',16)+'</div>'}
function fpEmpty(ic,t,p){return '<div class="fp-empty"><span class="fp-empty-ic">'+icon(ic,28)+'</span><b>'+esc(t)+'</b>'+(p?'<p>'+esc(p)+'</p>':'')+'</div>'}
P.openFull=function(u,startTab){
  u=typeof u==='string'?S().user(u):u;if(!u)return;u=S().profileView(u);const me=S().meId(),isMe=u.id===me;ICH.popout.close();
  const nB=ICH.BadgeCase?ICH.BadgeCase.count(u):0,solo=isMe&&!(startTab==='badges'&&nB);/* v1.30.6: your own is just the card, unless you open your badges */
  const ms=()=>isMe?[]:S().mutualServers(me,u.id),mf=()=>isMe?[]:S().mutualFriends(me,u.id).map(i=>S().user(i)).filter(Boolean);
  const tabsOf=()=>{const f=mf().length,v=ms().length;const bt=nB?[['badges',nB+' Badge'+(nB===1?'':'s')]]:[];return isMe?bt:[['friends',f?f+' Mutual Friend'+(f===1?'':'s'):'Mutual Friends'],['servers',v?v+' Mutual Server'+(v===1?'':'s'):'Mutual Servers']].concat(bt)};
  let tab=startTab==='badges'&&nB?'badges':startTab==='servers'||startTab==='friends'?startTab:(mf().length||!ms().length?'friends':'servers');
  const body=()=>{if(tab==='badges')return ICH.BadgeCase.html(u,0);if(tab==='friends'){const l=mf();return l.length?l.map(mutualRow).join(''):fpEmpty('friends','No mutual friends','You and '+u.display+' don\u2019t have any friends in common yet.')}
    const l=ms();return l.length?l.map(srvRow).join(''):fpEmpty('compass','No mutual servers','You and '+u.display+' aren\u2019t in any of the same servers.')};
  const look=ICH.Art.profileLook(u,false);
  const right=solo?'':'<div class="fp-right"><nav class="tabs fp-tabs" role="tablist">'+tabsOf().map(([k,l])=>'<button class="tab'+(k===tab?' active':'')+'" role="tab" aria-selected="'+(k===tab)+'" data-t="'+k+'">'+esc(l)+'</button>').join('')+'</nav><div class="fp-body" id="fpBody">'+body()+'</div></div>';
  const m=ICH.modal.open({raw:true,cls:'fullprofile fp2'+(solo?' fp-solo':'')+(look.themed?' fp-themed':''),html:'<button class="modal-x" data-close aria-label="Close">'+icon('x',18)+'</button><div class="fp-left">'+card(u,{full:true,noBubble:false,noActions:true,noActivity:true,frameOuter:true})+'</div>'+right,
    mount:(el,close)=>{ICH.on(el,'click','.fp-tabs .tab',t=>{tab=t.dataset.t;$$('.fp-tabs .tab',el).forEach(x=>{x.classList.toggle('active',x===t);x.setAttribute('aria-selected',String(x===t))});$('#fpBody',el).innerHTML=body()});
      ICH.on(el,'click','.bc-tile',t=>ICH.BadgeCase.pick($('#fpBody',el),u,+t.dataset.bc));if(tab==='badges'&&innerWidth<=760)setTimeout(()=>{const r=$('.fp-right',el);if(r)r.scrollIntoView()},80);
      ICH.on(el,'click','[data-act]',t=>{if(['profile','msgUser','openServerFrom'].includes(t.dataset.act))close()});
      /* mutual friends arrive from the database: refresh the tab names and the list */
      const onMut=e=>{if(String(e.detail)!==String(u.id)||!document.body.contains(el))return;const t=tabsOf();$$('.fp-tabs .tab',el).forEach((x,i)=>{x.textContent=t[i][1]});const b=$('#fpBody',el);if(b&&tab!=='badges')b.innerHTML=body()};
      window.addEventListener('ich-mutual',onMut);const mo=new MutationObserver(()=>{if(!document.body.contains(el)){window.removeEventListener('ich-mutual',onMut);mo.disconnect()}});mo.observe(document.body,{childList:true,subtree:false})}});
  {const box=m.el&&(m.el.classList.contains('fullprofile')?m.el:m.el.querySelector('.fullprofile'));ui.frameOn(box,ui.frameId(u));if(box&&look.themed){box.style.setProperty('--th-a',look.a);box.style.setProperty('--th-b',look.b)}}
  if(!isMe){const row=document.createElement('div');row.className='fp-actions';row.dataset.uid=u.id;row.innerHTML=fpActs(u.id);const nm=$('.pc-user',m.el);nm&&nm.after(row)}
  else{const row=document.createElement('div');row.className='fp-actions';row.innerHTML='<button class="btn primary" data-act="editProfile">'+icon('edit',16)+' Edit Profile</button><button class="btn secondary icon-only" data-act="userMore" data-id="'+esc(u.id)+'" aria-label="More">'+icon('moreh',16)+'</button>';const nm=$('.pc-user',m.el);nm&&nm.after(row)}
};
/* v1.21.6 the DM panel: one rounded card (theme, frame and profile effect on the whole card, View Full Profile inside it) */
P.side=function(o){const pv=S().profileView(o),look=ICH.Art.profileLook(pv,false),fr=ui.frameId(pv);
  return '<div class="dmside"><div class="dmside-card'+(look.themed?' themed':'')+(fr?' has-pfr pfo-'+fr:'')+'"'+(look.themed?' style="--th-a:'+esc(look.a)+';--th-b:'+esc(look.b)+'"':'')+'>'+ui.fxLayer(pv.effect)+
    card(o,{side:true,cls:'pc-side',noActivity:true,frameOuter:true,fxOuter:true})+'<div class="dmside-foot"><button class="btn dmside-full w100" data-act="viewFull" data-id="'+esc(o.id)+'">View Full Profile</button></div>'+(fr?ui.frameLayer(fr):'')+'</div></div>'};
/* the DM panel redraws when mutual friends arrive */
window.addEventListener('ich-mutual',e=>{if(document.querySelector('.dmside .pcard[data-uid="'+String(e.detail).replace(/"/g,'')+'"]'))try{ICH.render()}catch(_){}});
A.profile=el=>P.popout(el.dataset.id,el.classList.contains('frow')?(el.querySelector('.av')||el):el,el.dataset.sid||null);
A.viewFull=el=>{P.openFull(el.dataset.id)};A.viewFullTab=el=>{P.openFull(el.dataset.id,el.dataset.tab)};
A.openServerFrom=el=>{ICH.modal.closeAll();A.openServer({dataset:{id:el.dataset.id}})};
A.addFriendFromCard=el=>{const u=S().user(el.dataset.id),r=S().sendFriendRequest(u.username,'');ICH.toast(r.ok?(r.accepted?'You\u2019re now friends with '+S().displayName(u.id):'Friend request sent'):r.error,r.ok?'ok':'err')};
A.cancelFromCard=async el=>{const id=el.dataset.id;if(await ICH.modal.confirm({title:'Cancel friend request?',text:'Your request to '+S().displayName(id)+' will be withdrawn.',ok:'Cancel Request',cancel:'Keep',danger:true})){S().cancelRequest(id);ICH.toast('Friend request cancelled')}};
A.acceptFromCard=el=>{S().acceptRequest(el.dataset.id);ICH.toast('You\u2019re now friends with '+S().displayName(el.dataset.id),'ok')};
A.friendStateInfo=el=>{const id=el.dataset.id;ICH.menu.openFor(el,[{header:'You\u2019re friends'},{label:'Remove Friend',icon:'x',danger:true,onClick:async()=>{if(await ICH.modal.confirm({title:'Remove \u2018'+S().displayName(id)+'\u2019',text:'Are you sure you want to remove them as a friend?',ok:'Remove Friend',danger:true}))S().removeFriend(id)}}],{align:'right'})};
A.unblockFromProfile=el=>{S().unblock(el.dataset.id);ICH.toast('Unblocked '+S().displayName(el.dataset.id),'ok');ICH.modal.closeAll();P.openFull(el.dataset.id)};
A.editNote=el=>P.editNote(el.dataset.id);
P.editNote=async function(id){const v=await ICH.modal.prompt({title:'Note about '+S().displayName(id),label:'Only visible to you',value:S().note(id),max:256});if(v!==null){S().setNote(id,v);ICH.toast('Note saved','ok');const nb=$('.notebox[data-id="'+id+'"]');if(nb)nb.innerHTML=v?esc(v):'<i>Click to add a note</i>'}};
A.addConn=async()=>{const v=await ICH.modal.prompt({title:'Add Connection',label:'Handle (demo only, not verified)',max:40});if(v){const me=S().me();S().updateMe({connections:(me.connections||[]).concat({type:'custom',name:v})});ICH.toast('Connection added (not verified, demo)','ok')}};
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
const SECTIONS=[['presets','Style Presets','sparkle','Save looks and switch between them.'],['bg','Profile Background','image','A picture or pattern behind your whole profile.'],['about','Profile','user','Your names, pronouns, about me and status.'],['avatar','Avatar Decoration','image','To change your picture, click it on your profile.'],['ns','Name Style','text','How your display name looks everywhere it shows.'],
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
  if(type==='deco')return ui.avatar(Object.assign({},u,{deco:it.id}),60,{});
  if(type==='np')return ui.npSample(u,it.id);
  if(type==='ns')return '<span class="nm ns-'+it.id+'">'+esc(u.display)+'</span>';
  if(type==='fr')return '<div class="fr-sample'+(it.id!=='none'?' frame-'+it.id:'')+'"></div>';
  if(type==='fx')return '<div class="fx-sample">'+ui.fxLayer(it.id)+'</div>';return ''}
function editorTabs(){return SECTIONS.map(([k,l,ic])=>'<button class="ed2-tab'+(sec===k?' on':'')+'" data-act="eSec" data-id="'+k+'" role="tab" aria-selected="'+(sec===k)+'">'+icon(ic,16)+'<span>'+esc(l)+'</span></button>').join('')}
function editorLeft(){
  const S0=SECTIONS.find(x=>x[0]===sec)||SECTIONS[0];let h='<div class="ed2-sh"><h3>'+esc(S0[1])+'</h3><p>'+esc(S0[3])+'</p></div>';
  if(P.extra[sec])h+=P.extra[sec](draft);
  if(sec==='np')h+='<div class="np-grid-wrap">'+pickItem('np',C.NAMEPLATES,'nameplate')+'</div>';
  if(sec==='ns'){const NF=ICH.NameFX,ok=canStyle(),u=previewUser(),cs=draft.nameColors||[],nch=ok?'':'<span class="chip nitro-chip">'+icon('nitro',10)+' NITRO</span>';
    h+='<p class="ed-hint">'+(ok?'Pick a font, an effect and colours. They show everywhere your name does.':'Display name styles are a Nitro perk. You can try them here, but they won’t be saved.')+'</p>'+
      '<div class="sub-h">Font '+nch+'</div><div class="nf-grid">'+NF.FONTS.map(([k,l,f])=>'<button class="nf-opt'+((draft.nameFont||'')===k?' sel':'')+'" data-act="nfFont" data-v="'+k+'" style="'+(f?'font-family:'+esc(f):'')+'"><b>Aa</b><small>'+esc(l)+'</small></button>').join('')+'</div>'+
      '<div class="sub-h">Effect '+nch+'</div><div class="nf-chips">'+NF.EFFECTS.map(([k,l])=>'<button class="nf-chip'+((draft.nameEffect||'solid')===k?' sel':'')+'" data-act="nfEffect" data-v="'+k+'"><span style="'+esc(NF.css(Object.assign({},u,{nameEffect:k,nameColors:cs.length?cs:['#ffffff','#5865f2']})))+'">'+l+'</span></button>').join('')+'</div>'+
      '<div class="sub-h">Colors '+nch+'</div><div class="nf-colors"><label class="nf-col"><span>Primary</span><input type="color" id="nfC1" value="'+esc(cs[0]||'#ffffff')+'"></label><label class="nf-col'+(['gradient','neon','toon','pop'].includes(draft.nameEffect)?'':' dim')+'"><span>Secondary</span><input type="color" id="nfC2" value="'+esc(cs[1]||cs[0]||'#5865f2')+'"></label><button class="btn ghost sm" data-act="nfReset">Reset style</button></div>'+
      '<div class="colors">'+NF.SWATCHES.map(c=>'<button class="colordot'+(cs[0]===c?' sel':'')+'" style="background:'+c+'" data-act="nfSwatch" data-c="'+c+'" aria-label="'+c+'"></button>').join('')+'</div>'+
      '<div class="sub-h">Shop name styles</div><p class="ed-hint">Used when you haven’t picked a font, effect or colour above.</p>'+pickItem('ns',C.NAMESTYLES,'nameStyle')}
  /* v1.30.2: only the decoration is picked here. Your picture is changed by clicking it on the card (avMenu: change, remove). */
  if(sec==='avatar')h+=pickItem('deco',C.DECOS,'deco');
  if(sec==='theme'){const nT=S().hasPerk('profileThemes'),nB=S().hasPerk('profileBanner'),bn=draft.banner||{},nch='<span class="chip nitro-chip">'+icon('nitro',10)+' NITRO</span>';
    h+='<div class="sub-h">Banner Color</div><p class="ed-hint">Shown when you don’t have a banner image. Free for everyone.</p><div class="colors">'+C.BANNER_COLORS.map(c=>'<button class="colordot'+(bn.color===c?' sel':'')+'" style="background:'+c+'" data-act="pickBanner" data-c="'+c+'" aria-label="Color '+c+'"></button>').join('')+'<label class="colordot custom" data-tip="Custom color"><input type="color" id="bnColor" value="'+esc(/^#[0-9a-f]{6}$/i.test(bn.color||'')?bn.color:'#000000')+'" aria-label="Custom banner color"></label></div>'+
    '<div class="sub-h">Banner Image '+(nB?'':nch)+'</div><p class="ed-hint">Recommended 680×240 (17:6). You can also click the banner in the preview. '+(nB?'':'Nitro members only: you can try one here, but it won’t be saved.')+'</p><div class="ed-imgrow"><button class="btn '+(nB?'primary':'secondary')+' sm" data-act="edPickImg" data-k="banner">'+icon('image',14)+' '+(bn.img?'Change Banner':'Choose a Banner')+'</button>'+(bn.img?'<button class="btn ghost sm" data-act="edRmImg" data-k="banner">Remove Banner</button>':'')+'</div>'+
    themePicker(nT)}
  if(sec==='fxfr')h+='<div class="sub-h">Profile Effect</div>'+pickItem('fx',C.EFFECTS,'effect')+'<div class="sub-h">Profile Frame</div>'+pickItem('fr',C.FRAMES,'frame');
  if(sec==='about')h+='<div class="ed2-field"><label class="lbl" for="eDisp">Display name</label><input class="input" id="eDisp" maxlength="32" value="'+esc(draft.display)+'"><small class="ed-hint">What people see. Doesn’t have to be unique. You can also click your name in the preview.</small></div>'+
    '<div class="ed2-field"><label class="lbl">Username</label><div class="ed2-un"><span>@'+esc(S().me().username)+'</span><button class="btn secondary sm" data-act="editUsername">'+icon('edit',14)+' Change</button></div><small class="ed-hint">Unique, used to sign in and to ping you. Change it here.</small></div>'+
    '<label class="lbl">Pronouns</label><input class="input" id="ePro" maxlength="40" value="'+esc(draft.pronouns||'')+'">'+
    '<label class="lbl" for="eTz">Time zone</label><div class="tz-row"><select class="input" id="eTz"><option value="">Don’t show</option>'+[...new Set(TZS.concat(draft.tz?[draft.tz]:[],myTz()?[myTz()]:[]))].filter(tzOk).sort().map(z=>'<option value="'+esc(z)+'"'+(draft.tz===z?' selected':'')+'>'+esc(z.replace(/_/g,' '))+'</option>').join('')+'</select>'+(myTz()&&draft.tz!==myTz()?'<button class="btn secondary sm" data-act="tzMine">Use mine ('+esc(myTz().split('/').pop().replace(/_/g,' '))+')</button>':'')+'</div><small class="ed-hint">Shows your local time on your profile, so people in other time zones know when you’re around.</small><label class="lbl">About me</label><textarea class="input" id="eBio" maxlength="'+bioMax()+'" rows="'+(bioMax()>190?8:4)+'">'+esc(draft.bio||'')+'</textarea><div class="bio-ct"><span id="eBioN">'+(draft.bio||'').length+'</span> / '+bioMax()+(S().hasPerk('longBio')||OWN()?'':' · <span class="chip nitro-chip">'+icon('nitro',10)+' NITRO</span> gets '+ICH.Entitlements.LIMITS.bio.nitro)+'</div><label class="lbl">Custom status</label><div class="cs-row"><button class="cs-emo" data-act="csEmoji" data-tip="'+(draft.statusEmoji?'Change emoji':'Add an emoji (optional)')+'">'+(draft.statusEmoji?(ICH.emojiHtml?ICH.emojiHtml(draft.statusEmoji):esc(draft.statusEmoji)):icon('smile',20))+'</button><input class="input" id="eCs" maxlength="128" placeholder="What’s happening?" value="'+esc(draft.customStatus||'')+'">'+((draft.customStatus||draft.statusEmoji)?'<button class="cs-x" data-act="csClear" aria-label="Clear status">'+icon('x',14)+'</button>':'')+'</div>';
  return h;
}
/* About Me: 190 characters, 600 with Nitro. Longer text from when you had Nitro stays until you shorten it. */
const bioMax=()=>Math.max(OWN()?ICH.Entitlements.LIMITS.bio.nitro:S().limit('bio'),(S().me().bio||'').length);
function baseDraft0(){const me=S().me();return {pbg:me.pbg||'none',pbgImg:null,tz:me.tz||'',stag:me.stag||'',stagT:me.stagT||'',stagE:me.stagE||'',stagC:me.stagC||'',nameFont:me.nameFont||null,nameEffect:me.nameEffect||null,nameColors:me.nameColors||null,statusEmoji:me.statusEmoji||'',display:me.display,pronouns:me.pronouns,bio:me.bio,customStatus:me.customStatus,avatar:me.avatar,avatarImg:me.avatarImg||null,avatarGif:me.avatarGif||null,banner:me.banner,deco:me.deco,frame:me.frame,effect:me.effect,nameplate:me.nameplate,nameStyle:me.nameStyle,widgets:me.widgets||[],themeColors:me.themeColors||((me.banner||{}).grad?me.banner.grad.slice(0,2):null)}}
function baseDraft(){return baseDraft0()}
function isDirty(){syncLazy();return !!draft&&JSON.stringify(draft)!==JSON.stringify(Object.assign({},draft,JSON.parse(JSON.stringify(baseDraft()))))}
function updSave(){const b=eroot&&$('#eSave',eroot);if(b){const d=isDirty();b.hidden=!d;eroot.classList.toggle('dirty',d)}}
function boardPrev(){const pv=previewUser(),fr=ui.frameId(pv);return '<div class="profilepop prev'+(fr?' has-pfr pfo-'+fr:'')+'">'+card(pv,{noActions:true,preview:true,frameOuter:true,fxOuter:true})+ui.fxLayer(pv.effect)+ui.frameLayer(fr)+'</div>'}
function npPrev(){const u=previewUser(),now=new Date();return '<div class="ed2-np"><div class="ed2-ml"><div class="ed2-mh">Online — 1</div>'+ui.npSample(u,u.nameplate,true)+'</div>'+
  '<div class="ed2-msg">'+ui.avatar(u,40)+'<div class="ed2-mb"><div class="ed2-mn"><span class="ed2-name" data-tip="Click to change your display name">'+ui.name(u)+'</span><time>Today at '+now.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'</time></div><div>This is how you look in chat.</div></div></div></div>'}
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
function rerender(keepInputs){if(!eroot)return;const sb=$('#eSecBody',eroot),keepTop=sb&&sb.dataset.sec===sec?sb.scrollTop:0;$('#eLeft',eroot).innerHTML=sideHtml();{const nb=$('#eSecBody',eroot);if(nb){nb.dataset.sec=sec;nb.scrollTop=keepTop}}prevAll();bindInputs();updSave()}
function bindInputs(){
  const g=id=>$('#'+id,eroot);
  [['eDisp','display'],['ePro','pronouns'],['eBio','bio'],['eCs','customStatus']].forEach(([id,k])=>{const i=g(id);if(i)i.oninput=()=>{draft[k]=i.value;if(k==='bio'){const n=g('eBioN');if(n)n.textContent=i.value.length}typed()}});
  const read=(id,cb,w,h)=>{const i=g(id);if(i)i.onchange=()=>{const f=i.files[0];if(!f)return;if(f.size>6e6&&!OWN())return ICH.toast('Image too large (6MB max)','err');
    const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),r=Math.max(w/im.width,h/im.height);c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(im,(w-im.width*r)/2,(h-im.height*r)/2,im.width*r,im.height*r);let out=c.toDataURL('image/jpeg',.88);for(let q=.8;out.length>140000&&q>.3;q-=.08)out=c.toDataURL('image/jpeg',q);cb(out);rerender()};im.onerror=()=>ICH.toast('Not a valid image','err');im.src=fr.result};fr.readAsDataURL(f)}};
  read('avUp',d=>{draft.avatarImg=d;draft.avatarGif=null;touched.avatar=true},256,256);
  /* v1.15: a GIF keeps its animation for Nitro (profile cards only); the still above is still made from its first frame */
  {const i=g('avUp');if(i){const still=i.onchange;i.onchange=()=>{const f=i.files[0];if(!f||!(f.type==='image/gif'||/\.gif$/i.test(f.name)))return still();
    if(f.size>GIF_MAX_OF())return ICH.toast('That GIF is too big. Animated avatars can be '+(GIF_MAX_OF()/1048576)+' MB at most.','err');
    const fr=new FileReader();fr.onload=()=>{const gif=String(fr.result).replace(/^data:[^;,]*/,'data:image/gif');const im=new Image();
      im.onload=()=>{const c=document.createElement('canvas'),w=256,h=256,r=Math.max(w/im.width,h/im.height);c.width=w;c.height=h;c.getContext('2d').drawImage(im,(w-im.width*r)/2,(h-im.height*r)/2,im.width*r,im.height*r);
        let out=c.toDataURL('image/jpeg',.88);for(let q=.8;out.length>140000&&q>.3;q-=.08)out=c.toDataURL('image/jpeg',q);draft.avatarImg=out;draft.avatarGif=gif;touched.avatar=true;
        if(!S().hasPerk('animatedAvatar'))ICH.toast('Animated avatars are a Nitro perk. Preview only: saving keeps the first frame.');rerender()};
      im.onerror=()=>ICH.toast('Not a valid image','err');im.src=gif};fr.readAsDataURL(f)}}}read('bnUp',d=>{draft.banner=Object.assign({},draft.banner,{img:d});delete draft.banner.grad;touched.banner=true;if(!S().hasPerk('profileBanner'))ICH.toast('Banner images are a Nitro perk. Preview only.')},680,240);
  {const z=g('eTz');if(z)z.onchange=()=>{draft.tz=z.value||'';prevAll();updSave()}}
  ['nfC1','nfC2'].forEach((id,i)=>{const c=g(id);if(c)c.oninput=()=>{const l=(draft.nameColors||[]).slice();l[i]=c.value;if(!l[0])l[0]=c.value;draft.nameColors=l;prevAll();updSave()}});
  const bc=g('bnColor');if(bc)bc.oninput=()=>{draft.banner=Object.assign({},draft.banner,{color:bc.value});delete draft.banner.grad;prevAll();updSave()};
}
/* v1.19.4: the editor is laid out like Discord's: tiles down the left (Nameplate, Avatar & Decoration, Display Name Style,
   Theme & Banner, Profile Effect & Frame), each opening its picker, and your full profile card in the middle. Click your
   name, pronouns or About Me on the card to change them; the pencils on the banner and avatar open their pickers, and the
   status bubble opens "Set your status". */
const TILE_GH=(t,nitro)=>'<div class="ed3-gh">'+esc(t)+(nitro?' <span class="ed3-nitro" data-tip="Nitro">'+icon('nitro',14)+'</span>':'')+'</div>';
function tilesHtml(){const u=previewUser(),th=draft.themeColors,plus='<span class="ed3-plus">'+icon('plus',16)+'</span>';
  const hasDeco=u.deco&&u.deco!=='none',hasFx=u.effect&&u.effect!=='none',hasFr=u.frame&&u.frame!=='none',hasNp=u.nameplate&&u.nameplate!=='none';
  const t=(id,inner,o)=>'<button class="ed3-tile'+((o&&o.cls)?' '+o.cls:'')+'" data-act="eSec" data-id="'+id+'"'+((o&&o.scroll)?' data-scroll="'+esc(o.scroll)+'"':'')+' aria-label="'+esc((o&&o.label)||id)+'">'+inner+'</button>';
  return '<button class="ed3-about" data-act="eSec" data-id="about"><span>'+icon('user',16)+'<b>Names &amp; About Me</b></span>'+icon('right',16)+'</button><button class="ed3-about" data-act="eSec" data-id="presets"><span>'+icon('sparkle',16)+'<b>Style Presets</b></span>'+icon('right',16)+'</button>'+
    '<div class="ed3-grp">'+TILE_GH('Nameplate')+t('np',hasNp?ui.npSample(u,u.nameplate):'<span class="ed3-empty">'+plus+'</span>',{cls:'wide np',label:'Nameplate'})+'</div>'+
    '<div class="ed3-grp">'+TILE_GH('Avatar Decoration')+t('avatar',hasDeco?ui.avatar(u,56,{}):plus,{cls:'deco1',label:'Avatar decoration'})+'</div>'+
    '<div class="ed3-grp">'+TILE_GH('Display Name Style',true)+t('ns','<span class="ed3-name">'+ui.name(u)+'</span>',{cls:'wide',label:'Display name style'})+'</div>'+
    '<div class="ed3-grp">'+TILE_GH('Theme & Banner',true)+'<div class="ed3-row">'+t('theme',th?'<span class="ed3-sw" style="background:linear-gradient(180deg,'+esc(th[0])+','+esc(th[1]||th[0])+')"></span>':plus,{scroll:'Profile Theme',label:'Profile theme'})+
      t('theme','<span class="ed3-sw" style="'+esc(bannerStyle(u))+'"></span>',{scroll:'Banner',label:'Banner'})+'</div></div>'+
    (ICH.ProfileBg?'<div class="ed3-grp">'+TILE_GH('Profile Background',true)+t('bg',ICH.ProfileBg.on(u)?'<span class="ed3-sw pbg-sw" style="background-image:'+esc(ICH.ProfileBg.css(u)||'none')+'"></span>':'<span class="ed3-empty">'+plus+'</span>',{cls:'wide',label:'Profile background'})+'</div>':'')+
    '<div class="ed3-grp">'+TILE_GH('Profile Effect & Frame')+'<div class="ed3-row">'+t('fxfr',hasFx?'<span class="ed3-sw fx-sample">'+ui.fxLayer(u.effect)+'</span>':plus,{label:'Profile effect'})+
      t('fxfr',hasFr?'<span class="ed3-sw fr-sample frame-'+esc(u.frame)+'"></span>':plus,{scroll:'Profile Frame',label:'Profile frame'})+'</div></div>'}
function sideHtml(){if(sec==='home')return '<div class="ed3-sh"><b>Main Profile</b></div><div class="ed2-scroll ed3-tiles" id="eTiles">'+tilesHtml()+'</div>';
  const S0=SECTIONS.find(x=>x[0]===sec)||SECTIONS[0];
  return '<div class="ed3-sh"><button class="ed3-back" data-act="eHome" aria-label="Back">'+icon('left',18)+'</button><b>'+esc(S0[1])+'</b></div><div class="ed2-scroll" id="eSecBody">'+editorLeft()+'</div>'}
const PEN=icon('edit',14);
function edCard(){const u=previewUser();let h=card(u,{noActions:true,full:true,noActivity:true,cls:'preview ed3-card',preview:true});
  h=h.replace(/(<div class="pc-banner"[^>]*>)/,'$1<span class="ed3-pen bn" data-ed="theme" data-scroll="Banner" role="button" aria-label="Change banner" data-tip="Change banner">'+PEN+'</span>');
  h=h.replace(/(<div class="pc-av"[^>]*>)/,'$1<span class="ed3-pen av" data-ed="avatar" role="button" aria-label="Change avatar" data-tip="Change avatar">'+PEN+'</span>');
  if(!(u.customStatus||u.statusEmoji))h=h.replace('</div><div class="pc-body">','<div class="bubble mine empty ed3-addst"><span class="bub-t">'+icon('plus',14)+' Add Status</span></div></div><div class="pc-body">');
  h=h.replace('<div class="pc-user">','<div class="pc-user" data-tip="Click to change your pronouns">');
  /* what Discord's editor shows under your name: a (disabled) Message button, then Bio / Member Since / Note */
  {const k=h.indexOf('<div class="pc-user"');const e=k<0?-1:h.indexOf('</div>',k);if(e>0)h=h.slice(0,e+6)+'<div class="ed3-acts" aria-hidden="true"><span class="ed3-msg">'+icon('chat',16)+'Message</span><span class="ed3-ib">'+icon('moreh',16)+'</span></div>'+h.slice(e+6)}
  h=h.replace('<div class="pc-sec"><div class="pc-bio">','<div class="pc-sec"><div class="pc-lbl">Bio</div><div class="pc-bio">');
  if(!u.bio){const k=h.indexOf('<div class="pc-sec">'),ph='<div class="pc-sec ed3-nobio"><div class="pc-lbl">Bio</div><div class="pc-bio ed3-ph">Click to add an About Me</div></div>';h=k>=0?h.slice(0,k)+ph+h.slice(k):h.replace(/<\/div>$/,ph+'</div>')}
  {const note='<div class="pc-sec ed3-note"><div class="pc-lbl">Note <small>(only visible to you)</small></div><div class="notebox"><i>Click to add a note</i></div></div>',z=h.lastIndexOf('</div></div>');if(z>0&&h.indexOf('ed3-note')<0)h=h.slice(0,z)+note+h.slice(z)}
  return h}
function prevHtml(){const o={ePrev:edCard()};if(sec==='home')o.eTiles=tilesHtml();return o}
/* click-to-edit on the card: name, pronouns, about me */
function inlineEdit(n,key,o){if(!eroot||!n||n.classList.contains('ed2-editing'))return;n.classList.add('ed2-editing');
  const i=document.createElement(o.multi?'textarea':'input');i.className='ed2-inline'+(o.multi?' ed3-ta':'');i.maxLength=o.max;i.value=draft[key]||'';i.setAttribute('aria-label',o.label);i.spellcheck=!!o.multi;if(o.ph)i.placeholder=o.ph;if(o.multi)i.rows=3;
  n.replaceChildren(i);i.focus();if(o.multi)i.setSelectionRange(i.value.length,i.value.length);else i.select();
  const old=draft[key]||'';i.oninput=()=>{draft[key]=i.value;const f=$('#'+o.field,eroot);if(f&&f!==document.activeElement)f.value=i.value;clearTimeout(typeT);typeT=setTimeout(updSave,60)};
  let done=false;const finish=cancel=>{if(done)return;done=true;if(cancel)draft[key]=old;if(key==='display'&&!String(draft.display||'').trim())draft.display=S().me().display;
    const f=$('#'+o.field,eroot);if(f)f.value=draft[key]||'';n.classList.remove('ed2-editing');prevAll();updSave()};
  i.onkeydown=e=>{if(e.key==='Enter'&&!(o.multi&&e.shiftKey)){e.preventDefault();finish(false)}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(true)}};
  i.onblur=()=>finish(false)}
function inlineName(n){inlineEdit(n,'display',{max:32,label:'Display name',field:'eDisp'})}
/* "Set your status" (Discord's window): a live card preview, emoji + text */
function statusModal(u0,init,onSave){let emo=init.emoji||'',clr=null;
  const eh=()=>emo?(ICH.emojiHtml?ICH.emojiHtml(emo):esc(emo)):icon('smile',20);
  const pv=txt=>card(Object.assign({},u0,{customStatus:txt,statusEmoji:emo,__preview:true}),{noActions:true,preview:true,noActivity:true,cls:'preview st3-card'});
  /* Discord's "Clear after": Don't clear / Today / 4 hours / 1 hour / 30 minutes (this device clears it when the time comes) */
  const CLR=[[0,'Don’t clear'],['today','Today'],[4*36e5,'4 hours'],[36e5,'1 hour'],[30*6e4,'30 minutes']];
  const curAt=+S().pref('statusClearAt',0)||0,clrLbl=()=>clr==null?(curAt>Date.now()&&!init.noClear?'Clears at '+ICH.time(curAt):'Don’t clear'):(CLR.find(x=>x[0]===clr)||CLR[0])[1];
  ICH.modal.open({title:'Set your status',cls:'sm csmodal st3',html:'<div class="st3-prev" id="stPv">'+pv(init.text||'')+'</div><label class="st3-lbl" for="csT">Status</label><div class="cs-row st3-row"><button class="cs-emo" id="csE" type="button" data-tip="Pick an emoji (optional)" aria-label="Pick an emoji">'+eh()+'</button><input class="input" id="csT" maxlength="128" placeholder="What’s on your mind?" value="'+esc(init.text||'')+'"><button class="cs-x" id="csX" type="button" aria-label="Clear status">'+icon('x',14)+'</button></div>',
    footer:(init.noClear?'<span></span>':'<button class="st3-clr" id="stClr" type="button"><span>'+esc(clrLbl())+'</span>'+icon('down',14)+'</button>')+'<button class="btn primary" data-ok>Save</button>',
    mount:(el,close)=>{const t=$('#csT',el),E=$('#csE',el),P0=$('#stPv',el);let pt=0;const upd=()=>{clearTimeout(pt);pt=setTimeout(()=>{P0.innerHTML=pv(t.value)},90)};t.oninput=upd;setTimeout(()=>{t.focus();t.setSelectionRange(t.value.length,t.value.length)},30);
      el.closest('.modal-wrap').querySelector('.modal-foot').classList.add('st3-foot');
      const C=$('#stClr',el);if(C)C.onclick=()=>ICH.menu.openFor(C,CLR.map(([v,l])=>({label:l,checked:(clr==null?0:clr)===v,onClick:()=>{clr=v;C.querySelector('span').textContent=l}})),{up:true});
      E.onclick=()=>{const p=ICH.popout.open('<div class="expick rpick">'+ICH.EmojiPicker.html()+'</div>',E,{place:'bottom',cls:'expop rpop'});p.style.zIndex='280';ICH.EmojiPicker.bind(p,v=>{ICH.popout.close();emo=v;E.innerHTML=eh();upd()})};
      $('#csX',el).onclick=()=>{emo='';t.value='';E.innerHTML=eh();upd();t.focus()};
      t.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('[data-ok]',el).click()}};
      $('[data-ok]',el).onclick=()=>{if(onSave({text:t.value.trim(),emoji:emo,clear:clr})===false)return;close()}}})}
P.statusModal=statusModal;
/* a status set to clear after a while is cleared by whichever of your tabs is open when the time comes */
setInterval(()=>{try{const at=+S().pref('statusClearAt',0)||0;if(!at||Date.now()<at||!S().meId())return;S().setPref('statusClearAt',null);const me=S().me();if(me&&(me.customStatus||me.statusEmoji))S().updateMe({customStatus:'',statusEmoji:''})}catch(_){}},20000);
A.editStatus=()=>{const me=S().me();ICH.popout.close();
  statusModal(me,{text:me.customStatus||'',emoji:me.statusEmoji||''},r=>{const x=S().updateMe({customStatus:r.text,statusEmoji:r.emoji});if(x&&x.ok===false){ICH.toast(x.error,'err');return false}
    if(r.clear!=null||!(r.text||r.emoji)){let at=null;if(r.clear==='today'){const d=new Date();d.setHours(23,59,59,0);at=d.getTime()}else if(r.clear>0)at=Date.now()+r.clear;S().setPref('statusClearAt',(r.text||r.emoji)?at:null)}ICH.toast(r.text||r.emoji?'Status set':'Status cleared','ok')})};
P.openEditor=function(){
  const me=S().me();draft=JSON.parse(JSON.stringify(baseDraft()));sec='home';touched={banner:false,avatar:false};pickedRecent=null;
  try{if(ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.wantBanner)ICH.Remote.wantBanner(me.id)}catch(_){}
  ICH.popout.close();
  ICH.modal.open({raw:true,cls:'editor ed2 ed3',dismissable:false,html:'<button class="modal-x ed3-x" data-act="editorClose" aria-label="Close">'+icon('x',18)+'</button>'+
    '<div class="ed3-side" id="eLeft"></div><div class="ed3-main"><div id="ePrev" class="ed3-cardwrap"></div><p class="ed3-tip">'+icon('edit',12)+' Click your avatar, name, pronouns or About Me on the card to change them.</p></div>'+
    '<div class="ed-save" id="eSave"><span>Careful — you have unsaved changes!</span><button class="btn ghost" data-act="editorReset">Reset</button><button class="btn success" data-act="editorSave">Save Changes</button></div>',
    mount:el=>{eroot=el;rerender();
      el.addEventListener('click',e=>{const m=e.target.closest('.ed3-main');if(!m||e.target.closest('.ed2-inline,.bdg-more'))return;
        const stg=e.target.closest('.ed3-stag');if(stg){e.preventDefault();e.stopPropagation();return stagMenu(stg,e)}
        const pen=e.target.closest('.ed3-pen');if(pen){e.preventDefault();e.stopPropagation();if(pen.dataset.ed==='avatar')return avMenu(pen,e);if(pen.dataset.ed==='theme')return bnMenu(pen,e);openSec(pen.dataset.ed,pen.dataset.scroll);return}
        const bub=e.target.closest('.pc-av .bubble');if(bub){e.preventDefault();e.stopPropagation();
          statusModal(previewUser(),{text:draft.customStatus||'',emoji:draft.statusEmoji||'',noClear:true},r=>{draft.customStatus=r.text;draft.statusEmoji=r.emoji;const f=$('#eCs',eroot);if(f)f.value=r.text;prevAll();updSave();if(sec==='about')rerender()});return}
        const n=e.target.closest('.pc-name');if(n){e.stopPropagation();return inlineName(n)}
        const pu=e.target.closest('.pc-user');if(pu){e.stopPropagation();return inlineEdit(pu,'pronouns',{max:40,label:'Pronouns',field:'ePro',ph:'Add your pronouns'})}
        const b=e.target.closest('.pc-bio');if(b){e.stopPropagation();return inlineEdit(b,'bio',{max:bioMax(),label:'About me',field:'eBio',multi:true,ph:'Tell everyone about you'})}
        const av=e.target.closest('.pc-av .av');if(av){e.stopPropagation();avMenu(av,e)}},true)},onClose:()=>{eroot=null;clearTimeout(typeT)}});
};
/* ---------- v1.20: Discord-style avatar / banner menus, "Select an Image" with your 6 most recent avatars ---------- */
A.edPickImg=el=>selectImage(el.dataset.k==='banner'?'banner':'avatar');
A.edRmImg=el=>{if(el.dataset.k==='banner'){draft.banner=Object.assign({},draft.banner);delete draft.banner.img;touched.banner=true}else{draft.avatarImg=null;draft.avatarGif=null;touched.avatar=true}rerender()};
function avMenu(anchor,e){const at=items=>ICH.menu.openFor(anchor,items,{cls:'ed-menu'});const u=previewUser(),hasImg=!!(draft.avatarImg||draft.avatarGif),hasDeco=draft.deco&&draft.deco!=='none';
  at([{label:'Change Avatar',onClick:()=>selectImage('avatar')},{label:'Change Avatar Decoration',onClick:()=>openSec('avatar')},
    hasImg&&{label:'Remove Avatar',danger:true,onClick:()=>{draft.avatarImg=null;draft.avatarGif=null;touched.avatar=true;rerender()}},
    hasDeco&&{label:'Remove Avatar Decoration',danger:true,onClick:()=>{draft.deco='none';rerender()}}].filter(Boolean))}
function bnMenu(anchor,e){const at=items=>ICH.menu.openFor(anchor,items,{cls:'ed-menu',align:'right'});const bn=draft.banner||{},hasFx=draft.effect&&draft.effect!=='none';
  at([{label:'Change Banner',onClick:()=>selectImage('banner')},{label:'Change Profile Effect',onClick:()=>openSec('fxfr','Profile Effect')},{label:'Change Profile Frame',onClick:()=>openSec('fxfr','Profile Frame')},{label:'Change Theme & Banner Color',onClick:()=>openSec('theme')},
    bn.img&&{label:'Remove Banner',danger:true,onClick:()=>{draft.banner=Object.assign({},draft.banner);delete draft.banner.img;touched.banner=true;rerender()}},
    hasFx&&{label:'Remove Profile Effect',danger:true,onClick:()=>{draft.effect='none';rerender()}}].filter(Boolean))}
/* v1.20 Server Tag: wear the clan tag of a server you're in */
/* v1.20.4 Server Tag picker: each server's icon, name, member count and its tag as it will look next to your name */
function stagMenu(el,e){const me=S().meId(),list=S().serversOf().filter(s=>s.tag&&S().isMember(s.id,me)),chip=x=>ui.stagChip?ui.stagChip(x):esc(x.t);
  const cur=draft.stag||'',row=(s)=>{const on=cur===s.id,n=S().membersOf?S().membersOf(s.id).length:0;
    return '<button class="stp-o'+(on?' sel':'')+'" data-stp="'+esc(s.id)+'" role="option" aria-selected="'+on+'">'+ui.srvIcon(s,36)+
      '<span class="stp-n"><b>'+esc(s.name)+'</b><small>'+(n?n+' member'+(n===1?'':'s'):'Server')+'</small></span>'+chip({t:s.tag,e:s.tagE,c:s.tagC})+'<i class="stp-r"></i></button>'};
  const html='<div class="stp"><div class="stp-h"><b>Server Tag</b><small>Shows next to your name in chat, member lists and your profile.</small></div>'+
    '<div class="stp-l" role="listbox">'+'<button class="stp-o none'+(cur?'':' sel')+'" data-stp="" role="option" aria-selected="'+!cur+'"><span class="stp-x">'+icon('x',18)+'</span><span class="stp-n"><b>No Server Tag</b><small>Don’t show a tag</small></span><i class="stp-r"></i></button>'+
    (list.length?list.map(row).join(''):'')+'</div>'+
    (list.length?'':'<p class="stp-e">None of your servers has a tag yet.</p>')+'<p class="stp-f">'+icon('info',13)+' Server tags unlock at Level 1 ('+ICH.BOOST_LV[0]+' Boosts). Owners make them in Server Settings → Server Tag.</p></div>';
  const p=ICH.popout.open(html,el,{cls:'stp-pop'});
  ICH.on(p,'click','[data-stp]',b=>{const id=b.dataset.stp,s=id?S().server(id):null;
    if(!s){draft.stag='';draft.stagT='';draft.stagE='';draft.stagC=''}else{draft.stag=s.id;draft.stagT=s.tag;draft.stagE=s.tagE||'';draft.stagC=s.tagC||''}
    ICH.popout.close();rerender()})}
/* your recent avatars: ich2/prefs/<id>/recentAv = [{fid, h, at}] (newest first, 6 at most); the pictures are files (ich2/files) */
const RECENT_MAX=6,recentUrls={};
const recentList=()=>{const v=S().pref('recentAv',[]);return (Array.isArray(v)?v:v&&typeof v==='object'?Object.values(v):[]).filter(x=>x&&typeof x.fid==='string').slice(0,RECENT_MAX)};
async function recentUrl(fid){if(recentUrls[fid])return recentUrls[fid];if(!ICH.Files)throw new Error('no files');const u=await ICH.Files.url(fid);recentUrls[fid]=u;return u}
const toDataUrl=blob=>new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(String(fr.result));fr.onerror=()=>rej(fr.error);fr.readAsDataURL(blob)});
const dataBlob=d=>{const i=d.indexOf(','),b=atob(d.slice(i+1)),u=new Uint8Array(b.length);for(let k=0;k<b.length;k++)u[k]=b.charCodeAt(k);return new Blob([u],{type:(/^data:([^;,]+)/.exec(d)||[])[1]||'image/jpeg'})};
/* v1.21.5: stored avatar files come back as application/octet-stream (Files only trusts a few types), so a reused avatar
   used to look like a new picture: it was re-encoded on save and later came back as a second copy. Pictures are now
   always labelled JPEG / GIF again, and reusing one just moves it to the front. A Nitro GIF avatar is kept with its still
   (entry.g = the GIF's file), so switching back brings the animation back too. */
const asJpeg=d=>String(d||'').replace(/^data:[^;,]*;base64,/,'data:image/jpeg;base64,');
const asGif=d=>String(d||'').replace(/^data:[^;,]*;base64,/,'data:image/gif;base64,');
let pickedRecent=null;   /* {fid, img}: the recent avatar picked in this editor */
let gifBusy=0;           /* a GIF is still being made smaller */
async function rememberAvatar(newImg,oldImg,o){o=o||{};if(ICH.MODE!=='online'||!ICH.Files)return;try{let l=recentList();
  const add=async(img,gif)=>{if(!img||!/^data:image\//.test(img))return;img=asJpeg(img);const h=String(ICH.hash(img)),i=l.findIndex(x=>x.h===h);
    if(i>=0){if(gif&&!l[i].g){try{l[i]=Object.assign({},l[i],{g:await ICH.Files.put(dataBlob(asGif(gif)),{name:'avatar.gif'})})}catch(_){}}return}
    const fid=await ICH.Files.put(dataBlob(img),{name:'avatar.jpg'});let g=null;
    if(gif){try{g=await ICH.Files.put(dataBlob(asGif(gif)),{name:'avatar.gif'})}catch(_){}}
    l=[Object.assign({fid,h,at:Date.now()},g?{g}:{})].concat(l)};
  await add(oldImg,o.oldGif);
  const ri=o.fid?l.findIndex(x=>x.fid===o.fid):-1;
  if(ri>=0){const [x]=l.splice(ri,1);l.unshift(Object.assign({},x,{at:Date.now()}))}   /* reused: it moves to the front, nothing new is stored */
  else{await add(newImg,o.gif);const h=String(ICH.hash(asJpeg(newImg))),i=l.findIndex(x=>x.h===h);if(i>0){const [x]=l.splice(i,1);l.unshift(x)}}
  const drop=l.slice(RECENT_MAX);l=l.slice(0,RECENT_MAX);await S().setPref('recentAv',l);
  drop.forEach(x=>{try{ICH.Files.del(x.fid)}catch(_){}if(x.g)try{ICH.Files.del(x.g)}catch(_){}})}catch(e){console.warn('[profile] recent avatars',e&&e.message)}}
function selectImage(kind){const av=kind==='avatar',rec=av?recentList():[],nitroGif=av?S().hasPerk('animatedAvatar'):S().hasPerk('profileBanner');
  ICH.modal.open({title:'Select an Image',cls:'sm selimg',html:'<div class="si-tiles"><label class="si-tile si-up">'+icon('image',28)+'<b>Upload Image</b><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" id="siFile" hidden></label>'+
      '<button class="si-tile si-gif" data-act="siGif" data-k="'+kind+'"><span class="si-gifbg" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="si-gifl"><span class="si-gifb">GIF</span><b>'+(nitroGif?'':icon('nitro',14)+' ')+'Choose GIF</b></span></button></div>'+
      (av?'<div class="si-rec"><b>Recent Avatars</b><small>Access your '+RECENT_MAX+' most recent avatar uploads.</small><div class="si-recl" id="siRec">'+(rec.length?rec.map(x=>'<button class="si-ra'+(x.g?' has-gif':'')+'" data-act="siRecent" data-fid="'+esc(x.fid)+'" aria-label="Use this avatar"><span class="spin sm"></span></button>').join(''):'<span class="muted sm">Avatars you upload from now on show up here.</span>')+'</div></div>'
        :'<p class="muted sm si-note">Upload a PNG, JPG, or GIF under 10MB. Images should be at least 680x240.'+(nitroGif?'':' Banner images are a Nitro perk: you can preview one, but it won’t be saved.')+'</p>'),
    mount:(el,close)=>{const f=$('#siFile',el);f.onchange=()=>{const file=f.files[0];if(!file)return;close();useImageFile(kind,file)};
      if(av)rec.forEach(x=>{recentUrl(x.fid).then(u=>{const b=el.querySelector('.si-ra[data-fid="'+x.fid+'"]');if(b)b.innerHTML='<img src="'+u+'" alt="">'+(x.g?'<i class="si-gb">GIF</i>':'')}).catch(()=>{const b=el.querySelector('.si-ra[data-fid="'+x.fid+'"]');if(b){b.disabled=true;b.innerHTML=icon('x',14)}})})}})}
A.siRecent=async el=>{const fid=el.dataset.fid,x=recentList().find(y=>y.fid===fid);if(el.__busy)return;el.__busy=true;
  try{const u=await recentUrl(fid),d=asJpeg(await toDataUrl(await (await fetch(u)).blob()));let g=null;
    if(x&&x.g){try{g=asGif(await toDataUrl(await (await fetch(await ICH.Files.url(x.g))).blob()))}catch(_){}}
    draft.avatarImg=d;draft.avatarGif=g;touched.avatar=true;pickedRecent={fid,img:d};closeTop();rerender();
    if(g&&!S().hasPerk('animatedAvatar'))ICH.toast('Animated avatars are a Nitro perk. Preview only: saving keeps the first frame.')}
  catch(e){ICH.toast('Couldn’t load that avatar.','err')}finally{el.__busy=false}};
const closeTop=()=>{const x=[...document.querySelectorAll('.modal.selimg [data-close]')].pop();if(x)x.click()};
/* v1.21.5: Choose GIF is a real picker now (GIPHY search, your GIF Favorites, or a link; GIPHY page links work too) */
A.siGif=async el=>{const kind=el.dataset.k;if(!ICH.AvMedia)return;const f=await ICH.AvMedia.pickGif(kind);if(!f)return;closeTop();useImageFile(kind,f)};
/* an image file for the avatar or banner (same handling as the upload buttons in the side panels) */
const loadImg=src=>new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(new Error('Not a valid image'));im.src=src});
function coverJpeg(im,w,h,max){const c=document.createElement('canvas'),r=Math.max(w/im.width,h/im.height);c.width=w;c.height=h;c.getContext('2d').drawImage(im,(w-im.width*r)/2,(h-im.height*r)/2,im.width*r,im.height*r);
  let out=c.toDataURL('image/jpeg',.88);for(let q=.8;out.length>(max||140000)&&q>.3;q-=.08)out=c.toDataURL('image/jpeg',q);return out}
async function useImageFile(kind,f){if(!f)return;if(f.size>10e6&&!OWN())return ICH.toast('Image too large (10MB max)','err');
  const AM=ICH.AvMedia;let type=String(f.type||'').toLowerCase(),src,im;
  try{if(AM)type=await AM.sniff(f);src=await toDataUrl(f);im=await loadImg(src)}catch(e){return ICH.toast('Not a valid image','err')}
  /* v1.21.5: banners open the Edit Image window first (drag / zoom to choose the part that shows). A GIF banner is its first frame. */
  if(kind==='banner'){let base=src;
    if(/^image\/(gif|webp)$/.test(type)||src.length>6e6){const k=Math.min(1,2400/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);base=c.toDataURL('image/jpeg',.92)}
    const out=AM?await AM.crop(base,{w:680,h:240,title:'Edit Image'}):coverJpeg(im,680,240);if(!out)return;
    draft.banner=Object.assign({},draft.banner,{img:out});delete draft.banner.grad;touched.banner=true;if(!S().hasPerk('profileBanner'))ICH.toast('Banner images are a Nitro perk. Preview only.');rerender();return}
  /* avatar: the still (first frame) is used everywhere; a Nitro GIF plays on your profile */
  const still=coverJpeg(im,256,256);draft.avatarImg=still;draft.avatarGif=null;touched.avatar=true;rerender();
  if(!AM||!/^image\/(gif|webp|png)$/.test(type))return;
  const big=f.size>GIF_MAX_OF();let note=null;gifBusy++;updSave();
  try{if(big&&type==='image/gif')note=ICH.toast('Making your GIF smaller so it fits…');
    const r=await AM.animated(f,{maxBytes:GIF_MAX_OF()});
    if(!r||draft.avatarImg!==still)return;        /* not animated, or you picked something else meanwhile */
    draft.avatarGif=r.gif;rerender();
    if(!S().hasPerk('animatedAvatar'))ICH.toast('Animated avatars are a Nitro perk. Preview only: saving keeps the first frame.');
    else if(r.shrunk)ICH.toast('GIF ready: resized to '+r.size+'×'+r.size+' so it fits.','ok')}
  catch(e){if(draft.avatarImg===still)ICH.toast(((e&&e.message)||'Couldn’t animate that GIF.')+' Its first frame is used.','err')}
  finally{gifBusy--;updSave()}}
function openSec(id,scroll){sec=id||'home';rerender();const sc=eroot&&$('#eSecBody',eroot);if(!sc)return;sc.scrollTop=0;
  if(scroll){const h=[...sc.querySelectorAll('.sub-h')].find(x=>x.textContent.trim().toLowerCase().startsWith(String(scroll).toLowerCase()));if(h)sc.scrollTop=Math.max(0,h.offsetTop-sc.offsetTop-8)}}
A.eHome=()=>{sec='home';rerender()};
A.tzMine=()=>{draft.tz=myTz();rerender()};
A.editProfile=()=>P.openEditor();
A.nfFont=el=>{draft.nameFont=el.dataset.v||null;rerender()};
A.nfEffect=el=>{draft.nameEffect=el.dataset.v==='solid'?null:el.dataset.v;if(!draft.nameColors||!draft.nameColors.length)draft.nameColors=['#ffffff','#5865f2'];rerender()};
A.nfSwatch=el=>{const c=(draft.nameColors||[]).slice();c[0]=el.dataset.c;if(!c[1])c[1]=el.dataset.c;draft.nameColors=c;rerender()};
A.nfReset=()=>{draft.nameFont=null;draft.nameEffect=null;draft.nameColors=null;rerender()};
A.pickClassic=el=>{const v=el.dataset.v,t=(CLASSIC.find(x=>x[0]===v)||[])[2];draft.legacyDeco=v;if(!classicOk(t))ICH.toast((t==='mvp'?'Nitro':'Nitro Basic')+' decoration. Preview only.');rerender()};
A.csEmoji=el=>{const p=ICH.popout.open('<div class="expick rpick">'+ICH.EmojiPicker.html()+'</div>',el,{place:'bottom',cls:'expop rpop'});ICH.EmojiPicker.bind(p,v=>{ICH.popout.close();draft.statusEmoji=v;rerender()})};
A.csClear=()=>{draft.customStatus='';draft.statusEmoji='';rerender()};
A.toastSoon=()=>ICH.toast('Nothing to configure here in the preview');
A.eSec=el=>openSec(el.dataset.id||'about',el.dataset.scroll);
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
A.editorSave=()=>{if(gifBusy)return ICH.toast('Your GIF is still being prepared. Try again in a moment.');const rejected=[];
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
  if((draft.pbg||'none')!=='none'&&draft.pbg!==(meNow.pbg||'none')&&!ICH.ProfileBg.can(meNow.id)){rejected.push('profile background (Nitro)');draft.pbg=meNow.pbg||'none';draft.pbgImg=null}
  {const lim=OWN()?ICH.Entitlements.LIMITS.bio.nitro:S().limit('bio');if((draft.bio||'')!==(meNow.bio||'')&&(draft.bio||'').length>lim){rejected.push('About Me ('+lim+' characters at most without Nitro)');draft.bio=meNow.bio}}
  const avChanged=(draft.avatarImg||null)!==(meNow.avatarImg||null)&&draft.avatarImg;
  /* an uploaded background is saved on its own (its picture first), everything else as before */
  const pic=draft.pbgImg,oldBg=meNow.pbg||'none',fin=Object.assign({},draft,{display:draft.display.trim(),bio:draft.bio||''});delete fin.pbgImg;if(pic)fin.pbg=oldBg;
  S().updateMe(fin);S().track('profile');
  if(pic)ICH.ProfileBg.save(pic).catch(()=>ICH.toast('Couldn’t save your background. Try again.','err'));else if(oldBg[0]==='i'&&(fin.pbg||'none')[0]!=='i')ICH.ProfileBg.clearPic();
  if(avChanged)rememberAvatar(draft.avatarImg,meNow.avatarImg||null,{fid:pickedRecent&&pickedRecent.img===draft.avatarImg?pickedRecent.fid:null,gif:draft.avatarGif||null,oldGif:meNow.avatarGif||null});pickedRecent=null;
  ICH.toast(rejected.length?'Saved. Locked items were not applied: '+rejected.join(', '):'Profile saved',rejected.length?'':'ok');const m=ICH.modal;m.closeAll()};
A.editorClose=async()=>{const dirty=isDirty();
  if(!dirty||await ICH.modal.confirm({title:'Discard changes?',text:'Your unsaved profile changes will be lost.',ok:'Discard',danger:true}))ICH.modal.closeAll()};
P.boardHtml=boardHtml;
})();
