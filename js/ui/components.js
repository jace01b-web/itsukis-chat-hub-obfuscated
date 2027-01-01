/* js/ui/components.js - reusable HTML builders: avatar+decoration, status, names, badges, chips */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH;
const ui=ICH.ui={};
/* avatar with optional decoration + status dot. size in px. */
ui.avatar=(u,size,o)=>{o=o||{};if(!u)return '<span class="av" style="--s:'+(size||40)+'px"></span>';
  const st=o.status?'<span class="st st-'+ICH.Store.presence(u)+'" aria-label="'+ICH.Store.presence(u)+'">'+ICH.statusSvg(ICH.Store.presence(u))+'</span>':'';
  const dk=(o.deco!==false&&u.deco&&u.deco!=='none'&&ICH.Decos)?u.deco:'';
  /* v1.20: in lists (messages, member list, DMs, friends) a decoration is ONE picture instead of ~60 svg pieces: a busy
     channel had 5,000+ of them, all restyled on every update. Hovering the row swaps the live, animated one in (like
     Discord, they only move on hover there anyway). */
  const deco=!dk?'':o.lite&&ui.decoUri(dk)?'<span class="deco svgd deco-'+dk+'" data-dk="'+esc(dk)+'">'+decoStill(dk)+'</span>':(d=>d?'<span class="deco svgd deco-'+dk+'">'+d+'</span>':'')(ICH.Decos.svg(dk));
  /* v1.15: a Nitro animated avatar plays only where the caller asks (profile cards); everywhere else shows its first frame */
  const gif=o.anim&&typeof u.avatarGif==='string'&&/^data:image\/gif;base64,/.test(u.avatarGif)&&(o.anim==='force'||(ICH.Entitlements&&ICH.Entitlements.has(u.id,'animatedAvatar')))?u.avatarGif:'';
  return '<span class="av'+(o.cls?' '+o.cls:'')+(gif?' av-anim':'')+'" style="--s:'+(size||40)+'px"><img src="'+(gif||ICH.Art.avatarUri(u))+'" alt="" draggable="false">'+deco+st+'</span>'};
const decoUris={};
/* v1.30.2: a picture is cut off at its edge, and ears, crowns and petals stick out of the 120x120 drawing (live svg shows them). So the
   picture has 30 more on every side and decoStill draws it that much bigger. */
/* the still picture sits in an svg of the same size as the live one: what sticks out is painted but doesn't count as page height. As a bigger
   <img> it made the chat taller, and pointing at the newest message (live drawing = smaller) moved the whole chat. */
