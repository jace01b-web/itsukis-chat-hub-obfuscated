/* tests/e2e.dmflicker.js - v1.21.9: the DM list and an open DM stay steady while people come online and messages arrive:
 * no row is dropped and drawn again, no emoji picture is thrown away and loaded again (the flashing people reported).
 * Harness from tests/e2e.emoji.js / e2e.search.js:
 * tests/e2e.search.js - v1.21.5 message search like Discord's (the box keeps what you type through top-bar redraws,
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
/* emoji pictures come from jsDelivr; here they're served from unpacked copies of the same npm packages (EMOJI_DIR) */
const EMO=process.env.EMOJI_DIR||'/tmp/emo/x';let emoHits=0,emoMiss=0;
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
  s.ich2=s.ich2||{};
  s.ich2.orbs=Object.assign(s.ich2.orbs||{},{101:{n:1000}});
  s.dmMembers={'dm_101_102':{101:true,102:true},'dm_101_103':{101:true,103:true},'dm_101_104':{101:true,104:true},'dm_101_105':{101:true,105:true}};
  [[102,'Bob 🎄'],[103,'Carol ✨'],[104,'Dan 💀'],[105,'Erin 🔥']].forEach(([id,n])=>{s.users[id].style=Object.assign({},s.users[id].style||{},{displayName:n,customStatus:'chilling ❄️ 😭'})});
  ['dm_101_102','dm_101_103','dm_101_104','dm_101_105'].forEach((d,i)=>{const o=Number(d.split('_')[2]);s.messages[d]={['-D'+i+'a']:{senderId:o,at:T0-40e3+i,text:'hey 👋 how are you 😭'},['-D'+i+'b']:{senderId:101,at:T0-30e3+i,text:'good 💀🔥'}}});
  s.ich2.users=s.ich2.users||{};[[101,'wfmint'],[102,'wfgold'],[103,'wfcocoa'],[104,'wfcandy'],[105,'wfruby'],[106,'wfpurple'],[107,'wfnight'],[3000,'wfxmas']].forEach(([id,b])=>{s.ich2.users[id]=Object.assign(s.ich2.users[id]||{},{bubble:b})});
  [[102,'bob'],[103,'carol'],[104,'dan'],[105,'erin'],[106,'finn'],[107,'gus']].forEach(([id,n],i)=>{s.messages.global['-Z'+id+'a']={senderId:id,at:T0-50e3+i*4000,text:n+' says hi 🎄'};s.messages.global['-Z'+id+'b']={senderId:id,at:T0-50e3+i*4000+500,text:'and a second line from '+n+' that is a bit longer so it wraps around the bubble and shows how the picture sits next to it'}});
  s.messages.global['-Zimg']={senderId:106,at:T0-15e3,text:'look at this pic',images:['/tests/fixtures/pic.png']};s.messages.global['-Zment']={senderId:102,at:T0-12e3,text:'hey <@101> you there? 👀'};s.messages.global['-Zment2']={senderId:102,at:T0-11e3,text:'second line after the mention',images:['/tests/fixtures/pic.png']};
  s.messages.global['-Zjumbo']={senderId:105,at:T0-20e3,text:'🔥🔥🎉'};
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
  await p.route(/cdn\.jsdelivr\.net\/npm\//,r=>{const u=new URL(r.request().url()).pathname.replace(/^\/npm\//,'');const m=u.match(/^(@?[^@]+)@([^/]+)\/(.*)$/);
    if(!m)return r.abort();const dir={'@twemoji/svg':'twemoji-svg-15.0.0','@lobehub/fluent-emoji-flat':'lobehub-fluent-emoji-flat-1.1.0','@lobehub/fluent-emoji-3d':'lobehub-fluent-emoji-3d-1.1.0','emoji-datasource-google':'emoji-datasource-google-16.0.0'}[m[1]];
    const f=dir&&path.join(EMO,dir,'package',m[3]);if(f&&fs.existsSync(f)){emoHits++;return r.fulfill({path:f,headers:{'access-control-allow-origin':'*'}})}emoMiss++;return r.fulfill({status:404,body:''})});
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
let noteMax=0;
const shot=(p,n)=>p.screenshot({path:path.join(OUT,n+'.png')}).catch(()=>{});
const waitFor=async(p,fn,arg,ms)=>{try{await p.waitForFunction(fn,arg,{timeout:ms||10000});return true}catch(_){return false}};
const panel=p=>p.evaluate(()=>{const e=document.getElementById('srchPanel');return e?e.innerText:''});
async function search(p,q){await p.click('#chatSearch',{clickCount:3});await p.keyboard.press('Control+A');await p.keyboard.type(q);await p.keyboard.press('Escape');await p.keyboard.press('Enter');await sleep(1500)}
(async()=>{const b=await chromium.launch();console.log('DM flicker e2e');
  const pa=await open(b,'alice',101);
  await pa.evaluate(()=>ICH.go('dm/dm_101_102'));await sleep(3500);
  const rows0=await pa.evaluate(()=>document.querySelectorAll('[data-act="openDm"],.dmrow').length);
  ok(rows0>=4,'the DM list shows the DMs ('+rows0+')');
  ok(await pa.evaluate(()=>document.querySelectorAll('img.emo').length)>5,'emoji show as pictures');
  /* watch the page while things happen */
  await pa.evaluate(()=>{window.__fl={imgGone:0,rowGone:0,msgGone:0,minRows:1e9,emptyFrames:0};const W=window.__fl;
    new MutationObserver(ms=>{ms.forEach(m=>m.removedNodes.forEach(n=>{if(n.nodeType!==1)return;if(n.matches('img.emo')||n.querySelector&&n.querySelector('img.emo')){W.imgGone++;const c=(m.target.className&&String(m.target.className).split(' ')[0])+'>'+String(n.className).split(' ')[0];W.where=W.where||{};W.where[c]=(W.where[c]||0)+1}if(n.matches&&n.matches('.dmrow,[data-act="openDm"]'))W.rowGone++;if(n.matches&&n.matches('.msg'))W.msgGone++}))}).observe(document.body,{childList:true,subtree:true});
    const tick=()=>{const n=document.querySelectorAll('.dmrow,[data-act="openDm"]').length;W.minRows=Math.min(W.minRows,n);if(!document.querySelector('.msg'))W.emptyFrames++;W.raf=requestAnimationFrame(tick)};tick()});
  const t0=Date.now();let k=0;
  while(Date.now()-t0<9000){k++;
    /* people come and go */
    [103,104,105,106,107].forEach((id,i)=>{if((k+i)%2)sim.update('u'+id,{['sec/pres/'+id+'/a1']:Date.now()},Date.now());else sim.update('u'+id,{['sec/pres/'+id+'/a1']:null},Date.now())});changed(['sec/pres']);
    if(k%5===0){sim.update('u103',{['messages/dm_101_103/-Dn'+k]:{senderId:103,at:Date.now(),text:'new one 🎉 '+k}},Date.now());changed(['messages/dm_101_103'])}
    await sleep(400)}
  await sleep(4000);
  const W=await pa.evaluate(()=>{cancelAnimationFrame(window.__fl.raf);return window.__fl});
  console.log('   watched:',JSON.stringify(W));
  ok(W.minRows>=rows0,'no DM ever disappears from the list (fewest: '+W.minRows+')');
  ok(W.emptyFrames===0,'the open DM never goes blank ('+W.emptyFrames+' blank frames)');
  ok(W.msgGone===0,'messages in the open DM are never redrawn for nothing ('+W.msgGone+')');
  const real=W.imgGone-((W.where||{})['dmtext>dmsub']||0);/* a status line hides when its person goes offline: that one is meant to go */
  ok(real<=3,'emoji pictures are kept, not reloaded ('+real+' thrown away: '+JSON.stringify(W.where||{})+')');
  ok(W.rowGone<=2,'DM rows are updated in place, not redrawn ('+W.rowGone+')');
  ok(pa.__errs.length===0,'no page errors '+pa.__errs.join(' | '));
  console.log(pass+' passed, '+fail+' failed');await b.close();process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
