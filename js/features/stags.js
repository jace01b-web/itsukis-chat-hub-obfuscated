/* js/features/stags.js - v1.20.1 Server Tags, Discord style.
 *   Server Settings > Server Tag   its own page: name (2-4 letters/numbers), a badge, a colour, a live preview, how many wear it
 *                                  (unlocks at Level 1 = 3 Boosts; the official server's tag is free for ICH's owners)
 *   the tag chip                   next to names in chat, the member list and profiles; it always shows the server's CURRENT tag
 *                                  (rename the tag and everyone wearing it updates; remove it and it disappears)
 *   tag popout                     click any tag: server, its tag, members, and Adopt Tag / Remove Tag / Go to Server
 *   leaving a server               takes its tag off you (like Discord)
 *   saves that the database refuses now say exactly why (not a member, the tag isn't saved online, old rules) */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH,icon=ICH.icon,ui=ICH.ui,S=()=>ICH.Store,A=ICH.actions,R=()=>ICH.Remote,$=s=>document.querySelector(s);
const BADGES=['⚔️','🛡️','🔥','💧','🌙','⭐','❄️','🍃','💀','❤️','👑','🎮','🎵','⚡','🌸','🐉','🎯','💎','🍀','🦊','🐺','🌈','🍄','🚀'];
const COLORS=['#5865f2','#eb459e','#ed4245','#f0b232','#57f287','#3ba55c','#00a8fc','#9b59b6','#e67e22','#99aab5'];
const OFFICIAL='ich';
const okC=c=>typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c);
const emo=e=>e?(ICH.emojiInline?ICH.emojiInline(e):esc(e)):'';
/* what a user's tag looks like right now: the live server data when this page has it, else the copy saved on their profile */
/* v1.23.2: a server from Discover that you aren't in is only a short listing (no tag in it), and one still loading has none yet.
   Reading that as "this server has no tag" hid the tag from everyone outside the server and took it off its wearer at sign-in. */
const known=s=>!!s&&!s.discoverOnly&&(s.id!==OFFICIAL||ICH.MODE!=='online'||!!(R()&&R().raw&&R().raw.ichTag&&R().raw.ichTag.t));
function live(u){if(!u||!u.stag)return null;let s=S().server?S().server(u.stag):null;if(s&&s.discoverOnly)s=null;
  if(s){if(!s.tag)return null;return {sid:s.id,t:s.tag,e:s.tagE||'',c:s.tagC||'',s}}
  if(!u.stagT)return null;return {sid:u.stag,t:u.stagT,e:u.stagE||'',c:u.stagC||'',s:null}}
const chip=(x,big)=>'<span class="stag'+(big?' big':'')+'"'+(okC(x.c)?' style="--tc:'+x.c+'"':'')+'>'+(x.e?'<span class="se">'+emo(x.e)+'</span>':'')+esc(x.t)+'</span>';
ui.tag=u=>{const x=live(u);if(!x)return '';const s=x.s;
  return '<span class="stag" role="button" tabindex="0" data-act="tagPop" data-id="'+esc(x.sid)+'" data-uid="'+esc(u.id)+'" data-tip="'+esc((s?s.name:'Server')+' tag')+'"'+(okC(x.c)?' style="--tc:'+x.c+'"':'')+'>'+(x.e?'<span class="se">'+emo(x.e)+'</span>':'')+esc(x.t)+'</span>'};
ui.stagChip=chip;

