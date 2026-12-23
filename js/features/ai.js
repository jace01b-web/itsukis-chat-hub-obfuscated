/* js/features/ai.js - Surge AI inside ICH (sidebar: "Surge AI"). v1.20, v1.20.1.
 * A private chat with Surge (Groq). Most ICH users are on school Chromebooks whose filters block AI sites, so the page has
 * several roads to the AI and uses whichever this network allows, remembering the one that worked:
 *   1. Surge Cloud (CONFIG.AI.servers: the Cloudflare Pages address, then workers.dev): answers stream in word by word
 *   2. the ICH Vercel project (POST /api/z, op a): no "openai" / "chat" in the address (needs GROQ_API_KEY on Vercel)
 *   3. the Surge Relay on Google Apps Script (tools/surge-relay.gs): script.google.com is almost never blocked at schools
 *   4. a relay through trusted people's open ICH tabs (3000, or accounts 3000 picks), through Firebase, which every ICH
 *      user can reach already. Only used when nothing else answers.
 * v1.20.1
 *   - requests are "simple" (text/plain), so there's no pre-flight: faster, gets through filters that drop OPTIONS, and when a
 *     Surge server refuses this site (its ALLOWED_ORIGINS setting) the page can read and SHOW that, instead of "couldn't answer"
 *   - every road says why it failed (pills, the error line, Routes); a relay passes its real reason back too
 *   - a model that's switched off or retired is skipped for the next one
 *   - attachments: pictures (Surge looks at them with a vision model), PDFs, Word files and any text / code file.
 *     Drop them on the page, paste them, or use the + button.
 * Every road has a time limit (school filters often hang instead of refusing), so a blocked one costs seconds, not forever.
 * The conversation is kept only in this browser. Extra addresses can be set live by 3000 (ai/cfg). */
