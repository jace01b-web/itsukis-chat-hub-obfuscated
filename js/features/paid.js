/* js/features/paid.js - v1.28.0: things people buy from Suki: roles (Petal, Blossom, Sakura Royalty = make your own), server boosts and a featured spot in Discover.
 *   Prices and packs: PACKS below, the ONE place to change them. Every pack also gives the Supporter role.
 *   1. The buyer picks a role (Sakura Royalty: designs it) or a server and presses Order: ich2/orders/<id>/<pack>, then a DM to Suki opens to pay.
 *   2. Suki: Owner Tools > Orders: "Paid, give it" (or Decline). Only account 3000 can give: customroles, ich2/xboost and ich2/feat have no
 *      write rule for anyone else (tools/rules_v1240.js, part 15), so a changed page can't give itself anything.
 *   Role:   customroles/shop_<id> = {name, color, c2, c3, fx, ic, img, pk, members:{<id>:1}}      Boosts: ich2/xboost/<server> = how many
 *   Featured: ich2/feat/<server> = until when.   Role looks only move while pointed at (and on profiles), so chat stays fast on Chromebooks. */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH,icon=ICH.icon,ui=ICH.ui,S=()=>ICH.Store,A=ICH.actions,R=ICH.Remote;
const SUPER=String(ICH.SUPER_ID||'3000'),ON=ICH.MODE==='online',SV={'.sv':'timestamp'};
const PACKS={
  /* v1.28.2: Petal and Blossom are ready-made roles (look = how they look); Sakura Royalty buyers design their own role and wear a ROYALTY tag */
  r1:{t:'role',name:'Petal',usd:10,lv:1,orbs:0,color:'#ffb7d5',look:{name:'Petal',color:'#ffc4dd',c2:'#ff9ec7',ic:'🌸'},perks:['The Petal role','Soft pink name in ICH chat','🌸 next to your name','A spot in the Petal group in the member list']},
  r2:{t:'role',name:'Blossom',usd:20,lv:2,orbs:1000,color:'#ff5fa8',look:{name:'Blossom',color:'#ff4f9a',c2:'#ff8fd0',c3:'#c77dff',fx:'glow',ic:'🌺'},perks:['The Blossom role, listed above Petal','Glowing hot-pink name','🌺 next to your name','1,000 Orbs'],hot:true},
  r3:{t:'role',name:'Sakura Royalty',usd:40,lv:3,orbs:3000,color:'#ffd27a',own:true,look:{name:'Sakura Royalty',color:'#ff8fc8',c2:'#ffe3a3',c3:'#ff8fc8',fx:'shine',ic:'👑'},perks:['Make your own role: name, colors, icon','Your own group above Blossom and Petal','A ROYALTY tag next to your name','Every effect: Glow, Shine, Rainbow, Pulse','The Royal Sakura set: 5 exclusive profile items','Your icon as a profile badge','3,000 Orbs']},
  b2:{t:'boost',name:'2 Boosts',usd:10,n:2},b3:{t:'boost',name:'3 Boosts',usd:14,n:3,note:'Level 1 right away'},b7:{t:'boost',name:'7 Boosts',usd:30,n:7,note:'Level 2 right away'},b14:{t:'boost',name:'14 Boosts',usd:55,n:14,note:'Level 3 right away'},
  sf:{t:'feat',name:'Featured in Discover',usd:10,days:7,note:'First in Discover for 7 days'}};
const FX=[['','Plain',2],['glow','Glow',2],['shine','Shine',2],['rainbow','Rainbow',3],['pulse','Pulse',3]];
const LV=ICH.BOOST_LV;
const HEX=/^#[0-9a-fA-F]{6}$/,IMG=/^data:image\/(png|webp);base64,[A-Za-z0-9+\/=]+$/,meId=()=>String(S().meId()||''),isMe=()=>ON&&meId()===SUPER,now=()=>Date.now()+(+(R&&R.skew)||0);
/* names that look like staff, or like something you can't buy */
const flat=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[0@4310$57|!]/g,c=>({'0':'o','@':'a','4':'a','3':'e','1':'i','$':'s','5':'s','7':'t','|':'i','!':'i'}[c]||c)).replace(/[^a-z]/g,'');
function nameBad(n){n=String(n||'').trim();if(!n)return 'Type a name for your role.';if([...n].length>24)return 'Role names are 24 characters at most.';if(/[<>\u200b-\u200f\u202a-\u202e]/.test(n))return 'That name has characters that aren’t allowed.';
  const f=flat(n);if(/^(petal|blossom|royalty|sakuraroyalty)$/.test(f))return 'That’s one of the shop’s roles. Pick your own name.';if(/admin|moderator|owner|staff|suki|support|official|contributor|developer/.test(f)||/^(mod|mods|dev|system|ich)$/.test(f))return 'That name looks like a staff role. Pick another.';
  if((ICH.Vus&&ICH.Vus.text(n))||(ICH.Filter&&ICH.Filter.badText&&ICH.Filter.badText(n)))return 'That name isn’t allowed.';return ''}
