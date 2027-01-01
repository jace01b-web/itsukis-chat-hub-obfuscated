/* js/features/chat.js - DM pages + server text-channel pages: messages, composer, reactions, replies,
 * edit/delete/pin, attachments, emoji/GIF/sticker picker, in-channel search, simulated replies (demo). */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
const Chat=ICH.Chat={};
const st={ch:null,unreadFrom:0,replyTo:null,replyMention:true,editing:null,pending:[],limit:150,typing:null,highlight:null,shownHidden:new Set()};
const EMOJI='\uD83D\uDE00 \uD83D\uDE02 \uD83E\uDD23 \uD83D\uDE0A \uD83D\uDE0D \uD83E\uDD29 \uD83D\uDE0E \uD83E\uDD14 \uD83D\uDE2E \uD83D\uDE22 \uD83D\uDE2D \uD83D\uDE21 \uD83E\uDD7A \uD83D\uDE34 \uD83E\uDD73 \uD83D\uDE08 \uD83D\uDC4D \uD83D\uDC4E \uD83D\uDC4F \uD83D\uDE4C \uD83D\uDE4F \uD83D\uDCAA \uD83D\uDD25 \u2728 \u2764\uFE0F \uD83D\uDC94 \uD83D\uDC9C \uD83D\uDC80 \uD83D\uDC7B \uD83C\uDF89 \uD83C\uDF55 \u2615 \uD83C\uDF7F \uD83C\uDFAE \uD83C\uDFB5 \uD83D\uDCBB \uD83D\uDC31 \uD83D\uDC36 \uD83E\uDD8A \uD83C\uDF38 \uD83C\uDF19 \u2B50 \u26A1 \uD83D\uDCAF \u2705 \u274C \uD83D\uDC40 \uD83E\uDD1D'.split(' ');
const QUICK=['\uD83D\uDC4D','\u2764\uFE0F','\uD83D\uDE02','\uD83D\uDD25','\uD83D\uDE2E','\uD83D\uDE22'];
const GIFS=[['pog',280],['wave',200],['dance',320],['facepalm',20],['gg',140],['no way',350],['yes!',100],['sleepy',240]];
const STICKERS=[['hello',{a:'#7c3aed',b:'#ec4899',g:'star'}],['love',{a:'#be123c',b:'#fb7185',g:'paw'}],['gg',{a:'#065f46',b:'#34d399',g:'bolt'}],['rip',{a:'#1f2937',b:'#6b7280',g:'skull'}],['boo',{a:'#4c1d95',b:'#a78bfa',g:'ghost'}],['moon',{a:'#0f172a',b:'#38bdf8',g:'moon'}]];
const REPLIES={u_dexter:['lol','fair enough','brb clipping something','ok that\u2019s actually funny','send it'],u_marlowe:['hehe \u2728','ooh yes','give me a sec, sketching','that\u2019s so cute','agreed!!'],u_nigel:['nice','mixing now','got it','sounds good'],u_paws:['mrrp','meow','mrrrp?','\uD83D\uDC31'],u_stalk:['ok','hm','true'],default:['haha yeah','ok!','sure thing','makes sense','oh nice','brb']};
const isDM=()=>ICH.route.page==='dm';
function ctxInfo(R){const id=(R.page==='dm'||R.page==='favorites')?R.a:R.b;return {id,dm:ICH.IDB.get('dms',id),ch:S().channel(id)}}
/* ---------- message rendering ---------- */
/* v1.11: a message's pictures sit together in one Discord-style grid; sensitive ones are blurred until clicked */
function imagesHtml(m,imgs){const n=imgs.length,S2=ICH.Safety;
  const cell=(a,i)=>{const src=a.src,st=S2?S2.state(m,i,src):'ok';
    return '<div class="att img gcell'+(st==='ok'?'':' sens sens-'+st)+'" data-act="'+(st==='ok'?'lightbox':'unblur')+'" data-src="'+esc(src)+'" data-mid="'+esc(m.id)+'" data-i="'+i+'"><img src="'+esc(src)+'" alt="'+esc(a.name||'image')+'" loading="lazy" decoding="async">'+
      (st==='ok'?'':'<span class="sens-cover"><span class="sens-pill">'+icon(st==='pending'?'eye':'eyeoff',16)+(st==='pending'?'Checking image…':'Sensitive content')+'</span>'+(st==='pending'?'':'<small>Click to show</small>')+'</span>')+'</div>'};
  if(n===1){const a=imgs[0];return '<div class="att-grid g1" style="--mw:'+Math.min(a.w||400,420)+'px">'+cell(a,0)+'</div>'}
  return '<div class="att-grid g'+Math.min(n,10)+'">'+imgs.slice(0,10).map(cell).join('')+'</div>'}   /* v1.21.3: Discord's layouts up to 10 (css/gallery.css) */
Chat.imagesHtml=imagesHtml;
function attachList(m){const imgs=(m.attach||[]).filter(a=>a.type==='image'&&a.src),rest=(m.attach||[]).filter(a=>!(a.type==='image'&&a.src));
  return (imgs.length?imagesHtml(m,imgs):'')+rest.map(a=>attachHtml(a,m,(m.attach||[]).indexOf(a))).join('')}
function attachHtml(a,m,idx){
  if((a.fid||a.up)&&ICH.Media)return ICH.Media.html(a,m||{},idx==null?0:idx);/* v1.15: uploaded GIF / video / audio / file */
  if(a.type==='image'){const src=a.src||ICH.Art.promo({a:'hsl('+(a.hue||200)+',45%,25%)',b:'hsl('+((a.hue||200)+40)+',50%,40%)',seed:a.name||'i',w:a.w||520,h:a.h||300,n:9,glyph:'moon'});
    return '<div class="att img" data-act="lightbox" data-src="'+esc(src)+'"><img src="'+esc(src)+'" alt="'+esc(a.name||'image')+'" loading="lazy" style="max-width:min(100%,'+Math.min(a.w||400,420)+'px)"></div>'}
  if(a.type==='gif'&&a.url)return '<div class="att gifimg" data-act="gifView"'+(m&&m.id?' data-mk="'+esc(m.id+':'+(idx==null?0:idx))+'"':'')+'><img src="'+esc(a.url)+'" alt="'+esc(a.title||'GIF')+'" loading="lazy" style="max-width:min(100%,'+Math.min(a.w||300,400)+'px)"><span class="gtag">GIF</span>'+(m&&m.id&&!m.failed&&ICH.GifFavs?ICH.GifFavs.chatStar(a):'')+'</div>';
  if(a.type==='gif')return '<div class="att gif"><div class="gifbox" style="--h:'+a.hue+'"><b>'+esc(a.label)+'</b><i>GIF</i></div></div>';
  if(a.type==='sticker')return '<div class="att stk"><img src="'+ICH.Art.promo({a:a.a,b:a.b,seed:a.label,w:160,h:160,glyph:a.g,gs:1.2,gx:20,gy:20,n:5})+'" alt="sticker '+esc(a.label)+'"></div>';
  return '<div class="att file">'+icon('file',34)+'<div><a>'+esc(a.name)+'</a><small>'+esc(a.size||'')+'</small></div>'+icon('download',18)+'</div>';
}
const RX_ADD='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2a10 10 0 0 1 9.8 8h-2.05A8 8 0 1 0 14 19.75v2.05A10 10 0 1 1 12 2ZM8.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-8.1 3.1a1 1 0 0 1 1.3.4A4 4 0 0 0 12 16.3V18.3a6 6 0 0 1-5-2.7 1 1 0 0 1 .4-1.5ZM19 13a1 1 0 0 1 1 1v2h2a1 1 0 1 1 0 2h-2v2a1 1 0 1 1-2 0v-2h-2a1 1 0 1 1 0-2h2v-2a1 1 0 0 1 1-1Z"/></svg>';
const SYS_USER={id:'system',display:'Itsuki’s Chat Hub',username:'system',avatar:{c1:'#5865f2',c2:'#5865f2',glyph:null}};
const olderLeft=chId=>{const RM=ICH.MODE==='online'&&ICH.Remote;return !!(RM&&chId&&(RM.hasOlder(chId)||!RM.isLoaded(chId)))};
function replyPreview(m){
  const r=ICH.IDB.get('messages',m.replyTo);
  /* v1.18.8: only the newest messages are loaded, so an older original isn't here yet. Every reply saves its original's
     author and a preview (replyPv): show those until we know it's really gone (all older messages loaded, still missing). */
  /* v1.20.6: ...unless we know it was deleted (seen going, deleted by you, or the database says it isn't there) */
  const V=ICH.Vus,RMg=ICH.MODE==='online'&&ICH.Remote,goneR=!!(V&&(V.isMsg(r)||(!r&&m.replyPv&&!ICH.textFree(m.replyPv.a==null?'':m.replyPv.a)&&V.text(m.replyPv.t))))||(!r&&!!(RMg&&RMg.isGone&&RMg.isGone(m.replyTo)));
  if(!r&&!goneR&&m.replyPv&&m.replyPv.a&&olderLeft(m.chId)){if(RMg&&RMg.checkGone)RMg.checkGone(m.chId,m.replyTo);const pv=m.replyPv,ru=S().user(pv.a),ping=m.mentionReply!==false,t=ICH.cut((ICH.Mentions?ICH.Mentions.plain(pv.t):pv.t).replace(/\s+/g,' '),160);
    return '<div class="reply" data-act="jumpTo" data-id="'+m.replyTo+'"><span class="rline"></span>'+ui.avatar(ru,16,{deco:false})+'<b class="'+(ping?'rping':'rname')+'">'+(ping?'@':'')+esc(S().displayName(pv.a))+'</b><span class="rtext">'+(t?(ICH.emojiInline?ICH.emojiInline(t,pv.a):esc(t)):'<i>Click to see attachment</i> '+icon('image',12))+'</span></div>'}
  if(!r||goneR||(r.visibleTo&&r.visibleTo!==S().meId()))return '<div class="reply" data-act="jumpTo" data-id="'+m.replyTo+'"><span class="rline"></span><span class="rdel">'+icon('reply',12)+'</span><i>Original message was deleted</i></div>';
  const ru=S().user(r.authorId),hid=S().hiddenKind(r),ping=m.mentionReply!==false;
  const txt=hid?(hid==='blocked'?'Blocked message':'Ignored message'):(r.text||'')?(t=>ICH.emojiInline?ICH.emojiInline(t,r.authorId):esc(t))(ICH.cut((ICH.Mentions?ICH.Mentions.plain(r.text):r.text).replace(/\s+/g,' '),160)):'<i>Click to see attachment</i> '+icon('image',12);
  return '<div class="reply" data-act="jumpTo" data-id="'+m.replyTo+'"><span class="rline"></span>'+ui.avatar(ru,16,{deco:false})+'<b class="'+(ping?'rping':'rname')+'">'+(ping?'@':'')+esc(S().displayName(r.authorId))+'</b><span class="rtext">'+txt+'</span></div>';
}
/* v1.19.1: one message that can't be drawn (bad characters, odd data) used to stop the whole channel from drawing for
   everyone ("Couldn't draw the page"). Now that message gets a plain row and the rest of the channel is fine. */
function msgHtml(m,prev,i,list,ctx){try{return msgHtml0(m,prev,i,list,ctx)}catch(e){
  try{console.warn('[ich] message '+(m&&m.id)+' could not be drawn',e)}catch(_){}
  let who='Unknown';try{who=S().displayName(m.authorId)}catch(_){}
  let txt='';try{txt=esc(ICH.wf(m.text||''))}catch(_){}
  return '<div class="msg msg-safe" data-mid="'+esc(m&&m.id||'')+'" tabindex="-1"><div class="mgut"></div><div class="mbody"><div class="mhead"><span class="mname">'+esc(ICH.wf(who))+'</span><time>'+(m&&m.at?ICH.stamp(m.at):'')+'</time></div>'+(txt?'<div class="mtext">'+txt+'</div>':'')+'</div></div>'}}
