/* js/features/shell.js - app chrome: title bar, server rail, sidebar (home / server), user panel */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui;
const voice=ICH.voice={mute:false,deaf:false,channel:null,cam:false,share:false,joinedAt:0};
const HOME_PAGES=['friends','dm','nitro','shop','quests','plans','christmas','requests'];
const isHome=()=>HOME_PAGES.includes(ICH.route.page);
function buildSkeleton(){
  $('#app').innerHTML=
  '<div id="titlebar"><div class="tb-nav"><button class="tbb mob-only" data-act="drawer" aria-label="Menu">'+icon('menu',18)+'</button><button class="tbb" data-act="back" aria-label="Back">'+icon('arrowl',16)+'</button><button class="tbb" data-act="fwd" aria-label="Forward">'+icon('arrowr',16)+'</button></div><div id="titlebarTitle" class="tb-title"></div><div class="tb-right"><button class="tbb" id="inboxBtn" data-act="inbox" data-tip="Inbox" data-tip-side="bottom" aria-label="Inbox">'+icon('inbox',18)+'<i class="dotbadge" id="inboxDot" hidden></i></button><button class="tbb" data-act="help" data-tip="Help" data-tip-side="bottom" aria-label="Help">'+icon('help',18)+'</button></div></div>'+
  '<div id="layout"><nav id="rail" aria-label="Servers"></nav><aside id="sidebar"><div id="sbBody" data-keep="sb"></div></aside><div id="userArea"></div>'+
  '<div id="drawerBack" data-act="drawer"></div><section id="main"><header id="topbar"></header><div id="content"><div id="page" class="page"></div><aside id="aside" hidden></aside></div></section></div><div id="youbar"></div>';
}
/* ---------- rail ---------- */
const HOME_SVG='<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-5.2l-4.3 3.6A1 1 0 0 1 8 20.8V18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm3 8.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm4 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm4 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/></svg>';
Object.defineProperty(ICH,'APP_ICON',{get:()=>'<span class="appic">'+HOME_SVG.replace(/width="\d+" height="\d+"/,'width="16" height="16"')+'</span>'});
function railHtml(){
  const R=ICH.route,srv=(()=>{try{return (S().serversOf()||[]).filter(s=>s&&s.id)}catch(e){console.error('[ich] rail servers',e);return []}})();
  const dmU=(()=>{try{return S().dms().filter(d=>d&&d.id&&!S().notifMuted(d.id)).map(d=>({d,n:S().unreadCount(d.id)})).filter(x=>x.n>0).sort((a,b)=>(b.d.lastAt||0)-(a.d.lastAt||0)).slice(0,6)}catch(e){console.error('[ich] rail DMs',e);return []}})();
  let h='<div class="rail-scroll">';
  h+='<div class="rail-item'+(isHome()?' active':'')+'"><span class="pill"></span><button class="rbtn home" data-act="go" data-to="'+homeTarget(R)+'" data-tip="Direct Messages" data-tip-side="right" aria-label="Direct Messages">'+HOME_SVG+'</button></div>';
  /* unread DMs sit under the home button as avatars, like Discord */
  dmU.forEach(({d,n})=>{try{const o=d.type==='dm'?S().user(S().dmOther(d)):null,nm=o?S().displayName(o.id):S().dmTitle(d);
    h+='<div class="rail-item dmu unread" data-ctx="dm:'+d.id+'"><span class="pill"></span><button class="rbtn dmu-b" data-act="go" data-to="dm/'+d.id+'" data-tip="'+esc(nm)+'" data-tip-side="right" aria-label="'+esc(nm)+', '+n+' unread">'+(o?ui.avatar(o,40,{deco:false}):'<span class="gicon">'+icon('friends',20)+'</span>')+'</button><span class="nbadge">'+ui.cnt(n)+'</span></div>'}catch(e){console.error('[ich] rail DM',e)}});
  /* the star is FAVORITES (favorited DMs + channels), not Quests */
  let fu=0;try{fu=S().favoritesUnread()}catch(e){console.error('[ich] rail favorites',e)}
  h+='<div class="rail-item rfav'+(R.page==='favorites'?' active':'')+(fu&&R.page!=='favorites'?' unread':'')+'"><span class="pill"></span><button class="rbtn favbtn" data-act="go" data-to="favorites" data-tip="Favorites" data-tip-side="right" aria-label="Favorites">'+icon('starf',22)+'</button>'+(fu?'<span class="nbadge" id="favBadge">'+ui.cnt(fu)+'</span>':'')+'</div>';
  h+='<div class="rail-sep"></div>';
  srv.forEach(s=>{try{
    const {un,men}=S().serverUnread(s.id)||{},mut=S().notifMuted(s.id);
    const act=R.page==='server'&&R.a===s.id;
    h+='<div class="rail-item srv'+(act?' active':'')+(un&&!act?' unread':'')+(mut?' muted':'')+'" data-sid="'+s.id+'" data-ctx="server:'+s.id+'"><span class="pill"></span><button class="rbtn" data-act="openServer" data-id="'+s.id+'" data-tip="'+esc(s.name)+'" data-tip-side="right" aria-label="'+esc(s.name)+'">'+ui.srvIcon(s,40)+'</button>'+(men?'<span class="nbadge">'+ui.cnt(men)+'</span>':'')+'</div>';
  }catch(e){console.error('[ich] rail server',s&&s.id,e)}});
  h+='<div class="rail-item"><button class="rbtn add" data-act="createServer" data-tip="Add a Server" data-tip-side="right" aria-label="Add a Server">'+icon('railadd',22)+'</button></div>';
  h+='<div class="rail-item'+(R.page==='discover'?' active':'')+'"><span class="pill"></span><button class="rbtn add disc" data-act="go" data-to="discover" data-tip="Discover" data-tip-side="right" aria-label="Discover">'+icon('raildisc',22)+'</button></div>';
  return h+'</div>';
}
/* one DM row (shared by Home and Favorites) */
function aiRow(act){const a=ICH.DmExtras.ai();
  return '<div class="dmrow ai-dm has-sub'+(act?' active':'')+(a.top&&!act?' fresh':'')+'" data-act="go" data-to="ai" role="button" tabindex="0">'+ICH.DmExtras.avatar(32)+
    '<span class="dmtext"><span class="dmname">Surge <span class="botTag">AI</span></span><span class="dmsub">'+esc(a.sub)+'</span></span></div>'}