/* ---------------- the popout ---------------- */
const isMem=sid=>{const me=S().meId();return sid===OFFICIAL||S().isMember(sid,me)||(S().server(sid)||{}).ownerId===me};
/* Discord-style: the server's banner, icon, name, members online, when it started, what it's about, and what you can do */
function popHtml(sid,info,u){const me=S().me(),l0=S().server(sid),live0=l0&&l0.name&&l0.name!=='?'?l0:null,s=info&&!live0?info:live0||info||{},x=u?live(u):null,t=(x&&x.t)||s.tag||'',
    look={t:t||'TAG',e:(x?x.e:s.tagE)||'',c:(x?x.c:s.tagC)||''},wearing=me&&me.stag===sid,mem=isMem(sid),c=okC(look.c)?look.c:'#5865f2';
  if(!info&&!live0)return '<div class="tagpop loading"><div class="tp-bn"></div><div class="tp-load"><span class="spin"></span> Loading server…</div></div>';
  const off=sid===OFFICIAL&&ICH.MODE==='online'&&R()&&R().srvStats?R().srvStats(sid):null,ms=off?[]:live0&&mem?S().membersOf(sid):null,members=off?off.members:ms?ms.length:(s.memberCount||0),online=off?off.online:ms?ms.filter(m=>{const v=S().user(m.userId);return v&&S().presence(v)!=='offline'}).length:0;
  const est=s.createdAt?new Date(s.createdAt).toLocaleDateString([],{month:'short',year:'numeric'}):'';
  const desc=String(s.desc||(sid===OFFICIAL?'The official server of Itsuki’s Chat Hub. Hang out, chat and make friends.':'')).trim();
  const btns=[];
  if(t&&mem)btns.push(wearing?'<button class="btn secondary" data-act="tagRemove">Remove Tag</button>':'<button class="btn primary" data-act="tagAdopt" data-id="'+esc(sid)+'">'+icon('badge',16)+' Adopt Tag</button>');
  if(mem)btns.push('<button class="btn secondary" data-act="tagGo" data-id="'+esc(sid)+'">Go to Server</button>');
  const open=!s.priv&&(t||s.community);
  if(!mem&&open)btns.push('<button class="btn primary" data-act="tagJoin" data-id="'+esc(sid)+'" data-n="'+esc(s.name||'')+'">Join Server</button>');
  return '<div class="tagpop" style="--tc:'+c+'">'+
    '<div class="tp-bn"'+(s.banner?' style="background-image:url('+esc(s.banner)+')"':'')+'></div>'+
    '<div class="tp-head">'+(s.icon?ui.srvIcon(s,64):'<span class="tp-ico">'+icon('compass',28)+'</span>')+'<div class="tp-chip">'+chip(look,true)+'</div></div>'+
    '<div class="tp-n"><b>'+esc(s.name||'A server')+'</b>'+
      '<small>'+(ms?'<span><i class="on"></i>'+online+' Online</span>':'')+(members?'<span><i></i>'+members+' Member'+(members===1?'':'s')+'</span>':'')+(est?'<span>Est. '+esc(est)+'</span>':'')+'</small></div>'+
    (desc?'<p class="tp-desc">'+esc(desc).slice(0,300)+'</p>':'')+
    (s.community&&s.tags?'<div class="tp-traits">'+String(s.tags).split(',').map(x=>x.trim()).filter(Boolean).slice(0,5).map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+
    '<p class="muted sm tp-note">'+(!t?'This server doesn’t have a tag right now.':wearing?'You’re wearing this tag. It shows next to your name everywhere in ICH.':mem?'Adopt it to show ['+esc(t)+'] next to your name everywhere in ICH.':s.priv?icon('lock',13)+' This server is private: you need an invite link to join.':'Join to wear ['+esc(t)+'] next to your name.')+'</p>'+
    (btns.length?'<div class="tp-btns">'+btns.join('')+'</div>':'')+'</div>'}
A.tagJoin=el=>{ICH.popout.close();const sid=el.dataset.id;ICH.toast('Joining '+(el.dataset.n||'the server')+'…');if(S().joinTag)S().joinTag(sid,el.dataset.n);else if(A.tryJoin)A.tryJoin(el)};
A.tagPop=async(el)=>{const sid=el.dataset.id,u=S().user(el.dataset.uid);if(!sid)return;
  const l0=S().server(sid),have=l0&&l0.name&&l0.name!=='?'&&!l0.discoverOnly&&(isMem(sid)||l0.community);
  const p=ICH.popout.open(popHtml(sid,null,u),el,{cls:'tag-popout'});if(have||ICH.MODE!=='online'||!R()||!R().getT)return;
  /* not one of your servers: read what everyone can see (the server's public details and how many members it has) */
  try{const [v,mm]=await Promise.all([R().getT('servers/'+sid,8000),R().getT('serverMembers/'+sid,8000).catch(()=>null)]);if(ICH.popout.el()!==p)return;
    if(!v){p.innerHTML='<div class="tagpop"><div class="tp-bn"></div><p class="tp-note">This server doesn’t exist any more.</p></div>';return}
    const nm=String(v.name||'Server').slice(0,40),h=[...nm].reduce((a,c)=>(a*31+c.codePointAt(0))>>>0,7)%360;
    const info={name:nm,desc:typeof v.desc==='string'?v.desc.slice(0,300):'',banner:typeof v.banner==='string'&&/^(https:|data:image\/)/.test(v.banner)?v.banner:'',createdAt:+v.createdAt||0,
      priv:v.priv===true,community:false,memberCount:mm&&typeof mm==='object'?Object.keys(mm).length:0,tag:typeof v.tag==='string'?v.tag.toUpperCase():'',tagE:v.tagE||'',tagC:okC(v.tagC)?v.tagC:'',
      icon:Object.assign({text:typeof v.icon==='string'&&v.icon?v.icon:'',c1:'hsl('+h+',65%,42%)',c2:'hsl('+((h+55)%360)+',70%,52%)'},typeof v.img==='string'&&v.img?{img:v.img}:{})};
    try{const d=await R().getT('serverDiscovery/'+sid,5000);if(d)info.community=true}catch(_){}
    if(ICH.popout.el()===p)p.innerHTML=popHtml(sid,info,u)}
  catch(_){if(ICH.popout.el()===p)p.innerHTML='<div class="tagpop"><div class="tp-bn"></div><p class="tp-note">Couldn’t load this server. Check your connection.</p></div>'}};
A.tagAdopt=el=>{const sid=el.dataset.id,s=S().server(sid);ICH.popout.close();if(!s||!s.tag)return ICH.toast('That server has no tag right now.','err');
  const r=S().updateMe({stag:sid,stagT:s.tag,stagE:s.tagE||'',stagC:s.tagC||''});r&&r.ok===false?ICH.toast(r.error,'err'):ICH.toast('You’re now wearing ['+s.tag+'].','ok')};
A.tagRemove=()=>{ICH.popout.close();const r=S().updateMe({stag:'',stagT:'',stagE:'',stagC:''});if(!r||r.ok!==false)ICH.toast('Tag removed','ok')};
A.tagGo=el=>{ICH.popout.close();ICH.go('server/'+el.dataset.id)};
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.classList&&e.target.classList.contains('stag')&&e.target.dataset.act==='tagPop'){e.preventDefault();A.tagPop(e.target)}});

