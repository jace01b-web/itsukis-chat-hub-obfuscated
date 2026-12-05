/* tests/e2e.xmas.online.js - Winterfest ONLINE, end to end, with no real Firebase and no real Vercel:
 *   - the page gets a fake Firebase SDK (tests/fakefb.browser.js, via window.__ICH_FAKE_FB) whose reads and writes go to
 *     ONE in-memory database held here (tests/fakedb.js), seeded below;
 *   - every call to the backend (https://<IP_API>/api/z) is answered by the REAL api/z.js handler running here against
 *     that same database, so the page, the database and the backend talk to each other like they do live.
 *   python3 -m http.server 8123   (in the site folder)      then:   NODE_PATH=$(npm root -g) node tests/e2e.xmas.online.js */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeDb,fakeAuth}=require('./fakedb');
const API=path.join(__dirname,'..','api');
const L=require(path.join(API,'_lib.js'));
const X=require(path.join(API,'_xmas_config.js'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
const OUT=path.join(__dirname,'screenshots');
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* the backend's clock can run ahead (chat is only counted once it's 25 s old) */
let ahead=0;const realNow=Date.now;Date.now=()=>realNow()+ahead;
global.fetch=async()=>({ok:false,status:404});   // the backend's own outgoing calls (GitHub) are off
const T0=realNow();
function seed(){const t=T0;const users={3000:'suki',101:'alice',102:'bob',103:'carol'};const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{103:1},ich2:{orbs:{101:{n:2000},102:{n:100}},private:{}},
  messages:{global:{}},serverDiscovery:{},sec:{cfg:{needSession:false}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:t-90*86400e3};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  s.messages.global['-Mold00000000001']={senderId:102,at:t-3600e3,text:'hello from bob earlier today'};
  return s}
const db=makeDb(seed());L._inject(db,fakeAuth);
const handler=require(path.join(API,'z.js'));
const XM=require(path.join(API,'_xmas.js'));
let page=null,pending=new Set(),nT=0;
db.onWrite=p=>{pending.add(p);if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)};
const pages=new Set();
function q(pathStr,cons){let r=db.ref(pathStr);for(const c of cons||[]){if(c.t==='key')r=r.orderByKey();else if(c.t==='child')r=r.orderByChild(c.k);else if(c.t==='value')r=r.orderByValue();else if(c.t==='start')r=r.startAt(c.v);else if(c.t==='end')r=r.endAt(c.v);else if(c.t==='eq')r=r.equalTo(c.v);else if(c.t==='first')r=r.limitToFirst(c.n);else if(c.t==='last')r=r.limitToLast(c.n)}return r}
let backendDown=false,calls=[];
async function openPage(b,user){const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pathStr,cons)=>{if(pathStr==='.info/serverTimeOffset')return 0;if(pathStr==='.info/connected')return true;return (await q(pathStr,cons).get()).val()});
  await p.exposeFunction('__fbWrite',async up=>{await db.ref().update(up);return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'},'bob@itsuki.local':{uid:'u102',pw:'pw123456'},'suki@itsuki.local':{uid:'u3000',pw:'pw123456'},'carol@itsuki.local':{uid:'u103',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,async route=>{const r=route.request();
    const cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
    if(r.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(backendDown)return route.abort('connectionrefused');
    let body={};try{body=JSON.parse(r.postData()||'{}')}catch(_){}calls.push(body.o+':'+(body.a||body.action||''));
    const req={method:r.method(),url:new URL(r.url()).pathname+new URL(r.url()).search,headers:Object.assign({'x-real-ip':'10.1.1.'+(user==='alice'?1:2)},r.headers()),body};
    let out='',code=200;const hdr={};await handler(req,{set statusCode(v){code=v},get statusCode(){return code},setHeader(k,v){hdr[k.toLowerCase()]=v},end(x){out=x||''}});
    return route.fulfill({status:code||200,headers:Object.assign(cors,{'content-type':'application/json'}),body:typeof out==='string'?out:Buffer.from(out)})});
  pages.add(p);
  await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:20000});await sleep(1500);return p}