/* v1.20: a message's formatted text is made once and reused (cleared when names, emoji or settings change) */
let mdCache=new Map();Chat.mdClear=()=>{mdCache=new Map()};
function mdc(text,a,sid){const k=a+'\u0001'+(sid||'')+'\u0001'+text;let v=mdCache.get(k);if(v!==undefined)return v;v=ICH.md(text,{emoAuthor:a,emoSid:sid});if(mdCache.size>800)mdCache=new Map();mdCache.set(k,v);return v}
function msgHtml0(m,prev,i,list,ctx){
  const me=S().meId(),isSys=m.sys==='notice',u=isSys?SYS_USER:S().user(m.authorId),sid=ctx.ch&&ctx.ch.serverId;
  const nick=!isSys&&sid&&S().member(sid,m.authorId)&&S().member(sid,m.authorId).nick;
  const topRole=!isSys&&sid?S().memberRoles(sid,m.authorId).filter(r=>r.color)[0]:null;
  const brk=!prev||!ICH.sameDay(prev.at,m.at);
  let out='';
  if(brk)out+='<div class="dsep"><span>'+ICH.dateLong(m.at)+'</span></div>';
  if(st.unreadFrom&&m.at>st.unreadFrom&&m.authorId!==me&&!m.visibleTo&&(!prev||prev.at<=st.unreadFrom)&&!st.unreadShown){st.unreadShown=true;out+='<div class="newsep"><span>NEW</span></div>'}
  const grouped=prev&&!brk&&!isSys&&!prev.sys&&prev.authorId===m.authorId&&m.at-prev.at<7*6e4&&!m.replyTo&&!(out.includes('newsep'))&&!prev.__hiddenEnd;
  /* v1.15.2: like Discord, pinging yourself highlights too; @here counts */
  const re=new RegExp('<@'+me+'>|(^|[^\\w@])@('+String(S().me().username).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+((!S().everyoneOk||S().everyoneOk(S().channelServerId(m.chId),m.authorId))?'|everyone|here':'')+')(?![\\w-])','i'),mention=!isSys&&(re.test(m.text||'')||(m.authorId!==me&&S().repliesToMe(m))||S().pingsMyRole(m,S().channelServerId(m.chId)));
  const reply=m.replyTo?replyPreview(m):'';
  const editing=st.editing===m.id;
  const body=editing?'<textarea class="input editbox" id="editBox" rows="2" spellcheck="true" autocorrect="on" autocapitalize="sentences">'+esc((t=>ICH.Emoji?ICH.Emoji.toText(t):t)(ICH.Mentions?ICH.Mentions.toEditable(m.text):m.text))+'</textarea><small class="muted">escape to <a data-act="cancelEdit">cancel</a> • enter to <a data-act="saveEdit">save</a></small>':
    (m.text&&!(Chat.hidesText&&Chat.hidesText(m))?'<div class="mtext">'+mdc(m.text,m.authorId,S().channelServerId(m.chId))+(m.editedAt?'<span class="edited" data-tip="'+ICH.stamp(m.editedAt)+'">(edited)</span>':'')+'</div>':'');
  const rx=Object.entries(m.reactions||{}).map(([e,l])=>'<button class="react'+(l.includes(me)?' me':'')+'" data-act="react" data-id="'+m.id+'" data-e="'+esc(e)+'" aria-label="'+esc(emoName(e))+' '+l.length+(l.includes(me)?', you reacted':'')+'" aria-pressed="'+l.includes(me)+'">'+(ICH.emojiHtml?ICH.emojiHtml(e):esc(e))+'<span>'+l.length+'</span></button>').join('');
  const failed=m.failed?'<div class="failrow" data-act="failMenu" data-id="'+m.id+'" role="button" tabindex="0">'+icon('alert',16)+'<span>Failed to send message. Hold for options.</span></div>':'';
  const eph=m.ephemeral?'<div class="ephem">'+icon('eye',14)+'<span>Only you can see this</span> • <a data-act="dismissNotice" data-id="'+m.id+'">Dismiss message</a></div>':'';
  const avatar=isSys?'<span class="av sysav" style="--s:40px">'+ICH.APP_ICON+'</span>':'<span data-act="profile" data-id="'+m.authorId+'" data-sid="'+(sid||'')+'" class="avwrap">'+ui.avatar(u,40,{lite:true})+'</span>';
  out+='<div class="msg'+(grouped?' grouped':'')+(mention?' has-mention':'')+(m.pinned?' pinned':'')+(editing?' editing':'')+(m.failed?' failed':'')+(m.sending?' sending':'')+(isSys?' sysnotice':'')+(ICH.xmasMsgCls?ICH.xmasMsgCls(m):'')+(m.__shownHidden?' was-hidden':'')+(st.highlight===m.id?' hl':'')+'" data-mid="'+m.id+'"'+(isSys?'':' data-ctx="msg:'+m.id+'"')+' tabindex="-1">'+reply+
   '<div class="mgut">'+(grouped?'<time class="ghover">'+ICH.time(m.at).replace(/ [AP]M/,'')+'</time>':avatar)+'</div>'+
   '<div class="mbody">'+(grouped?'':'<div class="mhead"><span class="mname"'+(isSys?'':' data-act="profile" data-id="'+m.authorId+'" data-sid="'+(sid||'')+'"')+' style="'+(topRole?'color:'+topRole.color:'')+'">'+(isSys?'<span class="nm">'+esc(SYS_USER.display)+'</span>':ui.roleName(u,{nick:nick},topRole))+'</span>'+(isSys?'':ui.tag(u))+'<time>'+ICH.stamp(m.at)+'</time>'+(m.pinned?'<span class="pinmark sm" data-tip="Pinned">'+icon('pin',12)+'</span>':'')+'</div>')+body+attachList(m)+(Chat.extras?Chat.extras(m,ctx):'')+failed+eph+(rx?'<div class="reacts">'+rx+'<button class="react add" data-act="reactPick" data-id="'+m.id+'" data-tip="Add Reaction" aria-label="Add reaction">'+icon('react',20)+'</button></div>':'')+'</div></div>';
  return out;
}
function skeleton(){const w=[62,40,80,30,55,70,45,35,66,50];let h='<div class="skel">';for(let i=0;i<10;i++)h+='<div class="sk-msg"><span class="sk-av"></span><div><span class="sk-l" style="width:'+(90+i*13%60)+'px"></span><span class="sk-l t" style="width:'+w[i]+'%"></span>'+(i%3===0?'<span class="sk-l t" style="width:'+(w[(i+3)%10]-10)+'%"></span>':'')+'</div></div>';return h+'</div><div class="msg-end"></div>'}
/* blocked / ignored authors collapse into "N blocked messages - Show messages" rows (consecutive runs group) */
/* v1.19.4: a message still being sent shows the time it will go out at (now), not when you pressed Enter */
const nowT=()=>Math.round(Date.now()+(ICH.MODE==='online'&&ICH.Remote?(+ICH.Remote.skew||0):0));
const liveSending=l=>{if(!l.some(m=>m.sending))return l;const t=nowT();return l.map(m=>m.sending&&!(m.at>=t)?Object.assign({},m,{at:t}):m)};
/* v1.20.6 the message list is a WINDOW onto the channel, like Discord's: about 60 messages to start, 50 more each time you
   scroll near the top (fetched from the database when they aren't loaded yet) or, when you're looking at older messages,
   near the bottom; never more than ~200 drawn at once, so it stays smooth however far you go. Jumping to a message (a pin,
   a search result, a reply's original) loads the messages around it. Leaving a channel remembers where you were. */
/* v1.26.1: a channel opens with its newest 40 on Lite mode (60 elsewhere): opening one is the slowest thing on a Chromebook. More come in as you scroll up. */
const defN=()=>{try{return ICH.isLite()?40:60}catch(_){return 60}},MAX_N=200,STEP=50;
const views=new Map();
const viewOf=id=>{let v=views.get(id);if(!v){v={lo:null,hi:null,anchor:null};views.set(id,v)}return v};
const RMo=()=>ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.block?ICH.Remote:null;
/* the loaded stretch with no gaps (offline: everything) */
function blockFor(id){const RM=RMo();if(!RM)return {lo:-Infinity,hi:Infinity,start:true,joined:true};
  if(!RM.isLoaded(id))return {lo:-Infinity,hi:Infinity,start:false,joined:true,pending:true};return RM.block(id)}
function viewList(ctx){const B=blockFor(ctx.id),v=viewOf(ctx.id),all=S().messages(ctx.id);
  const inB=B.lo===-Infinity&&B.hi===Infinity?all:all.filter(m=>(m.at>=B.lo&&m.at<=B.hi)||(B.joined&&(m.sending||m.failed||m.visibleTo||m.local)));
  const lastReal=()=>{for(let i=inB.length-1;i>=0;i--)if(!inB[i].sending&&!inB[i].failed)return inB[i];return null};
  if(v.hi!=null&&B.joined){const l=lastReal();if(!l||v.hi>=l.at)v.hi=null}
  let list=inB;if(v.hi!=null)list=list.filter(m=>m.at<=v.hi&&!m.sending&&!m.failed);
  if(v.lo!=null)list=list.filter(m=>m.at>=v.lo);else if(list.length>defN())list=list.slice(-defN());
  if(!list.length&&inB.length&&(v.lo!=null||v.hi!=null)){v.lo=v.hi=null;list=inB.slice(-defN())}
  return {B,inB,list,v,attached:v.hi==null&&B.joined}}
Chat.viewList=viewList;
function listHtml(ctx){
  const VL=viewList(ctx),{B,inB}=VL,list=liveSending(VL.list);st.unreadShown=false;
  let h='';
  const RM=RMo();
  if(RM&&!RM.isLoaded(ctx.id)&&!list.length)return skeleton();
  const above=VL.list.length?inB.indexOf(VL.list[0])>0:false;
  if(above||!B.start)h+='<div class="loadmore auto" data-act="loadOlder"><span class="spin"></span>Loading older messages…</div>';
  else h+=intro(ctx);
  let prev=null;
  for(let i=0;i<list.length;i++){
    const m=list[i],kind=S().hiddenKind(m);
    if(!kind){h+=msgHtml(m,prev,i,list,ctx);prev=m;continue}
    const run=[m];while(i+1<list.length&&S().hiddenKind(list[i+1])===kind&&ICH.sameDay(list[i+1].at,m.at)){run.push(list[++i])}
    const key=run[0].id,open=st.shownHidden.has(key),n=run.length;
    if(!prev||!ICH.sameDay(prev.at,m.at))h+='<div class="dsep"><span>'+ICH.dateLong(m.at)+'</span></div>';
    h+='<div class="hidden-row'+(open?' open':'')+'" data-kind="'+kind+'"><button class="hr-btn" data-act="toggleHidden" data-id="'+key+'" aria-expanded="'+open+'">'+icon('x',14)+'<span><span class="hr-n">'+n+' '+kind+' message'+(n===1?'':'s')+'</span> — <u>'+(open?'Hide':'Show')+' message'+(n===1?'':'s')+'</u></span></button></div>';
    if(open){let p={at:m.at,authorId:null,sys:'run'};run.forEach((x,j)=>{x.__shownHidden=true;h+=msgHtml(x,p,j,run,ctx);p=x})}
    prev=Object.assign({},run[run.length-1],{__hiddenEnd:true});
  }
  if(!VL.attached)return h+'<div class="loadnewer" data-act="loadNewer"><span class="spin"></span>Loading newer messages…</div><div class="msg-end"></div>';
  const tp=st.typing&&st.typing.ch===ctx.id?'<div class="typing"><span class="dots"><i></i><i></i><i></i></span><b>'+esc(S().displayName(st.typing.u))+'</b> is typing...</div>':'';
  return h+tp+'<div class="msg-end"></div>';
}
/* ---------- hover toolbar (normal + Shift-held quick actions), built lazily for the hovered message ---------- */
const DEF_RECENT=['💀','☠️','😭'];
const arrOf=v=>Array.isArray(v)?v:v&&typeof v==='object'?Object.values(v):[];
const recent=()=>{const r=arrOf(S().pref('recentEmoji',[])).filter(x=>typeof x==='string'&&(!ICH.wfUsable||ICH.wfUsable(x)));return r.concat(DEF_RECENT.filter(e=>!r.includes(e))).slice(0,3)};
const emoName=e=>/^<:/.test(e)&&ICH.Emoji?ICH.Emoji.toText(e):e;
function pushRecent(e){const l=[e].concat(arrOf(S().pref('recentEmoji',[])).filter(x=>x!==e)).slice(0,27);S().setPref('recentEmoji',l)}
Chat.recent=recent;
const tb=(act,id,ic,tip,cls,extra)=>'<button data-act="'+act+'" data-id="'+id+'" data-tip="'+tip+'" aria-label="'+tip+'"'+(cls?' class="'+cls+'"':'')+(extra||'')+'>'+ic+'</button>';
function toolbarHtml(m,shift){
  const me=S().meId(),mine=m.authorId===me,sid=S().channelServerId(m.chId),canDel=mine||(S().canDeleteMsg?S().canDeleteMsg(m):(sid&&S().can(sid,me,'manageMessages'))),canPin=!sid||S().can(sid,me,'manageMessages');
  if(m.sys)return '<div class="mtool" role="toolbar" aria-label="Message actions">'+tb('dismissNotice',m.id,icon('x',18),'Dismiss')+'</div>';
  if(m.sending)return '';
  if(m.failed)return '<div class="mtool" role="toolbar" aria-label="Message actions">'+tb('retryMsg',m.id,icon('reply',18),'Retry')+tb('deleteMsg',m.id,icon('trash',18),'Delete','danger')+'</div>';
  let h='<div class="mtool'+(shift?' shift':'')+'" role="toolbar" aria-label="Message actions">';
  if(shift){
    h+=tb('copyMsgId',m.id,'<span class="idchip">ID</span>','Copy Message ID')+tb('copyMsgLink',m.id,icon('link',18),'Copy Message Link')+tb('markUnread',m.id,icon('markunread',18),'Mark Unread')+tb('bookmarkMsg',m.id,icon('bookmark',18),S().isBookmarked(m.id)?'Remove Bookmark':'Bookmark',S().isBookmarked(m.id)?'on':'')+
      (canPin?tb('pinMsg',m.id,icon('pin',18),m.pinned?'Unpin Message':'Pin Message',m.pinned?'on':''):'')+tb('replyMsg',m.id,icon('reply',18),'Reply')+tb('reactPick',m.id,icon('react',18),'Add Reaction')+(mine?tb('editMsg',m.id,icon('edit',18),'Edit'):'')+tb('fwdMsg',m.id,icon('forward',18),'Forward')+
      (canDel?tb('deleteMsg',m.id,icon('trash',18),'Delete (Shift+Click skips confirmation)','danger'):'');
  }else{
    h+='<span class="qr">'+recent().map(e=>{const nm=emoName(e);return '<button class="qre" data-act="quickReact" data-id="'+m.id+'" data-e="'+esc(e)+'" data-tip="React with '+esc(nm)+'" aria-label="React with '+esc(nm)+'">'+(ICH.emojiHtml?ICH.emojiHtml(e):esc(e))+'</button>'}).join('')+'</span><span class="tsep"></span>';
    h+=tb('reactPick',m.id,icon('react',18),'Add Reaction')+(mine?tb('editMsg',m.id,icon('edit',18),'Edit'):tb('replyMsg',m.id,icon('reply',18),'Reply'))+tb('fwdMsg',m.id,icon('forward',18),'Forward')+tb('msgMore',m.id,icon('moreh',18),'More');
  }
  return h+'</div>';
}
let hoverMsg=null,shiftHeld=false;
function ensureToolbar(el){if(!el||!el.isConnected||el.classList.contains('editing'))return;const m=ICH.IDB.get('messages',el.dataset.mid);if(!m)return;const old=el.querySelector(':scope>.mtool');
  const want=shiftHeld&&!m.sys&&!m.failed;if(old&&old.classList.contains('shift')===want&&!old.dataset.stale)return;if(old)old.remove();el.insertAdjacentHTML('beforeend',toolbarHtml(m,want))}