/* only what the pack includes, only values that are safe to draw */
function clean(r,lv){r=r||{};const o={name:String(r.name||'').trim(),color:HEX.test(r.color||'')?r.color:'#5aa9ff'};
  if(lv>=2){if(HEX.test(r.c2||''))o.c2=r.c2;const f=FX.find(x=>x[0]&&x[0]===r.fx);if(f&&lv>=f[2])o.fx=f[0];if(typeof r.ic==='string'&&r.ic&&r.ic.length<=16&&/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(r.ic))o.ic=r.ic}
  if(lv>=3){if(o.c2&&HEX.test(r.c3||''))o.c3=r.c3;if(typeof r.img==='string'&&r.img.length<=30000&&IMG.test(r.img))o.img=r.img}return o}

/* ---------------- drawing a role ---------------- */
const fancy=r=>!!(r&&(r.c2||r.fx||r.ic||r.img));
ui.roleIcon=(r,z)=>!r?'':r.img?'<img class="rfx-i" src="'+esc(r.img)+'" alt="" style="--z:'+(z||16)+'px" data-tip="'+esc(r.name)+'">':r.ic?'<span class="rfx-i em" style="--z:'+(z||16)+'px" data-tip="'+esc(r.name)+'">'+(ICH.emojiHtml?ICH.emojiHtml(r.ic):esc(r.ic))+'</span>':'';
ui.roleFx=(html,r,live)=>{if(!fancy(r))return html;const g=r.c2||r.fx==='shine'||r.fx==='rainbow',c=r.color;return '<span class="rfx'+(g?' g':'')+(r.fx?' f-'+r.fx:'')+(live?' live':'')+'" style="--r1:'+esc(c)+';--r2:'+esc(r.c2||(r.fx==='shine'?'#ffffff':c))+';--r3:'+esc(r.c3||c)+'">'+html+'</span>'};
/* ui.name with the top role's look and icon: chat and the member list */
ui.roleTier=r=>r&&r.pk==='r3'?'<span class="rfx-tier" data-tip="Sakura Royalty">ROYALTY</span>':'';
ui.roleName=(u,o,r)=>ui.roleFx(ui.name(u,o),r)+ui.roleIcon(r,16)+ui.roleTier(r);
ui.roleChip=r=>'<span class="rolechip">'+(ui.roleIcon(r,14)||'<i style="background:'+esc(r.color||'#99aab5')+'"></i>')+ui.roleFx('<span>'+esc(r.name)+'</span>',r,true)+'</span>';
/* Make Your Own: the icon is a badge on the profile too */
{const _b=ui.badges;ui.badges=u=>{const h=_b(u);if(!u||!ON||!R.shopRole)return h;const r=R.shopRole(u.id);if(!r||r.pk!=='r3'||!(r.img||r.ic))return h;const b='<span class="bdg rfx-badge">'+ui.roleIcon(r,18)+'</span>';return h?h.replace(/<\/span>$/,b+'</span>'):'<span class="bdgs">'+b+'</span>'}}
/* boosted servers: a gem next to the name; Level 2 = gold name, Level 3 = moving gold name */
ui.srvBoost=lv=>lv?'<span class="srv-bst l'+lv+'" data-tip="Level '+lv+' server">'+icon('boost',13)+(lv>1?'<b>'+lv+'</b>':'')+'</span>':'';

