/* js/features/modview.js - v1.21.9 Report Console (site owner, account 3000), at #/modview.
 *
 * Left: every open report, grouped by what was reported (several people reporting one message = one row with a count),
 * filter by kind, search. Right: the report in full:
 *   a message  -> the message itself, drawn like in chat (pictures, GIFs, files, edits), with the messages around it, the
 *                 server and channel (or the DM and who's in it), everyone who reported it and why, and buttons: open it in
 *                 the chat (or watch the channel without joining), delete it, the author's profile, account tools, dismiss.
 *                 If it was deleted or edited after the report, what it said when it was reported is shown too.
 *   a server   -> name, owner, members and channels; Watch Server opens it read-only without joining; Delete Server.
 *   a person   -> their profile card, View Full Profile, account tools.
 * Watch a server (#/modview/srv/<server>~<channel>): its channels, members and live messages, read-only, and you never join
 * it (nobody sees you there). The database rules already let the owner read any chat, so nothing new is opened up. */
(function(){
'use strict';
const ICH=window.ICH;const S=()=>ICH.Store,A=ICH.actions,{esc}=ICH,icon=ICH.icon,ui=()=>ICH.ui,$=s=>document.querySelector(s);
const SUPER=String(ICH.SUPER_ID||'3000'),OFF='ich';
const isSuper=()=>!!S()&&!!S().meId&&String(S().meId())===SUPER;
const R=()=>ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.getQ?ICH.Remote:null;
const KIND={m:'Message',s:'Server',u:'Person'},KI={m:'chat',s:'globe',u:'friends'};
const keyOk=x=>/^[A-Za-z0-9_\-]{1,80}$/.test(String(x||''));
const ago=t=>{const s=Math.max(0,(Date.now()-t)/1000);return s<60?'just now':s<3600?Math.floor(s/60)+'m ago':s<86400?Math.floor(s/3600)+'h ago':Math.floor(s/86400)+'d ago'};
const when=t=>{if(!t)return '';const d=new Date(t),n=new Date(),same=d.toDateString()===n.toDateString();return (same?'Today at ':d.toLocaleDateString([],{month:'short',day:'numeric',year:d.getFullYear()===n.getFullYear()?undefined:'numeric'})+' ')+d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})};
const MV={sel:null,kind:'all',q:'',ctx:{},mon:null,wantMember:new Set()};
const list=()=>(ICH.Reports&&ICH.Reports.state&&ICH.Reports.state.list)||null;
function groups(){const l=list();if(!l)return null;const g=new Map();
  l.forEach(x=>{const k=x.k+':'+x.t;let o=g.get(k);if(!o){o={key:k,k:x.k,t:x.t,c:x.c,g:x.g,a:x.a,x:x.x,reports:[],at:0};g.set(k,o)}o.reports.push(x);o.at=Math.max(o.at,x.at||0);['c','g','a','x'].forEach(f=>{if(!o[f]&&x[f])o[f]=x[f]})});
  return [...g.values()].sort((a,b)=>(b.reports.length>=3)-(a.reports.length>=3)||b.at-a.at)}
ICH.ModView={count(){const g=groups();return g?g.length:0},groups};
const U=id=>{const St=S(),u=St.user(String(id));if(!u&&R()&&R().wantUser)R().wantUser(String(id));return u};
const nm=id=>S().displayName(String(id));
function personChip(id,lbl){const u=U(id);return '<button class="mv-person" data-act="mvProfile" data-id="'+esc(id)+'">'+(u?ui().avatar(u,24,{deco:false}):'<span class="mv-av0">'+icon('friends',14)+'</span>')+'<b>'+esc(u?nm(id):'#'+id)+'</b>'+(lbl?'<small>'+lbl+'</small>':'')+'</button>'}
function chatName(g){const St=S();if(!g.c)return '';if(String(g.c).startsWith('dm_')){const ids=String(g.c).slice(3).split('_');return 'DM between '+ids.map(i=>esc(U(i)?nm(i):'#'+i)).join(' and ')}
  const s=g.g&&St.server(g.g),c=St.channel&&St.channel(g.c),mc=MV.ctx[g.key]&&MV.ctx[g.key].chName;return '#'+esc(c?c.name:mc||g.c)+' in '+esc(s?s.name:g.g===OFF?'Itsuki’s Chat Hub':(MV.ctx[g.key]&&MV.ctx[g.key].srvName)||g.g||'a group chat')}
