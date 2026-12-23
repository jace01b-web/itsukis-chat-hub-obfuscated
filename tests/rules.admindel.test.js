/* tests/rules.admindel.test.js - v1.19.2: ICH admins can delete messages (they couldn't: only mods and owners could).
 *   node tests/rules.admindel.test.js        (ICH_RULES=<file> to try another rules file)
 * Pecking order, same as mute / kick: owner anything; admin anything but owners' and other admins'; mod anything but staff's. */
'use strict';
const fs=require('fs'),path=require('path');const {makeSim}=require('./rulesim');
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
let pass=0,fail=0;const ok=(c,n,x)=>{if(c)pass++;else{fail++;console.log('  ✗ '+n+(x?' :: '+x:''))}};
const T0=Date.UTC(2026,11,10,18,0,0);
/* 103 owner, 104 admin, 105 admin, 106 mod, 107 mod, 101 & 102 members */
const ids=[101,102,103,104,105,106,107,3000];
function seed(){const s={uidToId:{},idToUid:{},users:{},owners:{103:1},admin:{104:1,105:1},mods:{106:1,107:1},sec:{cfg:{}},messages:{global:{}}};
  ids.forEach(i=>{s.uidToId['u'+i]=i;s.idToUid[i]='u'+i;s.users[i]={username:'u'+i}});
  ids.forEach(i=>{s.messages.global['m'+i]={senderId:i,at:T0-60e3,text:'from '+i}});return s}
const del=(who,from)=>makeSim(RULES,seed()).update('u'+who,{['messages/global/m'+from]:null},T0).ok;
ok(del(104,101),'admin deletes a member’s message');
ok(del(104,106),'admin deletes a mod’s message');
ok(!del(104,105),'admin can’t delete another admin’s message');
ok(del(104,103),'v1.24.0: the old owners list protects nobody');
ok(!del(104,3000),'admin can’t delete 3000’s message');
ok(del(104,104),'admin deletes their own');
ok(del(106,101),'mod deletes a member’s message (unchanged)');
ok(!del(106,104),'mod can’t delete an admin’s message (unchanged)');
ok(!del(106,107),'mod can’t delete another mod’s message (unchanged)');
ok(!del(106,3000),'mod can’t delete 3000’s message (they could before)');
ok(del(3000,104),'3000 deletes an admin’s message');ok(!del(103,104),'v1.24.0: the old owners list gives nothing');
ok(!del(101,102),'a member can’t delete someone else’s message (unchanged)');
{const s=seed();s.banned={104:true};ok(!makeSim(RULES,s).update('u104',{'messages/global/m101':null},T0).ok,'a banned admin can’t delete')}
console.log('rules.admindel: '+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
