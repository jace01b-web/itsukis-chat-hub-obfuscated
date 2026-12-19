/* tests/e2e.v121.js - v1.21: invite links only in #promote-your-server, #memes, polls only from staff / Supporters in #polls,
 *   stickers, GIF replies, channel permissions, slowmode, welcome messages, rules screen, accent colour, server stickers,
 *   Server Settings without flashing, Mod Menu, login streaks, What's New, voice messages (harness from e2e.vus.js) */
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
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});console.log('v1.21 e2e');
  const T=Date.now()-3600e3,today=(()=>{const d=new Date();return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)})();
  const tr=sim.tree;tr.supporters={104:{at:T}};
  tr.serverDiscovery={s1:{name:'Club',at:T}};tr.servers={s1:{name:'Club',ownerId:101,createdAt:T,welcome:true,sys:'k_s1c1',wmsg:'Hi {user}, welcome to {server}!'}};
  tr.serverMembers={s1:{101:{at:T,roles:{}},102:{at:T,roles:{}}}};tr.userServers={101:{s1:true},102:{s1:true}};
  tr.serverChannels={s1:{c1:{name:'general',key:'k_s1c1',type:'text',pos:0},c2:{name:'slow',key:'k_s1c2',type:'text',pos:1,slow:30},c3:{name:'quiet',key:'k_s1c3',type:'text',pos:2}}};
  tr.channelServer={k_s1c1:'s1',k_s1c2:'s1',k_s1c3:'s1'};tr.roomMembers={k_s1c1:{101:true,102:true},k_s1c2:{101:true,102:true},k_s1c3:{101:true,102:true}};
  tr.messages.k_s1c1={'-Q1':{senderId:101,at:T,text:'welcome to the club'}};tr.messages.k_s1c2={};tr.messages.k_s1c3={'-Q3':{senderId:101,at:T,text:'shh'}};
  tr.ich2.users=Object.assign({},tr.ich2.users,{102:{streak:'3,'+(today-1)}});
  /* ---------------- alice ---------------- */
  const a=await open(b,'alice',101);await watchToasts(a);
  ok(await a.evaluate(()=>/^1\.21\.\d+$/.test(ICH.VERSION)),'version 1.21.x');
  ok(await a.evaluate(()=>ICH.XMAS.MAX_TIER===100&&!!ICH.XMAS.rewardOf('g',100)&&!!ICH.XMAS.ITEMS.bb_wfpurple&&!!ICH.XMAS.ROLES.cocoa),'the page has the Pass to tier 100, the Amethyst Bubble and Hot Chocolate');
  ok(await a.evaluate(()=>{const i=ICH.Shop&&ICH.Shop.items||[];const b=i.find(x=>x.id==='bundle_sakura');return !!b&&!b.sale&&!b.event}),'the Sakura bundle is a normal shop item (no sale timer, not an event item)');
  await sleep(4500);await a.evaluate(()=>ICH.actions.settings());await sleep(1000);
  ok(await a.evaluate(()=>location.hash==='#/settings/whatsnew'&&!!document.querySelector('.wn-card')),'after an update the gear opens What’s New');
  await sleep(1500);ok(/^1\.21\.\d+$/.test((sim.get('ich2/prefs/101/seenVer')||{}).value||''),'…and “seen” is saved to the account');
  await a.evaluate(()=>ICH.actions.exitSettings&&ICH.actions.exitSettings());await sleep(500);await a.evaluate(()=>ICH.actions.settings());await sleep(800);
  ok(await a.evaluate(()=>location.hash==='#/settings/account'),'once seen, the gear opens My Account again');
  ok(await a.evaluate(()=>{const b=ICH.Remote.block('nope_never_loaded');return b.lo===-Infinity&&b.start===false}),'a channel with no live answer yet isn’t fixed as empty (empty-channel fix)');
  await go(a,'#/server/ich/global');await sleep(1500);
  await a.evaluate(()=>{const r=ICH.Store.sendMessage('global',{text:'come join https://itsuki.example/#/invite/AbCd123 it is fun'});window.__r1=r});await sleep(1500);
  const gl=Object.values(sim.tree.messages.global);
  ok(gl.some(m=>m.text==='come join it is fun'),'an invite link is taken out of an ICH message ('+gl.map(m=>m.text).slice(-2).join(' / ')+')');
  ok(!gl.some(m=>/invite\//.test(m.text||'')),'no invite link reached #general');
  ok(/only go in #promote-your-server/.test(await toasts(a)),'and the sender is told');
  ok(await a.evaluate(()=>{const r=ICH.Store.sendMessage('global',{text:'discord.gg/abc'});return !r.ok&&/promote-your-server/.test(r.error)}),'a message that is only an invite link isn’t sent');
  ok(await a.evaluate(()=>!!ICH.Store.channels('ich').find(c=>c.id==='memes')),'#memes is in ICH');
  ok(await a.evaluate(()=>ICH.Store.sendMessage('memes',{text:'lol meme'}).ok),'#memes takes messages');await sleep(1200);
  ok(Object.values(sim.tree.messages.memes||{}).some(m=>m.text==='lol meme'),'…and the database took it');
  ok(await a.evaluate(()=>{const r=ICH.Store.sendMessage('global',{text:'\u{1F4CA} **Q?**\n1. a\n2. b'});return !r.ok&&/only mods and up/i.test(r.error)}),'v1.21.2: a member can’t make polls in #general (only mods and up)');
  await go(a,'#/server/ich/polls');await sleep(1200);
  ok(await a.evaluate(()=>/Only mods and up/.test(document.querySelector('#composerWrap').innerText)&&!document.querySelector('#composerWrap [data-act=createPoll]')),'#polls: a member sees “only mods and up”, no Create Poll');
  /* sticker + reply with a GIF */
  await go(a,'#/server/ich/global');await sleep(800);
  await a.evaluate(()=>ICH.Chat.send({text:'<s:gg>'}));await sleep(1500);
  ok(Object.values(sim.tree.messages.global).some(m=>m.text==='<s:gg>'),'a pack sticker is sent');
  ok(await a.evaluate(()=>[...document.querySelectorAll('.msg .stk-msg img')].length>0),'…and drawn as a sticker');
  const tgt=Object.keys(sim.tree.messages.global).find(k=>sim.tree.messages.global[k].text==='hi from alice');
  await a.evaluate(id=>{ICH.actions.replyMsg({dataset:{id}})},tgt);await sleep(300);
  await a.evaluate(()=>ICH.Chat.send({attach:[{type:'gif',url:'https://media.giphy.com/media/abc123/giphy.gif',w:200,h:150,title:'cat',src:'giphy'}]}));await sleep(1500);
  const gm=Object.values(sim.tree.messages.global).find(m=>m.files&&m.files[0]&&/giphy/.test(m.files[0].url));
  ok(!!gm&&gm.replyTo&&gm.replyTo.id===tgt,'a GIF sent while replying is a reply');
  ok(await a.evaluate(()=>!document.querySelector('.replybar')),'…and the reply bar closes');
  /* custom server: channel permissions and slowmode, set by the owner */
  await go(a,'#/server/s1/k_s1c1');await sleep(1500);
  ok(await a.evaluate(()=>{const c=ICH.Store.channel('k_s1c3');return ICH.Store.updateChannel(c.id,Object.assign({},{ov:{everyone:{deny:{send:true,files:true}}}})).ok}),'owner denies sending in #quiet');
  await sleep(1200);ok(!!(sim.tree.serverChannels.s1.c3.ov&&sim.tree.serverChannels.s1.c3.ov.everyone.deny.send),'…saved online ('+JSON.stringify(sim.tree.serverChannels.s1.c3.ov)+')');
  ok(await a.evaluate(()=>{const c=ICH.Store.channel('k_s1c2');return c.slowS===30}),'slowmode is read from the channel');
  /* welcome page + no flashing */
  await go(a,'#/serversettings/s1/welcome');await sleep(1200);
  ok(await a.evaluate(()=>!!document.querySelector('#wMsg')&&!!document.querySelector('.wprev .wjoin')),'Server Settings has Welcome & Rules');
  const same=await a.evaluate(async()=>{const s0=document.querySelector('.settings-shell');for(let i=0;i<4;i++){ICH.refresh(['users','presence','members']);await new Promise(r=>setTimeout(r,250))}return document.querySelector('.settings-shell')===s0});
  ok(same,'Server Settings doesn’t rebuild (flash) when people come online');
  await a.evaluate(()=>{document.querySelector('#rTxt').value='1. Be nice\n2. No spam';document.querySelector('#rSave').click()});await sleep(1000);
  ok(sim.tree.servers.s1.srules==='1. Be nice\n2. No spam','rules saved');
  await a.evaluate(()=>ICH.actions.srvScreenOn({dataset:{id:'s1'}}));await a.evaluate(()=>ICH.actions.srvAcc({dataset:{c:'#eb459e'}}));await sleep(1000);
  ok(sim.tree.servers.s1.screenOn===true&&sim.tree.servers.s1.acc==='#eb459e','rules screen on, accent colour saved');
  await go(a,'#/serversettings/s1/stickers');await sleep(900);ok(await a.evaluate(()=>/Upload Sticker/.test(document.querySelector('.sinner').innerText)),'Stickers page');
  ok(sim.update('u101',{'serverEmoji/s1/-Stk0000000000000001':{name:'clubwave',img:'data:image/png;base64,iVBORw0KGgo=',st:true,by:101,at:Date.now()}},Date.now()).ok,'(a server sticker is added)');changed(['serverEmoji/s1']);await sleep(900);
  ok(await a.evaluate(()=>ICH.Remote.stickersOf('s1').length===1&&!ICH.Remote.emojiOf('s1').length),'stickers are kept apart from emoji');
  await go(a,'#/settings/whatsnew');await sleep(900);
  ok(await a.evaluate(()=>document.querySelectorAll('.wn-card').length>=2&&/1\.21\.\d/.test(document.querySelector('.wn-card').innerText)),'Settings → What’s New lists the updates');
  await sleep(4000);ok(/^1,\d+$/.test(sim.tree.ich2.users['101']&&sim.tree.ich2.users['101'].streak||''),'login streak started ('+(sim.tree.ich2.users['101']||{}).streak+')');
  /* ---------------- bob (member) ---------------- */
  const bp=await open(b,'bob',102);await watchToasts(bp);
  await sleep(6000);ok((sim.tree.ich2.users['102']||{}).streak==='4,'+today,'a streak from yesterday grows ('+(sim.tree.ich2.users['102']||{}).streak+')');
  await go(bp,'#/server/s1/k_s1c3');await sleep(1500);
  ok(await bp.evaluate(()=>/permission to send/i.test(document.querySelector('#composerWrap').innerText)),'#quiet: bob can’t send there');
  ok(await bp.evaluate(()=>!ICH.Store.sendMessage('k_s1c3',{text:'hey'}).ok),'…and the send is refused');
  ok(await bp.evaluate(()=>!!document.querySelector('.modal')&&/Be nice/.test(document.querySelector('.modal').innerText)),'the rules screen shows to a member');
  await bp.evaluate(()=>{const b=document.querySelector('.modal [data-ok]');b&&b.click()});await sleep(400);
  await go(bp,'#/server/s1/k_s1c2');await sleep(1200);
  ok(await bp.evaluate(()=>ICH.Store.sendMessage('k_s1c2',{text:'first'}).ok),'slow channel: the first message goes');await sleep(1300);
  ok(await bp.evaluate(()=>{const r=ICH.Store.sendMessage('k_s1c2',{text:'second'});return !r.ok&&/Slowmode/.test(r.error)}),'…the second waits for slowmode');
  ok(await bp.evaluate(()=>/Slowmode is on/.test(document.querySelector('#composerWrap').innerText)),'…and the box says so');
  /* the Mod Menu on a profile card: alice (owner) on bob */
  await go(a,'#/server/s1/k_s1c1');await sleep(1200);
  await a.evaluate(()=>ICH.Profile.popout('102',document.querySelector('#composerWrap'),'s1'));await sleep(500);
  ok(await a.evaluate(()=>!!document.querySelector('.profilepop .srvmod')),'the server owner gets a Mod Menu on a member’s card');
  await a.evaluate(()=>document.querySelector('.profilepop .srvmod').click());await sleep(400);
  ok(await a.evaluate(()=>/Kick|Ban|Timeout/.test((document.querySelector('.menu')||{}).innerText||'')),'…with timeout / kick / ban');
  await a.keyboard.press('Escape');
  await bp.evaluate(()=>ICH.Profile.popout('101',document.querySelector('#composerWrap'),'s1'));await sleep(400);
  ok(await bp.evaluate(()=>!document.querySelector('.profilepop .srvmod')),'a plain member doesn’t');
  /* ---------------- dan (Supporter) joins s1: welcome message; polls ---------------- */
  sim.tree.users['104']=sim.tree.users['104']||{username:'dan',createdAt:T};
  const d=await open(b,'dan',104);
  await go(d,'#/server/ich/polls');await sleep(1200);
  ok(await d.evaluate(()=>!document.querySelector('#composerWrap [data-act=createPoll]')),'#polls: v1.21.2: a Supporter no longer gets Create Poll (mods and up only)');
  await d.evaluate(()=>ICH.Store.joinPublic('s1'));let w=null;for(let i=0;i<16&&!w;i++){await sleep(700);w=Object.values(sim.tree.messages.k_s1c1).find(m=>m.senderId==104&&/^\u2063/.test(m.text||''))}
  if(!w)console.log('DEBUG',JSON.stringify(await d.evaluate(()=>{const s=ICH.Store.server('s1');return {s:s&&{welcome:s.welcome,sys:s.sys,wmsg:s.wmsg},mem:ICH.Store.isMember('s1',ICH.Store.meId()),ch:!!ICH.Store.channel('k_s1c1'),ls:Object.keys(localStorage).filter(k=>/welcom/.test(k)),wrapped:String(ICH.Store.joinPublic).slice(0,80)}})),JSON.stringify(sim.tree.messages.k_s1c1));
  ok(!!w&&/Hi <@104>, welcome to Club!/.test(w.text),'joining posts the welcome message ('+(w&&w.text)+')');
  await sleep(800);ok(await a.evaluate(()=>[...document.querySelectorAll('.msg .wjoin')].some(e=>/welcome to Club/.test(e.innerText))),'…drawn as a welcome line');
  /* voice message (fake microphone) */
  await go(a,'#/server/ich/global');await sleep(800);
  ok(await a.evaluate(()=>!!document.querySelector('.composer .cmic')),'the mic button is in the message box');
  await a.evaluate(()=>ICH.actions.voiceRec());await sleep(2600);
  ok(await a.evaluate(()=>!!document.querySelector('.vrec')),'recording shows the bar');
  await a.evaluate(()=>document.querySelector('.vrec [data-vr=send]').click());let vm=null;
  for(let i=0;i<20&&!vm;i++){await sleep(700);vm=Object.values(sim.tree.messages.global).find(m=>m.files&&m.files[0]&&/^voice-message/.test(m.files[0].name))}
  ok(!!vm&&vm.files[0].kind==='audio','a voice message is sent as audio ('+(vm?vm.files[0].name+' '+vm.files[0].kind:'none')+')');
  await sleep(1200);ok(await a.evaluate(()=>!!document.querySelector('.faud.fvoice')),'…and shows as a voice message');
  ok(!a.__errs.length&&!bp.__errs.length&&!d.__errs.length,'no page errors '+a.__errs.concat(bp.__errs,d.__errs).slice(0,3).join(' | '));
  if(denials.length)console.log('denied writes:\n  '+denials.slice(0,12).join('\n  '));
  await b.close();console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
