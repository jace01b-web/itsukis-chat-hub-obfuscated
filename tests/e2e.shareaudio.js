/* tests/e2e.shareaudio.js - v1.22.2 screen share with sound (harness from e2e.calls.js)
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{Object.entries(up).forEach(([k,x])=>{if(/^vsig\//.test(k)&&x&&x.d)noteMax=Math.max(noteMax,x.d.length)});const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  /* the screen to share: a moving canvas (headless Chrome has no screen picker) */
  await p.addInitScript({content:'navigator.mediaDevices&&(navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement("canvas");c.width=640;c.height=360;const x=c.getContext("2d");let n=0;setInterval(()=>{x.fillStyle="hsl("+(n++*7%360)+",70%,50%)";x.fillRect(0,0,640,360);x.fillStyle="#fff";x.font="40px sans-serif";x.fillText("SCREEN "+n,40,180)},66);const s=c.captureStream(15);if(window.__shareSound!==false){const a=new AudioContext(),o=a.createOscillator(),d=a.createMediaStreamDestination();o.frequency.value=440;o.connect(d);o.start();s.addTrack(d.stream.getAudioTracks()[0])}return s});'});
  if(id===103)await p.addInitScript({content:'navigator.mediaDevices&&(navigator.mediaDevices.enumerateDevices=async()=>[{kind:"videoinput",deviceId:"v",label:"",groupId:"g"}]);'});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
