/* js/features/v121.js - v1.21 additions.
 *   ICH only        invite links only in #promote-your-server (taken out of the message anywhere else in ICH);
 *                   polls only in #polls, and there only from mods and up (v1.21.2; everyone votes); #memes note
 *   your servers    channel permissions per role (view / send / files / polls / reactions / @everyone), slowmode,
 *                   welcome messages, a rules screen, an accent colour, server stickers, a Mod Menu on profile cards
 *   everyone        voice messages, a sticker pack that works, login streaks, What's New in Settings
 *   Nitro trial     the banner image and animated avatar come off by themselves when the 3 days run out
 * The database rules check the ICH parts, slowmode values, overrides' shape, the welcome message, stickers and streaks
 * (tools/xmas_rules.py v121). Channel overrides and slowmode are applied by the page (like Discord's client); the rules
 * don't know who has which role, so an old or modified page could ignore them. */
(function(){
'use strict';
const ICH=window.ICH;const {$,$$,esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,A=ICH.actions,ui=ICH.ui;
const ONLINE=ICH.MODE==='online';
const R=()=>ICH.Remote;
const OFF=()=>(ICH.CONFIG&&ICH.CONFIG.OFFICIAL_SERVER)||'ich';
const SUPER=String(ICH.SUPER_ID||'3000');
const fail=e=>({ok:false,error:e});
const skew=()=>ONLINE&&R()?(+R().skew||0):0;
const chOf=id=>{try{return S().channel?S().channel(id):null}catch(_){return null}};
const isICH=c=>!!c&&c.serverId===OFF();
const isPollBody=t=>/^\u{1F4CA} \*\*/u.test(String(t||''));
const ctxNow=()=>{try{return ICH.Chat&&ICH.Chat.ctxInfo?ICH.Chat.ctxInfo(ICH.route):null}catch(_){return null}};
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(_){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}};
const h32=s=>{let h=2166136261>>>0;s=String(s||'');for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(36)};

/* ================================ ICH: invite links only in #promote-your-server ================================ */
const INV_TOKEN=/\S*(?:invite\/|discord\.gg\/)\S*/gi;
const hasInv=t=>/invite\/|discord\.gg\//i.test(String(t||''));
const stripInv=t=>String(t||'').replace(INV_TOKEN,'').replace(/[ \t]{2,}/g,' ').replace(/ +\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
const invBlocked=c=>isICH(c)&&c.id!=='promote'&&!(ICH.textFree&&ICH.textFree());   /* v1.26.2: account 3000 may post them anywhere */
ICH.stripInvites=stripInv;
const INV_MSG='Invite link removed: in Itsuki’s Chat Hub, invite links only go in #promote-your-server.';

/* ================================ ICH: polls only in #polls, made by mods and up ================================ */
/* v1.21.2: mods, admins and owners only (Supporters could in v1.21.1). The same people the database rules let post one. */
const canPollICH=id=>!ONLINE||!!(ICH.ichRole&&ICH.ichRole(id));
/* v1.21.2: in ICH anyone can make a poll in #polls; mods and up can also make them in #staff-polls and any other channel */
const pollHere=(c,id)=>!c||!isICH(c)||c.id==='polls'||canPollICH(id);
const POLL_NO='In Itsuki’s Chat Hub, polls go in #polls (anyone can make one there). Mods and up can make them anywhere.';
ICH.canPollICH=canPollICH;ICH.pollHere=pollHere;

/* ================================ channel permissions (your own servers) ================================ */
/* ov/<role>/{allow,deny}/<key>: the keys the rules know, and what they switch */
const OVP={view:'viewChannels',send:'sendMessages',files:'attachFiles',polls:'createPolls',react:'addReactions',mentionAll:'mentionEveryone'};
const OVL=[['view','View Channel','Off: the channel is hidden from the channel list for this role.'],['send','Send Messages','Off: they can read but not post here.'],['files','Attach Files','Pictures, GIF files, videos, audio, voice messages.'],['polls','Create Polls','Off: no new polls in this channel (voting still works).'],['react','Add Reactions','Off: they can’t add new reactions.'],['mentionAll','Mention @everyone, @here, and All Roles','Off: their @everyone / @here stays plain text and pings no one here.']];
const ridOf=r=>r&&(r.pos===0?'everyone':String(r.rid||r.id));
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
function chPerms(c,u){const sid=c.serverId,s=S().server(sid);let base={};try{base=Object.assign({},S().perms(sid,u))}catch(_){}
  base.createPolls=!!base.sendMessages;
  if(!s||isICH(c)||!isObj(c.ov))return base;
  if(String(s.ownerId)===String(u)||base.administrator)return base;
  const ov=c.ov,set=(o,kind,v)=>{if(isObj(o)&&isObj(o[kind]))Object.keys(OVP).forEach(k=>{if(o[kind][k]===true)base[OVP[k]]=v})};
  set(ov.everyone,'deny',false);set(ov.everyone,'allow',true);
  const allow={},deny={};
  try{S().memberRoles(sid,u).filter(r=>r.pos>0).forEach(r=>{const o=ov[ridOf(r)];if(!isObj(o))return;Object.keys(OVP).forEach(k=>{if(isObj(o.deny)&&o.deny[k]===true)deny[k]=1;if(isObj(o.allow)&&o.allow[k]===true)allow[k]=1})})}catch(_){}
  Object.keys(deny).forEach(k=>base[OVP[k]]=false);Object.keys(allow).forEach(k=>base[OVP[k]]=true);
  if(!base.viewChannels){base.sendMessages=false;base.attachFiles=false;base.createPolls=false;base.addReactions=false}
  if(!base.sendMessages)base.createPolls=false;
  return base}
const chAllowed=(c,u,k)=>!!chPerms(c,u)[OVP[k]];
ICH.chPerms=chPerms;ICH.chAllowed=chAllowed;
const bypassSlow=(sid,u)=>{try{return S().can(sid,u,'manageMessages')||S().can(sid,u,'manageChannels')}catch(_){return false}};
/* slowmode (seconds on the channel: c.slowS). Your last message there: this browser's note, or your newest loaded message. */
const SLK='ich-slow-v1';
const slowNotes=()=>{try{const o=JSON.parse(lsGet(SLK,'{}'));return isObj(o)?o:{}}catch(_){return {}}};
function noteSent(chId){const o=slowNotes(),t=Date.now();o[chId]=t;Object.keys(o).forEach(k=>{if(t-o[k]>6*36e5)delete o[k]});lsSet(SLK,JSON.stringify(o))}
function lastSent(chId){let t=+slowNotes()[chId]||0;const me=S().meId(),sk=skew();try{S().byChannel(chId).forEach(m=>{if(m.authorId===me&&!m.failed&&!m.visibleTo){const a=(+m.at||0)-sk;if(a>t)t=a}})}catch(_){}return t}
function slowLeft(c,u){if(!c||isICH(c)||!(c.slowS>0)||bypassSlow(c.serverId,u))return 0;return Math.max(0,lastSent(c.id)+c.slowS*1000-Date.now())}
const fmtS=ms=>{const s=Math.ceil(ms/1000);if(s<60)return s+'s';const m=Math.floor(s/60),r=s%60;if(m<60)return m+'m'+(r?' '+r+'s':'');const h=Math.floor(m/60);return h+'h'+(m%60?' '+(m%60)+'m':'')};
const slowLabel=s=>!s?'Off':s<60?s+' seconds':s<3600?(s/60)+' minute'+(s===60?'':'s'):(s/3600)+' hour'+(s===3600?'':'s');
ICH.slowLeft=slowLeft;

/* S().can() for the open channel: the composer, attaching files and reactions ask the server-wide permission; with
   channel overrides the answer for the channel you're in can differ */
let forCh=null,welcomeBypass=false;/* while sending: the channel being sent to (it may not be the open one) */
{const St=S(),_can=St.can;St.can=function(sid,u,p){const v=_can.apply(this,arguments);
  if(p!=='sendMessages'&&p!=='attachFiles'&&p!=='addReactions'&&p!=='mentionEveryone')return v;
  if(welcomeBypass)return v;
  if(forCh&&forCh.serverId===sid){if(!v||isICH(forCh)||!isObj(forCh.ov))return v;return !!chPerms(forCh,u)[p]}
  const rt=ICH.route;if(!v||!rt||rt.page!=='server'||rt.a!==sid||!rt.b)return v;const c=chOf(rt.b);
  if(!c||isICH(c)||!isObj(c.ov))return v;return !!chPerms(c,u)[p]}}
/* the channel list hides channels your roles can't view (managers still see everything) */
{const St=S(),_chs=St.channels;St.channels=function(sid){const l=_chs.apply(this,arguments);if(!sid||sid===OFF()||!Array.isArray(l))return l;
  const me=St.meId();let mg=false;try{const s=St.server(sid);mg=!s||String(s.ownerId)===String(me)||_mgr(sid,me)}catch(_){mg=true}if(mg)return l;
  return l.filter(c=>c.type==='category'||!isObj(c.ov)||chAllowed(c,me,'view'))}}
function _mgr(sid,me){try{const p=S().perms(sid,me);return !!(p.administrator||p.manageChannels||p.manageRoles)}catch(_){return false}}

/* ================================ sending: one wrapper for the checks above ================================ */
{const St=S(),_send=St.sendMessage;St.sendMessage=function(chId,o){o=Object.assign({},o||{});const c=chOf(chId),me=St.meId();
  if(c&&invBlocked(c)&&hasInv(o.text)){const t=stripInv(o.text);if(!t&&!(o.attach&&o.attach.length))return fail('Invite links can only be posted in #promote-your-server.');o.text=t;setTimeout(()=>ICH.toast(INV_MSG),0)}
  /* v1.21.2: mods and up (3000 included) can make polls in any ICH channel; members can't make them in ICH (they vote) */
  if(c&&isICH(c)&&isPollBody(o.text)&&!pollHere(c,me))return fail(POLL_NO);
  if(c&&!isICH(c)&&c.serverId&&!welcomeBypass){const p=chPerms(c,me);
    if(!p.viewChannels||!p.sendMessages)return fail('You do not have permission to send messages in #'+c.name+'.');
    if(o.attach&&o.attach.length&&!p.attachFiles)return fail('You can’t attach files in #'+c.name+'.');
    if(isPollBody(o.text)&&!p.createPolls)return fail('Polls are turned off in #'+c.name+' for your role.');
    const left=slowLeft(c,me);if(left>0)return fail('Slowmode is on in #'+c.name+'. You can send again in '+fmtS(left)+'.')}
  let r;forCh=c;try{r=_send.call(this,chId,o)}finally{forCh=null}if(r&&r.ok&&c&&!isICH(c)&&c.slowS>0&&!welcomeBypass){noteSent(c.id);setTimeout(()=>ICH.Chat&&ICH.Chat.recomposer&&ICH.Chat.recomposer(),30)}return r}}
{const St=S(),_ed=St.editMessage;if(_ed)St.editMessage=function(id,text){const m=ICH.IDB.get('messages',id),c=m&&chOf(m.chId);
  if(c&&invBlocked(c)&&hasInv(text)){text=stripInv(text);if(!text)return fail('Invite links can only be posted in #promote-your-server.');setTimeout(()=>ICH.toast(INV_MSG),0)}
  return _ed.call(this,id,text)}}
{const St=S(),_rx=St.toggleReaction;if(_rx)St.toggleReaction=function(id,emoji){const m=ICH.IDB.get('messages',id),c=m&&chOf(m.chId);
  if(c&&!isICH(c)&&isObj(c.ov)){const mine=(m.reactions&&m.reactions[emoji]||[]).includes(St.meId());if(!mine&&!chAllowed(c,St.meId(),'react'))return fail('Reactions are turned off in #'+c.name+' for your role.')}
  return _rx.apply(this,arguments)}}
if(A.createPoll){const _cp=A.createPoll;A.createPoll=function(){const c=ctxNow(),ch=c&&c.ch,me=S().meId();
  if(ch&&isICH(ch)){if(!pollHere(ch,me))return ICH.toast(POLL_NO,'err')}
  else if(ch&&ch.serverId&&!chAllowed(ch,me,'polls'))return ICH.toast('Polls are turned off in #'+ch.name+' for your role.','err');
  return _cp.apply(this,arguments)}}

/* ================================ the composer: gates and notes ================================ */
if(ICH.Chat){const Chat=ICH.Chat;
  const _g=Chat.gate;Chat.gate=function(ctx){const c=ctx&&ctx.ch,me=S().meId();
    const g=_g?_g.apply(this,arguments):null;
    if(c&&isICH(c)&&c.pollsOnly&&ONLINE&&!pollHere(c,me)&&(!g||typeof g==='object'))
      return {custom:'<div class="cin special-bar"><span class="sb-ic">'+icon('chart',20)+'</span><span class="sb-t"><b>Only mods and up can make polls in #'+esc(c.name)+'.</b><small>Everyone can vote: pick an answer on any poll above.</small></span></div>'};
    if(g)return g;
    if(c&&!isICH(c)&&c.serverId){const left=slowLeft(c,me);if(left>0)return 'Slowmode is on. You can send another message in '+fmtS(left)+'.'}
    return null};
  const _n=Chat.note;Chat.note=function(ctx){let h=_n?_n.apply(this,arguments):'';const c=ctx&&ctx.ch;
    if(c&&isICH(c)&&c.memes&&!h)h='<div class="cnote">'+icon('sparkle',14)+' Memes, funny pics and GIFs. Same rules as #general: no NSFW, gore, slurs or raids.</div>';
    if(c&&!isICH(c)&&c.slowS>0)h+='<div class="cnote">'+icon('clock',14)+' Slowmode is on: one message every '+esc(slowLabel(c.slowS))+(bypassSlow(c.serverId,S().meId())?' (you skip it)':'')+'.</div>';
    return h};
  /* redraw the box when a slowmode wait ends */
  let wasWaiting=false;setInterval(()=>{const rt=ICH.route;if(!rt||rt.page!=='server'||!rt.b)return;const c=chOf(rt.b);if(!c||isICH(c)||!(c.slowS>0)){wasWaiting=false;return}
    const left=slowLeft(c,S().meId());if(left>0||wasWaiting){wasWaiting=left>0;Chat.recomposer&&Chat.recomposer()}},1000)}

/* ================================ Edit Channel (your own servers): overview + permissions ================================ */
const SLOWS=[0,5,10,15,30,60,120,300,600,900,1800,3600,7200,21600];
const ovCopy=ov=>{const o={};if(isObj(ov))Object.entries(ov).forEach(([r,x])=>{if(!isObj(x))return;o[r]={};['allow','deny'].forEach(k=>{if(isObj(x[k]))o[r][k]=Object.assign({},x[k])})});return o};
const ovState=(ov,rid,k)=>{const x=ov[rid];return x&&x.allow&&x.allow[k]?'allow':x&&x.deny&&x.deny[k]?'deny':'inherit'};
function ovSet(ov,rid,k,v){const x=ov[rid]=ov[rid]||{};x.allow=x.allow||{};x.deny=x.deny||{};delete x.allow[k];delete x.deny[k];if(v==='allow')x.allow[k]=true;else if(v==='deny')x.deny[k]=true;
  if(!Object.keys(x.allow).length)delete x.allow;if(!Object.keys(x.deny).length)delete x.deny;if(!Object.keys(x).length)delete ov[rid]}
function chanEditor(c){const sid=c.serverId,me=S().meId();const canMg=S().can(sid,me,'manageChannels')||S().can(sid,me,'manageRoles');
  const roles=S().roles(sid).slice().sort((a,b)=>a.pos-b.pos);let ov=ovCopy(c.ov),tab='overview',sel=ridOf(roles[0]||{pos:0});
  const roleName=rid=>{const r=roles.find(x=>ridOf(x)===rid);return r?(r.pos===0?'@everyone':r.name):rid};
  const permsHtml=()=>{const r=roles.find(x=>ridOf(x)===sel);return '<div class="ce-perms"><div class="ce-roles">'+roles.map(x=>{const rid=ridOf(x),n=ov[rid]?Object.keys(Object.assign({},ov[rid].allow,ov[rid].deny)).length:0;
      return '<button class="ce-role'+(rid===sel?' sel':'')+'" data-ce-role="'+esc(rid)+'"><i class="rdot" style="background:'+(x.color||'#99aab5')+'"></i><span>'+esc(x.pos===0?'@everyone':x.name)+'</span>'+(n?'<small>'+n+'</small>':'')+'</button>'}).join('')+'</div>'+
    '<div class="ce-list"><p class="muted sm">'+(r&&r.pos===0?'What everyone can do in #'+esc(c.name)+'. Roles below can switch things back on.':'For <b>'+esc(roleName(sel))+'</b> in #'+esc(c.name)+'. A role’s ✓ wins over @everyone’s ✕.')+'</p>'+
      OVL.map(([k,l,d])=>{const st=ovState(ov,sel,k);return '<div class="ce-row"><div><b>'+l+'</b><small>'+d+'</small></div><div class="tri" role="group" aria-label="'+esc(l)+'">'+[['deny','✕','Off'],['inherit','/','Default'],['allow','✓','On']].map(([v,g,t])=>'<button class="tri-b '+v+(st===v?' on':'')+'" data-ce-k="'+k+'" data-ce-v="'+v+'" data-tip="'+t+'" aria-pressed="'+(st===v)+'"'+(canMg?'':' disabled')+'>'+g+'</button>').join('')+'</div></div>'}).join('')+
      '<p class="muted sm ce-note">'+icon('info',13)+' These are applied by the ICH page, like Discord’s app: a hidden channel is taken out of the list, not locked away.</p></div></div>'};
  let name=c.name,topic=c.topic||'',slow=c.slowS||0;
  const overHtml=()=>'<label class="lbl">Channel name</label><input class="input" id="ceName" value="'+esc(name)+'" maxlength="50"'+(canMg?'':' disabled')+'><label class="lbl">Topic</label><input class="input" id="ceTopic" value="'+esc(topic)+'" maxlength="120"'+(canMg?'':' disabled')+'>'+
    (c.type!=='voice'?'<label class="lbl">Slowmode</label><select class="input" id="ceSlow"'+(canMg?'':' disabled')+'>'+(SLOWS.includes(slow)?SLOWS:SLOWS.concat([slow]).sort((a,b)=>a-b)).map(s=>'<option value="'+s+'"'+(slow===s?' selected':'')+'>'+slowLabel(s)+'</option>').join('')+'</select><small class="muted">Members can send one message per this long. People with Manage Messages or Manage Channels skip it.</small>':'')+
    '<label class="chk"><input type="checkbox" id="cePriv"'+(ovState(ov,'everyone','view')==='deny'?' checked':'')+(canMg?'':' disabled')+'> Private channel <small class="muted">(only roles you switch View Channel on for, in Permissions)</small></label>';
  ICH.modal.open({title:'Edit Channel',sub:'#'+c.name,cls:'chedit',html:'<nav class="tabs ce-tabs"><button class="tab active" data-ce-tab="overview">Overview</button><button class="tab" data-ce-tab="perms">Permissions</button></nav><div class="ce-body" id="ceBody">'+overHtml()+'</div>',
    footer:'<button class="btn danger left" data-del>Delete</button><button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok'+(canMg?'':' disabled')+'>Save</button>',
    mount:(el,close)=>{const body=$('#ceBody',el);
      const grab=()=>{const n=$('#ceName',el),t=$('#ceTopic',el),sl=$('#ceSlow',el),p=$('#cePriv',el);if(n)name=n.value;if(t)topic=t.value;if(sl)slow=+sl.value;if(p)ovSet(ov,'everyone','view',p.checked?'deny':(ovState(ov,'everyone','view')==='deny'?'inherit':ovState(ov,'everyone','view')))};
      const draw=()=>{body.innerHTML=tab==='overview'?overHtml():permsHtml()};
      el.addEventListener('click',e=>{const t=e.target.closest('[data-ce-tab],[data-ce-role],[data-ce-k]');if(!t)return;
        if(t.dataset.ceTab){if(tab==='overview')grab();tab=t.dataset.ceTab;$$('[data-ce-tab]',el).forEach(b=>b.classList.toggle('active',b===t));draw();return}
        if(t.dataset.ceRole){sel=t.dataset.ceRole;draw();return}
        if(t.dataset.ceK&&!t.disabled){ovSet(ov,sel,t.dataset.ceK,t.dataset.ceV);draw()}});
      $('[data-ok]',el).onclick=()=>{if(tab==='overview')grab();const p={name:String(name||'').trim()||c.name,topic,slowS:slow,ov:Object.keys(ov).length?ov:null,priv:ovState(ov,'everyone','view')==='deny'};
        const r=S().updateChannel(c.id,p);r.ok?(close(),ICH.toast('Saved','ok')):ICH.toast(r.error,'err')};
      $('[data-del]',el).onclick=async()=>{if(await ICH.modal.confirm({title:'Delete '+c.name+'?',text:'This cannot be undone.',ok:'Delete',danger:true})){const r=S().deleteChannel(c.id);r.ok?(close(),ICH.route.b===c.id&&ICH.go('server/'+sid)):ICH.toast(r.error,'err')}}}})}
if(ICH.Servers&&ICH.Servers.editChannel){const V=ICH.Servers,_ec=V.editChannel;V.editChannel=function(id){const c=S().channel(id);if(!c||isICH(c)||c.type==='category'||c.builtin)return _ec.apply(this,arguments);chanEditor(c)}}

/* ================================ welcome messages, rules screen, accent colour ================================ */
const DEF_W='Welcome {user} to **{server}**! 🎉';
const WMARK='\u2063\u{1F44B} ';
const fill=(t,u,s,preview)=>String(t||DEF_W).replace(/\{user\}/g,preview?'@'+(u&&(u.display||u.username)||'you'):'<@'+(u&&u.id)+'>').replace(/\{server\}/g,s&&s.name||'the server').slice(0,400);
const ARROW='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M13.3 5.3a1 1 0 0 1 1.4 0l6 6a1 1 0 0 1 0 1.4l-6 6a1 1 0 1 1-1.4-1.4l4.3-4.3H4a1 1 0 1 1 0-2h13.6l-4.3-4.3a1 1 0 0 1 0-1.4Z"/></svg>';
const joinLine=html=>'<div class="wjoin"><span class="wj-ic">'+ARROW+'</span><span class="wj-t">'+html+'</span></div>';
const isWelcome=m=>!!(m&&typeof m.text==='string'&&m.text.startsWith(WMARK));
async function postWelcome(sid){const me=S().meId();const k='ich-welcomed:'+me+':'+sid;if(lsGet(k,'')||welcoming.has(sid))return;welcoming.add(sid);try{
  for(let i=0;i<25;i++){const s=S().server(sid);if(s&&s.welcome&&s.sys){const c=chOf(s.sys);if(c&&S().isMember(sid,me)){lsSet(k,'1');
        try{if(ONLINE)await R().update({['roomMembers/'+c.id+'/'+me]:true})}catch(_){}
        /* like Discord's join messages, it goes out even where members can't talk (channel overrides are skipped) */
        let r;welcomeBypass=true;try{r=S().sendMessage(c.id,{text:WMARK+fill(s.wmsg,S().me(),s,false)})}finally{welcomeBypass=false}if(r&&!r.ok)console.info('[welcome]',r.error);return}}
    else if(s&&!s.welcome&&s.ownerId&&i>12){lsSet(k,'1');return}
    await new Promise(r=>setTimeout(r,800))}}finally{welcoming.delete(sid)}}
/* online, joining finishes in the background (invite links, Discover, tags): a membership that starts while this page is
   open gets the welcome message (once; the flag is per browser) */
const pageStart=Date.now();
function seeJoins(){if(!ICH.ready)return;const me=S().meId();if(!me)return;let list=[];try{list=S().serversOf?S().serversOf():[]}catch(_){}
  list.forEach(s=>{if(!s||s.id===OFF()||String(s.ownerId)===String(me))return;const m=S().member(s.id,me);if(!m||!(m.joinedAt>0))return;
    const j=m.joinedAt-skew();if(j<pageStart-5000||Date.now()-j>180e3)return;if(lsGet('ich-welcomed:'+me+':'+s.id,''))return;postWelcome(s.id)})}
setInterval(seeJoins,2500);ICH.IDB.onChange&&ICH.IDB.onChange(st=>{if(st==='members')setTimeout(seeJoins,300)});
const welcoming=new Set();
['joinByInvite','joinPublic'].forEach(fn=>{const St=S(),_f=St[fn];if(!_f)return;St[fn]=function(){const r=_f.apply(this,arguments);try{if(r&&r.ok!==false&&!r.pending&&r.server&&r.server.id!==OFF())setTimeout(()=>postWelcome(r.server.id),1500)}catch(_){}return r}});
/* the rules screen: shown once per version of the rules, the first time you open the server */
const rulesKey=(sid,s)=>'ich-srules:'+S().meId()+':'+sid+':'+h32(s.srules);
let rulesOpen=null;
function checkRules(){if(!ICH.ready||rulesOpen)return;const rt=ICH.route;if(!rt||rt.page!=='server'||!rt.a||rt.a===OFF())return;const s=S().server(rt.a),me=S().meId();
  if(!s||!s.screenOn||!String(s.srules||'').trim()||String(s.ownerId)===String(me)||!S().isMember(s.id,me))return;if(lsGet(rulesKey(s.id,s),''))return;
  rulesOpen=s.id;ICH.modal.open({title:'Rules of '+s.name,sub:'Read these before you chat',cls:'sm srules-modal',html:'<div class="srules-body">'+ICH.md(String(s.srules))+'</div>',
    footer:'<button class="btn ghost" data-close>Later</button><button class="btn primary" data-ok>I’ve read the rules</button>',
    mount:(el,close)=>{$('[data-ok]',el).onclick=()=>{lsSet(rulesKey(s.id,s),'1');close()}},onClose:()=>{setTimeout(()=>{rulesOpen=null},60e3)}});
  setTimeout(()=>{if(rulesOpen===s.id&&!ICH.modal.count())rulesOpen=null},90e3)}
window.addEventListener('hashchange',()=>setTimeout(checkRules,600));setInterval(checkRules,4000);
const ACC=['#5865f2','#eb459e','#f23f43','#f0b232','#23a55a','#00b0f4','#9b59b6','#ff7a2f'];
const isSrvOwner=s=>String(s.ownerId)===String(S().meId())||(S().isOwner&&S().isOwner(S().meId()));

/* ================================ stickers ================================ */
/* the ICH pack: drawn here (emoji + a caption on a sticker card), sent as the text "<s:key>" */
const PACK=[['hi','👋','HI!','#5865f2','#9b84ff'],['gg','🎮','GG','#16a34a','#7be495'],['lol','😂','LOL','#f59e0b','#fde68a'],['bruh','😐','BRUH','#4e5058','#a3a8b3'],
  ['w','🏆','W','#ca8a04','#22c55e'],['l','📉','L','#dc2626','#fda4af'],['ty','🙏','TY!','#db2777','#fbcfe8'],['gm','☀️','GM','#f97316','#fde047'],['gn','🌙','GN','#1e1b4b','#818cf8'],
  ['hype','🔥','HYPE','#b91c1c','#fb923c'],['sad','😢','SAD','#0369a1','#7dd3fc'],['love','💖','LOVE','#be185d','#f9a8d4'],['wow','😮','WOW','#7c3aed','#c4b5fd'],['yes','✅','YES','#15803d','#86efac'],
  ['no','❌','NO','#991b1b','#fca5a5'],['brb','⏳','BRB','#0f766e','#5eead4'],['rip','🪦','RIP','#374151','#9ca3af'],['cool','😎','COOL','#075985','#38bdf8'],['sus','🤨','SUS','#6d28d9','#f472b6'],
  ['xmas','🎄','MERRY XMAS','#b91c1c','#15803d'],['brrr','⛄','BRRR','#0284c7','#e0f2fe'],['cocoa','☕','COCOA','#7c2d12','#fdba74']];
const PACKMAP=Object.fromEntries(PACK.map(p=>[p[0],p]));
const svgCache={};
function packSrc(k){if(svgCache[k])return svgCache[k];const p=PACKMAP[k];if(!p)return '';const [key,emo,cap,a,b]=p,fs=cap.length>6?17:cap.length>4?23:30;
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs>'+
    '<rect x="10" y="10" width="140" height="140" rx="34" fill="#fff"/><rect x="16" y="16" width="128" height="128" rx="29" fill="url(#g)"/>'+
    '<text x="80" y="76" text-anchor="middle" dominant-baseline="middle" font-size="60" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">'+emo+'</text>'+
    '<text x="80" y="130" text-anchor="middle"'+(cap.length>6?' textLength="122" lengthAdjust="spacingAndGlyphs"':'')+' font-size="'+fs+'" font-weight="900" font-family="Archivo Black,Impact,Arial Black,sans-serif" fill="#fff" stroke="#111" stroke-width="5" stroke-linejoin="round" paint-order="stroke">'+cap+'</text></svg>';
  return svgCache[k]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}
const STK_RE=/^<s:([a-z0-9]{1,12}|[A-Za-z0-9_-]{1,40}:[A-Za-z0-9_-]{1,40})>$/;
const stickerTok=m=>{if(!m||typeof m.text!=='string')return null;const x=STK_RE.exec(m.text.trim());return x?x[1]:null};
const stickersOf=sid=>{try{return ONLINE&&R()&&R().stickersOf?R().stickersOf(sid):[]}catch(_){return []}};
const anywhere=()=>{try{return !!ICH.Entitlements.has(S().meId(),'stickersAnywhere')||String(S().meId())===SUPER}catch(_){return false}};
const stkAsk=new Map();
function serverSticker(sid,eid){let e=null;try{e=R()&&R().emojiById?R().emojiById(eid):null}catch(_){}if(e&&e.img)return e;
  if(ONLINE&&R()&&!stkAsk.has(eid)){stkAsk.set(eid,null);R().get('serverEmoji/'+sid+'/'+eid).then(v=>{if(v&&typeof v.img==='string'&&/^data:image\/(png|jpeg|webp|gif);base64,/.test(v.img)){stkAsk.set(eid,v);ICH.refresh&&ICH.refresh(['messages'])}}).catch(()=>{})}
  return stkAsk.get(eid)||null}
function stickerHtml(tok){if(PACKMAP[tok])return '<div class="stk-msg" data-tip="'+esc(PACKMAP[tok][2])+'"><img src="'+packSrc(tok)+'" alt="'+esc(PACKMAP[tok][2])+' sticker" width="160" height="160" decoding="async"></div>';
  const [sid,eid]=tok.split(':');const e=sid&&eid?serverSticker(sid,eid):null;
  if(!e)return '<div class="stk-msg stk-missing"><span>'+icon('image',28)+'</span><small>Sticker</small></div>';
  const srv=S().server(sid);return '<div class="stk-msg" data-tip="'+esc(e.name)+(srv?' · '+esc(srv.name):'')+'"><img src="'+esc(e.img)+'" alt="'+esc(e.name)+' sticker" width="160" height="160" decoding="async"></div>'}
ICH.Stickers={PACK,packSrc,stickerHtml,
  pickerHtml(ctx){const sid=ctx&&ctx.ch&&ctx.ch.serverId,any=anywhere();let h='<div class="stk-pick">';
    const tile=(tok,src,name,lock)=>'<button class="stk-t'+(lock?' locked':'')+'" data-stk="'+esc(tok)+'" data-q="'+esc(name.toLowerCase())+'" data-tip="'+esc(name)+'"'+(lock?' data-lock="1"':'')+'><img src="'+esc(src)+'" alt="'+esc(name)+'" loading="lazy">'+(lock?'<span class="stk-lock">'+icon('nitro',12)+'</span>':'')+'</button>';
    if(sid&&sid!==OFF()){const l=stickersOf(sid);if(l.length){const s=S().server(sid);h+='<div class="stk-h">'+esc(s?s.name:'This server')+'</div><div class="stk-g">'+l.map(e=>tile('<s:'+sid+':'+e.id+'>',e.img,e.name)).join('')+'</div>'}}
    if(ONLINE){const others=(S().serversOf?S().serversOf():[]).filter(s=>s.id!==sid&&s.id!==OFF());let any2='';
      others.forEach(s=>{try{R().watchEmoji&&R().watchEmoji(s.id)}catch(_){}const l=stickersOf(s.id);if(l.length)any2+='<div class="stk-h">'+esc(s.name)+(any?'':' <small>(Nitro to use here)</small>')+'</div><div class="stk-g">'+l.map(e=>tile('<s:'+s.id+':'+e.id+'>',e.img,e.name,!any)).join('')+'</div>'});h+=any2}
    h+='<div class="stk-h">ICH Pack</div><div class="stk-g">'+PACK.map(p=>tile('<s:'+p[0]+'>',packSrc(p[0]),p[2])).join('')+'</div>';
    return h+'</div>'}};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.expick [data-stk]');if(!b)return;e.preventDefault();e.stopPropagation();
  if(b.dataset.lock)return ICH.toast('Using a server’s stickers outside that server needs Nitro or Nitro Basic.','err');
  ICH.popout.close();if(ICH.Chat&&ICH.Chat.send)ICH.Chat.send({text:b.dataset.stk})},true);
/* messages: stickers and welcome lines replace the text */
if(ICH.Chat){const Chat=ICH.Chat;const _h=Chat.hidesText;Chat.hidesText=function(m){return !!(_h&&_h.apply(this,arguments))||!!stickerTok(m)||isWelcome(m)};
  const _x=Chat.extras;Chat.extras=function(m){let h='';const t=stickerTok(m);if(t)h+=stickerHtml(t);else if(isWelcome(m))h+=joinLine(ICH.md(m.text.slice(WMARK.length),{emoAuthor:m.authorId}));
    return h+(_x?_x.apply(this,arguments):'')}}
/* previews (DM list, replies, notifications) read "Sticker" instead of the code */
if(ICH.Mentions&&ICH.Mentions.plain){const M=ICH.Mentions,_p=M.plain;M.plain=function(t){const s=String(t==null?'':t),x=STK_RE.exec(s.trim());if(x)return '[Sticker'+(PACKMAP[x[1]]?': '+PACKMAP[x[1]][2]:'')+']';if(s.startsWith(WMARK))return _p.call(this,s.slice(WMARK.length));return _p.apply(this,arguments)}}

/* stickers in Server Settings */
function stickerImg(file){return new Promise((res,rej)=>{if(!file||!/^image\//.test(file.type))return rej(new Error('Pick a picture.'));if(file.size>4*1048576)return rej(new Error('Keep it under 4 MB.'));
  const fr=new FileReader();fr.onerror=()=>rej(new Error('Couldn’t read that file.'));fr.onload=()=>{const d=String(fr.result);
    if(/^data:image\/gif/.test(d))return d.length>120000?rej(new Error('That GIF is too big for a sticker (about 85 KB at most).')):res(d);
    const im=new Image();im.onerror=()=>rej(new Error('That picture couldn’t be opened.'));im.onload=()=>{const N=160,c=document.createElement('canvas');c.width=N;c.height=N;const x=c.getContext('2d'),r=Math.min(N/im.width,N/im.height);
      x.drawImage(im,(N-im.width*r)/2,(N-im.height*r)/2,im.width*r,im.height*r);let out=c.toDataURL('image/webp',.9);if(!/^data:image\/webp/.test(out))out=c.toDataURL('image/png');
      for(let q=.8;out.length>118000&&q>.3;q-=.1)out=c.toDataURL('image/webp',q);if(out.length>118000)return rej(new Error('That picture is too detailed to fit. Try a simpler one.'));res(out)};im.src=d};fr.readAsDataURL(file)})}
const canExpr=s=>{const me=S().meId();return String(s.ownerId)===String(me)||S().can(s.id,me,'manageExpressions')||(S().isOwner&&S().isOwner(me))};
A.stkDel=async el=>{if(!await ICH.modal.confirm({title:'Delete Sticker',text:'Delete this sticker? Messages that used it will show an empty sticker.',ok:'Delete',danger:true}))return;
  try{await R().update({['serverEmoji/'+el.dataset.sid+'/'+el.dataset.id]:null});ICH.toast('Sticker deleted','ok')}catch(e){ICH.toast('Couldn’t delete it','err')}};

/* Server Settings pages (servers.js calls these) */
ICH.SrvX={
  welcomePage(s){const me=S().meId(),can=isSrvOwner(s);const chans=S().channels(s.id).filter(c=>c.type==='text'||c.type==='announce');
    return '<h2>Welcome & Rules</h2>'+
    '<h3>Welcome Message</h3><p class="muted sm">Posted in the channel you pick whenever someone joins (from an invite or Discover). <code>{user}</code> pings the new member and <code>{server}</code> is the server’s name. **bold** and *italics* work.</p>'+
    '<div class="srow"><div><b>Send a welcome message when someone joins</b></div><div class="sctl">'+ui.toggle(!!s.welcome,'srvWelcomeOn',s.id,!can)+'</div></div>'+
    '<label class="lbl">Channel</label><select class="input" id="wCh"'+(can?'':' disabled')+'><option value="">Pick a channel</option>'+chans.map(c=>'<option value="'+esc(c.id)+'"'+(s.sys===c.id?' selected':'')+'>#'+esc(c.name)+'</option>').join('')+'</select>'+
    '<label class="lbl">Message</label><textarea class="input" id="wMsg" rows="3" maxlength="200"'+(can?'':' disabled')+' placeholder="'+esc(DEF_W)+'">'+esc(s.wmsg||'')+'</textarea>'+
    '<div class="wprev"><small class="muted">Preview</small><div class="msg wprev-msg">'+joinLine(ICH.md(fill(s.wmsg,S().me(),s,true)))+'</div></div>'+
    (can?'<button class="btn success" id="wSave">Save Welcome Message</button>':'<p class="muted">Only the server’s owner can change this.</p>')+
    '<div class="hr"></div><h3>Rules Screen</h3><p class="muted sm">New members see these rules the first time they open the server and press “I’ve read the rules”. Change the rules and everyone sees them once more.</p>'+
    '<div class="srow"><div><b>Show the rules to new members</b></div><div class="sctl">'+ui.toggle(!!s.screenOn,'srvScreenOn',s.id,!can)+'</div></div>'+
    '<textarea class="input" id="rTxt" rows="8" maxlength="2000"'+(can?'':' disabled')+' placeholder="1. Be kind.&#10;2. No spam.&#10;3. Keep it SFW.">'+esc(s.srules||'')+'</textarea>'+(can?'<button class="btn success" id="rSave">Save Rules</button>':'')+
    '<div class="hr"></div><h3>Accent Colour</h3><p class="muted sm">Tints the server’s name bar at the top of the channel list (when there’s no banner).</p><div class="colors">'+ACC.map(c=>'<button class="colordot'+(s.acc===c?' sel':'')+'" style="background:'+c+'" data-act="srvAcc" data-c="'+c+'"'+(can?'':' disabled')+' aria-label="'+c+'"></button>').join('')+
      '<input type="color" id="accIn" value="'+esc(s.acc||'#5865f2')+'"'+(can?'':' disabled')+' aria-label="Custom colour">'+(s.acc&&can?'<button class="btn ghost sm" data-act="srvAcc" data-c="">Clear</button>':'')+'</div>'},
  stickerPage(s){const can=canExpr(s),list=stickersOf(s.id);try{ONLINE&&R().watchEmoji&&R().watchEmoji(s.id)}catch(_){}
    if(!ONLINE)return '<h2>Stickers</h2><p class="muted">Server stickers work on the online site.</p>';
    return '<h2>Stickers</h2><p class="muted">Up to 30 stickers. Everyone in '+esc(s.name)+' can send them here (the sticker button in the message box); people with Nitro or Nitro Basic can send them anywhere. PNG, JPG, WEBP or a small GIF. They’re shown at 160×160.</p>'+
      (can?'<div class="emo-up"><input class="input" id="stkName" maxlength="32" placeholder="sticker_name"><label class="btn primary">'+icon('upload',16)+' Upload Sticker<input type="file" id="stkFile" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label></div>':'<p class="muted">You need Manage Expressions to add stickers.</p>')+
      (list.length?'<div class="stk-admin">'+list.map(e=>'<div class="stk-a"><img src="'+esc(e.img)+'" alt=""><b>'+esc(e.name)+'</b><small>'+esc(e.by!=null?S().displayName(String(e.by)):'')+'</small>'+(can?'<button class="ibtn sm" data-act="stkDel" data-sid="'+esc(s.id)+'" data-id="'+esc(e.id)+'" aria-label="Delete sticker">'+icon('trash',14)+'</button>':'')+'</div>').join('')+'</div>':'<div class="muted pad">No stickers yet.</div>')+
      '<p class="muted sm">'+list.length+' of 30 used.</p>'},
  mount(R0,p){const sid=R0.a,s=S().server(sid);if(!s)return;
    const ws=$('#wSave',p);if(ws)ws.onclick=()=>{const ch=$('#wCh',p).value,msg=$('#wMsg',p).value.trim().slice(0,200);if(!ch)return ICH.toast('Pick the channel the welcome goes to.','err');
      const r=S().updateServer(sid,{sys:ch,wmsg:msg,welcome:true});r.ok?ICH.toast('Welcome message saved: it’s on.','ok'):ICH.toast(r.error,'err')};
    const wm=$('#wMsg',p);if(wm)wm.oninput=()=>{const pv=$('.wprev-msg',p);if(pv)pv.innerHTML=joinLine(ICH.md(fill(wm.value.trim(),S().me(),s,true)))};
    const rs=$('#rSave',p);if(rs)rs.onclick=()=>{const r=S().updateServer(sid,{srules:$('#rTxt',p).value.trim().slice(0,2000)});r.ok?ICH.toast('Rules saved','ok'):ICH.toast(r.error,'err')};
    const ai=$('#accIn',p);if(ai)ai.onchange=()=>{const r=S().updateServer(sid,{acc:ai.value});r.ok?ICH.toast('Accent colour saved','ok'):ICH.toast(r.error,'err')};
    const f=$('#stkFile',p);if(f)f.onchange=async()=>{const file=f.files[0];f.value='';if(!file)return;let name=($('#stkName',p).value||'').trim()||String(file.name||'').replace(/\.[a-z0-9]+$/i,'');name=name.replace(/[^a-zA-Z0-9_]/g,'_').replace(/_+/g,'_').slice(0,32);
      if(!/^[a-zA-Z0-9_]{2,32}$/.test(name))return ICH.toast('Sticker names need 2-32 letters, numbers or underscores.','err');const l=stickersOf(sid);if(l.length>=30)return ICH.toast('This server has 30 stickers already.','err');
      if(l.some(e=>e.name.toLowerCase()===name.toLowerCase()))return ICH.toast('This server already has a sticker called '+name+'.','err');
      try{const img=await stickerImg(file);await R().update({['serverEmoji/'+sid+'/'+R().pushId()]:{name,img,st:true,by:Number(S().meId())||0,at:Math.round(Date.now()+skew())}});ICH.toast('Added the '+name+' sticker','ok')}
      catch(e){ICH.toast(/denied/i.test(e&&e.message||'')?'You need Manage Expressions in this server (and the v1.21 rules published).':(e&&e.message||'Couldn’t add it'),'err')}}}};
A.srvWelcomeOn=el=>{const s=S().server(el.dataset.id);if(!s)return;if(!s.welcome&&!s.sys)return ICH.toast('Pick a channel and press Save Welcome Message first.','err');const r=S().updateServer(s.id,{welcome:!s.welcome});r.ok?ICH.toast(s.welcome?'Welcome messages are off':'Welcome messages are on','ok'):ICH.toast(r.error,'err')};
A.srvScreenOn=el=>{const s=S().server(el.dataset.id);if(!s)return;if(!s.screenOn&&!String(s.srules||'').trim())return ICH.toast('Write the rules and press Save Rules first.','err');const r=S().updateServer(s.id,{screenOn:!s.screenOn});r.ok?ICH.toast(s.screenOn?'Rules screen is off':'New members will see the rules','ok'):ICH.toast(r.error,'err')};
A.srvAcc=el=>{const sid=ICH.route.a,r=S().updateServer(sid,{acc:el.dataset.c||''});r.ok?ICH.toast(el.dataset.c?'Accent colour saved':'Accent colour cleared','ok'):ICH.toast(r.error,'err')};

/* ================================ Mod Menu on profile cards (your servers + ICH staff) ================================ */
const canModHere=(sid,uid)=>{const me=S().meId();if(!sid||String(uid)===String(me))return false;try{if(!S().isMember(sid,uid)&&!S().isBanned(sid,uid))return false;
  return ['timeout','kick','ban','manageRoles','manageNicknames'].some(p=>S().can(sid,me,p))}catch(_){return false}};
if(ICH.Profile&&ICH.Profile.popout){const P=ICH.Profile,_po=P.popout;P.popout=function(uid,anchor,sid){const r=_po.apply(this,arguments);
  try{const p=ICH.popout.el&&ICH.popout.el(),f=p&&p.querySelector('.pc-foot'),me=S().meId();if(f&&!f.querySelector('.srvmod')){
    if(sid&&sid!==OFF()&&canModHere(sid,uid))f.insertAdjacentHTML('afterbegin','<button class="btn secondary sm srvmod" data-act="srvModMenu" data-sid="'+esc(sid)+'" data-id="'+esc(uid)+'">'+icon('shield',14)+' Mod Menu</button>');
    else if(ONLINE&&(!sid||sid===OFF())&&String(uid)!==String(me)&&ICH.ichRole&&ICH.ichRole(me))f.insertAdjacentHTML('afterbegin','<button class="btn secondary sm srvmod" data-act="modMenu" data-id="'+esc(uid)+'">'+icon('shield',14)+' Mod Menu</button>')}}catch(e){console.warn('[mod menu]',e)}
  return r}}
A.srvModMenu=el=>{const r=el.getBoundingClientRect(),sid=el.dataset.sid,id=el.dataset.id;ICH.popout.close();if(ICH.Servers&&ICH.Servers.memberMenu)ICH.Servers.memberMenu(sid,id,{clientX:Math.max(8,r.left),clientY:r.bottom,preventDefault(){},stopPropagation(){}})};

/* ================================ voice messages ================================ */
const VMAX=180;let rec=null;
ICH.VoiceMsg={ok:()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder&&ICH.Files),recording:()=>!!rec};
const fmtT=s=>{s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function vbarPlace(){if(!rec||!rec.bar)return;const c=document.querySelector('#composerWrap .composer')||document.querySelector('#composerWrap');if(!c){stopRec(false);return}
  const b=c.getBoundingClientRect();rec.bar.style.left=b.left+'px';rec.bar.style.width=b.width+'px';rec.bar.style.top=(b.top-rec.bar.offsetHeight-8)+'px'}
A.voiceRec=async()=>{if(rec)return;const c=ctxNow();if(!c||!c.id)return;const me=S().meId();
  if(c.ch&&!S().can(c.ch.serverId,me,'attachFiles'))return ICH.toast('You can’t send files (or voice messages) in this channel.','err');
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}
  catch(e){return ICH.toast(/NotFound|DevicesNotFound/i.test(e&&e.name||'')?'No microphone was found.':'ICH needs your microphone for voice messages. Allow it (the icon in the address bar) and try again.','err')}
  const types=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/webm','audio/mp4'];const type=types.find(t=>{try{return MediaRecorder.isTypeSupported(t)}catch(_){return false}})||'';
  let mr;try{mr=new MediaRecorder(stream,type?{mimeType:type,audioBitsPerSecond:48000}:undefined)}catch(e){stream.getTracks().forEach(t=>t.stop());return ICH.toast('This browser can’t record audio here.','err')}
  rec={mr,stream,chunks:[],t0:Date.now(),chId:c.id,send:false,an:null,ac:null,bar:null,timer:0,buf:null};
  mr.ondataavailable=e=>{if(rec&&e.data&&e.data.size)rec.chunks.push(e.data)};const mine=rec;mr.onstop=()=>finishRec(mine);
  try{const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC(),an=ac.createAnalyser();an.fftSize=256;ac.createMediaStreamSource(stream).connect(an);rec.ac=ac;rec.an=an;rec.buf=new Uint8Array(an.fftSize)}catch(_){}
  const bar=document.createElement('div');bar.className='vrec';bar.setAttribute('role','status');
  bar.innerHTML='<span class="vr-dot"></span><b class="vr-t">0:00</b><span class="vr-lv">'+'<i></i>'.repeat(24)+'</span><small class="vr-max">max '+fmtT(VMAX)+'</small><button class="btn ghost sm" data-vr="x" aria-label="Cancel">'+icon('trash',16)+' Cancel</button><button class="btn primary sm" data-vr="send" aria-label="Send voice message">'+'<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg> Send</button>';
  document.body.appendChild(bar);rec.bar=bar;bar.addEventListener('click',e=>{const b=e.target.closest('[data-vr]');if(!b)return;stopRec(b.dataset.vr==='send')});
  mr.start(250);vbarPlace();
  rec.timer=setInterval(()=>{if(!rec)return;const s=(Date.now()-rec.t0)/1000;const t=rec.bar.querySelector('.vr-t');if(t)t.textContent=fmtT(s);
    if(rec.an){rec.an.getByteTimeDomainData(rec.buf);let pk=0;for(let i=0;i<rec.buf.length;i++)pk=Math.max(pk,Math.abs(rec.buf[i]-128));const lv=Math.min(1,pk/70),is=rec.bar.querySelectorAll('.vr-lv i');
      for(let i=0;i<is.length-1;i++)is[i].style.transform=is[i+1].style.transform;if(is.length)is[is.length-1].style.transform='scaleY('+(0.15+lv*0.85).toFixed(2)+')'}
    const cx=ctxNow();if(!cx||cx.id!==rec.chId)return stopRec(false);
    if(s>=VMAX){ICH.toast('Voice messages are at most '+fmtT(VMAX)+'. Sending it.');stopRec(true)}else vbarPlace()},120)};
function stopRec(send){if(!rec)return;rec.send=!!send;clearInterval(rec.timer);try{if(rec.mr.state!=='inactive')rec.mr.stop();else finishRec(rec)}catch(_){finishRec(rec)}}
document.addEventListener('keydown',e=>{if(rec&&e.key==='Escape'){e.stopPropagation();stopRec(false)}},true);
async function finishRec(r){if(!r||r.done)return;r.done=true;if(rec===r)rec=null;clearInterval(r.timer);try{r.stream.getTracks().forEach(t=>t.stop())}catch(_){}try{r.ac&&r.ac.close()}catch(_){}if(r.bar)r.bar.remove();
  if(!r.send)return;const secs=(Date.now()-r.t0)/1000;if(secs<0.8||!r.chunks.length)return ICH.toast('That was too short to send.');
  const mime=String(r.mr.mimeType||(r.chunks[0]&&r.chunks[0].type)||'audio/webm').split(';')[0]||'audio/webm';const ext=/ogg/.test(mime)?'ogg':/mp4|aac/.test(mime)?'m4a':'weba';
  const d=new Date(),stamp=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'-'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0')+String(d.getSeconds()).padStart(2,'0');
  let file;try{file=new File([new Blob(r.chunks,{type:mime})],'voice-message-'+stamp+'.'+ext,{type:mime})}catch(_){return ICH.toast('Couldn’t make the voice message.','err')}
  const c=ctxNow();if(!c||c.id!==r.chId)return ICH.toast('Voice message discarded: you left the conversation.');
  if(!document.getElementById('composer'))return ICH.toast('You can’t send messages here right now.','err');
  ICH.Chat.addFiles([file]);const a=ICH.Chat.lastPending&&ICH.Chat.lastPending();if(!a||a.name!==file.name)return;
  if(a.probing){try{await a.probing}catch(_){}}a.dur=Math.round(secs*10)/10;A.sendMsg&&A.sendMsg()}
window.addEventListener('resize',vbarPlace);

/* ================================ login streaks ================================ */
const dayNum=()=>{const d=new Date();return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)};
const parseStreak=s=>{const m=/^(\d{1,5}),(\d{1,6})$/.exec(String(s||''));return m?{n:+m[1],d:+m[2]}:null};
ICH.streakOf=u=>{const p=parseStreak(u&&u.streak);if(!p)return 0;return p.d>=dayNum()-1?p.n:0};
ICH.streakChip=u=>{const n=ICH.streakOf(u);return n>=2?'<span class="streak-chip" data-tip="'+n+'-day login streak" aria-label="'+n+'-day login streak">🔥'+n+'</span>':''};
let streakDone=0,streakBusy=false;
{const _s=ICH.onSuspended;ICH.onSuspended=function(me){try{const id=String(me&&me.id||S().meId()||''),k='ich-susp-day:'+id;if(id&&!lsGet(k,''))lsSet(k,String(dayNum()))}catch(_){}return _s&&_s.apply(this,arguments)}}
async function bumpStreak(){if(!ONLINE||!ICH.ready||streakBusy||!R()||!R().getT)return;const me=String(S().meId()||'');if(!me)return;const t=dayNum();if(streakDone===t)return;streakBusy=true;
  try{let v;try{v=await R().getT('ich2/users/'+me+'/streak',9000)}catch(_){return}
    const p=parseStreak(v);if(p&&p.d===t){streakDone=t;return}
    /* v1.23.2: days you couldn't get in because of a suspension don't break the streak (this browser noted when it started) */
    const sk='ich-susp-day:'+me,sd=+lsGet(sk,'')||0,held=!!(p&&sd&&p.d<t-1&&p.d>=sd-1);if(sd)try{localStorage.removeItem(sk)}catch(_){}
    const n=p&&(p.d===t-1||held)?Math.min(99999,p.n+1):1;
    await R().update({['ich2/users/'+me+'/streak']:n+','+t});streakDone=t;
    if(n>=2)ICH.toast('🔥 '+n+'-day login streak!'+(n%7===0?' That’s '+(n/7)+' week'+(n===7?'':'s')+' in a row.':''),'ok')}
  catch(e){if(!/denied/i.test(e&&e.message||''))streakDone=0;else streakDone=t}
  finally{streakBusy=false}}
