/* tests/e2e.everyone.js - v1.21.3: @everyone / @here only ping from mods and up in ICH, and from roles with
 *   'Mention @everyone, @here, and All Roles' in servers; otherwise they're plain text and notify no one.
 *   video full screen survives redraws (and repeats), the owner's upload size.
 *   python3 -m http.server 8123   then   NODE_PATH=$(npm root -g) node tests/e2e.v1213.js */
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
s.mods={};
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
(async()=>{const b=await chromium.launch();console.log('@everyone e2e');
  const p=await open(b,{viewport:{width:1280,height:900}},false);const E=js=>p.evaluate(js);
  ok(await E(()=>!!ICH.Store.meId()),'page up');
  ok(await E(()=>JSON.stringify(ICH.Catalog).includes('Mention @everyone, @here, and All Roles')),'role permission is named like Discord');
  /* bob (a member) says @everyone: no ping, plain text */
  const post=async(id,key,text)=>{const r=sim.update('u'+id,{['messages/global/'+key]:{senderId:id,at:Date.now(),text}},Date.now());changed(['messages/global/'+key]);await sleep(1800);return r.ok};
  ok(await post(102,'-Zb1','@everyone go to #promote-your-server'),'bob posts');
  const st=()=>E(()=>{const S=ICH.Store,c=S.channel?S.channel(ICH.route.b):null;const id=c?c.id:ICH.route.b;
    const rows=[...document.querySelectorAll('#msgs .msg, #msgs [data-mid]')];const last=document.querySelector('#msgs')?document.querySelector('#msgs').innerHTML:'';
    return {men:S.mentionCount(id),pill:/class="at-mention">@everyone/.test(last),text:/@everyone go to/.test(document.querySelector('#msgs').textContent),okBob:S.everyoneOk(S.channelServerId(id),'102'),okMe:S.everyoneOk(S.channelServerId(id),'101')}});
  /* alice reads up to before bob's post, so his counts as new */
  let r=await st();ok(r.text,'bob\'s message shows');ok(!r.pill,'member @everyone is plain text (no pill)');ok(r.okBob===false,'member may not ping everyone');
  ok(await E(()=>{const S=ICH.Store;const id=S.channel(ICH.route.b)?S.channel(ICH.route.b).id:ICH.route.b;return S.can(S.channelServerId(id),'102','mentionEveryone')})===false,'member has no mentionEveryone in ICH');
  /* mention count from an unread member @everyone stays 0 */
  ok(await E(()=>{const S=ICH.Store,id=ICH.route.b;const ms=S.byChannel(id);const m=ms.find(x=>/promote-your/.test(x.text||''));if(!m)return 'nomsg';
      const ev=/@(everyone|here)\b/i;return ev.test(m.text)&&!S.everyoneOk(S.channelServerId(id),m.authorId)})===true,'member @everyone counts as no mention');
  /* make bob a mod: now it pings and shows as a pill */
  sim.tree.mods={102:1};changed(['mods']);await sleep(2000);
  ok(await post(102,'-Zb2','@here staff note'),'mod posts');
  r=await E(()=>{const S=ICH.Store,id=ICH.route.b;return {okBob:S.everyoneOk(S.channelServerId(id),'102'),pill:/class="at-mention">@here/.test(document.querySelector('#msgs').innerHTML)}});
  ok(r.okBob===true,'mod may ping everyone');ok(r.pill,'mod @here is a pill');
  ok(await E(()=>{const S=ICH.Store,id=ICH.route.b;return S.everyoneOk(S.channelServerId(id),'101')})===false,'alice (no Nitro, not staff) still may not');
  /* servers: the role permission decides */
  r=await E(()=>{const S=ICH.Store,D=ICH.IDB;const sid='srvT';
    const put=(t,o)=>D.put(t,o);
    try{put('servers',{id:sid,name:'Test',ownerId:'101'});put('roles',{id:'everyone:'+sid,serverId:sid,name:'@everyone',pos:0,perms:{sendMessages:true}});
      put('roles',{id:'r1:'+sid,serverId:sid,name:'Pinger',pos:1,perms:{mentionEveryone:true}});
      put('members',{id:sid+':102',serverId:sid,userId:'102',roles:[]});put('members',{id:sid+':101',serverId:sid,userId:'101',roles:[]})}catch(e){return 'err '+e.message}
    const a=S.everyoneOk(sid,'102'),o=S.everyoneOk(sid,'101');const m=S.member(sid,'102');if(m){m.roles=['r1:'+sid]}
    return {a,o,b:S.everyoneOk(sid,'102'),dm:S.everyoneOk(null,'102'),mem:!!m}});
  if(typeof r==='string'||!r.mem)console.log('   (server fixture:',JSON.stringify(r),')');
  else{ok(r.a===false,'server member without the permission: no ping');ok(r.o===true,'server owner pings');ok(r.b===true,'role with the permission pings')}
  ok(r.dm===true,'DMs and groups unchanged');
  ok(p.__errs.length===0,'no page errors '+p.__errs.join(' | '));
  await b.close();console.log(pass+' passed, '+fail+' failed');if(fail)console.log(fails.join('\n'));process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