function friendRow(u){return '<div class="dmrow new-friend" data-act="dmFriend" data-id="'+esc(u.id)+'" role="button" tabindex="0">'+ui.avatar(u,32,{status:true,lite:true})+
    '<span class="dmtext"><span class="dmname">'+ui.name(u)+'</span><span class="dmsub">New friend · say hi!</span></span></div>'}
function dmRow(d,act,o2){
  const o=d.type==='dm'?S().user(S().dmOther(d)):null,dmut=S().notifMuted(d.id),un=dmut?0:S().unreadCount(d.id),men=dmut?0:S().mentionCount(d.id);
  const sub=d.type==='group'?d.members.length+' Members':(o&&o.activity&&S().presence(o)!=='offline'?ui.sub(o):(o&&o.customStatus&&S().presence(o)!=='offline'?esc(o.customStatus):''));
  const np=o&&o.nameplate&&o.nameplate!=='none'?' np np-'+o.nameplate:'';
  return '<div class="dmrow'+(act?' active':'')+(un?' unread':'')+(dmut?' muted':'')+(sub?' has-sub':'')+np+'" data-act="openDm" data-id="'+d.id+'"'+(o2&&o2.fav?' data-fav="1"':'')+' data-ctx="dm:'+d.id+'" role="button" tabindex="0">'+(np?ui.nameplateBg(o.nameplate):'')+
    (d.type==='group'?'<span class="av" style="--s:32px"><span class="gicon" style="background:'+ui.groupColor(d.id)+'">'+icon('friends',18)+'</span></span>':ui.avatar(o,32,{status:true,lite:true}))+
    '<span class="dmtext"><span class="dmname">'+(o?ui.name(o):esc(S().dmTitle(d)))+(o?ui.tagChip(o):'')+'</span>'+(sub?'<span class="dmsub">'+sub+'</span>':'')+'</span>'+
    (men?'<span class="nbadge inline">'+ui.cnt(men)+'</span>':'')+(d.pinned&&!(o2&&o2.fav)?'<span class="pinmark" data-tip="Pinned">'+icon('pin',16)+'</span>':'')+'<button class="xbtn" data-act="closeDm" data-id="'+d.id+'" data-tip="Close DM" aria-label="Close DM">'+icon('x',16)+'</button></div>';
}
/* ---------- discover sidebar (like Discord's) ---------- */
function discSidebar(){return '<div class="disc-head"><h2>Discover</h2></div><div class="sb-nav"><button class="navrow active">'+icon('compass',20)+'<span class="nv-l">Servers</span></button><button class="navrow" data-act="go" data-to="quests/all">'+icon('quest',20)+'<span class="nv-l">Quests</span></button></div>'}
/* ---------- home sidebar ---------- */
function homeSidebar(){
  const R=ICH.route,pend=(()=>{try{return (S().incoming()||[]).length}catch(e){console.error('[ich] sidebar requests',e);return 0}})(),pg=R.page;
  let h='<div class="sb-search"><button class="find" data-act="search">Find or start a conversation</button></div>';
  h+='<div class="sb-nav">';
  const nav=(id,ic,label,to,extra)=>'<button class="navrow'+(pg===id?' active':'')+'" data-act="go" data-to="'+to+'">'+icon(ic,20)+'<span class="nv-l">'+label+'</span>'+(extra||'')+'</button>';
  h+=nav('friends','friends','Friends','friends/'+(S().pref('friendsTab','online')),pend?'<span class="nbadge inline">'+ui.cnt(pend)+'</span>':'')+nav('nitro','nitro','Nitro Home','nitro','<span class="chip offer">'+icon('offer',11)+'OFFER</span>')+nav('shop','shop','Shop','shop/featured')+
    /* v1.14.6: Message Requests, like Discord's: shown while there are any (or while you're on the page) */
    (()=>{let n=0;try{n=S().msgRequests?(S().msgRequests()||[]).length:0}catch(e){console.error('[ich] sidebar msg requests',e)}return n||pg==='requests'?nav('requests','inbox','Message Requests','requests',n?'<span class="nbadge inline">'+ui.cnt(n)+'</span>':''):''})()+
    /* v1.21.9: the site owner's Report Console, with how many things are reported */
    (()=>{if(String(S().meId())!==String(ICH.SUPER_ID||'3000')||!ICH.pages.modview)return '';const n=ICH.ModView?ICH.ModView.count():0;return nav('modview','flag','Reports','modview',n?'<span class="nbadge inline">'+ui.cnt(n)+'</span>':'')})()+nav('quests','quest','Quests','quests/all')+
    /* v1.11: the Christmas event sits right under Quests. v1.12: LIVE while Winterfest runs, a red dot when there's
       something to claim, hidden 2 weeks after it ends */
    (()=>{let n;try{n=ICH.Xmas&&ICH.Xmas.nav?ICH.Xmas.nav():{chip:'SOON'}}catch(e){console.error('[ich] sidebar xmas',e);n=null}if(!n)return '';
      return '<button class="navrow xmas-nav'+(pg==='christmas'?' active':'')+'" data-act="go" data-to="christmas"><span class="xmas-ic">'+(ICH.TREE_SVG||icon('gift',20))+'</span><span class="nv-l">Christmas</span><span class="chip xmas-soon'+(n.live?' live':'')+'">'+n.chip+'</span>'+(n.dot?'<i class="xm-navdot" aria-label="Rewards to claim"></i>':'')+'</button>'})();
  h+='</div><div class="sb-sep"></div><div class="sb-head"><span>Direct Messages</span><button class="ibtn sm" data-act="newDm" data-tip="Create DM" aria-label="Create DM">'+icon('plus',16)+'</button></div><div class="dm-list">';
  /* v1.20.3: Surge (the AI) is a DM: at the very top until you DM someone or message Surge, then in order like any DM;
     friends you add jump to the top too (a row appears for them even before you've messaged) */
  /* v1.20.6: the DM list crashed ("Cannot read properties of undefined (reading 'type')") for anyone with two or more
     newly added friends they hadn't messaged yet: the second friend's check looked at the first friend's row, which has
     no DM. Every step here now copes with odd data, and one bad DM / friend / Surge entry is skipped, not the whole list. */
  const me=S().meId(),rows=[],safeT=(f,d)=>{try{const v=f();return v==null?d:v}catch(e){console.error('[ich] DM list',e);return d}};
  const dms=safeT(()=>S().dms(),[]).filter(d=>d&&d.id),bump=safeT(()=>ICH.DmExtras?ICH.DmExtras.bumps():{},{}),dmWith=new Set();
  dms.forEach(d=>{const o=d.type==='dm'?safeT(()=>S().dmOther(d),null):null;if(o!=null)dmWith.add(String(o));rows.push({d,at:Math.max(+d.lastAt||0,o!=null&&+bump[o]||0),pin:!!d.pinned})});
  Object.entries(bump||{}).forEach(([uid,at])=>{if(dmWith.has(String(uid)))return;const u=safeT(()=>S().user(uid),null);if(u&&u.id!=null&&safeT(()=>S().isFriend&&S().isFriend(me,uid),false)){dmWith.add(String(uid));rows.push({friend:u,at:+at||0,pin:false})}});
  const ai=safeT(()=>ICH.DmExtras&&ICH.pages.ai?ICH.DmExtras.ai():null,null);if(ai)rows.push({ai:true,at:ai.top?Infinity:(+ai.at||0),pin:!!ai.top});
  rows.sort((a,b)=>(b.ai&&b.pin?1:0)-(a.ai&&a.pin?1:0)||((b.pin?1:0)-(a.pin?1:0))||((b.at||0)-(a.at||0)));
  rows.forEach(r=>{try{h+=r.ai?aiRow(pg==='ai'):r.friend?friendRow(r.friend):dmRow(r.d,pg==='dm'&&R.a===r.d.id)}catch(e){console.error('[ich] DM row',e)}});
  if(!rows.length)h+='<div class="muted pad">No conversations yet. Find a friend and say hi.</div>';
  return h+'</div>';
}
/* ---------- favorites sidebar (the rail star) ---------- */
function favSidebar(){
  const R=ICH.route,favs=S().favorites()||[],sel=R.a;
  let h='<div class="srv-head fav-head"><span class="sh-name">'+icon('starf',18)+' Favorites</span><button class="ibtn sm" data-act="favAdd" data-tip="Add Favorite" aria-label="Add a favorite">'+icon('plus',18)+'</button></div><div class="ch-list fav-list">';
  const dms=favs.filter(f=>f&&f.kind==='dm').map(f=>ICH.IDB.get('dms',f.id)).filter(d=>d&&d.id).map(d=>Object.assign({},d));
  dms.forEach(d=>{try{h+=dmRow(d,sel===d.id,{fav:true})}catch(e){console.error('[ich] favorite DM',e)}});
  const chans=favs.filter(f=>f&&f.kind==='channel').map(f=>S().channel(f.id)).filter(Boolean),bySrv={};
  chans.forEach(c=>{(bySrv[c.serverId]=bySrv[c.serverId]||[]).push(c)});
  Object.entries(bySrv).forEach(([sid,list])=>{const sv=S().server(sid);if(!sv)return;
    h+='<div class="cat fav-srv">'+ui.srvIcon(sv,16)+'<span>'+esc(sv.name)+'</span></div>';
    list.forEach(c=>{const un=S().unreadCount(c.id),ic=c.type==='voice'?'speaker':c.type==='announce'?'mega':'hash';
      h+='<div class="chrow'+(sel===c.id?' active':'')+(un&&c.type!=='voice'?' unread':'')+'" data-act="openFav" data-id="'+c.id+'" data-ctx="channel:'+c.id+'" role="button" tabindex="0">'+icon(ic,20)+'<span class="chname">'+esc(c.name)+'</span></div>'})});
  if(!favs.length)h+='<div class="fav-empty">'+icon('star',40)+'<b>No favorites yet</b><p>Right-click a DM or a channel and choose <b>Add to Favorites</b>. They’ll show up here, grouped by server.</p></div>';
  return h+'</div>';
}
/* ---------- server sidebar ---------- */
function serverSidebar(){
  const R=ICH.route,sid=R.a,s=S().server(sid),me=S().meId();
  if(!s)return '';
  const member=S().isMember(sid,me)&&!S().isBanned(sid,me);
  const acc=/^#[0-9a-fA-F]{6}$/.test(s.acc||'')?s.acc:'';/* v1.21: the server's accent colour */
  let h='<div class="srv-head'+(s.banner?' has-bn':'')+(acc?' has-acc':'')+'"'+(s.banner||acc?' style="'+(s.banner?'--sbn:url('+esc(s.banner)+');':'')+(acc?'--sacc:'+acc:'')+'"':'')+'><button class="sh-btn" data-act="serverMenu" data-id="'+sid+'"><span class="sh-name'+(S().boostLevel(sid)>1?' srv-l'+S().boostLevel(sid):'')+'">'+esc(s.name)+'</span>'+(ui.srvBoost?ui.srvBoost(S().boostLevel(sid)):'')+(ui.srvMilestone?ui.srvMilestone(sid):'')+icon('down',18)+'</button>'+(member&&S().can(sid,me,'createInvite')?'<button class="ibtn sm sh-inv" data-act="invite" data-id="'+sid+'" data-tip="Invite People" aria-label="Invite People">'+icon('userplus',18)+'</button>':'')+'</div>';
  if(!member)return h;
  const navs=[['boosts','boost','Server Boosts']];
    const bN=+s.boosts||0,bL=Math.max(0,Math.min(3,+S().boostLevel(sid)||0)),bGoal=ICH.BOOST_LV[Math.min(2,bL)],bPct=Math.min(100,Math.round(bN/bGoal*100));
  h+='<button class="boostgoal'+(R.b==='@boosts'?' active':'')+'" data-act="go" data-to="server/'+sid+'/@boosts" aria-label="Boost Goal: '+bN+' of '+bGoal+' Boosts"><span class="bg-top"><b>'+(bL>=3?'Level 3':'Boost Goal')+'</b><span>'+bN+'/'+bGoal+' Boosts'+icon('right',14)+'</span></span><span class="bg-bar"><i style="width:'+bPct+'%"></i></span></button>';
  /* (the old Server Boosts row is now the Boost Goal bar above) */
  h+='<div class="sb-sep srv"></div><div class="ch-list">';
  const collapsed=S().pref('collapsed',{})||{},hidden=S().hiddenChannels(),hideM=!!(S().pref('hideMuted',{})||{})[sid],chs=(S().channels(sid)||[]).filter(c=>c&&c.id&&!(hidden||[]).includes(c.id)&&!(hideM&&c.type!=='category'&&S().notifMuted(c.id)&&R.b!==c.id));
  const chRow=c=>{try{
    const cm=S().notifMuted(c.id),un=cm?0:S().unreadCount(c.id),men=S().notifLevel(c.id,sid)==='nothing'?0:S().mentionCount(c.id),act=R.b===c.id,ic=c.type==='voice'?'speaker':c.type==='announce'?'mega':'hash';
    const occ=c.type!=='voice'?[]:ICH.voiceOcc?ICH.voiceOcc(c.id):voice.channel===c.id?[me].concat(ICH.simVoice&&ICH.simVoice(c.id)||[]):[];
    let row='<div class="chrow'+(act?' active':'')+(un&&c.type!=='voice'?' unread':'')+(cm?' muted':'')+'" data-act="openChannel" data-id="'+c.id+'" data-ctx="channel:'+c.id+'" role="button" tabindex="0">'+icon(ic,20)+'<span class="chname">'+esc(c.name)+'</span>'+(men?'<span class="nbadge inline">'+ui.cnt(men)+'</span>':'')+
      '<span class="ch-acts">'+(S().can(sid,me,'createInvite')?'<button class="ibtn sm hov" data-act="invite" data-id="'+sid+'" data-tip="Create Invite" aria-label="Create invite">'+icon('userplus',16)+'</button>':'')+
      (S().can(sid,me,'manageChannels')?'<button class="ibtn sm hov" data-act="editChannel" data-id="'+c.id+'" data-tip="Edit Channel" aria-label="Edit channel">'+icon('settings',16)+'</button>':'')+'</span>'+
      (c.type==='voice'&&c.limit?'<span class="vpill" data-tip="'+occ.length+' of '+c.limit+' connected"><b>'+String(occ.length).padStart(2,'0')+'</b><i>'+String(c.limit).padStart(2,'0')+'</i></span>':'')+'</div>';
    if(c.type==='voice'&&occ.length){row+='<div class="vlist">'+occ.map(u=>{const U=S().user(u),vm=ICH.Voice&&ICH.Voice.memberOf?ICH.Voice.memberOf(u):null,sm=ICH.Voice&&ICH.Voice.smod?ICH.Voice.smod(u,c.id):{},mu=(u===me?(voice.mute||voice.deaf):!!(vm&&vm.muted))||sm.m||sm.d,de=(u===me?voice.deaf:!!(vm&&vm.deaf))||sm.d,tip=sm.d?'Server Deafened':sm.m?'Server Muted':'';
      /* v1.22.4: right-click for Server Mute / Server Deafen / Disconnect (the member menu) */
      return '<div class="vmem" data-vu="'+esc(u)+'"'+(ICH.MODE==='online'?' data-ctx="member:'+esc(c.serverId)+':'+esc(u)+'"':'')+'>'+ui.avatar(U,24,{deco:false})+'<span>'+esc(S().displayName(u))+'</span>'+(de||mu?'<i'+(tip?' class="srv" data-tip="'+tip+'"':'')+'>'+icon(de?'deaf':'micoff',12)+'</i>':'')+'</div>'}).join('')+'</div>'}
    return row;
  }catch(e){console.error('[ich] channel row',c&&c.id,e);return ''}};
  chs.filter(c=>!c.parent&&c.type!=='category').forEach(c=>h+=chRow(c));
  chs.filter(c=>c.type==='category').forEach(cat=>{
    const col=collapsed[cat.id];
    h+='<div class="cat'+(col?' collapsed':'')+'" data-act="toggleCat" data-id="'+cat.id+'" data-ctx="channel:'+cat.id+'" role="button" aria-expanded="'+(!col)+'"><span>'+esc(cat.name)+'</span>'+icon('down',12,'cat-chev')+(S().can(sid,me,'manageChannels')?'<button class="ibtn sm" data-act="newChannel" data-id="'+sid+'" data-parent="'+cat.id+'" data-tip="Create Channel" aria-label="Create channel">'+icon('plus',16)+'</button>':'')+'</div>';
    chs.filter(c=>c.parent===cat.id).forEach(c=>{if(!col||R.b===c.id)h+=chRow(c)});
  });
  return h+'</div>';
}
/* the Direct Messages button opens the DM you were last in (or the newest one); clicking it again while in a DM shows Friends */
const lastDmKey=()=>'ich:lastDm:'+(S().meId()||'');
window.addEventListener('hashchange',()=>{const m=/^#\/dm\/([^/?]+)/.exec(location.hash);if(m)try{localStorage.setItem(lastDmKey(),decodeURIComponent(m[1]))}catch(_){}});
function homeTarget(R){if(R.page==='dm')return 'friends/online';let k=null;try{k=localStorage.getItem(lastDmKey())}catch(_){}
  const dms=S().dms();if(k&&dms.some(d=>d.id===k))return 'dm/'+k;const n=dms.slice().sort((a,b)=>(b.lastAt||0)-(a.lastAt||0))[0];return n&&n.lastAt?'dm/'+n.id:'friends/online'}
function userArea(){
  const me=S().me();if(!me)return '';
  let h='';
  if(me.activity&&me.activity.type==='playing'&&S().presence(me)!=='offline')h+='<div class="act-card"><span class="act-ic" style="background:'+ui.gameColor(me.activity.name)+'">'+esc(me.activity.name[0])+'</span><div class="act-t"><b>'+esc(me.activity.name)+'</b><small><kbd>ALT</kbd><kbd>C</kbd> to clip</small></div>'+
    '<button class="ibtn sm" data-act="actNA" data-what="Inviting friends to your game" data-tip="Invite to Activity" aria-label="Invite to activity">'+icon('userplus',18)+'</button><button class="ibtn sm" data-act="actNA" data-what="Clips" data-tip="Clips" aria-label="Clips">'+icon('clip',18)+'</button><button class="ibtn sm" data-act="actNA" data-what="Streaming your game" data-tip="Stream '+esc(me.activity.name)+'" aria-label="Go Live">'+icon('screen',18)+'</button></div>';
  if(ICH.Voice&&ICH.Voice.panelHtml)h+=ICH.Voice.panelHtml();else if(voice.channel){const c=S().channel(voice.channel);h+='<div class="vc-card"><div class="vc-top"><span class="vc-ok">'+icon('speaker',16)+' Voice Connected'+(ICH.MODE==='online'?'':' <em>(simulated)</em>')+'</span><button class="ibtn sm" data-act="leaveVoice" data-tip="Disconnect" aria-label="Disconnect">'+icon('phone',16)+'</button></div><small>'+esc(c?c.name:'')+'</small></div>'}
  const line=me.activity&&!(me.activity.type==='listening'&&me.customStatus)&&S().presence(me)!=='offline'?'<span class="up-act">'+icon(me.activity.type==='listening'?'music':'gamepad',13)+esc(me.activity.name)+' •</span>':esc(me.customStatus||me.username);
  const np=me.nameplate&&me.nameplate!=='none';
  if(ICH.MyMusic)h+=ICH.MyMusic.bar();/* v1.24.0 */
  h+='<div class="userpanel'+(np?' np np-'+me.nameplate:'')+'">'+(np?ui.nameplateBg(me.nameplate):'')+'<button class="up-id" data-act="accountPop" aria-label="Open account menu">'+ui.avatar(me,32,{status:true,lite:true})+'<span class="up-t"><b>'+ui.name(me)+'</b><small>'+line+'</small></span></button>'+
   '<span class="up-grp"><button class="ibtn'+(voice.mute?' off':'')+'" data-act="toggleMute" data-tip="'+(voice.mute?'Unmute':'Mute')+'" aria-label="Mute">'+icon(voice.mute?'micoff':'mic',20)+'</button><button class="ibtn chev" data-act="devMenu" data-k="input" data-tip="Input Options" aria-label="Input options">'+icon('down',12)+'</button></span>'+
   '<span class="up-grp"><button class="ibtn'+(voice.deaf?' off':'')+'" data-act="toggleDeaf" data-tip="'+(voice.deaf?'Undeafen':'Deafen')+'" aria-label="Deafen">'+icon(voice.deaf?'deaf':'headphones',20)+'</button><button class="ibtn chev" data-act="devMenu" data-k="output" data-tip="Output Options" aria-label="Output options">'+icon('down',12)+'</button></span>'+
   '<button class="ibtn" data-act="settings" data-tip="User Settings" aria-label="User Settings">'+icon('settings',20)+'</button></div>';
  return h;
}
function renderYouBar(){
  const yb=$('#youbar'),me=S().me();if(!yb||!me)return;
  /* v1.20: Discord mobile's bottom tabs: Home (servers + messages), Notifications, You */
  const R=ICH.route||{},home=R.page!=='settings'&&R.page!=='notifs',men=(()=>{try{let n=0;S().serversOf().forEach(s=>{n+=S().serverUnread(s.id).men});return n}catch(_){return 0}})()+((S().incoming&&S().incoming().length)||0);
  const tab=(act,ic,label,on,badge,extra)=>'<button class="yb-tab'+(on?' on':'')+'" data-act="'+act+'"'+(extra||'')+' aria-label="'+label+'">'+ic+'<span>'+label+'</span>'+(badge?'<i class="nbadge yb-badge">'+(badge>99?'99+':badge)+'</i>':'')+'</button>';
  const h=tab('mobHome',icon('chat',24),'Home',home,0)+tab('mobNotifs',icon('bell',24),'Notifications',R.page==='notifs',men)+tab('mobYou','<span class="yb-av">'+ui.avatar(me,26,{status:true,deco:false})+'</span>','You',R.page==='settings',0);
  if(yb.__h!==h){yb.innerHTML=h;yb.__h=h}
}
const Shell=ICH.Shell={
  build(){buildSkeleton()},
  renderChrome(ch){
    if(!$('#sbBody'))return;
    const all=!ch||ch.has('*');
    /* v1.10: only touch the DOM when the html really changed (every message used to rebuild the rail + sidebar) */
    const put=(el,h)=>{if(!el||el.__h===h)return false;const k=el.scrollTop;if(ICH.patchHTML)ICH.patchHTML(el,h);else el.innerHTML=h;el.__h=h;if(el.scrollTop!==k)el.scrollTop=k;return true};
    /* v1.11.1: each part is drawn on its own, so one broken row can never blank the whole app again; the error is shown */
    const safe=(what,fn)=>{try{return fn()}catch(e){return ICH.renderError(what,e)}};
    if(!ICH.railDragging)put($('#rail'),safe('server list',railHtml));
    const sb=$('#sbBody'),pg=ICH.route.page;
    put(sb,safe('sidebar',()=>pg==='server'?serverSidebar():pg==='favorites'?favSidebar():pg==='discover'?discSidebar():homeSidebar()));
    if(pg==='discover'||pg==='server')ICH.Store.pref('lastHome');
    if(put($('#userArea'),safe('user panel',userArea)))$('#layout').style.setProperty('--ua-h',$('#userArea').offsetHeight+'px');try{renderYouBar()}catch(e){console.error(e)}
    const un=S().unreadNotifs(),dot=$('#inboxDot');if(dot)dot.hidden=!un;
    $('#sidebar').classList.toggle('server-mode',pg==='server'||pg==='favorites');
  },
  closeDrawer(){$('#layout').classList.remove('drawer-open')},
};
const A=ICH.actions;
A.drawer=()=>$('#layout').classList.toggle('drawer-open');
/* v1.20 Discord-style mobile: bottom tabs, swipe right for servers + channels, swipe left for the member list */
const isMob=()=>matchMedia('(max-width:900px)').matches;
A.mobHome=()=>{const l=$('#layout');if(!l)return;l.classList.remove('members-open');l.classList.add('drawer-open');document.body.classList.add('mob-home')};
A.mobNotifs=()=>{$('#layout')&&$('#layout').classList.remove('drawer-open');ICH.actions.inbox&&ICH.actions.inbox($('#inboxBtn')||document.body)};
A.mobYou=()=>{$('#layout')&&$('#layout').classList.remove('drawer-open');const me=S().me();if(!me)return;
  ICH.modal.open({cls:'mob-sheet you-sheet',raw:true,html:'<div class="ys">'+(ICH.Profile&&ICH.Profile.card?ICH.Profile.card(me,{noActions:true,noBubble:false}):'')+'<div class="ys-btns"><button class="btn secondary" data-close data-act="editProfile">'+icon('edit',16)+' Edit Profile</button><button class="btn secondary" data-close data-act="editStatus">'+icon('moon',16)+' Set Status</button><button class="btn secondary" data-close data-act="go" data-to="settings/account">'+icon('settings',16)+' Settings</button><button class="btn secondary" data-close data-act="go" data-to="friends/online">'+icon('friends',16)+' Friends</button></div></div>'})};
(function(){let x0=0,y0=0,t0=0,on=false,lock=null;
  const skip=t=>t.closest&&t.closest('input,textarea,select,[contenteditable="true"],.xm-track,[data-hscroll],.emoji-picker,.picker,.modal,.menu,.cur-pres,.ot-online,.rowscroll,.v-grid');
  document.addEventListener('touchstart',e=>{if(!isMob()||e.touches.length!==1||skip(e.target)){on=false;return}const t=e.touches[0];x0=t.clientX;y0=t.clientY;t0=Date.now();on=true;lock=null},{passive:true});
  document.addEventListener('touchmove',e=>{if(!on)return;const t=e.touches[0],dx=t.clientX-x0,dy=t.clientY-y0;if(lock===null&&(Math.abs(dx)>12||Math.abs(dy)>12))lock=Math.abs(dx)>Math.abs(dy)*1.4?'x':'y'},{passive:true});
  document.addEventListener('touchend',e=>{if(!on||lock!=='x')return;on=false;const t=e.changedTouches[0],dx=t.clientX-x0,fast=Date.now()-t0<450,l=$('#layout');if(!l)return;
    if(Math.abs(dx)<(fast?45:90))return;const open=l.classList.contains('drawer-open'),mem=l.classList.contains('members-open');
    if(dx>0){if(mem)l.classList.remove('members-open');else if(!open)l.classList.add('drawer-open')}
    else{if(open){l.classList.remove('drawer-open');document.body.classList.remove('mob-home')}else if(ICH.route&&ICH.route.page==='server'&&document.querySelector('#aside .members'))l.classList.add('members-open')}},{passive:true});
  /* opening a channel / DM from the drawer goes straight to the chat, like Discord */
  window.addEventListener('hashchange',()=>{document.body.classList.remove('mob-home')})})();
A.search=()=>ICH.Search.open();
A.settings=el=>ICH.go(el&&el.dataset.sec?'settings/'+el.dataset.sec:(innerWidth<=900?'settings':'settings/account'));
A.openServer=el=>{const sid=el.dataset.id,last=S().pref('lastCh',{})[sid],c=(last&&S().channel(last))||S().firstChannel(sid);ICH.go('server/'+sid+(c?'/'+c.id:''))};
A.dmFriend=el=>{const r=S().openDm(el.dataset.id);if(r&&r.ok)ICH.go('dm/'+r.dm.id);else ICH.toast((r&&r.error)||'Couldn’t open the DM','err')};
A.openDm=(el,e)=>{if(e.target.closest('[data-act="closeDm"]'))return;ICH.go((el.dataset.fav?'favorites/':'dm/')+el.dataset.id)};
A.openFav=el=>ICH.go('favorites/'+el.dataset.id);
A.actNA=el=>ICH.toast((el.dataset.what||'That')+' isn\u2019t available in the preview.');
A.devMenu=el=>ICH.menu.openFor(el,[{header:el.dataset.k==='input'?'Input Device':'Output Device'},{label:ICH.MODE==='online'?'Default':'Default (simulated)',checked:true,onClick:()=>{}},{sep:1},{label:'Voice Settings',icon:'settings',onClick:()=>ICH.go('settings/voice')}],{up:true});
A.favAdd=el=>{const items=[{header:'Add to Favorites'}];S().dms().slice(0,8).filter(d=>!S().isFavorite(d.id)).forEach(d=>items.push({label:S().dmTitle(d),icon:'chat',onClick:()=>S().toggleFavorite('dm',d.id)}));if(items.length===1)items.push({label:'Right-click any DM or channel to add it',disabled:true});ICH.menu.openFor(el,items,{align:'right'})};
A.closeDm=(el,e)=>{e.stopPropagation();if(el.closest('[data-fav]')){S().toggleFavorite('dm',el.dataset.id);return}S().hideDm(el.dataset.id);if(ICH.route.page==='dm'&&ICH.route.a===el.dataset.id)ICH.go('friends/'+S().pref('friendsTab','online'))};
A.openChannel=(el,e)=>{if(e.target.closest('.ibtn'))return;const c=S().channel(el.dataset.id);if(!c)return;
  if(c.type==='voice'){ICH.Voice.join(c.id);return}
  const m=Object.assign({},S().pref('lastCh',{}),{[c.serverId]:c.id});S().setPref('lastCh',m);ICH.go('server/'+c.serverId+'/'+c.id)};
A.toggleCat=(el,e)=>{if(e.target.closest('.ibtn'))return;const c=Object.assign({},S().pref('collapsed',{}));c[el.dataset.id]=!c[el.dataset.id];S().setPref('collapsed',c)};
A.toggleMute=()=>{voice.mute=!voice.mute;ICH.refresh(['*'])};
A.toggleDeaf=()=>{voice.deaf=!voice.deaf;if(voice.deaf)voice.mute=true;ICH.refresh(['*'])};
A.endActivity=()=>{S().updateMe({activity:null})};
A.inbox=el=>{const n=S().notifications();
  ICH.popout.open('<div class="inbox"><div class="inbox-h"><b>Inbox</b><button class="btn sm ghost" data-act="readAll">Mark all read</button></div>'+(n.length?n.map(x=>'<div class="inb'+(x.read?'':' unread')+'">'+icon(x.kind==='quest'?'quest':x.kind==='friend'?'friends':'info',18)+'<div><span>'+esc(x.text)+'</span><small>'+ICH.ago(x.at)+' ago</small></div></div>').join(''):ui.empty('inbox','All caught up','Nothing new right now.'))+'</div>',el,{place:'left',cls:'inboxpop'})};
A.readAll=()=>{S().markNotifsRead();ICH.popout.close();ICH.toast('Inbox cleared','ok')};
A.help=()=>ICH.modal.open({title:'Keyboard shortcuts',cls:'sm',html:'<ul class="kbd-list"><li><kbd>Ctrl</kbd>+<kbd>K</kbd> Quick switcher</li><li><kbd>Alt</kbd>+<kbd>\u2190</kbd>/<kbd>\u2192</kbd> Back / forward</li><li><kbd>Enter</kbd> Send message</li><li><kbd>Shift</kbd>+<kbd>Enter</kbd> New line</li><li><kbd>\u2191</kbd> in an empty composer: edit your last message</li><li><kbd>Esc</kbd> Close menus and dialogs</li></ul><p class="muted">Voice, video and payments in this preview are simulated.</p>',footer:'<button class="btn primary" data-close>Got it</button>'});
A.newDm=el=>ICH.Social.newDmPicker(el);
/* ---- context menus: servers, DMs, channels ---- */
ICH.ctx.dm=(id,e)=>{const d=ICH.IDB.get('dms',id);if(!d)return;const o=d.type==='dm'?S().dmOther(d):null,pinned=S().pref('pinnedDms',[]).includes(id);
  ICH.menu.open([{label:'Mark As Read',icon:'check',onClick:()=>S().markRead(id)},{sep:1},o&&{label:'Profile',icon:'user',onClick:()=>ICH.Profile.openFull(o)},{label:pinned?'Unpin DM':'Pin DM',icon:'pin',onClick:()=>S().togglePinDm(id)},{label:S().isFavorite(id)?'Remove from Favorites':'Add to Favorites',icon:'star',onClick:()=>{const r=S().toggleFavorite('dm',id);ICH.toast(r.on?'Added to Favorites':'Removed from Favorites','ok')}},{label:'Close DM',icon:'x',onClick:()=>{S().hideDm(id);if(ICH.route.a===id)ICH.go('friends/online')}},
   o&&{sep:1},o&&(S().iBlocked(o)||!S().isOwner(o))&&{label:S().iBlocked(o)?'Unblock':'Block',icon:'ban',danger:!S().iBlocked(o),onClick:()=>{S().iBlocked(o)?S().unblock(o):S().block(o);ICH.toast(S().iBlocked(o)?'User blocked':'User unblocked')}},{sep:1},{label:'Copy Channel ID',icon:'id',onClick:()=>ICH.copy(id).then(()=>ICH.toast('Copied ID','ok'))}],e.clientX,e.clientY)};
ICH.ctx.server=(id,e)=>{const s=S().server(id),me=S().meId();if(!s)return;
  ICH.menu.open([{label:'Mark As Read',icon:'check',onClick:()=>S().channels(id).forEach(c=>S().markRead(c.id))},{sep:1},{label:'Invite to Server',icon:'userplus',disabled:!S().can(id,me,'createInvite'),onClick:()=>ICH.Servers.inviteModal(id)},
    {label:'Server Settings',icon:'settings',disabled:!S().can(id,me,'manageServer')&&!S().can(id,me,'manageRoles'),onClick:()=>ICH.go('serversettings/'+id+'/overview')},{label:'Move Up',icon:'up',onClick:()=>S().moveServer(id,-1)},{label:'Move Down',icon:'down',onClick:()=>S().moveServer(id,1)},{sep:1},
    {label:'Leave Server',icon:'logout',danger:true,disabled:s.ownerId===me,onClick:async()=>{if(await ICH.modal.confirm({title:'Leave '+s.name+'?',text:'You won\u2019t be able to rejoin unless you get a new invite.',ok:'Leave Server',danger:true})){const r=S().leaveServer(id);if(r.ok){ICH.toast('You left '+s.name);if(ICH.route.a===id)ICH.go('friends/online')}else ICH.toast(r.error,'err')}}},
    {label:'Copy Server ID',icon:'id',onClick:()=>ICH.copy(id)}],e.clientX,e.clientY)};
ICH.ctx.channel=(id,e)=>{const c=S().channel(id),me=S().meId();if(!c)return;const sid=c.serverId,mg=S().can(sid,me,'manageChannels');
  ICH.menu.open([c.type!=='category'&&{label:'Mark As Read',icon:'check',onClick:()=>S().markRead(id)},c.type!=='category'&&{label:S().isFavorite(id)?'Remove from Favorites':'Add to Favorites',icon:'star',onClick:()=>{const r=S().toggleFavorite('channel',id);ICH.toast(r.on?'Added to Favorites':'Removed from Favorites','ok')}},c.type!=='category'&&{label:'Mute Channel',icon:'belloff',sub:[{label:'For 1 hour',onClick:()=>ICH.toast('Muted for 1 hour (local preference)')},{label:'Until I turn it back on',onClick:()=>ICH.toast('Muted (local preference)')}]},{sep:1},
   {label:'Edit Channel',icon:'settings',disabled:!mg,onClick:()=>ICH.Servers.editChannel(id)},{label:'Move Up',icon:'up',disabled:!mg,onClick:()=>S().moveChannel(id,-1)},{label:'Move Down',icon:'down',disabled:!mg,onClick:()=>S().moveChannel(id,1)},
   {label:'Delete Channel',icon:'trash',danger:true,disabled:!mg,onClick:async()=>{if(await ICH.modal.confirm({title:'Delete #'+c.name+'?',text:'This cannot be undone.',ok:'Delete',danger:true})){const r=S().deleteChannel(id);if(!r.ok)ICH.toast(r.error,'err');else if(ICH.route.b===id)ICH.go('server/'+sid)}}},{sep:1},{label:'Copy Channel ID',icon:'id',onClick:()=>ICH.copy(id)}],e.clientX,e.clientY)};
/* ---- server rail drag & drop ordering ----
   v1.20.3: the browser's own drag-and-drop broke whenever the rail redrew mid-drag (someone came online, a new message) and
   doesn't work with touch at all. Now: press and move (mouse) or press and hold (touch), the server lifts and follows you,
   a line shows where it will land, the rail doesn't redraw underneath you, and Esc cancels. */
(function(){let D=null;
  const items=()=>[...document.querySelectorAll('#rail .rail-item.srv')];
  function start(e,it){const r=it.getBoundingClientRect(),g=it.cloneNode(true);g.classList.add('rail-ghost');g.style.cssText='left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px';
    g.querySelectorAll('[data-act],[data-ctx]').forEach(x=>{x.removeAttribute('data-act');x.removeAttribute('data-ctx')});document.body.appendChild(g);
    const line=document.createElement('div');line.className='rail-dropline';document.body.appendChild(line);
    it.classList.add('rail-lifted');ICH.railDragging=true;document.body.classList.add('rail-dragging');D.on=true;D.g=g;D.line=line;D.dy=e.clientY-r.top;D.dx=e.clientX-r.left;move(e);try{navigator.vibrate&&D.touch&&navigator.vibrate(12)}catch(_){}}
  function slot(y){const l=items().filter(x=>x!==D.it);let i=l.length;for(let k=0;k<l.length;k++){const r=l[k].getBoundingClientRect();if(y<r.top+r.height/2){i=k;break}}return {i,l}}
  function move(e){if(!D||!D.on)return;D.g.style.transform='translate('+(e.clientX-D.dx-parseFloat(D.g.style.left))+'px,'+(e.clientY-D.dy-parseFloat(D.g.style.top))+'px) scale(1.06)';
    const {i,l}=slot(e.clientY),rail=document.getElementById('rail'),rr=rail.getBoundingClientRect();D.at=i;
    const ref=l[i]||l[l.length-1];if(!ref){D.line.style.display='none';return}const r=ref.getBoundingClientRect(),y=l[i]?r.top-4:r.bottom+4;
    D.line.style.cssText='display:block;left:'+(rr.left+12)+'px;width:'+(rr.width-24)+'px;top:'+(y-2)+'px';
    /* near the top / bottom edge: scroll the rail */
    if(e.clientY<rr.top+40)rail.scrollTop-=8;else if(e.clientY>rr.bottom-40)rail.scrollTop+=8}
  function end(save){if(!D)return;const d=D;D=null;clearTimeout(d.hold);if(!d.on)return;
    d.g.remove();d.line.remove();d.it.classList.remove('rail-lifted');document.body.classList.remove('rail-dragging');ICH.railDragging=false;
    if(save&&d.at!=null){const order=items().map(x=>x.dataset.sid),from=order.indexOf(d.sid);if(from>=0){order.splice(from,1);order.splice(Math.min(d.at,order.length),0,d.sid);
      const was=S().serversOf().map(s=>s.id);if(order.join()!==was.join())S().setPref('serverOrder',order)}}
    /* a drag isn't a click (only the click that ends this drag) */const eat=ev=>{ev.stopPropagation();ev.preventDefault()};document.addEventListener('click',eat,true);setTimeout(()=>document.removeEventListener('click',eat,true),60);setTimeout(()=>ICH.refresh&&ICH.refresh(['servers']),0)}
  document.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;const it=e.target.closest&&e.target.closest('#rail .rail-item.srv');if(!it)return;
    D={it,sid:it.dataset.sid,x:e.clientX,y:e.clientY,on:false,touch:e.pointerType!=='mouse',id:e.pointerId};
    if(D.touch)D.hold=setTimeout(()=>{if(D&&!D.on){start({clientX:D.x,clientY:D.y},it)}},380)});
  document.addEventListener('pointermove',e=>{if(!D||e.pointerId!==D.id)return;
    /* v1.23.2: the button was let go outside the window: finish there instead of sticking to the mouse */if(!D.touch&&e.buttons===0){end(D.on);return}
    /* the rail redrew between pressing and moving: carry on with the new copy of the same server */if(!D.on&&!D.it.isConnected){const n=items().find(x=>x.dataset.sid===D.sid);if(!n){D=null;return}D.it=n}
    if(D.on){e.preventDefault();move(e);return}
    const far=Math.hypot(e.clientX-D.x,e.clientY-D.y);if(D.touch){if(far>10){clearTimeout(D.hold);D=null}return}if(far>6)start(e,D.it)},{passive:false});
  document.addEventListener('touchmove',e=>{if(D&&D.on)e.preventDefault()},{passive:false});
  document.addEventListener('pointerup',e=>{if(D&&e.pointerId===D.id)end(true)});
  document.addEventListener('pointercancel',()=>end(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&D&&D.on){D.at=null;end(false)}});
  document.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('#rail .rail-item.srv'))e.preventDefault()});
  window.addEventListener('blur',()=>end(false));
  /* the context menu on touch is a long press too: a lifted server shouldn't also open it */
  document.addEventListener('contextmenu',e=>{if(ICH.railDragging)e.preventDefault()},true);
})();
})();
/* mobile You Bar: tap = profile/account menu, long-press avatar = Settings */
(function(){const ICH=window.ICH;let t=null,fired=false;
  document.addEventListener('pointerdown',e=>{const b=e.target.closest('.yb-av');if(!b)return;fired=false;t=setTimeout(()=>{fired=true;ICH.go('settings/account')},550)});
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>document.addEventListener(ev,()=>{clearTimeout(t)}));
  ICH.actions.youAv=el=>{if(fired){fired=false;return}ICH.actions.accountPop(el)};
})();
