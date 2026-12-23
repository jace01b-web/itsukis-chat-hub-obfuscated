/* js/features/mentions.js - v1.15.2 Discord's @ and # autocomplete in the composer (and the edit box).
 *
 *   @          the 5 people most recently active here who are online (you included), then other people online
 *   @name      the 5 closest matches: exact, then starts with, then a word starting with, then containing (online and
 *              recently active people first). @everyone / @here are offered to people allowed to use them.
 *   @role      v1.24.0: this server's roles you may ping (shown under the members)
 *   #          this server's text channels (5, in sidebar order);  #name  the closest channel names
 *   v1.18 in a DM, @ only offers the people in it (the other person first, then you); anyone else only by their exact
 *   username or account number: @<67> (which is also sent as a ping to account 67).
 * Up / Down to move, Enter or Tab to pick, Esc to close. Only users already loaded on this page are searched (nothing is
 * downloaded to fill the list), at most 5 shown at a time.
 *
 * v1.15.3 pings are stored by id, like Discord: in the box you see "@username", the message says <@userId> (and
 * <#channelId> for channels), so renaming never breaks an old ping; it always shows the current name.
 *   - In the box a picked ping is one piece ("pill"): highlighted, Backspace / Delete removes all of it, the caret can't go
 *     inside it, and copy / paste keeps it a ping. (Kept in the text between two invisible marks, U+2068 / U+2069.)
 *   - On send, pills and typed exact "@username" / "#channel" become ids (not inside `code`). Editing turns them back into
 *     pills; "Copy Text", reply previews, pins, search and notifications show names. */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH,icon=ICH.icon,A=ICH.actions,S=()=>ICH.Store,ui=()=>ICH.ui;
const MAX=5;
const HASH='<svg class="mac-hash" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10.99 3.16A1 1 0 1 0 9 2.84L8.15 8H4a1 1 0 0 0 0 2h3.82l-.67 4H3a1 1 0 1 0 0 2h3.82l-.8 4.84a1 1 0 0 0 1.97.32L8.85 16h4.97l-.8 4.84a1 1 0 0 0 1.97.32l.86-5.16H20a1 1 0 1 0 0-2h-3.82l.67-4H21a1 1 0 1 0 0-2h-3.82l.8-4.84a1 1 0 1 0-1.97-.32L15.15 8h-4.97l.8-4.84ZM14.15 14l.67-4H9.85l-.67 4h4.97Z"/></svg>';
const MEGA='<svg class="mac-hash" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.56 2a3 3 0 0 0-2.46 1.28 3.85 3.85 0 0 1-1.86 1.42l-8.9 3.18a.5.5 0 0 0-.34.47v10.09a3 3 0 0 0 2.27 2.9l.62.16c1.57.4 3.15-.56 3.55-2.12a.92.92 0 0 1 1.23-.63l2.36.94c.42.27.79.62 1.07 1.03A3 3 0 0 0 19.56 22h.94a.5.5 0 0 0 .5-.5v-19a.5.5 0 0 0-.5-.5h-.94ZM4.5 9a.5.5 0 0 0-.5.5v5c0 .28.22.5.5.5h.5a.5.5 0 0 0 .5-.5v-5a.5.5 0 0 0-.5-.5h-.5Z"/></svg>';
const AT='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 4.6 18.88 1 1 0 1 0-.92-1.78A8 8 0 1 1 20 12v.75c0 1.06-.86 1.75-1.75 1.75S16.5 13.81 16.5 12.75V8a1 1 0 1 0-2 0v.27a4.5 4.5 0 1 0 .73 6.42A3.73 3.73 0 0 0 18.25 16.5 3.74 3.74 0 0 0 22 12.75V12A10 10 0 0 0 12 2Zm0 12.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z"/></svg>';

