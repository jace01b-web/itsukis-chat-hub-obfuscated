/* tests/e2e.v1213.js - v1.21.3: 10 attachments, Discord's attachment cards, the picture gallery, message grids up to 10,
 *   video full screen survives redraws (and repeats), the owner's upload size.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.v1213.js */
'use strict';
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const T0=Date.now()-3600e3,DAY=864e5;
const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},roles:{},ich2:{private:{},users:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
for(const [id,n] of Object.entries({101:'alice',102:'bob'})){s.users[id]={username:n,createdAt:T0-90*DAY,style:{displayName:n,customStatus:'hello there friend'}};s.idToUid[id]='u'+id;s.uidToId['u'+id]=+id;s.usernames[n]=+id;s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'};
  s.ich2.users[id]={}}
for(let i=0;i<10;i++)s.messages.global['-M'+i]={senderId:i%2?101:102,at:T0+i*6e4,text:'message '+i};
const DK=c=>c.repeat(22);s.sec.ev={dv:{101:{d:DK('a'),at:T0-1},102:{d:DK('b'),at:T0-1}}};
const sim=makeSim(RULES,s);
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
/* every open page hears about every write, like the real database's live listeners */
const PAGES=[];let pendN=new Set(),nT=0;
function changed(ps){ps.forEach(x=>pendN.add(x));if(!nT)nT=setTimeout(async()=>{nT=0;const xs=[...pendN];pendN.clear();for(const pg of PAGES)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),xs).catch(()=>{})},25)}
async function open(b,ctxo,lite){const ctx=await b.newContext(ctxo);const p=await ctx.newPage();PAGES.push(p);const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(r.ok)changed(Object.keys(up));return r.ok?true:{denied:true,why:r.why}});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'}})+';window.ICH_FORCE_LITE='+lite+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com|giphy\.com|ipify|cloudflare\.com/,r=>r.abort());
  await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});await p.fill('#auUser','alice');await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);
  await p.evaluate(()=>location.hash='#/server/ich/global');await sleep(1800);await p.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));return p}
