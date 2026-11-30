/* js/db/seed.js - first-run demo data. Runs ONCE (meta.seeded). All names/people are fictional. */
(function(){
'use strict';
const ICH=window.ICH,D=()=>ICH.IDB;
const MIN=6e4,HR=36e5,DAY=864e5,T=Date.now();
const ago=(m)=>T-m*MIN;
const av=(c1,c2,glyph)=>({c1,c2,glyph});
function users(){
 const U=(id,username,display,o)=>Object.assign({id,username,display,pronouns:'',bio:'',avatar:av('#5865f2','#eb459e'),banner:{color:'#5865f2'},deco:'none',frame:'none',effect:'none',nameplate:'none',nameStyle:'default',status:'offline',customStatus:'',activity:null,badges:[],connections:[],widgets:[],memberSince:T-200*DAY,theme:'ember'},o);
 return [
 U('u_me','aniitsuki','ITSUKI',{pronouns:'He/Him',bio:'Web and game dev',avatar:av('#0f172a','#14b8a6','moon'),banner:{color:'#b3122a'},themeColors:['#1b0505','#c40000'],deco:'neon-ring',effect:'moon',nameplate:'aurora',nameStyle:'neon',status:'dnd',customStatus:'shipping the rebuild',activity:{type:'playing',name:'Riftrunner',detail:'In A Squad (1 of 4)',since:T-12*MIN},badges:['owner','dev','early'],memberSince:Date.parse('2017-09-15'),connections:[{type:'github',name:'itsuki-dev'}],
   widgets:[{id:'w1',type:'games',title:'Games I Like',games:['Blockcraft','Granny\u2019s Attic','Riftrunner']},{id:'w2',type:'favorite',title:'Favorite Game',game:'Riftrunner',blurb:'Let everyone know why this is your favorite',tags:['Intermediate','Love it']}]}),
 U('u_alt','itsuki.alt','Itsuki (alt)',{bio:'Test account for permissions.',avatar:av('#374151','#9ca3af','ghost'),status:'online',memberSince:T-30*DAY}),
 U('u_marlowe','marlowe','Marlowe',{tag:{text:'PXL',color:'#22d3ee',server:'Pixel Garage'},pronouns:'she/her',bio:'Pixel artist. Commissions open.',avatar:av('#9d174d','#fb7185','paw'),banner:{grad:['#2a0a3a','#d63384'],angle:150},deco:'sakura',nameplate:'sakura',effect:'petals',status:'online',activity:{type:'playing',name:'Starfall Outpost',detail:'Sector 7, Day 31',since:T-47*MIN},badges:['early','nitro'],memberSince:T-420*DAY,connections:[{type:'site',name:'marlowe.art'}]}),
 U('u_juniper','juniper','Juniper',{bio:'Night owl. Tea first, talk later.',avatar:av('#312e81','#818cf8','moon'),banner:{color:'#4338ca'},deco:'butterfly',nameplate:'galaxy',effect:'fireflies',status:'idle',customStatus:'brb, tea',badges:['boost'],memberSince:T-300*DAY}),
 U('u_okon','okonkwo','Okonkwo',{pronouns:'he/him',bio:'Moderator. Please read the rules.',avatar:av('#7f1d1d','#f97316','skull'),banner:{grad:['#1b0505','#7f1d1d']},deco:'flame',nameStyle:'gold',nameplate:'ember',effect:'embers',status:'dnd',customStatus:'do not disturb: exams',badges:['mod'],memberSince:T-390*DAY}),
 U('u_paws','pixelpaws','pixelpaws',{nameplate:'gold',effect:'sparkle',bio:'meow',avatar:av('#0c4a6e','#38bdf8','paw'),deco:'ears',status:'online',activity:{type:'listening',name:'lo-fi beats to refactor to',detail:'Chillhop Radio',since:T-20*MIN},memberSince:T-150*DAY}),
 U('u_velvet','velvet','Velvet',{bio:'',avatar:av('#581c87','#e879f9','star'),status:'offline',memberSince:T-80*DAY}),
 U('u_dexter','dexter','Dexter',{bio:'Clips and chaos.',avatar:av('#14532d','#84cc16','bot'),banner:{color:'#1f6f43'},deco:'glitch',nameplate:'circuit',effect:'rain',status:'online',activity:{type:'playing',name:'Riftrunner',detail:'Clipping with Medal',since:T-2*MIN},badges:['bug'],memberSince:T-120*DAY}),
 U('u_nigel','saintnigel','SAINT NIGEL',{bio:'Producer. I make music.',avatar:av('#7f1d1d','#fecaca','skull'),banner:{grad:['#7c2d12','#1c0f05']},deco:'ice',nameStyle:'ice',nameplate:'void',effect:'shooting',status:'dnd',badges:['early'],memberSince:T-500*DAY,connections:[{type:'video',name:'nigel_beats'}]}),
 U('u_grey','grey','\u2756 Grey \u2756',{deco:'crown',tag:{text:'LGB',color:'#eb459e',server:'Night Owls'},bio:'',avatar:av('#6b7280','#e5e7eb','ghost'),status:'offline',memberSince:T-260*DAY}),
 U('u_rose','rose','Rose',{deco:'hearts',avatar:av('#be123c','#fda4af','star'),status:'dnd',memberSince:T-310*DAY}),
 U('u_vlad','notvlad','NotVlad',{deco:'foxhood',avatar:av('#c2410c','#fdba74','bolt'),status:'offline',memberSince:T-90*DAY}),
 U('u_kek','kekz','kekz',{deco:'skulls',nameplate:'tide',effect:'bubbles',tag:{text:'KEKZ',color:'#00b0f4',server:'Glass Harbor'},avatar:av('#1e3a8a','#60a5fa','bolt'),status:'online',activity:{type:'playing',name:'Starfall Outpost',detail:'Co-op',since:T-80*MIN},memberSince:T-200*DAY}),
 U('u_nerv','nervous','nervousrockstar',{bio:'Guitar, gear, and late night jams.',banner:{grad:['#0f172a','#475569']},badges:['bug','early'],pronouns:'they/them',avatar:av('#374151','#d1d5db','ghost'),status:'online',memberSince:T-60*DAY}),
 U('u_wander','wanderer','wanderer',{bio:'just passing through',avatar:av('#44403c','#a8a29e','leaf'),status:'online',memberSince:T-10*DAY}),
 U('u_gracie','gracie','Gracie',{avatar:av('#a16207','#fde047','paw'),status:'offline',memberSince:T-40*DAY}),
 U('u_prayer','prryer','PRRYER',{avatar:av('#1f2937','#6b7280','skull'),status:'offline',memberSince:T-22*DAY}),
 U('u_pump','pumpkinlord','UltimatePumpkinLord',{avatar:av('#9a3412','#fb923c','star'),status:'offline',memberSince:T-70*DAY}),
 U('u_loud','loudmouth','LOUDMOUTH',{bio:'caps lock is cruise control',avatar:av('#78350f','#f59e0b','bolt'),banner:{color:'#f59e0b'},badges:['early'],status:'online',memberSince:T-45*DAY}),
 U('u_stalk','ibeenhere','ibeenhere',{avatar:av('#9d174d','#f9a8d4','ghost'),status:'idle',memberSince:Date.parse('2026-11-03')}),
 ];
}
const DM_SCRIPT={
 u_dexter:[[800,'u_dexter','ok so i finally got the overlay working'],[795,'u_me','nice, does it survive alt-tab?'],[790,'u_dexter','yeah, forced topmost. still WIP'],[500,'u_me',{t:'build_v2.zip',file:['build_v2.zip','68.43 MB']}],[498,'u_me','PC version',{img:{hue:340,w:520,h:300,name:'desk_setup.png'}}],[420,'u_dexter','Bet \uD83D\uDE02\uD83D\uDE02'],[300,'u_me','im gna make a version that stays until they shut off the pc'],[270,'u_dexter','lmaoooo']],
 u_marlowe:[[3000,'u_marlowe','commission sheet is up! check #showcase'],[2990,'u_me','looks gorgeous, the shading on the second one is chef\u2019s kiss'],[2980,'u_marlowe','thank you!! going to do a sakura set next'],[90,'u_marlowe','also are you coming to the dev call tonight?'],[85,'u_me','yeah, 9pm. bringing the rebuild demo'],[80,'u_marlowe','can\u2019t wait to see it \u2728']],
 u_nigel:[[2900,'u_nigel','sent you the stems'],[2895,'u_me','got em. mixing tonight'],[2880,'u_nigel','take your time']],
 u_stalk:[[1500,'u_stalk','ouu nice'],[1498,'u_stalk','wsp?'],[1490,'u_me','WDYM what happened'],[1480,'u_stalk','everything'],[1470,'u_me','I have no clue what back door means I\u2019m slow',null,'reply']],
 u_paws:[[200,'u_paws','mrrp'],[199,'u_paws','do you have the playlist link'],[190,'u_me','sending now: https://example.com/playlist']],
};
function seed(){
 const D_=D(); const me='u_me';
 users().forEach(u=>D_.put('users',u));
 ['u_me','u_alt'].forEach(a=>D_.put('accounts',{id:a}));
 D_.put('owners',{id:'u_me',since:T-500*DAY});
 D_.meta.set('me',me);
 const fr=['u_marlowe','u_juniper','u_okon','u_paws','u_velvet','u_dexter','u_nigel','u_grey','u_rose','u_vlad','u_kek','u_stalk'];
 fr.forEach((f,i)=>D_.put('friends',{id:ICH.Store.friendId(me,f),a:[me,f].sort()[0],b:[me,f].sort()[1],since:T-(20+i*9)*DAY}));
 ICH.Store.friendIds; D_.put('friends',{id:ICH.Store.friendId('u_alt','u_marlowe'),a:'u_alt',b:'u_marlowe',since:T-5*DAY});
 D_.put('friendRequests',{id:'u_gracie>u_me',from:'u_gracie',to:me,at:ago(240),msg:'hi! saw your profile in Pixel Garage'});
 D_.put('friendRequests',{id:'u_wander>u_me',from:'u_wander',to:me,at:ago(60),msg:''});
 D_.put('friendRequests',{id:'u_me>u_prayer',from:me,to:'u_prayer',at:ago(2000),msg:''});
 D_.put('friendRequests',{id:'u_me>u_pump',from:me,to:'u_pump',at:ago(5000),msg:''});
 /* DMs */
 let n=0;
 Object.entries(DM_SCRIPT).forEach(([other,lines],idx)=>{
   const id=ICH.Store.dmKey(me,other);let last=0;
   lines.forEach(l=>{const m={id:'m_seed'+(n++),chId:id,authorId:l[1],at:ago(l[0]),text:typeof l[2]==='string'?l[2]:'',attach:[],reactions:{}};
     if(l[2]&&l[2].file)m.attach=[{type:'file',name:l[2].file[0],size:l[2].file[1]}];
     if(l[3]&&l[3].img)m.attach=[Object.assign({type:'image'},l[3].img)];
     if(l[4]==='reply')m.replyTo='m_seed'+(n-2);
     D_.put('messages',m);last=Math.max(last,m.at)});
   D_.put('dms',{id,type:'dm',members:[me,other].sort(),lastAt:last,hidden:{},created:last});
 });
 D_.put('messages',Object.assign(D_.get('messages','m_seed'+0),{reactions:{'\uD83D\uDD25':['u_me']}}));
 const gid='gdm_seed';D_.put('dms',{id:gid,type:'group',name:'Riftrunner squad',members:[me,'u_dexter','u_kek'],lastAt:ago(15),hidden:{},created:ago(900)});
 [[900,'u_kek','squad up at 8?'],[880,'u_dexter','in'],[15,'u_kek','anyone seen the new patch notes']].forEach((l,i)=>D_.put('messages',{id:'m_g'+i,chId:gid,authorId:l[1],at:ago(l[0]),text:l[2],attach:[],reactions:{}}));
 D_.put('settings',{id:me+':pinnedDms',value:[ICH.Store.dmKey(me,'u_dexter'),ICH.Store.dmKey(me,'u_nigel')]});
 D_.put('settings',{id:me+':reads',value:{[ICH.Store.dmKey(me,'u_dexter')]:ago(250),[ICH.Store.dmKey(me,'u_nigel')]:T}});
 /* servers */
 const S=(id,name,owner,c1,c2,text,o)=>D_.put('servers',Object.assign({id,name,ownerId:owner,createdAt:T-300*DAY,desc:'',icon:{c1,c2,text},community:false},o));
 S('s_ich','Itsuki\u2019s Chat Hub',me,'#7f1d1d','#ef4444','ICH',{desc:'The home server. Be kind, ship things.',community:true,createdAt:T-700*DAY,boosts:9});
 S('s_garage','Pixel Garage','u_marlowe','#0f766e','#22d3ee','PG',{desc:'Pixel art, game dev and snacks.',community:true,boosts:2});
 S('s_owls','Night Owls','u_juniper','#312e81','#a78bfa','NO',{desc:'For people awake at 3am.'});
 S('s_harbor','Glass Harbor','u_okon','#0c4a6e','#7dd3fc','GH',{desc:'Cozy co-op and cozy people.',community:true});
 S('s_velvet','Velvet Lounge','u_velvet','#581c87','#e879f9','VL',{desc:'Music and late night talk.',community:true});
 const roles=(sid,list)=>{D_.put('roles',{id:ICH.Store.everyoneId(sid),serverId:sid,name:'@everyone',color:'',pos:0,hoist:false,desc:'Default permissions for every member.',perms:ICH.Store.defaultPerms()});
   list.forEach((r,i)=>D_.put('roles',Object.assign({id:'r_'+sid+'_'+r.k,serverId:sid,hoist:true,desc:'',perms:{}},r)))};
 const modPerms={viewChannels:1,kick:1,ban:1,timeout:1,manageMessages:1,manageNicknames:1,muteMembers:1,viewAuditLog:1};
 roles('s_ich',[{k:'admin',name:'Admin',color:'#f23f43',pos:40,perms:Object.assign({administrator:true},modPerms)},{k:'mod',name:'Moderator',color:'#5865f2',pos:30,perms:modPerms,desc:'Keeps the peace.'},{k:'boost',name:'Booster',color:'#f47fff',pos:20,perms:{}},{k:'title',name:'Administrator (title only)',color:'#faa61a',pos:10,perms:{},desc:'A name is not a permission. This role grants nothing.'}]);
 roles('s_garage',[{k:'admin',name:'Staff',color:'#23a55a',pos:30,perms:{administrator:true}}]);
 roles('s_owls',[]);roles('s_harbor',[{k:'mod',name:'Moderator',color:'#00b0f4',pos:30,perms:modPerms}]);roles('s_velvet',[]);
 const mem=(sid,u,rs)=>D_.put('members',{id:sid+':'+u,serverId:sid,userId:u,roles:(rs||[]).map(k=>'r_'+sid+'_'+k),nick:'',joinedAt:T-(50+Math.random()*200)*DAY});
 [['u_me',[]],['u_marlowe',['admin']],['u_okon',['mod']],['u_paws',['boost']],['u_juniper',[]],['u_dexter',[]],['u_velvet',[]],['u_kek',[]],['u_alt',['title']],['u_loud',[]],['u_nerv',[]]].forEach(([u,r])=>mem('s_ich',u,r));
 mem('s_ich','u_me');D_.put('members',{id:'s_ich:u_me',serverId:'s_ich',userId:'u_me',roles:[],nick:'',joinedAt:T-700*DAY});
 [['u_me',[]],['u_marlowe',['admin']],['u_paws',[]],['u_dexter',[]],['u_kek',[]]].forEach(([u,r])=>mem('s_garage',u,r));
 [['u_me',[]],['u_juniper',[]],['u_rose',[]],['u_nigel',[]]].forEach(([u,r])=>mem('s_owls',u,r));
 [['u_okon',['mod']],['u_marlowe',[]],['u_juniper',[]]].forEach(([u,r])=>mem('s_harbor',u,r));
 [['u_velvet',[]],['u_juniper',[]]].forEach(([u,r])=>mem('s_velvet',u,r));
 const slug=n=>n.replace(/\W+/g,'_').toLowerCase();
 const ch=(sid,list)=>{let p=0;list.forEach(([name,type,parent,topic])=>D_.put('channels',{id:'c_'+sid+'_'+slug(name),serverId:sid,name,type,pos:p++,parent:parent?'c_'+sid+'_'+slug(parent):null,topic:topic||''}))};
 ch('s_ich',[['Information','category'],['welcome','announce','Information','Start here.'],['rules','text','Information','Be excellent to each other.'],['Text Channels','category'],['general','text','Text Channels','General chat for everyone.'],['dev-talk','text','Text Channels','Code, bugs, builds.'],['showcase','text','Text Channels','Show off your work.'],['Voice Channels','category'],['Lounge','voice','Voice Channels'],['Pair Programming','voice','Voice Channels']]);
 ch('s_garage',[['Text','category'],['general','text','Text'],['art-share','text','Text'],['Voice','category'],['Studio','voice','Voice']]);
 ch('s_owls',[['Text','category'],['general','text','Text'],['Voice','category'],['3am Club','voice','Voice']]);
 ch('s_harbor',[['Text','category'],['general','text','Text']]);ch('s_velvet',[['Text','category'],['general','text','Text']]);
 const msgs=(cid,list)=>list.forEach((l,i)=>D_.put('messages',{id:'m_'+cid+i,chId:cid,authorId:l[0],at:ago(l[1]),text:l[2],attach:[],reactions:l[3]||{}}));
 msgs('c_s_ich_welcome',[['u_me',9000,'Welcome to **Itsuki\u2019s Chat Hub**. Grab a role in #rules and say hi in #general.',{'\u2764\uFE0F':['u_marlowe','u_paws'],'\uD83D\uDD25':['u_dexter']}]]);
 msgs('c_s_ich_rules',[['u_okon',8800,'1. Be kind.\n2. No spam.\n3. Server bans and mutes here only apply **here**. They never touch your account.']]);
 msgs('c_s_ich_general',[['u_marlowe',300,'morning everyone \u2615'],['u_paws',296,'mrrp'],['u_dexter',250,'anyone else hear that the new build has persistent storage now?'],['u_me',244,'it does. IndexedDB, survives restarts, export/import too'],['u_juniper',240,'that\u2019s actually huge',{'\uD83D\uDC4D':['u_me','u_marlowe']}],['u_loud',200,'FIRST'],['u_loud',199,'WHO WANTS TO SEE MY 400 SCREENSHOTS'],['u_loud',198,'ANYONE???'],['u_okon',120,'reminder: dev call at 9pm. @aniitsuki bring the demo'],['u_kek',45,'pog']]);
 msgs('c_s_ich_dev_talk',[['u_dexter',700,'```js\nconst db = await openDB("ich");\n```\nlooks fine to me?'],['u_me',690,'yep, bump the version number when you add a store though']]);
 msgs('c_s_garage_general',[['u_marlowe',500,'new sprite sheet is up in #art-share'],['u_kek',480,'those walk cycles \uD83D\uDE0D']]);
 msgs('c_s_owls_general',[['u_juniper',60,'anyone awake?'],['u_rose',55,'always']]);
 D_.put('bans',{id:'s_velvet:u_me',serverId:'s_velvet',userId:'u_me',by:'u_velvet',reason:'Spam in #general',at:ago(4000),until:null,evasionHash:'h_demo'});
 D_.put('bans',{id:'s_ich:u_wander',serverId:'s_ich',userId:'u_wander',by:'u_okon',reason:'Advertising',at:ago(7000),until:null,evasionHash:'h_demo2'});
 D_.put('mutes',{id:'s_ich:u_velvet',serverId:'s_ich',userId:'u_velvet',by:'u_okon',reason:'Arguing in #general',at:ago(30),until:T+2*HR});
 [['mute','u_velvet','Arguing in #general','u_okon',30],['ban','u_wander','Advertising','u_okon',7000],['join','u_kek','Joined via invite k3d9aa','u_kek',9000]].forEach(([type,t,d,a,m],i)=>D_.put('modLog',{id:'l_s'+i,serverId:'s_ich',type,actor:a,target:t,detail:d,at:ago(m)}));
 D_.put('invites',{id:'ichdemo1',serverId:'s_ich',code:'ichdemo1',by:me,at:ago(9000),exp:null,max:0,uses:12});
 D_.put('invites',{id:'oldcode1',serverId:'s_garage',code:'oldcode1',by:'u_marlowe',at:ago(90000),exp:T-DAY,max:0,uses:3});
 D_.put('invites',{id:'full0001',serverId:'s_owls',code:'full0001',by:'u_juniper',at:ago(900),exp:null,max:5,uses:5});
 D_.put('invites',{id:'velvet01',serverId:'s_velvet',code:'velvet01',by:'u_velvet',at:ago(900),exp:null,max:0,uses:40});
 D_.put('wallet',{id:me,orbs:3550,history:[{at:ago(300),n:240,why:'Quest: Chatterbox'}]});D_.put('wallet',{id:'u_alt',orbs:500,history:[]});
 ['deco_neon-ring','np_aurora','ns_neon','fx_moon','th_ember'].forEach(i=>D_.put('inventory',{id:me+':'+i,userId:me,itemId:i,at:ago(9999),type:i.split('_')[0]}));
 [['friend','Marlowe sent you a message.'],['quest','New quest available: Neon Harbor 2099.'],['system','Welcome to the rebuild. Everything you do here is saved in this browser.']].forEach(([k,t],i)=>D_.put('notifications',{id:'n_s'+i,userId:me,kind:k,text:t,at:ago(30+i*40),read:false}));
 ['c_s_ich_lounge',99,'c_s_ich_pair_programming',4].reduce((a,v,i,l)=>{if(i%2===0){const c=D_.get('channels',v);if(c)D_.put('channels',Object.assign({},c,{limit:l[i+1]}))}return a},0);
 D_.put('events',{id:'ev_seed1',serverId:'s_ich',name:'Rebuild demo night',at:T+2*DAY+3*HR,desc:'Itsuki walks through the v1.2 rebuild. Bring questions.',channelId:'c_s_ich_lounge',location:'',by:me,created:T-DAY,interested:[me,'u_marlowe','u_paws']});
 D_.put('settings',{id:me+':favs',value:[{kind:'dm',id:ICH.Store.dmKey(me,'u_marlowe'),at:T-DAY},{kind:'channel',id:'c_s_ich_dev_talk',at:T-DAY}]});
 D_.put('entitlements',{id:'u_marlowe',tier:'nitro',legacy:'mvp',since:T-90*DAY,source:'seed'});D_.put('entitlements',{id:'u_okon',tier:'nitro',legacy:'mvp',since:T-200*DAY,source:'seed'});D_.put('entitlements',{id:'u_nigel',tier:'nitro',legacy:'mvp',since:T-300*DAY,source:'seed'});D_.put('entitlements',{id:'u_juniper',tier:'basic',legacy:'vip',since:T-30*DAY,source:'seed'});
 /* v1.2 social demo: I blocked LOUDMOUTH (collapsed rows + blocked composer), nervousrockstar blocked ME (stripped profile, failed sends), I ignore ibeenhere */
 D_.put('blocks',{id:'u_me>u_loud',a:'u_me',b:'u_loud',at:ago(500)});D_.put('blocks',{id:'u_nerv>u_me',a:'u_nerv',b:'u_me',at:ago(600)});D_.put('ignores',{id:'u_me>u_stalk',a:'u_me',b:'u_stalk',at:ago(300)});
 {const lid=ICH.Store.dmKey(me,'u_loud');D_.put('dms',{id:lid,type:'dm',members:[me,'u_loud'].sort(),lastAt:ago(520),hidden:{},created:ago(900)});[[900,'u_loud','yo'],[899,'u_loud','YO'],[898,'u_loud','HELLO??'],[880,me,'please stop spamming'],[520,'u_loud','ok fine']].forEach((l,i)=>D_.put('messages',{id:'m_loud'+i,chId:lid,authorId:l[1],at:ago(l[0]),text:l[2],attach:[],reactions:{}}))}
 D_.put('settings',{id:'global:demoReplies',value:true});
 D_.meta.set('seeded',true);D_.meta.set('seedVersion',ICH.SEED_VERSION);D_.meta.set('dataMode','demo');
}
ICH.seed=seed;ICH.SEED_VERSION=5; /* bump = demo data (never imported data) is backed up and re-seeded once */
})();
