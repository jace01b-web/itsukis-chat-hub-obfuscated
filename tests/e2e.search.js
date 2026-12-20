/* tests/e2e.search.js - v1.21.5 message search like Discord's (the box keeps what you type through top-bar redraws,
 *   the Filters / History dropdown, from: / has: / mentions: / in:, the results panel, Sort, Jump) and Pinned Messages cards.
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
  await p.addInitScript({content:'navigator.mediaDevices&&(navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement("canvas");c.width=640;c.height=360;const x=c.getContext("2d");let n=0;setInterval(()=>{x.fillStyle="hsl("+(n++*7%360)+",70%,50%)";x.fillRect(0,0,640,360);x.fillStyle="#fff";x.font="40px sans-serif";x.fillText("SCREEN "+n,40,180)},66);return c.captureStream(15)});'});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
let noteMax=0;
const shot=(p,n)=>p.screenshot({path:path.join(OUT,n+'.png')}).catch(()=>{});
const waitFor=async(p,fn,arg,ms)=>{try{await p.waitForFunction(fn,arg,{timeout:ms||10000});return true}catch(_){return false}};
const panel=p=>p.evaluate(()=>{const e=document.getElementById('srchPanel');return e?e.innerText:''});
async function search(p,q){await p.click('#chatSearch',{clickCount:3});await p.keyboard.press('Control+A');await p.keyboard.type(q);await p.keyboard.press('Escape');await p.keyboard.press('Enter');await sleep(1500)}
(async()=>{const b=await chromium.launch();console.log('Search e2e');
  const pa=await open(b,'alice',101),pb=await open(b,'bob',102);await watchToasts(pa);
  await pa.evaluate(()=>ICH.go('server/ich'));await pb.evaluate(()=>ICH.go('server/ich'));await sleep(1500);
  const chs=await pa.evaluate(()=>{const me=ICH.Store.meId();return ICH.Store.channels('ich').filter(c=>(c.type==='text')&&(!ICH.chAllowed||ICH.chAllowed(c,me,'send'))&&!c.pollsOnly).map(c=>c.id)});
  const A1=chs[0],A2=chs.find(x=>x!==A1&&x!=='global')||chs[1];
  await pa.evaluate(([a1])=>{const S=ICH.Store;['granny 67 in general','We need a granny school','check https://example.com/page out','hey <@102> look'].forEach(t=>S.sendMessage(a1,{text:t}))},[A1]);
  await pa.evaluate(([a2])=>ICH.Store.sendMessage(a2,{text:'granny over here too'}),[A2]);
  await pb.evaluate(([a1])=>ICH.Store.sendMessage(a1,{text:'67'}),[A1]);await sleep(2500);
  await pa.evaluate(([a1])=>ICH.go('server/ich/'+a1),[A1]);await sleep(1500);
  /* 1. the box keeps what you type when the top bar is redrawn */
  await pa.click('#chatSearch');await pa.keyboard.type('gran');
  await pa.evaluate(()=>{const t=document.getElementById('topbar');t.__h='';ICH.pages.server.update(ICH.route,new Set(['channels']))});await sleep(400);
  ok(await pa.evaluate(()=>{const i=document.getElementById('chatSearch');return i.value==='gran'&&document.activeElement===i}),'typing survives a top-bar redraw (text and cursor stay)');
  await pa.keyboard.press('Control+A');await pa.keyboard.press('Backspace');await sleep(300);
  /* 2. the dropdown */
  ok(await pa.evaluate(()=>/Filters/.test((document.querySelector('.sdrop')||{}).innerText||'')&&/From a specific user/.test(document.querySelector('.sdrop').innerText)),'focus shows the Filters dropdown');
  await shot(pa,'search-dropdown');
  await pa.keyboard.type('from:bo');await sleep(300);
  ok(await pa.evaluate(()=>/bob/.test((document.querySelector('.sdrop')||{}).innerText||'')),'from: suggests people');
  await pa.keyboard.press('ArrowDown');await pa.keyboard.press('Enter');await sleep(200);
  ok(await pa.evaluate(()=>document.getElementById('chatSearch').value==='from:bob '),'picking one fills in from:bob');
  await pa.keyboard.type('67');await pa.keyboard.press('Escape');await pa.keyboard.press('Enter');await sleep(1800);
  let t=await panel(pa);ok(/1 Result\b/.test(t)&&/bob/.test(t)&&!/granny 67/.test(t),'from:bob 67 finds only bob’s message: '+t.replace(/\s+/g,' ').slice(0,80));
  ok(await pa.evaluate(()=>getComputedStyle(document.getElementById('aside')).display==='none'),'the panel takes the member list’s place');
  await shot(pa,'search-results');
  /* 3. text across channels, grouped */
  await search(pa,'granny');t=await panel(pa);
  ok(/3 Results/.test(t),'granny: 3 results across the server: '+t.replace(/\s+/g,' ').slice(0,60));
  ok(await pa.evaluate(()=>document.querySelectorAll('#srchPanel .srp-g').length>=2&&document.querySelectorAll('#srchPanel mark').length>=3),'grouped by channel, matches highlighted');
  await shot(pa,'search-grouped');
  /* 4. has: / mentions: / in: */
  await search(pa,'has:link');t=await panel(pa);ok(/1 Result\b/.test(t)&&/example\.com/.test(t),'has:link');
  await search(pa,'mentions:bob');t=await panel(pa);ok(/1 Result\b/.test(t)&&/look/.test(t),'mentions:bob');
  const n2=await pa.evaluate(([a2])=>ICH.Store.channel(a2).name,[A2]);
  await search(pa,'granny in:'+n2);t=await panel(pa);ok(/1 Result\b/.test(t)&&/over here/.test(t),'in:'+n2);
  await search(pa,'nothingmatcheszzz');t=await panel(pa);ok(/No results found/.test(t),'no results: “No results found”');
  /* 5. sort */
  await search(pa,'granny');await pa.evaluate(()=>document.querySelector('[data-act="srchSort"]').click());await sleep(300);
  await pa.evaluate(()=>{const m=[...document.querySelectorAll('.menu [role=menuitem],.menu .mi,.menu button')].find(x=>/Oldest/.test(x.textContent));m&&m.click()});await sleep(400);
  ok(await pa.evaluate(()=>/granny 67/.test((document.querySelector('#srchPanel .mcard .mc-t')||{}).textContent||'')),'Sort → Oldest puts the oldest first');
  /* 6. Jump to another channel: it opens there, the message flashes, the panel stays */
  await pa.evaluate(([a2])=>{const c=document.querySelector('#srchPanel .mcard[data-ch="'+a2+'"] .mc-jump');c&&c.click()},[A2]);
  ok(await waitFor(pa,([a2])=>ICH.route.b===a2&&!!document.querySelector('#msgs .hl'),[A2],8000),'Jump opens the other channel and highlights the message');
  ok(await pa.evaluate(()=>!!document.getElementById('srchPanel')),'the results panel stays open after jumping');
  /* 7. close, history */
  await pa.evaluate(()=>document.querySelector('[data-act="srchClose"]').click());await sleep(300);
  ok(await pa.evaluate(()=>!document.getElementById('srchPanel')&&getComputedStyle(document.getElementById('aside')).display!=='none'),'closing brings the member list back');
  await pa.click('#chatSearch');await sleep(300);
  ok(await pa.evaluate(()=>/History/.test(document.querySelector('.sdrop').innerText)&&/granny/.test(document.querySelector('.sdrop').innerText)),'History lists past searches');
  await pa.evaluate(()=>{const b=document.querySelector('.sdrop [data-bin]');b.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))});await sleep(200);
  ok(await pa.evaluate(()=>!/History/.test(document.querySelector('.sdrop').innerText)),'the bin clears History');
  await pa.keyboard.press('Escape');await pa.evaluate(()=>document.getElementById('chatSearch').blur());
  /* 8. Ctrl+F */
  await pa.evaluate(()=>document.querySelector('#composer')&&document.querySelector('#composer').focus());await pa.keyboard.press('Control+f');await sleep(200);
  ok(await pa.evaluate(()=>document.activeElement&&document.activeElement.id==='chatSearch'),'Ctrl+F goes to the search box');
  await pa.keyboard.press('Escape');
  /* 10. DMs */
  await pa.evaluate(()=>ICH.go('dm/dm_101_102'));await sleep(1200);await pa.evaluate(()=>{ICH.Store.sendMessage('dm_101_102',{text:'secret granny plans'})});await sleep(1200);
  await search(pa,'granny');t=await panel(pa);ok(/1 Result\b/.test(t)&&/secret granny/.test(t)&&/@ bob/.test(t),'a DM searches only that DM ("@ bob")');
  await pa.evaluate(()=>document.querySelector('[data-act="srchClose"]')&&document.querySelector('[data-act="srchClose"]').click());
  /* 9. Pinned Messages: the same cards, Unpin */
  const pr=await pa.evaluate(()=>{const m=ICH.Store.messages('dm_101_102').find(x=>/secret granny/.test(x.text));return JSON.stringify(ICH.Store.togglePin(m.id))});await sleep(1200);
  await pa.evaluate(()=>document.querySelector('#topbar [data-act="showPins"]').click());await sleep(1500);
  ok(await pa.evaluate(()=>{const p=document.querySelector('.pinpop');return !!p&&/Pinned Messages/.test(p.innerText)&&/secret granny/.test(p.innerText)&&!!p.querySelector('.mcard .mc-jump')}),'Pinned Messages shows the pin as a card with Jump (pin: '+pr+')');
  await shot(pa,'search-pins');
  await pa.evaluate(()=>document.querySelector('.pinpop .mc-unpin').click());await sleep(1200);
  ok(await pa.evaluate(()=>/doesn’t have any pinned/.test((document.querySelector('.pinpop')||{}).innerText||'')),'Unpin removes it from the list');
  await pa.keyboard.press('Escape');
  ok(!pa.__errs.length&&!pb.__errs.length,'no page errors '+pa.__errs.concat(pb.__errs).slice(0,2).join(' | '));
  ok(!denials.length,'no refused writes: '+denials.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
