/* tests/online.e2e.js - the ONLINE build against a fake Firebase whose every read and write is checked by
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
async function poll(s){const r=await call('get',{uid:user&&user.uid,path:s.path,last:s.last});if(!subs.has(s))return;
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

let r;console.log('# signing in with a v54 account shows the v54 data');
const suki=await client('ipSuki');
ok(await E(suki,()=>ICH.MODE)==='online','online mode by default');
await login(suki,'suki','nope');await wait(suki,500);ok((await suki.locator('#l_auUser').getAttribute('data-err'))==='Login or password is invalid.','wrong password rejected');
await login(suki,'Suki','sukipass');await dob(suki);await ready(suki);await wait(suki,900);
ok(await E(suki,()=>ICH.Store.meId())==='1'&&await E(suki,()=>ICH.Store.me().display)==='SUKI','Suki signs in; profile comes from users/1');
ok(await E(suki,()=>ICH.Store.isOwner('1')),'owner from owners/');
ok(val('onlineUsers/1')===true,'online marker set (the v54 site sees it)');
ok(await E(suki,()=>ICH.Store.isMember('ich','1')),'everyone is in the official server');
await E(suki,()=>ICH.go('server/ich/global'));await suki.waitForSelector('.msg:has-text("v54 global hello")',{timeout:6000}).catch(()=>{});
ok(await suki.locator('.msg:has-text("v54 global hello")').count()===1,'#general shows the v54 global chat');
ok(await E(suki,()=>ICH.Store.displayName('3'))==='Carl','authors resolved from users/');
await E(suki,()=>ICH.go('server/ich/announcements'));await wait(suki,800);ok(await suki.locator('.msg:has-text("welcome to ICH")').count()===1,'#announcements = v54 announcements');
await E(suki,()=>ICH.go('server/ich/global'));await wait(suki,400);await send(suki,'hello from the new site');
const sm=msgIn('global','hello from the new site');ok(sm&&sm[1].senderId===1&&val('rate/1/'+sm[1].at)===sm[1].at,'sending writes messages/global with the v54 shape (senderId number + rate slot)');
await shot(suki,'01-general');

ok(await E(suki,()=>ICH.Store.memberRoles('ich','2').map(r=>r.name).join(','))==='Admin,Developer','ICH roles from admin/ + customroles/');
ok(await E(suki,()=>ICH.Store.memberRoles('ich','3').map(r=>r.name).join(','))==='Lucky Flair','Daily Spin flairs from roles/');
ok(await E(suki,()=>!ICH.Store.memberRoles('ich','1').some(r=>/nitro|mvp/i.test(r.name))),'Nitro is not a role');
console.log('# a second v54 account: live chat, DMs, discovery');
const bob=await client('ipBob');await login(bob,'bob','bobpass1');await dob(bob);await ready(bob);await wait(bob,700);
ok(val('ich2/private/2/dob')==='2001-03-04','DOB asked once and saved privately');
await E(bob,()=>ICH.go('server/ich/global'));await bob.waitForSelector('.msg:has-text("hello from the new site")',{timeout:6000}).catch(()=>{});
ok(await bob.locator('.msg:has-text("hello from the new site")').count()===1,'other client sees it live');
ok(await E(bob,()=>!!ICH.IDB.get('dms','dm_2_3')),'v54 DM listed (dmMembers)');
await E(bob,()=>ICH.go('dm/dm_2_3'));await bob.waitForSelector('.msg:has-text("old dm from carl")',{timeout:6000}).catch(()=>{});
ok(await bob.locator('.msg:has-text("old dm from carl")').count()===1,'DM history from messages/dm_2_3');
await send(bob,'reply from bob');ok(!!msgIn('dm_2_3','reply from bob'),'DM reply written to messages/dm_2_3');
ok(await E(bob,()=>ICH.Store.isFriend('2','3')),'v54 friends listed');
ok(await E(bob,()=>!!ICH.Store.server('s1')&&ICH.Store.server('s1').community),'public servers from serverDiscovery');
await E(bob,()=>ICH.go('discover'));await wait(bob,1200);await shot(bob,'02b-discover');
ok(await bob.locator('.dcard2').count()===1&&await bob.locator('.dcard2:has-text("Itsuki")').count()===0,'Discover lists public servers, not the official one');
ok(/1 Members/.test(await bob.locator('.dcard2').first().innerText()),'member count comes from the real member list');
r=await E(bob,()=>ICH.Store.block('1'));ok(!r.ok,'ICH owners can\u2019t be blocked');
await E(bob,()=>ICH.Store.joinPublic('s1'));await wait(bob,1500);
ok(val('serverMembers/s1/2')!=null&&val('userServers/2/s1')===true&&val('roomMembers/cs1g_general_ab12/2')===true,'joining a public server writes the v54 member + channel access');
await E(bob,()=>ICH.go('server/s1/cs1g_general_ab12'));await bob.waitForSelector('.msg:has-text("goons only")',{timeout:6000}).catch(()=>{});
ok(await bob.locator('.msg:has-text("goons only")').count()===1,'server channel messages load');
await send(bob,'hi goons');ok(!!msgIn('cs1g_general_ab12','hi goons'),'and sending works there');
await shot(bob,'02-server');

console.log('# registering a new account (same records as v54)');
const neo=await client('ipNeo');await neo.waitForSelector('#authForm');await neo.click('[data-act="authMode"][data-m="register"]');await wait(neo,500);
await neo.fill('#auDisp','Neo');await neo.fill('#auUser','neo');await neo.fill('#auPass','neopass1');await neo.selectOption('#auDobM','5');await neo.selectOption('#auDobD','6');await neo.selectOption('#auDobY','2004');
await neo.click('#authForm button[type=submit]');await ready(neo);await wait(neo,900);
ok(val('counters/userId')===4&&val('usernames/neo')===4&&val('usernameLogin/neo/alias')==='neo'&&val('users/4/username')==='neo','id 4 claimed with v54 records');
ok(val('ich2/private/4/dob')==='2004-05-06','DOB saved');
await E(neo,()=>ICH.go('server/ich/global'));await wait(neo,600);await send(neo,'neo here');ok(!!msgIn('global','neo here'),'brand-new account can chat in #general (no rules/TOS gate)');

console.log('# friends work across both sites');
r=await E(neo,async()=>{await ICH.Remote.findLegacyName('carl');return ICH.Store.sendFriendRequest('carl','')});await wait(neo,900);
ok(r.ok&&val('friendRequests/3/4')!=null&&val('sentRequests/4/3')===true,'request to someone not on the new site lands in friendRequests');
admin('uBob',{'friendRequests/4/2':{at:Date.now()},'sentRequests/2/4':true});await wait(neo,900);
ok(await E(neo,()=>!!ICH.IDB.get('friendRequests','2>4')),'a request sent from the v54 site appears');
await E(neo,()=>ICH.Store.acceptRequest('2'));await wait(neo,1200);
ok(val('friends/4/2')===true&&val('friends/2/4')===true,'accepting makes them friends (v54 friends/)');

console.log('# GIFs');
await neo.click('.composer [data-act="picker"][data-tab="gif"]').catch(e=>console.log(e.message));await wait(neo,800);
const g=await neo.locator('.gphy').count();ok(g>=1,'GIPHY results shown');if(g){await neo.click('.gphy');await wait(neo,900);ok(Object.values(val('messages/global')||{}).some(m=>m.files&&m.files[0]&&m.files[0].kind==='gif'&&/giphy/.test(m.files[0].url)),'GIF sent as a v54 file (kind gif)')}

console.log('# official server ban = can’t chat there, still in it');
r=await E(bob,()=>ICH.Store.banMember('ich','4',{reason:'spam'}));await wait(bob,800);
ok(r.ok&&val('ich2/bans/ich/4')!=null,'ICH admin bans neo from chatting');
await wait(neo,600);ok(await E(neo,()=>ICH.Store.isMember('ich','4')),'neo is still in the server');
await E(neo,()=>ICH.go('server/ich/global'));await wait(neo,600);ok(/banned/i.test(await E(neo,()=>document.body.innerText)),'neo\u2019s composer says they\u2019re banned');
await E(neo,()=>ICH.IDB.put('messages',{id:ICH.Remote.pushId(),chId:'global',authorId:'4',at:Date.now(),text:'can I talk?',attach:[],reactions:{}}));await wait(neo,800);ok(!msgIn('global','can I talk?'),'and the database refuses a forced message in #general');
await E(neo,()=>ICH.Store.openDm('2'));await wait(neo,700);await E(neo,()=>ICH.go('dm/dm_2_4'));await wait(neo,800);await send(neo,'dm still works');ok(!!msgIn('dm_2_4','dm still works'),'but DMs still work');
await E(bob,()=>ICH.Store.unbanMember('ich','4'));await wait(bob,600);ok(val('ich2/bans/ich/4')==null,'unbanned');

console.log('# servers: create, invite links, ban + network ban');
await E(bob,()=>ICH.Store.createServer({name:'Bob Garage'}));await wait(bob,2500);
const sid=Object.keys(val('servers')||{}).find(k=>val('servers/'+k).name==='Bob Garage');ok(!!sid&&val('serverMembers/'+sid+'/2')!=null&&Object.keys(val('serverChannels/'+sid)||{}).length===2,'server created in the v54 stages');
r=await E(bob,sid=>ICH.Store.createInvite(sid,{}),sid);await wait(bob,800);
ok(r.ok&&/#\/invite\/[a-z0-9]+$/.test(r.link)&&val('inviteCodes/'+r.invite.code)===sid,'invite is a link (inviteCodes + invites)');
const link=r.link;
ok((await E(neo,c=>ICH.Store.joinByInvite(c),r.invite.code)).ok===false,'a bare code does not work');
await E(neo,l=>ICH.Servers.invitePreview(l),link);await neo.waitForSelector('.modal [data-ok]',{timeout:5000});await neo.click('.modal [data-ok]');await wait(neo,1500);
ok(val('serverMembers/'+sid+'/4')!=null,'neo joins with the link');
r=await E(bob,sid=>ICH.Store.banMember(sid,'4',{reason:'rude'}),sid);await wait(bob,1500);
ok(r.ok&&val('serverBans/'+sid+'/4')!=null&&val('serverMembers/'+sid+'/4')==null,'ban = v54 serverBans + removal');
ok(val('serverIpBans/'+sid+'/ipNeo')!=null,'neo’s network is banned from that server (serverIpBans)');
const alt=await client('ipNeo');await alt.waitForSelector('#authForm');await alt.click('[data-act="authMode"][data-m="register"]');await wait(alt,500);
await alt.fill('#auUser','neo_alt');await alt.fill('#auPass','altpass1');await alt.selectOption('#auDobM','1');await alt.selectOption('#auDobD','2');await alt.selectOption('#auDobY','2000');await alt.click('#authForm button[type=submit]');await ready(alt);await wait(alt,1200);
await E(alt,l=>ICH.Servers.invitePreview(l),link);await alt.waitForSelector('.modal',{timeout:5000});await shot(alt,'05-network-banned');
ok(/banned/i.test(await alt.locator('.modal').innerText()),'second account on that network is told it’s banned');
await E(bob,sid=>ICH.Store.unbanMember(sid,'4'),sid);await wait(bob,1500);
ok(val('serverBans/'+sid+'/4')==null&&!val('serverIpBans/'+sid+'/ipNeo'),'unbanning the account lifts the network ban');

console.log('# owner tools, Nitro, deleting accounts');
await E(suki,()=>ICH.go('settings/owner'));await wait(suki,700);await shot(suki,'03-owner-tools');
const deco=await E(suki,()=>((ICH.Shop.items||[]).find(i=>i.type==='deco')||{}).id);
await suki.fill('#ogName','bob');await suki.click('[data-act="otFind"]');await wait(suki,1500);await suki.waitForSelector('#ogItem');await suki.selectOption('#ogItem',deco);await suki.click('[data-act="ownGrant"]');await wait(suki,900);
ok(Object.keys(val('ich2/inventory/2')||{}).length>0,'owner gives bob a decoration');
await suki.click('.ot-card [data-act="otPlan"][data-k="nitro"]');await wait(suki,900);ok(val('mvp/2')>0,'Nitro = v54 mvp/');
r=await E(bob,()=>ICH.Store.ownerDeleteAccount('2','4'));ok(!r.ok,'non-owners can’t delete accounts');
r=await E(suki,()=>ICH.Store.ownerDeleteAccount('1','4'));await wait(suki,900);ok(r.ok&&val('users/4/deleted')===true,'owner deletes neo (v54 style)');
await neo.waitForSelector('.susp',{timeout:6000}).catch(()=>{});await shot(neo,'04-suspended');ok(await neo.locator('.susp:has-text("Account deleted")').count()===1,'neo sees "Account deleted"');
await neo.click('#suspOut');await neo.waitForSelector('#authForm',{timeout:5000});ok(true,'Log Out works');

console.log('# settings window, buying = DM Suki');
await E(bob,()=>ICH.go('settings/account'));await wait(bob,600);
const geo=await E(bob,()=>{const r=document.querySelector('.settings-shell').getBoundingClientRect();return {w:r.width,h:r.height,vw:innerWidth,vh:innerHeight}});
ok(geo.w<geo.vw-40&&geo.h<geo.vh-30,'settings is a window over the app');await wait(bob,300);await shot(bob,'06-settings');for(const sct of ['appearance','accessibility']){await E(bob,s=>ICH.go('settings/'+s),sct);await wait(bob,500);await shot(bob,'06-'+sct)}
await alt.keyboard.press('Escape');await wait(alt,200);await alt.keyboard.press('Escape');await E(alt,()=>ICH.go('nitro'));await wait(alt,500);await alt.click('.pc-buy');await alt.waitForSelector('[data-dmseller]');await alt.click('[data-dmseller]');await wait(alt,900);
ok(await E(alt,()=>location.hash)==='#/dm/dm_1_5','Buy -> DM with Suki');

console.log('# v1.7: general-2, Orbs, Nitro with Orbs, muting');
ok(val('serverChannels/ich/g2')==null&&val('channelServer/cich_g2')==null,'owner signing in removed the glitched general-2 record');
ok(val('serverChannels/ich/general')!=null&&val('messages/global')!=null,'builtin override record and #general history untouched');
ok(await E(bob,()=>!ICH.Store.channels('ich').some(c=>/general-2/.test(c.name))&&ICH.Store.channels('ich').filter(c=>c.name==='general').length===1),'ICH shows one #general and no #general-2');
await E(bob,()=>{ICH.modal.confirm=async()=>true});await E(bob,()=>ICH.go('quests'));await bob.waitForSelector('#spinBtn',{timeout:5000}).catch(()=>{});await shot(bob,'08-quests');
await bob.click('#spinBtn');await wait(bob,1200);await shot(bob,'08b-spinning');await wait(bob,4200);
const spun=val('ich2/orbs/2');ok(spun&&spun.n>=10&&spun.n<=25&&typeof spun.spinAt==='number'&&spun.last==='spin','daily spin wrote 10-25 Orbs with the server clock');
await shot(bob,'08c-spin-won');await bob.keyboard.press('Escape');await wait(bob,300);
ok(await bob.locator('#spinBtn').count()===0&&await bob.locator('#spinLeft').count()===1,'then shows a countdown instead of the button');
r=await E(bob,()=>ICH.Orbs.spin().then(()=>'spun',e=>e.message));ok(r!=='spun','a second spin the same day is refused');
r=admin('uBob',{'ich2/orbs/2':{n:999,spinAt:{'.sv':'timestamp'},last:'spin'}});ok(!r,'the rules refuse a forged spin');
await E(suki,()=>ICH.go('settings/owner'));await wait(suki,500);await suki.fill('#ogName','bob');await suki.click('[data-act="otFind"]');await suki.waitForSelector('#ogOrbs');await suki.fill('#ogOrbs','3000');await suki.click('[data-act="ownOrbs"]');await wait(suki,900);
ok(val('ich2/orbs/2/n')===spun.n+3000&&val('ich2/orbs/2/spinAt')===spun.spinAt,'owner gives Orbs (spin clock kept)');
const d2=await E(bob,()=>(ICH.Shop.items.find(i=>i.type==='deco'&&!ICH.Store.owns(i.id))||{}).id);
await E(bob,id=>ICH.Shop.product(id),d2);await bob.waitForSelector('[data-orb]');await wait(bob,300);await bob.click('[data-orb]');await wait(bob,1200);
ok(val('ich2/inventory/2/'+d2)!=null&&val('ich2/orbs/2/n')===spun.n+3000-1200,'bought a decoration for 1200 Orbs');
await bob.keyboard.press('Escape');await wait(bob,200);
r=await E(bob,()=>ICH.Orbs.buy(ICH.Shop.items.find(i=>i.id==='bundle_midnight')).then(()=>'ok',e=>e.message));await wait(bob,900);
ok(r==='ok'&&val('ich2/inventory/2/bundle_midnight')!=null&&val('ich2/inventory/2/fx_rain')!=null&&val('ich2/orbs/2/n')===spun.n+3000-1200-3200+0||r!=='ok'&&/Not enough/.test(r),'bundles cost 3200 (or are refused when short)');
admin('uSuki',{'ich2/orbs/5/n':1500});await wait(alt,900);
await E(alt,()=>{ICH.modal.confirm=async()=>true;ICH.go('quests')});await wait(alt,600);await alt.click('.q-tile [data-act="orbNitro"]');await wait(alt,1200);
const tr=val('ich2/nitroTrial/5');ok(tr>Date.now()+3*864e5-9e5&&tr<Date.now()+3*864e5+9e5&&val('ich2/orbs/5/n')===500,'3 days of Nitro for 1000 Orbs');
ok(await E(alt,()=>ICH.Entitlements.tier('5'))==='nitro'&&await E(suki,()=>/3 days with Orbs/.test(ICH.ui.planBadge(ICH.Store.user('5')))),'everyone sees the Nitro badge (marked as Orbs Nitro)');
r=await E(alt,()=>ICH.Orbs.buyNitro().then(()=>'ok',e=>e.message));ok(r!=='ok','can’t stack a second trial');
await E(bob,()=>{ICH.go('friends/online');ICH.Store.markUnread('cs1g_general_ab12',2)});await wait(bob,700);
ok(await bob.locator('.rail-item.srv[data-sid="s1"].unread').count()===1,'unread server shows the white pill');
await E(bob,()=>ICH.Store.muteNotif('s1',0));await wait(bob,900);
ok(await bob.locator('.rail-item.srv[data-sid="s1"].unread').count()===0&&await bob.locator('.rail-item.srv[data-sid="s1"].muted').count()===1,'muted server: no pill');
ok(JSON.stringify(val('ich2/prefs/2/notifSet')||{}).includes('"s1":{"muted":true}'),'mute is saved to the account');
await E(bob,()=>ICH.go('server/ich/global'));await wait(bob,600);await bob.click('.sh-btn');await wait(bob,300);await shot(bob,'09-server-menu');
ok(await bob.locator('.menu.srvmenu .mi:has-text("Notification Settings")').count()===1&&await bob.locator('.menu.srvmenu .mi:has-text("Hide Muted Channels")').count()===1,'Discord-style server dropdown');
await bob.keyboard.press('Escape');await wait(bob,200);
console.log('# v1.8: polls, invite cards, emoji, server pictures, read markers');
await E(bob,()=>ICH.go('server/ich/global'));await bob.waitForSelector('.poll',{timeout:6000}).catch(()=>{});
ok(await bob.locator('.poll .poll-q:has-text("When do I release")').count()===1&&await bob.locator('.msg:has(.poll) .mtext').count()===0,'v54 poll shows as a poll card (not the text copy)');
await bob.click('.poll-opt >> nth=0');await wait(bob,900);ok(val('polls/global/-Npoll1/v/2')==='0','voting writes polls/global/<msg>/v/<me> like v54');
ok(await bob.locator('.poll.reveal .po-pct').count()===2&&/50%/.test(await bob.locator('.poll').innerText()),'results show after voting');
await bob.evaluate(()=>{const p=document.querySelector('.poll');p&&p.scrollIntoView({block:'center'})});await shot(bob,'10-poll');
await bob.click('[data-act="pollClear"]');await wait(bob,800);ok(val('polls/global/-Npoll1/v/2')==null,'remove vote');
await E(bob,()=>{window.__oc2=ICH.modal.confirm});
await bob.click('.cplus');await wait(bob,200);await bob.click('.menu .mi:has-text("Create Poll")');await bob.waitForSelector('#pcQ');
await bob.fill('#pcQ','Pizza or tacos?');await bob.fill('[data-pc="0"]','Pizza');await bob.fill('[data-pc="1"]','Tacos');await bob.click('#pcPost');await wait(bob,2500);
const pm=Object.entries(val('messages/global')||{}).find(([,m])=>/Pizza or tacos/.test(m.text||''));ok(pm&&val('polls/global/'+pm[0]+'/q/text')==='Pizza or tacos?'&&val('polls/global/'+pm[0]+'/q/opts/1')==='Tacos','+ menu -> Create Poll posts the message and the v54 poll');
await send(bob,'ok :sob: and :v: plus :skull:');const sc=msgIn('global','ok 😭 and ✌️ plus 💀');ok(!!sc,':shortcodes: become real emoji when sent');
await wait(bob,1600);await send(bob,':goon:');const cg=Object.entries(val('messages/global')||{}).find(([,m])=>m.text==='<:goon:s1:e1>');ok(!!cg,'Nitro user: another server’s custom emoji is sent as <:goon:s1:e1>');
ok(await E(bob,()=>ICH.Emoji.convertOut(':flag_us: :v: :sob: :skull:'))==='🇺🇸 ✌️ 😭 💀','Discord names: :flag_us: :v: :sob: :skull:');
await wait(bob,600);ok(await bob.locator('.msg img.cemoji[alt=":goon:"]').count()>=1,'and renders as the picture');
ok(await E(bob,()=>{const r=ICH.Emoji.convertOut;const h=ICH.Emoji.hasNitro;return true})&&await E(bob,()=>ICH.Emoji.ALL.length)>1800,'full emoji list ('+(await E(bob,()=>ICH.Emoji.ALL.length))+')');
await bob.click('.cbtn[data-tab="emoji"]');await bob.waitForSelector('.ep');await wait(bob,300);
ok(await bob.locator('.ep .ep-e').count()>1800&&await bob.locator('.ep-sec[data-sec^="s_"] img.cemoji').count()>=1,'emoji picker: every emoji + your servers’ custom emoji');
await bob.fill('#emq','sob');await wait(bob,200);await shot(bob,'11-emoji-picker');ok(await bob.locator('.ep-e:visible').count()>=1&&await bob.locator('.ep-e:visible[data-e="😭"]').count()>=1,'picker search');
await bob.keyboard.press('Escape');await wait(bob,200);
await bob.click('#composer');await bob.keyboard.type('hi :thu');await wait(bob,300);ok(await bob.locator('.emo-ac .eac-r').count()>=1,'typing :thu shows emoji suggestions');await bob.keyboard.press('Escape');await bob.fill('#composer','');
ok(typeof val('lastRead/2/global')==='number','reading a channel writes the v54 lastRead marker');
ok(await bob.locator('.rail-item.srv[data-sid="s1"] .sicon.img').count()===1,'server pictures (servers/<id>/img) show in the rail');
await E(bob,()=>ICH.go('dm/dm_2_3'));await bob.waitForSelector('.inv-card .inv-join',{timeout:6000}).catch(()=>{});await wait(bob,600);
ok(await bob.locator('.inv-card:has-text("Art Club")').count()===1,'invite link shows an invite card');await shot(bob,'12-invite-card');
await bob.click('.inv-card .inv-join');await wait(bob,2500);ok(val('serverMembers/s2/2')!=null,'Join on the card joins the server');
ok(await E(bob,()=>{const el=document.querySelector('.rail-item.srv[data-sid="s2"] .sicon');return el&&el.textContent.trim()})==='AC','text icons use the server’s initials (no overflowing "Join pls")');
await wait(bob,800);ok(await bob.locator('.chrow:has-text("general")').count()>=1&&await bob.locator('#composer').count()===1,'a server with no stored @everyone role still works (v54 default role)');await shot(bob,'13-rail');
await E(bob,()=>ICH.go('server/ich/global'));await wait(bob,1200);
ok(await E(bob,()=>{const m=document.getElementById('msgs');return m.scrollHeight-m.scrollTop-m.clientHeight<8}),'opening a channel lands at the very bottom');
ok(await bob.locator('.skel').count()===0,'loading placeholders replaced by messages');
await E(bob,()=>{const m=document.getElementById('msgs');const d=document.createElement('div');d.style.height='600px';d.className='late-img-sim';(m.querySelector('.msg:last-of-type')||m).appendChild(d);m.dispatchEvent(new Event('scroll'))});await wait(bob,400);
ok(await E(bob,()=>{const m=document.getElementById('msgs');return m.scrollHeight-m.scrollTop-m.clientHeight<8}),'content that grows after opening (late images) keeps you at the bottom');
await E(bob,()=>{document.querySelectorAll('.late-img-sim').forEach(x=>x.remove())});
await bob.hover('.msg:has-text("second old message")');await bob.click('.msg:has-text("second old message") .mtool [data-act="reactPick"]');await bob.waitForSelector('.rpick .ep');await bob.click('.rpick .ep-sec[data-sec="people"] .ep-e >> nth=0');await wait(bob,900);
ok(Object.keys(val('reactions/global/-Nold2')||{}).length===1,'reaction picker adds a v54 reaction');await bob.hover('.msg:has-text("second old message")');await wait(bob,200);await shot(bob,'14-reactions');
console.log('# v1.9.1: read only when you are actually looking');
await E(bob,()=>ICH.go('server/ich/global'));await E(suki,()=>ICH.go('server/ich/global'));await wait(bob,800);await bob.mouse.click(700,300);await wait(bob,400);
const lr0=val('lastRead/2/global');
await E(bob,()=>{window.__hf=document.hasFocus;document.hasFocus=()=>false;Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'})});
await send(suki,'are you there?');await wait(bob,1500);
ok(val('lastRead/2/global')===lr0,'tab in the background: the new message stays unread');
ok(await E(bob,()=>ICH.Store.unreadCount('global'))>=1,'and counts as unread');
await E(bob,()=>{document.hasFocus=window.__hf;delete document.visibilityState});await wait(bob,300);
ok(val('lastRead/2/global')===lr0,'coming back without touching anything still doesn’t read it (away from keyboard)');
await bob.mouse.move(600,400);await bob.mouse.click(700,320);await wait(bob,900);
ok(val('lastRead/2/global')>lr0&&await E(bob,()=>ICH.Store.unreadCount('global'))===0,'clicking in the window reads it');
console.log('# v1.9: typing, toolbar, ICH timeouts/bans, suspensions, Owner Tools');
await E(bob,()=>ICH.go('server/ich/global'));await E(suki,()=>ICH.go('server/ich/global'));await wait(bob,900);
await suki.click('#composer');await suki.keyboard.type('typing something');await wait(suki,600);
ok(typeof val('typing/global/1')==='number','typing writes v54 typing/global/<me>');
await bob.waitForSelector('#typingBar.show',{timeout:6000}).catch(()=>{});
ok(/SUKI is typing/.test(await E(bob,()=>(document.getElementById('typingBar')||{}).textContent||'')),'others see “SUKI is typing…” under the composer');await shot(bob,'15-typing');
await suki.keyboard.press('Enter');await wait(suki,900);ok(val('typing/global/1')==null,'sending clears it');
await bob.waitForFunction(()=>!document.querySelector('#typingBar.show'),null,{timeout:8000}).catch(()=>{});ok(await bob.locator('#typingBar.show').count()===0,'and the bar goes away');
await bob.hover('.msg:has-text("typing something")');await wait(bob,200);
ok(await bob.locator('.msg:has-text("typing something") .mtool .qre').count()===3&&await bob.locator('.msg:has-text("typing something") .mtool [data-act="reactPick"] svg.icf').count()===1,'Discord toolbar: 3 quick reactions + add reaction on anyone’s message');await shot(bob,'16-toolbar');
ok(await bob.locator('.srv-head .sh-ico').count()===0&&await bob.locator('.srvnav').count()===1&&await bob.locator('.srvnav:has-text("Server Boosts")').count()===1,'server header: no icon, only Server Boosts under it');
ok(await E(bob,()=>{const a=document.querySelector('#titlebarTitle svg');return !a||a.getBoundingClientRect().width<=20}),'title bar icons are 16px');
/* ICH moderation: bob is an Admin, carl is a member */
await E(bob,()=>ICH.Remote.wantUser('3'));await wait(bob,600);
await E(bob,()=>ICH.Servers.modDialog('ich','3','mute'));await bob.waitForSelector('.moddlg .to-opt');await shot(bob,'17-timeout');await bob.click('.moddlg .to-opt:has-text("1 week")');await bob.click('.moddlg [data-ok]');await wait(bob,900);
{const m=val('muted/3');ok(m>Date.now()+6.9*864e5&&m<Date.now()+7.1*864e5,'admin times carl out in ICH for 1 week (muted/3)');}
r=admin('uBob',{'muted/3':Date.now()+9*864e5});ok(!r,'the rules stop timeouts past 7 days');
await E(bob,()=>ICH.Servers.modDialog('ich','3','ban'));await bob.waitForSelector('.moddlg [data-ok]');await bob.fill('#mdReason','spam');await bob.click('.moddlg [data-ok]');await wait(bob,900);
ok(val('ich2/bans/ich/3')&&val('ich2/bans/ich/3').reason==='spam','admin bans carl from chatting in ICH');
/* Owner Tools */
await E(suki,()=>ICH.go('settings/owner'));await wait(suki,900);await suki.fill('#ogName','carl');await suki.click('[data-act="otFind"]');await wait(suki,1200);
ok(await suki.locator('.ot-card .ot-chip:has-text("Banned from ICH chat")').count()===1&&await suki.locator('.ot-card .ot-chip:has-text("Timed out")').count()===1,'Owner Tools card shows the ban and the timeout');
ok(await suki.locator('.ot-li:has-text("Carl")').count()>=2,'and they’re in the ban / timeout lists');await shot(suki,'18-owner-tools');
await suki.click('.ot-card [data-act="otUnmute"]');await wait(suki,900);ok(val('muted/3')==null,'owner removes the timeout');
await suki.click('.ot-card [data-act="otUnban"]');await wait(suki,900);ok(val('ich2/bans/ich/3')==null,'owner unbans');
await suki.click('.ot-card [data-act="otStaff"][data-k="mod"]');await wait(suki,800);ok(val('mods/3')===1&&val('admin/3')==null,'owner makes carl a Mod');
await suki.click('.ot-card [data-act="otStaff"][data-k="none"]');await wait(suki,800);ok(val('mods/3')==null,'and removes it');
/* suspend the alt (id 5) and watch it get locked out */
await suki.fill('#ogName','neo_alt');await suki.click('[data-act="otFind"]');await wait(suki,1200);
const altId=await E(alt,()=>ICH.Store.meId());
await suki.click('.ot-card [data-act="otSuspend"]');await suki.waitForSelector('.moddlg .to-opt');await suki.click('.moddlg .to-opt:has-text("1 day")');await suki.fill('#spReason','being rude');await suki.click('.moddlg [data-ok]');await wait(suki,900);
{const sp=val('ich2/suspensions/'+altId);ok(val('banned/'+altId)===true&&sp&&sp.reason==='being rude'&&sp.until>Date.now()+0.9*864e5,'owner suspends for 1 day with a reason');}
await alt.reload();await alt.waitForSelector('.susp',{timeout:15000}).catch(()=>{});await wait(alt,300);
ok(/being rude/.test(await E(alt,()=>document.body.innerText)),'the suspended account sees the screen, the reason and the end time');await shot(alt,'19-suspended');
r=admin('uBob',{['banned/'+altId]:null});ok(!r,'admins can’t lift suspensions');
await suki.click('.ot-card [data-act="otUnsuspend"]');await wait(suki,900);ok(val('banned/'+altId)==null&&val('ich2/suspensions/'+altId)==null,'owner unsuspends');
await alt.reload();await ready(alt);await wait(alt,500);ok(await alt.locator('.susp').count()===0,'and they can use the site again');
console.log('# v1.9.2: name styles, status emoji, old decorations, own profile menu');
r=await E(bob,()=>{const x=ICH.Store.updateMe({nameFont:'pixel',nameEffect:'gradient',nameColors:['#ff0000','#00ff00']});return x&&x.ok!==false});await wait(bob,900);
ok(val('ich2/users/2/nameFont')==='pixel'&&val('ich2/users/2/nameEffect')==='gradient'&&JSON.stringify(Object.values(val('ich2/users/2/nameColors')||{}))==='["#ff0000","#00ff00"]','Nitro member saves font, effect and colours separately');
ok(await E(suki,()=>/Pixelify/.test(ICH.ui.name(ICH.Store.user('2')))&&/linear-gradient/.test(ICH.ui.name(ICH.Store.user('2')))),'everyone sees the styled name');
r=admin('uCarl',{'ich2/users/3/nameFont':'pixel'});ok(!r,'no Nitro: the rules refuse name styles');
await E(bob,()=>ICH.Store.updateMe({customStatus:'grinding',statusEmoji:'🔥'}));await wait(bob,900);
ok(val('users/2/style/customStatus')==='grinding'&&val('ich2/users/2/statusEmoji')==='🔥','custom status with an emoji');
r=admin('uBob',{'users/2/style/deco':'crown'});await wait(suki,900);
await E(suki,()=>ICH.go('server/ich/global'));await wait(suki,600);
await E(suki,()=>ICH.Profile.popout('2',document.querySelector('#rail')));await wait(suki,400);
ok(await suki.locator('.profilepop .bubble:has-text("grinding") .bub-e').count()===1,'popout shows the status bubble with its emoji');ok(await suki.locator('.profilepop .av .ldeco').count()===0,'old-site decorations are not drawn any more');await shot(suki,'20-popout-status');
await suki.keyboard.press('Escape');await wait(suki,200);
await E(suki,()=>ICH.Profile.popout('1',document.querySelector('#rail')));await wait(suki,400);
await suki.click('.profilepop .pc-acts [data-act="userMore"]');await wait(suki,250);
ok(await suki.locator('.menu .mi:has-text("Copy User ID")').count()===1&&await suki.locator('.menu .mi:has-text("Edit Profile")').count()===1,'your own profile has a ⋯ menu (Copy User ID, Edit Profile)');await suki.keyboard.press('Escape');await suki.keyboard.press('Escape');await wait(suki,200);
ok(await E(suki,()=>/evenodd/.test(ICH.icon('react',20))&&!/mask/.test(ICH.icon('react',20))),'add-reaction icon: filled face with cut-out eyes and smile');
await E(suki,()=>ICH.Profile.openFull('1'));await wait(suki,400);ok(await suki.locator('.fullprofile .fp-tabs .tab:has-text("Board")').count()===0,'no widgets board');await suki.keyboard.press('Escape');await wait(suki,200);
console.log('# v1.9.3: empty sends, type anywhere, DM button, banners, site owner');
await E(bob,()=>ICH.go('server/ich/global'));await wait(bob,700);await bob.click('#composer');await bob.fill('#composer','');await bob.keyboard.press('Enter');await wait(bob,400);
ok(await bob.locator('.toast.err,.toast:has-text("empty")').count()===0,'Enter on an empty box does nothing (no error)');
await bob.click('.chat-top h1, #topbar h1').catch(()=>{});await E(bob,()=>{document.activeElement&&document.activeElement.blur()});await bob.keyboard.type('hey');await wait(bob,200);
ok(await E(bob,()=>document.getElementById('composer').value)==='hey'&&await E(bob,()=>document.activeElement.id)==='composer','typing anywhere goes into the message box');await bob.fill('#composer','');
await E(bob,()=>ICH.go('dm/dm_2_3'));await wait(bob,500);await E(bob,()=>ICH.go('server/ich/global'));await wait(bob,500);
ok(await E(bob,()=>document.querySelector('.rbtn.home').dataset.to)==='dm/dm_2_3','Direct Messages button opens your last DM');
await E(bob,()=>ICH.go('dm/dm_2_3'));await wait(bob,400);ok(await E(bob,()=>document.querySelector('.rbtn.home').dataset.to)==='friends/online','pressing it again in a DM shows Friends');
await E(bob,()=>{const c=document.createElement('canvas');c.width=1400;c.height=500;const x=c.getContext('2d');for(let i=0;i<9000;i++){x.fillStyle='hsl('+(i*37%360)+',80%,'+(30+i%50)+'%)';x.fillRect(Math.random()*1400,Math.random()*500,9,9)}
  const me=ICH.Store.me();ICH.Store.updateMe({banner:Object.assign({},me.banner,{img:c.toDataURL('image/png')})})});await wait(bob,3500);
{const b=val('avatars/2/b');ok(typeof b==='string'&&/^data:image\/jpeg/.test(b)&&b.length<=150000,'a big banner is shrunk under the 150 KB limit and saved ('+(b?b.length:0)+')');}
await E(suki,()=>ICH.Profile.popout('2',document.querySelector('#rail')));await wait(suki,1500);
ok(await suki.locator('.profilepop .pcard.has-img').count()===1&&await E(suki,()=>/url\(/.test(document.querySelector('.profilepop .pc-banner').getAttribute('style'))),'the banner shows on the mini profile');await suki.keyboard.press('Escape');await wait(suki,200);
ok(await E(suki,()=>ICH.Entitlements.tier('3000')==='nitro'&&ICH.Store.isOwner('3000')),'account 3000 is always an owner with Nitro');
console.log('# cleanup');
await E(suki,()=>{ICH.modal.confirm=async()=>true});await E(suki,()=>ICH.go('settings/owner'));await wait(suki,500);await suki.click('[data-act="ownCleanup"]');await wait(suki,900);
ok(val('ipBans')==null&&val('tosLog')==null&&val('tosAccepted')==null,'IP bans and TOS logs wiped (suspensions kept)');
ok(val('users/2')!=null&&val('messages/global')!=null,'accounts and messages untouched');

ok(errors.length===0,'no page errors ('+errors.length+')');errors.slice(0,12).forEach(e=>console.log('     '+e));
console.log(pass+' passed, '+fail+' failed');await b.close();process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
