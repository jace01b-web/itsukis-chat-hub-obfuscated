/* tests/e2e.v1212.js - v1.21.2: decorations keep their colours (own gradient ids), profile cards leave room for them,
 *   phone layout (centred profile card, message box, chat bubble bar), Lite mode keeps animations, lag watchdog.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.v1212.js */
'use strict';
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const T0=Date.now()-3600e3,DAY=864e5;
const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},roles:{},ich2:{private:{},users:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
for(const [id,n] of Object.entries({101:'alice',102:'bob'})){s.users[id]={username:n,createdAt:T0-90*DAY,style:{displayName:n,customStatus:'hello there friend'}};s.idToUid[id]='u'+id;s.uidToId['u'+id]=+id;s.usernames[n]=+id;s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'};
  s.ich2.users[id]={deco:'wfantlers',bubble:'wfxmas',frame:'wfgold',effect:'snow',nameplate:'wflights'}}
for(let i=0;i<10;i++)s.messages.global['-M'+i]={senderId:i%2?101:102,at:T0+i*6e4,text:'message '+i};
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
/* does the gradient behind url(#...) in a live decoration resolve to an element inside that same svg? */
const gradsOk=p=>p.evaluate(()=>{const svgs=[...document.querySelectorAll('.deco svg')];if(!svgs.length)return false;
  return svgs.every(sv=>[...sv.querySelectorAll('[fill^="url(#"],[stroke^="url(#"]')].every(e=>['fill','stroke'].every(a=>{const m=/url\(#([^)]+)\)/.exec(e.getAttribute(a)||'');if(!m)return true;const g=document.getElementById(m[1]);return g&&sv.contains(g)})))});
(async()=>{const b=await chromium.launch();console.log('v1.21.2 e2e');
  /* ---------- phone ---------- */
  const m=await open(b,{viewport:{width:360,height:800},deviceScaleFactor:2,isMobile:true,hasTouch:true},true);
  ok(await m.evaluate(()=>/^1\.21\.[2-9]$/.test(ICH.VERSION)),'version 1.21.x');
  ok(await m.evaluate(()=>{const a=ICH.Decos.svg('wfantlers'),c=ICH.Decos.svg('wfantlers'),ids=s=>(s.match(/\sid="[^"]+"/g)||[]);return ids(a).length>0&&ids(a).every(x=>!ids(c).includes(x))}),'every copy of a decoration has its own gradient ids');
  ok(await m.evaluate(()=>{const s=ICH.Decos.svg('wfantlers');return (s.match(/url\(#([^)]+)\)/g)||[]).every(u=>s.includes('id="'+u.slice(5,-1)+'"'))}),'…and its url(#…) paints point at its own gradients');
  const avs=await m.$$('.msg .av');await avs[avs.length-1].click();await sleep(1400);await m.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));
  ok(await m.evaluate(()=>!!document.querySelector('.popout.profilepop .deco svg')),'tapping an avatar opens the profile card with the live decoration');
  ok(await gradsOk(m),'the profile card decoration paints with its own colours (not black outlines)');
  ok(await m.evaluate(()=>{const c=document.querySelector('.popout.profilepop').getBoundingClientRect();return Math.abs((c.left+c.right)/2-180)<3&&c.width>=330}),'on a phone the profile card is centred and full width');
  ok(await m.evaluate(()=>{const pp=document.querySelector('.popout.profilepop'),inn=pp.querySelector('.pp-in')||pp,c=inn.getBoundingClientRect(),sv=pp.querySelector('.pc-av .deco svg');
    const r=[...sv.querySelectorAll('path,circle,ellipse')].map(e=>e.getBoundingClientRect()).reduce((a,x)=>({t:Math.min(a.t,x.top),l:Math.min(a.l,x.left)}),{t:1e9,l:1e9});return r.t>=c.top+4&&r.l>=c.left+4}),'the antlers fit inside the card (not cut off at the top or under the frame)');
  ok(await m.evaluate(()=>{const a=[...document.querySelectorAll('.popout .deco svg *')].map(e=>getComputedStyle(e)).filter(c=>c.animationName!=='none');return a.length>0&&a.every(c=>c.animationPlayState==='running')}),'Lite mode: the decoration on a profile card moves');
  ok(await m.evaluate(()=>{const f=document.querySelector('.popout .fx');return !!f&&!f.dataset.fxStatic}),'Lite mode: the profile effect plays (not one still frame)');
  ok(await m.evaluate(()=>{const s=document.querySelector('.popout .fx').__fx;return !!s&&s.keep}),'on a phone an open profile keeps its effect playing (not just 10 s)');
  await m.evaluate(()=>{const s=document.querySelector('.popout .fx').__fx;s.until=performance.now()-1});await sleep(400);
  ok(await m.evaluate(()=>{const s=document.querySelector('.popout .fx').__fx;return s.until>performance.now()}),'…it is still playing after its first 10 s');
  await m.keyboard.press('Escape');await m.mouse.click(5,790);await sleep(500);await m.evaluate(()=>document.querySelectorAll('.popout').forEach(x=>x.remove()));
  ok(await m.evaluate(()=>{const t=document.querySelector('#composer');return t.getBoundingClientRect().width>=140}),'the message box has room to type on a phone');
  ok(await m.evaluate(()=>getComputedStyle(document.querySelector('.cin .cgift')).display==='none'),'…the gift button moved out of the message box');
  await m.click('.cplus');await sleep(400);ok(await m.evaluate(()=>[...document.querySelectorAll('.menu button,.menu [role=menuitem]')].some(b=>/Send a Gift/.test(b.textContent))),'…into the + menu');
  await m.keyboard.press('Escape');await sleep(200);
  ok(await m.evaluate(()=>{const msg=[...document.querySelectorAll('.msg[class*=" bb-wf"]:not(.grouped)')][0];if(!msg)return false;const bar=parseFloat(getComputedStyle(msg,'::after').left),av=msg.querySelector('.mgut .av');
    const d=av.querySelector('.deco').getBoundingClientRect(),mr=msg.getBoundingClientRect();return mr.left+bar+3<=d.left+1}),'chat bubble bar sits clear of the avatar decoration');
  ok(await m.evaluate(()=>{const sl=document.querySelector('.xm-snowlayer');return !document.documentElement.classList.contains('xm-on')||(!!sl&&sl.children.length===8)}),'Lite mode: the Winterfest snowfall is back (8 flakes instead of 14)');
  ok(await m.evaluate(()=>document.documentElement.classList.contains('mo-smooth')),'phones get smooth animations (mo-smooth)');
  ok(m.__errs.length===0,'no page errors on the phone ('+m.__errs.join('; ')+')');
  /* ---------- Chromebook (Lite) ---------- */
  const c=await open(b,{viewport:{width:1366,height:768},userAgent:'Mozilla/5.0 (X11; CrOS x86_64 15917.71.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'},'null');
  ok(await c.evaluate(()=>document.documentElement.classList.contains('lite')&&!document.documentElement.classList.contains('anim-still')),'a Chromebook gets Lite mode, with animations on');
  await c.mouse.move(700,300);await sleep(150);await c.mouse.move(705,305);await sleep(600);
  ok(await c.evaluate(()=>document.documentElement.classList.contains('mo-smooth')),'Lite: smooth animations are on (mo-smooth)');
  ok(await c.evaluate(()=>{const b=document.querySelector('.mrow .npbg.mo-vis>.npm>b');if(!b)return false;const st=getComputedStyle(b);
    return /^np-s(lide|-)/.test(st.animationName)&&st.animationPlayState==='running'&&getComputedStyle(document.querySelector('.mrow .npbg'),'::before').display==='none'}),'Lite: nameplates on screen slide all the time, drawn by the graphics card (transform, not repaint)');
  await c.evaluate(()=>{const x=document.querySelector('.mrow').parentElement;x.dispatchEvent(new Event('scroll'))});await sleep(60);   /* the test server has 2 members, so the list can't really scroll */
  ok(await c.evaluate(()=>{const h=document.querySelectorAll('.mo-hold');return h.length>0&&[...h].every(e=>e.classList.contains('npbg'))}),'while the member list scrolls, its nameplates hold still');
  await sleep(500);ok(await c.evaluate(()=>document.querySelectorAll('.mo-hold').length===0),'…and move again once scrolling stops');
  ok(await c.evaluate(()=>document.querySelectorAll('.msg .deco img.deco-i').length>0&&!document.querySelector('.msg:not(:hover) .deco svg')),'Lite: chat decorations are pictures until you point at them (nothing repaints)');
  await c.mouse.move(700,300);await sleep(150);await c.mouse.move(705,305);await sleep(150);   /* a headless page has no focus: without a pointer it counts as "away" and everything rests */
  await c.locator('.msg .mgut .av').last().hover();await sleep(300);
  const tAt=()=>c.evaluate(()=>{const sv=document.querySelector('.msg .deco svg');if(!sv)return -1;const a=sv.getAnimations({subtree:true});return a.length?a[0].currentTime:-1});
  {const t1=await tAt();await sleep(400);const t2=await tAt();ok(t1>=0&&t2>t1,'Lite: pointing at a chat avatar makes its decoration move (stepped, '+Math.round(t2-t1)+' ms in 400 ms)')}
  ok(await c.evaluate(()=>ICH.Motion.budget().decos>0),'…stepped by the decoration ticker (15 a second on Lite)');
  ok(await gradsOk(c),'…in its real colours');
  /* the watchdog */
  await c.evaluate(()=>{window.__busy=1;window.__ms=45;const f=()=>{const t=performance.now();while(performance.now()-t<window.__ms);if(window.__busy)requestAnimationFrame(f)};requestAnimationFrame(f)});
  await c.waitForFunction(()=>ICH.Motion.level()>=1,null,{timeout:40000}).catch(()=>{});
  ok(await c.evaluate(()=>ICH.Motion.level()>=1&&document.documentElement.classList.contains('anim-calm')),'the lag watchdog calms animations down when the page stutters');
  /* v1.21.4: ~20 fps only calms; stopping needs a crawl (under 12 fps) */
  await c.evaluate(()=>window.__ms=100);
  await c.waitForFunction(()=>ICH.Motion.level()>=2,null,{timeout:50000}).catch(()=>{});
  ok(await c.evaluate(()=>document.documentElement.classList.contains('anim-still')),'…and stops them if it crawls (under 12 fps)');
  await c.evaluate(()=>{window.__busy=0});
  await c.evaluate(()=>location.hash='#/settings/accessibility');await sleep(1200);
  ok(await c.evaluate(()=>!!document.querySelector('[data-act="motionReset"]')),'Settings says so and offers to turn them back on');
  await c.click('[data-act="motionReset"]');await sleep(500);
  ok(await c.evaluate(()=>ICH.Motion.level()===0&&!document.documentElement.classList.contains('anim-calm')),'…which turns them back on');
  await c.evaluate(()=>ICH.setAppearance({autoCalm:false}));await c.evaluate(()=>{window.__busy=1;window.__ms=45;const f=()=>{const t=performance.now();while(performance.now()-t<window.__ms);if(window.__busy)requestAnimationFrame(f)};requestAnimationFrame(f)});
  await sleep(26000);ok(await c.evaluate(()=>ICH.Motion.level()===0),'with “Stop lag automatically” off, the watchdog leaves animations alone');
  await c.evaluate(()=>{window.__busy=0;ICH.setAppearance({autoCalm:true})});
  ok(c.__errs.length===0,'no page errors on the Chromebook ('+c.__errs.join('; ')+')');
  /* ---------- desktop (not Lite) ---------- */
  const d=await open(b,{viewport:{width:1440,height:900}},false);await d.mouse.move(700,300);await sleep(150);await d.mouse.move(705,305);await sleep(150);
  ok(await d.evaluate(()=>!document.documentElement.classList.contains('lite')&&!document.documentElement.classList.contains('anim-calm')),'desktop (not Lite): nothing is calmed down');
  ok(await d.evaluate(()=>!document.documentElement.classList.contains('mo-smooth')&&document.documentElement.classList.contains('mo-np')),'desktop with a mouse: not the phone/Lite mode, but sliding nameplates are on (v1.21.3)');
  await d.mouse.move(5,5);await sleep(300);
  ok(await d.evaluate(()=>{const b=document.querySelector('.mrow .npbg.mo-vis>.npm>b');if(!b)return false;const st=getComputedStyle(b);return /^np-s/.test(st.animationName)&&st.animationPlayState==='running'}),'desktop: nameplates on screen move without pointing at them (v1.21.3)');
  ok(await d.evaluate(()=>{const n=document.querySelector('.mrow .npbg');return getComputedStyle(n,'::before').display==='none'}),'desktop: the old repainting drift is off');
  ok(d.__errs.length===0,'no page errors on desktop');
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));await b.close();process.exit(fail?1:0)})();