/* ---------------- Server Settings > Server Tag ---------------- */
const TS={sid:null,t:null,e:'',c:'',was:null};/* the draft survives the page redrawing itself (people coming online redraw it often) */
const wearers=sid=>S().membersOf(sid).filter(m=>{const v=S().user(m.userId);return v&&v.stag===sid}).length;
const freeTag=s=>s.id===OFFICIAL;
ICH.Servers.tagPage=(s)=>{const me=S().meId(),can=S().can(s.id,me,'manageServer')||(freeTag(s)&&S().isOwner&&S().isOwner(me)),lvl=S().boostLevel(s.id),ok=freeTag(s)||lvl>=1;
  const saved=(s.tag||'')+'|'+(s.tagE||'')+'|'+(s.tagC||'');if(TS.sid!==s.id||TS.was!==saved){TS.sid=s.id;TS.was=saved;TS.t=null;TS.e=s.tagE||BADGES[0];TS.c=s.tagC||COLORS[0]}
  const cur=s.tag||'',n=cur?wearers(s.id):0,dis=!(can&&ok)?' disabled':'';
  const tv=TS.t!=null?TS.t:cur,look={t:tv||'TAG',e:TS.e,c:TS.c};
  return '<h2>Server Tag</h2><p class="muted">Give members a tag to show off next to their name: in chat, the member list and on their profile, in every server and DM. Members pick it in <b>Edit Profile → Server Tag</b>, or by clicking the tag anywhere.</p>'+
    (ok?'':'<div class="st-lock">'+icon('boost',18)+'<div><b>Unlock Server Tags at Level 1</b><small>'+ICH.BOOST_LV[0]+' Boosts needed. This server has '+(s.boosts||0)+'.</small><div class="st-bar"><i style="width:'+Math.min(100,(s.boosts||0)/ICH.BOOST_LV[0]*100)+'%"></i></div></div><button class="btn primary sm" data-act="go" data-to="shop/server">Get Boosts</button></div>')+
    '<div class="st-grid"><div class="st-left">'+
      '<label class="lbl">Choose Name</label><input class="input" id="stTag" maxlength="4" value="'+esc(tv)+'" placeholder="GOND" autocomplete="off" spellcheck="false"'+dis+'><small class="muted">2-4 letters or numbers. Shown in capitals.</small>'+
      '<label class="lbl">Choose Badge</label><div class="st-badges">'+BADGES.map(b=>'<button class="st-b'+(b===TS.e?' sel':'')+'" data-act="stBadge" data-v="'+esc(b)+'"'+dis+' aria-label="Badge '+esc(b)+'">'+emo(b)+'</button>').join('')+'</div>'+
      '<div class="st-own"><input class="input sm" id="stE" maxlength="8" value="'+(BADGES.includes(TS.e)?'':esc(TS.e))+'" placeholder="Or any emoji"'+dis+'></div>'+
      '<label class="lbl">Choose Color</label><div class="st-colors">'+COLORS.map(c=>'<button class="colordot'+(c===TS.c?' sel':'')+'" style="background:'+c+'" data-act="stColor" data-v="'+c+'"'+dis+' aria-label="Color '+c+'"></button>').join('')+
        '<label class="colordot st-custom'+(COLORS.includes(TS.c)?'':' sel')+'" style="background:'+(COLORS.includes(TS.c)?'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)':TS.c)+'" aria-label="Custom color"><input type="color" id="stC" value="'+TS.c+'"'+dis+'></label></div>'+
      (can?'<div class="st-act"><button class="btn primary" data-act="stSave"'+(ok?'':' disabled')+'>'+(cur?'Save Changes':'Save Tag')+'</button>'+(cur?'<button class="btn ghost" data-act="stClear">Remove Tag</button>':'')+'</div>':'<p class="muted sm">Only people with Manage Server can change the tag.</p>')+
    '</div><div class="st-right"><div class="lbl">Preview</div><div class="st-card" id="stPrev">'+prevHtml(look)+'</div>'+
      (cur?'<div class="st-stat">'+icon('friends',16)+' <b>'+n+'</b> member'+(n===1?' is':'s are')+' wearing ['+esc(cur)+']'+(S().me().stag===s.id?' (you too)':'')+'</div>'+(S().me().stag!==s.id&&isMem(s.id)?'<button class="btn secondary sm" data-act="tagAdopt" data-id="'+esc(s.id)+'">Adopt Tag</button>':''):'')+
    '</div></div>'};
