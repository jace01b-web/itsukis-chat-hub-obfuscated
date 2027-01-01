/* js/features/xmas.js - Winterfest 2026 + the Christmas Pass (v1.12).
 *
 * The page never decides anything: every Snowflake, tier, quest, door and reward comes from the backend (op 'x',
 * api/_xmas.js). Online the page listens to three small nodes it is allowed to read - its own progress (xmas/u/<me>),
 * the live dates (xmas/pub/live) and this week's meter - so progress shows up without polling, and asks the backend for a
 * status (which also counts any chat not counted yet) when the event page opens, once at start and after each action.
 * If the backend can't be reached, the page shows "Event progress will catch up soon" and chat carries on as normal.
 *
 * ?mode=local (the offline demo) runs a small stand-in for the backend in this file, with the same numbers, so every
 * screen can be tried without a server. */
(function(){
'use strict';
const ICH=window.ICH,X=ICH.XMAS;if(!X)return;
const E=X.EVENT,{$,esc,icon}=ICH,ui=()=>ICH.ui,S=()=>ICH.Store,A=ICH.actions,ART=()=>ICH.XmasArt||{};
const ONLINE=ICH.MODE==='online',R=()=>ICH.Remote,G=()=>ICH.Guard;
const OFF=()=>ONLINE?'ich':'s_ich';
const num=v=>typeof v==='number'&&isFinite(v)?v:0;
const now=()=>Date.now()+(ONLINE&&R()?(+R().skew||0):0);
const DAYMS=86400e3;
/* v1.18.6 the Christmas boost (Snowflakes x5 from Dec 20, x15 on Christmas Day; Orbs aren't boosted since v1.22.8) */
const BOOST=t=>X.boostAt?X.boostAt(t==null?now():t):1;
const OBOOST=t=>X.orbBoostAt?X.orbBoostAt(t==null?now():t):1;   /* v1.22.9: x5 on Christmas Day, else 1; not for the Pass */
const XS={live:null,u:null,v:null,meter:null,top:null,final:null,gold:false,tab:'today',lb:'wk',err:false,loading:false,busy:'',lastTier:null,hitSeen:null,
  started:false,santa:null,opening:null,ownerStats:null,ownerBusy:false,statusAt:0,pending:null,wheelRot:0,wheelSpinning:false};
ICH.Xmas=XS;
const phase=()=>X.phase(now(),XS.live);
const fxOn=()=>{try{return (S().pref?S().pref('appearance',{}):{}).holiday!==false}catch(_){return true}};
/* v1.21.2: Lite mode no longer means "no animations": only Reduce Motion or the lag watchdog's last step (anim-still) does */
const reduced=()=>{try{const c=document.documentElement.classList;return c.contains('reduce-motion')||c.contains('anim-still')}catch(_){return true}};
const meId=()=>S()&&S().meId&&S().meId();
const fmtN=n=>Number(n||0).toLocaleString('en-US');
const SF='❄';
const SNOW_SVG='<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M8 1v14M1.9 4.5l12.2 7M1.9 11.5l12.2-7"/></g></svg>';
const ORB_SVG='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><defs><radialGradient id="xmOrb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e9e4ff"/><stop offset=".45" stop-color="#8b78ff"/><stop offset="1" stop-color="#3b2aa8"/></radialGradient></defs><circle cx="12" cy="12" r="9.5" fill="url(#xmOrb)" stroke="#0e0e11" stroke-width="1.2"/><circle cx="8.6" cy="8.4" r="2" fill="#fff" opacity=".75"/></svg>';
const FREEZE_SVG='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 2C9 6 6 8.5 6 13a6 6 0 0 0 12 0c0-4.5-3-7-6-11Z" fill="#7fd6ff" stroke="#0e0e11" stroke-width="1.3" stroke-linejoin="round"/><path d="M12 9v9M8.5 11.5l7 4M8.5 15.5l7-4" stroke="#f4f4f6" stroke-width="1.3" stroke-linecap="round"/></svg>';

/* ======================= reading progress (the same formulas as the backend; display only) ======================= */
function qProgress(u,qid,t){if(FBM())return ICH.XmasFB.qProgress(qid);const c=u.c||{},p=(u.q&&u.q.p)||{};
  switch(qid){case 'gen10':return num(c.gen);case 'winter5':return num(c.win);case 'reply':return num(c.rep);case 'gif':return num(c.gif);
    case 'snow3':return u.sb&&u.sb.d===X.dayKey(t)?num(u.sb.n):0;
    case 'door':{const n=X.adventToday(t);return n&&u.adv&&u.adv[n]?1:0}
    default:return num(p[qid])}}
function wProgress(u,qid,t){if(FBM())return ICH.XmasFB.wProgress(qid);/* v1.23.2: claims6 and hourly20 always showed 0 */const wq=u.wq||{};
  switch(qid){case 'days5':return Object.keys(wq.days||{}).length;case 'streak7':return u.st&&u.st.last>=X.dayKey(t)-1?num(u.st.n):0;
    case 'quests8':return num(wq.qn);case 'snow15':return num(wq.hits);case 'msgs100':return num(wq.msgs);case 'doors5':return num(wq.doors);
    default:return num((wq.p||{})[qid])}}
/* v1.22.7: Orb tiers need earned Snowflakes, not bought ones (sp): how many more to earn, 0 = open */
const orbNeed=(u,rw,n)=>rw&&rw.o?Math.max(0,X.needFor(n)-(num(u&&u.sf)-num(u&&u.sp))):0;
function claimList(u,gold){const tier=X.tierOf(num(u.sf)),out=[],cl=u.cl||{};
  for(let n=1;n<=tier;n++){if(X.rewardOf('f',n)&&!(cl.f||{})[n]&&!orbNeed(u,X.rewardOf('f',n),n))out.push(['f',n]);if(gold&&X.rewardOf('g',n)&&!(cl.g||{})[n]&&!orbNeed(u,X.rewardOf('g',n),n))out.push(['g',n])}
  /* v1.21.6: the new cosmetics on tiers 51-100 */
  if(X.EXTRA)['f','g'].forEach(tr=>{if(tr==='g'&&!gold)return;Object.keys(X.EXTRA[tr]||{}).forEach(n=>{const k=X.EXTRA_OFF+ +n;if(+n<=tier&&!(cl[tr]||{})[k])out.push([tr,k])})});return out}
const tierInfo=sf=>{const tier=X.tierOf(sf);return {tier,need:tier<X.MAX_TIER?X.needFor(tier+1):null,from:X.needFor(tier)}};
function nitroHere(){const me=meId();if(!me)return false;if(me===String(ICH.SUPER_ID||'3000'))return true;try{const r=ICH.Entitlements&&ICH.Entitlements.row(me);return !!(r&&r.tier==='nitro'&&!r.until)}catch(_){return false}}
function goldNow(){const v=XS.v||{};return !!(v.gold||XS.gold||(XS.u&&XS.u.gg)||nitroHere())}
function goldVia(){if(meId()===String(ICH.SUPER_ID||'3000'))return 'owner';if(nitroHere()||(XS.v&&XS.v.goldVia==='nitro'))return 'nitro';if(XS.gold||(XS.v&&XS.v.goldVia==='bought'))return 'bought';if(XS.u&&XS.u.gg)return 'gift';return null}
/* the view the page draws: the last status from the backend, brought up to date with the live progress node */
function V(){const base=XS.v||{},u=XS.u;const t=now(),d=X.dayKey(t),w=X.weekKey(t),gold=goldNow();
  if(!u)return Object.assign({sf:0,tier:tierInfo(0),cl:{},adv:{},quests:[],weekly:[],streak:{n:0,fz:0},snow:{thrown:0,hitBy:0,today:0,recent:[]},chat:{today:0,cap:E.chat.dailyCap}},base,{gold,claimable:base.claimable||0});
  const sf=num(u.sf);
  const quests=(u.q&&u.q.d===d&&u.q.ids?u.q.ids:(base.quests||[]).map(q=>q.id)).map(qid=>{const q=X.DAILY.find(x=>x.id===qid);if(!q)return null;const done=u.q&&u.q.d===d&&u.q.done?u.q.done[qid]:0;
    return {id:qid,t:q.t,n:q.n,have:Math.min(q.n,u.q&&u.q.d===d?qProgress(u,qid,t):0),done:!!done,noSf:done<0}}).filter(Boolean);
  const weekly=(FBM()?ICH.XmasFB.weekly():X.weeklyFor(w)).map(q=>({id:q.id,t:q.t,n:q.n,have:Math.min(q.n,u.wq&&u.wq.w===w?wProgress(u,q.id,t):0),done:!!(u.wq&&u.wq.w===w&&(u.wq.done||{})[q.id])}));
  return Object.assign({},base,{sf,tier:tierInfo(sf),cl:u.cl||{},adv:u.adv||{},hide:u.hide===true,streak:u.st||{n:0,fz:0},gold,quests,weekly,
    chat:{today:u.c&&u.c.d===d?num(u.c.sf):0,cap:E.chat.dailyCap,net:!!(u.c&&u.c.d===d&&u.c.net)},
    snow:{thrown:num(u.sb&&u.sb.t),hitBy:num(u.sb&&u.sb.h),today:u.sb&&u.sb.d===d?num(u.sb.n):0,recent:u.sbr||[],off:u.noSnow===true},
    claimable:claimList(u,gold).length,tb:num(u.tb),wheel:FBM()?(u.wheel||null):!ONLINE?Local.wheelView(u):null,roles:myRoles()})}
ICH.Xmas.view=V;
/* v1.18 the winter roles I own (from the database, or the local demo) */
function myRoles(){if(!ONLINE){const s=Local.state();return s.u.roles||{}}return (ICH.XmasFB&&ICH.XmasFB.roles)||{}}

/* ======================= talking to the backend (or the local stand-in) ======================= */
/* v1.13: no backend = the Firebase-only engine (js/features/xmas-fb.js), checked by the database rules */
const FBM=()=>ONLINE&&!!(ICH.XmasFB&&ICH.XmasFB.on());
async function call(a,extra){
  if(!ONLINE)return Local.call(a,extra||{});
  if(FBM())return ICH.XmasFB.call(a,extra||{});
  if(!G()||!G().call)return {ok:false,reason:'nobackend',offline:true};
  return G().call('xmas',{body:Object.assign({a},extra||{}),timeout:a==='status'?15000:12000})}
const REASON={claimed:'Already claimed.',locked:'You haven’t reached that tier yet.',gold:'That’s a Gold Pass reward.',notbought:'Gold isn’t on your account yet.',opened:'You already opened that door.',
  early:'Not yet! Come back on that day.',missed:'That door was missed more than 3 days ago.',paused:'Earning is paused by ICH staff for a moment.',over:'Winterfest has ended.',notyet:'Winterfest hasn’t started yet.',
  slow:'Slow down a little.',wnone:'There’s no prize waiting.',wrefused:'The wheel didn’t spin. Try again in a few seconds.',closed:'Secret Santa sign-ups are closed.',nomatch:'You don’t have a match yet.',gave:'You already sent your gift.',amt:'Pick 100 to 500 Orbs.',
  nogift:'There’s no gift for you.',giftearly:'Your present opens on Christmas Day.',giftopen:'You already opened your Christmas present.',target:'You can’t throw at that person.',busy:'Busy, try again.',auth:'Sign in again.',noaccount:'Account not found.'};
const errMsg=j=>(j&&j.msg)||(j&&j.offline?'Event progress will catch up soon. The event server can’t be reached right now.':REASON[j&&j.reason]||'Something went wrong. Try again.');
async function status(quiet){
  if(XS.loading)return;if(quiet&&ONLINE&&!FBM()&&G()&&G().down&&Date.now()-(G().downAt||0)<45e3){XS.err='down';XS.statusAt=Date.now();refresh();return}XS.loading=true;if(!quiet)refresh();
  const j=await call('status').catch(()=>({ok:false,offline:true}));
  XS.loading=false;XS.statusAt=Date.now();
  if(j&&j.ok){XS.err=false;XS.v=j;if(j.live)XS.live=Object.assign({},XS.live||{},j.live);if(j.santa)XS.santa=j.santa;if(!ONLINE)XS.u=Local.state().u}
  else XS.err=j&&(j.offline||j.status>=500||j.reason==='nobackend')?'down':(j&&j.msg)||errMsg(j);
  refresh()}
function applyResult(j){if(!j)return;if(j.sf!=null)XS.v=Object.assign({},XS.v||{},j);if(j.santa)XS.santa=j.santa;if(!ONLINE)XS.u=Local.state().u;refresh()}

/* ======================= live updates ======================= */
function onState(v){const prev=XS.u;XS.u=v&&typeof v==='object'?v:null;
  const tier=X.tierOf(num(XS.u&&XS.u.sf));
  if(XS.lastTier!=null&&tier>XS.lastTier)levelUp(XS.lastTier,tier);
  XS.lastTier=tier;
  const hits=(XS.u&&XS.u.sbr)||[],lastAt=hits.length?hits[hits.length-1][1]:0;
  if(XS.hitSeen!=null&&lastAt>XS.hitSeen)hits.filter(h=>h[1]>XS.hitSeen).slice(-2).forEach(h=>gotHit(String(h[0])));
  XS.hitSeen=Math.max(XS.hitSeen||0,lastAt);
  if(prev&&XS.u&&num(XS.u.sf)<num(prev.sf)&&XS.u.ev&&XS.u.ev.length&&XS.u.ev[XS.u.ev.length-1][2]==='takeback')ICH.toast&&ICH.toast(SF+' A deleted message’s Snowflakes were taken back.');
  refresh()}
let meterW=null;
function watchMeter(){const w=X.weekKey(now());if(w===meterW)return;if(meterW!=null)R().unlisten('xmas/pub/meter/'+meterW);meterW=w;R().listenRaw('xmas/pub/meter/'+w,v=>{XS.meter=num(v);refresh()})}
function startFB(){const F=ICH.XmasFB;F.hook();
  const ok=F.start(()=>{const lv=F.view().live;XS.live={start:lv.start,end:lv.end,paused:lv.paused};R().setXmasLive&&R().setXmasLive(XS.live);XS.gold=F.gold;XS.meter=Math.round(F.meterTotal());onState(F.rich())});
  if(!ok)return;XS.started=true;if(phase()!=='over')setTimeout(()=>status(true),4000)}
function startOnline(){if(XS.started||!ONLINE||!R()||!R().ready||!R().listenRaw||!meId())return;if(FBM())return startFB();XS.started=true;const me=meId();
  R().listenRaw('xmas/pub/live',v=>{XS.live=v&&typeof v==='object'?v:null;R().setXmasLive&&R().setXmasLive(XS.live);refresh()});
  R().listenRaw('xmas/u/'+me,v=>onState(v));
  R().listenRaw('xmas/gold/'+me,v=>{XS.gold=v!=null;refresh()});
  R().listenRaw('xmas/pub/final',v=>{XS.final=v||null});
  watchMeter();
  if(phase()!=='over')setTimeout(()=>status(true),5000)}
function startLocal(){if(XS.started||ONLINE||!meId())return;XS.started=true;XS.live=null;onState(Local.state().u);status(true)}
/* sign-in / sign-out: (re)start once the app is up */
setInterval(()=>{const gen=ONLINE&&R()?R().gen:0;
  /* v1.23.2: signed out and in again without a reload: start over, or the event showed the last account's progress, frozen */
  if(XS.started&&XS.gen!=null&&XS.gen!==gen){XS.started=false;XS.u=null;XS.v=null;XS.lastTier=null;XS.hitSeen=null;meterW=null;if(ICH.XmasFB&&ICH.XmasFB.reset)ICH.XmasFB.reset();wfeWant.clear();Object.keys(WFE).forEach(k=>delete WFE[k]);wfeMineSeen=null}
  XS.gen=gen;if(!ICH.ready||!meId()){if(XS.started&&!meId()){XS.started=false;XS.u=null;XS.v=null;XS.lastTier=null;XS.hitSeen=null}return}
  if(ONLINE)startOnline();else startLocal();if(ONLINE&&XS.started&&!FBM())watchMeter()},1500);

/* ======================= little celebrations ======================= */
ICH.fx=ICH.fx||{};
/* a short confetti burst (canvas, ~1.5 s). Nothing in lite mode or with reduced motion. */
ICH.fx.confetti=ICH.fx.confetti||function(o){if(reduced())return;o=o||{};const c=document.createElement('canvas'),d=Math.min(2,devicePixelRatio||1),w=innerWidth,h=innerHeight;
  c.width=w*d;c.height=h*d;c.className='xm-confetti';c.setAttribute('aria-hidden','true');document.body.appendChild(c);const x=c.getContext('2d');x.scale(d,d);
  const cols=o.colors||['#c8102e','#e6b422','#2f8a4f','#f4f4f6','#7fd6ff'],ox=o.x!=null?o.x:w/2,oy=o.y!=null?o.y:h*.35;
  const P=Array.from({length:70},()=>({x:ox,y:oy,vx:(Math.random()-.5)*12,vy:-Math.random()*11-3,r:Math.random()*360,vr:(Math.random()-.5)*14,s:5+Math.random()*5,c:cols[Math.floor(Math.random()*cols.length)]}));
  const t0=performance.now();(function f(ts){const k=(ts-t0)/1500;x.clearRect(0,0,w,h);if(k>=1){c.remove();return}
    P.forEach(p=>{p.vy+=.35;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;x.save();x.globalAlpha=1-k;x.translate(p.x,p.y);x.rotate(p.r*Math.PI/180);x.fillStyle=p.c;x.fillRect(-p.s/2,-p.s/3,p.s,p.s*.6);x.restore()});requestAnimationFrame(f)})(t0)};
function generalId(){const ch=(S().channels?S().channels(OFF()):[])||[];const g=ch.find(c=>c.id==='global'||c.cid==='general'||c.name==='general');return g?g.id:null}
function levelUp(from,to){
  ICH.toast&&ICH.toast(SF+' Tier '+to+' reached on the Christmas Pass!'+(claimList(XS.u||{},goldNow()).length?' Rewards are waiting.':''),'ok');
  ICH.fx.confetti();
  /* a line in chat that only you can see (never sent to anyone) */
  try{const r=ICH.route||{};const ch=r.page==='server'&&r.a===OFF()&&r.b&&r.b[0]!=='@'?r.b:generalId();if(ch&&S().systemNotice)S().systemNotice(ch,SF+' You reached tier '+to+' of the Christmas Pass. Open the Pass to claim your rewards.')}catch(_){}}
function gotHit(byId){const who=S().user(byId);const name=who?S().displayName(byId):'Someone';
  ICH.toast&&ICH.toast(SF+' '+name+' hit you with a snowball!');
  const av=document.querySelector('.userpanel .up-id .av');if(av&&!reduced()){av.classList.remove('xm-splat');void av.offsetWidth;av.classList.add('xm-splat');setTimeout(()=>av.classList.remove('xm-splat'),1400)}}

/* ======================= small helpers for the page ======================= */
function cd(ms){ms=Math.max(0,ms);const d=Math.floor(ms/DAYMS),h=Math.floor(ms%DAYMS/3600e3),m=Math.floor(ms%3600e3/60e3);return d?d+'d '+h+'h':h?h+'h '+m+'m':m+'m'}
const nextMidnight=()=>X.dayStart(X.dayKey(now())+1);
const nextMonday=()=>X.weekStart(X.weekKey(now())+1);
function rewardIcon(rw,size){if(!rw)return '';if(rw.o)return '<span class="xm-rw-o">'+ORB_SVG+'<b>'+fmtN(rw.o)+'</b></span>';if(rw.fz)return '<span class="xm-rw-fz">'+FREEZE_SVG+'</span>';
  if(rw.i)return ART().preview?ART().preview(rw.i,S().me(),size||56):'';return ''}
function rewardName(rw){if(!rw)return '';if(rw.o)return fmtN(rw.o)+' Orbs';if(rw.fz)return 'Streak Freeze';if(rw.sf)return '+'+rw.sf+' Snowflakes';const it=X.ITEMS[rw.i];return it?it.name:''}
const TYPE_LABEL={deco:'Avatar Decoration',np:'Nameplate',fx:'Profile Effect',ns:'Name Style',th:'Profile Theme',bb:'Chat Bubble',bd:'Badge',em:'Emoji',fr:'Avatar Frame'};
function meterHtml(compact){const m=XS.meter!=null?XS.meter:num(XS.v&&XS.v.meter&&XS.v.meter.n),pct=Math.min(100,m/E.meter.goal*100);
  return '<div class="xm-meter'+(compact?' sm':'')+'" role="progressbar" aria-label="Snowball Meter" aria-valuenow="'+Math.round(pct)+'" aria-valuemin="0" aria-valuemax="100">'+
    (compact?'':'<div class="xm-meter-h"><b>'+icon('sparkle',14)+' Snowball Meter</b><span>'+fmtN(m)+' / '+fmtN(E.meter.goal)+' messages this week</span></div>')+
    '<div class="xm-meter-bar"><i style="width:'+pct.toFixed(1)+'%"></i>'+E.meter.steps.map(([p,n])=>'<span class="xm-mk'+(pct>=p?' on':'')+'" style="left:'+p+'%" data-tip="'+p+'%: +'+n+' '+SF+' for everyone with 50+ this week"></span>').join('')+'</div>'+
    (compact?'':'<small class="muted">At 25%, 50%, 75% and 100% everyone who '+(FBM()?'chatted in ICH':'earned 50+ Snowflakes')+' this week gets +50, +75, +100 and +200. Resets Monday.</small>')+'</div>'}
function ring(v){const t=v.tier||tierInfo(0),span=t.need!=null?t.need-t.from:1,into=t.need!=null?v.sf-t.from:span,p=Math.max(0,Math.min(1,into/span)),C=2*Math.PI*44;
  return '<div class="xm-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" class="bg"/><circle cx="50" cy="50" r="44" class="fg" stroke-dasharray="'+(C*p).toFixed(1)+' '+C.toFixed(1)+'"/></svg>'+
    '<div class="xm-ring-in"><small>TIER</small><b>'+t.tier+'</b><span>'+SNOW_SVG+' '+fmtN(v.sf)+'</span></div></div>'+
    '<div class="xm-ring-next">'+(t.need!=null?'<b>'+fmtN(t.need-v.sf)+'</b> '+SF+' to tier '+(t.tier+1):'All '+X.MAX_TIER+' tiers done!')+'</div>'}

/* ======================= the page ======================= */
const TABS=[['today','Today','sun'],['wheel','Wheel','starf'],['pass','Pass','star'],['shop','Shop','shop'],['quests','Quests','quest'],['advent','Advent','gift'],['lb','Leaderboard','trophy'],['santa','Secret Santa','gift'],['snow','Snowballs','sparkle'],['set','Settings','settings']];
function hero(v,ph){const t=now(),xm=E.christmas,end=(XS.live&&XS.live.end)||E.end;
  let lights='';for(let i=0;i<16;i++)lights+='<span style="--i:'+i+'"></span>';
  return '<div class="xm-hero">'+(fxOn()&&!reduced()?'<div class="xmas-snow" aria-hidden="true">'+Array.from({length:ICH.isLite&&ICH.isLite()?10:26},(_,i)=>'<i style="--x:'+((i*37)%100)+'%;--d:'+(7+(i*13)%9)+'s;--l:'+(-(i*7)%11)+'s;--s:'+(3+(i*5)%5)+'px"></i>').join('')+'</div>':'')+
    '<div class="xmas-lights" aria-hidden="true">'+lights+'</div>'+
    '<div class="xm-hero-l"><small class="xmas-kicker">ITSUKI’S CHAT HUB · '+esc(E.label.toUpperCase())+'</small><h1>Winterfest</h1>'+
      '<p>Chat, finish quests, open the Advent calendar and throw snowballs to earn Snowflakes '+SF+'. Every tier of the Christmas Pass has something to unwrap.</p>'+
      '<div class="xm-counts">'+(t<xm?'<div class="xm-count"><b>'+cd(xm-t)+'</b><span>until Christmas</span></div>':'<div class="xm-count"><b>🎄</b><span>Merry Christmas!</span></div>')+
      (ph==='live'?'<div class="xm-count"><b>'+cd(end-t)+'</b><span>until the event ends</span></div>':'')+'</div></div>'+
    '<div class="xm-hero-r">'+ring(v)+'</div></div>'+boostStrip(ph)+meterHtml(false)}
/* v1.18.6 the Christmas boost: a strip under the hero (coming soon / x5 / x15 on Christmas Day) */
function boostStrip(ph){const b=E.boost;if(!b||ph!=='live')return '';const t=now(),m=BOOST(t);
  if(m>1){const xd=m===b.dayX;return '<div class="xm-boost on'+(xd?' xday':'')+'"><span class="xm-boost-x">×'+m+'</span><span><b>'+(xd?'Merry Christmas! Snowflakes ×'+m+' and Orbs ×'+OBOOST(t)+' today.':'Christmas boost: Snowflakes ×'+m+'.')+'</b><small>'+(xd?'Orbs from the wheel, Advent doors, the Daily Spin and your present are ×'+OBOOST(t)+' (Pass rewards stay the same). Don’t forget to open your present!':'Chat, quests, hourly gifts, doors and the wheel, until the event ends. On Christmas Day it’s ×'+b.dayX+', and Orbs count ×'+OBOOST(b.day[0])+' (not Pass rewards).')+'</small></span>'+(xd?'':'<span class="xm-boost-cd">'+(t<b.day[0]?cd(b.day[0]-t)+'<small>until ×'+b.dayX+'</small>':'')+'</span>')+'</div>'}
  if(t<b.from)return '<div class="xm-boost"><span class="xm-boost-x">×'+b.x+'</span><span><b>The Christmas boost starts December 20.</b><small>From then Snowflakes count '+b.x+' times, and '+b.dayX+' times on Christmas Day.</small></span><span class="xm-boost-cd">'+cd(b.from-t)+'<small>to go</small></span></div>';
  return ''}
/* v1.18.6 the Christmas present (Christmas Day only) */
function giftCard(v){const g=v&&v.gift;if(!g||!E.gift||(!g.now&&!g.open))return '';const it=X.ITEMS[E.gift.i]||{},orbs=E.gift.o*(E.boost?OBOOST(E.boost.day[0]):1);
  return '<div class="xm-gift'+(g.open?' open':'')+'"><div class="xm-gift-box" aria-hidden="true">'+(ART().emoji?ART().emoji(g.open?'wfpresents':'wfgift',72):'🎁')+'</div><div class="xm-gift-b"><small>CHRISTMAS DAY</small><b>'+(g.open?'You opened your Christmas present':'Your Christmas present is here!')+'</b>'+
    '<span>'+fmtN(orbs)+' Orbs and the <b>'+esc(it.name||'')+'</b> decoration, only from today.</span></div>'+
    (g.open?'<button class="btn secondary" data-act="xmPreview" data-item="'+E.gift.i+'">Look</button>':'<button class="btn primary big xm-glow" data-act="xmGift"'+(XS.busy?' disabled':'')+'>Open it</button>')+'</div>'}
function banner(){if(XS.err==='down')return '<div class="xm-banner">'+icon('info',16)+'<span><b>Event progress will catch up soon.</b> The event server can’t be reached right now. Your chat still counts and will be added when it’s back.</span></div>';
  if(XS.err)return '<div class="xm-banner">'+icon('info',16)+'<span>'+esc(XS.err)+'</span></div>';
  const v=XS.v||{};if(v.blocked)return '<div class="xm-banner bad">'+icon('alert',16)+'<span>'+esc(v.blocked.msg||'You can’t earn right now.')+'</span></div>';
  if(XS.live&&XS.live.paused)return '<div class="xm-banner">'+icon('info',16)+'<span>Earning is paused by ICH staff for a moment. Claiming still works.</span></div>';
  if(v.chat&&v.chat.net)return '<div class="xm-banner">'+icon('info',16)+'<span>Another account on your network already earned chat Snowflakes today, so this one doesn’t (one account per network per day).</span></div>';
  return ''}
function passTab(v){const tier=v.tier.tier,gold=v.gold,via=goldVia(),cl=v.cl||{},me=S().me();
  const card=gold?'<div class="xm-gold on">'+icon('star',20)+'<div><b>Gold Pass unlocked</b><small>'+(via==='nitro'?'Gold is included with Nitro.':via==='owner'?'Site owner.':via==='gift'?'A gift from ICH.':'Thanks for supporting ICH!')+'</small></div></div>':
    (nitroHere()?'<div class="xm-gold on">'+icon('nitro',20)+'<div><b>Gold included with Nitro</b><small>Your Gold rewards unlock as you reach them.</small></div></div>':
    '<div class="xm-gold">'+icon('star',20)+'<div><b>Christmas Pass Gold</b><small>'+goldBlurb()+' Rewards you already reached come all at once. Nitro members get Gold free.</small></div><button class="btn xm-btn-gold" data-act="xmBuyGold"'+(XS.busy?' disabled':'')+'>Get Gold – '+fmtN(E.pass.goldOrbs)+' Orbs</button></div>');
  let cols='';
  for(let n=1;n<=X.MAX_TIER;n++){const f=X.rewardOf('f',n),g=X.rewardOf('g',n),got=n<=tier,bonus=n>E.pass.tiers;
    const cell=(tr,rw)=>{if(!rw)return '<div class="xm-cell empty"></div>';const claimed=!!(cl[tr]||{})[n],toEarn=got&&!claimed&&(tr==='f'||gold)?orbNeed(XS.u,rw,n):0,can=got&&!claimed&&!toEarn&&(tr==='f'||gold);
      const it=rw.i&&X.ITEMS[rw.i];
      return '<div class="xm-cell'+(claimed?' claimed':can?' can':' locked')+(tr==='g'?' g':'')+'"'+(it?' data-act="xmPreview" data-item="'+rw.i+'" role="button" tabindex="0"':'')+' aria-label="Tier '+n+(tr==='g'?' Gold':'')+': '+esc(rewardName(rw))+'">'+
        '<div class="xm-cell-art">'+rewardIcon(rw,52)+'</div><small>'+esc(rewardName(rw))+'</small>'+(toEarn?'<small class="xm-earn" data-tip="Bought levels don’t give Orbs. Earn '+fmtN(toEarn)+' more Snowflakes to claim these.">Earn '+fmtN(toEarn)+' '+SF+'</small>':'')+
        (claimed?'<span class="xm-st ok">'+icon('check',12)+'</span>':can?'<button class="btn xm-claim" data-act="xmClaim" data-track="'+tr+'" data-tier="'+n+'"'+(XS.busy?' disabled':'')+'>Claim</button>':(tr==='g'&&!gold?'<span class="xm-st">'+icon('lock',12)+'</span>':'<span class="xm-st">'+icon('lock',12)+'</span>'))+'</div>'};
    /* v1.21.6: a NEW cosmetic on top of this tier's reward, claimed on its own */
    const exCell=()=>{const tr=X.extraOf&&X.extraOf('f',n)?'f':X.extraOf&&X.extraOf('g',n)?'g':null;if(!tr)return '<div class="xm-cell xm-ex-empty" aria-hidden="true"></div>';
      const ex=X.extraOf(tr,n),k=X.EXTRA_OFF+n,it=X.ITEMS[ex.i],claimed=!!(cl[tr]||{})[k],can=got&&!claimed&&(tr==='f'||gold);
      return '<div class="xm-cell xm-ex'+(claimed?' claimed':can?' can':' locked')+(tr==='g'?' g':'')+'" data-act="xmPreview" data-item="'+ex.i+'" role="button" tabindex="0" aria-label="New, tier '+n+(tr==='g'?' Gold':' Free')+': '+esc(it?it.name:'')+'">'+
        '<span class="xm-new">NEW · '+(tr==='g'?'GOLD':'FREE')+'</span><div class="xm-cell-art">'+rewardIcon(ex,52)+'</div><small>'+esc(it?it.name:'')+'</small>'+
        (claimed?'<span class="xm-st ok">'+icon('check',12)+'</span>':can?'<button class="btn xm-claim" data-act="xmClaim" data-track="'+tr+'" data-tier="'+k+'"'+(XS.busy?' disabled':'')+'>Claim</button>':'<span class="xm-st">'+icon('lock',12)+'</span>')+'</div>'};
    cols+='<div class="xm-col'+(got?' got':'')+(n===tier+1?' next':'')+(bonus?' bonus':'')+'" data-tier="'+n+'"><div class="xm-tn">'+n+'</div>'+cell('f',f)+cell('g',g)+exCell()+'</div>'}
  const emo=Object.keys(X.EMOJI).filter(k=>S().owns&&S().owns('em_'+k));
  /* v1.19: buy one level's worth of Snowflakes with Orbs */
  const lvlPrice=E.pass.levelOrbs||350,maxed=tier>=X.MAX_TIER,lvlSf=maxed?0:Math.min(E.pass.last,X.tierCost(tier+1));
  const buy=ONLINE&&E.pass.levelOrbs?'<div class="xm-gold xm-buylvl">'+icon('sparkle',20)+'<div><b>Buy a level</b><small>'+(maxed?'You’ve reached the last tier.':'Get '+fmtN(lvlSf)+' Snowflakes (tier '+(tier+1)+'’s worth) for '+fmtN(lvlPrice)+' Orbs. Bought levels unlock items and Streak Freezes, not Orbs: Orb rewards need Snowflakes you earned.')+'</small></div>'+(maxed?'':'<button class="btn primary" data-act="xmBuyLevel"'+(XS.busy?' disabled':'')+'>Buy – '+fmtN(lvlPrice)+' Orbs</button>')+'</div>':'';
  return card+buy+
    '<div class="xm-track-h"><span><b>Free</b> on top, <b class="gold">Gold</b> underneath. Tap a reward to try it on.</span>'+(v.claimable?'<button class="btn primary sm" data-act="xmClaimAll"'+(XS.busy?' disabled':'')+'>Claim all ('+v.claimable+')</button>':'')+'</div>'+
    '<div class="xm-track" id="xmTrack" data-keep="xmTrack"><div class="xm-rowlabels"><i></i><span>FREE</span><span class="gold">GOLD</span><span class="xm-lbl-new">NEW</span></div>'+cols+'</div>'+
    '<p class="muted sm">The Pass stops at tier '+X.MAX_TIER+'. Tiers 51–'+X.MAX_TIER+' now also have 16 NEW Christmas cosmetics in the NEW row, claimed on their own, so you get them even if you already claimed those tiers. Bonus tiers also give Orbs, Streak Freezes, emoji, decorations and the purple Amethyst Bubble for everyone, and on Gold themes, chat bubbles and name styles only Gold has. Everything you unlock is yours forever.</p>'+
    (emo.length?'<div class="xm-emo"><b>Your Winterfest emoji</b><small>Tap one to add it to your message, or type its code.</small><div>'+emo.map(k=>'<button class="xm-emo-b" data-act="xmEmoji" data-k="'+k+'" data-tip=":'+k+':">'+ART().emoji(k,26)+'</button>').join('')+'</div></div>':'')+
    bubbleCard()}
/* v1.14: pick any chat bubble you own (yours to keep after the event too) */
/* what Gold adds, counted from the reward table */
function goldBlurb(){const c={},orbs=Object.values(X.GOLD).reduce((a,r)=>a+(r.o||0),0);Object.values(X.GOLD).forEach(r=>{if(r.i){const t=X.ITEMS[r.i].type;c[t]=(c[t]||0)+1}});
  const L=[['deco','decoration'],['np','nameplate'],['fx','profile effect'],['ns','name style'],['th','profile theme'],['fr','frame'],['bb','chat bubble'],['em','emoji']].filter(([k])=>c[k]).map(([k,w])=>c[k]+' '+w+(c[k]===1?'':'s'));
  return L.slice(0,-1).join(', ')+' and '+L.slice(-1)+', including Santa’s Sleigh, plus '+fmtN(orbs)+' Orbs back.'}
function bubbleCard(){const own=Object.keys(X.ITEMS).filter(k=>k.startsWith('bb_')&&S().owns&&S().owns(k));if(!own.length)return '';const cur=(S().me()||{}).bubble||'none';
  return '<div class="xm-card-row xm-bubbles"><span><b>Chat bubble</b><small>A colour behind your messages for everyone to see.</small></span><div class="xm-seg">'+
    '<button class="'+(cur==='none'?'on':'')+'" data-act="xmBubble" data-k="none">Off</button>'+own.map(k=>{const it=X.ITEMS[k];return '<button class="'+(cur===it.key?'on':'')+'" data-act="xmBubble" data-k="'+it.key+'">'+esc(it.name.replace(/ Bubble$/,''))+'</button>'}).join('')+'</div></div>'}
function bar(have,n){const p=Math.min(100,have/n*100);return '<div class="xm-bar"><i style="width:'+p.toFixed(1)+'%"></i></div>'}
/* v1.14: "Today": everything you can do right now, in one place, with a short how-it-works */
function todayTab(v){const t=now(),u=XS.u||{},hr=u.hourly||{},st=v.streak||{n:0,fz:0},tier=v.tier||{tier:0},live=phase()==='live';
  const card=(ic,title,body,act,done,cls)=>'<div class="xm-tcard'+(done?' done':'')+(cls?' '+cls:'')+'"><div class="xm-tcard-ic">'+ic+'</div><div class="xm-tcard-b"><b>'+title+'</b><small>'+body+'</small></div>'+(act||'')+'</div>';
  /* hourly gift */
  const hn=num(hr.today),wait=hr.next&&hr.next>t?hr.next-t:0;
  const hourly=hn>=E.hourly.perDay?card(ART().emoji?ART().emoji('wfgift',34):'🎁','Hourly gift','All '+E.hourly.perDay+' collected today. More tomorrow!','',true):
    card(ART().emoji?ART().emoji('wfgift',34):'🎁','Hourly gift','+'+fmtN(E.hourly.sf*BOOST())+' '+SF+' every hour · '+hn+' / '+E.hourly.perDay+' today',
      wait?'<button class="btn secondary sm" disabled>'+icon('clock',14)+' '+Math.ceil(wait/6e4)+' min</button>':'<button class="btn primary sm xm-glow" data-act="xmHourly"'+(XS.busy||!live?' disabled':'')+'>Collect</button>',false,wait?'':'ready');
  /* login */
  const login=card('<span class="xm-flame on">🔥</span>','Daily login',num(st.n)+'-day streak · +'+fmtN(X.loginSf(Math.max(1,num(st.n)))*BOOST())+' '+SF+' today'+(num(st.fz)?' · '+st.fz+' Streak Freeze'+(st.fz===1?'':'s'):''),'',true);
  /* advent */
  const n=X.adventToday(t),opened=n&&(v.adv||{})[n];
  const door=n?card(ART().emoji?ART().emoji('wfstar',34):'⭐','Advent door '+n,opened?'Opened today. Come back tomorrow!':'A surprise is waiting behind today’s door.',opened?'':'<button class="btn primary sm xm-glow" data-act="xmDoor" data-door="'+n+'"'+(!live?' disabled':'')+'>Open</button>',!!opened,opened?'':'ready'):'';
  /* chat + snowballs */
  const ch=num(v.chat&&v.chat.today),sn=num(v.snow&&v.snow.today);
  const chat=card(icon('chat',24),'Chat Snowflakes',ch+' / '+E.chat.dailyCap+' today · +'+E.chat.perMsg*BOOST()+' '+SF+' for each message of 3+ words (30 s apart)'+bar(ch,E.chat.dailyCap),'<button class="btn secondary sm" data-act="go" data-to="server/'+OFF()+'/winter">Chat</button>',ch>=E.chat.dailyCap);
  const inf=String(meId())===String(ICH.SUPER_ID||'3000');/* 3000: unlimited snowballs */
  const snow=card(ART().emoji?ART().emoji('wfsnowball',34):'❄','Snowballs',(inf?sn+' today · unlimited':sn+' / '+E.snow.perDay+' today')+' · right-click anyone in the ICH server and pick “Throw Snowball”'+(inf?'':bar(sn,E.snow.perDay)),'',!inf&&sn>=E.snow.perDay);
  /* next reward */
  const nx=tier.tier+1,fr=X.rewardOf('f',nx),gr=goldNow()?X.rewardOf('g',nx):null,toGo=tier.need?Math.max(0,tier.need-num(v.sf)):0;
  const next=tier.tier>=X.MAX_TIER?card(icon('trophy',24),'Pass complete!','You reached the last tier. Amazing!','',true):
    '<div class="xm-tnext"><div><small>NEXT: TIER '+nx+'</small><b>'+fmtN(toGo)+' '+SF+' to go</b>'+bar(num(v.sf)-num(tier.from),Math.max(1,num(tier.need)-num(tier.from)))+'</div><div class="xm-tnext-r">'+[fr,gr].filter(Boolean).map(rw=>'<span class="xm-tnext-it" data-tip="'+esc(rewardName(rw))+'">'+rewardIcon(rw,44)+'</span>').join('')+'</div>'+
    (v.claimable?'<button class="btn primary xm-glow" data-act="xmClaimAll"'+(XS.busy?' disabled':'')+'>Claim '+v.claimable+' reward'+(v.claimable===1?'':'s')+'</button>':'<button class="btn secondary" data-act="xmTab" data-k="pass">See the Pass</button>')+'</div>';
  const q=(v.quests||[]),qd=q.filter(x=>x.done).length;
  const qrow=x=>'<div class="xm-q'+(x.done?' done':'')+'"><div class="xm-q-ic">'+(x.done?icon('check',16):SNOW_SVG)+'</div><div class="xm-q-b"><b>'+esc(x.t)+'</b>'+bar(x.have,x.n)+'<small>'+x.have+' / '+x.n+'</small></div><span class="xm-q-r">+'+fmtN(E.quests.sf*BOOST())+' '+SF+'</span></div>';
  /* v1.18 the Christmas Wheel */
  const wv=v.wheel,wn=wv?wheelCard(wv,live,card):'';
  return giftCard(v)+next+'<div class="xm-tgrid">'+hourly+wn+door+login+chat+snow+'</div>'+
    '<div class="xm-sec-h"><h3>Today’s quests <span class="muted">'+qd+' / '+q.length+'</span></h3><span class="muted">New quests in '+cd(nextMidnight()-t)+'</span></div>'+(q.length?q.map(qrow).join(''):'<p class="muted">Your quests will show up in a moment.</p>')+
    '<details class="xm-how"'+(num(v.sf)<200?' open':'')+'><summary>'+icon('info',16)+' How Winterfest works</summary><ol>'+
      '<li><b>Earn Snowflakes '+SF+'</b> by chatting in ICH, collecting the hourly gift, logging in every day, finishing quests, opening Advent doors and throwing snowballs.</li>'+
      '<li><b>Snowflakes fill the Christmas Pass.</b> Every tier unlocks something: emoji, decorations, nameplates, effects, Orbs and more. Press <b>Claim</b> to get them.</li>'+
      '<li><b>Gold</b> (1,500 Orbs, free with Nitro) adds a second row of rewards on every tier, plus some Orbs back.</li>'+
      '<li><b>Everything you unlock is yours forever</b>, even after the event. Winterfest emoji appear in your emoji picker.</li>'+
      '<li><b>The Christmas Wheel</b>: send '+E.wheel.need+' messages in ICH in an hour to unlock a spin that hour. Win Orbs, Snowflakes, winter roles, badges and emoji.</li>'+
      '<li>The Daily Spin gives <b>5 times the Orbs</b> while Winterfest runs. The event ends on <b>January 1</b>.</li>'+
      '<li><b>Christmas boost:</b> from <b>December 20</b> every Snowflake you earn counts <b>'+E.boost.x+' times</b>, and on <b>Christmas Day</b> <b>'+E.boost.dayX+' times</b>. Orbs count <b>'+OBOOST(E.boost.day[0])+' times</b> on Christmas Day too (not Pass rewards). On Christmas Day there’s also a <b>present</b> for everyone taking part.</li></ol></details>'}
/* ======================= v1.18 the Christmas Wheel ======================= */
const hhmm=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const wheelDot=v=>phase()==='live'&&!!(v.wheel&&(v.wheel.ready||v.wheel.unclaimed));
function wheelCard(wv,live,card){const W=E.wheel,ic=ART().emoji?ART().emoji('wfwheel',34):'🎡';
  if(wv.unclaimed)return card(ic,'Christmas Wheel','Your last spin’s prize is waiting.','<button class="btn primary sm xm-glow" data-act="xmWheelClaim"'+(XS.busy?' disabled':'')+'>Claim</button>',false,'ready');
  if(wv.ready)return card(ic,'Christmas Wheel','Unlocked! One spin this hour.','<button class="btn primary sm xm-glow" data-act="xmTab" data-k="wheel"'+(!live?' disabled':'')+'>Spin</button>',false,'ready');
  if(wv.spun)return card(ic,'Christmas Wheel','Spun this hour. Next spin from '+hhmm(wv.next)+'.','',true);
  return card(ic,'Christmas Wheel',wv.n+' / '+W.need+' messages in ICH this hour'+bar(wv.n,W.need),'<button class="btn secondary sm" data-act="xmTab" data-k="wheel">Open</button>')}
/* every prize once, with its chance */
function wheelPrizes(){const seen=[],cnt={};X.WHEEL_SLOTS.forEach(id=>{if(!cnt[id]){cnt[id]=0;seen.push(id)}cnt[id]++});
  const rank=id=>{const p=X.WHEEL_PRIZES[id];return p.o?0:p.s?1:p.r?2:p.b?3:4};
  return seen.sort((a,b)=>rank(a)-rank(b)||(X.WHEEL_PRIZES[a].o||X.WHEEL_PRIZES[a].s||0)-(X.WHEEL_PRIZES[b].o||X.WHEEL_PRIZES[b].s||0)).map(id=>({id,p:X.WHEEL_PRIZES[id],pct:cnt[id]/E.wheel.slots*100}))}
function prizeIcon(p,size){size=size||28;if(p.o)return ORB_SVG.replace(/width="18" height="18"/,'width="'+size+'" height="'+size+'"');if(p.s)return '<span class="xw-sf" style="font-size:'+Math.round(size*.8)+'px">'+SF+'</span>';
  if(p.r)return '<span class="xw-rdot" style="background:'+X.ROLES[p.r].color+';width:'+Math.round(size*.6)+'px;height:'+Math.round(size*.6)+'px"></span>';
  if(p.b&&ART().badgeSvg)return ART().badgeSvg(p.b,Math.round(size*.9));
  if(p.i)return ART().preview?ART().preview(p.i,S().me(),Math.round(size*1.35)):'';return ''}
function prizeName(p){if(p.o)return fmtN(p.o)+' Orbs';if(p.s)return '+'+p.s+' Snowflakes';if(p.r)return X.ROLES[p.r].name+' role';const it=X.ITEMS[p.i];return it?it.name+(it.type==='bd'?' badge':''):''}
function ownsPrize(p,roles){if(p.r)return !!roles[p.r];if(p.i)return !!(S().owns&&S().owns(p.i));return false}
function badgeState(k,wv){const it=X.ITEMS['bd_'+k],own=S().owns&&S().owns('bd_'+k),t=now(),win=E.dateBadges[k],sp=(E.wheel.spinBadges||[]).find(x=>x[1]===k);
  const fmtD=x=>new Date(x).toLocaleDateString([],{month:'short',day:'numeric',timeZone:'America/Chicago'});
  let how='',st='';
  if(win){how='Open Itsuki’s Chat Hub on '+fmtD(win[0])+(win[1]-win[0]>X.DAY?' or '+fmtD(win[1]-X.DAY):'')+' (US Central).';st=own?'Yours':t>=win[0]&&t<win[1]?'Today!':t<win[0]?fmtD(win[0]):'Missed'}
  else if(sp){how='Spin the Christmas Wheel '+sp[0]+' times.';st=own?'Yours':Math.min(num(wv&&wv.kz),sp[0])+' / '+sp[0]+' spins'}
  else{const id=Object.keys(X.WHEEL_PRIZES).find(x=>X.WHEEL_PRIZES[x].b===k);how='Land on it on the Christmas Wheel ('+(id?(X.wheelOdds(id)*100).toFixed(0):'?')+'% a spin).';st=own?'Yours':'On the wheel'}
  return {it,own,how,st}}
function wheelTab(v){const wv=v.wheel,W=E.wheel,live=phase()==='live',roles=v.roles||{},me=S().me();
  if(!wv)return '<p class="muted pad">The Christmas Wheel needs the latest version of the site. Refresh the page.</p>';
  const t=now(),left=wv.next-t;
  const btn=XS.wheelSpinning?'<button class="btn primary big" disabled>Spinning…</button>':
    wv.unclaimed?'<button class="btn primary big xm-glow" data-act="xmWheelClaim"'+(XS.busy?' disabled':'')+'>'+icon('gift',18)+' Claim your prize</button>':
    wv.ready?'<button class="btn primary big xm-glow" id="xmWheelBtn" data-act="xmWheelSpin"'+(XS.busy||!live?' disabled':'')+'>'+icon('sparkle',18)+' Spin the wheel</button>':
    wv.spun?'<button class="btn secondary big" disabled>'+icon('clock',16)+' Spun this hour · next at '+hhmm(wv.next)+'</button>':
    '<button class="btn secondary big" disabled>'+icon('lock',16)+' '+(W.need-wv.n)+' more message'+(W.need-wv.n===1?'':'s')+' to unlock</button>';
  const last=wv.last?X.WHEEL_PRIZES[wv.last.prize]:null;
  const chans=(W.channels||E.chat.channels).map(k=>{const c=S().channel&&S().channel(k);return c?'#'+c.name:null}).filter(Boolean);
  const head='<div class="xw"><div class="xw-l"><div class="wheel-wrap xw-wrap"><div class="wheel-ptr xw-ptr"></div><div class="wheel" id="xmWheel" style="transform:rotate('+XS.wheelRot+'deg)">'+(ART().wheelSvg?ART().wheelSvg():'')+'</div>'+
      '<div class="wheel-hub xw-hub">'+(ART().emoji?ART().emoji('wftree',36):'')+'</div></div></div>'+
    '<div class="xw-r"><small class="xmas-kicker">EVERY HOUR · WINTERFEST</small><h2>Christmas Wheel</h2>'+
      '<p>Send <b>'+W.need+' messages</b> in Itsuki’s Chat Hub during a clock hour to unlock <b>one spin</b> that hour. Win Orbs, Snowflakes, winter roles for the ICH server, limited-time badges and wheel-only emoji.</p>'+(S().channel&&S().channel('spam')?'<p class="muted">Going for spins? Send them in <b>#spam</b> so #general stays readable.</p>':'')+
      '<div class="xw-prog"><div class="xw-prog-h"><b>'+(wv.spun?W.need:wv.n)+' / '+W.need+'</b><span>messages this hour</span><span class="muted">'+(left>0?'resets in '+cd(left):'')+'</span></div>'+bar(wv.spun?W.need:wv.n,W.need)+'</div>'+
      '<div class="xw-btn">'+btn+'</div>'+
      '<small class="muted xw-note">Counts in '+esc(chans.length?chans.join(', '):'the ICH chat channels')+'. Repeats and messages less than '+Math.round(W.gapMs/1000)+' seconds apart don’t count. The database’s own clock picks the prize, so every spin is fair. Already have a role, badge or emoji you land on? You get '+W.dupOrbs+' Orbs instead.</small>'+
      (last?'<div class="xw-last">'+icon('starf',14)+' Last spin: <b>'+esc(prizeName(last))+'</b> · '+esc(hhmm(wv.last.at))+'</div>':'')+'</div></div>';
  const prizes='<div class="xm-sec-h"><h3>Prizes</h3><span class="muted">'+fmtN(num(wv.kz))+' spin'+(num(wv.kz)===1?'':'s')+' so far</span></div><div class="xw-prizes">'+wheelPrizes().map(({id,p,pct})=>{const own=ownsPrize(p,roles);
      return '<div class="xw-pz'+(own?' own':'')+'"'+(p.i?' data-act="xmPreview" data-item="'+p.i+'" role="button" tabindex="0"':'')+'><span class="xw-pz-ic" style="--c:'+(ART().wheelColor?ART().wheelColor(id):'#5865f2')+'">'+prizeIcon(p,26)+'</span><span class="xw-pz-n"><b>'+esc(prizeName(p))+'</b><small>'+(pct%1?pct.toFixed(1):pct.toFixed(0))+'% a spin'+(own?' · you have it':'')+'</small></span>'+(own?'<span class="xm-st ok">'+icon('check',12)+'</span>':'')+'</div>'}).join('')+'</div>';
  const rl='<div class="xm-sec-h"><h3>Winter roles</h3><span class="muted">Shown in the ICH member list. Yours to keep.</span></div><div class="xw-roles">'+Object.entries(X.ROLES).map(([k,r])=>'<span class="xm-role'+(roles[k]?'':' off')+'"><i style="background:'+r.color+'"></i>'+esc(r.name)+(roles[k]?' '+icon('check',12):'')+'</span>').join('')+'</div>';
  const bk=Object.keys(X.ITEMS).filter(id=>X.ITEMS[id].type==='bd'&&/^bd_wf2[67](lucky|bell|elf|spin10|spin40|eve|day|ny)$/.test(id)).map(id=>id.slice(3));
  const badges='<div class="xm-sec-h"><h3>Limited-time badges</h3><span class="muted">Only during Winterfest 2026</span></div><div class="xw-badges">'+bk.map(k=>{const b=badgeState(k,wv);
      return '<div class="xw-bd'+(b.own?' own':'')+'"><span class="xw-bd-ic">'+(ART().badgeSvg?ART().badgeSvg(k,30):'')+'</span><span class="xw-bd-n"><b>'+esc(b.it.name)+'</b><small>'+esc(b.how)+'</small></span><span class="xw-bd-st'+(b.own?' ok':b.st==='Today!'?' now':'')+'">'+esc(b.st)+'</span></div>'}).join('')+'</div>';
  const hist=(wv.hist||[]).slice().reverse();
  const hl=hist.length?'<div class="xm-sec-h"><h3>Your spins</h3></div><div class="xm-lb">'+hist.slice(0,8).map(([at,id,dup])=>{const p=X.WHEEL_PRIZES[id]||{};return '<div class="xm-lb-r"><span class="xw-pz-ic sm" style="--c:'+(ART().wheelColor?ART().wheelColor(id):'#5865f2')+'">'+prizeIcon(p,18)+'</span><span class="xm-lb-n"><b>'+esc(prizeName(p))+(dup?' → '+W.dupOrbs+' Orbs (already yours)':'')+'</b><small>'+esc(new Date(at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))+'</small></span></div>'}).join('')+'</div>':'';
  return head+prizes+rl+badges+hl}
function wheelWin(j){const p=j.prize||{},dup=!!p.dup,me=S().me(),base=X.WHEEL_PRIZES[p.id]||p;
  const big=dup||base.o?'<div class="spin-win-orb">'+prizeIcon({o:1},72)+'</div>':base.s?'<div class="spin-win-orb xw-big-sf">'+SF+'</div>':base.r?'<div class="xw-big-role" style="--c:'+X.ROLES[base.r].color+'">'+esc(X.ROLES[base.r].name)+'</div>':base.i?'<div class="xm-pv-big">'+prizeIcon(base,64)+'</div>':'';
  if(p.lost){ICH.modal&&ICH.modal.alert?ICH.modal.alert({title:'Spin claimed',text:p.lost==='all'?'The database wouldn’t accept this prize, so the spin was marked as claimed without it. The wheel works again.':'The database wouldn’t take the Orbs from this spin, so you got the rest of the prize without them. The wheel works again.'}):ICH.toast(p.lost==='all'?'Spin claimed without its prize. The wheel works again.':'Spin claimed without its Orbs. The wheel works again.','ok');return}
  const full=!!p.full,got=num(p.o);
  const title=full?(got?'+'+fmtN(got)+' Orbs':'Your Orbs are full'):dup?'+'+W0().dupOrbs+' Orbs':base.o?'+'+fmtN(base.o)+' Orbs':base.s?'+'+base.s+' Snowflakes':base.r?'New role!':base.b?'New badge!':'New emoji!';
  const txt=full?'You landed on <b>'+esc(prizeName(base))+'</b>'+(dup?', which you already have':'')+'. Your wallet is at the '+fmtN(10000000)+' Orb limit, so '+(got?'only '+fmtN(got)+' fit.':'no Orbs were added.'):dup?'You landed on <b>'+esc(prizeName(base))+'</b>, which you already have, so here are '+W0().dupOrbs+' Orbs instead.':
    base.r?'You’re now a <b style="color:'+X.ROLES[base.r].color+'">'+esc(X.ROLES[base.r].name)+'</b> in Itsuki’s Chat Hub. Everyone sees it in the member list.':
    base.i?'<b>'+esc(prizeName(base))+'</b> is yours to keep.'+(base.i.startsWith('em_')?' Find it in your emoji picker.':' It shows on your profile.'):
    base.s?'They count towards the Christmas Pass.':'Spend them in the shop or on Gold.';
  ICH.modal.open({cls:'sm spin-win xw-win',raw:true,html:'<div class="fp-body">'+big+'<h2>'+title+'</h2><p>'+txt+'</p><p class="muted sm">Next spin: send '+W0().need+' messages next hour.</p></div><div class="modal-foot"><button class="btn primary" data-close>Nice</button></div>'})}
const W0=()=>E.wheel;
addEventListener('ich-wheel',e=>{const d=e.detail||{};
  if(d.ready&&phase()==='live')ICH.toast((ART().emoji?'':'🎡 ')+'The Christmas Wheel is unlocked! Spin it on the Winterfest page.','ok');
  if(d.badges&&d.badges.length){const n=d.badges.map(k=>(X.ITEMS['bd_'+k]||{}).name).filter(Boolean);/* v1.30.6: several at once = one line */if(n.length)ICH.toast(n.length>2?n.length+' new badges! They’re on your profile.':'New badge'+(n.length>1?'s':'')+': '+n.join(' and ')+'!','ok')}
  refresh()});
function questsTab(v){const st=v.streak||{n:0,fz:0},q=v.quests||[],w=v.weekly||[];
  const row=(x,sf)=>'<div class="xm-q'+(x.done?' done':'')+'"><div class="xm-q-ic">'+(x.done?icon('check',16):SNOW_SVG)+'</div><div class="xm-q-b"><b>'+esc(x.t)+'</b>'+bar(x.have,x.n)+'<small>'+x.have+' / '+x.n+(x.noSf?' · done, but another account on your network earned today':'')+'</small></div><span class="xm-q-r">+'+sf+' '+SF+'</span></div>';
  return '<div class="xm-streak"><div class="xm-flame'+(st.n>1?' on':'')+'" aria-hidden="true">🔥</div><div><b>'+num(st.n)+'-day streak</b><small>+'+X.loginSf(Math.max(1,num(st.n)))+' '+SF+' a day for logging in · '+num(st.fz)+' Streak Freeze'+(num(st.fz)===1?'':'s')+' (one covers a missed day)</small></div></div>'+
    '<div class="xm-sec-h"><h3>Today’s quests</h3><span class="muted">New quests in '+cd(nextMidnight()-now())+'</span></div>'+
    (q.length?q.map(x=>row(x,E.quests.sf)).join(''):'<p class="muted">Your quests will show up in a moment.</p>')+
    '<div class="xm-sec-h"><h3>This week’s challenges</h3><span class="muted">Resets in '+cd(nextMonday()-now())+'</span></div>'+w.map(x=>row(x,E.quests.weeklySf)).join('')+
    '<div class="xm-sec-h"><h3>Chat</h3></div><div class="xm-q"><div class="xm-q-ic">'+icon('chat',16)+'</div><div class="xm-q-b"><b>Chat in Itsuki’s Chat Hub</b>'+bar(num(v.chat&&v.chat.today),E.chat.dailyCap)+'<small>'+num(v.chat&&v.chat.today)+' / '+E.chat.dailyCap+' today · +'+E.chat.perMsg+' per message with 3+ real words, one every 30 s, no repeats</small></div></div>'}
function adventTab(v){const t=now(),today=X.dayKey(t),adv=v.adv||{};let h='';
  for(let n=1;n<=E.advent.doors;n++){const diff=today-X.doorDay(n),late=X.doorOpen(n,today),o=adv[n],can=!o&&late&&phase()==='live',gone=!o&&!late&&diff>=0,special=n>=E.advent.specialFrom;
    const opening=XS.opening===n;
    h+='<button class="xm-door'+(o?' open':can?' can':gone?' gone':' shut')+(special?' special':'')+(diff===0?' today':'')+(opening?' opening':'')+'"'+(can?' data-act="xmDoor" data-door="'+n+'"':' disabled')+' aria-label="Door '+n+(o?', opened: '+esc(rewardName(o)):can?', ready to open':gone?', missed':', opens on December '+n)+'">'+
      '<span class="xm-door-in">'+(o?'<span class="xm-door-prize">'+(o.o?ORB_SVG+'<b>+'+o.o+'</b>':o.sf?SNOW_SVG+'<b>+'+o.sf+'</b>':o.fz?FREEZE_SVG:o.i?rewardIcon({i:o.i},40):'')+'</span>':'')+'</span>'+
      '<span class="xm-door-front"><b>'+n+'</b>'+(can?'<small>'+(diff===0?'Open!':'Missed – open')+'</small>':gone?'<small>missed</small>':'')+'</span></button>'}
  return '<p class="muted">One door a day in December. Missed one? You can still open it for '+E.advent.missedDays+' days. Doors 24 and 25 are special, and stay open until the event ends.</p><div class="xm-advent">'+h+'</div>'}
function lbTab(){const top=XS.top||{},me=meId(),L={wk:['This week',top.wk],all:['All event',top.all],hits:['Snowball MVP',top.hits],srv:['Servers',top.srv]};if(FBM())delete L.srv;
  const cur=L[XS.lb]||L.wk,list=cur[1]||[];
  {let p=0;list.forEach((x,i)=>{if(!i||x.n!==list[i-1].n)p=i+1;x.p=p})}/* v1.30.7: ties share a place */
  const medal=i=>i<3?'<span class="xm-medal m'+i+'">'+(i+1)+'</span>':'<span class="xm-rank">'+(i+1)+'</span>';
  const rows=XS.lb==='srv'?list.map(x=>'<div class="xm-lb-r">'+medal(x.p-1)+'<span class="xm-lb-n"><b>'+esc(x.name)+'</b><small>public server</small></span><span class="xm-lb-v">'+fmtN(x.n)+' msgs</span></div>').join(''):
    list.map(x=>{const u=S().user(x.id);return '<div class="xm-lb-r'+(x.id===me?' me':'')+'">'+medal(x.p-1)+(u?ui().avatar(u,28):'<span class="av" style="--s:28px"></span>')+'<span class="xm-lb-n"><b>'+esc(u?S().displayName(x.id):(x.u||'someone'))+'</b></span><span class="xm-lb-v">'+fmtN(x.n)+(XS.lb==='hits'?' hits':' '+SF)+'</span></div>'}).join('');
  const v=V();
  return '<div class="xm-pills">'+Object.entries(L).map(([k,[l]])=>'<button class="xm-pill'+(XS.lb===k?' on':'')+'" data-act="xmLb" data-k="'+k+'">'+l+'</button>').join('')+'</div>'+
    '<div class="xm-lb">'+(XS.top===null?'<p class="muted pad">Loading…</p>':rows||'<p class="muted pad">Nobody here yet. Be the first!</p>')+'</div>'+
    prizeCard(XS.lb,list,me)+(XS.lb==='all'?marksCard():'')+
    '<p class="muted sm">Top 50. ICH staff aren’t ranked. '+(XS.lb==='srv'?'Servers: the most active public (Discover) servers this week.':'Prizes are added to your Orbs automatically. If you tie, you share the place and each get its full prize.')+'</p>'+
    '<div class="xm-card-row"><span><b>Hide me from leaderboards</b><small>You still earn everything.</small></span>'+ui().toggle(!!v.hide,'xmHide','')+'</div>'}
/* v1.30.5 badges for Snowflakes earned in the whole event */
function marksCard(){if(!E.marks||!ART().badgeSvg)return '';const n=num(V().sf);return '<div class="xm-sec-h"><h3>Snowflake badges</h3><span class="muted">You’ve earned '+fmtN(n)+'. Spending doesn’t lower it.</span></div><div class="xm-marks">'+
  E.marks.map(([m,k])=>{const on=n>=m;return '<div class="xm-mark'+(on?' on':'')+'">'+ART().badgeSvg(k,44)+'<b>'+fmtN(m)+'</b>'+(on?'<small class="ok">Yours</small>':'<small>'+Math.floor(n/m*100)+'%</small>')+'</div>'}).join('')+'</div>'}
/* v1.21.3 what each board pays (E.lbPrizes), and what you'd win where you are now */
function prizeCard(tab,list,me){const P=(E.lbPrizes||{})[tab];if(!P||!P.length)return '';
  const rk=a=>a[0]===a[1]?'#'+a[0]:'#'+a[0]+'–'+a[1];
  const when=tab==='wk'?'Paid when each week ends (Monday)':tab==='all'?'Paid when Winterfest ends':'Paid when Winterfest ends, for the most snowball hits';
  const row=list.find(x=>String(x.id)===String(me)),mine=row?row.p-1:-1,tied=!!row&&list.some(x=>x!==row&&x.n===row.n),pz=mine<0?null:P.find(a=>mine+1>=a[0]&&mine+1<=a[1]);
  const flake=k=>(ICH.Catalog&&ICH.Catalog.BADGES&&ICH.Catalog.BADGES[k]&&ICH.Catalog.BADGES[k].svg)||'';
  return '<div class="xm-prizes"><div class="xm-prizes-h">'+icon('trophy',16)+'<b>Prizes</b><small>'+when+'</small></div><div class="xm-prizes-l">'+
    P.map(a=>{const it=a[3]&&X.ITEMS[a[3]],H=tab==='all'&&a[0]<=10?E.honors:null,bs=H?H.badges.filter(([to])=>a[0]<=to).map(b=>b[1]):[];if(H)return '<div class="xm-prize'+(a[0]===1?' first':'')+'"><span class="xm-prize-r">'+rk(a)+'</span><span class="xm-prize-o">'+ORB_SVG+fmtN(a[2])+'</span><span class="xm-prize-b" title="'+esc(bs.map(k=>X.ITEMS['bd_'+k].name).join(', '))+'">'+bs.map(flake).join('')+(bs.length>1?'':esc(it.name))+'</span></div>';return '<div class="xm-prize'+(a[0]===1?' first':'')+'"><span class="xm-prize-r">'+rk(a)+'</span><span class="xm-prize-o">'+ORB_SVG+fmtN(a[2])+'</span>'+(it?'<span class="xm-prize-b" title="'+esc(it.desc||'')+'">'+flake(it.key)+esc(it.name)+'</span>':'')+'</div>'}).join('')+'</div>'+
    (tab==='all'&&E.honors?'<div class="xm-prize-ten"><b>Top 10 also get</b><span class="xm-role">'+ui().roleFx('<b style="color:'+X.ROLES.top10.color+'">'+esc(X.ROLES.top10.name)+'</b>',Object.assign({color:X.ROLES.top10.color},X.ROLES.top10.look),true)+'</span><span>role</span><span class="xm-prize-n">'+icon('nitro',16)+(E.honors.nitroDays/7)+' weeks of Nitro</span></div>':'')+
    (pz?'<div class="xm-prize-you">You’re '+(tied?'tied for ':'')+'<b>#'+(mine+1)+'</b> right now: that’s '+fmtN(pz[2])+' Orbs'+(pz[3]&&X.ITEMS[pz[3]]?(tab==='all'&&mine<10&&E.honors?', your badges, the Top 10 role and Nitro':' and the '+esc(X.ITEMS[pz[3]].name)+' badge'):'')+' if it holds.</div>':'')+'</div>'}
/* the Snowflakes for an opened Secret Santa gift count the Christmas boost (x15 on Christmas Day), like the reward itself */
const santaSF=()=>E.santa.sf*BOOST();
const santaFrom=g=>{const f=g&&g.from;const u=f&&f.id&&S().user(f.id);return (u&&u.username)||(f&&f.username)||'your Secret Santa'};
/* Winterfest settings: the holiday effects (the Christmas music was removed in v1.27.1) */
function setTab(){const a=(S().pref?S().pref('appearance',{}):{})||{};
  return '<div class="xm-set">'+
    '<div class="xm-card-row"><span><b>Holiday effects</b><small>Snowfall over the chat, lights on the ICH icon and other Winterfest touches. Off in lite mode and with reduced motion.</small></span>'+ui().toggle(a.holiday!==false,'apSwitchDef','holiday')+'</div></div>'}
function santaTab(){const s=XS.santa||{},t=now(),me=S().me();
  if(!s||s.signupEnd==null)return '<p class="muted pad">Loading…</p>';
  let body='';
  if(s.gift&&!s.gift.none){if(s.gift.st==='open'){body='<div class="xm-santa-gift opened"><div class="xm-gift-ic">'+(ART().emoji?ART().emoji('wfgift',64):'')+'</div><h3>You got '+fmtN(s.gift.amt)+' Orbs!</h3><p>From <b>'+esc(santaFrom(s.gift))+'</b>. Merry Christmas! (+'+fmtN(santaSF())+' '+SF+')</p></div>'}
    else body='<div class="xm-santa-gift"><button class="xm-present" data-act="xmSantaOpen" aria-label="Open your gift">'+(ART().emoji?ART().emoji('wfgift',96):'🎁')+'</button><h3>Your Secret Santa sent you a gift!</h3><p>Tap it to open.</p></div>'}
  else if(s.gift&&s.gift.none&&t>=s.openAt)body='<div class="xm-santa-gift"><p class="muted">Your Secret Santa didn’t send a gift this year. Sorry! You still got your match’s Snowflakes if you sent one.</p></div>';
  if(!s.paired){body+=s.joined?'<div class="xm-santa-st">'+icon('check',18)+'<div><b>You’re signed up!</b><small>Everyone is paired at random on December 19. You’ll only see your match’s username.</small></div>'+(s.signupOpen?'<button class="btn ghost sm" data-act="xmSanta" data-a="santaLeave">Leave</button>':'')+'</div>':
      (s.signupOpen?'<div class="xm-santa-st">'+icon('gift',18)+'<div><b>Join Secret Santa</b><small>Sign up by December 18. On December 19 you get a match and give them 100–500 of your own Orbs. Gifts open on Christmas Day and you both get +'+E.santa.sf+' '+SF+'. No DMs needed.</small></div><button class="btn primary sm" data-act="xmSanta" data-a="santaJoin">Sign up</button></div>':
      '<p class="muted">Secret Santa sign-ups closed on December 18.</p>')}
  else if(!s.match)body+=s.joined?'<p class="muted">You weren’t paired (not enough people signed up, or you were removed).</p>':'<p class="muted">Secret Santa matches were made on December 19. Sign-ups are closed.</p>';
  else{const mu=S().user(s.match.id),mn=(mu&&mu.username)||s.match.username||'your match';
    body+='<div class="xm-santa-st">'+icon('gift',18)+'<div><b>You’re the Secret Santa for '+esc(mn)+'</b><small>Only you know. Your gift opens for them on Christmas Day.</small></div></div>';
    if(s.gave)body+='<div class="xm-santa-st ok">'+icon('check',18)+'<div><b>Gift sent: '+fmtN(s.gave.amt)+' Orbs</b><small>'+(s.gave.st==='open'?'They opened it! +'+fmtN(santaSF())+' '+SF+' for you too.':'Wrapped and waiting under the tree. When they open it on Christmas Day you get +'+fmtN(santaSF())+' '+SF+'.')+'</small></div></div>';
    else if(t>=s.openAt)body+='<p class="muted">Gifts opened on Christmas Day, so it’s too late to send one now.</p>';
    else{/* v1.21.3: the amount you pick stays put when the page redraws (it jumped back to 100), and can't go over your Orbs */
      const have=ICH.Orbs?num(ICH.Orbs.wallet().orbs):0,top=Math.max(s.min,Math.min(s.max,Math.floor(have/50)*50)),amt=Math.max(s.min,Math.min(top,XS.santaAmt||s.min)),low=have<s.min;
      body+='<div class="xm-santa-form"><label for="xmGiftAmt"><b>Your gift</b> (from your own Orbs)</label><div class="xm-santa-row"><input type="range" id="xmGiftAmt" min="'+s.min+'" max="'+top+'" step="50" value="'+amt+'" style="--fill:'+(top>s.min?(amt-s.min)/(top-s.min)*100:100)+'%"'+(low||top===s.min?' disabled':'')+'><b id="xmGiftOut">'+fmtN(amt)+'</b> Orbs</div>'+
        '<div class="xm-santa-quick">'+[100,250,500].filter(v=>v>=s.min&&v<=s.max).map(v=>'<button class="btn secondary sm'+(v===amt?' on':'')+'" data-act="xmSantaAmt" data-v="'+v+'"'+(v>top||low?' disabled':'')+'>'+v+'</button>').join('')+'</div>'+
        '<button class="btn primary" data-act="xmSantaGift"'+(XS.busy||low?' disabled':'')+'>'+(XS.busy==='santaGift'?'Wrapping…':'Wrap and send '+fmtN(amt)+' Orbs')+'</button>'+
        '<small class="muted">'+(low?'You need at least '+s.min+' Orbs to send a gift. You have '+fmtN(have)+'.':'The Orbs leave your account now and arrive on Christmas Day. You have '+fmtN(have)+'. You both get +'+fmtN(santaSF())+' '+SF+' when it’s opened.')+'</small></div>'}}
  return '<div class="xm-santa">'+body+'</div>'}
function snowTab(v){const sn=v.snow||{},rec=(sn.recent||[]).slice().reverse();
  return '<div class="xm-stats"><div><b>'+fmtN(sn.thrown)+'</b><small>snowballs thrown</small></div><div><b>'+fmtN(sn.hitBy)+'</b><small>times you got hit</small></div><div><b>'+(String(meId())===String(ICH.SUPER_ID||'3000')?'∞':(E.snow.perDay-num(sn.today)))+'</b><small>throws left today</small></div></div>'+
    '<h3>How to throw</h3><p class="muted">Right-click (or long-press) someone in Itsuki’s Chat Hub and pick <b>'+SF+' Throw Snowball</b>. +'+E.snow.sf+' '+SF+' per hit, '+E.snow.perDay+' a day, the same person once an hour. You can’t throw at people who blocked you or who are timed out or banned.</p>'+
    '<h3>Recent hits on you</h3>'+(rec.length?'<div class="xm-lb">'+rec.map(([id,at])=>{const u=S().user(String(id));return '<div class="xm-lb-r">'+(u?ui().avatar(u,28):'')+'<span class="xm-lb-n"><b>'+esc(u?S().displayName(String(id)):'Someone')+'</b><small>'+esc(ICH.fmtRel?ICH.fmtRel(at):new Date(at).toLocaleString())+'</small></span><span class="xm-lb-v">'+SF+'</span></div>'}).join('')+'</div>':'<p class="muted">Nobody has hit you yet.</p>')+
    '<div class="xm-card-row"><span><b>Let people throw snowballs at me</b><small>Turn off to stop snowball fights with you.</small></span>'+ui().toggle(!sn.off,'xmSnowOk','')+'</div>'}
function recap(v){const cl=v.cl||{},got=[];['f','g'].forEach(tr=>Object.keys(cl[tr]||{}).forEach(n=>{const rw=X.rewardOf(tr,+n);if(rw&&rw.i)got.push(rw.i)}));
  const fin=XS.final&&XS.final.top3||[];
  return '<div class="xm-recap"><div class="xm-recap-h">🎄<h2>Thanks for celebrating Winterfest!</h2><p>See you next winter. Your Winterfest cosmetics are yours forever.</p></div>'+
    '<div class="xm-stats"><div><b>'+v.tier.tier+'</b><small>final tier</small></div><div><b>'+fmtN(v.sf)+'</b><small>Snowflakes</small></div><div><b>'+got.length+'</b><small>cosmetics</small></div></div>'+
    (got.length?'<div class="xm-recap-items">'+got.map(i=>'<div class="xm-recap-it" data-act="xmPreview" data-item="'+i+'" role="button" tabindex="0">'+rewardIcon({i},52)+'<small>'+esc(X.ITEMS[i].name)+'</small></div>').join('')+'</div>':'')+
    (v.claimable?'<button class="btn primary" data-act="xmClaimAll">Claim what’s left ('+v.claimable+')</button>':'')+
    (fin.length?'<h3>Top of the event</h3><div class="xm-lb">'+fin.map((x,i)=>'<div class="xm-lb-r"><span class="xm-medal m'+i+'">'+(i+1)+'</span><span class="xm-lb-n"><b>'+esc(x.u||'someone')+'</b></span><span class="xm-lb-v">'+fmtN(x.n)+' '+SF+'</span></div>').join('')+'</div>':'')+'</div>'}
ICH.pages.christmas={patch:true,get watch(){return XS.wheelSpinning?[]:['inventory','users','settings']},
  title:()=>(ICH.TREE_SVG||'')+' Winterfest',docTitle:()=>'Winterfest',
  top:()=>'<div class="tb-left xmas-top">'+(ICH.TREE_SVG||'')+'<h1>Winterfest</h1>'+(phase()==='live'?'<span class="chip xmas-chip live">LIVE</span>':phase()==='recap'?'<span class="chip xmas-chip">ENDED</span>':'')+'</div>',
  main(){const ph=phase(),v=V();
    if(ph==='soon')return '<div class="xm">'+hero(v,ph)+'<p class="muted pad">Winterfest starts soon!</p></div>';
    if(ph==='over')return '<div class="xm"><div class="xm-recap"><div class="xm-recap-h">🎄<h2>Winterfest 2026 is over</h2><p>Thanks for celebrating with us!</p></div></div></div>';
    if(ph==='recap')return '<div class="xm">'+banner()+recap(v)+'</div>';
    const T=XS.tab;
    return '<div class="xm">'+banner()+hero(v,ph)+
      '<div class="xm-tabs" role="tablist">'+TABS.map(([k,l,ic])=>'<button class="xm-tab'+(T===k?' on':'')+'" role="tab" aria-selected="'+(T===k)+'" data-act="xmTab" data-k="'+k+'">'+icon(ic,16)+'<span>'+l+'</span>'+(k==='pass'&&v.claimable?'<i class="xm-dot"></i>':k==='wheel'&&wheelDot(v)?'<i class="xm-dot"></i>':k==='advent'&&doorReady(v)?'<i class="xm-dot"></i>':'')+'</button>').join('')+'</div>'+
      '<div class="xm-panel">'+(T==='today'?todayTab(v):T==='wheel'?wheelTab(v):T==='pass'?passTab(v):T==='quests'?questsTab(v):T==='advent'?adventTab(v):T==='lb'?lbTab():T==='santa'?santaTab():T==='shop'?shopTab(v):T==='set'?setTab():snowTab(v))+'</div></div>'},
  /* v1.14: the Pass track centres on your tier once when you open it, not on every redraw (that was the scroll jumping back) */
  mount(){if(XS.tab==='pass'){const tr=$('#xmTrack'),cur=tr&&tr.querySelector('.xm-col.next')||tr&&tr.querySelector('.xm-col.got:last-of-type');if(tr&&cur&&!XS.centred){XS.centred=1;tr.scrollLeft=Math.max(0,cur.offsetLeft-tr.clientWidth/2)}}
    const r=$('#xmGiftAmt'),o=$('#xmGiftOut');if(r&&o)r.oninput=()=>{XS.santaAmt=+r.value;o.textContent=fmtN(+r.value);const b=document.querySelector('[data-act="xmSantaGift"]');if(b&&!b.disabled)b.textContent='Wrap and send '+fmtN(+r.value)+' Orbs';document.querySelectorAll('[data-act="xmSantaAmt"]').forEach(x=>x.classList.toggle('on',+x.dataset.v===+r.value))};
    if(Date.now()-XS.statusAt>60e3&&!XS.loading)status(true);
    if(XS.tab==='lb'&&XS.top===null)loadTop();},
};
function doorReady(v){if(phase()!=='live')return false;const today=X.dayKey(now()),adv=v.adv||{};for(let n=1;n<=E.advent.doors;n++)if(!adv[n]&&X.doorOpen(n,today))return true;return false}
async function loadTop(){if(!ONLINE){XS.top=Local.top();refresh();return}if(FBM()){XS.top=XS.top||null;try{XS.top=await ICH.XmasFB.top()}catch(_){XS.top={}}refresh();return}XS.top=XS.top||null;try{XS.top=(await R().get('xmas/pub/top'))||{}}catch(_){XS.top={}}refresh()}
/* v1.14: live updates never redraw the chat (that wiped what people were typing): on the ICH server only the meter and the
   pinned card are patched in place, and the event page only redraws when what it shows actually changed */
/* v1.14.2: never redraw the event page while someone is scrolling it (a redraw mid-swipe stops the swipe); try again after */
let lastScroll=0,rLater=0;addEventListener('scroll',e=>{const t=e.target;if(t&&t.nodeType===1&&(t.id==='page'||t.id==='xmTrack'))lastScroll=Date.now()},true);
addEventListener('pointerdown',e=>{if(e.target&&e.target.closest&&e.target.closest('#xmTrack'))lastScroll=Date.now()},true);
let rT=0,lastHtml='';function refresh(){if(rT)return;rT=requestAnimationFrame(()=>{rT=0;const r=ICH.route||{};
  try{
    if(r.page==='christmas'&&(Date.now()-lastScroll<1500||XS.wheelSpinning)){if(!rLater)rLater=setTimeout(()=>{rLater=0;refresh()},1600);return}
    if(r.page==='christmas'){const pg=ICH.pages.christmas;const h=pg.main(r);if(h!==lastHtml||!document.querySelector('#page .xm')){lastHtml=h;ICH.renderSoft()}else updateNav();return}
    if(r.page==='server'&&r.a===OFF()){patchChat(r);updateNav();return}
    if(r.page==='settings'&&/owner/.test(String(r.a||r.section||location.hash))){ICH.render();return}
  }catch(e){console.warn('[xmas] refresh',e)}
  updateNav()})}
function patchChat(R0){const bar=document.querySelector('#topbar .xm-topmeter i');if(bar){const m=XS.meter!=null?XS.meter:num(XS.v&&XS.v.meter&&XS.v.meter.n);bar.style.width=Math.min(100,m/E.meter.goal*100).toFixed(1)+'%'}
  const pin=document.querySelector('#page .xm-pin');if(pin&&isGeneral(R0)){const html=pinHtml();if(pin.outerHTML!==html)pin.outerHTML=html}}

/* ======================= v1.20 the Snowflake Shop ======================= */
const TYPE_NAMES={deco:'Avatar decoration',np:'Nameplate',fx:'Profile effect',ns:'Name style',th:'Profile theme',bb:'Chat bubble',fr:'Profile frame',em:'Winterfest emoji',bd:'Badge'};
/* v1.21.6: the Snowflake Shop looks like Discord's shop: a winter banner with your Snowflakes, filter chips, sections of big
   cards (picture on top, name, price) with NEW on the Christmas exclusives. Click a card to preview it. */
const NEW_SHOP=new Set(['deco_wfcandyhalo','deco_wfgingerhouse','deco_wfpolarbear','deco_wfcocoa','deco_wfbellring','deco_wfstocking','deco_wficecrown','deco_wfbaubles','deco_wfflakecrown','fx_wfsnowglobe','fx_wfcandyrain','fx_wfbaubledrop','fx_wfcrystal','fx_wffairy','fx_wfgingerrun','fx_wfhearth','fx_wffrost',
  'np_wfsweater','np_wfvillage','np_wfreindeer','np_wfpeppermint','np_wficicles','np_wfbaubles','ns_wfholly','ns_wfcocoa','ns_wfsnowy','ns_wfember','ns_wfruby','ns_wfmidnight','fr_wfcandy','fr_wfwreath','fr_wfruby','fr_wfaurora','bb_wfcocoa','bb_wfmint','bb_wfruby','bb_wfcandy','th_wfcocoa','th_wfmint','th_wfruby','th_wffrost']);
const SHOP_SECS=[['new','New: Christmas Exclusives','Only this Winterfest. Gone when it ends.',k=>NEW_SHOP.has(k)],['deco','Avatar Decorations','',k=>k.startsWith('deco_')],['fx','Profile Effects','',k=>k.startsWith('fx_')],['np','Nameplates','',k=>k.startsWith('np_')],
  ['ns','Name Styles','',k=>k.startsWith('ns_')],['fr','Profile Frames','',k=>k.startsWith('fr_')],['bb','Chat Bubbles','',k=>k.startsWith('bb_')],['th','Profile Themes','',k=>k.startsWith('th_')],['r','Winter Roles','Shown next to your name in Itsuki’s Chat Hub.',k=>k.startsWith('r_')],['em','Winterfest Emoji','',k=>k.startsWith('em_')]];
function shopTab(v){const sh=(ICH.XmasFB&&ICH.XmasFB.shopLeft&&ICH.XmasFB.started&&ICH.XmasFB.shopLeft())||v.shop||null,roles=v.roles||{},live=phase()==='live',left=sh?num(sh.left):0;
  if(!ONLINE)return '<p class="muted pad">The Snowflake Shop is on the live site.</p>';
  const flt=XS.shopF||'all',hide=!!XS.shopHide,all=Object.entries(X.SHOP||{});
  const owns=k=>k.startsWith('r_')?!!roles[k.slice(2)]:!!(S().owns&&S().owns(k));
  const card=([k,price],big)=>{const isR=k.startsWith('r_'),r=isR?X.ROLES[k.slice(2)]:null,it=isR?null:X.ITEMS[k];if(!r&&!it)return '';
    const own=owns(k),gone=isR&&r.until&&now()>=r.until,can=left>=price&&live&&!own&&!gone;if(hide&&own)return '';
    const pv=isR?'<div class="xs-role" style="--c:'+r.color+'"><span class="xs-rdot"></span><span>'+esc(r.name)+'</span></div>':rewardIcon({i:k},big?92:76);
    const tint=isR?r.color:it.type==='th'?it.grad[0]:null;
    return '<div class="xs2-card'+(own?' own':'')+(isR?' role':'')+(big?' big':'')+' t-'+(isR?'r':it.type)+'"'+(isR?'':' data-act="xmPreview" data-item="'+k+'" role="button" tabindex="0"')+' aria-label="'+esc((isR?r.name:it.name)+', '+fmtN(price)+' Snowflakes')+'">'+
      '<div class="xs2-pv"'+(tint?' style="--tint:'+tint+'"':'')+'>'+(NEW_SHOP.has(k)&&!own?'<span class="xs2-new">NEW</span>':'')+pv+'</div>'+
      '<div class="xs2-info"><b class="xs2-n">'+esc(isR?r.name:it.name)+'</b><small>'+(isR?(r.until?'Role · until Christmas':'Winter role'):esc(TYPE_NAMES[it.type]||'Winterfest item'))+'</small>'+
      (own?'<span class="xs2-own">'+icon('check',14)+' Owned</span>':gone?'<span class="xs2-own">Gone for this year</span>':'<button class="btn '+(can?'primary':'secondary')+' sm xs-buy" data-act="xmShopBuy" data-k="'+esc(k)+'"'+(can?'':' disabled')+(!can&&left<price&&live?' data-tip="You need '+fmtN(price-left)+' more Snowflakes"':'')+'>'+SF+' '+fmtN(price)+'</button>')+'</div></div>'};
  const secs=SHOP_SECS.filter(([id])=>flt==='all'?id!=='new':id===flt);
  const newL=all.filter(([k])=>NEW_SHOP.has(k)),ownN=newL.filter(([k])=>owns(k)).length;
  let h='<div class="xs2"><div class="xs2-hero"><div class="xs2-sky" aria-hidden="true"></div><div class="xs2-hills" aria-hidden="true"></div>'+
    '<div class="xs2-hero-in"><small>Winterfest 2026</small><h3>Snowflake Shop</h3><p>'+newL.length+' new Christmas exclusives, only until Winterfest ends. Shopping never costs you Pass tiers or leaderboard spots.</p>'+
    (flt!=='new'?'<button class="btn xs2-cta" data-act="xmShopF" data-f="new">Shop the Christmas Exclusives</button>':'')+'</div>'+
    '<div class="xs2-wallet"><small>To spend</small><b>'+SF+' '+fmtN(left)+'</b>'+(sh&&sh.spent?'<small>'+fmtN(sh.spent)+' spent</small>':'')+(ownN?'<small>'+ownN+' / '+newL.length+' exclusives owned</small>':'')+'</div></div>';
  h+='<div class="xs2-chips" role="toolbar" aria-label="Filter the shop">'+[['all','All']].concat(SHOP_SECS.map(([id,t])=>[id,id==='new'?'New':t.replace(/^Avatar |^Profile |^Winter |^Winterfest /,'')])).map(([id,t])=>'<button class="xs2-chip'+(flt===id?' on':'')+'" data-act="xmShopF" data-f="'+id+'"'+(flt===id?' aria-pressed="true"':' aria-pressed="false"')+'>'+(id==='new'?'<span class="xs2-dot"></span>':'')+esc(t)+'</button>').join('')+
    '<label class="xs2-hide"><input type="checkbox" data-act="xmShopHide"'+(hide?' checked':'')+'> Hide owned</label></div>';
  if(flt==='all'){const ex=newL.slice(0,8);h+='<section class="xs2-sec feat"><div class="xs2-sh"><h4>'+icon('sparkle',18)+' New: Christmas Exclusives</h4><button class="btn secondary sm" data-act="xmShopF" data-f="new">See all '+newL.length+'</button></div><div class="xs2-row">'+ex.map(e=>card(e,true)).join('')+'</div></section>'}
  secs.forEach(([id,t,sub,fn])=>{const cards=all.filter(([k])=>fn(k)).sort((a,b)=>(NEW_SHOP.has(b[0])-NEW_SHOP.has(a[0]))||(a[1]-b[1])).map(e=>card(e,false)).join('');if(!cards)return;
    h+='<section class="xs2-sec"><div class="xs2-sh"><h4>'+esc(t)+'</h4>'+(sub?'<small class="muted">'+esc(sub)+'</small>':'')+'</div><div class="xs2-grid">'+cards+'</div></section>'});
  if(hide&&!h.includes('xs2-card'))h+='<p class="muted pad">You own everything here. Nice!</p>';
  return h+'</div>'}
A.xmShopF=el=>{XS.shopF=el.dataset.f||'all';ICH.render();const p=document.querySelector('.xs2');if(p)p.scrollIntoView({block:'start',behavior:'smooth'})};
A.xmShopHide=el=>{XS.shopHide=!!el.checked;ICH.render()};
A.xmShopBuy=async el=>{const k=el.dataset.k,price=num((X.SHOP||{})[k]);if(!price)return;const isR=k.startsWith('r_'),nm=isR?X.ROLES[k.slice(2)].name+' role':(X.ITEMS[k]||{}).name||k;
  if(!(await ICH.modal.confirm({title:'Buy '+nm+'?',text:'This spends '+fmtN(price)+' Snowflakes. Your Pass tier and leaderboard spot don’t change.',ok:'Buy – '+fmtN(price)+' Snowflakes'})))return;
  const j=await act('shopBuy',{k},()=>isR?'You’re now a '+nm.replace(/ role$/,'')+' in Itsuki’s Chat Hub!':nm+' is yours!');
  if(j&&j.ok&&ICH.fx&&ICH.fx.confetti&&!reduced())ICH.fx.confetti({colors:['#ffffff','#bfe6ff','#8fd8ff']})};
/* ======================= actions ======================= */
A.xmTab=el=>{XS.tab=el.dataset.k;XS.centred=0;if(XS.tab==='lb')loadTop();if(XS.tab==='santa'&&!XS.santa)status(true);ICH.render()};
A.xmLb=el=>{XS.lb=el.dataset.k;ICH.render()};
A.xmBuyLevel=async()=>{const price=E.pass.levelOrbs||350,w=ICH.Orbs&&ICH.Orbs.wallet?ICH.Orbs.wallet()||{}:{};
  if(typeof w.orbs==='number'&&w.orbs<price)return ICH.toast('A level costs '+fmtN(price)+' Orbs and you have '+fmtN(w.orbs)+'.','err');
  if(!(await ICH.modal.confirm({title:'Buy a level?',text:'This uses '+fmtN(price)+' of your Orbs'+(typeof w.orbs==='number'?' (you have '+fmtN(w.orbs)+')':'')+' for one tier’s worth of Snowflakes. It unlocks items and Streak Freezes, but not Orb rewards: those need Snowflakes you earned.',ok:'Buy – '+fmtN(price)+' Orbs'})))return;
  const j=await act('buyLevel',{},j=>SF+' +'+fmtN((j.bought&&j.bought.sf)||0)+' Snowflakes! You’re on tier '+((j.bought&&j.bought.tier)||'')+'.');
  if(j&&j.ok&&ICH.fx&&ICH.fx.confetti&&!reduced())ICH.fx.confetti({colors:['#ffffff','#bfe6ff','#7fc7ff']})};
A.xmHourly=async()=>{const j=await act('hourly',{},j=>SF+' +'+fmtN((j.hourly&&j.hourly.sf)||E.hourly.sf*BOOST())+' Snowflakes! Next gift in an hour.');if(j&&j.ok&&ICH.fx&&ICH.fx.confetti&&!reduced())ICH.fx.confetti({colors:['#ffffff','#bfe6ff','#7fc7ff']})};
async function act(a,extra,okMsg){if(XS.busy)return null;XS.busy=a;ICH.render();const j=await call(a,extra).catch(()=>({ok:false,offline:true}));XS.busy='';
  if(j&&j.ok){applyResult(j);if(okMsg)ICH.toast(typeof okMsg==='function'?okMsg(j):okMsg,'ok')}else{ICH.toast(errMsg(j),'err');refresh()}return j}
/* v1.18.6 the Christmas present: a big reveal */
A.xmGift=async()=>{const j=await act('gift',{});if(!j||!j.ok)return;const g=j.gift||{},it=X.ITEMS[g.i]||{};
  if(ICH.fx&&ICH.fx.confetti&&!reduced()){ICH.fx.confetti({colors:['#e3263d','#1f8a48','#f5c842','#ffffff']});setTimeout(()=>ICH.fx.confetti({colors:['#f5c842','#ffffff']}),600)}
  ICH.modal.open({cls:'sm xm-gift-win',raw:true,html:'<div class="fp-body"><div class="xm-gift-pv">'+(ART().preview?ART().preview(g.i,S().me(),120):'')+'</div><small class="xmas-kicker">MERRY CHRISTMAS</small><h2>'+esc(it.name||'Your present')+'</h2>'+
    '<p>+'+fmtN(g.o)+' Orbs and a new decoration that’s only ever given out today. It’s in your Gift Inventory.</p></div><div class="modal-foot"><button class="btn primary" data-close>Merry Christmas!</button></div>'})};
A.xmClaim=async el=>{const tr=el.dataset.track,n=+el.dataset.tier;const j=await act('claim',{track:tr,tier:n},()=>'Claimed: '+rewardName(X.rewardOf(tr,n)));if(j&&j.ok)ICH.fx.confetti()};
A.xmClaimAll=async()=>{const j=await act('claimAll',{},j=>'Claimed '+((j.got||[]).length)+' reward'+((j.got||[]).length===1?'':'s'));if(j&&j.ok&&(j.got||[]).length)ICH.fx.confetti()};
/* v1.18 the Christmas Wheel: spin (the database picks the prize), then turn the wheel to it */
A.xmWheelSpin=async()=>{if(XS.busy||XS.wheelSpinning)return;XS.busy='wheelSpin';ICH.render();
  const j=await call('wheelSpin').catch(()=>({ok:false,offline:true}));XS.busy='';
  if(!j||!j.spun){ICH.toast(errMsg(j),'err');refresh();return}
  const reduce=reduced(),w=$('#xmWheel'),target=360-ART().wheelAngle(j.slot);
  XS.wheelSpinning=true;XS.wheelRot=XS.wheelRot-(XS.wheelRot%360)+360*(reduce?1:6)+target;
  const b=$('#xmWheelBtn');if(b){b.disabled=true;b.textContent='Spinning…'}
  if(w){w.style.transition=reduce?'transform .3s':'transform 4.6s cubic-bezier(.12,.67,.12,1)';w.style.transform='rotate('+XS.wheelRot+'deg)'}
  setTimeout(()=>{XS.wheelSpinning=false;applyResult(j);ICH.render();
    if(j.ok){wheelWin(j);if(!reduce)ICH.fx.confetti({colors:['#c8102e','#e6b422','#2f8a4f','#f4f4f6']})}
    else ICH.toast('The wheel stopped on '+prizeName(X.WHEEL_PRIZES[j.prizeId]||{})+', but claiming didn’t work yet. Press Claim to try again.','err')},reduce?400:4800)};
A.xmWheelClaim=async()=>{const j=await act('wheelClaim',{});if(j&&j.ok){wheelWin(j);ICH.fx.confetti()}};
A.xmDoor=async el=>{const n=+el.dataset.door;XS.opening=n;const j=await act('openDoor',{door:n});
  setTimeout(()=>{XS.opening=null;refresh()},900);if(j&&j.ok){ICH.toast('Door '+n+': '+rewardName(j.prize),'ok');if(j.prize&&(j.prize.i||j.prize.fz))ICH.fx.confetti()}};
A.xmHide=async()=>{const v=V();await act('hide',{on:!v.hide})};
A.xmSnowOk=async()=>{const v=V();await act('snowOk',{on:!!(v.snow&&v.snow.off)})};
A.xmSanta=async el=>{await act(el.dataset.a,{},el.dataset.a==='santaJoin'?'You’re in! Matches are made on December 19.':'You left Secret Santa.')};
A.xmSantaAmt=el=>{XS.santaAmt=+el.dataset.v;ICH.render()};
A.xmSantaGift=async()=>{const amt=+(($('#xmGiftAmt')||{}).value||0)||XS.santaAmt||E.santa.min;
  if(!(await ICH.modal.confirm({title:'Send '+amt+' Orbs?',text:'They leave your account now and open for your match on Christmas Day. You can only send one gift.',ok:'Send gift'})))return;
  const j=await act('santaGift',{amt},'Gift wrapped! It opens on Christmas Day.');if(j&&j.ok&&ONLINE&&ICH.Orbs&&ICH.Orbs.sync)ICH.Orbs.sync()};
A.xmSantaOpen=async()=>{const j=await act('santaOpen',{});if(j&&j.ok){ICH.fx.confetti({colors:['#c8102e','#e6b422','#f4f4f6']});status(true)}};
A.xmEmoji=el=>{const code=':'+el.dataset.k+': ',c=$('#composer');if(c){c.value+=code;c.dispatchEvent(new Event('input',{bubbles:true}));ICH.toast('Added to your message')}else{try{navigator.clipboard.writeText(code.trim());ICH.toast('Copied '+code.trim())}catch(_){ICH.toast('Type '+code.trim()+' in a message')}}};
A.xmBubble=el=>{const me=S().me();if(!me)return;const k=el&&el.dataset&&el.dataset.k||(me.bubble==='wfxmas'?'none':'wfxmas');S().updateMe(Object.assign({},me,{bubble:k}));lastHtml='';setTimeout(refresh,50)};
/* Gold: the 1,500 Orbs are paid in the SAME database write that marks Gold as bought (the rules check the price, like the
   shop); then the backend hands over every Gold reward already reached */
A.xmBuyGold=async()=>{if(XS.busy)return;const me=meId(),w=ICH.Orbs?ICH.Orbs.wallet():{orbs:0},price=E.pass.goldOrbs;
  if(nitroHere())return ICH.toast('Gold is already included with your Nitro.');
  if((w.orbs||0)<price)return ICH.toast('Gold costs '+fmtN(price)+' Orbs and you have '+fmtN(w.orbs||0)+'. You can earn Orbs from the Daily Spin and the free track.','err');
  if(!(await ICH.modal.confirm({title:'Get Christmas Pass Gold?',text:'This uses '+fmtN(price)+' of your Orbs (you have '+fmtN(w.orbs)+'). It’s a one-time purchase for this event. Every Gold reward you already reached is added straight away (Orb rewards only for tiers you earned, not bought).',ok:'Get Gold'})))return;
  XS.busy='buyGold';ICH.render();
  try{if(ONLINE){const o={n:(w.orbs||0)-price,last:'xmas_gold'};if(typeof w.spinAt==='number')o.spinAt=w.spinAt;
      await R().update({['ich2/orbs/'+me]:o,['xmas/gold/'+me]:{'.sv':'timestamp'}});XS.gold=true}
    else Local.buyGold()}
  catch(e){XS.busy='';ICH.render();return ICH.toast(/permission|denied/i.test(e&&e.message||'')?'The purchase was refused. Check your Orbs, and your extra password if you use one.':'Couldn’t buy Gold: '+(e&&e.message||e),'err')}
  XS.busy='';const j=await act('buyGold',{},j=>'Gold unlocked! '+((j.got||[]).length?(j.got.length)+' reward'+(j.got.length===1?'':'s')+' added.':''));
  if(!j||!j.ok)ICH.toast('Gold is yours. Your Gold rewards will appear when the event server catches up.');ICH.fx.confetti({colors:['#e6b422','#fff1b8','#c8102e']})};
/* try a cosmetic on, on your own avatar and nameplate */
A.xmPreview=el=>{const id=el.dataset.item,it=X.ITEMS[id];if(!it)return;const me=Object.assign({},S().me()),u=ui();
  const pv=Object.assign({},me);if(it.type==='deco')pv.deco=it.key;if(it.type==='np')pv.nameplate=it.key;if(it.type==='ns'){pv.nameStyle=it.key;pv.nameFont=null;pv.nameEffect=null;pv.nameColors=null}if(it.type==='fx')pv.effect=it.key;if(it.type==='th')pv.themeColors=it.grad;if(it.type==='fr')pv.frame=it.key;
  const card='<div class="xm-pvcard" style="'+(pv.themeColors?'background:linear-gradient(180deg,'+pv.themeColors.join(',')+')':'')+'">'+(pv.effect&&pv.effect!=='none'?'<div class="xm-pvfx fx fx-'+esc(pv.effect)+'" aria-hidden="true"></div>':'')+
    '<div class="xm-pvcard-av'+(pv.frame&&pv.frame!=='none'?' frame-'+esc(pv.frame):'')+'">'+u.avatar(pv,88)+'</div><div class="xm-pvcard-n">'+u.name(pv)+'</div>'+
    '<div class="np-sample wide'+(pv.nameplate&&pv.nameplate!=='none'?' np np-'+esc(pv.nameplate):'')+'">'+(pv.nameplate&&pv.nameplate!=='none'?u.nameplateBg(pv.nameplate):'')+u.avatar(pv,24,{deco:false})+'<b class="nps-n">'+u.name(pv)+'</b></div>'+
    (it.type==='em'?'<div class="xm-pv-big">'+ART().emoji(it.key,72)+'<code>:'+esc(it.key)+':</code></div>':it.type==='bd'?'<div class="xm-pv-big">'+ART().preview(id,me,72)+'</div>':it.type==='bb'?'<div class="xm-pv-msg msg bb-wfxmas"><b>'+esc(S().displayName(me.id))+'</b><span>Merry Christmas everyone! 🎄</span></div>':'')+'</div>';
  ICH.modal.open({title:it.name,cls:'sm xm-pvmodal',html:'<p class="muted">'+esc(TYPE_LABEL[it.type]||'')+' · '+esc(it.desc)+'</p>'+card+'<p class="muted sm">'+(S().owns&&S().owns(id)?'You own this. Equip it in Edit Profile.':'Winterfest exclusive. Earn it on the Christmas Pass.')+'</p>',footer:'<button class="btn primary" data-close>Close</button>'})};
/* the snowball, from the right-click menu on a person in the ICH server */
A.xmThrow=async id=>{const u=S().user(id);const j=await call('throw',{target:String(id)}).catch(()=>({ok:false,offline:true}));
  if(j&&j.ok){applyResult(j);ICH.toast(SF+' Splat! You hit '+(u?S().displayName(id):'them')+'. +'+E.snow.sf+' '+SF,'ok');
    const av=document.querySelector('[data-act="profile"][data-id="'+id+'"] .av,[data-id="'+id+'"] .av');if(av&&!reduced()){av.classList.add('xm-splat');setTimeout(()=>av.classList.remove('xm-splat'),1400)}}
  else ICH.toast(errMsg(j),'err')};
if(ICH.ctx&&ICH.ctx.user){const _u=ICH.ctx.user;
  ICH.ctx.user=function(id,e,el){const r=ICH.route||{},me=meId();
    const inIch=(r.page==='server'&&r.a===OFF())||(el&&el.closest&&el.closest('[data-sid="'+OFF()+'"]'));
    if(!inIch||String(id)===String(me)||phase()!=='live')return _u.apply(this,arguments);
    const _open=ICH.menu.open,wrap=function(items,x,y,cls){ICH.menu.open=_open;const i=items.findIndex(it=>it&&it.sep);const add={label:SF+' Throw Snowball',icon:'sparkle',onClick:()=>A.xmThrow(String(id))};
      const list=items.slice();list.splice(i<0?list.length:i,0,add);return _open(list,x,y,cls)};ICH.menu.open=wrap;
    /* v1.15.2: for staff the menu opens later (the mod tools first look up the person's suspension, js/features/ich111.js), so
       the snowball item has to wait for that instead of being taken off straight away (that's why mods and up never saw it) */
    let res;try{res=_u.apply(this,arguments)}catch(err){ICH.menu.open=_open;throw err}
    const done=()=>{if(ICH.menu.open===wrap)ICH.menu.open=_open};if(res&&typeof res.then==='function')res.then(done,done);else done();return res}}

/* ======================= the rest of the site ======================= */
/* the sidebar button: LIVE, a red dot when there's something to claim; hidden 2 weeks after the end */
ICH.Xmas.nav=function(){const ph=phase();if(ph==='over')return null;const v=V(),gift=!!(v.gift&&v.gift.now&&!v.gift.open),dot=v.claimable||doorReady(v)||wheelDot(v)||gift,m=ph==='live'?BOOST():1;
  return {chip:ph==='live'?(m>1?'×'+m:'LIVE'):ph==='recap'?'THANKS':'SOON',live:ph==='live',dot:!!dot}};
function updateNav(){const b=document.querySelector('.xmas-nav');if(!b)return;const n=ICH.Xmas.nav();if(!n){b.remove();return}
  const c=b.querySelector('.xmas-soon');if(c){if(c.textContent!==String(n.chip))c.textContent=n.chip;if(c.classList.contains('live')!==!!n.live)c.classList.toggle('live',!!n.live)}let d=b.querySelector('.xm-navdot');if(n.dot&&!d){d=document.createElement('i');d.className='xm-navdot';b.appendChild(d)}else if(!n.dot&&d)d.remove()}
/* #general: a pinned event card at the top + a thin Snowball Meter under the channel name */
function pinHtml(){const v=V(),q=(v.quests||[]).filter(x=>!x.done).slice(0,3),t=v.tier;
  return '<div class="xm-pin" role="note">'+(ICH.TREE_SVG||'')+'<div class="xm-pin-b"><b>'+(BOOST()>1?(BOOST()>=15?'Merry Christmas! Snowflakes ×'+BOOST()+' and Orbs ×'+OBOOST()+' today':'Christmas boost: Snowflakes ×'+BOOST()):'Winterfest is live!')+'</b><span>Tier '+t.tier+' · '+fmtN(v.sf)+' '+SF+(q.length?' · Today: '+q.map(x=>esc(x.t)+' ('+x.have+'/'+x.n+')').join(', '):' · All of today’s quests done!')+'</span></div><button class="btn xm-btn-sm" data-act="go" data-to="christmas">Open the Pass</button></div>'}
const isGeneral=R0=>R0&&R0.page==='server'&&R0.a===OFF()&&R0.b&&(R0.b==='global'||R0.b===generalId());
if(ICH.pages.server){const P=ICH.pages.server,_top=P.top,_main=P.main;
  P.top=function(R0){const h=_top.apply(this,arguments);if(!isGeneral(R0)||phase()!=='live'||!h)return h;const m=XS.meter!=null?XS.meter:num(XS.v&&XS.v.meter&&XS.v.meter.n),p=Math.min(100,m/E.meter.goal*100);
    return h+'<div class="xm-topmeter" data-tip="Snowball Meter: '+Math.round(p)+'% of this week’s goal" aria-hidden="true"><i style="width:'+p.toFixed(1)+'%"></i></div>'};
  P.main=function(R0){const h=_main.apply(this,arguments);if(!isGeneral(R0)||phase()!=='live'||typeof h!=='string')return h;const k=h.indexOf('<div class="chat">');if(k<0)return h;
    return h.slice(0,k)+'<div class="chat">'+pinHtml()+h.slice(k+18)}}
/* the Quests page: a banner to the event */
if(ICH.pages.quests){const Q=ICH.pages.quests,_m=Q.main;Q.main=function(){const h=_m.apply(this,arguments);if(phase()!=='live')return h;
  return '<div class="xm-qbanner">'+(ICH.TREE_SVG||'')+'<div><b>Winterfest is live!</b><small>Earn Snowflakes, unlock the Christmas Pass, open the Advent calendar.</small></div><button class="btn xm-btn-sm" data-act="go" data-to="christmas">Open Winterfest</button></div>'+h}}
/* v1.14: the Winterfest emoji you unlocked are yours forever: they sit at the top of the emoji picker, in every chat */
if(ICH.EmojiPicker&&ICH.EmojiPicker.html){const _ph=ICH.EmojiPicker.html;ICH.EmojiPicker.html=function(){let h=_ph.apply(this,arguments);
  try{const own=Object.keys(X.EMOJI).filter(k=>S().owns&&S().owns('em_'+k));if(!own.length||!ART().emoji)return h;
    const sec='<section class="ep-sec" data-sec="wf"><h4>'+ART().emoji('wftree',16)+'Itsuki’s Chat Hub · Winterfest</h4><div class="ep-grid">'+own.map(k=>'<button class="ep-e" data-e=":'+k+':" data-n="'+k+'">'+ART().emoji(k,26)+'</button>').join('')+'</div></section>';
    const nav='<button class="ep-nav" data-jump="wf" data-tip="Winterfest emoji" data-tip-side="right">'+ART().emoji('wftree',22)+'</button>';
    const i=h.indexOf('<section class="ep-sec" data-sec="recent">'),j=i<0?-1:h.indexOf('</section>',i);if(j>0)h=h.slice(0,j+10)+sec+h.slice(j+10);
    const n=h.indexOf('<span class="ep-navsep">');if(n>0)h=h.slice(0,n)+nav+h.slice(n)}catch(e){console.warn('[xmas] picker',e)}
  return h}}
/* ======================= v1.18.6 who may use which Winterfest emoji =======================
   Only the people who unlocked an emoji can use it. Inventories are private, so each person's page lists the ones they own
   in ich2/wfe/<id>/<key> (the rules only accept a key that's really in their inventory) and pages draw :wfcane: only for
   authors listed there. Reactions are checked by the rules against the same list. */
const WFE={},wfeWant=new Set();let wfeT=0;
const mine=k=>!!(S().owns&&S().owns('em_'+k));
function wfOwns(author,k){if(!X.EMOJI[k])return false;const me=meId();if(author==null||String(author)===String(me))return mine(k);
  if(!ONLINE||!R()||!R().listenRaw)return true;               /* the offline demo has no inventories for anyone else */
  author=String(author);const v=WFE[author];if(v===undefined){if(!wfeWant.has(author)&&/^[0-9]+$/.test(author)){wfeWant.add(author);WFE[author]=null;
      R().listenRaw('ich2/wfe/'+author,x=>{const was=JSON.stringify(WFE[author]);WFE[author]=x&&typeof x==='object'?x:{};if(was!==JSON.stringify(WFE[author])&&!wfeT)wfeT=requestAnimationFrame(()=>{wfeT=0;ICH.render&&ICH.render()})})}return false}
  return !!(v&&v[k]===true)}
ICH.wfOwns=wfOwns;
/* an emoji value you may use yourself (pickers, recents, quick reactions) */
ICH.wfUsable=v=>{const m=/^:(wf[a-z]{2,14}):$/.exec(String(v||''));return !m||mine(m[1])};
/* list the ones I own (and keep the list in step with my inventory) */
let wfeSyncing=false,wfeMineSeen=null;
let wfeAgain=false;
async function wfeSync(){const me=meId();if(!ONLINE||!me||!R()||!R().update)return;if(wfeSyncing){wfeAgain=true;return}
  if(me===String(ICH.SUPER_ID||'3000')&&!(ICH.XmasFB&&ICH.XmasFB.ownerReady))return;   /* v1.18.8: not before 3000's owner items are in */const own=Object.keys(X.EMOJI).filter(mine);const sig=own.join(',');if(sig===wfeMineSeen)return;
  wfeSyncing=true;try{let cur=null;try{cur=R().getT?await R().getT('ich2/wfe/'+me,8000):await R().get('ich2/wfe/'+me)}catch(_){}cur=cur||{};
    const up={};own.forEach(k=>{if(cur[k]!==true)up['ich2/wfe/'+me+'/'+k]=true});
    let bad=0;for(const [path,v] of Object.entries(up)){try{await R().update({[path]:v})}catch(e){bad++}}   /* one at a time: one refusal (an item still on its way) doesn't stop the rest; tried again in a minute */
    if(!bad)wfeMineSeen=sig;WFE[me]=Object.assign({},cur,...own.map(k=>({[k]:true})))}finally{wfeSyncing=false;if(wfeAgain){wfeAgain=false;setTimeout(wfeSync,500)}}}
ICH.wfeSync=()=>{wfeMineSeen=null;return wfeSync()};
ICH.IDB.onChange&&ICH.IDB.onChange(st=>{if(st==='inventory')setTimeout(wfeSync,800)});
setInterval(()=>{if(ICH.ready)wfeSync()},60e3);setTimeout(()=>wfeSync(),6000);
/* reacting with one you don't own: refused here (and by the rules); taking your own reaction off always works */
if(S()&&S().toggleReaction){const _tr=S().toggleReaction;S().toggleReaction=function(id,e){const m=/^:(wf[a-z]{2,14}):$/.exec(String(e||''));
  if(m&&!mine(m[1])){const msg=ICH.IDB.get('messages',id),l=msg&&msg.reactions&&msg.reactions[e]||[],had=l.includes(meId());/* v1.20: anyone can add to one that's already on the message */if(!had&&!l.length)return {ok:false,error:'You haven’t unlocked :'+m[1]+': yet. Winterfest emoji come from the Christmas Pass, Advent doors and the Christmas Wheel.'}}
  return _tr.apply(this,arguments)}}
/* v1.18.6: reactions, the quick-react bar, status emoji... draw :wfxxx: as the picture. (xmas-art2.js tried this too, but it
   loads before rich.js defines ICH.emojiHtml, so it never took.) */
/* emojiHtml(value, author): with an author (a status), only when they own it; without one (reactions) the rules already checked */
if(ICH.emojiHtml&&!ICH.emojiHtml.wf){const _eh=ICH.emojiHtml;ICH.emojiHtml=function(v,author){const m=/^:(wf[a-z]{2,14}):$/.exec(String(v||''));if(m&&X.EMOJI[m[1]]&&ART().emoji&&(author===undefined||wfOwns(author,m[1])))return ART().emoji(m[1],20);return _eh.apply(this,arguments)};ICH.emojiHtml.wf=1}
if(ICH.emojiInline){const _ei=ICH.emojiInline;ICH.emojiInline=function(text,author){const h=_ei.apply(this,arguments);return h.indexOf(':wf')<0||!ART().emoji?h:h.replace(/:(wf[a-z]{2,14}):/g,(m,k)=>X.EMOJI[k]&&wfOwns(author,k)?ART().emoji(k,16):m)}}
/* messages: the Christmas bubble, and :wfxxx: emoji */
ICH.xmasMsgCls=m=>{if(!m)return '';const u=S().user(m.authorId),b=u&&u.bubble;return b&&/^wf[a-z]{2,12}$/.test(b)&&X.ITEMS['bb_'+b]?' bb-'+b:''};
if(ICH.md){const _md=ICH.md;ICH.md=function(text,opts){const h=_md.apply(this,arguments);if(typeof h!=='string'||h.indexOf(':wf')<0||!ART().emoji)return h;
  const au=opts&&opts.emoAuthor!=null?opts.emoAuthor:undefined;   /* no author given (old callers): drawn as before */
  const out=h.replace(/:(wf[a-z]{2,14}):/g,(m,k)=>X.EMOJI[k]&&(au===undefined||wfOwns(au,k))?ART().emoji(k,22):m);
  /* v1.18.5: big (jumbo) like other emoji when the message is only emoji. rich.js decides jumbo before this runs, so it saw ':wfxxx:' as text */
  try{if(out===h||/^<span class="jumbo">/.test(out))return out;const t=document.createElement('template');t.innerHTML=out;
    if(t.content.querySelector('code,pre,a,.at-mention,.spoiler'))return out;
    const n=t.content.querySelectorAll('svg.wfemo,img.cemoji').length;let uni=0;
    const rest=[...t.content.childNodes].filter(c=>!(c.nodeType===1&&c.matches('svg.wfemo'))).map(c=>c.textContent||'').join('').replace(/\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}]|\u20E3)*|[\u{1F1E6}-\u{1F1FF}]{2}/gu,()=>{uni++;return ''});
    if(!rest.trim()&&n+uni>0&&n+uni<=30)return '<span class="jumbo">'+out+'</span>'}catch(e){console.warn('[xmas] jumbo',e)}
  return out}}