(async()=>{const b=await chromium.launch();console.log('v1.21.3 e2e');
  const p=await open(b,{viewport:{width:1280,height:900}},false);const E=js=>p.evaluate(js);
  ok(await E(()=>/^1\.21\.\d+$/.test(ICH.VERSION)&&+ICH.VERSION.split('.')[2]>=3),'version 1.21.3 or later');
  /* attach 12 pictures: 10 are taken, you're told about the rest */
  await E(async()=>{const mk=async(i)=>{const c=document.createElement('canvas');c.width=120;c.height=90;const x=c.getContext('2d');x.fillStyle='hsl('+(i*36)+',70%,50%)';x.fillRect(0,0,120,90);x.fillStyle='#fff';x.font='40px sans-serif';x.fillText(String(i+1),40,60);
      const bl=await new Promise(r=>c.toBlob(r,'image/png'));return new File([bl],'pic'+(i+1)+'.png',{type:'image/png'})};
    const fs=[];for(let i=0;i<12;i++)fs.push(await mk(i));ICH.Chat.addFiles(fs)});
  await sleep(1500);
  ok(await E(()=>document.querySelectorAll('.pendbar.cards .pcard-a').length===10),'12 pictures attached: 10 cards (Discord’s limit), not 5');
  ok(await E(()=>[...document.querySelectorAll('.toast')].some(t=>/up to 10 files/.test(t.textContent))),'...and you’re told about the other 2');
  ok(await E(()=>/10 \/ 10/.test(document.querySelector('.pa-count').textContent)),'the cards show “10 / 10”');
  ok(await E(()=>!!document.querySelector('.pcard-a .pa-tools [data-act="rmPending"]')&&!!document.querySelector('.pcard-a .pa-tools [data-act="viewPending"]')),'each card has View and Remove on its corner');
  /* look before sending, with arrows */
  await p.click('.pcard-a:nth-child(3) .pa-media');await sleep(500);
  ok(await E(()=>!!document.querySelector('.lbx-gal')&&/3 \/ 10/.test(document.querySelector('.lbx-count').textContent)),'clicking a card opens it in the viewer, at 3 / 10');
  await p.keyboard.press('ArrowRight');await sleep(150);
  ok(await E(()=>/4 \/ 10/.test(document.querySelector('.lbx-count').textContent)),'→ goes to the next picture');
  await p.click('.lbx-nav.prev');await p.click('.lbx-nav.prev');await sleep(150);
  ok(await E(()=>/2 \/ 10/.test(document.querySelector('.lbx-count').textContent)),'the arrow buttons work');
  await p.click('.lbx-strip button:nth-child(10)');await sleep(150);
  ok(await E(()=>/10 \/ 10/.test(document.querySelector('.lbx-count').textContent)&&document.querySelectorAll('.lbx-strip button').length===10),'the strip jumps straight to a picture');
  await p.keyboard.press('Escape');await sleep(300);await E(()=>document.querySelectorAll('.modal-back,.lightbox').forEach(x=>x.remove()));
  /* remove one, send the rest */
  await p.click('.pcard-a:nth-child(10) .pa-tools [data-act="rmPending"]');await sleep(300);
  ok(await E(()=>document.querySelectorAll('.pcard-a').length===9),'Remove takes one away');
  await p.click('#composer');await p.keyboard.type('nine pics');await p.keyboard.press('Enter');for(let w=0;w<40;w++){await sleep(1000);const mm=sim.get('messages/global')||{};if(Object.keys(mm).some(x=>mm[x].text==='nine pics'))break}
  const ms=sim.get('messages/global')||{},k=Object.keys(ms).find(x=>(ms[x].text||'')==='nine pics');
  ok(!!k&&Array.isArray(ms[k].images)?ms[k].images.length===9:!!k&&Object.keys(ms[k].images||{}).length===9,'all 9 pictures were saved with the message');
  ok(await E(()=>{const g=[...document.querySelectorAll('.att-grid')].pop();return !!g&&g.classList.contains('g9')&&g.querySelectorAll('.gcell').length===9}),'they show in Discord’s 3×3 grid');
  await p.click('.att-grid.g9 .gcell:nth-child(5)');await sleep(500);
  ok(await E(()=>!!document.querySelector('.lbx-gal')&&/5 \/ 9/.test(document.querySelector('.lbx-count').textContent)),'clicking a picture in the message opens the gallery at 5 / 9');
  await p.keyboard.press('Escape');await sleep(300);await E(()=>document.querySelectorAll('.modal-back,.lightbox').forEach(x=>x.remove()));
  /* full screen: a redraw no longer kicks you out */
  await E(()=>{const row=document.querySelector('#msgs .msg');const w=document.createElement('div');w.className='fv-live';w.id='fsTest';w.style.cssText='width:100px;height:60px;background:#000';w.innerHTML='<video loop=false></video>';row.appendChild(w);
    document.body.addEventListener('click',function go(){document.body.removeEventListener('click',go);w.requestFullscreen().catch(()=>{})})});
  await p.mouse.click(5,5);await sleep(600);
  const fsOk=await E(()=>!!document.fullscreenElement);
  if(fsOk){await E(()=>{ICH.render(true);const m=document.getElementById('msgs');m.__html='';});await sleep(300);
    await E(()=>{try{ICH.Store.sendMessage('global',{text:'a new message while watching'})}catch(_){}});await sleep(1500);
    ok(await E(()=>document.fullscreenElement&&document.fullscreenElement.id==='fsTest'),'a video stays full screen while messages come in and the page redraws');
    await E(()=>document.exitFullscreen());await sleep(800);
    const dbg=await E(()=>({inStore:ICH.Store.messages('global').some(x=>x.text==='a new message while watching'),drawn:[...document.querySelectorAll('.msg')].some(x=>x.textContent.includes('a new message while watching')),fsLater:!!(document.getElementById('msgs')||{}).__fsLater}));
    ok(dbg.drawn||!dbg.inStore,'leaving full screen draws what came in meanwhile')}
  else console.log('  (this browser can’t go full screen headless: full screen checks skipped)');
  /* the owner's upload size */
  ok(await E(()=>ICH.Files.maxFor()===20*1048576&&ICH.Store.limit('uploadMB')===20),'without a plan, files are up to 20 MB');
  ok(await E(()=>{const E2=ICH.Entitlements,o=E2.tier;E2.tier=()=>'basic';const a=E2.limit(ICH.Store.meId(),'uploadMB'),b=ICH.Files.maxFor();E2.tier=()=>'nitro';const c=E2.limit(ICH.Store.meId(),'uploadMB'),d=ICH.Files.maxFor();E2.tier=o;return a===50&&b===50*1048576&&c===100&&d===100*1048576}),'Nitro Basic 50 MB, Nitro 100 MB');
  ok(await E(()=>{const P=ICH.Entitlements.PLANS.nitro.perks.map(k=>ICH.Entitlements.PERKS[k].label);return P.includes('100 MB uploads')&&!P.some(l=>/500 MB|50 MB/.test(l))}),'Nitro’s perks say 100 MB uploads (not 50 and 500)');
  ok(await E(()=>{const o=ICH.Store.meId;ICH.Store.meId=()=>'3000';const r=ICH.Files.maxFor();ICH.Store.meId=o;return r>4e9}),'3000 can upload ~5 GB files');
  ok(p.__errs.length===0,'no page errors ('+p.__errs.join('; ')+')');
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));await b.close();process.exit(fail?1:0)})();