function prevHtml(look){const me=S().me();
  return '<div class="st-pv-pro"><div class="st-pv-bn"></div>'+ui.avatar(me,56,{deco:false})+'<b>'+esc(S().displayName(me.id))+'</b><div class="muted sm">'+esc(me.username)+' '+chip(look)+'</div></div>'+
    '<div class="st-pv-msg">'+ui.avatar(me,36,{deco:false})+'<div><div><b>'+esc(S().displayName(me.id))+'</b>'+chip(look)+'<small class="muted"> Today at '+new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'</small></div><div>gg, see you in voice!</div></div></div>'}
function repaint(){const p=$('#stPrev');if(!p)return;const t=String(($('#stTag')||{}).value||'').trim().toUpperCase()||'TAG';p.innerHTML=prevHtml({t,e:TS.e,c:TS.c})}
A.stBadge=el=>{TS.e=el.dataset.v;document.querySelectorAll('.st-b').forEach(b=>b.classList.toggle('sel',b===el));const i=$('#stE');if(i)i.value='';repaint()};
A.stColor=el=>{TS.c=el.dataset.v;document.querySelectorAll('.st-colors .colordot').forEach(b=>b.classList.toggle('sel',b===el));repaint()};
document.addEventListener('input',e=>{const t=e.target;if(!t||!t.id)return;
  if(t.id==='stTag'){const v=t.value.replace(/[^A-Za-z0-9]/g,'').slice(0,4);if(v!==t.value)t.value=v;TS.t=v;repaint()}
  else if(t.id==='stE'){const v=t.value.trim();if(v){TS.e=v.slice(0,16);document.querySelectorAll('.st-b').forEach(b=>b.classList.remove('sel'))}repaint()}
  else if(t.id==='stC'&&okC(t.value)){TS.c=t.value;document.querySelectorAll('.st-colors .colordot').forEach(b=>b.classList.remove('sel'));const l=t.closest('.st-custom');if(l){l.classList.add('sel');l.style.background=t.value}repaint()}});
