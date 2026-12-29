/* js/features/rich.js - v1.8 rich messages:
 *  - every standard emoji with Discord :shortcodes: (typed :sob: becomes the emoji, on send and when shown)
 *  - custom server emoji (v54 serverEmoji/$sid/$eid). In that server everyone can use them; Nitro / Nitro Basic
 *    can use any server's emoji anywhere (sent as <:name:sid:eid>, which renders for everyone)
 *  - a Discord-style emoji picker (composer + reactions) and :autocomplete in the composer
 *  - polls (v54 polls/$key/$msg {q, v}) and invite-link cards */
(function(){
'use strict';
const ICH=window.ICH,{$,esc,icon}=ICH,S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
const online=()=>ICH.MODE==='online'&&ICH.Remote&&ICH.IDB===ICH.Remote.api;
const R=()=>ICH.Remote;
/* ================= emoji index ================= */
const CAT_META={fav:['Favorites','star'],recent:['Frequently Used','clock'],people:['People','smile'],nature:['Nature','leaf'],food:['Food & Drink','food'],activities:['Activities','game'],travel:['Travel & Places','car'],objects:['Objects','bulb'],symbols:['Symbols','heart'],flags:['Flags','flag']};
const ALL=[],BY=new Map(),BYE=new Map();
(function build(){const D=ICH.EMOJI_DATA;if(!D)return;D.order.forEach(cat=>D.cats[cat].split('\n').forEach(line=>{const [e,n,t]=line.split('|');const names=n.split(',');{const cps=Array.from(e).map(c=>c.codePointAt(0));if(cps.length===2&&cps.every(c=>c>=0x1F1E6&&c<=0x1F1FF)){const cc=cps.map(c=>String.fromCharCode(c-0x1F1E6+97)).join('');if(!names.includes('flag_'+cc))names.push('flag_'+cc)}}const o={e,names,tags:t||'',cat};ALL.push(o);names.forEach(x=>{if(!BY.has(x))BY.set(x,o)});BYE.set(e,o);BYE.set(e.replace(/️/g,''),o)}))})();
const untone=e=>String(e==null?'':e).replace(/[\u{1F3FB}-\u{1F3FF}]/gu,'');
/* v1.21.3: names are Discord's (js/core/emoji-data.js); a toned emoji is named like Discord's, e.g. 👍🏽 :thumbsup_tone3: */
const nameOf=e=>{const b=untone(e);const o=BYE.get(e)||BYE.get(b)||BYE.get(b.replace(/️/g,''));if(!o)return null;const tm=/[\u{1F3FB}-\u{1F3FF}]/u.exec(String(e));return tm?o.names[0]+'_tone'+(tm[0].codePointAt(0)-0x1F3FA):o.names[0]};
/* :thumbsup_tone3: -> 👍🏽 (only for emoji that take skin tones, like Discord) */
function byToneName(name){const m=/^(.+)_tone([1-5])$/.exec(String(name||''));if(!m)return null;const o=BY.get(m[1]);if(!o)return null;const e=withTone(o.e,+m[2]);return e!==o.e?e:null}
/* ================= custom emoji (server) ================= */
const LOCAL_KEY='global:srvEmoji';
function localEmoji(){const r=ICH.IDB.get('settings',LOCAL_KEY);return (r&&r.value)||{}}
const slotsOf=sid=>ICH.EMOJI_SLOTS[S().boostLevel(sid)]||50;   /* v1.28.0: more with boosts */
function emojiOf(sid){if(!sid)return [];if(online())return R().emojiOf(sid);return Object.entries(localEmoji()[sid]||{}).map(([id,e])=>Object.assign({id,sid},e))}
function myServers(){return (S().serversOf?S().serversOf():[]).filter(s=>s&&!s.discoverOnly&&S().isMember(s.id,S().meId()))}
function watchMine(){if(online())myServers().forEach(s=>R().watchEmoji(s.id))}
const curSid=()=>ICH.route&&ICH.route.page==='server'?ICH.route.a:null;
const hasNitro=()=>{const t=ICH.Entitlements.tier(S().meId());return t==='nitro'||t==='basic'};
function findCustom(name,sid){name=String(name).toLowerCase();const order=[];if(sid)order.push(sid);myServers().forEach(s=>{if(s.id!==sid)order.push(s.id)});
  if(online())R().emojiServers().forEach(x=>{if(!order.includes(x))order.push(x)});
  for(const x of order){const hit=emojiOf(x).find(e=>String(e.name).toLowerCase()===name);if(hit)return hit}return null}
const tokenOf=e=>'<:'+e.name+':'+e.sid+':'+e.id+'>';
/* v1.9.5: every custom emoji you can see gets ONE name for you (its server name, e.g. :test1:). If two of your
 * servers both have :test1:, the later one becomes :test1_1: (then :test1_2: ...) - for you only. Names that clash
 * with a standard emoji (:skull:) also get a _1. The composer shows these names, never the <:name:sid:id> code. */
let aliasCache={sig:'',byAlias:new Map(),aliasOf:new Map()};
function allCustom(){const order=[];myServers().forEach(s=>order.push(s.id));/* only servers you're in: viewing someone else's emoji never renames yours */
  const out=[];order.forEach(sid=>{emojiOf(sid).slice().sort((a,b)=>(a.at||0)-(b.at||0)||String(a.id).localeCompare(String(b.id))).forEach(e=>out.push(e))});return out}
function aliases(){const list=allCustom(),sig=list.map(e=>e.sid+':'+e.id+':'+e.name).join('|');if(sig===aliasCache.sig)return aliasCache;
  const byAlias=new Map(),aliasOf=new Map();
  list.forEach(e=>{const base=String(e.name);let a=base,n=0;while(BY.has(a.toLowerCase())||byAlias.has(a.toLowerCase())){n++;a=base+'_'+n}byAlias.set(a.toLowerCase(),e);aliasOf.set(e.sid+':'+e.id,a)});
  aliasCache={sig,byAlias,aliasOf};return aliasCache}
const aliasOf=e=>aliases().aliasOf.get(e.sid+':'+e.id)||e.name;
const byAlias=name=>aliases().byAlias.get(String(name).toLowerCase())||null;
/* turn stored codes back into the names you type: '<:test1:sid:id>' -> ':test1_1:' */
function toText(v){return String(v==null?'':v).replace(/<:([a-zA-Z0-9_]{2,32}):([A-Za-z0-9_-]+):([A-Za-z0-9_-]+)>/g,(all,n,sid,id)=>{const e=(sid!=='_'&&emojiOf(sid).find(x=>x.id===id))||(online()&&R().emojiById?R().emojiById(id):null);return ':'+(e&&e.sid?aliasOf(e):e?e.name:n)+':'})}
const imgTag=(e,cls)=>'<img class="cemoji'+(cls?' '+cls:'')+'" src="'+esc(e.img)+'" alt=":'+esc(e.name)+':" data-tip=":'+esc(e.name)+':" draggable="false">';
/* ================= rendering emoji inside rendered markdown (text nodes only) ================= */
const RX=/<:([a-zA-Z0-9_]{2,32}):([A-Za-z0-9_-]{1,40}):([A-Za-z0-9_-]{1,40})>|:([a-zA-Z0-9_+\-]{1,40}):/g;
const UNI=/\p{Extended_Pictographic}/u;
const EMO_SEQ=/\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}]|⃣)*|[\u{1F1E6}-\u{1F1FF}]{2}/gu;
function customNode(e){const s=document.createElement('span');s.innerHTML=imgTag(e);return s.firstChild}
function richify(html,raw,sid,gate){if(!raw||(raw.indexOf(':')<0&&!UNI.test(raw)))return html;
  const t=document.createElement('template');t.innerHTML=html;
  const walk=n=>{for(const c of [...n.childNodes]){
    if(c.nodeType===3){const txt=c.nodeValue;RX.lastIndex=0;if(!RX.test(txt))continue;RX.lastIndex=0;
      const frag=document.createDocumentFragment();let last=0,m;
      while((m=RX.exec(txt))){let node=null;
        if(m[1]){if(gate&&!gate(m[2])){node=document.createTextNode(':'+m[1]+':')}else{const e=emojiOf(m[2]).find(x=>x.id===m[3]);if(!e&&online())R().watchEmoji(m[2]);node=e?customNode(e):document.createTextNode(':'+m[1]+':')}}
        else{const o=BY.get(m[4]),tn=o?null:byToneName(m[4]);if(o)node=document.createTextNode(o.e);else if(tn)node=document.createTextNode(tn);else{const e=findCustom(m[4],sid);if(e&&(!gate||gate(e.sid)))node=customNode(e)}}
        if(node){frag.appendChild(document.createTextNode(txt.slice(last,m.index)));frag.appendChild(node);last=RX.lastIndex}}
      frag.appendChild(document.createTextNode(txt.slice(last)));c.replaceWith(frag)}
    else if(c.nodeType===1&&!['CODE','PRE','A'].includes(c.tagName))walk(c)}};
  walk(t.content);
  const img=t.content.querySelectorAll('img.cemoji').length;let uni=0;const rest=(t.content.textContent||'').replace(EMO_SEQ,()=>{uni++;return ''});
  const jumbo=!rest.trim()&&(uni+img)>0&&(uni+img)<=30&&!t.content.querySelector('code,pre,a,.at-mention,.spoiler');
  const out=t.innerHTML.replace(/^<span class="jumbo">([\s\S]*)<\/span>$/,'$1');
  return jumbo?'<span class="jumbo">'+out+'</span>':out}
