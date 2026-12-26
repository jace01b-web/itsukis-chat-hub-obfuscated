/* js/features/requests.js - v1.14.6 Message Requests, like Discord's.
 * When someone you aren't friends with DMs you, the conversation doesn't land in your DM list: it waits under
 * Home -> Message Requests (with a count). You can read it, then Accept (it becomes a normal DM and you can reply),
 * Ignore (it disappears and they can't send you a new request) or Block.
 * Data (v54 shape, nothing new): dmRequests/<me>/<them> = {at, msg?, ignored?}. The sender's page refreshes `msg` with each
 * message they send until you accept (js/db/remote.js reqPing). Accepting = joining dmMembers (and the request is removed).
 * Settings -> Privacy -> "Filter messages from people you don't know" off = the old behaviour (they go straight to your DMs). */
(function(){
'use strict';
const ICH=window.ICH;if(ICH.MODE!=='online')return;
const {esc,icon}=ICH,St=ICH.Store,ui=ICH.ui,A=ICH.actions,Chat=ICH.Chat||{};
const RM=()=>ICH.Remote;

/* ---------- store ---------- */
St.isMsgRequest=function(d){
  if(!d||d.type!=='dm'||!d.request||d.local)return false;const me=St.meId(),f=String(d.request.from);
  if(!f||f===me||St.isFriend(me,f))return false;
  return St.pref('privacy.requests',true)!==false};
St.msgRequests=function(){
  const rows=ICH.IDB.all('dms').filter(d=>St.isMsgRequest(d)&&!St.iBlocked(d.request.from)&&St.user(d.request.from));
  if(!rows.length)return [];
  const ids=new Set(rows.map(d=>d.id)),newest={};
  ICH.IDB.all('messages').forEach(m=>{if(m&&ids.has(m.chId)&&!m.visibleTo&&(!newest[m.chId]||m.at>newest[m.chId].at))newest[m.chId]=m});
  return rows.map(d=>{const n=newest[d.id],at=Math.max(+d.request.at||0,n?n.at:0);
    const txt=d.request.msg||(n?((ICH.Mentions&&n.text?ICH.Mentions.plain(n.text):n.text)||((n.attach||[]).length?'Sent an attachment':'')):'');
    return Object.assign({},d,{reqAt:at,reqText:txt})}).sort((a,b)=>b.reqAt-a.reqAt)};
/* pending requests are not in the DM list (or the unread avatars on the rail) */
const _dms=St.dms;St.dms=function(){return _dms.apply(St,arguments).filter(d=>!St.isMsgRequest(d))};
St.acceptMsgRequest=function(id){const d=ICH.IDB.get('dms',id);if(!d||!d.request)return false;
  /* the dms writer turns "request cleared" into: join dmMembers + delete dmRequests/<me>/<them> */
  ICH.IDB.put('dms',Object.assign({},d,{request:null,lastAt:Date.now()}));St.reopenDm&&St.reopenDm(id);return true};
St.ignoreMsgRequest=function(id){const d=ICH.IDB.get('dms',id);if(!d||!d.request)return false;const me=St.meId(),from=String(d.request.from);
  RM().update({['dmRequests/'+me+'/'+from]:{at:Date.now(),ignored:true}}).catch(e=>{console.warn('[requests] ignore',e&&e.message);ICH.toast('Couldn’t ignore that request. Try again in a moment.','err')});
  const raw=RM().raw;if(raw&&raw.dmReq)raw.dmReq[from]=Object.assign({},raw.dmReq[from],{ignored:true});
  ICH.IDB.del('dms',id);return true};

/* ---------- page: Home -> Message Requests ---------- */
function reqRow(d){const u=St.user(d.request.from);
  return '<div class="frow mreq-row" data-act="openMsgReq" data-id="'+d.id+'" data-ctx="user:'+u.id+'" role="button" tabindex="0">'+
    '<span data-act="profile" data-id="'+u.id+'" class="frow-av">'+ui.avatar(u,40,{status:true})+'</span>'+
    '<div class="frow-t"><div class="frow-n">'+ui.name(u)+'<span class="mreq-time">'+esc(ICH.stamp(d.reqAt))+'</span></div><div class="frow-s">'+esc(d.reqText||'Wants to message you')+'</div></div>'+
    '<div class="frow-a"><button class="btn secondary sm" data-act="ignoreMsgReq" data-id="'+d.id+'">Ignore</button><button class="btn primary sm" data-act="acceptMsgReq" data-id="'+d.id+'">Accept</button></div></div>'}
ICH.pages.requests={patch:true,watch:['dms','messages','users','blocks','friends','settings'],
  title:()=>ICH.APP_ICON+' Direct Messages',docTitle:()=>'Message Requests',
  top(){const n=St.msgRequests().length;
    return '<div class="tb-left">'+icon('inbox',22)+'<h1>Message Requests</h1><span class="dotsep"></span><nav class="tabs"><button class="tab active">Requests'+(n?'<span class="nbadge inline">'+ui.cnt(n)+'</span>':'')+'</button></nav></div>'},
  main(){const list=St.msgRequests();
    return '<div class="list-wrap mreq">'+(list.length?'<div class="lh">Requests — '+list.length+'</div>'+list.map(reqRow).join(''):
      ui.empty('inbox','No message requests','When someone you aren’t friends with messages you, it waits here until you decide.'))+
      '<p class="mreq-note">Open a request to read it. Accept to reply, or Ignore and they can’t send you another one. Turn this off in Settings → Privacy (“Filter messages from people you don’t know”).</p></div>'}};

/* ---------- inside a request: the composer becomes Accept / Ignore / Block ---------- */
Chat.dmGate=function(ctx){const d=ctx&&ctx.dm;if(!St.isMsgRequest(d))return null;const u=St.user(d.request.from),nm=u?St.displayName(u.id):'This person';
  return {custom:'<div class="cin special-bar mreq-bar">'+(u?ui.avatar(u,36):'')+'<span class="sb-t"><b>'+esc(nm)+' wants to message you</b><small>You aren’t friends. Accept to reply, or ignore it and it goes away.</small></span>'+
    '<button class="btn secondary sm" data-act="blockMsgReq" data-id="'+d.id+'">Block</button><button class="btn secondary sm" data-act="ignoreMsgReq" data-id="'+d.id+'">Ignore</button><button class="btn primary sm" data-act="acceptMsgReq" data-id="'+d.id+'">Accept</button></div>'}};
/* the sender's side: a quiet note until they accept */
Chat.dmNote=function(ctx){const d=ctx&&ctx.dm;if(!d||d.type!=='dm'||d.request||d.local||d.otherJoined!==false)return '';const o=St.dmOther(d);
  if(!o||St.isFriend(St.meId(),o))return '';
  return '<div class="cnote mreq-sent">'+icon('inbox',14)+' You aren’t friends with '+esc(St.displayName(o))+', so your messages show up in their message requests until they accept.</div>'};

/* ---------- actions ---------- */
A.openMsgReq=el=>ICH.go('dm/'+el.dataset.id);
A.acceptMsgReq=el=>{const id=el.dataset.id;if(!St.acceptMsgRequest(id))return;ICH.toast('Request accepted. You can reply now.','ok');if(ICH.route.page==='dm'&&ICH.route.a===id)ICH.render(true);else ICH.go('dm/'+id)};
A.ignoreMsgReq=el=>{const id=el.dataset.id;const onIt=ICH.route.page==='dm'&&ICH.route.a===id;if(!St.ignoreMsgRequest(id))return;ICH.toast('Request ignored');
  if(onIt)ICH.go(St.msgRequests().length?'requests':'friends/online');else ICH.render()};
A.blockMsgReq=async el=>{const id=el.dataset.id,d=ICH.IDB.get('dms',id);if(!d||!d.request)return;const from=String(d.request.from);
  if(!(await ICH.modal.confirm({title:'Block '+St.displayName(from)+'?',text:'They won’t be able to message you, and this request goes away.',ok:'Block',danger:true})))return;
  const r=St.block(from);if(r&&!r.ok)return ICH.toast(r.error,'err');St.ignoreMsgRequest(id);ICH.toast('Blocked','ok');ICH.go(St.msgRequests().length?'requests':'friends/online')};
})();
