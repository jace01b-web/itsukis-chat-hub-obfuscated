/* tests/v195.e2e.js - v1.9.5 fixes, against the same fake Firebase as tests/online.e2e.js. Checks: custom emoji (toolbar, names, _1 duplicates), list patching + scroll, DMs surviving listener errors, banner not resetting, themed colour picker + dropdowns.
 * Based on the ONLINE build against a fake Firebase whose every read and write is checked by
 * targaryen with firebase/rules.json (the file you publish). The database is seeded in the v54 shape (the old
 * site's real nodes) and the new site must show and write that data directly:
 * login with v54 accounts, #general = v54 'global', DMs, servers + discovery, sending (rate slots), registration,
 * friends across sites, ICH chat bans, server bans + network bans, invite links, Nitro/items grants, account
 * suspension, cleanup, presence, settings window, buying via Suki.
 *   NODE_PATH=<global>:/home/claude/rt/node_modules node tests/online.e2e.js */
const {chromium}=require('playwright');const targaryen=require('targaryen');const path=require('path'),fs=require('fs');
const URL='file://'+path.resolve(__dirname,'../index.html');
const RULES=JSON.parse(fs.readFileSync(path.join(__dirname,'..','firebase','rules.json'),'utf8')).rules;
let pass=0,fail=0;const errors=[];const ok=(c,n)=>{if(c){pass++;console.log('  ok   '+n)}else{fail++;console.log('  FAIL '+n)}};
const NOW=Date.now();const SHOTS=path.resolve(__dirname,'screenshots-online');fs.mkdirSync(SHOTS,{recursive:true});const shot=(pg,n)=>pg.screenshot({path:path.join(SHOTS,n+'.png')});
function seed(){return {
  customroles:{developer:{name:'Developer',color:'#00d4ff',rank:50,members:{2:1}}},roles:{3:{lucky:true}},counters:{userId:3},idToUid:{1:'uSuki',2:'uBob',3:'uCarl'},uidToId:{uSuki:1,uBob:2,uCarl:3},owners:{1:1},admin:{2:1},mvp:{1:NOW-9e9},
  usernames:{suki:1,bob:2,carl:3},usernameLogin:{suki:{alias:'suki'},bob:{alias:'bob'},carl:{alias:'carl'}},
  users:{1:{username:'Suki',createdAt:NOW-9e9,style:{displayName:'SUKI',description:'Web and game dev'}},2:{username:'bob',createdAt:NOW-8e9,style:{displayName:'Bobby',accent:'#22aa66'}},3:{username:'carl',createdAt:NOW-7e9,style:{displayName:'Carl'}}},
  banned:{3:true},ipBans:{abc:{at:1}},tosLog:{x:{id:2}},tosAccepted:{2:{v:1}},
  messages:{global:{'-Nold1':{senderId:3,text:'v54 global hello',at:NOW-5e6},'-Nold2':{senderId:2,text:'second old message',at:NOW-4e6},'-Npoll1':{senderId:1,text:'\u{1F4CA} **When do I release the new ICH upd?**\n1. Today (expect bugs, not finished)\n2. Tomorrow night',at:NOW-1e6}},announcements:{'-Na1':{senderId:1,text:'welcome to ICH',at:NOW-6e6}},
    dm_2_3:{'-Nd1':{senderId:3,text:'old dm from carl',at:NOW-3e6},'-Nd2':{senderId:3,text:'https://itsukis-chat-hub.vercel.app/#/invite/art22',at:NOW-2e6}},cs1g_general_ab12:{'-Ns1':{senderId:3,text:'goons only',at:NOW-2e6}}},
  friends:{2:{3:true},3:{2:true}},dmMembers:{dm_2_3:{2:true,3:true}},
  servers:{s1:{name:'el goons',icon:'EG',img:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAAUUlEQVR4Xu3QMQ0AIQDAQEDNa0I7Ysgr6Mpwp6DpPN8eL1kvxfwEFYeKQ8Wh4lBxqDhUHCoOFYeKQ8Wh4lBxqDhUHCoOFYeKQ8Wh4lBxqDhULmAMAb4GSP2+AAAAAElFTkSuQmCC',ownerId:3,createdAt:NOW-1e9},s2:{name:'Art Club',icon:'Join pls',ownerId:3,createdAt:NOW-1e9}},serverMembers:{s1:{3:{at:NOW-1e9,roles:{}}},s2:{3:{at:NOW-1e9,roles:{}}}},serverEmoji:{s1:{e1:{name:'goon',img:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAAUklEQVR4Xu3QMQ0AIQDAQEDI+xeAMCSQV9CV4U5B03n2N16yXor5CSoOFYeKQ8Wh4lBxqDhUHCoOFYeKQ8Wh4lBxqDhUHCoOFYeKQ8Wh4lBxqFz+6gIiIqrKHgAAAABJRU5ErkJggg==',by:3,at:1}}},serverCats:{s1:{text:{name:'Text Channels',pos:0}}},
  serverChannels:{s2:{general:{name:'general',key:'cs2_general',cat:'text',type:'text',pos:0}},ich:{g2:{name:'general-2',key:'cich_g2',cat:'text',type:'text',pos:9},general:{name:'general',topic:'old override'}},s1:{general:{name:'general',key:'cs1g_general_ab12',cat:'text',type:'text',pos:0,topic:'links'}}},serverRoles:{s1:{everyone:{name:'@everyone',color:'',pos:0,perms:{view:true,send:true,files:true,react:true,history:true,invite:true}}}},
  channelServer:{cs1g_general_ab12:'s1',cich_g2:'ich',cs2_general:'s2'},roomMembers:{cs1g_general_ab12:{3:true}},serverDiscovery:{s1:{name:'el goons',desc:'links',icon:'EG',at:NOW-1e9,members:109}},
  invites:{s1:{goons1:{by:3,at:NOW-1e6,uses:0}},s2:{art22:{by:3,at:NOW-1e6,uses:0}}},inviteCodes:{goons1:'s1',art22:'s2'},
  polls:{global:{'-Npoll1':{q:{text:'When do I release the new ICH upd?',opts:{0:'Today (expect bugs, not finished)',1:'Tomorrow night'},multi:false,at:NOW-1e6,ends:NOW+86400000},v:{3:'1'}}}}
}}
let DB=targaryen.database({rules:RULES},seed(),NOW);
const ACCOUNTS={'suki@itsuki.local':{pw:'sukipass',uid:'uSuki'},'bob@itsuki.local':{pw:'bobpass1',uid:'uBob'},'carl@itsuki.local':{pw:'carlpass',uid:'uCarl'}};
const pages=new Set();let denied=[];
const val=p=>DB.snapshot('/'+p.replace(/^\/+/,'')).val();
const poke=()=>{for(const p of pages)p.evaluate(()=>window.__fbPoke&&window.__fbPoke()).catch(()=>{})};
const admin=(uid,patch)=>{const r=DB.as({uid}).update('/',patch,Date.now());if(r.allowed){DB=r.newDatabase;poke()}return r.allowed};
async function fb(op,a){
  if(op==='get'){const r=DB.as(a.uid?{uid:a.uid}:null).read('/'+a.path,Date.now());if(!r.allowed)return {err:'PERMISSION_DENIED: read '+a.path};let v=val(a.path);
    if(a.last&&v&&typeof v==='object'){const k=Object.keys(v).sort().slice(-a.last);const o={};k.forEach(x=>o[x]=v[x]);v=o}return {v}}
  if(op==='update'){const patch={};Object.entries(a.patch).forEach(([k,v])=>patch[(a.path?a.path.replace(/\/$/,'')+'/':'')+k.replace(/^\//,'')]=v);
    let r;try{r=DB.as(a.uid?{uid:a.uid}:null).update('/',patch,Date.now())}catch(e){return {err:'update error '+e.message}}
    if(!r.allowed){denied.push(Object.keys(patch).join(','));if(process.env.DBG){for(const k of Object.keys(patch)){const one=DB.as(a.uid?{uid:a.uid}:null).update('/',{[k]:patch[k]},Date.now());if(!one.allowed){console.log('   DENY-ONE',k,a.uid);if(process.env.DBG==='2')console.log(String(DB.with({debug:true}).as(a.uid?{uid:a.uid}:null).update('/',{[k]:patch[k]},Date.now()).info).slice(0,3000))}}}return {err:'PERMISSION_DENIED'}}
    DB=r.newDatabase;poke();return {}}
  if(op==='signin'){const x=ACCOUNTS[a.email];if(!x||x.pw!==a.pw)return {err:'auth/invalid-credential'};return {uid:x.uid}}
  if(op==='create'){if(ACCOUNTS[a.email])return {err:'auth/email-already-in-use'};const uid='u'+Math.random().toString(36).slice(2,9);ACCOUNTS[a.email]={pw:a.pw,uid};return {uid}}
  if(op==='deleteUser'){for(const k in ACCOUNTS)if(ACCOUNTS[k].uid===a.uid)delete ACCOUNTS[k];return {}}
}
const FAKE=`(()=>{const call=(op,a)=>window.__fb(op,a);let user=null;const authCbs=new Set();const subs=new Set();
const ready=window.__fbSess(null,false).then(u=>{user=u});
const setUser=u=>{user=u;window.__fbSess(u,true);authCbs.forEach(f=>setTimeout(()=>f(user),0))};
const snap=v=>({val:()=>v===undefined?null:v,exists:()=>v!=null});
async function poll(s){if(window.__fbFail&&s.path===window.__fbFail){if(s.state!=='err'){s.state='err';s.err&&s.err(new Error('PERMISSION_DENIED: simulated'))}return}const r=await call('get',{uid:user&&user.uid,path:s.path,last:s.last});if(!subs.has(s))return;
  if(r.err){if(s.state!=='err'){s.state='err';s.err&&s.err(new Error(r.err))}return}const j=JSON.stringify(r.v);if(j!==s.state){s.state=j;s.cb(snap(r.v))}}
window.__fbPoke=()=>subs.forEach(poll);
window.__ICH_FAKE_FB={
  initializeApp:()=>({}),serverTimestamp:()=>({'.sv':'timestamp'}),getAuth:()=>({}),getDatabase:()=>({}),
  ref:(db,p)=>({path:(p||'').replace(/^\\/+/,'')}),query:(r,l)=>Object.assign({},r,l),limitToLast:n=>({last:n}),
  async set(r,v){const x=await call('update',{uid:user&&user.uid,path:'',patch:{[r.path]:v===undefined?null:v}});if(x.err)throw new Error(x.err)},
  async remove(r){return this.set(r,null)},
  onDisconnect:r=>({remove:async()=>{window.__fbOnDc=r.path}}),
  onValue(r,cb,err){if(r.path.startsWith('.info/')){setTimeout(()=>cb(snap(true)),0);return ()=>{}}const s={path:r.path,last:r.last,cb,err,state:null};subs.add(s);poll(s);return ()=>subs.delete(s)},
  async get(r){const x=await call('get',{uid:user&&user.uid,path:r.path,last:r.last});if(x.err)throw new Error(x.err);return snap(x.v)},
  async update(r,patch){/* the real SDK refuses these synchronously, so the fake does too */
    const BAD=k=>!k||['.','#','$','[',']'].some(c=>k.includes(c));const base=r.path?r.path.replace(RegExp('/+$'),'')+'/':'';
    const ks=Object.keys(patch).map(k=>base+k.replace(RegExp('^/+'),''));
    const bad=(v,p)=>{if(v===undefined)throw new Error('update() failed: contains undefined in property '+p);if(typeof v==='number'&&!isFinite(v))throw new Error('update() failed: NaN/Infinity at '+p);if(v&&typeof v==='object')for(const k of Object.keys(v)){if((BAD(k)&&k!=='.sv')||k.includes('/'))throw new Error('update() failed: invalid key "'+k+'" at '+p);bad(v[k],p+'/'+k)}};
    ks.forEach((k,i)=>{if(k.split('/').some(BAD))throw new Error('update() failed: invalid path '+k);bad(patch[Object.keys(patch)[i]],k)});
    const sorted=[...ks].sort();for(let i=1;i<sorted.length;i++)if(sorted[i].startsWith(sorted[i-1]+'/'))throw new Error('update() failed: Path '+sorted[i-1]+' is an ancestor of '+sorted[i]);
    const x=await call('update',{uid:user&&user.uid,path:r.path,patch:JSON.parse(JSON.stringify(patch))});if(x.err)throw new Error(x.err)},
  onAuthStateChanged(a,cb){authCbs.add(cb);ready.then(()=>cb(user));return ()=>authCbs.delete(cb)},
  async signInWithEmailAndPassword(a,email,pw){const x=await call('signin',{email,pw});if(x.err)throw Object.assign(new Error(x.err),{code:x.err});setUser({uid:x.uid});return {user}},
  async createUserWithEmailAndPassword(a,email,pw){const x=await call('create',{email,pw});if(x.err)throw Object.assign(new Error(x.err),{code:x.err});setUser({uid:x.uid});return {user}},
  async signOut(){setUser(null)},async deleteUser(u){await call('deleteUser',{uid:u.uid})}
};})();`;
(async()=>{
const b=await chromium.launch();
async function client(ip){const ctx=await b.newContext({viewport:{width:1500,height:880}});await ctx.exposeFunction('__fb',fb);let sess=null;await ctx.exposeFunction('__fbSess',(u,set)=>{if(set)sess=u;return sess});await ctx.addInitScript(FAKE);
  await ctx.route(/itsukis-chat-hub\.vercel\.app\/api\/ipcheck/,r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({h:ip})}));
  await ctx.route(/api\.giphy\.com/,r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({data:[{id:'g1',title:'cat',images:{fixed_width:{url:'https://media1.giphy.com/media/g1/200w.gif',width:'200',height:'150'}}}]})}));
  await ctx.route(/media\d*\.giphy\.com/,r=>r.fulfill({status:200,contentType:'image/gif',body:Buffer.from('R0lGODlhAQABAAAAACw=','base64')}));
  const pg=await ctx.newPage();pages.add(pg);pg.on('pageerror',e=>errors.push(ip+' pageerror: '+e.message+' @ '+String(e.stack||'').split('\n').slice(1,3).join(' | ')));
  pg.on('console',m=>{const t=m.text();if(/update\(\) failed/.test(t))errors.push(ip+' SDK: '+t.slice(0,300));if(process.env.SHOWW&&/write refused|cannot read/.test(t))console.log('   ~',ip,t.slice(0,240));if(m.type()==='error'&&!/PERMISSION_DENIED|Failed to load resource/.test(t))errors.push(ip+' console: '+t)});
  await pg.goto(URL);return pg}
const E=(pg,fn,...a)=>pg.evaluate(fn,...a);const wait=(pg,ms)=>pg.waitForTimeout(ms||300);
const login=async(pg,u,pw)=>{await pg.waitForSelector('#authForm');await pg.fill('#auUser',u);await pg.fill('#auPass',pw);await pg.click('#authForm button[type=submit]')};
const ready=async pg=>{try{await pg.waitForFunction(()=>window.ICH&&ICH.ready,null,{timeout:10000})}catch(e){console.log('NOT READY',await pg.evaluate(()=>document.querySelector('#app').innerText.slice(0,200)),errors);throw e}};
const dob=async pg=>{await pg.waitForSelector('#dobForm',{timeout:8000});await pg.selectOption('#auDobM','3');await pg.selectOption('#auDobD','4');await pg.selectOption('#auDobY','2001');await pg.click('#dobForm button[type=submit]')};
const send=async(pg,t)=>{await pg.click('#composer');await pg.keyboard.type(t);await pg.keyboard.press('Enter');await wait(pg,700)};
const msgIn=(key,text)=>Object.entries(val('messages/'+key)||{}).find(([,m])=>m.text===text);

/* ---- extra data for these checks ---- */
const ICH_hex=h=>{const m=/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h||'');return m?{r:parseInt(m[1],16),g:parseInt(m[2],16),b:parseInt(m[3],16)}:null};
const merge=(a,b)=>{for(const k of Object.keys(b)){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==='object')merge(a[k],b[k]);else a[k]=b[k]}return a};
const PX='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const PX2='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const extra={userServers:{1:{s1:true,s2:true}},serverMembers:{s1:{1:{at:NOW-1e8,roles:{}}},s2:{1:{at:NOW-1e8,roles:{}}}},roomMembers:{cs1g_general_ab12:{1:true}},
  serverEmoji:{s2:{'-Nemo00000000000000b':{name:'goon',img:PX2,by:3,at:NOW-5e5},'-Nemo00000000000000c':{name:'skull',img:PX2,by:3,at:NOW-4e5}}},banned:{3:null},dmMembers:{dm_1_2:{1:true,2:true}},friends:{1:{2:true},2:{1:true}},messages:{dm_1_2:{}}};