/* ---------------- the shop pages ---------------- */
const P={mine:null,at:0,orders:null,oat:0,busy:false};
const rer=()=>{if(ICH.route&&(ICH.route.page==='shop'||ICH.route.page==='settings'))ICH.render()};
let sub=null,subFor='';function watchMine(){if(!ON||!R.ready)return;const me=meId();if(subFor===me+':'+R.gen)return;subFor=me+':'+R.gen;if(sub)try{sub()}catch(_){}
  sub=R.FB.onValue(R.FB.ref(R.db,'ich2/orders/'+me),s=>{P.mine=s.val()||{};rer()},()=>{P.mine={}})}
const orderRow=()=>{const l=Object.entries(P.mine||{}).filter(([k])=>PACKS[k]||k==='edit');if(!l.length)return '';
  return '<div class="pd-wait"><h3>'+icon('clock',18)+' Your orders</h3>'+l.map(([k,o])=>{const p=PACKS[k];return '<div class="pd-w"><span><b>'+esc(p?p.name:'Role change')+(o.r&&(!p||p.own)?' “'+esc(o.r.name)+'”':'')+(o.sn?' for '+esc(o.sn):'')+'</b><small>'+(p?'$'+p.usd+' · waiting for you to pay Suki':'Free · waiting for Suki to approve it')+'</small></span>'+(p?'<button class="btn primary sm" data-act="pdDm" data-k="'+k+'">Message Suki</button>':'')+'<button class="btn ghost sm" data-act="pdCancel" data-k="'+k+'">Cancel</button></div>'}).join('')+'</div>'};
const FINE='<p class="pd-fine">One-time payment, paid to Suki in DMs. Suki checks every Sakura Royalty name first. You also get the <b>Supporter</b> role. Buying doesn’t protect you from a timeout or ban, and those aren’t refunded. Under 18? Ask a parent first.</p>';
function rolesPage(){watchMine();const me=S().me(),mine=ON&&R.shopRole?R.shopRole(meId()):null,demo={r1:PACKS.r1.look,r2:PACKS.r2.look,r3:{name:'Moonlight',color:'#a78bfa',c2:'#ffd1e8',c3:'#a78bfa',fx:'shine',ic:'🌙',pk:'r3'}};
  return '<div class="shop-wrap pd"><div class="pd-hero"><h1>Stand out in ICH</h1><p>Three roles. Pick one, or make your own with Sakura Royalty.</p></div>'+orderRow()+
    (mine?'<div class="pd-own"><span>Your role: '+ui.roleChip(mine)+ui.roleTier(mine)+'</span>'+(mine.pk==='r3'?'<button class="btn secondary sm" data-act="pdBuild" data-k="edit">Change it (free)</button>':'')+'</div>':'')+
    '<div class="pd-grid">'+['r1','r2','r3'].map(k=>{const p=PACKS[k];return '<div class="pd-card'+(p.hot?' hot':'')+'" style="--pc:'+p.color+'"><h2>'+ui.roleFx('<span style="color:'+p.color+'">'+p.name+'</span>',p.look,true)+ui.roleIcon(p.look,20)+'</h2><div class="pd-price">$'+p.usd+'<small>one-time</small></div><div class="pd-demo">'+ui.avatar(me,32,{deco:false})+'<span>'+ui.roleFx('<b>'+esc(S().displayName(me.id))+'</b>',demo[k],true).replace(/^<b>/,'<b style="color:'+demo[k].color+'">')+ui.roleIcon(demo[k],16)+ui.roleTier(demo[k])+'</span></div><ul>'+p.perks.map(x=>'<li>'+icon('check',16)+'<span>'+x+'</span></li>').join('')+'</ul><button class="btn primary w100" data-act="'+(p.own?'pdBuild':'pdBuy')+'" data-k="'+k+'">'+(p.own?'Make your own':'Get '+p.name)+'</button></div>'}).join('')+'</div>'+royalSet(me)+FINE+'</div>'}