/* site touches, all behind Settings -> Appearance -> Holiday effects: snowfall over the chat, lights on the ICH icon */
let greeted=false;
function touches(){const H=document.documentElement,on=fxOn()&&phase()==='live',lite=reduced()||H.classList.contains('anim-calm'),few=H.classList.contains('lite'),tg=(c,v)=>{if(H.classList.contains(c)!==!!v)H.classList.toggle(c,!!v)};tg('xm-on',on);
  /* v1.18.6 Christmas Day: golden snow, and a hello once that day */
  const xday=phase()==='live'&&!!E.boost&&BOOST()===E.boost.dayX;tg('xm-xday',xday);
  if(xday&&!greeted&&meId()&&ICH.ready){greeted=true;const k='ich_xday_'+meId()+'_'+X.dayKey(now());let seen=false;try{seen=!!localStorage.getItem(k);localStorage.setItem(k,'1')}catch(_){}
    if(!seen)setTimeout(()=>{ICH.toast&&ICH.toast('🎄 Merry Christmas! Snowflakes ×'+E.boost.dayX+' and Orbs ×'+OBOOST(E.boost.day[0])+' today, and your present is waiting in Winterfest.','ok');if(ICH.fx&&ICH.fx.confetti&&!reduced())ICH.fx.confetti({colors:['#e3263d','#1f8a48','#f5c842','#ffffff']})},1200)}tg('xm-still',on&&lite);
  if(!on||lite){const ls=document.querySelectorAll('.xm-snowlayer');if(ls.length)ls.forEach(x=>x.remove());return}
  document.querySelectorAll('.chat').forEach(c=>{if(c.querySelector(':scope>.xm-snowlayer'))return;const d=document.createElement('div');d.className='xm-snowlayer';d.setAttribute('aria-hidden','true');
    d.innerHTML=Array.from({length:few?8:14},(_,i)=>'<i style="--x:'+((i*41+7)%100)+'%;--d:'+(9+(i*7)%8)+'s;--l:-'+((i*5)%9)+'s;--s:'+(2+(i*3)%4)+'px"></i>').join('');c.prepend(d)})}