setInterval(bumpStreak,10*6e4);{const t=setInterval(()=>{if(!ICH.ready)return;clearInterval(t);setTimeout(bumpStreak,6000)},700)}

/* ================================ Nitro bought for 3 days: tidy up when it ends ================================ */
async function trialSweep(){if(!ONLINE||!ICH.ready||!R()||!R().getT)return;const me=String(S().meId()||'');if(!me||me===SUPER)return;
  try{if(ICH.Entitlements.has(me,'profileBanner')||(S().isOwner&&S().isOwner(me)))return}catch(_){return}
  const u=S().me();if(!u)return;const hasB=!!(u.banner&&u.banner.img),hasG=!!u.avatarGif;if(!hasB&&!hasG)return;
  let tv=null;try{tv=await R().getT('ich2/nitroTrial/'+me,9000)}catch(_){return}
  if(typeof tv!=='number'||tv>Date.now()+skew())return;/* never had the 3-day Nitro (or it's still running): leave it */
  const done='ich-trial-swept:'+me+':'+tv;if(lsGet(done,''))return;
  const p={};if(hasB)p['avatars/'+me+'/b']='';if(hasG)p['avatars/'+me+'/g']='';
  try{await R().update(p);lsSet(done,'1');ICH.toast('Your 3 days of Nitro ended, so your banner image'+(hasG&&hasB?' and animated avatar were':hasG?' was kept and your animated avatar was':' was')+' taken off. Get Nitro again to put '+(hasB&&hasG?'them':'it')+' back.')}catch(_){}}
