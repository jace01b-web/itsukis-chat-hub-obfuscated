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
    return '<div class="mmrow" data-s="'+esc((nm+' '+(u&&u.username||'')+' '+id).toLowerCase())+'">'+av+'<div class="mm-n"><b>'+esc(nm)+'</b><small>'+esc(u&&u.username?u.username:'#'+id)+(v.note?' · '+esc(v.note):'')+(v.at?' · since '+esc(new Date(v.at).toLocaleDateString()):'')+'</small></div><div class="mm-r"></div><button class="btn danger sm" data-act="suppRemove" data-id="'+esc(id)+'">Remove</button></div>'};
  return '<h3>'+icon('crown',16)+' Supporters ('+list.length+')</h3><p class="muted">The gold <b>Supporter</b> role, for people who bought stuff or gave you stuff. Only you (3000) can change this.</p>'+
    '<div class="supp-add" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><input class="input" id="suppName" placeholder="Username" style="flex:1;min-width:140px" autocomplete="off"><input class="input" id="suppNote" placeholder="What they gave (optional)" maxlength="80" style="flex:2;min-width:180px"><button class="btn primary" data-act="suppAdd">Add Supporter</button></div>'+
    filt('supp',list.length)+'<div class="mtable" data-otl="supp">'+(list.length?list.map(row).join(''):'<p class="muted">No supporters yet.</p>')+'</div>'}
A.suppAdd=async()=>{if(!isSite()||!R())return;const n=String((document.getElementById('suppName')||{}).value||'').trim(),note=String((document.getElementById('suppNote')||{}).value||'').trim();
  if(!n)return ICH.toast('Type a username','err');
  let id=null;const u=S().userByName(n);if(u)id=u.id;else{try{id=await R().getT('usernames/'+n.toLowerCase(),8000)}catch(_){}}
  if(id==null)return ICH.toast('No account called “'+n+'”','err');id=String(id);
  try{await R().setSupporter(id,note);['suppName','suppNote'].forEach(k=>{const e=document.getElementById(k);if(e){e.value='';e.blur()}});ICH.toast(S().displayName(id)+' is now a Supporter','ok');ICH.render()}catch(e){ICH.toast('Couldn’t save: '+(e&&e.message||e),'err')}};
A.suppRemove=async el=>{if(!isSite()||!R())return;const id=el.dataset.id;
  if(!await ICH.modal.confirm({title:'Remove Supporter?',text:S().displayName(id)+' loses the Supporter role.',ok:'Remove',danger:true}))return;
  try{await R().setSupporter(id,null);ICH.toast('Removed','ok');ICH.render()}catch(e){ICH.toast('Couldn’t save: '+(e&&e.message||e),'err')}};
(ICH.ownerParts=ICH.ownerParts||{}).roles={label:'Roles',icon:'crown',order:2,only:isSite,html:()=>{let p='';try{p=panel()}catch(e){console.error('[ich] supporters',e)}return p+(ICH.ownerParts.__roles||[]).map(f=>{try{return f()}catch(e){console.error('[ich] roles',e);return ''}}).join('')}};
/* ---------- v1.20: Contributors (role + badge) and Christmas roles, also 3000 only ---------- */
async function idOf(n){n=String(n||'').trim().replace(/^@/,'');if(!n)return null;if(/^[0-9]{1,9}$/.test(n)&&S().user(n))return n;const u=S().userByName(n);if(u)return String(u.id);
  try{const id=await R().getT('usernames/'+n.toLowerCase(),8000);return id==null?null:String(id)}catch(_){return null}}
const pickRow=(id,meta,btn)=>{const u=S().user(id);let av='<span class="av" style="--s:28px"></span>';try{if(u)av=ui().avatar(u,28,{deco:false})}catch(_){}
  return '<div class="mmrow" data-s="'+esc(((u&&u.username)||'')+' '+((u&&u.display)||'')+' '+id).toLowerCase()+'">'+av+'<div class="mm-n"><b>'+esc(u?String(u.display||u.username):'user'+id)+'</b><small>'+esc(u&&u.username?u.username:'#'+id)+(meta?' · '+esc(meta):'')+'</small></div><div class="mm-r"></div>'+btn+'</div>'};
const filt=(k,n)=>n>6?'<div class="ot-filter">'+icon('search',14)+'<input class="input sm" data-otf="'+k+'" placeholder="Filter these '+n+'…" autocomplete="off"></div>':'';
function contribPanel(){if(!isSite()||!R()||!R().contributors)return '';const list=Object.entries(R().contributors()).filter(([,v])=>v&&typeof v==='object').sort((a,b)=>(b[1].at||0)-(a[1].at||0));
  return '<h3>'+ICH.Catalog.BADGES.contributor.svg+' Contributors ('+list.length+')</h3><p class="muted">The teal <b>Contributor</b> role and the <b>ICH Contributor</b> badge on their profile, for people who helped build ICH (code, art, ideas, testing).</p>'+
    '<div class="supp-add" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><input class="input" id="contribName" placeholder="Username" style="flex:1;min-width:140px" autocomplete="off"><input class="input" id="contribNote" placeholder="What they did (optional)" maxlength="80" style="flex:2;min-width:180px"><button class="btn primary" data-act="contribAdd">Add Contributor</button></div>'+
    filt('contrib',list.length)+'<div class="mtable" data-otl="contrib">'+(list.length?list.map(([id,v])=>pickRow(id,(v.note||'')+(v.at?' · since '+new Date(v.at).toLocaleDateString():''),'<button class="btn danger sm" data-act="contribRemove" data-id="'+esc(id)+'">Remove</button>')).join(''):'<p class="muted">No contributors yet.</p>')+'</div>'}