/* v1.21.4 one server per tag: stagOwn/<TAG> = the server that owns it (the rules check it). Changing to a NEW tag claims it
   first; a refused claim means another server has it. Keeping your tag (even one another old server shares) needs nothing. */
const claimTag=async(sid,t)=>{if(ICH.MODE!=='online')return {ok:true};
  /* site owners may write any claim, so check first that the server holding it doesn't still use it */
  try{const who=await R().getT('stagOwn/'+t,6000);if(who&&who!==sid){const ht=await R().getT(who==='ich'?'ich2/ichTag/t':'servers/'+who+'/tag',6000).catch(()=>undefined);
    if(typeof ht==='string'&&ht.toUpperCase()===t)return {ok:false,taken:true}}}catch(_){}
  try{await R().update({['stagOwn/'+t]:sid});return {ok:true}}
  catch(e){let who=null;try{who=await R().getT('stagOwn/'+t,6000)}catch(_){}return {ok:false,taken:!!who&&who!==sid}}};
const releaseTag=async(sid,t)=>{if(ICH.MODE!=='online'||!t)return;try{if((await R().getT('stagOwn/'+t,6000))===sid)await R().update({['stagOwn/'+t]:null})}catch(_){}};
/* offline (the demo): the same check against the servers this browser knows */
const takenLocally=(sid,t)=>ICH.MODE!=='online'&&(S().servers?S().servers():[]).some(x=>x.id!==sid&&String(x.tag||'').toUpperCase()===t);
A.stSave=async()=>{const sid=ICH.route.a,s=S().server(sid);if(!s)return;const t=String(($('#stTag')||{}).value||'').trim().toUpperCase();
  if(!/^[A-Z0-9]{2,4}$/.test(t))return ICH.toast('A tag is 2-4 letters or numbers.','err');if(!freeTag(s)&&S().boostLevel(sid)<1)return ICH.toast('Server tags unlock at Level 1 ('+ICH.BOOST_LV[0]+' Boosts).','err');
  const old=String(s.tag||'').toUpperCase(),changed=old!==t;
  if(changed){if(takenLocally(sid,t))return ICH.toast('['+t+'] is already another server’s tag. Each tag belongs to one server: pick another.','err');
    const c=await claimTag(sid,t);if(!c.ok)return ICH.toast(c.taken?'['+t+'] is already another server’s tag. Each tag belongs to one server: pick another.':'Couldn’t claim ['+t+']. If this keeps happening, the site owner needs to publish the latest rules.','err')}
  const r=S().updateServer(sid,{tag:t,tagE:String(TS.e||'').slice(0,16),tagC:okC(TS.c)?TS.c.toLowerCase():''});if(r&&r.ok===false)return ICH.toast(r.error,'err');
  if(changed&&old)setTimeout(()=>releaseTag(sid,old),2500);   /* your old tag is free for others now */
  ICH.toast('Server tag saved. Members can now wear ['+t+'].','ok');if(ICH.MODE==='online')setTimeout(()=>verify(sid,t),2500)};