let tT=0;new MutationObserver(()=>{if(tT||!ICH.ready)return;tT=requestAnimationFrame(()=>{tT=0;try{touches();updateNav()}catch(e){console.warn('[xmas]',e)}})}).observe(document.documentElement,{childList:true,subtree:true});
/* the hourly gift countdown on the Today tab (redraws only when the minutes change) */
setInterval(()=>{const r=ICH.route||{};if(r.page==='christmas'&&XS.tab==='today'&&!document.hidden)refresh()},30e3);
addEventListener('hashchange',()=>{if(!/christmas/.test(location.hash))XS.centred=0});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&XS.started&&Date.now()-XS.statusAt>20*60e3&&phase()==='live')status(true)});

/* ======================= Owner Tools -> Event ======================= */
const O={busy:false};
async function ownerCall(a,extra,ok,auto){if(O.busy)return null;O.busy=true;ICH.render();const j=await call(a,extra).catch(()=>({ok:false,offline:true}));O.busy=false;
  if(j&&j.ok){O.err='';if(ok)ICH.toast(ok,'ok');if(a!=='oStats')await ownerCall('oStats');else{XS.ownerStats=j;ICH.render()}}
  else{O.failAt=Date.now();O.err=j&&j.offline?(FBM()?'Couldn’t read the event data. Check your connection, and that the latest rules are published.':'The event backend can’t be reached, so stats and buttons here won’t work. Owner Tools → Security Center → Check backend says why.'):(j&&j.reason==='super'?'Only account 3000 can do that.':errMsg(j));
    if(!auto)ICH.toast(j&&j.reason==='super'?'Only account 3000 can do that.':j&&j.offline?'The event backend can’t be reached right now.':errMsg(j),'err');ICH.render()}return j}