/* ---------------- a message, drawn like the chat ---------------- */
/* v1.23.2: pictures open big in the viewer (they were links to the picture's own data, which browsers refuse to open), and
   uploaded GIFs, videos, sound and files play / open here like in chat */
const msgOf=id=>{for(const k in MV.ctx){const r=(MV.ctx[k].rows||[]).find(m=>m.id===id);if(r)return r}return MV.mon&&(MV.mon.msgs||[]).find(m=>m.id===id)||null};
const isPic=a=>(a.type==='image'||a.type==='gif')&&(a.src||a.url)&&/^(https?:|data:image\/|\/)/.test(a.src||a.url);
A.mvImg=el=>{const m=msgOf(el.dataset.id),pics=((m&&m.attach)||[]).filter(isPic),i=+el.dataset.i||0,im=el.querySelector('img');if(!ICH.Viewer)return;
  const list=pics.map(a=>({src:a.src||a.url,kind:a.type,name:a.name||a.title||''}));ICH.Viewer.open(Object.assign({kind:'image',name:'',src:im&&im.src},list[i]||{},{list,index:i}))};
function attachHtml(m){const pics=(m.attach||[]).filter(isPic);return (m.attach||[]).map((a,i)=>{
  if(isPic(a))return '<button type="button" class="mv-img" data-act="mvImg" data-id="'+esc(m.id)+'" data-i="'+pics.indexOf(a)+'" aria-label="Look at this picture"><img src="'+esc(a.src||a.url)+'" alt="'+esc(a.name||a.title||'image')+'" decoding="async"></button>';
  if(a.fid&&ICH.Media)return ICH.Media.html(a,m,i);
  return '<span class="mv-file">'+icon(a.type==='video'?'video':a.type==='audio'?'speaker':'file',16)+esc(a.name||a.title||a.type||'file')+(a.fid?' <small>(stored file)</small>':'')+'</span>'}).join('')}
function msgView(m,hl){const u=U(m.authorId),md=ICH.md?ICH.md(m.text||''):esc(m.text||'');
  return '<div class="mv-msg'+(hl?' hl':'')+'" data-mid="'+esc(m.id)+'">'+(u?ui().avatar(u,40,{deco:false}):'<span class="mv-av0 big">'+icon('friends',20)+'</span>')+
    '<div class="mv-mb"><div class="mv-mh"><b class="mv-mn" data-act="mvProfile" data-id="'+esc(m.authorId)+'" role="button" tabindex="0">'+(u?ui().name(u):'#'+esc(m.authorId))+'</b><time>'+esc(when(m.at))+'</time>'+(m.edited?'<small class="muted">(edited)</small>':'')+(hl?'<span class="mv-flag">'+icon('flag',12)+' Reported</span>':'')+'</div>'+
    (m.text?'<div class="mv-mt">'+md+'</div>':'')+attachHtml(m)+'</div></div>'}
async function loadCtx(g){if(!R()||!keyOk(g.c)||!keyOk(g.t))return;const C=MV.ctx[g.key]={state:'loading'};
  try{const [b,a]=await Promise.all([R().getQ('messages/'+g.c,{before:g.t,n:9}),R().getQ('messages/'+g.c,{after:g.t,n:7})]);
    const rows=new Map();[b,a].forEach(v=>Object.entries(v&&typeof v==='object'?v:{}).forEach(([k,x])=>{if(x&&typeof x==='object'&&x.senderId!=null){const r=R().rowOf(g.c,k,x);if(r){r.edited=!!x.edited;rows.set(k,r)}}}));
    C.rows=[...rows.values()].sort((x,y)=>String(x.id).localeCompare(String(y.id)));C.found=rows.has(g.t);
    if(g.g&&g.g!==OFF&&!S().server(g.g)){try{const sv=await R().getT('servers/'+g.g+'/name',8000);if(sv)C.srvName=String(sv)}catch(_){}}
    if(g.g&&g.g!==OFF&&!(S().channel&&S().channel(g.c))){try{const cs=await R().getT('serverChannels/'+g.g,8000);Object.entries(cs||{}).forEach(([cid,x])=>{if(x&&(x.key===g.c||cid===g.c))C.chName=String(x.name||'')})}catch(_){}}
    C.state='ok'}
  catch(e){C.state='err';C.err=String(e&&(e.code||e.message)||e)}
  if(MV.sel===g.key)ICH.render()}