const royalSet=me=>{const n=esc(S().displayName(me.id)),C=ICH.Catalog,L={deco:C.DECOS,fr:C.FRAMES,fx:C.EFFECTS,np:C.NAMEPLATES,ns:C.NAMESTYLES};
  const art={deco:()=>ui.avatar(Object.assign({},me,{deco:'rytiara'}),72,{anim:'force'}),fr:()=>ui.avatar(me,44,{deco:false})+ui.frameLayer('rybough'),fx:()=>ui.fxLayer('ryhanami'),np:()=>ui.npSample(me,'rygarden',true),ns:()=>'<span class="nm ns-ryscript">'+n+'</span>'};
  return '<section class="rset"><h2>The Royal Sakura set</h2><p>Only comes with Sakura Royalty. It’s never in the shop and can’t be bought with Orbs.</p><div class="rset-g">'+ICH.ROYAL_SET.map(([t,k,,l])=>'<div class="rset-i"><div class="rset-a">'+art[t]()+'</div><span><b>'+esc(L[t].find(x=>x.id===k).name)+'</b><br><small>'+l+'</small></span></div>').join('')+'</div></section>'};
const PERKS=[['Server Tag for members','75 emoji slots','Boost gem next to the server name'],['100 emoji slots','Gold server name','Listed above servers with fewer levels in Discover'],['150 emoji slots','Moving gold server name','At the top of Discover, after featured servers']];
function serverPage(){watchMine();
  const c=k=>{const p=PACKS[k];return '<div class="pd-card sm" style="--pc:#ff73fa"><h2>'+icon(p.t==='feat'?'compass':'boost',20)+' '+p.name+'</h2><div class="pd-price">$'+p.usd+'<small>one-time</small></div><p>'+(p.note||'Goes on any server you pick')+'</p><button class="btn primary w100" data-act="pdServer" data-k="'+k+'">Pick a server</button></div>'};
  return '<div class="shop-wrap pd"><div class="pd-hero srv"><h1>Boost your server</h1><p>Bought boosts stay on the server for good and add to the ones from Nitro.</p></div>'+orderRow()+'<div class="pd-grid four">'+['b2','b3','b7','b14'].map(c).join('')+'</div>'+
    '<h2 class="sec-h">What each level gives</h2><div class="pd-lv">'+PERKS.map((l,i)=>'<div><h4>'+ui.srvBoost(i+1)+' Level '+(i+1)+'<small>'+LV[i]+' Boosts</small></h4><ul>'+l.map(x=>'<li>'+icon('check',14)+x+'</li>').join('')+'</ul></div>').join('')+'</div><h2 class="sec-h">Get more members</h2><div class="pd-grid four">'+c('sf')+'</div>'+FINE+'</div>'}

/* ---------------- the role builder ---------------- */
function shrink(file){return new Promise((res,rej)=>{if(!/^image\//.test(file.type)||file.size>8e6)return rej(new Error('Pick a picture under 8 MB.'));const u=URL.createObjectURL(file),i=new Image();i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('That picture couldn’t be opened.'))};
  i.onload=()=>{URL.revokeObjectURL(u);const c=document.createElement('canvas'),k=Math.min(64/i.width,64/i.height);c.width=c.height=64;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,(64-i.width*k)/2,(64-i.height*k)/2,i.width*k,i.height*k);let d=c.toDataURL('image/webp',.85);if(!/^data:image\/webp/.test(d))d=c.toDataURL('image/png');d.length<=30000?res(d):rej(new Error('That picture is too detailed. Try a simpler one.'))};i.src=u})}