A.contribAdd=async()=>{if(!isSite()||!R())return;const n=(document.getElementById('contribName')||{}).value,note=String((document.getElementById('contribNote')||{}).value||'').trim();
  if(!String(n||'').trim())return ICH.toast('Type a username','err');const id=await idOf(n);if(id==null)return ICH.toast('No account called “'+n+'”','err');
  try{await R().setContributor(id,note);['contribName','contribNote'].forEach(k=>{const e=document.getElementById(k);if(e){e.value='';e.blur()}});ICH.toast(S().displayName(id)+' is now a Contributor','ok');ICH.render()}catch(e){ICH.toast('Couldn’t save: '+(e&&e.message||e)+' (publish the v1.20 rules?)','err')}};
A.contribRemove=async el=>{if(!isSite()||!R())return;const id=el.dataset.id;if(!await ICH.modal.confirm({title:'Remove Contributor?',text:S().displayName(id)+' loses the Contributor role and badge.',ok:'Remove',danger:true}))return;
  try{await R().setContributor(id,null);ICH.toast('Removed','ok');ICH.render()}catch(e){ICH.toast('Couldn’t save: '+(e&&e.message||e),'err')}};
/* Christmas roles (the winter roles: Special Snowflake, Snow Angel...): 3000 gives or takes them back (xmas/role/<id>/<role>) */
const XR=()=>(ICH.XMAS&&ICH.XMAS.ROLES)||{};
let xrList=null,xrAt=0;
async function loadXr(){if(!R())return;try{xrList=(await R().getT('xmas/role',10000))||{}}catch(_){xrList=xrList||{}}xrAt=Date.now();Object.keys(xrList).forEach(id=>{try{R().wantUser(id)}catch(_){}});if(ICH.route&&ICH.route.page==='settings')ICH.render()}
function xrolesPanel(){if(!isSite()||!R())return '';if(!xrList||Date.now()-xrAt>30000){xrAt=Date.now();loadXr()}const roles=XR();
  const rows=[];Object.entries(xrList||{}).forEach(([id,m])=>{if(!m||typeof m!=='object')return;Object.keys(m).forEach(k=>{if(m[k]===true&&roles[k]&&id!=='3000')rows.push([id,k])})});
  return '<h3>'+icon('gift',16)+' Christmas roles</h3><p class="muted">Give someone a winter role for free (the <b style="color:'+((roles.special||{}).color||'#8fd8ff')+'">Special Snowflake</b> one included), or take one back. They show in the ICH member list.</p>'+
    '<div class="supp-add" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><input class="input" id="xrName" placeholder="Username" style="flex:1;min-width:140px" autocomplete="off"><select class="input" id="xrRole" style="flex:1;min-width:160px">'+Object.entries(roles).map(([k,r])=>'<option value="'+esc(k)+'">'+esc(r.name)+'</option>').join('')+'</select><button class="btn primary" data-act="xrGive">Give role</button></div>'+
    filt('xr',rows.length)+'<div class="mtable" data-otl="xr">'+(xrList?(rows.length?rows.map(([id,k])=>pickRow(id,roles[k].name,'<span class="xr-dot" style="background:'+roles[k].color+'"></span><button class="btn danger sm" data-act="xrTake" data-id="'+esc(id)+'" data-k="'+esc(k)+'">Take back</button>')).join(''):'<p class="muted">Nobody has a winter role yet.</p>'):'<p class="muted">Loading…</p>')+'</div>'}
A.xrGive=async()=>{if(!isSite()||!R())return;const n=(document.getElementById('xrName')||{}).value,k=(document.getElementById('xrRole')||{}).value;if(!XR()[k])return;
  const id=await idOf(n);if(id==null)return ICH.toast('No account called “'+String(n||'')+'”','err');
  try{await R().update({['xmas/role/'+id+'/'+k]:true});const e=document.getElementById('xrName');if(e)e.value='';ICH.toast(S().displayName(id)+' got '+XR()[k].name,'ok');xrList=null;ICH.render()}catch(e){ICH.toast('Couldn’t save: '+(e&&e.message||e),'err')}};
A.xrTake=async el=>{if(!isSite()||!R())return;const id=el.dataset.id,k=el.dataset.k;if(!await ICH.modal.confirm({title:'Take back '+((XR()[k]||{}).name||k)+'?',text:S().displayName(id)+' loses this role.',ok:'Take back',danger:true}))return;
  try{await R().update({['xmas/role/'+id+'/'+k]:null});ICH.toast('Taken back','ok');xrList=null;ICH.render()}catch(e){ICH.toast('Couldn’t save: '+(e&&e.message||e),'err')}};
(ICH.ownerParts.__roles=ICH.ownerParts.__roles||[]).push(contribPanel,xrolesPanel);
ICH.Supporters={panel};
})();