const _md=ICH.md;
/* opts.emoAuthor / opts.emoSid: who wrote it and which server it was written in. Anyone without Nitro / Nitro Basic only gets that server's own emoji drawn. */
/* v1.11: custom emoji are a Nitro / Nitro Basic perk everywhere (their own server included): from anyone else they show as :name: text */
ICH.md=function(text,opts){const h=_md(text,opts);try{const au=opts&&opts.emoAuthor;const gate=au!=null?(()=>{const t=ICH.Entitlements.tier(au);return t==='nitro'||t==='basic'}):null;return richify(h,text,curSid(),gate)}catch(e){console.warn('[rich] emoji render',e);return h}};
/* v1.18.6: one line of plain text with its emoji drawn (reply previews). Same Nitro gate as messages. */
ICH.emojiInline=function(text,author){const h=esc(text);try{const gate=author!=null?(()=>{const t=ICH.Entitlements.tier(author);return t==='nitro'||t==='basic'}):null;
  return richify(h,text,curSid(),gate).replace(/^<span class="jumbo">([\s\S]*)<\/span>$/,'$1')}catch(e){return h}};
/* v1.18.6: text to copy: custom emoji codes become :name: (pasting the code would use someone's Nitro emoji without Nitro) */
ICH.emojiPlain=v=>String(v==null?'':v).replace(/<:([a-zA-Z0-9_]{2,32}):[A-Za-z0-9_-]+:[A-Za-z0-9_-]+>/g,':$1:');
/* a reaction or any single emoji value -> html */
function byToken(v){const m=/^<:([a-zA-Z0-9_]{2,32}):([A-Za-z0-9_-]+):([A-Za-z0-9_-]+)>$/.exec(v||'');if(!m)return null;
  let e=m[2]==='_'?null:emojiOf(m[2]).find(x=>x.id===m[3]);if(!e&&online()){if(m[2]!=='_')R().watchEmoji(m[2]);e=R().emojiById&&R().emojiById(m[3])}return {m,e}}
