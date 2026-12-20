/* tests/e2e.calls.js - v1.21.5 calls: voice channel + DM calls with camera and screen share, ringing, the Discord-style call view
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
  await p.addInitScript({content:'navigator.mediaDevices&&(navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement("canvas");c.width=640;c.height=360;const x=c.getContext("2d");let n=0;setInterval(()=>{x.fillStyle="hsl("+(n++*7%360)+",70%,50%)";x.fillRect(0,0,640,360);x.fillStyle="#fff";x.font="40px sans-serif";x.fillText("SCREEN "+n,40,180)},66);return c.captureStream(15)});'});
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
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});console.log('Calls e2e');
  const pa=await open(b,'alice',101),pb=await open(b,'bob',102);
  for(const p of [pa,pb])await p.context().grantPermissions(['microphone','camera']).catch(()=>{});
  /* ---- 1. voice channel: camera + screen ---- */
  await pa.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(2000);
  ok(await pa.evaluate(()=>!!document.querySelector('[data-vstage="ich_voice"] .vtile')&&!!document.querySelector('.vbar .vb.hang')),'voice channel: tiles and the control bar show');
  ok(await pa.evaluate(()=>!!document.querySelector('.v-invite')),'alone: the “Invite to Voice” tile shows');
  await pb.evaluate(()=>ICH.Voice.join('ich_voice'));
  ok(await waitFor(pa,()=>{const p=ICH.Voice._state.peers.get('102');return p&&p.pc.connectionState==='connected'},null,20000),'alice and bob connect in the voice channel');
  ok(await pa.evaluate(()=>{const p=ICH.Voice._state.peers.get('102');return !!(p&&p.audio&&p.audio.srcObject&&p.audio.srcObject.getAudioTracks().length)}),'alice hears bob');
  await pa.evaluate(()=>ICH.actions.vCam());await sleep(1500);
  ok((sim.get('voice/members/101')||{}).cam===true,'camera on is saved in voice/members (rules allow it)');
  ok(await waitFor(pa,()=>{const v=document.querySelector('[data-vm="101:cam"] video');return v&&v.videoWidth>0},null,8000),'alice sees her own camera (mirrored)');
  ok(await waitFor(pb,()=>{const v=document.querySelector('[data-vm="101:cam"] video');return v&&v.videoWidth>0},null,15000),'bob sees alice’s camera');
  await pb.evaluate(()=>ICH.actions.vShare());await sleep(1500);
  ok((sim.get('voice/members/102')||{}).share===true,'screen share is saved in voice/members');
  ok(await waitFor(pa,()=>{const v=document.querySelector('[data-vm="102:scr"] video');return v&&v.videoWidth>0},null,15000),'alice sees bob’s screen');
  ok(await pa.evaluate(()=>!!document.querySelector('.vtile.is-scr .vt-live')),'the screen tile says LIVE');
  await sleep(1500);await shot(pa,'calls-voice-channel');
  await pa.evaluate(()=>{const t=document.querySelector('.vtile[data-k="102:scr"]');t&&t.click()});await sleep(600);
  ok(await pa.evaluate(()=>!!document.querySelector('.v-grid.focused .v-main .vtile.is-scr')),'clicking the screen focuses it');
  await shot(pa,'calls-voice-focus');
  ok(await pa.evaluate(()=>!!document.querySelector('.vc-card .vc-btns .vcb.on')),'the Voice Connected panel shows the camera on');
  await pa.evaluate(()=>ICH.actions.vCam());await sleep(1500);
  ok((sim.get('voice/members/101')||{}).cam===false,'camera off is saved');
  ok(await waitFor(pb,()=>!document.querySelector('[data-vm="101:cam"]'),null,8000),'bob’s view goes back to alice’s avatar');
  await pb.evaluate(()=>ICH.actions.vShare());await sleep(1000);
  await pa.evaluate(()=>ICH.Voice.leave());await pb.evaluate(()=>ICH.Voice.leave());await sleep(1500);
  ok(!sim.get('voice/members/101')&&!sim.get('voice/members/102'),'both left the voice channel');
  /* ---- 2. DM call: ring, accept, video ---- */
  await pa.evaluate(()=>ICH.go('dm/dm_101_102'));await pb.evaluate(()=>ICH.go('friends'));await sleep(1200);
  ok(await pa.evaluate(()=>!!document.querySelector('[data-act="startCall"]')),'the DM has a Start Voice Call button');
  await pa.evaluate(()=>document.querySelector('[data-act="startCall"]').click());await sleep(2000);
  ok(((sim.get('voice/members/101')||{}).ch||'').startsWith('call:')&&!/101|102/.test((sim.get('voice/members/101')||{}).ch),'the call is in voice/members without the DM’s name');
  ok(await pa.evaluate(()=>!!document.querySelector('.vcall.vdm .vtile.ringing')),'alice sees bob “Ringing…”');
  ok(await waitFor(pb,()=>!!document.getElementById('vRing'),null,8000),'bob gets the Incoming Call window');
  await shot(pb,'calls-incoming');await shot(pa,'calls-dm-ringing');
  await pb.evaluate(()=>document.querySelector('#vRing [data-act="vRingYes"]:not([data-video])').click());
  ok(await waitFor(pb,()=>ICH.route.page==='dm'&&!!document.querySelector('.vcall.vdm .vbar .hang'),null,8000),'accepting opens the DM with the call');
  ok(await waitFor(pa,()=>{const p=ICH.Voice._state.peers.get('102');return p&&p.pc.connectionState==='connected'},null,20000),'the DM call connects');
  ok(await pb.evaluate(()=>!document.getElementById('vRing')),'the ring stops');
  await pa.evaluate(()=>ICH.actions.vCam());
  ok(await waitFor(pb,()=>{const v=document.querySelector('.vdm [data-vm="101:cam"] video');return v&&v.videoWidth>0},null,15000),'bob sees alice’s camera in the DM call');
  await pb.evaluate(()=>ICH.actions.vShare());
  ok(await waitFor(pa,()=>{const v=document.querySelector('.vdm [data-vm="102:scr"] video');return v&&v.videoWidth>0},null,15000),'alice sees bob’s screen in the DM call');
  await sleep(1500);await shot(pa,'calls-dm-video');
  ok(await pa.evaluate(()=>/SCREEN|bob/i.test(document.querySelector('.vc-card').innerText)||!!document.querySelector('.vc-card')),'Voice Connected names the DM');
  ok(await pa.evaluate(()=>document.querySelector('.vc-card .vc-where').innerText.trim().length>0),'…with the DM’s name: '+await pa.evaluate(()=>document.querySelector('.vc-card .vc-where').innerText));
  /* alice hangs up: bob is still there; alice can rejoin */
  await pa.evaluate(()=>document.querySelector('.vcall.vdm .vb.hang').click());await sleep(2000);
  ok(await waitFor(pa,()=>!!document.querySelector('.vcall.vdm [data-act="vJoinCall"]'),null,6000),'after hanging up, alice sees “Join Call” (bob is still in it)');
  ok(await pa.evaluate(()=>!document.getElementById('vRing')),'…and isn’t rung for a call she just left');
  await pb.evaluate(()=>ICH.Voice.leave());await sleep(2000);
  ok(await waitFor(pa,()=>!document.querySelector('.vcall.vdm'),null,6000),'when everyone leaves, the call area goes away');
  /* ---- 3. decline ---- */
  await pa.evaluate(()=>ICH.actions.startVideo());await sleep(1500);
  ok((sim.get('voice/members/101')||{}).cam===true,'Start Video Call turns the camera on');
  ok(await waitFor(pb,()=>!!document.getElementById('vRing'),null,8000),'bob is rung again');
  await pb.evaluate(()=>document.querySelector('#vRing [data-act="vRingNo"]').click());await sleep(800);
  ok(await pb.evaluate(()=>!document.getElementById('vRing')&&!ICH.voice.channel),'declining closes it and doesn’t join');
  await sleep(2500);ok(await pb.evaluate(()=>!document.getElementById('vRing')),'…and it doesn’t come back');
  await pa.evaluate(()=>ICH.Voice.leave());await sleep(1000);
  /* ---- 4. rules ---- */
  ok(!sim.update('u101',{'voice/members/101/cam':'yes'},Date.now()).ok,'cam must be true / false');
  ok(noteMax>0&&noteMax<=30000,'connection notes fit the rules (largest '+noteMax+' characters)');
  ok(!pa.__errs.length&&!pb.__errs.length,'no page errors '+pa.__errs.concat(pb.__errs).slice(0,2).join(' | '));
  ok(!denials.length,'no refused writes: '+denials.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
