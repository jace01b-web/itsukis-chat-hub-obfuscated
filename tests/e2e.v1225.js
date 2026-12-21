/* tests/e2e.v1225.js - v1.22.5: View Votes on polls, stuck-out-of-voice fix, 99-person channels with click-to-watch video,
 *   the call grid (harness from e2e.voicemod.js). Every read and write goes through firebase/rules.json.
 * e2e.voicemod.js - v1.22.4 Server Mute / Server Deafen / Disconnect in ICH (mods and up) and in servers (Mute / Deafen / Move Members)
 *   (harness from e2e.shareaudio.js). Every read and write goes through firebase/rules.json.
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
function seed(){const users={3000:'suki',101:'alice',102:'bob',103:'carol',104:'dan',105:'erin',106:'finn',107:'gus',67:'outsider'};for(let i=0;i<110;i++)users[5000+i]='fake'+i;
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
  /* v1.22.4: a server, Voice Town (owner dan 104): alice 101 has VoiceMod (Mute, Deafen, Move Members), erin 105 has Hush (Mute only), bob 102 nothing */
  const SV=(id,roles,p)=>({at:T0-DAY,roles,p:Object.assign({view:true,send:true,voiceJoin:true,voiceSpeak:true},p||{})});
  s.servers=Object.assign(s.servers||{},{vs1:{name:'Voice Town',ownerId:104,createdAt:T0-DAY}});
  s.serverChannels=Object.assign(s.serverChannels||{},{vs1:{t1:{name:'general',key:'c_vs1t',type:'text',pos:0},v1:{name:'Lounge',key:'c_vs1',type:'voice',pos:1}}});
  s.channelServer=Object.assign(s.channelServer||{},{c_vs1t:'vs1',c_vs1:'vs1'});
  s.serverRoles=Object.assign(s.serverRoles||{},{vs1:{everyone:{name:'@everyone',pos:0,perms:{view:true,send:true,history:true,voiceJoin:true,voiceSpeak:true}},
    vm:{name:'VoiceMod',pos:2,color:'#3ba55d',perms:{voiceMute:true,voiceDeaf:true,voiceMove:true}},hush:{name:'Hush',pos:1,perms:{voiceMute:true}}}});
  s.serverMembers=Object.assign(s.serverMembers||{},{vs1:{104:SV(104,{}),101:SV(101,{vm:true},{voiceMute:true,voiceDeaf:true,voiceMove:true}),102:SV(102,{}),105:SV(105,{hush:true},{voiceMute:true})}});
  s.userServers=Object.assign(s.userServers||{},{104:{vs1:true},101:{vs1:true},102:{vs1:true},105:{vs1:true}});
  /* v1.22.5: a poll in #polls by dan: alice + erin picked Chips, bob Cookies */
  s.messages.polls=Object.assign(s.messages.polls||{},{'-Pq1':{senderId:104,at:T0-3600e3,text:'\u{1F4CA} Best snack?'}});
  s.polls=Object.assign(s.polls||{},{polls:{'-Pq1':{q:{text:'Best snack?',opts:['Chips','Cookies','Fruit'],multi:false,ends:T0+DAY,at:T0-3600e3},v:{101:'0',102:'1',105:'0'}}}});
  /* a voice row suki left behind three hours ago (laptop slept): it used to block every join */
  s.voice=Object.assign(s.voice||{},{members:{3000:{sid:'oldsession01',at:T0-3*3600e3,seen:T0-3*3600e3,muted:false,deaf:false,ch:'ich_voice',cam:false,share:false}}});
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


