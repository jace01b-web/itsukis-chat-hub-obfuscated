/* tests/e2e.emoji.js - v1.21.3: emoji names exactly like Discord's (typing, autocomplete, the picker, skin tones).
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.emoji.js */
'use strict';
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const T0=Date.now()-3600e3,DAY=864e5;
const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},roles:{},ich2:{private:{},users:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
for(const [id,n] of Object.entries({101:'alice',102:'bob'})){s.users[id]={username:n,createdAt:T0-90*DAY,style:{displayName:n,customStatus:'hello there friend'}};s.idToUid[id]='u'+id;s.uidToId['u'+id]=+id;s.usernames[n]=+id;s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'};
  s.ich2.users[id]={}}
for(let i=0;i<10;i++)s.messages.global['-M'+i]={senderId:i%2?101:102,at:T0+i*6e4,text:'message '+i};
const DK=c=>c.repeat(22);s.sec.ev={dv:{101:{d:DK('a'),at:T0-1},102:{d:DK('b'),at:T0-1}}};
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
async function open(b,ctxo,lite){const ctx=await b.newContext(ctxo);const p=await ctx.newPage();PAGES.push(p);const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(r.ok)changed(Object.keys(up));return r.ok?true:{denied:true,why:r.why}});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'}})+';window.ICH_FORCE_LITE='+lite+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com|giphy\.com|ipify|cloudflare\.com/,r=>r.abort());
  await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});await p.fill('#auUser','alice');await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);
  await p.evaluate(()=>location.hash='#/server/ich/global');await sleep(1800);await p.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));return p}
(async()=>{const b=await chromium.launch();console.log('emoji e2e');
  const p=await open(b,{viewport:{width:1280,height:800}},false);
  const E=(js)=>p.evaluate(js);
  ok(await E(()=>ICH.Emoji.nameOf('🙂')==='slight_smile'),'🙂 is :slight_smile: (Discord’s name)');
  ok(await E(()=>ICH.Emoji.nameOf('👍')==='thumbsup'&&ICH.Emoji.nameOf('🤗')==='hugging'&&ICH.Emoji.nameOf('🇺🇸')==='flag_us'&&ICH.Emoji.nameOf('💩')==='poop'),'👍 :thumbsup:, 🤗 :hugging:, 🇺🇸 :flag_us:, 💩 :poop:');
  ok(await E(()=>ICH.Emoji.nameOf('👍🏽')==='thumbsup_tone3'),'👍🏽 is :thumbsup_tone3:');
  ok(await E(()=>ICH.Emoji.convertOut('hi :slight_smile: :thumbsup_tone3: :+1: :regional_indicator_a: :joy:')==='hi 🙂 👍🏽 👍 🇦 😂'),'typed names turn into emoji, tones and :+1: included');
  ok(await E(()=>ICH.Emoji.convertOut(':hugs: :heart_tone2:')===':hugs: :heart_tone2:'),'names Discord doesn’t have stay as text (:hugs:, a tone on ❤️)');
  ok(await E(()=>/🙂/.test(ICH.md(':slight_smile: test',{}))),'a :name: in a message shows the emoji');
  await p.fill('#composer','');await p.type('#composer',':thumbsu');await sleep(300);
  ok(await E(()=>{const a=document.querySelector('.emo-ac');return !!a&&/:thumbsup:/.test(a.textContent)}),'typing :thumbsu suggests :thumbsup:');
  await p.fill('#composer','');await p.type('#composer',':thumbsup_tone');await sleep(300);
  ok(await E(()=>{const a=document.querySelector('.emo-ac');return !!a&&/:thumbsup_tone1:/.test(a.textContent)&&/:thumbsup_tone5:/.test(a.textContent)}),'typing :thumbsup_tone suggests all five tones');
  await p.keyboard.press('Enter');await sleep(200);
  ok(await E(()=>/👍🏻/.test(document.querySelector('#composer').value)),'picking a suggestion puts the emoji in');
  await p.fill('#composer','');
  await p.click('[data-act="emojiPicker"], .cemo, [aria-label*="moji"]').catch(()=>{});await sleep(800);
  const pk=await E(()=>!!document.querySelector('.ep'));ok(pk,'the emoji picker opens');
  if(pk){await p.fill('#emq','slight');await sleep(300);
    ok(await E(()=>[...document.querySelectorAll('.ep-res .ep-e')].some(b=>b.dataset.n==='slight_smile')),'searching “slight” finds :slight_smile:');
    await p.fill('#emq','hugs');await sleep(300);
    ok(await E(()=>[...document.querySelectorAll('.ep-res .ep-e')].some(b=>b.dataset.n==='hugging')),'old words still find it in search (“hugs” finds :hugging:)');
    await p.hover('.ep-res .ep-e[data-n="hugging"]');await sleep(200);
    ok(await E(()=>/:hugging:/.test((document.querySelector('.ep-foot,.ep-footer,[class*="ep-f"]')||document.body).textContent)),'hovering shows :hugging: at the bottom, like Discord');
    await p.fill('#emq','regional_indicator_a');await sleep(300);
    ok(await E(()=>[...document.querySelectorAll('.ep-res .ep-e')].some(b=>b.dataset.e==='🇦')),'the regional indicator letters are there');
    await E(()=>ICH.Store.setPref('emojiTone',3));await p.fill('#emq','thumbsup');await sleep(300);
    ok(await E(()=>[...document.querySelectorAll('.ep-res .ep-e')].some(b=>b.dataset.n==='thumbsup_tone3'&&b.dataset.e==='👍🏽')),'with a skin tone picked, the picker shows 👍🏽 :thumbsup_tone3:');
    await E(()=>ICH.Store.setPref('emojiTone',0))}
  ok(p.__errs.length===0,'no page errors ('+p.__errs.join('; ')+')');
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));await b.close();process.exit(fail?1:0)})();
