/* tests/perf.soak.js - v1.20 lag hunt: a busy ICH (fake Firebase + the real rules), measured with Chrome's profiler.
 *   NODE_PATH=$(npm root -g) ICH_URL=http://127.0.0.1:8123/ node tests/perf.soak.js [seconds] [page]
 * 160 accounts wearing cosmetics, ~90 online with the real once-a-minute presence heartbeat, a message every ~4 s in
 * #general, people typing, reactions. Prints CPU use (script / layout / style / paint) and the hottest functions, for the
 * page you're looking at and for a hidden tab. page: general (default) | friends | xmas */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
const SECS=+(process.argv[2]||40),PAGE=process.argv[3]||'general';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5;
const DECOS=['ears','butterfly','crown','skulls','foxhood','hearts','halo','sakura','flame','neon-ring','glitch','ice','vines','starfall'];
const NPS=['aurora','ember','sakura','void','circuit','tide'],NS=['neon','ice','pixel','gold','glitch'],FX=['moon','sparkle','shooting','embers','snow'];
const N=160,ONLINE=90;
function seed(){const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{},roles:{3000:{gold:true}},ich2:{orbs:{},private:{},users:{}},messages:{global:{}},sec:{cfg:{},pres:{}},counters:{userId:900},friends:{}};
  const add=(id,n)=>{s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}};
  add(3000,'suki');add(101,'alice');
  for(let i=0;i<N;i++){const id=200+i;add(id,'user'+i);s.ich2.users[id]={display:'User '+i+' ✨',deco:DECOS[i%DECOS.length],nameplate:NPS[i%NPS.length],nameStyle:NS[i%NS.length],effect:FX[i%FX.length],bio:'hi',customStatus:i%3?'vibing':''};
    if(i<ONLINE)s.sec.pres[id]={a1:T0-Math.random()*50e3}}
  s.mvp={};for(let i=0;i<40;i++)s.mvp[200+i]=true;
  s.friends[101]={};for(let i=0;i<30;i++){s.friends[101][200+i]=true;s.friends[200+i]={101:true}}
  for(let k=0;k<60;k++){const a=200+(k*7)%N;s.messages.global['-M'+String(k).padStart(4,'0')]={senderId:a,at:T0-(60-k)*20e3,text:'message number '+k+' from <@'+(200+(k*3)%N)+'> :)'}}
  return s}