const OFFICIAL=()=>(ICH.CONFIG&&ICH.CONFIG.OFFICIAL_SERVER)||'ich';
const ctx=()=>ICH.Chat&&ICH.Chat.ctxInfo?ICH.Chat.ctxInfo(ICH.route):{};
const onlineNow=u=>{try{return S().presence(u)!=='offline'}catch(_){return false}};
function onlineIds(){const R=ICH.Remote;if(ICH.MODE==='online'&&R&&R.online)return [...R.online];return ICH.IDB.all('users').filter(onlineNow).map(u=>u.id)}
/* who spoke here lately, newest first */
function recentAuthors(c){const seen=new Set(),out=[];const ms=S().messages(c.id)||[];for(let i=ms.length-1;i>=0&&out.length<40&&i>=ms.length-150;i--){const a=ms[i].authorId;if(!a||ms[i].sys||seen.has(a))continue;seen.add(a);out.push(a)}return out}
function okUser(u,c){if(!u||u.deleted)return false;const sid=c.ch&&c.ch.serverId;return !(sid&&sid!==OFFICIAL()&&!S().isMember(sid,u.id))}
function roleColor(sid,id){if(!sid)return '';try{const r=S().memberRoles(sid,id).filter(r=>r.color)[0];return r?r.color:''}catch(_){return ''}}
function nickOf(sid,id){if(!sid||!S().member)return '';const m=S().member(sid,id);return m&&m.nick||''}

/* v1.18 DMs: only the people in the DM, the other person first (then you). Someone else only when you name them exactly:
   their exact username (@name) or their account number (@<67>). */
function dmUsers(c,q){const me=S().meId(),mem=(c.dm.members||[]).map(String),get=id=>S().user(id),out=[],seen=new Set();
  const push=u=>{if(out.length<MAX&&u&&!u.deleted&&!seen.has(String(u.id))){seen.add(String(u.id));out.push(u)}};
  const order=mem.filter(id=>id!==String(me)).concat([String(me)]);
  if(!q){order.forEach(id=>push(get(id)));return out}
  const idm=/^<(\d{1,12})>?$/.exec(q);
  if(idm){const u=get(idm[1]);if(u)push(u);else if(ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.wantLegacyUser)try{ICH.Remote.wantLegacyUser(idm[1])}catch(_){}return out}
  const ql=q.toLowerCase(),sc=[];
  order.forEach((id,i)=>{const u=get(id);if(!u)return;let s=9;for(const n of [(u.username||'').toLowerCase(),(u.display||'').toLowerCase()]){if(!n)continue;if(n===ql)s=Math.min(s,0);else if(n.startsWith(ql))s=Math.min(s,1);else if(n.split(/[\s._-]+/).some(w=>w.startsWith(ql)))s=Math.min(s,2);else if(n.includes(ql))s=Math.min(s,3)}if(s<9)sc.push([u,s,i])});
  sc.sort((a,b)=>a[1]-b[1]||a[2]-b[2]).forEach(x=>push(x[0]));
  const ex=byUsername(q);if(ex)push(ex);
  else if(ql.length>=2&&ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.idOf)try{ICH.Remote.idOf(ql)}catch(_){}
  return out}
function users(c,q){if(c.dm&&!(c.ch&&c.ch.serverId))return dmUsers(c,q);const me=S().meId(),sid=c.ch&&c.ch.serverId,rec=recentAuthors(c),recI=new Map(rec.map((id,i)=>[id,i])),dmM=new Set(c.dm?c.dm.members:[]);
  const get=id=>S().user(id),out=[],seen=new Set(),push=u=>{if(out.length<MAX&&u&&!seen.has(u.id)&&okUser(u,c)){seen.add(u.id);out.push(u)}};
  if(!q){/* recently active and online (you count), then online, then recently active */
    const on=new Set(onlineIds());on.add(me);
    if(c.dm)c.dm.members.forEach(id=>push(get(id)));
    rec.forEach(id=>{if(on.has(id))push(get(id))});
    for(const id of on){if(out.length>=MAX)break;push(get(id))}
    rec.forEach(id=>push(get(id)));if(!seen.has(me))push(get(me));
    return out}
  const ql=q.toLowerCase(),scored=[];
  ICH.IDB.all('users').forEach(u=>{if(!okUser(u,c))return;const un=(u.username||'').toLowerCase(),dn=(u.display||'').toLowerCase(),nk=nickOf(sid,u.id).toLowerCase();let s=9;
    for(const n of [un,dn,nk]){if(!n)continue;if(n===ql)s=Math.min(s,0);else if(n.startsWith(ql))s=Math.min(s,1);else if(n.split(/[\s._-]+/).some(w=>w.startsWith(ql)))s=Math.min(s,2);else if(n.includes(ql))s=Math.min(s,3)}
    if(s<9)scored.push([u,s,onlineNow(u)||u.id===me?0:1,dmM.has(u.id)?0:1,recI.has(u.id)?recI.get(u.id):999,un.length])});
  scored.sort((a,b)=>a[1]-b[1]||a[3]-b[3]||a[2]-b[2]||a[4]-b[4]||a[5]-b[5]);scored.slice(0,MAX).forEach(x=>out.push(x[0]));
  /* not loaded yet? an exact username is looked up once (online), and the list refreshes when it arrives */
  if(out.length<MAX&&ql.length>=2&&ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.idOf)try{ICH.Remote.idOf(ql)}catch(_){}
  return out}
