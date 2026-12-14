/* tests/e2e.chars.js - v1.19.1: odd characters can't take a chat down, and Winterfest themes save without Nitro.
 * Same harness as e2e.members.js: the real page, a fake Firebase whose every read and write goes through the real firebase/rules.json.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.chars.js
 * On v1.19.0 the channel fails to draw ("Couldn't draw the page. URI malformed") and the theme save is refused. */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const X=require('../api/_xmas_config.js');
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+'index.html';
const OUT=path.join(__dirname,'screenshots');try{fs.mkdirSync(OUT,{recursive:true})}catch(_){}
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5;
const HALF='\uD83D';           /* half of an emoji: what cutting text in the middle of one leaves behind */
const thc={};Object.entries(X.ITEMS).forEach(([id,it])=>{if(it.type==='th'&&it.grad)thc[it.grad.slice(0,2).join(',').replace(/#/g,'').replace(',','_')]=id});
function seed(){const users={3000:'suki',101:'alice',102:'holly',103:'halfie',104:'dana'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{},sec:{cfg:{}},xmas:{rw:{thc}},messages:{global:{}},
    ich2:{users:{},private:{},orbs:{101:{n:100}},inventory:{101:{th_wfnight:{at:T0-DAY}}}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  s.users[102].style={displayName:'🎄Holly'};                 /* a name that starts with an emoji */
  s.users[103].style={displayName:HALF+'Halfie'};             /* a name that starts with half an emoji */
  s.messages.global={
    '-Mc1':{senderId:102,at:T0-60e3,text:'hi from holly'},
    '-Mc2':{senderId:103,at:T0-55e3,text:'broken '+HALF+' text'},
    '-Mc3':{senderId:104,at:T0-50e3,text:'look https://example.com/a'+HALF+'b'},
    '-Mc4':{senderId:104,at:T0-45e3,text:'a reply',replyTo:{id:'-Mgone',senderId:102,preview:'cut emoji '+HALF}},
    '-Mc5':{senderId:104,at:T0-40e3,text:'still here after all that'}};
  return s}
const sim=makeSim(RULES,seed());
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
(async()=>{const b=await chromium.launch();console.log('Odd characters + Winterfest themes e2e');
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();
  const errs=[],denials=[];p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now()))return {__denied:true};return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.route(/^https:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser','alice');await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);
  await p.evaluate(()=>{window.__toasts=[];new MutationObserver(()=>{document.querySelectorAll('.toast').forEach(t=>{const x=t.innerText;if(x&&!window.__toasts.includes(x))window.__toasts.push(x)})}).observe(document.body,{childList:true,subtree:true})});

  /* ---- 1. odd characters ---- */
  await p.evaluate(()=>location.hash='#/server/ich/global');await sleep(3500);
  const ch=await p.evaluate(()=>({err:!!document.querySelector('.render-err'),errTxt:(document.querySelector('.render-err')||{}).innerText||'',
    mids:[...document.querySelectorAll('.msg[data-mid]')].map(e=>e.dataset.mid),last:(document.querySelector('.msg[data-mid="-Mc5"] .mtext')||{}).innerText||''}));
  ok(!ch.err,'#general draws (no "Couldn’t draw the page") '+ch.errTxt.replace(/\s+/g,' ').slice(0,120));
  ok(['-Mc1','-Mc2','-Mc3','-Mc4','-Mc5'].every(m=>ch.mids.includes(m)),'every message is there ('+ch.mids.join(',')+')');
  ok(/still here/.test(ch.last),'the message after the odd ones shows');
  const av=await p.evaluate(()=>{const u=ICH.Store.user('102');try{return decodeURIComponent(ICH.Art.avatarUri(u).split(',').slice(1).join(','))}catch(e){return 'ERR '+e.message}});
  ok(av.includes('>🎄<'),'an emoji at the start of a name becomes the avatar letter, whole');
  const enc=await p.evaluate(h=>{try{return encodeURIComponent('a'+h+'b')}catch(e){return 'threw '+e.message}},HALF);
  ok(enc==='a%EF%BF%BDb','encodeURIComponent no longer throws on half an emoji ('+enc+')');
  const cut=await p.evaluate(()=>ICH.cut('ab😀',3));ok(cut==='ab','cut() never leaves half an emoji');
  await p.screenshot({path:path.join(OUT,'chars-general.png')});

  /* ---- 2. Winterfest theme without Nitro ---- */
  await p.evaluate(()=>ICH.actions.editProfile());await sleep(900);
  await p.evaluate(()=>{const b=document.querySelector('.ed3-tile[data-act="eSec"][data-id="theme"]')/* v1.19.4 editor: the Theme & Banner tile */||[...document.querySelectorAll('button,a,[data-act]')].find(e=>/Banner & Theme/.test(e.textContent||''));b&&b.click()});await sleep(700);
  const pk=await p.evaluate(()=>{const tile=n=>[...document.querySelectorAll('.th-pick')].find(e=>e.getAttribute('aria-label').startsWith(n));const t=(n,c)=>{const e=tile(n);return !!(e&&e.querySelector('.th-tag.th-'+c))};
    return {night:t('Silent Night','ev'),ember:t('Ember','nitro'),emberLock:!!(tile('Ember')||{}).classList&&tile('Ember').classList.contains('locked'),nightLock:!!(tile('Silent Night')&&tile('Silent Night').classList.contains('locked')),groups:[...document.querySelectorAll('.th-gh')].map(e=>e.innerText.replace(/\s+/g,' '))}});
  ok(pk.night&&!pk.nightLock,'Silent Night (owned) is tagged UNLOCKED, no lock');
  ok(pk.ember&&pk.emberLock,'Ember is tagged NITRO and locked for a free account');
  ok(pk.groups.length===2&&/Unlocked/.test(pk.groups[0])&&/Nitro/.test(pk.groups[1]),'two groups: Unlocked, then Nitro themes ('+pk.groups.join(' / ')+')');
  const ed=await p.$('.ed2-scroll, .modal');if(ed)await p.evaluate(()=>{const g=document.querySelectorAll('.th-group');g.length&&g[g.length-1].scrollIntoView()});await sleep(300);await ed.screenshot({path:path.join(OUT,'chars-theme-picker.png')}).catch(()=>{});
  await p.click('.th-pick[aria-label^="Silent Night"]');await sleep(400);
  await p.evaluate(()=>ICH.actions.editorSave());await sleep(2500);
  const saved=((sim.get('ich2/users/101')||{}).themeColors);
  ok(saved==='#2a3f9e,#070b24','saved to the database as the rules expect ('+JSON.stringify(saved)+')');
  const tt=await p.evaluate(()=>(window.__toasts||[]).join(' | '));
  ok(!/Couldn.t save|refused/i.test(tt),'no “Couldn’t save: profile theme” ('+tt.slice(0,160)+')');
  ok(!denials.some(d=>/themeColors/.test(d)),'the database didn’t refuse it ('+denials.join(' ; ').slice(0,200)+')');
  const look=await p.evaluate(()=>{const u=ICH.Store.user('101');const l=ICH.Art.profileLook(u);return {t:l.themed,a:l.a,b:l.b,u:u.themeColors}});
  ok(look.t&&look.a==='#2a3f9e'&&look.b==='#070b24','the theme actually shows on the profile ('+JSON.stringify(look)+')');
  /* a Nitro theme as a free account still isn't saved, and the editor says so */
  await p.evaluate(()=>ICH.actions.editProfile());await sleep(800);
  await p.evaluate(()=>{const b=document.querySelector('.ed3-tile[data-act="eSec"][data-id="theme"]')/* v1.19.4 editor: the Theme & Banner tile */||[...document.querySelectorAll('button,a,[data-act]')].find(e=>/Banner & Theme/.test(e.textContent||''));b&&b.click()});await sleep(500);
  await p.click('.th-pick[aria-label^="Ember"]');await sleep(300);await p.evaluate(()=>ICH.actions.editorSave());await sleep(1500);
  ok((sim.get('ich2/users/101')||{}).themeColors==='#2a3f9e,#070b24','picking a Nitro theme without Nitro keeps Silent Night');
  ok(!errs.length,'no page errors ('+errs.slice(0,3).join(' | ')+')');
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
