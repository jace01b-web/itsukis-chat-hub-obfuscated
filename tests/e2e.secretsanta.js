/* tests/e2e.secretsanta.js - v1.21.3 Secret Santa with NO backend (real firebase/rules.json): the amount you pick stays
 * put through redraws, can't go over your Orbs, the gift is sent, your match opens it on Christmas Day and you then see
 * "They opened it!" (it always said "waiting under the tree"), both get the Snowflakes.
 *   python3 -m http.server 8123   then:   NODE_PATH=$(npm root -g) node tests/e2e.secretsanta.js */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const X=require('../api/_xmas_config.js'),E=X.EVENT;
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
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
const S0=seed();S0.ich2.orbs[102]={n:60};
S0.xmas={santa:{in:{101:true,102:true},paired:Date.now()-3600e3,to:{101:'102',102:'101'},from:{102:'101',101:'102'}}};
let SHIFT=0;   /* moves the clock (rules and pages) to Christmas Day */
const sim=makeSim(RULES,S0);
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
    if(!sim.read(uid,pth,Date.now()+SHIFT)){return {__denied:true}}return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now()+SHIFT);if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'},'bob@itsuki.local':{uid:'u102',pw:'pw123456'},'suki@itsuki.local':{uid:'u3000',pw:'pw123456'},'carol@itsuki.local':{uid:'u103',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  let backendCalls=0;await p.route(/\/api\/z/,r=>{backendCalls++;return r.abort()});p.__backend=()=>backendCalls;
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
const X_week=()=>X.weekKey(Date.now());
const go=async(p,h)=>{await p.evaluate(x=>location.hash=x,h);await sleep(900)};
const toasts=p=>p.evaluate(()=>[...document.querySelectorAll('#toasts .toast')].map(t=>t.innerText).join(' | '));
/* opens the Secret Santa tab with a fresh status (statusAt = 0 makes the page ask again when it draws) */
const santa=async p=>{await go(p,'#/christmas');await p.evaluate(()=>{ICH.Xmas.tab='santa';ICH.Xmas.statusAt=0;ICH.render()});await sleep(400);
  await p.waitForFunction(()=>ICH.Xmas.santa&&ICH.Xmas.santa.signupEnd!=null&&!ICH.Xmas.loading&&ICH.Xmas.statusAt>0,null,{timeout:15000}).catch(()=>{});await sleep(900);await p.evaluate(()=>ICH.render());await sleep(300)};
const txt=p=>p.evaluate(()=>(document.querySelector('.xm-santa')||{}).innerText||'');
(async()=>{const b=await chromium.launch();console.log('Secret Santa e2e (Firebase only, real rules)');
  if(Date.now()<E.santa.pairAt||Date.now()>=E.santa.openAt){console.log('(dates: run between Dec 19 and Dec 25; shifting)');}
  /* 3000's page writes the reward table the rules read (like the live site) */
  const ps=await openPage(b,'suki');await sleep(3000);ok(!!sim.get('xmas/rw/bx'),'reward table written');
  const pa=await openPage(b,'alice');await santa(pa);
  let t=await txt(pa);ok(/Secret Santa for bob/.test(t),'alice sees her match by name: '+t.split('\n')[0]);
  /* the amount stays put */
  await pa.click('[data-act="xmSantaAmt"][data-v="250"]');await sleep(300);
  ok(await pa.$eval('#xmGiftAmt',e=>e.value)==='250','quick amount 250');
  await pa.evaluate(()=>ICH.render());await sleep(300);await pa.evaluate(()=>ICH.render());await sleep(300);
  ok(await pa.$eval('#xmGiftAmt',e=>e.value)==='250','still 250 after the page redraws (it used to jump back to 100)');
  ok(/Wrap and send 250 Orbs/.test(await pa.$eval('[data-act="xmSantaGift"]',e=>e.innerText)),'the button says the amount');
  await pa.$eval('#xmGiftAmt',e=>{e.value=300;e.dispatchEvent(new Event('input',{bubbles:true}))});await pa.evaluate(()=>ICH.render());await sleep(300);
  ok(await pa.$eval('#xmGiftAmt',e=>e.value)==='300'&&/300/.test(await pa.$eval('#xmGiftOut',e=>e.innerText)),'dragging to 300 sticks too');
  /* send it */
  await pa.click('[data-act="xmSantaGift"]');await sleep(500);await pa.click('.modal .btn.primary, .modal button.primary, [data-act="modalOk"]').catch(()=>{});await sleep(2000);
  ok((sim.get('xmas/santa/g/101')||{}).amt===300,'the gift is saved (300)');ok((sim.get('ich2/orbs/101')||{}).n===1700,'300 Orbs left alice’s wallet');
  t=await txt(pa);ok(/Gift sent: 300 Orbs/.test(t)&&/waiting under the tree/.test(t),'alice sees it wrapped and waiting ('+t.replace(/\n/g,' ').slice(0,160)+')');
  /* bob only has 60 Orbs: he can't send, and he's told why */
  const pb=await openPage(b,'bob');await santa(pb);
  ok(await pb.$eval('[data-act="xmSantaGift"]',e=>e.disabled),'bob (60 Orbs) can’t press send');
  ok(/You need at least 100 Orbs/.test(await txt(pb)),'…and is told he needs 100');
  /* Christmas Day */
  SHIFT=Math.max(0,E.santa.openAt+3600e3-Date.now());
  for(const p of [pa,pb])await p.evaluate(s=>{const n=Date.now.bind(Date);Date.now=()=>n()+s},SHIFT);
  await santa(pb);
  t=await txt(pb);ok(/sent you a gift/.test(t),'bob has a gift on Christmas Day');
  await pb.click('[data-act="xmSantaOpen"]');await sleep(2500);
  t=await txt(pb);ok(/You got 300 Orbs!/.test(t)&&/From alice/.test(t),'bob opens it: 300 Orbs from alice ('+t.replace(/\n/g,' ').slice(0,80)+')');
  ok((sim.get('ich2/orbs/102')||{}).n===360,'bob’s wallet: 60 + 300');
  /* alice sees that it was opened */
  await santa(pa);await sleep(1500);await santa(pa);
  t=await txt(pa);ok(/They opened it!/.test(t),'alice: “They opened it!” ('+t.replace(/\n/g,' ').slice(0,120)+')');
  ok((sim.get('xmas/u/101')||{}).sv,'alice got her Snowflakes for the opened gift');
  ok(denials.length===0,'the rules refused nothing: '+denials.slice(0,3).join(' || '));
  ok(pa.__errs.length===0&&pb.__errs.length===0,'no page errors '+pa.__errs.concat(pb.__errs).join(' | '));
  await b.close();console.log(pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