setInterval(trialSweep,60e3);{const t=setInterval(()=>{if(!ICH.ready)return;clearInterval(t);setTimeout(trialSweep,9000)},700)}
/* when the 3 days run out while ICH is open, redraw so the Nitro look goes away (the plan check reads the end time) */
setInterval(()=>{try{if(!ONLINE||!R()||!R().trialOf)return;const me=S().meId(),u=R().trialOf(me);if(u&&u-Date.now()<61e3)setTimeout(()=>ICH.refresh&&ICH.refresh(['entitlements','users']),Math.max(0,u-Date.now())+500)}catch(_){}},60e3);

/* ================================ Settings > What's New ================================ */
if(ICH.settingsSections){ICH.settingsSections.whatsnew=function(){const L=ICH.UPDATE_LOG||[];
  return '<h2>What’s New</h2><p class="muted">You’re on Itsuki’s Chat Hub <b>'+esc(ICH.VERSION||'')+'</b>'+(ICH.BUILD_ID?' <small>('+esc(ICH.BUILD_ID)+')</small>':'')+'.</p>'+
    L.map((e,i)=>'<div class="wn-card'+(i?'':' latest')+'"><div class="wn-h"><span class="wn-v">v'+esc(e.v)+'</span>'+(i?'':'<span class="chip ok">Latest</span>')+'<small>'+esc(e.date||'')+'</small></div><h3>'+esc(e.title||('Version '+e.v))+'</h3><ul class="wn-list">'+
      (e.items||[]).map(([k,t])=>'<li class="wn-'+esc(k)+'"><span class="wn-tag">'+(k==='fix'?'Fixed':k==='chg'?'Changed':'New')+'</span><span>'+esc(t)+'</span></li>').join('')+'</ul></div>').join('')}}