function channels(c,q){const sid=c.ch&&c.ch.serverId;if(!sid)return [];const hid=S().hiddenChannels?S().hiddenChannels():[],all=S().channels(sid).filter(x=>(x.type==='text'||x.type==='announce'||!x.type)&&!hid.includes(x.id));
  if(!q)return all.slice(0,MAX);const ql=q.toLowerCase(),sc=[];
  all.forEach((x,i)=>{const n=String(x.name||'').toLowerCase();const s=n===ql?0:n.startsWith(ql)?1:n.split(/[-_]+/).some(w=>w.startsWith(ql))?2:n.includes(ql)?3:9;if(s<9)sc.push([x,s,i])});
  return sc.sort((a,b)=>a[1]-b[1]||a[2]-b[2]).slice(0,MAX).map(x=>x[0])}

/* v1.24.0: roles you may ping here: "Allow anyone to @mention this role" is on, or you may mention everyone and all roles */
const RM='\u2060';/* an invisible mark after the @ in a role's pill, so a role is never mixed up with a person of the same name */
function pingRoles(c,q){const sid=c.ch&&c.ch.serverId;if(!sid)return [];const me=S().meId(),ql=q.toLowerCase(),sc=[];
  S().roles(sid).forEach((r,i)=>{if(!(r.pos>0)||!S().canPingRole(sid,me,r))return;const n=String(r.name||'').toLowerCase();const s=!ql?3:n===ql?0:n.startsWith(ql)?1:n.split(/[\s._-]+/).some(w=>w.startsWith(ql))?2:n.includes(ql)?3:9;if(s<9)sc.push([r,s,i])});
  return sc.sort((a,b)=>a[1]-b[1]||a[2]-b[2]).slice(0,q?MAX:3).map(x=>x[0])}
const roleByName=(sid,n)=>{if(!sid)return null;n=String(n||'').toLowerCase();return S().roles(sid).find(r=>r.pos>0&&String(r.name||'').trim().slice(0,38).toLowerCase()===n.slice(0,38))||null};
/* ---------- the popup ---------- */
let ac=null,dismissed=null;/* Esc: stay closed for this @/# until you start another one */
function close(){if(ac){ac.el.remove();ac=null}}
function rowsHtml(){const c=ac.c,sid=c.ch&&c.ch.serverId;
  if(ac.kind==='@')return (ac.list[0]&&ac.list[0].role?'':'<div class="mac-h">Members</div>')+ac.list.map((x,i)=>{const on=i===ac.i?' on':'';
      if(x.special)return '<div class="mac-r sp'+on+'" data-i="'+i+'" role="option" aria-selected="'+(i===ac.i)+'"><span class="mac-ic">'+AT+'</span><span class="mac-n">@'+x.special+'</span><span class="mac-u">'+esc(x.desc)+'</span></div>';
      if(x.role)return (i&&ac.list[i-1].role?'':'<div class="mac-h">Roles</div>')+'<div class="mac-r'+on+'" data-i="'+i+'" role="option" aria-selected="'+(i===ac.i)+'"><span class="mac-ic"><i class="mac-rd" style="background:'+esc(x.role.color||'#99aab5')+'"></i></span><span class="mac-n" style="color:'+esc(x.role.color||'inherit')+'">@'+esc(x.role.name)+'</span><span class="mac-u">Notifies everyone with this role</span></div>';
      const u=x,col=roleColor(sid,u.id),nk=nickOf(sid,u.id);
      return '<div class="mac-r'+on+'" data-i="'+i+'" role="option" aria-selected="'+(i===ac.i)+'"><span class="mac-av">'+ui().avatar(u,24,{status:true,deco:false})+'</span><span class="mac-n"'+(col?' style="color:'+esc(col)+'"':'')+'>'+esc(nk||u.display||u.username)+'</span><span class="mac-u">'+esc(u.username)+'</span></div>'}).join('');
  return '<div class="mac-h">Text Channels</div>'+ac.list.map((x,i)=>{const cat=x.parent&&ICH.IDB.get('channels',x.parent);
    return '<div class="mac-r'+(i===ac.i?' on':'')+'" data-i="'+i+'" role="option" aria-selected="'+(i===ac.i)+'"><span class="mac-ic">'+(x.type==='announce'?MEGA:HASH)+'</span><span class="mac-n">'+esc(x.name)+'</span><span class="mac-u mac-cat">'+esc(cat?cat.name:'')+'</span></div>'}).join('')}
