/* tests/e2e.holiday.js - v1.21.3 holiday music (js/holiday/): shuffle without repeats, crossfades, fading out when the
 *   tab is hidden or another sound plays, on/off + volume saved per holiday, the Winterfest Settings panel.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.holiday.js */
'use strict';
const {chromium}=require('playwright');
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html?mode=local';
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function login(p){await p.goto(URL0);await p.waitForSelector('#auUser');await p.fill('#auUser','aniitsuki');await p.fill('#auPass','demo1234');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:20000});await sleep(1500)}
const D=p=>p.evaluate(()=>ICH.HolidayMusic._debug());
const waitFor=async(p,fn,ms)=>{const t=Date.now();while(Date.now()-t<(ms||8000)){if(await p.evaluate(fn))return true;await sleep(150)}return false};
(async()=>{console.log('holiday music e2e');
  /* 1. a browser that lets pages play sound */
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[],bad=[];p.on('pageerror',e=>errs.push(e.message));p.on('response',r=>{if(/holiday\//.test(r.url())&&r.status()>=400)bad.push(r.status()+' '+r.url())});
  await login(p);
  ok(await p.evaluate(()=>ICH.Holidays.current()==='christmas'),'Christmas is the holiday on now');
  ok(await p.evaluate(()=>ICH.Holidays.get('christmas').songs.length===9),'9 songs in the Christmas playlist');
  ok(await waitFor(p,()=>{const d=ICH.HolidayMusic._debug();return d.playing&&d.gain>0.95},9000),'music starts and fades in (on by default)');
  let d=await D(p);ok(/holiday\/christmas\/0\d-.+\.mp3$/.test(d.src||'')&&d.src.startsWith('http://127.0.0.1'),'plays the site’s own file: '+d.src);
  ok(d.ctx==='running','Web Audio fades (context running)');
  ok(await p.evaluate(()=>!document.hidden),'page visible');
  /* 2. the round: every song once before any repeats */
  const seq=[d.cur];for(let k=0;k<8;k++){await p.evaluate(()=>ICH.HolidayMusic.next());await sleep(350);seq.push((await D(p)).cur)}
  ok(new Set(seq).size===9,'9 songs in a row, no repeats: '+seq.join(','));
  ok((await D(p)).bag.length===0,'the round is used up');
  await p.evaluate(()=>ICH.HolidayMusic.next());await sleep(400);d=await D(p);
  ok(d.cur!==seq[8],'a new round doesn’t start with the song that just played');ok(d.bag.length===8,'new round: 8 left');
  /* 3. crossfade at the end of a song */
  await sleep(2500);const before=(await D(p)).cur;
  await p.evaluate(()=>ICH.HolidayMusic._seek(-5.5));
  ok(await waitFor(p,()=>ICH.HolidayMusic._debug().decks>=2,5000),'the next song loads and overlaps (crossfade)');
  const mid=await p.evaluate(async()=>{await new Promise(r=>setTimeout(r,2400));return ICH.HolidayMusic._debug()});
  ok(mid.cur!==before&&mid.gain>0.05&&mid.gain<0.999,'mid-crossfade: new song part-way up ('+(mid.gain||0).toFixed(2)+')');
  ok(await waitFor(p,()=>{const d=ICH.HolidayMusic._debug();return d.decks===1&&d.gain>0.99},6000),'after the crossfade only the new song plays');
  /* 4. leaving the tab: fade out, pause; back: fade in where it stopped */
  await sleep(1500);
  const setHidden=h=>p.evaluate(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))},h);
  const cur0=(await D(p)).cur;await setHidden(true);
  const fading=await p.evaluate(async()=>{await new Promise(r=>setTimeout(r,350));return ICH.HolidayMusic._debug().gain});
  ok(fading>0.02&&fading<0.98,'fading out, not cut off ('+fading.toFixed(2)+')');
  ok(await waitFor(p,()=>!ICH.HolidayMusic._debug().playing&&ICH.HolidayMusic._debug().gain<0.01,3000),'silent and paused when the tab is hidden');
  await sleep(600);const pos=await p.evaluate(()=>ICH.HolidayMusic.time().t);await sleep(1500);
  ok(Math.abs(await p.evaluate(()=>ICH.HolidayMusic.time().t)-pos)<0.05,'the song really stops (doesn’t run on silently)');
  await setHidden(false);
  ok(await waitFor(p,()=>{const d=ICH.HolidayMusic._debug();return d.playing&&d.gain>0.95},4000),'back on the tab: fades back in');
  d=await D(p);ok(d.cur===cur0,'same song as before');ok(Math.abs(await p.evaluate(()=>ICH.HolidayMusic.time().t)-pos)<3.5,'from where it stopped');
  /* 5. another sound (a 2-minute audio clip) pauses the music; a short ping doesn't */
  await p.evaluate(()=>{window.__a=new Audio('holiday/christmas/04-merry-little-christmas.mp3');window.__a.volume=.01;return window.__a.play()});
  ok(await waitFor(p,()=>ICH.HolidayMusic.held().includes('media')&&!ICH.HolidayMusic._debug().playing,4000),'another audio clip playing: music waits');
  await p.evaluate(()=>window.__a.pause());
  ok(await waitFor(p,()=>ICH.HolidayMusic._debug().playing&&!ICH.HolidayMusic.held().length,4000),'clip paused: music comes back');
  /* 6. on/off and volume are saved per holiday */
  await p.evaluate(()=>{ICH.Xmas.tab='set';location.hash='#/christmas'});await sleep(900);await p.evaluate(()=>ICH.render());await sleep(500);
  ok(await p.$('#holPanel')!=null,'Winterfest → Settings shows the music panel');
  ok((await p.$$('.hol-song')).length===9,'all 9 songs listed');
  ok(await p.evaluate(()=>document.querySelector('.hol-song.on')!=null),'the playing song is highlighted');
  await p.click('#holPanel .switch');await sleep(300);
  ok(await waitFor(p,()=>!ICH.HolidayMusic._debug().playing,3000),'switch off: music fades out');
  ok(await p.evaluate(()=>ICH.Store.pref('hol',{}).christmas.on===false),'off is saved (hol.christmas.on = false)');
  ok(await p.evaluate(()=>document.querySelector('#holPanel').classList.contains('off')),'panel shows it’s off');
  await p.click('.hol-song:nth-child(4)');
  ok(await waitFor(p,()=>{const d=ICH.HolidayMusic._debug();return d.playing&&d.cur===3},4000),'picking a song turns it back on and plays that song');
  ok(await p.evaluate(()=>ICH.Store.pref('hol',{}).christmas.on===true),'on is saved');
  await p.$eval('#holVol',e=>{e.value=70;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))});await sleep(200);
  ok(await p.evaluate(()=>ICH.Store.pref('hol',{}).christmas.vol===70),'volume is saved (70)');
  const shot=require('path').join(__dirname,'screenshots','holiday-music.png');await p.screenshot({path:shot});
  /* prev: goes back to the song before */
  await p.evaluate(()=>ICH.HolidayMusic.prev());await sleep(500);
  ok((await D(p)).cur!==3,'previous goes back');
  /* 7. Settings -> Appearance has the switch too */
  await p.evaluate(()=>location.hash='#/settings/appearance');await sleep(800);
  ok(await p.evaluate(()=>/Christmas music/.test(document.body.innerText)),'Settings → Appearance → Holiday: Christmas music switch');
  ok(bad.length===0,'every song file loads '+bad.join(' '));
  ok(errs.length===0,'no page errors '+errs.join(' | '));
  await b.close();
  /* 8. a browser that blocks sound until you click: it waits for the click, then starts */
  const b2=await chromium.launch();const p2=await (await b2.newContext({viewport:{width:1000,height:800}})).newPage();const e2=[];p2.on('pageerror',e=>e2.push(e.message));
  await login(p2);await p2.reload();await p2.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:20000}).catch(()=>{});await sleep(2500);
  const signedIn=await p2.evaluate(()=>!!(window.ICH&&ICH.Store&&ICH.Store.meId()));ok(signedIn,'still signed in after a reload');
  /* Chrome sometimes keeps the sign-in click across a same-site reload; then it may play straight away */
  const allowed=await waitFor(p2,()=>{const d=ICH.HolidayMusic._debug();return ICH.HolidayMusic.needsTap()||(d.ctx==='running'&&d.gain>0.5)},8000);
  const st2=await p2.evaluate(()=>({tap:ICH.HolidayMusic.needsTap(),g:ICH.HolidayMusic._debug().gain}));
  ok(allowed&&(st2.tap?st2.g<0.01:true),'before any click: silent and waiting, or already allowed by the browser ('+JSON.stringify(st2)+')');
  await p2.mouse.click(500,400);
  ok(await waitFor(p2,()=>{const d=ICH.HolidayMusic._debug();return d.playing&&d.gain>0.9&&d.ctx==='running'},5000),'after one click it fades in');
  ok(e2.length===0,'no page errors (blocked browser) '+e2.join(' | '));
  await b2.close();
  console.log(pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