document.addEventListener('mouseover',e=>{const el=e.target.closest&&e.target.closest('.msgs .msg[data-mid]');if(el===hoverMsg)return;hoverMsg=el;if(el)ensureToolbar(el)});
document.addEventListener('focusin',e=>{const el=e.target.closest&&e.target.closest('.msgs .msg[data-mid]');if(el)ensureToolbar(el)});
const setShift=v=>{if(shiftHeld===v)return;shiftHeld=v;document.body.classList.toggle('shift-held',v);if(hoverMsg)ensureToolbar(hoverMsg);const f=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('.msg[data-mid]');if(f&&f!==hoverMsg)ensureToolbar(f)};
document.addEventListener('keydown',e=>{if(e.key==='Shift')setShift(true)});document.addEventListener('keyup',e=>{if(e.key==='Shift')setShift(false)});
window.addEventListener('blur',()=>setShift(false));
Chat.setShift=setShift;Chat.toolbarHtml=toolbarHtml;
function intro(ctx){
  if(ctx.dm&&ctx.dm.type==='dm'){const o=S().user(S().dmOther(ctx.dm));return '<div class="intro">'+ui.avatar(o,80)+'<h2>'+ui.name(o)+'</h2><h3>'+esc(o.username)+'</h3><p>This is the beginning of your direct message history with <b>'+esc(S().displayName(o.id))+'</b>.</p></div>'}
  if(ctx.dm)return '<div class="intro"><div class="gicon big">'+icon('friends',40)+'</div><h2>'+esc(S().dmTitle(ctx.dm))+'</h2><p>This is the beginning of the group conversation.</p></div>';
  return '<div class="intro"><div class="gicon big">'+icon(ctx.ch.type==='announce'?'mega':'hash',40)+'</div><h2>Welcome to #'+esc(ctx.ch.name)+'!</h2><p>This is the start of the #'+esc(ctx.ch.name)+' channel.</p></div>';
}
/* ---------- composer ---------- */
const royalty=id=>{const R=ICH.MODE==='online'&&ICH.Remote,r=R&&R.shopRole?R.shopRole(id):null;return !!r&&r.pk==='r3'};
function composerState(ctx){
  const me=S().meId();
  if(ctx.ch){const sid=ctx.ch.serverId;
    if(S().isBanned(sid,me))return 'You are banned from chatting in this server.';
    if(ctx.ch.locked&&!S().can(sid,me,'manageMessages')&&!(ctx.ch.royal&&royalty(me)))return ctx.ch.royal?'Only staff and Sakura Royalty can post here. You can still react.':'Only staff can post in this channel.';
    if(S().isMuted(sid,me)){const m=S().mute(sid,me);return 'You are muted in this server'+(m.until?' until '+ICH.time(m.until):'')+'. You can still use DMs and other servers.'}
    if(!S().can(sid,me,'sendMessages'))return 'You do not have permission to send messages in this channel.';
    if(Chat.gate){const g=Chat.gate(ctx);if(g)return g}}
  /* only MY block disables the composer; if they blocked me (or privacy) the send fails like Discord, never revealing why */
  if(ctx.dm&&ctx.dm.type==='dm'){const o=S().dmOther(ctx.dm);if(S().iBlocked(o))return {blocked:o}}
  /* v1.14.6: a message request you haven't accepted yet: Accept / Ignore / Block instead of the text box */
  if(ctx.dm&&Chat.dmGate){const g=Chat.dmGate(ctx);if(g)return g}
  return null;
}
/* Discord-style filled composer icons (original drawings) */
const CI={
 plus:'<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 5a1 1 0 1 0-2 0v4H7a1 1 0 1 0 0 2h4v4a1 1 0 1 0 2 0v-4h4a1 1 0 1 0 0-2h-4V7Z"/></svg>',
 gif:'<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M5 4a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H5Zm2.9 4.7c-1.6 0-2.7 1.3-2.7 3.3s1.1 3.3 2.8 3.3c.9 0 1.6-.3 2.1-.9V11.6H7.9v1.2h.9v.9c-.2.2-.5.3-.9.3-.8 0-1.3-.8-1.3-2s.5-2 1.3-2c.5 0 .8.2 1 .6l1.1-.6c-.4-.8-1.1-1.3-2.1-1.3Zm3.6.1h1.4v6.4h-1.4V8.8Zm2.6 0h4v1.2h-2.6v1.5h2.3v1.2h-2.3v2.5h-1.4V8.8Z"/></svg>',
 sticker:'<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2H7a5 5 0 0 0-5 5v10a5 5 0 0 0 5 5h5.6c.5 0 1-.2 1.4-.6l7.4-7.4c.4-.4.6-.9.6-1.4V7a5 5 0 0 0-5-5h-5Zm1 18v-2.5a4.5 4.5 0 0 1 4.5-4.5H20L13 20ZM8.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-8 2.2a1 1 0 0 1 1.3.4c.6.9 1.6 1.4 2.7 1.4a1 1 0 1 1 0 2c-1.8 0-3.5-.9-4.4-2.4a1 1 0 0 1 .4-1.4Z"/></svg>',
 emoji:'<span class="cemo" aria-hidden="true">😀</span>',
 send:'<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>'};
/* v1.19.4: pictures show straight away from the file itself (no huge data: text in the page); they're shrunk in the background */
/* v1.21.3: attachments sit above the message box as Discord's cards: a big preview (click a picture to look at it, with arrows
   between them), the file name, and a little toolbar on the corner to view or remove it. Up to 10. */
function pendHtml(){if(!st.pending.length)return '';const imgN=st.pending.filter(a=>a.type==='image').length;
  return '<div class="pendbar cards">'+st.pending.map((a,i)=>{const img=a.type==='image',src=img?(a.preview||a.src||''):'';
    return '<div class="pcard-a'+(a.shrinking||a.probing?' busy':'')+'">'+
      '<div class="pa-media'+(img||(a.up&&ICH.Media&&a.type!=='file')?'':' file')+'"'+(img?' data-act="viewPending" data-id="'+i+'" role="button" tabindex="0" aria-label="Look at '+esc(a.name||'picture')+'"':'')+'>'+
        (img?'<img src="'+esc(src)+'" alt="" decoding="async">':a.up&&ICH.Media?ICH.Media.pendThumb(a):icon('file',40))+'</div>'+
      '<div class="pa-name" title="'+esc(a.name)+'">'+esc(a.name||'image')+(a.up&&ICH.Files?'<small>'+ICH.Files.fmtSize(a.size)+'</small>':'')+'</div>'+
      '<div class="pa-tools">'+(img&&imgN?'<button type="button" data-act="viewPending" data-id="'+i+'" data-tip="View" aria-label="View attachment">'+icon('eye',18)+'</button>':'')+
        '<button type="button" class="danger" data-act="rmPending" data-id="'+i+'" data-tip="Remove Attachment" aria-label="Remove attachment">'+icon('trash',18)+'</button></div></div>'}).join('')+
    '<span class="pa-count">'+st.pending.length+' / 10</span></div>'}
function repend(){const c=ctxInfo(ICH.route),w=$('#composerWrap');if(!w)return;const comp=w.querySelector(':scope>.composer'),cin=comp&&comp.querySelector(':scope>.cin');if(!cin)return recomposer();
  const nh=pendHtml(),old=comp.querySelector(':scope>.pendbar');if(old){if(nh)old.outerHTML=nh;else old.remove()}else if(nh)cin.insertAdjacentHTML('beforebegin',nh);
  try{w.__h=composerHtml(c)}catch(_){}}
const dropPreview=a=>{if(a&&a.preview){const u=a.preview;a.preview=null;setTimeout(()=>{try{URL.revokeObjectURL(u)}catch(_){}},4000)}};
function composerHtml(ctx){
  const dis=composerState(ctx),ph=ctx.dm?'Message '+(ctx.dm.type==='dm'?'@'+S().displayName(S().dmOther(ctx.dm)):S().dmTitle(ctx.dm)):'Message #'+ctx.ch.name;
  const draft=ICH.IDB.get('drafts',S().meId()+':'+ctx.id);
  let h='';
  if(st.replyTo){const r=S().replyRow(st.replyTo);if(r){const self=r.authorId===S().meId();h+='<div class="replybar"><span>Replying to <b>'+(self?'':'@')+esc(S().displayName(r.authorId))+'</b></span>'+(self?'':'<button class="mtoggle'+(st.replyMention?' on':'')+'" data-act="toggleReplyMention" aria-pressed="'+st.replyMention+'" data-tip="'+(st.replyMention?'Click to disable pinging the original author.':'Click to enable pinging the original author.')+'">'+icon('at',14)+(st.replyMention?'ON':'OFF')+'</button>')+'<span class="rb-sep"></span><button class="rb-x" data-act="cancelReply" aria-label="Cancel reply">'+icon('x',16)+'</button></div>'}}
  h+=pendHtml();
  if(dis&&dis.blocked)return '<div class="composer blockedbar"><div class="cin"><span class="bb-t">You cannot send messages to a user you have blocked.</span><button class="btn secondary sm" data-act="unblockUser" data-id="'+dis.blocked+'">Unblock</button></div></div>';
  if(dis&&dis.custom)return '<div class="composer special">'+h+dis.custom+'</div>';
  if(dis)return '<div class="composer disabled">'+h+'<div class="cin"><span class="lockmsg">'+icon('lock',16)+' '+esc(dis)+'</span></div></div>';
  if(Chat.note)h=Chat.note(ctx)+h;
  if(ctx.dm&&Chat.dmNote)h=Chat.dmNote(ctx)+h;
  return '<div class="composer">'+h+'<div class="cin"><button class="cbtn cplus" data-act="plusMenu" aria-label="Upload a file, take a photo or create a poll">'+CI.plus+'</button><textarea id="composer" rows="1" placeholder="'+esc(ph)+'" aria-label="'+esc(ph)+'" maxlength="'+S().limit('msgLength')+'">'+esc(draft?draft.text:'')+'</textarea><div class="cr">'+(ICH.VoiceMsg&&ICH.VoiceMsg.ok()?'<button class="cbtn cmic" data-act="voiceRec" data-tip="Record a voice message" aria-label="Record a voice message">'+icon('mic',22)+'</button>':'')+'<button class="cbtn cgift" data-act="giftHere" data-tip="Send a gift" aria-label="Send a gift">'+icon('gift',22)+'</button><button class="cbtn" data-act="picker" data-tab="gif" data-tip="Open GIF picker" aria-label="GIF">'+CI.gif+'</button><button class="cbtn" data-act="picker" data-tab="sticker" data-tip="Open sticker picker" aria-label="Stickers">'+CI.sticker+'</button><button class="cbtn" data-act="picker" data-tab="emoji" data-tip="Select emoji" aria-label="Emoji">'+CI.emoji+'</button><button class="cbtn capps" data-act="appsMenu" data-tip="Apps" aria-label="Apps">'+icon('grid',22)+'</button><button class="cbtn sendbtn" data-act="sendMsg" data-tip="Send" aria-label="Send message">'+CI.send+'</button></div></div><input type="file" id="fileIn" hidden multiple></div>';
}
/* ---------- top bar / aside ---------- */
function topDM(ctx){
  const d=ctx.dm;if(!d)return '';const o=d.type==='dm'?S().user(S().dmOther(d)):null;
  return '<div class="tb-left">'+(o?ui.avatar(o,24,{status:true}):icon('friends',22))+'<h1>'+(o?ui.name(o):esc(S().dmTitle(d)))+'</h1>'+(o&&o.activity&&!(o.activity.type==='listening'&&(o.customStatus||o.statusEmoji))&&S().presence(o)!=='offline'?'<span class="tb-sub">'+ui.sub(o)+'</span>':o&&(o.customStatus||o.statusEmoji)&&S().presence(o)!=='offline'?'<span class="tb-sub tb-cs">'+(o.statusEmoji?(ICH.emojiHtml?ICH.emojiHtml(o.statusEmoji,o.id):esc(o.statusEmoji))+' ':'')+esc(o.customStatus||'')+'</span>':'')+'</div><div class="tb-right">'+
   ui.iconBtn('phone','startCall',ctx.id,'Start Voice Call')+ui.iconBtn('video','startVideo',ctx.id,'Start Video Call')+ui.iconBtn('pin','showPins',ctx.id,'Pinned Messages')+(d.type==='group'?((!d.ownerId||d.ownerId===S().meId())?ui.iconBtn('userplus','addPeople',ctx.id,'Add Friends to Group')+ui.iconBtn('edit','renameGroup',ctx.id,'Rename Group'):'')+ui.iconBtn('friends','toggleGroupAside','','Show Member List')+ui.iconBtn('logout','leaveGroup',ctx.id,'Leave Group'):ui.iconBtn('userplus','addPeople',ctx.id,'Add Friends to DM'))+(o?ui.iconBtn('user','toggleAside','','Show User Profile'):'')+'<div class="tsearch"><input id="chatSearch" placeholder="Search '+esc(o?S().displayName(o.id):S().dmTitle(d))+'" aria-label="Search conversation">'+icon('search',16)+'</div></div>';
}
function topCh(ctx){const c=ctx.ch;
  return '<div class="tb-left">'+icon(c.type==='announce'?'mega':'hash',22)+'<h1>'+esc(c.name)+'</h1>'+(c.topic?'<span class="dotsep"></span><span class="tb-topic">'+esc(c.topic)+'</span>':'')+'</div><div class="tb-right">'+ui.iconBtn('belloff','chNotif','','Notification Settings')+ui.iconBtn('pin','showPins',c.id,'Pinned Messages')+ui.iconBtn('friends','toggleMembers','','Member List')+'<div class="tsearch"><input id="chatSearch" placeholder="Search '+esc((S().server(c.serverId)||{}).name||'')+'" aria-label="Search channel">'+icon('search',16)+'</div></div>'}