function draw(){ac.el.innerHTML='<div class="mac-in" role="listbox">'+rowsHtml()+'</div>';
  const r=(ac.t.closest('.composer')||ac.t).getBoundingClientRect();ac.el.style.left=r.left+'px';ac.el.style.width=r.width+'px';ac.el.style.top=Math.max(8,r.top-ac.el.offsetHeight-8)+'px'}
function update(t){if(!t||t.selectionStart!==t.selectionEnd)return close();const pos=t.selectionStart,before=t.value.slice(0,pos);
  const m=/(^|[\s(])([@#])([^\s@#]{0,32})$/.exec(before);if(!m){dismissed=null;return close()}const kind=m[2],q=m[3],c=ctx();if(!c||!c.id)return close();
  if(dismissed&&dismissed.t===t&&dismissed.start===pos-q.length-1)return close();dismissed=null;
  if(kind==='#'&&!/^[a-z0-9_-]*$/i.test(q))return close();
  let list=kind==='@'?users(c,q):channels(c,q);
  if(kind==='@'){const sid=c.ch&&c.ch.serverId,ql=q.toLowerCase();
    if(sid&&S().can(sid,S().meId(),'mentionEveryone'))[['everyone','Notify everyone who has permission to view this channel.'],['here','Notify everyone online who has permission to view this channel.']].forEach(([k,d])=>{if(k.startsWith(ql))list=list.concat({special:k,desc:d})});
    list=list.concat(pingRoles(c,q).map(r=>({role:r})))}
  if(!list.length)return close();
  if(!ac){const el=document.createElement('div');el.className='mac';document.body.appendChild(el);ac={el,i:0}}
  const same=ac.kind===kind&&ac.q===q;ac.t=t;ac.c=c;ac.kind=kind;ac.q=q;ac.start=pos-q.length-1;ac.list=list;if(!same)ac.i=0;ac.i=Math.min(ac.i,list.length-1);draw()}
function pick(i){if(!ac)return;const x=ac.list[i],t=ac.t;if(!x)return;const end=t.selectionStart;
  const v=ac.kind==='#'?'#'+x.name:x.role?'@'+RM+String(x.role.name).trim().replace(/[\u2068\u2069\n]/g,'').slice(0,38):x.special?'@'+x.special:'@'+x.username;t.setRangeText(PL+v+PR+' ',ac.start,end,'end');close();t.dispatchEvent(new Event('input',{bubbles:true}));t.focus()}
let raf=0;const isBox=t=>t&&(t.id==='composer'||t.id==='editBox');
document.addEventListener('input',e=>{if(!isBox(e.target))return;const t=e.target;cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>update(t))},true);
document.addEventListener('keyup',e=>{if(isBox(e.target)&&/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key))update(e.target)},true);
document.addEventListener('click',e=>{if(isBox(e.target))update(e.target)},true);
document.addEventListener('keydown',e=>{if(!ac||e.target!==ac.t)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopImmediatePropagation();ac.i=(ac.i+(e.key==='ArrowDown'?1:-1)+ac.list.length)%ac.list.length;draw()}
  else if(e.key==='Enter'||e.key==='Tab'){if(e.shiftKey&&e.key==='Enter')return;e.preventDefault();e.stopImmediatePropagation();pick(ac.i)}
  else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancelAnimationFrame(raf);dismissed={t:ac.t,start:ac.start};close()}},true);