/* o = {k pack or 'edit', uid (3000 giving it to somebody), done(role)} */
function builder(o){const me=o.uid||meId(),had=ON&&R.shopRole?R.shopRole(me):null,have=had&&had.pk==='r3'?had:null,pk=o.k==='edit'?'r3':o.k,lv=PACKS[pk].lv,u=S().user(me)||S().me();
  const d=Object.assign({name:'',color:PACKS[pk].look.color},have?{name:have.name,color:have.color,c2:have.c2,c3:have.c3,fx:have.fx,ic:have.ic,img:have.img}:{},o.r||{});if(lv>=2&&!d.c2&&!have&&!o.r)d.c2='#ff6ec7';
  const col=(k,l)=>'<label class="pd-col"><input type="color" data-c="'+k+'" value="'+(HEX.test(d[k]||'')?d[k]:'#ffffff')+'"><span>'+l+'</span></label>';
  ICH.modal.open({title:o.uid?'Role for '+S().displayName(me):o.k==='edit'?'Change your role':PACKS[pk].name,cls:'pd-modal',html:
    '<div class="pd-prev" id="pdPrev"></div><label class="lbl" for="pdName">Role name</label><input class="input" id="pdName" maxlength="24" placeholder="Night Owl" value="'+esc(d.name)+'" autocomplete="off">'+
    '<div class="lbl">Colors</div><div class="pd-cols">'+col('color',lv>1?'First':'Color')+(lv>1?col('c2','Second'):'')+(lv>2?col('c3','Third'):'')+(lv>1?'<button class="btn ghost sm" type="button" data-one>One color</button>':'')+'</div>'+
    (lv>1?'<div class="lbl">Effect</div><div class="pd-fx">'+FX.filter(f=>lv>=f[2]).map(f=>'<button type="button" class="pd-f" data-fx="'+f[0]+'">'+f[1]+'</button>').join('')+'</div><p class="muted sm">In chat it moves when someone points at your name.</p><div class="lbl">Icon</div><div class="pd-ic"><input class="input" id="pdIc" placeholder="One emoji" maxlength="16" value="'+esc(d.ic||'')+'" aria-label="Icon emoji">'+(lv>2?'<label class="btn secondary">Upload a picture<input type="file" id="pdImg" accept="image/*" hidden></label><button class="btn ghost" type="button" data-noimg>Remove picture</button>':'')+'</div>':'')+'<p class="pd-err" id="pdErr" role="alert"></p>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>'+(o.uid?'Give it':o.k==='edit'?'Send to Suki':'Order for $'+PACKS[pk].usd)+'</button>',
    mount:(el,close)=>{const q=s=>el.querySelector(s),err=t=>{q('#pdErr').textContent=t||''};
      const draw=()=>{const r=clean(d,lv);r.name=r.name||'Your role';const nm='<b class="pd-n" style="color:'+r.color+'">'+ui.roleFx('<span>'+esc(S().displayName(u.id))+'</span>',r,true)+ui.roleIcon(r,16)+ui.roleTier({pk})+'</b>';
        q('#pdPrev').innerHTML='<div class="pd-gh" style="color:'+r.color+'">'+ui.roleFx('<span>'+esc(r.name)+' — 1</span>',r,true)+'</div><div class="pd-ms">'+ui.avatar(u,40,{deco:false})+'<div>'+nm+' <small class="muted">Today at '+ICH.time(Date.now())+'</small><div>this is how you’ll look in chat</div></div></div><div>'+ui.roleChip(r)+'</div>';
        el.querySelectorAll('[data-fx]').forEach(b=>b.classList.toggle('on',(d.fx||'')===b.dataset.fx));if(q('[data-noimg]'))q('[data-noimg]').hidden=!d.img};
      q('#pdName').oninput=e=>{d.name=e.target.value;err('');draw()};el.querySelectorAll('[data-c]').forEach(i=>i.oninput=()=>{d[i.dataset.c]=i.value;if(i.dataset.c==='c3'&&!d.c2)d.c2=d.color;draw()});
      if(q('[data-one]'))q('[data-one]').onclick=()=>{d.c2=d.c3=undefined;draw()};el.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{d.fx=b.dataset.fx;draw()});
      if(q('#pdIc'))q('#pdIc').oninput=e=>{d.ic=e.target.value.trim();draw()};if(q('[data-noimg]'))q('[data-noimg]').onclick=()=>{d.img=undefined;draw()};
      if(q('#pdImg'))q('#pdImg').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;err('');try{d.img=await shrink(f);draw()}catch(x){err(x.message)}};
      q('[data-ok]').onclick=async()=>{const bad=nameBad(d.name);if(bad)return err(bad);const r=clean(d,lv);if(d.ic&&!r.ic&&lv>1)return err('The icon has to be one emoji.');const b=q('[data-ok]');b.disabled=true;try{if(o.done)await o.done(r,pk);else await order(o.k,{r});close()}catch(x){b.disabled=false;err(/denied/i.test(x&&x.message||'')?'The database refused that. Try again in a minute.':x&&x.message||'That didn’t work.')}};
      draw()}})}
async function order(k,row){if(!ON)throw new Error('Ordering needs the online site.');const p=PACKS[k],o={at:SV};if(row.r)o.r=row.r;if(row.sid){o.sid=row.sid;o.sn=String(row.sn||'').slice(0,40)}
  await R.update({['ich2/orders/'+meId()+'/'+k]:o});if(!p){ICH.toast('Sent. Suki has to approve the change.','ok');return}ICH.toast('Ordered! Message Suki to pay.','ok');dm(k,o)}
