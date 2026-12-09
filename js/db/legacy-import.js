/* js/db/legacy-import.js - READ-ONLY converter: legacy ICH Realtime Database JSON export -> new IndexedDB rows.
 *
 * SAFETY CONTRACT
 *  - Input is a local file the user picked (Firebase console > Realtime Database > Export JSON). No network is used.
 *  - Nothing is ever written to Firebase. This app contains no Firebase SDK.
 *  - Only an ALLOWLIST of paths is read. userPrivate (emails), sessions, tokens, ipBans, ipSeen, secretowner,
 *    tosLog, attest, security, etc. are never copied.
 *  - analyze() is a pure dry run. apply() makes a backup of the current browser data first.
 *  - The original style/raw fields are kept verbatim under `legacy` so nothing is lost for a future adapter.
 */
(function(){
'use strict';
const ICH=window.ICH;
/* legacy permission key -> new permission key (same meaning) */
const PERM_MAP={admin:'administrator',view:'viewChannels',manageCh:'manageChannels',manageRoles:'manageRoles',manageSrv:'manageServer',invite:'createInvite',changeNick:'changeNickname',manageNick:'manageNicknames',kick:'kick',ban:'ban',timeout:'timeout',send:'sendMessages',files:'attachFiles',react:'addReactions',mentionAll:'mentionEveryone',manageMsg:'manageMessages',voiceJoin:'connect',voiceSpeak:'speak',voiceMute:'muteMembers',viewAudit:'viewAuditLog'};
const REVERSE_PERM=Object.fromEntries(Object.entries(PERM_MAP).map(([a,b])=>[b,a]));
const IGNORED=['userPrivate','sessions','usernameLogin','ipBans','ipSeen','serverIpBans','secretowner','security','attest','tosLog','tosAccepted','rate','lastSend','idToUid','uidToId','dmRequests','sentRequests','lastSpin','spinWin','halloween','tot','rooms','roomMembers','roomCodes','userRooms','presence','onlineUsers','typing','reconnectRequest','liveAnnouncement','voice','polls','pingSeen','giftPromoSeen','counters','appVersion','modSettings','flair','customroles','reactions','lastRead','pins','serverBoosts','userBoosts','activity','auditLog','serverEvents','serverEmoji','memberScreen','channelServer','inviteCodes','banned','muted','mods','admin','roles','rulesAgreed'];
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const num=(x,d)=>typeof x==='number'&&isFinite(x)?x:d;
const str=(x,d)=>typeof x==='string'?x:(x==null?d:String(x));
const isData=u=>typeof u==='string'&&/^data:image\//.test(u);
const isHttp=u=>typeof u==='string'&&/^https?:\/\//.test(u);
function colors(seed){const h=ICH.hash(seed)%360;return {c1:'hsl('+h+',65%,42%)',c2:'hsl('+((h+55)%360)+',70%,52%)'}}
const rid=(sid,r)=>sid+'_'+r;
const STATUS=['online','idle','dnd','invisible','offline'];
function unwrap(j){
  if(!isObj(j))return null;
  if(j.users||j.servers||j.messages||j.friends)return j;
  const ks=Object.keys(j);if(ks.length===1&&isObj(j[ks[0]])&&(j[ks[0]].users||j[ks[0]].servers))return j[ks[0]];
  return j;
}
function listFrom(v){ /* images/files may be array, {0:..} map, or a single string */
  if(v==null)return[];if(Array.isArray(v))return v.filter(x=>x!=null);if(isObj(v))return Object.values(v);return [v];
}
/* ---------- dry run ---------- */
function analyze(json,opts){
  opts=opts||{};const R=unwrap(json);
  if(!R||!(R.users||R.servers||R.messages))return {ok:false,error:'This does not look like an ICH Realtime Database export (no users/servers/messages).'};
  const plan={entitlements:[],users:[],friends:[],friendRequests:[],blocks:[],notes:[],dms:[],messages:[],servers:[],channels:[],members:[],roles:[],bans:[],mutes:[],invites:[],owners:[]};
  const warn=[],skipped={};const note=(k,n)=>{if(n)skipped[k]=(skipped[k]||0)+n};
  const vip=isObj(R.vip)?R.vip:{},mvp=isObj(R.mvp)?R.mvp:{};
  const userIds=new Set();
  /* users */
  let deleted=0,remoteImgs=0;
  Object.entries(isObj(R.users)?R.users:{}).forEach(([id,u])=>{
    if(!isObj(u))return;id=String(id);userIds.add(id);const st=isObj(u.style)?u.style:{};
    const uname=str(u.username,'user'+id),av=str(st.avatar,''),bn=str(st.banner,'');
    if(isHttp(av)||isHttp(bn))remoteImgs++;
    const row={id,username:uname,display:str(st.displayName,uname)||uname,pronouns:str(st.pronouns,''),bio:str(st.description,''),
      avatar:Object.assign({glyph:null},colors(uname)),avatarImg:isData(av)?av:(opts.loadRemote&&isHttp(av)?av:null),
      banner:isData(bn)?{img:bn}:(opts.loadRemote&&isHttp(bn)?{img:bn}:{color:/^#[0-9a-f]{3,8}$/i.test(str(st.accent,''))?st.accent:'#5865f2'}),
      deco:'none',frame:'none',effect:'none',nameplate:'none',nameStyle:'default',
      status:STATUS.includes(st.status)?st.status:'offline',customStatus:str(st.customStatus,''),activity:null,
      badges:[],  /* v1.2: vip/mvp become ENTITLEMENTS (below); the Nitro-style badge is derived from them */connections:[],widgets:[],memberSince:num(u.createdAt,Date.now()),
      deleted:!!u.deleted,
      /* untouched originals for a future Firebase adapter */
      legacy:{username:u.username,createdAt:u.createdAt,provider:u.provider,deleted:u.deleted,lastNameChange:u.lastNameChange,style:st}};
    if(row.deleted){deleted++;row.display='Deleted User'}
    plan.users.push(row);
    /* legacy mapping: mvp/{id} => Nitro ($30), vip/{id} => Nitro Basic ($10). mvp wins if both exist. */
    const lk=mvp[id]?'mvp':vip[id]?'vip':null;
    if(lk)plan.entitlements.push({id,tier:ICH.Entitlements.LEGACY_TO_TIER[lk],legacy:lk,since:num(isObj(mvp[id]||vip[id])?(mvp[id]||vip[id]).at:null,Date.now()),source:'legacy-import',raw:mvp[id]||vip[id]});
  });
  if(deleted)warn.push(deleted+' account(s) are flagged deleted in your data. They are imported AS-IS (flag kept in `legacy`). Nothing was restored or changed; see docs/REMOVALS_AND_MIGRATIONS.md for the reviewed reset plan.');
  if(remoteImgs&&!opts.loadRemote)warn.push(remoteImgs+' profile image(s) are web links. They were NOT loaded (generated avatars used); the original links are kept in `legacy.style`. Tick "Load remote images" to fetch them (read-only image requests).');
  /* friends (symmetric) */
  const seen=new Set();
  Object.entries(isObj(R.friends)?R.friends:{}).forEach(([a,m])=>{if(!isObj(m))return;Object.entries(m).forEach(([b,v])=>{if(!v)return;const k=[a,b].sort().join('|');if(seen.has(k)||a===b)return;seen.add(k);
    const s=[String(a),String(b)].sort();plan.friends.push({id:s.join('|'),a:s[0],b:s[1],since:num(v,Date.now())})})});
  Object.entries(isObj(R.friendRequests)?R.friendRequests:{}).forEach(([to,m])=>{if(!isObj(m))return;Object.entries(m).forEach(([from,r])=>{plan.friendRequests.push({id:from+'>'+to,from:String(from),to:String(to),at:num(isObj(r)&&r.at,Date.now()),msg:str(isObj(r)&&r.msg,'')})})});
  note('dmRequests (retired)',Object.keys(isObj(R.dmRequests)?R.dmRequests:{}).length);
  Object.entries(isObj(R.blocked)?R.blocked:{}).forEach(([a,m])=>{if(isObj(m))Object.keys(m).forEach(b=>plan.blocks.push({id:a+'>'+b,a:String(a),b:String(b),at:Date.now()}))});
  Object.entries(isObj(R.notes)?R.notes:{}).forEach(([a,m])=>{if(isObj(m))Object.entries(m).forEach(([t,txt])=>{if(typeof txt==='string')plan.notes.push({id:a+':'+t,text:txt})})});
  /* servers */
  const srvIds=new Set(),chanIds=new Set();
  Object.entries(isObj(R.servers)?R.servers:{}).forEach(([sid,s])=>{if(!isObj(s))return;srvIds.add(sid);const nm=str(s.name,'Server '+sid);
    plan.servers.push({id:sid,name:nm,ownerId:str(s.ownerId,''),createdAt:num(s.createdAt,Date.now()),desc:str(s.desc,''),template:'Imported',
      icon:Object.assign({text:nm.split(/\s+/).filter(Boolean).slice(0,3).map(w=>ICH.first(w)).join('').toUpperCase()},colors(nm),isData(s.img)||isData(s.icon)?{img:isData(s.img)?s.img:s.icon}:{}),
      community:!!(isObj(R.serverDiscovery)&&R.serverDiscovery[sid]),legacy:{name:s.name,icon:typeof s.icon==='string'&&!isData(s.icon)?s.icon:undefined,img:typeof s.img==='string'&&!isData(s.img)?s.img:undefined,welcome:s.welcome,srules:s.srules}});
    plan.roles.push({id:'r_everyone_'+sid,serverId:sid,name:'@everyone',color:'',pos:0,hoist:false,desc:'Default permissions for every member.',perms:ICH.Store.defaultPerms()});
  });
  Object.entries(isObj(R.serverCats)?R.serverCats:{}).forEach(([sid,m])=>{if(!srvIds.has(sid)||!isObj(m))return;Object.entries(m).forEach(([cid,c])=>{if(!isObj(c))return;const id='cat_'+sid+'_'+cid;chanIds.add(id);plan.channels.push({id,serverId:sid,name:str(c.name,'category'),type:'category',pos:num(c.pos,0),parent:null})})});
  Object.entries(isObj(R.serverChannels)?R.serverChannels:{}).forEach(([sid,m])=>{if(!srvIds.has(sid)||!isObj(m))return;Object.entries(m).forEach(([cid,c])=>{if(!isObj(c))return;chanIds.add(cid);
    const t=str(c.type,'text');plan.channels.push({id:cid,serverId:sid,name:str(c.name,cid),type:t==='voice'?'voice':(t==='announce'||t==='news'||t==='announcement')?'announce':'text',pos:num(c.pos,0)+1000,parent:c.cat?'cat_'+sid+'_'+c.cat:null,topic:str(c.topic,''),nsfw:!!c.nsfw,legacy:{key:c.key,ov:c.ov}})})});
  const permsIn=p=>{const o={};if(isObj(p))Object.entries(p).forEach(([k,v])=>{if(v&&PERM_MAP[k])o[PERM_MAP[k]]=true});return o};
  Object.entries(isObj(R.serverRoles)?R.serverRoles:{}).forEach(([sid,m])=>{if(!srvIds.has(sid)||!isObj(m))return;Object.entries(m).forEach(([r,x])=>{if(!isObj(x))return;
    plan.roles.push({id:rid(sid,r),serverId:sid,name:str(x.name,'role'),color:str(x.color,''),pos:Math.max(1,num(x.pos,1)),hoist:!!x.hoist,desc:str(x.desc,''),perms:permsIn(x.perms),legacy:{mentionable:x.mentionable,icon:x.icon}})})});
  let directP=0;
  Object.entries(isObj(R.serverMembers)?R.serverMembers:{}).forEach(([sid,m])=>{if(!srvIds.has(sid)||!isObj(m))return;Object.entries(m).forEach(([uid,x])=>{x=isObj(x)?x:{};if(isObj(x.p)&&Object.keys(x.p).length)directP++;
    plan.members.push({id:sid+':'+uid,serverId:sid,userId:String(uid),roles:Object.keys(isObj(x.roles)?x.roles:{}).map(r=>rid(sid,r)),nick:str(x.nick,''),joinedAt:num(x.at,Date.now()),via:x.via,legacyP:isObj(x.p)?x.p:undefined})})});
  if(directP)warn.push(directP+' member(s) have per-member permission overrides (`p`). Kept in `legacyP`, not yet enforced by the new permission engine.');
  Object.entries(isObj(R.serverBans)?R.serverBans:{}).forEach(([sid,m])=>{if(!srvIds.has(sid)||!isObj(m))return;Object.entries(m).forEach(([uid,x])=>{x=isObj(x)?x:{};plan.bans.push({id:sid+':'+uid,serverId:sid,userId:String(uid),by:str(x.by,''),reason:str(x.reason,''),at:num(x.at,Date.now()),until:null,evasionHash:null})})});
  Object.entries(isObj(R.serverMutes)?R.serverMutes:{}).forEach(([sid,m])=>{if(!srvIds.has(sid)||!isObj(m))return;Object.entries(m).forEach(([uid,x])=>{plan.mutes.push({id:sid+':'+uid,serverId:sid,userId:String(uid),by:'',reason:'',at:Date.now(),until:isObj(x)&&typeof x.until==='number'?x.until:null})})});
  Object.entries(isObj(R.invites)?R.invites:{}).forEach(([sid,m])=>{if(!srvIds.has(sid)||!isObj(m))return;Object.entries(m).forEach(([code,x])=>{x=isObj(x)?x:{};plan.invites.push({id:code,serverId:sid,code,by:str(x.by,''),at:num(x.at,Date.now()),exp:num(x.exp,null),max:num(x.max,0),uses:num(x.uses,0)})})});
  Object.keys(isObj(R.owners)?R.owners:{}).forEach(id=>{if(R.owners[id])plan.owners.push({id:String(id),since:Date.now()})});
  /* DMs + messages */
  const dmKeys=new Set(Object.keys(isObj(R.dmMembers)?R.dmMembers:{}));
  Object.keys(isObj(R.messages)?R.messages:{}).forEach(k=>{if(k.startsWith('dm_'))dmKeys.add(k)});
  let msgCount=0,skippedMsgKeys=0;
  dmKeys.forEach(key=>{
    let members=Object.keys(isObj(R.dmMembers&&R.dmMembers[key])?R.dmMembers[key]:{}).map(String);
    if(members.length<2){const mm=key.match(/^dm_(.+?)_(.+)$/);if(mm)members=[mm[1],mm[2]]}
    if(members.length<2)return;
    plan.dms.push({id:key,type:members.length>2?'group':'dm',members:members.sort(),name:'',lastAt:0,hidden:{},created:Date.now()});
  });
  const dmSet=new Set(plan.dms.map(d=>d.id));
  Object.entries(isObj(R.messages)?R.messages:{}).forEach(([key,m])=>{
    if(!isObj(m))return;if(!dmSet.has(key)&&!chanIds.has(key)){skippedMsgKeys++;return}
    Object.entries(m).forEach(([mid,x])=>{if(!isObj(x))return;msgCount++;
      const attach=[];listFrom(x.images).forEach(i=>{const u=isObj(i)?(i.url||i.src||i.data):i;attach.push({type:'image',src:isData(u)||(opts.loadRemote&&isHttp(u))?u:null,name:'image',w:520,h:300,legacyUrl:isHttp(u)?u:undefined})});
      listFrom(x.files).forEach(f=>{attach.push({type:'file',name:str(isObj(f)?(f.name||f.n):f,'file'),size:isObj(f)&&f.size?String(f.size):''})});
      plan.messages.push({id:mid,chId:key,authorId:str(x.senderId,''),at:num(x.at,0),text:str(x.text,''),editedAt:num(x.editedAt,undefined),replyTo:isObj(x.replyTo)?str(x.replyTo.id,null):null,sys:!!x.sys,attach,reactions:{}});
    })});
  note('message groups not tied to a DM/server channel (rooms etc.)',skippedMsgKeys);
  const last={};plan.messages.forEach(m=>{if(m.at>(last[m.chId]||0))last[m.chId]=m.at});plan.dms.forEach(d=>{d.lastAt=last[d.id]||d.created});
  if(msgCount>150000)warn.push('Very large history ('+msgCount+' messages). The browser database can hold it but the first load may be slow.');
  IGNORED.forEach(k=>{if(R[k]!=null)skipped['not imported: '+k]=(skipped['not imported: '+k]||0)+1});
  const counts={};Object.entries(plan).forEach(([k,v])=>counts[k]=v.length);
  const candidates=plan.users.filter(u=>!u.deleted).map(u=>({id:u.id,username:u.username,display:u.display}));
  return {ok:true,plan,counts,warnings:warn,skipped,candidates};
}
/* ---------- apply (writes ONLY to this browser's IndexedDB) ---------- */
async function apply(result,meId){
  const D=ICH.IDB;if(!result||!result.ok)throw new Error('Nothing to import');
  const p=result.plan;if(!p.users.some(u=>u.id===meId))throw new Error('Pick which account is you.');
  const wasReady=ICH.ready;ICH.ready=false;try{
  await D.createBackup('Before importing existing ICH data');
  for(const s of D.storeNames()){if(s==='backups')continue;await D.clear(s)}await D.flush();
  const put=(s,rows)=>rows.length?D.bulkPut(s,rows):null;
  put('users',p.users);put('friends',p.friends);put('friendRequests',p.friendRequests);put('blocks',p.blocks);put('notes',p.notes);
  put('dms',p.dms);put('messages',p.messages);put('servers',p.servers);put('channels',p.channels);put('members',p.members);put('roles',p.roles);
  put('bans',p.bans);put('mutes',p.mutes);put('invites',p.invites);put('owners',p.owners);put('entitlements',p.entitlements||[]);
  put('accounts',[{id:meId}]);put('wallet',[{id:meId,orbs:500,history:[{at:Date.now(),n:500,why:'Starter Orbs (local only)'}]}]);
  await D.put('settings',{id:'global:demoReplies',value:false});     /* never fake replies on real data */
  await D.meta.set('me',meId);await D.meta.set('seeded',true);await D.meta.set('dataMode','imported');
  await D.meta.set('importedAt',Date.now());await D.meta.set('importCounts',result.counts);
  if(!D.meta.get('questEpoch'))await D.meta.set('questEpoch',Date.now());if(!D.meta.get('saleEnd'))await D.meta.set('saleEnd',Date.now()+4*864e5);
  await D.flush();
  }finally{ICH.ready=wasReady}
}
ICH.Legacy={analyze,apply,PERM_MAP,REVERSE_PERM,IGNORED};
})();