const WR=(uid,up)=>sim.update(uid,up,Date.now()).ok;
const fill=(n,ch,from)=>{const now=Date.now();sim.tree.voice=sim.tree.voice||{};sim.tree.voice.members=sim.tree.voice.members||{};for(let i=0;i<n;i++){const id=String((from||5000)+i);sim.tree.voice.members[id]={sid:'zz'+String(i).padStart(10,'0'),at:now,seen:now,muted:true,deaf:false,ch,cam:false,share:false}}changed(['voice/members'])};
const unfill=()=>{Object.keys((sim.tree.voice||{}).members||{}).forEach(k=>{if(+k>=5000)delete sim.tree.voice.members[k]});changed(['voice/members'])};
const rclick=(p,sel)=>p.evaluate(sel=>{const el=document.querySelector(sel);if(!el)return false;const r=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+20,clientY:r.top+10}));return true},sel);
const pick=(p,label)=>p.evaluate(l=>{const m=[...document.querySelectorAll('.menu .mi')].find(x=>x.querySelector('.mt').textContent.trim()===l);if(m)m.click();return !!m},label);
const conn=(p,id)=>waitFor(p,id=>{const q=ICH.Voice._state.peers.get(id);return q&&q.pc.connectionState==='connected'},id,20000);
const pvRows=p=>p.evaluate(()=>[...document.querySelectorAll('.pv-row b')].map(x=>x.textContent).join(','));
const pvOpt=(p,i)=>p.evaluate(i=>{const b=document.querySelectorAll('.pv-opt')[i];b&&b.click()},i);
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});console.log('v1.22.5 e2e');
  /* ================= View Votes ================= */
  const pc=await open(b,'carol',103);await watchToasts(pc);
  await pc.evaluate(()=>location.hash='#/server/ich/polls');
  ok(await waitFor(pc,()=>!!document.querySelector('.poll[data-poll="-Pq1"]'),null,10000),'the poll shows in #polls');
  ok(await pc.evaluate(()=>!!document.querySelector('.poll[data-poll="-Pq1"] [data-act="pollVotes"]')),'the poll has a View Votes link (carol didn’t make it or vote)');
  await rclick(pc,'.poll[data-poll="-Pq1"] .poll-q');await sleep(400);
  ok(await pick(pc,'View Votes'),'right-click the poll message: View Votes');
  ok(await waitFor(pc,()=>!!document.querySelector('.pv-modal .pv-opt'),null,4000),'the votes window opens');
  ok(await pc.evaluate(()=>[...document.querySelectorAll('.pv-n')].map(x=>x.textContent).join(',')==='2,1,0'),'counts per answer: 2, 1, 0');
  let r;await waitFor(pc,()=>!/Unknown/.test(document.querySelector('.pv-list').innerText),null,6000);r=await pvRows(pc);ok(r==='alice,erin','Chips: alice, erin ('+r+')');
  await pvOpt(pc,1);await waitFor(pc,()=>!/Unknown/.test(document.querySelector('.pv-list').innerText),null,6000);r=await pvRows(pc);ok(r==='bob','Cookies: bob ('+r+')');
  await pvOpt(pc,2);ok(await pc.evaluate(()=>/No votes/.test(document.querySelector('.pv-list').innerText)),'Fruit: no votes yet');
  ok(WR('u106',{'polls/polls/-Pq1/v/106':'2'}),'finn votes Fruit');changed(['polls/polls/-Pq1']);
  ok(await waitFor(pc,()=>[...document.querySelectorAll('.pv-row b')].map(x=>x.textContent).join(',')==='finn',null,8000),'a new vote shows up while it’s open');
  ok(await pc.evaluate(()=>/4 votes/.test(document.querySelector('.pv-sub').textContent)),'the total updates');
  await shot(pc,'v1225-votes');
  await pc.evaluate(()=>ICH.modal.closeAll());await pc.close();
  /* ================= stuck out of voice ================= */
  ok(!!sim.get('voice/members/3000'),'suki has an old voice row from 3 hours ago');
  ok(WR('u3000',{'voice/members/3000':{sid:'newsession99',at:Date.now(),seen:Date.now(),muted:false,deaf:false,ch:'ich_voice'}}),'rules: a NEW session can replace an old row (older pages get unstuck too)');
  ok(!WR('u3000',{'voice/members/3000/at':Date.now()-5000}),'rules: the same session still can’t change its start time');
  sim.tree.voice=sim.tree.voice||{};sim.tree.voice.members=sim.tree.voice.members||{};sim.tree.voice.members['3000']={sid:'oldsession01',at:Date.now()-3*3600e3,seen:Date.now()-3*3600e3,muted:false,deaf:false,ch:'ich_voice',cam:false,share:false};changed(['voice/members/3000']);
  const ps=await open(b,'suki',3000);await ps.context().grantPermissions(['microphone','camera']).catch(()=>{});await watchToasts(ps);
  await ps.evaluate(()=>{const R=ICH.Remote,log=window.__log=[];const u=R.update;R.update=function(o){Object.keys(o||{}).forEach(k=>{if(/^voice\/members\/3000$/.test(k))log.push(o[k]?'write':'clear')});return u.apply(this,arguments)};
    const od=R.FB.onDisconnect;R.FB.onDisconnect=function(ref){log.push('auto-leave');return od.apply(this,arguments)}});
  ok(await ps.evaluate(()=>ICH.Voice.join('ich_voice')),'suki (owner) joins voice despite the old row');
  const row=sim.get('voice/members/3000')||{};ok(row.sid&&row.sid!=='oldsession01'&&row.at>Date.now()-60e3,'her row is a fresh one');
  r=await ps.evaluate(()=>window.__log.join(' > '));ok(r==='clear > write > auto-leave','old row cleared, row written, THEN "remove when I disconnect" ('+r+')');
  /* a second tab */
  const ps2=await open(b,'suki',3000);await ps2.context().grantPermissions(['microphone','camera']).catch(()=>{});
  ok(await ps2.evaluate(()=>ICH.Voice.join('ich_voice')),'joining from a second tab works');
  ok(await waitFor(ps,()=>!ICH.voice.channel,null,8000),'the first tab leaves');
  ok(/another tab/.test(await toasts(ps)),'…and says why');
  await ps2.evaluate(()=>ICH.Voice.leave());await ps2.close();await ps.close();
  /* a clear reason when it's refused */
  const pa=await open(b,'alice',101),pb=await open(b,'bob',102);for(const p of [pa,pb]){await p.context().grantPermissions(['microphone','camera']).catch(()=>{});await watchToasts(p)}
  sim.tree.muted=sim.tree.muted||{};sim.tree.muted['101']=Date.now()+600e3;changed(['muted/101']);await sleep(800);
  ok(!(await pa.evaluate(()=>ICH.Voice.join('ich_voice'))),'timed out: the join is refused');
  ok(/timed out/.test(await toasts(pa))&&!/voice is turned off/.test(await toasts(pa)),'…and it says she’s timed out (not the old catch-all) ('+(await toasts(pa)).slice(-120)+')');
  delete sim.tree.muted['101'];changed(['muted/101']);await sleep(800);
  /* ================= big channels ================= */
  fill(14,'ich_voice');await sleep(500);
  await pa.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(1000);await pb.evaluate(()=>ICH.Voice.join('ich_voice'));
  ok(await conn(pa,'102'),'alice and bob connect with 14 others in the channel');
  ok(await pa.evaluate(()=>ICH.Voice._state.peers.size>=15),'connections to everyone get made (a few at a time) ('+await pa.evaluate(()=>ICH.Voice._state.peers.size)+')');
  ok(await pa.evaluate(()=>{const g=document.querySelector('.v-grid');return !!g&&g.classList.contains('many')}),'16 people: the fitted grid');
  ok(await pa.evaluate(()=>{const bar=document.querySelector('.vcall .vbar');if(!bar)return false;const r=bar.getBoundingClientRect();return r.bottom<=innerHeight+1&&r.height>0}),'the control bar stays on screen');
  await pa.evaluate(()=>ICH.actions.vCam());await sleep(2500);
  ok(await waitFor(pb,()=>!!document.querySelector('.vtile[data-k="101:u"] [data-act="vWatch"]'),null,10000),'bob sees alice’s camera as “Watch Camera”');
  const camTo=(p,id)=>p.evaluate(id=>{const q=ICH.Voice._state.peers.get(id);const t=q&&q.pc.getTransceivers().filter(t=>t.receiver.track.kind==='video')[0];return !!(t&&t.sender.track)},id);
  ok(!(await camTo(pa,'102')),'alice doesn’t send her camera to bob yet');
  await pb.evaluate(()=>document.querySelector('.vtile[data-k="101:u"] [data-act="vWatch"]').click());
  ok(await waitFor(pb,()=>{const v=document.querySelector('[data-vm="101:cam"] video');return v&&v.videoWidth>0},null,15000),'bob clicks Watch: alice’s camera plays');
  ok((sim.get('voice/members/102')||{}).w==='101:cam','bob’s row says what he watches');
  ok(await camTo(pa,'102'),'alice sends to bob now');
  ok(!(await camTo(pa,'5003')),'…and not to people who aren’t watching');
  await pb.evaluate(()=>document.querySelector('[data-act="vStopWatch"]').click());await sleep(1500);
  ok((sim.get('voice/members/102')||{}).w==='','Stop Watching clears it');ok(!(await camTo(pa,'102')),'…and alice stops sending');
  await shot(pb,'v1225-big');
  fill(60,'ich_voice');await sleep(1500);
  ok(await pa.evaluate(()=>document.querySelector('.v-grid').classList.contains('scroll')),'60+ people: the grid scrolls');
  ok(await pa.evaluate(()=>{const g=document.querySelector('.v-grid');return g.scrollHeight>g.clientHeight&&g.getBoundingClientRect().top>=0}),'…from the top (nothing cut off)');
  ok(await pa.evaluate(()=>{const r=document.querySelector('.vcall .vbar').getBoundingClientRect();return r.bottom<=innerHeight+1}),'the control bar is still on screen');
  for(const p of [pa,pb])await p.evaluate(()=>ICH.Voice.leave());await sleep(800);unfill();
  /* ================= 99 ================= */
  fill(98,'ich_voice');await sleep(800);
  ok(await pa.evaluate(()=>ICH.Voice.join('ich_voice')),'98 in the channel: alice can still join (99th)');
  await pa.evaluate(()=>ICH.Voice.leave());await sleep(500);fill(99,'ich_voice');await sleep(800);
  ok(!(await pa.evaluate(()=>ICH.Voice.join('ich_voice')))&&/full \(99 people\)/.test(await toasts(pa)),'99 in it: “This voice channel is full (99 people)”');
  unfill();
  const errs=[pa,pb].flatMap(p=>p.__errs);ok(!errs.length,'no page errors '+errs.slice(0,2).join(' | '));
  const bad=denials.filter(d=>!/muted|voice\/members\/101|vsig\/5[0-9]{3}\/|xmas\//.test(d));/* notes to fake people the test just removed; the Christmas event refusing alice while the test has her timed out */ok(!bad.length,'no unexpected refused writes: '+bad.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
