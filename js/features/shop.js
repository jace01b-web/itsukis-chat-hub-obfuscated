/* js/features/shop.js - Shop (Featured / Browse / Orbs Shop / Game Shops / Sale), product preview + purchase (mock wallet) */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions,C=ICH.Catalog;
const Shop=ICH.Shop={};
const PRICES={deco:[499,'Avatar Decoration','Avatar Decorations'],fr:[399,'Profile Frame','Profile Frames'],fx:[699,'Profile Effect','Profile Effects'],np:[399,'Nameplate','Nameplates'],ns:[299,'Display Name Style','Display Name Styles']};
const COLL={deco:{'neon-ring':'Midnight Market',sakura:'Pale Reverie',flame:'Midnight Market',halo:'Pale Reverie',glitch:'Midnight Market',starfall:'Pale Reverie',ears:'Midnight Market',butterfly:'Midnight Market',crown:'Midnight Market',skulls:'Midnight Market',foxhood:'Pale Reverie',hearts:'Pale Reverie'},fr:{gold:'Pale Reverie',neon:'Midnight Market',thorn:'Midnight Market',ember:'Midnight Market',sakura:'Sakura Blossom',violet:'Midnight Market'},fx:{moon:'Pale Reverie',sparkle:'Pale Reverie',petals:'Pale Reverie',fireflies:'Pale Reverie',embers:'Midnight Market',rain:'Midnight Market',shooting:'Midnight Market',bubbles:'Midnight Market'},np:{aurora:'Pale Reverie',ember:'Midnight Market',sakura:'Pale Reverie',void:'Midnight Market',circuit:'Midnight Market',galaxy:'Midnight Market',gold:'Pale Reverie'},ns:{neon:'Midnight Market',ice:'Pale Reverie',gold:'Pale Reverie',glitch:'Midnight Market',sakura:'Sakura Blossom'}};
const LISTS={deco:C.DECOS,fr:C.FRAMES,fx:C.EFFECTS,np:C.NAMEPLATES,ns:C.NAMESTYLES};
const ITEMS=[];
/* Orb prices (the Firebase rules enforce the same numbers: firebase/build_rules.py ORB_PRICES) */
const ORB={deco:1200,fx:900,np:700,fr:600,ns:450};
Object.entries(LISTS).forEach(([t,list])=>list.forEach((it,i)=>{
  if(ICH.Profile.FREE[t].includes(it.id))return;
  if(it.event)return;   /* v1.12: event cosmetics (Winterfest) are exclusive, never sold */
  const [usd,label,cat]=PRICES[t],coll=(COLL[t]||{})[it.id]||'Midnight Market',sale=coll==='Midnight Market';
  ITEMS.push({id:t+'_'+it.id,key:it.id,type:t,name:it.name,desc:it.desc||label+' for your profile.',label,cat,collection:coll,usd:usd/100,sale,orbPrice:ORB[t],art:{a:coll==='Pale Reverie'?'#312e81':'#3b0a14',b:coll==='Pale Reverie'?'#c4b5fd':'#f43f5e',seed:t+it.id}});
}));
ITEMS.push({id:'bundle_midnight',type:'bundle',name:'4pc Midnight Bundle',desc:'Signal Loss, Midnight Cat, Neon Rain and the Ember nameplate.',label:'Bundle',cat:'Bundles',collection:'Midnight Market',usd:16.99,sale:true,orbPrice:3200,includes:['deco_glitch','deco_ears','fx_rain','np_ember'],art:{a:'#111827',b:'#f43f5e',seed:'bundle1'}});
/* v1.21: the Sakura Blossom bundle: a regular, permanent shop item (not Winterfest, not a timed sale). The rules know its price and five items. */
ITEMS.push({id:'bundle_sakura',type:'bundle',name:'5pc Sakura Blossom Bundle',desc:'Sakura Drift, Sakura Fall, the Sakura nameplate, the Cherry Blossom frame and the Sakura Script name style.',label:'Bundle',cat:'Bundles',collection:'Sakura Blossom',usd:14.99,sale:false,permanent:true,orbPrice:3400,includes:['deco_sakura','fx_petals','np_sakura','fr_sakura','ns_sakura'],art:{a:'#4a1631',b:'#ffb7d5',seed:'bundle3'}});
ITEMS.push({id:'bundle_reverie',type:'bundle',name:'3pc Pale Reverie Bundle',desc:'Sakura Drift, Seraph and the Aurora nameplate.',label:'Bundle',cat:'Bundles',collection:'Pale Reverie',usd:12.99,sale:false,orbPrice:2500,includes:['deco_sakura','deco_halo','np_aurora'],art:{a:'#312e81',b:'#f0abfc',seed:'bundle2'}});
/* v1.11: cosmetics are bought with Orbs only (2,000 Orbs = $10, bought from Suki) */
const price=i=>i.orbPrice||0;
const ORB_PACK={orbs:2000,usd:10};Shop.ORB_PACK=ORB_PACK;
Shop.items=ITEMS;
const find=id=>ITEMS.find(i=>i.id===id);
const have=i=>i.type==='bundle'?i.includes.every(x=>S().owns(x)):S().owns(i.id);
/* v1.3: quiet neutral tiles (like Discord's shop), the item itself is the artwork */
function artFor(i){const pr=i.collection==='Pale Reverie';return 'background:radial-gradient(120% 90% at 50% 30%,'+(pr?'#3a3647':'#3a3335')+' 0,'+(pr?'#24222d':'#231f21')+' 70%)'}
const PH_IMG='data:image/svg+xml,'+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><circle cx='40' cy='40' r='40' fill='#4e4a50'/><ellipse cx='31' cy='38' rx='4' ry='5.5' fill='#6f6a72'/><ellipse cx='49' cy='38' rx='4' ry='5.5' fill='#6f6a72'/><path d='M30 50q10 7 20 0' fill='none' stroke='#6f6a72' stroke-width='4' stroke-linecap='round'/></svg>");
const PH={id:'ph_shop',display:'',username:'',avatarImg:PH_IMG,status:'offline'};
function prevFor(i,big){
  const me=S().me(),sz=big?150:96;
  if(i.type==='deco')return ui.avatar(Object.assign({},PH,{deco:i.key}),sz,{cls:'deco-live'});
  if(i.type==='np')return ui.npSample(me,i.key,true);
  if(i.type==='ns')return '<span class="nm ns-'+i.key+' big">'+esc(me.display)+'</span>';
  if(i.type==='fr')return '<div class="fr-sample lg frame-'+i.key+'"></div>';
  if(i.type==='fx')return '<div class="fx-sample lg">'+ui.fxLayer(i.key)+'</div>';
  return '<div class="bundle-prev">'+i.includes.slice(0,3).map(x=>{const f=find(x);return '<div class="bp">'+prevFor(f,false)+'</div>'}).join('')+'</div>';
}
/* v1.30.0: pick several items and buy them in one go. Every item is still its own purchase in the database (its rules check one price at a
   time), one after the other, so stopping halfway never takes Orbs for something you didn't get. */