const seedV=merge(seed(),extra);delete seedV.banned[3];
for(let i=0;i<90;i++){const k='-Nm'+String(i).padStart(4,'0');seedV.messages.dm_1_2[k]={senderId:i%3?2:1,text:'line '+i+(i%7===0?'\nsecond row of this one':''),at:NOW-9e6+i*60000}}
DB=targaryen.database({rules:RULES},seedV,NOW);
/* writes straight into the fake database, skipping the rules (like another client would) */
const force=(p,v)=>{const all=val('')||{};const ks=p.split('/');let o=all;ks.slice(0,-1).forEach(k=>{o=o[k]=o[k]||{}});o[ks[ks.length-1]]=v;DB=targaryen.database({rules:RULES},all,Date.now());poke()};
let r;
const suki=await client('ipSuki');await login(suki,'Suki','sukipass');await dob(suki);await ready(suki);await wait(suki,900);
const bob=await client('ipBob');await login(bob,'bob','bobpass1');await dob(bob);await ready(bob);await wait(bob,700);

console.log('# custom emoji: names, duplicates, hover toolbar');
await E(suki,()=>{ICH.Remote.watchEmoji('s1');ICH.Remote.watchEmoji('s2')});await wait(suki,900);
r=await E(suki,()=>{const a=ICH.Emoji;const e1=a.emojiOf('s1').find(e=>e.name==='goon'),e2=a.emojiOf('s2').find(e=>e.name==='goon'),e3=a.emojiOf('s2').find(e=>e.name==='skull');return [e1&&a.aliasOf(e1),e2&&a.aliasOf(e2),e3&&a.aliasOf(e3)]});
ok(r[0]==='goon'&&r[1]==='goon_1','two servers with :goon: -> :goon: and :goon_1: for this person ('+r+')');
ok(r[2]==='skull_1','a custom :skull: does not hide the standard 💀 -> :skull_1: ('+r[2]+')');
await E(suki,()=>ICH.go('dm/dm_1_2'));await wait(suki,1200);
const tok=await E(suki,()=>ICH.Emoji.tokenOf(ICH.Emoji.emojiOf('s2').find(e=>e.name==='goon')));
await E(suki,t=>ICH.Store.setPref('recentEmoji',[t,'💀','❤️']),tok);await wait(suki,600);
await suki.hover('.msg:has-text("line 89")');await wait(suki,200);
r=await E(suki,()=>{const t=document.querySelector('.msg:hover .mtool .qr')||document.querySelector('.mtool .qr');return t?{html:t.innerHTML,text:t.textContent}:null});
ok(r&&/<img class="cemoji/.test(r.html)&&!/<:|goon:/.test(r.text),'custom emoji in the hover toolbar is a picture, never the <:name:id:id> code');
await suki.click('.msg:has-text("line 89") .mtool .qre >> nth=0');await wait(suki,900);
ok(Object.keys(val('reactions/dm_1_2/-Nm0089')||{}).includes('-Nemo00000000000000b'),'reacting with a custom emoji is accepted by the rules (stored under its id: '+Object.keys(val('reactions/dm_1_2/-Nm0089')||{})+')');
await wait(bob,300);
await suki.hover('.msg:has-text("line 88")');await wait(suki,200);
r=await E(suki,()=>[...document.querySelectorAll('.msgs')].map(m=>m.innerText).join('\n'));
ok(!/<:goon|:s2:-Nemo/.test(r),'no raw emoji code is drawn anywhere in the chat after reacting');
ok(await suki.locator('.msg:has-text("line 89") .react img.cemoji').count()===1,'the reaction pill shows the emoji picture');
/* composer: picking a custom emoji writes its name, sending turns it into the real thing */
await suki.click('#composer');await suki.click('[data-act="picker"][data-tab="emoji"]');await wait(suki,400);
await suki.click('.ep-sec[data-sec="s_s2"] .ep-e[data-n="goon_1"]');await wait(suki,200);
r=await E(suki,()=>document.querySelector('#composer').value);ok(r.trim()===':goon_1:','picker puts :goon_1: in the box, not a code ('+JSON.stringify(r)+')');
await suki.keyboard.type('hi');await suki.keyboard.press('Enter');await wait(suki,900);
r=Object.values(val('messages/dm_1_2')||{}).find(m=>/hi$/.test(m.text||''));ok(r&&r.text.startsWith('<:goon:s2:-Nemo00000000000000b>'),'sent as the server emoji (renders for everyone): '+(r&&r.text));
ok(await suki.locator('.msg:has-text("hi") .mtext img.cemoji').count()>=1,'shows as a picture in the chat');
await suki.fill('#composer',':goo');await wait(suki,300);r=await E(suki,()=>[...document.querySelectorAll('.emo-ac .eac-r span:last-child')].map(x=>x.textContent));
ok(r.includes(':goon:')&&r.includes(':goon_1:'),':autocomplete lists both names ('+r.join(' ')+')');await suki.keyboard.press('Escape');await suki.fill('#composer','');

console.log('# message list: patched in place, scroll stays put');
await E(bob,()=>ICH.go('dm/dm_1_2'));await bob.waitForSelector('.msg:has-text("line 89")',{timeout:6000});await wait(bob,900);
await E(bob,()=>{const m=document.querySelector('#msgs');m.querySelector('[data-mid="-Nm0089"]').__probe=1});
admin('uSuki',{'messages/dm_1_2/-Nzz1':{senderId:1,text:'brand new',at:Date.now()}});await wait(bob,1200);
ok(await E(bob,()=>document.querySelector('[data-mid="-Nm0089"]').__probe===1),'a new message does not rebuild the other messages (same DOM node kept)');
ok(await E(bob,()=>{const m=document.querySelector('#msgs');return m.scrollHeight-m.scrollTop-m.clientHeight<4}),'at the bottom, a new message keeps you at the bottom');
/* scroll up, then messages arrive: the message you are reading must not move */
await bob.mouse.move(700,400);await bob.mouse.wheel(0,-700);await wait(bob,500);
const before=await E(bob,()=>{const m=document.querySelector('#msgs'),top=m.getBoundingClientRect().top;const n=[...m.querySelectorAll('.msg[data-mid]')].find(x=>x.getBoundingClientRect().bottom>top+40);return {id:n.dataset.mid,off:n.getBoundingClientRect().top-top,st:m.scrollTop}});
for(let i=0;i<3;i++)admin('uSuki',{['messages/dm_1_2/-Nzz'+(i+2)]:{senderId:1,text:'more '+i,at:Date.now()+i}});await wait(bob,1300);
admin('uSuki',{'reactions/dm_1_2/-Nm0080/%F0%9F%94%A5/1':true});await wait(bob,1000);
const after=await E(bob,id=>{const m=document.querySelector('#msgs'),top=m.getBoundingClientRect().top,n=m.querySelector('[data-mid="'+id+'"]');return n?{off:n.getBoundingClientRect().top-top,st:m.scrollTop}:null},before.id);
ok(after&&Math.abs(after.off-before.off)<3,'scrolled up: new messages + reactions don’t move what you’re reading ('+before.off.toFixed(0)+' -> '+(after&&after.off.toFixed(0))+')');
/* sending from a scrolled-up DM brings you down to your message */
await bob.click('#composer');await bob.keyboard.type('bob replies');await bob.keyboard.press('Enter');await wait(bob,1200);
ok(await E(bob,()=>{const m=document.querySelector('#msgs');return m.scrollHeight-m.scrollTop-m.clientHeight<4}),'sending a DM takes you to the bottom (no jump up)');
/* older messages loading above keep your place */
await E(bob,()=>{const m=document.querySelector('#msgs');m.scrollTop=0;m.dispatchEvent(new Event('wheel'))});await bob.mouse.wheel(0,-50);await wait(bob,600);
const ob=await E(bob,()=>{const m=document.querySelector('#msgs'),top=m.getBoundingClientRect().top;const n=[...m.querySelectorAll('.msg[data-mid]')].find(x=>x.getBoundingClientRect().bottom>top+1);return {id:n.dataset.mid,off:n.getBoundingClientRect().top-top}});
await wait(bob,2200);
const oa=await E(bob,id=>{const m=document.querySelector('#msgs'),top=m.getBoundingClientRect().top,n=m.querySelector('[data-mid="'+id+'"]');return n?{off:n.getBoundingClientRect().top-top,count:m.querySelectorAll('.msg[data-mid]').length}:null},ob.id);
ok(oa&&oa.count>55&&Math.abs(oa.off-ob.off)<40,'older messages load above without throwing you somewhere else ('+(oa&&oa.count)+' msgs, '+ob.off.toFixed(0)+' -> '+(oa&&oa.off.toFixed(0))+')');

console.log('# DMs and chats survive a listener error');
await E(bob,()=>ICH.go('friends/online'));await wait(bob,500);
const dmsBefore=await E(bob,()=>ICH.Store.dms().map(d=>d.id).sort().join(','));
await E(bob,()=>{window.__fbFail='dmMembers'});await E(bob,()=>window.__fbPoke());await wait(bob,600);
const dmsDuring=await E(bob,()=>ICH.Store.dms().map(d=>d.id).sort().join(','));
ok(dmsBefore&&dmsDuring===dmsBefore,'a dmMembers read error keeps every DM in the list ('+dmsBefore+' / '+dmsDuring+')');
await E(bob,()=>{window.__fbFail=null});await wait(bob,2500);
await E(bob,()=>ICH.go('dm/dm_1_2'));await wait(bob,900);const nb=await E(bob,()=>document.querySelectorAll('#msgs .msg[data-mid]').length);
await E(bob,()=>{window.__fbFail='messages/dm_1_2'});await E(bob,()=>window.__fbPoke());await wait(bob,700);
ok(await E(bob,()=>document.querySelectorAll('#msgs .msg[data-mid]').length)===nb,'a messages read error doesn’t empty the chat ('+nb+')');
await E(bob,()=>{window.__fbFail=null});
console.log('# closing / favouriting DMs');
await E(bob,()=>{ICH.Store.toggleFavorite('dm','dm_1_2')});await wait(bob,700);
ok(await E(bob,()=>ICH.Store.dms().some(d=>d.id==='dm_1_2')),'favouriting a DM keeps it in the DM list');
await E(bob,()=>{ICH.Store.toggleFavorite('dm','dm_1_2')});await wait(bob,500);
await E(bob,()=>ICH.Store.hideDm('dm_2_3'));await wait(bob,700);
ok(await E(bob,()=>!ICH.Store.dms().some(d=>d.id==='dm_2_3')),'Close DM hides it');
await E(bob,()=>ICH.Remote.KV&&0);await wait(bob,1500);
ok(await E(bob,()=>!ICH.Store.dms().some(d=>d.id==='dm_2_3')),'…and it stays closed (it used to pop back on the next DM update)');
ok(JSON.stringify(val('ich2/prefs/2/closedDms'))!==undefined&&val('ich2/prefs/2/closedDms'),'closed DMs are remembered for the account');
force('messages/dm_2_3/-Nnew9',{senderId:3,text:'carl again',at:Date.now()+5000});await wait(bob,1600);
ok(await E(bob,()=>ICH.Store.dms().some(d=>d.id==='dm_2_3')),'a new message reopens a closed DM, like Discord');
r=await E(bob,()=>ICH.Store.dms().map(d=>d.id));ok(r[0]==='dm_2_3','DMs are ordered by their newest message ('+r.join(',')+')');

console.log('# banner does not reset while it uploads');
await E(suki,()=>{const c=document.createElement('canvas');c.width=1500;c.height=530;const x=c.getContext('2d');for(let i=0;i<30000;i++){x.fillStyle='hsl('+(i*37%360)+',80%,'+(30+i%50)+'%)';x.fillRect(Math.random()*1500,Math.random()*530,5,5)}
  window.__big=c.toDataURL('image/png');ICH.Store.updateMe({banner:Object.assign({},ICH.Store.me().banner,{img:window.__big})});ICH.Store.updateMe({pronouns:'she/her'})});
const seen=[];for(let k=0;k<20;k++){seen.push(await E(suki,()=>{const b=ICH.Store.me().banner||{};return b.img?(b.img===window.__big?'new':/^data:image\/jpeg/.test(b.img)?'jpeg':'other'):'none'}));await wait(suki,150)}
ok(!seen.includes('none')&&!seen.includes('other'),'your new banner stays on screen the whole time it uploads ('+[...new Set(seen)].join('>')+')');
await wait(suki,1500);ok(/^data:image\/jpeg/.test(val('avatars/1/b')||'')&&(val('avatars/1/b')||'').length<=150000,'and it is saved shrunk under 150 KB');

console.log('# themed colour picker + dropdowns');
await E(suki,()=>ICH.Profile.openEditor());await wait(suki,400);await suki.click('#eLeft [data-act="eSec"][data-id="ns"]');await wait(suki,300);
await suki.click('#nfC1');await wait(suki,250);
await suki.screenshot({path:path.join(SHOTS,'v195-colorpicker.png')});
ok(await suki.locator('.cpick .cp-sv').count()===1,'clicking a colour swatch opens the site’s picker (not the OS one)');
const sv=await suki.locator('.cpick .cp-sv').boundingBox();await suki.mouse.click(sv.x+sv.width-2,sv.y+2);await wait(suki,150);
r=await E(suki,()=>document.querySelector('#nfC1').value);{const x=ICH_hex(r);ok(x&&x.r>240&&x.g<20&&x.b<20,'clicking in the square sets the colour live ('+r+')')}
await suki.fill('.cpick .cp-hex input','00ff88');await wait(suki,150);ok(await E(suki,()=>document.querySelector('#nfC1').value)==='#00ff88','typing a hex code works');
ok(await E(suki,()=>{const n=document.querySelector('#ePrev .pc-name .nm');return n&&/0, 255, 136/.test(getComputedStyle(n).color)}),'the profile preview updates while picking');
await suki.mouse.click(5,5);await wait(suki,200);ok(await suki.locator('.cpick').count()===0,'clicking outside closes it');
await suki.click('[data-act="editorSave"]');await wait(suki,1200);
ok(JSON.stringify(Object.values(val('ich2/users/1/nameColors')||{})).includes('#00ff88'),'the picked colour is saved');
await wait(bob,900);await E(bob,()=>ICH.go('dm/dm_1_2'));await wait(bob,900);
r=await E(bob,()=>[...document.querySelectorAll('.msg .mname .nm')].filter(n=>/SUKI/.test(n.textContent)).map(n=>getComputedStyle(n).color));ok(r.length&&r.every(c=>/0, 255, 136/.test(c)),'others see the new name colour in chat ('+r[0]+')');
await E(suki,()=>{ICH.modal.confirm=async()=>true});await suki.keyboard.press('Escape');await E(suki,()=>{document.querySelectorAll('.modal-wrap').forEach(m=>m.remove())});
await E(suki,()=>ICH.go('dm/dm_1_2'));await wait(suki,600);await E(suki,()=>ICH.actions.createPoll());await wait(suki,400);
await E(suki,()=>{window.__chg=0;document.querySelector('#pcDur').addEventListener('change',()=>window.__chg++)});
await suki.click('#pcDur');await wait(suki,200);ok(await suki.locator('.sdrop .sd-o').count()===7,'a dropdown opens the themed list (not the OS one)');
await suki.screenshot({path:path.join(SHOTS,'v195-dropdown.png')});
await suki.click('.sdrop .sd-o:has-text("1 week")');await wait(suki,200);
ok(await E(suki,()=>document.querySelector('#pcDur').value==='168'&&window.__chg===1),'picking an option changes the value and fires change');
await suki.click('#pcDur');await wait(suki,150);await suki.keyboard.press('Escape');await wait(suki,150);ok(await suki.locator('.sdrop').count()===0&&await suki.locator('.poll-modal').count()===1,'Escape closes the list but not the dialog');
await suki.click('.poll-modal [data-close]');await wait(suki,200);
await suki.screenshot({path:path.join(SHOTS,'v195-settings.png')});

ok(errors.length===0,'no page errors ('+errors.length+')');errors.slice(0,12).forEach(e=>console.log('     '+e));
console.log(pass+' passed, '+fail+' failed');await b.close();process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