(function(){
'use strict';
const ICH=window.ICH,{$,esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
const ONLINE=ICH.MODE==='online',R=()=>ICH.Remote;
const CFG=()=>Object.assign({servers:['https://surge-a1.pages.dev','https://surge.jace01b.workers.dev'],models:[['llama-3.3-70b-versatile','Smart'],['llama-3.1-8b-instant','Fast']],
  vision:['meta-llama/llama-4-maverick-17b-128e-instruct','meta-llama/llama-4-scout-17b-16e-instruct']},(ICH.CONFIG&&ICH.CONFIG.AI)||{});
const KEY=()=>'ich-ai:'+(S().meId()||'');
const ST={busy:false,ctl:null,err:null,errWhy:'',model:null,via:'',probing:false,probedAt:0,live:{},cfg:{},status:{},why:{},relayOn:false};
const PEND=[];   /* attachments waiting to be sent */
const load=()=>{try{const v=JSON.parse(localStorage.getItem(KEY())||'[]');return Array.isArray(v)?v.filter(m=>m&&(m.r==='u'||m.r==='a')&&typeof m.t==='string').slice(-60):[]}catch(_){return []}};
/* saved without the full pictures (a small preview stays) and with long files cut, so localStorage doesn't fill up */
const slim=f=>({n:String(f.n||'file').slice(0,120),k:f.k,sz:f.sz||0,th:f.th||undefined,d:f.k==='img'?undefined:String(f.d||'').slice(0,20000),note:f.note||undefined});
const save=l=>{const out=l.slice(-60).map(m=>({r:m.r,t:m.t,at:m.at,via:m.via||undefined,f:Array.isArray(m.f)&&m.f.length?m.f.map(slim):undefined}));
  try{localStorage.setItem(KEY(),JSON.stringify(out))}catch(_){try{localStorage.setItem(KEY(),JSON.stringify(out.map(m=>Object.assign({},m,{f:m.f&&m.f.map(f=>({n:f.n,k:f.k,sz:f.sz}))}))))}catch(__){}}};
let chat=null,chatKey='';const msgs=()=>{if(chatKey!==KEY()){chatKey=KEY();chat=null}return chat||(chat=load())};
const SYSTEM=()=>'You are Surge, the AI assistant built into Itsuki’s Chat Hub (ICH), a Discord-style chat site made by Suki. Many users are students (13+) on school Chromebooks, so keep everything safe for teens: no sexual content, no slurs, no help with cheating on graded tests or getting around school filters, nothing dangerous. Be friendly, clear and helpful (homework explanations, coding, writing, ideas, games). When the user attaches files, their contents are included in the message; pictures are shown to you directly. Use Markdown sparingly. You are talking with '+(S().displayName(S().meId())||'someone')+'.';
/* ---------------- the roads ---------------- */
const trim=u=>String(u||'').trim().replace(/\/+$/,'');
const okUrl=u=>/^https:\/\/[^\s"'<>]+$/.test(u);
const EP=()=>(ICH.CONFIG&&ICH.CONFIG.API_EP)||'/api/z';
const myOrigin=()=>{try{return self.origin&&self.origin!=='null'?self.origin:(location.ancestorOrigins&&location.ancestorOrigins[0])||'null'}catch(_){return 'null'}};
function routes(){const c=CFG(),out=[];const extra=String(ST.cfg.extra||'').split(',').map(trim).filter(okUrl);
  [...new Set(c.servers.map(trim).concat(extra.filter(u=>!/\/macros\//.test(u))))].forEach(b=>out.push({id:'surge:'+b,kind:'surge',base:b,label:/pages\.dev/.test(b)?'Surge Cloud':/workers\.dev/.test(b)?'Surge Cloud (backup)':'Surge server',stream:true}));
  /* the ICH backend (the same Vercel project as the site): a backup address set in Security Center first, else the site itself */
  const G=ICH.Guard,bases=(G&&G.bases?G.bases():[]).concat([trim(c.vercel||''),(()=>{try{return new URL(ICH.CONFIG.SITE_URL||'').origin}catch(_){return ''}})()]).map(trim).filter(okUrl);
  if(bases.length)out.push({id:'vercel:'+bases[0],kind:'vercel',base:bases[0],label:'ICH server'});
  [...new Set([trim(c.relay),trim(ST.cfg.relay)].concat(extra.filter(u=>/\/macros\//.test(u))).filter(okUrl))].forEach(u=>out.push({id:'gas:'+u,kind:'gas',base:u,label:'School-safe relay'}));
  if(ONLINE)out.push({id:'fb',kind:'fb',label:'Relay through ICH'});return out}
const PREF='ich-ai-road';
function ordered(){const l=routes();let best=null;try{best=localStorage.getItem(PREF)}catch(_){}
  const rank=r=>(r.id===best?-1:0)+(ST.status[r.id]==='ok'?0:ST.status[r.id]==='blocked'||ST.status[r.id]==='refused'?3:ST.status[r.id]==='off'?6:1)+(r.kind==='fb'?(relayLive()?2:9):0);
  return l.map((r,i)=>[rank(r),i,r]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]).filter(r=>r.kind!=='fb'||relayLive())}
/* someone ELSE's tab is relaying (asking your own tab to ask the same blocked roads again would only cost time) */
const relayLive=()=>{const me=String(S().meId()||'');return Object.entries(ST.live||{}).some(([id,t])=>id!==me&&typeof t==='number'&&Math.abs(Date.now()+((R()&&+R().skew)||0)-t)<100e3)};
/* fetch with a time limit (a filtered network often hangs) */
async function tfetch(url,init,ms,outer){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms);const fw=()=>ac.abort();if(outer)outer.addEventListener('abort',fw);
  try{return await fetch(url,Object.assign({},init,{signal:ac.signal}))}
  catch(e){if(outer&&outer.aborted)throw {status:0,msg:'aborted',abort:true};throw {status:0,net:true,msg:ac.signal.aborted?'timed out (this network may be holding it back)':'couldn’t connect (blocked on this network, or offline)'}}
  finally{clearTimeout(t);if(outer)outer.removeEventListener('abort',fw)}}
/* no pre-flight: text/plain is a "simple" request, and every server here reads the body as JSON whatever its type says */
const TXT={'Content-Type':'text/plain;charset=UTF-8'};
const errOf=async x=>{let m='';try{const j=await x.json();m=(j&&j.error&&(j.error.message||j.error))||(j&&j.message)||''}catch(_){}return {status:x.status,msg:String(m||('HTTP '+x.status)).slice(0,300)}};
/* what a failure means, in words people can act on */
function reason(r,e){e=e||{};const m=String(e.msg||'');
  if(e.status===403&&/not allowed/i.test(m))return {k:'origin',t:'refuses this site (its ALLOWED_ORIGINS setting doesn’t include '+myOrigin()+')'};
  if(/GROQ_API_KEY/i.test(m)||e.status===503&&r.kind==='vercel')return {k:'nokey',t:'has no GROQ_API_KEY set'};
  if(/rejected by Groq|invalid api key/i.test(m))return {k:'badkey',t:'its Groq key was rejected (update GROQ_API_KEY)'};
  if(e.status===404&&r.kind!=='surge')return {k:'notsetup',t:'isn’t set up on that address'};
  if(e.status===429)return {k:'busy',t:m||'is busy (rate limit)'};
  if(e.net||!e.status)return {k:'blocked',t:m||'couldn’t connect'};
  return {k:'error',t:(e.status?e.status+': ':'')+(m||'failed')}}
const setWhy=(r,st,why)=>{ST.status[r.id]=st;ST.why[r.id]=why||''};
/* is a road open on this network? (cheap checks, all at once, a few seconds at most) */
async function probe(force){if(ST.probing||(!force&&Date.now()-ST.probedAt<5*60e3))return;ST.probing=true;paintFoot();
  await Promise.all(routes().filter(r=>r.kind!=='fb').map(async r=>{try{
      if(r.kind==='surge'){const x=await tfetch(r.base+'/health',{cache:'no-store'},7000);
        if(x.ok)return setWhy(r,'ok','answering');const e=await errOf(x),w=reason(r,e);return setWhy(r,w.k==='origin'?'refused':w.k==='blocked'?'blocked':'off',w.t)}
      const url=r.kind==='vercel'?r.base+EP():r.base,x=await tfetch(url,{method:'POST',headers:TXT,body:JSON.stringify(r.kind==='vercel'?{o:'a',ping:1}:{ping:1})},r.kind==='gas'?10000:7000);
      const j=await x.json().catch(()=>({}));
      if(x.ok&&j.ok===true)return setWhy(r,'ok','answering');
      if(x.ok&&j.ok===false)return setWhy(r,'off','has no GROQ_API_KEY set');
      if(x.status===404||(x.ok&&!('ok' in j)))return setWhy(r,'off',r.kind==='vercel'?'isn’t set up on this site (no AI relay there)':'isn’t a Surge relay address');
      const w=reason(r,{status:x.status,msg:j&&j.error&&j.error.message});setWhy(r,w.k==='blocked'?'blocked':'off',w.t)}
    catch(e){const w=reason(r,e);setWhy(r,'blocked',w.t)}}));
  ST.probing=false;ST.probedAt=Date.now();paintFoot();refreshRoutes()}
/* ---------------- asking ---------------- */
const MODEL_ERR=/model|decommission|does not exist|not found|not supported|unsupported|not available|turned off/i;
const isModelErr=e=>e&&(e.status===400||e.status===404||e.status===403)&&MODEL_ERR.test(e.msg||'')&&!/not allowed to use this Surge/i.test(e.msg||'');
/* text/plain first (no pre-flight); a server that insists on a JSON content type gets one */
async function postSurge(r,body,ms,outer){const url=r.base+'/openai/v1/chat/completions',b=JSON.stringify(body);let x=await tfetch(url,{method:'POST',headers:TXT,body:b},ms,outer);
  if(!x.ok&&(x.status===400||x.status===415)){const e=await errOf(x.clone());if(/json|content.?type/i.test(e.msg))x=await tfetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:b},ms,outer)}
  if(!x.ok)throw await errOf(x);return x}
async function viaSurge(r,body,a,outer){const x=await postSurge(r,Object.assign({},body,{stream:true}),20000,outer);
  /* streamed: if a filter holds the stream back, give up on it after a while and let the next road try */
  const rd=x.body.getReader(),dec=new TextDecoder();let buf='',t0=0,got=false;
  for(;;){const step=await Promise.race([rd.read(),new Promise(res=>setTimeout(()=>res({stall:true}),got?30000:25000))]);
    if(step.stall){try{rd.cancel()}catch(_){}if(got)break;throw {status:0,net:true,msg:'the answer was held back (stalled)'}}
    const {done,value}=step;if(done)break;buf+=dec.decode(value,{stream:true});let i;
    while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!line.startsWith('data:'))continue;const d=line.slice(5).trim();if(d==='[DONE]')continue;
      try{const j=JSON.parse(d);if(j.error)throw {status:502,msg:String(j.error.message||j.error)};const c=j.choices&&j.choices[0]&&j.choices[0].delta&&j.choices[0].delta.content;if(c){got=true;a.t+=c;const n=performance.now();if(n-t0>80){t0=n;paintLast()}}}catch(e){if(e&&e.status)throw e}}}
  if(!got&&!a.t)throw {status:502,msg:'empty answer'};return a.t}
async function viaJson(url,payload,outer,ms){const x=await tfetch(url,{method:'POST',headers:TXT,body:JSON.stringify(payload)},ms||45000,outer);
  const j=await x.json().catch(()=>({}));if(!x.ok||j.error)throw {status:x.status===200?(j.status||502):x.status,msg:String((j.error&&(j.error.message||j.error))||('HTTP '+x.status))};return String(j.text||'')}
async function viaSurgeOnce(r,body,outer){const x=await postSurge(r,Object.assign({},body,{stream:false}),45000,outer);const j=await x.json().catch(()=>({}));return String((j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'')}
/* last resort: someone trusted, whose network reaches the AI, answers through Firebase */
function viaFirebase(body,outer){return new Promise((res,rej)=>{const r=R(),me=S().meId(),rid=r.pushId().replace(/[^A-Za-z0-9_-]/g,'').slice(-20);let done=false,t=0;
  const end=(f,v)=>{if(done)return;done=true;clearTimeout(t);try{r.unlisten('ai/a/'+me+'/'+rid)}catch(_){}r.update({['ai/q/'+me+'/'+rid]:null,['ai/a/'+me+'/'+rid]:null}).catch(()=>{});f(v)};
  if(outer)outer.addEventListener('abort',()=>end(rej,{status:0,msg:'aborted',abort:true}));
  r.update({['ai/q/'+me+'/'+rid]:{m:fitRelay(body),at:{'.sv':'timestamp'}}}).then(()=>{
    r.listenRaw('ai/a/'+me+'/'+rid,v=>{if(!v)return;if(typeof v.t==='string'&&v.t)end(res,v.t);else if(typeof v.e==='string'||typeof v.t==='string')end(rej,{status:502,relay:true,msg:String(v.e||'the relay couldn’t get an answer either')})});
    t=setTimeout(()=>end(rej,{status:0,msg:'no relay answered in time'}),75000)}).catch(()=>end(rej,{status:403,msg:'the database refused the relay request (publish the newest rules?)'}))})}
/* a Firebase relay question is at most 24,000 characters: pictures stay out, oldest messages go first */
function fitRelay(body){const flat=m=>({role:m.role,content:Array.isArray(m.content)?m.content.map(p=>p.type==='text'?p.text:'[picture: the relay can’t carry pictures]').join('\n'):m.content});
  let ms=body.messages.map(flat);let s=JSON.stringify({model:body.model,messages:ms});
  while(s.length>24000&&ms.length>2){ms.splice(1,1);s=JSON.stringify({model:body.model,messages:ms})}
  if(s.length>24000){const last=ms[ms.length-1];last.content=String(last.content).slice(0,Math.max(1000,String(last.content).length-(s.length-24000)-200));s=JSON.stringify({model:body.model,messages:ms})}
  return s.slice(0,24000)}
const hasImg=b=>b.messages.some(m=>Array.isArray(m.content)&&m.content.some(p=>p.type==='image_url'));
const noImg=b=>Object.assign({},b,{messages:b.messages.map(m=>Array.isArray(m.content)?{role:m.role,content:m.content.map(p=>p.type==='text'?p.text:'[A picture was attached, but no vision model was available to look at it.]').join('\n')}:m)});
/* v1.20.4: Groq's free tier gives each MODEL its own daily / per-minute limit, shared by everyone using the Surge key
   (ICH and the Surge app together). When one model runs out, Surge switches to the next one and remembers until when the
   used-up one is resting, so nobody waits on it again. */
const COOLK='ich-ai-cool';
const cools=()=>{try{const v=JSON.parse(localStorage.getItem(COOLK)||'{}'),t=Date.now(),o={};Object.entries(v).forEach(([k,u])=>{if(+u>t)o[k]=+u});return o}catch(_){return {}}};
const cooled=m=>!!cools()[m];
function cool(m,ms){try{const v=cools();v[m]=Date.now()+Math.max(30e3,Math.min(24*36e5,ms||36e5));localStorage.setItem(COOLK,JSON.stringify(v))}catch(_){}}
const isRate=e=>!!e&&(e.status===429||/rate limit|requests per day|tokens per (minute|day)|\(RPD\)|\(TPD\)|\(TPM\)|\(RPM\)/i.test(e.msg||''));
function waitOf(msg){const m=/try again in\s*(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:([\d.]+)s)?/i.exec(String(msg||''));if(!m)return /per day|RPD|TPD/i.test(msg||'')?36e5:6e4;return ((+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0))*1e3+5e3}
const mlabel=m=>((CFG().models.find(x=>x[0]===m)||[])[1])||(/llama-4/.test(m)?'Vision':m);
function ladder(model,vision){const c=CFG(),txt=c.models.map(x=>x[0]),l=vision?[...new Set(c.vision)]:[...new Set([model].concat(txt))];
  return l.filter(m=>!cooled(m)).concat(l.filter(cooled))}
async function once(r,body,a,outer){
  if(r.kind==='surge')return a?viaSurge(r,body,a,outer):viaSurgeOnce(r,body,outer);
  if(r.kind==='vercel')return viaJson(r.base+EP(),{o:'a',model:body.model,messages:body.messages},outer,30000);
  if(r.kind==='gas')return viaJson(r.base,{model:body.model,messages:body.messages},outer,50000);
  if(r.kind==='fb')return viaFirebase(body,outer);throw {status:0,msg:'?'}}
/* one road, trying the next model when one is switched off / retired; pictures fall back to text if no vision model works */
async function tryRoad(r,body,a,outer,info){if(r.kind==='fb')return once(r,body,a,outer);
  const vis=hasImg(body);let last=null,rated=null;info=info||{};
  const go=async(b,vision)=>{for(const m of ladder(b.model,vision)){try{const t=await once(r,Object.assign({},b,{model:m}),a,outer);info.model=m;return {t}}
      catch(e){last=e;if(a&&a.t)throw e;if(isRate(e)){cool(m,waitOf(e.msg));rated=e;continue}if(!isModelErr(e))throw e}}return null};
  let x=await go(body,vis);if(x)return x.t;
  if(vis){x=await go(noImg(body),false);if(x)return x.t}
  if(rated)throw Object.assign({},rated,{status:429,allRated:true});
  throw last||{status:0,msg:'no model answered'}}
/* the messages Surge sees: files are written into the text; pictures go along with the newest message only */
function bodyFor(l){const hist=l.filter(m=>!m.live&&(m.t||(m.f&&m.f.length))).slice(-16);let chars=0;
  const msgs=hist.map((m,i)=>{if(m.r==='a')return {role:'assistant',content:m.t};const fs=m.f||[],newest=i===hist.length-1;
    let text=m.t||'';fs.filter(f=>f.k!=='img').forEach(f=>{const d=String(f.d||'').slice(0,Math.max(0,120000-chars));chars+=d.length;text+='\n\n[Attached file: '+f.n+(f.note?' ('+f.note+')':'')+']\n```\n'+(d||'(the contents weren’t kept)')+'\n```'});
    const imgs=fs.filter(f=>f.k==='img');
    if(newest&&imgs.some(f=>f.d))return {role:'user',content:[{type:'text',text:text||'What’s in this picture?'}].concat(imgs.filter(f=>f.d).slice(0,5).map(f=>({type:'image_url',image_url:{url:f.d}})))};
    imgs.forEach(f=>{text+='\n[Picture: '+f.n+']'});return {role:'user',content:text}});
  return {model:ST.model||S().pref('aiModel',CFG().models[0][0]),temperature:.7,messages:[{role:'system',content:SYSTEM()}].concat(msgs)}}
async function ask(text,files){dmDone();const l=msgs();l.push({r:'u',t:text,at:Date.now(),f:files&&files.length?files:undefined});const a={r:'a',t:'',at:Date.now(),live:true};l.push(a);save(l);ST.busy=true;ST.err=null;ST.errWhy='';paint();
  const body=bodyFor(l.slice(0,-1));ST.ctl=new AbortController();const fails=[];let rate=null;
  for(const r of ordered()){if(ST.ctl.signal.aborted)break;ST.via=r.label;paintFoot();
    const info={};try{const t=await tryRoad(r,body,a,ST.ctl.signal,info);a.t=t||a.t;if(!a.t)throw {status:502,msg:'empty answer'};a.via=r.label+(info.model&&info.model!==body.model?' · '+mlabel(info.model)+' (the '+mlabel(body.model)+' model was resting)':'');setWhy(r,'ok','answering');try{localStorage.setItem(PREF,r.id)}catch(_){}fails.length=0;break}
    catch(e){if(ST.ctl.signal.aborted||(e&&e.abort))break;if(a.t)break;/* part of an answer already came: keep it */
      const w=e&&e.relay?{k:'relay',t:e.msg}:reason(r,e);fails.push({r,w,e});if(e&&e.status===429){rate=e;continue}
      if(r.kind!=='fb')setWhy(r,w.k==='origin'?'refused':w.k==='blocked'?'blocked':'off',w.t);
      else if(w.k==='relay')ST.why.fb='the relay tab couldn’t reach Surge either: '+w.t}}
  a.live=false;ST.busy=false;ST.ctl=null;ST.via='';
  if(!a.t){l.pop();if(fails.length||rate){ST.err=explain(fails,rate);ST.errWhy=fails.map(f=>f.r.label+': '+clean(f.w.t)).join(' · ')}}
  save(l);paint()}
/* one line people can act on; the details go under it */
/* Groq's messages carry the organization id and an upgrade pitch: not for everyone's eyes */
const clean=t=>String(t||'').replace(/\s*in organization `?org_[A-Za-z0-9]+`?/gi,'').replace(/\s*service tier `?[a-z_]+`?/gi,'').replace(/\s*Need more tokens\?.*$/i,'').replace(/\s*Upgrade to .*$/i,'');
function explain(fails,rate){if(rate){const ms=Math.min(...Object.values(cools()).map(u=>u-Date.now()).filter(x=>x>0).concat([waitOf(rate.msg)])),mins=Math.max(1,Math.round(ms/6e4));
    return 'Surge has used up its free limit on every model for now (it’s shared by everyone who uses Surge). Try again in '+(mins>=60?Math.round(mins/60)+' hour'+(Math.round(mins/60)===1?'':'s'):mins+' minute'+(mins===1?'':'s'))+'.'}const ks=fails.map(f=>f.w.k),sup=String(S().meId())==='3000';
  if(ks.includes('origin')&&!ks.some(k=>k==='blocked'))return sup?'Surge Cloud is refusing this copy of ICH. In Cloudflare, set ALLOWED_ORIGINS to * on both Surge projects (see Routes).':'Surge’s server isn’t allowing this copy of ICH yet. Suki needs to change one setting.';
  if(ks.includes('origin'))return sup?'Surge Cloud is refusing this site (ALLOWED_ORIGINS) and the other roads are blocked or not set up. Open Routes for the fix.':'Surge’s server isn’t allowing this copy of ICH yet, and the other roads are blocked on this network. Suki needs to change one setting.';
  if(ks.every(k=>k==='blocked'||k==='notsetup'||k==='nokey'||k==='relay'))return 'Couldn’t reach Surge on this network. Every road is blocked or not set up yet'+(relayLive()?'':' (and no ICH relay is online)')+'. Try again in a bit.';
  return 'Surge couldn’t answer: '+fails[0].w.t+'.'}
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
    let p={};try{p=JSON.parse(job.x.m)}catch(_){}const body={model:p.model||CFG().models[0][0],messages:Array.isArray(p.messages)?p.messages.slice(-20):[]};let text='',why=[];
    for(const rd of ordered().filter(x=>x.kind!=='fb')){try{text=await tryRoad(rd,body,null,null);if(text)break}catch(e){why.push(rd.label+' '+reason(rd,e).t)}}
    await r.update({['ai/a/'+job.k]:text?{t:text.slice(0,24000)}:{t:'',e:('The relay couldn’t reach Surge either. '+why.join('; ')).slice(0,600)}});
    await r.update({['ai/q/'+job.k]:null,['ai/c/'+job.k]:null}).catch(()=>{})}
  catch(_){/* someone else took it */}
  finally{relayBusy=false;setTimeout(relayPump,300)}}
function watchCfg(){if(!ONLINE||!R()||!R().ready||ST.watching===R().gen)return;ST.watching=R().gen;if(ST.relayOn){ST.relayOn=false;clearInterval(relayBeat)}const r=R();
  r.listenRaw('ai/cfg',v=>{const was=JSON.stringify(ST.cfg);ST.cfg=v&&typeof v==='object'?v:{};if(JSON.stringify(ST.cfg)!==was&&ICH.route&&ICH.route.page==='ai'){ST.probing=false;probe(true)}});
  r.listenRaw('ai/live',v=>{ST.live=v&&typeof v==='object'?v:{};paintFoot()});
  r.listenRaw('ai/relays',v=>{ST.relays=v&&typeof v==='object'?v:{};if(isRelay())relayStart();else relayStop()})}
setInterval(()=>{if(ICH.ready&&ONLINE&&R()&&R().ready){watchCfg();if(isRelay()&&S().pref('aiRelay',true)!==false)relayStart();else if(ST.relayOn)relayStop()}},3000);
/* ---------------- attachments ---------------- */
const TEXT_RE=/\.(txt|md|markdown|csv|tsv|json|jsonl|xml|html?|css|scss|less|js|mjs|cjs|jsx|ts|tsx|py|rb|php|java|c|h|cpp|cc|hpp|cs|go|rs|swift|kt|lua|sh|bat|ps1|sql|yml|yaml|toml|ini|cfg|conf|log|tex|r|m|vue|svelte|gd|ino|srt|vtt)$/i;
const fmtSz=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(n<10240?1:0)+' KB':(n/1048576).toFixed(1)+' MB';
const scripts={};function loadScript(src){return scripts[src]||(scripts[src]=new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>{delete scripts[src];rej(new Error('blocked'))};document.head.appendChild(s)}))}
const PDFJS='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
async function readPdf(file){await loadScript(PDFJS+'pdf.min.js');const L=window.pdfjsLib;if(!L)throw new Error('pdf');
  if(!L.GlobalWorkerOptions.workerSrc){try{const code=await (await fetch(PDFJS+'pdf.worker.min.js')).text();L.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))}catch(_){L.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js'}}
  const pdf=await L.getDocument({data:new Uint8Array(await file.arrayBuffer()),disableFontFace:true}).promise,n=pdf.numPages,lim=Math.min(n,80);let out='';
  for(let p=1;p<=lim&&out.length<120000;p++){const pg=await pdf.getPage(p),c=await pg.getTextContent();let line='';const lines=[];c.items.forEach(it=>{line+=it.str;if(it.hasEOL){lines.push(line);line=''}else if(it.str&&!/\s$/.test(it.str))line+=' '});if(line)lines.push(line);out+='--- Page '+p+' ---\n'+lines.join('\n').trim()+'\n\n'}
  return {d:out.trim(),note:n>lim?'first '+lim+' of '+n+' pages':n+' page'+(n===1?'':'s')}}
async function readDocx(file){await loadScript('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js');const z=await window.JSZip.loadAsync(await file.arrayBuffer()),x=await z.file('word/document.xml').async('string');
  return {d:x.replace(/<w:tab\/>/g,'\t').replace(/<\/w:p>/g,'\n').replace(/<w:br\/>/g,'\n').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&').replace(/\n{3,}/g,'\n\n').trim()}}
async function looksText(file){const b=new Uint8Array(await file.slice(0,8192).arrayBuffer());if(b.includes(0))return false;try{new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,Math.max(0,b.length-4)));return true}catch(_){return false}}
function shrink(file,max,q){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),w=Math.max(1,Math.round(im.width*k)),h=Math.max(1,Math.round(im.height*k));
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(im,0,0,w,h);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',q))};im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('img'))};im.src=u})}
async function readFile(file){const n=file.name||'file',sz=file.size||0;
  if(/^image\//.test(file.type)&&!/svg/.test(file.type)){if(sz>25e6)throw 'Pictures can be up to 25 MB.';let d=await shrink(file,1280,.85);if(d.length>3.5e6)d=await shrink(file,900,.75);return {n,k:'img',sz,d,th:await shrink(file,160,.7)}}
  if(/\.pdf$/i.test(n)||file.type==='application/pdf'){try{const r=await readPdf(file);return {n,k:'doc',sz,d:r.d.slice(0,120000),note:r.note}}catch(_){throw 'Couldn’t read that PDF (the PDF reader may be blocked on this network).'}}
  if(/\.docx$/i.test(n)){try{const r=await readDocx(file);return {n,k:'doc',sz,d:r.d.slice(0,120000)}}catch(_){throw 'Couldn’t read that Word file.'}}
  if(TEXT_RE.test(n)||/^text\//.test(file.type)||/json|xml|javascript/.test(file.type)||(sz<4e6&&await looksText(file))){if(sz>8e6)throw 'Text files can be up to 8 MB.';const t=(await file.text()).replace(/\r\n?/g,'\n');return {n,k:'txt',sz,d:t.slice(0,120000),note:t.length>120000?'first 120,000 characters':''}}
  throw 'Surge can read pictures, PDFs, Word (.docx) files and text or code files.'}
async function addFiles(list){const fs=[...(list||[])];if(!fs.length)return;
  for(const f of fs){if(PEND.length>=6){ICH.toast('Up to 6 files per message.','err');break}
    const slot={n:f.name||'file',k:'busy',sz:f.size||0};PEND.push(slot);paintAtt();
    try{Object.assign(slot,await readFile(f))}catch(e){PEND.splice(PEND.indexOf(slot),1);ICH.toast(typeof e==='string'?e:'Couldn’t read '+(f.name||'that file')+'.','err')}paintAtt()}}
const attChip=(f,i,pend)=>f.k==='img'?'<span class="ai-file img">'+(f.th?'<img src="'+esc(f.th)+'" alt="'+esc(f.n)+'">':icon('image',20))+(pend?'<button class="ai-fx" data-act="aiAttRm" data-i="'+i+'" aria-label="Remove '+esc(f.n)+'">'+icon('x',12)+'</button>':'')+'</span>':
  '<span class="ai-file'+(f.k==='busy'?' busy':'')+'">'+icon(f.k==='busy'?'clock':'file',20)+'<span><b>'+esc(f.n)+'</b><small>'+(f.k==='busy'?'Reading…':fmtSz(f.sz)+(f.note?' · '+esc(f.note):''))+'</small></span>'+(pend?'<button class="ai-fx" data-act="aiAttRm" data-i="'+i+'" aria-label="Remove '+esc(f.n)+'">'+icon('x',12)+'</button>':'')+'</span>';
function paintAtt(){const b=$('#aiAtt');if(!b)return;b.innerHTML=PEND.map((f,i)=>attChip(f,i,true)).join('');b.hidden=!PEND.length}
A.aiAttRm=el=>{PEND.splice(+el.dataset.i,1);paintAtt()};
A.aiAttach=()=>{const i=$('#aiFile');if(i)i.click()};
/* ---------------- the page ---------------- */
const AV='<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><defs><linearGradient id="aig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><circle cx="16" cy="16" r="16" fill="url(#aig)"/><path d="M18 5 9 18h6l-2 9 10-14h-6z" fill="#fff"/></svg>';
const bubble=(m,i)=>'<div class="ai-m '+(m.r==='u'?'me':'ai')+'" data-i="'+i+'">'+(m.r==='u'?ui.avatar(S().me(),32,{deco:false}):'<span class="ai-av">'+AV+'</span>')+'<div class="ai-b"><b class="ai-n">'+(m.r==='u'?esc(S().displayName(S().meId())):'Surge <span class="botTag">AI</span>')+(m.via&&m.r==='a'?'<small class="ai-via">via '+esc(m.via)+'</small>':'')+'</b>'+
  (m.f&&m.f.length?'<div class="ai-files">'+m.f.map((f,j)=>attChip(f,j,false)).join('')+'</div>':'')+'<div class="ai-t mtext">'+(m.t?ICH.md(m.t):(m.live?'<span class="ai-dots"><i></i><i></i><i></i></span>':''))+'</div></div></div>';
function listHtml(){const l=msgs();return l.length?l.map(bubble).join(''):'<div class="ai-empty">'+AV.replace(/width="32" height="32"/,'width="72" height="72"')+'<h2>Surge AI</h2><p class="muted">Ask anything: homework explanations, code, writing, ideas. Drop in a picture, a PDF or a file and ask about it. Your chat stays in this browser only.</p><div class="ai-sugg">'+
  ['Explain photosynthesis like I’m 12','Help me write a story intro','Fix this JavaScript error','Give me a fun fact'].map(q=>'<button class="btn secondary sm" data-act="aiSugg" data-q="'+esc(q)+'">'+esc(q)+'</button>').join('')+'</div></div>'}
function paint(){const m=$('#aiList');if(!m)return;m.innerHTML=listHtml();m.scrollTop=m.scrollHeight;paintFoot()}
function paintLast(){const m=$('#aiList');if(!m)return;const l=msgs(),i=l.length-1,el=m.querySelector('.ai-m[data-i="'+i+'"] .ai-t');if(el){const pin=m.scrollHeight-m.scrollTop-m.clientHeight<80;el.innerHTML=ICH.md(l[i].t);if(pin)m.scrollTop=m.scrollHeight}else paint()}
const footHtml=()=>(ST.busy&&ST.via?'<span class="ai-trying">'+icon('globe',13)+' Trying '+esc(ST.via)+'…</span>':'')+(ST.err?'<div class="ai-err">'+icon('alert',14)+' '+esc(ST.err)+(ST.errWhy?'<details class="ai-whyd"><summary>Why?</summary><small class="ai-why">'+esc(ST.errWhy)+'</small></details>':'')+'</div>':'')+(ST.busy?'<button class="btn secondary sm ai-stop" data-act="aiStop">'+icon('x',12)+' Stop</button>':'')+(ST.relayOn?'<span class="ai-relay">'+icon('globe',13)+' Relaying Surge for blocked school networks while this tab is open</span>':'');
function paintFoot(){const f=$('#aiFoot');if(f)f.innerHTML=footHtml();const rb=$('#aiRoads');if(rb)rb.innerHTML=roadsHtml()}
const roadTip=r=>r.kind==='fb'?(relayLive()?'A trusted ICH tab is online to relay'+(ST.why.fb?' ('+ST.why.fb+')':''):'No relay tab is online right now'):r.label+' '+(ST.why[r.id]||(ST.probing?'checking…':'not checked yet'));
const roadsHtml=()=>routes().map(r=>{const s=r.kind==='fb'?(relayLive()?'ok':'off'):ST.status[r.id]||(ST.probing?'checking':'unknown');return '<span class="ai-road s-'+s+'" data-tip="'+esc(roadTip(r))+'"><i></i>'+esc(r.label)+'</span>'}).join('');
ICH.pages.ai={watch:[],title:()=>'Surge AI',docTitle:()=>'Surge AI',
  top:()=>'<div class="tb-left">'+DmExtras.avatar(24)+'<h1>Surge</h1><span class="botTag">AI</span><span class="tb-topic">Groq-powered. Can make mistakes, so check important answers.</span></div><div class="tb-right"><select class="input sm ai-model" id="aiModel" aria-label="Model">'+CFG().models.map(([k,l])=>'<option value="'+esc(k)+'"'+((ST.model||S().pref('aiModel',CFG().models[0][0]))===k?' selected':'')+'>'+esc(l)+(cooled(k)?' (resting)':'')+'</option>').join('')+'</select>'+(String(S().meId())==='3000'||isRelay()?'<button class="ibtn" data-act="aiRoutes" data-tip="AI roads (owner)" aria-label="AI roads">'+icon('cog',18)+'</button>':'')+'<button class="ibtn" data-act="aiClear" data-tip="New chat" aria-label="New chat">'+icon('trash',18)+'</button></div>',
  main:()=>'<div class="chat ai-chat" id="aiChat"><div class="msgs ai-list" id="aiList">'+listHtml()+'</div><div class="ai-roads" id="aiRoads">'+roadsHtml()+'</div><div id="aiFoot" class="ai-foot">'+footHtml()+'</div>'+
    '<div class="composer ai-comp"><div class="ai-att" id="aiAtt" hidden></div><div class="cin"><button class="cbtn ai-plus" data-act="aiAttach" data-tip="Attach a picture or file" aria-label="Attach a file">'+icon('plus',20)+'</button><input type="file" id="aiFile" multiple hidden><textarea id="aiIn" rows="1" maxlength="4000" placeholder="Message Surge" aria-label="Message Surge" spellcheck="true"></textarea><button class="cbtn ai-send" data-act="aiSend" aria-label="Send">'+icon('right',20)+'</button></div></div>'+
    '<div class="ai-drop" id="aiDrop">'+icon('upload',40)+'<b>Drop it for Surge</b><small>Pictures, PDFs, Word and text / code files</small></div></div>',
  mount(R0,page){const t=$('#aiIn',page),m=$('#aiList',page),c=$('#aiChat',page),fi=$('#aiFile',page);if(m)m.scrollTop=m.scrollHeight;probe();paintAtt();
    if(t){const grow=()=>{t.style.height='auto';t.style.height=Math.min(t.scrollHeight,200)+'px'};t.oninput=grow;t.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();A.aiSend()}};
      t.onpaste=e=>{const fs=[...((e.clipboardData&&e.clipboardData.files)||[])];if(fs.length){e.preventDefault();addFiles(fs)}};if(!ICH.noAutofocus)t.focus()}
    if(fi)fi.onchange=()=>{addFiles(fi.files);fi.value=''};
    if(c){let n=0;const has=e=>e.dataTransfer&&[...(e.dataTransfer.types||[])].includes('Files');
      c.ondragenter=e=>{if(!has(e))return;e.preventDefault();n++;c.classList.add('dragging')};c.ondragover=e=>{if(has(e))e.preventDefault()};
      c.ondragleave=()=>{n=Math.max(0,n-1);if(!n)c.classList.remove('dragging')};c.ondrop=e=>{if(!has(e))return;e.preventDefault();n=0;c.classList.remove('dragging');addFiles(e.dataTransfer.files)}}
    const sel=$('#aiModel');if(sel)sel.onchange=()=>{ST.model=sel.value;S().setPref('aiModel',sel.value)}}};
A.aiSend=()=>{const t=$('#aiIn');if(!t||ST.busy)return;const v=t.value.trim();if(PEND.some(f=>f.k==='busy'))return ICH.toast('Still reading your file…','err');if(!v&&!PEND.length)return;
  const files=PEND.splice(0);t.value='';t.style.height='auto';paintAtt();ask(v,files)};
A.aiSugg=el=>{if(!ST.busy)ask(el.dataset.q)};
A.aiStop=()=>{if(ST.ctl)ST.ctl.abort()};
A.aiClear=async()=>{if(ST.busy)return;if(msgs().length&&!(await ICH.modal.confirm({title:'Start a new chat?',text:'This clears your chat with Surge on this browser.',ok:'Clear',danger:true})))return;chat=[];save(chat);ST.err=null;ST.errWhy='';ICH.render()};
/* 3000: the roads, why each one fails, and how to fix it (set live, no re-upload) */
function fixes(){const out=[],k=id=>ST.status[id],w=id=>ST.why[id]||'';const rs=routes();
  if(rs.some(r=>r.kind==='surge'&&/ALLOWED_ORIGINS/.test(w(r.id))))out.push('<b>Surge Cloud is refusing this site.</b> Cloudflare → Workers & Pages → <b>surge</b> → Settings → Variables and Secrets → set <code>ALLOWED_ORIGINS</code> to <code>*</code> → Deploy. Do the same on <b>surge-a1</b> (Pages: Settings → Environment variables, then redeploy). This page’s address is <code>'+esc(myOrigin())+'</code>; ICH opens in about:blank from several launcher sites, so <code>*</code> is the setting that keeps working.');
  if(rs.some(r=>r.kind==='surge'&&/GROQ_API_KEY|rejected/.test(w(r.id))))out.push('<b>A Surge server has no working Groq key.</b> Add or update the <code>GROQ_API_KEY</code> secret on that Cloudflare project.');
  const v=rs.find(r=>r.kind==='vercel');if(v&&k(v.id)!=='ok')out.push('<b>ICH server road</b> ('+esc(w(v.id)||'not checked')+'): in Vercel → the ICH project → Settings → Environment Variables add <code>GROQ_API_KEY</code>, then Redeploy (the zip’s api folder must be deployed with the site).');
  if(!rs.some(r=>r.kind==='gas'))out.push('<b>Best for school Chromebooks:</b> the Google Apps Script relay (3 minutes, free): steps at the top of <code>tools/surge-relay.gs</code>, then paste its /exec address below.');
  return out.length?'<div class="ai-fixes">'+out.map(x=>'<p>'+x+'</p>').join('')+'</div>':''}
const routesLive=()=>{const sup=String(S().meId())==='3000';return '<div class="ai-roads big">'+roadsHtml()+'</div>'+
  '<div class="ai-diag">'+routes().filter(r=>r.kind!=='fb').map(r=>'<div><i class="s-'+(ST.status[r.id]||(ST.probing?'checking':'unknown'))+'"></i><b>'+esc(r.label)+'</b> <code>'+esc(r.base)+'</code><small>'+esc(ST.why[r.id]||(ST.probing?'checking…':'not checked yet'))+'</small></div>').join('')+'</div>'+(sup?fixes():'')};
A.aiRoutes=()=>{const sup=String(S().meId())==='3000';ICH.modal.open({title:'Surge AI roads',cls:'sm ai-routes',html:
  '<p class="muted">The page tries these in order and remembers what works on each network.</p><div id="aiRoutesLive">'+routesLive()+'</div>'+
  (sup?'<label class="lbl">Google Apps Script relay address</label><input class="input" id="aiGas" placeholder="https://script.google.com/macros/s/…/exec" value="'+esc(ST.cfg.relay||'')+'"><label class="lbl">More Surge servers (comma-separated, optional)</label><input class="input" id="aiExtra" placeholder="https://…" value="'+esc(ST.cfg.extra||'')+'">'+
    '<label class="lbl">Relay accounts (their open tabs answer for blocked networks)</label><div class="ai-rel">'+Object.keys(ST.relays||{}).filter(k=>ST.relays[k]===true).map(id=>'<span class="chip">'+esc(S().displayName(id))+' <button class="lnk" data-act="aiRelayRm" data-id="'+esc(id)+'">✕</button></span>').join('')+'<input class="input sm" id="aiRelAdd" placeholder="Add by username"><button class="btn secondary sm" data-act="aiRelayAdd">Add</button></div>':'')+
  (isRelay()?'<div class="srow"><div><b>Relay from this browser</b><small>While ICH is open here, answer for people whose network blocks the AI. Uses your Surge share.</small></div><div class="sctl">'+ui.toggle(S().pref('aiRelay',true)!==false,'aiRelayMe','on')+'</div></div>':''),
  footer:'<button class="btn ghost" data-act="aiProbe">Check again</button>'+(sup?'<button class="btn primary" data-act="aiCfgSave">Save</button>':'<button class="btn primary" data-close>Done</button>')});
  ST.probing=false;probe(true);refreshRoutes()};
/* the dialog fills in as the checks come back */
function refreshRoutes(){const el=$('#aiRoutesLive');if(!el)return;el.innerHTML=routesLive();if(ST.probing)setTimeout(refreshRoutes,400)}
A.aiProbe=()=>{ST.probing=false;probe(true);refreshRoutes()};
A.aiCfgSave=async()=>{const g=trim(($('#aiGas')||{}).value),x=String(($('#aiExtra')||{}).value||'').split(',').map(trim).filter(okUrl).join(',');
  if(g&&!okUrl(g))return ICH.toast('That relay address doesn’t look right (it starts with https://).','err');
  try{await R().update({'ai/cfg/relay':g||null,'ai/cfg/extra':x||null});ICH.toast('Saved. Everyone’s page uses it now.','ok');ST.probedAt=0;probe(true)}catch(e){ICH.toast('Couldn’t save (publish the newest rules?)','err')}};
A.aiRelayMe=()=>{S().setPref('aiRelay',S().pref('aiRelay',true)===false);setTimeout(()=>{if(S().pref('aiRelay',true)===false)relayStop();else relayStart();ICH.modal.closeAll();A.aiRoutes()},50)};
A.aiRelayAdd=async()=>{const n=String(($('#aiRelAdd')||{}).value||'').trim().replace(/^@/,'');if(!n)return;let id=null;const u=S().userByName(n);if(u)id=u.id;else{try{id=await R().getT('usernames/'+n.toLowerCase(),8000)}catch(_){}}
  if(id==null)return ICH.toast('No account called '+n,'err');try{await R().update({['ai/relays/'+id]:true});ICH.modal.closeAll();A.aiRoutes()}catch(_){ICH.toast('Couldn’t save','err')}};
A.aiRelayRm=async el=>{try{await R().update({['ai/relays/'+el.dataset.id]:null});ICH.modal.closeAll();A.aiRoutes()}catch(_){}};
/* ---------------- Surge in the DM list (v1.20.3) ----------------
   Surge shows as a DM: at the very top of your DMs until you message Surge or DM anyone, then sorted by its last message like
   any other DM. (pref aiDmTop: synced with your account, so it stays put across devices) */
function dmDone(){try{if(S().pref('aiDmTop',true)!==false)S().setPref('aiDmTop',false)}catch(_){}}
const DmExtras={
  ai(){const l=msgs(),last=l[l.length-1],top=S().pref('aiDmTop',true)!==false;
    const sub=last?(last.r==='u'?'You: ':'')+String(last.t||(last.f&&last.f.length?'Sent a file':'')).replace(/\s+/g,' ').slice(0,60):'Your AI helper. Ask me anything!';
    return {top,at:last?+last.at||0:0,sub}},
  /* the circle is a CSS gradient (no SVG gradient ids: those clash when the same avatar is on the page twice) */
  avatar(sz){return '<span class="ai-av-dm" style="--s:'+sz+'px"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M18 5 9 18h6l-2 9 10-14h-6z" fill="#fff"/></svg><span class="st st-online" aria-label="Online"></span></span>'},
  bumps(){try{const v=JSON.parse(localStorage.getItem('ich-dmbump:'+S().meId())||'{}'),now=Date.now(),out={};Object.entries(v).forEach(([k,t])=>{if(now-t<14*864e5)out[k]=t});return out}catch(_){return {}}}};
ICH.DmExtras=DmExtras;
/* sending a DM to anyone takes Surge off the top */
(function wrapSend(){const St=S();if(!St||!St.sendMessage||St.sendMessage.__dm)return;const _s=St.sendMessage;
  St.sendMessage=function(chId){const r=_s.apply(this,arguments);try{if((!r||r.ok!==false)&&St.dm&&St.dm(chId))dmDone()}catch(_){}return r};St.sendMessage.__dm=true})();
setInterval(()=>{const St=S();if(St&&St.sendMessage&&!St.sendMessage.__dm){const _s=St.sendMessage;St.sendMessage=function(chId){const r=_s.apply(this,arguments);try{if((!r||r.ok!==false)&&St.dm&&St.dm(chId))dmDone()}catch(_){}return r};St.sendMessage.__dm=true}},5000);
/* friends you add go to the top of your DMs (also when they accept YOUR request) */
setInterval(()=>{try{if(!ICH.ready)return;const St=S(),me=St.meId();if(!me||!St.friendIds)return;const ids=St.friendIds(me).map(String),kk='ich-knownfr:'+me,bk='ich-dmbump:'+me;
  const raw=localStorage.getItem(kk);if(raw==null){/* first time: remember who your friends already are (they aren't new) once the list has loaded */const ld=ICH.MODE!=='online'||(R()&&R().segLoaded&&R().segLoaded('friends/'+me));if(ld)localStorage.setItem(kk,JSON.stringify(ids));return}
  const known=new Set(JSON.parse(raw||'[]')),fresh=ids.filter(i=>!known.has(i)),gone=[...known].filter(i=>!ids.includes(i));if(!fresh.length&&!gone.length)return;
  const b=JSON.parse(localStorage.getItem(bk)||'{}');fresh.forEach(i=>{b[i]=Date.now()});gone.forEach(i=>{delete b[i]});
  localStorage.setItem(bk,JSON.stringify(b));localStorage.setItem(kk,JSON.stringify(ids));ICH.refresh&&ICH.refresh(['dms'])}catch(_){}},2500);
ICH.AI={ask,state:ST,routes,ordered,probe,addFiles,pending:PEND,bodyFor,origin:myOrigin};
})();