async function askUser(title){const v=await ICH.modal.prompt({title,label:'Username or account number',max:40,ok:'Next'});if(!v)return null;const s=String(v).trim();if(/^\d+$/.test(s))return s;
  const id=ONLINE&&R().findLegacyName?await R().findLegacyName(s):(S().userByName&&(S().userByName(s)||{}).id);if(!id){ICH.toast('No account called '+s,'err');return null}return String(id)}
A.xmORefresh=()=>ownerCall('oStats');
ICH.Xmas.ownerReset=()=>{XS.ownerStats=null;O.failAt=0;O.err=''};
A.xmOPause=()=>ownerCall('oPause',{paused:!(XS.ownerStats&&XS.ownerStats.live&&XS.ownerStats.live.paused)},'Done');
A.xmORemove=async el=>{const scope=el.dataset.scope;const id=await askUser(scope==='lb'?'Remove from the leaderboards':'Remove from the event');if(!id)return;
  const why=await ICH.modal.prompt({title:'Why? (for the log)',label:'Reason',max:120,ok:'Remove'});if(why==null)return;ownerCall('oRemove',{target:id,scope,why},'Removed. It’s in the log.')};
A.xmORestore=el=>ownerCall('oRestore',{target:el.dataset.id},'Restored');
A.xmOSanta=async()=>{const id=await askUser('Remove from Secret Santa');if(id)ownerCall('oSantaRemove',{target:id},'Removed from Secret Santa')};
A.xmOGrant=async el=>{const id=await askUser(el.dataset.k==='gold'?'Give the Gold Pass to':'Give Snowflakes to');if(!id)return;
  if(el.dataset.k==='gold')return ownerCall('oGrant',{target:id,gold:true,why:'prize'},'Gold given');
  const n=await ICH.modal.prompt({title:'How many Snowflakes?',label:'1 to 5000 (negative takes away)',max:6,ok:'Give'});if(!n)return;ownerCall('oGrant',{target:id,sf:+n,why:'prize'},'Snowflakes given')};
