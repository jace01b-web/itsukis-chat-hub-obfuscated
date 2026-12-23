/* js/features/security-center.js - the Security Center, shown at the top of Owner Tools (v1.10).
 *   every owner : lockdown switch, auto-mod switch, new-account limit, the auto-mod log, active network blocks, tamper reports
 *   account 3000: backend check + "Turn on full protection", the protection switches, minimum build, devtools mode,
 *                 IP lookup (raw IPs and the other accounts on the same network), block / lift a network, clean-up tools
 * Raw IP addresses only ever load for account 3000: the database refuses to send them to anyone else. */
(function(){
'use strict';
const ICH=window.ICH;if(!ICH||ICH.MODE!=='online'||!ICH.ownerPage)return;
const {$,esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,R=ICH.Remote,A=ICH.actions;
const isSuper=()=>String(S().meId())===String(ICH.SUPER_ID);
const SEC={cfg:{},blocks:null,log:null,tamper:null,hashes:{},health:null,look:null,busy:'',open:true,at:0};
const ago=ms=>{const s=Math.max(0,Math.round((Date.now()-ms)/1e3));return s<90?s+'s ago':s<5400?Math.round(s/60)+'m ago':s<172800?Math.round(s/3600)+'h ago':Math.round(s/86400)+'d ago'};
const left=ms=>{const m=Math.max(1,Math.ceil(ms/6e4));return m>=90?Math.round(m/60)+' h':m+' min'};
const nameOf=id=>{const u=S().user(id);return u?esc(S().displayName(id)):'#'+esc(id)};
/* v1.11: the protections are ALWAYS ON unless account 3000 switched one off in an emergency (false) */
const ALWAYS=new Set(['autoMod']);   /* v1.13: sessions / tickets only when switched on (they need a backend) */
const cfgOn=k=>ALWAYS.has(k)?SEC.cfg[k]!==false:SEC.cfg[k]===true;

async function load(){
  if(SEC.loading)return;SEC.loading=true;SEC.at=Date.now();
  try{
    const [cfg,blocks,log,tamper]=await Promise.all(['sec/cfg','sec/ipBlocks','sec/auto/log','sec/tamper'].map(p=>R.get(p).catch(()=>null)));
    SEC.cfg=cfg||{};SEC.blocks=Object.entries(blocks||{}).map(([h,b])=>Object.assign({h},b)).filter(b=>b.until>Date.now()+(+R.skew||0)-0).sort((a,b)=>b.until-a.until);
    SEC.log=Object.values(log||{}).sort((a,b)=>b.at-a.at).slice(0,40);
    SEC.tamper=Object.entries(tamper||{}).map(([id,t])=>Object.assign({id},t)).sort((a,b)=>b.at-a.at).slice(0,20);
    if(isSuper()){SEC.hashes=(await R.get('sec/ipHashes').catch(()=>null))||{}}
    new Set([].concat(SEC.log.map(x=>x.uid),SEC.blocks.map(x=>x.uid),SEC.tamper.map(x=>x.id)).filter(Boolean).map(String)).forEach(id=>R.wantUser(id));
  }finally{SEC.loading=false;if(ICH.route&&ICH.route.page==='settings')ICH.render()}}

const sw=(k,label,help,{superOnly=false}={})=>{const on=cfgOn(k),dis=superOnly&&!isSuper();
  return '<label class="sc-row'+(dis?' dis':'')+'"><span><b>'+label+'</b><small>'+help+'</small></span><button type="button" class="sc-sw'+(on?' on':'')+'" '+(dis?'disabled ':'')+'data-act="secToggle" data-k="'+k+'" aria-pressed="'+on+'"><i></i></button></label>'};
const DEFV={ipBlockMs:'900000',regPerIpHour:'6',newAcctMs:'600000',devtools:'hard'};
const sel=(k,label,help,opts,{superOnly=false}={})=>{const cur=SEC.cfg[k]!=null?SEC.cfg[k]:DEFV[k],dis=superOnly&&!isSuper();
  return '<div class="sc-row'+(dis?' dis':'')+'"><span><b>'+label+'</b><small>'+help+'</small></span><select class="input sc-sel" '+(dis?'disabled ':'')+'data-act="secSet" data-k="'+k+'">'+opts.map(([v,l])=>'<option value="'+v+'"'+(String(cur)===String(v)||(cur==null&&v==='def')?' selected':'')+'>'+l+'</option>').join('')+'</select></div>'};

function panel(){
  if(!SEC.blocks||Date.now()-SEC.at>20000)load();
  const sup=isSuper(),lock=cfgOn('lockdown')||(+SEC.cfg.lockUntil>Date.now()+(+R.skew||0));
  const prot=cfgOn('needSession')&&cfgOn('needTicket');
  const FBONLY=!!(ICH.Guard&&ICH.Guard.off&&ICH.Guard.off());
  let h='<section class="sc"><h2>'+icon('shield',22)+' Security Center</h2>';
  /* v1.13: no backend - the database rules do the checking. Only the settings that work without one are shown. */
  if(FBONLY){
    h+='<div class="ot-card"><h4>'+icon('shield',16)+' Running on Firebase only</h4><div class="ot-note">'+icon('info',16)+' There’s no backend server, and nothing here needs one. The database rules check chat (bans, timeouts, mutes, slow mode, the word filter, new-account limits), the extra password and every Winterfest reward. Not available without a server: per-network sign-up limits, network blocks and automatic flood-muting.</div>'+
      (sup?sw('forceLatest','Always require the newest version','Anyone on an older build than the newest release (after a 10 minute grace) is stopped and updated.',{superOnly:true})+
        '<div class="sc-row"><span><b>Lock out older versions now</b><small>Older copies, modded ones too, are updated or stopped, and the database refuses their messages. You are running '+esc(String(ICH.BUILD_N||''))+'. Now: '+(SEC.cfg.gate?'locked below '+esc(String(SEC.cfg.gate)):SEC.cfg.minBuild?'only asks copies older than '+esc(String(SEC.cfg.minBuild))+' to update; press the button to enforce it':'off')+'.</small></span><span class="sc-two">'+(SEC.cfg.gate||SEC.cfg.minBuild?'<button class="btn ghost" data-act="secMinOff">Turn off</button>':'')+'<button class="btn secondary" data-act="secMinBuild">Lock out now</button></span></div>'+
        sel('devtools','Developer tools','What happens when someone opens developer tools. You are always exempt.',[['hard','Cover + report + sign out'],['soft','Cover the page'],['off','Allowed']],{superOnly:true}):'')+'</div>';
    h+='<div class="ot-card"><h4>'+icon('lock',16)+' Raid controls</h4>'+
      sw('lockdown','Lockdown','No new accounts, and accounts under 6 hours old can’t post in ICH chat.')+
      sel('newAcctMs','New-account limits','How long a new account can’t post links or files in ICH and waits 4 s between messages.',[['0','Off'],['300000','5 minutes'],['600000','10 minutes'],['1800000','30 minutes'],['3600000','1 hour']])+'</div>';
    if(SEC.tamper&&SEC.tamper.length)h+='<div class="ot-card"><h4>'+icon('shield',16)+' Tamper reports</h4><div class="ot-list">'+SEC.tamper.map(t=>'<div class="ot-li"><span class="ot-who"><b>'+nameOf(String(t.id))+'</b><small>'+esc(t.why||'')+'</small></span><span class="ot-meta">'+ago(t.at)+'</span></div>').join('')+'</div></div>';
    return h+'</section>'}
  h+='<div class="ot-stats">'+
    '<div class="ot-stat">'+icon('shield',18)+'<b>'+(prot?'ON':'OFF')+'</b><small>full protection</small></div>'+
    '<div class="ot-stat">'+icon('lock',18)+'<b>'+(lock?'ON':'off')+'</b><small>lockdown</small></div>'+
    '<div class="ot-stat">'+icon('compass',18)+'<b>'+(SEC.blocks?SEC.blocks.length:'…')+'</b><small>networks blocked now</small></div>'+
    '<div class="ot-stat">'+icon('info',18)+'<b>'+(SEC.log?SEC.log.length:'…')+'</b><small>recent auto-mod actions</small></div></div>';
  if(sup){
    h+='<div class="ot-card"><h4>'+icon('crown',16)+' Protection (site owner only)</h4>';
    h+='<div class="ot-note">'+icon('info',16)+(prot?' Protection is always on: chat needs a live backend session, sign-ups need a ticket (6 per network per hour by default), the auto-mod mutes floods and raids (5 minutes first, longer for repeats, then a suspension), and any ICH timeout, ban or suspension blocks that network from ICH chat for 15 minutes. Use <b>Check backend</b> if people report they can’t chat.':' Protection is switched OFF in an emergency. Chat, sign-ups and the extra password don’t need the backend right now. Press <b>Turn protection back on</b> once the backend check is green.')+'</div>';
    h+='<div class="ot-btns"><button class="btn secondary" data-act="secHealth"'+(SEC.busy?' disabled':'')+'>'+(SEC.busy==='health'?'Checking…':'Check backend')+'</button>'+(prot?'':'<button class="btn primary" data-act="secEnable"'+(SEC.busy?' disabled':'')+'>Turn protection back on</button>')+(!prot&&SEC.cfg.needPin!==false?'<button class="btn secondary" data-act="secPinOff">Also skip the extra password</button>':'')+(prot?'<button class="btn ghost" data-act="secDisable">Emergency off</button>':'')+'</div>';
    if(SEC.health)h+='<ul class="sc-checks">'+SEC.health.checks.map(c=>'<li class="'+(c.ok?'ok':'bad')+'">'+(c.ok?'✓':'✗')+' <b>'+esc(c.k)+'</b> — '+esc(c.msg)+'</li>').join('')+'</ul>';
    h+=sw('needSession','Chat needs a live session','Every message needs a session from the backend (30 min, auto-renewed). Old or modded copies that skip the handshake can’t chat, and this is what makes the 1-hour network block work.',{superOnly:true})+
       sw('needTicket','Sign-up needs a ticket','New accounts only work if the backend approved them (network limit, lockdown, name check). Direct scripts against Firebase can’t make accounts.',{superOnly:true})+
       sw('forceLatest','Always require the newest version','Anyone on an older build than the newest release (after a 10 minute grace) is stopped and updated.',{superOnly:true})+
       '<div class="sc-row"><span><b>Backup backend addresses</b><small>For networks that block '+esc(String(ICH.CONFIG.IP_API||'').replace(/^https:\/\//,''))+'. Now: '+(SEC.cfg.apiAlt?esc(SEC.cfg.apiAlt):'none')+'.</small></span><button class="btn secondary" data-act="secApiAlt">Edit</button></div>'+
       '<div class="sc-row"><span><b>Lock out older versions now</b><small>Older copies, modded ones too, are updated or stopped, and the database refuses their messages. You are running '+esc(String(ICH.BUILD_N||''))+'. Now: '+(SEC.cfg.gate?'locked below '+esc(String(SEC.cfg.gate)):SEC.cfg.minBuild?'only asks copies older than '+esc(String(SEC.cfg.minBuild))+' to update; press the button to enforce it':'off')+'.</small></span><span class="sc-two">'+(SEC.cfg.gate||SEC.cfg.minBuild?'<button class="btn ghost" data-act="secMinOff">Turn off</button>':'')+'<button class="btn secondary" data-act="secMinBuild">Lock out now</button></span></div>'+
       sel('devtools','Developer tools','What happens when someone opens developer tools. You are always exempt.',[['hard','Cover + report + sign out'],['soft','Cover the page'],['off','Allowed']],{superOnly:true})+
       sel('ipBlockMs','Network block length','How long a network can’t chat in ICH after a timeout / ban / suspension / deletion. Default 15 minutes.',[['900000','15 minutes'],['3600000','1 hour'],['10800000','3 hours'],['86400000','24 hours']],{superOnly:true})+
       sel('regPerIpHour','New accounts per network','Per hour. Default 6. (A school or house shares one network, so don’t go too low.)',[['6','6'],['12','12'],['25','25'],['60','60']],{superOnly:true})+
       '</div>'}
  h+='<div class="ot-card"><h4>'+icon('lock',16)+' Raid controls</h4>'+
    sw('lockdown','Lockdown','No new accounts, and accounts under 6 hours old can’t post in ICH chat. (It also switches itself on for 15 minutes during a raid.)')+
    '<div class="sc-row"><span><b>Auto-mute</b><small>Always on. Mutes floods, copy-paste swarms, link spam from new accounts and slur usernames (5 min, then 30 min, 6 h, then a 1-day and 7-day suspension for repeat offenders), and blocks the networks of raids. Never touches staff.</small></span><span class="chip ok">ON</span></div>'+
    sel('newAcctMs','New-account limits','How long a new account can’t post links or files in ICH and waits 4 s between messages.',[['0','Off'],['300000','5 minutes'],['600000','10 minutes'],['1800000','30 minutes'],['3600000','1 hour']])+'</div>';
  if(sup)h+=lookupCard();
  h+='<div class="ot-card"><h4>'+icon('compass',16)+' Blocked networks <button class="lnk" data-act="secReload">Refresh</button></h4>'+
    (SEC.blocks&&SEC.blocks.length?'<div class="ot-list">'+SEC.blocks.map(b=>{const ip=sup&&SEC.hashes[b.h]?esc(SEC.hashes[b.h].ip):'network '+esc(b.h.slice(0,8));
      return '<div class="ot-li"><span class="ot-who"><b>'+ip+'</b><small>'+(b.uid?'because of '+nameOf(String(b.uid)):'auto-mod')+' · '+esc(b.why||'')+'</small></span><span class="ot-meta">'+left(b.until-Date.now()-(+R.skew||0))+' left</span>'+(sup?'<button class="btn secondary sm" data-act="secLift" data-h="'+esc(b.h)+'">Lift</button>':'')+'</div>'}).join('')+'</div>':'<p class="muted pad">'+(SEC.blocks?'No networks are blocked.':'Loading…')+'</p>')+'</div>';
  h+='<div class="ot-card"><h4>'+icon('info',16)+' Auto-mod log</h4>'+
    (SEC.log&&SEC.log.length?'<div class="ot-list">'+SEC.log.map(e=>'<div class="ot-li"><span class="ot-who"><b>'+esc(e.kind==='mute'?'Muted '+(e.name||('#'+e.uid)):e.kind==='ipblock'?'Blocked '+(e.nets||0)+' network(s)':e.kind==='lockdown'?'Lockdown started':e.kind==='purge'?'Purged '+(e.count||0)+' accounts':e.kind)+'</b><small>'+esc(e.why||'')+(e.sample?' · “'+esc(e.sample)+'”':'')+'</small></span><span class="ot-meta">'+ago(e.at)+'</span></div>').join('')+'</div>':'<p class="muted pad">'+(SEC.log?'Nothing yet.':'Loading…')+'</p>')+'</div>';
  if(SEC.tamper&&SEC.tamper.length)h+='<div class="ot-card"><h4>'+icon('shield',16)+' Tamper reports</h4><div class="ot-list">'+SEC.tamper.map(t=>'<div class="ot-li"><span class="ot-who"><b>'+nameOf(String(t.id))+'</b><small>'+esc(t.why||'')+'</small></span><span class="ot-meta">'+ago(t.at)+'</span></div>').join('')+'</div></div>';
  if(sup)h+='<div class="ot-card"><h4>'+icon('trash',16)+' Clean-up</h4><p class="muted">Both tools show you the count first and ask before anything is changed. Staff are never touched.</p><div class="ot-btns"><button class="btn secondary" data-act="secPurgeNames"'+(SEC.busy?' disabled':'')+'>Find accounts with slur usernames</button></div></div>';
  return h+'</section>'}

function lookupCard(){
  const L=SEC.look;
  let h='<div class="ot-card"><h4>'+icon('search',16)+' Network lookup (site owner only — kept for legal reasons, deleted after 30 days)</h4>'+
    '<div class="ot-find">'+icon('search',18)+'<input class="input" id="scName" placeholder="Username or ID, e.g. bob" value="'+esc((L&&L.q)||'')+'" autocomplete="off"><button class="btn primary" data-act="secLookup">Look up</button></div>';
  if(L&&L.rows){
    h+=L.rows.length?'<div class="ot-list">'+L.rows.map(r=>'<div class="ot-li" style="flex-wrap:wrap"><span class="ot-who"><b>'+esc(r.ip)+'</b><small>'+esc(S().displayName(L.id))+' · first '+ago(r.first)+' · last '+ago(r.last)+' · seen '+(r.n||1)+'× · '+esc(String(r.ua||'').slice(0,60))+'</small></span>'+
      '<span class="ot-meta">'+(r.shared.length?'also: '+r.shared.map(nameOf).join(', '):'no other accounts')+'</span>'+
      '<button class="btn secondary sm" data-act="secBlockNet" data-h="'+esc(r.h)+'">Block 1 h</button>'+
      (r.shared.length?'<button class="btn danger sm" data-act="secPurgeNet" data-h="'+esc(r.h)+'">Disable accounts made here (24 h)</button>':'')+'</div>').join('')+'</div>':
      '<p class="muted pad">No network on record for '+esc(S().displayName(L.id))+' yet (it is recorded the next time they open the site with the backend running).</p>'}
  return h+'</div>'}

const upd=(o,msg)=>R.update(o).then(()=>{if(msg)ICH.toast(msg,'ok');SEC.at=0;load()},e=>ICH.toast(/denied/i.test(e&&e.message||'')?'The database refused that. Publish the latest rules.':(e&&e.message)||'Couldn’t do that','err'));
A.secReload=()=>{SEC.at=0;load()};
A.secToggle=el=>{const k=el.dataset.k;upd({['sec/cfg/'+k]:!cfgOn(k)},null)};
A.secSet=el=>{const k=el.dataset.k;let v=el.value;if(k!=='devtools')v=+v;upd({['sec/cfg/'+k]:v},null)};
A.secMinBuild=()=>upd({'sec/cfg/minBuild':+ICH.BUILD_N||0,'sec/cfg/gate':+ICH.BUILD_N||0},'Older versions are locked out');
A.secMinOff=()=>upd({'sec/cfg/minBuild':null,'sec/cfg/gate':null},'Older versions are allowed again');
A.secHealth=async()=>{SEC.busy='health';ICH.render();const j=await ICH.Guard.owner('health');
  if(j&&j.checks){SEC.health=j;if(j.base)SEC.health.checks.unshift({k:'address',ok:true,msg:'answered on '+j.base})}
  else{/* v1.12: say WHICH problem it is. From the launcher every server error looks like a network error. */
    const checks=[];
    if(j&&j.reason==='nobackend')checks.push({k:'backend',ok:false,msg:'No IP_API address in config.js'});
    else{const d=await ICH.Guard.diagnose().catch(()=>[]);
      d.forEach(x=>checks.push({k:x.base.replace(/^https:\/\//,''),ok:x.api,msg:x.api?'the API answers (status '+x.status+') but the owner check failed: sign out and in again, then retry':
        !x.reach?'THIS network can’t reach this address at all. It’s blocked here (school / work filters often block vercel.app) or you’re offline. People on other networks are probably fine. Add a backup address below (your Vercel project under another domain).':
        'the address works, but the ICH backend isn’t there'+(x.status?' (status '+x.status+')':'')+'. Open '+x.base+' in a tab: if it shows your launcher or any other page, the Vercel project at this address doesn’t have the api folder. Upload the api folder (z.js and every _ file, package.json) to the GitHub repo THAT project deploys, make sure FIREBASE_SERVICE_ACCOUNT is set in its Environment Variables, then Redeploy. Until then, Emergency off lets people chat.'}));
      if(!d.length)checks.push({k:'backend',ok:false,msg:'Could not reach the backend.'})}
    SEC.health={checks}}
  SEC.busy='';SEC.healthOk=!!(j&&j.ok);ICH.render()};
A.secApiAlt=async()=>{const cur=String(SEC.cfg.apiAlt||'');const v=await ICH.modal.prompt({title:'Backup backend addresses',max:300,label:'Other addresses of the SAME Vercel project (Vercel → Settings → Domains), comma-separated, like https://chat-api.example.com. Used when a network blocks the main one. Leave empty for none.',value:cur,ok:'Save'});
  if(v==null)return;const list=String(v).split(',').map(x=>x.trim().replace(/\/+$/,'')).filter(Boolean);
  if(list.some(x=>!/^https:\/\/[a-z0-9.-]+$/i.test(x))||list.length>4)return ICH.toast('Use up to 4 addresses that start with https:// (no paths).','err');
  try{await R.update({'sec/cfg/apiAlt':list.join(',')||null});ICH.toast(list.length?'Backup addresses saved':'Backup addresses removed','ok')}catch(e){ICH.toast('Couldn’t save: '+e.message,'err')}};
A.secEnable=async()=>{await A.secHealth();if(!SEC.healthOk)return ICH.toast('The backend check failed, so protection stays off. Fix the red items first.','err');
  if(!await ICH.modal.confirm({title:'Turn protection back on?',text:'Chat will need a live session and sign-ups will need a ticket again.',ok:'Turn on'}))return;
  upd({'sec/cfg/needSession':null,'sec/cfg/needTicket':null,'sec/cfg/needPin':null,'sec/cfg/autoMod':null,'sec/cfg/devtools':SEC.cfg.devtools||'hard'},'Protection is on')};
A.secDisable=async()=>{if(!await ICH.modal.confirm({title:'Emergency: turn protection off?',text:'Only for when the backend is broken and nobody can chat or sign up. Sessions, sign-up tickets and the extra password stop being required until you turn it back on. Name / address filters, new-account limits, network blocks from earlier and the auto-mod stay.',ok:'Turn off',danger:true}))return;
  upd({'sec/cfg/needSession':false,'sec/cfg/needTicket':false,'sec/cfg/needPin':false},'Protection is off (emergency)')};
A.secPinOff=()=>upd({'sec/cfg/needPin':false},'The extra password is skipped until protection is back on');
A.secLookup=async()=>{const q=(($('#scName')||{}).value||'').trim().replace(/^@/,'');if(!q)return ICH.toast('Type a username or ID.','err');
  let id=/^\d+$/.test(q)?q:await R.findLegacyName(q);if(!id)return ICH.toast('No account called '+q,'err');id=String(id);R.wantUser(id);
  try{const log=(await R.get('sec/ipLog/'+id))||{};const rows=[];
    for(const [h,v] of Object.entries(log)){const us=(await R.get('sec/ipUsers/'+h).catch(()=>null))||{};const shared=Object.keys(us).filter(u=>u!==id);shared.forEach(u=>R.wantUser(u));rows.push(Object.assign({h,shared},v))}
    rows.sort((a,b)=>b.last-a.last);SEC.look={q,id,rows};ICH.render()}
  catch(e){ICH.toast('The database refused that (only account 3000 can read IPs).','err')}};
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='scName'){e.preventDefault();A.secLookup()}});
A.secBlockNet=async el=>{const h=el.dataset.h,ms=+SEC.cfg.ipBlockMs||3600e3,t=Math.round(Date.now()+(+R.skew||0));
  upd({['sec/ipBlocks/'+h]:{until:t+3600e3,uid:Number(SEC.look&&SEC.look.id)||0,by:3000,why:'owner',at:t}},'Network blocked from ICH chat for 1 hour')};
A.secLift=el=>upd({['sec/ipBlocks/'+el.dataset.h]:null},'Network unblocked');
async function purge(call,label){
  SEC.busy='purge';ICH.render();const dry=await call(true);SEC.busy='';ICH.render();
  if(!dry||!dry.ok)return ICH.toast('The backend said no ('+((dry&&(dry.reason||dry.status))||'network')+').','err');
  if(!dry.count)return ICH.toast('Nothing to clean up.','ok');
  if(!await ICH.modal.confirm({title:label+': '+dry.count+' accounts',text:'They are suspended, renamed “Deleted User”, their usernames are freed and their logins are disabled. Staff are skipped. This can’t be undone from here.',ok:'Disable '+dry.count,danger:true}))return;
  SEC.busy='purge';ICH.render();let total=0,more=true,guard=0;
  while(more&&guard++<20){const r=await call(false);if(!r||!r.ok){ICH.toast('Stopped: '+((r&&(r.reason||r.status))||'network'),'err');break}total+=r.disabled||0;more=(r.remaining||0)>0}
  SEC.busy='';ICH.toast('Disabled '+total+' accounts','ok');SEC.at=0;load()}
A.secPurgeNames=()=>purge(dry=>ICH.Guard.owner('purgeNames',{dryRun:dry}),'Slur usernames');
A.secPurgeNet=el=>purge(dry=>ICH.Guard.owner('purgeNetwork',{h:el.dataset.h,sinceMs:864e5,dryRun:dry}),'Accounts made from this network in 24 h');

(ICH.ownerParts=ICH.ownerParts||{}).security={label:'Security',icon:'lock',order:3,html:()=>panel()+(ICH.ownerParts.__guard?ICH.ownerParts.__guard():'')};
})();