/* ---------------- the page ---------------- */
function row(g){const St=S(),n=g.reports.length,first=g.reports[g.reports.length-1];
  const title=g.k==='m'?(U(g.a)?nm(g.a):'#'+g.a):g.k==='s'?(St.server(g.t)?St.server(g.t).name:g.x||g.t):(U(g.t)?nm(g.t):'#'+g.t);
  const sub=g.k==='m'?(g.x||'(no text)'):g.k==='s'?'Server':'@'+((U(g.t)||{}).username||g.t);
  const av=g.k==='s'?(St.server(g.t)?ui().srvIcon(St.server(g.t),36):'<span class="mv-av0 big">'+icon('globe',18)+'</span>'):(U(g.k==='m'?g.a:g.t)?ui().avatar(U(g.k==='m'?g.a:g.t),36,{deco:false}):'<span class="mv-av0 big">'+icon('friends',18)+'</span>');
  return '<button class="mv-row'+(MV.sel===g.key?' sel':'')+'" data-act="mvSel" data-id="'+esc(g.key)+'" data-s="'+esc([title,sub,g.reports.map(r=>r.r).join(' ')].join(' ').toLowerCase())+'">'+av+
    '<span class="mv-rt"><span class="mv-r1"><span class="mv-k k-'+g.k+'">'+KIND[g.k]+'</span><b>'+esc(title)+'</b></span><span class="mv-r2">'+esc(String(sub).slice(0,90))+'</span><span class="mv-r3">'+esc(String(first.r||'').split(':')[0])+' · '+ago(g.at)+'</span></span>'+
    (n>1?'<span class="mv-n'+(n>=3?' hot':'')+'" data-tip="'+n+' people reported this">'+n+'</span>':'')+'</button>'}