/* ---------- pages ---------- */
const chatPage={
  watch:['dms','blocks','ignores','mutes','bans','roles','channels','members','emoji','settings'],
  main(R){const c=ctxInfo(R);if(!c.dm&&!c.ch)return ui.empty('chat','Conversation not found','It may have been closed or deleted.');
    if(st.ch!==c.id){
      /* v1.20.6: leaving a channel while scrolled up remembers the message at the top of the screen (and the window) */
      if(st.ch){const ov=viewOf(st.ch);if(!ov.anchor&&isAttached(st.ch))ov.lo=null}
      st.ch=c.id;Chat.keepUnread=null;st.unreadFrom=S().readOf(c.id);st.replyTo=null;st.replyMention=true;st.editing=null;st.pending=[];st.limit=150;st.highlight=null;st.shownHidden=new Set()}
    Chat.seen(c.id);
    const lh=listHtml(c);st.firstHtml=lh;
    return '<div class="chat">'+(c.dm&&ICH.Voice&&ICH.Voice.dmSlot?ICH.Voice.dmSlot(c.id):'')+'<div class="msgs" id="msgs" data-keep="msgs" tabindex="0" aria-label="Messages. Use the arrow keys to move between messages.">'+lh+'</div><div class="jp-dock"><div class="jump-present" id="jumpPresent" hidden><span>You’re Viewing Older Messages</span><button type="button" data-act="jumpPresent">Jump To Present</button></div></div><div id="composerWrap">'+composerHtml(c)+'</div></div>'},
  mount(R,page){const c=ctxInfo(R),m=$('#msgs',page);if(m){if(st.firstHtml!=null){m.__html=st.firstHtml;stampRows(m,st.firstHtml);st.firstHtml=null}else stampRows(m);stick(m);
      /* v1.20.6: back to where you were (any way you left: another channel, Friends, Settings...) */
      {const a=viewOf(c.id).anchor;if(a){const cssId=window.CSS&&CSS.escape?CSS.escape(a.id):a.id;
        const go=()=>{const t=m.querySelector('[data-mid="'+cssId+'"]');if(!t)return false;m.__pin=false;m.scrollTop+=t.getBoundingClientRect().top-m.getBoundingClientRect().top-a.off;return true};
        if(m.querySelector('[data-mid="'+cssId+'"]')){m.__pin=false;m.__restored=false;go();requestAnimationFrame(()=>{go();requestAnimationFrame(()=>{go();m.__restored=true})});setTimeout(go,250)}}}
      jpSoon()}{const w=$('#composerWrap',page);if(w)w.__h=composerHtml(c)}bindComposer(page,c);bindSearch(c);},
  update(R,ch){
    if(['*','users','emoji','settings','inventory','servers','members','roles','channels'].some(x=>ch.has(x)))Chat.mdClear();
    const c=ctxInfo(R);if(!(c.dm||c.ch))return false;
    if(ch.has('*')||ch.has('dms')&&!ch.has('messages')&&false)return false;
    const needsFull=['roles','channels','members','blocks','mutes','bans','dms'].some(s=>ch.has(s))&&!ch.has('messages');
    /* v1.18.13: messages are drawn FIRST, each part on its own: the member list used to be redrawn before the messages, so
       when it failed (one odd profile) your new message was never drawn in server channels until you restarted (DMs,
       which have no member list, were fine) */
    if(ch.has('messages')||ch.has('users')||ch.has('blocks')||ch.has('ignores')||ch.has('emoji')){const m=$('#msgs');if(m){try{repaint(m,c)}catch(e){console.error('[ich] messages',e);return false}try{Chat.seen(c.id)}catch(_){}}}
    if(ch.has('users')||ch.has('friends')||ch.has('presence')){const a=$('#aside');if(a&&this.aside){let h;try{h=this.aside(R)}catch(e){console.error('[ich] side panel',e)}if(h!=null&&a.__h!==h){const k=a.scrollTop;ICH.patchHTML?ICH.patchHTML(a,h):a.innerHTML=h;a.__h=h;a.hidden=!h;if(a.scrollTop!==k)a.scrollTop=k}}}
    if(needsFull)try{const w=$('#composerWrap');if(w){const nh=composerHtml(c),t0=$('#composer');
        /* v1.9.5: only rebuild the composer when it actually changes (blocked/muted/permissions) - rebuilding it on every
           DM-list update moved your caret to the end and could drop focus while you typed */
        const strip=h=>h.replace(/<textarea[\s\S]*?<\/textarea>/,'');if(!t0||strip(nh)!==strip(w.__h||'')){const v=t0?t0.value:null,a0=document.activeElement===t0,ss=t0?t0.selectionStart:0,se=t0?t0.selectionEnd:0;
          w.innerHTML=nh;w.__h=nh;const keep=ICH.noAutofocus;ICH.noAutofocus=!a0;bindComposer($('#page'),c);ICH.noAutofocus=keep;const t=$('#composer');if(v!=null&&t){t.value=v;if(a0){try{t.setSelectionRange(ss,se)}catch(_){}}}}}
      const tb=this.top(R),tbe=$('#topbar');if(tbe&&tbe.__h!==tb){if(ICH.MsgSearch)ICH.MsgSearch.beforeRedraw();tbe.innerHTML=tb;tbe.__h=tb;bindSearch(c)}const a=$('#aside');if(a&&this.aside){let ah;try{ah=this.aside(R)}catch(e){console.error('[ich] side panel',e)}if(ah!=null&&a.__h!==ah){const k=a.scrollTop;ICH.patchHTML?ICH.patchHTML(a,ah):a.innerHTML=ah;a.__h=ah;a.hidden=!ah;if(a.scrollTop!==k)a.scrollTop=k}}}catch(e){console.error('[ich] page parts',e)}
    return true;
  }
};
ICH.pages.dm=Object.assign({},chatPage,{
  title:()=>ICH.APP_ICON+' Direct Messages',docTitle:R=>{const c=ctxInfo(R);return c.dm?S().dmTitle(c.dm):'Direct Messages'},
  top:R=>topDM(ctxInfo(R)),
  aside(R){const c=ctxInfo(R);
    /* v1.19: a group's member list (the owner can remove people) */
    if(c.dm&&c.dm.type==='group'){if(S().pref('groupAside',true)===false)return '';const d=c.dm,me=S().meId(),own=!d.ownerId||d.ownerId===me;
      const list=d.members.slice().sort((x,y)=>{const px=S().presence(x)==='offline'?1:0,py=S().presence(y)==='offline'?1:0;return px-py||String(S().displayName(x)).localeCompare(String(S().displayName(y)))});
      return '<div class="members gmembers"><h3 class="gm-h">Members—'+d.members.length+'</h3>'+list.map(id=>{const u=S().user(id);if(!u)return '';const off=S().presence(u)==='offline';let sub='';try{sub=ui.sub?ui.sub(u):''}catch(_){}
        return '<div class="mrow'+(off?' off':'')+'" data-act="profile" data-id="'+esc(id)+'">'+ui.avatar(u,32,{status:true})+'<div class="mr-t"><span class="mr-n">'+ui.name(u)+(id===d.ownerId?' <span class="gm-own" data-tip="Group Owner">'+icon('crown',14)+'</span>':'')+'</span>'+(sub&&!off?'<span class="mr-s">'+sub+'</span>':'')+'</div>'+
          (own&&id!==me?'<button class="ibtn gkick" data-act="groupKick" data-id="'+esc(id)+'" data-dm="'+esc(d.id)+'" data-tip="Remove from Group" aria-label="Remove from Group">'+icon('x',14)+'</button>':'')+'</div>'}).join('')+
        (d.members.length<10?'<button class="btn secondary gm-inv" data-act="addPeople" data-id="'+esc(d.id)+'">'+icon('userplus',16)+'<span>Invite to Group DM</span></button>':'')+'</div>'}
    if(!c.dm||c.dm.type!=='dm'||S().pref('dmAside',true)===false)return '';const o=S().user(S().dmOther(c.dm));
    return ICH.Profile.side(o)}
});
ICH.pages.channel={}; /* rendered via ICH.pages.server */
Chat.channelPage=Object.assign({},chatPage,{top:R=>topCh(ctxInfo(R)),
  aside(R){const c=ctxInfo(R);if(S().pref('memberAside',true)===false||!c.ch)return '';return ICH.Servers.memberList(c.ch.serverId)}});
function bindComposer(page,c){
  const t=$('#composer',page);if(t){
    const grow=()=>{t.style.height='auto';t.style.height=Math.min(t.scrollHeight,240)+'px'};grow();
    /* v1.20.1: a box that was redrawn away (detached) never saves its old text as the draft: that's how a sent message came back */
    const save=ICH.debounce(()=>{if(!t.isConnected||$('#composer')!==t)return;const k=S().meId()+':'+c.id;t.value?ICH.IDB.put('drafts',{id:k,text:t.value}):ICH.IDB.del('drafts',k)},250);
    t.oninput=()=>{grow();save()};
    t.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();A.sendMsg()}
      if(e.key==='ArrowUp'&&!t.value){const mine=S().messages(c.id).filter(m=>m.authorId===S().meId()).pop();if(mine){e.preventDefault();st.editing=mine.id;relist()}}};
    t.onpaste=e=>{const f=[...(e.clipboardData.files||[])];if(f.length){e.preventDefault();addFiles(f)}};
    if(!ICH.noAutofocus)t.focus();
  }
  const fi=$('#fileIn',page);if(fi)fi.onchange=()=>{addFiles([...fi.files]);fi.value=''};
}
/* the list sticks to the bottom like Discord: late-loading images and new messages keep you at the newest message;
   if you scrolled up, older messages arriving above keep your place */
function stick(m){m.__pin=true;let touched=0;const bottom=()=>{if(m.__pin)m.scrollTop=m.scrollHeight};bottom();
  /* v1.20: one scroll fix per frame (every change inside the list used to force a layout straight away) */
  let eq=0;/* v1.23.2: measuring the list waits for the frame too: it forced a layout on every single change (each hover, each message) */
  let bq=0;const bottomSoon=()=>{if(!bq)bq=requestAnimationFrame(()=>{bq=0;bottom()})};
  /* only YOUR scrolling can unpin the list: layout shifts (images decoding, embeds, polls, the cached copy being
     swapped for the live one) fire scroll events too, and those used to leave you stranded above the newest message */
  const mark=()=>{touched=Date.now()};['wheel','touchmove','pointerdown','keydown'].forEach(ev=>m.addEventListener(ev,mark,{passive:true}));
  m.addEventListener('scroll',()=>{
    /* v1.26: the list moved by itself to stay at the newest message (not you): nothing to measure, and measuring here made the browser lay the whole chat out again */
    if(m.__pin&&!m.__jump&&Date.now()-touched>1200){m.classList.remove('at-top');jpSoon();return}
    m.classList.toggle('at-top',m.scrollTop<900);
    const dist=m.scrollHeight-m.scrollTop-m.clientHeight,att=isAttached();
    if(dist<80&&att)m.__pin=true;else if(Date.now()-touched<1200||m.__jump||!att)m.__pin=false;
    /* v1.20.6: near the top, older messages come in; near the bottom of an older stretch, newer ones */
    if(!m.__jump){if(m.scrollTop<700&&m.querySelector(':scope>.loadmore.auto'))edgeSoon('up');else if(dist<700&&!att)edgeSoon('down')}
    jpSoon()},{passive:true});
  m.addEventListener('load',e=>{if(e.target&&e.target.tagName==='IMG')bottom()},true);
  if(window.ResizeObserver){const ro=new ResizeObserver(bottomSoon);ro.observe(m);m.__ro=ro}
  if(window.MutationObserver){const mo=new MutationObserver(()=>{bottomSoon();if(!eq)eq=requestAnimationFrame(()=>{eq=0;if(m.isConnected&&m.querySelector(':scope>.loadmore.auto')&&m.scrollHeight<=m.clientHeight+40&&!m.querySelector('.skel'))edgeSoon('up')})});mo.observe(m,{childList:true,subtree:true});m.__mo=mo}
  requestAnimationFrame(bottom);setTimeout(bottom,250);setTimeout(bottom,900)}
/* v1.20.6 window helpers */
function isAttached(chId){const c=chId?{id:chId}:ctxInfo(ICH.route);if(!c||!c.id)return true;const v=viewOf(c.id);return v.hi==null&&blockFor(c.id).joined}
let edgeQ=0;const edgeSoon=dir=>{if(edgeQ)return;edgeQ=requestAnimationFrame(()=>{edgeQ=0;try{dir==='up'?Chat.loadUp():Chat.loadDown()}catch(e){console.warn('[chat] load',e)}})};
let jpQ=0;const jpSoon=()=>{if(!jpQ)jpQ=requestAnimationFrame(()=>{jpQ=0;updateJP()})};
/* "You're Viewing Older Messages · Jump To Present": while an older stretch is shown, or you're well above the newest */
function updateJP(){const m=document.getElementById('msgs'),bar=document.getElementById('jumpPresent');if(!m||!bar)return;
  {const c=ctxInfo(ICH.route);if(c&&c.id&&m.__restored!==false){const v=viewOf(c.id);if(m.__pin!==false&&isAttached(c.id)){v.anchor=null;if(m.__pin){if(!bar.hidden)bar.hidden=true;return}}else{const a=anchorOf(m);if(a&&a.n.dataset.mid)v.anchor={id:a.n.dataset.mid,off:a.off}}}}
  const far=m.scrollHeight-m.scrollTop-m.clientHeight>Math.max(1200,m.clientHeight*2),show=!isAttached()||far;if(bar.hidden!==!show)bar.hidden=!show}
let upBusy=false,downBusy=false;
Chat.loadUp=function(){const c=ctxInfo(ICH.route);if(!c||!c.id)return false;const {B,inB,list,v}=viewList(c);if(!list.length)return false;
  const i=inB.indexOf(list[0]);
  if(i>0){v.lo=inB[Math.max(0,i-STEP)].at;const n=inB.filter(x=>x.at>=v.lo&&(v.hi==null||x.at<=v.hi));
    if(n.length>MAX_N){v.hi=n[MAX_N-1].at;const m=$('#msgs');if(m)m.__pin=false}relist();return true}
  const RM=RMo();if(RM&&RM.isLoaded(c.id)&&!B.start&&!upBusy){upBusy=true;
    RM.older(c.id).then(ok=>{upBusy=false;if(ok&&ctxInfo(ICH.route).id===c.id)Chat.loadUp()},()=>{upBusy=false})}
  return false};