const dm=(k,o)=>{const p=PACKS[k];if(p)ICH.dmSeller((p.t==='role'?'the '+p.name+' role':p.name)+(p.own&&o.r?', my role “'+o.r.name+'”':'')+(o.sn?' for my server '+o.sn:'')+' ($'+p.usd+')')};
A.pdBuild=el=>{const k=el.dataset.k;if(meId()===SUPER&&k!=='edit')return ICH.toast('That’s your shop. Give roles in Owner Tools → Orders.');builder({k})};
A.pdBuy=el=>{const k=el.dataset.k,p=PACKS[k],me=S().me();if(meId()===SUPER)return ICH.toast('That’s your shop. Give roles in Owner Tools → Orders.');const mine=ON&&R.shopRole?R.shopRole(meId()):null;
  if(mine&&PACKS[mine.pk]&&PACKS[mine.pk].lv>=p.lv)return ICH.toast('You already have '+PACKS[mine.pk].name+'.');
  ICH.modal.open({title:'Get '+p.name+' for $'+p.usd+'?',cls:'sm',html:'<div class="pd-prev"><div class="pd-ms">'+ui.avatar(me,40,{deco:false})+'<div><b style="color:'+p.look.color+'">'+ui.roleFx('<span>'+esc(S().displayName(me.id))+'</span>',p.look,true)+ui.roleIcon(p.look,16)+'</b><div>this is how you’ll look in chat</div></div></div></div><p class="muted">A DM to Suki opens so you can pay. You get the role once it’s paid.</p>',footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>Order</button>',
    mount:(el,close)=>{const b=el.querySelector('[data-ok]');b.onclick=async()=>{b.disabled=true;try{await order(k,{r:{name:p.name,color:p.look.color}});close()}catch(_){b.disabled=false;ICH.toast('The database refused that. Try again in a minute.','err')}}}})};
A.pdDm=el=>{const o=(P.mine||{})[el.dataset.k];if(o)dm(el.dataset.k,o)};
A.pdCancel=async el=>{try{await R.update({['ich2/orders/'+meId()+'/'+el.dataset.k]:null});ICH.toast('Order cancelled','ok')}catch(_){ICH.toast('Couldn’t cancel it','err')}};
function pickServer(k,list,done){const p=PACKS[k];if(p.t==='feat')list=list.filter(s=>s.community);
  if(!list.length)return ICH.toast(p.t==='feat'?'Only servers listed in Discover can be featured. Turn on Discover in Server Settings first.':'Join or make a server first.','err');
  ICH.modal.open({title:p.name+' for which server?',cls:'sm',html:'<div class="pd-srv">'+list.map(s=>'<button type="button" data-s="'+esc(s.id)+'">'+ui.srvIcon(s,32)+'<span><b>'+esc(s.name)+'</b><small>'+(+s.boosts||0)+' Boosts</small></span></button>').join('')+'</div>',footer:'<button class="btn ghost" data-close>Cancel</button>',
    mount:(el,close)=>el.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{b.disabled=true;const s=list.find(x=>x.id===b.dataset.s);try{await done(s);close()}catch(x){b.disabled=false;ICH.toast('The database refused that. Try again in a minute.','err')}})})}
A.pdServer=el=>{const k=el.dataset.k;if(meId()===SUPER)return ICH.toast('That’s your shop. Give boosts in Owner Tools → Orders.');pickServer(k,S().serversOf().filter(s=>PACKS[k].t==='boost'||!s.official),s=>order(k,{sid:s.id,sn:s.name}))};