const PICK={on:false,ids:new Set(),busy:0};let ORB_ONLY=false;
const canPick=i=>!have(i);
/* what the picked items come to: bundles first, and nothing twice (an item that's in a picked bundle is free with it) */
function pickPlan(){const l=[...PICK.ids].map(find).filter(i=>i&&!have(i)),b=l.filter(i=>i.type==='bundle'),inB=new Set([].concat(...b.map(i=>i.includes)));
  const buy=b.concat(l.filter(i=>i.type!=='bundle'&&!inB.has(i.id)));return {buy,skipped:l.length-buy.length,total:buy.reduce((n,i)=>n+i.orbPrice,0)}}
const pickMark=i=>PICK.on&&canPick(i)?'<span class="pk-box'+(PICK.ids.has(i.id)?' on':'')+'">'+(PICK.ids.has(i.id)?icon('check',14):'')+'</span>':'';
const pickCls=i=>PICK.on?(canPick(i)?' pk'+(PICK.ids.has(i.id)?' pk-on':''):' pk-no'):'';
const pickAttr=i=>PICK.on&&canPick(i)?' aria-pressed="'+PICK.ids.has(i.id)+'"':'';
function pickBar(){if(!PICK.on)return '';const p=pickPlan(),bal=S().orbs(),short=p.total-bal,n=p.buy.length;
  return '<div class="pk-bar" role="region" aria-label="Selected items"><div class="pk-t"><b>'+(PICK.busy?'Buying '+PICK.busy+' of '+PICK.n+'…':n?n+' item'+(n===1?'':'s')+' selected':'Pick what you want to buy')+'</b><small>'+(n&&short>0?'You need '+short.toLocaleString()+' more Orbs.':p.skipped?p.skipped+' come'+(p.skipped===1?'s':'')+' free with a bundle you picked.':n&&isFinite(bal)?(bal-p.total).toLocaleString()+' Orbs left after this.':'Tap items to add or remove them.')+'</small></div>'+
    '<button class="btn ghost" data-act="pickStop"'+(PICK.busy?' disabled':'')+'>Cancel</button>'+(n&&short>0?'<button class="btn primary" data-act="buyOrbs">Get Orbs</button>':'<button class="btn primary" data-act="pickBuy"'+(!n||PICK.busy?' disabled':'')+'>Buy'+(n?' for '+ui.orb(p.total,14):'')+'</button>')+'</div>'}