const go=async(p,h)=>{await p.evaluate(x=>location.hash=x,h);await sleep(800)};
(async()=>{const b=await chromium.launch();
  console.log('Winterfest online e2e (fake Firebase + the real backend handler)');
  const p=await openPage(b,'alice');
  ok(await p.evaluate(()=>ICH.MODE==='online'&&ICH.Remote.FB===window.__ICH_FAKE_FB),'online mode on the fake SDK');
  /* the live dates and #winter-chat */
  await go(p,'#/christmas');await sleep(2500);
  ok(calls.includes('x:status'),'the event page asks the backend for a status');
  ok(db.read('xmas/u/101')&&db.read('xmas/u/101').st&&db.read('xmas/u/101').st.n===1,'daily login recorded by the backend');
  ok(db.read('xmas/pub/live')&&db.read('xmas/pub/live').end===X.EVENT.end,'the backend publishes the live dates');
  ok(await p.evaluate(()=>ICH.Xmas.view().sf)===X.loginSf(1),'the page shows the backend’s Snowflakes (live listener)');
  ok(await p.evaluate(()=>!!ICH.Store.channel('winter')),'#winter-chat exists while the event runs');
  await p.screenshot({path:path.join(OUT,'online-pass.png')});
  /* chat is counted by the backend from messages/<key>, not by the page */
  await go(p,'#/server/ich/global');
  ok(await p.$('.xm-pin')!=null,'#general shows the pinned event card');
  await p.evaluate(()=>ICH.Store.sendMessage('global',{text:'merry christmas everyone in here'}));await sleep(600);
  await p.evaluate(()=>ICH.Store.sendMessage('winter',{text:'snow day plans anyone around'}));await sleep(600);
  const keys=Object.values(db.read('messages/global')||{}).filter(m=>m.senderId===101);
  ok(keys.length===1,'the message reached messages/global');
  ahead+=60e3;
  const sf0=await p.evaluate(()=>ICH.Xmas.view().sf);
  await p.evaluate(()=>ICH.Xmas.status(true));await sleep(1500);
  ok(await p.evaluate(()=>ICH.Xmas.view().sf)===sf0+2,'the backend counted it: +2 (the gap rule skipped the 2nd)');
  await sleep(31000);   /* the 30-second gap is measured on the messages' own timestamps */
  await p.evaluate(()=>ICH.Store.sendMessage('winter',{text:'building a snowman later today'}));await sleep(600);ahead+=60e3;
  await p.evaluate(()=>ICH.Xmas.status(true));await sleep(1500);
  ok(await p.evaluate(()=>ICH.Xmas.view().sf)===sf0+4&&db.read('xmas/u/101/c/win')>=2,'#winter-chat counts too');
  /* level up + claim through the real backend */
  await db.ref('xmas/u/101/sf').set(1200);await sleep(600);
  ok(await p.evaluate(()=>[...document.querySelectorAll('.toast,.toasts *')].some(t=>/Tier \d+ reached/.test(t.innerText))),'level-up toast from the live listener');
  await go(p,'#/christmas');await sleep(500);
  const orbs0=db.read('ich2/orbs/101/n');
  await p.click('.xm-cell.can .xm-claim');await sleep(1500);
  ok(db.read('ich2/orbs/101/n')===orbs0+50,'Claim: the backend added the Orbs');
  await p.click('[data-act="xmClaimAll"]');await sleep(2000);
  ok(db.read('ich2/inventory/101/np_wfpines')&&db.read('ich2/inventory/101/np_wfpines').ev==='wf26','Claim all: cosmetics in ich2/inventory, tagged Winterfest');
  ok(db.read('ich2/users/101/badges/wf26')==='wf26','the Winterfest 2026 badge');
  /* Gold: the page pays 1,500 Orbs in the same write as xmas/gold, the backend hands over the Gold rewards */
  await p.click('[data-act="xmBuyGold"]');await p.waitForSelector('.modal .btn.primary');await p.click('.modal .btn.primary');await sleep(2500);
  ok(db.read('xmas/gold/101')!=null&&db.read('ich2/orbs/101/last')==='xmas_gold','Gold write: xmas/gold + Orbs marked xmas_gold in one update');
  ok(db.read('ich2/inventory/101/deco_wfginger')!=null,'Gold rewards already reached arrive at once');
  await p.screenshot({path:path.join(OUT,'online-gold.png')});
  /* snowball at bob from the ICH server, then bob throws back: alice sees the splash */
  await go(p,'#/server/ich/global');
  await p.evaluate(()=>ICH.ctx.user('102',{clientX:400,clientY:300}));await sleep(300);
  const thr=await p.$('text=Throw Snowball');ok(!!thr,'❄ Throw Snowball in the menu');if(thr)await thr.click();await sleep(1500);
  ok(db.read('xmas/u/102/sb/h')===1&&db.read('xmas/u/101/sb/t')===1,'the backend recorded the hit');
  let r=await callAs('102',{o:'x',a:'throw',target:'101'});
  ok(r.ok,'bob throws back');await sleep(1200);
  ok(await p.evaluate(()=>[...document.querySelectorAll('.toast,.toasts *')].some(t=>/hit you with a snowball/.test(t.innerText))),'alice sees who hit her');
  /* the backend goes away: chat still works, the event page says it'll catch up */
  backendDown=true;
  await go(p,'#/christmas');await p.evaluate(()=>ICH.Xmas.status());await sleep(2500);
  ok(await p.evaluate(()=>/Event progress will catch up soon/.test(document.body.innerText)),'backend down: "Event progress will catch up soon"');
  await go(p,'#/server/ich/global');const before=Object.keys(db.read('messages/global')).length;
  await p.evaluate(()=>ICH.Store.sendMessage('global',{text:'chat still works without the backend'}));await sleep(1500);
  ok(Object.keys(db.read('messages/global')).length===before+1,'chat never depends on the backend');
  await p.screenshot({path:path.join(OUT,'online-backend-down.png')});
  backendDown=false;
  /* owner tools: an owner sees the Event section; only 3000 gets the grant buttons */
  const pc=await openPage(b,'carol');await go(pc,'#/settings/owner');await sleep(2500);
  ok(await pc.evaluate(()=>/Event: Winterfest 2026/.test(document.body.innerText)&&/participants/.test(document.body.innerText)),'Owner Tools → Event (live stats)');
  ok(await pc.evaluate(()=>!document.querySelector('[data-act="xmOGrant"]')),'other owners get no grant buttons');
  r=await callAs('103',{o:'x',a:'oGrant',target:'101',sf:10});ok(r.reason==='super','…and the backend refuses their grants');
  /* v1.12.1: with the backend gone, the Event panel must not retry in a loop or stack toasts */
  backendDown=true;const n0=calls.length;let tries=0;await pc.route(/\/api\/z/,r=>{tries++;return r.abort('connectionrefused')});
  await pc.evaluate(()=>{ICH.Xmas.ownerReset&&ICH.Xmas.ownerReset();ICH.render()});await sleep(6000);
  ok(tries<=4,'backend gone: the Event panel asked '+tries+' time(s), not in a loop');
  ok(await pc.evaluate(()=>document.querySelectorAll('#toasts .toast').length)<=2,'no pile of toasts');
  ok(await pc.evaluate(()=>/can’t be reached/.test(document.body.innerText)),'the panel says the event backend can’t be reached');
  await pc.unroute(/\/api\/z/);backendDown=false;
  const ps=await openPage(b,'suki');await go(ps,'#/settings/owner');await sleep(2500);
  ok(await ps.evaluate(()=>!!document.querySelector('[data-act="xmOGrant"]')&&!!document.querySelector('[data-act="xmODates"]')),'3000 gets dates + grants');
  await ps.screenshot({path:path.join(OUT,'online-owner-event.png'),fullPage:false});
  for(const pg of [p,pc,ps])ok(!pg.__errs.length,'no page errors'+(pg.__errs.length?': '+pg.__errs.slice(0,2).join(' | '):''));
  await b.close();Date.now=realNow;
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
async function callAs(id,body){let out='',code=200;await handler({method:'POST',headers:{authorization:'Bearer tok:u'+id,'x-real-ip':'10.9.9.'+id.slice(-1)},body},{set statusCode(v){code=v},get statusCode(){return code},setHeader(){},end(x){out=x}});return Object.assign({status:code},JSON.parse(out||'{}'))}
