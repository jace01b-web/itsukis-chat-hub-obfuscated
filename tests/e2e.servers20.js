/* tests/e2e.servers20.js - v1.20 servers: announcement channels, server settings saved online, server tags (harness from e2e.buylevel.js)
 * tests/e2e.buylevel.js - v1.19 Pass tab: buy a level for 350 Orbs; it counts on the leaderboard. (Harness copied from e2e.wheel.js:: the Christmas Wheel, winter roles, limited-time badges and DM pings, with NO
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
function seed(){const users={3000:'suki',101:'alice',102:'bob',103:'carol',104:'dan',105:'erin',106:'finn',107:'gus',67:'outsider'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{103:1},customroles:{'Elite':{name:'Elite',color:'#ff0000',rank:5,members:{101:1}},'Old Timer':{name:'Old Timer',color:'#00ff00',rank:2,members:{},expires:{3000:1}}},roles:{3000:{gold:true}},ich2:{orbs:{101:{n:100},102:{n:100}},private:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]=n==='bob'?{email:'bob@itsuki.local'}:n==='carol'?{email:'carol@gmail.com'}:{alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  s.vip={102:{perm:true}};s.mvp={105:true};s.mods={106:1};s.ich2.nitroTrial={107:T0+DAY};
  const M=(k,id,t,txt)=>s.messages.global[k]={senderId:id,at:T0+t,text:txt};
  M('-E1',104,1e3,'@everyone plain member');M('-E2',102,2e3,'@everyone nitro basic');M('-E3',105,3e3,'@here nitro');
  M('-E4',103,4e3,'@everyone owner');M('-E5',106,5e3,'@everyone mod');M('-E6',107,6e3,'@everyone nitro trial');M('-E7',104,7e3,'@here plain again');
  s.friends={101:{102:true,103:true,104:true},102:{101:true},103:{101:true},104:{101:true}};
  s.messages.global={'-Sa1':{senderId:101,at:T0-60e3,text:'hi from alice'}};
  s.ich2.orbs=Object.assign(s.ich2.orbs||{},{101:{n:1000}});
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
async function open(b,user,id){const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){console.log("DENIED",uid,r.why,Object.keys(up).join(","));return {denied:true,why:r.why}};changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
(async()=>{const b=await chromium.launch();console.log('Servers v1.20 e2e');
  const p=await open(b,'alice',101);
  /* 1. a server from a template with an announcement channel (the rules refused 'announce' before) */
  const sid=await p.evaluate(()=>{const r=ICH.Store.createServer({name:'Gondor',template:'club'});return r&&r.server&&r.server.id});await sleep(3500);
  ok(!!sid&&!!sim.get('servers/'+sid),'server made');
  const chans=Object.values(sim.get('serverChannels/'+sid)||{});ok(chans.some(c=>c.type==='announce'),'template announcement channel saved ('+chans.map(c=>c.type).join(',')+')');
  const r1=await p.evaluate(s=>{const r=ICH.Store.createChannel(s,{name:'news',type:'announce'});return r&&r.ok},sid);await sleep(2500);
  ok(r1&&Object.values(sim.get('serverChannels/'+sid)||{}).some(c=>c.name==='news'&&c.type==='announce'),'owner creates an announcement channel');
  /* 2. settings: description, default notifications are saved online now */
  await p.evaluate(s=>{ICH.Store.updateServer(s,{desc:'For Gondor!',defNotif:'mentions'})},sid);await sleep(2000);
  ok(sim.get('servers/'+sid+'/desc')==='For Gondor!','description saved online');ok(sim.get('servers/'+sid+'/defNotif')==='mentions','default notifications saved');
  /* 3. server tag: needs Level 1; give the server 2 boosts straight in the database */
  sim.tree.mvp=Object.assign({},sim.tree.mvp,{101:true});sim.tree.ich2.boostSlots=Object.assign({},sim.tree.ich2.boostSlots,{101:{0:sid,1:sid}});sim.tree.ich2.boosts=Object.assign({},sim.tree.ich2.boosts,{[sid]:{'101_0':true,'101_1':true}});changed(['mvp/101','ich2/boostSlots/101','ich2/boosts/'+sid]);await sleep(2500);
  await p.evaluate(s=>location.hash='#/serversettings/'+s+'/tag',sid);await sleep(1800);
  const lvl=await p.evaluate(s=>ICH.Store.boostLevel(s),sid);
  ok(await p.evaluate(()=>!!document.querySelector('.snav-i.active')&&/Server Tag/.test(document.querySelector('.snav-i.active').textContent)),'Server Tag has its own settings page');
  await p.fill('#stTag','gond').catch(()=>{});
  await p.evaluate(()=>{const b=[...document.querySelectorAll('.st-b')].find(x=>x.dataset.v==='🐉');b&&b.click();const c=[...document.querySelectorAll('.st-colors .colordot')].find(x=>x.dataset.v==='#eb459e');c&&c.click()});
  ok(await p.evaluate(()=>/GOND/.test(document.querySelector('#stPrev').textContent)),'live preview shows the tag while typing');
  await p.evaluate(()=>{const b=document.querySelector('[data-act="stSave"]');b&&b.click()});await sleep(2000);
  ok(sim.get('servers/'+sid+'/tag')==='GOND','tag saved (level '+lvl+'): '+sim.get('servers/'+sid+'/tag'));
  ok(sim.get('servers/'+sid+'/tagE')==='🐉'&&sim.get('servers/'+sid+'/tagC')==='#eb459e','badge and colour saved: '+sim.get('servers/'+sid+'/tagE')+' '+sim.get('servers/'+sid+'/tagC'));
  /* 4. alice adopts it from the settings page (like Discord's Adopt Tag) */
  await p.evaluate(()=>ICH.render());await sleep(800);
  await p.evaluate(()=>{const b=document.querySelector('.st-right [data-act="tagAdopt"]');b&&b.click()});await sleep(2500);
  ok(sim.get('ich2/users/101/stag')===sid&&sim.get('ich2/users/101/stagT')==='GOND'&&sim.get('ich2/users/101/stagC')==='#eb459e','alice wears [GOND] (with its colour)');
  ok(!sim.update('u101',{'ich2/users/101/stagT':'FAKE'},Date.now()).ok,'can’t fake a tag text');
  ok(sim.update('u101',{'ich2/users/101/stagT':'gond'},Date.now()).ok,'letter case doesn’t matter');
  await p.evaluate(()=>location.hash='#/server/ich/global');await sleep(1500);
  await p.evaluate(()=>{const r=ICH.Store.sendMessage('global',{text:'for gondor everyone'});return r&&r.ok});await sleep(2500);
  ok(await p.evaluate(()=>[...document.querySelectorAll('.msg .stag')].some(t=>/GOND/.test(t.textContent))),'the tag shows next to her name in chat');
  /* 5. click the tag: Discord-style popout with Remove / Adopt */
  await p.evaluate(()=>{const t=[...document.querySelectorAll('.msg .stag')].find(t=>/GOND/.test(t.textContent));t&&t.click()});await sleep(700);
  ok(await p.evaluate(()=>{const x=document.querySelector('.tagpop');return !!x&&/Gondor/.test(x.textContent)&&!!x.querySelector('[data-act="tagRemove"]')}),'clicking the tag opens its popout (server name, Remove Tag)');
  await p.evaluate(()=>document.querySelector('.tagpop [data-act="tagRemove"]').click());await sleep(2000);
  ok(sim.get('ich2/users/101/stag')==null,'Remove Tag takes it off');
  await p.evaluate(s=>{ICH.Store.updateMe({stag:s,stagT:'GOND',stagE:'🐉',stagC:'#eb459e'})},sid);await sleep(2000);
  /* 6. the owner renames the tag: everyone wearing it updates (no stale copy) */
  sim.tree.servers[sid].tag='GDR';changed(['servers/'+sid]);await sleep(9500);
  ok(await p.evaluate(()=>[...document.querySelectorAll('.msg .stag')].some(t=>/GDR/.test(t.textContent))),'a renamed tag shows its new name right away');
  ok(sim.get('ich2/users/101/stagT')==='GDR','her saved copy follows the rename: '+sim.get('ich2/users/101/stagT'));
  /* 7. rules: an owner without a member row may still wear it; the official server's tag */
  const sim2=sim.tree;sim2.servers.zz1={name:'Solo',ownerId:102,createdAt:1,tag:'SOLO'};
  ok(sim.update('u102',{'ich2/users/102/stag':'zz1','ich2/users/102/stagT':'SOLO'},Date.now()).ok,'a server owner can wear their tag even without a member row');
  ok(!sim.update('u101',{'ich2/users/101/stag':'ich','ich2/users/101/stagT':'ICH'},Date.now()).ok,'no official tag set yet: refused');
  ok(sim.update('u3000',{'ich2/ichTag':{t:'ICH',e:'❄️',c:'#ed4245'}},Date.now()).ok,'the owner saves Itsuki’s Chat Hub’s tag online');
  ok(sim.update('u101',{'ich2/users/101/stag':'ich','ich2/users/101/stagT':'ich','ich2/users/101/stagE':'❄️'},Date.now()).ok,'anyone can wear the official tag');
  ok(!sim.update('u101',{'ich2/ichTag/t':'HAX'},Date.now()).ok,'normal people can’t change the official tag');
  /* 8. v1.20.3 someone else's tag: the card shows the real server (not "?") and a Join button for a public server */
  const T=Date.now();sim.tree.servers.zz9={name:'Bob Land',ownerId:102,createdAt:T-40*864e5,tag:'BOBS',tagE:'🔥',desc:'The best server on ICH.'};
  sim.tree.serverMembers.zz9={102:{at:T,roles:{}},104:{at:T,roles:{}}};sim.tree.servers.zz8={name:'Secret Base',ownerId:102,createdAt:T,tag:'SHH',priv:true};sim.tree.serverMembers.zz8={102:{at:T,roles:{}}};
  const pop=async sidX=>{await p.evaluate(s=>{ICH.popout.close();const el=document.createElement('span');el.dataset.id=s;el.dataset.uid='102';el.style.cssText='position:fixed;left:400px;top:300px';document.body.appendChild(el);ICH.actions.tagPop(el)},sidX);await sleep(2500);return p.evaluate(()=>{const x=document.querySelector('.tagpop');return x?{t:x.innerText,join:!!x.querySelector('[data-act="tagJoin"]'),ico:(x.querySelector('.sicon')||{}).textContent||''}:null})};
  let c9=await pop('zz9');
  ok(c9&&/Bob Land/.test(c9.t)&&/2 Members/.test(c9.t)&&/best server/.test(c9.t)&&c9.ico==='BL','a server you’re not in shows its name, icon, members and description: '+JSON.stringify(c9));
  ok(c9&&c9.join,'…with a Join Server button (it’s public)');
  await p.evaluate(()=>document.querySelector('.tagpop [data-act="tagJoin"]').click());await sleep(7500);
  ok(!!sim.get('serverMembers/zz9/101'),'Join Server from the tag card works '+await p.evaluate(()=>[...document.querySelectorAll('#toasts .toast')].map(t=>t.innerText).join(' | ')));
  let c8=await pop('zz8');
  ok(c8&&/Secret Base/.test(c8.t)&&!c8.join&&/private/.test(c8.t),'a private server: no Join button, says it’s invite-only '+JSON.stringify(c8));
  ok(!sim.update('u101',{'serverMembers/zz8/101':{at:Date.now(),roles:{}},'userServers/101/zz8':true},Date.now()).ok,'the rules refuse joining a private server without an invite');
  /* 9. making a server private (Server Settings > Overview > Privacy) */
  await p.evaluate(()=>ICH.popout.close());await p.evaluate(s=>location.hash='#/serversettings/'+s+'/overview',sid);await sleep(1500);
  await p.evaluate(()=>{const b=document.querySelector('[data-act="srvPrivacy"][data-v="priv"]');b&&b.click()});await sleep(2000);
  ok(sim.get('servers/'+sid+'/priv')===true,'Privacy → Private is saved');
  ok(!sim.update('u104',{['serverMembers/'+sid+'/104']:{at:Date.now(),roles:{}}},Date.now()).ok,'…and nobody can join it from its tag any more');
  ok(!sim.update('u101',{['serverDiscovery/'+sid]:{name:'Gondor',at:Date.now()}},Date.now()).ok,'…or list it in Discover');
  /* 10. dragging servers in the rail (mouse), with the rail redrawing mid-drag */
  await p.evaluate(()=>location.hash='#/friends');await sleep(1500);
  const order0=await p.evaluate(()=>[...document.querySelectorAll('#rail .rail-item.srv')].map(x=>x.dataset.sid));
  ok(order0.length>=3,'three servers in the rail: '+order0.join(','));
  const box=async sid=>p.evaluate(s=>{const r=document.querySelector('#rail .rail-item.srv[data-sid="'+s+'"]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,h:r.height}},sid);
  const last=order0[order0.length-1],b0=await box(order0[0]),bl=await box(last);
  await p.mouse.move(bl.x,bl.y);await p.mouse.down();await p.mouse.move(bl.x,bl.y-10,{steps:3});
  ok(await p.evaluate(()=>!!document.querySelector('.rail-ghost')&&document.querySelector('.rail-dropline').style.display==='block'),'the server lifts and a drop line shows');
  await p.evaluate(()=>ICH.refresh(['*']));await sleep(300);
  await p.mouse.move(b0.x,b0.y-b0.h/2+4,{steps:12});await sleep(200);await p.mouse.up();await sleep(800);
  const order1=await p.evaluate(()=>[...document.querySelectorAll('#rail .rail-item.srv')].map(x=>x.dataset.sid));
  ok(order1[0]===last&&order1.length===order0.length,'dropped at the top (even though the rail redrew mid-drag): '+order1.join(','));
  ok(await p.evaluate(()=>JSON.stringify(ICH.Store.pref('serverOrder',[])))===JSON.stringify(order1),'the order is saved');
  ok(await p.evaluate(()=>!document.querySelector('.rail-ghost,.rail-dropline')&&!ICH.railDragging),'nothing left floating');
  ok(await p.evaluate(()=>location.hash)==='#/friends','the drop didn’t also open the server');
  await p.click('#rail .rail-item.srv[data-sid="'+order1[1]+'"] .rbtn');await sleep(800);
  ok(await p.evaluate(s=>location.hash.indexOf('#/server/'+s)===0,order1[1]),'a normal click still opens a server');
  ok(!p.__errs.length,'no page errors '+p.__errs.slice(0,2).join(' | '));
  ok(!denials.length,'no refused writes: '+denials.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