Chat.loadDown=function(){const c=ctxInfo(ICH.route);if(!c||!c.id)return false;const {B,inB,list,v,attached}=viewList(c);if(!list.length||attached)return false;
  const i=inB.indexOf(list[list.length-1]);
  if(i>=0&&i<inB.length-1){const j=Math.min(inB.length-1,i+STEP);v.hi=(j>=inB.length-1&&B.joined)?null:inB[j].at;
    const n=inB.filter(x=>(v.lo==null||x.at>=v.lo)&&(v.hi==null||x.at<=v.hi));if(n.length>MAX_N)v.lo=n[n.length-MAX_N].at;relist();return true}
  if(B.joined){v.hi=null;relist();return true}
  const RM=RMo();if(RM&&!downBusy){downBusy=true;RM.newer(c.id).then(ok=>{downBusy=false;if(ok&&ctxInfo(ICH.route).id===c.id)Chat.loadDown()},()=>{downBusy=false})}
  return false};
/* v1.9.5: the list is patched, not rebuilt. Every top-level row has a key (message id, date, ...) and keeps its DOM node
   while its html is unchanged, so pictures are never re-decoded (that collapsed them to 0px for a moment and threw you
   up the chat), the hover toolbar and an open edit box survive, and a new message only adds one node. When you have
   scrolled up, the first message on screen stays exactly where it was (older messages loading above, edits, reactions). */
function rowKey(n,i){if(n.nodeType!==1)return '#'+i;const d=n.dataset||{};if(d.mid)return 'm:'+d.mid;const c=n.className||'';
  if(/\bdsep\b/.test(c))return 'd:'+n.textContent;if(/\bhidden-row\b/.test(c)){const b=n.querySelector('[data-id]');return 'h:'+(b?b.dataset.id:i)}
  const k=(/\b(newsep|loadmore|loadnewer|intro|skel|typing|msg-end)\b/.exec(c)||[])[1];return k?'k:'+k:'x:'+c+':'+i}
/* v1.20: each row remembers the html it was made from (its "piece"), so an unchanged row is recognised without parsing
   or serialising anything */
function rowKeyStr(p,i){const t=p.st||'',mid=/\sdata-mid="([^"]*)"/.exec(t);if(mid)return 'm:'+mid[1];const c=(/\sclass="([^"]*)"/.exec(t)||[])[1]||'';
  if(/\bdsep\b/.test(c))return 'd:'+String(p.inner||'').replace(/<[^>]*>/g,'');if(/\bhidden-row\b/.test(c)){const b=/data-id="([^"]*)"/.exec(p.inner||'');return 'h:'+(b?b[1]:i)}
  const k=(/\b(newsep|loadmore|loadnewer|intro|skel|typing|msg-end)\b/.exec(c)||[])[1];return k?'k:'+k:'x:'+c+':'+i}
function stampRows(m,html){const kids=m.children;
  if(html!=null&&ICH.splitTop){const ps=(ICH.splitTop(html)||[]).filter(p=>p.el);if(ps.length===kids.length){for(let i=0;i<kids.length;i++){kids[i].__sig=ps[i].s;kids[i].__rk=rowKeyStr(ps[i],i)}return}}
  [...kids].forEach(n=>{if(n.__sig==null)n.__sig=n.__rawSig||n.outerHTML})}
function anchorOf(m){const top=m.getBoundingClientRect().top;for(const n of m.children){if(!n.dataset||!n.dataset.mid)continue;const r=n.getBoundingClientRect();if(r.bottom>top+1)return {n,off:r.top-top}}return null}
/* v1.17: a row with a video playing in an embed (js/features/embeds.js) is updated in place instead of replaced, so a
   reaction, an edit or the timestamp updating doesn't restart the video (an iframe reloads whenever it is moved or replaced) */
function sameNode(a,b){if(a.nodeType!==b.nodeType||a.nodeName!==b.nodeName)return false;if(a.nodeType!==1)return true;
  if(a.getAttribute('data-ek')!==b.getAttribute('data-ek'))return false;return (a.classList[0]||'')===(b.classList[0]||'')}
function morph(a,b){if(!sameNode(a,b))return false;if(a.nodeType!==1){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return true}
  if(a.classList.contains('emb-live')&&!a.classList.contains('stopped'))return true;if(!a.querySelector('.emb-live'))return false;
  [...a.attributes].forEach(x=>{if(!b.hasAttribute(x.name))a.removeAttribute(x.name)});[...b.attributes].forEach(x=>{if(a.getAttribute(x.name)!==x.value)a.setAttribute(x.name,x.value)});
  const olds=[...a.childNodes];let oi=0;
  for(const nn of [...b.childNodes]){let j=oi;while(j<olds.length&&!sameNode(olds[j],nn))j++;
    if(j>=olds.length){a.insertBefore(nn,olds[oi]||null);continue}
    for(let k=oi;k<j;k++)olds[k].remove();const o=olds[j];oi=j+1;
    if(o.nodeType===1&&o.outerHTML===nn.outerHTML)continue;if(!morph(o,nn))a.replaceChild(nn,o)}
  for(let k=oi;k<olds.length;k++)olds[k].remove();return true}
function patchList(m,html){const ps=ICH.splitTop&&ICH.splitTop(html);if(!ps)return patchListFull(m,html);
  const olds=new Map();[...m.children].forEach((n,i)=>{const k=n.__rk||rowKey(n,i);if(!olds.has(k))olds.set(k,n);else n.remove()});
  const keep=new Set(),made=[];let ref=m.firstChild,ei=0;
  for(const p of ps){if(!p.el)continue;const i=ei++,k=rowKeyStr(p,i),sig=p.s,o=olds.get(k);let use;
    if(o&&o.__sig===sig&&!keep.has(o))use=o;
    else{const nn=ICH.htmlNode(sig);if(!nn||nn.nodeType!==1){made.forEach(x=>x.remove());return patchListFull(m,html)}nn.__sig=sig;nn.__rk=k;made.push(nn);
      if(o&&!keep.has(o)&&o.querySelector&&o.querySelector('.emb-live')&&morph(o,nn)){use=o;use.__sig=sig;use.__rk=k;if(o===hoverMsg)setTimeout(()=>ensureToolbar(o),0)}else use=nn}
    keep.add(use);if(use!==ref)m.insertBefore(use,ref);else ref=ref.nextSibling;ref=use.nextSibling}
  [...m.childNodes].forEach(n=>{if(!keep.has(n))n.remove()})}
function patchListFull(m,html){const t=document.createElement('template');t.innerHTML=html;const olds=new Map();[...m.children].forEach((n,i)=>{const k=rowKey(n,i);if(!olds.has(k))olds.set(k,n);else n.remove()});
  const keep=new Set();let ref=m.firstChild;
  [...t.content.childNodes].forEach((nn,i)=>{if(nn.nodeType!==1){return}const k=rowKey(nn,i),sig=nn.outerHTML,o=olds.get(k);let use;
    if(o&&o.__sig===sig&&!keep.has(o))use=o;
    else if(o&&!keep.has(o)&&o.querySelector&&o.querySelector('.emb-live')&&morph(o,nn)){use=o;use.__sig=sig;if(o===hoverMsg)setTimeout(()=>ensureToolbar(o),0)}
    else{use=nn;use.__sig=sig}keep.add(use);
    if(use!==ref)m.insertBefore(use,ref);else ref=ref.nextSibling;ref=use.nextSibling});
  [...m.childNodes].forEach(n=>{if(!keep.has(n))n.remove()})}
function repaint(m,c){const att=isAttached(c&&c.id);let pin=m.__pin!==undefined?m.__pin:m.scrollHeight-m.scrollTop-m.clientHeight<60;if(!att)pin=false;
  if(pin&&c&&c.id){const v=viewOf(c.id);if(v.lo!=null&&S().messages(c.id).filter(x=>x.at>=v.lo).length>defN()+STEP*2)v.lo=null}
  const a=pin?null:anchorOf(m);
  /* v1.21.3: while a video in this list is full screen, the list waits: redrawing would take the video out of the page for a
     moment, and the browser leaves full screen when that happens (videos "kicked you out" after a few seconds). js/features/
     media.js redraws as soon as you leave full screen. */
  {const fe=document.fullscreenElement||document.webkitFullscreenElement;if(fe&&m.contains(fe)){m.__fsLater=true;return}}
  const html=listHtml(c);if(html===m.__html&&m.children.length)return;m.__html=html;
  if(!m.children.length||m.querySelector(':scope>.skel')){m.innerHTML=html;stampRows(m,html)}else{patchList(m,html);stampRows(m)}
  if(ICH.Media)try{ICH.Media.hydrate(m)}catch(_){}
  if(pin){m.scrollTop=m.scrollHeight;m.__pin=true}
  else if(a&&a.n.isConnected){const top=m.getBoundingClientRect().top;m.scrollTop+=a.n.getBoundingClientRect().top-top-a.off}
  jpSoon()}
setInterval(()=>{const m=document.getElementById('msgs');if(m&&m.querySelector('.msg.sending'))try{repaint(m,ctxInfo(ICH.route))}catch(_){}},15000);
Chat.repaint=repaint;Chat.recomposer=()=>{if(document.getElementById('composerWrap'))recomposer()};
function relist(){const c=ctxInfo(ICH.route),m=$('#msgs');if(!m)return;repaint(m,c);const e=$('#editBox');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}}
function recomposer(){const c=ctxInfo(ICH.route),w=$('#composerWrap');if(!w)return;const v=($('#composer')||{}).value||'';w.innerHTML=w.__h=composerHtml(c);bindComposer($('#page'),c);if($('#composer')){$('#composer').value=v}}
/* v1.19: attaching a photo froze the page: it was read, decoded, resized and re-encoded in one go on the main thread.
   Now the browser decodes it in the background (createImageBitmap) and encodes it in the background (toBlob). */
function shrinkImage(f){
  const fallback=()=>new Promise((res,rej)=>{const fr=new FileReader();fr.onerror=rej;fr.onload=()=>{const im=new Image();im.onerror=rej;im.onload=()=>res(im);im.src=fr.result};fr.readAsDataURL(f)});
  const decode=typeof createImageBitmap==='function'?createImageBitmap(f).catch(fallback):fallback();
  return decode.then(im=>{const W=im.width,H=im.height;if(!W||!H)throw new Error('empty');const r=Math.min(1,1100/W),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(W*r));cv.height=Math.max(1,Math.round(H*r));
    cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);try{im.close&&im.close()}catch(_){}
    return new Promise((res,rej)=>{const done=src=>res({type:'image',src,name:f.name,w:cv.width,h:cv.height});
      if(!cv.toBlob)return done(cv.toDataURL('image/jpeg',.82));
      cv.toBlob(b=>{if(!b)return done(cv.toDataURL('image/jpeg',.82));const fr=new FileReader();fr.onload=()=>done(fr.result);fr.onerror=rej;fr.readAsDataURL(b)},'image/jpeg',.82)})})}
