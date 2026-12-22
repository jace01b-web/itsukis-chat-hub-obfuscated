/* tests/e2e.relay.js - v1.22.9: people whose networks block direct calls connect through the relay, also when the relay is slow.
 *   Everyone here may ONLY use the relay (iceTransportPolicy relay, like a school network), and a real TURN server (npm
 *   node-turn) sits behind a UDP proxy that is slow for the first seconds of every new connection (SLOW ms each way).
 *   NODE_PATH=$(npm root -g):/folder/with/node-turn ICH_URL=file:///path/to/site/ N=6 SLOW=900 node tests/e2e.relay.js */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const X=require('../api/_xmas_config.js'),E=X.EVENT,W=E.wheel;
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
const OUT=path.join(__dirname,'screenshots');
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5;
function seed(){const users={3000:'suki',101:'alice',102:'bob',103:'carol',104:'dan',105:'erin',106:'finn',107:'gus',67:'outsider'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{103:1},customroles:{'Elite':{name:'Elite',color:'#ff0000',rank:5,members:{101:1}},'Old Timer':{name:'Old Timer',color:'#00ff00',rank:2,members:{},expires:{3000:1}}},roles:{3000:{gold:true}},ich2:{orbs:{101:{n:100},102:{n:100}},private:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]=n==='bob'?{email:'bob@itsuki.local'}:n==='carol'?{email:'carol@gmail.com'}:{alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  s.vip={102:{perm:true}};s.mvp={105:true};s.mods={106:1};s.ich2.nitroTrial={107:T0+DAY};
  const M=(k,id,t,txt)=>s.messages.global[k]={senderId:id,at:T0+t,text:txt};
  M('-E1',104,1e3,'@everyone plain member');M('-E2',102,2e3,'@everyone nitro basic');M('-E3',105,3e3,'@here nitro');
  M('-E4',103,4e3,'@everyone owner');M('-E5',106,5e3,'@everyone mod');M('-E6',107,6e3,'@everyone nitro trial');M('-E7',104,7e3,'@here plain again');
  s.friends={101:{102:true,103:true,104:true},102:{101:true},103:{101:true},104:{101:true}};
  s.messages.global={'-Sa1':{senderId:101,at:T0-60e3,text:'hi from alice'}};
  s.ich2.orbs=Object.assign(s.ich2.orbs||{},{101:{n:1000}});
  return s}
const sim=makeSim(RULES,seed());const denials=[];
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
async function openPage(b,user){const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'},'bob@itsuki.local':{uid:'u102',pw:'pw123456'},'suki@itsuki.local':{uid:'u3000',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
const go=async(p,h)=>{await p.evaluate(x=>location.hash=x,h);await sleep(900)};
/* every toast the page showed (they fade after a few seconds) */
const watchToasts=p=>p.evaluate(()=>{window.__toasts=[];new MutationObserver(()=>{document.querySelectorAll('.toast').forEach(t=>{const x=t.innerText;if(x&&!window.__toasts.includes(x))window.__toasts.push(x)})}).observe(document.body,{childList:true,subtree:true})});
const toasts=p=>p.evaluate(()=>(window.__toasts||[]).join(' | '));
async function open(b,user,id){const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok)return {denied:true,why:r.why};changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  if(INIT)await p.addInitScript({content:INIT});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route('https://ich.metered.live/**',r=>user==='suki'?r.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify([{urls:'stun:'+IP+':3491'},{urls:'turn:'+IP+':3491',username:'u',credential:'c'}])}):r.abort());
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(process.env.MIX&&id%2?process.env.MIX:URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}

/* ---------------- a slow TURN relay ---------------- */
const dgram=require('dgram'),os=require('os');
const IP=Object.values(os.networkInterfaces()).flat().find(x=>x.family==='IPv4'&&!x.internal).address;
const SLOW=+(process.env.SLOW||900),N=+(process.env.N||6),LIMIT=+(process.env.LIMIT||60);let flows=0;
function relay(){const Turn=require('node-turn');const srv=new Turn({listeningPort:3490,listeningIps:[IP],relayIps:[IP],minPort:42000,maxPort:48000,authMech:'long-term',credentials:{u:'c'},debugLevel:'OFF'});srv.start();
  const front=dgram.createSocket('udp4'),map=new Map();
  front.on('message',(m,r)=>{const k=r.address+':'+r.port;let f=map.get(k);if(!f){flows++;const s=dgram.createSocket('udp4');f={s,t:Date.now()};map.set(k,f);
      s.on('message',x=>setTimeout(()=>front.send(x,r.port,r.address),Date.now()-f.t<4*SLOW+200?SLOW:5))}
    /* a browser repeats a request it got no answer to yet; real relays recognise the repeat (same id), node-turn doesn't */
    if(m.length>=20&&m[0]<2&&m.readUInt32BE(4)===0x2112A442){const tx=m.toString('hex',0,20);f.seen=f.seen||new Set();if(f.seen.has(tx))return;f.seen.add(tx)}
    setTimeout(()=>f.s.send(m,3490,IP),Date.now()-f.t<4*SLOW+200?SLOW:5)});
  front.bind(3491,IP)}
const INIT='(()=>{const O=RTCPeerConnection;window.RTCPeerConnection=function(c){return new O(Object.assign({},c,{iceTransportPolicy:"relay"}))};window.RTCPeerConnection.prototype=O.prototype;const sc=O.prototype.setConfiguration;O.prototype.setConfiguration=function(c){return sc.call(this,Object.assign({},c,{iceTransportPolicy:"relay"}))}})();';
const NAMES=[['alice',101],['bob',102],['carol',103],['dan',104],['erin',105],['finn',106],['gus',107],['suki',3000]];
const states=ps=>Promise.all(ps.map(p=>p.evaluate(()=>[...ICH.Voice._state.peers.values()].filter(x=>x.pc.connectionState==='connected').length)));
async function until(ps,want,sec){const t=Date.now();let s;do{await sleep(500);s=await states(ps);if(s.every(x=>x===want))return Math.round((Date.now()-t)/100)/10}while(Date.now()-t<sec*1e3);console.log('  connected per person: '+s.join(' ')+' of '+want);return 0}
const BLOCKED=process.env.BLOCKED==='1';
(async()=>{relay();sim.tree.voice=Object.assign(sim.tree.voice||{},{relay:BLOCKED?{api:'https://ich.metered.live/api/v1/turn/credentials?apiKey=k',at:1}:{urls:'turn:'+IP+':3491',username:'u',credential:'c',at:1}});
  NAMES.forEach(([n,id])=>{if(!sim.get('usernameLogin/'+n+'/email'))sim.tree.usernameLogin[n]={email:n+'@itsuki.local'}});
  const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});console.log('Slow relay e2e ('+N+' people, '+SLOW+' ms)');
  /* BLOCKED=1: the relay is set with a Metered link, and everyone's network blocks that link (not the relay). 3000 opens the site once. */
  if(BLOCKED){const k=await open(b,'suki',3000);await sleep(5000);ok(!!(sim.get('voice/relay')||{}).urls,'3000’s page saves the relay’s servers for everyone');await k.context().close();pages.delete(k)}
  const ps=[];for(const [n,id] of NAMES.slice(0,N)){const p=await open(b,n,id);await p.context().grantPermissions(['microphone']).catch(()=>{});ps.push(p)}
  for(const p of ps.slice(0,-1)){await p.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(1000)}
  let s=await until(ps.slice(0,-1),N-2,LIMIT);ok(s>0,(N-1)+' people on relay-only networks all connect ('+s+' s)');console.log('  room: '+s+' s');
  await ps[N-1].evaluate(()=>ICH.Voice.join('ich_voice'));s=await until(ps,N-1,LIMIT);ok(s>0,'someone joining the busy room reaches everyone ('+s+' s)');console.log('  joiner: '+s+' s');
  await sleep(1500);
  const heard=await ps[N-1].evaluate(async()=>{const out=[];for(const p of ICH.Voice._state.peers.values()){let n=0,via='';const st=await p.pc.getStats();st.forEach(r=>{if(r.type==='inbound-rtp'&&r.kind==='audio')n+=r.packetsReceived;if(r.type==='candidate-pair'&&r.state==='succeeded'&&r.nominated)via=(st.get(r.localCandidateId)||{}).candidateType});out.push([n,via])}return out});
  ok(heard.length===N-1&&heard.every(x=>x[0]>10&&x[1]==='relay'),'they hear everyone, through the relay '+JSON.stringify(heard));
  if(process.env.SHOT)await ps[N-1].screenshot({path:process.env.SHOT});
  ok(ps.every(p=>!p.__errs.length),'no page errors '+ps.map(p=>p.__errs[0]||'').join(' '));
  await b.close();console.log('relay connections opened: '+flows+'\n\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
