/* js/features/reports.js - v1.20.6: reports go to the site owner (account 3000), and 3000 can delete any server or message.
 *
 * Anyone signed in can report a message (its ⋯ / right-click menu), a server (right-click its icon, or the server name
 * menu) or a person (right-click them), picking a reason and adding details. Each can be reported once per person.
 * Data: reports/<reporter>_<m|s|u>_<target> = {k, by, at, r (reason), t (target id), c (channel), g (server), a (author /
 * owner), x (what the message said / the server's name, when reported)}. The database rules let anyone file one under
 * their own number, and only 3000 read or clear them (firebase/rules.json, built by tools/xmas_rules.py).
 *
 * Settings > Owner Tools (3000 only):
 *   Reports: every open report, newest first, with Open / Delete message / Delete server / Look up / Dismiss.
 *            A toast pops up when a new one comes in while you're on the site.
 *   Servers: every server on ICH, with Delete. (Right-click any server's icon > Delete Server works too.) */
(function(){
'use strict';
const ICH=window.ICH;const S=()=>ICH.Store,A=ICH.actions,{esc}=ICH,icon=ICH.icon,ui=()=>ICH.ui;
const SUPER=String(ICH.SUPER_ID||'3000'),OFF='ich';
const isSuper=()=>!!S()&&String(S().meId())===SUPER;
const R=()=>ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.update?ICH.Remote:null;
const SV={'.sv':'timestamp'};
const REASONS=[['Spam or scam','spam'],['Harassment or bullying','harass'],['Hate speech or slurs','hate'],['Sexual or graphic content','nsfw'],
  ['Threats or violence','threat'],['Advertising another site (VUS, unblocked games…)','ads'],['Pretending to be someone else','imp'],['Something else','other']];
const KIND={m:'Message',s:'Server',u:'Person'};
const ago=t=>{const s=Math.max(0,(Date.now()-t)/1000);return s<60?'just now':s<3600?Math.floor(s/60)+'m ago':s<86400?Math.floor(s/3600)+'h ago':Math.floor(s/86400)+'d ago'};
const plain=t=>ICH.Mentions&&ICH.Mentions.plain?ICH.Mentions.plain(String(t||'')):String(t||'');
const keyOk=x=>/^[A-Za-z0-9_\-]{1,80}$/.test(String(x||''));

/* ---------------- reporting ---------------- */
function target(kind,id){const St=S();
  if(kind==='m'){const m=ICH.IDB.get('messages',id);if(!m)return null;const sid=St.channelServerId(m.chId)||'';
    const att=(m.attachments||[]).length?' ['+(m.attachments||[]).length+' attachment'+((m.attachments||[]).length===1?'':'s')+']':'';
    return {k:'m',t:String(m.id),c:String(m.chId),g:String(sid),a:String(m.authorId),x:(plain(m.text)+att).slice(0,500),who:String(m.authorId),title:'Report Message',sub:'From '+St.displayName(m.authorId)}}
  if(kind==='s'){const s=St.server(id);if(!s)return null;return {k:'s',t:String(s.id),a:String(s.ownerId||''),x:String(s.name||'').slice(0,500),title:'Report Server',sub:s.name}}
  if(kind==='u'){const u=St.user(id);return {k:'u',t:String(id),a:String(id),x:u?('@'+(u.username||id)+' · '+St.displayName(id)).slice(0,500):'',title:'Report '+St.displayName(id),sub:'@'+((u&&u.username)||id)}}
  return null}
function open(kind,id){if(!R())return ICH.toast('Reports need the online site.','err');const me=S().meId();if(!me)return;
  const T=target(kind,id);if(!T||!keyOk(T.t))return ICH.toast('That can’t be reported.','err');
  if(T.k==='m'&&String(T.a)===String(me))return ICH.toast('That’s your own message.');
  if(T.k==='u'&&String(T.t)===String(me))return ICH.toast('That’s you.');
  if(T.k==='s'&&T.t===OFF)return ICH.toast('Report a message or a person in ICH instead (right-click it).');
  const quote=T.k==='m'&&T.x?'<blockquote class="rep-quote">'+esc(T.x.slice(0,300))+(T.x.length>300?'…':'')+'</blockquote>':'';
  ICH.modal.open({title:T.title,sub:T.sub,cls:'rep-modal',
    html:quote+'<p class="muted sm">Reports go straight to the owner of Itsuki’s Chat Hub. Nobody else sees them, and the person you report isn’t told who reported them.</p>'+
      '<div class="rep-reasons" role="radiogroup" aria-label="Reason">'+REASONS.map(([l,v],i)=>'<label class="rep-r"><input type="radio" name="repR" value="'+v+'"'+(i===0?'':'')+'><span>'+esc(l)+'</span></label>').join('')+'</div>'+
      '<label class="lbl" for="repD">Details <span class="muted">(what happened, anything that helps)</span></label><textarea class="input" id="repD" maxlength="420" rows="3" placeholder="Explain what’s wrong"></textarea>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn danger" data-ok>Send Report</button>',
    mount:(el,close)=>{const go=el.querySelector('[data-ok]');go.onclick=async()=>{const pick=el.querySelector('input[name="repR"]:checked'),d=el.querySelector('#repD').value.trim();
      if(!pick)return ICH.toast('Pick a reason.','err');const label=(REASONS.find(r=>r[1]===pick.value)||['Something else'])[0];
      if(pick.value==='other'&&d.length<3)return ICH.toast('Say what’s wrong in the details.','err');
      const reason=(label+(d?': '+d:'')).slice(0,500);
      const rec={k:T.k,by:Number(me)||me,at:SV,r:reason,t:T.t};['c','g','a','x'].forEach(f=>{if(T[f])rec[f]=String(T[f]).slice(0,f==='x'?500:f==='a'?20:80)});
      const rid=me+'_'+T.k+'_'+T.t;go.disabled=true;
      try{await R().update({['reports/'+rid]:rec});close(true);ICH.toast('Thanks. Your report was sent to the owner.','ok')}
      catch(e){go.disabled=false;const den=/denied|permission/i.test(String(e&&(e.code||e.message)));ICH.toast(den?'You’ve already reported this.':'Couldn’t send the report. Try again.','err')}}}});
}
ICH.Reports={open};

/* ---------------- the owner's side ---------------- */
const REP={list:null,seen:null,srv:null,srvBusy:false};ICH.Reports.state=REP;
let listening=0;
function listen(){if(!isSuper()||!R()||!R().listenRaw||listening===R().gen)return;listening=R().gen;
  R().listenRaw('reports',(v,err)=>{if(err){console.warn('[reports]',err);return}const o=v&&typeof v==='object'?v:{};
    const list=Object.entries(o).filter(([,x])=>x&&typeof x==='object').map(([id,x])=>Object.assign({id},x)).sort((a,b)=>(b.at||0)-(a.at||0));
    list.forEach(x=>{[x.by,x.a].forEach(u=>{if(u!=null&&R().wantUser)R().wantUser(String(u))});if(x.k==='s'&&x.t&&!S().server(x.t)&&R().peekServer)R().peekServer(x.t);if(x.g&&x.g!==OFF&&!S().server(x.g)&&R().peekServer)R().peekServer(x.g)});
    if(REP.seen){const fresh=list.filter(x=>!REP.seen.has(x.id));if(fresh.length)ICH.toast(fresh.length===1?'New report: '+(KIND[fresh[0].k]||'')+' · '+String(fresh[0].r||'').slice(0,60):fresh.length+' new reports','warn')}
    REP.seen=new Set(list.map(x=>x.id));REP.list=list;if(document.querySelector('.ot-tabs')||(ICH.route&&ICH.route.page==='modview'))ICH.render()})}
setInterval(listen,3000);
const who=id=>{const St=S(),u=St.user(String(id));return u?'<span class="ot-who">'+ui().avatar(u,22,{deco:false})+'<b>'+esc(St.displayName(String(id)))+'</b><small>@'+esc(u.username||id)+'</small></span>':'<span class="ot-who"><b>#'+esc(id)+'</b></span>'};
function where(x){const St=S();if(!x.g)return 'a DM';const s=St.server(x.g),c=St.channel&&St.channel(x.c);return (c?'#'+esc(c.name):'a channel')+' in '+esc(s?s.name:x.g===OFF?'ICH':x.g)}
function card(x){const St=S(),srvId=x.k==='s'?x.t:x.g,s=srvId&&St.server(srvId);
  const tgt=x.k==='m'?'<div class="rep-t">'+who(x.a)+'<span class="muted sm"> in '+where(x)+'</span></div>'+(x.x?'<blockquote class="rep-quote">'+esc(x.x)+'</blockquote>':'')
    :x.k==='s'?'<div class="rep-t">'+icon('globe',16)+' <b>'+esc(s?s.name:(x.x||x.t))+'</b> <small class="muted">'+esc(x.t)+(x.a?' · owner ':'')+'</small>'+(x.a?who(x.a):'')+'</div>'
    :'<div class="rep-t">'+who(x.t)+'</div>';
  const b=(act,label,cls,extra)=>'<button class="btn '+(cls||'secondary')+' sm" data-act="'+act+'" data-id="'+esc(x.id)+'"'+(extra||'')+'>'+label+'</button>';
  return '<div class="rep-card ot-li" data-s="'+esc([x.r,x.x,St.displayName(String(x.by)),St.displayName(String(x.a||x.t))].join(' ').toLowerCase())+'">'+
    '<div class="rep-h"><span class="rep-k k-'+esc(x.k)+'">'+esc(KIND[x.k]||x.k)+'</span><span class="muted sm">reported by</span>'+who(x.by)+'<span class="muted sm">'+(x.at?ago(x.at):'')+'</span></div>'+
    '<div class="rep-why"><b>Reason:</b> '+esc(x.r||'')+'</div>'+tgt+
    '<div class="rep-acts">'+(x.k==='m'&&x.g?b('repOpen','Open'):'')+(x.k==='m'?b('repDelMsg','Delete message','danger'):'')+
      ((x.k==='s'||(x.k==='m'&&x.g))&&srvId!==OFF?b('repDelSrv','Delete server','danger'):'')+
      b('repUser',x.k==='s'?'Look up owner':'Look up '+(x.k==='m'?'author':'person'))+b('repDismiss','Dismiss','ghost')+'</div></div>'}
const filt=(k,n)=>n>6?'<div class="ot-filter">'+icon('search',14)+'<input class="input sm" data-otf="'+k+'" placeholder="Filter these '+n+'…" autocomplete="off"></div>':'';
const OPs=ICH.ownerParts=ICH.ownerParts||{};
OPs.reports={get label(){const n=REP.list?REP.list.length:0;return 'Reports'+(n?' ('+n+')':'')},icon:'flag',order:0.5,only:isSuper,html(){listen();
  if(!REP.list)return '<p class="muted pad">Loading reports…</p>';
  if(!REP.list.length)return '<p><button class="btn primary sm" data-act="go" data-to="modview">'+icon('flag',14)+' Open the Report Console</button></p><p class="muted pad">No reports right now. When someone reports a message, a server or a person, it shows up here (and pops up while you’re on the site).</p>';
  return '<p><button class="btn primary sm" data-act="go" data-to="modview">'+icon('flag',14)+' Open the Report Console</button></p><p class="muted">'+REP.list.length+' open report'+(REP.list.length===1?'':'s')+', newest first. Dismiss one once you’ve dealt with it.</p>'+filt('rep',REP.list.length)+'<div class="ot-list rep-list" data-otl="rep">'+REP.list.map(card).join('')+'</div>'}};
const byId=id=>(REP.list||[]).find(x=>x.id===id);
const dismiss=id=>R().update({['reports/'+id]:null});
A.repDismiss=async el=>{try{await dismiss(el.dataset.id);ICH.toast('Dismissed','ok')}catch(e){ICH.toast('Couldn’t dismiss it.','err')}};
A.repUser=el=>{const x=byId(el.dataset.id);if(!x)return;const id=String(x.k==='u'?x.t:x.a||'');if(!id)return;A.otPick&&A.otPick({dataset:{id}})};
A.repOpen=el=>{const x=byId(el.dataset.id);if(!x||!x.g)return;ICH.go('server/'+x.g+'/'+x.c);setTimeout(()=>{ICH.Chat&&ICH.Chat.jump&&ICH.Chat.jump(x.c,x.t)},900)};
A.repDelMsg=async el=>{const x=byId(el.dataset.id);if(!x||!keyOk(x.c)||!keyOk(x.t))return;
  if(!(await ICH.modal.confirm({title:'Delete Message',text:'Delete this message by '+S().displayName(String(x.a))+' for everyone? The report is dismissed too.',ok:'Delete',danger:true})))return;
  try{await R().update({['messages/'+x.c+'/'+x.t]:null});await dismiss(x.id);ICH.toast('Message deleted','ok')}catch(e){ICH.toast('Couldn’t delete it: '+(e&&(e.code||e.message)||'refused'),'err')}};
async function delServer(sid,name){if(!sid||sid===OFF||!keyOk(sid))return false;
  if(!(await ICH.modal.confirm({title:'Delete ‘'+(name||sid)+'’',text:'Delete this server for everyone? It disappears from the server list and Discover. This can’t be undone.',ok:'Delete Server',danger:true})))return false;
  try{/* v1.21.4: everyone's boosts on it come back, and its tag is free */
    const up={['servers/'+sid]:null,['serverDiscovery/'+sid]:null,['ich2/boosts/'+sid]:null};
    try{const [bs,tag]=await Promise.all([R().getT('ich2/boosts/'+sid,8000),R().getT('servers/'+sid+'/tag',8000)]);
      Object.keys(bs||{}).forEach(k=>{const m=/^(.+)_([01])$/.exec(k);if(m)up['ich2/boostSlots/'+m[1]+'/'+m[2]]=null});
      if(typeof tag==='string'&&tag){const t=tag.toUpperCase(),own=await R().getT('stagOwn/'+t,6000).catch(()=>null);if(own===sid)up['stagOwn/'+t]=null}}catch(_){}
    await R().update(up);try{ICH.IDB.del('servers',sid)}catch(_){}
    if(ICH.route&&ICH.route.page==='server'&&ICH.route.a===sid)ICH.go('friends/online');ICH.toast('Server deleted','ok');return true}
  catch(e){ICH.toast('Couldn’t delete it: '+(e&&(e.code||e.message)||'refused'),'err');return false}}
A.repDelSrv=async el=>{const x=byId(el.dataset.id);if(!x)return;const sid=x.k==='s'?x.t:x.g,s=S().server(sid);if(await delServer(sid,s?s.name:x.x)){try{await dismiss(x.id)}catch(_){}}};

/* every server on ICH */
async function loadServers(){if(REP.srvBusy||!R())return;REP.srvBusy=true;ICH.render();
  try{const v=await R().get('servers');const o=v&&typeof v==='object'?v:{};REP.srv=Object.entries(o).filter(([id,s])=>s&&typeof s==='object'&&id!==OFF).map(([id,s])=>({id,name:String(s.name||id),owner:s.ownerId!=null?String(s.ownerId):'',at:+s.createdAt||0}))
      .sort((a,b)=>a.name.localeCompare(b.name));REP.srv.forEach(s=>{if(s.owner&&R().wantUser)R().wantUser(s.owner)})}
  catch(e){ICH.toast('Couldn’t load the servers: '+(e&&(e.code||e.message)||'error'),'err')}finally{REP.srvBusy=false;ICH.render()}}
OPs.servers={label:'Servers',icon:'globe',order:0.7,only:isSuper,html(){if(!REP.srv&&!REP.srvBusy)setTimeout(loadServers,0);
  if(!REP.srv)return '<p class="muted pad">Loading every server…</p>';
  return '<h3>All servers ('+REP.srv.length+') <button class="lnk" data-act="srvReload">Refresh</button> <button class="lnk" data-act="msRun">Count milestones now</button></h3>'+filt('srvs',REP.srv.length)+
    '<div class="ot-list" data-otl="srvs">'+REP.srv.map(s=>'<div class="ot-li" data-s="'+esc((s.name+' '+s.id+' '+(s.owner?S().displayName(s.owner):'')).toLowerCase())+'">'+icon('globe',16)+'<span class="ot-who"><b>'+esc(s.name)+'</b><small>'+esc(s.id)+'</small></span>'+
      (s.owner?'<span class="ot-meta">owner</span>'+who(s.owner):'')+'<button class="btn danger sm" data-act="srvDel" data-id="'+esc(s.id)+'">Delete</button></div>').join('')+'</div>'}};
A.srvReload=()=>{REP.srv=null;loadServers()};
A.srvDel=async el=>{const s=(REP.srv||[]).find(x=>x.id===el.dataset.id);if(await delServer(el.dataset.id,s&&s.name)){REP.srv=(REP.srv||[]).filter(x=>x.id!==el.dataset.id);ICH.render()}};
ICH.Reports.deleteServer=(sid)=>{const s=S().server(sid);return delServer(sid,s&&s.name)};
})();
