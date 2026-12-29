/* js/features/orbs.js - v1.7 Orbs: the daily spin (10-25 a day), spending Orbs in the shop, 3 days of Nitro for 1000.
 * Online the balance lives in ich2/orbs/<id> {n, spinAt, last} and the Firebase rules enforce every number here
 * (see firebase/build_rules.py ORB_PRICES / BUNDLES / TRIAL_ORBS). Offline (?mode=local) it uses the local wallet. */
(function(){
'use strict';
const ICH=window.ICH,{$,esc,icon}=ICH,S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
const online=()=>ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.ready!==undefined&&ICH.IDB===ICH.Remote.api;
const R=()=>ICH.Remote;
const DAY=86400000,TRIAL_DAYS=3,NITRO_ORBS=1000;
const PRICES={deco:1200,fx:900,np:700,fr:600,ns:450};
const BUNDLES={bundle_midnight:3200,bundle_reverie:2500,bundle_sakura:3400};
const WHEEL=[10,18,12,22,15,25,11,20,13,24,16,19,14,23,17,21];
/* v1.30.0: a new spin every day at midnight Central (UTC-6 all year, as the event's quests and snowballs; the rules use the same moment),
   and a second one each day for Nitro (ich2/spin2/<id>, R.spin2). To drop the second one, make bonus() return false. */
const RESET=6*3600000,day0=t=>t-(((t-RESET)%DAY)+DAY)%DAY;
/* v1.14: Winterfest makes the Daily Spin worth 5x (the rules allow it only between the event's start and end) */
const MULT=()=>{try{const X=ICH.XMAS;if(!X)return 1;const lv=ICH.Xmas&&ICH.Xmas.live,t=Date.now()+(online()?(+R().skew||0):0),s=(lv&&lv.start)||X.EVENT.start,e=(lv&&lv.end)||X.EVENT.end;return t>=s&&t<=e?Math.max(X.EVENT.spinX||1,X.orbBoostAt?X.orbBoostAt(t):1):1}catch(_){return 1}};   /* v1.22.9: x5 all event, Christmas Day too (not on top of each other) */
/* v1.16: spending reads the balance from the database right before writing. Working from the number on screen meant a stale
   (or not yet loaded) wallet could write a LOWER balance than the real one, and the rules allow any decrease when spending. */
async function liveWallet(me){let v;try{v=R().getT?await R().getT('ich2/orbs/'+me,10000):await R().get('ich2/orbs/'+me)}catch(_){throw new Error('Couldn’t check your Orbs balance. Try again.')}
  v=v&&typeof v==='object'?v:{};return {n:Math.max(0,+v.n||0),spinAt:typeof v.spinAt==='number'?v.spinAt:null}}
const O=ICH.Orbs={PRICES,BUNDLES,DAY,NITRO_ORBS,TRIAL_DAYS,WHEEL,spinning:false,mult:MULT,
  priceOf(id){if(BUNDLES[id])return BUNDLES[id];return PRICES[String(id).split('_')[0]]},
  now(){return Date.now()+(online()?(+R().skew||0):0)},
  wallet(){const me=S().meId();return (me&&ICH.IDB.get('wallet',me))||{id:me,orbs:0,spinAt:null}},
  balance(){if(ICH.isSuper&&ICH.isSuper(S().meId()))return Infinity;return Math.max(0,+O.wallet().orbs||0)},
  /* day: today's normal spin is there. bonus: Nitro's second one is (used after the first) */
  day(){const w=O.wallet();return !w.spinAt||w.spinAt<day0(O.now())},
  hasBonus(){const me=S().meId();if(online()&&R().spin2==null)return false;return (ICH.isSuper&&ICH.isSuper(me))||ICH.Entitlements.has(me,'extraSpin')},
  bonus(){if(O.day()||!O.hasBonus())return false;const u=online()?R().spin2:O.wallet().spin2At;return !u||u<day0(O.now())},
  nextSpin(){return O.day()||O.bonus()?0:day0(O.now())+DAY},
  canSpin(){return O.day()||O.bonus()},
  /* the amount is picked here; the rules only accept 10..25, once a day (twice with Nitro) */
  async spin(){if(!O.canSpin())throw new Error('You already spun today.');const two=!O.day();
    const me=S().meId(),w=O.wallet(),lw=two&&online()?await liveWallet(me):null;/* the second spin has to repeat the exact time of the first */
    const amt=(10+Math.floor(Math.random()*16))*MULT(),n=(lw?lw.n:Math.max(0,+w.orbs||0))+amt;
    if(online()){await R().update(two?{['ich2/orbs/'+me]:{n,spinAt:lw.spinAt,last:'spin2'},['ich2/spin2/'+me]:{'.sv':'timestamp'}}:{['ich2/orbs/'+me]:{n,spinAt:{'.sv':'timestamp'},last:'spin'}});if(two)R().spin2=O.now()}
    ICH.IDB.put('wallet',Object.assign({},w,{id:me,orbs:n,last:two?'spin2':'spin'},two?{spin2At:O.now()}:{spinAt:O.now()},{history:[{at:Date.now(),n:amt,why:'Daily spin'}].concat(w.history||[]).slice(0,50)}));
    return amt},
  /* spend: one write that lowers the balance and adds the item(s) */
  async buy(item){const me=S().meId(),price=O.priceOf(item.id),w=O.wallet();
    if(price==null)throw new Error('This item can’t be bought with Orbs.');
    if(S().owns(item.id))throw new Error('You already own this.');
    if(O.balance()<price)throw new Error('Not enough Orbs. You need '+(price-O.balance()).toLocaleString()+' more.');
    if(ICH.isSuper&&ICH.isSuper(me)){const p={};[item.id].concat(item.includes||[]).forEach(x=>p['ich2/inventory/'+me+'/'+x]={at:Date.now(),type:x.split('_')[0],orbs:0});if(online())await R().update(p);return 0}
    const ids=[item.id].concat((item.includes||[]).filter(x=>!S().owns(x)));let n=O.balance()-price;
    if(online()){const cur=await liveWallet(me);if(cur.n<price)throw new Error('Not enough Orbs. You need '+(price-cur.n).toLocaleString()+' more.');n=cur.n-price;
      const o={n,last:item.id};if(typeof cur.spinAt==='number')o.spinAt=cur.spinAt;const p={['ich2/orbs/'+me]:o};
      ids.forEach(x=>p['ich2/inventory/'+me+'/'+x]={at:Date.now(),type:x.split('_')[0],orbs:x===item.id?price:0});
      await R().update(p)}
    else ids.forEach(x=>ICH.IDB.put('inventory',{id:me+':'+x,userId:me,itemId:x,at:Date.now(),type:x.split('_')[0]}));
    ICH.IDB.put('wallet',Object.assign({},w,{id:me,orbs:n,last:item.id,history:[{at:Date.now(),n:-price,why:'Bought '+item.name}].concat(w.history||[]).slice(0,50)}));
    S().track&&S().track('profile');return price},
  hasNitro(){const E=ICH.Entitlements;return E.tier(S().meId())==='nitro'},
  async buyNitro(){const me=S().meId(),w=O.wallet();
    if(O.hasNitro())throw new Error('You already have Nitro.');
    if(O.balance()<NITRO_ORBS)throw new Error('Not enough Orbs. You need '+(NITRO_ORBS-O.balance()).toLocaleString()+' more.');
    let n=O.balance()-NITRO_ORBS;const until=Math.round(O.now()+TRIAL_DAYS*DAY);
    if(online()){const cur=await liveWallet(me);if(cur.n<NITRO_ORBS)throw new Error('Not enough Orbs. You need '+(NITRO_ORBS-cur.n).toLocaleString()+' more.');n=cur.n-NITRO_ORBS;
      const o={n,last:'nitro3'};if(typeof cur.spinAt==='number')o.spinAt=cur.spinAt;await R().update({['ich2/orbs/'+me]:o,['ich2/nitroTrial/'+me]:until})}
    else ICH.IDB.put('entitlements',{id:me,tier:'nitro',legacy:'trial',since:Date.now(),until:Date.now()+TRIAL_DAYS*DAY,source:'orbs'});
    ICH.IDB.put('wallet',Object.assign({},w,{id:me,orbs:n,last:'nitro3',history:[{at:Date.now(),n:-NITRO_ORBS,why:'3 days of Nitro'}].concat(w.history||[]).slice(0,50)}));
    return until},
  /* owner tool */
  async give(uid,amount){amount=Math.round(+amount);if(!amount)throw new Error('Type an amount.');
    if(online()){const cur=await R().get('ich2/orbs/'+uid+'/n').catch(()=>0);const n=Math.max(0,(+cur||0)+amount);await R().update({['ich2/orbs/'+uid+'/n']:n});return n}
    if(uid!==S().meId())throw new Error('Offline you can only give yourself Orbs.');S().addOrbs(amount,'Owner grant');return O.balance()}
};
/* ---------- Store hooks (shop + quest claims use these) ---------- */
S().orbs=()=>O.balance();
const _add=S().addOrbs;S().addOrbs=(n,why)=>{if(online())return;_add.call(S(),n,why)};

/* ---------- the wheel ---------- */
const fmtLeft=ms=>{ms=Math.max(0,ms);const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000);return h?h+'h '+m+'m':m?m+'m '+s+'s':s+'s'};
const COLORS=['#5865f2','#4752c4','#eb459e','#c03b84'];
function wheelSvg(){const N=WHEEL.length,r=150,c=160,seg=360/N,m=MULT();let p='';
  const pt=(a,rr)=>{const t=(a-90)*Math.PI/180;return [c+rr*Math.cos(t),c+rr*Math.sin(t)]};
  WHEEL.forEach((v,i)=>{const a0=i*seg,a1=a0+seg,[x0,y0]=pt(a0,r),[x1,y1]=pt(a1,r),mid=a0+seg/2,[tx,ty]=pt(mid,r-30);
    p+='<path d="M'+c+' '+c+' L'+x0.toFixed(2)+' '+y0.toFixed(2)+' A'+r+' '+r+' 0 0 1 '+x1.toFixed(2)+' '+y1.toFixed(2)+' Z" fill="'+(v===25?'#f0b232':COLORS[i%4])+'" stroke="#1e1f22" stroke-width="2"/>'+
      '<text x="'+tx.toFixed(1)+'" y="'+ty.toFixed(1)+'" transform="rotate('+mid+' '+tx.toFixed(1)+' '+ty.toFixed(1)+')" text-anchor="middle" dominant-baseline="central" class="wh-num'+(v===25?' big':'')+(m>1?' x':'')+'">'+v*m+'</text>'});
  for(let i=0;i<N;i++){const [x,y]=pt(i*seg,r+4);p+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3.2" fill="#fff" opacity=".85"/>'}
  return '<svg viewBox="0 0 320 320" class="wheel-svg" aria-hidden="true"><circle cx="160" cy="160" r="158" fill="#111214"/>'+p+'</svg>'}
let rot=0;
/* the reset, in the viewer's own time */
const resetAt=()=>new Date(day0(Date.now())+DAY).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
function spinCard(){const can=O.canSpin(),left=O.nextSpin()-O.now(),two=O.bonus();
  return '<div class="spin-card"><div class="spin-l"><span class="chip q-chip">'+icon('starf',12)+' DAILY</span><h2>Daily Spin'+(MULT()>1?' <span class="spin-x" data-tip="Winterfest bonus'+(MULT()>((ICH.XMAS&&ICH.XMAS.EVENT.spinX)||1)?' with the Christmas boost':'')+'">×'+MULT()+' Winterfest</span>':'')+'</h2><p>Spin '+(O.hasBonus()?'twice':'once')+' a day for <b>'+(10*MULT())+' to '+(25*MULT())+' Orbs</b>'+(MULT()>1?' (5 times the usual, while Winterfest runs)':'')+'. Orbs buy avatar decorations, nameplates, profile effects and even Nitro.</p>'+
    '<div class="spin-state">'+(can?'<button class="btn primary big" id="spinBtn" data-act="orbSpin">'+icon('sparkle',18)+(two?' Spin again':' Spin the wheel')+'</button>'+(two?'<span class="chip nitro-chip spin-n">'+icon('nitro',10)+' NITRO SPIN</span>':''):'<button class="btn secondary big" disabled>'+icon('clock',16)+' Next spin in <span id="spinLeft" data-at="'+O.nextSpin()+'">'+fmtLeft(left)+'</span></button>')+'</div>'+
    '<div class="spin-odds">'+icon('info',14)+'<span>Every number from '+(10*MULT())+' to '+(25*MULT())+' has the same chance. A new spin every day at '+esc(resetAt())+'.'+(O.hasBonus()||(online()&&R().spin2==null)?'':' <a class="lnk" data-act="go" data-to="nitro">Nitro</a> gets a second one.')+'</span></div></div>'+
    '<div class="spin-r"><div class="wheel-wrap"><div class="wheel-ptr"></div><div class="wheel" id="wheel" style="transform:rotate('+rot+'deg)">'+wheelSvg()+'</div><div class="wheel-hub">'+ui.orb(null,34)+'</div></div></div></div>'}
function spendCard(){const E=ICH.Entitlements,me=S().meId(),r=E.row(me),trial=r&&r.source==='orbs';
  const tile=(ic,t,d,price,act,dis)=>'<div class="q-tile"><div class="q-ic">'+icon(ic,26)+'</div><div class="q-tt"><b>'+t+'</b><small>'+d+'</small></div><button class="btn sm '+(dis?'secondary':'primary')+'" '+act+(dis?' disabled':'')+'>'+ui.orb(price,14)+'</button></div>';
  return '<h2 class="sec-h">Spend your Orbs</h2><div class="q-tiles">'+
    tile('nitro','3 days of Nitro',trial?'Active until '+ICH.dateLong(r.until):O.hasNitro()?'You already have Nitro':'Badge, banner, profile themes, longer messages',NITRO_ORBS,'data-act="orbNitro"',O.hasNitro())+
    tile('smile','Avatar decorations','Animated rings and props for your avatar',PRICES.deco,'data-act="go" data-to="shop/browse/'+encodeURIComponent('Avatar Decorations')+'"')+
    tile('sparkle','Profile effects','Moving backgrounds on your profile',PRICES.fx,'data-act="go" data-to="shop/browse/'+encodeURIComponent('Profile Effects')+'"')+
    tile('layout','Nameplates','Stand out in member and DM lists',PRICES.np,'data-act="go" data-to="shop/browse/Nameplates"')+'</div>'}
ICH.pages.quests={patch:true,
  get watch(){return O.spinning?[]:['wallet','entitlements']},
  title:()=>icon('quest',16)+' Quests',docTitle:()=>'Quests',
  top:()=>'<div class="tb-left">'+icon('quest',22)+'<h1>Quests</h1></div><div class="tb-right"><span class="orb-bal" data-tip="Your Orbs">'+ui.orb(O.balance(),16)+'</span></div>',
  main(){return '<div class="quests2"><div class="q-hero"><div><h1>QUESTS</h1><p>Earn Orbs every day and spend them on cosmetics and Nitro.</p></div><div class="q-bal"><small>Your balance</small><b>'+ui.orb(O.balance(),22)+'</b><button class="btn sm secondary" data-act="go" data-to="shop/orbs">Orbs Shop</button></div></div>'+
    spinCard()+spendCard()+
    '<h2 class="sec-h">More Quests</h2><div class="q-soon">'+icon('quest',22)+'<div><b>Game and activity quests are coming</b><small>For now the Daily Spin is the way to earn Orbs.</small></div></div></div>'}
};
/* countdown tick */
setInterval(()=>{const el=document.getElementById('spinLeft');if(!el)return;const left=+el.dataset.at-O.now();if(left<=0){if(!O.spinning)ICH.render()}else el.textContent=fmtLeft(left)},1000);
A.orbSpin=async el=>{if(O.spinning)return;O.spinning=true;el.disabled=true;let amt;
  try{amt=await O.spin()}catch(e){O.spinning=false;el.disabled=false;return ICH.toast(e.message==='PERMISSION_DENIED'||/denied/i.test(e.message||'')?'You already spun today.':e.message,'err')}
  const i=WHEEL.indexOf(amt/MULT()),seg=360/WHEEL.length,target=360-(i*seg+seg/2),reduce=ICH.appearance&&ICH.appearance().reduceMotion;
  rot=rot-(rot%360)+360*(reduce?1:6)+target;const w=$('#wheel');
  if(w){w.style.transition=reduce?'transform .3s':'transform 4.2s cubic-bezier(.12,.67,.12,1)';w.style.transform='rotate('+rot+'deg)'}
  setTimeout(()=>{O.spinning=false;ICH.render();ICH.fx&&ICH.fx.confetti&&ICH.fx.confetti();
    ICH.modal.open({cls:'sm spin-win',raw:true,html:'<div class="fp-body"><div class="spin-win-orb">'+ui.orb(null,64)+'</div><h2>+'+amt+' Orbs</h2><p>You now have <b>'+O.balance().toLocaleString()+'</b> Orbs. '+(O.canSpin()?'You have one more spin today, with Nitro.':'Your next spin is at '+esc(resetAt())+'.')+'</p></div><div class="modal-foot"><button class="btn ghost" data-close>Nice</button><button class="btn primary" data-close data-act="go" data-to="shop/orbs">Spend Orbs</button></div>'})},reduce?400:4400)};
A.orbNitro=async()=>{if(O.hasNitro())return ICH.toast('You already have Nitro.');
  if(O.balance()<NITRO_ORBS)return ICH.toast('You need '+NITRO_ORBS.toLocaleString()+' Orbs. You have '+O.balance().toLocaleString()+'.','err');
  if(!await ICH.modal.confirm({title:'3 days of Nitro',text:'Spend '+NITRO_ORBS.toLocaleString()+' Orbs on 3 days of Nitro? It ends by itself after 3 days.',ok:'Spend '+NITRO_ORBS.toLocaleString()+' Orbs'}))return;
  try{const u=await O.buyNitro();ICH.toast('Nitro is on until '+ICH.dateLong(u-(online()?(+R().skew||0):0)),'ok');ICH.render()}catch(e){ICH.toast(/denied/i.test(e.message||'')?'Couldn’t buy that right now.':e.message,'err')}};
})();