function addFiles(files){
  const c=ctxInfo(ICH.route);if(c.ch&&!S().can(c.ch.serverId,S().meId(),'attachFiles'))return ICH.toast('You do not have permission to attach files here.','err');
  /* the picture checker loads once the page is idle, so the attachment shows first */
  if(ICH.Safety&&files.some(f=>/^image\//.test(f.type))){const idle=window.requestIdleCallback||(fn=>setTimeout(fn,400));idle(()=>{try{ICH.Safety.load().catch(()=>{})}catch(_){}},{timeout:2500})}/* v1.11: start loading the image checker while you type */
  /* v1.21.3: up to 10 attachments in one message, like Discord (only the first 5 were taken before: the rest were dropped) */
  const room=10-st.pending.length;if(files.length>room)ICH.toast(room>0?'You can attach up to 10 files. The first '+room+' were added.':'You can attach up to 10 files.','err');
  files.slice(0,Math.max(0,room)).forEach(f=>{
    const own=String(S().meId())===String(ICH.SUPER_ID||'3000');/* v1.21.3: the owner uploads any size */
    const mb=S().limit('uploadMB');if(!own&&f.size>mb*1048576)return ICH.toast(f.name+' is larger than your '+mb+' MB upload limit'+(mb<100?' (Nitro raises it to 100 MB)':''),'err');
    /* v1.15: GIFs keep their animation, and videos, audio and any other file can be sent (js/db/files.js) */
    const FL=ICH.Files,kind=FL?FL.kindOf(f):'file';
    if(kind==='gif'||!/^image\/(png|jpe?g|webp)$/.test(f.type)){
      if(!FL)return ICH.toast('Files can’t be sent here.','err');
      if(f.size>(FL.maxFor?FL.maxFor():FL.MAX))return ICH.toast(f.name+' is larger than '+(own?'5 GB':Math.round((FL.maxFor?FL.maxFor():FL.MAX)/1048576)+' MB')+', the most one file can be.','err');
      if(st.pending.length>=10)return ICH.toast('You can attach up to 10 files.','err');
      const a={type:kind,up:FL.stage(f),name:String(f.name||'file').slice(0,120),size:f.size,mime:String(f.type||'').slice(0,100)};st.pending.push(a);repend();
      if(ICH.Media&&kind!=='file'){a.probing=ICH.Media.probe(a).then(()=>{a.probing=null;if(st.pending.includes(a))repend()})}
      return}
    if(/^image\/(png|jpe?g|webp|gif)$/.test(f.type)){if(st.pending.length>=10)return ICH.toast('You can attach up to 10 files.','err');
      const a={type:'image',name:f.name,preview:null,shrinking:null};try{a.preview=URL.createObjectURL(f)}catch(_){}
      a.shrinking=shrinkImage(f).then(x=>{a.src=x.src;a.w=x.w;a.h=x.h;a.shrinking=null;if(st.pending.includes(a))repend()},()=>{a.shrinking=null;const i=st.pending.indexOf(a);if(i>=0){st.pending.splice(i,1);dropPreview(a);repend()}ICH.toast('Could not read '+f.name,'err')});
      st.pending.push(a);repend()}
  });
}
Chat.addFiles=files=>{if(document.getElementById('composer'))addFiles(files)};
Chat.room=()=>10-st.pending.length;/* v1.30.0: how many more attachments fit (the camera asks) */
Chat.lastPending=()=>st.pending[st.pending.length-1]||null;
function bindSearch(c){if(ICH.MsgSearch)return ICH.MsgSearch.bind(c);const i=$('#chatSearch');if(!i)return;i.onkeydown=e=>{if(e.key==='Enter'&&i.value.trim())searchPop(i,c,i.value.trim())};}
/* v1.20.6: search looks further back than what's loaded: older messages are read from the database 200 at a time (up to
   about 2,000 back) until 25 matches turn up; clicking a result jumps there and loads the messages around it */
const plainOf=m=>(ICH.Mentions?ICH.Mentions.plain(m.text||''):(m.text||''));
let searchRun=0;
function searchPop(anchor,c,q){const run=++searchRun,ql=q.toLowerCase(),seen=new Set(),res=[];
  const hit=m=>m&&!seen.has(m.id)&&!m.sys&&!(ICH.Vus&&ICH.Vus.isMsg(m))&&!S().hiddenKind(m)&&plainOf(m).toLowerCase().includes(ql);
  S().messages(c.id).slice().reverse().forEach(m=>{if(res.length<25&&hit(m)){seen.add(m.id);res.push(m)}});
  const mark=t=>esc(t).replace(new RegExp(esc(ql).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),x=>'<mark>'+x+'</mark>');
  const rows=()=>res.slice().sort((a,b)=>b.at-a.at).map(m=>'<div class="sres" data-act="jumpTo" data-id="'+esc(m.id)+'">'+ui.avatar(S().user(m.authorId),24,{deco:false})+'<div><b>'+esc(S().displayName(m.authorId))+'</b> <small>'+ICH.stamp(m.at)+'</small><p>'+mark(plainOf(m))+'</p></div></div>').join('');
  const draw=(busy)=>'<div class="spop"><b>'+res.length+(busy?'+':'')+' result'+(res.length===1?'':'s')+'</b>'+(res.length?rows():busy?'':ui.empty('search','Nothing found','Try a different keyword.'))+
    (busy?'<div class="loadmore auto"><span class="spin"></span>Searching older messages…</div>':'')+'</div>';
  const RM=RMo(),deep=RM&&RM.scan&&RM.isLoaded(c.id)&&!blockFor(c.id).start;
  ICH.popout.open(draw(deep),anchor,{place:'left',cls:'searchpop'});
  if(!deep)return;
  const put=busy=>{if(run!==searchRun)return;const el=document.querySelector('.searchpop .spop');if(el)el.outerHTML=draw(busy)};
  (async()=>{const B0=blockFor(c.id);let before=isFinite(B0.lo)?B0.lo:Math.round(Date.now()+6e4),read=0;
    try{while(run===searchRun&&res.length<25&&read<2000){const page=await RM.scan(c.id,before,200);if(run!==searchRun)return;if(!page.length)break;read+=page.length;
        page.forEach(m=>{if(res.length<25&&hit(m)){seen.add(m.id);res.push(m)}});const lo=page[page.length-1].at;if(!(lo<before)||page.length<200)break;before=lo;put(true)}}
    catch(e){console.warn('[chat] search',e)}put(false)})()}
/* ---------- actions ---------- */
A.sendMsg=()=>{
  const c=ctxInfo(ICH.route),t=$('#composer');if(!t)return;
  if(!t.value.trim()&&!st.pending.length)return;/* Discord: Enter on an empty box does nothing */
  if(!isAttached())A.jumpPresent();
  {const ml=$('#msgs');if(ml){ml.__pin=true;ml.__jump=false}}/* sending always takes you to your new message */
  /* v1.15: uploaded GIFs and videos are checked like pictures (their first frame), after their details are read */
  {const busy=on=>{const b=document.querySelector('.composer .sendbtn');if(b)b.classList.toggle('busy',on)};
    const pr=st.pending.filter(a=>a.probing||a.shrinking);if(pr.length){if(st.mwait)return;st.mwait=true;busy(true);Promise.all(pr.map(a=>(a.probing||a.shrinking).catch(()=>{}))).then(()=>{st.mwait=false;busy(false);A.sendMsg()});return}
    const vis=st.pending.filter(a=>a.up&&(a.type==='gif'||a.type==='video')&&a.sv===undefined);/* v1.24.0: several moments, not just the first frame */
    if(vis.length&&ICH.Safety&&!st.mscan){st.mscan=true;busy(true);const ch0=c.id;
      ICH.Safety.scanMoving(vis.map(a=>({type:a.type,thumb:a.thumb,url:(ICH.Files.stagedOf(a.up)||{}).url})),t.value).then(r=>{const v=String(r||'').split(',');vis.forEach((a,i)=>a.sv=v[i]||'')},()=>vis.forEach(a=>a.sv='')).then(()=>{st.mscan=false;busy(false);if(ctxInfo(ICH.route).id===ch0)A.sendMsg()});return}
    if(st.mscan)return}
  const imgs=st.pending.filter(a=>a.type==='image'&&a.src);
  if(imgs.length&&ICH.Safety&&!st.scanning&&st.scan===undefined){st.scanning=true;const btn=document.querySelector('.composer .sendbtn');if(btn)btn.classList.add('busy');
    const ch0=c.id;ICH.Safety.scanList(imgs.map(a=>a.src),t.value).then(scan=>{st.scanning=false;if(ctxInfo(ICH.route).id!==ch0){st.scan=undefined;return}st.scan=scan||null;const b2=document.querySelector('.composer .sendbtn');if(b2)b2.classList.remove('busy');A.sendMsg()},()=>{st.scanning=false;st.scan=null;A.sendMsg()});return}
  if(st.scanning)return;
  const scan=st.scan||null;st.scan=undefined;
  const att=st.pending.filter(a=>!(a.type==='image'&&!a.up&&!a.src)).map(a=>{const o=Object.assign({},a);delete o.thumb;delete o.probing;delete o.preview;delete o.shrinking;return o});
  const r=S().sendMessage(c.id,{text:t.value,replyTo:st.replyTo,attach:att,mentionReply:st.replyTo?st.replyMention:undefined,scan});
  if(!r.ok&&!r.undeliverable)return ICH.toast(r.error,'err');
  if(r.ok&&r.message&&ICH.Media&&ICH.MODE!=='online')ICH.Media.commitLocal(r.message);
  st.pending.forEach(dropPreview);t.value='';st.replyTo=null;st.pending=[];ICH.IDB.del('drafts',S().meId()+':'+c.id);recomposer();
  const m=$('#msgs');if(m){m.__pin=true;m.scrollTop=m.scrollHeight;requestAnimationFrame(()=>{m.__pin=true;m.scrollTop=m.scrollHeight})}
  if(r.ok)Chat.simReply(c.id);
};
A.attach=()=>{const f=$('#fileIn');f&&f.click()};
/* v1.19.4 Discord's message box: a gift button (Nitro as a gift goes through Suki, like every purchase) and an apps menu */
A.giftHere=()=>{if(ICH.noPayments)ICH.noPayments('Nitro as a gift');else ICH.go('nitro')};
A.appsMenu=el=>ICH.menu.openFor(el,[{header:'Apps'},{label:'Create Poll',icon:'chart',onClick:()=>A.createPoll&&A.createPoll()},{label:'Upload a File',icon:'upload',onClick:()=>A.attach()},ICH.Camera&&ICH.Camera.ok()&&{label:'Take a Photo',icon:'camera',onClick:()=>ICH.Camera.open()},{label:'GIFs',icon:'gif',onClick:()=>A.picker(document.querySelector('.composer [data-tab=gif]')||el)},{label:'Stickers',icon:'smile',onClick:()=>A.picker(document.querySelector('.composer [data-tab=sticker]')||el)}],{up:true,align:'right',cls:'plusmenu'});
A.rmPending=el=>{const a=st.pending.splice(+el.dataset.id,1)[0];dropPreview(a);repend()};
/* look at an attachment before sending it: every picture you've attached, with arrows between them */
A.viewPending=el=>{const i=+el.dataset.id,imgs=st.pending.map((a,j)=>({a,j})).filter(o=>o.a.type==='image'&&(o.a.preview||o.a.src));if(!imgs.length)return;
  const at=Math.max(0,imgs.findIndex(o=>o.j===i));const list=imgs.map(o=>({src:o.a.preview||o.a.src,kind:'image',name:o.a.name||''}));
  ICH.Viewer.open({src:list[at].src,kind:'image',name:list[at].name,list,index:at})};
A.replyMsg=async el=>{const id=el.dataset.id;
  /* not loaded (any more): read that one message */
  if(!S().setReplySrc(id)){const c=ctxInfo(ICH.route),RM=RMo();let x=null;if(RM&&c&&c.id)try{x=await RM.getT('messages/'+c.id+'/'+id,8000)}catch(_){}
    const r=x&&x.senderId!=null&&RM.rowOf?RM.rowOf(c.id,id,x):null,n=ctxInfo(ICH.route);if(!r)return ICH.toast('Couldn\u2019t load that message to reply to it.','err');if(!n||n.id!==c.id)return;
    S().replySrc={id,authorId:r.authorId,text:r.text||''}}
  st.replyTo=id;st.replyMention=true;recomposer();const t=$('#composer');t&&t.focus()};
A.toggleReplyMention=()=>{st.replyMention=!st.replyMention;recomposer();const t=$('#composer');t&&t.focus()};
A.cancelReply=()=>{st.replyTo=null;recomposer()};
/* v1.21: GIFs, stickers and voice messages sent while replying go out as replies (peek = read without clearing) */
Chat.takeReply=peek=>{const o=st.replyTo?{replyTo:st.replyTo,mentionReply:st.replyMention}:{};if(!peek&&st.replyTo){st.replyTo=null;recomposer()}return o};
Chat.putReply=o=>{if(o&&o.replyTo&&!st.replyTo){st.replyTo=o.replyTo;st.replyMention=o.mentionReply!==false;recomposer()}};
A.loadOlder=()=>Chat.loadUp();
A.loadNewer=()=>Chat.loadDown();
const cssEsc=x=>window.CSS&&CSS.escape?CSS.escape(x):String(x).replace(/"/g,'\\"');
function flash(id){st.highlight=id;const t=$('[data-mid="'+cssEsc(id)+'"]');if(t)t.classList.add('hl');clearTimeout(flash._t);flash._t=setTimeout(()=>{st.highlight=null;const x=$('[data-mid="'+cssEsc(id)+'"]');x&&x.classList.remove('hl')},1800)}
/* v1.20.6 jump to any message, however old: the messages around it are loaded and shown; scroll up or down for more */
Chat.jump=async function(chId,id){const here=()=>{const c=ctxInfo(ICH.route);return c&&c.id===chId?c:null};
  const show=()=>{const c=here();if(!c)return false;const {B,inB,v}=viewList(c);const i=inB.findIndex(x=>x.id===id);if(i<0)return false;
    v.lo=inB[Math.max(0,i-25)].at;const j=i+25;v.hi=(j>=inB.length-1&&B.joined)?null:inB[j].at;
    const m=$('#msgs');if(m){m.__pin=false;m.__jump=true;clearTimeout(Chat.jump._j);Chat.jump._j=setTimeout(()=>{m.__jump=false;jpSoon()},900)}
    relist();const t=$('[data-mid="'+cssEsc(id)+'"]');if(!t)return false;t.scrollIntoView({block:'center'});if(m)m.__pin=false;flash(id);jpSoon();return true};
  if(show())return true;
  const RM=RMo();if(!RM){ICH.toast('Original message was deleted');return false}
  if(RM.isGone&&RM.isGone(id)){ICH.toast('Original message was deleted');return false}
  const tt=setTimeout(()=>ICH.toast('Loading that part of the chat…'),350);let r;try{r=await RM.around(chId,id)}finally{clearTimeout(tt)}
  if(!here())return false;
  if(!r||!r.ok){ICH.toast(r&&r.gone?'Original message was deleted':(r&&r.error)||'Couldn’t find that message.',r&&r.gone?undefined:'err');return false}
  return await new Promise(res=>requestAnimationFrame(()=>{const ok=show();if(!ok)ICH.toast('That message can’t be shown here.');res(ok)}))};
A.jumpTo=el=>{ICH.popout.close();const c=ctxInfo(ICH.route);if(!c||!c.id)return;Chat.jump(c.id,String(el.dataset.id))};
/* back to the newest messages */
A.jumpPresent=()=>{const c=ctxInfo(ICH.route);if(!c||!c.id)return;const v=viewOf(c.id);v.lo=v.hi=null;v.anchor=null;const RM=RMo();if(RM&&RM.present)RM.present(c.id);
  const m=$('#msgs');if(m){m.__jump=false;m.__pin=true}relist();if(m){m.scrollTop=m.scrollHeight;requestAnimationFrame(()=>{m.__pin=true;m.scrollTop=m.scrollHeight})}updateJP()};
/* v1.20.3: timed out, banned from chatting, or on a browser locked from ICH chat: you can't react either (not even +1 on a
   reaction that's already there; taking yours off still works). The emoji shakes and nothing happens. The rules refuse it too. */
const OFFS=()=>(ICH.CONFIG&&ICH.CONFIG.OFFICIAL_SERVER)||'ich';
function reactBlock(msgId){const m=ICH.IDB.get('messages',msgId),me=S().meId();if(!m||!me)return null;const sid=S().channelServerId?S().channelServerId(m.chId):null;if(!sid)return null;
  const ich=sid===OFFS(),staff=ich&&((S().isOwner&&S().isOwner(me))||S().can(sid,me,'administrator')||S().can(sid,me,'manageMessages'));if(staff)return null;
  if(S().isMuted&&S().isMuted(sid,me))return ich?'You’re timed out in Itsuki’s Chat Hub, so you can’t react right now.':'You’re timed out in this server, so you can’t react right now.';
  if(S().isBanned&&S().isBanned(sid,me))return 'You’re banned from chatting here, so you can’t react.';
  if(!ich)return null;
  /* v1.20.5: the same locks as the ICH message box. The browser remembers a suspended / banned / timed-out account that used it
     (ICH.chatLock), the database has the browser lock and the new-account wait (Guardian.whyNot) */
  const Rm=ICH.Remote,role=Rm&&Rm.isModId&&(Rm.isOwnerId(me)||Rm.isAdminId(me)||Rm.isModId(me));
  if(!role&&ICH.chatLock){const l=ICH.chatLock();if(l)return l.k==='net'?'Someone on your network was suspended, banned or timed out in Itsuki’s Chat Hub, so nobody here can react there right now.':(String(l.id)===String(me)?'Your account':'An account used on this browser')+(l.k==='susp'?' is suspended':l.k==='ban'?' is banned from ICH chat':' is timed out')+', so you can’t react in Itsuki’s Chat Hub from this browser.'}
  const G=ICH.Guardian;if(G&&G.whyNot){const w=G.whyNot();if(w)return w.replace(/can’t chat in ICH/,'can’t chat or react in ICH')}
  return null}
ICH.reactBlock=reactBlock;
let rbT=0;function shakeNo(el,why){if(el){el.classList.remove('rx-no');void el.offsetWidth;el.classList.add('rx-no');setTimeout(()=>el.classList.remove('rx-no'),600)}
  if(why&&Date.now()-rbT>8000){rbT=Date.now();ICH.toast(why,'err')}}
ICH.reactShake=shakeNo;
{const St=S(),_t=St.toggleReaction;St.toggleReaction=function(id,emoji){const m=ICH.IDB.get('messages',id),had=m&&((m.reactions||{})[emoji]||[]).includes(St.meId());
  if(!had){const w=reactBlock(id);if(w){setTimeout(()=>shakeNo(null,w),0);return {ok:false,blocked:true,error:w}}}return _t.apply(this,arguments)}}
A.react=el=>{const m=ICH.IDB.get('messages',el.dataset.id),had=m&&(m.reactions[el.dataset.e]||[]).includes(S().meId());const r=S().toggleReaction(el.dataset.id,el.dataset.e);if(r&&r.blocked)return shakeNo(el,r.error);if(r&&!r.ok)return ICH.toast(r.error,'err');if(!had)pushRecent(el.dataset.e)};
A.quickReact=el=>{const r=S().toggleReaction(el.dataset.id,el.dataset.e);if(r&&r.blocked)return shakeNo(el,r.error);if(r&&!r.ok)return ICH.toast(r.error,'err');pushRecent(el.dataset.e)};
A.reactPick=el=>{const id=el.dataset.id;const menu=ICH.popout.open('<div class="qreact">'+QUICK.concat(EMOJI.slice(0,10)).map(e=>'<button data-e="'+e+'" aria-label="'+e+'">'+e+'</button>').join('')+'</div>',el,{place:'top',cls:'qpop'});
  ICH.on(menu,'click','button',b=>{const r=S().toggleReaction(id,b.dataset.e);if(r&&r.blocked)return shakeNo(b,r.error);ICH.popout.close();if(r&&!r.ok)ICH.toast(r.error,'err');else pushRecent(b.dataset.e)})};
A.spoiler=el=>el.classList.toggle('shown');
/* v1.15.3: the viewer (js/features/gifs.js): no close button, click off the picture to close; Download underneath */
A.lightbox=el=>{const m=el.dataset.mid&&ICH.IDB.get('messages',el.dataset.mid),imgs=m?(m.attach||[]).filter(a=>a.type==='image'&&a.src):[],a=imgs[+el.dataset.i||0];
  /* v1.21.3: a message with several pictures opens as a gallery (only the ones you can see: not hidden as sensitive) */
  const S2=ICH.Safety,vis=imgs.map((x,i)=>({x,i})).filter(o=>!S2||!S2.state||S2.state(m,o.i,o.x.src)==='ok'||o.x.src===el.dataset.src);
  const list=vis.map(o=>({src:o.x.src,kind:'image',name:o.x.name||''})),at=Math.max(0,vis.findIndex(o=>o.i===(+el.dataset.i||0)));
  ICH.Viewer.open({src:el.dataset.src,kind:'image',name:a&&a.src===el.dataset.src?a.name:'',list,index:at})};
/* a GIPHY GIF in a message opens in the viewer too */
A.gifView=el=>{const box=el.closest('.gifimg');if(!box||box.classList.contains('gif-dead'))return;const im=box.querySelector('img');if(!im)return;
  const mk=box.dataset.mk||'',i=mk.lastIndexOf(':'),m=i>0?ICH.IDB.get('messages',mk.slice(0,i)):null,a=m?(m.attach||[])[+mk.slice(i+1)]:null;
  ICH.Viewer.open({src:im.currentSrc||im.src,kind:'gif',name:a&&a.title||im.alt||'GIF',a:a&&a.type==='gif'?a:null,m})};
A.cancelEdit=()=>{st.editing=null;relist()};
A.saveEdit=()=>{const e=$('#editBox');if(!e)return;const r=S().editMessage(st.editing,e.value);if(!r.ok)return ICH.toast(r.error,'err');st.editing=null};
document.addEventListener('keydown',e=>{if(e.target.id==='editBox'){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();A.saveEdit()}if(e.key==='Escape'){e.stopPropagation();A.cancelEdit()}}},true);
A.fwdMsg=el=>{const m=ICH.IDB.get('messages',el.dataset.id);if(!m)return;const dms=S().dms().filter(d=>d.id!==m.chId);
  ICH.menu.openFor(el,[{header:'Forward to...'}].concat(dms.slice(0,8).map(d=>({label:S().dmTitle(d),icon:'forward',onClick:()=>{const r=S().sendMessage(d.id,{text:'\u21AA\uFE0F Forwarded: '+(m.text||'(attachment)'),attach:m.attach});ICH.toast(r.ok?'Forwarded to '+S().dmTitle(d):r.error,r.ok?'ok':'err')}}))),{up:true,align:'right'})};
async function confirmDelete(id,skip){const m=ICH.IDB.get('messages',id);if(!m)return;
  if(!skip&&!m.failed&&!(await ICH.modal.confirm({title:'Delete Message',text:'Are you sure you want to delete this message?',ok:'Delete',danger:true})))return;
  const r=S().deleteMessage(id);if(!r.ok)ICH.toast(r.error,'err')}
function msgMenu(id,x,y,anchor){
  const m=ICH.IDB.get('messages',id);if(!m)return;const me=S().meId(),sid=S().channelServerId(m.chId),mine=m.authorId===me;
  if(m.failed)return failMenu(id,x,y,anchor);
  const canDel=mine||(S().canDeleteMsg?S().canDeleteMsg(m):(sid&&S().can(sid,me,'manageMessages'))),canPin=!sid||S().can(sid,me,'manageMessages');
  const items=[{label:'Add Reaction',icon:'react',sub:recent().concat(QUICK.filter(e=>!recent().includes(e))).slice(0,8).map(e=>({label:emoName(e),labelHtml:ICH.emojiHtml?ICH.emojiHtml(e):null,onClick:()=>{S().toggleReaction(id,e);pushRecent(e)}}))},
    mine&&{label:'Edit Message',icon:'edit',onClick:()=>A.editMsg({dataset:{id}})},
    {label:'Reply',icon:'reply',onClick:()=>A.replyMsg({dataset:{id}})},{label:'Forward',icon:'forward',onClick:()=>A.fwdMsg({dataset:{id},getBoundingClientRect:()=>({left:x,right:x,top:y,bottom:y,width:0,height:0})})},{sep:1},
    ICH.Polls&&ICH.Polls.of(m)&&{label:'View Votes',icon:'chart',onClick:()=>ICH.Polls.viewVotes(id)},/* v1.22.5: anyone can see who voted */
    {label:'Copy Text',icon:'copy',disabled:!m.text,onClick:()=>ICH.copy((ICH.emojiPlain||String)(ICH.Mentions?ICH.Mentions.plain(m.text,'username'):m.text)).then(()=>ICH.toast('Copied text','ok'))},
    {label:m.pinned?'Unpin Message':'Pin Message',icon:'pin',disabled:!canPin,onClick:()=>A.pinMsg({dataset:{id}})},
    {label:S().isBookmarked(id)?'Remove Bookmark':'Bookmark Message',icon:'bookmark',onClick:()=>A.bookmarkMsg({dataset:{id}})},
    {label:'Mark Unread',icon:'markunread',onClick:()=>A.markUnread({dataset:{id}})},
    {label:'Copy Message Link',icon:'link',onClick:()=>A.copyMsgLink({dataset:{id}})},{sep:1},
    canDel&&{label:'Delete Message',icon:'trash',danger:true,onClick:()=>confirmDelete(id,false)},
    !mine&&{label:'Report Message',icon:'flag',danger:true,onClick:()=>ICH.Reports?ICH.Reports.open('m',id):ICH.toast('Reports need the online site.')},{sep:1},{label:'Copy Message ID',icon:'id',onClick:()=>A.copyMsgId({dataset:{id}})}];
  anchor?ICH.menu.openFor(anchor,items,{align:'right'}):ICH.menu.open(items,x,y);
}
function failMenu(id,x,y,anchor){const items=[{header:'Message failed to send'},{label:'Retry',icon:'reply',onClick:()=>A.retryMsg({dataset:{id}})},{label:'Delete Message',icon:'trash',danger:true,onClick:()=>confirmDelete(id,true)}];anchor?ICH.menu.openFor(anchor,items,{align:'left'}):ICH.menu.open(items,x,y)}
A.failMenu=el=>failMenu(el.dataset.id,0,0,el);
A.retryMsg=el=>{const r=S().retryMessage(el.dataset.id);if(r.ok)ICH.toast('Message sent','ok')};
A.dismissNotice=el=>S().dismissNotice(el.dataset.id);
A.editMsg=el=>{st.editing=el.dataset.id;relist()};
A.deleteMsg=(el,e)=>confirmDelete(el.dataset.id,!!(e&&e.shiftKey)||shiftHeld);
A.pinMsg=el=>{const r=S().togglePin(el.dataset.id);if(r&&!r.ok)ICH.toast(r.error,'err')};
A.copyMsgId=el=>ICH.copy(el.dataset.id).then(()=>ICH.toast('Copied Message ID','ok'));
A.copyMsgLink=el=>{const m=ICH.IDB.get('messages',el.dataset.id);ICH.copy(location.href.split('#')[0]+'#/'+(ICH.route.page==='server'?'server/'+ICH.route.a+'/'+m.chId:'dm/'+m.chId)+'?m='+el.dataset.id).then(()=>ICH.toast('Copied Message Link','ok'))};
A.markUnread=el=>{const m=ICH.IDB.get('messages',el.dataset.id);if(!m)return;S().markUnread(m.chId,m.at);st.unreadFrom=m.at-1;ICH.toast('Marked as unread','ok')};
A.bookmarkMsg=el=>{const on=S().toggleBookmark(el.dataset.id);ICH.toast(on?'Bookmarked':'Bookmark removed','ok');if(hoverMsg){const t=hoverMsg.querySelector('.mtool');t&&(t.dataset.stale=1);ensureToolbar(hoverMsg)}};
A.toggleHidden=el=>{const k=el.dataset.id;st.shownHidden.has(k)?st.shownHidden.delete(k):st.shownHidden.add(k);relist()};
A.unblockUser=el=>{S().unblock(el.dataset.id);ICH.toast('Unblocked '+S().displayName(el.dataset.id),'ok')};
/* long-press (touch) on a failed message opens its options, like "Hold for options" */
(function(){let t=null;document.addEventListener('pointerdown',e=>{const f=e.target.closest&&e.target.closest('.msg.failed');if(!f||e.pointerType==='mouse')return;t=setTimeout(()=>{failMenu(f.dataset.mid,e.clientX,e.clientY)},500)});['pointerup','pointercancel','pointermove'].forEach(ev=>document.addEventListener(ev,()=>clearTimeout(t)))})();
/* keyboard alternatives: focus the list (Tab), move with arrows; R reply, E edit, P pin, F forward, + react, Delete (Shift = no confirm), Enter = menu */
document.addEventListener('keydown',e=>{const msgs=e.target.closest&&e.target.closest('.msgs');if(!msgs||e.target.tagName==='TEXTAREA'||e.target.tagName==='INPUT')return;
  const all=[...msgs.querySelectorAll('.msg[data-mid]')];let cur=e.target.closest('.msg[data-mid]');
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();let i=cur?all.indexOf(cur):all.length;i=e.key==='ArrowUp'?Math.max(0,i-1):Math.min(all.length-1,i+1);const n=all[i];if(n){n.focus();n.scrollIntoView({block:'nearest'})}return}
  if(!cur)return;const id=cur.dataset.mid,m=ICH.IDB.get('messages',id);if(!m)return;const mine=m.authorId===S().meId(),k=e.key.toLowerCase();
  if(k==='r'&&!m.sys){e.preventDefault();A.replyMsg({dataset:{id}})}else if(k==='e'&&mine){e.preventDefault();A.editMsg({dataset:{id}})}else if(k==='p'){e.preventDefault();A.pinMsg({dataset:{id}})}
  else if(k==='f'){e.preventDefault();A.fwdMsg(cur.querySelector('.mtool [data-act="fwdMsg"]')||cur)}else if(e.key==='+'){e.preventDefault();A.reactPick(cur.querySelector('.mtool [data-act="reactPick"]')||cur)}
  else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();confirmDelete(id,e.shiftKey)}else if(e.key==='Enter'||e.key==='ContextMenu'){e.preventDefault();const r=cur.getBoundingClientRect();msgMenu(id,r.right-40,r.top+8)}});
