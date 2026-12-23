/* js/features/embeds.js - v1.17 link embeds, like Discord's.
 *
 * Any link in a message gets a preview under it:
 *   - pictures / GIFs / videos / audio posted as links show the media itself (a message that is only that link hides the link)
 *   - YouTube, Vimeo, Twitch, TikTok, Streamable: a card with the video's still; the play button plays it right in the chat
 *   - Spotify and SoundCloud: their own players
 *   - X / Twitter posts (text, pictures, video, likes), GitHub repos / issues / people, Wikipedia articles: rich cards
 *   - GIPHY and Tenor links show the GIF, like Discord
 *   - every other site: its title, description and picture (the same "Open Graph" tags Discord reads)
 *
 * There is no backend, so each viewer's page looks the link up itself: providers with an open API are asked directly, any
 * other page is read by Jina Reader (config.js EMBEDS.reader, ~0.5 s, 20 a minute per network) with the public relays in
 * EMBEDS.pageProxies racing it, then Microlink (5 a day), then noembed. Answers are kept on this device for 3 days, so a link
 * is looked up once, and only when its message scrolls near the screen. If no service answered at all (offline, rate limit,
 * school filter) the miss is only remembered for 10 minutes; a page that really has no preview, for 6 hours.
 * v1.17.1: Instagram posts / reels and Reddit posts use those sites' own embed players.
 * Pictures from unknown sites load through an image relay (EMBEDS.imgProxy, wsrv.nl): the linked site never sees who viewed
 * the message, pictures are shrunk for slow connections, and the sensitive-image checker (js/features/safety.js) can read them.
 *
 * Like Discord: a link inside <angle brackets>, `code` or a ||spoiler|| gets no embed. Settings > Appearance > Messages
 * has "Show embeds and preview website links" and "When posted as links to chat". At most 5 embeds per message.
 * Embed text goes through the same name filter as usernames; pictures go through the same sensitive-content blur as uploads. */
(function(){
'use strict';
const ICH=window.ICH,Chat=ICH.Chat;if(!Chat)return;
const {esc,icon}=ICH,S=()=>ICH.Store,A=ICH.actions;
const DEF={on:true,max:5,
  imgProxy:'https://wsrv.nl/?url={u}&w={w}&we&default={u}',
  reader:'https://r.jina.ai/{raw}',
  pageProxies:['https://api.allorigins.win/get?url={u}'],
  microlink:'https://api.microlink.io/?url={u}',
  noembed:'https://noembed.com/embed?url={u}'};
const C=()=>Object.assign({},DEF,(ICH.CONFIG||{}).EMBEDS||{});
const ap=()=>{try{return ICH.appearance()}catch(_){return {}}};
const cardsOn=()=>C().on!==false&&ap().showEmbeds!==false;
const mediaOn=()=>C().on!==false&&ap().showLinkMedia!==false;

/* ================= text helpers ================= */
const NAME_RX=(()=>{try{const F=ICH.FILTER_SRC;return F&&F.name?new RegExp(F.name,'gi'):null}catch(_){return null}})();
const clean=(s,n)=>{s=String(s==null?'':s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f‪-‮⁦-⁩]/g,'').replace(/\n{3,}/g,'\n\n').trim();
  if(NAME_RX)s=s.replace(NAME_RX,x=>'•'.repeat(Math.min(6,x.length)));if(n&&s.length>n)s=s.slice(0,n-1).replace(/\s+\S*$/,'')+'…';return s};
const hexColor=c=>{c=String(c||'').trim();return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)?c:''};
const httpsUrl=v=>{if(!v)return '';try{const u=new URL(String(v));if(!/^https?:$/.test(u.protocol))return '';if(u.protocol==='http:')u.protocol='https:';return u.href}catch(_){return ''}};
const num=n=>{n=+n||0;return n>=1e6?(n/1e6).toFixed(n>=1e7?0:1).replace(/\.0$/,'')+'M':n>=1e4?(n/1e3).toFixed(n>=1e5?0:1).replace(/\.0$/,'')+'K':n.toLocaleString()};
const EXT_ICON='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15 2a1 1 0 1 0 0 2h3.59l-8.3 8.3a1 1 0 1 0 1.42 1.4L20 5.42V9a1 1 0 1 0 2 0V3a1 1 0 0 0-1-1h-6Z"/><path fill="currentColor" d="M5 4a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-6a1 1 0 1 0-2 0v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6a1 1 0 1 0 0-2H5Z"/></svg>';
const PLAY_ICON='<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.6-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z"/></svg>';

/* ================= which links a message has ================= */
/* same rules as the link styling in ICH.md (util.js): trailing punctuation isn't part of the link */
function trimUrl(u){for(;;){const t=/[.,:;!?'"]$/.exec(u);if(t){u=u.slice(0,-1);continue}
  if(/[)\]]$/.test(u)){const o=u.slice(-1)===')'?'(':'[',c=u.slice(-1);if(u.split(o).length<u.split(c).length){u=u.slice(0,-1);continue}}break}return u}
