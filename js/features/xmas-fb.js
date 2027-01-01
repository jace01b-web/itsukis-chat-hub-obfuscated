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
const NUMS=['sf','sc','ca','cd','cn','xw','sl','ld','st','fz','sq','qd','qn','sw','wk','wn','sm','mw','sb','sbd','sbn','sd','dt','ss','sg','ct','ww','wb','sh','ha','hd','hn',
  /* v1.18 the Christmas Wheel: kh/kn this hour's message count, ka/km the last counted message, kt the last spin, kz spins, kc the claimed spin */
  'kh','kn','ka','kt','kz','kc','sk',
  /* v1.19 sp = Snowflakes bought with Orbs */'sp'];
const SRC=['sc','sl','sq','sw','sm','sb','ss','sd','sg','sh','sk','sp'];
const SV={'.sv':'timestamp'};
const FB={u:null,raw:null,gold:false,roles:{},cfgo:{},hits:{},mt:{},santa:{},queue:Promise.resolve(),started:false,me:null,lbh:false,removed:null};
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
/* v1.18.6 the Christmas boost: Snowflakes x5 from Dec 20 (x10 before v1.21.5), x15 on Christmas Day (the rules check the same) */
const BX=()=>X.boostAt?X.boostAt(now()):1;FB.boost=BX;
const OBX=()=>X.orbBoostAt?X.orbBoostAt(now()):1;   /* v1.22.9: x5 on Christmas Day, else 1; not for the Pass */
const denied=e=>/denied|permission/i.test(String(e&&(e.code||e.message)||''));