const pickBtn=()=>PICK.on?'':'<button class="btn secondary sm" data-act="pickStart">'+icon('check',14)+' Select Multiple</button>';
A.pickStart=()=>{PICK.on=true;PICK.ids.clear();ICH.render()};A.pickStop=()=>{if(PICK.busy)return;PICK.on=false;PICK.ids.clear();ICH.render()};
A.orbOnly=()=>{ORB_ONLY=!ORB_ONLY;ICH.render()};
A.pickBuy=async()=>{if(PICK.busy)return;const p=pickPlan();if(!p.buy.length)return;
  if(p.total>S().orbs())return ICH.toast('You need '+(p.total-S().orbs()).toLocaleString()+' more Orbs.','err');
  if(!await ICH.modal.confirm({title:'Buy '+p.buy.length+' item'+(p.buy.length===1?'':'s')+'?',text:p.buy.map(i=>i.name).join(', ')+'. '+p.total.toLocaleString()+' Orbs in total.',ok:'Buy for '+p.total.toLocaleString()+' Orbs'}))return;
  if(PICK.busy||!PICK.on)return;const got=new Set(),done=[];let err='';PICK.n=p.buy.length;
  for(const i of p.buy){PICK.busy=done.length+1;ICH.render();
    const r=await buy(i.includes?Object.assign({},i,{includes:i.includes.filter(x=>!got.has(x))}):i);if(!r.ok){err=i.name+': '+r.error;break}
    done.push(i);got.add(i.id);(i.includes||[]).forEach(x=>got.add(x));PICK.ids.delete(i.id)}
  PICK.busy=0;if(!err){PICK.on=false;PICK.ids.clear()}ICH.render();
  ICH.toast(err?(done.length?'Bought '+done.length+' of '+p.buy.length+'. ':'')+err:'Bought '+done.length+' item'+(done.length===1?'':'s')+'. Put them on in Edit Profile.',err?'err':'ok')};
