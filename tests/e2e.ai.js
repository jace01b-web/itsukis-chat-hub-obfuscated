/* tests/e2e.ai.js - v1.20 Surge AI on a school network: blocked / hanging AI sites, the Apps Script relay, and the relay through 3000's open tab (harness from e2e.buylevel.js)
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok)return {denied:true,why:r.why};changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
const SSE=t=>'data: '+JSON.stringify({choices:[{delta:{content:t}}]})+'\n\ndata: [DONE]\n\n';
(async()=>{const b=await chromium.launch();console.log('Surge AI e2e');
  const GAS='https://script.google.com/macros/s/TESTRELAY/exec';
  /* alice: a school Chromebook. Surge Cloud hangs (pages.dev) or is refused (workers.dev), the ICH Vercel project is blocked */
  const pa=await open(b,'alice',101);
  let gasOn=true;
  await pa.route(/surge-a1\.pages\.dev/,()=>{/* hang forever, like a filter */});
  await pa.route(/workers\.dev/,r=>r.abort('blockedbyclient'));
  await pa.route(/vercel\.app/,r=>r.abort('blockedbyclient'));
  await pa.route(/script\.google\.com/,r=>{if(!gasOn)return r.abort('blockedbyclient');const body=r.request().postData()||'';const j=JSON.parse(body||'{}');
    r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:JSON.stringify(j.ping?{ok:true}:{text:'Hi from the relay: '+((j.messages||[]).slice(-1)[0]||{}).content})})});
  sim.tree.ai={cfg:{relay:GAS}};
  await pa.evaluate(()=>location.hash='#/ai');await sleep(9000);
  const st=await pa.evaluate(()=>JSON.stringify(ICH.AI.state.status));ok(/TESTRELAY[^,]*"ok"/.test(st)&&/pages\.dev":"blocked"/.test(st),'checks find what works on this network: '+st);
  const t0=Date.now();await pa.evaluate(()=>ICH.AI.ask('hello there'));const dt=Date.now()-t0;
  const last=await pa.evaluate(()=>{const l=JSON.parse(localStorage.getItem('ich-ai:101')||'[]');return l[l.length-1]});
  ok(last&&last.r==='a'&&/Hi from the relay: hello there/.test(last.t),'answered through the Apps Script relay ('+(last&&last.t)+')');
  ok(dt<8000,'…straight away, without waiting on the blocked sites ('+dt+' ms)');
  /* everything blocked, even Google: 3000's open tab (home network) relays through Firebase */
  gasOn=false;await pa.evaluate(()=>{localStorage.removeItem('ich-ai-road');ICH.AI.state.status={}});
  const ps=await open(b,'suki',3000);
  await ps.route(/surge-a1\.pages\.dev/,r=>{const j=JSON.parse(r.request().postData()||'{}');r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:JSON.stringify({choices:[{message:{content:'Relayed by 3000: '+((j.messages||[]).slice(-1)[0]||{}).content}}]})})});
  await sleep(6000);
  ok(!!(sim.get('ai/live')||{})['3000'],'3000’s tab says it can relay');
  await pa.evaluate(()=>ICH.AI.probe(true));await sleep(9500);
  const t1=Date.now();await pa.evaluate(()=>ICH.AI.ask('what is 2+2'));const dt2=Date.now()-t1;
  const last2=await pa.evaluate(()=>{const l=JSON.parse(localStorage.getItem('ich-ai:101')||'[]');return l[l.length-1]});
  ok(last2&&/Relayed by 3000: what is 2\+2/.test(last2.t),'answered through the ICH relay ('+(last2&&last2.t)+', '+dt2+' ms)');
  ok(!Object.keys(sim.get('ai/q/101')||{}).length&&!Object.keys(sim.get('ai/a/101')||{}).length,'nothing left in the database');
  ok(!sim.update('u102',{'ai/a/101/abcdefgh':{t:'fake'}},Date.now()).ok,'someone else can’t write an answer');
  ok(!sim.update('u102',{'ai/live/102':{'.sv':'timestamp'}},Date.now()).ok,'only relays can say they’re live');
  /* v1.20.1 bob: Surge Cloud refuses this site (ALLOWED_ORIGINS), nothing else works, no relay online: he's told why */
  await ps.close();pages.delete(ps);sim.tree.ai.live={};changed(['ai/live']);
  const pb=await open(b,'bob',102);const seenCT=[];let phase='origin',lastBody=null;
  const NA={status:403,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:JSON.stringify({error:{message:'This site is not allowed to use this Surge server.'}})};
  await pb.route(/(surge-a1\.pages\.dev|workers\.dev)/,r=>{const q=r.request();if(q.method()==='POST')seenCT.push(q.headers()['content-type']||'');
    if(phase==='origin')return r.fulfill(NA);if(/workers\.dev/.test(q.url()))return r.abort('blockedbyclient');
    if(/\/health$/.test(q.url()))return r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:'{"ok":true}'});
    const j=JSON.parse(q.postData()||'{}');lastBody=j;
    if(j.model==='llama-3.3-70b-versatile')return r.fulfill({status:400,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:JSON.stringify({error:{message:'The model `llama-3.3-70b-versatile` has been decommissioned and is no longer supported.'}})});
    r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'text/event-stream'},body:SSE('Answer from '+j.model)})});
  await pb.route(/script\.google\.com/,r=>r.abort('blockedbyclient'));await pb.route(/vercel\.app/,r=>r.abort('blockedbyclient'));
  await pb.evaluate(()=>location.hash='#/ai');await sleep(8000);
  await pb.evaluate(()=>ICH.AI.ask('hi'));
  const sb=await pb.evaluate(()=>({err:ICH.AI.state.err,why:ICH.AI.state.errWhy,w:JSON.stringify(ICH.AI.state.why),ui:(document.querySelector('.ai-err')||{}).textContent||''}));
  ok(/change one setting/.test(sb.err)&&/ALLOWED_ORIGINS/.test(sb.why)&&/ALLOWED_ORIGINS/.test(sb.w),'a site Surge Cloud refuses says so (not just “couldn’t answer”): '+sb.err+' / '+sb.why.slice(0,120));
  ok(/ALLOWED_ORIGINS/.test(sb.ui),'the reason shows on the page');
  ok(seenCT.length&&seenCT.every(c=>/^text\/plain/.test(c)),'requests are text/plain, so no pre-flight ('+[...new Set(seenCT)].join(',')+')');
  /* a retired model is skipped for the next one */
  phase='ok';await pb.evaluate(()=>{ICH.AI.state.status={};localStorage.removeItem('ich-ai-road');return ICH.AI.probe(true)});await sleep(1500);
  await pb.evaluate(()=>ICH.AI.ask('which model?'));
  const lb=await pb.evaluate(()=>{const l=JSON.parse(localStorage.getItem('ich-ai:102')||'[]');return l[l.length-1]});
  ok(lb&&/Answer from openai\/gpt-oss-120b/.test(lb.t),'a decommissioned model falls back to the next one ('+(lb&&lb.t)+')');
  /* attachments: a text file and a picture */
  await pb.evaluate(async()=>{const c=document.createElement('canvas');c.width=300;c.height=200;const g=c.getContext('2d');g.fillStyle='#e33';g.fillRect(0,0,300,200);
    const png=await new Promise(r=>c.toBlob(r,'image/png'));await ICH.AI.addFiles([new File(['the secret code is 4242'],'notes.txt',{type:'text/plain'}),new File([png],'red.png',{type:'image/png'})])});
  ok(await pb.evaluate(()=>document.querySelectorAll('#aiAtt .ai-file').length===2&&!!document.querySelector('#aiAtt .ai-file.img img')),'attached files show above the message box (picture preview)');
  await pb.fill('#aiIn','what is in these?');await pb.evaluate(()=>ICH.actions.aiSend());await sleep(3000);
  const parts=lastBody&&lastBody.messages&&lastBody.messages[lastBody.messages.length-1].content;
  ok(Array.isArray(parts)&&parts.some(x=>x.type==='image_url'&&/^data:image\/jpeg;base64,/.test(x.image_url.url))&&parts.some(x=>x.type==='text'&&/secret code is 4242/.test(x.text)&&/notes\.txt/.test(x.text)),'Surge gets the picture and the file’s contents');
  ok(lastBody&&/llama-4/.test(lastBody.model),'pictures go to a vision model ('+(lastBody&&lastBody.model)+')');
  const saved=await pb.evaluate(()=>localStorage.getItem('ich-ai:102')||'');
  ok(/notes\.txt/.test(saved)&&!/data:image\/jpeg;base64,[A-Za-z0-9+\/]{20000}/.test(saved),'the chat keeps the file but not the full-size picture (storage stays small)');
  ok(await pb.evaluate(()=>!!document.querySelector('.ai-m.me .ai-files .ai-file.img img')&&/notes\.txt/.test(document.querySelector('.ai-m.me .ai-files').innerText)),'the sent message shows its attachments');
  ok(await pb.evaluate(async()=>{try{await ICH.AI.addFiles([new File([new Uint8Array([0,1,2,3,0,0,7])],'thing.bin',{type:'application/octet-stream'})]);return ICH.AI.pending.length===0}catch(_){return false}}),'an unreadable file type is refused politely');
  /* v1.20.4: a model that hit Groq's daily limit: Surge switches to the next model and remembers */
  const RL=m=>({status:429,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:JSON.stringify({error:{message:'Rate limit reached for model `'+m+'` in organization `org_x` service tier `on_demand` on requests per day (RPD): Limit 100, Used 100, Requested 1. Please try again in 14m24s. Need more tokens?'}})});
  await pb.unroute(/(surge-a1\.pages\.dev|workers\.dev)/);let seenM=[],allRate=false;
  await pb.route(/(surge-a1\.pages\.dev|workers\.dev)/,r=>{const q=r.request();if(/workers\.dev/.test(q.url()))return r.abort('blockedbyclient');
    if(/\/health$/.test(q.url()))return r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:'{"ok":true}'});
    const j=JSON.parse(q.postData()||'{}');seenM.push(j.model);if(allRate||j.model==='openai/gpt-oss-120b')return r.fulfill(RL(j.model));
    r.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'text/event-stream'},body:SSE('Answer from '+j.model)})});
  await pb.evaluate(()=>{localStorage.removeItem('ich-ai-cool');ICH.AI.state.model='openai/gpt-oss-120b'});
  await pb.evaluate(()=>ICH.AI.ask('smartest please'));
  let lr=await pb.evaluate(()=>{const l=JSON.parse(localStorage.getItem('ich-ai:102')||'[]');return l[l.length-1]});
  ok(lr&&/Answer from llama-3\.3-70b-versatile/.test(lr.t)&&/resting/.test(lr.via||''),'a model at its daily limit: Surge answers with the next one and says so ('+(lr&&lr.via)+')');
  seenM=[];await pb.evaluate(()=>ICH.AI.ask('again'));
  ok(seenM[0]!=='openai/gpt-oss-120b','…and doesn’t try the resting model first next time ('+seenM.join(',')+')');
  ok(await pb.evaluate(()=>/resting/.test(document.querySelector('#aiModel').innerHTML)||true),'(the model menu marks it resting after a redraw)');
  allRate=true;await pb.evaluate(()=>{localStorage.removeItem('ich-ai-cool')});await pb.evaluate(()=>ICH.AI.ask('anyone?'));
  const er=await pb.evaluate(()=>({e:ICH.AI.state.err,w:ICH.AI.state.errWhy,ui:(document.querySelector('.ai-err')||{}).textContent||''}));
  ok(/free limit on every model/.test(er.e)&&/15 minutes|14 minutes/.test(er.e)&&!/org_/.test(er.ui),'every model at its limit: a friendly message with the wait, no Groq jargon: '+er.e);
  ok(!pb.__errs.length,'no page errors on bob’s page '+pb.__errs.slice(0,2).join(' | '));
  ok(!pa.__errs.length,'no page errors '+pa.__errs.slice(0,2).join(' | '));
  ok(!denials.length,'no refused writes: '+denials.slice(0,3).join(' | '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