A.msgMore=el=>msgMenu(el.dataset.id,0,0,el);ICH.ctx.msg=(id,e)=>msgMenu(id,e.clientX,e.clientY);
A.showPins=el=>{const c=ctxInfo(ICH.route),RM=RMo();
  /* v1.21.5: the same cards as search results (ICH.MsgSearch.card), with Jump and, if you can pin, Unpin */
  const sid=c.ch?c.ch.serverId:null,canPin=!sid||S().can(sid,S().meId(),'manageMessages'),MS=ICH.MsgSearch;
  const draw=busy=>{const p=S().pinned(c.id).slice().sort((a,b)=>(b.pinAt||b.at)-(a.pinAt||a.at));
    const card=m=>MS?MS.card(Object.assign({},m,{chId:c.id}),{act:'jumpTo',cls:'pin',tools:canPin?'<button class="ibtn sm mc-unpin" type="button" data-act="unpinHere" data-id="'+esc(m.id)+'" data-tip="Unpin" aria-label="Unpin message">'+icon('x',14)+'</button>':''}):'<div class="sres" data-act="jumpTo" data-id="'+esc(m.id)+'">'+esc(plainOf(m))+'</div>';
    return '<div class="spop pins"><div class="srp-head">'+icon('pin',20)+'<b>Pinned Messages</b></div><div class="srp-list">'+(p.length?p.map(card).join(''):busy?'':'<div class="srp-empty">'+icon('pin',56)+'<b>This '+(c.dm?'conversation':'channel')+' doesn’t have any pinned messages… yet.</b><p class="muted">Pin a message from its … menu (or hover it and press P).</p></div>')+
      (busy?'<div class="loadmore auto"><span class="spin"></span>Loading pins…</div>':'')+'</div></div>'};
  const at=el.getBoundingClientRect?el.getBoundingClientRect():el;ICH.popout.open(draw(!!RM),{left:at.left,right:at.right,top:at.bottom+6,bottom:at.bottom+6},{place:'left',cls:'searchpop pinpop'});
  const pp=ICH.popout.el();if(pp){const w=pp.offsetWidth;pp.style.left=Math.max(8,Math.min(at.right-w,innerWidth-w-8))+'px';pp.style.top=(at.bottom+8)+'px'}
  A.showPins._re=()=>{const e=document.querySelector('.pinpop .spop');if(e)e.outerHTML=draw(false)};
  if(RM&&RM.pinsOf)RM.pinsOf(c.id).then(A.showPins._re)};