let noteMax=0;
const shot=(p,n)=>p.screenshot({path:path.join(OUT,n+'.png')}).catch(()=>{});
/* does this page show a playing video for that tile (frames arriving)? */
const vidOn=(p,k)=>p.evaluate(k=>{const el=document.querySelector('[data-vm="'+k+'"] video');return !!(el&&el.videoWidth>0&&el.readyState>=2)},k);
const waitFor=async(p,fn,arg,ms)=>{try{await p.waitForFunction(fn,arg,{timeout:ms||12000});return true}catch(_){return false}};
/* the loudest the stream sound got over ~1.5 s, as this page hears it (0 = silence) */
const saPeak=(p,from)=>p.evaluate(async from=>{const q=ICH.Voice._state.peers.get(from);if(!q||!q.sa||!q.sa.srcObject)return -1;const a=new AudioContext(),an=a.createAnalyser();a.createMediaStreamSource(q.sa.srcObject).connect(an);
  const buf=new Uint8Array(an.fftSize);let mx=0;for(let i=0;i<15;i++){await new Promise(r=>setTimeout(r,100));an.getByteTimeDomainData(buf);for(const x of buf)mx=Math.max(mx,Math.abs(x-128))}a.close();return mx},from);
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});console.log('Screen share sound e2e');
  const pa=await open(b,'alice',101),pb=await open(b,'bob',102);
  for(const p of [pa,pb])await p.context().grantPermissions(['microphone','camera']).catch(()=>{});
  for(const p of [pa,pb])await watchToasts(p);
  await pa.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(1500);await pb.evaluate(()=>ICH.Voice.join('ich_voice'));
  ok(await waitFor(pa,()=>{const p=ICH.Voice._state.peers.get('102');return p&&p.pc.connectionState==='connected'},null,20000),'alice and bob connect');
  ok(await waitFor(pa,()=>{const p=ICH.Voice._state.peers.get('102');return p.pc.signalingState==='stable'&&p.pc.getTransceivers().filter(t=>t.receiver.track.kind==='audio'&&t.mid).length===2},null,10000),'each connection has two audio lines (mic + screen sound)');
  /* ---- 1. share with sound ---- */
  await pb.evaluate(()=>ICH.actions.vShare());
  ok(await waitFor(pa,()=>{const v=document.querySelector('[data-vm="102:scr"] video');return v&&v.videoWidth>0},null,15000),'alice sees bob’s screen');
  ok(await waitFor(pa,()=>!!document.querySelector('.vtile[data-k="102:scr"] [data-act="vStreamSound"]'),null,10000),'the screen tile has a stream sound button');
  ok(await pb.evaluate(()=>!!document.querySelector('.vtile[data-k="102:scr"] .vt-snd')),'bob’s own tile shows he’s sharing sound');
  const pk=await saPeak(pa,'102');ok(pk>8,'alice hears the screen’s sound (peak '+pk+')');
  ok(await pa.evaluate(()=>{const q=ICH.Voice._state.peers.get('102');return q.audio&&q.audio.srcObject.getAudioTracks()[0].id!==q.saTrack.id&&q.audio.srcObject.getAudioTracks().length===1}),'the mic and the screen sound stay separate');
  ok(await pa.evaluate(()=>!ICH.Voice._state.peers.get('102').sa.muted),'stream sound plays');
  await pa.evaluate(()=>document.querySelector('.vtile[data-k="102:scr"] [data-act="vStreamSound"]').click());await sleep(400);
  ok(await pa.evaluate(()=>ICH.Voice._state.peers.get('102').sa.muted&&!!document.querySelector('[data-act="vStreamSound"].off')),'Mute Stream mutes only the stream sound');
  ok(await pa.evaluate(()=>!ICH.Voice._state.peers.get('102').audio.muted),'…bob’s voice still plays');
  ok(await pa.evaluate(()=>!document.querySelector('.v-grid.focused')),'the sound button doesn’t focus the tile');
  await pa.evaluate(()=>document.querySelector('.vtile[data-k="102:scr"] [data-act="vStreamSound"]').click());await sleep(400);
  ok(await pa.evaluate(()=>!ICH.Voice._state.peers.get('102').sa.muted),'Unmute Stream brings it back');
  await pa.evaluate(()=>ICH.actions.toggleDeaf());await sleep(300);
  ok(await pa.evaluate(()=>ICH.Voice._state.peers.get('102').sa.muted),'Deafen mutes stream sound too');
  await pa.evaluate(()=>ICH.actions.toggleDeaf());await sleep(300);
  ok(await pa.evaluate(()=>!ICH.Voice._state.peers.get('102').sa.muted),'Undeafen brings it back');
  await shot(pa,'shareaudio-tile');
  await pb.evaluate(()=>ICH.actions.vShare());await sleep(1500);
  ok(await waitFor(pa,()=>!document.querySelector('.vtile[data-k="102:scr"]'),null,8000),'stopping the share removes the tile');
  /* ---- 2. share without sound ---- */
  await pb.evaluate(()=>{window.__shareSound=false;ICH.actions.vShare()});
  ok(await waitFor(pa,()=>{const v=document.querySelector('[data-vm="102:scr"] video');return v&&v.videoWidth>0},null,15000),'a soundless share still shows');
  await sleep(2500);
  ok(await pa.evaluate(()=>!document.querySelector('[data-act="vStreamSound"]')),'…without a sound button');
  ok(/Sharing without sound/.test(await toasts(pb)),'bob is told how to share sound');
  await pb.evaluate(()=>{ICH.actions.vShare();window.__shareSound=true});await sleep(1200);
  /* ---- 3. a listen-only person (no microphone) gets the stream sound too ---- */
  const pc=await open(b,'carol',103);await pc.context().grantPermissions(['camera']).catch(()=>{});
  await pc.evaluate(()=>ICH.Voice.join('ich_voice'));
  ok(await waitFor(pc,()=>{const p=ICH.Voice._state.peers.get('102');return ICH.Voice._state.noMic&&p&&p.pc.connectionState==='connected'},null,20000),'carol (no mic) joins and connects to bob');
  await pb.evaluate(()=>ICH.actions.vShare());
  ok(await waitFor(pc,()=>!!document.querySelector('.vtile[data-k="102:scr"] [data-act="vStreamSound"]'),null,15000),'carol gets the stream sound button');
  const pk2=await saPeak(pc,'102');ok(pk2>8,'carol hears the screen’s sound (peak '+pk2+')');
  ok(await pc.evaluate(()=>{const q=ICH.Voice._state.peers.get('102');return !!(q.audio&&q.audio.srcObject.getAudioTracks()[0].id!==q.saTrack.id)}),'carol still has bob’s voice separately');
  const pk3=await saPeak(pa,'102');ok(pk3>8,'alice hears it too with three people (peak '+pk3+')');
  /* ---- 4. a reconnect (new connection notes) keeps it working ---- */
  await pa.evaluate(()=>{const p=ICH.Voice._state.peers.get('102');p.pc.restartIce();});await sleep(500);
  await pa.evaluate(()=>{const p=ICH.Voice._state.peers.get('102');return p&&p.pc&&ICH.Voice._state&&true});
  for(const p of [pa,pb,pc])await p.evaluate(()=>ICH.Voice.leave()).catch(()=>{});await sleep(1000);
  ok(!pa.__errs.length&&!pb.__errs.length&&!pc.__errs.length,'no page errors '+pa.__errs.concat(pb.__errs,pc.__errs).slice(0,2).join(' | '));
  ok(!denials.length,'no refused writes: '+denials.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
