/* tests/e2e.wheel.js - v1.18 end to end: the Christmas Wheel, winter roles, limited-time badges and DM pings, with NO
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
function seed(){const users={3000:'suki',101:'alice',102:'bob',103:'carol',67:'outsider'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{103:1},customroles:{'Elite':{name:'Elite',color:'#ff0000',rank:5,members:{101:1}},'Old Timer':{name:'Old Timer',color:'#00ff00',rank:2,members:{},expires:{3000:1}}},roles:{3000:{gold:true}},ich2:{orbs:{101:{n:100},102:{n:100}},private:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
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
(async()=>{const b=await chromium.launch();
  console.log('Christmas Wheel e2e (every read and write checked by firebase/rules.json)');
  const ps=await openPage(b,'suki');await sleep(3000);
  ok(sim.get('xmas/rw/k0')&&sim.get('xmas/rw/k49')&&sim.get('xmas/rw/bx/wf26day'),'3000’s page adds the wheel’s 50 slots and the badge windows to the reward table');
  ok(sim.get('ich2/inventory/3000/bd_wf26lucky')&&sim.get('ich2/inventory/3000/em_wfwheel'),'3000 gets the new items too');
  { const bd=sim.get('ich2/users/3000/badges')||{};
    ok(['wf26','wf26lucky','wf26bell','wf26elf','wf26spin10','wf26spin40','wf26eve','wf26day','wf27ny'].every(k=>bd[k]===k),'…and every Winterfest badge is on 3000’s profile ('+Object.keys(bd).join(',')+')');
    ok(!bd.wf26gold&&!bd.wf26silver&&!bd.wf26bronze,'…except the top-3 medals');
    ok(await ps.evaluate(()=>(ICH.Store.me().badges||[]).includes('wf26lucky')),'…and the page shows them') }
  { const xr=sim.get('xmas/role/3000')||{},lr=sim.get('roles/3000')||{},cr=sim.get('customroles')||{};
    ok(Object.keys(X.ROLES).every(k=>xr[k]===true),'3000 has every winter role');
    ok(['confetti','gold','rainbow','crown','neon','lucky','ice','fire'].every(k=>lr[k]===true),'3000 has every Daily Spin flair');
    ok(cr.Elite.members[3000]===1&&cr['Old Timer'].members[3000]===1&&!(cr['Old Timer'].expires||{})[3000]&&cr.Elite.members[101]===1,'3000 is in every custom role (with no expiry), other members untouched');
    await sleep(1500);
    const names=await ps.evaluate(()=>ICH.Store.memberRoles('ich',ICH.Store.meId()).map(r=>r.name));
    /* v1.20.6: during the Christmas event 3000's Owner role is called Santa Suki */
    ok(['North Star','Snow Angel','Confetti Blast','Fire Flair','Elite','Old Timer'].every(n=>names.includes(n))&&(names.includes('Owner')||names.includes('Santa Suki')),'they all show as 3000’s ICH roles ('+names.length+')');
    ok(!sim.update('u101',{'xmas/role/101/frost':true},Date.now()).ok,'nobody else can give themselves a winter role') }
  const p=await openPage(b,'alice');
  await go(p,'#/christmas');await sleep(4000);
  ok((sim.get('xmas/u/101')||{}).sl===10,'(the event started for alice)');
  ok(await p.evaluate(()=>!!document.querySelector('.xm-tab[data-k="wheel"]')),'a Wheel tab');
  ok(await p.evaluate(()=>/Christmas Wheel/.test(document.querySelector('.xm-tgrid').innerText)&&/0 \/ 15/.test(document.querySelector('.xm-tgrid').innerText)),'Today shows the wheel card: 0 / 15');
  await p.evaluate(()=>{ICH.Xmas.tab='wheel';ICH.render()});await sleep(600);
  ok(await p.evaluate(n=>document.querySelectorAll('.xw-svg > path').length===n,X.WHEEL.length),'the wheel is drawn ('+X.WHEEL.length+' wedges)');
  ok(await p.evaluate(()=>!!document.querySelector('.xw-svg')&&/15 more messages to unlock/.test(document.body.innerText)),'locked: “15 more messages to unlock”');
  r=await p.evaluate(()=>ICH.XmasFB.call('wheelSpin'));ok(!r.ok&&r.reason==='wneed','spinning before 15 messages is refused by the page');
  ok(!sim.update('u101',{'xmas/u/101/kt':{'.sv':'timestamp'}},Date.now()).ok,'…and by the rules');
  /* 15 messages in ICH, ~3.4 s apart */
  await go(p,'#/server/ich/global');await watchToasts(p);
  for(let i=0;i<W.need;i++){await p.evaluate(n=>ICH.Store.sendMessage('global',{text:'wheel test message '+n+' here'}),i);await sleep(3400)}
  await sleep(2500);
  const u1=sim.get('xmas/u/101')||{};
  ok(u1.kn===W.need&&u1.kh===X.hourKey(Date.now()),'15 messages counted this hour ('+u1.kn+')');
  ok(/Christmas Wheel is unlocked/.test(await toasts(p)),'a toast says the wheel is unlocked');
  await p.evaluate(n=>ICH.Store.sendMessage('global',{text:'wheel test message '+n+' here'}),W.need-1);await sleep(4000);
  ok((sim.get('xmas/u/101')||{}).kn===W.need,'repeating your last message doesn’t count');
  await p.evaluate(()=>ICH.Store.sendMessage('global',{text:'one more new message'}));await sleep(3000);
  ok((sim.get('xmas/u/101')||{}).kn===W.need+1,'a new one does (the count keeps going past 15)');
  /* v1.18.9 #spam: in the sidebar, anyone posts there, and it counts for the wheel */
  ok(await p.evaluate(()=>!!ICH.Store.channel('spam')&&ICH.Store.channels('ich').some(c=>c.id==='spam')),'#spam is in the ICH server');
  await go(p,'#/server/ich/spam');await sleep(800);
  await p.evaluate(()=>ICH.Store.sendMessage('spam',{text:'spam for the wheel'}));await sleep(3500);
  ok(Object.values(sim.get('messages/spam')||{}).some(m=>m.text==='spam for the wheel'),'a message in #spam is saved');
  ok((sim.get('xmas/u/101')||{}).kn===W.need+2,'…and counts for the wheel');
  ok(/Spam channel/.test(await p.evaluate(()=>document.body.innerText)),'#spam shows its note');
  await p.screenshot({path:path.join(OUT,'spam-channel.png')});
  /* spin */
  await go(p,'#/christmas');await p.evaluate(()=>{ICH.Xmas.tab='wheel';ICH.render()});await sleep(700);
  ok(await p.evaluate(()=>!!document.querySelector('#xmWheelBtn:not([disabled])')),'the Spin button is enabled');
  await p.screenshot({path:path.join(OUT,'wheel-ready.png')});
  const orbs0=sim.get('ich2/orbs/101/n'),sf0=(sim.get('xmas/u/101')||{}).sf;
  await p.click('#xmWheelBtn');await sleep(1800);
  await p.screenshot({path:path.join(OUT,'wheel-spinning.png')});
  await sleep(4200);
  const u2=sim.get('xmas/u/101')||{},prizeId=X.WHEEL_SLOTS[X.wheelSlot(u2.kt)],pz=X.WHEEL_PRIZES[prizeId];
  ok(u2.kt>0&&u2.kc===u2.kt&&u2.kz===1,'spun and claimed (kt = the database’s time, kc = kt)');
  console.log('    landed on '+prizeId+' (slot '+X.wheelSlot(u2.kt)+')');
  if(pz.o)ok(sim.get('ich2/orbs/101/n')===orbs0+pz.o,'prize: +'+pz.o+' Orbs');
  if(pz.s)ok(u2.sk===pz.s&&u2.sf===sf0+pz.s,'prize: +'+pz.s+' Snowflakes');
  if(pz.r)ok(sim.get('xmas/role/101/'+pz.r)===true,'prize: the '+pz.r+' role');
  if(pz.i)ok(!!sim.get('ich2/inventory/101/'+pz.i)&&(!pz.b||sim.get('ich2/users/101/badges/'+pz.b)===pz.b),'prize: '+pz.i);
  ok(await p.evaluate(()=>!!document.querySelector('.xw-win')),'the prize window opens');
  await p.screenshot({path:path.join(OUT,'wheel-won.png')});
  ok(await p.evaluate(slot=>{const r=((ICH.Xmas.wheelRot%360)+360)%360,want=(360-ICH.XmasArt.wheelAngle(slot))%360;return Math.abs(r-want)<.01},X.wheelSlot(u2.kt)),'the wheel stops with that prize under the pointer');
  await p.keyboard.press('Escape');await sleep(400);
  ok(await p.evaluate(()=>/Spun this hour/.test(document.body.innerText)),'then: “Spun this hour · next at …”');
  r=await p.evaluate(()=>ICH.XmasFB.call('wheelSpin'));ok(!r.ok&&r.reason==='wspun','a second spin this hour is refused');
  ok(!sim.update('u101',{'xmas/u/101/kt':{'.sv':'timestamp'}},Date.now()).ok,'…by the rules too');
  r=await p.evaluate(()=>ICH.XmasFB.call('wheelClaim'));ok(!r.ok,'the prize can’t be claimed twice');
  await p.evaluate(()=>{const pg=document.getElementById('page');if(pg)pg.scrollTop=650});await sleep(300);
  await p.screenshot({path:path.join(OUT,'wheel-prizes.png')});
  /* winter roles show in the ICH server: give bob one the honest way is random, so 3000 grants one (the rules allow 3000) */
  ok(sim.update('u3000',{'xmas/role/102/northstar':true},Date.now()).ok,'(3000 gives bob the North Star role)');changed(['xmas/role/102/northstar']);
  await p.evaluate(()=>ICH.Remote.wantLegacyUser('102'));await sleep(2000);
  ok(await p.evaluate(()=>{const r=ICH.Store.memberRoles?ICH.Store.memberRoles('ich','102'):[];return r.some(x=>x.name==='North Star')}),'winter roles show up as ICH roles (North Star)');
  ok(!sim.update('u101',{'xmas/role/101/northstar':true},Date.now()).ok,'nobody can give themselves a winter role');
  /* DM pings: only the two of you, the other person first */
  { const pb=await openPage(b,'bob');
    await pb.evaluate(()=>{const r=ICH.Store.openDm('101');if(r&&r.then)return r});await sleep(1500);
    const dm=await pb.evaluate(()=>{const d=ICH.IDB.all('dms').find(x=>x.type==='dm'&&x.members.map(String).includes('101'));return d&&d.id});
    ok(!!dm,'(bob opens a DM with alice)');
    await go(pb,'#/dm/'+dm);
    const list=async q=>{await pb.fill('#composer','');await pb.click('#composer');await pb.keyboard.type(q);await sleep(350);return pb.evaluate(()=>[...document.querySelectorAll('.mac-r .mac-u')].map(x=>x.textContent))};
    let l=await list('@');ok(l.join(',')==='alice,bob','DM: @ offers only alice (first) and you ('+l.join(',')+')');
    await pb.screenshot({path:path.join(OUT,'dm-pings.png')});
    l=await list('@su');ok(!l.includes('suki'),'DM: people outside the DM aren’t suggested by part of a name');
    l=await list('@carol');if(!l.includes('carol')){await sleep(1500);l=await pb.evaluate(()=>[...document.querySelectorAll('.mac-r .mac-u')].map(x=>x.textContent))}
    ok(l.includes('carol'),'DM: …but their exact username works ('+l.join(',')+')');
    await pb.evaluate(()=>ICH.Remote.wantLegacyUser&&ICH.Remote.wantLegacyUser('67'));await sleep(800);
    l=await list('@<67');ok(l.includes('outsider'),'DM: @<67> finds account 67');
    await pb.fill('#composer','');await pb.click('#composer');await pb.keyboard.type('hey @<67> look');await pb.keyboard.press('Escape');await pb.keyboard.press('Enter');await sleep(2000);
    const sent=Object.values(sim.get('messages/'+dm)||{}).filter(m=>String(m.senderId)==='102').pop()||{};
    ok(sent.text==='hey <@67> look','DM: @<67> is sent as a ping to account 67 ('+sent.text+')');
    await pb.fill('#composer','');await pb.click('#composer');await pb.keyboard.type('@');await sleep(300);await pb.keyboard.press('Enter');await pb.keyboard.type('hi');await pb.keyboard.press('Enter');await sleep(2000);
    const sent2=Object.values(sim.get('messages/'+dm)||{}).filter(m=>String(m.senderId)==='102').pop()||{};
    ok(sent2.text==='<@101> hi','DM: @ then Enter pings the other person ('+sent2.text+')');
    for(const pg of [pb])ok(!pg.__errs.length,'no page errors (bob)'+(pg.__errs.length?': '+pg.__errs.slice(0,2).join(' | '):'')) }
  for(const pg of [p,ps])ok(!pg.__errs.length,'no page errors'+(pg.__errs.length?': '+pg.__errs.slice(0,2).join(' | '):''));
  const bad=[...new Set(denials)].filter(d=>!/xmas\/u\/101\/kt/.test(d));
  console.log('\nRefused writes seen during the run ('+bad.length+'):');console.log(bad.slice(0,20).join('\n'));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
let r;
