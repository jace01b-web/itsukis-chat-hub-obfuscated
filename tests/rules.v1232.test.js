/* tests/rules.v1232.test.js - v1.23.2: a timeout in ICH only stops ICH chat (checked against the real firebase/rules.json) */
'use strict';
const fs=require('fs'),path=require('path');const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(path.join(__dirname,'..','firebase','rules.json'),'utf8'));
let pass=0,fail=0;const ok=(c,n)=>{if(c)pass++;else{fail++;console.log('  ✗ '+n)}};
const T0=Date.UTC(2026,11,22,18,0,0),DAY=864e5,K=c=>c.repeat(22);
const seed=x=>Object.assign({uidToId:{u101:101,u102:102,u103:103},idToUid:{101:'u101',102:'u102',103:'u103'},users:{101:{username:'a',createdAt:T0-90*DAY},102:{username:'b',createdAt:T0-90*DAY},103:{username:'c',createdAt:T0-90*DAY}},
  sec:{cfg:{},ev:{dv:{101:{d:K('a')},102:{d:K('b')}}}},messages:{global:{}},dmMembers:{dm_101_102:{101:true,102:true}},roomMembers:{gdm_x:{101:true,102:true}}},x||{});
let n=0;const post=(sim,id,key)=>{const t=T0+(++n)*3000;return sim.update('u'+id,{['lastSend/'+id]:{'.sv':'timestamp'},['messages/'+key+'/-N'+n]:{senderId:id,at:{'.sv':'timestamp'},text:'hi'}},t).ok};
let s=makeSim(RULES,seed());ok(post(s,101,'global')&&post(s,101,'dm_101_102')&&post(s,101,'gdm_x'),'baseline');
s=makeSim(RULES,seed({muted:{101:T0+DAY}}));ok(!post(s,101,'global'),'timed out: no ICH chat');ok(post(s,101,'dm_101_102'),'timed out: DMs work');ok(post(s,101,'gdm_x'),'timed out: group chats work');
ok(!post(s,103,'dm_101_102')&&!post(s,103,'gdm_x'),'someone who isn’t in the DM / group still can’t post there');
s=makeSim(RULES,seed({ich2:{bans:{ich:{101:{at:1}}}}}));ok(!post(s,101,'global')&&post(s,101,'dm_101_102')&&post(s,101,'gdm_x'),'ICH ban: only ICH chat');
s=makeSim(RULES,seed({banned:{101:true}}));ok(!post(s,101,'global')&&!post(s,101,'dm_101_102')&&!post(s,101,'gdm_x'),'suspended: nothing');
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
