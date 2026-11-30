/* tests/rules.test.js - firebase/rules.json (the v54 rules with the v1.6 edits + ich2/) checked with targaryen.
 *   NODE_PATH=/home/claude/rt/node_modules node tests/rules.test.js */
const targaryen=require('targaryen');const path=require('path'),fs=require('fs');
const RULES=JSON.parse(fs.readFileSync(path.join(__dirname,'..','firebase','rules.json'),'utf8')).rules;
let pass=0,fail=0;const ok=(c,n)=>{if(c){pass++;console.log('  ok   '+n)}else{fail++;console.log('  FAIL '+n)}};
const NOW=Date.now();
const base=()=>({
  counters:{userId:5},idToUid:{1:'uO',2:'uA',3:'uU',4:'uV',5:'uB'},uidToId:{uO:1,uA:2,uU:3,uV:4,uB:5},owners:{1:1},admin:{2:1},mods:{},
  users:{1:{username:'suki',createdAt:1},2:{username:'adm',createdAt:2},3:{username:'u3',createdAt:3},4:{username:'u4',createdAt:4},5:{username:'b5',createdAt:5}},
  usernames:{suki:1,adm:2,u3:3,u4:4,b5:5},banned:{5:true},ipBans:{h1:{at:1}},tosLog:{x:{a:1}},tosAccepted:{4:{v:1}},
  dmMembers:{dm_3_4:{3:true,4:true}},
  servers:{s1:{name:'Garage',ownerId:4,createdAt:1}},serverMembers:{s1:{4:{at:1,roles:{}},3:{at:1,roles:{}}}},serverChannels:{s1:{general:{name:'general',key:'cs1_general',type:'text',pos:0}}},
  serverRoles:{s1:{everyone:{name:'@everyone',pos:0,perms:{view:true,send:true}}}},channelServer:{cs1_general:'s1'},roomMembers:{cs1_general:{3:true,4:true}},
  ich2:{inventory:{3:{deco_halo:{at:1}}}}
});
const db=(d)=>targaryen.database({rules:RULES},d||base(),Date.now());
const U=(uid,patch,d)=>db(d).as(uid?{uid}:null).update('/',patch,Date.now()).allowed;
const Rd=(uid,p,d)=>db(d).as(uid?{uid}:null).read('/'+p,Date.now()).allowed;
const send=(uid,id,key,extra,d)=>{const at=Date.now()-400;return U(uid,Object.assign({['rate/'+id+'/'+at]:at,['lastSend/'+id]:{'.sv':'timestamp'},['messages/'+key+'/m'+Math.random().toString(36).slice(2,8)]:Object.assign({senderId:+id,at,text:'hi'},extra||{})}),d)};
console.log('# chatting without the old rules/TOS gate');
ok(send('uU','3','global'),'a user who never accepted the TOS can post in #general');
ok(!send('uB','5','global'),'a v54 site-banned user still can’t (until an owner cleans up)');
ok(send('uU','3','dm_3_4'),'DM member can post in the DM');
ok(!send('uA','2','dm_3_4'),'non-member can’t post in someone else’s DM');
ok(send('uU','3','cs1_general'),'server member can post in a server channel');
ok(!send('uU','3','announcements'),'only owners post announcements');
ok(send('uO','1','announcements'),'owner posts announcements');
console.log('# ICH chat ban (ich2/bans/ich) only covers the official server');
{const d=base();d.ich2.bans={ich:{3:{at:1,by:'2'}}};
ok(!send('uU','3','global',null,d),'ICH-banned user can’t post in #general');
ok(send('uU','3','dm_3_4',null,d),'but can still DM');
ok(send('uU','3','cs1_general',null,d),'and chat in other servers');}
ok(U('uA',{'ich2/bans/ich/3':{at:NOW,by:'2',reason:'spam'}}),'ICH admin can ban from chatting');
ok(!U('uU',{'ich2/bans/ich/4':{at:NOW,by:'3'}}),'a regular user can’t');
ok(!U('uA',{'ich2/bans/ich/1':{at:NOW,by:'2'}}),'nobody can ban an owner');
console.log('# GIFs');
ok(send('uU','3','global',{text:undefined,files:{0:{url:'https://media3.giphy.com/media/abc/giphy.gif',name:'cat',size:0,kind:'gif'}}}),'GIPHY GIF allowed as a message file');
ok(!send('uU','3','global',{files:{0:{url:'https://evil.example.com/x.gif',name:'x',size:0,kind:'gif'}}}),'random hosts still refused');
console.log('# profiles');
ok(U('uU',{'users/3/style/displayName':'Three','users/3/style/status':'idle'}),'edit own v54 profile');
ok(!U('uU',{'users/4/style/displayName':'Hacked'}),'not someone else’s');
ok(U('uU',{'ich2/users/3/deco':'ice'}),'free decoration');
ok(U('uU',{'ich2/users/3/deco':'halo'}),'owned decoration');
ok(!U('uU',{'ich2/users/3/deco':'crown'}),'not one you don’t own');
ok(U('uO',{'ich2/inventory/3/deco_crown':{at:NOW,by:'1'}}),'owner gives an item');
ok(!U('uU',{'ich2/inventory/3/deco_crown':{at:NOW}}),'users can’t give themselves items');
ok(U('uO',{'mvp/3':NOW}),'owner gives Nitro (v54 MVP)');
ok(!U('uU',{'mvp/3':NOW}),'users can’t');
ok(U('uU',{'ich2/private/3/dob':'2001-02-03'}),'save own date of birth');
ok(!Rd('uA','ich2/private/3'),'others can’t read it');
console.log('# deleting accounts = owners only');
ok(U('uO',{'users/3':{username:'Deleted User',deleted:true,createdAt:3}}),'owner deletes (suspends) an account');
ok(!U('uA',{'users/3':{username:'Deleted User',deleted:true,createdAt:3}}),'admin can’t');
console.log('# cleanup of retired nodes');
ok(U('uO',{banned:null,ipBans:null,tosLog:null,tosAccepted:null}),'owner wipes bans, IP bans and TOS logs');
ok(!U('uA',{banned:null}),'nobody else can');
ok(U('uU',{'blocked/3/4':true}),'block a regular user');ok(!U('uU',{'blocked/3/1':true}),'ICH owners can\u2019t be blocked');
console.log('# presence + friends still work like v54');
ok(U('uU',{'onlineUsers/3':true}),'mark yourself online');
ok(U('uU',{'friendRequests/4/3':{at:NOW},'sentRequests/3/4':true}),'send a friend request');
{const d=base();d.friendRequests={3:{4:{at:1}}};ok(U('uU',{'friends/3/4':true,'friends/4/3':true,'dmMembers/dm_3_4/3':true},d),'accept it');}
console.log('# Orbs: daily spin');
{const SV={'.sv':'timestamp'};
ok(U('uU',{'ich2/orbs/3':{n:17,spinAt:SV,last:'spin'}}),'first spin gives 10-25 Orbs');
ok(!U('uU',{'ich2/orbs/3':{n:40,spinAt:SV,last:'spin'}}),'more than 25 is refused');
ok(!U('uU',{'ich2/orbs/3':{n:5,spinAt:SV,last:'spin'}}),'less than 10 is refused');
ok(!U('uU',{'ich2/orbs/4':{n:20,spinAt:SV,last:'spin'}}),'can’t spin for someone else');
{const d=base();d.ich2.orbs={3:{n:100,spinAt:NOW-3600000,last:'spin'}};
 ok(!U('uU',{'ich2/orbs/3':{n:120,spinAt:SV,last:'spin'}},d),'second spin within 24 h refused');
 ok(!U('uU',{'ich2/orbs/3':{n:120,spinAt:NOW-3600000,last:'deco_x'}},d),'can’t just raise your balance');}
{const d=base();d.ich2.orbs={3:{n:100,spinAt:NOW-86400000-5000,last:'spin'}};
 ok(U('uU',{'ich2/orbs/3':{n:125,spinAt:SV,last:'spin'}},d),'spin again after 24 h');}
ok(!U('uU',{'ich2/orbs/3':{n:20,spinAt:NOW,last:'spin'}}),'spin must use the server clock');
ok(U('uO',{'ich2/orbs/3/n':5000}),'owner gives Orbs');
ok(!Rd('uA','ich2/orbs/3'),'others can’t read your balance');}
console.log('# Orbs: buying');
{const d=()=>{const x=base();x.ich2.orbs={3:{n:5000,spinAt:NOW-1000,last:'spin'}};return x};const T=NOW-1000;
ok(U('uU',{'ich2/orbs/3':{n:3800,spinAt:T,last:'deco_crown'},'ich2/inventory/3/deco_crown':{at:NOW}},d()),'buy a decoration for 1200 Orbs');
ok(!U('uU',{'ich2/orbs/3':{n:4100,spinAt:T,last:'deco_crown'},'ich2/inventory/3/deco_crown':{at:NOW}},d()),'decoration for 900 refused');
ok(!U('uU',{'ich2/orbs/3':{n:3800,spinAt:T,last:'deco_crown'},'ich2/inventory/3/deco_crown':{at:NOW},'ich2/inventory/3/deco_skulls':{at:NOW}},d()),'two items for the price of one refused');
ok(U('uU',{'ich2/orbs/3':{n:4300,spinAt:T,last:'np_void'},'ich2/inventory/3/np_void':{at:NOW}},d()),'nameplate for 700');
ok(U('uU',{'ich2/orbs/3':{n:1800,spinAt:T,last:'bundle_midnight'},'ich2/inventory/3/bundle_midnight':{at:NOW},'ich2/inventory/3/deco_glitch':{at:NOW},'ich2/inventory/3/deco_ears':{at:NOW},'ich2/inventory/3/fx_rain':{at:NOW},'ich2/inventory/3/np_ember':{at:NOW}},d()),'bundle for 3200');
ok(!U('uU',{'ich2/orbs/3':{n:1800,spinAt:T,last:'bundle_midnight'},'ich2/inventory/3/bundle_midnight':{at:NOW},'ich2/inventory/3/deco_crown':{at:NOW}},d()),'bundle can’t smuggle other items');
{const x=base();x.ich2.orbs={3:{n:500,spinAt:T,last:'spin'}};ok(!U('uU',{'ich2/orbs/3':{n:-700,spinAt:T,last:'deco_crown'},'ich2/inventory/3/deco_crown':{at:NOW}},x),'not enough Orbs');}
console.log('# Orbs: 3 days of Nitro for 1000');
const D3=3*86400000;
ok(U('uU',{'ich2/orbs/3':{n:4000,spinAt:T,last:'nitro3'},'ich2/nitroTrial/3':NOW+D3},d()),'buy 3 days of Nitro');
ok(!U('uU',{'ich2/orbs/3':{n:4500,spinAt:T,last:'nitro3'},'ich2/nitroTrial/3':NOW+D3},d()),'for 500 refused');
ok(!U('uU',{'ich2/orbs/3':{n:4000,spinAt:T,last:'nitro3'},'ich2/nitroTrial/3':NOW+30*86400000},d()),'30 days refused');
{const x=d();x.ich2.nitroTrial={3:NOW+86400000};ok(!U('uU',{'ich2/orbs/3':{n:4000,spinAt:T,last:'nitro3'},'ich2/nitroTrial/3':NOW+D3},x),'not while a trial is running');}
{const x=d();x.ich2.nitroTrial={3:NOW+86400000};ok(U('uU',{'ich2/users/3/themeColors':['#000','#fff']},x),'a trial unlocks Nitro profile themes');}
ok(!U('uU',{'ich2/users/3/themeColors':['#000','#fff']},d()),'without Nitro you can’t');}
console.log('# glitched channels');
{const x=base();x.serverChannels.ich={g2:{name:'general-2',key:'cich_g2',type:'text',pos:9}};x.channelServer.cich_g2='ich';
 ok(U('uO',{'serverChannels/ich/g2':null,'channelServer/cich_g2':null},x),'owner force-removes general-2');}