A.unpinHere=el=>{const r=S().togglePin(el.dataset.id);if(r&&!r.ok)return ICH.toast(r.error,'err');setTimeout(()=>A.showPins._re&&A.showPins._re(),60)};
A.toggleAside=()=>{S().setPref('dmAside',!(S().pref('dmAside',true)!==false));ICH.render()};
A.toggleMembers=()=>{
  /* phones: the member list is a slide-over panel that starts closed (it used to be hidden for good) */
  if(window.matchMedia&&matchMedia('(max-width:900px)').matches){const l=$('#layout');if(!l)return;const on=!l.classList.contains('members-open');
    if(on&&S().pref('memberAside',true)===false)S().setPref('memberAside',true);l.classList.toggle('members-open',on);ICH.render();return}
  S().setPref('memberAside',!(S().pref('memberAside',true)!==false));ICH.render()};
A.startCall=A.startVideo=el=>ICH.modal.open({title:'Calls in DMs',cls:'sm',html:'<p class="muted">'+(ICH.MODE==='online'?'Direct calls aren\u2019t here yet. Voice chat works in voice channels: hop into <b>General Voice</b> in Itsuki\u2019s Chat Hub, or a voice channel in one of your servers, together.':'Calls aren\u2019t wired up in the offline preview.')+'</p>',footer:(ICH.MODE==='online'?'<button class="btn secondary" data-close data-act="go" data-to="server/ich/ich_voice">Open General Voice</button>':'')+'<button class="btn primary" data-close>OK</button>'});
A.addPeople=el=>{const d=S().dm?S().dm(el.dataset.id):null;
  /* v1.19: in a group, add to THIS group; in a DM, start a group with that person plus whoever you pick */
  if(d&&d.type==='group')return ICH.Social.newDmPicker(el,true,{addTo:d.id});
  return ICH.Social.newDmPicker(el,true,d&&d.type==='dm'?{with:S().dmOther(d)}:null)};
A.toggleGroupAside=()=>{S().setPref('groupAside',S().pref('groupAside',true)===false);ICH.render()};
A.renameGroup=async el=>{const d=S().dm(el.dataset.id);if(!d)return;const v=await ICH.modal.prompt({title:'Rename Group',label:'Group name',value:d.name||'',ok:'Save',max:30});
  if(v==null)return;const r=S().renameGroup(d.id,v);if(!r.ok)ICH.toast(r.error,'err')};
A.leaveGroup=async el=>{const d=S().dm(el.dataset.id);if(!d)return;
  if(!await ICH.modal.confirm({title:'Leave ‘'+S().dmTitle(d)+'’?',text:'You won’t get its messages any more and can only come back if the owner adds you.'+(d.ownerId===S().meId()&&d.members.length>1?' You’re the owner, so the group goes to the next member.':''),ok:'Leave Group',danger:true}))return;
  const r=await S().leaveGroup(d.id);if(r.ok){ICH.go('friends');ICH.toast('Left the group','ok')}else ICH.toast(r.error,'err')};
A.groupKick=async el=>{const id=el.dataset.id,d=S().dm(el.dataset.dm);if(!d)return;
  if(!await ICH.modal.confirm({title:'Remove '+S().displayName(id)+'?',text:'They’ll be removed from the group.',ok:'Remove',danger:true}))return;
  const r=S().removeFromGroup(d.id,id);if(!r.ok)ICH.toast(r.error,'err')};
A.chNotif=el=>ICH.menu.openFor(el,[{label:'All Messages',checked:true,onClick:()=>ICH.toast('Saved')},{label:'Only @mentions',checked:false,onClick:()=>ICH.toast('Saved')},{label:'Nothing',checked:false,onClick:()=>ICH.toast('Saved')}],{align:'right'});
/* emoji / gif / sticker picker */
A.picker=el=>{
  let tab=el.dataset.tab;const p=ICH.popout.open('<div class="expick"></div>',el,{place:'top',cls:'expop'});
  const place=()=>{const c=(el.closest('.composer')||el).getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;p.style.left=Math.max(8,Math.min(c.right-w,innerWidth-w-8))+'px';p.style.top=Math.max(8,c.top-h-8)+'px'};
  const draw=()=>{p.querySelector('.expick').innerHTML='<div class="ex-tabs">'+['gif','sticker','emoji'].map(t=>'<button class="tab'+(tab===t?' active':'')+'" data-t="'+t+'">'+({gif:'GIFs',sticker:'Stickers',emoji:'Emoji'})[t]+'</button>').join('')+'</div>'+(tab==='emoji'?'':'<input class="input" id="exq" placeholder="Search" aria-label="Search">')+
    (tab==='emoji'?ICH.EmojiPicker.html():tab==='gif'?'<div class="ex-grid gifs">'+GIFS.map(([l,h])=>'<button class="gifbtn" data-g="'+l+'" data-h="'+h+'" style="--h:'+h+'"><b>'+l+'</b><i>GIF</i></button>').join('')+'</div><small class="muted">Locally generated placeholders. No GIF service is contacted.</small>':(ICH.Stickers?ICH.Stickers.pickerHtml(ctxInfo(ICH.route)):'<div class="ex-grid stickers">'+STICKERS.map(([l,o])=>'<button data-s="'+l+'" aria-label="'+l+'"><img src="'+ICH.Art.promo({a:o.a,b:o.b,seed:l,w:120,h:120,glyph:o.g,gs:.9,gx:14,gy:14,n:4})+'" alt=""></button>').join('')+'</div>'))};
  const ins=v=>{const t=$('#composer');if(/^<:/.test(v)&&ICH.Emoji)v=ICH.Emoji.toText(v)+' ';if(t){t.setRangeText(v,t.selectionStart,t.selectionEnd,'end');t.dispatchEvent(new Event('input'));t.focus()}};
  let bound=false;const bindE=()=>{if(tab==='emoji'&&!bound){bound=true;ICH.EmojiPicker.bind(p,(v,e)=>{ins(v);if(!e.shiftKey)ICH.popout.close()})}};
  /* v1.15.3: the offline preview's GIF grid gets the Favorites tile too (online, giphy.js adds it to the trending list) */
  const favTile=()=>{if(tab==='gif'&&ICH.MODE!=='online'&&ICH.GifFavs)ICH.GifFavs.addTile(p.querySelector('.ex-grid.gifs'))};
  draw();favTile();place();bindE();
  ICH.on(p,'click','.ex-tabs .tab',b=>{tab=b.dataset.t;draw();favTile();place();bindE()});
  ICH.on(p,'click','[data-g]',b=>{ICH.popout.close();send({attach:[{type:'gif',label:b.dataset.g,hue:+b.dataset.h}]})});
  ICH.on(p,'click','[data-s]',b=>{const o=STICKERS.find(s=>s[0]===b.dataset.s);ICH.popout.close();send({attach:[{type:'sticker',label:o[0],a:o[1].a,b:o[1].b,g:o[1].g}]})});
  p.addEventListener('input',e=>{if(e.target.id==='exq'){const q=e.target.value.toLowerCase();p.querySelectorAll('[data-g],[data-s],[data-e],[data-stk]').forEach(b=>b.hidden=q&&!((b.dataset.g||b.dataset.s||b.dataset.e||b.dataset.q||'')+'').toLowerCase().includes(q))}});
};
function send(o){const c=ctxInfo(ICH.route),rp=Chat.takeReply(true),r=S().sendMessage(c.id,Object.assign({text:''},rp,o));if(!r.ok){Chat.putReply(rp);return ICH.toast(r.error,'err')}Chat.takeReply();Chat.simReply(c.id)}
Chat.send=send;
/* ---------- simulated replies (demo only; toggle in Settings > Advanced) ---------- */
Chat.simReply=function(chId){
  if(!S().prefOf('global','demoReplies',true)&&!ICH.IDB.get('settings','global:demoReplies').value)return;
  const dm=ICH.IDB.get('dms',chId);if(!dm)return;const me=S().meId();
  const others=dm.members.filter(x=>x!==me);const o=others[Math.floor(Math.random()*others.length)];const u=S().user(o);
  if(!u||u.bot||S().presence(u)==='offline'||S().isBlocked(me,o))return;
  setTimeout(()=>{st.typing={ch:chId,u:o};ICH.refresh(['messages'])},700);
  setTimeout(()=>{st.typing=null;const pool=REPLIES[o]||REPLIES.default;const m=S().addIncoming(chId,o,pool[Math.floor(Math.random()*pool.length)]);
    const viewing=(ICH.route.page==='dm'||ICH.route.page==='favorites')&&ICH.route.a===chId;
    if(viewing)Chat.seen(chId);
    else if(S().me().status!=='dnd'&&S().pref('notif',{messages:true}).messages!==false)ICH.toast(S().displayName(o)+': '+(ICH.Mentions?ICH.Mentions.plain(m.text):m.text))},1800+Math.random()*1500);
};
ICH.Chat.listHtml=listHtml;ICH.Chat.ctxInfo=ctxInfo;
/* typing anywhere goes into the message box (Discord): not while you're in another field, a menu, a picker or a modal */
document.addEventListener('keydown',e=>{const t=$('#composer');if(!t||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
  const a=document.activeElement;if(a===t)return;
  if(a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return;
  if(document.querySelector('.modal-back,.popout,.menu,.expop,#qsw,.qswitch,.lightbox'))return;
  const k=e.key;if(k==='Enter'||k==='Tab'||k==='Escape'||k==='Unidentified')return;if(k===' '&&a&&(a.tagName==='BUTTON'||a.getAttribute('role')==='button'))return;
  if(k.length===1||k==='Backspace'){t.focus();const v=t.value.length;t.setSelectionRange(v,v)/* the key itself lands in the box because focus moved before the default action */}});
/* ---------- read state like Discord ----------
 * A channel/DM only counts as read when you are actually looking at it: this tab visible AND focused AND you did
 * something here in the last minute (click, key, scroll, mouse), AND the list is at the bottom. A tab left open in the
 * background, or open while you're away from the keyboard, keeps the messages unread. Coming back (any input in the
 * window) reads them and the red NEW line shows where they start. Mark As Read and sending always count. */
(function(){let last=0,pending=null;
  const ACTIVE_MS=60000;
  const attentive=()=>document.visibilityState==='visible'&&document.hasFocus()&&Date.now()-last<ACTIVE_MS;
  const atBottom=()=>{const m=document.getElementById('msgs');return !m||m.__pin!==false};
  const curId=()=>{const c=ctxInfo(ICH.route);return c&&(c.dm||c.ch)?c.id:null};
  Chat.attentive=attentive;
  Chat.seen=id=>{if(!id)return;if(attentive()&&atBottom()){S().markRead(id);pending=null}else pending=id};
  const act=()=>{const was=Date.now()-last>=ACTIVE_MS;last=Date.now();const id=curId();if(!id||!attentive()||!atBottom())return;
    if(S().unreadCount(id)>0){if(was||pending===id){st.unreadFrom=S().readOf(id);const m=$('#msgs');if(m&&st.ch===id)repaint(m,ctxInfo(ICH.route))}S().markRead(id)}pending=null};
  let t=0;const thr=()=>{const n=Date.now();if(n-t<800)return;t=n;act()};
  ['pointerdown','keydown','wheel','touchstart'].forEach(ev=>document.addEventListener(ev,act,{capture:true,passive:true}));
  ['mousemove','scroll'].forEach(ev=>document.addEventListener(ev,thr,{capture:true,passive:true}));
  window.addEventListener('focus',()=>{});/* focus alone doesn't read: you have to touch the window */
  /* opening a channel by clicking counts as activity (the click lands before the route changes) */
})();
})();
/* Discord's composer emoji button: a grey face that turns into a random coloured one on hover */
(function(){const ICH=window.ICH,FACES=['😀','😃','😄','😁','😆','😅','😂','🤣','😊','😇','🙂','🙃','😉','😍','🥰','😘','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤔','😎','🤓','🥳','🤩','😺','😸','😻'];
let pre=false;/* v1.21.8: the faces are loaded ahead and swapped in place, so the button never goes blank */
document.addEventListener('mouseover',e=>{const b=e.target.closest&&e.target.closest('.cbtn[data-tab="emoji"]');if(!b||b.contains(e.relatedTarget))return;const c=b.querySelector('.cemo');if(!c)return;
  const f=FACES[Math.floor(Math.random()*FACES.length)],EP=ICH.EmojiPack;if(EP&&EP.swap)EP.swap(c,f);else c.textContent=f});
document.addEventListener('pointerover',e=>{if(pre||!(e.target.closest&&e.target.closest('#composer,.composer,.cbtn')))return;pre=true;try{ICH.EmojiPack&&ICH.EmojiPack.preload(FACES)}catch(_){}},{passive:true});
setTimeout(()=>{if(!pre){pre=true;try{ICH.EmojiPack&&ICH.EmojiPack.preload(FACES)}catch(_){}}},4000)})();