const INV_RX=/#\/invite\/[A-Za-z0-9_-]{4,40}/;
const urlMemo=new Map();
function urlsOf(text){text=String(text||'');if(text.indexOf('http')<0)return [];if(urlMemo.has(text))return urlMemo.get(text);
  const t=text.replace(/```[\s\S]*?```/g,' ').replace(/`[^`\n]*`/g,' ').replace(/\|\|[\s\S]*?\|\|/g,' ');
  const out=[],seen=new Set(),rx=/<(https?:\/\/[^\s>]+)>|(https?:\/\/[^\s<]+)/g;let m;
  while((m=rx.exec(t))&&out.length<C().max){if(m[1])continue;const u=trimUrl(m[2]);let x;try{x=new URL(u)}catch(_){continue}
    if(!/^https?:$/.test(x.protocol)||x.username||x.password||INV_RX.test(u))continue;
    try{if(location.host&&x.host===location.host)continue}catch(_){}
    if(seen.has(x.href))continue;seen.add(x.href);out.push(x.href)}
  if(urlMemo.size>800)urlMemo.clear();urlMemo.set(text,out);return out}

/* ================= what kind of link it is ================= */
const ID11=/^[A-Za-z0-9_-]{11}$/;
const TWITCH_SKIP=/^(directory|p|settings|downloads|jobs|turbo|store|search|login|signup|subscriptions|inventory|wallet|drops|friends|following|prime|videos|products|team|broadcast|moderator|popout|bits|creatorcamp)$/i;
const GH_SKIP=/^(settings|orgs|organizations|marketplace|topics|explore|features|pricing|login|join|signup|sponsors|about|enterprise|collections|trending|notifications|new|search|apps|codespaces|pulls|issues|readme|team|security|customer-stories|contact|site|watching|stars|dashboard|logout|account|copilot|events|discussions|solutions|resources|premium-support|github-copilot)$/i;
function ytStart(q){const t=q.get('t')||q.get('start')||'';if(/^\d+$/.test(t))return +t;const m=/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);return m&&t?(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0):0}
const detMemo=new Map();
function detect(raw){if(detMemo.has(raw))return detMemo.get(raw);const d=detect0(raw);if(detMemo.size>800)detMemo.clear();detMemo.set(raw,d);return d}
function detect0(raw){let x;try{x=new URL(raw)}catch(_){return null}
  const host=x.hostname.toLowerCase(),h=host.replace(/^(www|m|mobile)\./,''),p=x.pathname,q=x.searchParams,seg=p.split('/').filter(Boolean);
  const ext=((/\.([a-z0-9]{2,5})$/i.exec(p)||[])[1]||'').toLowerCase();
  /* media posted as a link */
  if(h==='i.imgur.com'&&ext==='gifv')return {t:'gifv',src:raw.replace(/\.gifv(?=$|[?#])/i,'.mp4'),orig:raw};
  if(/^(png|jpe?g|gif|webp|avif|bmp|apng|svg|jfif)$/.test(ext))return {t:'img',src:raw,gif:ext==='gif'};
  if(/^(mp4|webm|mov|m4v|ogv)$/.test(ext))return {t:'vid',src:raw};
  if(/^(mp3|ogg|oga|wav|m4a|flac|aac|opus)$/.test(ext))return {t:'aud',src:raw};
  /* YouTube */
  if(/^(youtube\.com|music\.youtube\.com|youtube-nocookie\.com)$/.test(h)||h==='youtu.be'){
    let id='';if(h==='youtu.be')id=seg[0]||'';else if(seg[0]==='watch')id=q.get('v')||'';else if(/^(shorts|embed|live|v|e)$/.test(seg[0]||''))id=seg[1]||'';
    const list=q.get('list')||'';
    if(ID11.test(id))return {t:'yt',id,start:ytStart(q),short:seg[0]==='shorts'};
    if(seg[0]==='playlist'&&/^[A-Za-z0-9_-]{10,64}$/.test(list))return {t:'yt',list};
    return {t:'page'}}
  /* Vimeo */
  if(h==='vimeo.com'||h==='player.vimeo.com'){const i=seg.findIndex(s=>/^\d{5,12}$/.test(s));if(i>=0){const nx=seg[i+1];return {t:'vimeo',id:seg[i],hash:nx&&/^[0-9a-f]{6,20}$/i.test(nx)?nx:(q.get('h')||'')}}return {t:'page'}}
  /* Twitch */
  if(h==='clips.twitch.tv'&&/^[A-Za-z0-9_-]{4,100}$/.test(seg[0]||''))return {t:'twitch',clip:seg[0]};
  if(h==='twitch.tv'){if(seg[1]==='clip'&&/^[A-Za-z0-9_-]{4,100}$/.test(seg[2]||''))return {t:'twitch',clip:seg[2]};
    if(seg[0]==='videos'&&/^\d+$/.test(seg[1]||''))return {t:'twitch',video:seg[1]};
    if(seg.length===1&&/^[A-Za-z0-9_]{3,25}$/.test(seg[0])&&!TWITCH_SKIP.test(seg[0]))return {t:'twitch',channel:seg[0].toLowerCase()};return {t:'page'}}
  /* TikTok */
  if(h==='tiktok.com'){const i=seg.indexOf('video');if(i>=0&&/^\d{8,24}$/.test(seg[i+1]||''))return {t:'tiktok',id:seg[i+1]};return {t:'page'}}
  /* Streamable */
  if(h==='streamable.com'&&/^[a-z0-9]{4,12}$/i.test(seg[seg[0]==='e'||seg[0]==='o'?1:0]||'')&&seg.length<=2)return {t:'streamable',id:seg[seg[0]==='e'||seg[0]==='o'?1:0]};
  /* Spotify / SoundCloud: their own players */
  if(h==='open.spotify.com'){const s=seg[0]&&/^intl-/.test(seg[0])?seg.slice(1):seg;if(/^(track|album|playlist|episode|show|artist)$/.test(s[0]||'')&&/^[A-Za-z0-9]{22}$/.test(s[1]||''))return {t:'spotify',kind:s[0],id:s[1]};return {t:'page'}}
  if(h==='soundcloud.com'&&seg.length>=2&&!/^(discover|stream|search|you|upload|settings|pages|charts|jobs|terms-of-use|messages|notifications)$/.test(seg[0]))return {t:'sc',sets:seg[1]==='sets'};
  /* Instagram posts / reels, Reddit posts: their own embed players */
  if(h==='instagram.com'){const i=seg.findIndex(x=>/^(p|reel|reels|tv)$/.test(x));if(i>=0&&/^[A-Za-z0-9_-]{5,40}$/.test(seg[i+1]||''))return {t:'ig',kind:seg[i]==='p'||seg[i]==='tv'?'p':'reel',id:seg[i+1]};return {t:'page'}}
  if(/^(reddit\.com|old\.reddit\.com|new\.reddit\.com|np\.reddit\.com)$/.test(h)&&seg[0]==='r'&&seg[2]==='comments'&&/^[A-Za-z0-9_]{2,21}$/.test(seg[1]||'')&&/^[a-z0-9]{4,10}$/.test(seg[3]||''))return {t:'reddit',sub:seg[1],id:seg[3]};
  /* X / Twitter */
  if(/^(twitter\.com|x\.com|fxtwitter\.com|vxtwitter\.com|fixupx\.com|fixvx\.com|twittpr\.com|nitter\.net)$/.test(h)){const i=seg.findIndex(s=>s==='status'||s==='statuses');
    if(i>=1&&/^\d{1,25}$/.test(seg[i+1]||''))return {t:'x',user:/^[A-Za-z0-9_]{1,15}$/.test(seg[i-1])?seg[i-1]:'i',id:seg[i+1]};return {t:'page'}}
  /* GitHub */
  if(h==='github.com'&&seg.length&&!GH_SKIP.test(seg[0])&&/^[A-Za-z0-9-]{1,39}$/.test(seg[0])){
    if(seg.length===1)return {t:'gh',user:seg[0]};
    if(/^[A-Za-z0-9._-]{1,100}$/.test(seg[1])){const repo=seg[1].replace(/\.git$/,'');
      if(seg.length===2)return {t:'gh',owner:seg[0],repo};
      if((seg[2]==='issues'||seg[2]==='pull')&&/^\d+$/.test(seg[3]||'')&&seg.length<=5)return {t:'gh',owner:seg[0],repo,num:seg[3]}}
    return {t:'page'}}
  /* Wikipedia */
  {const w=/^([a-z-]{2,12})\.(?:m\.)?wikipedia\.org$/.exec(host);if(w&&seg[0]==='wiki'&&seg[1]&&!/^(Special|File|Talk|User|Wikipedia|Help|Category|Portal|Template):/i.test(decodeURIComponent(seg[1])))return {t:'wiki',lang:w[1],title:seg.slice(1).join('/')}}
  /* GIPHY / Tenor */
  if(h==='giphy.com'&&(seg[0]==='gifs'||seg[0]==='embed'||seg[0]==='stickers')&&seg[1]){const id=seg[1].split('-').pop();if(/^[A-Za-z0-9]{6,40}$/.test(id))return {t:'img',src:'https://i.giphy.com/media/'+id+'/giphy.gif',gif:true,orig:raw}}
  if(h==='tenor.com'&&/^view$/.test(seg[0]||seg[1]||''))return {t:'page',gifv:true};
  return {t:'page'}}

/* ================= remembered answers (this device) ================= */
const CK='ich-emb-v2',OK_TTL=3*864e5,NO_TTL=6*36e5,SOFT_TTL=10*6e4;/* v2: drops misses remembered by 1.17.0 */
try{localStorage.removeItem('ich-emb-v1')}catch(_){}
let cache=(()=>{try{const v=JSON.parse(localStorage.getItem(CK)||'{}');return v&&typeof v==='object'?v:{}}catch(_){return {}}})();
let saveT=0;const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{const k=Object.keys(cache);if(k.length>350)k.sort((a,b)=>cache[a][0]-cache[b][0]).slice(0,k.length-300).forEach(x=>delete cache[x]);
  try{localStorage.setItem(CK,JSON.stringify(cache))}catch(_){cache={};try{localStorage.removeItem(CK)}catch(__){}}},800)};
function cget(u){const e=cache[u];if(!e)return undefined;const age=Date.now()-e[0];if(age>(e[1]?OK_TTL:(e[2]||NO_TTL))||age<0){delete cache[u];return undefined}return e[1]||null}
function cput(u,d,ttl){cache[u]=d?[Date.now(),d]:[Date.now(),0,ttl||NO_TTL];save()}
/* did any service actually answer for this link? (if not, the miss is retried in 10 minutes) */
const heard=new Set();

/* ================= looking links up ================= */
const svcDown={};/* a relay that keeps failing is skipped for a while */
const down=k=>{const t=svcDown[k];return t&&t.until>Date.now()};
const hurt=(k,long)=>{const t=svcDown[k]||(svcDown[k]={n:0,until:0});t.n++;if(long||t.n>=3){t.until=Date.now()+(long?6*36e5:10*6e4);t.n=0}};
const healed=k=>{if(svcDown[k])svcDown[k].n=0};
try{const ml=+localStorage.getItem('ich-emb-ml')||0;if(ml>Date.now())svcDown.microlink={n:0,until:ml}}catch(_){}
async function get(url,ms,headers){const ctl='AbortController' in window?new AbortController():null,t=ctl&&setTimeout(()=>ctl.abort(),ms||9000);
  try{return await fetch(url,{signal:ctl?ctl.signal:undefined,credentials:'omit',referrerPolicy:'no-referrer',headers:headers||{}})}finally{if(t)clearTimeout(t)}}
/* forUrl: the link being looked up, to note that a provider answered for it */
async function getJSON(url,ms,forUrl){const r=await get(url,ms);if(forUrl&&r.status!==429&&r.status<500)heard.add(forUrl);if(!r.ok)throw Object.assign(new Error('HTTP '+r.status),{status:r.status});return r.json()}
const fill=(tpl,u)=>tpl.split('{u}').join(encodeURIComponent(u));
const BOT_PAGE=/^(just a moment|attention required|access denied|forbidden|403|404|not found|are you a robot|verify you are human|please wait|security check|one more step|robot check|error)\b/i;
function parseHtml(html,base){const doc=new DOMParser().parseFromString(String(html).slice(0,900000),'text/html');
  const meta=(...names)=>{for(const n of names){const el=doc.querySelector('meta[property="'+n+'"]')||doc.querySelector('meta[name="'+n+'"]');const v=el&&el.getAttribute('content');if(v&&v.trim())return v.trim()}return ''};
  const abs=v=>{if(!v)return '';try{return httpsUrl(new URL(v,base).href)}catch(_){return ''}};
  const title=meta('og:title','twitter:title')||((doc.querySelector('title')||{}).textContent||'').trim();
  const d={site:meta('og:site_name','application-name','apple-mobile-web-app-title'),title,desc:meta('og:description','twitter:description','description'),
    color:hexColor(meta('theme-color')),url:abs(meta('og:url'))||base};
  const au=meta('author','article:author','twitter:creator');if(au&&!/^https?:/.test(au))d.author=au;
  const img=abs(meta('og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src'));
  if(img){const w=+meta('og:image:width')||0,hh=+meta('og:image:height')||0,card=meta('twitter:card');d.img={u:img,w,h:hh};d.big=card==='summary_large_image'||card==='player'||(!card&&w>=600&&hh>=300)}
  const vid=abs(meta('og:video:secure_url','og:video:url','og:video')),vt=meta('og:video:type');if(vid&&/^video\/(mp4|webm)$/i.test(vt||'video/mp4')&&/\.(mp4|webm)(\?|$)/i.test(vid))d.vid=vid;
  if(!d.title&&!d.desc&&!d.img)return null;if(BOT_PAGE.test(d.title)&&!d.img)return null;return d}
async function viaRelays(url){const list=(C().pageProxies||[]).filter(Boolean);
  for(const tpl of list){if(down(tpl))continue;
    try{const r=await get(fill(tpl,url),7000);if(r.status===429){hurt(tpl,true);continue}if(!r.ok){continue}
      let txt=await r.text(),base=url;
      if(/^\s*\{/.test(txt)){try{const j=JSON.parse(txt);if(j&&typeof j.contents==='string'){txt=j.contents;base=(j.status&&j.status.url)||url;if(j.status&&j.status.http_code>=400)continue}}catch(_){}}
      healed(tpl);heard.add(url);
      if(/^data:image\//.test(txt))return {only:'img'};
      const d=parseHtml(txt,httpsUrl(base)||url);if(d)return d}
    catch(e){hurt(tpl)}}
  return null}
async function viaMicrolink(url){const tpl=C().microlink;if(!tpl||down('microlink'))return null;
  try{const r=await get(fill(tpl,url),12000);
    if(r.status===429){const until=Date.now()+6*36e5;svcDown.microlink={n:0,until};try{localStorage.setItem('ich-emb-ml',String(until))}catch(_){}return null}
    const j=await r.json();if(j)heard.add(url);if(!j||j.status!=='success'||!j.data)return null;const x=j.data;
    if(x.title&&BOT_PAGE.test(x.title)&&!x.image)return null;
    const d={site:x.publisher||'',title:x.title||'',desc:x.description||'',author:x.author||'',url:httpsUrl(x.url)||url};
    if(x.image&&x.image.url){d.img={u:httpsUrl(x.image.url),w:+x.image.width||0,h:+x.image.height||0};d.big=d.img.w>=600&&d.img.h>=300}
    if(x.video&&x.video.url&&/\.(mp4|webm)(\?|$)/i.test(x.video.url))d.vid=httpsUrl(x.video.url);
    return d.title||d.desc||(d.img&&d.img.u)?d:null}catch(e){hurt('microlink');return null}}
async function viaNoembed(url){const tpl=C().noembed;if(!tpl||down('noembed'))return null;
  try{const j=await getJSON(fill(tpl,url),8000);healed('noembed');if(j&&!j.error)heard.add(url);if(!j||j.error||!j.title&&!j.thumbnail_url)return null;
    return {site:j.provider_name||'',siteUrl:httpsUrl(j.provider_url),title:j.title||'',author:j.author_name||'',authorUrl:httpsUrl(j.author_url),url:httpsUrl(j.url)||url,
      img:j.thumbnail_url?{u:httpsUrl(j.thumbnail_url),w:+j.thumbnail_width||0,h:+j.thumbnail_height||0}:null}}catch(e){hurt('noembed');return null}}
function probeImg(url){return new Promise(res=>{const im=new Image(),t=setTimeout(()=>{im.src='';res(null)},7000);im.referrerPolicy='no-referrer';
  im.onload=()=>{clearTimeout(t);res(im.naturalWidth>1?{only:'img',w:im.naturalWidth,h:im.naturalHeight}:null)};im.onerror=()=>{clearTimeout(t);res(null)};im.src=url})}
/* Jina Reader: opens the page and returns all its <meta> tags as JSON (works for most sites, including ones that need JavaScript) */
async function viaReader(url){const tpl=C().reader;if(!tpl||down('reader'))return null;
  try{const r=await get(tpl.split('{raw}').join(url).split('{u}').join(encodeURIComponent(url)),12000,{'Accept':'application/json','X-Return-Format':'text','X-Retain-Images':'none','X-Timeout':'10'});
    if(r.status===429){svcDown.reader={n:0,until:Date.now()+9e4};return null}if(!r.ok){hurt('reader');return null}
    const j=await r.json(),x=j&&j.data;healed('reader');if(!x)return null;heard.add(url);if(+x.httpStatus>=400&&!x.metadata)return null;
    const md={};Object.keys(x.metadata||{}).forEach(k=>{md[k.toLowerCase()]=x.metadata[k]});
    const v=(...ks)=>{for(const k of ks){let y=md[k];if(Array.isArray(y))y=y[0];if(typeof y==='string'&&y.trim())return y.trim()}return ''};
    const base=httpsUrl(x.finalUrl||x.url)||url,abs=y=>{if(!y)return '';try{return httpsUrl(new URL(y,base).href)}catch(_){return ''}};
    const d={site:v('og:site_name','application-name','apple-mobile-web-app-title'),title:v('og:title','twitter:title')||String(x.title||'').trim(),
      desc:v('og:description','twitter:description','description')||String(x.description||'').trim(),color:hexColor(v('theme-color')),url:abs(v('og:url'))||base};
    const au=v('author','article:author');if(au&&!/^https?:/.test(au))d.author=au;
    const img=abs(v('og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src'));
    if(img){const w=+v('og:image:width')||0,hh=+v('og:image:height')||0,card=v('twitter:card');d.img={u:img,w,h:hh};d.big=card==='summary_large_image'||card==='player'||(!card&&w>=600&&hh>=300)}
    const vid=abs(v('og:video:secure_url','og:video:url','og:video')),vt=v('og:video:type');if(vid&&/^video\/(mp4|webm)$/i.test(vt||'video/mp4')&&/\.(mp4|webm)(\?|$)/i.test(vid))d.vid=vid;
    if(!d.title&&!d.desc&&!d.img)return null;if(BOT_PAGE.test(d.title)&&!d.img)return null;return d}catch(e){hurt('reader');return null}}
/* the first service with a real answer wins */
const firstOf=ps=>new Promise(res=>{let left=ps.length;if(!left)res(null);ps.forEach(p=>Promise.resolve(p).then(v=>{if(v){res(v);res=()=>{}}},()=>{}).finally(()=>{if(--left===0)res(null)}))});
async function page(url,spec){
  return (await firstOf([viaReader(url),new Promise(r=>setTimeout(r,1200)).then(()=>viaRelays(url))]))||(await viaMicrolink(url))||(await viaNoembed(url))||(spec&&spec.t==='page'&&!spec.gifv?await probeImg(url):null)}

/* provider lookups (open APIs that allow pages to read them) */
const R={
  async yt(url){const d=await viaNoembed(url);if(d)return d;
    try{const j=await getJSON('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(url),7000,url);return {title:j.title,author:j.author_name,authorUrl:httpsUrl(j.author_url)}}catch(_){return null}},
  async vimeo(url){try{const j=await getJSON('https://vimeo.com/api/oembed.json?url='+encodeURIComponent(url),8000,url);
      return {title:j.title,author:j.author_name,authorUrl:httpsUrl(j.author_url),img:j.thumbnail_url?{u:httpsUrl(j.thumbnail_url),w:+j.thumbnail_width||0,h:+j.thumbnail_height||0}:null,desc:j.description||''}}catch(_){return viaNoembed(url)}},
  async tiktok(url){try{const j=await getJSON('https://www.tiktok.com/oembed?url='+encodeURIComponent(url),8000,url);
      return {title:j.title,author:j.author_name,authorUrl:httpsUrl(j.author_url),img:j.thumbnail_url?{u:httpsUrl(j.thumbnail_url),w:+j.thumbnail_width||0,h:+j.thumbnail_height||0}:null}}catch(_){return (await viaNoembed(url))||page(url)}},
  async x(url,s){
    try{const j=await getJSON('https://api.fxtwitter.com/'+s.user+'/status/'+s.id,8000,url),t=j&&j.tweet;if(!t)throw 0;const a=t.author||{},md=t.media||{};
      return {tw:1,text:t.text||'',name:a.name||'',handle:a.screen_name||s.user,avatar:httpsUrl(a.avatar_url),at:(+t.created_timestamp||0)*1000,likes:+t.likes||0,rts:+t.retweets||0,replies:+t.replies||0,
        photos:(md.photos||[]).slice(0,4).map(p=>({u:httpsUrl(p.url),w:+p.width||0,h:+p.height||0})),
        video:(md.videos||[])[0]?{u:httpsUrl(md.videos[0].url),poster:httpsUrl(md.videos[0].thumbnail_url),w:+md.videos[0].width||0,h:+md.videos[0].height||0}:null,
        quote:t.quote?{name:(t.quote.author||{}).name||'',handle:(t.quote.author||{}).screen_name||'',text:t.quote.text||''}:null}}catch(_){}
    try{const t=await getJSON('https://api.vxtwitter.com/'+s.user+'/status/'+s.id,8000,url);if(!t||!t.text&&!t.media_extended)throw 0;const me=t.media_extended||[];
      const v=me.find(x=>x.type==='video'||x.type==='gif');
      return {tw:1,text:t.text||'',name:t.user_name||'',handle:t.user_screen_name||s.user,avatar:httpsUrl(t.user_profile_image_url),at:(+t.date_epoch||0)*1000,likes:+t.likes||0,rts:+t.retweets||0,replies:+t.replies||0,
        photos:me.filter(x=>x.type==='image').slice(0,4).map(p=>({u:httpsUrl(p.url),w:+(p.size||{}).width||0,h:+(p.size||{}).height||0})),
        video:v?{u:httpsUrl(v.url),poster:httpsUrl(v.thumbnail_url),w:+(v.size||{}).width||0,h:+(v.size||{}).height||0}:null}}catch(_){}
    return null},
  async gh(url,s){const api='https://api.github.com/';
    try{if(s.user){const u=await getJSON(api+'users/'+s.user,8000,url);return {site:'GitHub',title:u.name?u.name+' ('+u.login+')':u.login,desc:u.bio||'',thumb:httpsUrl(u.avatar_url),
          foot:[u.public_repos!=null?num(u.public_repos)+' repositories':'',u.followers!=null?num(u.followers)+' followers':''].filter(Boolean).join(' · ')}}
      if(s.num){const i=await getJSON(api+'repos/'+s.owner+'/'+s.repo+'/issues/'+s.num,8000,url),pr=!!i.pull_request;
        return {site:'GitHub',title:(pr?'Pull request':'Issue')+' #'+i.number+': '+(i.title||''),desc:i.body||'',author:(i.user||{}).login||'',authorIcon:httpsUrl((i.user||{}).avatar_url),authorUrl:httpsUrl((i.user||{}).html_url),
          foot:s.owner+'/'+s.repo+' · '+(i.state==='open'?'Open':pr&&i.pull_request.merged_at?'Merged':'Closed'),at:Date.parse(i.created_at)||0,color:i.state==='open'?'#1f883d':pr?'#8250df':'#cf222e'}}
      const r=await getJSON(api+'repos/'+s.owner+'/'+s.repo,8000,url);
      return {site:'GitHub',title:'GitHub - '+r.full_name+(r.description?': '+r.description:''),desc:r.description||'',img:{u:'https://opengraph.githubassets.com/1/'+r.full_name,w:1200,h:600},big:1,
        foot:['★ '+num(r.stargazers_count),r.forks_count?'⑂ '+num(r.forks_count):'',r.language||''].filter(Boolean).join(' · ')}}
    catch(_){return page(url)}},
  async wiki(url,s){try{const j=await getJSON('https://'+s.lang+'.wikipedia.org/api/rest_v1/page/summary/'+s.title,8000,url);if(!j||!j.title)throw 0;
      return {site:'Wikipedia',title:j.title,desc:j.extract||j.description||'',thumb:j.thumbnail?httpsUrl(j.thumbnail.source):''}}catch(_){return page(url)}}};
function lookup(url,s){switch(s.t){case 'yt':return R.yt(url);case 'vimeo':return R.vimeo(url);case 'tiktok':return R.tiktok(url);case 'x':return R.x(url,s);case 'gh':return R.gh(url,s);
  case 'wiki':return R.wiki(url,s);case 'twitch':case 'streamable':case 'page':return page(url,s);default:return Promise.resolve(null)}}
const NEEDS=new Set(['yt','vimeo','tiktok','x','gh','wiki','twitch','streamable','page']);
/* keep only what an embed shows (cached on this device) */
function tidy(d){if(!d)return null;const o={};
  ['site','title','desc','author','foot'].forEach(k=>{if(d[k])o[k]=clean(d[k],k==='desc'?(d.tw?600:350):k==='title'?256:128)});
  ['url','siteUrl','authorUrl','authorIcon','thumb','avatar','vid'].forEach(k=>{const v=httpsUrl(d[k]);if(v)o[k]=v});
  if(d.color)o.color=hexColor(d.color);if(d.img&&httpsUrl(d.img.u))o.img={u:httpsUrl(d.img.u),w:+d.img.w||0,h:+d.img.h||0};if(d.big)o.big=1;if(d.only)o.only=d.only;
  if(d.tw){o.tw=1;o.text=clean(d.text,1200);o.name=clean(d.name,64);o.handle=String(d.handle||'').replace(/[^A-Za-z0-9_]/g,'').slice(0,15);o.at=+d.at||0;o.likes=+d.likes||0;o.rts=+d.rts||0;o.replies=+d.replies||0;
    o.photos=(d.photos||[]).filter(p=>p.u).slice(0,4);if(d.video&&d.video.u)o.video={u:d.video.u,poster:httpsUrl(d.video.poster),w:+d.video.w||0,h:+d.video.h||0};
    if(d.quote&&d.quote.text)o.quote={name:clean(d.quote.name,64),handle:String(d.quote.handle||'').replace(/[^A-Za-z0-9_]/g,'').slice(0,15),text:clean(d.quote.text,300)}}
  if(d.at)o.at=+d.at||0;if(d.w)o.w=d.w;if(d.h)o.h=d.h;return o}

/* only links whose message is near the screen are looked up, two at a time */
const busy=new Set(),queue=[];let running=0,redrawT=0;
const redraw=()=>{if(redrawT)return;redrawT=setTimeout(()=>{redrawT=0;ICH.refresh&&ICH.refresh(['messages'])},120)};
function want(url){if(cget(url)!==undefined||busy.has(url))return;busy.add(url);queue.push(url);pump()}
async function pump(){while(running<2&&queue.length){const url=queue.pop();running++;
  (async()=>{let d=null;heard.delete(url);try{const s=detect(url)||{t:'page'};d=tidy(await lookup(url,s))}catch(e){d=null}
    cput(url,d,heard.has(url)?NO_TTL:SOFT_TTL);heard.delete(url);busy.delete(url);running--;redraw();pump()})()}}
const io='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);const u=e.target.getAttribute('data-eneed');if(u)want(u)}),{rootMargin:'600px 0px'}):null;
function watch(root){(root.matches&&root.matches('[data-eneed]')?[root]:[]).concat([...(root.querySelectorAll?root.querySelectorAll('[data-eneed]'):[])]).forEach(el=>{if(el.__ew)return;el.__ew=1;if(io)io.observe(el);else want(el.getAttribute('data-eneed'))})}
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1)watch(n)}).observe(document.documentElement,{childList:true,subtree:true});

/* ================= pictures ================= */
/* trusted picture hosts load directly; anything else through the image relay (falls back to the original if the relay fails) */
const DIRECT=/(^|\.)(ytimg\.com|ggpht\.com|giphy\.com|tenor\.com|twimg\.com|githubusercontent\.com|githubassets\.com|wikimedia\.org|vimeocdn\.com|scdn\.co|sndcdn\.com|jtvnw\.net|tiktokcdn\.com|tiktokcdn-us\.com|imgur\.com|discordapp\.(com|net)|wsrv\.nl)$/i;
function prox(u,w){const tpl=C().imgProxy;if(!tpl||!u)return u;let h='';try{h=new URL(u).hostname}catch(_){return u}if(DIRECT.test(h))return u;
  return tpl.split('{u}').join(encodeURIComponent(u)).split('{w}').join(String(w||800))}
/* a version the sensitive-image checker can read (it needs CORS) */
const checkSrc=u=>{const tpl=C().imgProxy;return tpl?tpl.split('{u}').join(encodeURIComponent(u)).split('{w}').join('320').replace(/&default=[^&]*/,''):u};
document.addEventListener('error',e=>{const im=e.target;if(!im||im.tagName!=='IMG'||!im.hasAttribute('data-eorig'))return;const o=im.getAttribute('data-eorig');
  if(o&&im.getAttribute('src')!==o&&!im.__e){im.__e=1;im.src=o;return}const box=im.closest('.emb-only,.emb-thumb,.emb-media,.emb-ph,.emb-tav,.emb-aic');if(box)box.classList.add('emb-dead')},true);
const imgTag=(u,w,cls,alt)=>{const p=prox(u,w);return '<img'+(cls?' class="'+cls+'"':'')+' src="'+esc(p)+'"'+(p!==u?' data-eorig="'+esc(u)+'"':'')+' alt="'+esc(alt||'')+'" loading="lazy" decoding="async" referrerpolicy="no-referrer">'};
/* the sensitive-content blur, same as uploaded pictures */
function sensState(m,i,u,trusted){const SF=ICH.Safety;if(!SF||!m)return 'ok';let on=true;try{on=S().pref('privacy.blur',true)!==false}catch(_){}if(!on)return 'ok';
  if(SF.shown&&SF.shown.has(m.id+':e'+i))return 'ok';if(m.flag==='c')return 'ok';if(m.flag==='n'||m.flag==='d')return 'nsfw';
  if(trusted)return SF.sensitiveText&&SF.sensitiveText(m.text)?'nsfw':'ok';
  return SF.state(m,'e'+i,checkSrc(u))}
const cover=(st,m,i)=>st==='ok'?'':'<span class="sens-cover"'+(st==='pending'?'':' data-act="embUnblur"')+' data-mid="'+esc(m.id)+'" data-i="'+i+'"><span class="sens-pill">'+icon(st==='pending'?'eye':'eyeoff',16)+(st==='pending'?'Checking image…':'Sensitive content')+'</span>'+(st==='pending'?'':'<small>Click to show</small>')+'</span>';
const sensCls=st=>st==='ok'?'':' esens esens-'+st;

/* ================= drawing ================= */
const A_=(u,cls,inner)=>'<a'+(cls?' class="'+cls+'"':'')+' href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+inner+'</a>';
const playing=new Map();/* ek -> iframe src, for videos playing in the chat */
const IFRAME_OK=/^https:\/\/(www\.instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+\/embed\/|embed\.reddit\.com\/r\/|www\.youtube\.com\/embed\/|player\.vimeo\.com\/video\/|clips\.twitch\.tv\/embed\?|player\.twitch\.tv\/\?|www\.tiktok\.com\/player\/v1\/|streamable\.com\/e\/|open\.spotify\.com\/embed\/|w\.soundcloud\.com\/player\/\?)/;
const frame=(src,cls,h)=>IFRAME_OK.test(src)?'<iframe class="'+cls+'" src="'+esc(src)+'"'+(h?' style="height:'+h+'px"':'')+' allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>':'';
const live=(ek,src)=>'<div class="emb-live" data-ek="'+esc(ek)+'">'+frame(src,'emb-if')+'</div>';
function twitchParents(){const s=new Set();const add=x=>{try{const h=new URL(x).hostname;if(h)s.add(h)}catch(_){}};try{if(location.hostname)s.add(location.hostname)}catch(_){}
  try{[...(location.ancestorOrigins||[])].forEach(add)}catch(_){}try{if(document.referrer)add(document.referrer)}catch(_){}if(!s.size)s.add('localhost');return [...s].map(h=>'parent='+encodeURIComponent(h)).join('&')}
function playSrc(s){switch(s.t){
  case 'yt':return s.list?'https://www.youtube.com/embed/videoseries?list='+encodeURIComponent(s.list)+'&autoplay=1':'https://www.youtube.com/embed/'+s.id+'?autoplay=1&rel=0'+(s.start?'&start='+s.start:'');
  case 'vimeo':return 'https://player.vimeo.com/video/'+s.id+'?autoplay=1'+(s.hash?'&h='+encodeURIComponent(s.hash):'');
  case 'twitch':return s.clip?'https://clips.twitch.tv/embed?clip='+encodeURIComponent(s.clip)+'&autoplay=true&'+twitchParents():'https://player.twitch.tv/?'+(s.video?'video=v'+s.video:'channel='+encodeURIComponent(s.channel))+'&autoplay=true&'+twitchParents();
  case 'tiktok':return 'https://www.tiktok.com/player/v1/'+s.id+'?autoplay=1&rel=0';
  case 'streamable':return 'https://streamable.com/e/'+s.id+'?autoplay=1';
  default:return ''}}
const PROV={yt:['YouTube','https://www.youtube.com','#ff0000'],vimeo:['Vimeo','https://vimeo.com','#00adef'],twitch:['Twitch','https://www.twitch.tv','#9146ff'],tiktok:['TikTok','https://www.tiktok.com','#ff0050'],streamable:['Streamable','https://streamable.com','#0f90fa']};
/* the card: provider, author, title, description, small picture on the right, big media underneath, footer */
function card(o){const thumb=o.thumb||'';
  return '<article class="emb'+(thumb?' has-thumb':'')+(o.cls?' '+o.cls:'')+'"'+(o.color?' style="--ec:'+o.color+'"':'')+(o.need?' data-eneed="'+esc(o.need)+'"':'')+'><div class="emb-grid"><div class="emb-main">'+
    (o.site?'<div class="emb-site">'+(o.siteUrl?A_(o.siteUrl,'',esc(o.site)):esc(o.site))+'</div>':'')+
    (o.author?'<div class="emb-author">'+(o.authorIcon?'<span class="emb-aic">'+imgTag(o.authorIcon,48,'','')+'</span>':'')+(o.authorUrl?A_(o.authorUrl,'',esc(o.author)):'<span>'+esc(o.author)+'</span>')+'</div>':'')+
    (o.title?'<div class="emb-title">'+(o.url?A_(o.url,'emb-tl',esc(o.title)):esc(o.title))+'</div>':'')+
    (o.desc?'<div class="emb-desc">'+o.desc+'</div>':'')+(o.inner||'')+'</div>'+thumb+'</div>'+(o.media||'')+
    (o.foot?'<div class="emb-foot">'+(o.footIcon||'')+'<span>'+o.foot+'</span></div>':'')+'</article>'}
const descHtml=t=>{t=String(t||'');let out='',last=0,m;const rx=/https?:\/\/[^\s<>"]+/g;
  while((m=rx.exec(t))){const v=trimUrl(m[0]);if(!v){continue}out+=esc(t.slice(last,m.index))+A_(v,'lnk',esc(v));last=m.index+v.length;rx.lastIndex=last}
  return (out+esc(t.slice(last))).replace(/\n/g,'<br>')};
function videoBox(m,ek,s,d,url,i){const src=playSrc(s),still=d&&d.img&&d.img.u||(s.t==='yt'&&s.id?'https://i.ytimg.com/vi/'+s.id+'/hqdefault.jpg':''),vert=s.t==='tiktok';
  const st=still?sensState(m,i,still,s.t!=='page'):'ok';
  if(playing.has(ek))return '<div class="emb-vid'+(vert?' vert':'')+'">'+live(ek,playing.get(ek))+'</div>';
  return '<div class="emb-vid'+(vert?' vert':'')+sensCls(st)+'">'+(still?imgTag(still,640,'emb-still',''):'<span class="emb-still none"></span>')+
    '<div class="emb-ctl">'+(src?'<button class="emb-btn" data-act="embPlay" data-ek="'+esc(ek)+'" data-src="'+esc(src)+'" aria-label="Play">'+PLAY_ICON+'</button>':'')+
    A_(url,'emb-btn','<span class="emb-sr">Open in browser</span>'+EXT_ICON)+'</div>'+cover(st,m,i)+'</div>'}
function bigImg(m,i,u,w,h,trusted){w=Math.round(+w||0);h=Math.round(+h||0);const st=sensState(m,i,u,trusted);
  return '<div class="emb-media'+sensCls(st)+'" data-act="embView" data-src="'+esc(u)+'"'+(w&&h?' style="aspect-ratio:'+w+'/'+h+'"':'')+'>'+imgTag(u,800,'','')+cover(st,m,i)+'</div>'}
function thumbImg(m,i,u,trusted){const st=sensState(m,i,u,trusted);return '<span class="emb-thumb'+sensCls(st)+'" data-act="embView" data-src="'+esc(u)+'">'+imgTag(u,160,'','')+cover(st,m,i)+'</span>'}
function mediaOnly(m,i,u,gif,name,w,h){w=Math.round(+w||0);h=Math.round(+h||0);const st=sensState(m,i,u,false);
  return '<div class="emb-only'+(gif?' gif':'')+sensCls(st)+'" data-act="embView" data-src="'+esc(u)+'" data-kind="'+(gif?'gif':'image')+'" data-name="'+esc(name||'')+'"'+(w&&h?' style="aspect-ratio:'+w+'/'+h+';width:'+Math.min(400,w)+'px"':'')+'>'+
    (gif?'<img src="'+esc(u)+'" alt="'+esc(name||'GIF')+'" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-eorig="'+esc(u)+'"><span class="gtag">GIF</span>':imgTag(u,800,'',name||''))+cover(st,m,i)+'</div>'}
function gifvVid(m,i,src,orig){const st=sensState(m,i,src,true);return '<div class="emb-only gif gifv'+sensCls(st)+'"><video src="'+esc(src)+'" autoplay muted loop playsinline preload="metadata" referrerpolicy="no-referrer"></video><span class="gtag">GIF</span>'+(orig?A_(orig,'emb-gopen',EXT_ICON):'')+cover(st,m,i)+'</div>'}
const nameOf=u=>{try{return decodeURIComponent(new URL(u).pathname.split('/').pop()||'')||'file'}catch(_){return 'file'}};
function one(m,url,i){const s=detect(url);if(!s)return '';const ek=m.id+'|'+i;
  if(s.t==='img')return mediaOn()?mediaOnly(m,i,s.src,s.gif,nameOf(s.orig||s.src)):'';
  if(s.t==='gifv')return mediaOn()?gifvVid(m,i,s.src,s.orig):'';
  if((s.t==='vid'||s.t==='aud')&&ICH.Media&&ICH.Media.linkHtml)return mediaOn()?ICH.Media.linkHtml({type:s.t==='vid'?'video':'audio',url:s.src,name:nameOf(s.src)},'e:'+ek):'';
  if(!cardsOn())return '';
  if(s.t==='spotify')return '<div class="emb-player sp">'+frame('https://open.spotify.com/embed/'+s.kind+'/'+s.id+'?utm_source=generator','emb-pf',s.kind==='track'||s.kind==='episode'?152:352)+'</div>';
  if(s.t==='ig')return '<div class="emb-player ig">'+frame('https://www.instagram.com/'+s.kind+'/'+s.id+'/embed/captioned/','emb-pf',560)+'</div>';
  if(s.t==='reddit')return '<div class="emb-player rd">'+frame('https://embed.reddit.com/r/'+s.sub+'/comments/'+s.id+'/?embed=true&theme='+(document.documentElement.getAttribute('data-theme')==='light'?'light':'dark'),'emb-pf',320)+'</div>';
  if(s.t==='sc')return '<div class="emb-player sc">'+frame('https://w.soundcloud.com/player/?url='+encodeURIComponent(url)+'&color=%23ff5500&auto_play=false&hide_related=true&show_comments=false&show_teaser=false&visual='+(s.sets?'true':'false'),'emb-pf',s.sets?300:166)+'</div>';
  const d=NEEDS.has(s.t)?cget(url):null,need=NEEDS.has(s.t)&&d===undefined?url:'';
  const pv=PROV[s.t];
  if(pv){/* video sites: a card with the still and a play button, even before the title has loaded */
    const dd=d||{};
    return card({cls:'vid'+(s.t==='tiktok'?' vert':''),color:pv[2],site:pv[0],siteUrl:pv[1],author:dd.author,authorUrl:dd.authorUrl,title:dd.title||(s.t==='twitch'&&s.channel?s.channel:''),url,
      desc:s.t==='vimeo'||s.t==='twitch'?descHtml(clean(dd.desc,200)):'',media:videoBox(m,ek,s,dd,url,i),need})}
  if(need)return '<div class="emb-wait" data-eneed="'+esc(url)+'"></div>';
  if(!d)return '';
  if(d.only==='img')return mediaOn()?mediaOnly(m,i,url,false,nameOf(url),d.w,d.h):'';
  if(s.gifv&&(d.vid||d.img&&/\.gif(\?|$)/i.test(d.img.u)))return mediaOn()?(d.vid?gifvVid(m,i,d.vid,url):mediaOnly(m,i,d.img.u,true,'GIF')):'';
  if(d.tw)return tweet(m,url,i,d,ek);
  const trusted=s.t==='gh'||s.t==='wiki';
  const big=d.img&&d.img.u&&(d.big||!d.title&&!d.desc),thumb=!big&&(d.thumb||d.img&&d.img.u);
  return card({color:d.color,site:d.site,siteUrl:d.siteUrl,author:d.author,authorUrl:d.authorUrl,authorIcon:d.authorIcon,title:d.title,url:d.url||url,desc:descHtml(d.desc||''),
    thumb:thumb?thumbImg(m,i,thumb,trusted):'',media:big?bigImg(m,i,d.img.u,d.img.w,d.img.h,trusted):'',foot:d.foot?esc(d.foot)+(d.at?' • '+esc(ICH.stamp(d.at)):''):d.at?esc(ICH.stamp(d.at)):''})}
function tweet(m,url,i,d,ek){
  const photos=d.photos||[],n=photos.length;let media='';
  if(d.video&&ICH.Media&&ICH.Media.linkHtml&&mediaOn())media='<div class="emb-twv">'+ICH.Media.linkHtml({type:'video',url:d.video.u,name:'video.mp4',w:d.video.w,h:d.video.h,poster:d.video.poster},'e:'+ek)+'</div>';
  else if(n===1)media=bigImg(m,i,photos[0].u,photos[0].w,photos[0].h,false);
  else if(n>1){const st=sensState(m,i,photos[0].u,false);media='<div class="emb-imgs n'+n+sensCls(st)+'">'+photos.map(p=>'<span class="emb-ph" data-act="embView" data-src="'+esc(p.u)+'">'+imgTag(p.u,400,'','')+'</span>').join('')+cover(st,m,i)+'</div>'}
  const q=d.quote?'<div class="emb-quote"><b>'+esc(d.quote.name)+'</b> <span>@'+esc(d.quote.handle)+'</span><div>'+descHtml(d.quote.text)+'</div></div>':'';
  const stats='<span class="emb-stats">'+(d.replies?'<span data-tip="Replies">💬 '+num(d.replies)+'</span>':'')+(d.rts?'<span data-tip="Reposts">🔁 '+num(d.rts)+'</span>':'')+(d.likes?'<span data-tip="Likes">❤️ '+num(d.likes)+'</span>':'')+'</span>';
  return card({cls:'tw',color:'#1d9bf0',author:(d.name||d.handle)+(d.handle?' (@'+d.handle+')':''),authorUrl:'https://x.com/'+d.handle,authorIcon:d.avatar,desc:descHtml(d.text),inner:q+((d.replies||d.rts||d.likes)?stats:''),media,
    foot:'X'+(d.at?' • '+esc(ICH.stamp(d.at)):''),footIcon:'<span class="emb-xic">𝕏</span>'})}
function html(m){if(!m||!m.text||m.sys||m.failed||m.deleted)return '';if(!cardsOn()&&!mediaOn())return '';
  const list=urlsOf(m.text);if(!list.length)return '';let h='';list.forEach((u,i)=>{try{h+=one(m,u,i)}catch(e){console.warn('[embeds]',e)}});
  return h?'<div class="embeds">'+h+'</div>':''}
/* a message that is only a picture / GIF link shows just the picture, like Discord */
function onlyMedia(m){if(!m||!m.text||!mediaOn())return false;const t=m.text.trim();if(!/^https?:\/\/\S+$/.test(t))return false;const l=urlsOf(t);if(l.length!==1||trimUrl(t)!==t)return false;
  const s=detect(l[0]);if(!s)return false;if(s.t==='img'||s.t==='gifv')return true;
  if(s.t==='page'){const d=cget(l[0]);return !!(d&&(d.only==='img'||s.gifv&&(d.vid||d.img&&/\.gif(\?|$)/i.test(d.img.u))))}return false}

/* Instagram and Reddit players say how tall they are */
window.addEventListener('message',e=>{if(!/^https:\/\/(www\.instagram\.com|embed\.reddit\.com)$/.test(e.origin||''))return;let d=e.data;if(typeof d==='string'){try{d=JSON.parse(d)}catch(_){return}}if(!d||typeof d!=='object')return;
  const h=+(d.details&&d.details.height)||(typeof d.data==='number'?d.data:+(d.data&&d.data.height))||+d.height;if(!(h>60))return;
  document.querySelectorAll('.emb-player iframe').forEach(f=>{if(f.contentWindow===e.source)f.style.height=Math.min(900,Math.max(120,Math.round(h)))+'px'})});

/* ================= hooks ================= */
const _ex=Chat.extras;Chat.extras=function(m){let h=_ex?_ex.apply(this,arguments):'';try{h+=html(m)}catch(e){console.warn('[embeds]',e)}return h};
const _hide=Chat.hidesText;Chat.hidesText=function(m){return !!(_hide&&_hide.apply(this,arguments))||onlyMedia(m)};
A.embPlay=el=>{const src=el.dataset.src,ek=el.dataset.ek,box=el.closest('.emb-vid');if(!box||!IFRAME_OK.test(src||''))return;
  playing.forEach((v,k)=>{if(k!==ek){playing.delete(k);const old=document.querySelector('.emb-live[data-ek="'+(window.CSS&&CSS.escape?CSS.escape(k):k)+'"]');if(old){old.innerHTML='';old.classList.add('stopped')}}});/* one video at a time, like Discord */
  playing.set(ek,src);box.className=box.className.replace(/\besens\S*/g,'');box.innerHTML=live(ek,src);ICH.refresh(['messages'])};
A.embView=el=>{const box=el.closest('[data-src]');if(!box||box.classList.contains('esens')||box.classList.contains('emb-dead'))return;const u=box.dataset.src;if(!httpsUrl(u))return;
  if(ICH.Viewer&&ICH.Viewer.open)ICH.Viewer.open({src:u,kind:box.dataset.kind==='gif'?'gif':'image',name:box.dataset.name||nameOf(u)});else window.open(u,'_blank','noopener')};
A.embUnblur=el=>{const c=el.closest('.sens-cover');if(!c)return;const k=c.dataset.mid+':e'+c.dataset.i;if(ICH.Safety&&ICH.Safety.shown)ICH.Safety.shown.add(k);
  const box=c.parentNode;c.remove();if(box)box.className=box.className.replace(/\besens\S*/g,'');ICH.refresh(['messages'])};
/* a video stops when its message leaves the screen for good (another channel) */
const gone={};setInterval(()=>{if(!playing.size)return;playing.forEach((v,k)=>{const el=document.querySelector('.emb-live[data-ek="'+(window.CSS&&CSS.escape?CSS.escape(k):k)+'"]');if(el){delete gone[k];return}
  gone[k]=(gone[k]||0)+1;if(gone[k]>=2){playing.delete(k);delete gone[k]}})},1500);

ICH.Embeds={urlsOf,detect,html,peek:u=>cget(u),hasMedia:m=>!!(m&&m.text&&urlsOf(m.text).length),lookup:(u)=>{const s=detect(u)||{t:'page'};return lookup(u,s).then(tidy)},
  clearCache(){cache={};try{localStorage.removeItem(CK)}catch(_){}ICH.refresh&&ICH.refresh(['messages'])},_cache:()=>cache,_playing:playing,trimUrl};
})();