const decoStill=id=>'<svg class="deco-i" viewBox="0 0 120 120" aria-hidden="true" focusable="false"><image href="'+ui.decoUri(id)+'" x="-30" y="-30" width="180" height="180"/></svg>';
ui.decoUri=id=>{if(id in decoUris)return decoUris[id];const sv=ICH.Decos&&ICH.Decos.svg(id);let u='';
  /* a short blob: address (made once per decoration) keeps the page's html small; data: as a fallback */
  try{if(sv){const x=sv.replace('<svg viewBox="0 0 120 120"','<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -30 180 180"');try{u=URL.createObjectURL(new Blob([x],{type:'image/svg+xml'}))}catch(_){u='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(x)}}}catch(_){u=''}return decoUris[id]=u};
/* hover a row: its decorations come alive (inline svg); leave it: back to the picture */
(function(){const ROW='.msg,.mrow,.dmrow,.frow,.userpanel,.chrow,.fr,.dmi,.av';let cur=null;
  const live=r=>{r.querySelectorAll('.deco[data-dk]>.deco-i').forEach(i=>{const sp=i.parentNode,sv=ICH.Decos&&ICH.Decos.svg(sp.dataset.dk);if(sv){sp.innerHTML=sv;sp.__live=1}})};
  const rest=r=>{r.querySelectorAll('.deco[data-dk]').forEach(sp=>{if(!sp.__live)return;sp.__live=0;if(ui.decoUri(sp.dataset.dk))sp.innerHTML=decoStill(sp.dataset.dk)})};
  document.addEventListener('mouseover',e=>{const t=e.target;if(!t||!t.closest)return;const r=t.closest(ROW);if(r===cur)return;if(r&&r.closest('.mo-scroll'))return;/* v1.21.2: not while that list is scrolling */if(cur&&!(r&&cur.contains(r)))rest(cur);cur=r;if(r&&!ICH.away&&r.querySelector('.deco[data-dk]'))live(r)},{passive:true});
  document.addEventListener('mouseleave',()=>{if(cur){rest(cur);cur=null}});})();
/* v1.15 Profile Frames: a layer drawn just inside the edge of whatever wraps the profile (css/frames.css) */
ui.frameId=u=>{const f=u&&u.frame;return f&&f!=='none'&&/^[a-z0-9]{1,24}$/.test(f)?f:''};
ui.frameLayer=id=>id?'<i class="pfr pf-'+id+'" aria-hidden="true"></i>':'';
ui.frameOn=(el,id)=>{if(!el)return;el.querySelectorAll(':scope>.pfr').forEach(x=>x.remove());el.className=el.className.replace(/\s*\b(has-pfr|pfo-[a-z0-9]+)\b/g,'');
  if(!id)return;el.classList.add('has-pfr','pfo-'+id);el.insertAdjacentHTML('beforeend',ui.frameLayer(id))};
/* v1.9.2 Display Name Styles (Nitro): font, effect and colours are picked separately, like Discord */
const NFX=ICH.NameFX={
  FONTS:[['','Default',''],['bangers','Bangers',"'Bangers',cursive"],['biorhyme','BioRhyme',"'BioRhyme',serif"],['cherry','Cherry Bomb',"'Cherry Bomb One',cursive"],['chicle','Chicle',"'Chicle',cursive"],
    ['museo','Museo Moderno',"'MuseoModerno',sans-serif"],['pixel','Pixelify',"'Pixelify Sans',monospace"],['zilla','Zilla Slab',"'Zilla Slab',serif"],['pacifico','Pacifico',"'Pacifico',cursive"],['orbitron','Orbitron',"'Orbitron',sans-serif"],['creepster','Creepster',"'Creepster',cursive"]],
  EFFECTS:[['solid','Solid'],['gradient','Gradient'],['neon','Neon'],['toon','Toon'],['pop','Pop']],
  SWATCHES:['#ffffff','#ff5c5c','#ff9f43','#feca57','#1dd1a1','#48dbfb','#5865f2','#a55eea','#ff6bcb','#2e2e2e'],
  has:u=>!!(u&&(u.nameFont||u.nameEffect||(u.nameColors&&u.nameColors.length))),
  css(u){if(!NFX.has(u))return '';const f=NFX.FONTS.find(x=>x[0]===u.nameFont),c=(u.nameColors||[]).filter(x=>/^#[0-9a-f]{3,8}$/i.test(x)),c1=c[0]||null,c2=c[1]||c1,e=u.nameEffect||'solid';let st='';
    if(f&&f[2])st+='font-family:'+f[2]+';';
    if(c1){if(e==='gradient')st+='background:linear-gradient(90deg,'+c1+','+c2+');-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;';
      else if(e==='neon')st+='color:'+c1+';text-shadow:0 0 4px '+c1+',0 0 10px '+c2+'aa,0 0 18px '+c2+'66;';
      else if(e==='toon')st+='color:'+c1+';-webkit-text-stroke:1px rgba(0,0,0,.55);text-shadow:2px 2px 0 '+c2+';';
      else if(e==='pop')st+='color:'+c1+';text-shadow:0 2px 0 '+c2+',0 3px 6px rgba(0,0,0,.4);';
      else st+='color:'+c1+';'}
    return st}};
ui.name=(u,o)=>{o=o||{};if(!u)return '';const fx=NFX.css(u),ns=!fx&&u.nameStyle&&u.nameStyle!=='default'?' ns-'+u.nameStyle:'';return '<span class="nm'+ns+(fx?' ns-styled':'')+'"'+(fx?' style="'+esc(fx)+'"':'')+'>'+esc(o.nick||(u.__preview?(u.display||u.username):ICH.Store.displayName(u.id)))+'</span>'};   /* v1.18.6: the profile editor's previews show the name you're typing */
/* v1.20 server tags (clan tags): the 2-4 letter tag of a server someone chose to wear, next to their name */
ui.tag=u=>{if(!u||!u.stagT)return '';const s=ICH.Store.server&&u.stag?ICH.Store.server(u.stag):null;return '<span class="stag" data-act="'+(s?'openServer':'')+'" data-id="'+esc(u.stag||'')+'" data-tip="'+esc((s?s.name:'Server')+' tag')+'">'+(u.stagE?'<span class="se">'+(ICH.emojiInline?ICH.emojiInline(u.stagE):esc(u.stagE))+'</span>':'')+esc(u.stagT)+'</span>'};
ui.badge=(k,u)=>{const b=ICH.Catalog.BADGES[k];return b?'<span class="bdg'+(k==='halcyon'?' bdg-hal':'')+'" data-b="'+k+'" data-tip="'+esc(ICH.badgeTip?ICH.badgeTip(k,u):b.name)+'" style="color:'+b.color+'">'+(b.svg||ICH.icon(b.icon,14))+'</span>':''};
ui.planBadge=u=>{const E=ICH.Entitlements,p=u&&E&&E.plan(u.id);if(!p||!E.has(u.id,'badge'))return '';const r=E.row(u.id),since=r&&r.since?' since '+(ICH.dateLong?ICH.dateLong(r.since):ICH.dateShort(r.since)):'';
  return '<span class="bdg plan-bdg plan-'+p.tier+'" data-tip="'+esc((p.tier==='nitro'?'Subscriber':p.name+' subscriber')+since+(r&&r.source==='orbs'?' (3 days with Orbs)':r&&r.source==='prize'?' (Winterfest 2026 Top 10 prize)':''))+'" style="color:'+p.color+'">'+ICH.icon('nitro',14)+'</span>'};
/* v1.30.5: the rarest first (a card shows 7, the rest is behind +X) */
const BORD=['owner','mod','dev','contributor','wf26gold','wf26silver','wf26bronze','wf26top10','wf26mvp','wf26week','wf26s100k','wf26s75k','wf26s50k','wf26s25k','halcyon','wf26s10k','wf26s5k','wf26lucky','wf26spin40'];
ICH.badgeSort=l=>{const p=k=>{const i=BORD.indexOf(k);return i<0?99:i};return l.slice().sort((a,b)=>p(a)-p(b))};
ui.badges=u=>{if(!u)return '';const l=ICH.badgeSort((u.badges||[]).filter(b=>b!=='nitro')).map(k=>ui.badge(k,u)).join('')+ui.planBadge(u);return l?'<span class="bdgs">'+l+'</span>':''};
/* server icon: the server's picture if it has one, else Discord-style initials sized to fit */
const EMO1=/\p{Extended_Pictographic}/u;
/* v1.20.3: counts on badges: 99+ past 99, like Discord */
ui.cnt=n=>{n=Math.max(0,Math.floor(+n||0));return n>99?'99+':String(n)};
ui.srvIcon=(s,size)=>{const i=s&&s.icon||{},sz=size||48;
  if(i.img)return '<span class="sicon img" style="--s:'+sz+'px;background-image:url(\''+esc(String(i.img).replace(/['\\)]/g,''))+'\')" role="img" aria-label="'+esc(s.name||'')+'"></span>';
  let t=String(i.text||'').trim();const nm=String(s&&s.name||'?');
  if(!t||(!EMO1.test(t)&&(t.length>4||/\s/.test(t))))t=nm.replace(/['’]s\b/gi,'').split(/\s+/).filter(Boolean).map(w=>Array.from(w)[0]).join('').slice(0,5)||'?';
  const n=Array.from(t).length,f=EMO1.test(t)?.5:n<=2?.4:n===3?.33:n===4?.27:.22;
  return '<span class="sicon" style="--s:'+sz+'px;font-size:'+Math.round(sz*f)+'px;background:linear-gradient(135deg,'+(i.c1||'#5865f2')+','+(i.c2||'#7289da')+')">'+esc(t)+'</span>'};
ui.activityText=u=>{const a=u&&u.activity;if(!a)return '';if(a.type==='playing')return a.name+(a.detail?' \u2022 '+a.detail:'');if(a.type==='listening')return 'Listening to HalcyonOS: '+a.name+(a.detail?' by '+a.detail:'');return a.name};
ui.statusText=u=>{const s=ICH.Store.presence(u);return {online:'Online',idle:'Idle',dnd:'Do Not Disturb',offline:'Offline'}[s]};
/* v1.29.0: the one-line "Listening to HalcyonOS" in lists; pointing at it names the song. Your own status goes first, like on Discord. */
ui.lisLine=u=>'<span class="lis-ln" title="'+esc(u.activity.name+(u.activity.detail?' \u2013 '+u.activity.detail:''))+'"><span class="ic-inline">'+ICH.icon('music',14)+'</span>Listening to HalcyonOS</span>';
ui.sub=u=>{if(u.activity&&u.activity.type==='listening'&&ICH.Store.presence(u)!=='offline')return u.customStatus?esc(u.customStatus)+' <span class="ic-inline lis-mk" title="'+esc(ui.activityText(u))+'">'+ICH.icon('music',14)+'</span>':ui.lisLine(u);
  if(u.activity&&ICH.Store.presence(u)!=='offline')return (u.activity.type==='playing'?'<span class="ic-inline">'+ICH.icon('gamepad',14)+'</span>':u.activity.type==='listening'?'<span class="ic-inline">'+ICH.icon('music',14)+'</span>':'')+esc(ui.activityText(u));
  return esc(u.customStatus||ui.statusText(u))};
ui.btn=(label,act,o)=>'<button class="btn '+(o&&o.cls||'')+'" data-act="'+act+'"'+(o&&o.id?' data-id="'+esc(o.id)+'"':'')+'>'+label+'</button>';
ui.iconBtn=(ic,act,id,tip,extra)=>'<button class="ibtn" data-act="'+act+'" data-id="'+esc(id||'')+'" '+(tip?'data-tip="'+esc(tip)+'" ':'')+'aria-label="'+esc(tip||act)+'" '+(extra||'')+'>'+ICH.icon(ic,20)+'</button>';
ui.empty=(art,title,text)=>'<div class="empty"><div class="empty-art">'+ICH.icon(art,48)+'</div><h3>'+esc(title)+'</h3><p>'+esc(text)+'</p></div>';
ui.toggle=(on,act,id,dis)=>'<button class="switch'+(on?' on':'')+(dis?' dis':'')+'" role="switch" aria-checked="'+(!!on)+'" data-act="'+act+'" data-id="'+esc(id||'')+'"'+(dis?' disabled':'')+'><span></span></button>';
ui.orb=(n,sz)=>'<img class="orb" src="'+ICH.Art.ORB+'" width="'+(sz||16)+'" height="'+(sz||16)+'" alt="">'+(n!=null?esc(Number(n).toLocaleString()):'');
/* v1.2 helpers */
ui.tagChip=u=>{const t=u&&u.tag;if(!t||!t.text)return '';return '<span class="tagchip" data-tip="Server Tag: '+esc(t.server||t.text)+'"><i style="background:'+esc(t.color||'#5865f2')+'"></i>'+esc(String(t.text).slice(0,4).toUpperCase())+'</span>'};
ui.groupColor=id=>'hsl('+(ICH.hash(id)%360)+',55%,48%)';
ui.gameColor=n=>'linear-gradient(135deg,hsl('+(ICH.hash(n||'g')%360)+',70%,55%),hsl('+((ICH.hash(n||'g')+60)%360)+',70%,40%))';
/* v1.21.2: <b class="npm"><b></b></b> is the same pattern drawn so the graphics card can slide it with no repainting; phones and
   Lite mode (html.mo-smooth, css/motion.css) use it to keep nameplates moving in lists. Other devices still use ::before. */
ui.nameplateBg=id=>'<span class="npbg npbg-'+esc(id)+'" aria-hidden="true"><b class="npm"><b></b></b><i></i></span>';
ui.fxLayer=id=>id&&id!=='none'?'<span class="fx fx-'+esc(id)+'" aria-hidden="true"></span>':'';
/* nameplate preview row: avatar + name over the patterned bar (editor, shop, settings) */
ui.npSample=(u,id,wide)=>'<div class="np-sample'+(wide?' wide':'')+(id&&id!=='none'?' np np-'+esc(id):'')+'">'+(id&&id!=='none'?ui.nameplateBg(id):'')+ui.avatar(u,24,{deco:false})+'<b class="nps-n">'+esc(u.__preview?(u.display||u.username):ICH.Store.displayName(u.id))+'</b></div>';
ui.coverStyle=(o)=>'background-image:url('+ICH.Art.promo(o)+')';
})();