/* ---------------- Owner Tools > Orders (account 3000) ---------------- */
async function loadO(){if(P.busy)return;P.busy=true;P.oat=Date.now();try{const v=await R.get('ich2/orders')||{},l=[];Object.entries(v).forEach(([id,m])=>Object.entries(m||{}).forEach(([k,o])=>{if(o&&(PACKS[k]||k==='edit'))l.push({id:String(id),k,o})}));l.sort((a,b)=>(b.o.at||0)-(a.o.at||0));l.forEach(x=>R.wantUser(x.id));P.orders=l;P.err=false}catch(_){P.err=true}finally{P.busy=false;rer()}}
async function give(id,k,x){id=String(id);const p=PACKS[k],up={['ich2/orders/'+id+'/'+k]:null};const have=await R.get('customroles/shop_'+id).catch(()=>null);
  if(!p||p.t==='role'){const pk=p?k:have&&have.pk;if(!pk)throw new Error('They don’t have a bought role to change.');const own=PACKS[pk].own,bad=own&&nameBad(x.r&&x.r.name);if(bad)throw new Error(bad);if(!own&&have&&PACKS[have.pk]&&PACKS[have.pk].lv>PACKS[pk].lv)throw new Error('They already have '+PACKS[have.pk].name+'.');up['customroles/shop_'+id]=Object.assign(own?clean(x.r,3):{name:PACKS[pk].look.name,color:PACKS[pk].look.color},{pk,rank:0,at:Math.round(now()),members:{[id]:1}});
    /* the exclusive set; an approved change also brings it to somebody who bought before v1.28.3 */if(own){const inv=await R.get('ich2/inventory/'+id).catch(()=>null)||{};ICH.ROYAL_SET.forEach(([t,k])=>{if(!inv[t+'_'+k])up['ich2/inventory/'+id+'/'+t+'_'+k]={at:Math.round(now()),type:t,src:'royal'}})}}
  else if(p.t==='boost'){if(!(await R.get('servers/'+x.sid))&&x.sid!=='ich')throw new Error('That server doesn’t exist any more.');up['ich2/xboost/'+x.sid]=(+(await R.get('ich2/xboost/'+x.sid))||0)+p.n}
  else{const u=+(await R.get('ich2/feat/'+x.sid))||0;up['ich2/feat/'+x.sid]=Math.round(Math.max(now(),u)+p.days*864e5)}
  if(p){if(!(await R.get('supporters/'+id)))up['supporters/'+id]={at:Math.round(now()),note:p.name};
    if(p.orbs){up['ich2/orbs/'+id+'/n']=Math.min(1e7,(+(await R.get('ich2/orbs/'+id+'/n'))||0)+p.orbs);up['ich2/orbs/'+id+'/last']='gift:'+p.orbs+':'+Date.now().toString(36)}}
  await R.update(up);ICH.toast((p?p.name:'The change')+' is on '+(x.sn||S().displayName(id)+'’s account'),'ok');P.oat=0;loadO()}
const oops=e=>ICH.toast(/denied/i.test(e&&e.message||'')?'The database refused that. Publish the latest rules.':e&&e.message||'That didn’t work.','err');
const who=id=>{const u=S().user(id);return '<b>'+esc(u?S().displayName(id):'#'+id)+'</b>'+(u?' <small>@'+esc(u.username)+'</small>':'')};
function ordersHtml(){if(!isMe())return '';if(!P.oat||Date.now()-P.oat>20000)loadO();const l=P.orders||[],sold=R.shopRoles?R.shopRoles():[];
  return '<h3>'+icon('shop',16)+' Orders'+(l.length?' ('+l.length+')':'')+' <button class="lnk" data-act="pdReload">Refresh</button></h3><p class="muted">Press “Paid, give it” only after the money arrived. For Sakura Royalty, check the role name first.</p>'+
    (P.err?'<p class="muted">Couldn’t load the orders. Publish the new firebase/rules.json first.</p>':'')+
    (l.length?'<div class="ot-list">'+l.map(x=>{const p=PACKS[x.k],pk=p?x.k:(R.shopRole(x.id)||{}).pk,r=!PACKS[pk]||!PACKS[pk].look?null:PACKS[pk].own?x.o.r&&clean(x.o.r,3):PACKS[pk].look;return '<div class="ot-li pd-o"><span>'+who(x.id)+'<br><b>'+(p?esc(p.name)+' · $'+p.usd:'Role change · free')+'</b> '+(r?ui.roleChip(r):'')+(x.o.sn?' for '+esc(x.o.sn):'')+'</span><span class="pd-ob"><button class="btn primary sm" data-act="pdGive" data-u="'+esc(x.id)+'" data-k="'+x.k+'">'+(p?'Paid, give it':'Approve')+'</button><button class="btn ghost sm" data-act="pdNo" data-u="'+esc(x.id)+'" data-k="'+x.k+'">Decline</button></span></div>'}).join('')+'</div>':'<p class="muted">'+(P.orders?'No orders right now.':'Loading…')+'</p>')+
    '<h3>Give a pack yourself</h3><div class="pd-give"><input class="input" id="pdUser" placeholder="Username" autocomplete="off" aria-label="Username"><select class="input" id="pdPack" aria-label="Pack">'+Object.entries(PACKS).map(([k,p])=>'<option value="'+k+'">'+esc(p.name)+' ($'+p.usd+')</option>').join('')+'</select><button class="btn primary" data-act="pdHand">Next</button></div>'+
    '<h3>Bought roles ('+sold.length+')</h3>'+(sold.length?'<div class="ot-list">'+sold.map(r=>'<div class="ot-li pd-o"><span>'+who(r.uid)+' '+ui.roleChip(r)+ui.roleTier(r)+'</span><span class="pd-ob">'+(r.pk==='r3'?'<button class="btn secondary sm" data-act="pdEdit" data-u="'+esc(r.uid)+'">Edit</button>':'')+'<button class="btn danger sm" data-act="pdTake" data-u="'+esc(r.uid)+'">Remove</button></span></div>').join('')+'</div>':'<p class="muted">None yet.</p>')}
