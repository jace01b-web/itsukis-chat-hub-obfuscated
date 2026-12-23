/* tests/rules.v1240.test.js - v1.24.0: one owner, staff in #suggestions / #reports, backgrounds, stats, milestones */
'use strict';
const fs=require('fs'),path=require('path');const {makeSim}=require('./rulesim');
const TXT=fs.readFileSync(path.join(__dirname,'..','firebase','rules.json'),'utf8'),RULES=JSON.parse(TXT);
let pass=0,fail=0;const ok=(c,n)=>{if(c)pass++;else{fail++;console.log('  ✗ '+n)}};
const T0=Date.UTC(2026,11,23,18,0,0),DAY=864e5,M=6e4,TS={'.sv':'timestamp'};
const ids=[101,102,103,104,105,3000];
const seed=x=>{const s={uidToId:{},idToUid:{},users:{},owners:{103:1},secretowner:{103:1},admin:{104:1},mods:{105:1},sec:{cfg:{},ev:{c:{dev:false}}},messages:{global:{m1:{senderId:101,at:T0,text:'x'}}},
  servers:{s1:{name:'Club',ownerId:101,createdAt:1}},serverMembers:{s1:{101:{at:1},102:{at:1}}}};ids.forEach(i=>{s.uidToId['u'+i]=i;s.idToUid[i]='u'+i;s.users[i]={username:'u'+i,createdAt:1}});return Object.assign(s,x||{})};
let k=0;const post=(s,id,key,t,slow)=>s.update('u'+id,Object.assign({['lastSend/'+id]:TS,['messages/'+key+'/-N'+(++k)]:{senderId:id,at:TS,text:'hello there'}},slow?{['ich2/slow/'+key+'/'+id]:TS}:{}),t).ok;
/* one owner */
ok(!/owners|secretowner/.test(TXT),'no trace of owners / secretowner');ok(Buffer.byteLength(TXT)<200*1024,'under 200 KB (limit 256 KB)');
{const s=makeSim(RULES,seed()),no=(p,v)=>!s.update('u103',{[p]:v},T0).ok,yes=(p,v)=>s.update('u3000',{[p]:v},T0).ok;
  for(const [p,v] of [['admin/102',1],['mods/102',1],['banned/102',true],['mvp/103',1],['owners/102',1],['secretowner/102',1],['modSettings/voiceEnabled',false],['sec/cfg/lockdown',true],['ich2/orbs/103',{n:5000}],['ich2/suspensions/102',{at:1,by:103}],['servers/s1/name','mine now'],['customroles/x',1]])ok(no(p,v),'someone in the old owners lists can’t write '+p);
  for(const [p,v] of [['admin/102',1],['mods/102',1],['banned/102',true],['modSettings/voiceEnabled',false],['sec/cfg/lockdown',true],['ich2/suspensions/102',{at:1,by:3000}],['messages/global/m1',null],['reconnectRequest',{at:T0,by:3000}],['liveAnnouncement',{id:'a',at:T0,by:3000,text:'hi',kind:'info'}],['servers/s1/name','renamed']])ok(yes(p,v),'3000 can write '+p);
  ok(!s.read('u103','userPrivate/102',T0)&&!s.read('u103','tosAccepted',T0)&&!s.read('u103','ich2/private/102',T0)&&!s.read('u103','ownerLog',T0),'…or read anything private');ok(s.read('u3000','userPrivate/102',T0)&&s.read('u3000','reports',T0),'3000 can');
  ok(!s.update('u104',{'banned/3000':true},T0).ok&&!s.update('u104',{'muted/3000':T0+DAY},T0).ok,'nobody can ban or time out 3000')}
/* staff answer in the slow channels */
for(const key of ['suggestions','reports','promote']){const s=makeSim(RULES,seed());
  ok(post(s,101,key,T0,true)&&!post(s,101,key,T0+M,true)&&!post(s,101,key,T0+2*M),'#'+key+': members still wait 6 hours');
  for(const id of [104,105])ok(post(s,id,key,T0+3*M)&&post(s,id,key,T0+4*M)&&post(s,id,key,T0+5*M),'#'+key+': '+(id===104?'admin':'mod')+' posts again and again');
  ok(!post(s,102,key,T0+6*M),'#'+key+': a member can’t skip the timer')}
