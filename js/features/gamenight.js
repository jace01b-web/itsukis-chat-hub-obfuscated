/* js/features/gamenight.js - v1.19 Friday game night in #game-night.
 *
 * Every Friday (US Central time, CST or CDT):
 *   6:00 PM  the poll opens: what should we play? (OPTIONS below). It's open for one hour.
 *   7:00 PM  the poll closes; the most votes wins (ties are all shown).
 *   7:30 PM  game night starts.
 * Nobody has to post anything: every page works the schedule out the same way, and only the votes are saved
 * (gamenight/<poll start ms>/<id> = {w, o}; the rules only take votes while that poll is open).
 * Pings are opt-in, two switches on the card: "when the poll opens" and "when game night starts". If you're on ICH at
 * that moment you get a notification (and a desktop one if you allowed them).
 */
(function(){
'use strict';
const ICH=window.ICH;const S=()=>ICH.Store,A=ICH.actions,{esc}=ICH,icon=ICH.icon;
const ONLINE=ICH.MODE==='online',R=()=>ICH.Remote;
const CH='gamenight';
/* the choices; add more here (8 at most) */
const OPTIONS=['Valorant','Roblox','Minecraft','Fortnite','Something else'];
const HOUR=36e5,DAY=864e5,WEEK=7*DAY,POLL=HOUR,START=1.5*HOUR,UNTIL=6*HOUR;
/* minutes from UTC in Chicago at time t (-360 in winter, -300 in summer) */
function chiOff(t){try{const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',timeZoneName:'shortOffset'}).formatToParts(new Date(t)).find(x=>x.type==='timeZoneName');
  const m=/GMT([+-]\d+)(?::(\d+))?/.exec(p&&p.value||'');if(m)return (+m[1])*60+(m[2]?Math.sign(+m[1])*(+m[2]):0)}catch(_){}return -360}
/* 6:00 PM Chicago on the Friday of t's week (or the next Friday) */
function fridayAt(t){const off=chiOff(t),d=new Date(t+off*6e4);const add=(5-d.getUTCDay()+7)%7;
  let u=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+add,18,0)-off*6e4;const off2=chiOff(u);if(off2!==off)u=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+add,18,0)-off2*6e4;return u}
const now=()=>Date.now()+(+(R()&&R().skew)||0)+(+(ICH.GameNight&&ICH.GameNight.shift)||0);/* shift: tests only */
/* the game night this card is about: tonight's (until midnight-ish) or the next one */
function current(t){t=t||now();let P=fridayAt(t);if(t>=P+UNTIL)P=fridayAt(t+DAY*1.5);return P}
function phase(P,t){t=t||now();return t<P?'soon':t<P+POLL?'poll':t<P+START?'closed':t<P+UNTIL?'live':'over'}
const GN=ICH.GameNight={OPTIONS,fridayAt,current,phase,votes:{},shift:0};
/* votes for poll P */
const watching=new Set();
let wGen=0;function watch(P){if(!ONLINE||!R()||!R().listenRaw)return;if(wGen!==R().gen){wGen=R().gen;watching.clear()}if(watching.has(P))return;watching.add(P);
  R().listenRaw('gamenight/'+P,v=>{GN.votes[P]=v&&typeof v==='object'?v:{};redraw()})}
function tally(P){const v=GN.votes[P]||{},n=OPTIONS.map(()=>0);let mine=null;const me=String(S().meId());
  Object.entries(v).forEach(([id,x])=>{if(!x||x.w!==P||!(x.o>=0&&x.o<OPTIONS.length))return;n[x.o]++;if(id===me)mine=x.o});
  const total=n.reduce((a,b)=>a+b,0),top=Math.max(0,...n);return {n,total,mine,win:top?OPTIONS.filter((_,i)=>n[i]===top):[]}}