ICH.emojiHtml=function(v){const t=byToken(v);if(t)return t.e?imgTag(t.e,'rx'):'<span class="cemoji-miss" data-tip=":'+esc(t.m[1])+':">:'+esc(t.m[1])+':</span>';return esc(v)};
/* ================= typed :shortcodes: -> emoji when sending / editing ================= */
function convertOut(text){if(!text||text.indexOf(':')<0)return text;const sid=curSid();
  return text.replace(/(`{1,3})[\s\S]*?\1|<:[a-zA-Z0-9_]{2,32}:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+>|:([a-zA-Z0-9_+\-]{1,40}):/g,(all,code,name)=>{if(code)return all;
    if(!name){ /* a pasted/copied emoji code: only kept when you are allowed to use it (Nitro / Nitro Basic, or this server's own emoji) */
      const t=/^<:([^:]+):([^:]+):([^>]+)>$/.exec(all);return t&&hasNitro()?all:(t?':'+t[1]+':':all)}
    const o=BY.get(name);if(o)return o.e;{const tn=byToneName(name);if(tn)return tn}const e=byAlias(name)||findCustom(name,sid);if(!e)return all;
    if(e.sid===sid&&String(e.name).toLowerCase()===String(name).toLowerCase()&&findCustom(e.name,sid)===e)return ':'+e.name+':';
    return hasNitro()?tokenOf(e):all})}
const _send=S().sendMessage;S().sendMessage=function(chId,o){if(o&&o.text)o=Object.assign({},o,{text:convertOut(o.text)});return _send.call(this,chId,o)};
const _edit=S().editMessage;if(_edit)S().editMessage=function(id,text){return _edit.call(this,id,convertOut(text))};
ICH.Emoji={ALL,BY,nameOf,emojiOf,findCustom,convertOut,tokenOf,hasNitro,toText,aliasOf,byAlias};
/* ================= the picker ================= */
const arrOf=v=>Array.isArray(v)?v:v&&typeof v==='object'?Object.values(v):[];
const recentList=()=>{const r=arrOf(S().pref('recentEmoji',[])).filter(x=>typeof x==='string'&&(!ICH.wfUsable||ICH.wfUsable(x)));   /* v1.18.6: no Winterfest emoji you don't own */return (r.length?r:['💀','😭','☠️','😂','❤️','🔥','👍','😩','🙏']).slice(0,27)};
function pushRecent(v){const l=[v].concat(arrOf(S().pref('recentEmoji',[])).filter(x=>x!==v)).slice(0,27);S().setPref('recentEmoji',l)}
ICH.Emoji.pushRecent=pushRecent;
function customGroups(){watchMine();const sid=curSid(),list=myServers().map(s=>({s,e:emojiOf(s.id)})).filter(g=>g.e.length);
  list.sort((a,b)=>(a.s.id===sid?-1:b.s.id===sid?1:0));return list}
function canUse(e){return hasNitro()}
function insertOf(e){return tokenOf(e)}/* stored as the code (recents/reactions); the composer shows it as :name: */
const CATS=['people','nature','food','activities','travel','objects','symbols','flags'];
const CAT_SVG={clock:'<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 5v4.6l3.2 1.9-1 1.7L11 12.7V7h2Z"/>',smile:'<path fill-rule="evenodd" d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM8.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM7.3 14.1a1 1 0 0 1 1.3.3A4 4 0 0 0 12 16a4 4 0 0 0 3.4-1.6 1 1 0 1 1 1.6 1.2A6 6 0 0 1 12 18a6 6 0 0 1-5-2.4 1 1 0 0 1 .3-1.5Z"/>',
  leaf:'<path d="M20 3S6 3 4.5 13.2c-.3 2 .2 3.6 1 4.8L3 20.5 4.5 22l2.6-2.6c1.2.8 2.8 1.2 4.7.9C22 18.8 20 3 20 3Zm-9 13-1.4-1.4C12 12 15 9.5 17 8c-1.5 2-4 5-6 8Z"/>',food:'<path d="M4 11h16a8 8 0 0 1-16 0Zm1-2a7 7 0 0 1 14 0H5Zm3 11h8v2H8z"/>',
  game:'<path d="M7 7h10a5 5 0 0 1 4.9 6l-.6 3a3 3 0 0 1-5 1.5L14.6 16H9.4l-1.7 1.5a3 3 0 0 1-5-1.5l-.6-3A5 5 0 0 1 7 7Zm0 3v1.5H5.5v1.5H7v1.5h1.5V13H10v-1.5H8.5V10H7Zm9.5 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm-2 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/>',
  car:'<path d="M5 11 6.6 6.4A2 2 0 0 1 8.5 5h7a2 2 0 0 1 1.9 1.4L19 11a2 2 0 0 1 2 2v4a1 1 0 0 1-1 1h-1v1.5a1.5 1.5 0 0 1-3 0V18H8v1.5a1.5 1.5 0 0 1-3 0V18H4a1 1 0 0 1-1-1v-4a2 2 0 0 1 2-2Zm2.1 0h9.8l-1.2-3.5H8.3L7.1 11ZM6.5 15.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/>',
  bulb:'<path d="M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2Zm-3 18h6v1a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-1Z"/>',heart:'<path d="M12 21s-8.5-5.3-9.7-10.5C1.4 6.8 4 4 7 4c2 0 3.6 1.2 5 3 1.4-1.8 3-3 5-3 3 0 5.6 2.8 4.7 6.5C20.5 15.7 12 21 12 21Z"/>',flag:'<path d="M5 2h2v20H5zm3 1h10l-2 4 2 4H8z"/>',star:'<path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/>',trophy:'<path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.4A5 5 0 0 1 13 14.9V18h3v2H8v-2h3v-3.1A5 5 0 0 1 8.4 12H8a4 4 0 0 1-4-4V5h3V3Zm0 4H6v1a2 2 0 0 0 1 1.7V7Zm10 0v2.7A2 2 0 0 0 18 8V7h-1Z"/>'};
const catIc=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">'+CAT_SVG[k]+'</svg>';
/* v1.19.4: the picker opens fast. It used to draw all ~1,900 emoji every time it opened (and searching showed / hid every
   one of them). Now only the sections you can see are drawn (the rest fill in as they scroll near), the standard emoji
   html is built once per visit, and search builds one short results list straight from the emoji data.
   Favorites (like Discord): right-click (or long-press) any emoji -> Favorite Emoji. They sit at the top of the picker and
   are saved to your account (pref emojiFavs), so they follow you to every device. */
const FAV_MAX=150;
const btn=(v,label,html,lock)=>'<button class="ep-e'+(lock?' locked':'')+'" data-e="'+esc(v)+'" data-n="'+esc(label)+'"'+(lock?' data-lock="1"':'')+'>'+html+'</button>';
const isPicTok=v=>/^<:/.test(v)||/^:wf[a-z]{2,14}:$/.test(v);
function tokBtn(v){const pic=isPicTok(v);const n=pic?toText(v).replace(/:/g,''):nameOf(v);return btn(v,n||v,pic?ICH.emojiHtml(v):esc(v))}
const favList=()=>arrOf(S().pref('emojiFavs',[])).filter(x=>typeof x==='string'&&x&&x.length<=100&&(!ICH.wfUsable||ICH.wfUsable(x)));
const isFav=v=>arrOf(S().pref('emojiFavs',[])).includes(v);
function toggleFav(v){const l=arrOf(S().pref('emojiFavs',[])).filter(x=>typeof x==='string'&&x);const on=!l.includes(v);
  if(on&&l.length>=FAV_MAX){ICH.toast('You can favorite up to '+FAV_MAX+' emoji. Unfavorite one first.','err');return null}
  S().setPref('emojiFavs',on?l.concat(v):l.filter(x=>x!==v));return on}
const STD_N={};ALL.forEach(o=>{STD_N[o.cat]=(STD_N[o.cat]||0)+1});
/* v1.19.4 skin tone (Discord's hand button): saved to your account (pref emojiTone), used for every emoji that has tones */
const TONES=['','\u{1F3FB}','\u{1F3FC}','\u{1F3FD}','\u{1F3FE}','\u{1F3FF}'];let MODB=null;try{MODB=new RegExp('\\p{Emoji_Modifier_Base}','u')}catch(_){}
const toneOf=()=>{const t=+S().pref('emojiTone',0)||0;return t>=1&&t<=5?t:0};
function withTone(e,t){if(!t||!MODB||/[\u{1F3FB}-\u{1F3FF}]/u.test(e))return e;const cps=Array.from(e);if(cps.filter(c=>MODB.test(c)).length!==1)return e;let out='';
  for(let i=0;i<cps.length;i++){const c=cps[i];if(c==='\uFE0F'&&i>0&&MODB.test(cps[i-1]))continue;out+=c;if(MODB.test(c))out+=TONES[t]}return out}
const STD_HTML=new Map();
/* the name Discord shows for an emoji with your skin tone: :thumbsup_tone3: */
const toneName=(o,t)=>t&&withTone(o.e,t)!==o.e?o.names[0]+'_tone'+t:o.names[0];
function stdGrid(cat){const t=toneOf(),k=cat+'|'+t;let h=STD_HTML.get(k);if(h==null){h=ALL.filter(o=>o.cat===cat).map(o=>{const v=withTone(o.e,t);return btn(v,toneName(o,t),esc(v))}).join('');STD_HTML.set(k,h)}return h}
const toneBtn=()=>'<button class="ep-tone" id="epTone" type="button" data-tip="Change Skin Tone" aria-label="Change skin tone">'+withTone('\u{1F44F}',toneOf())+'</button>';
function addEmojiBtn(){const sid=curSid();if(!sid)return '';const me=S().meId(),sv=S().server&&S().server(sid);let ok=false;try{ok=!!sv&&(S().can(sid,me,'manageExpressions')||sv.ownerId===me||S().isOwner(me))}catch(_){}
  return ok?'<button class="btn secondary sm ep-add" type="button" data-act="go" data-to="serversettings/'+esc(sid)+'/emoji">Add Emoji</button>':''}
function setTone(root,t){S().setPref('emojiTone',t);const bd=root.querySelector('#epBody');if(bd)bd.querySelectorAll('.ep-grid[data-lz]:not(.ep-lazy)').forEach(g=>{if(!String(g.dataset.lz).startsWith('s_'))g.innerHTML=stdGrid(g.dataset.lz)});
  const b=root.querySelector('#epTone');if(b)b.textContent=withTone('\u{1F44F}',t);const q=root.querySelector('#emq');if(q&&q.value.trim())search(root,q.value);const f=root.querySelector('#epFoot');if(f)f.__b=null}
function customGrid(sid){return emojiOf(sid).map(e=>btn(insertOf(e),aliasOf(e),imgTag(e),!canUse(e))).join('')}
const lazyGrid=(key,n)=>'<div class="ep-grid ep-lazy" data-lz="'+esc(key)+'" data-n="'+(+n||0)+'"></div>';
/* v1.19.4 Discord's "Top Emoji in <server>": the server's own emoji used most in its loaded messages and reactions */
const topCache=new Map();
function topEmoji(sid){if(!sid)return [];const c=topCache.get(sid);if(c&&Date.now()-c.t<30000)return c.l;let l=[];
  try{const mine=emojiOf(sid);if(mine.length){const n=new Map(),rx=new RegExp('<:[a-zA-Z0-9_]{2,32}:'+String(sid).replace(/[^A-Za-z0-9_-]/g,'')+':([A-Za-z0-9_-]{1,40})>','g');
    (S().channels?S().channels(sid):[]).forEach(ch=>{if(!ch||ch.type==='voice'||ch.type==='category')return;S().byChannel(ch.id).forEach(m=>{let x;rx.lastIndex=0;while((x=rx.exec(m.text||'')))n.set(x[1],(n.get(x[1])||0)+1);
      Object.entries(m.reactions||{}).forEach(([k,u])=>{rx.lastIndex=0;const y=rx.exec(k);if(y)n.set(y[1],(n.get(y[1])||0)+((u&&u.length)||1))})})});
    l=[...n.entries()].sort((a,b)=>b[1]-a[1]).map(([id])=>mine.find(e=>e.id===id)).filter(Boolean).slice(0,9)}}catch(e){console.warn('[rich] top emoji',e)}
  topCache.set(sid,{t:Date.now(),l});return l}
function topSec(){const sid=curSid(),l=topEmoji(sid);if(!l.length)return '';const sv=S().server&&S().server(sid);
  return '<section class="ep-sec" data-sec="top"><h4>'+catIc('trophy')+'Top Emoji in '+esc(sv?sv.name:'this server')+'</h4><div class="ep-grid">'+l.map(e=>btn(insertOf(e),aliasOf(e),imgTag(e),!canUse(e))).join('')+'</div></section>'}
const favNav=()=>'<button class="ep-nav" data-jump="fav" data-tip="Favorites" data-tip-side="right">'+catIc('star')+'</button>';
function favSec(){const f=favList();if(!f.length)return '';return '<section class="ep-sec" data-sec="fav"><h4>'+catIc('star')+'Favorites</h4><div class="ep-grid">'+f.map(tokBtn).join('')+'</div></section>'}
function pickerHtml(){const groups=customGroups(),fav=favSec(),top=topSec();
  let nav=(top?'<button class="ep-nav" data-jump="top" data-tip="Top Emoji" data-tip-side="right">'+catIc('trophy')+'</button>':'')+(fav?favNav():'')+'<button class="ep-nav" data-jump="recent" data-tip="Frequently Used" data-tip-side="right">'+catIc('clock')+'</button>';
  groups.forEach(g=>{nav+='<button class="ep-nav srv" data-jump="s_'+esc(g.s.id)+'" data-tip="'+esc(g.s.name)+'" data-tip-side="right">'+ui.srvIcon(g.s,24)+'</button>'});
  nav+='<span class="ep-navsep"></span>'+CATS.map(k=>'<button class="ep-nav" data-jump="'+k+'" data-tip="'+CAT_META[k][0]+'" data-tip-side="right">'+catIc(CAT_META[k][1])+'</button>').join('');
  let body=top+fav+'<section class="ep-sec" data-sec="recent"><h4>'+catIc('clock')+'Frequently Used</h4><div class="ep-grid">'+recentList().map(tokBtn).join('')+'</div></section>';
  groups.forEach(g=>{const ok=canUse(g.e[0]);body+='<section class="ep-sec" data-sec="s_'+esc(g.s.id)+'"><h4>'+ui.srvIcon(g.s,16)+esc(g.s.name)+(ok?'':'<span class="ep-nitro">'+icon('nitro',12)+' Nitro</span>')+'</h4>'+lazyGrid('s_'+g.s.id,g.e.length)+'</section>'});
  CATS.forEach(k=>{body+='<section class="ep-sec" data-sec="'+k+'"><h4>'+catIc(CAT_META[k][1])+CAT_META[k][0]+'</h4>'+lazyGrid(k,STD_N[k])+'</section>'});
  const f0=(favList()[0])||recentList()[0];
  return '<div class="ep"><div class="ep-top"><div class="ep-search">'+icon('search',16)+'<input id="emq" placeholder="Find the perfect emoji" autocomplete="off" aria-label="Search emoji"></div>'+toneBtn()+addEmojiBtn()+'</div><div class="ep-main"><nav class="ep-rail">'+nav+'</nav><div class="ep-body" id="epBody">'+body+'<div class="ep-none" hidden>No emoji match that search.</div></div></div><div class="ep-foot" id="epFoot">'+(f0?(()=>{const pic=isPicTok(f0);return '<span class="ep-big">'+(pic?ICH.emojiHtml(f0):esc(f0))+'</span><b>:'+esc(pic?toText(f0).replace(/:/g,''):(nameOf(f0)||''))+':</b>'})():'')+'</div></div>'}
function fillGrid(g){if(!g||!g.classList.contains('ep-lazy'))return;const k=g.dataset.lz||'';let h='';
  try{h=k.startsWith('s_')?customGrid(k.slice(2)):stdGrid(k)}catch(e){console.warn('[rich] picker section',e)}
  g.classList.remove('ep-lazy');g.innerHTML=h;g.style.height=''}
/* sizes the empty sections (so the rail's jump buttons land in the right place) and fills each one as it scrolls near */
const COLL=new Set();
function railOn(root){const bd=root.querySelector('#epBody'),rail=root.querySelector('.ep-rail');if(!bd||!rail||bd.classList.contains('searching'))return;let cur=null;const top=bd.scrollTop+6;
  for(const sc of bd.querySelectorAll(':scope>.ep-sec:not(.ep-res)')){if(sc.offsetTop-bd.offsetTop<=top)cur=sc.dataset.sec;else break}if(!cur){const f=bd.querySelector(':scope>.ep-sec');cur=f&&f.dataset.sec}
  rail.querySelectorAll('.ep-nav').forEach(n=>n.classList.toggle('on',n.dataset.jump===cur))}
function prime(root){const bd=root.querySelector('#epBody');if(!bd||bd.__primed)return;bd.__primed=true;COLL.forEach(k=>{const sc=bd.querySelector(':scope>.ep-sec[data-sec="'+k+'"]');if(sc)sc.classList.add('collapsed')});
  const lz=[...bd.querySelectorAll('.ep-lazy')];if(!lz.length)return;
  if(!('IntersectionObserver' in window)){lz.forEach(fillGrid);return}
  const W=lz[0].clientWidth||Math.max(0,bd.clientWidth-16),cols=Math.max(1,Math.floor((W+2)/42));
  lz.forEach(g=>{const rows=Math.ceil((+g.dataset.n||0)/cols);g.style.height=Math.max(0,rows*42-2)+'px'});
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);fillGrid(e.target)}}),{root:bd,rootMargin:'500px 0px'});
  lz.forEach(g=>io.observe(g));bd.__io=io}
function refreshFavs(root){const bd=root.querySelector('#epBody');if(!bd)return;const old=bd.querySelector('.ep-sec[data-sec="fav"]'),h=favSec(),top=bd.scrollTop,before=bd.scrollHeight;
  if(old){if(h)old.outerHTML=h;else old.remove()}else if(h){const pre=bd.querySelector(':scope>.ep-sec[data-sec="top"]')||bd.querySelector('.ep-res');if(pre)pre.insertAdjacentHTML('afterend',h);else bd.insertAdjacentHTML('afterbegin',h)}
  if(top>0&&!bd.classList.contains('searching'))bd.scrollTop=top+(bd.scrollHeight-before);
  const rail=root.querySelector('.ep-rail'),nav=rail&&rail.querySelector('[data-jump="fav"]');if(h&&!nav&&rail){const tn=rail.querySelector('[data-jump="top"]');if(tn)tn.insertAdjacentHTML('afterend',favNav());else rail.insertAdjacentHTML('afterbegin',favNav())}if(!h&&nav)nav.remove()}
function search(root,raw){const bd=root.querySelector('#epBody');if(!bd)return;const v=String(raw||'').trim().toLowerCase().replace(/:/g,'');let res=bd.querySelector('.ep-res');const no=root.querySelector('.ep-none');
  if(!v){bd.classList.remove('searching');if(res)res.remove();if(no)no.hidden=true;return}
  const seen=new Set(),out=[];const add=(val,label,html,lock)=>{if(seen.has(val)||out.length>=300)return;seen.add(val);out.push(btn(val,label,html,lock))};
  try{customGroups().forEach(g=>g.e.forEach(e=>{const a=String(aliasOf(e));if(a.toLowerCase().includes(v))add(insertOf(e),a,imgTag(e),!canUse(e))}))}catch(_){}
  bd.querySelectorAll('.ep-sec[data-sec="wf"] .ep-e').forEach(b=>{if(String(b.dataset.n||'').toLowerCase().includes(v))add(b.dataset.e,b.dataset.n,b.innerHTML)});
  const pre=[],rest=[];for(const o of ALL){if(o.names.some(x=>x.startsWith(v)))pre.push(o);else if(o.names.some(x=>x.includes(v))||o.tags.includes(v))rest.push(o)}
  {const t=toneOf();pre.concat(rest).forEach(o=>{const e=withTone(o.e,t);add(e,toneName(o,t),esc(e))})}
  if(!res){res=document.createElement('section');res.className='ep-sec ep-res';bd.prepend(res)}
  res.innerHTML=out.length?'<h4>'+icon('search',14)+'Search results</h4><div class="ep-grid">'+out.join('')+'</div>':'';
  bd.classList.add('searching');if(no)no.hidden=!!out.length;bd.scrollTop=0}
function copyEmoji(v){const t=isPicTok(v)?(/^<:/.test(v)?toText(v):v):v;
  const done=()=>ICH.toast('Copied '+(isPicTok(v)?t:'emoji'),'ok'),fb=()=>{try{const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;opacity:0;top:0;left:0';document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();done()}catch(_){ICH.toast('Couldn’t copy that emoji','err')}};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,fb);else fb()}
function bindPicker(root,onPick){const body=()=>$('#epBody',root),foot=()=>$('#epFoot',root);
  prime(root);
  /* the composer picker redraws its contents when you switch tabs: size and fill the new emoji list too */
  if('MutationObserver' in window&&!root.__epMo){root.__epMo=new MutationObserver(()=>prime(root));root.__epMo.observe(root,{childList:true,subtree:true})}
  root.addEventListener('mouseover',e=>{const b=e.target.closest('.ep-e'),f=foot();if(!b||!f||f.__b===b)return;f.__b=b;const o=isPicTok(b.dataset.e)?null:(BYE.get(b.dataset.e)||BYE.get(untone(b.dataset.e))||BYE.get(untone(b.dataset.e).replace(/\uFE0F/g,'')));
    let from='';{const m=/^<:[^:]+:([^:>]+):/.exec(b.dataset.e);if(m&&m[1]!=='_'){const sv=S().server&&S().server(m[1]);if(sv)from='<small class="ep-from">from <b>'+esc(sv.name)+'</b></small>'}else if(/^:wf[a-z]+:$/.test(b.dataset.e))from='<small class="ep-from">from <b>Winterfest</b></small>'}
    f.innerHTML='<span class="ep-big">'+b.innerHTML+'</span>'+(isFav(b.dataset.e)?'<span class="ep-fstar" aria-label="Favorite">'+catIc('star')+'</span>':'')+'<span class="ep-fn"><b>'+esc((o?o.names.slice(0,3):[b.dataset.n]).map(x=>':'+x+':').join(' '))+'</b>'+from+'</span>'+(b.closest('.ep-sec[data-sec="top"]')?'<span class="ep-pop">\u{1F525} POPULAR</span>':'')+(b.dataset.lock?'<small>'+icon('nitro',12)+' Get Nitro to use this here</small>':'')});
  /* the hand button: pick a skin tone */
  root.addEventListener('click',e=>{const tb=e.target.closest('#epTone');const box=root.querySelector('.ep-tones');
    if(tb){e.stopPropagation();if(box){box.remove();return}const cur=toneOf();const d=document.createElement('div');d.className='ep-tones';d.setAttribute('role','listbox');
      d.innerHTML=[0,1,2,3,4,5].map(t=>'<button type="button" class="ep-tn'+(t===cur?' on':'')+'" data-tone="'+t+'" aria-label="'+['Default','Light','Medium-Light','Medium','Medium-Dark','Dark'][t]+' skin tone">'+withTone('\u{1F44F}',t)+'</button>').join('');
      tb.parentNode.appendChild(d);return}
    const tn=e.target.closest('.ep-tn');if(tn){e.stopPropagation();setTone(root,+tn.dataset.tone);if(box)box.remove();return}
    if(box&&!e.target.closest('.ep-tones'))box.remove()},true);
  /* Discord: click a section's name to fold it; the rail shows which section you're in */
  root.addEventListener('click',e=>{const h=e.target.closest('.ep-sec:not(.ep-res)>h4');if(!h||!root.contains(h))return;e.stopPropagation();const sc=h.parentNode,k=sc.dataset.sec;sc.classList.toggle('collapsed');if(sc.classList.contains('collapsed'))COLL.add(k);else COLL.delete(k);railOn(root)},true);
  let rT=0;root.addEventListener('scroll',e=>{if(e.target&&e.target.id==='epBody'){cancelAnimationFrame(rT);rT=requestAnimationFrame(()=>railOn(root))}},true);setTimeout(()=>railOn(root),0);
  root.addEventListener('click',e=>{const j=e.target.closest('[data-jump]'),bd=body();if(j&&bd){const s=bd.querySelector('[data-sec="'+j.dataset.jump+'"]');if(s)bd.scrollTop=s.offsetTop-bd.offsetTop;return}
    const b=e.target.closest('.ep-e');if(!b)return;e.stopPropagation();if(b.dataset.lock)return ICH.toast('Custom emoji and custom reactions are for Nitro and Nitro Basic. You can still add to a custom reaction that’s already on a message.','err');pushRecent(b.dataset.e);onPick(b.dataset.e,e)});
  root.addEventListener('contextmenu',e=>{const b=e.target.closest('.ep-e');if(!b||!root.contains(b))return;e.preventDefault();e.stopPropagation();const v=b.dataset.e,on=isFav(v);
    ICH.menu.open([{label:on?'Unfavorite Emoji':'Favorite Emoji',icon:on?'starf':'star',onClick:()=>{const r=toggleFav(v);if(r==null)return;refreshFavs(root);const f=foot();if(f)f.__b=null}},
      {label:'Copy Emoji',icon:'copy',onClick:()=>copyEmoji(v)}],e.clientX,e.clientY,'ep-menu')});
  let qT=0;root.addEventListener('input',e=>{if(!e.target||e.target.id!=='emq')return;const val=e.target.value;cancelAnimationFrame(qT);qT=requestAnimationFrame(()=>search(root,val))});
  setTimeout(()=>{const q=$('#emq',root);q&&q.focus()},30)}
ICH.Emoji.favs=favList;ICH.Emoji.toggleFav=toggleFav;ICH.Emoji.isFav=isFav;
ICH.EmojiPicker={html:pickerHtml,bind:bindPicker,refreshFavs};
/* reactions: open the full picker */
A.reactPick=el=>{const id=el.dataset.id;const p=ICH.popout.open('<div class="expick rpick">'+ICH.EmojiPicker.html()+'</div>',el,{place:'top',cls:'expop rpop'});
  bindPicker(p,v=>{ICH.popout.close();const r=S().toggleReaction(id,v);if(r&&!r.ok)ICH.toast(r.error,'err')})};
/* ================= :autocomplete in the composer ================= */
let ac=null;
function acClose(){if(ac){ac.el.remove();ac=null}}
function acUpdate(t){const pos=t.selectionStart,before=t.value.slice(0,pos),m=/(^|\s):([a-zA-Z0-9_+\-]{2,30})$/.exec(before);if(!m)return acClose();
  const q=m[2].toLowerCase(),sid=curSid();const out=[];
  customGroups().forEach(g=>g.e.forEach(e=>{const a=aliasOf(e);if(a.toLowerCase().includes(q)&&canUse(e))out.push({v:':'+a+':',n:a,h:imgTag(e)})}));
  /* v1.21.3: like Discord: your skin tone, and :name_tone1-5: typed out */
  {const tm=/^(.+)_tone([1-5])?$/.exec(q),t=toneOf();
   if(tm){for(const o of ALL){if(out.length>=40)break;if(o.names.some(n=>n.startsWith(tm[1]))){const tt=tm[2]?+tm[2]:0;const list=tt?[tt]:[1,2,3,4,5];for(const k of list){const v=withTone(o.e,k);if(v!==o.e)out.push({v,n:o.names[0]+'_tone'+k,h:esc(v)})}}}}
   for(const o of ALL){if(out.length>=40)break;if(o.names.some(n=>n.startsWith(q))){const v=withTone(o.e,t),pn=o.names.find(n=>n.startsWith(q));out.push({v,n:v!==o.e&&pn===o.names[0]?toneName(o,t):pn,h:esc(v)})}}
   for(const o of ALL){if(out.length>=40)break;if(!o.names.some(n=>n.startsWith(q))&&o.names.some(n=>n.includes(q))){const v=withTone(o.e,t),pn=o.names.find(n=>n.includes(q));out.push({v,n:v!==o.e&&pn===o.names[0]?toneName(o,t):pn,h:esc(v)})}}}
  if(!out.length)return acClose();const list=out.slice(0,10);
  if(!ac){const el=document.createElement('div');el.className='emo-ac';document.body.appendChild(el);ac={el,i:0}}
  ac.list=list;ac.start=pos-m[2].length-1;ac.t=t;ac.i=Math.min(ac.i,list.length-1);
  ac.el.innerHTML='<div class="eac-h">Emoji matching <b>:'+esc(m[2])+'</b></div>'+list.map((x,i)=>'<div class="eac-r'+(i===ac.i?' on':'')+'" data-i="'+i+'"><span class="eac-e">'+x.h+'</span><span>:'+esc(x.n)+':</span></div>').join('');
  const r=(t.closest('.composer')||t).getBoundingClientRect();ac.el.style.left=r.left+'px';ac.el.style.width=r.width+'px';ac.el.style.top=(r.top-ac.el.offsetHeight-8)+'px'}
function acPick(i){if(!ac)return;const x=ac.list[i],t=ac.t;if(!x)return;const end=t.selectionStart;t.setRangeText(x.v+' ',ac.start,end,'end');{const e=/^:[^:]+:$/.test(x.v)&&byAlias(x.v.slice(1,-1));pushRecent(e?tokenOf(e):x.v)}acClose();t.dispatchEvent(new Event('input'));t.focus()}
document.addEventListener('input',e=>{if(e.target&&e.target.id==='composer')acUpdate(e.target)},true);
document.addEventListener('keydown',e=>{if(!ac||e.target!==ac.t)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();ac.i=(ac.i+(e.key==='ArrowDown'?1:-1)+ac.list.length)%ac.list.length;acUpdate(ac.t)}
  else if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();e.stopImmediatePropagation();acPick(ac.i)}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();acClose()}},true);
document.addEventListener('mousedown',e=>{if(!ac)return;const r=e.target.closest&&e.target.closest('.eac-r');if(r){e.preventDefault();acPick(+r.dataset.i)}else if(!e.target.closest('.emo-ac'))acClose()},true);
window.addEventListener('hashchange',acClose);
/* ================= polls ================= */
function pollOf(m){if(!m||m.sys)return null;if(online())return R().pollOf(m.chId,m.id);return m.poll||null}
const closed=p=>!!(p&&p.ends>0&&p.ends<=Date.now()+(online()?(+R().skew||0):0));
function tally(p){const c=p.opts.map(()=>0),voters=new Set();Object.keys(p.votes||{}).forEach(u=>{const raw=String(p.votes[u]||'');if(!/^[0-9](,[0-9])*$/.test(raw))return;const picks=[...new Set(raw.split(',').map(Number))].filter(i=>i<p.opts.length);if(!picks.length)return;voters.add(u);(p.multi?picks:picks.slice(0,1)).forEach(i=>c[i]++)});return {c,total:voters.size}}
function myVote(p){const raw=String((p.votes||{})[S().meId()]||'');if(!/^[0-9](,[0-9])*$/.test(raw))return [];return [...new Set(raw.split(',').map(Number))].filter(i=>i<p.opts.length)}
const left=ms=>{const h=Math.floor(ms/3600e3);return h>=48?Math.round(h/24)+'d left':h>=1?h+'h left':Math.max(1,Math.ceil(ms/6e4))+'m left'};
function pollHtml(m,p){const t=tally(p),mine=myVote(p),over=closed(p),reveal=mine.length>0||over,max=Math.max(...t.c);
  const sk=online()?(+R().skew||0):0,when=over?'Poll closed':p.ends?left(p.ends-Date.now()-sk):'No end time';
  return '<div class="poll'+(over?' over':'')+(reveal?' reveal':'')+'" data-poll="'+esc(m.id)+'"><div class="poll-q">'+ICH.md(p.text,{emoAuthor:m.authorId})+'</div><div class="poll-sub">'+(p.multi?'Select one or more answers':'Select one answer')+'</div><div class="poll-opts">'+
    p.opts.map((o,i)=>{const n=t.c[i],pct=t.total?Math.round(100*n/t.total):0,on=mine.includes(i),win=over&&n===max&&n>0;
      return '<button class="poll-opt'+(on?' on':'')+(win?' win':'')+'" data-act="pollVote" data-id="'+esc(m.id)+'" data-i="'+i+'"'+(over?' disabled':'')+' aria-pressed="'+on+'">'+(reveal?'<span class="po-fill" style="width:'+pct+'%"></span>':'')+'<span class="po-txt">'+ICH.md(o,{emoAuthor:m.authorId})+'</span>'+(reveal?'<span class="po-n">'+n+' vote'+(n===1?'':'s')+'</span><span class="po-pct">'+pct+'%</span>':'')+'<span class="po-mark'+(p.multi?' sq':'')+'">'+(on?icon('check',12):'')+'</span></button>'}).join('')+
    '</div><div class="poll-foot"><span>'+t.total+' vote'+(t.total===1?'':'s')+' · '+esc(when)+'</span>'+(mine.length&&!over?'<button class="lnk" data-act="pollClear" data-id="'+esc(m.id)+'">Remove Vote</button>':'')+(!over&&m.authorId===S().meId()?'<button class="lnk" data-act="pollEnd" data-id="'+esc(m.id)+'">End Poll Now</button>':'')+(!reveal?'<span class="poll-hint">Vote to see results</span>':'')+(t.total?'<button class="lnk" data-act="pollVotes" data-id="'+esc(m.id)+'">View Votes</button>':'')+'</div></div>'}
async function writeVote(m,list){const me=S().meId();
  if(online())return R().update({['polls/'+m.chId+'/'+m.id+'/v/'+me]:list.length?list.join(','):null});
  const p=Object.assign({},m.poll),v=Object.assign({},p.votes);if(list.length)v[me]=list.join(',');else delete v[me];p.votes=v;ICH.IDB.put('messages',Object.assign({},m,{poll:p}))}
A.pollVote=async el=>{const m=ICH.IDB.get('messages',el.dataset.id),p=pollOf(m);if(!p||closed(p))return;const i=+el.dataset.i,cur=myVote(p);
  const next=p.multi?(cur.includes(i)?cur.filter(x=>x!==i):cur.concat(i).sort()):(cur.length===1&&cur[0]===i?[]:[i]);
  try{await writeVote(m,next)}catch(e){ICH.toast('Couldn’t vote: '+(e.message||e),'err')}};
/* v1.22.5: View Votes (anyone, Discord-style): the answers on the left, who picked the selected one on the right */
function votersOf(p){const by=p.opts.map(()=>[]);Object.keys(p.votes||{}).forEach(u=>{const raw=String(p.votes[u]||'');if(!/^[0-9](,[0-9])*$/.test(raw))return;
  const picks=[...new Set(raw.split(',').map(Number))].filter(i=>i<p.opts.length);(p.multi?picks:picks.slice(0,1)).forEach(i=>by[i].push(u))});
  by.forEach(l=>l.sort((a,b)=>S().displayName(a).localeCompare(S().displayName(b))));return by}
function viewVotes(id,start){const m=ICH.IDB.get('messages',id),p0=pollOf(m);if(!p0)return ICH.toast('That poll isn’t loaded.','err');
  let sel=typeof start==='number'?start:0,shut=false;
  const opts=p=>{const by=votersOf(p);return p.opts.map((o,i)=>'<button class="pv-opt'+(i===sel?' on':'')+'" data-i="'+i+'" role="tab" aria-selected="'+(i===sel)+'"><span class="pv-t">'+ICH.md(String(o),{emoAuthor:m.authorId})+'</span><span class="pv-n">'+by[i].length+'</span></button>').join('')};
  const list=p=>{const l=votersOf(p)[sel]||[];if(!l.length)return '<div class="pv-empty">'+icon('usercheck',28)+'<p>No votes for this answer'+(closed(p)?'.':' yet.')+'</p></div>';
    if(online()&&R().wantLegacyUser)l.forEach(u=>{if(!S().user(u))try{R().wantLegacyUser(u)}catch(_){}});
    return l.map(u=>{const U=S().user(u)||{id:u,username:''};return '<div class="pv-row" data-ctx="user:'+esc(u)+'"><span data-act="profile" data-id="'+esc(u)+'" role="button" tabindex="0">'+ICH.ui.avatar(U,32,{deco:false})+'</span><div class="pv-who"><b>'+esc(S().displayName(u))+'</b><small>'+esc(U.username||'')+'</small></div>'+(u===S().meId()?'<span class="pv-you">You</span>':'')+'</div>'}).join('')};
  const head=p=>{const t=tally(p);return t.total+' vote'+(t.total===1?'':'s')+(closed(p)?' · Final results':'')};
  ICH.modal.open({title:'Poll Results',cls:'pv-modal',html:'<div class="pv-q"></div><div class="pv-sub muted sm"></div><div class="pv"><div class="pv-opts" role="tablist"></div><div class="pv-list" role="tabpanel"></div></div>',
    footer:'<button class="btn primary" data-close>Done</button>',onClose:()=>{shut=true},
    mount:el=>{const q=el.querySelector('.pv-q'),sub=el.querySelector('.pv-sub'),o=el.querySelector('.pv-opts'),l=el.querySelector('.pv-list');
      const draw=()=>{const p=pollOf(ICH.IDB.get('messages',id))||p0;q.innerHTML=ICH.md(p.text||'',{emoAuthor:m.authorId});sub.textContent=head(p);o.innerHTML=opts(p);l.innerHTML=list(p);el.__pvh=opts(p)+list(p)+head(p)};
      o.addEventListener('click',e=>{const b=e.target.closest('.pv-opt');if(!b)return;sel=+b.dataset.i;draw()});draw();
      /* votes keep coming in while it's open, and voters' names load in: redraw when anything shown changed */
      const tick=()=>{if(shut||!el.isConnected)return;const p=pollOf(ICH.IDB.get('messages',id))||p0,h=opts(p)+list(p)+head(p);if(h!==el.__pvh){el.__pvh=h;draw()}setTimeout(tick,1000)};el.__pvh=null;tick()}})}
ICH.Polls={of:m=>pollOf(m),viewVotes};
A.pollVotes=el=>viewVotes(el.dataset.id);
A.pollClear=async el=>{const m=ICH.IDB.get('messages',el.dataset.id);try{await writeVote(m,[])}catch(e){ICH.toast('Couldn’t remove your vote','err')}};
A.pollEnd=async el=>{const m=ICH.IDB.get('messages',el.dataset.id);if(!await ICH.modal.confirm({title:'End Poll Now?',text:'This will end the poll for everyone. Results become final.',ok:'End Poll',danger:true}))return;
  if(online())return R().update({['polls/'+m.chId+'/'+m.id+'/q/ends']:Math.round(Date.now()+(+R().skew||0)-1000)}).catch(e=>ICH.toast('Couldn’t end it','err'));
  ICH.IDB.put('messages',Object.assign({},m,{poll:Object.assign({},m.poll,{ends:Date.now()-1000})}))};
const clean=(s,n)=>String(s||'').replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,n);
A.createPoll=()=>{const c=ICH.Chat.ctxInfo(ICH.route);if(!c.id)return;
  const row=i=>'<div class="pc-row"><input class="input" data-pc="'+i+'" maxlength="55" placeholder="Type your answer"><button class="ibtn sm" data-pcdel="'+i+'" aria-label="Remove answer">'+icon('trash',16)+'</button></div>';
  ICH.modal.open({title:'Create a Poll',cls:'poll-modal',html:'<label class="lbl">Question</label><input class="input" id="pcQ" maxlength="200" placeholder="What question do you want to ask?"><label class="lbl">Answers</label><div id="pcOpts">'+row(0)+row(1)+'</div><button class="btn secondary sm" id="pcAdd">'+icon('plus',14)+' Add another answer</button>'+
    '<div class="pc-bottom"><div><label class="lbl">Duration</label><select class="input" id="pcDur"><option value="1">1 hour</option><option value="4">4 hours</option><option value="8">8 hours</option><option value="24" selected>24 hours</option><option value="72">3 days</option><option value="168">1 week</option><option value="0">No end time</option></select></div>'+
    '<label class="pc-multi"><input type="checkbox" id="pcMulti"><span class="cbx"></span>Allow Multiple Answers</label></div>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="pcPost">Post</button>',
    mount:(el,close)=>{let n=2;const opts=$('#pcOpts',el);
      $('#pcAdd',el).onclick=()=>{if(opts.children.length>=10)return ICH.toast('Up to 10 answers.');opts.insertAdjacentHTML('beforeend',row(n++));opts.lastElementChild.querySelector('input').focus()};
      el.addEventListener('click',e=>{const d=e.target.closest('[data-pcdel]');if(d&&opts.children.length>2)d.parentElement.remove()});
      $('#pcPost',el).onclick=async()=>{const q=clean($('#pcQ',el).value,200),o=[...opts.querySelectorAll('input')].map(i=>clean(i.value,80)).filter(Boolean);
        if(q.length<2)return ICH.toast('Ask a question first.','err');if(o.length<2)return ICH.toast('A poll needs at least two answers.','err');if(new Set(o.map(x=>x.toLowerCase())).size!==o.length)return ICH.toast('Two answers are the same.','err');
        const hrs=+$('#pcDur',el).value,multi=$('#pcMulti',el).checked,sk=online()?(+R().skew||0):0;
        const body='\u{1F4CA} **'+q+'**\n'+o.map((x,i)=>(i+1)+'. '+x).join('\n');
        const r=S().sendMessage(c.id,{text:body});if(!r.ok)return ICH.toast(r.error,'err');close();
        const qv={text:q,multi,at:Math.round(Date.now()+sk),opts:{}};o.forEach((x,i)=>qv.opts[i]=x);if(hrs)qv.ends=Math.round(Date.now()+sk+hrs*3600e3);
        if(!online()){const m=ICH.IDB.get('messages',r.message.id);ICH.IDB.put('messages',Object.assign({},m,{poll:Object.assign({votes:{}},qv,{opts:o})}));return}
        try{await ICH.IDB.flush()}catch(_){}
        /* v1.21.2: the answers can only be attached once the question is in the database. If the question itself didn't send,
           say so (it has a Retry button) instead of blaming the rules; otherwise keep trying for ~20 s on a slow connection */
        const failed=()=>{const mm=ICH.IDB.get('messages',r.message.id);return !mm||mm.failed};
        for(let k=0;k<6;k++){if(failed())return ICH.toast('Your poll didn’t send. Press Retry on it, then make the poll again.','err');
          try{await R().update({['polls/'+c.id+'/'+r.message.id+'/q']:qv});return}catch(e){await new Promise(z=>setTimeout(z,700*(k+1)))}}
        ICH.toast('The question was posted but its answers couldn’t be attached. Check your connection; if it keeps happening, publish the latest database rules.','err')}}})};
/* the + button: Upload a File / Create a Poll */
/* v1.21.2: on phones the gift button lives in this menu (the message box had no room left for typing) */
A.plusMenu=el=>ICH.menu.openFor(el,[{label:'Upload a File',icon:'upload',onClick:()=>A.attach()},ICH.Camera&&ICH.Camera.ok()&&{label:'Take a Photo',icon:'camera',onClick:()=>ICH.Camera.open()},{label:'Create Poll',icon:'chart',onClick:()=>A.createPoll()}].concat(matchMedia('(max-width:600px)').matches&&A.giftHere&&document.querySelector('.cin .cgift')?[{label:'Send a Gift',icon:'gift',onClick:()=>A.giftHere()}]:[]),{up:true,cls:'plusmenu'});
/* ================= invite cards ================= */
const INV_RX=/(?:https?:\/\/[^\s<]*?)?#\/invite\/([A-Za-z0-9_-]{4,40})/g;
const invCache=new Map();
function loadInv(code){if(invCache.has(code))return invCache.get(code);const st={state:'loading'};invCache.set(code,st);
  const ref=()=>online()&&S().inviteLink?S().inviteLink(code):code;
  const done=()=>{const p=S().previewInvite(ref());st.state=p.state;st.server=p.server||null;ICH.refresh(['messages'])};
  if(online()&&ICH.loadInvite)ICH.loadInvite(code).then(g=>{if(!g){st.state='invalid';ICH.refresh(['messages']);return}done()}).catch(()=>{st.state='invalid';ICH.refresh(['messages'])});else setTimeout(done,0);
  return st}
function invHtml(code,mine){const st=loadInv(code);
  if(st.state==='loading')return '<div class="inv-card loading"><div class="inv-h">'+(mine?'You sent an invite to join a server':'You’ve been invited to join a server')+'</div><div class="inv-b"><span class="inv-ic sk"></span><div class="inv-t"><span class="sk sk1"></span><span class="sk sk2"></span></div></div></div>';
  if(!st.server||st.state==='invalid'||st.state==='expired'||st.state==='maxed')return '<div class="inv-card bad"><div class="inv-h">'+(mine?'You sent an invite, but…':'You received an invite, but…')+'</div><div class="inv-b"><span class="inv-ic badic">'+icon('x',22)+'</span><div class="inv-t"><b class="inv-bad">Invalid Invite</b><small>'+(st.state==='expired'?'This invite has expired.':st.state==='maxed'?'This invite has been used up.':mine?'Try sending a new invite!':'Ask for a new invite!')+'</small></div></div></div>';
  const s=st.server,stt=online()&&R().srvStats?R().srvStats(s.id):{members:S().members?S().members(s.id).length:0,online:null},member=S().isMember(s.id,S().meId());
  return '<div class="inv-card"><div class="inv-h">'+(mine?'You sent an invite to join a server':'You’ve been invited to join a server')+'</div><div class="inv-b"><span class="inv-ic">'+ui.srvIcon(s,50)+'</span><div class="inv-t"><b>'+esc(s.name)+'</b><small>'+(stt.online!=null?'<i class="idot on"></i>'+stt.online.toLocaleString()+' Online ':'')+'<i class="idot"></i>'+(stt.members||0).toLocaleString()+' Member'+(stt.members===1?'':'s')+'</small></div>'+
    (st.state==='banned'?'<button class="btn secondary" disabled>Banned</button>':member?'<button class="btn secondary inv-go" data-act="openServer" data-id="'+esc(s.id)+'">Joined</button>':'<button class="btn green inv-join" data-act="invJoin" data-code="'+esc(code)+'">Join</button>')+'</div></div>'}
A.invJoin=async el=>{const code=el.dataset.code;el.disabled=true;const link=S().inviteLink?S().inviteLink(code):code;
  try{const r=await S().joinByInvite(online()?link:code);if(r&&r.ok===false){el.disabled=false;return ICH.toast(r.error||'Couldn’t join','err')}
    setTimeout(()=>{invCache.delete(code);ICH.refresh(['messages'])},1500);if(r&&r.pending)return;const s=r&&r.server;if(s){ICH.toast('Joined '+s.name,'ok');A.openServer({dataset:{id:s.id}})}}catch(e){el.disabled=false;ICH.toast(e.message||'Couldn’t join','err')}};
/* ================= hooks into chat rendering ================= */
const Chat=ICH.Chat;
Chat.hidesText=m=>!!pollOf(m);
Chat.extras=function(m){let h='';const p=pollOf(m);if(p)h+=pollHtml(m,p);
  if(m.text&&m.text.indexOf('/invite/')>=0){const seen=new Set();let x;INV_RX.lastIndex=0;while((x=INV_RX.exec(m.text))&&seen.size<3){if(!seen.has(x[1])){seen.add(x[1]);h+=invHtml(x[1],m.authorId===S().meId())}}}
  return h};
/* the whole message is just the invite link -> Discord hides the link text? (it keeps it) - we keep it too */
/* ================= server emoji management (Server Settings -> Emoji) ================= */
function squareImg(file){return new Promise((res,rej)=>{if(!file||!/^image\//.test(file.type))return rej(new Error('Pick an image.'));if(file.size>2*1048576)return rej(new Error('Keep it under 2 MB.'));
  const fr=new FileReader();fr.onerror=()=>rej(new Error('Could not read that file.'));fr.onload=()=>{const d=String(fr.result);if(/^data:image\/gif/.test(d)){return d.length>120000?rej(new Error('That GIF is too big (keep it under ~80 KB).')):res(d)}
    const im=new Image();im.onerror=()=>rej(new Error('That image could not be opened.'));im.onload=()=>{const N=96,c=document.createElement('canvas');c.width=N;c.height=N;const x=c.getContext('2d'),sd=Math.min(im.width,im.height);x.drawImage(im,(im.width-sd)/2,(im.height-sd)/2,sd,sd,0,0,N,N);res(c.toDataURL('image/png'))};im.src=d};fr.readAsDataURL(file)})}
ICH.serverEmojiSection=function(s){const me=S().meId(),can=S().can(s.id,me,'manageExpressions')||s.ownerId===me||S().isOwner(me),list=emojiOf(s.id);
  if(online())R().watchEmoji(s.id);
  return '<h2>Emoji</h2><p class="muted">Add up to '+slotsOf(s.id)+' custom emoji'+(S().boostLevel(s.id)<3?' (more with Server Boosts)':'')+'. Members with Nitro or Nitro Basic can use them (and react with them) here, in every other server and in DMs, and everyone sees them. Without Nitro you can still add to a custom reaction that’s already on a message.</p>'+
    (can?'<div class="emo-up"><input class="input" id="emoName" maxlength="32" placeholder="emoji_name"><label class="btn primary">'+icon('upload',16)+' Upload Emoji<input type="file" id="emoFile" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label></div>':'')+
    '<div class="emo-h"><span>Image</span><span>Name</span><span>Uploaded by</span><span></span></div>'+(list.length?list.map(e=>'<div class="emo-row"><span>'+imgTag(e,'big')+'</span><span>:'+esc(e.name)+':</span><span>'+esc(e.by!=null?S().displayName(String(e.by)):'')+'</span><span>'+(can?'<button class="ibtn sm" data-act="emoDel" data-sid="'+esc(s.id)+'" data-id="'+esc(e.id)+'" aria-label="Delete emoji">'+icon('trash',16)+'</button>':'')+'</span></div>').join(''):'<div class="muted pad">No custom emoji yet.</div>')+
    '<p class="muted sm">'+list.length+' of '+slotsOf(s.id)+' slots used.</p>'};
ICH.bindServerEmoji=function(p,sid){const f=$('#emoFile',p);if(!f)return;f.onchange=async()=>{const file=f.files[0];f.value='';let name=($('#emoName',p).value||'').trim()||String(file&&file.name||'').replace(/\.[a-z]+$/i,'');name=name.replace(/[^a-zA-Z0-9_]/g,'_').slice(0,32);
  if(!/^[a-zA-Z0-9_]{2,32}$/.test(name))return ICH.toast('Names need 2-32 letters, numbers or underscores.','err');
  if(emojiOf(sid).some(e=>e.name.toLowerCase()===name.toLowerCase()))return ICH.toast('This server already has :'+name+':','err');if(emojiOf(sid).length>=slotsOf(sid))return ICH.toast('This server is at '+slotsOf(sid)+' emoji. Server Boosts add more slots.','err');
  try{const img=await squareImg(file);const id=online()?R().pushId():'e'+Date.now().toString(36);
    if(online())await R().update({['serverEmoji/'+sid+'/'+id]:{name,img,by:Number(S().meId())||0,at:Math.round(Date.now()+(+R().skew||0))}});
    else{const all=Object.assign({},localEmoji());all[sid]=Object.assign({},all[sid],{[id]:{name,img,by:S().meId(),at:Date.now()}});ICH.IDB.put('settings',{id:LOCAL_KEY,value:all})}
    ICH.toast('Added :'+name+':','ok');ICH.render()}catch(e){ICH.toast(/denied/i.test(e.message||'')?'You need Manage Expressions in this server.':e.message,'err')}}};
A.emoDel=async el=>{const sid=el.dataset.sid,id=el.dataset.id;if(!await ICH.modal.confirm({title:'Delete Emoji',text:'Delete this emoji? Messages that used it will show its :name: instead.',ok:'Delete',danger:true}))return;
  try{if(online())await R().update({['serverEmoji/'+sid+'/'+id]:null});else{const all=Object.assign({},localEmoji());if(all[sid]){all[sid]=Object.assign({},all[sid]);delete all[sid][id]}ICH.IDB.put('settings',{id:LOCAL_KEY,value:all})}ICH.render()}catch(e){ICH.toast('Couldn’t delete it','err')}};
})();
