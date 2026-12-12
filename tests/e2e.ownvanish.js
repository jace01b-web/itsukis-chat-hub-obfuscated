/* tests/e2e.ownvanish.js - v1.19.3: on the friend's PC (v1.19.2) his message showed, then vanished as soon as someone
 * else posted. Here alice's live listener hands back lists WITHOUT her own messages (and direct live reads say they're
 * missing); only the database itself (REST) has them. They must stay, and go only when really deleted.
 * (Derived from e2e.placeholder.js - v1.19.2: what a friend's school computer showed (video): his own new message drawn at the top
 * of the channel under "December 31, 1969", never at the bottom, and never counted for the Christmas Wheel.
 * His connection handed back his own message with its time still a placeholder ({".sv":"timestamp"}), which the page
 * read as 0. Here the fake database does the same: alice's messages come back to alice's page with the placeholder, in
 * the channel listener AND in direct reads; only asking the database directly (REST) gives the real time.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.placeholder.js */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
const OUT=path.join(__dirname,'screenshots');try{fs.mkdirSync(OUT,{recursive:true})}catch(_){}
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5,SLOW=0;
function seed(){const users={3000:'suki',101:'alice',102:'bob'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{},sec:{cfg:{}},ich2:{orbs:{101:{n:100}},private:{}},messages:{global:{},spam:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  /* a busy #spam: 60 messages from bob in the last 3 minutes (keys from a correct clock) */
  for(let i=0;i<60;i++){const at=T0-180e3+i*3000;s.messages.spam['m_'+at.toString(36)+'b'+String(i).padStart(4,'0')]={senderId:102,at,text:'bob spam '+i}}
  return s}
const sim=makeSim(RULES,seed());const denials=[];
/* what his connection did: your own messages come back with the time still a placeholder */
const PH={'.sv':'timestamp'};
let MODE='drop';
function mangle(pth,v){if(MODE==='drop'){
  /* like his page: his new message is in the list while it's the newest, and dropped once anything newer arrives */
  if(/^messages\/[^/]+$/.test(pth)&&v&&typeof v==='object'){const top=Math.max(0,...Object.values(v).map(m=>m&&typeof m.at==='number'?m.at:0));
    const o={};for(const k in v){if(!(v[k]&&v[k].senderId===101&&v[k].at<top))o[k]=v[k]}return o}
  if(/^messages\/[^/]+\/[^/]+(\/.*)?$/.test(pth)&&String(sim.get(pth.split('/').slice(0,3).join('/')+'/senderId'))==='101')return null;return v}if(v==null||typeof v!=='object')return /^messages\/[^/]+\/[^/]+\/at$/.test(pth)&&String((sim.get(pth.replace(/\/at$/,'/senderId'))))==='101'?PH:v;
  if(/^messages\/[^/]+$/.test(pth)){const o={};for(const k in v){const m=v[k];o[k]=m&&m.senderId===101?Object.assign({},m,{at:PH}):m}return o}
  if(/^messages\/[^/]+\/[^/]+$/.test(pth)&&v.senderId===101)return Object.assign({},v,{at:PH});return v}
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
(async()=>{const b=await chromium.launch();console.log('Own messages vanishing e2e');
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return mangle(pth,query(sim.get(pth),cons))});
  let rest=0;await p.route(/firebaseio\.com\//,async r=>{const u=new URL(r.request().url());const pth=decodeURIComponent(u.pathname.replace(/^\//,'').replace(/\.json$/,''));rest++;
    const uid=(u.searchParams.get('auth')||'').replace(/^tok:/,'');if(!sim.read(uid,pth,Date.now()))return r.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error:'Permission denied'})});
    const v=sim.get(pth);r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(v===undefined?null:v)})});
  await p.addInitScript({content:'window.__ICH_TEST_REST=true;'});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser','alice');await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);
  await p.evaluate(()=>location.hash='#/server/ich/spam');await sleep(2500);
  const shown=t=>p.evaluate(t=>[...document.querySelectorAll('#msgs .msg .mtext')].some(e=>e.innerText.includes(t)),t);
  const bob=async(t)=>{const at=Date.now(),k='m_'+at.toString(36)+'bob'+Math.random().toString(36).slice(2,6);
    sim.tree.messages.spam[k]={senderId:102,at,text:t};changed(['messages/spam/'+k]);return true};   /* bob's page isn't what's tested: put it straight in */
  await p.evaluate(()=>ICH.Store.sendMessage('spam',{text:'hi how we doin'}));await sleep(3000);
  ok(await shown('hi how we doin'),'alice sees her message after sending');
  ok(await bob('bob says hi'),'(bob posts)');await sleep(3000);
  ok(await shown('bob says hi'),'(alice sees bob’s message)');
  ok(await shown('hi how we doin'),'…and her own is STILL there after someone else posts');
  await bob('bob again');await sleep(2500);await bob('and again');await sleep(3000);
  ok(await shown('hi how we doin'),'…and after a few more');
  const row=await p.evaluate(()=>{const x=ICH.Store.byChannel('spam').find(m=>m.text==='hi how we doin');return x&&{at:x.at}});
  const saved=Object.values(sim.get('messages/spam')||{}).find(m=>m.text==='hi how we doin');
  ok(row&&saved&&row.at===saved.at,'…with the database’s time');
  const order=await p.evaluate(()=>[...document.querySelectorAll('#msgs .msg .mtext')].map(e=>e.innerText).slice(-4).join(' | '));
  ok(/hi how we doin.*bob says hi.*bob again.*and again/.test(order),'…in the right place ('+order+')');
  ok(rest>0,'(the database was asked directly: '+rest+' REST reads)');
  const rep=await p.evaluate(()=>(ICH.__errs||[]).filter(x=>/own message/.test(x)).length);ok(rep>0,'the Ctrl+Shift+D report notes what the listener did ('+rep+' notes)');
  /* a mod really deletes it: it goes */
  const key=Object.entries(sim.get('messages/spam')||{}).find(([,m])=>m.text==='hi how we doin')[0];
  delete sim.tree.messages.spam[key];changed(['messages/spam/'+key]);await sleep(1000);await bob('after the delete');await sleep(6000);
  ok(!(await shown('hi how we doin')),'a message that was really deleted does go away');
  /* her own delete still works */
  await p.evaluate(()=>ICH.Store.sendMessage('spam',{text:'delete me please'}));await sleep(3000);
  const mid=await p.evaluate(()=>{const x=ICH.Store.byChannel('spam').find(m=>m.text==='delete me please');return x&&x.id});
  await p.evaluate(id=>ICH.Store.deleteMessage(id),mid);await sleep(2500);await bob('after my delete');await sleep(2500);
  ok(!(await shown('delete me please'))&&!Object.values(sim.get('messages/spam')||{}).some(m=>m.text==='delete me please'),'deleting your own message still works');
  ok(!errs.length,'no page errors ('+errs.slice(0,3).join(' | ')+')');
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
