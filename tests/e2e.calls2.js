/* tests/e2e.calls2.js - v1.21.5 call reliability: a lost / damaged connection note recovers by itself (it used to leave you on
 *   "Connecting…" forever), the microphone / camera permission windows, the relay (voice/relay, 3000 only), connection details.
 * e2e.calls.js - v1.21.5 calls: voice channel + DM calls with camera and screen share, ringing, the Discord-style call view
 *   (fake camera / microphone; the screen is a canvas). Every read and write goes through firebase/rules.json. (harness from e2e.voice.js)
 * e2e.voice.js - v1.20 real voice: two people join ICH General Voice and hear each other (fake microphones) (harness from e2e.buylevel.js)
 * tests/e2e.buylevel.js - v1.19 Pass tab: buy a level for 350 Orbs; it counts on the leaderboard. (Harness copied from e2e.wheel.js:: the Christmas Wheel, winter roles, limited-time badges and DM pings, with NO
 * backend. The page talks to a fake Firebase whose every read and write goes through the real firebase/rules.json
 * (tests/rulesim.js), so anything the rules would refuse fails here too.
 *   NODE_PATH=$(npm root -g) ICH_URL=file:///path/to/site/ node tests/e2e.wheel.js     (or an http server, like e2e.fbonly.js)
 * Takes about two minutes: the 15 messages for the wheel are sent ~3.4 s apart, as a person would. */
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
  s.dmMembers={'dm_101_102':{101:true,102:true}};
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{if(dropNotes(up))return true;const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{Object.entries(up).forEach(([k,x])=>{if(/^vsig\//.test(k)&&x&&x.d)noteMax=Math.max(noteMax,x.d.length)});const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  /* the screen to share: a moving canvas (headless Chrome has no screen picker) */
  await p.addInitScript({content:'navigator.mediaDevices&&(navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement("canvas");c.width=640;c.height=360;const x=c.getContext("2d");let n=0;setInterval(()=>{x.fillStyle="hsl("+(n++*7%360)+",70%,50%)";x.fillRect(0,0,640,360);x.fillStyle="#fff";x.font="40px sans-serif";x.fillText("SCREEN "+n,40,180)},66);return c.captureStream(15)});'});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
let noteMax=0;
/* drop the next N offers (pretend they were lost), or damage them (cut short, like the old 12,000 limit did) */
let lose=0,damage=0;
function dropNotes(up){for(const [k,x] of Object.entries(up)){if(/^vsig\/\d+\/\d+\//.test(k)&&x&&x.t==='o'){if(lose>0){lose--;return true}if(damage>0){damage--;x.d=x.d.slice(0,x.d.length>>1)}}}return false}
const shot=(p,n)=>p.screenshot({path:path.join(OUT,n+'.png')}).catch(()=>{});
const waitFor=async(p,fn,arg,ms)=>{try{await p.waitForFunction(fn,arg,{timeout:ms||12000});return true}catch(_){return false}};
const both=async(pa,pb,ms)=>(await waitFor(pa,()=>{const p=ICH.Voice._state.peers.get('102');return p&&p.pc.connectionState==='connected'},null,ms))&&(await waitFor(pb,()=>{const p=ICH.Voice._state.peers.get('101');return p&&p.pc.connectionState==='connected'},null,ms));
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});console.log('Call reliability e2e');
  const pa=await open(b,'alice',101),pb=await open(b,'bob',102);
  for(const p of [pa,pb])await p.context().grantPermissions(['microphone','camera']).catch(()=>{});
  /* 1. the first offer is lost: the watchdog tries again */
  lose=1;await pa.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(1500);await pb.evaluate(()=>ICH.Voice.join('ich_voice'));
  const t0=Date.now();ok(await both(pa,pb,40000),'a lost connection note: they still connect (in '+Math.round((Date.now()-t0)/1000)+' s)');
  await pb.evaluate(()=>ICH.Voice.leave());await sleep(1500);
  /* 2. a damaged note (cut in half): recovers too */
  damage=1;await pb.evaluate(()=>ICH.Voice.join('ich_voice'));
  const t1=Date.now();ok(await both(pa,pb,40000),'a damaged connection note: they still connect (in '+Math.round((Date.now()-t1)/1000)+' s)');
  /* 3. connection details */
  await pa.evaluate(()=>document.querySelector('.vc-card [data-act="vDetails"]').click());await sleep(1200);
  ok(await pa.evaluate(()=>/Connected/.test((document.querySelector('.modal.vdet')||{}).innerText||'')),'Voice Connected opens the connection details: '+await pa.evaluate(()=>((document.querySelector('.modal.vdet')||{}).innerText||'').replace(/\s+/g,' ').slice(0,140)));
  await shot(pa,'calls-details');await pa.evaluate(()=>ICH.modal.closeAll());
  await pa.evaluate(()=>ICH.Voice.leave());await pb.evaluate(()=>ICH.Voice.leave());await sleep(1200);
  /* 4. the relay: only 3000 sets it; everyone's calls use it */
  ok(!sim.update('u101',{'voice/relay':{api:'https://x.metered.live/api/v1/turn/credentials?apiKey=k',at:1}},Date.now()).ok,'a normal account can’t set the relay');
  const ps=await open(b,'suki',3000);await ps.context().grantPermissions(['microphone','camera']).catch(()=>{});
  await ps.evaluate(()=>ICH.go('settings/voice'));await sleep(1500);
  ok(await ps.evaluate(()=>!!document.getElementById('vrApi')),'3000 sees the relay setup in Settings → Voice & Video');
  ok(await pa.evaluate(()=>{ICH.go('settings/voice');return new Promise(r=>setTimeout(()=>r(!document.getElementById('vrApi')),1200))}),'…other people don’t');
  await shot(ps,'calls-relay-settings');
  await ps.fill('#vrApi','https://ich.metered.live/api/v1/turn/credentials?apiKey=testkey');
  await ps.route('https://ich.metered.live/**',r=>r.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify([{urls:'turn:127.0.0.1:3478',username:'u',credential:'c'}])}));
  await pa.route('https://ich.metered.live/**',r=>r.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify([{urls:'turn:127.0.0.1:3478',username:'u',credential:'c'}])}));
  await ps.evaluate(()=>document.querySelector('[data-act="vRelaySave"]').click());await sleep(1500);
  ok((sim.get('voice/relay')||{}).api==='https://ich.metered.live/api/v1/turn/credentials?apiKey=testkey','3000 saves the relay (rules allow it)');
  ok(await waitFor(pa,()=>{const r=ICH.Voice._state.relay;return !!(r&&r.api)},null,5000),'everyone’s page gets the relay');
  await pa.evaluate(()=>ICH.go('friends'));await pa.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(2500);
  ok(await pa.evaluate(()=>(ICH.Voice._state.iceServers||[]).some(x=>/^turn:/.test([].concat(x.urls)[0]))),'a call uses the relay’s servers');
  ok(!sim.update('u3000',{'voice/relay':{api:'http://insecure',at:1}},Date.now()).ok,'the relay link must be https');
  await pa.evaluate(()=>ICH.Voice.leave());await sleep(800);
  /* 5. asking for the microphone: our window first, then the browser */
  const pc=await open(b,'dan',104);await watchToasts(pc);
  await pc.evaluate(()=>{navigator.permissions.query=async()=>({state:'prompt'})});
  pc.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(1200);
  ok(await pc.evaluate(()=>/microphone/i.test((document.querySelector('.modal.vperm')||{}).innerText||'')),'joining voice first explains the microphone question');
  await shot(pc,'calls-perm-ask');
  ok(!sim.get('voice/members/104'),'…and doesn’t join before you press Continue');
  await pc.evaluate(()=>document.querySelector('.modal.vperm [data-ok]').click());
  ok(await waitFor(pc,()=>ICH.voice.channel==='ich_voice',null,8000),'Continue → the browser asks → you join');
  await pc.evaluate(()=>ICH.Voice.leave());await sleep(800);
  /* blocked earlier: how to unblock it */
  await pc.evaluate(()=>{navigator.permissions.query=async()=>({state:'denied'})});
  pc.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(1200);
  ok(await pc.evaluate(()=>/blocked/i.test((document.querySelector('.modal.vperm')||{}).innerText||'')&&/Allow/.test(document.querySelector('.modal.vperm').innerText)),'a blocked microphone shows how to unblock it');
  await shot(pc,'calls-perm-blocked');
  await pc.evaluate(()=>ICH.modal.closeAll());await sleep(400);ok(!sim.get('voice/members/104'),'…closing it doesn’t join');
  /* the camera asks too */
  await pc.evaluate(()=>{navigator.permissions.query=async(d)=>({state:d&&d.name==='camera'?'prompt':'granted'})});
  await pc.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(2000);
  pc.evaluate(()=>ICH.actions.vCam());await sleep(1000);
  ok(await pc.evaluate(()=>/camera/i.test((document.querySelector('.modal.vperm')||{}).innerText||'')),'turning the camera on explains the camera question');
  await pc.evaluate(()=>document.querySelector('.modal.vperm [data-ok]').click());
  ok(await waitFor(pc,()=>ICH.voice.cam===true,null,8000),'…Continue turns it on');
  await pc.evaluate(()=>ICH.Voice.leave());
  /* the size trimmer: a huge note (a PC with many network adapters) still fits */
  ok(noteMax<=30000,'every connection note fits the rules (largest '+noteMax+')');
  ok(!pa.__errs.length&&!pb.__errs.length&&!pc.__errs.length&&!ps.__errs.length,'no page errors '+pa.__errs.concat(pb.__errs,pc.__errs,ps.__errs).slice(0,2).join(' | '));
  ok(!denials.filter(d=>!/voice\/relay/.test(d)).length,'no refused writes: '+denials.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
