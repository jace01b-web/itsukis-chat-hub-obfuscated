/* Builds tests/fixtures/legacy-export.sample.json using the REAL legacy path shapes (from firebase-rules.json),
 * plus decoy secrets that the importer must never copy. Run: node tests/fixtures/make-legacy-fixture.js */
const fs=require('fs'),path=require('path');
const T=1730000000000,H=36e5;
const db={
 users:{
  1001:{username:'suki',createdAt:T-9e10,provider:'password',style:{displayName:'SUKI',pronouns:'He/Him',description:'Web and game dev',avatar:'https://cdn.example.invalid/a1.png',banner:'#c40000',accent:'#c40000',status:'dnd',customStatus:'shipping',deco:'neon-ring'}},
  1002:{username:'dexx',createdAt:T-8e10,provider:'password',style:{displayName:'Dexx',description:'clips',status:'online'}},
  1003:{username:'nigaro',createdAt:T-7e10,provider:'password',style:{displayName:'SAINT NIGARO',status:'offline'}},
  1004:{username:'Deleted User',createdAt:T-6e10,deleted:true,style:{}},
  1005:{username:'prryer',createdAt:T-5e10,provider:'password',style:{displayName:'PRRYER'}}},
 userPrivate:{1001:{email:'secret@example.invalid'}},
 sessions:{abc:{uid:'1001',token:'TOPSECRETTOKEN'}},
 ipBans:{'1_2_3_4':true},ipSeen:{'9_9_9_9':{uid:'1005'}},
 owners:{1001:true},vip:{1001:{perm:true}},mvp:{1002:true},
 friends:{1001:{1002:T,1003:T},1002:{1001:T},1003:{1001:T}},
 friendRequests:{1001:{1005:{at:T-H,msg:'hi!'}}},
 dmRequests:{1001:{1005:{at:T,msg:'should not import'}}},
 blocked:{1001:{1004:true}},notes:{1001:{1002:'owes me a clip'}},
 dmMembers:{dm_1001_1002:{1001:true,1002:true}},
 messages:{
  dm_1001_1002:{m1:{senderId:'1002',at:T-3*H,text:'bet'},m2:{senderId:'1001',at:T-2*H,text:'PC version',images:['https://cdn.example.invalid/pic.png'],replyTo:{id:'m1',senderId:'1002',preview:'bet'}},m3:{senderId:'1002',at:T-H,text:'lmaooo',editedAt:T-H+5,files:[{name:'AppModder.exe',size:68}]}},
  c_general:{n1:{senderId:'1001',at:T-5*H,text:'welcome'},n2:{senderId:'1002',at:T-4*H,text:'hey @suki'}},
  roomXYZ:{r1:{senderId:'1001',at:T,text:'old room message'}}},
 servers:{s1:{name:"Itsuki's Chat Hub",ownerId:'1001',createdAt:T-8e10,desc:'home',icon:'https://cdn.example.invalid/s.png'}},
 serverCats:{s1:{cat1:{name:'Text Channels',pos:0}}},
 serverChannels:{s1:{c_general:{name:'general',cat:'cat1',type:'text',pos:0,topic:'chat'},c_voice:{name:'Lounge',cat:'cat1',type:'voice',pos:1}}},
 serverRoles:{s1:{rAdmin:{name:'Admin',color:'#f23f43',pos:3,hoist:true,perms:{admin:true,kick:true,ban:true}},rMod:{name:'Moderator',color:'#5865f2',pos:2,perms:{kick:true,ban:true,timeout:true,manageMsg:true,voiceJoin:true,send:true}},rTitle:{name:'Administrator',color:'#faa61a',pos:1,perms:{}}}},
 serverMembers:{s1:{1001:{at:T-8e10,roles:{},p:{admin:true}},1002:{at:T-7e10,roles:{rMod:true}},1003:{at:T-6e10,roles:{rTitle:true},nick:'nig'},1005:{at:T-5e10}}},
 serverBans:{s1:{1005:{at:T-2*H,by:'1001',reason:'spam'}}},serverMutes:{s1:{1003:true}},
 invites:{s1:{abc12345:{by:'1001',at:T,uses:3,max:0}}},serverDiscovery:{s1:true},
 tosLog:{1:{x:1}},rooms:{roomXYZ:{name:'old'}}
};
fs.writeFileSync(path.join(__dirname,'legacy-export.sample.json'),JSON.stringify(db,null,1));console.log('fixture written');
