/* ==========================================================================
 * js/ui/v5411-ui.js  (v54.11)
 * Three Discord pieces that did not exist before, each wired to real ICH data:
 *   1. NitroHome     - the "Nitro Home" page in the DM sidebar. Shows the account's ACTUAL
 *                      VIP / MVP standing from the database and links to the real Shop, Daily
 *                      Spin, Boosts and profile settings. It never claims a perk you lack.
 *   2. InviteEmbeds  - an invite link in a message renders as a Discord-style server card
 *                      (icon, banner, name, online + member counts, established date, Join /
 *                      Go to Server). Read-only preview via DModel.previewInvite(); joining
 *                      goes through the existing, atomic invite flow.
 *   3. ExprPicker    - the GIFs / Stickers / Emoji picker on the right of the composer.
 *                      Emoji works everywhere. GIF search is OPTIONAL: it needs CFG.KLIPY_API_KEY
 *                      and CFG.FILE_UPLOADS_ENABLED (a GIF has to be re-stored somewhere the
 *                      database rules accept). Without them the tab says so instead of faking it.
 * Loaded after discord/* and chat/* (it wraps msgEl, which chat-plus.js and polls.js already
 * wrap) and before ui/quick-switcher.js.
 * ========================================================================== */
'use strict';

/* ======================================================================
 * 1. NITRO HOME
 * ====================================================================== */
const NitroHome=(function(){
  let sig='';
  function greeting(){
    const h=new Date().getHours();
    return h<5?'GOOD EVENING,':h<12?'GOOD MORNING,':h<18?'GOOD AFTERNOON,':'GOOD EVENING,';
  }
  function membership(){
    let v=null;try{v=DB.vipInfo(ME.id)}catch(_){}
    let mvp=false;try{mvp=hasMvpPerks(ME.id)}catch(_){}
    if(mvp)return {tier:'MVP',sub:'Permanent. Every VIP perk plus the MVP lounge, longer messages and image banners.',pct:100,active:true};
    if(v&&v.kind==='perm')return {tier:'VIP Forever',sub:'Permanent VIP. Thanks for supporting ICH.',pct:100,active:true};
    if(v&&v.kind==='owner')return {tier:'Owner access',sub:'Site owners have every perk.',pct:100,active:true};
    if(v&&v.until){
      const left=Math.max(0,v.until-(Date.now()+(typeof SKEW!=='undefined'?SKEW:0)));
      return {tier:'VIP',sub:'Ends in '+fmtDur(left)+'.',pct:Math.max(4,Math.min(100,Math.round(left/86400000*100))),active:true};
    }
    return {tier:'No membership',sub:'You do not have VIP or MVP right now. Win a day of VIP from the Daily Spin, or see the Shop.',pct:0,active:false};
  }
  function card(o){
    return '<div class="nh-card'+(o.cls?' '+o.cls:'')+'">'+(o.tag?'<span class="nh-tag">'+esc(o.tag)+'</span>':'')+
      '<div class="nh-art" aria-hidden="true">'+o.art+'</div>'+
      '<div class="nh-card-b">'+(o.eyebrow?'<div class="nh-eyebrow">'+esc(o.eyebrow)+'</div>':'')+
      '<div class="nh-card-t">'+esc(o.title)+'</div><div class="nh-card-s">'+esc(o.sub)+'</div>'+(o.extra||'')+
      (o.btn?'<button type="button" class="nh-btn" data-nh="'+o.act+'">'+esc(o.btn)+'</button>':'')+'</div></div>';
  }
  function render(){
    const box=$('#messages');if(!box||!ME)return;
    const mem=membership();
    const s=JSON.stringify([ME.id,dispName(ME),mem,greeting(),ME.avatar&&String(ME.avatar).length]);
    if(s===sig&&box.querySelector('.nh-page'))return;
    sig=s;
    box.innerHTML='<div class="nh-page">'+
      '<div class="nh-top"><span class="nh-logo">ICH NITRO</span><button type="button" class="nh-gift" data-nh="shop">\u{1F381} Shop</button></div>'+
      '<div class="nh-hero"><div class="nh-hero-l">'+
        '<div class="nh-greet">'+greeting()+'</div>'+
        '<div class="nh-me">'+avatarHtml(ME,ME.username,'width:64px;height:64px;font-size:24px')+'<span class="nh-name">'+fullNameHTML(ME.id,esc(dispName(ME)))+'</span></div>'+
        '<div class="nh-share"><div class="nh-share-ic" aria-hidden="true">\u{1F3A1}</div><div class="nh-share-t"><b>Daily Spin</b>'+
          '<span>Spin once a day for a chance at a day of VIP, name flair and more. It is free.</span></div>'+
          '<button type="button" class="nh-btn" data-nh="spin">Spin Now</button></div>'+
      '</div><div class="nh-hero-art" aria-hidden="true"><span class="nh-star s1">⭐</span><span class="nh-star s2">✨</span><span class="nh-bot">\u{1F680}</span></div></div>'+
      '<div class="nh-h">EXPLORE WHAT’S HERE</div>'+
      '<div class="nh-grid">'+
        card({tag:mem.active?'ACTIVE':'NOT ACTIVE',art:'\u{1F48E}',eyebrow:'Your membership',title:mem.tier,sub:mem.sub,
              extra:'<div class="nh-bar"><i style="width:'+mem.pct+'%"></i></div>',btn:mem.active?'Manage':'See the Shop',act:'shop'})+
        card({tag:'NEW',art:'\u{1F680}',title:'Server Boosts',sub:'MVPs can boost the servers they love - boosted servers show it on their banner and in the member list.',btn:'Open Shop',act:'shop'})+
        card({art:'\u{1F3A8}',title:'Make your profile yours',sub:'Banner, About Me, pronouns, profile theme and decorations - all saved to your account.',btn:'Edit Profile',act:'profile'})+
      '</div></div>';
    box.scrollTop=0;
    box.querySelectorAll('[data-nh]').forEach(b=>b.onclick=()=>{
      const a=b.dataset.nh;
      try{
        if(a==='shop')openShop();
        else if(a==='spin')openSpin();
        else if(a==='profile')openSettings(false,'profile');
      }catch(e){toast((e&&e.message)||'That is not available right now.','bad')}
    });
  }
  return {render,reset:()=>{sig=''}};
})();

