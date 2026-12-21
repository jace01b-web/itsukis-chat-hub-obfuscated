/* tests/e2e.voicemod.js - v1.22.4 Server Mute / Server Deafen / Disconnect in ICH (mods and up) and in servers (Mute / Deafen / Move Members)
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
  /* v1.22.4: a server, Voice Town (owner dan 104): alice 101 has VoiceMod (Mute, Deafen, Move Members), erin 105 has Hush (Mute only), bob 102 nothing */
  const SV=(id,roles,p)=>({at:T0-DAY,roles,p:Object.assign({view:true,send:true,voiceJoin:true,voiceSpeak:true},p||{})});
  s.servers=Object.assign(s.servers||{},{vs1:{name:'Voice Town',ownerId:104,createdAt:T0-DAY}});
  s.serverChannels=Object.assign(s.serverChannels||{},{vs1:{t1:{name:'general',key:'c_vs1t',type:'text',pos:0},v1:{name:'Lounge',key:'c_vs1',type:'voice',pos:1}}});
  s.channelServer=Object.assign(s.channelServer||{},{c_vs1t:'vs1',c_vs1:'vs1'});
  s.serverRoles=Object.assign(s.serverRoles||{},{vs1:{everyone:{name:'@everyone',pos:0,perms:{view:true,send:true,history:true,voiceJoin:true,voiceSpeak:true}},
    vm:{name:'VoiceMod',pos:2,color:'#3ba55d',perms:{voiceMute:true,voiceDeaf:true,voiceMove:true}},hush:{name:'Hush',pos:1,perms:{voiceMute:true}}}});
  s.serverMembers=Object.assign(s.serverMembers||{},{vs1:{104:SV(104,{}),101:SV(101,{vm:true},{voiceMute:true,voiceDeaf:true,voiceMove:true}),102:SV(102,{}),105:SV(105,{hush:true},{voiceMute:true})}});
  s.userServers=Object.assign(s.userServers||{},{104:{vs1:true},101:{vs1:true},102:{vs1:true},105:{vs1:true}});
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
const menuLabels=p=>p.evaluate(()=>[...document.querySelectorAll('.menu .mi .mt')].map(x=>x.textContent.trim()));
const rclick=(p,sel)=>p.evaluate(sel=>{const el=document.querySelector(sel);if(!el)return false;const r=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+5,clientY:r.top+5}));return true},sel);
const closeMenu=p=>p.keyboard.press('Escape');
const pick=(p,label)=>p.evaluate(l=>{const m=[...document.querySelectorAll('.menu .mi')].find(x=>x.querySelector('.mt').textContent.trim()===l);if(m)m.click();return !!m},label);
const conn=(p,id)=>waitFor(p,id=>{const q=ICH.Voice._state.peers.get(id);return q&&q.pc.connectionState==='connected'},id,20000);
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});console.log('Voice moderation e2e');
  const pa=await open(b,'alice',101),pb=await open(b,'bob',102),pf=await open(b,'finn',106);
  for(const p of [pa,pb,pf]){await p.context().grantPermissions(['microphone','camera']).catch(()=>{});await watchToasts(p)}
  /* ================= ICH: finn is a mod ================= */
  for(const p of [pa,pb,pf]){await p.evaluate(()=>ICH.Voice.join('ich_voice'));await sleep(900)}
  ok(await conn(pb,'101')&&await conn(pf,'101'),'alice, bob and finn are in ICH General Voice');
  ok(await waitFor(pf,()=>!!document.querySelector('.vmem[data-vu="101"][data-ctx]'),null,8000),'the voice list rows can be right-clicked');
  await rclick(pf,'.vmem[data-vu="101"]');await sleep(400);let L=await menuLabels(pf);
  ok(L.includes('Server Mute')&&L.includes('Server Deafen')&&L.includes('Disconnect'),'mod: right-click someone in voice shows Server Mute / Server Deafen / Disconnect ('+L.slice(-6).join(', ')+')');
  await rclick(pb,'.vmem[data-vu="101"]');await sleep(400);L=await menuLabels(pb);await closeMenu(pb);
  ok(!L.includes('Server Mute')&&!L.includes('Disconnect'),'a regular member doesn’t get them');
  ok(!(await pf.evaluate(()=>ICH.Voice.canMod('ich','103','mute'))),'a mod can’t act on an owner (page)');
  ok(!WR('u106',{'voice/smod/ich/103':{m:true,d:false,by:106}}),'…the rules refuse it too');
  ok(!WR('u102',{'voice/smod/ich/101':{m:true,d:false,by:102}}),'the rules refuse a regular member');
  ok(!WR('u106',{'voice/smod/ich/101':{m:true,d:false,by:3000}}),'the rules refuse a wrong “by”');
  /* server mute */
  ok(await pick(pf,'Server Mute'),'finn picks Server Mute');
  ok(await waitFor(pa,()=>ICH.voice.mute===true,null,8000),'alice is muted');
  ok((sim.get('voice/smod/ich/101')||{}).m===true,'saved in voice/smod');
  await sleep(800);ok((sim.get('voice/members/101')||{}).muted===true,'her voice row says muted');
  ok(/server muted/.test(await toasts(pa)),'alice is told');
  await pa.evaluate(()=>ICH.actions.toggleMute());await sleep(300);
  ok(await pa.evaluate(()=>ICH.voice.mute===true),'alice can’t unmute herself');
  ok(!WR('u101',{'voice/members/101/muted':false}),'the rules refuse her row saying unmuted');
  ok(await waitFor(pb,()=>{const q=ICH.Voice._state.peers.get('101');return q&&q.audio&&q.audio.muted},null,6000),'bob’s page silences her too');
  ok(await waitFor(pb,()=>!!document.querySelector('.vmem[data-vu="101"] i.srv'),null,6000),'the voice list shows her as server muted');
  await rclick(pf,'.vmem[data-vu="101"]');await sleep(300);
  ok(await pf.evaluate(()=>{const m=[...document.querySelectorAll('.menu .mi')].find(x=>x.querySelector('.mt').textContent.trim()==='Server Mute');return !!(m&&m.querySelector('.mc.on'))}),'the menu shows Server Mute ticked');
  await pick(pf,'Server Mute');
  ok(await waitFor(pa,()=>ICH.voice.mute===false,null,8000),'unmuting brings alice back to how she was (unmuted)');
  ok(await waitFor(pb,()=>{const q=ICH.Voice._state.peers.get('101');return q&&q.audio&&!q.audio.muted},null,6000),'bob hears her again');
  ok(sim.get('voice/smod/ich/101')==null,'in ICH the entry is removed');
  /* server deafen */
  await pf.evaluate(()=>ICH.Voice.serverDeafen('ich','101',true));
  ok(await waitFor(pa,()=>ICH.voice.deaf===true&&ICH.voice.mute===true,null,8000),'server deafen: alice is deafened and muted');
  ok(await pa.evaluate(()=>[...ICH.Voice._state.peers.values()].every(q=>!q.audio||q.audio.muted)),'…and hears no one');
  await pa.evaluate(()=>ICH.actions.toggleDeaf());await sleep(300);ok(await pa.evaluate(()=>ICH.voice.deaf===true),'she can’t undeafen herself');
  ok(!WR('u101',{'voice/members/101/deaf':false}),'the rules refuse her row saying undeafened');
  await pf.evaluate(()=>ICH.Voice.serverDeafen('ich','101',false));
  ok(await waitFor(pa,()=>ICH.voice.deaf===false&&ICH.voice.mute===false,null,8000),'undeafen puts her back');
  /* disconnect */
  await rclick(pf,'.vmem[data-vu="102"]');await sleep(300);await pick(pf,'Disconnect');
  ok(await waitFor(pb,()=>!ICH.voice.channel,null,8000),'Disconnect: bob leaves the channel');
  ok(/disconnected from voice by a moderator/.test(await toasts(pb)),'bob is told');
  ok(!sim.get('voice/members/102'),'his voice row is gone');
  ok(!WR('u102',{'voice/members/101':null}),'a regular member can’t disconnect anyone');
  /* a dropped connection is not a disconnect */
  await pb.evaluate(()=>ICH.Voice.join('ich_voice'));ok(await conn(pb,'101'),'bob joins again');await sleep(1500);
  await pb.evaluate(()=>{const s=ICH.Voice._state;s.lostAt=Date.now()-2000;s.upAt=Date.now()});
  WR('u3000',{'voice/members/102':null});changed(['voice/members/102']);
  await sleep(800);ok(await pb.evaluate(()=>!!ICH.voice.channel),'after a connection drop bob stays in');
  await sleep(2500);ok(!!sim.get('voice/members/102')&&await pb.evaluate(()=>!!ICH.voice.channel),'…and his row is put back');
  for(const p of [pa,pb,pf])await p.evaluate(()=>ICH.Voice.leave());await sleep(1200);
  /* ================= a server: Voice Town ================= */
  const pd=await open(b,'dan',104);await pd.context().grantPermissions(['microphone','camera']).catch(()=>{});await watchToasts(pd);
  for(const p of [pa,pb,pd]){await waitFor(p,()=>!!ICH.Store.channel('c_vs1'),null,10000);await p.evaluate(()=>ICH.Voice.join('c_vs1'));await sleep(900)}
  ok(await conn(pa,'102')&&await conn(pa,'104'),'alice, bob and dan (owner) are in Lounge');
  ok(await pa.evaluate(()=>ICH.Store.can('vs1','101','muteMembers')&&ICH.Store.can('vs1','101','moveMembers')),'VoiceMod gives alice Mute / Deafen / Move Members');
  ok(await pa.evaluate(()=>ICH.Voice.modItems('vs1','102').some(i=>i.label==='Disconnect')),'alice gets the options on bob');
  ok(await pa.evaluate(()=>!ICH.Voice.modItems('vs1','104').length),'…not on the owner');
  ok(!WR('u101',{'voice/smod/vs1/104':{m:true,d:false,by:101}}),'the rules refuse muting the owner');
  ok(await waitFor(pa,()=>!!document.querySelector('.vtile[data-ctx="member:vs1:102"]'),null,6000),'call tiles can be right-clicked');
  await rclick(pa,'.vtile[data-ctx="member:vs1:102"]');await sleep(400);L=await menuLabels(pa);
  ok(L.includes('Server Mute')&&L.includes('Disconnect'),'right-click a tile: the member menu with Server Mute ('+L.slice(0,12).join(', ')+')');
  await pick(pa,'Server Mute');
  ok(await waitFor(pb,()=>ICH.voice.mute===true,null,8000),'bob is server muted in Voice Town');
  ok(!WR('u102',{'voice/members/102/muted':false}),'the rules refuse him unmuting');
  ok(!WR('u102',{'voice/smod/vs1/102':{m:false,d:false,by:102}}),'he can’t lift it himself');
  ok(!WR('u105',{'voice/smod/vs1/102':{m:true,d:true,by:105}}),'Hush (Mute only) can’t deafen');
  ok(WR('u105',{'voice/smod/vs1/101':{m:true,d:false,by:105}})&&WR('u105',{'voice/smod/vs1/101':{m:false,d:false,by:105}}),'…but can mute and unmute');
  ok(!WR('u105',{'voice/smod/vs1/101':null}),'the entry can’t be deleted outside ICH (flags go false)');
  await pa.evaluate(()=>ICH.Voice.serverMute('vs1','102',false));
  ok(await waitFor(pb,()=>ICH.voice.mute===false,null,8000),'lifting it unmutes bob');
  ok((sim.get('voice/smod/vs1/102')||{}).m===false,'(the entry stays with m false)');
  await pa.evaluate(()=>ICH.Voice.serverDeafen('vs1','102',true));ok(await waitFor(pb,()=>ICH.voice.deaf===true,null,8000),'Server Deafen in a server');
  await pa.evaluate(()=>ICH.Voice.serverDeafen('vs1','102',false));ok(await waitFor(pb,()=>ICH.voice.deaf===false,null,8000),'…and lifted');
  await pa.evaluate(()=>ICH.Voice.disconnect('vs1','102'));
  ok(await waitFor(pb,()=>!ICH.voice.channel,null,8000),'Move Members: alice disconnects bob');
  ok(!WR('u102',{'voice/members/101':null}),'bob can’t disconnect alice');
  ok(await pd.evaluate(()=>ICH.Voice.canMod('vs1','101','move')),'the owner can act on anyone');
  await pd.evaluate(()=>ICH.Voice.disconnect('vs1','101'));ok(await waitFor(pa,()=>!ICH.voice.channel,null,8000),'the owner disconnects alice');
  /* a server mute only counts in that server */
  WR('u101',{'voice/smod/vs1/102':{m:true,d:false,by:101}});
  ok(!WR('u102',{'voice/members/102':{sid:'abcdefghijk',at:Date.now(),seen:Date.now(),muted:false,deaf:false,ch:'c_vs1'}}),'muted in Voice Town: can’t join Lounge unmuted');
  ok(WR('u102',{'voice/members/102':{sid:'abcdefghijk',at:Date.now(),seen:Date.now(),muted:false,deaf:false,ch:'ich_voice'}}),'…but can join ICH voice unmuted');
  WR('u102',{'voice/members/102':null});
  await pd.evaluate(()=>ICH.Voice.leave());await sleep(800);
  const errs=[pa,pb,pf,pd].flatMap(p=>p.__errs);ok(!errs.length,'no page errors '+errs.slice(0,2).join(' | '));
  ok(!denials.length,'no refused writes from the pages: '+denials.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