function card(i,o){o=o||{};
  return '<div class="pcard2'+pickCls(i)+'"'+pickAttr(i)+' data-act="product" data-id="'+i.id+'" data-ctx="product:'+i.id+'" role="button" tabindex="0"><div class="pc2-art" style="'+artFor(i)+'">'+'<button class="fav'+(S().isFav(i.id)?' on':'')+'" data-act="fav" data-id="'+i.id+'" aria-label="Favorite" aria-pressed="'+S().isFav(i.id)+'">'+icon('heart',16)+'</button><div class="pc2-prev">'+prevFor(i)+'</div>'+pickMark(i)+(have(i)?'<span class="owned">'+icon('check',12)+' Owned</span>':'')+'</div><div class="pc2-b"><b>'+esc(i.name)+'</b><div class="pr"><span>'+ui.orb(i.orbPrice,14)+'</span></div>'+(have(i)||PICK.on?'':'<button class="btn primary pc2-buy" data-act="cardBuy" data-id="'+i.id+'">Buy for '+i.orbPrice.toLocaleString()+' Orbs</button>')+'</div></div>';
}
let tick=null;
function saleLeft(){const end=ICH.IDB.meta.get('saleEnd',Date.now()+4*864e5);return Math.max(0,end-Date.now())}
function clock(){const ms=saleLeft(),d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.floor(ms%36e5/6e4),s=Math.floor(ms%6e4/1e3);return [d,h,m,s].map(n=>String(n).padStart(2,'0')).join('').split('').map((c,i)=>(i&&i%2===0?'<i>:</i>':'')+'<span>'+c+'</span>').join('')}
const TABS=[['featured','Featured'],['roles','Roles'],['server','Boosts'],['browse','Browse'],['orbs','Orbs'],['games','Games'],['sale','Midnight']];
ICH.pages.shop={patch:true,
  watch:['inventory','favorites','wallet','users'],title:()=>icon('shop',16)+' Shop',docTitle:()=>'Shop',
  top(R){const t=R.a||'featured';return '<div class="tb-left shop-tb">'+icon('shop',22)+'<span class="dotsep"></span><nav class="tabs">'+TABS.map(([k,l])=>'<button class="tab'+(t===k?' active':'')+'" data-act="go" data-to="shop/'+k+'">'+l+(k==='browse'||k==='games'?icon('down',12):'')+'</button>').join('')+'</nav></div><div class="tb-right"><div class="tsearch"><input id="shopQ" placeholder="Search the Shop" aria-label="Search the Shop">'+icon('search',16)+'</div><button class="ibtn" data-act="go" data-to="shop/favs" data-tip="Favorites" aria-label="Favorites">'+icon('heart',20)+'</button><button class="orbchip" data-act="go" data-to="shop/orbs">'+ui.orb(S().orbs(),18)+'</button></div>'},
  main(R){S().track('shopVisit');const t=R.a||'featured';clearInterval(tick);if(t!=='browse'&&t!=='orbs'&&!PICK.busy)PICK.on=false;
    if(t==='roles'&&ICH.Paid)return ICH.Paid.rolesPage();if(t==='server'&&ICH.Paid)return ICH.Paid.serverPage();
    if(t==='browse')return browse(R.b);
    if(t==='orbs')return orbsPage();
    if(t==='favs'){const f=S().favs().map(find).filter(Boolean);return '<div class="shop-wrap"><h2 class="sec-h">Favorites</h2>'+(f.length?'<div class="pgrid">'+f.map(card).join('')+'</div>':ui.empty('heart','No favorites yet','Tap the heart on a product to save it here.'))+'</div>'}
    if(t==='games')return '<div class="shop-wrap"><h2 class="sec-h">Game Shops</h2><div class="gshops">'+[['Riftrunner','Midnight Market'],['Starfall Outpost','Pale Reverie']].map(([g,c],n)=>'<button class="gshop" data-act="go" data-to="shop/sale" style="'+ui.coverStyle({a:n?'#0c4a6e':'#4c1d95',b:n?'#38bdf8':'#f472b6',seed:g,w:500,h:200,n:10,glyph:n?'moon':'bolt',gs:2})+'"><b>'+g+'</b><small>Cosmetic drop: '+c+'</small></button>').join('')+'</div><p class="muted">Game shops are placeholders for partner storefronts; purchases are simulated.</p></div>';
    if(t==='sale')return '<div class="shop-wrap"><div class="saleban"><div><h2>Midnight Market</h2><p>The darker side of the shop. Everything here is bought with Orbs.</p></div><button class="btn primary" data-act="buyOrbs">Get Orbs</button></div><div class="pgrid">'+ITEMS.filter(i=>i.sale).map(card).join('')+'</div></div>';
    return featured();
  },
  mount(R,p){const t=R.a||'featured';
    clearInterval(tick);if(t==='featured'||t==='sale'){tick=setInterval(()=>{const c=$('[data-clock]');if(c)c.innerHTML=clock();else clearInterval(tick)},1000)}
    const q=$('#shopQ');if(q)q.oninput=()=>{const v=q.value.toLowerCase();if(ICH.route.a!=='browse'&&v){ICH.go('shop/browse');setTimeout(()=>{const n=$('#shopQ');n.value=v;n.focus();n.oninput()},60);return}
      $$('#pgrid .pcard2').forEach(c=>{const i=find(c.dataset.id);c.hidden=!(i.name+' '+i.collection+' '+i.cat).toLowerCase().includes(v)})}}
};
const BF={types:new Set(),only:new Set(),sort:'popular',cat:null};
const TYPES=[['deco','Avatar Decorations'],['np','Nameplates'],['fx','Profile Effects'],['fr','Profile Frames'],['ns','Display Name Styles'],['bundle','Bundles']];
function browse(cat){
  if(cat!==BF.cat){BF.cat=cat;BF.types=new Set();const m=TYPES.find(x=>x[1]===cat);if(m)BF.types.add(m[0])}
  let list=ITEMS.filter(i=>(!BF.types.size||BF.types.has(i.type))&&(!BF.only.has('orbs')||i.orbPrice)&&(!BF.only.has('sale')||i.sale)&&(!BF.only.has('owned')||have(i))&&(!BF.only.has('unowned')||!have(i)));
  const sorts={popular:(a,b)=>0,low:(a,b)=>price(a)-price(b),high:(a,b)=>price(b)-price(a),name:(a,b)=>a.name.localeCompare(b.name)};list=list.slice().sort(sorts[BF.sort]);
  const cb=(grp,k,l)=>'<label class="fchk"><input type="checkbox" data-act="bfToggle" data-g="'+grp+'" data-k="'+k+'"'+(BF[grp].has(k)?' checked':'')+'><span>'+l+'</span></label>';
  return '<div class="shop-browse"><div class="sb-main"><div class="sb-bar"><span class="muted">'+list.length+' item'+(list.length===1?'':'s')+'</span>'+pickBtn()+'<label class="sortby">Sort by <select id="bfSort" class="input sm">'+[['popular','Popular'],['low','Price: Low to High'],['high','Price: High to Low'],['name','Name']].map(([k,l])=>'<option value="'+k+'"'+(BF.sort===k?' selected':'')+'>'+l+'</option>').join('')+'</select></label></div>'+
    (list.length?'<div class="pgrid" id="pgrid">'+list.map(card).join('')+'</div>':ui.empty('shop','Nothing matches','Try removing a filter.'))+pickBar()+'</div>'+
    '<aside class="sb-filters"><h4>Item Type</h4>'+TYPES.map(([k,l])=>cb('types',k,l)).join('')+'<h4>Show Only</h4>'+cb('only','unowned','Not owned yet')+cb('only','owned','Owned')+(BF.types.size||BF.only.size?'<button class="linkbtn" data-act="bfClear">Clear filters</button>':'')+'</aside></div>';
}
A.bfToggle=el=>{const g=BF[el.dataset.g],k=el.dataset.k;if(g.has(k))g.delete(k);else{g.add(k);if(k==='owned')g.delete('unowned');if(k==='unowned')g.delete('owned')}ICH.render()};
A.bfClear=()=>{BF.types.clear();BF.only.clear();ICH.render()};
document.addEventListener('change',e=>{if(e.target.id==='bfSort'){BF.sort=e.target.value;ICH.render()}});
function featured(){
  const sale=ITEMS.filter(i=>i.sale&&i.type!=='bundle'),rev=ITEMS.filter(i=>i.collection==='Pale Reverie'&&i.type!=='bundle');
  return '<div class="shop-feat"><div class="hero-shop" style="'+ui.coverStyle({a:'#0a0a0f',b:'#52525b',seed:'dmf',w:1400,h:600,n:26,glyph:'skull',gs:5,gx:560,gy:50})+'"><div class="hs-title">DARK MODE<br>FRIDAY</div><div class="hs-card"><div class="hs-orbs">'+ui.orb(S().orbs(),20)+'</div><p>Every cosmetic is bought with Orbs. '+ORB_PACK.orbs.toLocaleString()+' Orbs are $'+ORB_PACK.usd+'.</p><button class="btn dark w100" data-act="buyOrbs">Get Orbs</button></div></div>'+
  '<div class="rowscroll"><div class="prow-cards">'+ITEMS.filter(i=>i.sale).slice(0,6).map(card).join('')+'</div><button class="rs-next" data-act="rsNext" aria-label="Next">'+icon('right',18)+'</button></div>'+
  '<div class="banners"><div class="ban" style="'+ui.coverStyle({a:'#0f172a',b:'#0ea5e9',seed:'ban1',w:700,h:280,n:10,glyph:'bot',gs:2.4,title:'STARFALL OUTPOST',fs:44,tx:28,ty:150})+'"><button class="btn light" data-act="go" data-to="shop/games">Take me there</button></div><div class="ban" style="'+ui.coverStyle({a:'#7f1d1d',b:'#f59e0b',seed:'ban2',w:700,h:280,n:10,glyph:'bolt',gs:2.4,title:'RIFTRUNNER',fs:50,tx:28,ty:150})+'"><button class="btn light" data-act="go" data-to="shop/games">Take me there</button></div></div>'+
  /* v1.21: the Sakura Blossom collection */
  '<div class="coll-h sakura-h"><h2>🌸 Sakura Blossom</h2><button class="btn secondary" data-act="product" data-id="bundle_sakura">See the Bundle</button></div><div class="prow-cards">'+['bundle_sakura','fr_sakura','ns_sakura','deco_sakura','fx_petals','np_sakura'].map(find).filter(Boolean).map(card).join('')+'</div>'+
  '<div class="coll-h"><h2>Pale Reverie</h2><button class="btn secondary" data-act="go" data-to="shop/browse">Shop All Pale Reverie</button></div><div class="prow-cards">'+rev.slice(0,5).map(card).join('')+'</div><div class="coll-h"><h2>Bundles</h2></div><div class="prow-cards">'+ITEMS.filter(i=>i.type==='bundle').map(card).join('')+'</div></div>';
}
function orbsPage(){
  const all=ITEMS.filter(i=>i.orbPrice),rewards=all.filter(i=>!ORB_ONLY||!have(i)).sort((a,b)=>a.orbPrice-b.orbPrice);
  return '<div class="shop-wrap"><div class="orbhero"><div>'+ui.orb(null,56)+'</div><div><small>Your balance</small><h1>'+S().orbs().toLocaleString()+' Orbs</h1><p>Spin the Daily Spin in Quests for 10 to 25 Orbs a spin, then spend them below.</p></div><button class="btn primary" data-act="go" data-to="quests">Daily Spin</button></div><div class="orb-nitro orb-buy"><div class="on-ic">'+ui.orb(null,30)+'</div><div><b>'+ORB_PACK.orbs.toLocaleString()+' Orbs for $'+ORB_PACK.usd+'</b><small>One-time payment. DM Suki, and the Orbs are added to your account once it’s paid.</small></div><button class="btn primary" data-act="buyOrbs">Buy Orbs</button></div><div class="orb-nitro"><div class="on-ic">'+icon('nitro',30)+'</div><div><b>3 days of Nitro</b><small>Nitro badge, banner, profile themes and longer messages. Ends by itself.</small></div><button class="btn primary" data-act="orbNitro">'+ui.orb(1000,14)+'</button></div><div class="orb-bar"><h2 class="sec-h">Redeem with Orbs</h2><span class="muted">'+all.filter(have).length+' of '+all.length+' owned</span><button class="fchip'+(ORB_ONLY?' on':'')+'" data-act="orbOnly" aria-pressed="'+ORB_ONLY+'">'+(ORB_ONLY?icon('check',14):'')+'Show only unowned</button>'+pickBtn()+'</div>'+(rewards.length?'':ui.empty('check','You own everything here','Nice collection.'))+'<div class="pgrid">'+rewards.map(i=>'<div class="pcard2 orbcard'+pickCls(i)+'"'+pickAttr(i)+' data-act="product" data-id="'+i.id+'"><div class="pc2-art" style="'+artFor(i)+'"><div class="pc2-prev">'+prevFor(i)+'</div>'+pickMark(i)+(have(i)?'<span class="owned">'+icon('check',12)+' Owned</span>':'')+'</div><div class="pc2-b"><b>'+esc(i.name)+'</b><div class="pr"><span>'+ui.orb(i.orbPrice,14)+'</span></div></div></div>').join('')+'</div>'+pickBar()+'</div>';
}
/* live preview: the viewer's own popout + a chat line wearing the item (Discord's product modal layout) */
function livePreview(i){const me=S().me();const keys=i.type==='bundle'?i.includes.map(find):[i];const u=Object.assign({},me);
  keys.forEach(x=>{if(FIELD[x.type])u[FIELD[x.type]]=x.key});
  return '<div class="lp"><div class="lp-card">'+ICH.Profile.card(u,{noActions:true,noBubble:true,noActivity:true})+'</div><div class="lp-msg">'+ui.avatar(u,40)+'<div><div class="lp-h">'+ui.name(u)+'<time>'+ICH.time(Date.now())+'</time></div><p>Look at my new '+esc(i.type==='bundle'?'bundle':i.label.toLowerCase())+'</p></div></div>'+
    (keys.some(x=>x.type==='np')?'<div class="lp-np">'+ui.npSample(u,u.nameplate,true)+'</div>':'')+'</div>'}
