/* tests/e2e.guard.js - v1.16 switching accounts, browser locks (ban evasion), account age, raids, Orbs safety; fake Firebase + real rules
 * goes through the real firebase/rules.json (tests/rulesim.js), so anything the rules would refuse fails here too.
 *   python3 -m http.server 8123   (in the site folder)      then:   NODE_PATH=$(npm root -g) node tests/e2e.guard.js */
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
const KRE=/^[A-Za-z0-9_-]{22}$/;
const lockText=p=>p.evaluate(()=>{const l=document.querySelector('.composer.disabled .lockmsg');return l?l.textContent:''});
const lastFrom=id=>Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===id).length;
async function say(p,text){await p.fill('#composer',text);await p.press('#composer','Enter');await sleep(2500)}
(async()=>{const b=await chromium.launch();
  console.log('Account switching, ban evasion, account age, raids (every read and write checked by firebase/rules.json)');
  const ps=await openPage(b,'suki');await sleep(1500);
  const p=await openPage(b,'alice');await sleep(3000);
  /* ---------- the browser key ---------- */
  const keyA=await p.evaluate(()=>localStorage.getItem('ich_dk'));
  ok(KRE.test(keyA||''),'each browser gets a random key');
  ok((sim.get('sec/ev/dv/101')||{}).d===keyA,'signing in records which browser the account is on');
  ok(!!sim.get('sec/ev/ud/101/'+keyA)&&!!sim.get('sec/ev/dl/'+keyA+'/101'),'…and the account ↔ browser links (staff-only)');
  ok(await p.evaluate(k=>new Promise(r=>{const q=indexedDB.open('ich-dk',1);q.onsuccess=()=>{const g=q.result.transaction('k').objectStore('k').get('d');g.onsuccess=()=>r(g.result===k);g.onerror=()=>r(false)};q.onerror=()=>r(false)}),keyA),'…and a second copy in IndexedDB');
  ok(sim.get('sec/ev/c/from')===201,'an owner’s page marks where “new accounts” start (next account number)');
  /* ---------- Orbs: spending reads the real balance ---------- */
  { const it=await p.evaluate(()=>{const l=(ICH.Shop&&ICH.Shop.items||[]).filter(i=>ICH.Orbs.priceOf(i.id)!=null&&!ICH.Store.owns(i.id)&&i.type!=='bundle').sort((a,b)=>ICH.Orbs.priceOf(a.id)-ICH.Orbs.priceOf(b.id));return l[0]?{id:l[0].id,price:ICH.Orbs.priceOf(l[0].id)}:null});
    const before=(sim.get('ich2/orbs/101')||{}).n;
    if(it&&before>=it.price){await p.evaluate(()=>{const w=ICH.IDB.get('wallet','101');ICH.IDB.cache?0:0;ICH.IDB.put('wallet',Object.assign({},w,{id:'101',orbs:(w&&w.orbs||0)-500}))});
      const r=await p.evaluate(id=>ICH.Orbs.buy(ICH.Shop.items.find(i=>i.id===id)).then(x=>({ok:true,x}),e=>({ok:false,e:e.message})),it.id);await sleep(1500);
      ok(r.ok&&(sim.get('ich2/orbs/101')||{}).n===before-it.price,'Orbs: a stale balance on screen can’t lower the real one ('+before+' − '+it.price+' = '+(sim.get('ich2/orbs/101')||{}).n+')')}
    else ok(false,'Orbs: no item to test with '+JSON.stringify({it,before})); }
  /* ---------- the reported bug: switching accounts ---------- */
  await p.evaluate(()=>{ICH.IDB.put('accounts',{id:'102'});ICH.Remote.wantUser('102')});await sleep(1500);
  await p.evaluate(()=>ICH.IDB.meta.set('me','102'));await sleep(3500);
  ok(await p.evaluate(()=>ICH.Store.meId()==='101'&&ICH.Remote.me==='101'),'the page can never show one account while signed in as another');
  await p.evaluate(()=>ICH.Store.switchAccount('102'));await sleep(2000);
  ok(await p.evaluate(()=>{const u=document.querySelector('#auUser');return !!u&&u.value==='bob'}),'Switch Accounts signs out and opens the login form with that username');
  await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId()==='102'&&ICH.Remote.me==='102',null,{timeout:25000});await sleep(3000);
  ok(true,'…then it’s really bob (page and database agree)');
  ok((sim.get('sec/ev/dv/102')||{}).d===keyA,'bob on the same browser: same browser key');
  await go(p,'#/server/ich/global');await sleep(800);
  let n0=lastFrom(102);await say(p,'hello from bob on a shared browser');ok(lastFrom(102)===n0+1,'bob can chat in ICH');
  /* ---------- ban evasion: alice is banned, bob shares her browser ---------- */
  const rb=await ps.evaluate(()=>ICH.Store.banMember('ich','101',{reason:'spam'}));await sleep(4500);
  ok(rb&&rb.ok&&!!sim.get('ich2/bans/ich/101'),'staff ban alice from ICH chat');
  ok((sim.get('sec/ev/dk/'+keyA)||{}).u===101&&(sim.get('sec/ev/dk/'+keyA)||{}).t===0,'…which locks every browser she used');
  await go(p,'#/server/ich/global');await sleep(1500);
  const lt=await lockText(p);await p.screenshot({path:path.join(OUT,'guard-locked.png')}).catch(()=>{});ok(/browser can’t chat in ICH/.test(lt)&&/alice/i.test(lt),'bob’s composer explains it ('+lt.slice(0,90)+'…)');
  ok(await p.evaluate(()=>!ICH.Store.sendMessage('global',{text:'evading'}).ok),'bob can’t send in ICH from the page');
  const raw=await p.evaluate(()=>ICH.Remote.update({['messages/global/-Mevade'+Date.now()]:{senderId:102,at:{'.sv':'timestamp'},text:'sneaky direct write'},'lastSend/102':{'.sv':'timestamp'}}).then(()=>'ok',e=>'refused'));
  ok(raw==='refused','…nor by writing to the database directly (the rules refuse it)');
  const dn=denials.length;ok(await p.evaluate(()=>ICH.Remote.update({'sec/ev/dv/102':{d:'Z'.repeat(22),at:{'.sv':'timestamp'}}}).then(()=>'ok',()=>'refused'))==='refused','…nor by making up a new browser key');denials.splice(dn);
  /* the Owner Tools: locked list + same-browser accounts */
  await ps.evaluate(()=>ICH.ownerLookup('101'));await sleep(3500);
  await ps.evaluate(()=>{const e=[...document.querySelectorAll('.ot-note')].find(x=>/Same browser/.test(x.textContent));if(e)e.scrollIntoView({block:'center'})});await sleep(300);await ps.screenshot({path:path.join(OUT,'guard-card.png')}).catch(()=>{});
  await ps.evaluate(()=>{const e=[...document.querySelectorAll('h4')].find(x=>/Ban evasion/.test(x.textContent));if(e)e.scrollIntoView({block:'start'})});await sleep(300);await ps.screenshot({path:path.join(OUT,'guard-panel.png')}).catch(()=>{});
  ok(await ps.evaluate(()=>/Same browser:[\s\S]*bob/.test(document.body.innerText)),'Owner Tools: alice’s card shows bob uses the same browser');
  /* v1.20: Owner Tools are tabs; the ban-evasion panel is under Security */
  await ps.evaluate(()=>{const t=document.querySelector('[data-act="otTab"][data-k="security"]');t&&t.click()});await sleep(2500);
  ok(await ps.evaluate(()=>/Ban evasion/.test(document.body.innerText)),'Owner Tools: “Ban evasion & raids” card');
  {let seen=false;for(let i=0;i<16&&!seen;i++){seen=await ps.evaluate(()=>{const l=[...document.querySelectorAll('.ot-card .ot-list')].pop();if(l)l.scrollIntoView({block:'center'});return /Locked browsers[\s\S]*alice/.test(document.body.innerText)});if(!seen)await sleep(500)}
    if(!seen)console.log('   DEBUG',await ps.evaluate(()=>{const l=[...document.querySelectorAll('.ot-card .ot-list')].pop();if(!l)return 'nolist';const cs=getComputedStyle(l),r=l.getBoundingClientRect(),li=l.firstElementChild,c2=li&&getComputedStyle(li);return JSON.stringify({d:cs.display,v:cs.visibility,h:r.height,cv:cs.contentVisibility,lid:c2&&c2.display,lih:li&&li.getBoundingClientRect().height,it:l.innerText.slice(0,60),tc:l.textContent.slice(0,60)})}));
    ok(seen,'Owner Tools: the locked list shows it')}
  await ps.evaluate(()=>{const t=document.querySelector('[data-act="otTab"][data-k="members"]');t&&t.click()});await sleep(800);
  /* unban lifts it */
  await ps.evaluate(()=>ICH.Store.unbanMember('ich','101'));await sleep(5000);
  ok(!sim.get('sec/ev/dk/'+keyA),'unbanning alice lifts the browser lock');
  await go(p,'#/server/ich/global');await sleep(1500);n0=lastFrom(102);await say(p,'free again');ok(lastFrom(102)===n0+1,'bob can chat in ICH again');
  /* a timeout from a mod-level action: locked for exactly as long */
  await ps.evaluate(()=>ICH.Store.muteMember('ich','101',{reason:'calm down',ms:600000}));await sleep(5000);
  const dk=sim.get('sec/ev/dk/'+keyA)||{};ok(dk.u===101&&dk.t>Date.now()&&Math.abs(dk.t-(sim.get('muted/101')||0))<2,'a timeout locks the browser for exactly the timeout');
  await ps.evaluate(()=>ICH.Store.unmuteMember('ich','101'));await sleep(5000);ok(!sim.get('sec/ev/dk/'+keyA),'removing the timeout lifts it');
  /* ---------- account age ---------- */
  await ps.evaluate(()=>ICH.Remote.update({'sec/ev/c/from':102}));await sleep(3500);
  ok(typeof sim.get('sec/reg/u102/at')==='number','a “new” account gets its creation time stamped by the database');
  await go(p,'#/server/ich/global');await sleep(1500);
  await p.screenshot({path:path.join(OUT,'guard-age.png')}).catch(()=>{});ok(/New accounts can chat in ICH once they’re 10 min old/.test(await lockText(p)),'new accounts wait 10 minutes for ICH ('+(await lockText(p)).slice(0,60)+'…)');
  await ps.evaluate(()=>ICH.Remote.update({'sec/ev/c/from':201}));await sleep(2500);
  /* ---------- raids ---------- */
  sim.tree.counters.userId+=9;changed(['counters/userId']);
  for(let i=0;i<40&&!((sim.get('sec/cfg/lockUntil')||0)>Date.now());i++)await sleep(100);
  ok((sim.get('sec/cfg/lockUntil')||0)>Date.now()+25*6e4,'a burst of 9 new accounts turns raid lockdown on (from a staff page)');
  await sleep(300);ok(/Raid protection/.test(await toasts(ps)),'…and tells staff');
  await go(ps,'#/server/ich/global');await sleep(800);
  await ps.click('.srv-head [data-act="serverMenu"]');await sleep(400);
  ok(await ps.evaluate(()=>/End Raid Lockdown/.test((document.querySelector('.menu')||{}).innerText||'')),'staff can end it from the ICH server menu');
  await ps.keyboard.press('Escape');
  await ps.evaluate(()=>ICH.Guardian.lockdown(0));await sleep(1000);ok(!((sim.get('sec/cfg/lockUntil')||0)>Date.now()),'…ended');
  /* v1.18.3: some people couldn't post in ICH with no explanation */
  { await go(p,'#/server/ich/global');const me=await p.evaluate(()=>String(ICH.Store.meId())),U='u'+me;
    ok(!['3000','103'].includes(me),'(checking as a regular account: '+me+')');
    /* nothing else in the way: no lock on this browser, no ban, no timeout */
    { const dv=(sim.get('sec/ev/dv/'+me)||{}).d,up={['ich2/bans/ich/'+me]:null,['muted/'+me]:null,'sec/cfg/lockUntil':null};if(dv)up['sec/ev/dk/'+dv]=null;sim.update('u3000',up,Date.now());changed(Object.keys(up));await sleep(1500) }
    /* a backend-era session on a network that was blocked then (the backend is gone, so it never changed) */
    sim.update('u3000',{['sec/sess/'+U]:{h:'school1',exp:Date.now()-30*DAY,b:1},'sec/ipBlocks/school1':{until:Date.now()+365*DAY}},Date.now());
    const n0=Object.keys(sim.get('messages/global')||{}).length;
    await p.evaluate(()=>ICH.Store.sendMessage('global',{text:'can i talk now from school'}));await sleep(2500);
    ok(Object.keys(sim.get('messages/global')||{}).length===n0+1,'an old network block from the backend days no longer stops someone posting in ICH');
    /* the browser key went missing from the database: the page notices, registers it again and resends */
    await p.evaluate(()=>{window.__toasts=[];new MutationObserver(()=>{document.querySelectorAll('.toast').forEach(t=>{const x=t.innerText;if(x&&!window.__toasts.includes(x))window.__toasts.push(x)})}).observe(document.body,{childList:true,subtree:true})});
    sim.update('u3000',{['sec/ev/dv/'+me]:null},Date.now());await sleep(300);
    await p.evaluate(()=>ICH.Store.sendMessage('global',{text:'and now after my key vanished'}));await sleep(14000);/* the page retries a refused send for ~6 s first */
    ok(Object.values(sim.get('messages/global')||{}).some(m=>m.text==='and now after my key vanished'),'a missing browser key is fixed by the page and the message goes through');
    ok(!!(sim.get('sec/ev/dv/'+me)||{}).d,'…the key is on file again');
    ok(await p.evaluate(()=>window.__toasts.some(t=>/registered for ICH chat yet/.test(t))),'…and it says what happened');
    /* timed out: says so, instead of "may be muted, sending too fast…" */
    sim.update('u3000',{['muted/'+me]:Date.now()+3600e3},Date.now());await sleep(300);
    const r=await p.evaluate(()=>ICH.Guardian.diagnose());ok(/timed out/.test(r.why||''),'a timeout is named as the reason ('+(r.why||'').slice(0,40)+')');
    sim.update('u3000',{['muted/'+me]:null,['sec/sess/'+U]:null,'sec/ipBlocks/school1':null},Date.now()) }
  ok(!denials.some(d=>/sec\/ev\/(dv|ud|dl)\/(101|102)|sec\/reg/.test(d)),'no honest write was refused'+(denials.length?' ('+denials.filter(d=>/sec\//.test(d)).slice(-3).join(' | ')+')':''));
  for(const pg of [p,ps])ok(!pg.__errs.length,'no page errors'+(pg.__errs.length?': '+pg.__errs.slice(0,2).join(' | '):''));
  await b.close();
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
