/* tests/e2e.hdshare.js - v1.22.3 stream quality: 720p/30 for everyone, 1080p / Source / 60 FPS for Nitro (harness from e2e.shareaudio.js)
 * e2e.shareaudio.js - v1.22.2 screen share with sound (harness from e2e.calls.js)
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
  await p.addInitScript({content:'navigator.mediaDevices&&(navigator.mediaDevices.getDisplayMedia=async(o)=>{window.__gdm=JSON.parse(JSON.stringify(o||{}));const c=document.createElement("canvas");c.width=640;c.height=360;const x=c.getContext("2d");let n=0;setInterval(()=>{x.fillStyle="hsl("+(n++*7%360)+",70%,50%)";x.fillRect(0,0,640,360);x.fillStyle="#fff";x.font="40px sans-serif";x.fillText("SCREEN "+n,40,180)},66);const s=c.captureStream(15);if(window.__shareSound!==false){const a=new AudioContext(),o=a.createOscillator(),d=a.createMediaStreamDestination();o.frequency.value=440;o.connect(d);o.start();s.addTrack(d.stream.getAudioTracks()[0])}return s});'});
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

const sendInfo=p=>p.evaluate(()=>{const out=[];ICH.Voice._state.peers.forEach(q=>{const tx=q.pc.getTransceivers().filter(t=>t.receiver.track.kind==='video')[1];if(tx){const e=(tx.sender.getParameters().encodings||[])[0]||{};out.push({bps:e.maxBitrate,fps:e.maxFramerate,track:!!tx.sender.track})}});return out});
const pick=async(p,label)=>{await waitFor(p,()=>{const b=document.querySelector('[data-act="vShareMenu"]');if(b)b.click();return !!b},null,5000);await sleep(300);
  await p.evaluate(l=>{const m=[...document.querySelectorAll('.menu .mi')].find(x=>x.querySelector('.mt').textContent.trim()===l);m&&m.click()},label);await sleep(700)};
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});console.log('Stream quality e2e');
  const pa=await open(b,'alice',101),pe=await open(b,'erin',105),pb=await open(b,'bob',102),pg=await open(b,'gus',107);
  for(const p of [pa,pe,pb,pg])await p.context().grantPermissions(['microphone','camera']).catch(()=>{});
  ok(await pa.evaluate(()=>!ICH.Entitlements.has(ICH.Store.meId(),'hdStreaming')),'alice (no plan) has no HD');
  ok(await pb.evaluate(()=>!ICH.Entitlements.has(ICH.Store.meId(),'hdStreaming')),'bob (Nitro Basic) has no HD');
  ok(await pe.evaluate(()=>ICH.Entitlements.has(ICH.Store.meId(),'hdStreaming')),'erin (Nitro) has HD');
  ok(await pg.evaluate(()=>ICH.Entitlements.has(ICH.Store.meId(),'hdStreaming')),'gus (Nitro trial) has HD');
  ok(await pa.evaluate(()=>ICH.Entitlements.PERKS.hdStreaming.live===true),'the Nitro plan lists HD screen share as live');
  await pa.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(1200);await pe.evaluate(()=>ICH.Voice.join('ich_voice'));
  ok(await waitFor(pa,()=>{const p=ICH.Voice._state.peers.get('105');return p&&p.pc.connectionState==='connected'},null,20000),'alice and erin connect');
  /* ---- free ---- */
  let q=await pa.evaluate(()=>ICH.Voice.shareQ());ok(q.r==='720'&&q.f===30,'free default: 720p 30 FPS');
  await pick(pa,'1080p');
  ok(await pa.evaluate(()=>/Nitro/.test((document.querySelector('.modal')||{}).innerText||'')),'free: picking 1080p offers Nitro');
  ok(await pa.evaluate(()=>ICH.Voice.shareQ().r==='720'),'…and stays at 720p');
  await pa.evaluate(()=>ICH.modal.closeAll());await sleep(300);
  await pick(pa,'60 FPS');ok(await pa.evaluate(()=>ICH.Voice.shareQ().f===30),'free: 60 FPS stays locked');await pa.evaluate(()=>ICH.modal.closeAll());
  await pa.evaluate(()=>ICH.Store.setPref('voice.shareRes','source'));ok(await pa.evaluate(()=>ICH.Voice.shareQ().r==='720'),'a saved Source pick is brought down to 720p without Nitro');
  await pick(pa,'15 FPS');ok(await pa.evaluate(()=>ICH.Voice.shareQ().f===15),'free can pick 15 FPS');await pick(pa,'30 FPS');
  await pa.evaluate(()=>ICH.actions.vShare());await sleep(2500);
  let g=await pa.evaluate(()=>window.__gdm.video);ok(g&&g.width.max===1280&&g.height.max===720&&g.frameRate.max===30,'free share asks the browser for 720p 30 FPS');
  let si=(await sendInfo(pa))[0]||{};ok(si.track&&si.bps===2.5e6&&si.fps===30,'free sender capped at 2.5 Mbps / 30 FPS ('+JSON.stringify(si)+')');
  ok(await pa.evaluate(()=>/LIVE 720P/.test(document.querySelector('.vtile[data-k="101:scr"] .vt-live').innerText)),'own tile says LIVE 720P');
  await pa.evaluate(()=>ICH.actions.vShare());await sleep(800);
  /* ---- Nitro ---- */
  q=await pe.evaluate(()=>ICH.Voice.shareQ());ok(q.r==='1080'&&q.f===60,'Nitro default: 1080p 60 FPS');
  await pe.evaluate(()=>ICH.actions.vShare());await sleep(2500);
  g=await pe.evaluate(()=>window.__gdm.video);ok(g&&g.width.max===1920&&g.frameRate.max===60,'Nitro share asks for 1080p 60 FPS');
  si=(await sendInfo(pe))[0]||{};ok(si.bps===Math.round(4.5e6*1.5)&&si.fps===60,'Nitro sender: 6.75 Mbps / 60 FPS ('+JSON.stringify(si)+')');
  ok(await pe.evaluate(()=>{const t=ICH.Voice._state.scr.getVideoTracks()[0];return t.contentHint==='motion'}),'60 FPS streams are tuned for motion');
  ok(await waitFor(pa,()=>{const v=document.querySelector('[data-vm="105:scr"] video');return v&&v.videoWidth>0},null,15000),'alice sees erin’s HD stream');
  await pick(pe,'Source');await sleep(500);
  si=(await sendInfo(pe))[0]||{};ok(si.bps===Math.round(7e6*1.5),'switching to Source while live raises the bitrate ('+si.bps+')');
  ok(await pe.evaluate(()=>{const c=ICH.Voice._state.scr.getVideoTracks()[0].getConstraints();return c.width&&c.width.max===2560}),'…and applies the new size to the stream');
  await pick(pe,'30 FPS');si=(await sendInfo(pe))[0]||{};ok(si.fps===30&&si.bps===7e6,'switching to 30 FPS while live ('+JSON.stringify(si)+')');
  ok(await pe.evaluate(()=>ICH.Voice._state.scr.getVideoTracks()[0].contentHint==='detail'),'30 FPS keeps text sharp (detail)');
  ok(await pe.evaluate(()=>/LIVE SOURCE/.test(document.querySelector('.vtile[data-k="105:scr"] .vt-live').innerText)),'own tile says LIVE SOURCE');
  ok((sim.get('ich2/prefs/105/voice~2e~shareRes')||{}).value==='source','the pick is saved to the account (rules allow it)');
  await pe.evaluate(()=>ICH.actions.vShare());await sleep(800);
  /* ---- trial ---- */
  await pg.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(3000);
  q=await pg.evaluate(()=>ICH.Voice.shareQ());ok(q.hd&&q.r==='1080'&&q.f===60,'Nitro trial streams in HD too');
  await pa.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(1500);await pa.evaluate(()=>ICH.actions.vShare());await sleep(1500);await waitFor(pa,()=>{const b=document.querySelector('[data-act="vShareMenu"]');if(b)b.click();return !!b},null,5000);await sleep(400);await shot(pa,'hdshare-menu');await pa.evaluate(()=>ICH.menu&&ICH.menu.close&&ICH.menu.close());await pa.evaluate(()=>ICH.actions.vShare());
  for(const p of [pa,pe,pb,pg])await p.evaluate(()=>ICH.Voice.leave()).catch(()=>{});await sleep(800);
  const errs=[pa,pe,pb,pg].flatMap(p=>p.__errs);ok(!errs.length,'no page errors '+errs.slice(0,2).join(' | '));
  ok(!denials.length,'no refused writes: '+denials.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
