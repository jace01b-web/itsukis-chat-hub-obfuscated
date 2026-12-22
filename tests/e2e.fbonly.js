/* tests/e2e.fbonly.js - v1.13 end to end with NO backend: the page talks to a fake Firebase whose every read and write
 * goes through the real firebase/rules.json (tests/rulesim.js), so anything the rules would refuse fails here too.
 *   python3 -m http.server 8123   (in the site folder)      then:   NODE_PATH=$(npm root -g) node tests/e2e.fbonly.js */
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
const X_week=()=>X.weekKey(Date.now());
const go=async(p,h)=>{await p.evaluate(x=>location.hash=x,h);await sleep(900)};
const toasts=p=>p.evaluate(()=>[...document.querySelectorAll('#toasts .toast')].map(t=>t.innerText).join(' | '));
(async()=>{const b=await chromium.launch();let r;
  console.log('Firebase-only e2e (every read and write checked by firebase/rules.json)');
  /* 3000 first: writes the reward table the rules read */
  const ps=await openPage(b,'suki');await sleep(3000);
  ok(sim.get('xmas/rw/f1')&&sim.get('xmas/rw/f1').o===X.rewardOf('f',1).o&&sim.get('xmas/rw/d1'),'3000’s page writes the reward table');
  ok(await ps.evaluate(()=>ICH.Guard.off()),'no backend configured');
  await sleep(1500);ok(sim.get('ich2/inventory/3000/deco_wfsleigh')&&sim.get('ich2/inventory/3000/em_wfpopper')&&sim.get('ich2/users/3000/badges/wf26')==='wf26','3000 gets every Winterfest item');
  ok(!(sim.get('xmas/u/3000')||{}).sf||(sim.get('xmas/u/3000').sf<X.needFor(50)),'…without being maxed out');
  const p=await openPage(b,'alice');
  /* login reward */
  await go(p,'#/christmas');await sleep(5000);
  ok((sim.get('xmas/u/101')||{}).sl===10,'daily login: +10 (rule-checked)');
  ok(await p.evaluate(()=>ICH.Xmas.view().sf)===10,'the page shows it');
  ok(await p.evaluate(()=>!/catch up soon/i.test(document.body.innerText)),'no “catch up soon” banner');
  ok(await p.evaluate(()=>/How Winterfest works/.test(document.body.innerText)&&!!document.querySelector('[data-act="xmHourly"]')),'Today tab: hourly gift + how it works');
  await p.click('[data-act="xmHourly"]');await sleep(2000);
  ok((sim.get('xmas/u/101')||{}).sh===E.hourly.sf,'hourly gift collected: +'+E.hourly.sf);
  r=await p.evaluate(()=>ICH.XmasFB.call('hourly'));ok(!r.ok&&r.reason==='hwait','…and not again for an hour');
  await p.screenshot({path:path.join(OUT,'fbonly-today.png')});
  await p.screenshot({path:path.join(OUT,'fbonly-pass.png')});
  /* chat: what you're typing survives live event updates (they used to redraw the chat) */
  await go(p,'#/server/ich/global');
  await p.click('#composer').catch(()=>{});await p.keyboard.type('half typed message');
  await p.evaluate(()=>{for(let i=0;i<5;i++)ICH.XmasFB.push()});await sleep(800);
  sim.update('u102',{['xmas/mt/'+X_week()+'/102']:2},Date.now());await sleep(800);
  ok(await p.evaluate(()=>{const c=document.getElementById('composer');return c&&(c.value||c.innerText||'').includes('half typed message')}),'typing isn’t wiped by event updates');
  await p.evaluate(()=>{const c=document.getElementById('composer');if(c){if('value' in c)c.value='';else c.innerText=''}});
  await p.evaluate(()=>ICH.Store.sendMessage('global',{text:'merry christmas everyone in here'}));await sleep(2500);
  ok((sim.get('xmas/u/101')||{}).sc===X.EVENT.chat.perMsg,'a real message: +'+X.EVENT.chat.perMsg+' Snowflakes');
  ok(sim.get('xmas/mt/'+X.weekKey(Date.now())+'/101')===X.EVENT.chat.perMsg,'…and it pushes the Snowball Meter');
  await p.evaluate(()=>ICH.Store.sendMessage('winter',{text:'snow day plans for everyone'}));await sleep(2000);
  ok((sim.get('xmas/u/101')||{}).sc===X.EVENT.chat.perMsg,'30-second gap: the next one isn’t counted');
  ok((sim.get('xmas/u/101').x.c||{}).win===1,'…but #winter-chat quest progress is');
  ok(!(await toasts(p)).includes('could not be sent'),'chat works with no backend');
  /* 3000 grants Snowflakes from Owner Tools (rule: only 3000) */
  await go(ps,'#/settings/owner');await sleep(2000);
  r=await ps.evaluate(()=>ICH.XmasFB.call('oGrant',{target:'101',sf:1300}));ok(r.ok,'3000 grants 1,300 Snowflakes');
  await sleep(1200);ok(await p.evaluate(()=>/Tier \d+ reached/.test([...document.querySelectorAll('#toasts .toast')].map(t=>t.innerText).join(' '))),'level-up toast');
  /* claims */
  await go(p,'#/christmas');await p.evaluate(()=>{ICH.Xmas.tab='pass';ICH.render()});await sleep(800);
  const orbs0=sim.get('ich2/orbs/101/n');
  /* the Pass keeps where you scrolled while live updates arrive (someone else chatting moves the meter) */
  await p.evaluate(()=>{const t=document.getElementById('xmTrack');t.scrollLeft=1200});await sleep(1700);
  const sf1=sim.get('xmas/u/101/sf');for(let i=0;i<3;i++){await ps.evaluate(()=>ICH.XmasFB.call('oGrant',{target:'101',sf:1}));await sleep(700)}await sleep(2200);
  ok(sim.get('xmas/u/101/sf')===sf1+3&&await p.evaluate(()=>ICH.Xmas.view().sf)===sf1+3,'live updates arrived while scrolled');
  ok(await p.evaluate(()=>document.getElementById('xmTrack').scrollLeft)===1200,'the Pass stays where you scrolled');
  await p.evaluate(()=>{document.getElementById('xmTrack').scrollLeft=0});await sleep(1700);
  await p.click('.xm-cell.can .xm-claim');await sleep(2000);
  ok(sim.get('ich2/orbs/101/n')===orbs0+X.rewardOf('f',1).o,'Claim: its Orbs (same write as the claim)');
  await p.click('[data-act="xmClaimAll"]');await sleep(6000);
  ok(sim.get('ich2/inventory/101/np_wfpines')&&sim.get('ich2/users/101/badges/wf26')==='wf26','Claim all: nameplate + Winterfest badge');
  ok(sim.get('ich2/inventory/101/bb_wfxmas')!=null,'…and the chat bubble');
  ok(await p.evaluate(()=>ICH.XmasFB.claimable().length)===0,'nothing left to claim');
  /* emoji are kept: the picker has the Winterfest section with what alice owns */
  ok(await p.evaluate(()=>{const h=ICH.EmojiPicker.html();return /data-sec="wf"/.test(h)&&/:wftree:/.test(h)&&!/:wfpopper:/.test(h)}),'emoji picker: owned Winterfest emoji (and only those)');
  /* Daily Spin x5 */
  ok(await p.evaluate(()=>ICH.Orbs.mult())===5,'Daily Spin is x5 during Winterfest');
  { const o0=sim.get('ich2/orbs/101/n');const amt=await p.evaluate(()=>ICH.Orbs.spin());ok(amt>=50&&amt<=125&&sim.get('ich2/orbs/101/n')===o0+amt,'spin paid '+amt+' Orbs (rules allow up to 125)') }
  /* Gold */
  await p.click('[data-act="xmBuyGold"]');await p.waitForSelector('.modal .btn.primary');await p.click('.modal .btn.primary');await sleep(6000);
  ok(sim.get('xmas/gold/101')!=null&&sim.get('ich2/orbs/101/last')!=null,'Gold bought for 1,500 Orbs');
  ok(sim.get('ich2/inventory/101/np_wflights')&&sim.get('ich2/inventory/101/deco_wfginger'),'Gold rewards reached are handed over');
  await p.screenshot({path:path.join(OUT,'fbonly-gold.png')});
  /* a daily quest, finished and paid (+25, rule-checked) */
  { const ids=await p.evaluate(()=>{const u=ICH.XmasFB.rich();return (u.q&&u.q.ids)||[]});/* (spin is left out: the Daily Spin above already finished it on days it's a quest) */const k={poll:['poll',1],promote:['promote',1],otherhi:['other',1],react5:['rx',5]};
    const id=ids.find(i=>k[i]);if(id){const sq0=(sim.get('xmas/u/101')||{}).sq||0;await p.evaluate(([key,n])=>ICH.XmasFB.bump(key,n),k[id]);await sleep(3000);
      ok(((sim.get('xmas/u/101')||{}).sq||0)===sq0+X.EVENT.quests.sf,'quest “'+id+'” done: +'+X.EVENT.quests.sf)}else console.log('  (today’s quests: '+ids.join(', ')+' – none can be finished instantly here)')}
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
  const pc=await openPage(b,'carol');
  /* v1.15.2: staff (carol is an owner) see "Throw Snowball" too - their menu opens after a suspension lookup */
  await go(pc,'#/server/ich/global');await pc.evaluate(()=>ICH.ctx.user('101',{clientX:400,clientY:300}));await sleep(1500);
  { const thr=await pc.$('text=Throw Snowball');ok(!!thr,'staff: ❄ Throw Snowball in the menu');if(thr)await thr.click();await sleep(2000);
    ok(sim.get('xmas/hits/101/103')!=null,'staff: the snowball lands');await pc.keyboard.press('Escape'); }
  /* v1.15.2: banned from ICH / suspended = offline for everyone, until unbanned */
  { const st=id=>p.evaluate(i=>ICH.Store.presence(i),id);
    ok(await st('102')!=='offline','presence: bob is online');
    await pc.evaluate(()=>ICH.Remote.update({'ich2/bans/ich/102':{at:Date.now(),by:'103',reason:'test'}}));await sleep(1500);
    ok(await st('102')==='offline','presence: banned from ICH -> offline, though still signed in');
    await pc.evaluate(()=>ICH.Remote.update({'ich2/bans/ich/102':null}));await sleep(1500);
    ok(await st('102')!=='offline','presence: unbanned -> online again');
    await pc.evaluate(()=>ICH.Remote.update({'banned/102':true}));await sleep(1500);
    ok(await st('102')==='offline','presence: suspended -> offline');
    await pc.evaluate(()=>ICH.Remote.update({'banned/102':null}));await sleep(1500);
    ok(await st('102')!=='offline','presence: suspension lifted -> online again'); }
  /* v1.15.2: roles in your own server: to yourself and to others, through the rules */
  { const sid=await p.evaluate(()=>{const r=ICH.Store.createServer({name:'Role Test'});return r&&r.server&&r.server.id});await sleep(2500);
    ok(!!sid&&!!sim.get('servers/'+sid),'roles: alice made a server');
    const inv=await p.evaluate(s=>{const r=ICH.Store.createInvite(s,{});return r&&r.invite&&r.invite.code},sid);await sleep(2000);
    await go(pb,'#/invite/'+inv);await sleep(3500);const okb=await pb.$('.modal [data-ok]');if(okb)await okb.click();
    let j=false;for(let t=0;t<20&&!j;t++){await sleep(500);j=!!sim.get('serverMembers/'+sid+'/102')}
    ok(j&&!!sim.get('serverMembers/'+sid+'/102'),'roles: bob joined by invite');
    await p.evaluate(()=>new Promise(r=>setTimeout(r,500)));
    const rid=await p.evaluate(s=>{const r=ICH.Store.createRole(s,{name:'Helpers',color:'#23a55a'});return r&&r.role&&r.role.id},sid);await sleep(2500);
    const rk=await p.evaluate(id=>{const r=ICH.Store.role(id);return r&&(r.rid||id)},rid);
    ok(!!rid&&!!Object.keys(sim.get('serverRoles/'+sid)||{}).find(k=>k!=='everyone'),'roles: role created');
    const a1=await p.evaluate(([s,r])=>ICH.Store.assignRole(s,ICH.Store.meId(),r,true),[sid,rid]);await sleep(2500);
    const roles101=sim.get('serverMembers/'+sid+'/101/roles')||{};
    ok(a1&&a1.ok&&Object.values(roles101).includes(true),'roles: the owner can give themselves a role'+(a1&&a1.ok?'':' ('+(a1&&a1.error)+')'));
    const a2=await p.evaluate(([s,r])=>ICH.Store.assignRole(s,'102',r,true),[sid,rid]);await sleep(2500);
    const roles102=sim.get('serverMembers/'+sid+'/102/roles')||{};
    ok(a2&&a2.ok&&Object.values(roles102).includes(true),'roles: the owner can give bob a role'+(a2&&a2.ok?'':' ('+(a2&&a2.error)+')'));
    ok(await pb.waitForFunction(()=>ICH.IDB.all('members').some(m=>m.userId==='102'&&m.roles&&m.roles.length>0),null,{timeout:8000}).then(()=>true,()=>false),'roles: bob’s page sees his new role');
    /* the menus offer it */
    await go(p,'#/server/'+sid);await p.evaluate(s=>ICH.ctx.member&&ICH.ctx.member(s+':101',{clientX:300,clientY:300}),sid);await sleep(500);
    ok(await p.evaluate(()=>{const it=[...document.querySelectorAll('.menu .mi,.menu button,.menu [role=menuitem]')].find(x=>/Roles/.test(x.textContent));return !!it&&!it.classList.contains('dis')}),'roles: "Roles" is offered on your own member menu');
    await p.keyboard.press('Escape');
    /* role page: Add Members; Members list: + */
    const rid2=await p.evaluate(s=>{const r=ICH.Store.createRole(s,{name:'Artists'});return r&&r.role&&r.role.id},sid);await sleep(2500);
    const rid2now=await p.evaluate(s=>{const r=ICH.Store.roles(s).find(x=>x.name==='Artists');return r&&r.id},sid);
    await go(p,'#/serversettings/'+sid+'/roles');await sleep(800);
    await p.evaluate(id=>{const el=document.querySelector('[data-act="selRole"][data-id="'+id+'"]');el&&el.click()},rid2now);await sleep(500);
    const addb=await p.$('[data-act="roleAddMembers"]');ok(!!addb,'roles: the role page has “Add Members”');
    if(addb){await addb.click();await sleep(500);await p.click('.ram-row:has([data-u="102"])');await p.click('#ramGo');await sleep(2500)}
    ok(Object.keys(sim.get('serverMembers/'+sid+'/102/roles')||{}).length===2,'roles: Add Members gave bob the role');
    await go(p,'#/serversettings/'+sid+'/members');await sleep(800);
    const plus=await p.$('.mmrow [data-act="memberAddRole"][data-id="101"]');ok(!!plus,'roles: the Members list has a + to add a role');
    if(plus){await plus.click();await sleep(400);await p.click('.menu .mi:has-text("Artists")');await sleep(2500)}
    ok(Object.keys(sim.get('serverMembers/'+sid+'/101/roles')||{}).length===2,'roles: + gave yourself a role');
    await go(p,'#/server/ich/global');
    if(process.env.DBG)console.log('DBG roles',JSON.stringify({sid,inv,rid,rk,roles101,roles102,den:denials.slice(-6)})); }
  /* v1.15.2: 3000 gives everyone online some Orbs */
  { const before={a:(sim.get('ich2/orbs/101')||{}).n||0,b:(sim.get('ich2/orbs/102')||{}).n||0};
    await go(ps,'#/settings/owner');await sleep(1500);await ps.fill('#otGiftN','250');await ps.click('[data-act="otGiftOnline"]');await sleep(500);
    const okb=await ps.$('.modal [data-ok]');if(okb)await okb.click();await sleep(3000);
    const after={a:(sim.get('ich2/orbs/101')||{}).n||0,b:(sim.get('ich2/orbs/102')||{}).n||0};
    ok(after.a===before.a+250&&after.b===before.b+250,'Orbs gift: everyone online got 250 ('+JSON.stringify([before,after])+')');
    ok(/You got 250 Orbs/.test(await toasts(p)),'Orbs gift: they see a message');
    ok(!sim.get('ich2/orbs/3000')||((sim.get('ich2/orbs/3000')||{}).last||'').indexOf('gift:')!==0,'Orbs gift: not to yourself'); }
  /* 3000: unlimited snowballs */
  { let n=0;for(let i=0;i<12;i++){const r2=await ps.evaluate(t=>ICH.XmasFB.call('throw',{target:t}),i%2?'101':'102');if(r2&&r2.ok)n++;else{console.log('    3000 throw',i,JSON.stringify(r2));break}await sleep(150)}
    ok(n===12&&(sim.get('xmas/u/3000')||{}).sbn>=12,'3000: 12 snowballs in a row, more than the daily 10'); }
  await go(pc,'#/settings/owner');await sleep(1500);await pc.evaluate(()=>{const t=document.querySelector('[data-act="otTab"][data-k="event"]');t&&t.click()});await sleep(2500);/* v1.20: Owner Tools are tabs */
  ok(await pc.evaluate(()=>/Event: Winterfest 2026/.test(document.body.innerText)&&/participants/.test(document.body.innerText)),'Owner Tools → Event shows stats');
  ok(await pc.evaluate(()=>!document.querySelector('[data-act="xmOGrant"]')),'other owners get no grant buttons');
  r=await pc.evaluate(()=>ICH.XmasFB.call('oGrant',{target:'101',sf:10}));ok(!r.ok,'…and can’t grant');
  r=await pc.evaluate(()=>ICH.XmasFB.call('oPause',{paused:true}));ok(r.ok&&sim.get('xmas/cfgo/paused')===true,'an owner can pause earning');
  await pc.evaluate(()=>ICH.XmasFB.call('oPause',{paused:false}));
  await pc.evaluate(()=>{const t=document.querySelector('[data-act="otTab"][data-k="security"]');t&&t.click()});await sleep(1500);
  ok(await pc.evaluate(()=>/Running on Firebase only/.test(document.body.innerText)),'Security Center: Firebase-only mode');
  /* v1.15: uploads. Alice sends a GIF, a sound and a 1.4 MB file (3 pieces); Bob gets them through the rules-checked database */
  { const gif=Buffer.from('R0lGODlhAgACAPABAP8AAP///yH5BAAKAAAAIf8LTkVUU0NBUEUyLjADAQAAACwAAAAAAgACAAACAoRRADs=','base64');
    const wav=(()=>{const n=8000,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.sin(i/4)*8000),44+i*2);return b})();
    const big=Buffer.alloc(1400000);for(let i=0;i<big.length;i++)big[i]=(i*7919)&255;
    await go(p,'#/server/ich/global');await sleep(800);
    await p.setInputFiles('#fileIn',[{name:'party.gif',mimeType:'image/gif',buffer:gif},{name:'beep.wav',mimeType:'audio/wav',buffer:wav},{name:'notes.bin',mimeType:'application/octet-stream',buffer:big}]);await sleep(1500);
    await p.focus('#composer');await p.press('#composer','Enter');await sleep(6000);
    const ms=Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===101&&m.files);const m=ms[ms.length-1]||{};const fl=Object.values(m.files||{});
    ok(fl.length===3&&fl.every(f=>/^ich2f:[A-Za-z0-9_-]{20}$/.test(f.url)),'uploads: the message points at 3 stored files');
    ok(fl.map(f=>f.kind).join()==='gif,audio,file','uploads: kinds gif / audio / file');
    const ids=fl.map(f=>f.url.slice(6)),fm=ids.map(i=>sim.get('ich2/files/'+i+'/m')||{});
    ok(fm.every((x,i)=>x.by===101&&x.size===[gif.length,wav.length,big.length][i]),'uploads: each file’s details (uploader, size) are stored');
    ok(Object.keys(sim.get('ich2/files/'+ids[2]+'/c')||{}).length===3&&fm[2].n===3,'uploads: the 1.4 MB file went up in 3 pieces');
    ok(!denials.some(d=>/ich2\/files|messages\/global/.test(d)),'uploads: nothing refused by the rules');
    await go(pb,'#/server/ich/global');await sleep(2500);
    ok(await pb.evaluate(()=>{const g=[...document.querySelectorAll('.fgif')].pop();return !!(g&&g.classList.contains('ready')&&/^blob:/.test(g.querySelector('img').src))}),'uploads: Bob sees the GIF (downloaded from the database)');
    await pb.evaluate(()=>{const a=[...document.querySelectorAll('.faud .fa-pp')].pop();a.click()});await sleep(2500);
    ok(await pb.evaluate(()=>{const a=[...document.querySelectorAll('.faud')].pop();return a.classList.contains('on')&&a.querySelector('.fa-tot').textContent==='0:01'}),'uploads: Bob can play the sound (Discord-style player)');
    const dl=pb.waitForEvent('download',{timeout:8000}).catch(()=>null);await pb.evaluate(()=>{const f=[...document.querySelectorAll('.ffile .ff-dl')].pop();f.click()});const d=await dl;
    let same=false;if(d){const fp=await d.path();same=fp&&fs.readFileSync(fp).equals(big)}ok(d&&d.suggestedFilename()==='notes.bin'&&same,'uploads: Bob downloads the file, byte for byte');
    /* deleting the message deletes its files */
    const mid=await p.evaluate(()=>ICH.Store.messages('global').filter(x=>(x.attach||[]).some(a=>a.fid)).pop().id);
    await p.evaluate(id=>ICH.IDB.del('messages',ICH.IDB.get('messages',id)?id:id),mid);await sleep(3500);
    ok(ids.every(i=>!sim.get('ich2/files/'+i)),'uploads: deleting the message deletes its files');
    /* Nitro animated avatar: refused without Nitro (the profile still saves) */
    await p.evaluate(()=>ICH.Store.updateMe({avatarGif:'data:image/gif;base64,R0lGODlhAgACAPABAP8AAP///yH5BAAKAAAAIf8LTkVUU0NBUEUyLjADAQAAACwAAAAAAgACAAACAoRRADs='}));await sleep(2000);
    ok(!sim.get('avatars/101/g'),'avatar GIF: refused without Nitro');
    denials.splice(0,denials.length,...denials.filter(x=>!/avatars\/101\/g/.test(x)));
    const G='data:image/gif;base64,R0lGODlhAgACAPABAP8AAP///yH5BAAKAAAAIf8LTkVUU0NBUEUyLjADAQAAACwAAAAAAgACAAACAoRRADs=';
    await ps.evaluate(g=>ICH.Store.updateMe({avatarGif:g}),G);await sleep(2000);ok(sim.get('avatars/3000/g')===G,'avatar GIF: saved for an owner / Nitro');
    await pb.evaluate(()=>ICH.Profile.popout('3000',document.querySelector('#composer')||document.body));await sleep(2500);
    ok(await pb.evaluate(()=>{const im=document.querySelector('.profilepop .pcard .av.big>img');return !!im&&/^data:image\/gif/.test(im.src)}),'avatar GIF: plays on their profile for everyone');
    ok(await pb.evaluate(()=>[...document.querySelectorAll('.msg .avwrap img,.mlist img,.member img')].every(i=>!/^data:image\/gif/.test(i.src))),'avatar GIF: chats and lists show the still');
    await pb.evaluate(()=>ICH.popout.close()); }
  /* v1.15.2: reactions remember when, "reacted by" tooltip, @ autocomplete */
  { await go(p,'#/server/ich/global');await go(pb,'#/server/ich/global');
    const mid=await p.evaluate(()=>ICH.Store.messages('global').filter(m=>!m.sys&&!m.ephemeral).pop().id);
    await p.evaluate(id=>ICH.Store.toggleReaction(id,'🔥'),mid);await sleep(1500);await pb.evaluate(id=>ICH.Store.toggleReaction(id,'🔥'),mid);await sleep(2000);
    const rx=sim.get('reactions/global/'+mid)||{},fire=Object.values(rx)[0]||{};
    ok(typeof fire['101']==='number'&&typeof fire['102']==='number'&&fire['102']>=fire['101'],'reactions: stored with the time they were added');
    const b=await pb.$('.msg[data-mid="'+mid+'"] .react[data-e]');if(b){await b.hover();await sleep(600)}
    ok(await pb.evaluate(()=>{const t=document.querySelector('.rx-tip');return !!t&&/bob|You/.test(t.innerText)&&/alice/.test(t.innerText)&&/reacted with/.test(t.innerText)}),'reactions: hovering shows who reacted (newest first)');
    await pb.mouse.move(5,5);await pb.click('#composer');await pb.keyboard.type('hi @ali');await sleep(400);
    ok(await pb.evaluate(()=>[...document.querySelectorAll('.mac-r .mac-u')].some(x=>x.textContent==='alice')),'@ autocomplete finds people online');
    await pb.keyboard.press('Enter');await sleep(150);ok(await pb.$eval('#composer',e=>e.value)==='hi \u2068@alice\u2069 ','picking inserts @username as one piece (a pill)');
    await pb.keyboard.press('Backspace');await pb.keyboard.press('Backspace');ok(await pb.$eval('#composer',e=>e.value)==='hi ','Backspace removes the whole ping');
    await pb.keyboard.type('@ali');await sleep(300);await pb.keyboard.press('Tab');await pb.keyboard.type('ping test');await pb.keyboard.press('Enter');await sleep(2500);
    const sent=Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===102).pop()||{};
    ok(sent.text==='hi <@101> ping test','a ping is stored by user id (<@101>)');
    ok(await p.evaluate(()=>{const ms=[...document.querySelectorAll('.msg')];const m=ms[ms.length-1];return /@alice/.test(m.innerText)&&m.classList.contains('has-mention')}),'it shows as @alice and pings her');
    await pb.fill('#composer','');await pb.keyboard.press('Escape'); }
  /* no backend traffic at all */
  ok([p,ps,pb,pc].every(x=>x.__backend()===0),'no page called a backend');
  for(const pg of [p,ps,pb,pc,p2])ok(!pg.__errs.length,'no page errors'+(pg.__errs.length?': '+pg.__errs.slice(0,2).join(' | '):''));
  console.log('\nRefused writes seen during the run ('+denials.length+'):');console.log([...new Set(denials)].slice(0,30).join('\n'));
  await b.close();
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
