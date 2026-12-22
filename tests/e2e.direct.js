/* tests/e2e.direct.js - voice WITHOUT a relay, like people at home: direct connections only, a public-address (STUN) server that
 *   never answers (common on PCs with extra network adapters, so looking addresses up takes ~10 s), and database delay (LAG ms).
 *   NODE_PATH=$(npm root -g) ICH_URL=file:///path/to/site/ N=9 LAG=150 node tests/e2e.direct.js */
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{if(LAG)await sleep(LAG+Math.random()*LAG);if(CUT&&Object.keys(up).some(k=>{const m=/^vsig\/(\d+)\/(\d+)\//.exec(k);return m&&up[k]&&CUT.includes([+m[1],+m[2]].sort((a,b)=>a-b).join('-'))}))return true;const r=sim.update(uid,up,Date.now());if(!r.ok)return {denied:true,why:r.why};changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  if(INIT)await p.addInitScript({content:INIT});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(process.env.MIX&&id%2?process.env.MIX:URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}


const N=+(process.env.N||9),LIMIT=+(process.env.LIMIT||60);var LAG=+(process.env.LAG||150),CUT=null;
/* BLOCK=1: nobody can reach anybody directly and there's no relay: the backup through the database has to carry the voices */
const BLOCK=process.env.BLOCK==='1';
const INIT=BLOCK?'(()=>{const O=RTCPeerConnection;window.__open=false;window.RTCPeerConnection=function(c){return new O(window.__open?{bundlePolicy:"max-bundle"}:{iceServers:[],iceTransportPolicy:"relay"})};window.RTCPeerConnection.prototype=O.prototype;const sc=O.prototype.setConfiguration;O.prototype.setConfiguration=function(c){if(window.__open)return sc.call(this,c)}})();':'(()=>{let c;Object.defineProperty(window,"__x",{value:1});const t=setInterval(()=>{if(window.ICH&&ICH.CONFIG&&ICH.CONFIG.VOICE){ICH.CONFIG.VOICE.ice=[{urls:"stun:10.255.255.1:3478"}];clearInterval(t)}},5)})();';
const NAMES=[['alice',101],['bob',102],['carol',103],['dan',104],['erin',105],['finn',106],['gus',107],['suki',3000],['outsider',67]];
const states=ps=>Promise.all(ps.map(p=>p.evaluate(()=>[...ICH.Voice._state.peers.values()].filter(x=>x.pc.connectionState==='connected').length)));
async function until(ps,want,sec){const t=Date.now();let s;do{await sleep(500);s=await states(ps);if(s.every(x=>x===want))return Math.round((Date.now()-t)/100)/10}while(Date.now()-t<sec*1e3);console.log('  connected per person: '+s.join(' ')+' of '+want);return 0}
(async()=>{NAMES.forEach(([n])=>{sim.tree.usernameLogin[n]={email:n+'@itsuki.local'}});
  const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});console.log('Direct voice e2e, no relay ('+N+' people)');
  const ps=[],lag=LAG;LAG=0;for(const [n,id] of NAMES.slice(0,N)){const p=await open(b,n,id);await p.context().grantPermissions(['microphone']).catch(()=>{});ps.push(p)}LAG=lag;
  if(BLOCK){await Promise.all(ps.map(p=>p.evaluate(()=>ICH.Voice.join('ich_voice'))));const t0=Date.now();
    const all=()=>Promise.all(ps.map(p=>p.evaluate(()=>[...ICH.Voice._state.peers.values()].filter(x=>ICH.Voice.onBackup(x.id)&&x.heard>10).length)));
    let c;do{await sleep(500);c=await all()}while(!c.every(x=>x===N-1)&&Date.now()-t0<45e3);
    ok(c.every(x=>x===N-1),'no direct connection at all: everyone hears everyone through the backup ('+c+')');console.log('  heard by all after '+((Date.now()-t0)/1000).toFixed(1)+' s');
    ok((await states(ps)).every(x=>x===0),'…and really none of it was direct');
    const lv=await ps[0].evaluate(async()=>{let m=0;for(let i=0;i<60;i++){for(const p of ICH.Voice._state.peers.values()){const b=new Float32Array(256);p.ban.an.getFloatTimeDomainData(b);b.forEach(x=>{m=Math.max(m,Math.abs(x))})}await new Promise(r=>setTimeout(r,50))}return m});ok(lv>.05,'the sound is really there (level '+lv.toFixed(2)+')');
    ok(await ps[0].evaluate(()=>!document.querySelector('.vtile .vt-st')),'no yellow dots');
    ps[0].evaluate(()=>ICH.actions.vDetails());await sleep(1000);ok(await ps[0].evaluate(()=>/backup, voice only/.test(document.querySelector('.modal.vdet').innerText)),'Voice Connection says it’s the backup');if(process.env.SHOT)await ps[0].screenshot({path:process.env.SHOT});await ps[0].evaluate(()=>ICH.modal.closeAll());
    const b0=await ps[0].evaluate(()=>ICH.Voice._backup.bytes);await sleep(10000);const b1=await ps[0].evaluate(()=>ICH.Voice._backup.bytes);console.log('  one listener downloads '+((b1-b0)/1e4/(N-1)).toFixed(1)+' KB/s per person talking');
    for(const p of ps.slice(1))await p.evaluate(()=>{if(!ICH.voice.mute)ICH.actions.toggleMute()});await sleep(2500);const h0=await ps[0].evaluate(()=>[...ICH.Voice._state.peers.values()].reduce((a,p)=>a+(p.heard||0),0));await sleep(3000);
    ok(await ps[0].evaluate(()=>[...ICH.Voice._state.peers.values()].reduce((a,p)=>a+(p.heard||0),0))===h0,'muted people send nothing');
    await Promise.all(ps.map(p=>p.evaluate(()=>{window.__open=true})));const back=await until(ps,N-1,90);ok(back>0,'direct starts working: everyone switches over by themselves ('+back+' s)');await sleep(3500);
    ok(await ps[0].evaluate(()=>!ICH.Voice._backup.enc&&![...ICH.Voice._state.peers.values()].some(p=>p.dec)),'…and the backup stops');
    ok(ps.every(p=>!p.__errs.length),'no page errors '+ps.map(p=>p.__errs[0]||'').join(' '));await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));process.exit(fail?1:0)}
  await Promise.all(ps.slice(0,-1).map(p=>p.evaluate(()=>ICH.Voice.join('ich_voice'))));
  let s=await until(ps.slice(0,-1),N-2,LIMIT);ok(s>0,(N-1)+' people connect directly ('+s+' s)');console.log('  room: '+s+' s');
  await ps[N-1].evaluate(()=>ICH.Voice.join('ich_voice'));s=await until(ps,N-1,LIMIT);ok(s>0,'someone joining the full room reaches everyone ('+s+' s)');console.log('  joiner: '+s+' s');
  ok(ps.every(p=>!p.__errs.length),'no page errors '+ps.map(p=>p.__errs[0]||'').join(' '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