const TICON={np:'layout',fx:'sparkle',fr:'image',ns:'text'};
function thumbFor(x){return x.type==='deco'?ui.avatar(Object.assign({},S().me(),{deco:x.key}),34):icon(TICON[x.type]||'star',22)}
function product(id){
  const i=find(id);if(!i)return;
  const left=()=>{const owned=have(i);const hero=i.type==='bundle'?find(i.includes[0]):i;return '<div class="pm-prev" style="'+artFor(i)+'">'+prevFor(hero,true)+'</div><h2>'+esc(i.name)+'</h2>'+(i.type==='bundle'?'<p class="pm-sub">Bundle includes '+i.includes.length+' items</p><div class="pm-inc">'+i.includes.map(x=>'<span class="pm-thumb" data-tip="'+esc(find(x).name+' - '+find(x).label)+'">'+thumbFor(find(x))+'</span>').join('')+'</div>':'<p class="pm-sub">'+esc(i.desc)+'</p>')+
    '<div class="pm-price"><b>'+ui.orb(i.orbPrice,16)+' Orbs</b></div>'+
    (owned?'<div class="pm-btns">'+(i.type==='bundle'?'':'<button class="btn primary big" data-equip>Equip</button>')+'<span class="chip ok">'+icon('check',12)+' Owned</span></div>':
      (S().orbs()>=i.orbPrice?'<div class="pm-btns"><button class="btn primary big" data-orb>Buy for '+ui.orb(i.orbPrice,14)+' Orbs</button></div>':
       '<div class="pm-btns"><button class="btn secondary big" disabled>'+ui.orb(i.orbPrice,14)+' Orbs</button></div><p class="pm-need">You have '+S().orbs().toLocaleString()+' Orbs. You need '+(i.orbPrice-S().orbs()).toLocaleString()+' more.</p><button class="btn primary w100" data-getorbs>Get Orbs</button>'))};
  ICH.modal.open({raw:true,cls:'product pm',html:'<div class="pm-left" id="pmLeft">'+left()+'</div><div class="pm-right"><div class="pm-top"><span class="chip">'+esc(i.collection)+'</span><span class="pm-tools"><button class="ibtn'+(S().isFav(i.id)?' on':'')+'" data-pmfav aria-label="Favorite">'+icon('heart',18)+'</button><button class="ibtn" data-close aria-label="Close">'+icon('x',18)+'</button></span></div>'+livePreview(i)+'</div>',mount:(el,close)=>{
    const bind=()=>{const L=$('#pmLeft',el);
      const o=$('[data-orb]',L);o&&(o.onclick=async()=>{if(!await ICH.modal.confirm({title:'Buy '+i.name+'?',text:'Spend '+i.orbPrice.toLocaleString()+' of your '+S().orbs().toLocaleString()+' Orbs on this.',ok:'Buy for '+i.orbPrice.toLocaleString()+' Orbs'}))return;o.disabled=true;const r=await buy(i);if(!r.ok){o.disabled=false;return r.silent?null:ICH.toast(r.error,'err')}ICH.toast('Purchased '+i.name,'ok');L.innerHTML=left();bind()});
      const g=$('[data-getorbs]',L);g&&(g.onclick=()=>{close();Shop.buyOrbs()});
      const e=$('[data-equip]',L);e&&(e.onclick=()=>{equip(i);ICH.toast('Equipped '+i.name,'ok')})};bind();
    const f=$('[data-pmfav]',el);f.onclick=()=>{S().toggleFav(i.id);f.classList.toggle('on',S().isFav(i.id))}}});
}
async function buy(i){if(have(i))return{ok:false,error:'You already own this.'};
  try{await ICH.Orbs.buy(i);return{ok:true}}catch(e){return{ok:false,error:/denied/i.test(e&&e.message||'')?'The server refused that purchase. Refresh and try again.':(e&&e.message)||'Couldn’t buy that.'}}}