/* v1.21.1: after an update, Settings opens on What's New until you've looked at it. "Seen" is saved to your account
   (pref seenVer = ich2/prefs/<you>/seenVer), so it follows you to other devices and browsers. */
/* v1.30.4: it goes by the newest entry in the log, number for number: 1.30.4 is not 1.30.3. A version without an entry says nothing. */
const VER=String((ICH.UPDATE_LOG&&ICH.UPDATE_LOG[0]||{}).v||ICH.VERSION||'');let verReady=false;
const unseen=()=>{if(!verReady||!S().meId())return false;const v=S().pref('seenVer',null);return v!==VER};
ICH.defaultSettingsSec=()=>unseen()?'whatsnew':null;
function markSeen(){if(!verReady||!unseen())return;try{S().setPref('seenVer',VER)}catch(_){}lsSet('ich-seen-ver',VER);setTimeout(()=>ICH.Shell&&ICH.Shell.renderChrome&&ICH.Shell.renderChrome(),50)}
/* the gear opens What's New instead of My Account while there's an unseen update (on phones the list shows, with NEW on it) */
{const _st=A.settings;A.settings=function(el){if(unseen()&&!(el&&el.dataset&&el.dataset.sec)&&innerWidth>900)return ICH.go('settings/whatsnew');return _st.apply(this,arguments)}}
if(ICH.settingsSections){const P=ICH.settingsSections,_wn=P.whatsnew;P.whatsnew=function(){const h=_wn.apply(this,arguments);setTimeout(markSeen,800);return h}}
/* a "NEW" dot on What's New in the settings list while it's unseen */
setInterval(()=>{const b=document.querySelector('.snav-i[data-to="settings/whatsnew"]');if(b)b.classList.toggle('wn-new',unseen())},1000);
{const t=setInterval(()=>{if(!ICH.ready)return;clearInterval(t);
  /* give the account's settings a few seconds to arrive before deciding */
  setTimeout(()=>{verReady=true;if(!unseen())return;
    if(ICH.route&&ICH.route.page==='settings'&&!ICH.route.a)ICH.render();
    ICH.toast('Itsuki’s Chat Hub updated to '+VER+'. Settings opens on What’s New so you can see what changed.','ok')},5000)},800)}
})();