document.addEventListener('mousedown',e=>{if(!ac)return;const r=e.target.closest&&e.target.closest('.mac-r');if(r&&ac.el.contains(r)){e.preventDefault();pick(+r.dataset.i)}else if(!(e.target.closest&&e.target.closest('.mac'))&&e.target!==ac.t)close()},true);
document.addEventListener('mousemove',e=>{if(!ac)return;const r=e.target.closest&&e.target.closest('.mac-r');if(r&&ac.el.contains(r)&&+r.dataset.i!==ac.i){ac.i=+r.dataset.i;draw()}});
document.addEventListener('focusout',e=>{if(ac&&e.target===ac.t)setTimeout(()=>{if(ac&&document.activeElement!==ac.t)close()},120)});
window.addEventListener('hashchange',close);window.addEventListener('resize',()=>{if(ac)draw()});
/* someone looked up by name just arrived: refresh the open list */
/* v1.18: also when nothing matched yet (an exact name typed in a DM shows up once that person is loaded) */
ICH.IDB.onChange(st=>{if(st!=='users')return;const t=ac?ac.t:document.activeElement;if(isBox(t))requestAnimationFrame(()=>update(t))});

/* ---------- "#channel" in messages becomes a link ---------- */
function chanByName(sid,name){const n=name.toLowerCase();return S().channels(sid).find(x=>x.type!=='category'&&x.type!=='voice'&&String(x.name||'').toLowerCase()===n)}
const md0=ICH.md;
ICH.md=function(text,opts){let h=md0.apply(this,arguments);const sid=opts&&opts.emoSid;
  if(h.indexOf('&lt;#')>=0)h=h.replace(/(<pre[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>)|&lt;#([A-Za-z0-9_-]{1,40})&gt;/g,(m0,skip,id)=>{if(skip)return skip;const c=ICH.IDB.get('channels',id);
    return c?'<span class="at-mention ch-mention" data-act="goChannel" data-sid="'+esc(c.serverId)+'" data-id="'+esc(c.id)+'" role="link" tabindex="0">'+(c.type==='announce'?MEGA:HASH)+esc(c.name)+'</span>':'<span class="at-mention ch-mention dead">'+HASH+'deleted-channel</span>'});
  if(!sid||h.indexOf('#')<0)return h;
  return h.replace(/(<pre[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>|<a [\s\S]*?<\/a>)|(^|[\s(>])#([a-z0-9_-]{1,40})(?![\w-])/gi,(m0,skip,pre,name)=>{if(skip)return skip;const c=chanByName(sid,name);
    return c?pre+'<span class="at-mention ch-mention" data-act="goChannel" data-sid="'+esc(sid)+'" data-id="'+esc(c.id)+'" role="link" tabindex="0">'+(c.type==='announce'?MEGA:HASH)+esc(c.name)+'</span>':m0})};
A.goChannel=el=>{const sid=el.dataset.sid,id=el.dataset.id;if(sid&&id)ICH.go('server/'+sid+'/'+id)};
/* ================= v1.15.3: pings by id, pills in the box ================= */
const PL='⁨',PR='⁩',PILL=/⁨[@#][^⁨⁩\n]{1,40}⁩/g;
const byUsername=n=>{n=String(n||'').toLowerCase();if(!n)return null;return ICH.IDB.all('users').find(u=>!u.deleted&&String(u.username||'').toLowerCase()===n)||null};
const outsideCode=(text,fn)=>String(text).split(/(```[\s\S]*?```|`[^`\n]+`)/g).map((p,i)=>i%2?p:fn(p)).join('');
const sidOf=chId=>{try{return S().channelServerId(chId)||null}catch(_){return null}};
/* box text -> message text (ids). Safe to run twice. */
function encode(text,sid){if(!text||(text.indexOf('@')<0&&text.indexOf('#')<0&&text.indexOf(PL)<0))return String(text||'').replace(/[⁨⁩]/g,'');
  return outsideCode(text,part=>{
    part=part.replace(PILL,tok=>{const k=tok[1],n=tok.slice(2,-1);
      if(k==='@'&&n[0]===RM){const r=roleByName(sid,n.slice(1));return r?'<@&'+S().roleKey(r)+'>':'@'+n.slice(1)}
      if(k==='@'){if(/^(everyone|here)$/i.test(n))return '@'+n.toLowerCase();const u=byUsername(n);return u?'<@'+u.id+'>':'@'+n}
      const c=sid&&chanByName(sid,n);return c?'<#'+c.id+'>':'#'+n});
    /* v1.18: @<67> pings account 67 (like <@67>) */
    part=part.replace(/@<(\d{1,12})>/g,'<@$1>');
    part=part.replace(/(^|[^\w\/@<;])@([a-zA-Z0-9_.-]{1,32})/g,(m,pre,n)=>{if(/^(everyone|here)$/i.test(n))return m;let u=byUsername(n),tail='';
      if(!u){const t=n.replace(/[.\-]+$/,'');if(t&&t!==n){u=byUsername(t);if(u)tail=n.slice(t.length)}}if(!u&&sid){/* typed out in full: @mods */const r=roleByName(sid,n);if(r&&S().canPingRole(sid,S().meId(),r))return pre+'<@&'+S().roleKey(r)+'>'}return u?pre+'<@'+u.id+'>'+tail:m});
    if(sid)part=part.replace(/(^|[\s(])#([a-z0-9_-]{1,40})(?![\w-])/gi,(m,pre,n)=>{const c=chanByName(sid,n);return c?pre+'<#'+c.id+'>':m});
    return part.replace(/[⁨⁩]/g,'')})}
/* message text -> box text (for editing): ids back into pills */
const roleIn=k=>{const c=ctx(),sid=c&&c.ch&&c.ch.serverId;return (sid&&S().roleByKey(sid,k))||ICH.IDB.all('roles').find(r=>r.pos>0&&S().roleKey(r)===k)||null};
function toEditable(text){return String(text||'').replace(/<@&([A-Za-z0-9_-]{1,40})>/g,(m,k)=>{const r=roleIn(k);return r?PL+'@'+RM+String(r.name).trim().slice(0,38)+PR:m}).replace(/<@([A-Za-z0-9_-]{1,40})>/g,(m,id)=>{const u=S().user(id);return u&&u.username?PL+'@'+u.username+PR:m})
  .replace(/<#([A-Za-z0-9_-]{1,40})>/g,(m,id)=>{const c=ICH.IDB.get('channels',id);return c?PL+'#'+c.name+PR:m})}
/* message text -> readable text. names:'display' (previews) or 'username' (copying: pastes back as pings) */
function plain(text,names){const un=names==='username';return String(text||'').replace(/<@&([A-Za-z0-9_-]{1,40})>/g,(m,k)=>{const r=roleIn(k);return '@'+(r?r.name:'deleted-role')}).replace(/<@([A-Za-z0-9_-]{1,40})>/g,(m,id)=>{const u=S().user(id);
    if(!u&&ICH.Remote&&ICH.Remote.wantLegacyUser)try{ICH.Remote.wantLegacyUser(id)}catch(_){}return '@'+(u?(un?u.username:(u.display||u.username)):'unknown-user')})
  .replace(/<#([A-Za-z0-9_-]{1,40})>/g,(m,id)=>{const c=ICH.IDB.get('channels',id);return '#'+(c?c.name:'deleted-channel')}).replace(/[⁨⁩]/g,'')}
/* plain text pasted / typed -> pills where it names someone / a channel exactly */
function pillify(text,sid){return outsideCode(text,part=>{part=part.replace(/(^|[^\w\/@<;⁨])@([a-zA-Z0-9_.-]{1,32})/g,(m,pre,n)=>{if(/^(everyone|here)$/i.test(n))return pre+PL+'@'+n.toLowerCase()+PR;const u=byUsername(n);return u?pre+PL+'@'+u.username+PR:m});
  if(sid)part=part.replace(/(^|[\s(])#([a-z0-9_-]{1,40})(?![\w-])/gi,(m,pre,n)=>{const c=chanByName(sid,n);return c?pre+PL+'#'+c.name+PR:m});return part})}

/* ---- the pill behaviour in the box ---- */
const pills=v=>{const out=[];if(v.indexOf(PL)<0)return out;PILL.lastIndex=0;let m;while((m=PILL.exec(v)))out.push([m.index,m.index+m[0].length]);return out};
const fire=t=>t.dispatchEvent(new Event('input',{bubbles:true}));
const boxSid=()=>{const c=ctx();return c&&c.ch?c.ch.serverId:null};
function edit(t,a,b,txt){t.setRangeText(txt,a,b,'end');fire(t)}
document.addEventListener('beforeinput',e=>{const t=e.target;if(!isBox(t))return;const v=t.value;if(v.indexOf(PL)<0)return;
  let a=t.selectionStart,b=t.selectionEnd;const ty=e.inputType||'',ps=pills(v);
  if(a===b){
    if(ty==='deleteContentBackward'){const k=ps.find(([x,y])=>a>x&&a<=y);if(k){e.preventDefault();edit(t,k[0],k[1],'')}return}
    if(ty==='deleteContentForward'){const k=ps.find(([x,y])=>a>=x&&a<y);if(k){e.preventDefault();edit(t,k[0],k[1],'')}return}
    if(ty.startsWith('insert')){const k=ps.find(([x,y])=>a>x&&a<y);if(k&&typeof e.data==='string'){e.preventDefault();edit(t,k[1],k[1],e.data)}}return}
  /* a selection that cuts through a pill takes the whole pill */
  let a2=a,b2=b;ps.forEach(([x,y])=>{if(a2>x&&a2<y)a2=x;if(b2>x&&b2<y)b2=y});if(a2===a&&b2===b)return;
  if(ty.startsWith('delete')){e.preventDefault();edit(t,a2,b2,'')}
  else if(ty==='insertText'||ty==='insertReplacementText'){e.preventDefault();edit(t,a2,b2,e.data||'')}
  else if(ty==='insertLineBreak'){e.preventDefault();edit(t,a2,b2,'\n')}
  else t.setSelectionRange(a2,b2)},true);
/* a pill broken some other way (IME, undo...) turns back into plain text instead of leaving stray marks */
document.addEventListener('input',e=>{const t=e.target;if(!isBox(t))return;const v=t.value;if(v.indexOf(PL)<0&&v.indexOf(PR)<0)return syncHL(t);
  const fixed=v.replace(/⁨[@#][^⁨⁩\n]{1,40}⁩|[⁨⁩]/g,m=>m.length>1?m:'');
  if(fixed!==v){const pos=t.selectionStart,fb=v.slice(0,pos).replace(/\u2068[@#][^\u2068\u2069\n]{1,40}\u2069|[\u2068\u2069]/g,m=>m.length>1?m:'');t.value=fixed;t.setSelectionRange(fb.length,fb.length)}
  syncHL(t)},true);
/* arrows jump over a pill; the caret never rests inside one */
document.addEventListener('keydown',e=>{const t=e.target;if(!isBox(t)||e.altKey||e.metaKey||e.ctrlKey||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;const v=t.value;if(v.indexOf(PL)<0)return;
  const a=t.selectionStart,b=t.selectionEnd,ps=pills(v),head=e.shiftKey?(t.selectionDirection==='backward'?a:b):(e.key==='ArrowLeft'?a:b);if(!e.shiftKey&&a!==b)return;
  const k=e.key==='ArrowLeft'?ps.find(([x,y])=>head===y||(head>x&&head<y)):ps.find(([x,y])=>head===x||(head>x&&head<y));if(!k)return;e.preventDefault();
  const to=e.key==='ArrowLeft'?k[0]:k[1];if(!e.shiftKey)t.setSelectionRange(to,to);else{const anchor=t.selectionDirection==='backward'?b:a;t.setSelectionRange(Math.min(anchor,to),Math.max(anchor,to),to<anchor?'backward':'forward')}},true);
document.addEventListener('selectionchange',()=>{const t=document.activeElement;if(!isBox(t)||t.value.indexOf(PL)<0)return;const a=t.selectionStart,b=t.selectionEnd,ps=pills(t.value);
  let a2=a,b2=b;ps.forEach(([x,y])=>{if(a2>x&&a2<y)a2=a===b?y:x;if(b2>x&&b2<y)b2=y});if(a===b)b2=a2;if(a2!==a||b2!==b)t.setSelectionRange(a2,b2)});
/* copy / cut / paste keep pills; anywhere else they paste as "@username" */
function clip(e,cut){const t=e.target;if(!isBox(t))return;const a=t.selectionStart,b=t.selectionEnd;if(a===b)return;const raw=t.value.slice(a,b);if(raw.indexOf(PL)<0)return;
  e.preventDefault();e.clipboardData.setData('text/plain',raw.replace(/[⁨⁩]/g,''));e.clipboardData.setData('text/x-ich-pills',raw);if(cut)edit(t,a,b,'')}
document.addEventListener('copy',e=>{if(isBox(e.target))return clip(e,false);
  /* copying from a message: pings copy as "@username" so they paste back as pings */
  const sel=getSelection();if(!sel||!sel.rangeCount||sel.isCollapsed)return;const r=sel.getRangeAt(0),host=r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer:r.commonAncestorContainer.parentNode,mt=host&&host.closest&&host.closest('.mtext');
  if(!mt)return;const frag=r.cloneContents();const ms=frag.querySelectorAll('.at-mention[data-un]'),em=frag.querySelectorAll('img.cemoji,svg.wfemo');if(!ms.length&&!em.length)return;ms.forEach(x=>{x.textContent='@'+x.dataset.un});
  /* v1.18.6: emoji pictures copy as :name: */
  em.forEach(x=>x.replaceWith(document.createTextNode(x.getAttribute('alt')||x.getAttribute('aria-label')||'')));frag.querySelectorAll('br').forEach(x=>x.replaceWith('\n'));
  e.preventDefault();e.clipboardData.setData('text/plain',frag.textContent)},true);
document.addEventListener('cut',e=>clip(e,true),true);
document.addEventListener('paste',e=>{const t=e.target;if(!isBox(t)||!e.clipboardData)return;if(e.clipboardData.files&&e.clipboardData.files.length)return;
  let txt=e.clipboardData.getData('text/x-ich-pills');if(!txt){const pt=e.clipboardData.getData('text/plain');if(!pt)return;txt=pillify(pt,boxSid());if(txt===pt)return}
  e.preventDefault();let a=t.selectionStart,b=t.selectionEnd;pills(t.value).forEach(([x,y])=>{if(a>x&&a<y)a=x;if(b>x&&b<y)b=y});edit(t,a,b,txt)},true);

/* ---- the highlight behind the box (the pills' blue background) ---- */
const COPY=['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','wordSpacing','textIndent','textTransform','tabSize','paddingTop','paddingRight','paddingBottom','paddingLeft','borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth','boxSizing'];
function syncHL(t){if(!t||!isBox(t))return;const has=t.value.indexOf(PL)>=0;let d=t.__hl;
  if(!has){if(d)d.hidden=true;return}
  if(!d||!d.isConnected||d.nextSibling!==t){d=document.createElement('div');d.className='mhl';d.setAttribute('aria-hidden','true');t.parentNode.insertBefore(d,t);t.__hl=d;t.classList.add('has-mhl');
    if(getComputedStyle(t.parentNode).position==='static')t.parentNode.style.position='relative';t.addEventListener('scroll',()=>{if(t.__hl)t.__hl.scrollTop=t.scrollTop})}
  d.hidden=false;const cs=getComputedStyle(t);COPY.forEach(k=>{d.style[k]=cs[k]});
  d.style.left=t.offsetLeft+'px';d.style.top=t.offsetTop+'px';d.style.width=t.offsetWidth+'px';d.style.height=t.offsetHeight+'px';
  {const sb=t.offsetWidth-t.clientWidth-(parseFloat(cs.borderLeftWidth)||0)-(parseFloat(cs.borderRightWidth)||0);if(sb>0)d.style.paddingRight=((parseFloat(cs.paddingRight)||0)+sb)+'px'}/* the box's scrollbar takes width: wrap at the same place */
  const v=t.value;let h='',i=0;pills(v).forEach(([x,y])=>{h+=esc(v.slice(i,x))+'<mark>'+esc(v.slice(x,y))+'</mark>';i=y});h+=esc(v.slice(i))+'\n';if(d.__h!==h){d.__h=h;d.innerHTML=h}if(d.scrollTop!==t.scrollTop)d.scrollTop=t.scrollTop}
let hlT=0;const hlAll=()=>{hlT=0;['composer','editBox'].forEach(id=>{const t=document.getElementById(id);if(t)syncHL(t)})};
new MutationObserver(()=>{if(!hlT)hlT=requestAnimationFrame(hlAll)}).observe(document.documentElement,{childList:true,subtree:true});
window.addEventListener('resize',()=>{if(!hlT)hlT=requestAnimationFrame(hlAll)});

ICH.Mentions={close,update,encode,toEditable,plain,pillify,sidOf,PL,PR};
})();