function reportsBlock(g){return '<h4 class="mv-sh">Reported by '+g.reports.length+(g.reports.length===1?' person':' people')+'</h4><div class="mv-reps">'+g.reports.map(r=>'<div class="mv-rep">'+personChip(r.by)+'<span class="mv-why">'+esc(r.r||'')+'</span><time>'+ago(r.at||0)+'</time></div>').join('')+'</div>'}
function detail(g){const St=S();if(!g)return '<div class="mv-empty">'+icon('flag',40)+'<b>Pick a report</b><p>Everything people report shows up on the left. Pick one to see it in full.</p></div>';
  const btn=(act,lbl,cls,ic,extra)=>'<button class="btn '+(cls||'secondary')+' sm" data-act="'+act+'" data-id="'+esc(g.key)+'"'+(extra||'')+'>'+(ic?icon(ic,14)+' ':'')+lbl+'</button>';
  let h='<div class="mv-dh"><span class="mv-k k-'+g.k+' big">'+icon(KI[g.k],14)+' '+KIND[g.k]+' report</span><span class="muted sm">first reported '+ago(Math.min(...g.reports.map(r=>r.at||Date.now())))+'</span></div>';
  if(g.k==='m'){const C=MV.ctx[g.key];if(!C)setTimeout(()=>loadCtx(g),0);const dm=String(g.c||'').startsWith('dm_');
    h+='<div class="mv-where">'+icon(dm?'chat':'globe',16)+' '+chatName(g)+'</div>';
    h+='<div class="mv-chat" data-id="'+esc(g.key)+'">'+(!C||C.state==='loading'?'<div class="mv-load"><span class="spin"></span> Loading the messages around it…</div>':
      C.state==='err'?'<div class="mv-note err">'+icon('alert',16)+' Couldn’t load this chat ('+esc(C.err||'refused')+'). '+(dm?'A DM can only be read while a report from someone in it is open.':'')+'</div>':
      (C.rows.length?C.rows.map(m=>msgView(m,m.id===g.t)).join(''):'')+(!C.found?'<div class="mv-note">'+icon('trash',16)+' This message has been deleted since it was reported. Here’s what it said:</div>'+msgView({id:g.t,authorId:g.a,text:g.x||'',at:g.at,attach:[]},true):''))+'</div>';
    if(C&&C.found&&g.x){const cur=(C.rows.find(m=>m.id===g.t)||{}).text||'';const plain=ICH.Mentions&&ICH.Mentions.plain?ICH.Mentions.plain(cur):cur;if(plain&&g.x&&!String(g.x).startsWith(plain.slice(0,60)))h+='<div class="mv-note">'+icon('edit',16)+' Edited since it was reported. When reported it said: <q>'+esc(g.x)+'</q></div>'}
    h+='<div class="mv-acts">'+(g.g?btn('mvOpen',S().server(g.g)&&S().member&&S().member(g.g,S().meId())?'Open in chat':'Watch channel','primary','eye'):'')+btn('mvProfileT','Author’s profile','secondary','friends')+btn('mvAcct','Account tools','secondary','shield')+
      btn('mvDelMsg','Delete message','danger','trash')+(g.g&&g.g!==OFF?btn('mvDelSrv','Delete server','danger','trash'):'')+btn('mvDismiss','Dismiss','ghost','check')+'</div>'}
  if(g.k==='s'){const s=St.server(g.t);const info=MV.ctx[g.key];if(!info)setTimeout(()=>srvInfo(g),0);
    h+='<div class="mv-srv">'+(s?ui().srvIcon(s,64):'<span class="mv-av0 huge">'+icon('globe',28)+'</span>')+'<div><h3>'+esc(s?s.name:g.x||g.t)+'</h3><small class="muted">'+esc(g.t)+'</small>'+
      (info&&info.state==='ok'?'<div class="mv-stats"><span>'+info.members+' members</span><span>'+info.channels+' channels</span>'+(info.created?'<span>made '+esc(new Date(info.created).toLocaleDateString())+'</span>':'')+'</div>':'')+
      (g.a?'<div class="mv-owner">Owner '+personChip(g.a)+'</div>':'')+'</div></div>';
    h+='<div class="mv-acts">'+btn('mvWatch','Watch server','primary','eye')+(g.a?btn('mvAcctOwner','Owner’s account tools','secondary','shield'):'')+(g.t!==OFF?btn('mvDelSrv','Delete server','danger','trash'):'')+btn('mvDismiss','Dismiss','ghost','check')+'</div>'}
  if(g.k==='u'){const u=U(g.t);h+='<div class="mv-pcard">'+(u&&ICH.Profile&&ICH.Profile.card?ICH.Profile.card(u,{noActions:true,noActivity:true,side:true,cls:'pc-side'}):'<p class="muted">Loading their profile…</p>')+'</div>';
    h+='<div class="mv-acts">'+btn('mvProfileU','View full profile','primary','friends')+btn('mvAcctU','Account tools','secondary','shield')+btn('mvDismiss','Dismiss','ghost','check')+'</div>'}
  return h+reportsBlock(g)}
async function srvInfo(g){if(!R())return;const C=MV.ctx[g.key]={state:'loading'};
  try{const [m,c,s]=await Promise.all([R().getT('serverMembers/'+g.t,10000).catch(()=>null),R().getT('serverChannels/'+g.t,10000).catch(()=>null),R().getT('servers/'+g.t,10000).catch(()=>null)]);
    C.members=Object.keys(m||{}).length;C.channels=Object.keys(c||{}).length;C.created=s&&+s.createdAt||0;if(s&&!S().server(g.t)&&R().peekServer)R().peekServer(g.t);C.state='ok'}catch(e){C.state='err'}
  if(MV.sel===g.key)ICH.render()}
