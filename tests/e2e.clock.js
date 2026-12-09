/* tests/e2e.clock.js - v1.19.1: a computer whose clock is slow can see its own messages, and they count for the wheel.
 * A message's id is its database key, and a channel loads its newest 50. Ids came from the sender's clock, so on a slow
 * computer a new message in a busy channel landed outside the newest 50: it vanished for its sender and never counted
 * for the Christmas Wheel. Same harness as e2e.members.js (real page, every read/write checked by firebase/rules.json).
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.clock.js */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
const OUT=path.join(__dirname,'screenshots');try{fs.mkdirSync(OUT,{recursive:true})}catch(_){}
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5,SLOW=-10*60e3;      /* alice's computer is 10 minutes slow */
function seed(){const users={3000:'suki',101:'alice',102:'bob'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{},sec:{cfg:{}},ich2:{orbs:{101:{n:100}},private:{}},messages:{global:{},spam:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  /* a busy #spam: 60 messages from bob in the last 3 minutes (keys from a correct clock) */
  for(let i=0;i<60;i++){const at=T0-180e3+i*3000;s.messages.spam['m_'+at.toString(36)+'b'+String(i).padStart(4,'0')]={senderId:102,at,text:'bob spam '+i}}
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
(async()=>{const b=await chromium.launch();console.log('Slow computer clock e2e');
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return -SLOW;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  /* the page's clock runs 10 minutes behind; the database (and the SDK's serverTimeOffset) know the right time */
  await p.addInitScript({content:'(()=>{const OFF='+SLOW+',RD=Date;class D extends RD{constructor(...a){if(a.length===0)super(RD.now()+OFF);else super(...a)}static now(){return RD.now()+OFF}}window.Date=D})();'});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser','alice');await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);
  ok(await p.evaluate(()=>Math.abs(Date.now()-(Date.now()+ICH.Remote.skew))>=590e3),'(the page knows its clock is 10 minutes off)');
  await p.evaluate(()=>location.hash='#/christmas');await sleep(4000);
  ok(!!sim.get('xmas/u/101'),'(the event started for alice)');
  await p.evaluate(()=>location.hash='#/server/ich/spam');await sleep(2500);
  ok(await p.evaluate(()=>/bob spam 59/.test(document.body.innerText)),'#spam shows bob’s newest messages');
  for(const [i,txt] of ['my first slow clock message','my second slow clock message'].entries()){
    await p.evaluate(t=>ICH.Store.sendMessage('spam',{text:t}),txt);await sleep(5000);
    const k=Object.entries(sim.get('messages/spam')||{}).find(([,m])=>m.text===txt);
    ok(!!k,'message '+(i+1)+' is saved');
    ok(await p.evaluate(t=>[...document.querySelectorAll('.msg .mtext')].some(e=>e.innerText.includes(t)),txt),'…and alice can still see it after it’s sent');
    const pos=await p.evaluate(t=>{const all=[...document.querySelectorAll('#msgs .msg[data-mid]')];const i=all.findIndex(e=>(e.querySelector('.mtext')||{}).innerText&&e.querySelector('.mtext').innerText.includes(t));
      const el=all[i],m=document.getElementById('msgs');let inView=false;if(el&&m){const r=el.getBoundingClientRect(),mr=m.getBoundingClientRect();inView=r.bottom>mr.top+4&&r.top<mr.bottom-4}
      const row=el&&ICH.Store.byChannel('spam').find(x=>x.id===el.dataset.mid);return {fromEnd:i<0?-1:all.length-1-i,inView,at:row&&row.at}},txt);
    ok(pos.fromEnd===0,'…at the bottom of the chat, where you just sent it (it was '+pos.fromEnd+' from the bottom)');
    ok(pos.inView,'…on screen, not scrolled out of view');
    ok(k&&pos.at===k[1].at,'…with the database’s time (page '+pos.at+' vs saved '+(k&&k[1].at)+')');
    const u=sim.get('xmas/u/101')||{};ok(k&&u.km==='spam/'+k[0]&&u.ka===k[1].at,'…and it counted for the Christmas Wheel (km='+u.km+')');
    await sleep(1500)}
  ok(!errs.length,'no page errors ('+errs.slice(0,3).join(' | ')+')');
  await p.screenshot({path:path.join(OUT,'clock-spam.png')});
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
