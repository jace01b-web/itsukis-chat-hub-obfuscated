/* js/features/quests.js - Quests page + Nitro Home page */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
/* v1.7: the Quests page (Daily Spin) lives in js/features/orbs.js */
/* ---------- Nitro Home (plans + promo; no gifting / no sending Nitro) ---------- */
const EN=()=>ICH.Entitlements;
function planCard(tier){const P=EN().PLANS[tier],me=S().meId(),cur=EN().tier(me),isCur=cur===tier,row=EN().row(me);
  const up=cur==='free'||(cur==='basic'&&tier==='nitro');
  return '<div class="plan-card plan-'+tier+(isCur?' current':'')+'" data-plan="'+tier+'"><div class="pc-top"><span class="pc-logo">'+icon('nitro',22)+'<b>'+esc(P.name.toUpperCase())+'</b></span>'+(isCur?'<span class="chip cur">CURRENT PLAN</span>':'')+'</div>'+
    '<div class="pc-price"><b>$'+P.price+'</b><span>'+(ICH.MODE==='online'?'one-time':'/ month')+'</span></div><p class="pc-tag">'+esc(P.tagline)+'</p><ul class="pc-perks">'+EN().perksOf(tier).map(k=>'<li>'+icon(k.icon,16)+'<span>'+esc(k.label)+(k.live?'':' <em>(soon)</em>')+'</span></li>').join('')+'</ul>'+
    '<div class="pc-legacy">Legacy plan: <code>'+P.legacy.toUpperCase()+'</code></div>'+
    (isCur&&ICH.MODE==='online'?'<button class="btn secondary w100" disabled>You own this</button>':isCur?'<button class="btn secondary w100" data-act="planCancel" data-plan="'+tier+'">Cancel'+(row&&row.source==='preview-toggle'?' preview plan':'')+'</button>':up?'<button class="btn w100 pc-buy" data-act="planBuy" data-plan="'+tier+'">'+(ICH.MODE==='online'?'Buy':cur==='free'?'Subscribe':'Upgrade')+'</button>':'<button class="btn secondary w100" data-act="planBuy" data-plan="'+tier+'">Switch plan</button>')+'</div>'}
ICH.planCards=()=>'<div class="plan-grid">'+planCard('basic')+planCard('nitro')+'</div>';
ICH.pages.nitro={patch:true,watch:['users','entitlements','wallet'],title:()=>icon('nitro',16)+' Nitro',docTitle:()=>'Nitro',
  top:()=>'<div class="tb-left nitro-logo">'+icon('nitro',22)+'<b>NITRO</b></div><div class="tb-right"><button class="ibtn heart" aria-label="Wishlist" data-act="go" data-to="shop/favs">'+icon('heart',18)+'</button></div>',
  main(){const me=S().me(),h=new Date().getHours(),g=h<5?'GOOD NIGHT':h<12?'GOOD MORNING':h<18?'GOOD AFTERNOON':'GOOD EVENING',plan=EN().plan(me.id);
    return '<div class="nitro"><div class="n-hero"><div class="n-l"><h1>'+g+',</h1><div class="n-who">'+ui.avatar(me,64)+ui.name(me)+'</div>'+
      '<div class="n-share plan-state">'+(plan?'<div class="gem">'+icon('nitro',30)+'</div><div><b>You’re on '+esc(plan.name)+'</b><p>'+plan.perks.length+' perks active. Manage it in <a class="lnk" data-act="go" data-to="settings/subscriptions">Settings → Subscriptions</a>.</p></div>':'<div class="gem">'+icon('sparkle',30)+'</div><div><b>Unlock more with Nitro</b><p>Bigger uploads, longer messages, profile themes and banners. Compare the two plans below.</p></div><a class="btn primary" href="#plans" data-act="scrollPlans">See Plans</a>')+'</div></div>'+
      '<div class="n-mascot" style="'+ui.coverStyle({a:'#1e1b4b',b:'#7c3aed',seed:'mascot',glyph:'star',w:420,h:420,n:10,gs:3.5,gx:60,gy:40})+'"></div></div>'+
      (ICH.Orbs?'<div class="orb-nitro big"><div class="on-ic">'+icon('nitro',34)+'</div><div><b>Try Nitro with Orbs</b><small>'+(ICH.Orbs.hasNitro()?(EN().row(me.id)&&EN().row(me.id).source==='orbs'?'Your Orbs Nitro is on until '+ICH.dateLong(EN().row(me.id).until)+'.':'You already have Nitro.'):'3 days of Nitro for '+ICH.Orbs.NITRO_ORBS.toLocaleString()+' Orbs. You have '+ICH.Orbs.balance().toLocaleString()+'. Earn more with the Daily Spin in Quests.')+'</small></div><button class="btn primary" data-act="orbNitro"'+(ICH.Orbs.hasNitro()?' disabled':'')+'>'+ui.orb(ICH.Orbs.NITRO_ORBS,14)+'</button></div>':'')+'<h2 class="n-h" id="plans">CHOOSE YOUR PLAN</h2><p class="muted">'+(ICH.MODE==='online'?'One-time payments, no subscription. Hit Buy to DM Suki.':'Prices are per month. Payments aren’t connected in the preview, so nothing can be bought here yet.')+'</p>'+ICH.planCards()+
      '<h2 class="n-h">EXPLORE WHAT’S NEW</h2><div class="n-cards two">'+[['Profile effects','Make your profile move.','fx'],['Nameplates','Stand out in every list.','np']].map(([t,d,k])=>'<button class="n-card wide" data-act="go" data-to="shop/browse/'+encodeURIComponent(k==='fx'?'Profile Effects':'Nameplates')+'"><div class="nc-art" style="'+ui.coverStyle({a:'#1e1b4b',b:'#9333ea',seed:t,w:600,h:240,n:10})+'"></div><b>'+t+'</b><small>'+d+'</small></button>').join('')+'</div></div>'}};
A.scrollPlans=(el,e)=>{e&&e.preventDefault();const t=document.getElementById('plans');t&&t.scrollIntoView({behavior:'smooth'})};
A.planBuy=el=>{const P=EN().PLANS[el.dataset.plan];ICH.noPayments(P.name+' ($'+P.price+(ICH.MODE==='online'?', one-time':'/month')+')')};
A.planCancel=async el=>{const me=S().meId(),row=EN().row(me);if(!row)return;
  if(row.source!=='preview-toggle'){ICH.noPayments('Changing a '+EN().PLANS[row.tier].name+' subscription');return}
  if(await ICH.modal.confirm({title:'Cancel preview plan?',text:'This only removes the preview-only plan you activated for testing. No payment was ever involved.',ok:'Cancel Plan',danger:true,cancel:'Keep it'})){S().setPreviewPlan(null);ICH.toast('Preview plan removed')}};
})();
