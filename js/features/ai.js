/* js/features/ai.js - v1.20 Surge AI inside ICH (sidebar: "Surge AI").
 * A private chat with Surge (Groq). Most ICH users are on school Chromebooks whose filters block AI sites, so the page has
 * several roads to the AI and uses whichever this network allows, remembering the one that worked:
 *   1. Surge Cloud (CONFIG.AI.servers: the Cloudflare Pages address, then workers.dev): answers stream in word by word
 *   2. the ICH Vercel project (POST /api/z, op a): no "openai" / "chat" in the address (needs GROQ_API_KEY on Vercel)
 *   3. the Surge Relay on Google Apps Script (tools/surge-relay.gs): script.google.com is almost never blocked at schools
 *   4. a relay through trusted people's open ICH tabs (3000, or accounts 3000 picks), through Firebase, which every ICH
 *      user can reach already. Only used when nothing else answers.
 * Every road has a time limit (school filters often hang instead of refusing), so a blocked one costs seconds, not forever.
 * The conversation is kept only in this browser. Extra addresses can be set live by 3000 (ai/cfg). */
(function(){
'use strict';
const ICH=window.ICH,{$,esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
const ONLINE=ICH.MODE==='online',R=()=>ICH.Remote;
const CFG=()=>(ICH.CONFIG&&ICH.CONFIG.AI)||{servers:['https://surge-a1.pages.dev','https://surge.jace01b.workers.dev'],models:[['llama-3.3-70b-versatile','Smart'],['llama-3.1-8b-instant','Fast']]};
const KEY=()=>'ich-ai:'+(S().meId()||'');
const ST={busy:false,ctl:null,err:null,model:null,via:'',probing:false,probedAt:0,live:{},cfg:{},status:{},relayOn:false};
const load=()=>{try{const v=JSON.parse(localStorage.getItem(KEY())||'[]');return Array.isArray(v)?v.filter(m=>m&&(m.r==='u'||m.r==='a')&&typeof m.t==='string').slice(-60):[]}catch(_){return []}};
const save=l=>{try{localStorage.setItem(KEY(),JSON.stringify(l.slice(-60).map(m=>({r:m.r,t:m.t,at:m.at,via:m.via||undefined}))))}catch(_){}};
let chat=null,chatKey='';const msgs=()=>{if(chatKey!==KEY()){chatKey=KEY();chat=null}return chat||(chat=load())};
const SYSTEM=()=>'You are Surge, the AI assistant built into Itsuki’s Chat Hub (ICH), a Discord-style chat site made by Suki. Many users are students (13+) on school Chromebooks, so keep everything safe for teens: no sexual content, no slurs, no help with cheating on graded tests or getting around school filters, nothing dangerous. Be friendly, clear and helpful (homework explanations, coding, writing, ideas, games). Use Markdown sparingly. You are talking with '+(S().displayName(S().meId())||'someone')+'.';
/* ---------------- the roads ---------------- */
const trim=u=>String(u||'').trim().replace(/\/+$/,'');
const okUrl=u=>/^https:\/\/[^\s"'<>]+$/.test(u);
function routes(){const c=CFG(),out=[];const extra=String(ST.cfg.extra||'').split(',').map(trim).filter(okUrl);
  [...new Set(c.servers.map(trim).concat(extra.filter(u=>!/\/macros\//.test(u))))].forEach(b=>out.push({id:'surge:'+b,kind:'surge',base:b,label:/pages\.dev/.test(b)?'Surge Cloud':/workers\.dev/.test(b)?'Surge Cloud (backup)':'Surge server',stream:true}));
  const site=trim(c.vercel||(ICH.CONFIG.SITE_URL||''));if(okUrl(site))out.push({id:'vercel:'+site,kind:'vercel',base:site,label:'ICH server'});
  [...new Set([trim(c.relay),trim(ST.cfg.relay)].concat(extra.filter(u=>/\/macros\//.test(u))).filter(okUrl))].forEach(u=>out.push({id:'gas:'+u,kind:'gas',base:u,label:'School-safe relay'}));
  if(ONLINE)out.push({id:'fb',kind:'fb',label:'Relay through ICH'});return out}
const PREF='ich-ai-road';
function ordered(){const l=routes();let best=null;try{best=localStorage.getItem(PREF)}catch(_){}
  const rank=r=>(r.id===best?-1:0)+(ST.status[r.id]==='ok'?0:ST.status[r.id]==='blocked'?3:1)+(r.kind==='fb'?(relayLive()?2:9):0);
  return l.map((r,i)=>[rank(r),i,r]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]).filter(r=>r.kind!=='fb'||relayLive())}
const relayLive=()=>Object.values(ST.live||{}).some(t=>typeof t==='number'&&Math.abs(Date.now()+((R()&&+R().skew)||0)-t)<100e3);
/* fetch with a time limit (a filtered network often hangs) */
async function tfetch(url,init,ms,outer){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms);const fw=()=>ac.abort();if(outer)outer.addEventListener('abort',fw);
  try{return await fetch(url,Object.assign({},init,{signal:ac.signal}))}finally{clearTimeout(t);if(outer)outer.removeEventListener('abort',fw)}}
/* is a road open on this network? (cheap checks, all at once, a few seconds at most) */
async function probe(force){if(ST.probing||(!force&&Date.now()-ST.probedAt<5*60e3))return;ST.probing=true;
  await Promise.all(routes().filter(r=>r.kind!=='fb').map(async r=>{try{let ok=false;
      if(r.kind==='surge'){const x=await tfetch(r.base+'/health',{cache:'no-store'},6000);ok=x.ok}
      else if(r.kind==='vercel'){const x=await tfetch(r.base+'/api/z',{method:'POST',body:JSON.stringify({o:'a',ping:1})},6000);const j=await x.json().catch(()=>({}));ok=x.ok&&j.ok===true;if(x.ok&&j.ok===false){ST.status[r.id]='off';return}}
      else if(r.kind==='gas'){const x=await tfetch(r.base,{method:'POST',body:JSON.stringify({ping:1})},9000);const j=await x.json().catch(()=>({}));ok=x.ok&&j.ok===true}
      ST.status[r.id]=ok?'ok':'blocked'}catch(_){ST.status[r.id]='blocked'}}));
  ST.probing=false;ST.probedAt=Date.now();paintFoot()}
/* ask one road; returns the answer text (streamed into a.t when it can) or throws {status,msg} */
async function viaSurge(r,body,a,outer){const x=await tfetch(r.base+'/openai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({},body,{stream:true}))},15000,outer);
  if(!x.ok){let m='';try{m=(await x.json()).error.message}catch(_){}throw {status:x.status,msg:m}}
  /* streamed: if a filter holds the stream back, give up on it after a while and let the next road try */
  const rd=x.body.getReader(),dec=new TextDecoder();let buf='',t0=0,got=false;
  for(;;){const step=await Promise.race([rd.read(),new Promise(res=>setTimeout(()=>res({stall:true}),got?30000:20000))]);
    if(step.stall){try{rd.cancel()}catch(_){}if(got)break;throw {status:0,msg:'stalled'}}
    const {done,value}=step;if(done)break;buf+=dec.decode(value,{stream:true});let i;
    while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!line.startsWith('data:'))continue;const d=line.slice(5).trim();if(d==='[DONE]')continue;
      try{const j=JSON.parse(d),c=j.choices&&j.choices[0]&&j.choices[0].delta&&j.choices[0].delta.content;if(c){got=true;a.t+=c;const n=performance.now();if(n-t0>80){t0=n;paintLast()}}}catch(_){}}}
  if(!got&&!a.t)throw {status:0,msg:'empty'};return a.t}
async function viaJson(url,payload,outer,ms){const x=await tfetch(url,{method:'POST',body:JSON.stringify(payload)},ms||45000,outer);/* text/plain: no pre-flight, which Apps Script needs */
  const j=await x.json().catch(()=>({}));if(!x.ok||j.error)throw {status:x.status===200?(j.status||502):x.status,msg:(j.error&&j.error.message)||''};return String(j.text||'')}
/* last resort: someone trusted, whose network reaches the AI, answers through Firebase */
function viaFirebase(body,outer){return new Promise((res,rej)=>{const r=R(),me=S().meId(),rid=r.pushId().replace(/[^A-Za-z0-9_-]/g,'').slice(-20);let done=false,t=0;
  const end=(f,v)=>{if(done)return;done=true;clearTimeout(t);try{r.unlisten('ai/a/'+me+'/'+rid)}catch(_){}r.update({['ai/q/'+me+'/'+rid]:null,['ai/a/'+me+'/'+rid]:null}).catch(()=>{});f(v)};
  if(outer)outer.addEventListener('abort',()=>end(rej,{status:0,msg:'aborted',abort:true}));
  r.update({['ai/q/'+me+'/'+rid]:{m:JSON.stringify({model:body.model,messages:body.messages}).slice(0,24000),at:{'.sv':'timestamp'}}}).then(()=>{
    r.listenRaw('ai/a/'+me+'/'+rid,v=>{if(v&&typeof v.t==='string')end(res,v.t)});t=setTimeout(()=>end(rej,{status:0,msg:'No relay answered in time.'}),70000)}).catch(e=>end(rej,{status:403,msg:'denied'}))})}
async function viaSurgeOnce(r,body){const x=await tfetch(r.base+'/openai/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({},body,{stream:false}))},40000);
  const j=await x.json().catch(()=>({}));if(!x.ok)throw {status:x.status,msg:(j.error&&j.error.message)||''};return String((j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'')}
async function tryRoad(r,body,a,outer){
  if(r.kind==='surge')return a?viaSurge(r,body,a,outer):viaSurgeOnce(r,body);
  if(r.kind==='vercel')return viaJson(r.base+'/api/z',{o:'a',model:body.model,messages:body.messages},outer,20000);
  if(r.kind==='gas')return viaJson(r.base,{model:body.model,messages:body.messages},outer,45000);
  if(r.kind==='fb')return viaFirebase(body,outer);throw {status:0,msg:'?'}}
async function ask(text){const l=msgs();l.push({r:'u',t:text,at:Date.now()});const a={r:'a',t:'',at:Date.now(),live:true};l.push(a);save(l);ST.busy=true;ST.err=null;paint();
  const body={model:ST.model||S().pref('aiModel',CFG().models[0][0]),temperature:.7,messages:[{role:'system',content:SYSTEM()}].concat(l.filter(m=>!m.live&&m.t).slice(-16).map(m=>({role:m.r==='u'?'user':'assistant',content:m.t})))};
  ST.ctl=new AbortController();let last=null,rate=null;
  for(const r of ordered()){if(ST.ctl.signal.aborted)break;ST.via=r.label;paintFoot();
    try{const t=await tryRoad(r,body,a,ST.ctl.signal);a.t=t||a.t;a.via=r.label;ST.status[r.id]='ok';try{localStorage.setItem(PREF,r.id)}catch(_){}last=null;break}
    catch(e){if(ST.ctl.signal.aborted)break;last=e||{};if(a.t)break;/* part of an answer already came: keep it */
      if(e&&e.status===429){rate=e;continue}if(!e||!e.status||e.status>=500||e.status===403||e.status===404)ST.status[r.id]=e&&e.status===403?'refused':'blocked'}}
  a.live=false;ST.busy=false;ST.ctl=null;ST.via='';
  if(!a.t){l.pop();const e=rate||last;
    ST.err=!e?null:e.status===429?(e.msg||'Surge is busy. Wait a minute and try again.'):'Couldn’t reach Surge on this network. Every road was blocked or timed out'+(relayLive()?'':' (no ICH relay is online right now either)')+'. Try again in a bit.'}
  save(l);paint()}
/* ---------------- relaying for blocked people (3000 / accounts 3000 picks, while their tab is open) ---------------- */
const isRelay=()=>{const me=String(S().meId()||'');return me==='3000'||!!(ST.relays&&ST.relays[me]===true)};
let relayBeat=0,relayBusy=false;const seen=new Set();
function relayStart(){if(!ONLINE||ST.relayOn||!isRelay()||S().pref('aiRelay',true)===false)return;ST.relayOn=true;const r=R(),me=String(S().meId());
  const beat=()=>r.update({['ai/live/'+me]:{'.sv':'timestamp'}}).catch(()=>{});beat();relayBeat=setInterval(beat,45e3);
  r.listenRaw('ai/q',v=>{ST.queue=v&&typeof v==='object'?v:{};relayPump()})}
function relayStop(){if(!ST.relayOn)return;ST.relayOn=false;clearInterval(relayBeat);try{R().unlisten('ai/q')}catch(_){}R().update({['ai/live/'+S().meId()]:null}).catch(()=>{})}
async function relayPump(){if(relayBusy||!ST.relayOn)return;const r=R(),me=String(S().meId()),q=ST.queue||{},now=Date.now()+(+r.skew||0);
  let job=null;for(const [id,rs] of Object.entries(q)){if(!rs||typeof rs!=='object')continue;for(const [rid,x] of Object.entries(rs)){const k=id+'/'+rid;if(seen.has(k))continue;
      if(!x||typeof x.at!=='number'||now-x.at>120e3){seen.add(k);r.update({['ai/q/'+k]:null}).catch(()=>{});continue}job={id,rid,x,k};break}if(job)break}
  if(!job)return;relayBusy=true;seen.add(job.k);
  try{await r.update({['ai/c/'+job.k]:me});/* the rules let only the first relay take it */
    let p={};try{p=JSON.parse(job.x.m)}catch(_){}const body={model:p.model,messages:Array.isArray(p.messages)?p.messages.slice(-20):[]};let text='';
    for(const rd of ordered().filter(x=>x.kind!=='fb')){try{text=await tryRoad(rd,body,null,null);if(text)break}catch(_){}}
    await r.update({['ai/a/'+job.k]:{t:(text||'Sorry, Surge couldn’t answer right now.').slice(0,24000)}});
    await r.update({['ai/q/'+job.k]:null,['ai/c/'+job.k]:null}).catch(()=>{})}
  catch(_){/* someone else took it */}
  finally{relayBusy=false;setTimeout(relayPump,300)}}
function watchCfg(){if(!ONLINE||ST.watching||!R()||!R().ready)return;ST.watching=true;const r=R();
  r.listenRaw('ai/cfg',v=>{const was=JSON.stringify(ST.cfg);ST.cfg=v&&typeof v==='object'?v:{};if(JSON.stringify(ST.cfg)!==was&&ICH.route&&ICH.route.page==='ai'){ST.probing=false;probe(true)}});
  r.listenRaw('ai/live',v=>{ST.live=v&&typeof v==='object'?v:{};paintFoot()});
  r.listenRaw('ai/relays',v=>{ST.relays=v&&typeof v==='object'?v:{};if(isRelay())relayStart();else relayStop()})}
setInterval(()=>{if(ICH.ready&&ONLINE&&R()&&R().ready){watchCfg();if(isRelay()&&S().pref('aiRelay',true)!==false)relayStart();else if(ST.relayOn)relayStop()}},3000);
/* ---------------- the page ---------------- */
const AV='<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><defs><linearGradient id="aig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><circle cx="16" cy="16" r="16" fill="url(#aig)"/><path d="M18 5 9 18h6l-2 9 10-14h-6z" fill="#fff"/></svg>';
const bubble=(m,i)=>'<div class="ai-m '+(m.r==='u'?'me':'ai')+'" data-i="'+i+'">'+(m.r==='u'?ui.avatar(S().me(),32,{deco:false}):'<span class="ai-av">'+AV+'</span>')+'<div class="ai-b"><b class="ai-n">'+(m.r==='u'?esc(S().displayName(S().meId())):'Surge <span class="botTag">AI</span>')+(m.via&&m.r==='a'?'<small class="ai-via">via '+esc(m.via)+'</small>':'')+'</b><div class="ai-t mtext">'+(m.t?ICH.md(m.t):(m.live?'<span class="ai-dots"><i></i><i></i><i></i></span>':''))+'</div></div></div>';
function listHtml(){const l=msgs();return l.length?l.map(bubble).join(''):'<div class="ai-empty">'+AV.replace(/width="32" height="32"/,'width="72" height="72"')+'<h2>Surge AI</h2><p class="muted">Ask anything: homework explanations, code, writing, ideas. Your chat stays in this browser only.</p><div class="ai-sugg">'+
  ['Explain photosynthesis like I’m 12','Help me write a story intro','Fix this JavaScript error','Give me a fun fact'].map(q=>'<button class="btn secondary sm" data-act="aiSugg" data-q="'+esc(q)+'">'+esc(q)+'</button>').join('')+'</div></div>'}
function paint(){const m=$('#aiList');if(!m)return;m.innerHTML=listHtml();m.scrollTop=m.scrollHeight;paintFoot()}
function paintLast(){const m=$('#aiList');if(!m)return;const l=msgs(),i=l.length-1,el=m.querySelector('.ai-m[data-i="'+i+'"] .ai-t');if(el){const pin=m.scrollHeight-m.scrollTop-m.clientHeight<80;el.innerHTML=ICH.md(l[i].t);if(pin)m.scrollTop=m.scrollHeight}else paint()}
const footHtml=()=>(ST.busy&&ST.via?'<span class="ai-trying">'+icon('globe',13)+' Trying '+esc(ST.via)+'…</span>':'')+(ST.err?'<div class="ai-err">'+icon('alert',14)+' '+esc(ST.err)+'</div>':'')+(ST.busy?'<button class="btn secondary sm ai-stop" data-act="aiStop">'+icon('x',12)+' Stop</button>':'')+(ST.relayOn?'<span class="ai-relay">'+icon('globe',13)+' Relaying Surge for blocked school networks while this tab is open</span>':'');
function paintFoot(){const f=$('#aiFoot');if(f)f.innerHTML=footHtml();const rb=$('#aiRoads');if(rb)rb.innerHTML=roadsHtml()}
const roadsHtml=()=>routes().map(r=>{const s=r.kind==='fb'?(relayLive()?'ok':'off'):ST.status[r.id]||(ST.probing?'checking':'unknown');return '<span class="ai-road s-'+s+'" data-tip="'+esc(r.kind==='fb'?(relayLive()?'A trusted ICH tab is online to relay':'No relay tab is online right now'):(r.base||''))+'"><i></i>'+esc(r.label)+'</span>'}).join('');
ICH.pages.ai={watch:[],title:()=>'Surge AI',docTitle:()=>'Surge AI',
  top:()=>'<div class="tb-left">'+AV.replace(/width="32" height="32"/,'width="24" height="24"')+'<h1>Surge AI</h1><span class="tb-topic">Groq-powered. Can make mistakes, so check important answers.</span></div><div class="tb-right"><select class="input sm ai-model" id="aiModel" aria-label="Model">'+CFG().models.map(([k,l])=>'<option value="'+esc(k)+'"'+((ST.model||S().pref('aiModel',CFG().models[0][0]))===k?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'+(String(S().meId())==='3000'||isRelay()?'<button class="ibtn" data-act="aiRoutes" data-tip="AI roads (owner)" aria-label="AI roads">'+icon('cog',18)+'</button>':'')+'<button class="ibtn" data-act="aiClear" data-tip="New chat" aria-label="New chat">'+icon('trash',18)+'</button></div>',
  main:()=>'<div class="chat ai-chat"><div class="msgs ai-list" id="aiList">'+listHtml()+'</div><div class="ai-roads" id="aiRoads">'+roadsHtml()+'</div><div id="aiFoot" class="ai-foot">'+footHtml()+'</div><div class="composer"><div class="cin"><textarea id="aiIn" rows="1" maxlength="4000" placeholder="Message Surge" aria-label="Message Surge" spellcheck="true"></textarea><button class="cbtn ai-send" data-act="aiSend" aria-label="Send">'+icon('right',20)+'</button></div></div></div>',
  mount(R0,page){const t=$('#aiIn',page),m=$('#aiList',page);if(m)m.scrollTop=m.scrollHeight;probe();
    if(t){const grow=()=>{t.style.height='auto';t.style.height=Math.min(t.scrollHeight,200)+'px'};t.oninput=grow;t.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();A.aiSend()}};if(!ICH.noAutofocus)t.focus()}
    const sel=$('#aiModel');if(sel)sel.onchange=()=>{ST.model=sel.value;S().setPref('aiModel',sel.value)}}};
A.aiSend=()=>{const t=$('#aiIn');if(!t)return;const v=t.value.trim();if(!v||ST.busy)return;t.value='';t.style.height='auto';ask(v)};
A.aiSugg=el=>{if(!ST.busy)ask(el.dataset.q)};
A.aiStop=()=>{if(ST.ctl)ST.ctl.abort()};
A.aiClear=async()=>{if(ST.busy)return;if(msgs().length&&!(await ICH.modal.confirm({title:'Start a new chat?',text:'This clears your chat with Surge on this browser.',ok:'Clear',danger:true})))return;chat=[];save(chat);ST.err=null;ICH.render()};
/* 3000: the roads, set live (no re-upload) */
A.aiRoutes=()=>{const sup=String(S().meId())==='3000';ICH.modal.open({title:'Surge AI roads',cls:'sm',html:
  '<p class="muted">The page tries these in order and remembers what works on each network. School Chromebooks usually block AI sites; the Google Apps Script relay (tools/surge-relay.gs in the zip, 3 minutes to set up) almost always gets through.</p><div class="ai-roads big">'+roadsHtml()+'</div>'+
  (sup?'<label class="lbl">Google Apps Script relay address</label><input class="input" id="aiGas" placeholder="https://script.google.com/macros/s/…/exec" value="'+esc(ST.cfg.relay||'')+'"><label class="lbl">More Surge servers (comma-separated, optional)</label><input class="input" id="aiExtra" placeholder="https://…" value="'+esc(ST.cfg.extra||'')+'">'+
    '<label class="lbl">Relay accounts (their open tabs answer for blocked networks)</label><div class="ai-rel">'+Object.keys(ST.relays||{}).filter(k=>ST.relays[k]===true).map(id=>'<span class="chip">'+esc(S().displayName(id))+' <button class="lnk" data-act="aiRelayRm" data-id="'+esc(id)+'">✕</button></span>').join('')+'<input class="input sm" id="aiRelAdd" placeholder="Add by username"><button class="btn secondary sm" data-act="aiRelayAdd">Add</button></div>':'')+
  (isRelay()?'<div class="srow"><div><b>Relay from this browser</b><small>While ICH is open here, answer for people whose network blocks the AI. Uses your Surge share.</small></div><div class="sctl">'+ui.toggle(S().pref('aiRelay',true)!==false,'aiRelayMe','on')+'</div></div>':''),
  footer:'<button class="btn ghost" data-act="aiProbe">Check again</button>'+(sup?'<button class="btn primary" data-act="aiCfgSave">Save</button>':'<button class="btn primary" data-close>Done</button>')});probe(true)};
A.aiProbe=()=>{probe(true)};
A.aiCfgSave=async()=>{const g=trim(($('#aiGas')||{}).value),x=String(($('#aiExtra')||{}).value||'').split(',').map(trim).filter(okUrl).join(',');
  if(g&&!okUrl(g))return ICH.toast('That relay address doesn’t look right (it starts with https://).','err');
  try{await R().update({'ai/cfg/relay':g||null,'ai/cfg/extra':x||null});ICH.toast('Saved. Everyone’s page uses it now.','ok');ST.probedAt=0;probe(true)}catch(e){ICH.toast('Couldn’t save (publish the v1.20 rules?)','err')}};
A.aiRelayMe=()=>{S().setPref('aiRelay',S().pref('aiRelay',true)===false);setTimeout(()=>{if(S().pref('aiRelay',true)===false)relayStop();else relayStart();ICH.modal.closeAll();A.aiRoutes()},50)};
A.aiRelayAdd=async()=>{const n=String(($('#aiRelAdd')||{}).value||'').trim().replace(/^@/,'');if(!n)return;let id=null;const u=S().userByName(n);if(u)id=u.id;else{try{id=await R().getT('usernames/'+n.toLowerCase(),8000)}catch(_){}}
  if(id==null)return ICH.toast('No account called '+n,'err');try{await R().update({['ai/relays/'+id]:true});ICH.modal.closeAll();A.aiRoutes()}catch(_){ICH.toast('Couldn’t save','err')}};
A.aiRelayRm=async el=>{try{await R().update({['ai/relays/'+el.dataset.id]:null});ICH.modal.closeAll();A.aiRoutes()}catch(_){}};
ICH.AI={ask,state:ST,routes,ordered,probe};
})();