A.stClear=async()=>{const sid=ICH.route.a;if(!(await ICH.modal.confirm({title:'Remove the server tag?',text:'Everyone wearing it will stop showing it, and another server can take it.',ok:'Remove',danger:true})))return;
  const old=String((S().server(sid)||{}).tag||'').toUpperCase();
  const r=S().updateServer(sid,{tag:'',tagE:'',tagC:''});if(r&&r.ok===false)return ICH.toast(r.error,'err');ICH.toast('Tag removed','ok');setTimeout(()=>releaseTag(sid,old),2500)};
/* 3000's page: registers the tags servers already had (the oldest server with a tag owns it; ICH's own tag wins), and hands a
   claim to another server still using that tag if its owner changed theirs. Servers sharing a tag keep it either way. */
async function registerTags(){if(ICH.MODE!=='online'||String(S().meId())!==String(ICH.SUPER_ID||'3000'))return;const g=async p=>{try{return (await R().getT(p,15000))||{}}catch(_){return null}};
  const [srv,own,ich]=await Promise.all([g('servers'),g('stagOwn'),g('ich2/ichTag')]);if(!srv||!own)return;
  const has={};const add=(t,sid,at)=>{t=String(t||'').toUpperCase();if(!/^[A-Z0-9]{2,4}$/.test(t))return;(has[t]=has[t]||[]).push({sid,at})};
  if(ich&&typeof ich.t==='string')add(ich.t,'ich',-1);
  Object.entries(srv).forEach(([sid,x])=>{if(x&&typeof x==='object'&&typeof x.tag==='string'&&x.tag)add(x.tag,sid,+x.createdAt||0)});
  const up={};Object.entries(has).forEach(([t,list])=>{const cur=own[t];if(cur&&list.some(x=>x.sid===cur))return;list.sort((a,b)=>a.at-b.at);up['stagOwn/'+t]=list[0].sid});
  if(Object.keys(up).length)try{await R().update(up)}catch(e){console.warn('[stags] register',e&&e.message)}}
setTimeout(()=>{registerTags();setInterval(registerTags,3600e3)},15000);
ICH.Stags=Object.assign(ICH.Stags||{},{registerTags,claimTag});
/* did it really reach the database? (a refused save used to look saved in your own browser only) */
async function verify(sid,t){try{const v=await R().getT(sid===OFFICIAL?'ich2/ichTag/t':'servers/'+sid+'/tag',8000);
  if(String(v||'').toUpperCase()!==t)ICH.toast('The tag didn’t reach the database. Publish the v1.20.1 rules, then press Save again.','err')}catch(_){}}

/* ---------------- keeping your own tag right ---------------- */
/* v1.21.4 deleted servers: servers/<id> is readable by everyone signed in, so any page can tell a server is gone.
   Your boosts on a deleted server come back by themselves (you're told), the tag you wore from it comes off, and nobody's
   page shows a deleted server's tag any more (it used to stay on profiles, and its popout said the server didn't exist). */
const goneMemo=new Map();   /* sid -> true (gone) / false (exists) / Promise (asking) */
function gone(sid){if(!sid||sid===OFFICIAL||ICH.MODE!=='online'||!R()||!R().getT)return false;const v=goneMemo.get(sid);if(v===true||v===false)return v;
  if(!v)goneMemo.set(sid,R().getT('servers/'+sid+'/ownerId',8000).then(o=>{const g=o==null;goneMemo.set(sid,g);if(g&&ICH.render)setTimeout(()=>ICH.render(),0);return g}).catch(()=>{goneMemo.delete(sid);return false}));
  return false}
async function goneNow(sid){gone(sid);const v=goneMemo.get(sid);return v instanceof Promise?await v:!!v}
async function heal(){if(!ICH.ready||ICH.MODE!=='online'||!R()||!S().meId||!S().meId())return;
  const slots=R().myBoosts?R().myBoosts():{},back=[];
  for(const [slot,sid] of Object.entries(slots)){if(!sid||sid===OFFICIAL||S().server(sid))continue;goneMemo.delete(sid);if(await goneNow(sid)){try{await R().unboost(slot);back.push(sid)}catch(_){}}}
  if(back.length)ICH.toast('A server you boosted was deleted, so your '+(back.length>1?back.length+' boosts are':'boost is')+' back. You can boost another server.','ok');
  const me=S().me&&S().me();if(me&&me.stag&&me.stag!==OFFICIAL&&!S().server(me.stag)){goneMemo.delete(me.stag);if(await goneNow(me.stag))S().updateMe({stag:'',stagT:'',stagE:'',stagC:''})}}
