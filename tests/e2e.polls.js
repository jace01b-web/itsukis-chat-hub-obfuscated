/* tests/e2e.polls.js - v1.21.2: #polls is for mods and up. A mod saved as `true` (not 1) can make a poll through the page
 *   and the database takes it (it used to refuse them); members and Supporters see why they can't, and vote.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.polls.js */
'use strict';
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const T0=Date.now()-3600e3,DAY=864e5;
const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},roles:{},ich2:{private:{},users:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
for(const [id,n] of Object.entries({101:'alice',102:'bob',103:'cara',3000:'suki'})){s.users[id]={username:n,createdAt:T0-90*DAY,style:{displayName:n,customStatus:'hello there friend'}};s.idToUid[id]='u'+id;s.uidToId['u'+id]=+id;s.usernames[n]=+id;s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'};
  s.ich2.users[id]={deco:'wfantlers',bubble:'wfxmas',frame:'wfgold',effect:'snow',nameplate:'wflights'}}
s.friends={3000:{101:true},101:{3000:true}};
for(let i=0;i<10;i++)s.messages.global['-M'+i]={senderId:i%2?101:102,at:T0+i*6e4,text:'message '+i};
s.mods={102:true};s.supporters={103:{at:T0-DAY}};const DK=c=>c.repeat(22);s.sec.ev={dv:{101:{d:DK('a'),at:T0-1},102:{d:DK('b'),at:T0-1},103:{d:DK('c'),at:T0-1}}};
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
async function open(b,ctxo,lite,who){who=who||'alice';const ctx=await b.newContext(ctxo);const p=await ctx.newPage();PAGES.push(p);const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{if(global.SLOW_MSG&&Object.keys(up).some(k=>/^\/?messages\//.test(k)))await sleep(global.SLOW_MSG);const r=sim.update(uid,up,Date.now());if(r.ok)changed(Object.keys(up));return r.ok?true:{denied:true,why:r.why}});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'suki@itsuki.local':{uid:'u3000',pw:'pw123456'},'alice@itsuki.local':{uid:'u101',pw:'pw123456'},'bob@itsuki.local':{uid:'u102',pw:'pw123456'},'cara@itsuki.local':{uid:'u103',pw:'pw123456'}})+';window.ICH_FORCE_LITE='+lite+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com|giphy\.com|ipify|cloudflare\.com/,r=>r.abort());
  await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});await p.fill('#auUser',who);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);
  await p.evaluate(()=>location.hash='#/server/ich/polls');await sleep(1800);await p.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));return p}