console.log('# v1.9 moderation: timeouts, ICH bans, suspensions, staff');
{const mk=()=>{const d=base();d.mods={4:1};return d};const D7=7*86400000;
ok(U('uV',{'muted/3':NOW+D7},mk()),'mod times out for 7 days');
ok(U('uV',{'muted/3':NOW+2*3600000},mk()),'mod picks any length (2 h)');
ok(!U('uV',{'muted/3':NOW+8*86400000},mk()),'mod can’t go past 7 days');
ok(!U('uV',{'muted/2':NOW+3600000},mk()),'mod can’t time out an admin');
ok(!U('uV',{'ich2/bans/ich/3':{at:NOW,by:'4'}},mk()),'mods can’t ban from ICH (admins+)');
ok(U('uO',{'muted/3':NOW+30*86400000},mk()),'owner any length');
ok(!U('uA',{'banned/3':true}),'admins can’t suspend accounts any more');
ok(U('uO',{'banned/3':true,'ich2/suspensions/3':{at:NOW,by:'1',reason:'spam',until:NOW+86400000}}),'owner suspends with a reason and end time');
{const d=base();d.banned={3:true};d.ich2.suspensions={3:{at:NOW-9e6,by:'1',until:NOW-1000}};
 ok(U('uU',{'banned/3':null,'ich2/suspensions/3':null},d),'a finished suspension is lifted by its owner');
 d.ich2.suspensions[3].until=NOW+9e6;ok(!U('uU',{'banned/3':null,'ich2/suspensions/3':null},d),'a running one can’t be');
 d.ich2.suspensions[3].until=0;ok(!U('uU',{'banned/3':null,'ich2/suspensions/3':null},d),'nor a permanent one');
 ok(Rd('uU','ich2/suspensions/3',d)&&!Rd('uV','ich2/suspensions/3',d),'you can see why you were suspended; others can’t');
 ok(!U('uU',{'ich2/users/3/bio':'x'},d),'a suspended account can’t edit its profile');}
ok(!U('uO',{'banned/1':true}),'owners can’t be suspended');
ok(U('uO',{'mods/3':1}),'owner makes someone a mod');ok(U('uO',{'admin/3':1}),'owner makes someone an admin');ok(U('uO',{'admin/2':null}),'and removes it');
ok(!U('uA',{'mods/3':1}),'admins can’t hand out staff roles');}
console.log('# v1.9.2 site owner (account 3000)');
{const d=()=>{const x=base();x.idToUid[3000]='uS';x.uidToId.uS=3000;x.users[3000]={username:'Suki',createdAt:NOW-9e9};return x};
ok(U('uS',{'mvp/3':NOW},d()),'3000 gives Nitro (mvp) without being in owners/');
ok(U('uS',{'vip/3':{perm:true}},d()),'and Nitro Basic (vip)');
ok(U('uS',{'ich2/inventory/3/deco_crown':{at:NOW}},d()),'gives decorations');
ok(U('uS',{'ich2/orbs/3/n':99999},d()),'gives Orbs');
ok(U('uS',{'owners/4':1},d()),'adds an owner');ok(!U('uO',{'owners/4':1},d()),'other owners can’t add owners');
ok(U('uS',{'owners/1':null},d()),'removes an owner');
ok(U('uS',{'someNewNode/x':1},d())&&Rd('uS','ich2/private/3',d()),'full read/write on everything');
ok(!U('uO',{'banned/3000':true},d()),'nobody can suspend 3000');ok(!U('uA',{'ich2/bans/ich/3000':{at:NOW,by:'2'}},d()),'or ban 3000 from ICH chat');
ok(!U('uU',{'blocked/3/3000':true},d()),'or block 3000');
ok(U('uS',{'ich2/users/3000/deco':'deco_crown','ich2/users/3000/effect':'fx_rain','ich2/users/3000/nameplate':'np_void'},d()),'3000 equips any decoration / effect / nameplate without buying it');
const JPG='data:image/jpeg;base64,'+'A'.repeat(100000);
ok(U('uS',{'avatars/3000/b':JPG},d()),'3000 saves a banner with no mvp/ entry');
ok(!U('uU',{'avatars/3/b':JPG},d()),'a normal account without Nitro still can’t');
ok(U('uS',{'ich2/users/3000/themeColors':['#000','#fff'],'ich2/users/3000/nameFont':'pixel','ich2/users/3000/nameEffect':'neon','ich2/users/3000/nameColors':{0:'#ff0000'}},d()),'3000 has every Nitro profile perk');
ok(U('uS',{'users/3000/style/description':'x'.repeat(290)},d()),'and the longer Nitro bio');
{const x=d();x.owners={1:true};ok(U('uO',{'mvp/3':NOW},x),'owners stored as true (old site style) work too');}}
console.log('# v1.9.3 profile saves');
{const d=()=>{const x=base();x.idToUid[3000]='uS';x.uidToId.uS=3000;x.users[3000]={username:'Suki',createdAt:NOW-9e9,style:{displayName:'Jace'}};return x};
const save={'users/3000/style/displayName':'Jace is Daddy','users/3000/style/description':'From being in com to making popular sites ig','users/3000/style/customStatus':'Grinding','ich2/users/3000/nameFont':'pixel','ich2/users/3000/nameEffect':'gradient','ich2/users/3000/nameColors':['#ff0000','#00ff00'],'ich2/users/3000/statusEmoji':'🔥','ich2/users/3000/deco':'none','ich2/users/3000/themeColors':null,'ich2/users/3000/bannerColor':'#44cc44'};
ok(U('uS',save,d()),'account 3000 saves name style + profile in one go');
const x=d();x.mvp={3:NOW};ok(U('uU',{'ich2/users/3/nameFont':'pixel','ich2/users/3/nameEffect':'neon','ich2/users/3/nameColors':['#ffffff','#5865f2']},x),'a Nitro member saves name styles');}
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