/* ======================================================================
 * 2. INVITE EMBEDS
 * ====================================================================== */
const InviteEmbeds=(function(){
  const cache=new Map();            // code -> {at, p:Promise<preview>}
  const TTL=60000;
  const RE=/https?:\/\/[^\s<>"']*[#?&]invite=([A-Za-z0-9]{4,32})/g;
  /* v54.11.1: only links to the ICH site itself become server cards. The pattern used to accept
     ANY host, so "https://some-other-site.example/#invite=CODE" rendered as a genuine ICH server
     card with a Join button - a convincing frame for a link that goes somewhere else. */
  function ichHost(u){
    try{
      const x=new URL(u),site=ICHUrl.absUrl(ICHUrl.site());
      const hosts=[];if(site)hosts.push(site.host.toLowerCase());
      if(ICHUrl.pageIsCanonical())hosts.push(location.host.toLowerCase());
      return hosts.indexOf(x.host.toLowerCase())>=0;
    }catch(_){return false}
  }
  function codesIn(text){
    const out=[];let m;RE.lastIndex=0;
    while((m=RE.exec(String(text||'')))&&out.length<3){
      if(!ichHost(m[0]))continue;
      const c=m[1].toUpperCase();if(out.indexOf(c)<0)out.push(c);
    }
    return out;
  }
  function preview(code){
    const hit=cache.get(code);
    if(hit&&Date.now()-hit.at<TTL)return hit.p;
    const p=DModel.previewInvite(code).catch(e=>({ok:false,msg:(e&&e.message)||'Could not load that invite.'}));
    cache.set(code,{at:Date.now(),p});
    return p;
  }
  function est(ts){
    if(!ts)return '';
    try{return 'Est. '+new Date(ts).toLocaleDateString(undefined,{month:'short',year:'numeric'})}catch(_){return ''}
  }
  function paint(el,p,code){
    if(!el.isConnected)return;
    if(!p||!p.ok){
      el.innerHTML='<div class="ie-card ie-bad"><div class="ie-eyebrow">Invite</div><div class="ie-badname">'+esc((p&&p.msg)||'Invalid invite')+'</div>'+
        '<div class="ie-sub">Ask whoever sent it for a new one.</div></div>';
      return;
    }
    const ic=p.img?'<img src="'+esc(p.img)+'" alt="">':'<span>'+esc(p.icon||String(p.name||'?').slice(0,2).toUpperCase())+'</span>';
    const bg=p.banner?' style="background-image:url(&quot;'+esc(p.banner)+'&quot;)"':'';
    const label=p.alreadyIn?'Go to Server':(p.dead?(p.dead==='banned'?'Banned':'Invite Unavailable'):'Join');
    el.innerHTML='<div class="ie-card">'+
      '<div class="ie-banner'+(p.banner?' img':'')+'"'+bg+'></div>'+
      '<div class="ie-ic">'+ic+'</div>'+
      '<div class="ie-body"><div class="ie-name">'+esc(p.name)+(p.isPublic?'<span class="ie-pub" title="Listed in Discover">✔</span>':'')+'</div>'+
      '<div class="ie-stats"><span><i class="ie-dot on"></i>'+Number(p.online||0).toLocaleString()+' Online</span>'+
      '<span><i class="ie-dot"></i>'+Number(p.members||0).toLocaleString()+' Member'+(p.members===1?'':'s')+'</span></div>'+
      (p.createdAt?'<div class="ie-est">'+esc(est(p.createdAt))+'</div>':'')+
      (p.desc?'<div class="ie-desc">'+esc(p.desc)+'</div>':'')+
      (p.dead&&!p.alreadyIn?'<div class="ie-dead">'+esc(p.deadMsg||'')+'</div>':'')+
      '<button type="button" class="ie-go'+(p.alreadyIn?'':' join')+'"'+(p.dead&&!p.alreadyIn?' disabled':'')+'>'+esc(label)+'</button>'+
      '</div></div>';
    const b=el.querySelector('.ie-go');
    if(b)b.onclick=async e=>{
      e.stopPropagation();
      if(p.alreadyIn){gotoServer(p.sid);return}
      if(p.dead)return;
      /* the same preview + Accept flow as opening the link - nothing is joined in one click
         from inside a chat message without the confirmation step */
      try{openInvitePreview(code)}catch(err){toast((err&&err.message)||'Could not open that invite.','bad')}
    };
  }
  function attach(row,m){
    try{
      if(!row||!m||!m.text||row.querySelector('.ie-wrap'))return;
      const codes=codesIn(m.text);if(!codes.length)return;
      const host=row.querySelector('.msg-body,.bubble,.content')||row;
      codes.forEach(code=>{
        const w=document.createElement('div');w.className='ie-wrap';
        w.innerHTML='<div class="ie-card ie-load"><div class="ie-eyebrow">Loading invite…</div></div>';
        host.appendChild(w);
        preview(code).then(p=>paint(w,p,code));
      });
    }catch(e){console.warn('[invite embed]',e)}
  }
  return {attach,codesIn,_cache:cache};
})();
try{
  if(typeof msgEl==='function'){
    const _msgEl_v5411=msgEl;
    msgEl=function(m){
      const el=_msgEl_v5411.apply(this,arguments);
      try{InviteEmbeds.attach(el,m)}catch(_){}
      return el;
    };
  }
}catch(e){console.warn('[v54.11] invite embeds not attached',e)}

/* ======================================================================
 * 3. EXPRESSION PICKER (GIFs / Stickers / Emoji)
 * ====================================================================== */
const ExprPicker=(function(){
  let pop=null,tab='gifs',q='',anchor=null;
  const CATS=[['favorites','Favorites'],['trending','Trending GIFs'],['hello','hello'],['lol','lol'],['love','love'],['happy birthday','happy birthday']];
  function gifReady(){return !!(CFG.KLIPY_API_KEY&&CFG.FILE_UPLOADS_ENABLED)}
  function favKey(){return ME?'ich.gifFav.'+ME.id:null}
  function favs(){try{return JSON.parse(localStorage.getItem(favKey())||'[]')}catch(_){return []}}
  function close(){if(pop){pop.remove();pop=null}document.removeEventListener('mousedown',outside,true);document.removeEventListener('keydown',onKey,true)}
  function outside(e){if(pop&&!pop.contains(e.target)&&!(anchor&&anchor.contains(e.target)))close()}
  function onKey(e){if(e.key==='Escape'&&pop){e.preventDefault();e.stopPropagation();close()}}
  function place(){
    if(!pop||!anchor)return;
    const r=anchor.getBoundingClientRect();
    const w=Math.min(498,window.innerWidth-16),h=Math.min(486,window.innerHeight-90);
    pop.style.width=w+'px';pop.style.height=h+'px';
    pop.style.left=Math.max(8,Math.min(r.right-w,window.innerWidth-w-8))+'px';
    pop.style.top=Math.max(8,r.top-h-8)+'px';
  }
  async function klipy(path){
    const key=encodeURIComponent(String(CFG.KLIPY_API_KEY||''));
    const res=await fetch('https://api.klipy.com/api/v1/'+key+'/gifs/'+path,{cache:'no-store'});
    if(!res.ok)throw new Error(ICHUrl.explain(null,res,'Klipy').msg);
    const j=await res.json();
    const arr=(j&&j.data&&(j.data.data||j.data))||[];
    return (Array.isArray(arr)?arr:[]).map(g=>{
      const f=g.file||{};const pick=(f.md||f.sm||f.hd||{});
      const gif=(pick.gif&&pick.gif.url)||(pick.webp&&pick.webp.url)||g.url||'';
      return gif?{id:String(g.id||g.slug||gif),url:gif,title:String(g.title||'')}:null;
    }).filter(Boolean);
  }
  function body(){return pop&&pop.querySelector('.xp-body')}
  function drawGifs(){
    const b=body();if(!b)return;
    if(!gifReady()){
      b.innerHTML='<div class="xp-off"><div class="xp-off-ic" aria-hidden="true">GIF</div><b>GIF search isn’t set up on this site yet.</b>'+
        '<span>An owner can turn it on with a Klipy key and working file uploads. JPG, PNG and WEBP pictures already work from the + button.</span></div>';
      return;
    }
    if(!q){
      b.innerHTML='<div class="xp-cats">'+CATS.map(([k,l])=>'<button type="button" class="xp-cat'+(k==='favorites'?' fav':'')+'" data-cat="'+esc(k)+'"><span>'+(k==='trending'?'\u{1F4C8} ':'')+esc(l)+'</span></button>').join('')+'</div>';
      b.querySelectorAll('[data-cat]').forEach(n=>n.onclick=()=>{
        const c=n.dataset.cat;
        if(c==='favorites')return showList(Promise.resolve(favs()),'Favorites');
        if(c==='trending')return showList(klipy('trending?per_page=24'),'Trending GIFs');
        q=c;const inp=pop.querySelector('.xp-q');if(inp)inp.value=c;showList(klipy('search?q='+encodeURIComponent(c)+'&per_page=24'),c);
      });
      return;
    }
    showList(klipy('search?q='+encodeURIComponent(q)+'&per_page=24'),q);
  }
  function showList(promise,label){
    const b=body();if(!b)return;
    b.innerHTML='<div class="xp-load">Loading '+esc(label)+'…</div>';
    promise.then(list=>{
      if(!pop)return;
      if(!list.length){b.innerHTML='<div class="xp-off"><b>No GIFs found.</b></div>';return}
      b.innerHTML='<div class="xp-gifs">'+list.map((g,i)=>'<button type="button" class="xp-gif" data-i="'+i+'" title="'+esc(g.title)+'"><img loading="lazy" src="'+esc(g.url)+'" alt="'+esc(g.title)+'"></button>').join('')+'</div>';
      b.querySelectorAll('[data-i]').forEach(n=>n.onclick=()=>sendGif(list[Number(n.dataset.i)]));
    }).catch(e=>{if(b.isConnected)b.innerHTML='<div class="xp-off"><b>Could not load GIFs.</b><span>'+esc((e&&e.message)||'')+'</span></div>'});
  }
  async function sendGif(g){
    if(!g)return;
    try{
      const res=await fetch(g.url);if(!res.ok)throw new Error('GIF download failed ('+res.status+')');
      const blob=await res.blob();
      const f=new File([blob],(g.title||'gif').replace(/[^\w\- ]+/g,'').slice(0,40)+'.gif',{type:'image/gif'});
      view.pendingFiles=view.pendingFiles||[];
      FILES.add(f,view.pendingFiles,renderPreviews);
      try{const k=favKey();if(k){const a=favs().filter(x=>x.url!==g.url);a.unshift(g);localStorage.setItem(k,JSON.stringify(a.slice(0,40)))}}catch(_){}
      close();
      toast('GIF added - press Enter to send.');
    }catch(e){toast((e&&e.message)||'Could not attach that GIF.','bad')}
  }
  function drawStickers(){
    const b=body();if(!b)return;
    b.innerHTML='<div class="xp-off"><div class="xp-off-ic" aria-hidden="true">\u{1F3F7}️</div><b>No stickers yet.</b><span>Servers can upload custom emoji in Server Settings → Emoji; use them from the Emoji tab.</span></div>';
  }
  function draw(){
    if(!pop)return;
    pop.querySelectorAll('[data-xt]').forEach(n=>n.classList.toggle('active',n.dataset.xt===tab));
    const inp=pop.querySelector('.xp-q');
    if(inp){inp.placeholder=tab==='gifs'?'Search Klipy':tab==='stickers'?'Search stickers':'Find the perfect emoji';inp.disabled=tab==='gifs'&&!gifReady()}
    if(tab==='gifs')drawGifs();
    else if(tab==='stickers')drawStickers();
  }
  function open(from,which){
    if(pop&&anchor===from&&tab===which){close();return}
    close();
    anchor=from;tab=which||'gifs';q='';
    if(tab==='emoji'){openEmoji();return}
    pop=document.createElement('div');pop.className='xp-pop';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Expression picker');
    pop.innerHTML='<div class="xp-tabs">'+[['gifs','GIFs'],['stickers','Stickers'],['emoji','Emoji']].map(([k,l])=>'<button type="button" class="xp-tab" data-xt="'+k+'">'+l+'</button>').join('')+'</div>'+
      '<div class="xp-search"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/></svg><input class="xp-q" type="text" autocomplete="off" spellcheck="false" aria-label="Search"></div>'+
      '<div class="xp-body"></div>';
    document.body.appendChild(pop);place();
    pop.querySelectorAll('[data-xt]').forEach(n=>n.onclick=()=>{
      if(n.dataset.xt==='emoji'){const a=anchor;close();anchor=a;openEmoji();return}
      tab=n.dataset.xt;q='';const i=pop.querySelector('.xp-q');if(i)i.value='';draw();
    });
    let t=null;
    pop.querySelector('.xp-q').addEventListener('input',e=>{clearTimeout(t);t=setTimeout(()=>{q=e.target.value.trim();draw()},300)});
    document.addEventListener('mousedown',outside,true);
    document.addEventListener('keydown',onKey,true);
    draw();
    setTimeout(()=>{const i=pop&&pop.querySelector('.xp-q');if(i&&!i.disabled)i.focus()},0);
  }
  function openEmoji(){
    const btn=document.getElementById('emojiBtn');
    if(btn)btn.click();
  }
  window.addEventListener('resize',()=>{if(pop)place()});
  return {open,close,gifReady,isOpen:()=>!!pop};
})();

/* Composer: Discord's right-hand button group (GIF, Sticker, Emoji). The emoji button keeps its
   id and its existing handler - it is moved, not replaced. */
(function(){
  try{
    const row=document.querySelector('.composer .row');
    const emoji=document.getElementById('emojiBtn');
    const send=document.getElementById('sendBtn');
    if(!row||!emoji||document.getElementById('xpGroup'))return;
    const g=document.createElement('div');g.className='xp-group';g.id='xpGroup';
    const mk=(id,label,html,which)=>{const b=document.createElement('button');b.type='button';b.className='icon-btn xp-btn';b.id=id;b.title=label;b.setAttribute('aria-label',label);b.innerHTML=html;b.onclick=e=>{e.stopPropagation();ExprPicker.open(b,which)};return b};
    g.appendChild(mk('gifBtn','Open GIF picker','<span class="xp-gif-ic">GIF</span>','gifs'));
    g.appendChild(mk('stickerBtn','Open sticker picker','<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 3.2 19.5l6.3-6.3A10 10 0 0 0 12 2Zm-3.5 7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM12 18a5.5 5.5 0 0 1-4.7-2.6h9.4A5.5 5.5 0 0 1 12 18Z"/></svg>','stickers'));
    emoji.classList.add('xp-btn');
    g.appendChild(emoji);
    if(send)row.insertBefore(g,send);else row.appendChild(g);
  }catch(e){console.warn('[v54.11] composer buttons',e)}
})();