const D={viewport:{width:1280,height:800}};
(async()=>{const b=await chromium.launch();console.log('#polls e2e');
  /* bob: a mod saved as true */
  const m=await open(b,D,false,'bob');
  ok(await m.evaluate(()=>ICH.ichRole('102')==='mod'),'bob (mods/102 = true) counts as a mod');
  ok(await m.evaluate(()=>!!document.querySelector('.cin [data-act="createPoll"]')),'the mod sees Create Poll in #polls');
  await m.click('.cin [data-act="createPoll"]');await sleep(500);
  await m.fill('#pcQ','Best snack?');const ins=await m.$$('#pcOpts input');await ins[0].fill('Chips');await ins[1].fill('Cookies');
  await m.click('#pcPost');await sleep(2500);
  const msgs=sim.get('messages/polls')||{},mk=Object.keys(msgs).find(k=>msgs[k].senderId==102);
  ok(!!mk,'the database took the mod’s poll (it used to refuse staff saved as true)');
  ok(!!(mk&&sim.get('polls/polls/'+mk+'/q')),'...with its answers attached');
  ok(await m.evaluate(()=>![...document.querySelectorAll('.toast')].some(t=>/couldn|refus|denied|permission/i.test(t.textContent))),'no error toast for the mod');
  ok(m.__errs.length===0,'no page errors for the mod ('+m.__errs.join('; ')+')');
  /* a slow connection (the message takes 6 s to reach the database): the poll must still get its answers */
  global.SLOW_MSG=0;await m.evaluate(()=>{const G=ICH.Guard;if(G&&G.ensure){const e=G.ensure;let n=0;G.ensure=function(){return n++<1?new Promise(r=>setTimeout(r,6000)).then(()=>e.apply(this,arguments)):e.apply(this,arguments)}}else{window.__noGuard=1}});
  console.log('  (guard present:',await m.evaluate(()=>!window.__noGuard),')');await m.click('.cin [data-act="createPoll"]');await sleep(500);
  await m.fill('#pcQ','Slow network poll?');{const i2=await m.$$('#pcOpts input');await i2[0].fill('Yes');await i2[1].fill('No')}
  await m.click('#pcPost');await sleep(14000);global.SLOW_MSG=0;
  {const ms=sim.get('messages/polls')||{},k2=Object.keys(ms).find(k=>/Slow network/.test(ms[k].text||''));
   ok(!!k2,'slow connection: the poll message arrives');ok(!!(k2&&sim.get('polls/polls/'+k2+'/q')),'slow connection: the poll still gets its answers (it used to give up after ~4 s)')}
  /* alice: a member */
  const a=await open(b,D,false,'alice');
  ok(await a.evaluate(()=>!!document.querySelector('.cin [data-act="createPoll"]')),'v1.21.2: a member gets Create Poll in #polls (anyone can make one there)');

  await a.waitForSelector('.poll .poll-opt, .poll [data-act="pollVote"]',{timeout:8000}).catch(()=>{});
  const opt=await a.$('[data-act="pollVote"]');ok(!!opt,'the member sees the mod’s poll');
  if(opt){await opt.click();await sleep(1500);ok(!!sim.get('polls/polls/'+mk+'/v/101'),'...and can vote on it')}
  /* v1.21.9 View Votes: anyone can see who voted for what, from a right-click or the link under the poll */
  if(opt){await a.click('.poll[data-poll="'+mk+'"] .poll-q',{button:'right'});await sleep(400);
    ok(await a.evaluate(()=>[...document.querySelectorAll('.menu button,.menu .mi,.ctx-menu button,[role="menuitem"]')].some(b=>/View Votes/.test(b.textContent))),'right-clicking a poll offers View Votes (alice didn’t make it)');
    await a.keyboard.press('Escape');await sleep(200);
    await a.evaluate(id=>{const b=document.querySelector('.poll[data-poll="'+id+'"] [data-act="pollVoters"]');b&&b.click()},mk);await sleep(800);
    const pv=await a.evaluate(()=>({open:!!document.querySelector('.pollvotes'),opts:document.querySelectorAll('.pv-o').length,who:[...document.querySelectorAll('.pv-u')].map(x=>x.dataset.id)}));
    ok(pv.open&&pv.opts>=2,'View Votes lists the answers');ok(pv.who.includes('101'),'...and shows alice under the answer she picked ('+pv.who.join(',')+')');
    await a.screenshot({path:require('path').join(__dirname,'screenshots','poll-votes.png')});await a.keyboard.press('Escape');await sleep(300)}
  ok(await a.evaluate(()=>ICH.Store.sendMessage(ICH.route.b,{text:'\u{1F4CA} **Member poll?**\n1. a\n2. b'}).ok),'a member can post a poll in #polls');
  /* cara: a Supporter */
  const c=await open(b,D,false,'cara');
  ok(await c.evaluate(()=>!!document.querySelector('.cin [data-act="createPoll"]')),'a Supporter gets Create Poll in #polls');
  const o2=await c.$('[data-act="pollVote"]');if(o2){await o2.click();await sleep(1500)}ok(!!sim.get('polls/polls/'+mk+'/v/103'),'a Supporter can vote');
  /* v1.21.2: 3000 (and mods) can make polls anywhere in ICH; it shows for them with vote buttons */
  const o=await open(b,D,false,'suki');
  const mkPoll=async(pg,q)=>{await pg.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));await pg.click('.cplus');await sleep(400);
    const it=await pg.$$('.menu button,.menu [role=menuitem]');for(const x of it)if(/Create Poll/.test(await x.innerText())){await x.click();break}
    await sleep(500);if(!await pg.$('#pcQ'))return 'no window';await pg.fill('#pcQ',q);const i3=await pg.$$('#pcOpts input');await i3[0].fill('A');await i3[1].fill('B');await pg.click('#pcPost');await sleep(3500);
    return pg.evaluate(q=>{const m=[...document.querySelectorAll('.msg')].find(x=>x.innerText.includes(q));return m?(m.querySelector('[data-act="pollVote"]')?'poll':'text'):'none'},q)};
  await o.evaluate(()=>location.hash='#/server/ich/global');await sleep(1800);
  ok(await mkPoll(o,'Owner poll in general?')==='poll','3000 can make a poll in #general, and sees it with vote buttons');
  await o.evaluate(()=>location.hash='#/server/ich/polls');await sleep(1500);
  ok(await o.evaluate(()=>!!document.querySelector('.cin [data-act="createPoll"]')),'3000 gets Create Poll in #polls');
  await o.click('.cin [data-act="createPoll"]');await sleep(500);await o.fill('#pcQ','Owner poll in polls?');{const i4=await o.$$('#pcOpts input');await i4[0].fill('A');await i4[1].fill('B')}await o.click('#pcPost');await sleep(3500);
  ok(await o.evaluate(()=>{const m=[...document.querySelectorAll('.msg')].find(x=>x.innerText.includes('Owner poll in polls?'));return !!(m&&m.querySelector('[data-act="pollVote"]'))}),'3000’s poll in #polls shows with vote buttons');
  ok(await o.evaluate(()=>![...document.querySelectorAll('.toast')].some(t=>/couldn|refus|didn/i.test(t.textContent))),'no error for 3000');
  const dmId=await o.evaluate(()=>{const r=ICH.Store.openDm('101');return r&&r.dm&&r.dm.id});await o.evaluate(id=>location.hash='#/dm/'+id,dmId);await sleep(1800);
  ok(await mkPoll(o,'Owner poll in a DM?')==='poll','3000 can make a poll in a DM');
  /* a member in #general: refused, told why */
  await a.evaluate(()=>location.hash='#/server/ich/global');await sleep(1500);await a.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));
  await a.click('.cplus');await sleep(400);{const it=await a.$$('.menu button,.menu [role=menuitem]');for(const x of it)if(/Create Poll/.test(await x.innerText())){await x.click();break}}await sleep(400);
  ok(await a.evaluate(()=>!document.querySelector('#pcQ')&&[...document.querySelectorAll('.toast')].some(t=>/polls go in #polls/i.test(t.textContent))),'a member in #general is told polls go in #polls (staff can make them anywhere)');
  /* v1.21.2: #reports */
  await a.evaluate(()=>location.hash='#/server/ich/global');await sleep(800);
  ok(await a.evaluate(()=>{const l=[...document.querySelectorAll('.chrow,.ch-item,[data-ch]')].map(e=>e.textContent.trim());return l.some(t=>/^#?\s*reports/i.test(t))||!!ICH.Store.channel('reports')}),'#reports is in the channel list');
  await a.evaluate(()=>location.hash='#/server/ich/reports');await sleep(1500);await a.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));
  ok(await a.evaluate(()=>/1 message every 6 hours/i.test((document.querySelector('#composerWrap')||document.body).innerText)),'#reports tells you: 1 message every 6 hours');
  await a.fill('#composer','The GIF picker is broken on my Chromebook');await a.keyboard.press('Enter');await sleep(3000);
  const rk=Object.keys(sim.get('messages/reports')||{});
  ok(rk.length===1&&!!sim.get('ich2/slow/reports/101'),'a member’s report is saved, with their 6-hour timer');
  ok(await a.evaluate(()=>[...document.querySelectorAll('.msg')].some(m=>m.innerText.includes('GIF picker is broken'))),'...and shows in #reports');
  ok(await a.evaluate(()=>/You can post again in/i.test((document.querySelector('#composerWrap')||document.body).innerText)),'after posting, the message box says when you can post again');
  ok(!(await a.evaluate(()=>ICH.Store.sendMessage('reports',{text:'second report'}).ok)),'a second report right away is refused');
  /* v1.21.2: #staff-polls (mods and up only) and the Support category */
  ok(await a.evaluate(()=>!!ICH.Store.channel('staffpolls')),'v1.21.3: a member sees #staff-polls');
  ok(!(await a.evaluate(()=>ICH.Store.sendMessage('staffpolls',{text:'\u{1F4CA} **Sneak?**\n1. a\n2. b'}).ok)),'a member can’t post in #staff-polls');
  await m.evaluate(()=>location.hash='#/server/ich/global');await sleep(800);
  ok(await m.evaluate(()=>!!ICH.Store.channel('staffpolls')),'a mod sees #staff-polls');
  await m.evaluate(()=>location.hash='#/server/ich/staffpolls');await sleep(1500);await m.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));
  ok(await m.evaluate(()=>/Polls from the staff/.test((document.querySelector('#composerWrap')||document.body).innerText)&&!!document.querySelector('.cin [data-act="createPoll"]')),'#staff-polls tells a mod it’s polls from the staff, with Create Poll');
  await m.click('.cin [data-act="createPoll"]');await sleep(500);await m.fill('#pcQ','Staff vote?');{const i5=await m.$$('#pcOpts input');await i5[0].fill('Yes');await i5[1].fill('No')}await m.click('#pcPost');await sleep(3500);
  {const ms=sim.get('messages/staffpolls')||{},k=Object.keys(ms).find(x=>/Staff vote/.test(ms[x].text||''));ok(!!k&&!!sim.get('polls/staffpolls/'+k+'/q'),'a mod’s poll in #staff-polls is saved with its answers')}
  await o.evaluate(()=>location.hash='#/server/ich/staffpolls');await sleep(1800);
  {const v=await o.$('[data-act="pollVote"]');ok(!!v,'3000 sees the staff poll');if(v){await v.click();await sleep(1200)}ok(!!Object.keys(sim.get('polls/staffpolls')||{}).some(k=>sim.get('polls/staffpolls/'+k+'/v/3000')),'...and votes on it')}
  await a.evaluate(()=>location.hash='#/server/ich/staffpolls');await sleep(1800);
  ok(await a.evaluate(()=>/Only mods and up can make polls in #staff-polls/.test((document.querySelector('#composerWrap')||document.body).innerText)&&!document.querySelector('.cin [data-act="createPoll"]')),'a member in #staff-polls is told only mods and up make polls there');
  {const v=await a.$('[data-act="pollVote"]');ok(!!v,'a member sees the staff poll');if(v){await v.click();await sleep(1200)}ok(Object.keys(sim.get('polls/staffpolls')||{}).some(k=>sim.get('polls/staffpolls/'+k+'/v/101')),'...and votes on it')}
  ok(await a.evaluate(()=>{const h=ICH.md('<#staffpolls> look',{});return !/deleted-channel/.test(h)}),'a #staff-polls mention isn’t “#deleted-channel” for members');
  ok(await o.evaluate(()=>{const ch=ICH.Store.channel('reports'),cat=ch&&ICH.Store.channel(ch.parent);return !!cat&&cat.name==='Support'}),'#reports is in its own Support category');
  ok(a.__errs.length===0,'no page errors for a member ('+a.__errs.join('; ')+')');ok(m.__errs.length===0,'no page errors for a mod ('+m.__errs.join('; ')+')');
  ok(o.__errs.length===0,'no page errors for 3000 ('+o.__errs.join('; ')+')');
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));await b.close();process.exit(fail?1:0)})();