const sim=makeSim(RULES,seed());
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
const direct=(up)=>{Object.entries(up).forEach(([k,v])=>{const ks=k.split('/');let o=sim.tree;for(let i=0;i<ks.length-1;i++){o[ks[i]]=o[ks[i]]&&typeof o[ks[i]]==='object'?o[ks[i]]:{};o=o[ks[i]]}if(v==null)delete o[ks[ks.length-1]];else o[ks[ks.length-1]]=v});changed(Object.keys(up))};
async function open(b){const ctx=await b.newContext({viewport:{width:1366,height:820}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok)return {denied:true,why:r.why};changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'}})+';window.ICH_NO_SHIELD=1;'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser','alice');await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
let busy=true;
async function traffic(){let k=1000,t=0;while(busy){await sleep(250);t++;
    /* presence heartbeats: every online account rewrites its slot once a minute */
    const per=ONLINE/240;for(let j=0;j<per||Math.random()<per%1;j++){const id=200+Math.floor(Math.random()*ONLINE);direct({['sec/pres/'+id+'/a1']:Date.now()});if(j>=per)break}
    if(t%16===0){const a=200+Math.floor(Math.random()*ONLINE);direct({['messages/global/-Z'+(k++)]:{senderId:a,at:Date.now(),text:'busy chat line '+k+' :fire: hello <@'+(200+k%N)+'>'}})}
    if(t%6===0){const a=200+Math.floor(Math.random()*ONLINE);direct({['typing/global/'+a]:Date.now()})}
    if(t%20===0){const ks=Object.keys(sim.get('messages/global')||{}).slice(-5);const m=ks[Math.floor(Math.random()*ks.length)];if(m)direct({['reactions/global/'+m+'/%F0%9F%94%A5/'+(200+Math.floor(Math.random()*N))]:true})}}}
async function measure(p,label,secs){const c=await p.context().newCDPSession(p);await c.send('Performance.enable');await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:500});
  const m0=(await c.send('Performance.getMetrics')).metrics.reduce((o,x)=>(o[x.name]=x.value,o),{});
  await c.send('Profiler.start');const w0=Date.now();await sleep(secs*1000);const {profile}=await c.send('Profiler.stop');const wall=(Date.now()-w0)/1000;
  const m1=(await c.send('Performance.getMetrics')).metrics.reduce((o,x)=>(o[x.name]=x.value,o),{});
  const d=k=>(m1[k]-m0[k]);
  console.log('\n== '+label+' ('+wall.toFixed(0)+' s) ==');
  console.log('  CPU busy: '+(100*d('TaskDuration')/wall).toFixed(1)+'%  script '+(100*d('ScriptDuration')/wall).toFixed(1)+'%  layout '+(100*d('LayoutDuration')/wall).toFixed(1)+'% ('+d('LayoutCount')+')  style '+(100*d('RecalcStyleDuration')/wall).toFixed(1)+'% ('+d('RecalcStyleCount')+')  nodes '+m1.Nodes+'  heap '+(m1.JSHeapUsedSize/1048576).toFixed(0)+' MB');
  /* self time per function, then grouped by file */
  const byId=new Map(profile.nodes.map(n=>[n.id,n]));const self=new Map();const dt=profile.timeDeltas;
  profile.samples.forEach((id,i)=>{self.set(id,(self.get(id)||0)+(dt[i]||0))});
  const agg={};for(const [id,us] of self){const n=byId.get(id),cf=n.callFrame;const f=(cf.url||'').split('/').slice(-2).join('/');
    const k=(cf.functionName||'(anon)')+' '+f+':'+(cf.lineNumber+1);agg[k]=(agg[k]||0)+us}
  const tot=Object.values(agg).reduce((a,b)=>a+b,0);
  Object.entries(agg).filter(([k])=>!/^\((idle|program|garbage collector)\)/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,22).forEach(([k,us])=>console.log('   '+(us/1000).toFixed(0).padStart(6)+' ms  '+k.slice(0,120)));
  /* inclusive time per app function (top of our own code on the stack) */
  const parent=new Map();profile.nodes.forEach(n=>(n.children||[]).forEach(ch=>parent.set(ch,n.id)));
  const incl={};for(const [id,us] of self){const seen=new Set();let x=id;while(x!=null){const n=byId.get(x),cf=n.callFrame;if(/\/js\//.test(cf.url)){const k=(cf.functionName||'(anon)')+' '+cf.url.split('/').slice(-2).join('/')+':'+(cf.lineNumber+1);if(!seen.has(k)){seen.add(k);incl[k]=(incl[k]||0)+us}}x=parent.get(x)}}
  console.log('  -- inclusive (our code) --');
  Object.entries(incl).sort((a,b)=>b[1]-a[1]).slice(0,22).forEach(([k,us])=>console.log('   '+(us/1000).toFixed(0).padStart(6)+' ms  '+k.slice(0,120)));
  await c.detach()}
(async()=>{const b=await chromium.launch({args:['--disable-gpu-vsync']});const p=await open(b);
  const hash=PAGE==='friends'?'#/friends':PAGE==='xmas'?'#/christmas':'#/server/ich/global';
  await p.evaluate(h=>location.hash=h,hash);await sleep(4000);
  traffic();await sleep(3000);
  if(process.env.SHOT){await p.screenshot({path:'/tmp/soak1.png'});await p.hover('#aside .mrow:nth-child(3)').catch(()=>{});await sleep(400);await p.screenshot({path:'/tmp/soak2.png',clip:{x:1000,y:0,width:366,height:400}});}
  await p.mouse.move(700,400);
  if(process.env.SLOW){const c=await p.context().newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:+process.env.SLOW})}
  await p.evaluate(()=>{window.__lt=[];const t0=performance.now();try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lt.push([Math.round((e.startTime-t0)/1000),Math.round(e.duration)]))).observe({type:'longtask',buffered:false})}catch(_){}});
  await p.evaluate(()=>{window.__rc={};const f=ICH.refresh;ICH.refresh=function(st){(st||['*']).forEach(x=>window.__rc[x]=(window.__rc[x]||0)+1);return f.apply(this,arguments)};
    window.__rp=0;const C=ICH.Chat;if(C&&C.repaint){}});
  await measure(p,'looking at '+PAGE+' (focused)',SECS);
  console.log('  refresh() calls by store:',JSON.stringify(await p.evaluate(()=>window.__rc)));
  console.log('  long tasks [s, ms]:',JSON.stringify(await p.evaluate(()=>window.__lt)));
  console.log('  DOM:',JSON.stringify(await p.evaluate(()=>{const o={};const q=(n,s)=>{const e=document.querySelector(s);o[n]=e?e.getElementsByTagName('*').length:0};q('rail','.rail,.guilds,#rail');q('sidebar','#side,.sidebar');q('msgs','#msgs');q('members','.members,#members,.mlist');o.all=document.getElementsByTagName('*').length;o.svg=document.getElementsByTagName('svg').length;o.svgAll=[...document.getElementsByTagName('svg')].reduce((a,s)=>a+s.getElementsByTagName('*').length,0);o.img=document.images.length;o.anim=document.getAnimations().length;o.runningAnim=document.getAnimations().filter(a=>a.playState==='running').length;return o})));
  /* hidden: another tab in front */
  const p2=await p.context().newPage();await p2.goto('about:blank');await p2.bringToFront();await sleep(1500);
  await measure(p,'in a background tab',Math.min(SECS,20));
  busy=false;console.log('\nerrors:',p.__errs.slice(0,5));await b.close();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
