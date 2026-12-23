/* tests/e2e.v1232.js - v1.23.2: the bug reports of Dec 22 (streak chip, server tag, DMs while timed out, unsuspending, the claim
 *   quest, the report console, drag and drop, alt+tab, echo from screen sharing). Harness from e2e.v1225.js: every read and
 *   write goes through firebase/rules.json.   NODE_PATH=$(npm root -g) node tests/e2e.v1232.js */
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
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});console.log('v1.23.2 e2e');
  const now=Date.now();
  const today=(()=>{const d=new Date();return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)})();
  const T=new Proxy({},{get:(_,k)=>sim.tree[k],set:(_,k,v)=>{sim.tree[k]=v;return true},deleteProperty:(_,k)=>delete sim.tree[k]}),NAME='༺═──⟆:∵𝕾𝖍𝖔𝖗𝖙𝕶𝖎𝖉∵:⟅──═༻';
  T.ich2.users={101:{streak:'5,'+today,stag:'dt1',stagT:'COOL',stagC:'#5865f2'},102:{streak:'5,'+today,bio:'hi',customStatus:'H̬̤̯a̗̤p̟̤p̗y H̠̤o̤l̤i̤d̤a̤y̤s'}};
  
  T.ich2.inventory={101:{np_aurora:{at:1,type:'np'}}};
  /* a server listed in Discover, with a tag: alice is in it, bob isn't */
  T.servers.dt1={name:'Cool Place',ownerId:104,createdAt:now-DAY,tag:'COOL',tagC:'#5865f2'};T.serverDiscovery={dt1:{name:'Cool Place',at:now-DAY,members:3}};
  T.serverMembers.dt1={104:{at:1},101:{at:1}};T.userServers[101].dt1=true;T.channelServer.dtc='dt1';T.serverChannels.dt1={a:{name:'general',key:'dtc',type:'text',pos:0}};
  T.serverRoles.dt1={everyone:{name:'@everyone',pos:0,perms:{view:true,send:true}}};
  T.roomMembers=Object.assign(T.roomMembers||{},{gdm_x1:{101:true,102:true}});T.rooms=Object.assign(T.rooms||{},{gdm_x1:{name:'pals',ownerId:101}});T.userRooms={101:{gdm_x1:true},102:{gdm_x1:true}};
  /* a reported message with pictures around it */
  T.messages.chill={};for(let i=0;i<16;i++)T.messages.chill['-R'+String(i).padStart(2,'0')]={senderId:i%2?102:104,at:now-9e5+i*1e4,text:'line '+i+' lorem ipsum '.repeat(12)};
  T.messages.chill['-R08'].images={0:'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/APn+v//Z',1:'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/APn+v//Z'};
  T.reports={'101_m_-R08':{k:'m',by:101,at:now-5e4,r:'Spam or scam: x',t:'-R08',c:'chill',g:'ich',a:'104',x:'line 8'},'102_m_-R03':{k:'m',by:102,at:now-6e4,r:'Spam or scam',t:'-R03',c:'chill',g:'ich',a:'102',x:'line 3'}};
  const ps=await open(b,'suki',3000),pc=await open(b,'carol',103),pb=await open(b,'bob',102);
  const pa=await open(b,'alice',101);
  for(const p of [ps,pc,pb,pa])await watchToasts(p);
  const ev=(p,f,a)=>p.evaluate(f,a);

  console.log(' profile streak chip');
  await ev(pb,n=>ICH.Store.updateMe({display:n,pronouns:'he/him',customStatus:'Happy Holidays'}),NAME);await sleep(1500);
  await go(pa,'#/friends/all');await ev(pa,()=>{const h=document.createElement('div');h.id='tst';h.style.cssText='position:fixed;left:20px;top:20px;width:300px;z-index:9999;background:#222';h.innerHTML='<div class="profilepop">'+ICH.Profile.card(ICH.Store.user('102'),{})+'</div>';document.body.appendChild(h)});await sleep(700);
  const g=await ev(pa,()=>{const c=document.querySelector('#tst .streak-chip'),r=c.getBoundingClientRect(),card=document.querySelector('#tst .pcard').getBoundingClientRect(),im=c.querySelector('img');return {h:r.height,sh:c.scrollHeight,w:r.width,sw:c.scrollWidth,right:r.right<=card.right,img:im?im.getBoundingClientRect().width:0}});
  ok(g.h<=22&&g.sh<=22&&g.sw<=g.w+1&&g.right,'long fancy name: the flame and number stay on one line inside the card '+JSON.stringify(g));
  await shot(pa,'v1232-streak');await ev(pa,()=>document.getElementById('tst').remove());

  console.log(' server tag');
  ok(await ev(pb,()=>/COOL/.test(ICH.ui.tag(ICH.Store.user('101')))),'someone outside a Discover server sees the tag of a person wearing it');
  await sleep(9000);ok((sim.get('ich2/users/101')||{}).stag==='dt1','alice still wears it after the check that runs every 8 s');
  await ev(pa,()=>{window.__sv=ICH.Store.server;ICH.Store.server=function(id){return id==='dt1'?{id:'dt1',name:'Cool Place',community:true,discoverOnly:true}:window.__sv.call(this,id)}});
  await sleep(9000);ok((sim.get('ich2/users/101')||{}).stag==='dt1','…also while only the Discover listing has loaded (this used to take it off)');
  await ev(pa,()=>{ICH.Store.server=window.__sv});
  await ev(pa,()=>ICH.Store.updateMe({nameplate:'aurora'}));await sleep(700);ok((sim.get('ich2/users/101')||{}).nameplate==='aurora','equipping a nameplate saves');

  console.log(' timed out: DMs, group chats and Winterfest');
  T.xmas.u['101']=Object.assign({},T.xmas.u['101']);T.muted={101:Date.now()+3600e3};changed(['muted/101']);await sleep(900);
  await ev(pa,()=>ICH.Store.sendMessage('dm_101_102',{text:'dm while timed out'}));await sleep(3500);
  ok(Object.values(sim.get('messages/dm_101_102')||{}).some(m=>m.text==='dm while timed out'),'a DM goes through');
  await ev(pa,()=>ICH.Store.sendMessage('gdm_x1',{text:'gdm while timed out'}));await sleep(3500);
  ok(Object.values(sim.get('messages/gdm_x1')||{}).some(m=>m.text==='gdm while timed out'),'a group chat message goes through');
  ok(!WR('u101',{'lastSend/101':{'.sv':'timestamp'},'messages/chill/-Q1':{senderId:101,at:{'.sv':'timestamp'},text:'nope'}}),'ICH chat is still refused');
  const h=await ev(pa,()=>ICH.XmasFB.call?ICH.XmasFB.call('hourly',{}):null).catch(e=>String(e));await sleep(500);
  ok((sim.get('xmas/u/101')||{}).hn>=1||h&&h.ok,'the hourly gift can be claimed '+JSON.stringify(h&&{ok:h.ok,reason:h.reason}));
  T.muted=null;delete T.muted;changed(['muted/101']);

  console.log(' suspended and back');
  await ev(pc,()=>ICH.Store.suspendAccount('101',{reason:'x',ms:0}));
  ok(await waitFor(pa,()=>/Account suspended/.test(document.body.innerText),null,26000),'she sees the suspended screen');
  await ev(pc,()=>ICH.Store.unsuspendAccount('101'));
  const nav=await pa.waitForEvent('load',{timeout:22000}).then(()=>true,()=>false);ok(nav,'unsuspended: the screen goes away by itself');
  await pa.waitForSelector('#auUser');await pa.fill('#auUser','alice');await pa.fill('#auPass','pw123456');await pa.click('button[type=submit]');/* the fake sign-in isn't remembered; the real one is */
  await pa.waitForFunction(()=>window.ICH&&ICH.ready,null,{timeout:25000});await sleep(4500);await watchToasts(pa);
  await go(pa,'#/server/ich/chill');await sleep(1500);
  ok(await ev(pa,()=>!!document.getElementById('composer')&&!ICH.chatLock()),'she can chat in ICH again (it stayed locked before)');
  const kept=await ev(pa,()=>({o:ICH.Store.orbs(),i:ICH.Store.inventory().length,f:ICH.Store.friendIds().length,np:ICH.Store.me().nameplate,sf:(ICH.XmasFB.raw||{}).sf}));ok(kept.o>=1000&&kept.i>=1&&kept.f===3&&kept.np==='aurora'&&kept.sf>=50,'Orbs, items, friends, nameplate and Snowflakes are all there '+JSON.stringify(kept));

  console.log(' log out and back in without a reload');
  await ev(pa,()=>ICH.Auth.logout());await pa.waitForSelector('#auUser');await sleep(500);await pa.fill('#auUser','alice');await pa.fill('#auPass','pw123456');await pa.click('button[type=submit]');
  await pa.waitForFunction(()=>ICH.ready,null,{timeout:25000});await sleep(4500);
  T.voice=T.voice||{};T.voice.members=Object.assign(T.voice.members||{},{5001:{sid:'zzzzzzzzzz1',at:Date.now(),seen:Date.now(),muted:false,deaf:false,ch:'ich_voice'}});changed(['voice/members']);
  T.xmas.u['101'].sf=777;changed(['xmas/u/101']);await sleep(900);
  ok(await ev(pa,()=>!!ICH.Voice._state.members['5001']),'who’s in voice is live again');
  ok(await ev(pa,()=>ICH.XmasFB.raw&&ICH.XmasFB.raw.sf===777),'Winterfest progress is live again');

  console.log(' finished Pass: the claim quest');
  const r=await ev(pa,()=>{const F=ICH.XmasFB,t=F.table(),day=ICH.XMAS.dayKey(Date.now()),wk=ICH.XMAS.weekKey(Date.now()),raw=F.raw;F.gold=true;
    const keys=Object.keys(t).filter(k=>/^[fg]\d+$/.test(k));const mk=cls=>Object.assign(JSON.parse(JSON.stringify(raw)),{sf:20000,sp:0,cls,x:{q:{d:day,ids:['claim1','gif','poll','reply'],done:{}},c:{d:day},wq:{w:wk,done:{},claims:0}}});
    F.raw=mk(','+keys.join(',')+',');const a=F.rich().q.ids,w=F.weekly().map(q=>q.id);
    F.raw=mk(',');const c=F.rich().q.ids,w2=F.weekly().map(q=>q.id);
    F.raw=Object.assign(mk(','+keys.filter(k=>!(t[k].o&&t[k].need>2000)).join(',')+','),{sp:19000});const e=F.rich().q.ids;F.raw=raw;F.gold=false;return {a,w,c,w2,e}});
  ok(!r.a.includes('claim1')&&new Set(r.a).size===4,'everything claimed: another quest instead ('+r.a.join()+')');
  ok(!r.w.includes('claims6')&&r.w.length===3,'the weekly “Claim 6” too ('+r.w.join()+')');
  ok(r.c.includes('claim1')&&r.w2.includes('claims6')===X.weeklyFor(X.weekKey(Date.now())).some(q=>q.id==='claims6'),'someone with rewards to claim keeps it');
  ok(!r.e.includes('claim1'),'only far-off Orb tiers left (bought levels): swapped as well');

  console.log(' report console');
  await go(ps,'#/modview');await ps.waitForSelector('.mv-row',{timeout:9000});await ev(ps,()=>document.querySelector('.mv-row[data-id="m:-R08"]').click());
  ok(await waitFor(ps,()=>!!document.querySelector('.mv-chat .mv-msg.hl .mv-img'),null,9000),'the reported message shows with its pictures');await sleep(800);
  ok(await ev(ps,()=>{const h=document.querySelector('.mv-msg.hl').getBoundingClientRect(),c=document.querySelector('.mv-chat').getBoundingClientRect();return h.bottom>c.top&&h.top<c.bottom}),'…scrolled into view');
  await ev(ps,()=>{const c=document.querySelector('.mv-chat');c.scrollTop=c.scrollHeight;window.__c=c;window.__im=document.querySelector('.mv-chat img[src^="data:image/jpeg"]');window.__top=c.scrollTop;document.getElementById('mvQ').focus();document.getElementById('mvQ').value='line';document.getElementById('mvQ').dispatchEvent(new Event('input',{bubbles:true}))});
  for(let i=0;i<4;i++){T.sec.pres=Object.assign(T.sec.pres||{},{[104+i%3]:{a1:Date.now()}});T.ich2.users[104+i%3]={bio:'v'+i};changed(['sec/pres','ich2/users']);await sleep(700);await ev(ps,()=>ICH.render())}
  const s=await ev(ps,()=>({same:document.querySelector('.mv-chat')===window.__c,top:window.__c.scrollTop,was:window.__top,im:window.__im.isConnected,foc:document.activeElement.id,q:document.getElementById('mvQ').value}));
  ok(s.same&&s.was>50&&Math.abs(s.top-s.was)<3,'people coming online doesn’t move the messages '+JSON.stringify(s));ok(s.im&&s.foc==='mvQ'&&s.q==='line','pictures aren’t reloaded and the search box keeps what you type');
  await ev(ps,()=>{const q=document.getElementById('mvQ');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.mv-msg.hl .mv-img').click()});await sleep(500);
  ok(await ev(ps,()=>!!document.querySelector('.lbx .lbx-media img')&&/1 \/ 2/.test(document.querySelector('.lbx-count').textContent)),'click a picture: it opens big, with arrows');await shot(ps,'v1232-viewer');
  await ev(ps,()=>ICH.modal.closeAll());await sleep(300);await ev(ps,()=>document.querySelector('.mv-row[data-id="m:-R03"]').click());await waitFor(ps,()=>document.querySelector('.mv-msg.hl')&&document.querySelector('.mv-msg.hl').dataset.mid==='-R03',null,8000);await sleep(400);
  ok(await ev(ps,()=>document.querySelectorAll('.mv-row.sel').length===1&&/line 3/.test(document.querySelector('.mv-msg.hl').innerText)),'picking another report switches to it');await shot(ps,'v1232-modview');
  await go(ps,'#/modview/srv/dt1');await sleep(2500);ok(await ev(ps,()=>!!document.querySelector('.mv-mon .mv-mside')),'watching a server still opens');
  await go(ps,'#/modview');await sleep(700);ok(await ev(ps,()=>!!document.querySelector('.mv .mv-list')),'…and back');

  console.log(' drag and drop');
  await go(pb,'#/dm/dm_101_102');await pb.waitForSelector('#composer');
  const drag=(p,type,sel)=>ev(p,([type,sel])=>{const dt=new DataTransfer();dt.items.add(new File(['hello'],'notes.txt',{type:'text/plain'}));const e=new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt});(document.querySelector(sel)||document.body).dispatchEvent(e);return e.defaultPrevented},[type,sel]);
  await drag(pb,'dragenter','#msgs');await drag(pb,'dragover','#msgs');ok(await ev(pb,()=>document.body.classList.contains('fdrop')),'the overlay shows');
  await ev(pb,()=>{const m=document.getElementById('msgs');m.lastElementChild&&m.lastElementChild.remove()});await sleep(700);ok(!(await ev(pb,()=>document.body.classList.contains('fdrop'))),'…and goes away when the drag stops, even if the list redrew');
  await drag(pb,'dragover','#sidebar');ok(await drag(pb,'drop','#sidebar'),'a drop on the sidebar is caught too (the browser used to open the file)');await sleep(900);
  ok(await ev(pb,()=>/notes\.txt/.test((document.querySelector('.pendbar')||{}).innerText||'')),'…and attached');
  await go(pb,'#/friends/all');ok(await drag(pb,'drop','#page'),'with no chat open the file isn’t opened by the browser');ok(/Open a chat first/.test(await toasts(pb)),'…it says to open a chat');

  console.log(' switching tabs / alt+tab');
  const aw=await ev(pb,async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),H=document.documentElement;let n=0;const mo=new MutationObserver(l=>l.forEach(x=>{if(/ich-away|tab-hidden/.test((x.oldValue||'')+H.className))n++}));mo.observe(H,{attributes:true,attributeFilter:['class'],attributeOldValue:true});
    let hid=false,foc=true;Object.defineProperty(document,'hidden',{get:()=>hid,configurable:true});document.hasFocus=()=>foc;
    for(let i=0;i<3;i++){foc=false;window.dispatchEvent(new Event('blur'));await w(300);hid=true;document.dispatchEvent(new Event('visibilitychange'));await w(1500);const a=ICH.away;if(!a)return 'not away';hid=false;foc=true;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));await w(400);if(ICH.away)return 'still away'}
    const quick=n;foc=false;window.dispatchEvent(new Event('blur'));await w(11500);const on=H.classList.contains('ich-away');foc=true;window.dispatchEvent(new Event('focus'));await w(300);return {quick,on,off:!H.classList.contains('ich-away')}});
  ok(aw&&aw.quick===0,'tab switches don’t restyle the page '+JSON.stringify(aw));ok(aw.on&&aw.off,'in view but unfocused (next to a game): animations still hold, and come back');

  console.log(' screen share sound');
  await pb.context().grantPermissions(['microphone']).catch(()=>{});await pa.context().grantPermissions(['microphone']).catch(()=>{});
  const mk=(p,sup,own)=>ev(p,([sup,own])=>{window.__opts=null;navigator.mediaDevices.getSupportedConstraints=()=>sup?{restrictOwnAudio:true}:{};navigator.mediaDevices.getDisplayMedia=async o=>{window.__opts=o;const c=document.createElement('canvas');c.width=64;c.height=36;c.getContext('2d').fillRect(0,0,9,9);const st=c.captureStream(5),ac=new AudioContext(),d=ac.createMediaStreamDestination(),a=d.stream.getAudioTracks()[0];
      const v=st.getVideoTracks()[0];v.getSettings=()=>({displaySurface:'monitor'});a.getSettings=()=>({restrictOwnAudio:own});st.addTrack(a);return st}},[sup,own]);
  await ev(pb,()=>ICH.Voice.join('ich_voice'));await ev(pa,()=>ICH.Voice.join('ich_voice'));await sleep(2500);
  await mk(pb,true,true);await ev(pb,()=>ICH.Voice.startShare());let q=await ev(pb,()=>({o:window.__opts,a:!!ICH.Voice._state.scr.getAudioTracks().length}));
  ok(q.o.audio.restrictOwnAudio===true&&q.o.systemAudio==='include'&&q.a,'newer browser: system sound without the call in it');await ev(pb,()=>ICH.Voice.stopShare());
  await mk(pb,false,undefined);await ev(pb,()=>ICH.Voice.startShare());q=await ev(pb,()=>({o:window.__opts,a:!!ICH.Voice._state.scr.getAudioTracks().length,on:ICH.voice.share}));
  ok(q.o.systemAudio==='exclude'&&!q.a&&q.on,'older browser: the screen is shared, its sound (with everyone’s voices in it) isn’t');ok(/echo/.test(await toasts(pb)),'…and it says why');
  for(const p of [pa,pb])await ev(p,()=>ICH.Voice.leave());

  const errs=[ps,pa,pb,pc].flatMap(p=>p.__errs);ok(!errs.length,'no page errors '+errs.slice(0,3).join(' | '));
  console.log('refused writes:',[...new Set(denials.map(d=>d.slice(0,140)))].slice(0,12).join('\n   '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
