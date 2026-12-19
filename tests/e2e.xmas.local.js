/* tests/e2e.xmas.local.js - Winterfest in ?mode=local (headless Chromium + Playwright).
 *   python3 -m http.server 8123   (in the site folder)      then:   NODE_PATH=$(npm root -g) node tests/e2e.xmas.local.js
 * Env ICH_URL (default http://127.0.0.1:8123/). Screenshots go to tests/screenshots/. */
'use strict';
const {chromium}=require('playwright');
const path=require('path');
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html?mode=local';
const OUT=path.join(__dirname,'screenshots');
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
async function login(p){await p.goto(URL0);await p.waitForSelector('#auUser');await p.fill('#auUser','aniitsuki');await p.fill('#auPass','demo1234');await p.click('button[type=submit]');await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:15000});await p.waitForTimeout(1800)}
const go=async(p,h)=>{await p.evaluate(x=>location.hash=x,h);await p.waitForTimeout(700)};
(async()=>{const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|ERR_CONNECTION|ERR_NAME|ERR_PROXY|ERR_FAILED/.test(m.text()))errs.push(m.text())});
  console.log('Winterfest local e2e');
  await login(p);
  /* sidebar */
  const nav=await p.$eval('.xmas-nav',e=>e.innerText).catch(()=>'');ok(/Christmas/.test(nav)&&/LIVE/.test(nav),'sidebar: Christmas button says LIVE');
  /* event page */
  await go(p,'#/christmas');
  ok(await p.$('.xm-hero')!=null,'event page: hero');
  ok(await p.$('.xm-meter')!=null,'event page: Snowball Meter');
  ok((await p.$$('.xm-tab')).length===10,'ten tabs (Today first, the Wheel, the v1.20 Shop, the v1.21.3 Settings)');
  ok(await p.$('.hol-top-btn')!=null,'v1.21.3: the Music button in the header');
  await p.click('.xm-tab[data-k="lb"]');await p.waitForTimeout(2500);
  ok(await p.evaluate(()=>document.querySelectorAll('.xm-prize').length===5&&/3,000/.test(document.querySelector('.xm-prizes').innerText)),'v1.21.3: the weekly prizes show on the leaderboard');
  ok(await p.evaluate(()=>/You’re #\d+ right now/.test(document.querySelector('.xm-prizes').innerText)),'…with what you’d win where you are');
  await p.click('.xm-pill[data-k="all"]');await p.waitForTimeout(600);
  ok(await p.evaluate(()=>document.querySelectorAll('.xm-prize').length===6&&/20,000/.test(document.querySelector('.xm-prizes').innerText)&&/Gold Snowflake/.test(document.querySelector('.xm-prizes').innerText)),'v1.21.3: the end-of-event prizes (20,000 Orbs + Gold Snowflake for #1)');
  await p.click('.xm-tab[data-k="music"],.hol-top-btn');await p.waitForTimeout(600);
  ok(await p.$('#holPanel')!=null,'v1.21.3: the Music button opens Winterfest → Settings');
  await p.evaluate(()=>{ICH.Xmas.tab='today';ICH.render()});await p.waitForTimeout(400);
  ok(await p.evaluate(()=>/How Winterfest works/.test(document.body.innerText)),'Today tab opens first');
  await p.evaluate(()=>{ICH.Xmas.tab='pass';ICH.render()});await p.waitForTimeout(500);
  ok((await p.$$('.xm-col')).length===100,'100 tiers on the track (50 + 50 bonus since v1.21)');
  ok(await p.evaluate(()=>/Get Gold/.test(document.querySelector('.xm-gold').innerText)),'Get Gold card');
  /* chat earns (local stand-in uses the same rules) */
  const sf0=await p.evaluate(()=>ICH.Xmas.view().sf);
  const ch=await p.evaluate(()=>{const c=ICH.Store.channels('s_ich').find(x=>x.name==='general'&&x.type!=='category');return c&&c.id});
  ok(!!ch,'local #general exists');
  await p.evaluate(c=>{const S=ICH.Store;S.sendMessage(c,{text:'hello there everyone this is fun'});S.sendMessage(c,{text:'hi'});S.sendMessage(c,{text:'too soon after the first one'})},ch);
  await p.waitForTimeout(300);
  ok(await p.evaluate(()=>ICH.Xmas.view().sf)===sf0+3,'one counted message: +3 (short and too-soon ones skipped)');
  /* level up: give the demo account enough to reach tier 12 */
  await p.evaluate(()=>{const L=ICH.Xmas.Local,s=L.state();s.u.sf=1000;L.save(s)});await p.waitForTimeout(600);
  ok(await p.evaluate(()=>[...document.querySelectorAll('.toast,.toasts *')].some(t=>/Tier \d+ reached/.test(t.innerText))),'level-up toast');
  ok(await p.evaluate(c=>ICH.Store.messages?ICH.Store.messages(c).some(m=>m.ephemeral&&/tier \d+ of the Christmas Pass/.test(m.text)):true,ch),'level-up line only you can see in chat');
  await go(p,'#/christmas');
  const can=await p.$$('.xm-cell.can');ok(can.length>0,'claimable tiers glow');
  ok(await p.evaluate(()=>!!document.querySelector('.xmas-nav .xm-navdot')),'red dot on the sidebar button');
  /* claim one */
  const orbs0=await p.evaluate(()=>ICH.Orbs.wallet().orbs);
  await p.click('.xm-cell.can .xm-claim');await p.waitForTimeout(600);
  ok(await p.evaluate(()=>ICH.Orbs.wallet().orbs)===orbs0+50,'claim tier 1: +50 Orbs');
  /* claim all */
  await p.click('[data-act="xmClaimAll"]');await p.waitForTimeout(800);
  ok(await p.evaluate(()=>ICH.Xmas.view().claimable)===0,'Claim all');
  ok(await p.evaluate(()=>ICH.Store.owns('np_wfpines')&&ICH.Store.owns('bb_wfxmas')),'free cosmetics land in the inventory');
  await p.screenshot({path:path.join(OUT,'xmas-pass-claimed.png')});
  /* Gold */
  await p.evaluate(()=>{const w=ICH.Orbs.wallet();ICH.IDB.put('wallet',Object.assign({},w,{orbs:2000}))});
  await p.click('[data-act="xmBuyGold"]');await p.waitForSelector('.modal [data-ok], .modal .btn.primary');await p.click('.modal .btn.primary');await p.waitForTimeout(900);
  ok(await p.evaluate(()=>ICH.Orbs.wallet().orbs)<=2000-1500+1000,'Gold costs 1,500 Orbs');
  ok(await p.evaluate(()=>ICH.Store.owns('deco_wfginger')&&ICH.Store.owns('th_wfcandy')),'Gold rewards already reached arrive at once');
  ok(await p.evaluate(()=>/Gold Pass unlocked/.test(document.querySelector('.xm-gold').innerText)),'Gold card flips to unlocked');
  /* preview modal */
  await p.click('.xm-cell[data-item="deco_wfginger"]');await p.waitForTimeout(500);
  ok(await p.$('.xm-pvcard .deco-wfginger')!=null,'try-on preview on your own avatar');
  await p.screenshot({path:path.join(OUT,'xmas-preview.png')});
  await p.keyboard.press('Escape');await p.waitForTimeout(300);
  /* advent */
  await p.evaluate(()=>{ICH.Xmas.tab='advent';ICH.render()});await p.waitForTimeout(400);
  const doors=await p.$$('.xm-door.can');ok(doors.length>=1,'an Advent door is ready');
  await doors[0].click();await p.waitForTimeout(1200);
  ok(await p.evaluate(()=>Object.keys(ICH.Xmas.view().adv||{}).length)===1,'door opened');
  ok((await p.$$('.xm-door.open')).length===1,'opened door shows its prize');
  await p.screenshot({path:path.join(OUT,'xmas-advent.png')});
  /* snowball from the right-click menu in the ICH server */
  await go(p,'#/server/s_ich/'+ch);await p.waitForTimeout(600);
  ok(await p.$('.xm-pin')!=null,'#general: pinned event card');
  ok(await p.$('#topbar .xm-topmeter')!=null,'#general: thin meter in the header');
  const other=await p.evaluate(()=>{const m=ICH.Store.messages(ICH.route.b).find(x=>x.authorId!==ICH.Store.meId()&&!x.sys&&!x.ephemeral);return m&&m.authorId});
  ok(!!other,'someone else posted in #general');
  await p.evaluate(id=>ICH.ctx.user(id,{clientX:400,clientY:300}),other);await p.waitForTimeout(300);
  const items=await p.$$eval('.menu .mi, .menu button, [role=menuitem]',els=>els.map(e=>e.innerText));
  ok(items.some(t=>/Throw Snowball/.test(t)),'right-click menu has ❄ Throw Snowball');
  const thr=await p.$('text=Throw Snowball');if(thr)await thr.click();await p.waitForTimeout(500);
  ok(await p.evaluate(()=>ICH.Xmas.view().snow.thrown)===1,'snowball thrown');
  await p.evaluate(id=>ICH.ctx.user(id,{clientX:400,clientY:300}),other);await p.waitForTimeout(200);const thr2=await p.$('text=Throw Snowball');if(thr2)await thr2.click();await p.waitForTimeout(400);
  ok(await p.evaluate(()=>ICH.Xmas.view().snow.thrown)===1,'the same person only once an hour');
  await p.keyboard.press('Escape');
  ok(await p.evaluate(()=>document.documentElement.classList.contains('xm-on')),'holiday effects on');
  await p.screenshot({path:path.join(OUT,'xmas-general.png')});
  /* the menu outside ICH has no snowball */
  await go(p,'#/friends');await p.evaluate(id=>ICH.ctx.user(id,{clientX:400,clientY:300}),other);await p.waitForTimeout(200);
  ok(!(await p.$$eval('.menu',els=>els.map(e=>e.innerText).join(' '))).includes('Throw Snowball'),'no snowballs outside the ICH server');await p.keyboard.press('Escape');
  /* chat bubble */
  await go(p,'#/christmas');await p.evaluate(()=>{ICH.Xmas.tab='pass';ICH.render()});await p.waitForTimeout(300);
  await p.click('[data-act="xmBubble"][data-k="wfxmas"]');await p.waitForTimeout(300);
  ok(await p.evaluate(()=>ICH.Store.me().bubble==='wfxmas'),'Christmas bubble switched on');
  await go(p,'#/server/s_ich/'+ch);await p.evaluate(c=>ICH.Store.sendMessage(c,{text:'merry christmas to all of you'}),ch);await p.waitForTimeout(500);
  ok(await p.$('.msg.bb-wfxmas')!=null,'my messages get the Christmas bubble');
  /* :wf emoji render */
  await p.evaluate(()=>{const S=ICH.Store;const c=ICH.route.b;S.sendMessage(c,{text:'look at my tree :wftree: nice right'})});await p.waitForTimeout(400);
  ok(await p.$('.msg .wfemo')!=null,':wftree: renders as the event emoji');
  /* settings: holiday effects off */
  await p.evaluate(()=>{const a=ICH.Store.pref('appearance',{});ICH.Store.setPref?ICH.Store.setPref('appearance',Object.assign({},a,{holiday:false})):null});
  await go(p,'#/settings/appearance');await p.waitForTimeout(500);
  ok(await p.evaluate(()=>/Holiday effects/.test(document.body.innerText)),'Settings → Appearance → Holiday effects');
  /* shop never sells event items; Gift Inventory shows them */
  await go(p,'#/shop');ok(await p.evaluate(()=>!(ICH.Shop&&ICH.Shop.items||[]).some(i=>/_wf/.test(i.id))),'event items are not in the shop');
  await go(p,'#/settings/gifts');await p.waitForTimeout(400);
  ok(await p.evaluate(()=>/Winterfest 2026/.test(document.body.innerText)),'Gift Inventory shows Winterfest items');
  await p.screenshot({path:path.join(OUT,'xmas-gift-inventory.png')});
  /* profile editor: owned event deco is offered */
  await p.evaluate(()=>ICH.Profile.openEditor());await p.waitForTimeout(600);
  await p.click('[data-act="eSec"][data-id="avatar"]');await p.waitForTimeout(400);
  ok(await p.evaluate(()=>!!document.querySelector('[data-act="pick"][data-v="wfginger"]')&&!document.querySelector('[data-act="pick"][data-v="wfsleigh"]')),'Edit Profile shows the event decorations you own (and not the others)');
  await p.keyboard.press('Escape');
  /* quests banner */
  await go(p,'#/quests');ok(await p.$('.xm-qbanner')!=null,'Quests page links to the event');
  /* recap after the end */
  await p.evaluate(()=>{ICH.Xmas.live={start:Date.now()-30*864e5,end:Date.now()-864e5};ICH.render()});await go(p,'#/christmas');
  ok(await p.evaluate(()=>/Thanks for celebrating/.test(document.body.innerText)),'after the end: the thank-you recap');
  ok(await p.evaluate(()=>/THANKS/.test(document.querySelector('.xmas-nav').innerText)),'sidebar during the recap');
  await p.screenshot({path:path.join(OUT,'xmas-recap.png')});
  await p.evaluate(()=>{ICH.Xmas.live={start:Date.now()-60*864e5,end:Date.now()-20*864e5};ICH.render()});await p.waitForTimeout(400);
  ok(await p.$('.xmas-nav')==null,'two weeks after: the button hides itself');
  await p.evaluate(()=>{ICH.Xmas.live=null;ICH.render()});
  /* v1.18 the Christmas Wheel (local stand-in: same need / gap, the spin time picks the slot) */
  { const W=await p.evaluate(()=>ICH.XMAS.EVENT.wheel);
    await p.evaluate(n=>{const L=ICH.Xmas.Local,s=L.state();s.u.wh2={h:ICH.XMAS.hourKey(Date.now()),n,last:0};L.save(s)},W.need-1);
    await go(p,'#/christmas');await p.evaluate(()=>{ICH.Xmas.tab='wheel';ICH.render()});await p.waitForTimeout(400);
    ok(await p.$('#xmWheelBtn')==null&&/1 more message to unlock/.test(await p.evaluate(()=>document.body.innerText)),'wheel: locked one message short');
    await p.evaluate(c=>ICH.Store.sendMessage(c,{text:'the fifteenth message this hour'}),ch);await p.waitForTimeout(300);
    await p.evaluate(()=>{ICH.Xmas.tab='wheel';ICH.render()});await p.waitForTimeout(300);
    ok(await p.$('#xmWheelBtn:not([disabled])')!=null,'wheel: unlocked after the 15th message');
    await p.click('#xmWheelBtn');await p.waitForTimeout(5400);
    const v=await p.evaluate(()=>ICH.Xmas.view().wheel);
    ok(v.spun&&v.kz===1&&v.last&&v.hist.length===1,'wheel: spun once ('+(v.last&&v.last.prize)+')');
    ok(await p.$('.xw-win')!=null,'wheel: the prize window');
    await p.keyboard.press('Escape');
    const r=await p.evaluate(()=>ICH.Xmas.Local.call('wheelSpin'));ok(!r.ok&&r.reason==='wspun','wheel: once per hour');
    await p.screenshot({path:path.join(OUT,'xmas-local-wheel.png')}) }
  ok(!errs.length,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  await b.close();
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}
})().catch(e=>{console.error(e);process.exit(1)});