/* ---------------- the reward table (written once by 3000's page; the rules read it) ---------------- */
function table(){const rw={};const conv=(r,need)=>{if(!r)return null;const o={need};if(r.o)o.o=r.o;if(r.fz)o.fz=r.fz;if(r.i){o.i=r.i;if(r.i==='bd_wf26')o.b='wf26'}return o};
  for(let n=1;n<=E.pass.tiers+E.pass.bonusTiers;n++){const c=conv(X.rewardOf('f',n),X.needFor(n));if(c)rw['f'+n]=c}
  for(let n=1;n<=E.pass.tiers+E.pass.bonusTiers;n++){const c=conv(X.rewardOf('g',n),X.needFor(n));if(c)rw['g'+n]=c}
  /* v1.21.6: the new cosmetics on tiers 51-100 (claim key f/g + 100 + tier, same Snowflakes needed as the tier) */
  if(X.EXTRA)['f','g'].forEach(tr=>Object.keys(X.EXTRA[tr]||{}).forEach(n=>{const c=conv(X.extraOf(tr,+n),X.needFor(+n));if(c)rw[tr+(X.EXTRA_OFF+ +n)]=c}));
  for(let d=1;d<=E.advent.doors;d++)rw['d'+d]=Object.assign({at:X.ct(2026,12,d,0,0)},d>=E.advent.specialFrom?{orn:true}:{});
  /* the event themes, so the rules let their owners wear them without Nitro */
  rw.thc={};Object.entries(X.ITEMS).forEach(([id,it])=>{if(it.type==='th'&&it.grad)rw.thc[it.grad.slice(0,2).join(',').replace(/#/g,'').replace(',','_')]=id});
  /* v1.18: the Christmas Wheel's 50 slots (k0..k49) and the limited-time badges (bx) */
  if(X.wheelTable)Object.assign(rw,X.wheelTable());
  /* v1.18.6: the Christmas present (claimed like a tier, only on Christmas Day) */
  if(E.gift)rw[E.gift.key]={need:0,o:E.gift.o,i:E.gift.i};
  rw.v=E.id+'-'+Math.round(h32(JSON.stringify(rw))*1e9);return rw}
FB.table=table;
async function seedTable(){if(meId()!==String(ICH.SUPER_ID||'3000'))return;const t=table();let v=null;try{v=await R().getT('xmas/rw/v',8000)}catch(_){}
  if(v!==t.v){try{await R().update({'xmas/rw':t})}catch(e){console.warn('[xmas] reward table',e)}}
  /* v1.20: the Snowflake Shop's prices (the rules read them from xmas/sp) */
  try{const cur=(await R().getT('xmas/sp',8000))||{},want=X.SHOP||{},up={};Object.keys(want).forEach(k=>{if(cur[k]!==want[k])up['xmas/sp/'+k]=want[k]});Object.keys(cur).forEach(k=>{if(!(k in want))up['xmas/sp/'+k]=null});
    if(Object.keys(up).length)await R().update(up)}catch(e){console.warn('[xmas] shop prices',e)}
  /* v1.14: the site owner has every Winterfest item in their inventory (their Pass level is left as it is) */
  try{const me=meId(),inv=(await R().getT('ich2/inventory/'+me,10000))||{},up={};
    Object.entries(X.ITEMS).forEach(([id,it])=>{if(!inv[id])up['ich2/inventory/'+me+'/'+id]={at:Date.now(),type:it.type,ev:E.id,src:'owner'}});
    /* v1.18: every Winterfest badge on 3000's profile too (not only in the inventory), except the top-3 medals, which are earned by rank */
    {const have=(await R().getT('ich2/users/'+me+'/badges',8000))||{};
      Object.values(X.ITEMS).filter(it=>it.type==='bd'&&!/^wf26(gold|silver|bronze|top10|week|mvp)$/.test(it.key)).forEach(it=>{if(!Object.values(have).includes(it.key)&&have[it.key]!==it.key)up['ich2/users/'+me+'/badges/'+it.key]=it.key})}
    if(Object.keys(up).length)await R().update(up);
    /* v1.18.8: 3000's emoji list (ich2/wfe/3000) waits for this: the rules only take emoji that are really in the inventory */
    FB.ownerReady=true;setTimeout(()=>{try{ICH.wfeSync&&ICH.wfeSync()}catch(_){}},300)}catch(e){console.warn('[xmas] owner items',e)}
  /* v1.18.2: the site owner has every ICH role: the winter roles, the Daily Spin flairs and every custom role (staff roles
     come from owners/admin/mods and 3000 is already the owner) */
  try{const me=meId(),up={},g=async q=>{try{return await R().getT(q,10000)}catch(_){return null}};
    const xr=(await g('xmas/role/'+me))||{};Object.keys(X.ROLES||{}).forEach(k=>{if(!X.ROLES[k].rank&&xr[k]!==true)up['xmas/role/'+me+'/'+k]=true});
    const lr=(await g('roles/'+me))||{};['confetti','gold','rainbow','crown','neon','lucky','ice','fire'].forEach(k=>{if(lr[k]!==true)up['roles/'+me+'/'+k]=true});
    const cr=(await g('customroles'))||{};Object.entries(cr).forEach(([k,v])=>{if(!v||typeof v!=='object'||/[.#$\[\]\/]/.test(k))return;const m=v.members||{};
      if(m[me]!==1&&m[me]!==true)up['customroles/'+k+'/members/'+me]=1;if(v.expires&&v.expires[me]!=null)up['customroles/'+k+'/expires/'+me]=null});
    if(Object.keys(up).length)await R().update(up)}catch(e){console.warn('[xmas] owner roles',e)}}

/* ---------------- state ---------------- */
function base(){const u=JSON.parse(JSON.stringify(FB.raw||{}));NUMS.forEach(k=>{u[k]=num(u[k])});['cls','drs','mbs'].forEach(k=>{if(typeof u[k]!=='string')u[k]=','});
  u.x=u.x&&typeof u.x==='object'?u.x:{};delete u.ol;
  /* v1.26.1: Firebase hands back {3:..,4:..,...} (doors opened most days) as a LIST with empty places, and those are null here.
     Doors 24 and 25 look through the doors you opened, hit a null and stopped: nobody who had kept up could open them. */
  if(u.x.adv){const a={};Object.keys(u.x.adv).forEach(n=>{const d=u.x.adv[n];if(d&&typeof d==='object')a[n]=d});u.x.adv=a}
  return u}   /* ol only rides along with the write that adds Orbs */
function roll(u,t){const x=u.x,d=dayN(t),w=weekN(t);
  if(!x.c||x.c.d!==d)x.c={d,all:0,gen:0,win:0,rep:0,gif:0,rx:0,other:0,poll:0,spin:0,promote:0,emo:0,claims:0};
  x.c.ch=x.c.ch||[];x.c.tg=x.c.tg||[];
  if(!x.q||x.q.d!==d){const ids=X.DAILY.filter(q=>q.id!=='door'||X.adventToday(t)).map(q=>q.id).sort((a,b)=>h32(meId()+':'+d+':'+a)-h32(meId()+':'+d+':'+b)).slice(0,E.quests.perDay);x.q={d,ids,done:{}}}
  if(!x.wq||x.wq.w!==w)x.wq={w,done:{},qn:0,hits:0,msgs:0,doors:0,rx:0,days:{}};
  /* Firebase drops empty objects and arrays: put them back */
  x.q.done=x.q.done||{};x.q.ids=x.q.ids||[];x.wq.done=x.wq.done||{};swapClaims(u,t);x.wq.days=x.wq.days||{};['qn','hits','msgs','doors','rx','hourly','claims'].forEach(k=>{x.wq[k]=num(x.wq[k])});x.wq.days[d]=1;
  if(u.ww!==w){u.ww=w;u.wb=num(FB.raw&&FB.raw.sf)}   /* the weekly board counts from here (the rules check wb = the old total) */
  return u}
/* v1.23.2: "Claim a Christmas Pass reward" can't be done once your Pass is finished (nothing left to claim, or the only Orb tiers
   left need a lot more earned Snowflakes). Then you get another quest instead: the next one in your own order for the day, so it
   can't be re-rolled. The weekly "Claim 6" is swapped the same way. claimsNear = rewards you have, or could soon have, to claim. */
const nearMemo=new Map();
function claimsNear(u,within){const gold=goldHere(),sf=num(u.sf),earned=sf-num(u.sp),cls=String(u.cls||',');
  const key=within+'|'+gold+'|'+sf+'|'+earned+'|'+cls,m=nearMemo.get(key);if(m!=null)return m;/* v1.26.1: asked on every redraw, over 200 rewards each time */
  if(nearMemo.size>40)nearMemo.clear();const n=Object.entries(RW()).filter(([k,r])=>r&&typeof r==='object'&&/^[fg]\d+$/.test(k)&&(k[0]==='f'||gold)&&!cls.includes(','+k+',')&&r.need-(r.o?earned:sf)<=within).length;nearMemo.set(key,n);return n}
const WSUB=['msgs100','hourly20','quests8','days5','snow15'];
function swapClaims(u,t){const x=u.x,q=x.q,w=x.wq;try{
  const i=q&&q.ids?q.ids.indexOf('claim1'):-1;
  if(i>=0&&!(q.done||{}).claim1&&!num((x.c||{}).claims)&&!claimsNear(u,300)){const d=q.d,alt=X.DAILY.filter(z=>z.id!=='claim1'&&!q.ids.includes(z.id)&&(z.id!=='door'||X.adventToday(t))).map(z=>z.id).sort((a,b)=>h32(meId()+':'+d+':'+a)-h32(meId()+':'+d+':'+b))[0];if(alt)q.ids[i]=alt}
  if(w&&w.w===weekN(t)&&!w.sub){const l=X.weeklyFor(w.w).map(z=>z.id);if(l.includes('claims6')&&!(w.done||{}).claims6&&num(w.claims)+claimsNear(u,1500)<6)w.sub=WSUB.find(z=>!l.includes(z))||null}
  }catch(e){console.warn('[xmas] quest swap',e&&e.message)}}
/* this week's challenges for me */
const weeklyMine=(u,t)=>{const s=u.x.wq&&u.x.wq.sub;return X.weeklyFor(weekN(t)).map(q=>q.id==='claims6'&&s?X.WEEKLY.find(z=>z.id===s)||q:q)};
FB.weekly=()=>weeklyMine(roll(base(),now()),now());
FB.wProgress=id=>num(wProgress(roll(base(),now()),id,now()));
const sum=u=>SRC.reduce((a,k)=>a+num(u[k]),0);
/* the page's view of my progress (same shape the backend used to send) */
function rich(){const u=base(),t=now(),d=dayN(t),x=u.x,cl={f:{},g:{}};if(x.q&&x.q.d===d)swapClaims(u,t);
  u.cls.split(',').filter(Boolean).forEach(k=>{cl[k[0]]=cl[k[0]]||{};cl[k[0]][+k.slice(1)]=1});
  const hits=Object.entries(FB.hits||{}).map(([id,at])=>[id,num(at)]).sort((a,b)=>a[1]-b[1]);
  return {sf:num(u.sf),sp:num(u.sp),st:{n:u.st,fz:u.fz,last:u.ld||null},cl,adv:x.adv||{},hide:FB.lbh,noSnow:x.noSnow===true,
    c:Object.assign({sf:u.cd===d?u.cn:0},x.c&&x.c.d===d?x.c:{d}),q:x.q&&x.q.d===d?Object.assign({p:{}},x.q):null,
    wq:x.wq&&x.wq.w===weekN(t)?Object.assign({p:{rx20:num(x.wq.rx)}},x.wq):null,
    sb:{t:u.sb,h:hits.length,d:u.sbd,n:u.sbd===d?u.sbn:0,last:u.sbt||{}},sbr:hits.slice(-8),ev:x.ev||[],
    hourly:{last:u.ha,today:u.hd===d?u.hn:0,next:u.ha?u.ha+E.hourly.gapMs:0},drs:u.drs,wheel:wheelState(u,t)}}
/* v1.18 the Christmas Wheel, as the page shows it */
function wheelState(u,t){if(!E.wheel)return null;const h=X.hourKey(t),n=u.kh===h?u.kn:0,spun=u.kt>=h*X.HOUR;
  return {need:E.wheel.need,n:Math.min(n,E.wheel.need),count:n,spun,ready:n>=E.wheel.need&&!spun,kt:u.kt,kc:u.kc,kz:u.kz,unclaimed:!!u.kt&&u.kc!==u.kt,
    next:(h+1)*X.HOUR,last:u.kt?{at:u.kt,slot:X.wheelSlot(u.kt),prize:X.WHEEL_SLOTS[X.wheelSlot(u.kt)]}:null,hist:(u.x.wh||[]).slice(-10)}}
FB.rich=rich;
/* one write at a time, in order; each builds on the last confirmed state */
function enqueue(fn){const p=FB.queue.then(fn,fn);FB.queue=p.catch(()=>{});return p}
/* v1.18.8: work started from inside a queued call goes to the back of the queue. Running it on the side let it write while
   the next call (the next tier of Claim all) was built from the state before that write, and the rules refused it. */
const later=fn=>{enqueue(()=>fn()).catch(()=>{})};
async function commit(u,extra,lbToo){const me=meId(),w=weekN(now());u.sf=sum(u);
  const up=Object.assign({['xmas/u/'+me]:u},extra||{});
  if(lbToo!==false){up['xmas/lb/'+me]=u.sf;up['xmas/lbw/'+w+'/'+me]=u.sf-u.wb;up['xmas/lbs/'+me]=num(u.sb)}
  await R().update(up);
  /* the exact server timestamps matter (the rules compare them), so read the state back rather than guessing */
  try{const v=await R().getT('xmas/u/'+me,8000);FB.raw=v&&typeof v==='object'?v:FB.raw}catch(_){}
  FB.push();return true}
const ev=(u,n,src)=>{u.x.ev=(u.x.ev||[]).concat([[Date.now(),n,src]]).slice(-12)};
async function orbsNode(){const me=meId();let o=null;try{o=await R().getT('ich2/orbs/'+me,8000)}catch(_){}return o&&typeof o==='object'?o:{n:0}}
/* v1.18.8: add Orbs to a reward's write. The database caps a wallet at ORB_MAX, so a write past it is refused - which left a
   full wallet (3000's) unable to claim anything, and the wheel stuck on "Claim your prize". Whatever doesn't fit is dropped:
   3000 (whose writes the rules allow) is filled to the cap, anyone else at the cap just gets the reward without the Orbs.
   Returns the Orbs actually added. */
const ORB_MAX=10000000;
async function payOrbs(u,extra,amt,k,o){const me=meId();o=o||await orbsNode();const have=num(o.n),keep=o.spinAt!=null?{spinAt:o.spinAt}:{};amt=num(amt);if(amt<=0)return 0;
  if(have+amt<=ORB_MAX){u.ol={at:SV,n:amt,k};extra['ich2/orbs/'+me]=Object.assign({n:have+amt,last:'xmas'},keep);return amt}
  if(meId()===String(ICH.SUPER_ID||'3000')&&have<ORB_MAX){extra['ich2/orbs/'+me]=Object.assign({n:ORB_MAX,last:'xmas'},keep);return ORB_MAX-have}
  return 0}

/* ---------------- earning ---------------- */
async function login(){if(!isLive())return null;const t=now(),d=dayN(t);const u=roll(base(),t);if(u.ld===d)return null;
  const gap=u.ld?d-u.ld-1:null;if(gap===0)u.st++;else if(gap>0&&gap<=u.fz){u.fz-=gap;u.st++}else u.st=1;u.ld=d;
  const amt=X.loginSf(u.st)*BX();u.sl+=amt;ev(u,amt,'login');await commit(u);return amt}
const ICH_CHAN=c=>c&&c.serverId===OFFS();
/* after a message is sent: count it (if it qualifies) once it's really in the database */
async function onSend(m){if(!FB.started||!m||!m.id||!m.chId)return;const c=S().channel&&S().channel(m.chId);if(!c)return;
  const key=String(m.chId),ref=key+'/'+m.id;let tries=0;
  /* v1.19.2: only a real time counts (some connections gave a placeholder for your own new message: read as 0, never counted) */
  const goodAt=v=>typeof v==='number'&&isFinite(v)&&v>1e12;
  let mAt=0;while(tries++<12){let s=null;try{s=await (R().getFresh||R().getT)('messages/'+ref+'/at',6000,goodAt)}catch(_){}if(goodAt(s)){mAt=s;break}await new Promise(r=>setTimeout(r,500*Math.min(tries,4)))}
  return enqueue(async()=>{const t=now(),u=roll(base(),t),x=u.x,cc=x.c;
    if(!ICH_CHAN(c)){if(c.serverId){cc.other++;await commit(u,null,false)}return}
    cc.all++;if(!cc.ch.includes(key))cc.ch.push(key);if(/:wf[a-z]{2,14}:/.test(m.text||''))cc.emo=1;if(c.name==='general'||key==='global')cc.gen++;if(key==='winter')cc.win++;if(m.replyTo)cc.rep++;if((m.attach||[]).some(a=>a.type==='gif'))cc.gif++;if(key==='promote')cc.promote=1;
    const norm=X.normText(m.text||''),rep=!!norm&&(x.h5||[]).includes(norm);if(norm)x.h5=[norm].concat(x.h5||[]).slice(0,5);
    const d=dayN(t),cn=u.cd===d?u.cn:0;let extra=null;
    if(isLive()&&E.chat.channels.includes(key)&&!rep&&X.realWords(m.text)>=E.chat.minWords&&t-u.ca>=E.chat.gapMs+1500&&cn<E.chat.dailyCap){
      const csf=E.chat.perMsg*X.boostAt(t);u.sc+=csf;u.ca=SV;u.cn=cn+E.chat.perMsg;u.cd=d;u.xw=weekN(t);u.cm=ref;x.wq.msgs++;ev(u,csf,'chat');
      extra={['xmas/mt/'+weekN(t)+'/'+meId()]:num(FB.mt[meId()])+E.chat.perMsg}}
    /* v1.18 the Christmas Wheel: every message in an ICH event channel counts (not repeats, gapMs apart, at most `need` an hour matter) */
    const W=E.wheel,wh=X.hourKey(t),before=u.kh===wh?u.kn:0;let wheel=false;
    if(W&&isLive()&&(W.channels||E.chat.channels).includes(key)&&!rep&&mAt&&mAt>=u.ka+W.gapMs&&mAt>=t-110e3){u.ka=mAt;u.km=ref;u.kn=before+1;u.kh=wh;wheel=true}
    const CH={sc:u.sc,ca:u.ca,cn:u.cn,cd:u.cd,xw:u.xw,cm:u.cm},WH={ka:u.ka,km:u.km,kn:u.kn,kh:u.kh};
    /* not counted after all (timing / the rules said no)? try again with less: chat only, wheel only, then just the quest counters */
    const tries=[[!!extra,wheel]];if(extra&&wheel)tries.push([true,false]);if(wheel)tries.push([false,true]);if(extra||wheel)tries.push([false,false]);
    let counted=false;
    for(const [c,w] of tries){const v=roll(base(),t);v.x=x;if(c)Object.assign(v,CH);if(w)Object.assign(v,WH);
      try{await commit(v,c?extra:null,c);counted=w;break}catch(e){if(!denied(e))break}}
    wheel=counted;
    if(wheel&&before<W.need&&before+1>=W.need)try{window.dispatchEvent(new CustomEvent('ich-wheel',{detail:{ready:true}}))}catch(_){}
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
      x.q.done[id]=t;x.wq.qn++;const qs=E.quests.sf*BX();u.sq+=qs;u.qn=u.qd===d?u.qn+1:1;u.qd=d;ev(u,qs,'quest');
      try{await commit(u);out.push(['quest',id])}catch(e){x.q.done[id]=-1}did=true;break}
    if(did)continue;
    for(const q of weeklyMine(u,t)){if(x.wq.done[q.id]||num(wProgress(u,q.id,t))<q.n)continue;
      x.wq.done[q.id]=t;const ws=E.quests.weeklySf*BX();u.sw+=ws;u.wn=u.wk===weekN(t)?u.wn+1:1;u.wk=weekN(t);ev(u,ws,'weekly');
      try{await commit(u);out.push(['weekly',q.id])}catch(e){}did=true;break}
    if(did)continue;
    /* Snowball Meter: everyone's chat this week (sum of xmas/mt/<week>); bonus to people who chatted this week */
    const w=weekN(t),tot=meterTotal(),pct=tot/E.meter.goal*100,active=u.cd>=w*7-3;
    if(active)for(let s=1;s<=E.meter.steps.length;s++){const [p,amt]=E.meter.steps[s-1],k=w+'_'+s;if(pct<p||u.mbs.includes(','+k+','))continue;
      u.mbs+=k+',';u.mk=k;u.mw=w;const ma=amt*BX();u.sm+=ma;ev(u,ma,'meter');try{await commit(u);out.push(['meter',k])}catch(e){}did=true;break}
    if(!did)break}
  return out}
function meterTotal(){return Object.values(FB.mt||{}).reduce((a,v)=>a+num(v),0)/E.chat.perMsg}   /* one meter point per counted message */
FB.meterTotal=meterTotal;

/* ---------------- claims ---------------- */
const RW=()=>FB.rw||(FB.rw=table());
function goldHere(){const me=meId();if(me===String(ICH.SUPER_ID||'3000'))return true;if(FB.gold)return true;try{const r=ICH.Entitlements&&ICH.Entitlements.row(me);return !!(r&&r.tier==='nitro'&&!r.until)}catch(_){return false}}
FB.goldHere=goldHere;
/* v1.22.7: tiers that pay Orbs only open with Snowflakes you EARNED (sf - sp), never with bought ones: a 350-Orb level used to
   pay back far more than it cost. Items and Streak Freezes still come with bought levels. The rules check the same. */
const orbLocked=(u,k)=>{const r=RW()[k];return !!(r&&r.o)&&num(u.sf)-num(u.sp)<r.need};
function claimable(){const u=base(),tier=X.tierOf(u.sf),out=[],gold=goldHere();
  for(let n=1;n<=tier;n++){if(RW()['f'+n]&&!u.cls.includes(',f'+n+',')&&!orbLocked(u,'f'+n))out.push('f'+n);if(gold&&RW()['g'+n]&&!u.cls.includes(',g'+n+',')&&!orbLocked(u,'g'+n))out.push('g'+n)}
  if(X.EXTRA)['f','g'].forEach(tr=>{if(tr==='g'&&!gold)return;Object.keys(X.EXTRA[tr]||{}).forEach(n=>{const k=tr+(X.EXTRA_OFF+ +n);if(+n<=tier&&RW()[k]&&!u.cls.includes(','+k+','))out.push(k)})});return out}
FB.claimable=claimable;
async function claimOne(k){const t=now(),u=roll(base(),t),rw=RW()[k],me=meId();if(!rw)return {ok:false,reason:'locked'};
  if(u.cls.includes(','+k+','))return {ok:false,reason:'claimed'};if(u.sf<rw.need)return {ok:false,reason:'locked'};if(k[0]==='g'&&!goldHere())return {ok:false,reason:'gold'};
  if(orbLocked(u,k))return {ok:false,reason:'earnorbs',msg:'Bought levels don’t give Orbs. Earn '+(rw.need-(num(u.sf)-num(u.sp))).toLocaleString()+' more Snowflakes to claim these.'};
  if(phase()==='over')return {ok:false,reason:'over'};
  u.cls+=k+',';u.ck=k;u.ct=SV;u.x.c.claims=num(u.x.c.claims)+1;u.x.wq.claims=num(u.x.wq.claims)+1;const extra={};if(rw.fz)u.fz++;
  if(rw.o)await payOrbs(u,extra,rw.o,k)/* v1.22.9: the Pass is never boosted */;
  /* v1.20.1: an item you already own (3000 owns every item; Gold players own some of the newer free tiers' items) is NOT written
     again: the rules refuse overwriting an inventory item, which refused the whole claim and stopped Claim All right there */
  let have=false;if(rw.i){try{have=await owned({i:rw.i})}catch(_){have=false}}
  if(rw.i&&!have){const it=X.ITEMS[rw.i]||{};extra['ich2/inventory/'+me+'/'+rw.i]={at:Date.now(),type:it.type||'event',ev:E.id,src:'pass'};if(rw.b)extra['ich2/users/'+me+'/badges/'+rw.b]=rw.b}
  try{await commit(u,extra,false)}catch(e){return {ok:false,reason:denied(e)?'refused':'offline',offline:!denied(e)}}
  syncWallet(extra['ich2/orbs/'+me]);later(settle);const brw=Object.assign({},X.rewardOf(k[0],+k.slice(1)));if(have)brw.owned=true;return {ok:true,got:[{track:k[0],tier:+k.slice(1),rw:brw}]}}
/* v1.19: buy one tier's worth of Snowflakes (the next tier's cost) for pass.levelOrbs Orbs. They count everywhere Snowflakes
   do: the pass, the leaderboards, the weekly board. The rules check the Orbs go down by at least that much in the same write. */
async function buyLevel(){if(!isLive())return {ok:false,reason:live().paused?'paused':'over'};const t=now(),u=roll(base(),t),me=meId(),price=num(E.pass.levelOrbs)||350;
  const tier=X.tierOf(u.sf);if(tier>=X.MAX_TIER)return {ok:false,reason:'maxed',msg:'You’ve reached the last tier already.'};
  const amt=Math.min(num(E.pass.last)||135,X.tierCost(tier+1));const o=await orbsNode();
  if(num(o.n)<price)return {ok:false,reason:'orbs',msg:'A level costs '+price+' Orbs and you have '+num(o.n)+'.'};
  u.sp=num(u.sp)+amt;ev(u,amt,'bought');const ov={n:num(o.n)-price,last:'xmas_lvl'};if(o.spinAt!=null)ov.spinAt=o.spinAt;
  try{await commit(u,{['ich2/orbs/'+me]:ov})}catch(e){return {ok:false,reason:denied(e)?'refused':'offline',offline:!denied(e)}}
  syncWallet(ov);later(settle);return {ok:true,bought:{sf:amt,orbs:price,tier:X.tierOf(u.sf)}}}
/* v1.20 the Snowflake Shop: spend Snowflakes on winter roles and Winterfest items. Spending never costs tiers: the Pass
   counts every Snowflake you earned (sf); the shop spends from what's left (sf - sx). The rules check the price (xmas/sp,
   written by 3000's page) and that the role / item comes in the same write. */
const shopPrice=k=>num((X.SHOP||{})[k]);
const shopLeft=u=>{u=u||base();return Math.max(0,num(sum(u))-num(u.sx))};
FB.shopLeft=()=>{try{return {left:shopLeft(),spent:num(base().sx)}}catch(_){return null}};
async function shopBuy(k){if(!isLive())return {ok:false,reason:live().paused?'paused':'over'};const price=shopPrice(k);if(!price)return {ok:false,msg:'That isn’t in the Snowflake Shop.'};
  const sp=X.ROLES&&X.ROLES.special;if(k==='r_special'&&sp&&sp.until&&now()>=sp.until)return {ok:false,msg:'The Special Snowflake role was only until Christmas.'};
  const me=meId(),t=now(),u=roll(base(),t),left=num(sum(u))-num(u.sx);
  if(left<price)return {ok:false,reason:'sf',msg:'That costs '+price.toLocaleString()+' Snowflakes and you have '+Math.max(0,left).toLocaleString()+' to spend.'};
  let have=false;try{have=await owned(k.startsWith('r_')?{r:k.slice(2),shop:1}:{i:k})}catch(_){return {ok:false,reason:'offline',offline:true}}
  if(have)return {ok:false,msg:'You already have that.'};
  u.sx=num(u.sx)+price;u.sxi=k;const extra={};
  if(k.startsWith('r_'))extra['xmas/role/'+me+'/'+k.slice(2)]=true;
  else{const it=X.ITEMS[k]||{};extra['ich2/inventory/'+me+'/'+k]={at:Date.now(),type:it.type||'event',ev:E.id,src:'shop'}}
  try{await commit(u,extra,false)}catch(e){return {ok:false,reason:denied(e)?'refused':'offline',offline:!denied(e),msg:denied(e)?'The shop couldn’t sell that. The site owner may need to open Winterfest once to put the prices up, or publish the latest rules.':null}}
  later(settle);return {ok:true,bought:{k,price,left:left-price}}}
/* the hourly gift */
async function hourly(){if(!isLive())return {ok:false,reason:live().paused?'paused':'over'};const t=now(),u=roll(base(),t),d=dayN(t),n=u.hd===d?u.hn:0;
  if(n>=E.hourly.perDay)return {ok:false,reason:'hcap',msg:'That’s all '+E.hourly.perDay+' hourly gifts for today. More tomorrow!'};
  if(u.ha&&t-u.ha<E.hourly.gapMs){const m=Math.ceil((u.ha+E.hourly.gapMs-t)/6e4);return {ok:false,reason:'hwait',msg:'Your next gift is ready in '+m+' minute'+(m===1?'':'s')+'.'}}
  const hs=E.hourly.sf*BX();u.sh+=hs;u.ha=SV;u.hd=d;u.hn=n+1;u.x.wq.hourly=num(u.x.wq.hourly)+1;ev(u,hs,'hourly');
  try{await commit(u)}catch(e){return {ok:false,reason:denied(e)?'hwait':'offline',msg:denied(e)?'Not quite yet. Try again in a minute.':null}}
  await settle();return {ok:true,hourly:{sf:hs,n:n+1}}}
function syncWallet(o){if(!o)return;const me=meId(),w=ICH.Orbs?ICH.Orbs.wallet():null;if(w)try{ICH.IDB.put('wallet',Object.assign({},w,{id:me,orbs:o.n}))}catch(_){}}

/* v1.18.6 the Christmas present: once, on Christmas Day. Claimed like a tier (cls gets x25) so the rules reuse the claim checks. */
async function giftOpen(){const t=now(),k=E.gift&&E.gift.key;if(!k)return {ok:false,reason:'action'};if(!X.giftNow(t))return {ok:false,reason:'giftearly'};
  const u=roll(base(),t),me=meId();if(u.cls.includes(','+k+','))return {ok:false,reason:'giftopen'};
  const it=X.ITEMS[E.gift.i]||{},extra={};
  u.cls+=k+',';u.ck=k;u.ct=SV;const orbs=await payOrbs(u,extra,E.gift.o*OBX(),k);
  let have=false;try{have=await owned({i:E.gift.i})}catch(_){}
  if(!have)extra['ich2/inventory/'+me+'/'+E.gift.i]={at:Date.now(),type:it.type||'deco',ev:E.id,src:'gift'};
  try{await commit(u,extra,false)}catch(e){return {ok:false,reason:denied(e)?'refused':'offline',offline:!denied(e)}}
  syncWallet(extra['ich2/orbs/'+me]);return {ok:true,gift:{o:orbs,i:E.gift.i}}}
FB.giftOpen=giftOpen;
/* ---------------- Advent ---------------- */
async function openDoor(n){if(!isLive())return {ok:false,reason:live().paused?'paused':'over'};const t=now(),u=roll(base(),t),me=meId();n=+n;
  const diff=dayN(t)-X.doorDay(n);if(!(n>=1&&n<=E.advent.doors))return {ok:false,reason:'early'};if(diff<0)return {ok:false,reason:'early'};if(!X.doorOpen(n,dayN(t)))return {ok:false,reason:'missed'};
  if(u.drs.includes(','+n+','))return {ok:false,reason:'opened'};
  const r=Math.random(),adv=u.x.adv=u.x.adv||{};let k,v;
  if(n>=E.advent.specialFrom&&!Object.values(adv).some(a=>a&&a.i==='fr_wfornament')){k='i';v='fr_wfornament'}
  else if(r<.4){k='o';v=E.advent.orbs[0]+Math.floor(Math.random()*(E.advent.orbs[1]-E.advent.orbs[0]+1))}
  else if(r<.8){k='s';v=E.advent.sf[0]+Math.floor(Math.random()*(E.advent.sf[1]-E.advent.sf[0]+1))}
  else if(r<.9){k='f';v=1}else{k='i';v='em_'+X.ADVENT_EMOJI[n%X.ADVENT_EMOJI.length]}
  /* v1.20.1: an item you already own becomes the most Snowflakes a door can give (writing it again would be refused) */
  if(k==='i'){let have=false;try{have=await owned({i:v})}catch(_){}if(have){k='s';v=E.advent.sf[1]}}
  u.drs+=n+',';u.dl=String(n);u.dk=k;u.dv=v;u.dt=SV;u.x.wq.doors++;const extra={},prize={};
  const dm=BX();if(k==='s'){u.sd+=v*dm;prize.sf=v*dm;ev(u,v*dm,'door')}if(k==='f'){u.fz++;prize.fz=1}
  if(k==='o')prize.o=await payOrbs(u,extra,v*OBX(),'d'+n);
  if(k==='i'){const it=X.ITEMS[v]||{};extra['ich2/inventory/'+me+'/'+v]={at:Date.now(),type:it.type||'event',ev:E.id,src:'advent'};prize.i=v}
  adv[n]=Object.assign({at:Date.now()},prize);
  try{await commit(u,extra)}catch(e){return {ok:false,reason:denied(e)?'refused':'offline',offline:!denied(e)}}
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
  /* v1.21.3: the reads run side by side (one after another took up to a minute on a slow connection: "Loading…") */
  const open=t>=E.santa.openAt;
  const [inn,paired,to,gave,from]=await Promise.all([g('xmas/santa/in/'+me),g('xmas/santa/paired'),g('xmas/santa/to/'+me),g('xmas/santa/g/'+me),open?g('xmas/santa/from/'+me):null]);
  const out={joined:inn===true,signupOpen:t<=E.santa.signupEnd,paired:!!paired,signupEnd:E.santa.signupEnd,pairAt:E.santa.pairAt,openAt:E.santa.openAt,min:E.santa.min,max:E.santa.max};
  if(to){const u=S().user(String(to));out.match={id:String(to),username:u?u.username:''};if(!u&&r.wantUser)r.wantUser(String(to))}
  if(open&&out.joined){const u=base();const [gg,op]=await Promise.all([from?g('xmas/santa/g/'+from):null,to?g('xmas/santa/op/'+to):null]);
    if(from){const fu=S().user(String(from));out.gift=gg?{amt:num(gg.amt),st:u.so?'open':'held',from:{id:String(from),username:fu?fu.username:''}}:{none:true};out.from=String(from)}
    out.matchOpened=!!op;out.giverPaid=!!u.sv}
  /* v1.21.3: "They opened it!" shows once your match has opened your gift (it always said "waiting under the tree") */
  if(gave)out.gave={amt:num(gave.amt),st:out.matchOpened?'open':'held'};
  FB.santa=out;return out}
async function santaOpen(){const t=now();if(t<E.santa.openAt)return {ok:false,reason:'early'};const info=await santaInfo();if(!info.gift||info.gift.none)return {ok:false,reason:'nogift'};
  if(info.gift.st==='open')return {ok:false,reason:'opened'};const me=meId(),u=roll(base(),t),amt=info.gift.amt;
  const sx=E.santa.sf*BX();u.ss+=sx;u.so=SV;ev(u,sx,'santa');
  const extra={['xmas/santa/op/'+me]:SV};await payOrbs(u,extra,amt,'santa');
  try{await commit(u,extra)}catch(e){return {ok:false,reason:'refused'}}syncWallet(extra['ich2/orbs/'+me]);await santaGiverBonus();return {ok:true,opened:{amt}}}
async function santaGiverBonus(){const info=FB.santa&&FB.santa.match?FB.santa:await santaInfo();const u=base();if(u.sv||!info.match||!info.gave||!info.matchOpened)return;
  const v=roll(base(),now()),sx=E.santa.sf*BX();v.ss+=sx;v.sv=SV;ev(v,sx,'santa');try{await commit(v)}catch(_){}}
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

/* ---------------- v1.18 the Christmas Wheel ---------------- */
/* spin: one write that stamps the database's time (kt). The rules only allow it with `need` messages counted this clock
   hour and no spin yet this hour. The prize is the reward-table slot kt % 50, so it's known only after the write. */
async function wheelSpin(){const W=E.wheel;if(!W)return {ok:false,reason:'action'};if(!isLive())return {ok:false,reason:live().paused?'paused':'over'};
  let u=roll(base(),now());if(u.kt&&u.kc!==u.kt){const c=await wheelClaim();if(!c.ok)return c;u=roll(base(),now())}
  const t=now(),h=X.hourKey(t),n=u.kh===h?u.kn:0;
  if(u.kt>=h*X.HOUR)return {ok:false,reason:'wspun',msg:'You already spun the wheel this hour. Next spin at '+new Date((h+1)*X.HOUR).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'.'};
  if(n<W.need)return {ok:false,reason:'wneed',msg:'Send '+(W.need-n)+' more message'+(W.need-n===1?'':'s')+' in Itsuki’s Chat Hub this hour to unlock the wheel.'};
  u.kt=SV;u.kz=num(u.kz)+1;
  try{await commit(u,null,false)}catch(e){return {ok:false,reason:denied(e)?'wrefused':'offline',msg:denied(e)?'The wheel didn’t spin. Your messages may not have been counted yet; try again in a few seconds.':null}}
  const v=base();if(!v.kt||v.kt<h*X.HOUR)return {ok:false,reason:'offline'};
  const c=await wheelClaim();return Object.assign({spun:true,kt:v.kt,slot:X.wheelSlot(v.kt),prizeId:X.WHEEL_SLOTS[X.wheelSlot(v.kt)]},c)}
async function owned(p){const me=meId(),g=async q=>{try{return await R().getT(q,8000)}catch(_){return undefined}};
  /* v1.20: the Special Snowflake role can't be had after Christmas Day: landing on it then pays the duplicate Orbs */
  if(p.r==='special'&&!p.shop&&X.ROLES.special&&X.ROLES.special.until&&now()>=X.ROLES.special.until)return true;
  if(p.r){const v=await g('xmas/role/'+me+'/'+p.r);if(v===undefined)throw new Error('offline');return v===true}
  if(p.i){const v=await g('ich2/inventory/'+me+'/'+p.i);if(v===undefined)throw new Error('offline');return v!=null}return false}
/* claim the last spin's prize: Orbs / Snowflakes / a role / an item or badge, all in one write with kc = kt */
async function wheelClaim(){const me=meId(),t=now(),u=roll(base(),t);if(!u.kt||u.kc===u.kt)return {ok:false,reason:'wnone'};
  const id=X.WHEEL_SLOTS[X.wheelSlot(u.kt)],p=X.wheelPrize(u.kt),extra={};let dup=false;
  try{dup=await owned(p)}catch(_){return {ok:false,reason:'offline'}}
  u.kc=u.kt;const wm=BX(),want=(dup?E.wheel.dupOrbs:num(p.o))*OBX(),orbs=await payOrbs(u,extra,want,'w');
  if(p.s){u.sk=num(u.sk)+p.s*wm;ev(u,p.s*wm,'wheel')}
  if(!dup&&p.r)extra['xmas/role/'+me+'/'+p.r]=true;
  if(!dup&&p.i){const it=X.ITEMS[p.i]||{};extra['ich2/inventory/'+me+'/'+p.i]={at:Date.now(),type:it.type||'event',ev:E.id,src:'wheel'};if(p.b)extra['ich2/users/'+me+'/badges/'+p.b]=p.b}
  u.x.wh=(u.x.wh||[]).concat([[u.kt,id,dup?1:0]]).slice(-20);
  let lost=null;
  try{await commit(u,extra,!!p.s)}catch(e){if(!denied(e))return {ok:false,reason:'offline',offline:true};console.warn('[xmas] wheel claim refused',e&&(e.code||e.message));
    /* v1.18.8: never leave the wheel stuck on one claim the database won't take (it blocks every later spin). Try again
       without the Orbs, then as a bare "this spin is claimed" (the prize is lost, but the wheel works again). */
    const ok=async(v,x,lb)=>{try{await commit(v,x,lb);return true}catch(e2){console.warn('[xmas] wheel claim retry refused',e2&&(e2.code||e2.message));return false}};
    const v=roll(base(),now()),ex=Object.assign({},extra);delete ex['ich2/orbs/'+me];delete v.ol;
    if(p.s){v.sk=num(v.sk)+p.s*wm;ev(v,p.s*wm,'wheel')}v.kc=v.kt;v.x.wh=u.x.wh;
    if(orbs&&await ok(v,ex,!!p.s))lost='orbs';
    else{const w=roll(base(),now());w.kc=w.kt;w.x.wh=u.x.wh;if(await ok(w,null,false))lost='all';else return {ok:false,reason:'wrefused',msg:'The database refused this claim. Reload the page and try again.'}}
    delete extra['ich2/orbs/'+me]}
  syncWallet(extra['ich2/orbs/'+me]);const badges=await claimBadges().catch(()=>[]);later(settle);
  if(lost)return {ok:true,prize:Object.assign({id,dup},p,{o:undefined,lost,s:lost==='all'?undefined:(p.s?p.s*wm:undefined),boost:wm}),badges};
  return {ok:true,prize:Object.assign({id,dup},p,{o:orbs||undefined,full:orbs<want||undefined,s:p.s?p.s*wm:undefined,boost:wm}),badges}}
FB.wheelSpin=wheelSpin;FB.wheelClaim=wheelClaim;
/* limited-time badges: Christmas Eve / Day / New Year (on the day) and spin counts. Claimed automatically. */
function badgesDue(u,t){const out=[];if(!E.dateBadges)return out;Object.keys(E.dateBadges).forEach(k=>{if(X.dateBadgeNow(k,t))out.push([k,'date'])});
  (E.wheel.spinBadges||[]).forEach(([n,k])=>{if(num(u.kz)>=n)out.push([k,'spin'])});
  /* v1.30.5: Snowflakes earned, as the database has them (not the ones still on their way) */(E.marks||[]).forEach(([n,k])=>{if(num(FB.raw&&FB.raw.sf)>=n)out.push([k,'mark'])});return out}
const bdNo={};/* refused: try again in 10 minutes */
async function claimBadges(){if(!FB.raw)return [];const me=meId(),t=now(),u=base(),got=[];if(FB.removed&&FB.removed.event)return got;
  for(const [k,src] of badgesDue(u,t)){if(FB.badges[k]||bdNo[k]>Date.now())continue;let have=null;try{have=await R().getT('ich2/inventory/'+me+'/bd_'+k,8000)}catch(_){continue}
    if(have){FB.badges[k]=1;continue}
    const up={['ich2/users/'+me+'/badges/'+k]:k,['ich2/inventory/'+me+'/bd_'+k]:{at:Date.now(),type:'bd',ev:E.id,src}};
    try{try{await R().update(Object.assign({['ich2/users/'+me+'/bdAt/'+k]:SV},up))}catch(e){/* rules from before v1.30.5, or the badge was already on the profile: without the date */await R().update(up)}FB.badges[k]=1;got.push(k)}catch(e){bdNo[k]=Date.now()+6e5;console.warn('[xmas] badge',k,e&&e.message)}}
  if(got.length)try{window.dispatchEvent(new CustomEvent('ich-wheel',{detail:{badges:got}}))}catch(_){}
  return got}
FB.badges={};FB.claimBadges=claimBadges;
/* a mark can be passed while just chatting: look every half minute */
setInterval(()=>{if(FB.started&&FB.raw&&badgesDue(base(),now()).some(([k])=>!FB.badges[k]))claimBadges().catch(()=>{})},30e3);

/* ---------------- leaderboards (read straight from the database) ---------------- */
function staffish(id){const St=S();if(String(id)===String(ICH.SUPER_ID||'3000'))return true;try{return !!(St.isOwner&&St.isOwner(id))||!!(St.isIchStaff&&St.isIchStaff(id))}catch(_){return false}}
/* v1.30.7 ties: the same number = the same place, and the next place counts everybody above it (1, 1, 3). Each row gets p; a tie at the very
   end of the board stays together, so a board can be a little longer than E.lb.size. */
const placed=l=>{let p=0;l.forEach((x,i)=>{if(!i||x.n!==l[i-1].n)p=i+1;x.p=p});return l.filter(x=>x.p<=E.lb.size)};
async function top(){const r=R(),w=weekN(now());const q=async p=>{try{return (await r.getT(p,10000))||{}}catch(_){return {}}};
  const [all,wk,hits,hide,rem,ban]=await Promise.all([q('xmas/lb'),q('xmas/lbw/'+w),q('xmas/lbs'),q('xmas/lbh'),q('xmas/removed'),q('banned')]);
  const keep=id=>!hide[id]&&ban[id]!==true&&!(rem[id]&&(rem[id].lb||rem[id].event))&&!staffish(id);
  const list=o=>placed(Object.entries(o).filter(([id,n])=>keep(id)&&num(n)>0).map(([id,n])=>({id,n:num(n)})).sort((a,b)=>b.n-a.n));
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
/* the end: 3000's page hands out the leaderboard prizes once (during the recap).
   v1.21.3: E.lbPrizes - Orbs and badges for the top 50 of the event, the top 10 snowball throwers and, after every
   finished week, the top 25 of that week (xmas/wpay/<week> marks a week as paid, xmas/final the end). Only 3000 may
   write any of these (the root rule), so nothing new is needed in the rules. */
const prizeOf=(tab,rank)=>{for(const [a,b,o,i] of ((E.lbPrizes||{})[tab]||[]))if(rank>=a&&rank<=b)return {o:num(o),i:i||null};return null};
async function ranked(path){const r=R();const q=async p=>{try{return (await r.getT(p,10000))||{}}catch(_){return {}}};
  const [o,hide,rem,ban]=await Promise.all([q(path),q('xmas/lbh'),q('xmas/removed'),q('banned')]);
  const keep=id=>!hide[id]&&ban[id]!==true/* v1.30.5: a suspended account wins nothing */&&!(rem[id]&&(rem[id].lb||rem[id].event))&&!staffish(id);
  return placed(Object.entries(o).filter(([id,n])=>keep(id)&&num(n)>0).map(([id,n])=>({id,n:num(n)})).sort((a,b)=>b.n-a.n))}
/* adds the prizes of one board to a payout: pay[id] = {o, items, best:[rank,tab]} */
function addPrizes(pay,list,tab){list.forEach(x=>{const p=prizeOf(tab,x.p);if(!p)return;const e=pay[x.id]||(pay[x.id]={o:0,items:[],rank:0,tab:''});
  e.o+=p.o;if(p.i)e.items.push(p.i);if(!e.rank||tab!=='hits'){e.rank=x.p;e.tab=tab}})}
/* one write: badges + inventory rows + each winner's Orbs (read fresh, added, capped like every grant) */
/* claims the mark first (with a random token) and pays only if that claim survived: 3000 in two tabs can't pay twice.
   A claim that never got paid (the tab closed mid-way) is retried after 10 minutes. */
const unpaid=v=>!v||(!v.paid&&v.claim&&Date.now()-num(v.cat)>600e3);
async function payout(pay,mark,code,src){const r=R(),key=Object.keys(mark)[0],tok=Math.random().toString(36).slice(2,12);
  await r.update({[key]:{claim:tok,cat:Date.now()}});await new Promise(res=>setTimeout(res,1500));
  let back=null;try{back=await r.getT(key,8000)}catch(_){return}if(!back||back.claim!==tok)return;
  const up={[key]:Object.assign({},mark[key],{claim:tok,cat:back.cat,paid:true})},ids=Object.keys(pay),cur={};let i=0;
  await Promise.all(Array.from({length:Math.min(8,ids.length)},async()=>{while(i<ids.length){const id=ids[i++];try{cur[id]=num(await r.getT('ich2/orbs/'+id+'/n',8000))}catch(_){cur[id]=null}}}));
  const ts=Date.now().toString(36);
  ids.forEach(id=>{const e=pay[id];e.items.forEach(itemId=>{const it=X.ITEMS[itemId];if(!it)return;up['ich2/inventory/'+id+'/'+itemId]={at:Date.now(),type:it.type,ev:E.id,src};if(it.type==='bd')up['ich2/users/'+id+'/badges/'+it.key]=it.key});
    if(e.o>0&&cur[id]!=null){up['ich2/orbs/'+id+'/n']=Math.min(10000000,cur[id]+e.o);up['ich2/orbs/'+id+'/last']=('lb:'+code+':'+(e.tab==='hits'?'h':'')+e.rank+':'+e.o+':'+ts).slice(0,40)}});
  await r.update(up)}
const isSuper=()=>meId()===String(ICH.SUPER_ID||'3000');
async function finalize(){if(!isSuper()||phase()!=='recap')return;const r=R();let f=null;try{f=await r.getT('xmas/final',8000)}catch(_){return}if(!unpaid(f))return;
  const [all,hits]=await Promise.all([ranked('xmas/lb'),ranked('xmas/lbs')]),pay={};addPrizes(pay,hits,'hits');addPrizes(pay,all,'all');
  try{await payout(pay,{'xmas/final':{at:SV,top:all.filter(x=>x.p<=10)}},'e','top')}catch(e){console.warn('[xmas] finalize',e)}}
/* v1.30.5 the top 10's honours, once, right after finalize() paid the Orbs: every badge from their place down, the top 10 role, Nitro, and
   xmas/pod (who placed where, and when) for the badges' text. Goes by the top 10 that was PAID (xmas/final), so nobody can slip in later.
   Its own mark (xmas/honors): also catches up when an older version of the page did the paying. Only 3000 can write any of this. */
const SV_DAY=864e5;
async function honors(){if(!isSuper()||phase()!=='recap'||!E.honors)return;const r=R(),H=E.honors,get=async p=>r.getT(p,10000);let f,m;
  try{f=await get('xmas/final');m=await get('xmas/honors')}catch(_){return}if(!f||!f.paid||!unpaid(m))return;
  const tok=Math.random().toString(36).slice(2,12);await r.update({'xmas/honors':{claim:tok,cat:Date.now()}});await new Promise(res=>setTimeout(res,1500));
  const back=await get('xmas/honors').catch(()=>null);if(!back||back.claim!==tok)return;
  const ten=placed(Object.values(f.top||{}).map(x=>({id:String(x.id),n:num(x.n)})))/* more than ten if 10th place is a tie */,at=num(f.at)||Math.round(now()),t=Math.round(now()),pod={at,r:{},hits:{},wk:{}},up={};
  const wp=await get('xmas/wpay'),all=await ranked('xmas/lb'),hits=await ranked('xmas/lbs'),first=weekN(live().start);
  ten.forEach(x=>{pod.r[x.id]={p:x.p,n:x.n}});all.forEach(x=>{if(!pod.r[x.id])pod.r[x.id]={p:Math.max(x.p,11),n:x.n}});
  hits.filter(x=>x.p<=10).forEach(x=>{pod.hits[x.id]={p:x.p,n:x.n}});
  Object.entries(wp||{}).forEach(([w,v])=>{if(!v||!v.paid)return;/* weeks paid before v1.30.7 have no p: one winner */Object.values(v.top||{}).filter((a,i)=>a&&a.id!=null&&(a.p?a.p===1:!i)).forEach(a=>{const e=pod.wk[a.id]||(pod.wk[a.id]={w:'',at:0});e.w+=(e.w?',':'')+(w-first+1);e.at=Math.max(e.at,num(v.at))})});
  for(const x of ten){const rank=x.p,have=(await get('ich2/users/'+x.id+'/badges'))||{};
    H.badges.forEach(([to,k])=>{if(rank>to||have[k]===k)return;up['ich2/users/'+x.id+'/badges/'+k]=k;up['ich2/inventory/'+x.id+'/bd_'+k]={at,type:'bd',ev:E.id,src:'top'}});
    up['xmas/role/'+x.id+'/'+H.role]=true;
    /* added to what's left of a Nitro they bought with Orbs */
    if(rank<=H.nitroTop){const u=Math.max(t,num(await get('ich2/nitroTrial/'+x.id)))+H.nitroDays*SV_DAY;up['ich2/nitroTrial/'+x.id]=u;pod.r[x.id].nt=u}}
  up['xmas/pod']=pod;up['xmas/honors']={claim:tok,cat:back.cat,at:SV,paid:true};
  try{await r.update(up);ICH.toast('Winterfest prizes: the top 10 have their badges, role and Nitro.','ok')}catch(e){console.warn('[xmas] honors',e);ICH.toast('The database refused the top 10 prizes. Publish the latest rules, then reload.','err')}}
/* the Snowflake badges of people who didn't open the site after passing a mark. Once; safe to run again. */
async function marksAll(){if(!isSuper()||phase()!=='recap'||!E.marks)return;const r=R();if(await r.getT('xmas/marksDone',8000))return;
  const lb=(await r.getT('xmas/lb',15000))||{},rem=(await r.getT('xmas/removed',8000))||{},ids=Object.keys(lb).filter(id=>num(lb[id])>=E.marks[0][0]&&!(rem[id]&&rem[id].event));
  for(let i=0;i<ids.length;i+=20){const up={},dates={};await Promise.all(ids.slice(i,i+20).map(async id=>{const have=(await r.getT('ich2/users/'+id+'/badges',10000))||{};
      E.marks.forEach(([n,k])=>{if(num(lb[id])<n||have[k]===k)return;up['ich2/users/'+id+'/badges/'+k]=k;up['ich2/inventory/'+id+'/bd_'+k]={at:Date.now(),type:'bd',ev:E.id,src:'mark'};dates['ich2/users/'+id+'/bdAt/'+k]=SV})}));
    if(Object.keys(up).length)try{await r.update(Object.assign({},up,dates))}catch(_){await r.update(up)}}
  await r.update({'xmas/marksDone':SV})}
/* every finished week of the event (the last one once the event is over), oldest first, each paid once */
async function payWeeks(){if(!isSuper())return;const r=R(),t=now(),first=weekN(live().start),endW=weekN(live().end||E.end),curW=weekN(t);
  const last=t>(live().end||E.end)?endW:Math.min(endW,curW-1);if(last<first)return;
  let paid={};try{paid=(await r.getT('xmas/wpay',8000))||{}}catch(_){return}
  for(let w=first;w<=last;w++){if(!unpaid(paid[w]))continue;const list=await ranked('xmas/lbw/'+w),pay={};addPrizes(pay,list,'wk');
    try{await payout(pay,{['xmas/wpay/'+w]:{at:SV,top:list.filter(x=>x.p<=10)}},'w'+(w-first+1),'week')}catch(e){console.warn('[xmas] week prizes',w,e);return}}}
FB.prizeOf=prizeOf;FB._prizes={payWeeks:()=>payWeeks(),finalize:()=>finalize(),honors:()=>honors(),marksAll:()=>marksAll(),ranked};   /* tests */

/* ---------------- the page's calls ---------------- */
function view(extra){const r=rich(),t=now(),w=weekN(t),gold=goldHere();
  return Object.assign({ok:true,now:t,phase:phase(),live:live(),sf:r.sf,gold,goldVia:meId()===String(ICH.SUPER_ID||'3000')?'owner':FB.gold?'bought':gold?'nitro':null,
    claimable:claimable().length,meter:{w,n:Math.round(meterTotal()),goal:E.meter.goal},santa:FB.santa||null,
    shop:{left:shopLeft(),spent:num(base().sx)},boost:BX(),orbBoost:OBX(),gift:E.gift?{now:X.giftNow(t),open:base().cls.includes(','+E.gift.key+',')}:null},extra||{})}
FB.view=view;
FB.call=async function(a,b){b=b||{};if(!meId())return {ok:false,reason:'auth'};
  if(/^o[A-Z]/.test(a))return owner(a,b);
  if(FB.removed&&FB.removed.event&&!/^santa(Open)?$|^status$/.test(a))return {ok:false,reason:'removed',msg:'You were removed from Winterfest by ICH staff.'};
  return enqueue(async()=>{
    try{
      if(a==='status'){await login().catch(e=>console.warn('[xmas] login',e));await settle().catch(()=>{});await santaInfo().catch(()=>{});later(santaGiverBonus);
        {const u=base();if(u.kt&&u.kc!==u.kt)await wheelClaim().catch(()=>{})}await claimBadges().catch(()=>{});return view()}
      if(a==='wheelSpin')return Object.assign(view(),await wheelSpin());
      if(a==='buyLevel')return Object.assign(view(),await buyLevel());
      if(a==='shopBuy')return Object.assign(view(),await shopBuy(String(b.k||'')));
      if(a==='wheelClaim')return Object.assign(view(),await wheelClaim());
      if(a==='claim'){const k=(b.track==='g'?'g':'f')+(+b.tier);const j=await claimOne(k);return Object.assign(view(),j)}
      if(a==='claimAll'||a==='buyGold'){if(a==='buyGold')FB.gold=true;const got=[],want=()=>claimable().filter(k=>a==='claimAll'||k[0]==='g');
        /* v1.18.8: claiming pays quests / weekly challenges too, and their Snowflakes can unlock more tiers: keep going until none are left */
        let stop=false;for(let round=0;round<8&&!stop;round++){const list=want();if(!list.length){await settle().catch(()=>{});if(!want().length)break;continue}
          for(const k of list){const j=await claimOne(k);if(!j.ok){stop=true;break}got.push(...j.got)}}
        return view({got})}
      if(a==='gift')return Object.assign(view(),await giftOpen());
      if(a==='hourly')return Object.assign(view(),await hourly());
      if(a==='openDoor')return Object.assign(view(),await openDoor(b.door));
      if(a==='throw')return Object.assign(view(),await snowball(b.target));
      if(a==='hide'){await R().update({['xmas/lbh/'+meId()]:b.on?true:null});FB.lbh=!!b.on;return view()}
      if(a==='snowOk'){const u=roll(base(),now());u.x.noSnow=!b.on;await commit(u,null,false);return view()}
      if(a==='santaJoin'||a==='santaLeave'){await R().update({['xmas/santa/in/'+meId()]:a==='santaJoin'?true:null});await santaInfo();return view()}
      /* v1.21.3: send/open first, THEN draw: view() before the await kept the old state, so the page still offered
         "Wrap and send" after the gift had gone (a 2nd try was refused) and the opened gift still showed as wrapped */
      if(a==='santaGift'){const r=await santaGift(b.amt);return Object.assign(view(),r)}
      if(a==='santaOpen'){const r=await santaOpen();return Object.assign(view(),r)}
    }catch(e){console.warn('[xmas]',a,e);const bug=e instanceof TypeError||e instanceof ReferenceError||e instanceof RangeError;/* v1.26.1: a mistake in the page isn't "the server can't be reached" */
      return {ok:false,reason:denied(e)?'refused':bug?'bug':'offline',offline:!denied(e)&&!bug,err:String(e&&e.stack||e).slice(0,600),msg:denied(e)?'The database refused that. If this keeps happening, the site owner needs to publish the latest rules.':bug?'Something in the page went wrong ('+String(e.message).slice(0,90)+'). Nothing was lost. Please send this to #reports.':null}}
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
  r.listenRaw('xmas/role/'+me,v=>{FB.roles=v&&typeof v==='object'?v:{};FB.push()});
  const gen=r.gen;let mw=null;const watchMt=()=>{if(r.gen!==gen)return;const w=weekN(now());if(w===mw)return;if(mw!=null)r.unlisten('xmas/mt/'+mw);mw=w;r.listenRaw('xmas/mt/'+w,v=>{FB.mt=v&&typeof v==='object'?v:{};FB.push()})};watchMt();setInterval(watchMt,60e3);
  r.listenRaw('xmas/rw/v',v=>{FB.rwLive=v||null});
  seedTable().catch(()=>{});setTimeout(()=>{santaPair().catch(()=>{})},4000);
  /* prizes wait for staff roles to load (staff are never ranked), then check again every hour */
  setTimeout(()=>{const go=()=>r.gen!==gen||!r.me?0:payWeeks().catch(()=>{}).then(()=>finalize()).then(()=>honors()).then(()=>marksAll()).catch(e=>console.warn('[xmas] prizes',e&&e.message));go();setInterval(go,3600e3)},20000);   /* weeks first: the end-of-event notice is the last word */
  return true};
FB.reset=()=>{Object.assign(FB,{started:false,raw:null,gold:false,cfgo:{},hits:{},lbh:false,removed:null,roles:{},mt:{},santa:null,rwLive:null,ownerReady:false,queue:Promise.resolve()})};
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