A.xmODates=async()=>{const lv=(XS.ownerStats&&XS.ownerStats.live)||{start:E.start,end:E.end};const toLocal=t=>{const d=new Date(t-6*3600e3);return d.toISOString().slice(0,16)};
  const s=await ICH.modal.prompt({title:'Event start (US Central, YYYY-MM-DDTHH:MM)',label:'Empty = the date in the config file',value:toLocal(lv.start),max:16,ok:'Next'});if(s==null)return;
  const e=await ICH.modal.prompt({title:'Event end (US Central, YYYY-MM-DDTHH:MM)',label:'Empty = the date in the config file',value:toLocal(lv.end),max:16,ok:'Save'});if(e==null)return;
  const p=x=>x?Date.parse(x+':00-06:00'):null;ownerCall('oDates',{start:p(s.trim()),end:p(e.trim())},'Dates saved')};
function ownerPanel(){const st=XS.ownerStats,sup=meId()===String(ICH.SUPER_ID||'3000');if(!st&&!O.busy&&Date.now()-(O.failAt||0)>60e3)setTimeout(()=>ownerCall('oStats',null,null,true),0);
  const f=t=>new Date(t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  let h='<section class="sc xm-owner"><h2>'+(ICH.TREE_SVG||icon('gift',22))+' Event: '+esc(E.label)+' <button class="lnk" data-act="xmORefresh">Refresh</button></h2>';
  if(!st)return h+'<p class="muted pad">'+(O.busy?'Loading…':esc(O.err||'The event server didn’t answer.'))+'</p></section>';
  h+='<div class="ot-stats"><div class="ot-stat"><b>'+fmtN(st.participants)+'</b><small>participants</small></div><div class="ot-stat"><b>'+fmtN(st.sfToday)+'</b><small>'+SF+' earned today</small></div><div class="ot-stat"><b>'+Math.round(st.meter.n/st.meter.goal*100)+'%</b><small>Snowball Meter</small></div><div class="ot-stat"><b>'+fmtN(st.goldBuyers)+'</b><small>Gold Pass buyers</small></div><div class="ot-stat"><b>'+fmtN(st.santa)+'</b><small>Secret Santa</small></div></div>';
  h+='<div class="ot-card"><h4>'+icon('info',16)+' Status</h4><p class="muted">'+esc(st.phase)+' · '+f(st.live.start)+' → '+f(st.live.end)+(st.live.paused?' · <b>earning paused</b>':'')+' · free track = '+fmtN(st.freeTrack)+' '+SF+', a regular player earns ~'+fmtN(st.estimate)+' by Dec 31.</p>'+
    '<div class="ot-btns"><button class="btn secondary" data-act="xmOPause"'+(O.busy?' disabled':'')+'>'+(st.live.paused?'Resume earning':'Pause earning')+'</button><button class="btn secondary" data-act="xmORemove" data-scope="event">Remove someone from the event</button><button class="btn secondary" data-act="xmORemove" data-scope="lb">Remove from leaderboards</button><button class="btn ghost" data-act="xmOSanta">Remove from Secret Santa</button></div></div>';
  if(sup)h+='<div class="ot-card"><h4>'+icon('crown',16)+' Site owner only</h4><div class="ot-btns"><button class="btn secondary" data-act="xmODates">Change the dates</button><button class="btn secondary" data-act="xmOGrant" data-k="sf">Give Snowflakes</button><button class="btn secondary" data-act="xmOGrant" data-k="gold">Give Gold</button></div><p class="muted sm">Other owners can’t grant (same as Orbs and cosmetics). Every grant is logged.</p></div>';
  if(st.removed&&st.removed.length)h+='<div class="ot-card"><h4>Removed</h4><div class="ot-list">'+st.removed.map(x=>'<div class="ot-li"><span class="ot-who"><b>'+esc(S().user(x.id)?S().displayName(x.id):'#'+x.id)+'</b><small>'+(x.event?'whole event':'leaderboards')+(x.why?' · '+esc(x.why):'')+'</small></span><button class="btn secondary sm" data-act="xmORestore" data-id="'+esc(x.id)+'">Restore</button></div>').join('')+'</div></div>';
  h+='<div class="ot-card"><h4>Log</h4>'+(st.log&&st.log.length?'<div class="ot-list">'+st.log.map(e=>'<div class="ot-li"><span class="ot-who"><b>'+esc(e.act)+(e.target?' · '+esc(S().user(String(e.target))?S().displayName(String(e.target)):'#'+e.target):'')+(e.n?' · '+e.n+' '+SF:'')+'</b><small>by '+esc(S().user(String(e.by))?S().displayName(String(e.by)):'#'+e.by)+(e.why?' · '+esc(e.why):'')+'</small></span><span class="ot-meta">'+f(e.at)+'</span></div>').join('')+'</div>':'<p class="muted">Nothing yet.</p>')+'</div>';
  return h+'<p class="muted sm">'+(FBM()?'Every Snowflake, Orb and item is checked by the database rules: chat only counts real messages (30 s apart, 40 a day), one login reward a day, fixed amounts and daily limits for quests, doors and snowballs, and tier rewards only once reached.':'Anti-cheat signals (cap streaks, many accounts on one network, repeated text) go to the Security Center auto-mod log as “Winterfest”.')+'</p></section>'}
(ICH.ownerParts=ICH.ownerParts||{}).event={label:'Winterfest',icon:'gift',order:4,only:()=>phase()!=='over',html:()=>ownerPanel()};

/* ======================= ?mode=local: a stand-in for the backend ======================= */
const Local={
  key:()=>'ich_xmas_local_'+meId(),
  state(){let s=null;try{s=JSON.parse(localStorage.getItem(Local.key())||'null')}catch(_){}if(!s)s={u:{sf:0},gold:false,santa:{joined:false},meter:{}};return s},
  save(s){try{localStorage.setItem(Local.key(),JSON.stringify(s))}catch(_){}XS.u=s.u;onState(s.u)},
  earn(u,n,t,src){if(n>0&&src!=='snow')n*=BOOST(t);const w=X.weekKey(t);u.sf=Math.max(0,num(u.sf)+n);u.wk=u.wk||{};u.wk[w]=num(u.wk[w])+n;u.ev=(u.ev||[]).concat([[t,n,src]]).slice(-12)},
  roll(u,t){const d=X.dayKey(t),w=X.weekKey(t);if(!u.c||u.c.d!==d)u.c={d,n:0,sf:0,all:0,gen:0,win:0,rep:0,gif:0};if(!u.q||u.q.d!==d){const ids=X.DAILY.filter(q=>q.id!=='door'||X.adventToday(t)).map(q=>q.id).sort((a,b)=>Local.h(meId()+d+a)-Local.h(meId()+d+b)).slice(0,3);u.q={d,ids,done:{},p:{}}}
    if(!u.wq||u.wq.w!==w)u.wq={w,done:{},p:{},qn:0,hits:0,msgs:0,doors:0,days:{}};u.wq.days[d]=1},
  h(s){let x=2166136261;for(let i=0;i<s.length;i++){x^=s.charCodeAt(i);x=Math.imul(x,16777619)}return (x>>>0)/4294967296},
  settle(u,t){Local.roll(u,t);u.q.ids.forEach(id=>{const q=X.DAILY.find(x=>x.id===id);if(!u.q.done[id]&&qProgress(u,id,t)>=q.n){u.q.done[id]=t;u.wq.qn++;Local.earn(u,E.quests.sf,t,'quest')}});
    X.weeklyFor(X.weekKey(t)).forEach(q=>{if(!u.wq.done[q.id]&&wProgress(u,q.id,t)>=q.n){u.wq.done[q.id]=t;Local.earn(u,E.quests.weeklySf,t,'weekly')}})},
  login(u,t){const d=X.dayKey(t),st=u.st=u.st||{n:0,last:null,fz:0};if(st.last===d)return;const gap=st.last==null?null:d-st.last-1;if(gap===0)st.n++;else if(gap>0&&gap<=st.fz){st.fz-=gap;st.n++}else st.n=1;st.last=d;Local.earn(u,X.loginSf(st.n),t,'login')},
  view(s){const t=Date.now(),u=s.u,gold=s.gold||nitroHere(),w=X.weekKey(t);return {ok:true,now:t,phase:X.phase(t,null),sf:num(u.sf),tier:tierInfo(num(u.sf)),gold,goldVia:s.gold?'bought':gold?'nitro':null,claimable:claimList(u,gold).length,
    meter:{w,n:num(s.meter[w]),goal:E.meter.goal},santa:Local.santa(s,t),boost:BOOST(t),orbBoost:OBOOST(t),gift:E.gift?{now:X.giftNow(t),open:!!s.gift}:null}},
  santa(s,t){const z=s.santa;const out={joined:!!z.joined,signupOpen:t<=E.santa.signupEnd,paired:t>=E.santa.pairAt,signupEnd:E.santa.signupEnd,pairAt:E.santa.pairAt,openAt:E.santa.openAt,min:E.santa.min,max:E.santa.max};
    if(out.paired&&z.joined)out.match={id:'u_juniper',username:'juniper'};if(z.gave)out.gave=z.gave;if(t>=E.santa.openAt&&z.joined)out.gift=z.opened?{amt:250,st:'open',from:{username:'marlowe'}}:{amt:250,st:'held'};return out},
  /* v1.18 the Christmas Wheel, offline */
  wheelView(u){const W=E.wheel,w=u.wh2||{},t=Date.now(),h=X.hourKey(t),n=w.h===h?num(w.n):0,spun=num(w.kt)>=h*X.HOUR;
    return {need:W.need,n:Math.min(n,W.need),count:n,spun,ready:n>=W.need&&!spun,kt:w.kt||0,kc:w.kt||0,kz:num(w.kz),unclaimed:false,next:(h+1)*X.HOUR,
      last:w.kt?{at:w.kt,slot:X.wheelSlot(w.kt),prize:X.WHEEL_SLOTS[X.wheelSlot(w.kt)]}:null,hist:w.hist||[]}},
  badges(u,t){const got=[],w=u.wh2||{};const due=Object.keys(E.dateBadges).filter(k=>X.dateBadgeNow(k,t)).concat((E.wheel.spinBadges||[]).filter(([n])=>num(w.kz)>=n).map(x=>x[1]));
    due.forEach(k=>{if(S().owns&&S().owns('bd_'+k))return;Local.give({i:'bd_'+k});got.push(k)});
    if(got.length)setTimeout(()=>{try{window.dispatchEvent(new CustomEvent('ich-wheel',{detail:{badges:got}}))}catch(_){}},0);return got},
  top(){const me=S().me(),s=Local.state(),w=X.weekKey(Date.now());const rows=[{id:meId(),n:num(s.u.sf)}].concat((S().users?S().users():[]).filter(u=>u.id!==meId()).slice(0,8).map((u,i)=>({id:u.id,n:(9-i)*37})));
    rows.sort((a,b)=>b.n-a.n);return {wk:rows,all:rows,hits:rows.map(r=>({id:r.id,n:Math.round(r.n/30)})),srv:[{id:'s_garage',name:'Pixel Garage',n:412},{id:'s_harbor',name:'Glass Harbor',n:166}]}},
  buyGold(){const me=meId(),w=ICH.Orbs.wallet();if((w.orbs||0)<E.pass.goldOrbs)throw new Error('Not enough Orbs');Local.orbs(-E.pass.goldOrbs,'Christmas Pass Gold');const s=Local.state();s.gold=true;Local.save(s)},
  orbs(n,why){const me=meId(),w=ICH.Orbs.wallet();ICH.IDB.put('wallet',Object.assign({},w,{id:me,orbs:Math.max(0,(w.orbs||0)+n),history:[{at:Date.now(),n,why}].concat(w.history||[]).slice(0,50)}))},
  give(rw){const me=meId();if(rw.o)Local.orbs(rw.o,'Winterfest');
    if(rw.i){const it=X.ITEMS[rw.i];ICH.IDB.put('inventory',{id:me+':'+rw.i,userId:me,itemId:rw.i,at:Date.now(),type:it.type,ev:E.id,src:'pass'});if(it.type==='bd'){const u=S().me();S().updateMe(Object.assign({},u,{badges:(u.badges||[]).concat([it.key])}))}}},
  async call(a,b){const s=Local.state(),u=s.u,t=Date.now(),gold=s.gold||nitroHere();
    if(a==='status'){Local.login(u,t);Local.settle(u,t);Local.badges(u,t);Local.save(s);return Local.view(s)}
    const done=(extra)=>{Local.save(s);return Object.assign(Local.view(s),extra||{})};
    if(a==='claim'||a==='claimAll'||a==='buyGold'){let list=claimList(u,gold);if(a==='claim')list=list.filter(x=>x[0]===b.track&&x[1]===+b.tier);if(a==='buyGold')list=list.filter(x=>x[0]==='g');
      if(a==='claim'&&!list.length)return {ok:false,reason:+b.tier>X.tierOf(u.sf)?'locked':'claimed'};u.cl=u.cl||{f:{},g:{}};u.cl.f=u.cl.f||{};u.cl.g=u.cl.g||{};
      const got=list.map(([tr,n])=>{u.cl[tr][n]=t;const rw=X.rewardOf(tr,n);if(rw.fz){u.st=u.st||{n:0,fz:0};u.st.fz=num(u.st.fz)+rw.fz}Local.give(rw);return {track:tr,tier:n,rw}});return done({got})}
    if(a==='openDoor'){const n=+b.door,diff=X.dayKey(t)-X.doorDay(n);if(diff<0)return {ok:false,reason:'early'};if(!X.doorOpen(n,X.dayKey(t)))return {ok:false,reason:'missed'};u.adv=u.adv||{};if(u.adv[n])return {ok:false,reason:'opened'};
      const r=Local.h(meId()+'door'+n);let prize=n>=E.advent.specialFrom&&!Object.values(u.adv).some(x=>x&&x.i==='fr_wfornament')?{i:'fr_wfornament'}:r<.4?{o:10+Math.round(r*75)}:r<.8?{sf:20+Math.round((r-.4)*100)}:r<.9?{fz:1}:{i:'em_'+X.ADVENT_EMOJI[n%6]};
      u.adv[n]=Object.assign({at:t},prize);Local.roll(u,t);u.wq.doors++;if(prize.sf)Local.earn(u,prize.sf,t,'door');if(prize.fz){u.st=u.st||{n:0,fz:0};u.st.fz=num(u.st.fz)+1}if(prize.o||prize.i)Local.give(prize);Local.settle(u,t);return done({door:n,prize})}
    if(a==='throw'){const d=X.dayKey(t),sb=u.sb=u.sb||{t:0,h:0};if(sb.d!==d){sb.d=d;sb.n=0;sb.last={}}if(sb.n>=E.snow.perDay)return {ok:false,reason:'cap',msg:'You’ve thrown all '+E.snow.perDay+' snowballs for today.'};
      if(sb.last&&sb.last[b.target]>t-E.snow.sameTargetMs)return {ok:false,reason:'again',msg:'You already hit them this hour. Try someone else!'};if(S().iBlocked&&S().iBlocked(b.target))return {ok:false,reason:'blocked',msg:'You can’t throw snowballs at this person.'};
      sb.n++;sb.t++;sb.last=sb.last||{};sb.last[b.target]=t;Local.roll(u,t);u.wq.hits++;Local.earn(u,E.snow.sf,t,'snow');Local.settle(u,t);return done({hit:{id:b.target}})}
    if(a==='hourly'){const d=X.dayKey(t),h=u.hourly=u.hourly||{last:0,today:0,d:0};if(h.d!==d){h.d=d;h.today=0}if(h.today>=E.hourly.perDay)return {ok:false,reason:'hcap',msg:'That’s all '+E.hourly.perDay+' hourly gifts for today.'};
      if(h.last&&t-h.last<E.hourly.gapMs)return {ok:false,reason:'hwait',msg:'Your next gift is ready in '+Math.ceil((h.last+E.hourly.gapMs-t)/6e4)+' minutes.'};h.last=t;h.today++;h.next=t+E.hourly.gapMs;Local.earn(u,E.hourly.sf,t,'hourly');Local.settle(u,t);return done({hourly:{sf:E.hourly.sf}})}
    if(a==='wheelSpin'){const W=E.wheel,w=u.wh2=u.wh2||{},h=X.hourKey(t),n=w.h===h?num(w.n):0;
      if(num(w.kt)>=h*X.HOUR)return {ok:false,reason:'wspun',msg:'You already spun the wheel this hour.'};
      if(n<W.need)return {ok:false,reason:'wneed',msg:'Send '+(W.need-n)+' more messages in Itsuki’s Chat Hub this hour to unlock the wheel.'};
      const slot=X.wheelSlot(t),id=X.WHEEL_SLOTS[slot],p=X.WHEEL_PRIZES[id];u.roles=u.roles||{};
      const dup=p.r?!!u.roles[p.r]:p.i?!!(S().owns&&S().owns(p.i)):false;
      w.kt=t;w.kz=num(w.kz)+1;w.hist=(w.hist||[]).concat([[t,id,dup?1:0]]).slice(-20);
      if(dup)Local.orbs(W.dupOrbs*OBOOST(t),'Christmas Wheel');else{if(p.o)Local.orbs(p.o*OBOOST(t),'Christmas Wheel');if(p.s)Local.earn(u,p.s,t,'wheel');if(p.r)u.roles[p.r]=true;if(p.i)Local.give({i:p.i})}
      const badges=Local.badges(u,t);Local.settle(u,t);return done({spun:true,kt:t,slot,prizeId:id,prize:Object.assign({id,dup},p,dup?{o:W.dupOrbs}:{}),badges})}
    if(a==='wheelClaim')return {ok:false,reason:'wnone'};
    if(a==='gift'){if(!X.giftNow(t))return {ok:false,reason:'giftearly'};if(s.gift)return {ok:false,reason:'giftopen'};s.gift=t;const o=E.gift.o*OBOOST(t);Local.orbs(o,'Christmas present');Local.give({i:E.gift.i});return done({gift:{o,i:E.gift.i}})}
    if(a==='hide'){u.hide=!!b.on;return done()}
    if(a==='snowOk'){u.noSnow=!b.on;return done()}
    if(a==='santaJoin'||a==='santaLeave'){s.santa.joined=a==='santaJoin';return done()}
    if(a==='santaGift'){const w=ICH.Orbs.wallet();if((w.orbs||0)<b.amt)return {ok:false,reason:'orbs',msg:'You don’t have '+b.amt+' Orbs.'};Local.orbs(-b.amt,'Secret Santa gift');s.santa.gave={amt:b.amt,st:'held'};return done()}
    if(a==='santaOpen'){if(t<E.santa.openAt)return {ok:false,reason:'early'};s.santa.opened=true;Local.orbs(250,'Secret Santa gift');Local.earn(u,E.santa.sf,t,'santa');return done({opened:{amt:250}})}
    if(/^o[A-Z]/.test(a))return {ok:true,live:{start:E.start,end:E.end,paused:false},phase:X.phase(t,null),participants:1,sfToday:num(u.sf),meter:{n:num(s.meter[X.weekKey(t)]),goal:E.meter.goal},goldBuyers:s.gold?1:0,santa:s.santa.joined?1:0,removed:[],log:[],estimate:X.ESTIMATE.total(),freeTrack:X.needFor(E.pass.tiers)};
    return {ok:false,reason:'action'}},
  /* local chat earns like the backend counts it (3+ real words, 30 s apart, no repeats, 40 a day) */
  onSend(m){if(phase()!=='live'||!m||!m.chId)return;const c=S().channel&&S().channel(m.chId);if(!c||c.serverId!==OFF())return;
    const s=Local.state(),u=s.u,t=Date.now();Local.roll(u,t);const cc=u.c;cc.all++;if(c.name==='general')cc.gen++;if(c.id==='winter'||c.name==='winter-chat')cc.win++;if(m.replyTo)cc.rep++;if((m.attach||[]).some(a=>a.type==='gif'))cc.gif++;
    const norm=X.normText(m.text),rep=!!norm&&(u.h5||[]).includes(norm);if(norm)u.h5=[norm].concat(u.h5||[]).slice(0,5);
    {const W=E.wheel,w=u.wh2=u.wh2||{},h=X.hourKey(t);if(w.h!==h){w.h=h;w.n=0}
      if(!rep&&t-num(w.last)>=W.gapMs){w.n=num(w.n)+1;w.last=t;if(w.n===W.need&&num(w.kt)<h*X.HOUR)setTimeout(()=>{try{window.dispatchEvent(new CustomEvent('ich-wheel',{detail:{ready:true}}))}catch(_){}},0)}}
    if(!rep&&X.realWords(m.text)>=E.chat.minWords&&t-num(u.last)>=E.chat.gapMs&&cc.sf<E.chat.dailyCap){cc.sf+=E.chat.perMsg;cc.n++;u.last=t;Local.earn(u,E.chat.perMsg,t,'chat');u.wq.msgs++;const w=X.weekKey(t);s.meter[w]=num(s.meter[w])+1;XS.meter=s.meter[w]}
    Local.settle(u,t);Local.save(s)}};
if(!ONLINE&&S()&&S().sendMessage){const _send=S().sendMessage;S().sendMessage=function(chId,o){const r=_send.apply(this,arguments);try{if(r&&r.ok)Local.onSend(Object.assign({chId},o||{},{text:(o&&o.text)||''}))}catch(_){}return r}}
ICH.Xmas.Local=Local;ICH.Xmas.status=status;
})();