function grant(i){if(i.type==='bundle'){i.includes.forEach(x=>S().owns(x)||S().grantDemoItem({id:x,type:x.split('_')[0]}));return S().grantDemoItem(i)}return S().grantDemoItem(i)}
const FIELD={deco:'deco',fr:'frame',fx:'effect',np:'nameplate',ns:'nameStyle'};
function equip(i){if(FIELD[i.type]){S().updateMe({[FIELD[i.type]]:i.key});S().track('profile')}}
A.cardBuy=(el,e)=>{e.stopPropagation();product(el.dataset.id)};
/* buying Orbs: 2,000 for $10, paid to Suki in DMs, then added from Owner Tools */
Shop.buyOrbs=function(){const s=S().seller&&S().seller(),name=s?S().displayName(s.id):'Suki';
  ICH.modal.open({cls:'sm pay-modal',raw:true,html:'<div class="fp-body"><div class="fp-ic orbs-ic">'+ui.orb(null,52)+'</div><h2>Get Orbs</h2><div class="orb-pack"><b>'+ui.orb(ORB_PACK.orbs,18)+'</b><span>for <b>$'+ORB_PACK.usd+'</b></span></div><p>Orbs are how you buy cosmetics. To buy them, DM <b>'+esc(name)+'</b>: it’s a one-time payment, and the Orbs are added to your account once it’s paid. You also get 10–25 free Orbs from the Daily Spin every day.</p></div><div class="modal-foot"><button class="btn ghost" data-close>Not now</button><button class="btn secondary" data-close data-act="go" data-to="quests">Daily Spin</button><button class="btn primary" data-dm>Message '+esc(name)+'</button></div>',
    mount:(el,close)=>{el.querySelector('[data-dm]').onclick=()=>{close();ICH.dmSeller?ICH.dmSeller(ORB_PACK.orbs.toLocaleString()+' Orbs ($'+ORB_PACK.usd+')'):ICH.toast('Message Suki to buy Orbs.')}}})};
