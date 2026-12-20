/* tests/e2e.emoji.js - v1.21.8 emoji packs (Settings → Appearance → Emoji, ich2/prefs/<you>/emojiPack) and the
 * chat bubbles' look in a busy chat. Harness from tests/e2e.search.js:
 * tests/e2e.search.js - v1.21.5 message search like Discord's (the box keeps what you type through top-bar redraws,
 *   the Filters / History dropdown, from: / has: / mentions: / in:, the results panel, Sort, Jump) and Pinned Messages cards.
 * e2e.calls.js - v1.21.5 calls: voice channel + DM calls with camera and screen share, ringing, the Discord-style call view
 *   (fake camera / microphone; the screen is a canvas). Every read and write goes through firebase/rules.json. (harness from e2e.voice.js)
 * e2e.voice.js - v1.20 real voice: two people join ICH General Voice and hear each other (fake microphones) (harness from e2e.buylevel.js)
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
/* emoji pictures come from jsDelivr; here they're served from unpacked copies of the same npm packages (EMOJI_DIR) */
const EMO=process.env.EMOJI_DIR||'/tmp/emo/x';let emoHits=0,emoMiss=0;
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
  s.ich2=s.ich2||{};
  s.ich2.orbs=Object.assign(s.ich2.orbs||{},{101:{n:1000}});
  s.dmMembers={'dm_101_102':{101:true,102:true}};
  s.ich2.users=s.ich2.users||{};[[101,'wfmint'],[102,'wfgold'],[103,'wfcocoa'],[104,'wfcandy'],[105,'wfruby'],[106,'wfpurple'],[107,'wfnight'],[3000,'wfxmas']].forEach(([id,b])=>{s.ich2.users[id]=Object.assign(s.ich2.users[id]||{},{bubble:b})});
  [[102,'bob'],[103,'carol'],[104,'dan'],[105,'erin'],[106,'finn'],[107,'gus']].forEach(([id,n],i)=>{s.messages.global['-Z'+id+'a']={senderId:id,at:T0-50e3+i*4000,text:n+' says hi 🎄'};s.messages.global['-Z'+id+'b']={senderId:id,at:T0-50e3+i*4000+500,text:'and a second line from '+n+' that is a bit longer so it wraps around the bubble and shows how the picture sits next to it'}});
  s.messages.global['-Zimg']={senderId:106,at:T0-15e3,text:'look at this pic',images:['/tests/fixtures/pic.png']};s.messages.global['-Zment']={senderId:102,at:T0-12e3,text:'hey <@101> you there? 👀'};s.messages.global['-Zment2']={senderId:102,at:T0-11e3,text:'second line after the mention',images:['/tests/fixtures/pic.png']};
  s.messages.global['-Zjumbo']={senderId:105,at:T0-20e3,text:'🔥🔥🎉'};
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
  await p.exposeFunction('__fbWrite',async(up,uid)=>{Object.entries(up).forEach(([k,x])=>{if(/^vsig\//.test(k)&&x&&x.d)noteMax=Math.max(noteMax,x.d.length)});const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  /* the screen to share: a moving canvas (headless Chrome has no screen picker) */
  await p.addInitScript({content:'navigator.mediaDevices&&(navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement("canvas");c.width=640;c.height=360;const x=c.getContext("2d");let n=0;setInterval(()=>{x.fillStyle="hsl("+(n++*7%360)+",70%,50%)";x.fillRect(0,0,640,360);x.fillStyle="#fff";x.font="40px sans-serif";x.fillText("SCREEN "+n,40,180)},66);return c.captureStream(15)});'});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({[user+'@itsuki.local']:{uid:'u'+id,pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  await p.route(/cdn\.jsdelivr\.net\/npm\//,r=>{const u=new URL(r.request().url()).pathname.replace(/^\/npm\//,'');const m=u.match(/^(@?[^@]+)@([^/]+)\/(.*)$/);
    if(!m)return r.abort();const dir={'@twemoji/svg':'twemoji-svg-15.0.0','@lobehub/fluent-emoji-flat':'lobehub-fluent-emoji-flat-1.1.0','@lobehub/fluent-emoji-3d':'lobehub-fluent-emoji-3d-1.1.0','emoji-datasource-google':'emoji-datasource-google-16.0.0'}[m[1]];
    const f=dir&&path.join(EMO,dir,'package',m[3]);if(f&&fs.existsSync(f)){emoHits++;return r.fulfill({path:f,headers:{'access-control-allow-origin':'*'}})}emoMiss++;return r.fulfill({status:404,body:''})});
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
let noteMax=0;
const shot=(p,n)=>p.screenshot({path:path.join(OUT,n+'.png')}).catch(()=>{});
const waitFor=async(p,fn,arg,ms)=>{try{await p.waitForFunction(fn,arg,{timeout:ms||10000});return true}catch(_){return false}};
const panel=p=>p.evaluate(()=>{const e=document.getElementById('srchPanel');return e?e.innerText:''});
async function search(p,q){await p.click('#chatSearch',{clickCount:3});await p.keyboard.press('Control+A');await p.keyboard.type(q);await p.keyboard.press('Escape');await p.keyboard.press('Enter');await sleep(1500)}
(async()=>{const b=await chromium.launch();console.log('Emoji packs e2e');
  const pa=await open(b,'alice',101);
  await pa.evaluate(()=>ICH.go('server/ich'));await sleep(1200);
  const A1=await pa.evaluate(()=>{const me=ICH.Store.meId();return ICH.Store.channels('ich').filter(c=>c.type==='text'&&(!ICH.chAllowed||ICH.chAllowed(c,me,'send'))&&!c.pollsOnly).map(c=>c.id)[0]});
  /* a busy chat: everyone with a different bubble, grouped messages, emoji in text, an emoji-only message */
  const others=[[102,'bob'],[103,'carol'],[104,'dan'],[105,'erin'],[106,'finn'],[107,'gus']];
  await pa.evaluate(([a])=>{const S=ICH.Store;S.sendMessage(a,{text:'first message from alice 💀'});S.sendMessage(a,{text:'second one, grouped 😭❤️'});S.sendMessage(a,{text:'third with a flag 🇺🇸 and a keycap 1️⃣ and a family 👨‍👩‍👧 and a thumbs 👍🏽'})},[A1]);
  await pa.evaluate(([a])=>ICH.go('server/ich/'+a),[A1]);await sleep(3000);
  /* 1. default pack: Twemoji pictures */
  ok(await pa.evaluate(()=>ICH.EmojiPack.get())==='twemoji','the default pack is Twemoji (Discord style)');
  const imgs=await pa.evaluate(()=>[...document.querySelectorAll('.msg img.emo')].map(i=>({a:i.alt,s:i.src,ok:i.complete&&i.naturalWidth>0})));
  ok(imgs.length>=10,'emoji in messages are drawn as pictures ('+imgs.length+')');
  ok(imgs.every(i=>/@twemoji\/svg/.test(i.s)),'they come from the Twemoji pack');
  await sleep(1500);
  const loaded=await pa.evaluate(()=>[...document.querySelectorAll('.msg img.emo')].filter(i=>i.complete&&i.naturalWidth>0).map(i=>i.alt));
  ['💀','😭','🇺🇸','1️⃣','👨‍👩‍👧','👍🏽','❤️'].forEach(e=>ok(loaded.includes(e),'Twemoji has '+e));
  ok(await pa.evaluate(()=>!!document.querySelector('.jumbo img.emo')&&document.querySelector('.jumbo img.emo').getBoundingClientRect().width>=44),'an emoji-only message shows big emoji');
  ok(await pa.evaluate(()=>{const m=[...document.querySelectorAll('.msg')].find(x=>/first message from alice/.test(x.textContent));return m&&/💀/.test(m.querySelector('.msg-text,.mtext,.content,.body')?(m.querySelector('.msg-text,.mtext,.content,.body').textContent+[...m.querySelectorAll('img.emo')].map(i=>i.alt).join('')):[...m.querySelectorAll('img.emo')].map(i=>i.alt).join(''))}),'the picture keeps the emoji as its text (copying still works)');
  await shot(pa,'emoji-twemoji');
  /* 2. the composer is never touched */
  await pa.evaluate(()=>{const c=document.querySelector('#composer textarea,#composer [contenteditable],textarea');if(c){c.focus()}});await pa.keyboard.type('typing 💀 here');await sleep(400);
  ok(await pa.evaluate(()=>!document.querySelector('textarea img,[contenteditable] img.emo')),'nothing is changed inside the message box');
  await pa.keyboard.press('Control+A');await pa.keyboard.press('Backspace');
  /* 3. the setting: every pack, saved through the rules */
  await pa.evaluate(()=>ICH.go('settings/appearance'));await sleep(1500);
  ok(await pa.evaluate(()=>document.querySelectorAll('.emo-opt').length)===5,'Settings → Appearance lists 5 emoji styles');
  await pa.evaluate(()=>{const o=document.querySelector('.emo-opts');o&&o.scrollIntoView({block:'center'})});await sleep(1500);await shot(pa,'emoji-settings');
  for(const k of ['fluent','fluent3d','google','system','twemoji']){
    await pa.evaluate(k=>{const b=document.querySelector('.emo-opt[data-v="'+k+'"]');b&&b.click()},k);await sleep(900);
    const saved=sim.get('ich2/prefs/101/emojiPack');ok(saved&&saved.value===k,'choosing '+k+' saves it ('+JSON.stringify(saved)+')');
    if(k!=='twemoji'){await pa.evaluate(([a])=>ICH.go('server/ich/'+a),[A1]);await sleep(2200);
      const st=await pa.evaluate(()=>({imgs:[...document.querySelectorAll('.msg img.emo')].map(i=>({s:i.src,ok:i.complete&&i.naturalWidth>0,a:i.alt})),txt:document.querySelector('.msg')?document.querySelector('.msgs,#msgs,.messages')?.textContent||'':''}));
      if(k==='system')ok(st.imgs.length===0,'Your device: emoji are plain text again');
      else{const good=st.imgs.filter(i=>i.ok).length;ok(st.imgs.length>=10&&good>=st.imgs.length-1,k+': pictures load ('+good+'/'+st.imgs.length+')');await shot(pa,'emoji-'+k)}
      await pa.evaluate(()=>ICH.go('settings/appearance'));await sleep(1000)}}
  /* 4. the rules only take the five names */
  ok(!sim.update('u101',{'ich2/prefs/101/emojiPack':{value:'apple'}},Date.now()).ok,'rules refuse an unknown pack');
  ok(!sim.update('u101',{'ich2/prefs/101/emojiPack':{value:'twemoji',x:1}},Date.now()).ok,'rules refuse extra fields');
  ok(!sim.update('u102',{'ich2/prefs/101/emojiPack':{value:'google'}},Date.now()).ok,'nobody else can change your emoji style');
  ok(sim.update('u101',{'ich2/prefs/101/emojiPack':{value:'fluent3d'}},Date.now()).ok,'rules take a real pack');
  /* 5. the choice follows you to a new browser */
  const p2=await open(b,'alice',101);await sleep(4500);
  ok(await p2.evaluate(()=>ICH.EmojiPack.get())==='fluent3d','a new browser picks up your saved emoji style');
  /* 6. the picker and reactions use pictures too */
  sim.update('u101',{'ich2/prefs/101/emojiPack':{value:'twemoji'}},Date.now());await pa.evaluate(()=>ICH.EmojiPack.apply('twemoji'));
  await pa.evaluate(([a])=>ICH.go('server/ich/'+a),[A1]);await sleep(1500);
  await pa.evaluate(()=>{const b=document.querySelector('.msg [data-act="reactPick"]')||(()=>{const x=document.createElement('button');x.dataset.act='reactPick';x.dataset.id=document.querySelector('.msg[data-mid]').dataset.mid;document.body.appendChild(x);return x})();ICH.actions.reactPick(b)});await sleep(2000);
  const pick=await pa.evaluate(()=>({n:document.querySelectorAll('.ep-e img.emo').length,open:!!document.querySelector('.ep-grid')}));
  ok(pick.open&&pick.n>20,'the emoji picker shows pictures ('+pick.n+')');
  ok(await pa.evaluate(async()=>{const d=document.createElement('div');d.textContent='\u{1F1E6} \u{1F1FF}';document.body.appendChild(d);await new Promise(r=>setTimeout(r,800));const n=d.querySelectorAll('img.emo').length;const okl=[...d.querySelectorAll('img.emo')].every(i=>i.complete&&i.naturalWidth>0);d.remove();return n===2&&okl}),'single letters (🇦 … 🇿) are drawn like Discord');
  ok(await pa.evaluate(()=>{const i=document.querySelector('.cbtn[data-tab="emoji"] img.emo');return !i||i.getBoundingClientRect().width<=24}),'the chat box emoji button stays its normal size');
  await shot(pa,'emoji-picker');await pa.keyboard.press('Escape');await sleep(300);
  /* the chat box emoji button never goes blank while its face changes on hover */
  const blank=await pa.evaluate(async()=>{const b=document.querySelector('.cbtn[data-tab="emoji"]');if(!b)return -1;await new Promise(r=>setTimeout(r,4500));let bad=0;
    for(let i=0;i<12;i++){b.dispatchEvent(new MouseEvent('mouseover',{bubbles:true,relatedTarget:document.body}));for(let f=0;f<20;f++){await new Promise(r=>requestAnimationFrame(r));const im=b.querySelector('img.emo');if(!im||!im.complete||!im.naturalWidth)bad++}}return bad});
  ok(blank===0,'the chat box emoji button never goes blank on hover (blank frames: '+blank+')');await pa.keyboard.press('Escape');
  /* 7. bubbles in a busy chat (screenshot) */
  await pa.evaluate(()=>{const s=document.querySelector('.msgs,#msgs,.messages,.chat-scroll');if(s)s.scrollTop=s.scrollHeight});await sleep(800);await shot(pa,'emoji-bubbles');
  await pa.evaluate(()=>{const m=[...document.querySelectorAll('.msg')].find(x=>/look at this pic/.test(x.textContent));m&&m.scrollIntoView({block:'start'})});await sleep(1200);await pa.mouse.move(5,5);await shot(pa,'emoji-bubbles2');
  console.log('__RECTS__',JSON.stringify(await pa.evaluate(()=>[...document.querySelectorAll('.msg')].slice(-14).map(m=>{const r=m.getBoundingClientRect(),cs=getComputedStyle(m),b=getComputedStyle(m,'::before'),a=getComputedStyle(m,'::after');return [m.className.replace('msg ',''),Math.round(r.top),Math.round(r.bottom),cs.marginTop,cs.paddingTop,b.top,b.bottom,a.top,a.bottom,b.borderRadius]}))));
  ok(emoMiss<10,'almost every picture asked for exists in its pack (missing: '+emoMiss+', served: '+emoHits+')');
  ok(pa.__errs.length===0&&p2.__errs.length===0,'no page errors '+pa.__errs.concat(p2.__errs).join(' | '));
  ok(denials.length===0,'no writes refused '+denials.join(' | '));
  console.log(pass+' passed, '+fail+' failed');await b.close();process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