A.pdReload=()=>{P.oat=0;loadO()};
A.pdGive=async el=>{if(!isMe())return;const x=(P.orders||[]).find(y=>y.id===el.dataset.u&&y.k===el.dataset.k);if(!x)return;el.disabled=true;try{await give(x.id,x.k,x.o)}catch(e){el.disabled=false;oops(e)}};
A.pdNo=async el=>{if(!isMe()||!await ICH.modal.confirm({title:'Decline this order?',text:'It’s removed from the list. Tell them why in a DM.',ok:'Decline',danger:true}))return;try{await R.update({['ich2/orders/'+el.dataset.u+'/'+el.dataset.k]:null});P.oat=0;loadO()}catch(e){oops(e)}};
A.pdEdit=el=>{if(isMe())builder({k:'edit',uid:el.dataset.u,done:r=>give(el.dataset.u,'edit',{r})})};
A.pdTake=async el=>{if(!isMe()||!await ICH.modal.confirm({title:'Remove this role?',text:S().displayName(el.dataset.u)+' loses the role they bought, and the Royal Sakura set if they have it. The Supporter role stays.',ok:'Remove',danger:true}))return;try{const id=el.dataset.u,up={['customroles/shop_'+id]:null},w=await R.get('ich2/users/'+id)||{};ICH.ROYAL_SET.forEach(([t,k,f])=>{up['ich2/inventory/'+id+'/'+t+'_'+k]=null;if(w[f]===k)up['ich2/users/'+id+'/'+f]=f==='nameStyle'?'default':'none'});await R.update(up);ICH.toast('Removed','ok');setTimeout(rer,300)}catch(e){oops(e)}};
A.pdHand=async()=>{if(!isMe())return;const id=await ICH.findAccount((document.getElementById('pdUser')||{}).value),k=(document.getElementById('pdPack')||{}).value,p=PACKS[k];if(!id||!p)return ICH.toast('Type their username.','err');R.wantUser(id);for(let i=0;i<20&&!S().user(id);i++)await new Promise(r=>setTimeout(r,100));
  if(p.t==='role'&&!p.own){try{await give(id,k,{})}catch(e){oops(e)}return}
  if(p.t==='role')return builder({k,uid:id,done:r=>give(id,k,{r})});
  try{const ids=Object.keys(await R.get('userServers/'+id)||{}).slice(0,40),pub=R.raw.discovery||{},l=(await Promise.all(ids.map(async s=>{const n=await R.get('servers/'+s+'/name').catch(()=>null);return n?Object.assign({icon:{text:String(n).slice(0,2).toUpperCase(),c1:'#444',c2:'#777'}},S().server(s)||{},{id:s,name:n,boosts:R.boostsOf(s),community:!!pub[s]}):null}))).filter(Boolean);pickServer(k,l,s=>give(id,k,{sid:s.id,sn:s.name}))}catch(e){oops(e)}};
if(ON)(ICH.ownerParts=ICH.ownerParts||{}).orders={label:'Orders',icon:'shop',order:1.5,only:isMe,html:ordersHtml};
/* a Nitro-less member pressing Boost: the packs */
A.buyBoosts=()=>ICH.go('shop/server');
ICH.Paid={PACKS,PERKS,rolesPage,serverPage,clean,nameBad,give};
})();