/* ---------------- watching a server without joining ---------------- */
function stopMon(){if(MV.mon&&MV.mon.stop){try{MV.mon.stop()}catch(_){}}if(MV.mon)MV.mon.stop=null}
async function startMon(sid,key,focus){if(!R()||!keyOk(sid))return;if(MV.mon&&MV.mon.sid===sid&&MV.mon.key===key&&MV.mon.stop)return;
  const prev=MV.mon&&MV.mon.sid===sid?MV.mon:null;stopMon();
  const M=MV.mon={sid,key:key||null,focus:focus||null,srv:prev&&prev.srv,chans:prev&&prev.chans,cats:prev&&prev.cats,members:prev&&prev.members,msgs:null,state:'loading'};ICH.render();
  try{if(!M.srv){const [s,c,k,m]=await Promise.all([R().getT('servers/'+sid,10000),R().getT('serverChannels/'+sid,10000).catch(()=>null),R().getT('serverCats/'+sid,10000).catch(()=>null),R().getT('serverMembers/'+sid,10000).catch(()=>null)]);
      M.srv=s||{name:sid};M.cats=k||{};M.members=Object.keys(m||{});M.members.slice(0,80).forEach(u=>R().wantUser&&R().wantUser(String(u)));
      M.chans=Object.entries(c||{}).filter(([,x])=>x&&typeof x==='object').map(([cid,x])=>({cid,key:String(x.key||cid),name:String(x.name||cid),type:String(x.type||'text'),pos:+x.pos||0,cat:x.cat?String(x.cat):''})).sort((a,b)=>a.pos-b.pos)}
    if(!M.key){const t=M.chans.find(c=>c.type!=='voice');M.key=t?t.key:null}
    if(MV.mon!==M)return;
    if(M.key&&keyOk(M.key)){M.stop=R().watchPath('messages/'+M.key,(v,err)=>{if(MV.mon!==M)return;if(err){M.state='err';M.err=String(err&&(err.code||err.message)||err);ICH.render();return}
        M.msgs=Object.entries(v&&typeof v==='object'?v:{}).filter(([,x])=>x&&typeof x==='object'&&x.senderId!=null).map(([k,x])=>{const r=R().rowOf(M.key,k,x);if(r)r.edited=!!x.edited;return r}).filter(Boolean).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
        M.state='ok';if(ICH.route.page==='modview')ICH.render()},{last:80})}else M.state='ok'}
  catch(e){M.state='err';M.err=String(e&&(e.code||e.message)||e)}ICH.render()}
