/* js/db/store.js - the data adapter the whole UI talks to. Backed by IndexedDB (ICH.IDB).
 * A future FirebaseAdapter must implement the same public methods. Business rules live HERE,
 * not in the views: privacy-gated DMs, server-scoped bans/mutes, permission math, owner-only deletion. */
(function(){
'use strict';
const ICH=window.ICH, D=()=>ICH.IDB, uid=ICH.uid, N0=x=>Number(x)||0, DMSEEN=new Map();
const now=()=>Date.now();
/* v1.19.1: a message's id is also its database key, and channels load the newest keys. Ids used to come from this
   computer's clock: on a computer whose clock was slow, a new message got an "old" key, fell outside the newest 50 and
   vanished for its sender (and never counted for the Christmas Wheel). Online, ids now use the database's time. */
const msgId=()=>{let sk=0;try{const R=ICH.MODE==='online'&&ICH.Remote;sk=R?(+R.skew||0):0}catch(_){}return 'm_'+Math.round(Date.now()+sk).toString(36)+Math.random().toString(36).slice(2,7)};
/* ...and the time on your own new message (until the database's copy arrives) */
const msgNow=()=>{let sk=0;try{const R=ICH.MODE==='online'&&ICH.Remote;sk=R?(+R.skew||0):0}catch(_){}return Math.round(Date.now()+sk)};
const ok=(x)=>Object.assign({ok:true},x||{}), fail=(error)=>({ok:false,error});
const dmKey=(a,b)=>'dm_'+[a,b].sort((x,y)=>/^[0-9]+$/.test(x)&&/^[0-9]+$/.test(y)?x-y:(x<y?-1:x>y?1:0)).join('_');
const everyoneId=sid=>'r_everyone_'+sid;

/* v1.11: per-channel message index, rebuilt lazily after the messages store changes */
let _mv=0,_mi=null,_miv=-1,_mon=false;
function msgIndex(){const d=ICH.IDB;if(!_mon&&d&&d.onChange){_mon=true;d.onChange(s=>{if(s==='messages'||s==='*')_mv++})}
  if(_mi&&_miv===_mv&&_mon)return _mi;const map=new Map();for(const m of d.all('messages')){if(!m||m.chId==null)continue;let l=map.get(m.chId);if(!l)map.set(m.chId,l=[]);l.push(m)}
  map.forEach(l=>l.sort((a,b)=>(a.sending?1:0)-(b.sending?1:0)||a.at-b.at));_mi=map;_miv=_mv;return map}
const Store={
  dmKey,everyoneId,
  /* ---------- identity ---------- */
  meId:()=>D().meta.get('me'),
  me(){return D().get('users',Store.meId())},
  user:id=>D().get('users',id),
  users:()=>D().all('users'),
  userByName(n){n=String(n||'').toLowerCase();return D().all('users').find(u=>u.username.toLowerCase()===n||(u.display||'').toLowerCase()===n)},
  accounts:()=>D().all('accounts').map(a=>Store.user(a.id)).filter(Boolean),
  switchAccount(id){if(!Store.user(id))return fail('No such account');D().meta.set('me',id);return ok()},
  updateUser(id,p){const u=Store.user(id);if(!u)return;return D().put('users',Object.assign({},u,p))},
  updateMe(p){return Store.updateUser(Store.meId(),p)},
  setStatus(s){return Store.updateMe({status:s})},
  isOwner:id=>!!D().get('owners',id),
  displayName:id=>{const u=Store.user(id);return u?(u.deleted?'Deleted User':(u.display||u.username)):'Unknown'},
  presence(u){u=typeof u==='string'?Store.user(u):u;if(!u)return 'offline';return u.status==='invisible'?'offline':(u.status||'offline')},
  /* ---------- settings (per account, persisted) ---------- */
  pref(k,d){const r=D().get('settings',Store.meId()+':'+k);if(!r||r.value==null)return d;const v=r.value;/* Firebase can hand arrays back as {0:..,1:..} */if(Array.isArray(d)&&!Array.isArray(v))return v&&typeof v==='object'?Object.keys(v).sort((a,b)=>a-b).map(x=>v[x]):d;return v},
  setPref(k,v){return D().put('settings',{id:Store.meId()+':'+k,value:v})},
  prefOf(uid_,k,d){const r=D().get('settings',uid_+':'+k);return r?r.value:d},
  /* ---------- blocks / privacy / friends ---------- */
  isBlocked(a,b){return !!D().get('blocks',a+'>'+b)||!!D().get('blocks',b+'>'+a)},
  iBlocked(b){return !!D().get('blocks',Store.meId()+'>'+b)},
  blockedMe(b){return !!D().get('blocks',b+'>'+Store.meId())},
  /* Blocking removes the friendship and any pending request in either direction. */
  block(b){const a=Store.meId();if(a===b)return fail('You can\u2019t block yourself.');if(Store.isOwner(b))return fail('ICH owners can\u2019t be blocked.');D().put('blocks',{id:a+'>'+b,a,b,at:now()});D().del('friendRequests',a+'>'+b);D().del('friendRequests',b+'>'+a);Store.removeFriend(b);return ok()},
  /* Ignore (v1.2): separate from Block. Their messages collapse for you; they are NOT told and can still DM you. */
  isIgnored:b=>!!D().get('ignores',Store.meId()+'>'+b),
  ignore(b){const a=Store.meId();if(a===b)return fail('You can\u2019t ignore yourself.');if(Store.isOwner(b))return fail('ICH owners can\u2019t be ignored.');D().put('ignores',{id:a+'>'+b,a,b,at:now()});return ok()},
  unignore(b){D().del('ignores',Store.meId()+'>'+b);return ok()},
  ignoredList:()=>D().all('ignores').filter(x=>x.a===Store.meId()).map(x=>x.b),
  /* how a message is shown to ME: null | 'blocked' | 'ignored' */
  hiddenKind(m){if(!m||m.authorId===Store.meId())return null;return Store.iBlocked(m.authorId)?'blocked':Store.isIgnored(m.authorId)?'ignored':null},
  /* profile as the viewer may see it. If THEY blocked me: banner, badges, about me (and effects) don't load. */
  profileView(u){u=typeof u==='string'?Store.user(u):u;if(!u||u.id===Store.meId()||!Store.blockedMe(u.id))return u;
    return Object.assign({},u,{banner:{color:'#232428'},badges:[],bio:'',pbg:'none',effect:'none',frame:'none',nameplate:'none',connections:[],widgets:[],activity:null,customStatus:'',limited:true})},
  unblock(b){return D().del('blocks',Store.meId()+'>'+b)},
  blockedList:()=>D().all('blocks').filter(x=>x.a===Store.meId()).map(x=>x.b),
  friendId:(a,b)=>[a,b].sort().join('|'),
  isFriend:(a,b)=>!!D().get('friends',Store.friendId(a,b)),
  friendRow:(a,b)=>D().get('friends',Store.friendId(a,b)),
  friendIds(u){u=u||Store.meId();return D().all('friends').filter(f=>f.a===u||f.b===u).map(f=>f.a===u?f.b:f.a)},
  removeFriend(b){return D().del('friends',Store.friendId(Store.meId(),b))},
  incoming:()=>D().all('friendRequests').filter(r=>r.to===Store.meId()).sort((x,y)=>y.at-x.at),
  outgoing:()=>D().all('friendRequests').filter(r=>r.from===Store.meId()).sort((x,y)=>y.at-x.at),
  /* Discord's generic "not found" wording. Also used when the target blocked you or doesn't accept requests,
     so the result never reveals a block. */
  NOT_FOUND:'Hm, didn’t work. Double check that the capitalization, spelling, any spaces, and numbers are correct.',
  sendFriendRequest(name,msg){
    const me=Store.meId();name=String(name||'').trim().replace(/^@/,'');
    if(!name)return fail('Enter a username first.');
    if(name.length>32||!/^[a-zA-Z0-9_.-]+( [a-zA-Z0-9_.-]+)*$/.test(name))return fail('Usernames can only use letters, numbers, underscores, dashes and periods.');
    const u=Store.userByName(name);
    if(!u||u.deleted||u.bot)return fail(Store.NOT_FOUND);
    if(u.id===me)return fail('You can’t send a friend request to yourself.');
    if(Store.blockedMe(u.id))return fail(Store.NOT_FOUND);
    if(Store.iBlocked(u.id))return fail('You’ve blocked '+Store.displayName(u.id)+'. Unblock them before sending a friend request.');
    if(Store.isFriend(me,u.id))return fail('You’re already friends with that user!');
    if(D().get('friendRequests',me+'>'+u.id))return fail('You’ve already sent a friend request to this user.');
    const reverse=D().get('friendRequests',u.id+'>'+me);
    if(reverse){Store.acceptRequest(u.id);return ok({user:u,accepted:true})}
    if(Store.prefOf(u.id,'privacy.friendRequests','everyone')==='nobody')return fail(Store.NOT_FOUND);
    D().put('friendRequests',{id:me+'>'+u.id,from:me,to:u.id,at:now(),msg:(msg||'').slice(0,120)});
    Store.track('friendRequest');
    return ok({user:u});
  },
  acceptRequest(from){const me=Store.meId();D().del('friendRequests',from+'>'+me);
    D().put('friends',{id:Store.friendId(me,from),a:[me,from].sort()[0],b:[me,from].sort()[1],since:now()});
    Store.notify(me,{kind:'friend',text:'You and '+Store.displayName(from)+' are now friends.'});return ok()},
  declineRequest(from){return D().del('friendRequests',from+'>'+Store.meId())},
  cancelRequest(to){return D().del('friendRequests',Store.meId()+'>'+to)},
  mutualFriends(a,b){const fb=new Set(Store.friendIds(b)),fa=Store.friendIds(a);let r=fa.filter(x=>fb.has(x));
    /* v1.21.6: the other person's friend list isn't loaded, so ask the database (see Remote.mutualOf) */
    if(String(a)===String(Store.meId())&&ICH.Remote&&ICH.Remote.mutualOf){const got=ICH.Remote.mutualOf(b);if(got){const fs=new Set(fa.map(String));got.forEach(x=>{if(fs.has(String(x))&&!r.some(y=>String(y)===String(x)))r.push(fa.find(y=>String(y)===String(x)))})}}
    return r.filter(x=>x!=null&&String(x)!==String(b))},
  mutualServers(a,b){return Store.serversOf(a).filter(s=>Store.isMember(s.id,b))},
  /* ---------- DMs ---------- */
  /* DM delivery rule (server-side in Phase 2). Failure reasons that would reveal the other person's choices
     (they blocked you, privacy) come back as {undeliverable:true} with ONE generic message. */
  UNDELIVERABLE:'Your message could not be delivered. This is usually because you don’t share a server with the recipient or the recipient is only accepting direct messages from friends or the recipient has blocked you.',
  canDm(from,to){
    if(from===to)return fail('You can’t message yourself.');
    const t=Store.user(to);if(!t||t.deleted)return fail('This user no longer exists.');
    if(D().get('blocks',from+'>'+to))return Object.assign(fail('You cannot send messages to a user you have blocked.'),{youBlocked:true});
    const und=()=>Object.assign(fail(Store.UNDELIVERABLE),{undeliverable:true});
    if(D().get('blocks',to+'>'+from))return und();
    const rule=Store.prefOf(to,'privacy.dm','everyone');
    if(rule==='nobody')return und();
    if(rule==='friends'&&!Store.isFriend(from,to))return und();
    if(rule==='servermates'&&!Store.isFriend(from,to)&&!Store.mutualServers(from,to).length)return und();
    return ok();
  },
  openDm(other){
    const me=Store.meId(),r=Store.canDm(me,other);
    const id=dmKey(me,other);let dm=D().get('dms',id);
    if(!dm){if(!r.ok&&!r.undeliverable)return r;dm={id,type:'dm',members:[me,other].sort(),lastAt:now(),hidden:{},created:now()};D().put('dms',dm)}
    else if(dm.hidden&&dm.hidden[me]){dm=Object.assign({},dm,{hidden:Object.assign({},dm.hidden,{[me]:false})});D().put('dms',dm)}
    Store.reopenDm(id);
    return ok({dm});
  },
  createGroupDm(ids,name){const me=Store.meId();ids=[...new Set([me].concat(ids))];if(ids.length<3)return fail('Pick at least two people.');
    for(const i of ids)if(i!==me){const r=Store.canDm(me,i);if(!r.ok)return fail(Store.displayName(i)+': '+r.error)}
    if(ids.length>10)return fail('Groups can have up to 10 people.');
    const dm={id:uid('gdm'),type:'group',members:ids,name:name||'',ownerId:me,lastAt:now(),hidden:{},created:now()};D().put('dms',dm);return ok({dm})},
  /* v1.9.5: a DM's place in the list = its newest message (online rows used to all be lastAt 0, so the list
     shuffled every time the DM node changed). "Close DM" is remembered per account (pref closedDms) and the DM comes
     back on its own when a newer message arrives, like Discord. Pinned DMs always stay. Favorites never touch this list. */
  dms(){const me=Store.meId(),pins=Store.pref('pinnedDms',[]),closed=Store.pref('closedDms',{})||{};
    const newest={};D().all('messages').forEach(m=>{if(m&&m.chId&&(!m.visibleTo||m.visibleTo===me)&&(!newest[m.chId]||m.at>newest[m.chId]))newest[m.chId]=m.at});
    /* v1.21.9: a DM's last-message time only goes forward (DMSEEN). It came from whichever messages were loaded at that
       moment, so as chats loaded and unloaded the list kept reordering, and a DM you had closed kept vanishing and coming
       back: the flashing DM list people reported. */
    return D().all('dms').filter(d=>d&&Array.isArray(d.members)&&d.members.includes(me)).map(d=>{const t=Math.max(+d.lastAt||0,newest[d.id]||0,DMSEEN.get(d.id)||0);DMSEEN.set(d.id,t);return Object.assign({},d,{lastAt:t,pinned:pins.includes(d.id)})})
      .filter(d=>{if(d.pinned)return true;const c=typeof closed==='object'?+closed[d.id]||0:0;if(c)return d.lastAt>c;return !(d.hidden&&d.hidden[me])})
      .sort((a,b)=>(b.pinned-a.pinned)||(b.lastAt-a.lastAt)||String(a.id).localeCompare(String(b.id)));},
  dm(id){return D().get('dms',id)||null},
  /* v1.19: group chat actions (online they go through rooms; see remote.js) */
  addToGroup(id,ids){const d=D().get('dms',id),me=Store.meId();if(!d||d.type!=='group')return fail('Not a group.');
    const add=[...new Set(ids)].filter(i=>!d.members.includes(i));if(!add.length)return fail('They’re already in it.');if(d.members.length+add.length>10)return fail('Groups can have up to 10 people.');
    if(d.ownerId&&d.ownerId!==me)return fail('Only the group owner can add people.');
    for(const i of add){const r=Store.canDm(me,i);if(!r.ok)return fail(Store.displayName(i)+': '+r.error)}
    D().put('dms',Object.assign({},d,{members:d.members.concat(add)}));return ok({dm:d})},
  removeFromGroup(id,uid0){const d=D().get('dms',id),me=Store.meId();if(!d||d.type!=='group')return fail('Not a group.');if(d.ownerId&&d.ownerId!==me)return fail('Only the group owner can remove people.');
    D().put('dms',Object.assign({},d,{members:d.members.filter(i=>i!==uid0)}));return ok({})},
  renameGroup(id,name){const d=D().get('dms',id),me=Store.meId();if(!d||d.type!=='group')return fail('Not a group.');if(d.ownerId&&d.ownerId!==me)return fail('Only the group owner can rename it.');
    D().put('dms',Object.assign({},d,{name:String(name||'').trim().slice(0,30)}));return ok({})},
  leaveGroup(id){const d=D().get('dms',id),me=Store.meId();if(!d||d.type!=='group')return Promise.resolve(fail('Not a group.'));
    if(ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.leaveGroup)return ICH.Remote.leaveGroup(id).then(()=>ok({}),e=>fail('Couldn’t leave: '+(e&&e.message||e)));
    D().del('dms',id);return Promise.resolve(ok({}))},
  dmTitle(dm){const me=Store.meId();if(dm.type==='group')return dm.name||dm.members.filter(x=>x!==me).map(Store.displayName).join(', ');return Store.displayName(dm.members.find(x=>x!==me))},
  dmOther:dm=>dm.members.find(x=>x!==Store.meId()),
  hideDm(id){const d=D().get('dms',id);if(!d)return;const t=Math.max(Date.now(),...D().all('messages').filter(m=>m.chId===id).map(m=>+m.at||0));
    Store.setPref('closedDms',Object.assign({},Store.pref('closedDms',{})||{},{[id]:t}));},
  reopenDm(id){const c=Store.pref('closedDms',{})||{};if(c[id]){const n=Object.assign({},c);delete n[id];Store.setPref('closedDms',n)}},
  togglePinDm(id){const p=Store.pref('pinnedDms',[]);Store.setPref('pinnedDms',p.includes(id)?p.filter(x=>x!==id):p.concat(id))},
  /* ---------- messages ---------- */
  /* v1.11 speed: messages are indexed by channel once per change of the messages store (unread / mention counts used to
     copy and scan every cached message for every channel on every redraw) */
  byChannel(chId){return msgIndex().get(chId)||[]},
  messages(chId){const me=Store.meId(),V=ICH.Vus;return Store.byChannel(chId).filter(m=>(!m.visibleTo||m.visibleTo===me)&&!(V&&V.isMsg(m)))},
  lastMessage(chId){let l=null;D().all('messages').forEach(m=>{if(m.chId===chId&&(!l||m.at>l.at))l=m});return l},
  reads(){return Store.pref('reads',{})},
  readBase(){return 0},
  readOf(chId){const r=Store.reads()[chId];return r!=null?r:Store.readBase()},
  markRead(chId){const r=Object.assign({},Store.reads(),{[chId]:now()});return Store.setPref('reads',r)},
  /* ---------- v1.7 notification settings: mute servers / channels / DMs (stored in prefs 'notif') ---------- */
  notifOf:id=>(Store.pref('notifSet',{})||{})[id]||{},
  notifMuted(id){const n=Store.notifOf(id);if(n.muted===true)return true;if(typeof n.muted==='number'&&n.muted>Date.now())return true;
    const c=D().get('channels',id);if(c&&c.parent&&c.parent!==id&&Store.notifMuted(c.parent))return true;return false},
  muteLeft(id){const n=Store.notifOf(id);return n.muted===true?Infinity:typeof n.muted==='number'?Math.max(0,n.muted-Date.now()):0},
  setNotif(id,patch){const all=Object.assign({},Store.pref('notifSet',{}));const cur=Object.assign({},all[id]||{},patch);Object.keys(cur).forEach(k=>{if(cur[k]==null||cur[k]===false)delete cur[k]});
    if(Object.keys(cur).length)all[id]=cur;else delete all[id];Store.setPref('notifSet',all)},
  muteNotif(id,ms){Store.setNotif(id,{muted:ms?Date.now()+ms:true})},unmuteNotif(id){Store.setNotif(id,{muted:null})},
  notifLevel(id,sid){const n=Store.notifOf(id);if(n.level)return n.level;if(sid&&sid!==id){const s=Store.notifOf(sid);if(s.level)return s.level}return 'all'},
  serverUnread(sid){let un=0,men=0;const lvl=Store.notifLevel(sid);Store.channels(sid).forEach(c=>{if(c.type==='category'||c.type==='voice'||Store.notifMuted(c.id))return;un+=Store.unreadCount(c.id);if(lvl!=='nothing'&&Store.notifLevel(c.id,sid)!=='nothing')men+=Store.mentionCount(c.id)});
    if(Store.notifMuted(sid))un=0;return {un,men}},
  unreadCount(chId){const t=Store.readOf(chId),me=Store.meId(),V=ICH.Vus;return Store.byChannel(chId).filter(m=>m.at>t&&!(V&&V.isMsg(m))&&m.authorId!==me&&!m.sys&&!m.visibleTo&&!Store.hiddenKind(m)&&!(D().get('users',m.authorId)||{}).deleted).length},
  /* v1.18.12: may this author's @everyone / @here notify people in this server? (ICH narrows it in ich111.js) */
  /* v1.21.3: in servers only the server owner, admins and roles with 'Mention @everyone, @here, and All Roles' ping everyone (DMs and groups: anyone) */
  everyoneOk:(sid,authorId)=>!sid||!Store.server(sid)||Store.can(sid,authorId,'mentionEveryone'),
  mentionCount(chId){const t=Store.readOf(chId),me=Store.me();if(!me)return 0;const c0=D().get('channels',chId),np=Store.pref('notif',{})||{},sid=c0&&c0.serverId;
    /* v1.20: @everyone / @here and @you are switched separately (Settings > Notifications), on top of each server's own setting */
    const ne=(c0&&Store.notifOf(c0.serverId).noEveryone)||np.everyone===false,nr=!!(c0&&Store.notifOf(c0.serverId).noRoles)||np.mentions===false;if(np.mentions===false&&ne)return 0;const you=np.mentions!==false;const re=new RegExp('<@'+me.id+'>|@('+String(me.username).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')\\b','i'),ev=/@(everyone|here)\b/i;return Store.byChannel(chId).filter(m=>m.at>t&&m.authorId!==me.id&&!Store.hiddenKind(m)&&((you&&re.test(m.text||''))||(!ne&&ev.test(m.text||'')&&Store.everyoneOk(sid,m.authorId))||(!nr&&Store.pingsMyRole(m,sid))||(you&&Store.repliesToMe(m)))).length},
  /* v1.24.0 role pings, stored like Discord's: <@&roleId> (the short id). They notify the people who have the role when the role
     allows it ("Allow anyone to @mention this role") or the author may mention @everyone, @here and All Roles. */
  roleKey:r=>String(r.rid||String(r.id).split(':').pop()),
  roleByKey:(sid,k)=>sid?Store.roles(sid).find(r=>r.pos>0&&Store.roleKey(r)===k)||null:null,
  canPingRole:(sid,u,r)=>!!r&&(!!r.mentionable||Store.everyoneOk(sid,u)),
  pingsMyRole(m,sid){const t=m&&m.text;if(!t||t.indexOf('<@&')<0||!sid)return false;const me=Store.meId(),mem=Store.member(sid,me);if(!mem)return false;const mine=mem.roles||[];
    return String(t).replace(/```[\s\S]*?```|`[^`\n]+`/g,'').split('<@&').slice(1).some(x=>{const k=/^([A-Za-z0-9_-]{1,40})>/.exec(x),r=k&&Store.roleByKey(sid,k[1]);return !!r&&mine.includes(r.id)&&Store.canPingRole(sid,m.authorId,r)})},
  /* v1.30.2: what you're replying to, remembered when you press Reply. Sending from an older part of the chat goes back to the newest messages
     first, which drops the old ones; the reply then went out as a plain message. */
  replySrc:null,
  setReplySrc(id){const r=D().get('messages',id);if(r)Store.replySrc={id:r.id,authorId:r.authorId,text:r.text||''};return !!r},
  replyRow:id=>D().get('messages',id)||(Store.replySrc&&Store.replySrc.id===id?Store.replySrc:null),
  repliesToMe(m){if(!m||!m.replyTo||m.authorId===Store.meId()||m.mentionReply===false)return false;const r=D().get('messages',m.replyTo);return r?r.authorId===Store.meId():!!m.replyPv&&String(m.replyPv.a)===String(Store.meId())},
  channelServerId(chId){const c=D().get('channels',chId);return c?c.serverId:null},
  sendMessage(chId,{text,replyTo,attach,mentionReply,scan}){
    const me=Store.meId();text=(text||'').trim();if(ICH.Mentions)text=ICH.Mentions.encode(text,Store.channelServerId(chId)).trim();/* v1.15.3: pings -> <@id> */if(!text&&!(attach&&attach.length))return fail('Empty message');
    if(ICH.Vus&&!ICH.textFree()&&ICH.Vus.text(text))return fail(ICH.Vus.MSG);
    const maxLen=Store.limit('msgLength');if(text.length>maxLen)return fail('Messages are limited to '+maxLen.toLocaleString()+' characters'+(maxLen<4000?' (Nitro: 4,000).':'.'));
    const ch=D().get('channels',chId),dm=D().get('dms',chId);
    if(ch){const sid=ch.serverId;
      if(Store.isBanned(sid,me))return fail('You are banned from this server.');
      if(!Store.isMember(sid,me))return fail('You are not a member of this server.');
      if(Store.isMuted(sid,me))return fail('You are muted in this server.');
      if(!Store.can(sid,me,'sendMessages'))return fail('You do not have permission to send messages here.');
      if(attach&&attach.length&&!Store.can(sid,me,'attachFiles'))return fail('You do not have permission to attach files here.');
    }else if(dm){
      if(!dm.members.includes(me))return fail('Not part of this conversation.');
      if(dm.type==='dm'){const o=dm.members.find(x=>x!==me);const r=Store.canDm(me,o);
        if(r.youBlocked)return r;
        if(!r.ok&&(Store.blockedMe(o)||!Store.messages(chId).filter(x=>!x.visibleTo).length)){
          if(!r.undeliverable)return r;
          /* undeliverable: keep a FAILED copy only the sender can see + an ephemeral local notice. Never reveals why. */
          const fm={id:msgId(),chId,authorId:me,at:msgNow(),text,replyTo:replyTo||null,attach:attach||[],reactions:{},failed:true,visibleTo:me};
          D().put('messages',fm);Store.systemNotice(chId,Store.UNDELIVERABLE);
          return Object.assign(fail(Store.UNDELIVERABLE),{undeliverable:true,message:fm})}}
    }else return fail('Unknown channel');
    const m={id:msgId(),chId,authorId:me,at:msgNow(),text,replyTo:replyTo||null,attach:attach||[],reactions:{}};{const q=replyTo?Store.replyRow(replyTo):null;if(q)m.replyPv={a:String(q.authorId),t:ICH.cut(q.text||'',200)}}if(mentionReply===false)m.mentionReply=false;if(typeof scan==='string')m.scan=scan;
    D().put('messages',m);if(dm)D().put('dms',Object.assign({},dm,{lastAt:m.at}));
    Store.markRead(chId);Store.track('message');
    return ok({message:m});
  },
  /* ephemeral, local-only platform notice (not a bot): only the current account sees it */
  systemNotice(chId,text){const m={id:uid('sys'),chId,authorId:'system',sys:'notice',ephemeral:true,visibleTo:Store.meId(),at:now()+1,text,attach:[],reactions:{}};D().put('messages',m);return m},
  retryMessage(id){const m=D().get('messages',id),me=Store.meId();if(!m||!m.failed||m.authorId!==me)return fail('Nothing to retry.');
    const dm=D().get('dms',m.chId);const o=dm&&dm.type==='dm'?dm.members.find(x=>x!==me):null;const r=o?Store.canDm(me,o):ok();
    if(!r.ok){Store.systemNotice(m.chId,Store.UNDELIVERABLE);return Object.assign(fail(Store.UNDELIVERABLE),{undeliverable:true})}
    const nm=Object.assign({},m,{failed:false,visibleTo:null,at:now()});delete nm.failed;delete nm.visibleTo;D().put('messages',nm);if(dm)D().put('dms',Object.assign({},dm,{lastAt:nm.at}));return ok({message:nm})},
  dismissNotice(id){const m=D().get('messages',id);if(m&&m.ephemeral&&m.visibleTo===Store.meId())D().del('messages',id);return ok()},
  addIncoming(chId,authorId,text){const m={id:uid('m'),chId,authorId,at:now(),text,reactions:{},attach:[]};D().put('messages',m);
    const dm=D().get('dms',chId);if(dm)D().put('dms',Object.assign({},dm,{lastAt:m.at}));return m},
  editMessage(id,text){const m=D().get('messages',id);if(!m||m.authorId!==Store.meId())return fail('You can only edit your own messages.');text=text.trim();if(ICH.Mentions)text=ICH.Mentions.encode(text,Store.channelServerId(m.chId)).trim();if(!text)return fail('Message cannot be empty.');if(ICH.Vus&&!ICH.textFree()&&ICH.Vus.text(text))return fail(ICH.Vus.MSG);
    D().put('messages',Object.assign({},m,{text,editedAt:now()}));return ok()},
  /* v1.19.2: can I delete this message? In Itsuki's Chat Hub staff go by rank, the same as the database rules:
     the owner deletes anything, admins anything but owners' and other admins', mods anything but staff's. */
  canDeleteMsg(m){if(!m)return false;const me=Store.meId();if(m.authorId===me||(m.ephemeral&&m.visibleTo===me))return true;
    if(String(me)===String(ICH.SUPER_ID||'3000')&&!m.ephemeral&&!m.visibleTo)return true;/* v1.20.6: the site owner can delete any message */
    const sid=Store.channelServerId(m.chId);if(!sid||!Store.can(sid,me,'manageMessages'))return false;
    const R=ICH.Remote,OFF=R&&R.OFFICIAL;if(!OFF||sid!==OFF)return true;
    const rank=id=>{try{const ids=Store.memberRoles(sid,id).map(r=>r.id);return ids.includes('ich_owner')||ids.includes('ich_santa')?3:ids.includes('ich_admin')?2:ids.includes('ich_mod')?1:0}catch(_){return 0}};
    const mine=rank(me);return mine>=3||rank(m.authorId)<mine},
  deleteMessage(id){const m=D().get('messages',id);if(!m)return fail('Gone');const me=Store.meId();let allowed=Store.canDeleteMsg(m);
    const sid=Store.channelServerId(m.chId);
    if(!allowed)return fail('You can\u2019t delete this message.');
    D().del('messages',id);if(sid)Store.logMod(sid,'message_delete',m.authorId,'Deleted a message');return ok()},
  toggleReaction(id,emoji){const m=D().get('messages',id);if(!m)return;const me=Store.meId(),sid=Store.channelServerId(m.chId);
    if(sid&&!Store.can(sid,me,'addReactions'))return fail('No permission to add reactions.');
    {const t=/^<:[^:]+:([^:]+):[^>]+>$/.exec(String(emoji)),had=((m.reactions||{})[emoji]||[]).includes(me);
     /* v1.11: custom emoji reactions are Nitro / Nitro Basic only, unless someone already put that reaction on the message */
     if(t&&!had){const tier=ICH.Entitlements&&ICH.Entitlements.tier(me),there=((m.reactions||{})[emoji]||[]).length>0;if(tier!=='nitro'&&tier!=='basic'&&!there)return fail('Custom emoji reactions need Nitro or Nitro Basic. You can add to one that’s already on the message.')}}
    const r=Object.assign({},m.reactions||{}),l=(r[emoji]||[]).slice(),i=l.indexOf(me);if(i>=0)l.splice(i,1);else{l.push(me);Store.track('react')}
    if(l.length)r[emoji]=l;else delete r[emoji];D().put('messages',Object.assign({},m,{reactions:r}));return ok()},
  togglePin(id){const m=D().get('messages',id);if(!m)return;const sid=Store.channelServerId(m.chId);
    if(sid&&!Store.can(sid,Store.meId(),'manageMessages'))return fail('You need Manage Messages to pin.');
    D().put('messages',Object.assign({},m,{pinned:!m.pinned}));return ok()},
  pinned:chId=>Store.messages(chId).filter(m=>m.pinned),
  markUnread(chId,at){const r=Object.assign({},Store.reads(),{[chId]:at-1});return Store.setPref('reads',r)},
  isBookmarked:id=>Store.pref('bookmarks',[]).includes(id),
  toggleBookmark(id){const l=Store.pref('bookmarks',[]),on=!l.includes(id);Store.setPref('bookmarks',on?l.concat(id):l.filter(x=>x!==id));return on},
  /* ---------- servers ---------- */
  servers:()=>D().all('servers'),
  server:id=>D().get('servers',id),
  isMember:(sid,u)=>!!D().get('members',sid+':'+u),
  member:(sid,u)=>D().get('members',sid+':'+u),
  membersOf:sid=>D().where('members',m=>m.serverId===sid),
  serversOf(u){u=u||Store.meId();const order=Store.prefOf(u,'serverOrder',[]);
    const list=D().all('servers').filter(s=>Store.isMember(s.id,u));
    return list.sort((a,b)=>{const ia=order.indexOf(a.id),ib=order.indexOf(b.id);return (ia<0?999:ia)-(ib<0?999:ib)||a.createdAt-b.createdAt})},
  moveServer(id,dir){const l=Store.serversOf().map(s=>s.id),i=l.indexOf(id),j=i+dir;if(i<0||j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];Store.setPref('serverOrder',l)},
  channels:sid=>D().where('channels',c=>c.serverId===sid).sort((a,b)=>(a.pos-b.pos)||String(a.id).localeCompare(String(b.id))),
  channel:id=>D().get('channels',id),
  firstChannel(sid){return Store.channels(sid).find(c=>c.type==='text'||c.type==='announce')},
  TEMPLATES:{
    gaming:{label:'Gaming',cats:[['Information',[['rules','text'],['announcements','announce']]],['Text Channels',[['general','text'],['clips-and-highlights','text'],['looking-for-group','text']]],['Voice Channels',[['Lounge','voice'],['Squad 1','voice']]]]},
    friends:{label:'Friends',cats:[['Text Channels',[['general','text'],['memes','text'],['photos','text']]],['Voice Channels',[['Hangout','voice']]]]},
    study:{label:'Study Group',cats:[['Info',[['welcome','announce']]],['Study',[['general','text'],['homework-help','text'],['resources','text']]],['Voice',[['Study Room','voice']]]]},
    club:{label:'School Club',cats:[['Info',[['announcements','announce'],['rules','text']]],['Chat',[['general','text'],['events','text']]],['Voice',[['Meetings','voice']]]]},
    creators:{label:'Artists & Creators',cats:[['Info',[['announcements','announce']]],['Showcase',[['general','text'],['wip','text'],['finished-work','text']]],['Voice',[['Studio','voice']]]]},
    scratch:{label:'Create My Own',cats:[['Text Channels',[['general','text']]],['Voice Channels',[['General','voice']]]]},
  },
  createServer({name,template,icon}){
    name=String(name||'').trim();if(name.length<2||name.length>100)return fail('Server name must be 2-100 characters.');
    const me=Store.meId(),sid=uid('s'),t=Store.TEMPLATES[template]||Store.TEMPLATES.scratch,h=ICH.hash(name);
    const hue=h%360;
    D().put('servers',{id:sid,name,ownerId:me,createdAt:now(),desc:'',template:t.label,icon:icon||{c1:'hsl('+hue+',70%,45%)',c2:'hsl('+((hue+50)%360)+',75%,35%)',text:name.split(/\s+/).filter(Boolean).slice(0,3).map(w=>ICH.first(w)).join('').toUpperCase()},community:false});
    D().put('roles',{id:everyoneId(sid),serverId:sid,name:'@everyone',color:'',pos:0,hoist:false,desc:'Default permissions for every member.',perms:Store.defaultPerms()});
    D().put('members',{id:sid+':'+me,serverId:sid,userId:me,roles:[],nick:'',joinedAt:now()});
    let pos=0;t.cats.forEach(([cat,chs])=>{const cid='cat:'+sid+':'+uid('k')/* v1.21.9: the id the database uses, so it isn't listed twice */;D().put('channels',{id:cid,serverId:sid,name:cat,type:'category',pos:pos++,parent:null});
      chs.forEach(([n,ty])=>D().put('channels',{id:uid('c'),serverId:sid,name:n,type:ty,pos:pos++,parent:cid,topic:''}))});
    Store.track('serverCreate');Store.logMod(sid,'server_create',me,'Created the server');
    return ok({server:Store.server(sid)});
  },
  defaultPerms:()=>({viewChannels:true,createInvite:true,changeNickname:true,sendMessages:true,embedLinks:true,attachFiles:true,addReactions:true,connect:true,speak:true,video:true}),
  updateServer(sid,p){if(!Store.can(sid,Store.meId(),'manageServer'))return fail('You need Manage Server.');const s=Store.server(sid);D().put('servers',Object.assign({},s,p));Store.logMod(sid,'server_update',Store.meId(),'Updated server settings');return ok()},
  deleteServer(sid){const s=Store.server(sid);if(!s||(s.ownerId!==Store.meId()&&String(Store.meId())!==String(ICH.SUPER_ID||'3000')))return fail('Only the server owner can delete a server.');if(s.official)return fail('The official server can’t be deleted.');
    ['channels','members','roles','bans','mutes','invites','modLog'].forEach(st=>D().where(st,x=>x.serverId===sid).forEach(x=>D().del(st,x.id)));
    D().all('messages').filter(m=>Store.channelServerId(m.chId)===sid).forEach(m=>D().del('messages',m.id));D().del('servers',sid);return ok()},
  leaveServer(sid){const s=Store.server(sid),me=Store.meId();if(s.ownerId===me)return fail('Transfer ownership or delete the server before leaving.');D().del('members',sid+':'+me);return ok()},
  createChannel(sid,{name,type,parent,topic,priv}){
    if(!Store.can(sid,Store.meId(),'manageChannels'))return fail('You need Manage Channels.');
    name=String(name||'').trim();if(!name)return fail('Channel name is required.');
    if(type!=='voice'&&type!=='category')name=name.toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9\-_]/g,'');
    if(!name)return fail('Invalid channel name.');
    const chs=Store.channels(sid),c={id:type==='category'?'cat:'+sid+':'+uid('k'):uid('c')/* v1.21.9: categories get the database's id (were listed twice) */,serverId:sid,name,type:type||'text',parent:parent||null,pos:chs.length?chs[chs.length-1].pos+1:0,topic:topic||'',priv:!!priv};
    D().put('channels',c);Store.logMod(sid,'channel_create',Store.meId(),'Created #'+name);return ok({channel:c})},
  updateChannel(id,p){const c=Store.channel(id);if(!c)return fail('Gone');if(!Store.can(c.serverId,Store.meId(),'manageChannels'))return fail('You need Manage Channels.');D().put('channels',Object.assign({},c,p));return ok()},
  deleteChannel(id){const c=Store.channel(id);if(!c)return fail('Gone');if(!Store.can(c.serverId,Store.meId(),'manageChannels'))return fail('You need Manage Channels.');
    D().all('messages').filter(m=>m.chId===id).forEach(m=>D().del('messages',m.id));D().del('channels',id);Store.logMod(c.serverId,'channel_delete',Store.meId(),'Deleted #'+c.name);return ok()},
  moveChannel(id,dir){const c=Store.channel(id);if(!c||!Store.can(c.serverId,Store.meId(),'manageChannels'))return;
    const sib=Store.channels(c.serverId).filter(x=>x.parent===c.parent&&x.type===c.type);const i=sib.findIndex(x=>x.id===id),o=sib[i+dir];if(!o)return;
    /* v1.21.9: swap, then renumber the group in order (equal numbers used to make moves do nothing) */
    const base=Math.min(...sib.map(x=>N0(x.pos))),nl=sib.slice();nl[i]=o;nl[i+dir]=c;nl.forEach((x,j)=>{if(N0(x.pos)!==base+j)D().put('channels',Object.assign({},x,{pos:base+j}))})},
  /* ---------- roles & permissions ---------- */
  roleCmp:(a,b)=>(b.pos-a.pos)||String(a.id).localeCompare(String(b.id)),
  roles:sid=>D().where('roles',r=>r.serverId===sid).sort(Store.roleCmp),
  role:id=>D().get('roles',id),
  memberRoles(sid,u){const m=Store.member(sid,u);if(!m)return[];return Store.roles(sid).filter(r=>(m.roles||[]).includes(r.id))},
  topPos(sid,u){const s=Store.server(sid);if(s&&s.ownerId===u)return 9999;return Math.max(0,...Store.memberRoles(sid,u).map(r=>r.pos))},
  /* Permission math. A role NAME never grants anything; only perms flags / ownership do. */
  perms(sid,u){
    const s=Store.server(sid),m=Store.member(sid,u),all={};
    if(!s||!m)return all;
    if(s.ownerId===u){Store.ALLP().forEach(k=>all[k]=true);return all}
    const rs=[Store.role(everyoneId(sid))].concat(Store.memberRoles(sid,u)).filter(Boolean);
    rs.forEach(r=>Object.entries(r.perms||{}).forEach(([k,v])=>{if(v)all[k]=true}));
    if(all.administrator)Store.ALLP().forEach(k=>all[k]=true);
    return all;
  },
  ALLP:()=>ICH.Catalog.ALL_PERMS,
  can:(sid,u,p)=>!!Store.perms(sid,u)[p],
  isAdmin:(sid,u)=>Store.can(sid,u,'administrator'),
  canManageMember(sid,actor,target){if(actor===target)return false;const s=Store.server(sid);if(s&&s.ownerId===target)return false;return Store.topPos(sid,actor)>Store.topPos(sid,target)},
  createRole(sid,p){if(!Store.can(sid,Store.meId(),'manageRoles'))return fail('You need Manage Roles.');
    const rs=Store.roles(sid).filter(r=>r.pos>0),me=Store.topPos(sid,Store.meId());
    const r=Object.assign({id:'r:'+sid+':'+uid('r')/* v1.21.9: the id the database gives it back with (was listed twice) */,serverId:sid,name:'new role',color:'#99aab5',pos:1,hoist:false,desc:'',perms:{}},p||{});
    /* v1.21.9: new roles go just above @everyone; the others are renumbered once, in order (ties used to swap at random) */
    r.pos=1;rs.slice().sort(Store.roleCmp).reverse().forEach((x,i)=>{if(x.pos!==i+2)D().put('roles',Object.assign({},x,{pos:i+2}))});
    D().put('roles',r);Store.logMod(sid,'role_create',Store.meId(),'Created role '+r.name);return ok({role:r})},
  updateRole(id,p){const r=Store.role(id);if(!r)return fail('Gone');const me=Store.meId();if(!Store.can(r.serverId,me,'manageRoles'))return fail('You need Manage Roles.');
    const s=Store.server(r.serverId);if(s.ownerId!==me&&r.pos>0&&r.pos>=Store.topPos(r.serverId,me))return fail('That role is above your highest role.');
    if(p.perms&&p.perms.administrator&&!(r.perms||{}).administrator&&!Store.isAdmin(r.serverId,me))return fail('Only an Administrator can grant Administrator.');
    D().put('roles',Object.assign({},r,p));Store.logMod(r.serverId,'role_update',me,'Edited role '+(p.name||r.name));return ok()},
  deleteRole(id){const r=Store.role(id);if(!r||r.pos===0)return fail('Can\u2019t delete this role.');const me=Store.meId();if(!Store.can(r.serverId,me,'manageRoles'))return fail('You need Manage Roles.');
    const s=Store.server(r.serverId);if(s.ownerId!==me&&r.pos>=Store.topPos(r.serverId,me))return fail('That role is above your highest role.');
    Store.membersOf(r.serverId).forEach(m=>{if((m.roles||[]).includes(id))D().put('members',Object.assign({},m,{roles:m.roles.filter(x=>x!==id)}))});
    D().del('roles',id);Store.logMod(r.serverId,'role_delete',me,'Deleted role '+r.name);return ok()},
  moveRole(id,dir){const r=Store.role(id);if(!r||r.pos===0)return fail('x');const me=Store.meId(),sid=r.serverId;if(!Store.can(sid,me,'manageRoles'))return fail('You need Manage Roles.');
    const l=Store.roles(sid).filter(x=>x.pos>0),i=l.findIndex(x=>x.id===id),o=l[i-dir];if(!o)return fail('x');
    const s=Store.server(sid);if(s.ownerId!==me&&(r.pos>=Store.topPos(sid,me)||o.pos>=Store.topPos(sid,me)))return fail('Hierarchy: can\u2019t move roles at or above your own.');
    /* v1.21.9: swap the two in the list, then number everything top to bottom (n … 1). Swapping two equal numbers did nothing before. */
    const nl=l.slice();nl[i]=o;nl[i-dir]=r;const n=nl.length;nl.forEach((x,j)=>{const want=n-j;if(x.pos!==want)D().put('roles',Object.assign({},x,{pos:want}))});return ok()},
  assignRole(sid,u,rid,on){const me=Store.meId();if(!Store.can(sid,me,'manageRoles'))return fail('You need Manage Roles.');
    const r=Store.role(rid),m=Store.member(sid,u);if(!r||!m)return fail('Gone');
    if(Store.server(sid).ownerId!==me&&r.pos>=Store.topPos(sid,me))return fail('That role is above your highest role.');
    if((r.perms||{}).administrator&&!Store.isAdmin(sid,me))return fail('Only an Administrator can assign a role with Administrator.');
    const l=new Set(m.roles||[]);on?l.add(rid):l.delete(rid);D().put('members',Object.assign({},m,{roles:[...l]}));
    Store.logMod(sid,on?'role_add':'role_remove',u,(on?'Added ':'Removed ')+r.name);return ok()},
  /* ---------- moderation: ALL server scoped ---------- */
  isBanned:(sid,u)=>{const b=D().get('bans',sid+':'+u);return !!b&&(!b.until||b.until>now())},
  ban:(sid,u)=>D().get('bans',sid+':'+u),
  bans:sid=>D().where('bans',b=>b.serverId===sid).sort((a,b)=>b.at-a.at),
  isMuted(sid,u){const m=D().get('mutes',sid+':'+u);return !!m&&(!m.until||m.until>now())},
  mute:(sid,u)=>D().get('mutes',sid+':'+u),
  mutes:sid=>D().where('mutes',m=>m.serverId===sid&&(!m.until||m.until>now())),
  logMod(sid,type,target,detail){D().put('modLog',{id:uid('l'),serverId:sid,type,actor:Store.meId(),target,detail,at:now()})},
  modLog:sid=>D().where('modLog',l=>l.serverId===sid).sort((a,b)=>b.at-a.at),
  _modGuard(sid,target,perm){const me=Store.meId();if(!Store.can(sid,me,perm))return fail('You don\u2019t have permission ('+perm+').');
    if(!Store.canManageMember(sid,me,target))return fail('You can\u2019t moderate this member (hierarchy / owner / self).');return null},
  muteMember(sid,target,{reason,ms}={}){const g=Store._modGuard(sid,target,'timeout');if(g)return g;
    D().put('mutes',{id:sid+':'+target,serverId:sid,userId:target,by:Store.meId(),reason:reason||'',at:now(),until:ms?now()+ms:null});
    Store.logMod(sid,'mute',target,reason||'Muted in this server');return ok()},
  unmuteMember(sid,target){if(!Store.can(sid,Store.meId(),'timeout'))return fail('No permission.');D().del('mutes',sid+':'+target);Store.logMod(sid,'unmute',target,'Unmuted');return ok()},
  /* Ban removes membership of THIS server only. It never touches users/ or any other server. */
  banMember(sid,target,{reason,ms,evasion}={}){const g=Store._modGuard(sid,target,'ban');if(g)return g;
    D().put('bans',{id:sid+':'+target,serverId:sid,userId:target,by:Store.meId(),reason:reason||'',at:now(),until:ms?now()+ms:null,evasionHash:evasion?'h_'+ICH.hash(sid+target).toString(16):null});
    D().del('members',sid+':'+target);D().del('mutes',sid+':'+target);Store.logMod(sid,'ban',target,reason||'Banned from this server');return ok()},
  unbanMember(sid,target){if(!Store.can(sid,Store.meId(),'ban'))return fail('You need Ban Members.');D().del('bans',sid+':'+target);Store.logMod(sid,'unban',target,'Unbanned');return ok()},
  kickMember(sid,target){const g=Store._modGuard(sid,target,'kick');if(g)return g;D().del('members',sid+':'+target);Store.logMod(sid,'kick',target,'Kicked');return ok()},
  setNick(sid,u,nick){const m=Store.member(sid,u),me=Store.meId();if(!m)return fail('Gone');
    const allowed=(u===me&&Store.can(sid,me,'changeNickname'))||(Store.can(sid,me,'manageNicknames')&&(u===me||Store.canManageMember(sid,me,u)));if(!allowed)return fail('No permission to change this nickname.');
    D().put('members',Object.assign({},m,{nick:nick.slice(0,32)}));return ok()},
  /* ---------- invites ---------- */
  invites:sid=>D().where('invites',i=>i.serverId===sid).sort((a,b)=>b.at-a.at),
  createInvite(sid,{ms,max}={}){if(!Store.can(sid,Store.meId(),'createInvite'))return fail('You need Create Invite.');
    const code=Math.random().toString(36).slice(2,10);const inv={id:code,serverId:sid,code,by:Store.meId(),at:now(),exp:ms?now()+ms:null,max:max||0,uses:0};
    D().put('invites',inv);return ok({invite:inv})},
  deleteInvite(code){return D().del('invites',code)},
  previewInvite(raw){
    const code=String(raw||'').trim().split('/').pop().replace(/[^a-z0-9]/gi,'');const inv=D().get('invites',code);
    if(!inv)return {state:'invalid'};const s=Store.server(inv.serverId);if(!s)return {state:'invalid'};
    const base={invite:inv,server:s,members:Store.membersOf(s.id).length};
    if(inv.exp&&inv.exp<now())return Object.assign({state:'expired'},base);
    if(inv.max&&inv.uses>=inv.max)return Object.assign({state:'maxed'},base);
    if(Store.isBanned(s.id,Store.meId()))return Object.assign({state:'banned',ban:Store.ban(s.id,Store.meId())},base);
    if(Store.isMember(s.id,Store.meId()))return Object.assign({state:'member'},base);
    return Object.assign({state:'ok'},base);
  },
  joinByInvite(raw){const p=Store.previewInvite(raw);if(p.state!=='ok')return Object.assign(fail('Cannot join: '+p.state),{state:p.state});
    const sid=p.server.id,me=Store.meId();D().put('invites',Object.assign({},p.invite,{uses:p.invite.uses+1}));
    D().put('members',{id:sid+':'+me,serverId:sid,userId:me,roles:[],nick:'',joinedAt:now(),via:p.invite.code});
    Store.logMod(sid,'join',me,'Joined via invite '+p.invite.code);return ok({server:p.server})},
  joinPublic(sid){const s=Store.server(sid),me=Store.meId();if(!s)return fail('Gone');if(Store.isBanned(sid,me))return Object.assign(fail('banned'),{state:'banned'});
    if(Store.isMember(sid,me))return ok({server:s});D().put('members',{id:sid+':'+me,serverId:sid,userId:me,roles:[],nick:'',joinedAt:now()});return ok({server:s})},
  discoverable:()=>D().all('servers').filter(s=>s.community),
  /* ---------- platform owner (separate from any server power) ---------- */
  ownerDeleteAccount(actor,target){
    if(!Store.isOwner(actor))return fail('Only ICH owners can delete accounts.');
    const t=Store.user(target);if(!t)return fail('No such account.');
    if(Store.isOwner(target)&&D().all('owners').length<=1)return fail('You cannot delete the last remaining owner.');
    D().put('users',Object.assign({},t,{deleted:true,deletedBy:actor,deletedAt:now(),display:'Deleted User',username:'deleted_'+ICH.hash(target).toString(16),bio:'',status:'offline'}));
    D().put('modLog',{id:uid('l'),serverId:'platform',type:'account_delete',actor,target,detail:'Owner deleted account (simulated)',at:now()});
    return ok()},
  /* ---------- wallet / shop ---------- */
  orbs(){const w=D().get('wallet',Store.meId());return w?w.orbs:0},
  addOrbs(n,why){const id=Store.meId(),w=D().get('wallet',id)||{id,orbs:0,history:[]};D().put('wallet',{id,orbs:w.orbs+n,history:[{at:now(),n,why}].concat(w.history||[]).slice(0,50)})},
  owns:itemId=>!!D().get('inventory',Store.meId()+':'+itemId),
  inventory:()=>D().all('inventory').filter(i=>i.userId===Store.meId()),
  purchase(item){
    if(Store.owns(item.id))return fail('You already own this.');
    const cost=item.orbPrice;if(cost==null)return fail('This item is demo-only (no real payments in Phase 1).');
    if(Store.orbs()<cost)return fail('Not enough Orbs.');
    Store.addOrbs(-cost,'Bought '+item.name);D().put('inventory',{id:Store.meId()+':'+item.id,userId:Store.meId(),itemId:item.id,at:now(),type:item.type});return ok()},
  grantDemoItem(item){if(Store.owns(item.id))return fail('You already own this.');D().put('inventory',{id:Store.meId()+':'+item.id,userId:Store.meId(),itemId:item.id,at:now(),type:item.type,simulated:true});return ok()},
  isFav:id=>!!D().get('favorites',Store.meId()+':'+id),
  toggleFav(id){const k=Store.meId()+':'+id;Store.isFav(id)?D().del('favorites',k):D().put('favorites',{id:k,userId:Store.meId(),itemId:id,at:now()})},
  favs:()=>D().all('favorites').filter(f=>f.userId===Store.meId()).map(f=>f.itemId),
  /* ---------- quests ---------- */
  questRow:id=>D().get('quests',Store.meId()+':'+id)||{id:Store.meId()+':'+id,questId:id,userId:Store.meId(),progress:0,claimed:false},
  track(ev,n){if(!ICH.QUESTS_ENABLED)return;n=n||1;ICH.QUESTS&&ICH.QUESTS.forEach(q=>{if(q.event!==ev)return;const r=Store.questRow(q.id);if(r.claimed||r.progress>=q.goal)return;
    D().put('quests',Object.assign({},r,{progress:Math.min(q.goal,r.progress+n)}));
    if(r.progress+n>=q.goal)Store.notify(Store.meId(),{kind:'quest',text:'Quest complete: '+q.title+'. Claim your '+q.reward+' Orbs.'})})},
  claimQuest(id){if(!ICH.QUESTS_ENABLED)return fail('Quests are coming soon.');const q=ICH.QUESTS.find(x=>x.id===id),r=Store.questRow(id);if(r.claimed)return fail('Already claimed.');if(r.progress<q.goal)return fail('Not finished yet.');
    D().put('quests',Object.assign({},r,{claimed:true,claimedAt:now()}));Store.addOrbs(q.reward,'Quest: '+q.title);return ok()},
  /* ---------- Favorites (v1.2: the star in the server rail). Persisted per account in settings ('favs'). ---------- */
  favorites(){return Store.pref('favs',[]).filter(f=>f.kind==='dm'?(()=>{const d=D().get('dms',f.id);return d&&d.members.includes(Store.meId())})():(()=>{const c=D().get('channels',f.id);return c&&c.type!=='category'&&Store.isMember(c.serverId,Store.meId())&&!Store.isBanned(c.serverId,Store.meId())})())},
  isFavorite:id=>Store.pref('favs',[]).some(f=>f.id===id),
  toggleFavorite(kind,id){if(kind!=='dm'&&kind!=='channel')return fail('Only DMs and channels can be favorited.');
    const l=Store.pref('favs',[]),on=l.some(f=>f.id===id);
    if(!on){if(kind==='dm'){const d=D().get('dms',id);if(!d||!d.members.includes(Store.meId()))return fail('Unknown conversation.')}else{const c=D().get('channels',id);if(!c||c.type==='category')return fail('Unknown channel.')}}
    Store.setPref('favs',on?l.filter(f=>f.id!==id):l.concat({kind,id,at:now()}));return ok({on:!on})},
  favoritesUnread(){return Store.favorites().reduce((n,f)=>n+(f.kind==='dm'||(Store.channel(f.id)||{}).type!=='voice'?Store.unreadCount(f.id):0),0)},
  /* ---------- server nav panels (v1.2): events, channel visibility, boosts ---------- */
  events:sid=>D().where('events',e=>e.serverId===sid).sort((a,b)=>a.at-b.at),
  createEvent(sid,{name,at,desc,channelId,location}){const me=Store.meId();if(!Store.can(sid,me,'manageEvents'))return fail('You need Manage Events.');
    name=String(name||'').trim();if(name.length<1||name.length>100)return fail('Event topic is required (max 100 characters).');
    at=+at;if(!at||isNaN(at))return fail('Pick a start date and time.');if(at<now()-6e4)return fail('Events must start in the future.');
    const e={id:uid('ev'),serverId:sid,name,at,desc:String(desc||'').slice(0,1000),channelId:channelId||null,location:String(location||'').slice(0,100),by:me,created:now(),interested:[me]};
    D().put('events',e);Store.logMod(sid,'event_create',me,'Created event '+name);return ok({event:e})},
  toggleInterested(id){const e=D().get('events',id),me=Store.meId();if(!e||!Store.isMember(e.serverId,me))return fail('Gone');const l=new Set(e.interested||[]);l.has(me)?l.delete(me):l.add(me);D().put('events',Object.assign({},e,{interested:[...l]}));return ok()},
  deleteEvent(id){const e=D().get('events',id);if(!e)return fail('Gone');if(e.by!==Store.meId()&&!Store.can(e.serverId,Store.meId(),'manageEvents'))return fail('You need Manage Events.');D().del('events',id);Store.logMod(e.serverId,'event_delete',Store.meId(),'Cancelled event '+e.name);return ok()},
  hiddenChannels:()=>Store.pref('hiddenCh',[]),
  setChannelHidden(id,hidden){const l=Store.hiddenChannels().filter(x=>x!==id);Store.setPref('hiddenCh',hidden?l.concat(id):l);return ok()},
  boostLevel(sid){const b=(Store.server(sid)||{}).boosts||0;return ICH.boostLv(b)},
  /* ---------- premium plans (all rules in ICH.Entitlements) ---------- */
  plan:u=>ICH.Entitlements.plan(u||Store.meId()),
  hasPerk:(perk,u)=>ICH.Entitlements.has(u||Store.meId(),perk),
  limit:(key,u)=>ICH.Entitlements.limit(u||Store.meId(),key),
  canUsePreviewToggle(){return Store.isOwner(Store.meId())||D().meta.get('dataMode','demo')==='demo'},
  setPreviewPlan(tier){if(!Store.canUsePreviewToggle())return fail('Only owners can use the preview plan toggle.');const me=Store.meId();
    if(!tier){const r=ICH.Entitlements.row(me);if(r&&r.source!=='preview-toggle')return fail('This plan didn’t come from the preview toggle.');return ICH.Entitlements.revoke(me)}
    return ICH.Entitlements.grant(me,tier,'preview-toggle')},
  /* ---------- notifications ---------- */
  notify(userId,{kind,text,link}){D().put('notifications',{id:uid('n'),userId,kind,text,link:link||null,at:now(),read:false})},
  notifications:()=>D().where('notifications',n=>n.userId===Store.meId()).sort((a,b)=>b.at-a.at),
  markNotifsRead(){Store.notifications().forEach(n=>{if(!n.read)D().put('notifications',Object.assign({},n,{read:true}))})},
  unreadNotifs:()=>Store.notifications().filter(n=>!n.read).length,
  note:t=>{const r=D().get('notes',Store.meId()+':'+t);return r?r.text:''},
  setNote:(t,text)=>D().put('notes',{id:Store.meId()+':'+t,text}),
};
ICH.Store=Store;
})();