/* member permissions */
{const s=makeSim(RULES,seed());for(const p of ['voiceMove','voiceDeaf','voiceMute','ban','admin'])ok(!s.update('u102',{['serverMembers/s1/102/p/'+p]:true},T0).ok,'a member can’t give themselves '+p);
  ok(s.update('u101',{'serverMembers/s1/102/p/voiceMove':true},T0).ok,'the server owner can give it')}
/* backgrounds */
{const s=makeSim(RULES,seed({banned:{102:true}})),J='data:image/jpeg;base64,'+'A'.repeat(200);
  ok(s.update('u101',{'ich2/users/101/pbg':'p:aurora'},T0).ok&&s.update('u101',{'ich2/users/101/pbg':'i:'+T0,'ich2/pbg/101':J},T0).ok,'a preset / your own picture');
  ok(!s.update('u101',{'ich2/users/101/pbg':'url(https://evil)'},T0).ok&&!s.update('u101',{'ich2/pbg/101':'https://evil'},T0).ok&&!s.update('u101',{'ich2/pbg/101':J+'A'.repeat(600000)},T0).ok,'nothing else, 600 KB at most');
  ok(!s.update('u101',{'ich2/pbg/105':J},T0).ok&&!s.update('u102',{'ich2/pbg/102':J},T0).ok,'only yours, not while suspended');ok(s.read('u105','ich2/pbg/101',T0)&&!s.read(null,'ich2/pbg/101',T0),'everyone signed in sees it');ok(s.update('u101',{'ich2/users/101/pbg':null,'ich2/pbg/101':null},T0).ok,'and can be removed')}
/* stats */
{const s=makeSim(RULES,seed()),t=(m,at)=>s.update('u101',{'ich2/stats/101/t':{m,at:TS}},at).ok;
  ok(!t(500,T0)&&t(5,T0),'time starts at 5 minutes');ok(!t(10,T0+2*M),'not faster than the clock');ok(!t(600,T0+6*M),'no jumps');ok(t(10,T0+5*M),'5 more after 5 minutes');ok(!s.update('u102',{'ich2/stats/101/t':{m:15,at:TS}},T0+20*M).ok,'only your own');ok(!s.update('u101',{'ich2/stats/101/t':null},T0+20*M).ok,'no resetting');
  ok(s.update('u101',{'ich2/stats/101/f':12,'ich2/stats/101/hide':true},T0).ok,'friends, hide');
  const mu=(uid,n,u,at)=>s.update(uid,{'ich2/stats/101/mu':{n,u}},at||T0).ok;
  ok(!mu('u101',1,T0+DAY)&&!mu('u105',1,T0+DAY),'no timeout, nothing to count');ok(s.update('u105',{'muted/101':T0+DAY},T0).ok,'(a mod times alice out)');
  ok(!mu('u105',5,T0+DAY)&&!mu('u105',1,T0+2*DAY)&&!mu('u102',1,T0+DAY),'by one, the real one, not by other members');ok(mu('u105',1,T0+DAY),'the mod’s page counts it');ok(!mu('u101',2,T0+DAY),'only once');
  ok(s.update('u104',{'muted/101':T0+2*DAY},T0+M).ok&&mu('u101',2,T0+2*DAY),'the next one, counted by alice’s own page');ok(!s.update('u101',{'ich2/stats/101/mu':null},T0).ok,'no resetting');ok(s.read('u102','ich2/stats/101',T0),'everyone can look')}
/* milestones */
{const s=makeSim(RULES,seed()),r={o:'101',t:50,n:51,at:T0};ok(!s.update('u101',{'ich2/milestones/s1':r},T0).ok&&!s.update('u104',{'ich2/milestones/s1':r},T0).ok,'nobody gives themselves a milestone');ok(s.update('u3000',{'ich2/milestones/s1':r},T0).ok&&s.read('u102','ich2/milestones',T0),'3000’s page does, everyone sees them')}
/* marked as safe */
{const s=makeSim(RULES,seed({channelServer:{k1:'s1'},messages:{global:{m1:{senderId:101,at:T0,text:'x'}},k1:{m2:{senderId:102,at:T0,text:'x'}}}})),f=(u,p,v)=>s.update('u'+u,{['ich2/flags/'+p]:v},T0).ok;
  ok(f(101,'global/m1','d')&&!f(101,'global/m1','c'),'the author can mark a picture sensitive, not safe');ok(f(105,'global/m1','c')&&f(3000,'global/m1','c'),'staff can mark it safe');ok(!f(102,'k1/m2','c')&&f(101,'k1/m2','c'),'in a server: its owner, not the author')}
console.log('rules.v1240: '+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