function monitor(sid,key){const M=MV.mon;if(!M||M.sid!==sid||(key&&M.key!==key)){setTimeout(()=>startMon(sid,key,MV.focus),0);return '<div class="mv-load pad"><span class="spin"></span> Opening the server…</div>'}
  const St=S(),cats={};(M.chans||[]).forEach(c=>{const k=c.cat||'';(cats[k]=cats[k]||[]).push(c)});
  const catName=k=>k&&M.cats&&M.cats[k]?String(M.cats[k].name||k):k==='voice'?'Voice Channels':k==='text'?'Text Channels':k?k:'Channels';
  const cur=(M.chans||[]).find(c=>c.key===M.key);
  const left='<div class="mv-mside"><div class="mv-msrv">'+(St.server(sid)?ui().srvIcon(St.server(sid),32):icon('globe',20))+'<b>'+esc(M.srv&&M.srv.name||sid)+'</b></div>'+
    Object.keys(cats).map(k=>'<div class="mv-mcat">'+esc(catName(k))+'</div>'+cats[k].map(c=>c.type==='voice'?'<div class="mv-mch voice">'+icon('speaker',16)+esc(c.name)+'</div>':'<button class="mv-mch'+(c.key===M.key?' sel':'')+'" data-act="mvMonCh" data-id="'+esc(c.key)+'">'+icon(c.type==='announce'?'mega':'hash',16)+esc(c.name)+'</button>').join('')).join('')+'</div>';
  const msgs=M.state==='err'?'<div class="mv-note err">'+icon('alert',16)+' Couldn’t read this channel ('+esc(M.err||'refused')+').</div>':!M.msgs?'<div class="mv-load"><span class="spin"></span> Loading…</div>':
    M.msgs.length?M.msgs.map(m=>msgView(m,m.id===M.focus)).join(''):'<p class="muted pad">No messages here yet.</p>';
  const mem='<div class="mv-mmem"><div class="mv-mcat">Members — '+(M.members||[]).length+'</div>'+(M.members||[]).slice(0,120).map(id=>personChip(id,String(M.srv&&M.srv.ownerId)===String(id)?'Owner':'')).join('')+'</div>';
  return '<div class="mv-mon">'+left+'<div class="mv-mmain"><div class="mv-mbar">'+icon('eye',16)+' <b>Watching'+(cur?' #'+esc(cur.name):'')+'</b><span class="muted sm">Read-only. You haven’t joined '+esc(M.srv&&M.srv.name||'this server')+' and nobody there can see you.</span>'+
    (sid!==OFF?'<button class="btn danger sm" data-act="mvDelSrvId" data-id="'+esc(sid)+'">'+icon('trash',14)+' Delete server</button>':'')+'</div><div class="mv-mlist" id="mvMlist" data-keep="mvm">'+msgs+'</div></div>'+mem+'</div>'}
/* v1.23.2: redraws only touch what changed. The console used to be thrown away and rebuilt every time anyone came online or a
   profile loaded, every few seconds, which jumped the messages back to the top and reloaded the pictures. */
let last=null;const MAIN=R0=>last=draw(R0);
function mounted(page){page.__ph=null;page.__h=last;page.__mv=1;const tb=$('#topbar');if(tb){tb.__ph=null;tb.__h=null}const i=$('#mvQ');if(i&&i.value!==MV.q)i.value=MV.q}
function soft(R0){const page=$('#page');if(!page||page.dataset.page!=='modview'||!page.__mv||!page.querySelector(':scope>.mv,:scope>.mv-mon')||!isSuper())return false;
  const html=draw(R0),kind=h=>/^<div class="(mv|mv-mon)"/.exec(h);const a=kind(html),b=kind(last||'');if(!a||!b||a[1]!==b[1])return false;
  if(html!==last){const ml=$('#mvMlist'),pin=ml&&ml.scrollHeight-ml.scrollTop-ml.clientHeight<60;last=html;ICH.patchHTML(page,html);if(pin&&ml.isConnected)ml.scrollTop=ml.scrollHeight;if(ICH.Media)try{ICH.Media.hydrate(page)}catch(_){}}
  ICH.patchHTML($('#topbar'),ICH.pages.modview.top(R0));return true}