setTimeout(()=>{heal();setInterval(heal,120e3)},12000);
/* a tag from a server this page doesn't have loaded: check it still exists before showing it */
const _tag=ui.tag;ui.tag=u=>{if(u&&u.stag&&u.stag!==OFFICIAL&&!S().server(u.stag)){if(gone(u.stag))return ''}return _tag(u)};
ICH.Stags=Object.assign(ICH.Stags||{},{heal,gone:sid=>goneMemo.get(sid)===true});
let syncing=0;
setInterval(()=>{if(!ICH.ready||ICH.MODE!=='online'||Date.now()<syncing)return;const me=S().me&&S().me();if(!me||!me.stag)return;const s=S().server(me.stag);if(!known(s))return;
  if(!s.tag){syncing=Date.now()+30e3;S().updateMe({stag:'',stagT:'',stagE:'',stagC:''});return}
  if(s.tag!==me.stagT||(s.tagE||'')!==(me.stagE||'')||(s.tagC||'')!==(me.stagC||'')){syncing=Date.now()+30e3;S().updateMe({stagT:s.tag,stagE:s.tagE||'',stagC:s.tagC||''})}},8000);
const _leave=S().leaveServer;S().leaveServer=function(sid){const r=_leave.apply(S(),arguments);if(r&&r.ok!==false){const me=S().me();if(me&&me.stag===sid)S().updateMe({stag:'',stagT:'',stagE:'',stagC:''})}return r};

/* v1.20.1: Itsuki's Chat Hub's tag is [SUKI] with a blossom. 3000's page saves it online once (it then stays whatever an owner sets) */
setTimeout(function seedIch(){try{if(!ICH.ready||ICH.MODE!=='online'||!R()||!R().ready){setTimeout(seedIch,4000);return}if(String(S().meId())!=='3000')return;
  if(localStorage.getItem('ich-ichtag-suki')==='1')return;
  R().update({'ich2/ichTag':{t:'SUKI',e:'🌸',c:'#ff8fc8'}}).then(()=>{try{localStorage.setItem('ich-ichtag-suki','1')}catch(_){}}).catch(()=>{})}catch(_){}},6000);
/* ---------------- why a tag save was refused ---------------- */
ICH.STag={diagnose:async function(patch){const k=Object.keys(patch).find(x=>/\/stag$/.test(x)),sid=k?patch[k]:null,me=S().meId(),g=p=>R().getT(p,8000).catch(()=>undefined);
  if(!sid)return ICH.toast('Couldn’t save your server tag. Publish the v1.20.1 rules and try again.','err');
  if(sid===OFFICIAL){const t=await g('ich2/ichTag/t');return ICH.toast(t?'Couldn’t save your server tag. Publish the v1.20.1 rules and try again.':'Itsuki’s Chat Hub’s tag isn’t saved online yet. An owner needs to open Server Settings → Server Tag and press Save (with the v1.20.1 rules published).','err')}
  const [t,mem,srv]=await Promise.all([g('servers/'+sid+'/tag'),g('serverMembers/'+sid+'/'+me),g('servers/'+sid+'/ownerId')]);
  if(t===undefined&&mem===undefined)return ICH.toast('Couldn’t check why. Try again in a moment.','err');
  if(!t)return ICH.toast('That server’s tag isn’t saved online yet. Its owner needs to open Server Settings → Server Tag and press Save again (with the v1.20.1 rules published).','err');
  if(!mem&&String(srv)!==String(me))return ICH.toast('The database doesn’t list you as a member of that server. Leave and rejoin it, then try again.','err');
  ICH.toast('Couldn’t save your server tag. Publish the v1.20.1 rules (Firebase → Realtime Database → Rules) and try again.','err')}};
})();
