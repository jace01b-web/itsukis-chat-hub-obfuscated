/* js/features/supporters.js - v1.19: the Supporter role, for people who bought stuff or gave Suki stuff.
 *
 * Data: supporters/<id> = {at, note}. Everyone can read it (the role shows in the ICH member list, gold, under Mod);
 * only the site owner (account 3000) can change it: the database rules refuse anyone else, other owners included.
 * Settings > Owner Tools > Supporters (3000 only): add by username with an optional note (what they gave), or remove.
 */
(function(){
'use strict';
const ICH=window.ICH;const S=()=>ICH.Store,A=ICH.actions,{esc}=ICH,icon=ICH.icon,ui=()=>ICH.ui;
const isSite=()=>String(S()&&S().meId())==='3000';
const R=()=>ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.setSupporter?ICH.Remote:null;
function panel(){if(!isSite()||!R())return '';const list=Object.entries(R().supporters()).filter(([,v])=>v&&typeof v==='object').sort((a,b)=>(b[1].at||0)-(a[1].at||0));
  const row=([id,v])=>{const u=S().user(id);let av='<span class="av" style="--s:28px"></span>';try{if(u)av=ui().avatar(u,28)}catch(_){}
    const nm=u?String(u.display||u.username):'user'+id;
    return '<div class="mmrow">'+av+'<div class="mm-n"><b>'+esc(nm)+'</b><small>'+esc(u&&u.username?u.username:'#'+id)+(v.note?' · '+esc(v.note):'')+(v.at?' · since '+esc(new Date(v.at).toLocaleDateString()):'')+'</small></div><div class="mm-r"></div><button class="btn danger sm" data-act="suppRemove" data-id="'+esc(id)+'">Remove</button></div>'};
  return '<h3>'+icon('crown',16)+' Supporters ('+list.length+')</h3><p class="muted">The gold <b>Supporter</b> role, for people who bought stuff or gave you stuff. Only you (3000) can change this.</p>'+
    '<div class="supp-add" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><input class="input" id="suppName" placeholder="Username" style="flex:1;min-width:140px" autocomplete="off"><input class="input" id="suppNote" placeholder="What they gave (optional)" maxlength="80" style="flex:2;min-width:180px"><button class="btn primary" data-act="suppAdd">Add Supporter</button></div>'+
    '<div class="mtable">'+(list.length?list.map(row).join(''):'<p class="muted">No supporters yet.</p>')+'</div>'}
A.suppAdd=async()=>{if(!isSite()||!R())return;const n=String((document.getElementById('suppName')||{}).value||'').trim(),note=String((document.getElementById('suppNote')||{}).value||'').trim();
  if(!n)return ICH.toast('Type a username','err');
  let id=null;const u=S().userByName(n);if(u)id=u.id;else{try{id=await R().getT('usernames/'+n.toLowerCase(),8000)}catch(_){}}
  if(id==null)return ICH.toast('No account called “'+n+'”','err');id=String(id);
  try{await R().setSupporter(id,note);['suppName','suppNote'].forEach(k=>{const e=document.getElementById(k);if(e){e.value='';e.blur()}});ICH.toast(S().displayName(id)+' is now a Supporter','ok');ICH.render()}catch(e){ICH.toast('Couldn’t save: '+(e&&e.message||e),'err')}};
A.suppRemove=async el=>{if(!isSite()||!R())return;const id=el.dataset.id;
  if(!await ICH.modal.confirm({title:'Remove Supporter?',text:S().displayName(id)+' loses the Supporter role.',ok:'Remove',danger:true}))return;
  try{await R().setSupporter(id,null);ICH.toast('Removed','ok');ICH.render()}catch(e){ICH.toast('Couldn’t save: '+(e&&e.message||e),'err')}};
if(ICH.ownerPage){const _op=ICH.ownerPage;ICH.ownerPage=function(){let p='';try{p=panel()}catch(e){console.error('[ich] supporters',e)}return p+_op.apply(this,arguments)}}
ICH.Supporters={panel};
})();