ICH.pages.modview={watch:['users','servers','settings'],soft,main:R0=>MAIN(R0),mount(R0,page){mounted(page)},
  title:()=>'Report Console',docTitle:()=>'Report Console',
  top(R0){const g=groups(),n=g?g.length:0,mon=R0.a==='srv';
    return '<div class="tb-left">'+icon('flag',22)+'<h1>Report Console</h1><span class="dotsep"></span><nav class="tabs"><button class="tab'+(mon?'':' active')+'" data-act="go" data-to="modview">Reports'+(n?'<span class="nbadge inline">'+n+'</span>':'')+'</button>'+
      (mon||MV.mon?'<button class="tab'+(mon?' active':'')+'" data-act="go" data-to="modview/srv/'+esc((MV.mon&&(MV.mon.sid+(MV.mon.key?'~'+MV.mon.key:'')))||R0.b||'')+'">'+icon('eye',14)+' Watching '+esc((MV.mon&&MV.mon.srv&&MV.mon.srv.name)||'server')+'</button>':'')+'<button class="tab" data-act="mvWatchAsk">'+icon('search',14)+' Watch a server…</button></nav></div>'},
};
function draw(R0){if(!isSuper())return ICH.ui.empty('lock','Owner only','Only the owner of Itsuki’s Chat Hub can open the report console.');
    if(R0.a==='srv'&&R0.b){const [sid,key]=String(R0.b).split('~');return monitor(sid,key||null)}
    stopMon();const g=groups();
    if(!g)return '<div class="mv-load pad"><span class="spin"></span> Loading reports…</div>';
    const sel=g.find(x=>x.key===MV.sel)||null;
    const shown=g.filter(x=>MV.kind==='all'||x.k===MV.kind);
    const chips=[['all','All',g.length],['m','Messages',g.filter(x=>x.k==='m').length],['s','Servers',g.filter(x=>x.k==='s').length],['u','People',g.filter(x=>x.k==='u').length]];
    return '<div class="mv"><div class="mv-left"><div class="mv-search">'+icon('search',14)+'<input class="input sm" id="mvQ" placeholder="Search reports" autocomplete="off" data-noemo></div>'+
      '<div class="mv-chips">'+chips.map(([k,l,n])=>'<button class="mv-chip'+(MV.kind===k?' on':'')+'" data-act="mvKind" data-id="'+k+'">'+l+(n?' <span>'+n+'</span>':'')+'</button>').join('')+'</div>'+
      '<div class="mv-list" id="mvList" data-keep="mvl">'+(shown.length?shown.map(row).join(''):'<p class="muted pad">'+(g.length?'Nothing here.':'No reports right now. 🎉')+'</p>')+'</div></div>'+
      '<div class="mv-right" data-keep="mvr" data-id="'+esc(sel?sel.key:'none')+'">'+detail(sel)+'</div></div>'}
/* search filters in place (no redraw while typing) */
document.addEventListener('input',e=>{if(e.target&&e.target.id==='mvQ'){MV.q=e.target.value;const q=MV.q.trim().toLowerCase();document.querySelectorAll('#mvList .mv-row').forEach(r=>{r.hidden=!!q&&!(r.dataset.s||'').includes(q)})}});
/* after drawing: keep the search filter, scroll the reported message into view once */
let lastFocus='';
new MutationObserver(()=>{if(!ICH.route||ICH.route.page!=='modview')return;const q=MV.q.trim().toLowerCase();if(q)document.querySelectorAll('#mvList .mv-row').forEach(r=>{r.hidden=!(r.dataset.s||'').includes(q)});
  const hl=document.querySelector('.mv-chat .mv-msg.hl,.mv-mlist .mv-msg.hl');const k=(MV.sel||'')+'|'+(MV.mon&&MV.mon.focus||'');if(hl&&k!==lastFocus){lastFocus=k;hl.scrollIntoView({block:'center'});const bx=hl.closest('.mv-chat,.mv-mlist');/* pictures above it loading push it away: bring it back, until you scroll yourself */
    if(bx){let mine=false;const stop=()=>{mine=true};['wheel','touchmove','pointerdown'].forEach(ev=>bx.addEventListener(ev,stop,{passive:true,once:true}));const fix=e=>{if(e.target.tagName==='IMG'&&!mine&&hl.isConnected)hl.scrollIntoView({block:'center'})};bx.addEventListener('load',fix,true);setTimeout(()=>bx.removeEventListener('load',fix,true),6000)}}
  else if(!hl){const l=document.getElementById('mvMlist'),M=MV.mon;if(l&&M&&M.msgs&&M.scrolled!==M.key){M.scrolled=M.key;l.scrollTop=l.scrollHeight}}}).observe(document.documentElement,{childList:true,subtree:true});
