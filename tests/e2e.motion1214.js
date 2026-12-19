/* tests/e2e.motion1214.js - v1.21.4 animations on PCs: a steady 30 fps (frame limiter / screen sharing) is NOT lag, real
 *   stutter calms animations and they come back when it's smooth again, and the computer's "reduce animations" setting
 *   only counts with Settings > Accessibility > Sync with computer.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.motion1214.js */
'use strict';
const {chromium}=require('playwright');
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html?mode=local';
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function login(p){await p.goto(URL0);await p.waitForSelector('#auUser');await p.fill('#auUser','aniitsuki');await p.fill('#auPass','demo1234');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:20000});await sleep(1200)}
/* replaces the page's frames: every frame takes gap(i) ms */
const frames=(p,kind)=>p.evaluate(kind=>{window.__fi=0;const gap=kind==='cap30'?()=>33.4:kind==='hitch'?i=>(i%6===5?140:16.7):kind==='crawl'?()=>110:()=>16.7;
  window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),gap(window.__fi++))},kind);
const lvl=p=>p.evaluate(()=>ICH.Motion.level());
(async()=>{console.log('animations on PCs e2e (v1.21.4)');
  const b=await chromium.launch();
  /* 1. Windows "Animation effects" off (prefers-reduced-motion: reduce) */
  const ctx=await b.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await login(p);
  ok(await p.evaluate(()=>ICH.VERSION==='1.21.4'),'version 1.21.4');
  ok(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),'(the computer asks for less motion)');
  ok(await p.evaluate(()=>!document.documentElement.classList.contains('reduce-motion')),'animations stay on anyway (it used to stop them all)');
  await p.evaluate(()=>ICH.setAppearance({motionSync:true}));await sleep(300);
  ok(await p.evaluate(()=>document.documentElement.classList.contains('reduce-motion')),'Sync with computer on: now it follows the computer');
  await p.evaluate(()=>ICH.setAppearance({motionSync:false}));await sleep(300);
  ok(await p.evaluate(()=>!document.documentElement.classList.contains('reduce-motion')),'off again: animations back');
  await p.evaluate(()=>ICH.setAppearance({reduceMotion:true}));await sleep(300);
  ok(await p.evaluate(()=>document.documentElement.classList.contains('reduce-motion')),'the site’s own Reduced Motion switch still works');
  await p.evaluate(()=>ICH.setAppearance({reduceMotion:false}));
  await p.evaluate(()=>location.hash='#/settings/accessibility');await sleep(800);
  ok(await p.evaluate(()=>/Sync with computer/.test(document.body.innerText)&&/asking for less motion right now/.test(document.body.innerText)),'Settings → Accessibility shows Sync with computer, and that the computer asks for less motion');
  /* CSS follows the site's switch, not the computer: a nameplate's animation runs */
  await p.evaluate(()=>location.hash='#/channels/@me');await sleep(800);
  const anim=await p.evaluate(()=>{const el=document.querySelector('.npbg>.npm,.npbg i,.npbg');if(!el)return 'none';const cs=getComputedStyle(el);return cs.animationName+'|'+getComputedStyle(el,'::before').animationName});
  ok(anim==='none'||!/^none\|none$/.test(anim),'nameplate animations aren’t switched off by the computer setting ('+anim+')');
  /* 2. the watchdog: a steady 30 fps is fine */
  await frames(p,'cap30');await p.evaluate(()=>ICH.Motion.reset());await sleep(21000);
  ok(await lvl(p)===0,'steady 30 fps for 20 s (frame limiter / screen sharing): animations stay on (fps '+JSON.stringify(await p.evaluate(()=>ICH.Motion.last))+')');
  /* real stutter calms them */
  await frames(p,'hitch');await sleep(16000);
  ok(await lvl(p)===1,'real stutter (a 140 ms hitch every 6 frames): calmed (level '+await lvl(p)+')');
  ok(await p.evaluate(()=>!document.documentElement.classList.contains('anim-still')),'…but not stopped (it isn’t crawling)');
  /* smooth again: they come back */
  await frames(p,'smooth');await sleep(17000);
  ok(await lvl(p)===0,'smooth again: animations come back by themselves (level '+await lvl(p)+')');
  /* crawling: calm, then stop */
  await frames(p,'crawl');await sleep(32000);
  ok(await lvl(p)===2,'crawling at 9 fps: stopped (level '+await lvl(p)+')');
  await frames(p,'smooth');await sleep(40000);
  ok(await lvl(p)<2,'…and back once it’s smooth (level '+await lvl(p)+')');
  /* nothing kept after a reload */
  await p.evaluate(()=>ICH.Motion.set(2));await p.reload();await p.waitForFunction(()=>window.ICH&&ICH.ready).catch(()=>{});await sleep(1500);
  ok(await p.evaluate(()=>ICH.Motion.level()===0&&!document.documentElement.classList.contains('anim-still')),'a reload starts with animations on');
  ok(errs.length===0,'no page errors '+errs.join(' | '));
  await b.close();console.log(pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