A.buyOrbs=()=>Shop.buyOrbs();
A.product=(el,e)=>{if(e.target.closest('.fav')||e.target.closest('.pc2-buy'))return;
  if(PICK.on&&el.closest('.pgrid')){const i=find(el.dataset.id);if(!i||PICK.busy)return;if(!canPick(i))return ICH.toast('You already own '+i.name+'.');PICK.ids.has(i.id)?PICK.ids.delete(i.id):PICK.ids.add(i.id);return ICH.render()}
  product(el.dataset.id)};Shop.product=id=>product(id);
A.fav=(el,e)=>{e.stopPropagation();S().toggleFav(el.dataset.id)};
A.rsNext=el=>{const r=el.parentElement.querySelector('.prow-cards');r.scrollBy({left:r.clientWidth*.8,behavior:ICH.appearance().reduceMotion?'auto':'smooth'})};
ICH.ctx.product=(id,e)=>{const i=find(id);if(!i)return;ICH.menu.open([{label:'Preview',icon:'eye',onClick:()=>product(id)},{label:S().isFav(id)?'Remove Favorite':'Add to Favorites',icon:'heart',onClick:()=>S().toggleFav(id)},{label:'Copy Product ID',icon:'id',onClick:()=>ICH.copy(id)}],e.clientX,e.clientY)};
})();