/* ---------------- actions ---------------- */
const G=id=>(groups()||[]).find(x=>x.key===id);
A.mvSel=el=>{MV.sel=el.dataset.id;ICH.render()};
A.mvKind=el=>{MV.kind=el.dataset.id;ICH.render()};
A.mvProfile=el=>{const id=String(el.dataset.id);if(!S().user(id)){R()&&R().wantUser&&R().wantUser(id);ICH.toast('Loading their profile…');setTimeout(()=>{if(S().user(id))ICH.Profile.openFull(id)},1200);return}ICH.Profile.openFull(id)};
A.mvProfileT=el=>{const g=G(el.dataset.id);if(g)A.mvProfile({dataset:{id:g.a}})};
A.mvProfileU=el=>{const g=G(el.dataset.id);if(g)A.mvProfile({dataset:{id:g.t}})};
A.mvAcct=el=>{const g=G(el.dataset.id);if(g&&ICH.ownerLookup)ICH.ownerLookup(String(g.a))};
A.mvAcctU=el=>{const g=G(el.dataset.id);if(g&&ICH.ownerLookup)ICH.ownerLookup(String(g.t))};
A.mvAcctOwner=el=>{const g=G(el.dataset.id);if(g&&g.a&&ICH.ownerLookup)ICH.ownerLookup(String(g.a))};
A.mvOpen=el=>{const g=G(el.dataset.id);if(!g||!g.g)return;const St=S();
  if(St.server(g.g)&&St.member&&St.member(g.g,St.meId())){ICH.go('server/'+g.g+'/'+g.c);setTimeout(()=>{ICH.Chat&&ICH.Chat.jump&&ICH.Chat.jump(g.c,g.t)},900);return}
  MV.focus=g.t;stopMon();MV.mon=null;ICH.go('modview/srv/'+g.g+'~'+g.c)};
A.mvWatch=el=>{const g=G(el.dataset.id);if(!g)return;MV.focus=null;stopMon();MV.mon=null;ICH.go('modview/srv/'+g.t)};
A.mvMonCh=el=>{const M=MV.mon;if(!M)return;MV.focus=null;ICH.go('modview/srv/'+M.sid+'~'+el.dataset.id)};
A.mvWatchAsk=async()=>{const v=await ICH.modal.prompt({title:'Watch a server',label:'Server id (from Owner Tools → Servers or a report). You watch it read-only, without joining.',ok:'Watch',max:80}).catch(()=>null);
  const sid=String(v||'').trim();if(!sid)return;if(!keyOk(sid))return ICH.toast('That isn’t a server id.','err');MV.focus=null;stopMon();MV.mon=null;ICH.go('modview/srv/'+sid)};
async function dismissGroup(g){const up={};g.reports.forEach(r=>{up['reports/'+r.id]=null});await R().update(up)}
A.mvDismiss=async el=>{const g=G(el.dataset.id);if(!g)return;try{await dismissGroup(g);MV.sel=null;ICH.toast(g.reports.length>1?'Dismissed '+g.reports.length+' reports':'Dismissed','ok')}catch(e){ICH.toast('Couldn’t dismiss: '+(e&&(e.code||e.message)||'refused'),'err')}};
A.mvDelMsg=async el=>{const g=G(el.dataset.id);if(!g||!keyOk(g.c)||!keyOk(g.t))return;
  if(!(await ICH.modal.confirm({title:'Delete Message',text:'Delete this message by '+nm(g.a)+' for everyone? Its reports are dismissed too.',ok:'Delete',danger:true})))return;
  try{await R().update({['messages/'+g.c+'/'+g.t]:null});await dismissGroup(g);MV.sel=null;ICH.toast('Message deleted','ok')}catch(e){ICH.toast('Couldn’t delete it: '+(e&&(e.code||e.message)||'refused'),'err')}};
A.mvDelSrv=async el=>{const g=G(el.dataset.id);if(!g)return;const sid=g.k==='s'?g.t:g.g;if(ICH.Reports&&ICH.Reports.deleteServer&&await ICH.Reports.deleteServer(sid)){try{await dismissGroup(g)}catch(_){}MV.sel=null;ICH.render()}};
A.mvDelSrvId=async el=>{const sid=el.dataset.id;if(ICH.Reports&&ICH.Reports.deleteServer&&await ICH.Reports.deleteServer(sid)){stopMon();MV.mon=null;ICH.go('modview')}};
window.addEventListener('hashchange',()=>{if(!/^#\/modview\/srv\//.test(location.hash)){stopMon();if(MV.mon)MV.mon=null}});
})();
