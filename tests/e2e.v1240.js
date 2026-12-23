/* tests/e2e.v1240.js - v1.24.0: role pings, staff in the slow channels, backgrounds, style presets, stats, milestones, My Music, one owner
 *   (harness from e2e.v1232.js: every read and write goes through firebase/rules.json).   NODE_PATH=$(npm root -g) node tests/e2e.v1240.js */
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
function seed(){const users={3000:'suki',101:'alice',102:'bob',103:'carol',104:'dan',105:'erin',106:'finn',107:'gus',67:'outsider'};for(let i=0;i<110;i++)users[5000+i]='fake'+i;
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{103:1},customroles:{'Elite':{name:'Elite',color:'#ff0000',rank:5,members:{101:1}},'Old Timer':{name:'Old Timer',color:'#00ff00',rank:2,members:{},expires:{3000:1}}},roles:{3000:{gold:true}},ich2:{orbs:{101:{n:100},102:{n:100}},private:{}},messages:{global:{}},sec:{cfg:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]=n==='bob'?{email:'bob@itsuki.local'}:{alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  s.vip={102:{perm:true}};s.mvp={105:true};s.mods={106:1};s.ich2.nitroTrial={107:T0+DAY};
  const M=(k,id,t,txt)=>s.messages.global[k]={senderId:id,at:T0+t,text:txt};
  M('-E1',104,1e3,'@everyone plain member');M('-E2',102,2e3,'@everyone nitro basic');M('-E3',105,3e3,'@here nitro');
  M('-E4',103,4e3,'@everyone owner');M('-E5',106,5e3,'@everyone mod');M('-E6',107,6e3,'@everyone nitro trial');M('-E7',104,7e3,'@here plain again');
  s.friends={101:{102:true,103:true,104:true},102:{101:true},103:{101:true},104:{101:true}};
  s.messages.global={'-Sa1':{senderId:101,at:T0-60e3,text:'hi from alice'}};
  s.ich2.orbs=Object.assign(s.ich2.orbs||{},{101:{n:1000}});
  s.dmMembers={'dm_101_102':{101:true,102:true}};
  /* v1.22.4: a server, Voice Town (owner dan 104): alice 101 has VoiceMod (Mute, Deafen, Move Members), erin 105 has Hush (Mute only), bob 102 nothing */
  const SV=(id,roles,p)=>({at:T0-DAY,roles,p:Object.assign({view:true,send:true,voiceJoin:true,voiceSpeak:true},p||{})});
  s.servers=Object.assign(s.servers||{},{vs1:{name:'Voice Town',ownerId:104,createdAt:T0-DAY}});
  s.serverChannels=Object.assign(s.serverChannels||{},{vs1:{t1:{name:'general',key:'c_vs1t',type:'text',pos:0},v1:{name:'Lounge',key:'c_vs1',type:'voice',pos:1}}});
  s.channelServer=Object.assign(s.channelServer||{},{c_vs1t:'vs1',c_vs1:'vs1'});
  s.serverRoles=Object.assign(s.serverRoles||{},{vs1:{everyone:{name:'@everyone',pos:0,perms:{view:true,send:true,history:true,voiceJoin:true,voiceSpeak:true}},
    vm:{name:'VoiceMod',pos:2,color:'#3ba55d',perms:{voiceMute:true,voiceDeaf:true,voiceMove:true}},hush:{name:'Hush',pos:1,perms:{voiceMute:true}}}});
  s.serverMembers=Object.assign(s.serverMembers||{},{vs1:{104:SV(104,{}),101:SV(101,{vm:true},{voiceMute:true,voiceDeaf:true,voiceMove:true}),102:SV(102,{}),105:SV(105,{hush:true},{voiceMute:true})}});
  s.userServers=Object.assign(s.userServers||{},{104:{vs1:true},101:{vs1:true},102:{vs1:true},105:{vs1:true}});
  /* v1.22.5: a poll in #polls by dan: alice + erin picked Chips, bob Cookies */
  s.messages.polls=Object.assign(s.messages.polls||{},{'-Pq1':{senderId:104,at:T0-3600e3,text:'\u{1F4CA} Best snack?'}});
  s.polls=Object.assign(s.polls||{},{polls:{'-Pq1':{q:{text:'Best snack?',opts:['Chips','Cookies','Fruit'],multi:false,ends:T0+DAY,at:T0-3600e3},v:{101:'0',102:'1',105:'0'}}}});
  /* a voice row suki left behind three hours ago (laptop slept): it used to block every join */
  s.voice=Object.assign(s.voice||{},{members:{3000:{sid:'oldsession01',at:T0-3*3600e3,seen:T0-3*3600e3,muted:false,deaf:false,ch:'ich_voice',cam:false,share:false}}});
  for(let i=0;i<62;i++)s.serverMembers.vs1[5000+i]={at:1};s.serverMembers.vs2={101:{at:1},104:{at:1}};s.servers.vs2={name:'Tiny',ownerId:101,createdAt:1};s.sec.ev={c:{dev:false}};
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
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'},'bob@itsuki.local':{uid:'u102',pw:'pw123456'},'suki@itsuki.local':{uid:'u3000',pw:'pw123456'},'dan@itsuki.local':{uid:'u104',pw:'pw123456'},'finn@itsuki.local':{uid:'u106',pw:'pw123456'},'carol@itsuki.local':{uid:'u103',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  await p.route(/\/api\/z/,r=>r.abort());await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}

const sec=n=>console.log(' '+n);
const send=(p,ch,text)=>p.evaluate(([c,t])=>{const r=ICH.Store.sendMessage(c,{text:t});return r&&{ok:r.ok,error:r.error,id:r.message&&r.message.id}},[ch,text]);
const kv=p=>sim.get(p);
const wav=()=>{const n=8000*2,b=Buffer.alloc(44+n);b.write('RIFF',0);b.writeUInt32LE(36+n,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(8000,28);b.writeUInt16LE(1,32);b.writeUInt16LE(8,34);b.write('data',36);b.writeUInt32LE(n,40);for(let i=0;i<n;i++)b[44+i]=128+Math.round(20*Math.sin(i/6));return b};
(async()=>{fs.mkdirSync(OUT,{recursive:true});const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 try{
  const [alice,bob,dan]=[await openPage(b,'alice'),await openPage(b,'bob'),await openPage(b,'dan')];
  sec('role pings');
  for(const p of [alice,dan,bob]){await p.evaluate(()=>ICH.go('server/vs1/'+ICH.Store.channels('vs1').find(c=>c.type!=='voice'&&c.type!=='category').id));await sleep(700)}
  const CH=await alice.evaluate(()=>ICH.route.b);
  ok(await bob.evaluate(()=>!ICH.Store.canPingRole('vs1','102',ICH.Store.roles('vs1').find(r=>r.name==='VoiceMod'))),'bob can’t ping the role yet');
  await dan.fill('#composer','@Voice');await sleep(300);ok(await dan.evaluate(()=>[...document.querySelectorAll('.mac-r')].some(x=>/@VoiceMod/.test(x.textContent))),'the server owner sees @VoiceMod in the list');await dan.screenshot({path:OUT+'/v1240-rolepick.png'});
  await dan.evaluate(()=>{const r=[...document.querySelectorAll('.mac-r')].find(x=>/@VoiceMod/.test(x.textContent));r.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}))});await sleep(200);await dan.press('#composer','End');await dan.type('#composer','meeting now');await dan.press('#composer','Enter');await sleep(1200);
  let m=Object.values(kv('messages/'+CH)||{});ok(m.some(x=>/^<@&vm> *meeting now$/.test(x.text)),'saved by the role’s id: '+JSON.stringify(m.map(x=>x.text)));
  const men=p=>p.evaluate(()=>{const e=[...document.querySelectorAll('.msg')].find(x=>/meeting now/.test(x.textContent));return e&&{hl:e.classList.contains('has-mention'),t:(e.querySelector('.role-mention')||{}).textContent}});
  const ma=await men(alice),mb=await men(bob);ok(ma&&ma.hl&&ma.t==='@VoiceMod','alice (has the role) is pinged '+JSON.stringify(ma));ok(mb&&!mb.hl&&mb.t==='@VoiceMod','bob (doesn’t) sees it, isn’t pinged '+JSON.stringify(mb));await alice.screenshot({path:OUT+'/v1240-roleping.png'});
  await bob.evaluate(([c])=>ICH.Store.sendMessage(c,{text:'hey <@&hush> all'}),[CH]);await sleep(2200);
  await dan.evaluate(()=>ICH.Store.updateRole(ICH.Store.roles('vs1').find(r=>r.name==='Hush').id,{mentionable:true}));await sleep(900);ok(kv('serverRoles/vs1/hush/mentionable')===true,'“Allow anyone to @mention” is saved');
  ok(await bob.evaluate(()=>ICH.Store.canPingRole('vs1','102',ICH.Store.roles('vs1').find(r=>r.name==='Hush'))),'then bob can ping it');ok((await bob.evaluate(()=>ICH.Mentions.encode('@Hush hi @VoiceMod','vs1')))==='<@&hush> hi @VoiceMod','typed out: only roles you may ping turn into pings');
  await dan.evaluate(()=>document.querySelector('.role-mention').click());await sleep(300);ok(await dan.evaluate(()=>/alice/.test((document.querySelector('.rp-pop')||{}).textContent||'')),'clicking a role ping lists its members');await dan.keyboard.press('Escape');

  sec('one owner, staff in #suggestions');
  const finn=await openPage(b,'finn');const carol=await openPage(b,'carol');
  ok(await carol.evaluate(()=>!ICH.Store.isOwner('103')&&!ICH.Remote.isOwnerId('103')&&ICH.Store.isOwner('3000')),'carol, in the old owners list, isn’t an owner');await carol.context().close();pages.delete(carol);
  await finn.evaluate(()=>ICH.go('server/ich/suggestions'));await alice.evaluate(()=>ICH.go('server/ich/suggestions'));await sleep(900);
  for(const [i,t] of ['on it','fixed','thanks'].entries()){const r=await send(finn,'suggestions',t);ok(r.ok,'mod reply '+(i+1)+' '+JSON.stringify(r));await sleep(2000)}
  ok(Object.values(kv('messages/suggestions')||{}).filter(x=>x.senderId===106).length===3,'all three are in the database');
  ok((await send(alice,'suggestions','an idea')).ok,'alice posts one');await sleep(1500);const r2=await send(alice,'suggestions','another');ok(!r2.ok&&/Slowmode/.test(r2.error),'her second one waits: '+r2.error);

  sec('backgrounds + presets');
  await alice.evaluate(()=>ICH.actions.editProfile?ICH.actions.editProfile():ICH.Profile.openEditor());await sleep(500);await alice.screenshot({path:OUT+'/v1240-editor.png'});
  await alice.click('[data-act=eSec][data-id=bg]');await sleep(300);await alice.click('[data-act=pbgPick][data-v="p:aurora"]');await sleep(300);await alice.screenshot({path:OUT+'/v1240-bg.png'});
  await alice.click('.ed3-back');await alice.click('[data-act=eSec][data-id=presets]');await sleep(300);await alice.click('[data-act=sprSave]');await sleep(200);await alice.fill('#pmIn','Northern');await alice.click('.modal-wrap:last-child [data-ok]');await sleep(400);
  await alice.click('[data-act=sprReady][data-i="4"]');await sleep(300);await alice.screenshot({path:OUT+'/v1240-presets.png'});ok(await alice.evaluate(()=>ICH.Profile.editor.draft.pbg==='p:neon'&&ICH.Profile.editor.draft.nameStyle==='pixel'),'a ready-made preset fills the draft');
  await alice.click('[data-act=sprUse][data-i="0"]');await sleep(200);await alice.click('[data-act=editorSave]');await sleep(1200);ok(kv('ich2/users/101/pbg')==='p:aurora','the saved preset is applied and saved: '+kv('ich2/users/101/pbg'));ok((kv('ich2/prefs/101/stylePresets/value')||[]).length===1,'preset kept in your settings');
  await alice.evaluate(async()=>{const c=document.createElement('canvas');c.width=400;c.height=700;const g=c.getContext('2d');const q=g.createLinearGradient(0,0,400,700);q.addColorStop(0,'#ffb703');q.addColorStop(1,'#023047');g.fillStyle=q;g.fillRect(0,0,400,700);await ICH.ProfileBg.save(c.toDataURL('image/jpeg',.8))});await sleep(1200);
  ok(/^i:/.test(kv('ich2/users/101/pbg'))&&/^data:image\/jpeg/.test(kv('ich2/pbg/101')||''),'an uploaded picture is saved');
  await bob.evaluate(()=>ICH.Profile.openFull('101'));await sleep(1200);ok(await bob.evaluate(()=>/blob:/.test(getComputedStyle(document.querySelector('.fullprofile .pcard.has-pbg')).backgroundImage)),'bob sees alice’s background');

  sec('stats');
  await alice.evaluate(async()=>{localStorage.setItem('ich-time:101','4');await ICH.Stats._tick()});await sleep(500);ok((kv('ich2/stats/101/t')||{}).m===5,'5 minutes counted '+JSON.stringify(kv('ich2/stats/101')));ok(kv('ich2/stats/101/f')===3,'friends counted');
  await alice.evaluate(async()=>{localStorage.setItem('ich-time:101','4');await ICH.Stats._tick()});ok(kv('ich2/stats/101/t').m===5,'not faster than real time');
  const suki=await openPage(b,'suki');await finn.evaluate(()=>ICH.IDB.put('mutes',{id:'ich:101',serverId:'ich',userId:'101',until:Date.now()+600e3}));await sleep(5000);ok((kv('ich2/stats/101/mu')||{}).n===1,'a timeout counts once '+JSON.stringify(kv('ich2/stats/101/mu')));
  await bob.evaluate(()=>{ICH.modal.closeAll();ICH.Profile.openFull('101')});await sleep(1200);ok(await bob.evaluate(()=>{const e=document.querySelector('.pc-stats');return !!e&&!e.hidden&&/3Friends/.test(e.textContent)&&/1Timeout/.test(e.textContent)}),'bob sees them on her profile');await bob.screenshot({path:OUT+'/v1240-profile.png'});

  sec('milestones');
  const r=await suki.evaluate(()=>ICH.Milestones.run(true));ok(r&&r.servers===2&&(kv('ich2/milestones/vs1')||{}).t===50&&!kv('ich2/milestones/vs2'),'66 members = the 50 badge, 2 members = none '+JSON.stringify([r,kv('ich2/milestones')]));await sleep(600);
  sim.tree.ich2.users=Object.assign(sim.tree.ich2.users||{},{104:Object.assign({},(sim.tree.ich2.users||{})[104],{sodium:T0,badges:['contributor']})});changed(['ich2/users/104']);await sleep(500);
  await bob.evaluate(()=>{ICH.modal.closeAll();ICH.Profile.openFull('104')});await sleep(900);ok(await bob.evaluate(()=>!!document.querySelector('.fullprofile .ms-bdg')),'the server owner wears it');await bob.screenshot({path:OUT+'/v1240-badges.png'});
  await bob.evaluate(()=>{ICH.modal.closeAll();ICH.go('server/vs1')});await sleep(700);ok(await bob.evaluate(()=>!!document.querySelector('.srv-head .srv-ms')),'and the server shows it');
  await suki.evaluate(()=>ICH.go('settings/owner'));await sleep(900);await suki.screenshot({path:OUT+'/v1240-owner.png'});ok(await suki.evaluate(()=>/Owner Tools/.test(document.querySelector('.sinner').textContent)),'3000 has Owner Tools');

  sec('My Music');
  await bob.evaluate(()=>ICH.go('settings/music'));await sleep(500);const [fc]=await Promise.all([bob.waitForEvent('filechooser'),bob.click('[data-act=mmAdd]')]);await fc.setFiles([{name:'My_Song.wav',mimeType:'audio/wav',buffer:wav()},{name:'nope.txt',mimeType:'text/plain',buffer:Buffer.from('x')}]);await sleep(2500);
  const sg=(kv('ich2/prefs/102/music/value')||{}).songs;ok(sg&&sg.length===1&&sg[0].n==='My Song'&&sg[0].d===2,'uploaded and listed '+JSON.stringify(sg));
  await bob.click('.mm-row [data-act=mmPlay]');await sleep(900);ok(await bob.evaluate(()=>ICH.MyMusic.state().playing),'it plays '+JSON.stringify(await bob.evaluate(()=>ICH.MyMusic.state())));ok(await bob.evaluate(()=>!!document.querySelector('#userArea .mm-bar')),'the small player shows');await bob.screenshot({path:OUT+'/v1240-music.png'});
  await bob.reload();await bob.waitForFunction(()=>window.ICH&&ICH.ready,null,{timeout:20000}).catch(()=>{});
  await alice.evaluate(()=>{ICH.modal.closeAll();ICH.go('settings/stats')});await sleep(1500);await alice.screenshot({path:OUT+'/v1240-stats.png'});ok(await alice.evaluate(()=>/On ICH/.test(document.querySelector('.sinner').textContent)),'My Stats page');
  for(const [n,p] of Object.entries({alice,bob,dan,finn,suki}))ok(!p.__errs.length,n+' had no page errors: '+p.__errs.slice(0,3).join(' | '));
  const bad=denials.filter(d=>!/ich2\/stats\/101\/t\b/.test(d));ok(!bad.length,'nothing else was refused: '+bad.slice(0,5).join('\n     '));
 }catch(e){fail++;console.log('CRASH',e)}
 await b.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)})();
