/* js/features/xmas-fb.js - v1.13 Winterfest on Firebase alone (no backend).
 * The page works out each reward and writes it in ONE database write; the rules (tools/xmas_rules.py) check every
 * write: chat Snowflakes only for a real message you just sent, one login reward a day, fixed quest / weekly / door /
 * snowball amounts with their limits, tier claims against the reward table, Orbs and items only together with a valid
 * claim / door / Secret Santa opening. Each kind of reward is its own write (the rules check one thing at a time).
 * State: xmas/u/<id> = flat, rule-checked numbers (see NUMS) + x (display-only counters for quest progress).
 * Used by js/features/xmas.js when there's no backend (ICH.Guard.off()). */
(function(){
'use strict';
const ICH=window.ICH,X=ICH.XMAS,E=X&&X.EVENT;if(!X)return;
const S=()=>ICH.Store,R=()=>ICH.Remote,G=()=>ICH.Guard;
const num=v=>Number.isFinite(+v)?+v:0;
const NUMS=['sf','sc','ca','cd','cn','xw','sl','ld','st','fz','sq','qd','qn','sw','wk','wn','sm','mw','sb','sbd','sbn','sd','dt','ss','sg','ct','ww','wb','sh','ha','hd','hn'];
const SRC=['sc','sl','sq','sw','sm','sb','ss','sd','sg','sh'];
const SV={'.sv':'timestamp'};
const FB={u:null,raw:null,gold:false,cfgo:{},hits:{},mt:{},santa:{},queue:Promise.resolve(),started:false,me:null,lbh:false,removed:null};
ICH.XmasFB=FB;
const meId=()=>S()&&S().meId&&S().meId();
FB.on=()=>ICH.MODE==='online'&&!!(G()&&G().off&&G().off());
const now=()=>Date.now()+(+(R()&&R().skew)||0);
const dayN=t=>X.dayKey(t),weekN=t=>X.weekKey(t);
const live=()=>({start:num(FB.cfgo.start)||E.start,end:num(FB.cfgo.end)||E.end,paused:FB.cfgo.paused===true});
const phase=()=>X.phase(now(),live());
const isLive=()=>phase()==='live'&&!live().paused;
const OFFS=()=>ICH.CONFIG.OFFICIAL_SERVER||'ich';
const h32=s=>{let x=2166136261;for(let i=0;i<s.length;i++){x^=s.charCodeAt(i);x=Math.imul(x,16777619)}return (x>>>0)/4294967296};
const denied=e=>/denied|permission/i.test(String(e&&(e.code||e.message)||''));

/* ---------------- the reward table (written once by 3000's page; the rules read it) ---------------- */
function table(){const rw={};const conv=(r,need)=>{if(!r)return null;const o={need};if(r.o)o.o=r.o;if(r.fz)o.fz=r.fz;if(r.i){o.i=r.i;if(r.i==='bd_wf26')o.b='wf26'}return o};
  for(let n=1;n<=E.pass.tiers+E.pass.bonusTiers;n++){const c=conv(X.rewardOf('f',n),X.needFor(n));if(c)rw['f'+n]=c}
  for(let n=1;n<=E.pass.tiers;n++){const c=conv(X.rewardOf('g',n),X.needFor(n));if(c)rw['g'+n]=c}
  for(let d=1;d<=E.advent.doors;d++)rw['d'+d]=Object.assign({at:X.ct(2026,12,d,0,0)},d>=E.advent.specialFrom?{orn:true}:{});
  /* the event themes, so the rules let their owners wear them without Nitro */
  rw.thc={};Object.entries(X.ITEMS).forEach(([id,it])=>{if(it.type==='th'&&it.grad)rw.thc[it.grad.slice(0,2).join(',').replace(/#/g,'').replace(',','_')]=id});
  rw.v=E.id+'-'+Math.round(h32(JSON.stringify(rw))*1e9);return rw}
FB.table=table;
async function seedTable(){if(meId()!==String(ICH.SUPER_ID||'3000'))return;const t=table();let v=null;try{v=await R().getT('xmas/rw/v',8000)}catch(_){}
  if(v!==t.v){try{await R().update({'xmas/rw':t})}catch(e){console.warn('[xmas] reward table',e)}}
  /* v1.14: the site owner has every Winterfest item in their inventory (their Pass level is left as it is) */
  try{const me=meId(),inv=(await R().getT('ich2/inventory/'+me,10000))||{},up={};
    Object.entries(X.ITEMS).forEach(([id,it])=>{if(!inv[id])up['ich2/inventory/'+me+'/'+id]={at:Date.now(),type:it.type,ev:E.id,src:'owner'}});
    if((await R().getT('ich2/users/'+me+'/badges/wf26',8000))!=='wf26')up['ich2/users/'+me+'/badges/wf26']='wf26';
    if(Object.keys(up).length)await R().update(up)}catch(e){console.warn('[xmas] owner items',e)}}

/* ---------------- state ---------------- */
function base(){const u=JSON.parse(JSON.stringify(FB.raw||{}));NUMS.forEach(k=>{u[k]=num(u[k])});['cls','drs','mbs'].forEach(k=>{if(typeof u[k]!=='string')u[k]=','});
  u.x=u.x&&typeof u.x==='object'?u.x:{};delete u.ol;return u}   /* ol only rides along with the write that adds Orbs */
function roll(u,t){const x=u.x,d=dayN(t),w=weekN(t);
  if(!x.c||x.c.d!==d)x.c={d,all:0,gen:0,win:0,rep:0,gif:0,rx:0,other:0,poll:0,spin:0,promote:0,emo:0,claims:0};
  x.c.ch=x.c.ch||[];x.c.tg=x.c.tg||[];
  if(!x.q||x.q.d!==d){const ids=X.DAILY.filter(q=>q.id!=='door'||X.adventToday(t)).map(q=>q.id).sort((a,b)=>h32(meId()+':'+d+':'+a)-h32(meId()+':'+d+':'+b)).slice(0,E.quests.perDay);x.q={d,ids,done:{}}}
  if(!x.wq||x.wq.w!==w)x.wq={w,done:{},qn:0,hits:0,msgs:0,doors:0,rx:0,days:{}};
  /* Firebase drops empty objects and arrays: put them back */
  x.q.done=x.q.done||{};x.q.ids=x.q.ids||[];x.wq.done=x.wq.done||{};x.wq.days=x.wq.days||{};['qn','hits','msgs','doors','rx','hourly','claims'].forEach(k=>{x.wq[k]=num(x.wq[k])});x.wq.days[d]=1;
  if(u.ww!==w){u.ww=w;u.wb=num(FB.raw&&FB.raw.sf)}   /* the weekly board counts from here (the rules check wb = the old total) */
  return u}
const sum=u=>SRC.reduce((a,k)=>a+num(u[k]),0);
/* the page's view of my progress (same shape the backend used to send) */
function rich(){const u=base(),t=now(),d=dayN(t),x=u.x,cl={f:{},g:{}};
  u.cls.split(',').filter(Boolean).forEach(k=>{cl[k[0]]=cl[k[0]]||{};cl[k[0]][+k.slice(1)]=1});
  const hits=Object.entries(FB.hits||{}).map(([id,at])=>[id,num(at)]).sort((a,b)=>a[1]-b[1]);
  return {sf:num(u.sf),st:{n:u.st,fz:u.fz,last:u.ld||null},cl,adv:x.adv||{},hide:FB.lbh,noSnow:x.noSnow===true,
    c:Object.assign({sf:u.cd===d?u.cn:0},x.c&&x.c.d===d?x.c:{d}),q:x.q&&x.q.d===d?Object.assign({p:{}},x.q):null,
    wq:x.wq&&x.wq.w===weekN(t)?Object.assign({p:{rx20:num(x.wq.rx)}},x.wq):null,
    sb:{t:u.sb,h:hits.length,d:u.sbd,n:u.sbd===d?u.sbn:0,last:u.sbt||{}},sbr:hits.slice(-8),ev:x.ev||[],
    hourly:{last:u.ha,today:u.hd===d?u.hn:0,next:u.ha?u.ha+E.hourly.gapMs:0},drs:u.drs}}
FB.rich=rich;
/* one write at a time, in order; each builds on the last confirmed state */
function enqueue(fn){const p=FB.queue.then(fn,fn);FB.queue=p.catch(()=>{});return p}
async function commit(u,extra,lbToo){const me=meId(),w=weekN(now());u.sf=sum(u);
  const up=Object.assign({['xmas/u/'+me]:u},extra||{});
  if(lbToo!==false){up['xmas/lb/'+me]=u.sf;up['xmas/lbw/'+w+'/'+me]=u.sf-u.wb;up['xmas/lbs/'+me]=num(u.sb)}
  await R().update(up);
  /* the exact server timestamps matter (the rules compare them), so read the state back rather than guessing */
  try{const v=await R().getT('xmas/u/'+me,8000);FB.raw=v&&typeof v==='object'?v:FB.raw}catch(_){}
  FB.push();return true}
const ev=(u,n,src)=>{u.x.ev=(u.x.ev||[]).concat([[Date.now(),n,src]]).slice(-12)};
async function orbsNode(){const me=meId();let o=null;try{o=await R().getT('ich2/orbs/'+me,8000)}catch(_){}return o&&typeof o==='object'?o:{n:0}}

/* ---------------- earning ---------------- */
async function login(){if(!isLive())return null;const t=now(),d=dayN(t);const u=roll(base(),t);if(u.ld===d)return null;
  const gap=u.ld?d-u.ld-1:null;if(gap===0)u.st++;else if(gap>0&&gap<=u.fz){u.fz-=gap;u.st++}else u.st=1;u.ld=d;
  const amt=X.loginSf(u.st);u.sl+=amt;ev(u,amt,'login');await commit(u);return amt}
const ICH_CHAN=c=>c&&c.serverId===OFFS();
/* after a message is sent: count it (if it qualifies) once it's really in the database */
async function onSend(m){if(!FB.started||!m||!m.id||!m.chId)return;const c=S().channel&&S().channel(m.chId);if(!c)return;
  const key=String(m.chId),ref=key+'/'+m.id;let tries=0;
  while(tries++<12){let s=null;try{s=await R().getT('messages/'+ref+'/senderId',6000)}catch(_){}if(s!=null)break;await new Promise(r=>setTimeout(r,500))}
  return enqueue(async()=>{const t=now(),u=roll(base(),t),x=u.x,cc=x.c;
    if(!ICH_CHAN(c)){if(c.serverId){cc.other++;await commit(u,null,false)}return}
    cc.all++;if(!cc.ch.includes(key))cc.ch.push(key);if(/:wf[a-z]{2,14}:/.test(m.text||''))cc.emo=1;if(c.name==='general'||key==='global')cc.gen++;if(key==='winter')cc.win++;if(m.replyTo)cc.rep++;if((m.attach||[]).some(a=>a.type==='gif'))cc.gif++;if(key==='promote')cc.promote=1;
    const norm=X.normText(m.text||''),rep=!!norm&&(x.h5||[]).includes(norm);if(norm)x.h5=[norm].concat(x.h5||[]).slice(0,5);
    const d=dayN(t),cn=u.cd===d?u.cn:0;let extra=null;
    if(isLive()&&E.chat.channels.includes(key)&&!rep&&X.realWords(m.text)>=E.chat.minWords&&t-u.ca>=E.chat.gapMs+1500&&cn<E.chat.dailyCap){
      u.sc+=E.chat.perMsg;u.ca=SV;u.cn=cn+E.chat.perMsg;u.cd=d;u.xw=weekN(t);u.cm=ref;x.wq.msgs++;ev(u,E.chat.perMsg,'chat');
      extra={['xmas/mt/'+weekN(t)+'/'+meId()]:num(FB.mt[meId()])+E.chat.perMsg}}
    try{await commit(u,extra)}catch(e){if(extra&&denied(e)){/* not counted after all (timing / the rules said no): keep the counters */const v=roll(base(),t);v.x=x;await commit(v,null,false).catch(()=>{})}}
    await settle()})}
FB.onSend=onSend;
function qProgress(u,id,t){const x=u.x,c=x.c||{},d=dayN(t);
  switch(id){case 'gen10':return c.gen;case 'winter5':return c.win;case 'reply':return c.rep;case 'gif':return c.gif;case 'react5':return c.rx;case 'poll':return c.poll;case 'spin':return c.spin;
    case 'otherhi':return c.other;case 'promote':return c.promote;case 'snow3':return u.sbd===d?u.sbn:0;case 'door':{const n=X.adventToday(t);return n&&u.drs.includes(','+n+',')?1:0}
    case 'hourly3':return u.hd===d?u.hn:0;case 'chat20':return u.cd===d?u.cn:0;case 'chans2':return (c.ch||[]).length;case 'snowpals2':return (c.tg||[]).length;
    case 'emoji1':return c.emo;case 'claim1':return c.claims;case 'wear1':return wearing()?1:0}return 0}
/* wearing any Winterfest cosmetic right now */
function wearing(){const me=S().me&&S().me();if(!me)return false;return ['deco','nameplate','effect','frame','nameStyle','bubble'].some(k=>/^wf/.test(String(me[k]||'')))||(Array.isArray(me.themeColors)&&Object.values(X.ITEMS).some(it=>it.type==='th'&&it.grad&&it.grad[0]===me.themeColors[0]))}
function wProgress(u,id,t){const w=u.x.wq||{};
  switch(id){case 'days5':return Object.keys(w.days||{}).length;case 'streak7':return u.ld>=dayN(t)-1?u.st:0;case 'quests8':return w.qn;case 'snow15':return w.hits;
    case 'msgs100':return Math.round(num(w.msgs));case 'doors5':return w.doors;case 'rx20':return w.rx;case 'hourly20':return w.hourly;case 'claims6':return w.claims}return 0}
FB.qProgress=(id)=>{const u=roll(base(),now());return num(qProgress(u,id,now()))};
/* finished quests / weekly challenges / meter steps: one write each */
async function settle(){if(!isLive())return [];const out=[];
  for(let i=0;i<6;i++){const t=now(),u=roll(base(),t),x=u.x,d=dayN(t);let did=false;
    for(const id of x.q.ids){const q=X.DAILY.find(z=>z.id===id);if(x.q.done[id]||num(qProgress(u,id,t))<q.n)continue;
      x.q.done[id]=t;x.wq.qn++;u.sq+=E.quests.sf;u.qn=u.qd===d?u.qn+1:1;u.qd=d;ev(u,E.quests.sf,'quest');
      try{await commit(u);out.push(['quest',id])}catch(e){x.q.done[id]=-1}did=true;break}
    if(did)continue;
    for(const q of X.weeklyFor(weekN(t))){if(x.wq.done[q.id]||num(wProgress(u,q.id,t))<q.n)continue;
      x.wq.done[q.id]=t;u.sw+=E.quests.weeklySf;u.wn=u.wk===weekN(t)?u.wn+1:1;u.wk=weekN(t);ev(u,E.quests.weeklySf,'weekly');
      try{await commit(u);out.push(['weekly',q.id])}catch(e){}did=true;break}
    if(did)continue;
    /* Snowball Meter: everyone's chat this week (sum of xmas/mt/<week>); bonus to people who chatted this week */
    const w=weekN(t),tot=meterTotal(),pct=tot/E.meter.goal*100,active=u.cd>=w*7-3;
    if(active)for(let s=1;s<=E.meter.steps.length;s++){const [p,amt]=E.meter.steps[s-1],k=w+'_'+s;if(pct<p||u.mbs.includes(','+k+','))continue;
      u.mbs+=k+',';u.mk=k;u.mw=w;u.sm+=amt;ev(u,amt,'meter');try{await commit(u);out.push(['meter',k])}catch(e){}did=true;break}
    if(!did)break}
  return out}
function meterTotal(){return Object.values(FB.mt||{}).reduce((a,v)=>a+num(v),0)/E.chat.perMsg}   /* one meter point per counted message */
FB.meterTotal=meterTotal;

/* ---------------- claims ---------------- */
const RW=()=>FB.rw||(FB.rw=table());
function goldHere(){const me=meId();if(me===String(ICH.SUPER_ID||'3000'))return true;if(FB.gold)return true;try{const r=ICH.Entitlements&&ICH.Entitlements.row(me);return !!(r&&r.tier==='nitro'&&!r.until)}catch(_){return false}}
FB.goldHere=goldHere;
function claimable(){const u=base(),tier=X.tierOf(u.sf),out=[],gold=goldHere();
  for(let n=1;n<=tier;n++){if(RW()['f'+n]&&!u.cls.includes(',f'+n+','))out.push('f'+n);if(gold&&RW()['g'+n]&&!u.cls.includes(',g'+n+','))out.push('g'+n)}return out}
FB.claimable=claimable;
async function claimOne(k){const t=now(),u=roll(base(),t),rw=RW()[k],me=meId();if(!rw)return {ok:false,reason:'locked'};
  if(u.cls.includes(','+k+','))return {ok:false,reason:'claimed'};if(u.sf<rw.need)return {ok:false,reason:'locked'};if(k[0]==='g'&&!goldHere())return {ok:false,reason:'gold'};
  if(phase()==='over')return {ok:false,reason:'over'};
  u.cls+=k+',';u.ck=k;u.ct=SV;u.x.c.claims=num(u.x.c.claims)+1;u.x.wq.claims=num(u.x.wq.claims)+1;const extra={};if(rw.fz)u.fz++;
  if(rw.o){const o=await orbsNode();u.ol={at:SV,n:rw.o,k};extra['ich2/orbs/'+me]=Object.assign({n:num(o.n)+rw.o,last:'xmas'},o.spinAt!=null?{spinAt:o.spinAt}:{})}
  if(rw.i){const it=X.ITEMS[rw.i]||{};extra['ich2/inventory/'+me+'/'+rw.i]={at:Date.now(),type:it.type||'event',ev:E.id,src:'pass'};if(rw.b)extra['ich2/users/'+me+'/badges/'+rw.b]=rw.b}
  try{await commit(u,extra,false)}catch(e){return {ok:false,reason:denied(e)?'refused':'offline',offline:!denied(e)}}
  syncWallet(extra['ich2/orbs/'+me]);settle().catch(()=>{});return {ok:true,got:[{track:k[0],tier:+k.slice(1),rw:X.rewardOf(k[0],+k.slice(1))}]}}
/* the hourly gift */
async function hourly(){if(!isLive())return {ok:false,reason:live().paused?'paused':'over'};const t=now(),u=roll(base(),t),d=dayN(t),n=u.hd===d?u.hn:0;
  if(n>=E.hourly.perDay)return {ok:false,reason:'hcap',msg:'That’s all '+E.hourly.perDay+' hourly gifts for today. More tomorrow!'};
  if(u.ha&&t-u.ha<E.hourly.gapMs){const m=Math.ceil((u.ha+E.hourly.gapMs-t)/6e4);return {ok:false,reason:'hwait',msg:'Your next gift is ready in '+m+' minute'+(m===1?'':'s')+'.'}}
  u.sh+=E.hourly.sf;u.ha=SV;u.hd=d;u.hn=n+1;u.x.wq.hourly=num(u.x.wq.hourly)+1;ev(u,E.hourly.sf,'hourly');
  try{await commit(u)}catch(e){return {ok:false,reason:denied(e)?'hwait':'offline',msg:denied(e)?'Not quite yet. Try again in a minute.':null}}
  await settle();return {ok:true,hourly:{sf:E.hourly.sf,n:n+1}}}
function syncWallet(o){if(!o)return;const me=meId(),w=ICH.Orbs?ICH.Orbs.wallet():null;if(w)try{ICH.IDB.put('wallet',Object.assign({},w,{id:me,orbs:o.n}))}catch(_){}}

/* ---------------- Advent ---------------- */
async function openDoor(n){if(!isLive())return {ok:false,reason:live().paused?'paused':'over'};const t=now(),u=roll(base(),t),me=meId();n=+n;
  const diff=dayN(t)-X.doorDay(n);if(!(n>=1&&n<=E.advent.doors))return {ok:false,reason:'early'};if(diff<0)return {ok:false,reason:'early'};if(diff>E.advent.missedDays)return {ok:false,reason:'missed'};
  if(u.drs.includes(','+n+','))return {ok:false,reason:'opened'};
  const r=Math.random(),adv=u.x.adv=u.x.adv||{};let k,v;
  if(n>=E.advent.specialFrom&&!Object.values(adv).some(a=>a.i==='fr_wfornament')){k='i';v='fr_wfornament'}
  else if(r<.4){k='o';v=E.advent.orbs[0]+Math.floor(Math.random()*(E.advent.orbs[1]-E.advent.orbs[0]+1))}
  else if(r<.8){k='s';v=E.advent.sf[0]+Math.floor(Math.random()*(E.advent.sf[1]-E.advent.sf[0]+1))}
  else if(r<.9){k='f';v=1}else{k='i';v='em_'+X.ADVENT_EMOJI[n%X.ADVENT_EMOJI.length]}
  u.drs+=n+',';u.dl=String(n);u.dk=k;u.dv=v;u.dt=SV;u.x.wq.doors++;const extra={},prize={};
  if(k==='s'){u.sd+=v;prize.sf=v;ev(u,v,'door')}if(k==='f'){u.fz++;prize.fz=1}
  if(k==='o'){const o=await orbsNode();u.ol={at:SV,n:v,k:'d'+n};extra['ich2/orbs/'+me]=Object.assign({n:num(o.n)+v,last:'xmas'},o.spinAt!=null?{spinAt:o.spinAt}:{});prize.o=v}
  if(k==='i'){const it=X.ITEMS[v]||{};extra['ich2/inventory/'+me+'/'+v]={at:Date.now(),type:it.type||'event',ev:E.id,src:'advent'};prize.i=v}
  adv[n]=Object.assign({at:Date.now()},prize);
  try{await commit(u,extra)}catch(e){return {ok:false,reason:denied(e)?'refused':'offline'}}
  syncWallet(extra['ich2/orbs/'+me]);await settle();return {ok:true,door:n,prize}}

/* ---------------- snowballs ---------------- */
async function snowball(target){if(!isLive())return {ok:false,reason:live().paused?'paused':'over'};target=String(target);const t=now(),u=roll(base(),t),me=meId(),d=dayN(t);
  if(target===String(me))return {ok:false,reason:'target'};
  const inf=String(me)===String(ICH.SUPER_ID||'3000');/* v1.15.2: 3000 has unlimited snowballs (the rules say the same) */
  const n=u.sbd===d?u.sbn:0;if(n>=E.snow.perDay&&!inf)return {ok:false,reason:'cap',msg:'You’ve thrown all '+E.snow.perDay+' snowballs for today.'};
  const last=num((u.sbt||{})[target]);if(last&&t-last<E.snow.sameTargetMs&&!inf)return {ok:false,reason:'again',msg:'You already hit them this hour. Try someone else!'};
  if(S().iBlocked&&S().iBlocked(target))return {ok:false,reason:'blocked',msg:'You can’t throw snowballs at this person.'};
  u.sb++;u.sbn=n+1;u.sbd=d;u.sbl=target;if(!u.x.c.tg.includes(target))u.x.c.tg.push(target);u.sbt=Object.assign({},u.sbt||{},{[target]:SV});u.x.wq.hits++;ev(u,E.snow.sf,'snow');
  try{await commit(u,{['xmas/hits/'+target+'/'+me]:SV})}catch(e){return {ok:false,reason:denied(e)?'target':'offline',msg:denied(e)?'That snowball didn’t land. They may have blocked you, or you hit them recently.':null}}
  await settle();return {ok:true,hit:{id:target}}}

/* ---------------- Secret Santa ---------------- */
async function santaInfo(){const me=meId(),t=now(),r=R();const g=async p=>{try{return await r.getT(p,8000)}catch(_){return null}};
  const out={joined:(await g('xmas/santa/in/'+me))===true,signupOpen:t<=E.santa.signupEnd,paired:!!(await g('xmas/santa/paired')),signupEnd:E.santa.signupEnd,pairAt:E.santa.pairAt,openAt:E.santa.openAt,min:E.santa.min,max:E.santa.max};
  const to=await g('xmas/santa/to/'+me);if(to){const u=S().user(String(to));out.match={id:String(to),username:u?u.username:'someone'};if(!u&&r.wantUser)r.wantUser(String(to))}
  const gave=await g('xmas/santa/g/'+me);if(gave)out.gave={amt:num(gave.amt),st:'held'};
  if(t>=E.santa.openAt&&out.joined){const from=await g('xmas/santa/from/'+me),u=base();
    if(from){const gg=await g('xmas/santa/g/'+from);const fu=S().user(String(from));out.gift=gg?{amt:num(gg.amt),st:u.so?'open':'held',from:{username:fu?fu.username:'your Secret Santa'}}:{none:true};out.from=String(from)}
    out.matchOpened=to?!!(await g('xmas/santa/op/'+to)):false;out.giverPaid=!!u.sv}
  FB.santa=out;return out}
async function santaOpen(){const t=now();if(t<E.santa.openAt)return {ok:false,reason:'early'};const info=await santaInfo();if(!info.gift||info.gift.none)return {ok:false,reason:'nogift'};
  if(info.gift.st==='open')return {ok:false,reason:'opened'};const me=meId(),u=roll(base(),t),o=await orbsNode(),amt=info.gift.amt;
  u.ss+=E.santa.sf;u.so=SV;u.ol={at:SV,n:amt,k:'santa'};ev(u,E.santa.sf,'santa');
  const extra={['ich2/orbs/'+me]:Object.assign({n:num(o.n)+amt,last:'xmas'},o.spinAt!=null?{spinAt:o.spinAt}:{}),['xmas/santa/op/'+me]:SV};
  try{await commit(u,extra)}catch(e){return {ok:false,reason:'refused'}}syncWallet(extra['ich2/orbs/'+me]);await santaGiverBonus();return {ok:true,opened:{amt}}}
async function santaGiverBonus(){const info=FB.santa&&FB.santa.match?FB.santa:await santaInfo();const u=base();if(u.sv||!info.match||!info.gave||!info.matchOpened)return;
  const v=roll(base(),now());v.ss+=E.santa.sf;v.sv=SV;ev(v,E.santa.sf,'santa');try{await commit(v)}catch(_){}}
/* an owner's page pairs everyone on Dec 19 (a random loop: each person gives to the next) */
async function santaPair(){if(now()<E.santa.pairAt||!isOwner())return;const r=R();let p=null;try{p=await r.getT('xmas/santa/paired',8000)}catch(_){return}if(p)return;
  let ins={};try{ins=(await r.getT('xmas/santa/in',8000))||{}}catch(_){return}const ids=Object.keys(ins).filter(k=>ins[k]===true);
  const a=new Uint32Array(ids.length);crypto.getRandomValues(a);ids.sort((x,y)=>a[ids.indexOf(x)]-a[ids.indexOf(y)]);
  const up={'xmas/santa/paired':SV};if(ids.length>=2)ids.forEach((id,i)=>{const to=ids[(i+1)%ids.length];up['xmas/santa/to/'+id]=to;up['xmas/santa/from/'+to]=id});
  try{await r.update(up)}catch(e){console.warn('[xmas] santa pairing',e)}}
async function santaGift(amt){amt=Math.round(+amt);if(!(amt>=E.santa.min&&amt<=E.santa.max))return {ok:false,reason:'amt'};const me=meId(),o=await orbsNode();
  if(num(o.n)<amt)return {ok:false,reason:'orbs',msg:'You don’t have '+amt+' Orbs.'};
  try{await R().update({['xmas/santa/g/'+me]:{amt,at:SV},['ich2/orbs/'+me]:Object.assign({n:num(o.n)-amt,last:'santa'},o.spinAt!=null?{spinAt:o.spinAt}:{})})}
  catch(e){return {ok:false,reason:denied(e)?'refused':'offline',msg:denied(e)?'The gift was refused. You can only send one, between '+E.santa.min+' and '+E.santa.max+' Orbs, once you have a match.':null}}
  syncWallet({n:num(o.n)-amt});await santaInfo();return {ok:true}}

/* ---------------- leaderboards (read straight from the database) ---------------- */
function staffish(id){const St=S();if(String(id)===String(ICH.SUPER_ID||'3000'))return true;try{return !!(St.isOwner&&St.isOwner(id))||!!(St.isIchStaff&&St.isIchStaff(id))}catch(_){return false}}
async function top(){const r=R(),w=weekN(now());const q=async p=>{try{return (await r.getT(p,10000))||{}}catch(_){return {}}};
  const [all,wk,hits,hide,rem]=await Promise.all([q('xmas/lb'),q('xmas/lbw/'+w),q('xmas/lbs'),q('xmas/lbh'),q('xmas/removed')]);
  const keep=id=>!hide[id]&&!(rem[id]&&(rem[id].lb||rem[id].event))&&!staffish(id);
  const list=o=>Object.entries(o).filter(([id,n])=>keep(id)&&num(n)>0).map(([id,n])=>({id,n:num(n)})).sort((a,b)=>b.n-a.n).slice(0,E.lb.size);
  const out={wk:list(wk),all:list(all),hits:list(hits)};list(all).slice(0,40).forEach(x=>{if(!S().user(x.id)&&r.wantUser)r.wantUser(x.id)});return out}
FB.top=top;

/* ---------------- owners ---------------- */
function isOwner(){const me=meId();try{return String(me)===String(ICH.SUPER_ID||'3000')||!!(S().isOwner&&S().isOwner(me))}catch(_){return false}}
async function ownerStats(){const r=R(),t=now(),d=dayN(t),w=weekN(t);const q=async p=>{try{return (await r.getT(p,12000))||{}}catch(_){return {}}};
  const [us,gold,ins,rem,log]=await Promise.all([q('xmas/u'),q('xmas/gold'),q('xmas/santa/in'),q('xmas/removed'),q('xmas/staff/log')]);
  const vals=Object.values(us);
  return {ok:true,live:live(),phase:phase(),participants:vals.length,sfToday:vals.reduce((a,u)=>a+(num(u.cd)===d?num(u.cn):0)+(num(u.ld)===d?X.loginSf(num(u.st)):0),0),
    meter:{n:Math.round(meterTotal()),goal:E.meter.goal},goldBuyers:Object.keys(gold).length,santa:Object.keys(ins).length,
    removed:Object.entries(rem).map(([id,x])=>Object.assign({id},x)),log:Object.values(log).sort((a,b)=>num(b.at)-num(a.at)).slice(0,30),
    estimate:X.ESTIMATE.total(),freeTrack:X.needFor(E.pass.tiers),table:!!FB.rwLive,mode:'rules'}}
async function olog(what,target,extra){try{await R().update({['xmas/staff/log/'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)]:Object.assign({at:Date.now(),by:meId(),act:what,target:target||null},extra||{})})}catch(_){}}
async function owner(a,b){const r=R(),sup=meId()===String(ICH.SUPER_ID||'3000');if(!isOwner())return {ok:false,reason:'owner'};
  try{
    if(a==='oStats')return await ownerStats();
    if(a==='oPause'){await r.update({'xmas/cfgo/paused':!!b.paused});await olog(b.paused?'paused earning':'resumed earning');return {ok:true}}
    if(a==='oRemove'){const scope=b.scope==='lb'?{lb:true}:{event:true,lb:true};await r.update({['xmas/removed/'+b.target]:Object.assign({by:meId(),at:Date.now(),why:String(b.why||'').slice(0,200)},scope)});await olog('removed from '+(b.scope==='lb'?'leaderboards':'the event'),b.target,{why:b.why||''});return {ok:true}}
    if(a==='oRestore'){await r.update({['xmas/removed/'+b.target]:null});await olog('restored',b.target);return {ok:true}}
    if(a==='oSantaRemove'){const id=String(b.target);const g=async p=>{try{return await r.getT(p,8000)}catch(_){return null}};
      const to=await g('xmas/santa/to/'+id),from=await g('xmas/santa/from/'+id),gift=await g('xmas/santa/g/'+id);const up={['xmas/santa/in/'+id]:null,['xmas/santa/to/'+id]:null,['xmas/santa/from/'+id]:null,['xmas/santa/g/'+id]:null};
      if(from&&to&&String(from)!==String(to)){up['xmas/santa/to/'+from]=String(to);up['xmas/santa/from/'+to]=String(from)}
      await r.update(up);
      if(gift&&gift.amt){const o=(await g('ich2/orbs/'+id))||{n:0};try{await r.update({['ich2/orbs/'+id]:Object.assign({},o,{n:num(o.n)+num(gift.amt)})})}catch(_){}}
      await olog('removed from Secret Santa',id,{why:b.why||''});return {ok:true}}
    if(a==='oDates'){if(!sup)return {ok:false,reason:'super'};await r.update({'xmas/cfgo/start':b.start||null,'xmas/cfgo/end':b.end||null});await olog('changed the dates');return {ok:true}}
    if(a==='oGrant'){if(!sup)return {ok:false,reason:'super'};const id=String(b.target);
      if(b.gold){await r.update({['xmas/gold/'+id]:SV});await olog('gave Gold',id);return {ok:true}}
      const n=Math.round(+b.sf||0);if(!n)return {ok:false,reason:'amt'};let u=null;try{u=await r.getT('xmas/u/'+id,8000)}catch(_){}
      u=Object.assign({},u||{});NUMS.forEach(k=>{u[k]=num(u[k])});['cls','drs','mbs'].forEach(k=>{if(typeof u[k]!=='string')u[k]=','});if(!u.x)u.x={c:{d:0}};
      u.sg+=n;u.sf=SRC.reduce((s,k)=>s+num(u[k]),0);await r.update({['xmas/u/'+id]:u,['xmas/lb/'+id]:u.sf});await olog('gave '+n+' Snowflakes',id);return {ok:true}}
  }catch(e){return {ok:false,reason:denied(e)?'refused':'offline',msg:denied(e)?'The database refused that. Publish the latest rules.':null}}
  return {ok:false,reason:'action'}}
/* the end: 3000's page hands out the top-3 Snowflake badges once (during the recap) */
async function finalize(){if(meId()!==String(ICH.SUPER_ID||'3000')||phase()!=='recap')return;const r=R();let f=null;try{f=await r.getT('xmas/final',8000)}catch(_){return}if(f)return;
  const t=await top(),medals=['wf26gold','wf26silver','wf26bronze'],up={'xmas/final':{at:SV,top:t.all.slice(0,10)}};
  t.all.slice(0,3).forEach((x,i)=>{up['ich2/users/'+x.id+'/badges/'+medals[i]]=medals[i];up['ich2/inventory/'+x.id+'/bd_'+medals[i]]={at:Date.now(),type:'bd',ev:E.id,src:'top3'}});
  try{await r.update(up)}catch(e){console.warn('[xmas] finalize',e)}}

/* ---------------- the page's calls ---------------- */
function view(extra){const r=rich(),t=now(),w=weekN(t),gold=goldHere();
  return Object.assign({ok:true,now:t,phase:phase(),live:live(),sf:r.sf,gold,goldVia:meId()===String(ICH.SUPER_ID||'3000')?'owner':FB.gold?'bought':gold?'nitro':null,
    claimable:claimable().length,meter:{w,n:Math.round(meterTotal()),goal:E.meter.goal},santa:FB.santa||null},extra||{})}
FB.view=view;
FB.call=async function(a,b){b=b||{};if(!meId())return {ok:false,reason:'auth'};
  if(/^o[A-Z]/.test(a))return owner(a,b);
  if(FB.removed&&FB.removed.event&&!/^santa(Open)?$|^status$/.test(a))return {ok:false,reason:'removed',msg:'You were removed from Winterfest by ICH staff.'};
  return enqueue(async()=>{
    try{
      if(a==='status'){await login().catch(e=>console.warn('[xmas] login',e));await settle().catch(()=>{});await santaInfo().catch(()=>{});santaGiverBonus().catch(()=>{});return view()}
      if(a==='claim'){const k=(b.track==='g'?'g':'f')+(+b.tier);const j=await claimOne(k);return Object.assign(view(),j)}
      if(a==='claimAll'||a==='buyGold'){if(a==='buyGold')FB.gold=true;const got=[];for(const k of claimable().filter(k=>a==='claimAll'||k[0]==='g')){const j=await claimOne(k);if(!j.ok)break;got.push(...j.got)}return view({got})}
      if(a==='hourly')return Object.assign(view(),await hourly());
      if(a==='openDoor')return Object.assign(view(),await openDoor(b.door));
      if(a==='throw')return Object.assign(view(),await snowball(b.target));
      if(a==='hide'){await R().update({['xmas/lbh/'+meId()]:b.on?true:null});FB.lbh=!!b.on;return view()}
      if(a==='snowOk'){const u=roll(base(),now());u.x.noSnow=!b.on;await commit(u,null,false);return view()}
      if(a==='santaJoin'||a==='santaLeave'){await R().update({['xmas/santa/in/'+meId()]:a==='santaJoin'?true:null});await santaInfo();return view()}
      if(a==='santaGift')return Object.assign(view(),await santaGift(b.amt));
      if(a==='santaOpen')return Object.assign(view(),await santaOpen());
    }catch(e){console.warn('[xmas]',a,e);return {ok:false,reason:denied(e)?'refused':'offline',offline:!denied(e),err:String(e&&e.stack||e).slice(0,600),msg:denied(e)?'The database refused that. If this keeps happening, the site owner needs to publish the latest rules.':null}}
    return {ok:false,reason:'action'}})};

/* ---------------- live data + hooks ---------------- */
FB.push=()=>{};
FB.start=function(onChange){if(FB.started||!FB.on()||!meId()||!R()||!R().listenRaw)return false;FB.started=true;const me=meId(),r=R();FB.push=()=>{try{onChange()}catch(e){console.warn(e)}};
  r.listenRaw('xmas/u/'+me,v=>{FB.raw=v&&typeof v==='object'?v:null;FB.push()});
  r.listenRaw('xmas/gold/'+me,v=>{FB.gold=v!=null;FB.push()});
  r.listenRaw('xmas/cfgo',v=>{FB.cfgo=v&&typeof v==='object'?v:{};FB.push()});
  r.listenRaw('xmas/hits/'+me,v=>{FB.hits=v&&typeof v==='object'?v:{};FB.push()});
  r.listenRaw('xmas/lbh/'+me,v=>{FB.lbh=v===true});
  r.listenRaw('xmas/removed/'+me,v=>{FB.removed=v||null;FB.push()});
  let mw=null;const watchMt=()=>{const w=weekN(now());if(w===mw)return;if(mw!=null)r.unlisten('xmas/mt/'+mw);mw=w;r.listenRaw('xmas/mt/'+w,v=>{FB.mt=v&&typeof v==='object'?v:{};FB.push()})};watchMt();setInterval(watchMt,60e3);
  r.listenRaw('xmas/rw/v',v=>{FB.rwLive=v||null});
  seedTable().catch(()=>{});setTimeout(()=>{santaPair().catch(()=>{});finalize().catch(()=>{})},4000);
  return true};
/* things the daily quests count, recorded as they happen */
function bump(key,n){if(!FB.started||!isLive())return;enqueue(async()=>{const t=now(),u=roll(base(),t);u.x.c[key]=num(u.x.c[key])+(n||1);if(key==='rx')u.x.wq.rx=num(u.x.wq.rx)+(n||1);
  await commit(u,null,false).catch(()=>{});await settle().catch(()=>{})})}
FB.bump=bump;
function hook(){const St=S();if(!St||hook.done)return;hook.done=true;
  const _send=St.sendMessage;St.sendMessage=function(chId){const r=_send.apply(this,arguments);try{if(FB.started&&r&&r.ok&&r.message)onSend(Object.assign({},r.message,{chId:r.message.chId||chId})).catch(()=>{})}catch(_){}return r};
  const _rx=St.toggleReaction;if(_rx)St.toggleReaction=function(id,emoji){const m=ICH.IDB.get('messages',id),me=St.meId(),had=m&&((m.reactions||{})[emoji]||[]).includes(me);const r=_rx.apply(this,arguments);
    try{if(FB.started&&m&&!had&&(!r||r.ok!==false)&&St.channelServerId(m.chId)===OFFS())bump('rx')}catch(_){}return r};
  if(ICH.Orbs&&ICH.Orbs.spin){const _spin=ICH.Orbs.spin;ICH.Orbs.spin=async function(){const r=await _spin.apply(this,arguments);bump('spin');return r}}
  const A=ICH.actions;if(A&&A.pollVote){const _v=A.pollVote;A.pollVote=async function(el){const r=await _v.apply(this,arguments);try{const m=ICH.IDB.get('messages',el.dataset.id);if(m&&m.chId==='polls')bump('poll')}catch(_){}return r}}
  addEventListener('hashchange',()=>{if(/^#\/server\/[^/]*ich[^/]*\/promote/.test(location.hash)||/#\/server\/ich\/promote/.test(location.hash))bump('promote')})}
FB.hook=hook;
})();