/* times are shown in Central time, the way game night is planned */
const tf=t=>{try{return new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/Chicago'})+' CT'}catch(_){return new Date(t).toLocaleTimeString()}};
const df=t=>{try{return new Date(t).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:'America/Chicago'})}catch(_){return new Date(t).toDateString()}};
function left(ms){ms=Math.max(0,ms);const d=Math.floor(ms/DAY),h=Math.floor(ms%DAY/HOUR),m=Math.ceil(ms%HOUR/6e4);return d?d+'d '+h+'h':h?h+'h '+m+'m':m+'m'}
const pref=(k,d)=>{try{return S().pref('gn.'+k,d)}catch(_){return d}};
/* the card pinned at the top of #game-night */
function card(){const t=now(),P=current(t),ph=phase(P,t);watch(P);const T=tally(P);
  const sw=(k,label)=>'<label class="gn-sw"><input type="checkbox" data-act="gnPing" data-k="'+k+'"'+(pref(k,false)?' checked':'')+'> '+label+'</label>';
  const bars=(vote)=>'<div class="gn-opts">'+OPTIONS.map((o,i)=>{const pct=T.total?Math.round(T.n[i]*100/T.total):0;
      return '<button class="gn-opt'+(T.mine===i?' mine':'')+(ph!=='poll'&&T.win.includes(o)?' win':'')+'"'+(vote?' data-act="gnVote" data-o="'+i+'"':' disabled')+'><span class="gn-bar" style="width:'+pct+'%"></span><span class="gn-o">'+esc(o)+(T.mine===i?' '+icon('check',12):'')+'</span><span class="gn-n">'+T.n[i]+'</span></button>'}).join('')+'</div>';
  let body='';
  if(ph==='soon')body='<b>Next game night: '+esc(df(P))+'</b><small>The poll opens at '+tf(P)+' for an hour, and we start at '+tf(P+START)+'. Opens in '+left(P-t)+'.</small>';
  else if(ph==='poll')body='<b>What should we play tonight?</b><small>Vote until '+tf(P+POLL)+' ('+left(P+POLL-t)+' left). You can change your vote. Game night starts at '+tf(P+START)+'.</small>'+bars(true)+'<small class="muted">'+T.total+' vote'+(T.total===1?'':'s')+'</small>';
  else if(ph==='closed')body='<b>'+(T.win.length?'Tonight: '+esc(T.win.join(' or ')):'Nobody voted, so pick anything!')+'</b><small>Game night starts at '+tf(P+START)+' ('+left(P+START-t)+').</small>'+bars(false);
  else body='<b>Game night is on'+(T.win.length?': '+esc(T.win.join(' or ')):'')+'!</b><small>Started at '+tf(P+START)+'. Jump in and say what you’re playing.</small>'+(T.total?bars(false):'');
  return '<div class="gn-card" id="gnCard"><div class="gn-h">'+icon('gamepad',20)+'<span>Friday Game Night</span></div>'+body+
    '<div class="gn-pings"><span class="muted">Ping me:</span>'+sw('pollPing','when the poll opens')+sw('startPing','when game night starts')+'</div></div>'}
GN.card=card;
function redraw(){const el=document.getElementById('gnCard');if(!el)return;try{const h=card();if(el.outerHTML!==h)el.outerHTML=h}catch(e){console.error('[ich] game night',e)}}
A.gnVote=async el=>{const P=current(),o=+el.dataset.o;if(phase(P)!=='poll')return ICH.toast('The poll isn’t open right now.','err');
  if(!ONLINE||!R())return ICH.toast('Voting works on the live site.','err');const me=String(S().meId());
  const prev=(GN.votes[P]||{})[me];GN.votes[P]=Object.assign({},GN.votes[P],{[me]:{w:P,o}});redraw();
  try{await R().update({['gamenight/'+P+'/'+me]:{w:P,o}})}catch(e){GN.votes[P]=Object.assign({},GN.votes[P],{[me]:prev||null});redraw();ICH.toast('Your vote didn’t go through: '+(e&&e.message||e),'err')}};
A.gnPing=async el=>{const k=el.dataset.k,on=el.checked;S().setPref('gn.'+k,on);
  if(on&&typeof Notification!=='undefined'&&Notification.permission==='default'){try{await Notification.requestPermission()}catch(_){}}
  ICH.toast(on?(k==='pollPing'?'You’ll be pinged when the game night poll opens.':'You’ll be pinged when game night starts.'):'Ping turned off.','ok')};
/* pings: checked every 20 s; each one once per game night (remembered on this device) */
function ping(kind,P){const key='gn_pinged_'+kind+'_'+P;try{if(localStorage.getItem(key))return;localStorage.setItem(key,'1')}catch(_){}
  const text=kind==='poll'?'The game night poll is open! Vote on what we play tonight.':'Game night is starting'+(tally(P).win.length?': '+tally(P).win.join(' or '):'')+'!';
  ICH.toast(text,'ok');
  try{if(typeof Notification!=='undefined'&&Notification.permission==='granted'&&document.visibilityState!=='visible')new Notification('ICH Game Night',{body:text,tag:'gn'+kind+P})}catch(_){}
  try{S().setPref('gn.unread',P)}catch(_){}}
function tick(){try{if(!S()||!S().meId||!S().meId())return;const t=now(),P=current(t),ph=phase(P,t);
    if(ph!=='soon')watch(P);
    /* only ping close to the moment (not hours later when you open ICH) */
    if(pref('pollPing',false)&&t>=P&&t<P+20*6e4)ping('poll',P);
    if(pref('startPing',false)&&t>=P+START&&t<P+START+20*6e4)ping('start',P);
    redraw()}catch(e){console.error('[ich] game night',e)}}
setInterval(tick,20000);setTimeout(tick,3000);
})();
