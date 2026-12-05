/* tests/e2e.fbonly.js - v1.13 end to end with NO backend: the page talks to a fake Firebase whose every read and write
 * goes through the real firebase/rules.json (tests/rulesim.js), so anything the rules would refuse fails here too.
 *   python3 -m http.server 8123   (in the site folder)      then:   NODE_PATH=$(npm root -g) node tests/e2e.fbonly.js */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const X=require('../api/_xmas_config.js'),E=X.EVENT;
const RULES=JSON.parse(fs.readFileSync(path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+(process.env.ICH_PAGE||'index.html');
const OUT=path.join(__dirname,'screenshots');
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5;
function seed(){const users={3000:'suki',101:'alice',102:'bob',103:'carol'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{103:1},ich2:{orbs:{101:{n:2000},102:{n:100}},private:{}},messages:{global:{'-Mold00000000001':{senderId:102,at:T0-3600e3,text:'hello from bob earlier today'}}},
    sec:{cfg:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  return s}
const sim=makeSim(RULES,seed());
const denials=[];
/* queries on plain data, the way the SDK does them */
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
async function openPage(b,user){const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;p.__user=user;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now())){return {__denied:true}}return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'},'bob@itsuki.local':{uid:'u102',pw:'pw123456'},'suki@itsuki.local':{uid:'u3000',pw:'pw123456'},'carol@itsuki.local':{uid:'u103',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  let backendCalls=0;await p.route(/\/api\/z/,r=>{backendCalls++;return r.abort()});p.__backend=()=>backendCalls;
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
const go=async(p,h)=>{await p.evaluate(x=>location.hash=x,h);await sleep(900)};
const toasts=p=>p.evaluate(()=>[...document.querySelectorAll('#toasts .toast')].map(t=>t.innerText).join(' | '));
(async()=>{const b=await chromium.launch();
  console.log('Firebase-only e2e (every read and write checked by firebase/rules.json)');
  /* 3000 first: writes the reward table the rules read */
  const ps=await openPage(b,'suki');await sleep(3000);
  ok(sim.get('xmas/rw/f1')&&sim.get('xmas/rw/f1').o===50&&sim.get('xmas/rw/d1'),'3000’s page writes the reward table');
  ok(await ps.evaluate(()=>ICH.Guard.off()),'no backend configured');
  const p=await openPage(b,'alice');
  /* login reward */
  await go(p,'#/christmas');await sleep(5000);
  ok((sim.get('xmas/u/101')||{}).sl===10,'daily login: +10 (rule-checked)');
  ok(await p.evaluate(()=>ICH.Xmas.view().sf)===10,'the page shows it');
  ok(await p.evaluate(()=>!/catch up soon/i.test(document.body.innerText)),'no “catch up soon” banner');
  await p.screenshot({path:path.join(OUT,'fbonly-pass.png')});
  /* chat */
  await go(p,'#/server/ich/global');
  await p.evaluate(()=>ICH.Store.sendMessage('global',{text:'merry christmas everyone in here'}));await sleep(2500);
  ok((sim.get('xmas/u/101')||{}).sc===2,'a real message: +2 Snowflakes');
  ok(sim.get('xmas/mt/'+X.weekKey(Date.now())+'/101')===2,'…and it pushes the Snowball Meter');
  await p.evaluate(()=>ICH.Store.sendMessage('winter',{text:'snow day plans for everyone'}));await sleep(2000);
  ok((sim.get('xmas/u/101')||{}).sc===2,'30-second gap: the next one isn’t counted');
  ok((sim.get('xmas/u/101').x.c||{}).win===1,'…but #winter-chat quest progress is');
  ok(!(await toasts(p)).includes('could not be sent'),'chat works with no backend');
  /* 3000 grants Snowflakes from Owner Tools (rule: only 3000) */
  await go(ps,'#/settings/owner');await sleep(2000);
  let r=await ps.evaluate(()=>ICH.XmasFB.call('oGrant',{target:'101',sf:1300}));ok(r.ok,'3000 grants 1,300 Snowflakes');
  await sleep(1200);ok(await p.evaluate(()=>/Tier \d+ reached/.test([...document.querySelectorAll('#toasts .toast')].map(t=>t.innerText).join(' '))),'level-up toast');
  /* claims */
  await go(p,'#/christmas');await sleep(800);
  const orbs0=sim.get('ich2/orbs/101/n');
  await p.click('.xm-cell.can .xm-claim');await sleep(2000);
  ok(sim.get('ich2/orbs/101/n')===orbs0+50,'Claim: +50 Orbs (same write as the claim)');
  await p.click('[data-act="xmClaimAll"]');await sleep(6000);
  ok(sim.get('ich2/inventory/101/np_wfpines')&&sim.get('ich2/users/101/badges/wf26')==='wf26','Claim all: nameplate + Winterfest badge');
  ok(sim.get('ich2/inventory/101/bb_wfxmas')!=null,'…and the chat bubble');
  ok(await p.evaluate(()=>ICH.XmasFB.claimable().length)===0,'nothing left to claim');
  /* Gold */
  await p.click('[data-act="xmBuyGold"]');await p.waitForSelector('.modal .btn.primary');await p.click('.modal .btn.primary');await sleep(6000);
  ok(sim.get('xmas/gold/101')!=null&&sim.get('ich2/orbs/101/last')!=null,'Gold bought for 1,500 Orbs');
  ok(sim.get('ich2/inventory/101/np_wflights')&&sim.get('ich2/inventory/101/deco_wfginger'),'Gold rewards reached are handed over');
  await p.screenshot({path:path.join(OUT,'fbonly-gold.png')});
  /* a daily quest, finished and paid (+25, rule-checked) */
  { const ids=await p.evaluate(()=>{const u=ICH.XmasFB.rich();return (u.q&&u.q.ids)||[]});const k={spin:['spin',1],poll:['poll',1],promote:['promote',1],otherhi:['other',1],react5:['rx',5]};
    const id=ids.find(i=>k[i]);if(id){const sq0=(sim.get('xmas/u/101')||{}).sq||0;await p.evaluate(([key,n])=>ICH.XmasFB.bump(key,n),k[id]);await sleep(3000);
      ok(((sim.get('xmas/u/101')||{}).sq||0)===sq0+25,'quest “'+id+'” done: +25')}else console.log('  (today’s quests: '+ids.join(', ')+' – none can be finished instantly here)')}
  /* Advent */
  const n=X.adventToday(Date.now());
  if(n){r=await p.evaluate(k=>ICH.XmasFB.call('openDoor',{door:k}),n);ok(r.ok&&sim.get('xmas/u/101').drs.includes(','+n+','),'today’s Advent door opens ('+JSON.stringify(r.prize||r)+')');
    r=await p.evaluate(k=>ICH.XmasFB.call('openDoor',{door:k}),n);ok(!r.ok,'only once')}
  /* snowballs */
  await go(p,'#/server/ich/global');
  await p.evaluate(()=>ICH.ctx.user('102',{clientX:400,clientY:300}));await sleep(300);
  const thr=await p.$('text=Throw Snowball');ok(!!thr,'❄ Throw Snowball in the menu');if(thr)await thr.click();await sleep(2000);
  ok(sim.get('xmas/hits/102/101')!=null&&sim.get('xmas/u/101').sb===1,'snowball landed (hit list + Snowflake)');
  r=await p.evaluate(()=>ICH.XmasFB.call('throw',{target:'102'}));ok(!r.ok&&r.reason==='again','same person again within the hour: refused');
  /* bob sees the hit */
  const pb=await openPage(b,'bob');await sleep(3000);
  ok(await pb.evaluate(()=>(ICH.XmasFB.rich().sbr||[]).some(h=>h[0]==='101')),'bob’s page sees who hit him');
  /* leaderboards */
  await go(p,'#/christmas');await p.evaluate(()=>{ICH.Xmas.tab='lb';ICH.Xmas.top=null;ICH.render()});await sleep(2500);
  ok(await p.evaluate(()=>/alice/.test(document.querySelector('.xm-lb').innerText)),'leaderboard lists alice');
  /* extra password: on, then a new sign-in needs it */
  r=await p.evaluate(()=>ICH.Pin.call('set',{pin:'482913'}));ok(r.ok,'extra password set (rules-checked)');
  ok(sim.get('sec/pin2/101')&&sim.get('sec/pin2/101').length===64&&sim.get('sec/pin2On/101')===true,'stored as a hash');
  const p2=await (async()=>{const ctx=await b.newContext();const q=await ctx.newPage();const errs=[];q.on('pageerror',e=>errs.push(e.message));q.__errs=errs;
    await q.exposeFunction('__fbGet',async(pth,cons,uid)=>pth==='.info/serverTimeOffset'?0:(!sim.read(uid,pth,Date.now())?{__denied:true}:query(sim.get(pth),cons)));
    await q.exposeFunction('__fbWrite',async(up,uid)=>{const x=sim.update(uid,up,Date.now(),{token:{auth_time:2000}});if(!x.ok){denials.push('alice2: '+x.why);return {denied:true,why:x.why}}changed(Object.keys(up));return true});
    await q.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'}})+';'});
    await q.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
    await q.addInitScript({content:'window.__AUTH_TIME=2000;'});
    await q.goto(URL0);await q.waitForSelector('#auUser');await q.evaluate(()=>{});return q})();
  await p2.fill('#auUser','alice');await p2.fill('#auPass','pw123456');await p2.click('button[type=submit]');
  await p2.waitForSelector('#pinIn',{timeout:20000}).catch(()=>{});
  ok(!!(await p2.$('#pinIn')),'a new sign-in asks for the extra password');
  const typeCode=async c=>{const ins=await p2.$$('#pinIn input');for(let i=0;i<6;i++)await ins[i].fill(c[i])};
  await typeCode('111111');await sleep(2500);ok(/wrong/i.test(await p2.evaluate(()=>document.body.innerText)),'a wrong code is refused');
  await sleep(4200);await typeCode('482913');await p2.waitForFunction(()=>window.ICH&&ICH.ready,null,{timeout:20000}).catch(()=>{});
  ok(await p2.evaluate(()=>!!(window.ICH&&ICH.ready)),'the right code opens the app');
  /* a brand-new account signs up with no backend (no ticket needed) */
  { const ctx=await b.newContext();const q=await ctx.newPage();const errs=[];q.on('pageerror',e=>errs.push(e.message));
    await q.exposeFunction('__fbGet',async(pth,cons,uid)=>pth==='.info/serverTimeOffset'?0:(!sim.read(uid,pth,Date.now())?{__denied:true}:query(sim.get(pth),cons)));
    await q.exposeFunction('__fbWrite',async(up,uid)=>{const x=sim.update(uid,up,Date.now());if(!x.ok){denials.push('newbie: '+x.why+' :: '+Object.keys(up).join(','));return {denied:true,why:x.why}}changed(Object.keys(up));return true});
    await q.addInitScript({content:'window.__FAKE_USERS={};'});await q.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
    await q.goto(URL0);await q.waitForSelector('#auUser');await q.click('[data-act="authMode"][data-m="register"]');await sleep(500);
    if(await q.$('#auDisp'))await q.fill('#auDisp','Newbie');await q.fill('#auUser','newbie');await q.fill('#auPass','pw123456!x');
    await q.selectOption('#auDobM','5');await q.selectOption('#auDobD','5');await q.selectOption('#auDobY','2005');
    const acc=await q.$('#auAcc');if(acc)await acc.check().catch(()=>{});
    await q.click('button[type=submit]');await q.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000}).catch(()=>{});
    const id=await q.evaluate(()=>window.ICH&&ICH.Store&&ICH.Store.meId());ok(!!id&&sim.get('users/'+id)&&sim.get('users/'+id).username==='newbie','sign-up works without a backend (account #'+id+')');
    ok(!errs.length,'no page errors on sign-up'+(errs.length?': '+errs[0]:''));await ctx.close()}
  /* owners */
  const pc=await openPage(b,'carol');await go(pc,'#/settings/owner');await sleep(3000);
  ok(await pc.evaluate(()=>/Event: Winterfest 2026/.test(document.body.innerText)&&/participants/.test(document.body.innerText)),'Owner Tools → Event shows stats');
  ok(await pc.evaluate(()=>!document.querySelector('[data-act="xmOGrant"]')),'other owners get no grant buttons');
  r=await pc.evaluate(()=>ICH.XmasFB.call('oGrant',{target:'101',sf:10}));ok(!r.ok,'…and can’t grant');
  r=await pc.evaluate(()=>ICH.XmasFB.call('oPause',{paused:true}));ok(r.ok&&sim.get('xmas/cfgo/paused')===true,'an owner can pause earning');
  await pc.evaluate(()=>ICH.XmasFB.call('oPause',{paused:false}));
  ok(await pc.evaluate(()=>/Running on Firebase only/.test(document.body.innerText)),'Security Center: Firebase-only mode');
  /* no backend traffic at all */
  ok([p,ps,pb,pc].every(x=>x.__backend()===0),'no page called a backend');
  for(const pg of [p,ps,pb,pc,p2])ok(!pg.__errs.length,'no page errors'+(pg.__errs.length?': '+pg.__errs.slice(0,2).join(' | '):''));
  console.log('\nRefused writes seen during the run ('+denials.length+'):');console.log([...new Set(denials)].slice(0,30).join('\n'));
  await b.close();
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
