/* js/features/emojipack.js - v1.21.8 emoji packs. Emoji everywhere on the page (messages, names, bios, reactions, the
 * picker, …) are drawn as pictures from the pack you pick in Settings → Appearance → Emoji, like Discord draws Twemoji.
 *   twemoji   Discord style (Twemoji)            default
 *   fluent    Windows 11 (Microsoft Fluent, flat)
 *   fluent3d  3D (Microsoft Fluent 3D)
 *   google    Google (Noto, like Android)
 *   system    Your device's own emoji (Apple on iPhone / iPad / Mac, Windows on PC, Samsung on Galaxy …)
 * Pictures come from jsDelivr (public npm packages, loaded only when an emoji is on screen). If a picture is missing the
 * emoji stays as text, so nothing ever disappears. Text you type (inputs, the composer) is never touched, and copying a
 * message still copies the emoji themselves (the picture's alt text).
 * The choice is saved in ich2/prefs/<you>/emojiPack (rules only allow the five names above) and in this browser. */
(function(){
'use strict';
const ICH=window.ICH;
const PACKS={
  twemoji:{name:'Discord style',sub:'Twemoji, the emoji Discord uses',url:c=>'https://cdn.jsdelivr.net/npm/@twemoji/svg@15.0.0/'+c+'.svg',tw:true},
  fluent:{name:'Windows 11',sub:'Microsoft Fluent emoji',url:c=>'https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-flat@1.1.0/assets/'+c+'.svg'},
  fluent3d:{name:'3D',sub:'Microsoft Fluent 3D emoji',url:c=>'https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1.1.0/assets/'+c+'.webp'},
  google:{name:'Google',sub:'Noto emoji, like Android',url:c=>'https://cdn.jsdelivr.net/npm/emoji-datasource-google@16.0.0/img/google/64/'+c+'.png'},
  system:{name:'Your device',sub:'Apple emoji on iPhone, iPad and Mac, Windows emoji on a PC, Samsung on Galaxy phones',url:null}};
const DEF='twemoji',LS='ich.emojiPack';
const valid=k=>Object.prototype.hasOwnProperty.call(PACKS,k);
let cur=(()=>{try{const v=localStorage.getItem(LS);return valid(v)?v:DEF}catch(_){return DEF}})();
/* an emoji: keycap, flag pair, or a pictograph with its variation selector / skin tone / ZWJ joins */
const SEQ=/[#*0-9]\uFE0F?\u20E3|[\u{1F1E6}-\u{1F1FF}]{1,2}|\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}]|[\u{E0020}-\u{E007F}]|\u200D\p{Extended_Pictographic}\uFE0F?[\u{1F3FB}-\u{1F3FF}]?)*/gu;
const QUICK=/[\u00a9\u00ae\u203c-\u3299\u{1F000}-\u{1FAFF}\u{E0020}-\u{E007F}#*0-9]/u;
const hexOf=s=>[...s].map(c=>c.codePointAt(0).toString(16)).join('-');
/* file names: Twemoji drops FE0F unless the emoji has a ZWJ; the others keep it. Try one, then the other. */
function names(s,tw){const full=hexOf(s),strip=full.split('-').filter(x=>x!=='fe0f').join('-'),twn=full.includes('200d')?full:strip;
  const list=tw?[twn,full,strip]:[full,strip,twn];return list.filter((x,i)=>list.indexOf(x)===i)}
/* © ® ™ and plain digits are text unless they come with FE0F, like Discord */
const TEXTY=/^[\u00a9\u00ae\u2122\u2139\u2194-\u2199\u21a9\u21aa\u2328\u23cf\u23ed-\u23ef\u23f1\u23f2\u23f8-\u23fa\u24c2\u25aa\u25ab\u25b6\u25c0\u25fb\u25fc\u2600-\u2604\u260e\u2611\u2618\u261d\u2620\u2622\u2623\u2626\u262a\u262e\u262f\u2638-\u263a\u2640\u2642\u265f\u2660\u2663\u2665\u2666\u2668\u267b\u267e\u2692\u2694-\u2697\u2699\u269b\u269c\u26a0\u26a7\u26b0\u26b1\u26c8\u26cf\u26d1\u26d3\u26e9\u26f0\u26f1\u26f4\u26f7\u26f8\u2702\u2708\u2709\u270c\u270d\u270f\u2712\u2714\u2716\u271d\u2721\u2733\u2734\u2744\u2747\u2763\u2764\u27a1\u2934\u2935\u2b05-\u2b07\u3030\u303d\u3297\u3299]$/u;
const isEmoji=s=>!(s.length===1&&TEXTY.test(s));
function imgFor(s,pack){const p=PACKS[pack||cur];if(!p||!p.url)return null;const n=names(s,p.tw),im=document.createElement('img');
  im.className='emo';im.alt=s;im.draggable=false;im.dataset.n=n.join(' ');im.dataset.i='0';im.src=p.url(n[0]);return im}
/* a picture that fails tries the next file name, then turns back into text */
document.addEventListener('error',e=>{const im=e.target;if(!im||im.tagName!=='IMG'||!im.classList||!(im.classList.contains('emo')||im.classList.contains('emo-fixed')))return;
  const n=(im.dataset.n||'').split(' '),i=(+im.dataset.i||0)+1,p=PACKS[im.dataset.p||cur];
  if(p&&p.url&&i<n.length){im.dataset.i=String(i);im.src=p.url(n[i]);return}
  if(im.classList.contains('emo-fixed')){im.replaceWith(document.createTextNode(im.alt));return}
  const t=document.createElement('span');t.className='emo-txt';t.textContent=im.alt;im.replaceWith(t)},true);
/* ---------- the page walk ---------- */
const SKIP=new Set(['INPUT','TEXTAREA','SCRIPT','STYLE','NOSCRIPT','CODE','PRE','OPTION','SELECT','TITLE','svg','SVG','CANVAS','KBD']);
function skipNode(el){for(let n=el;n&&n!==document.body;n=n.parentNode){if(n.nodeType!==1)continue;if(SKIP.has(n.tagName)||n.isContentEditable||n.namespaceURI==='http://www.w3.org/2000/svg')return true;
  if(n.classList&&(n.classList.contains('no-emo')||n.classList.contains('emo-txt')))return true}return false}
function doText(t){const v=t.nodeValue;if(!v||!QUICK.test(v))return;const p=t.parentNode;if(!p||skipNode(p))return;const lazy=!!(p.closest&&p.closest('.ep-grid,.ep-body,.ep-list'));
  SEQ.lastIndex=0;let m,last=0,frag=null;
  while((m=SEQ.exec(v))){const s=m[0];if(!isEmoji(s))continue;const im=imgFor(s);if(!im)return;if(lazy)im.loading='lazy';
    if(!frag)frag=document.createDocumentFragment();if(m.index>last)frag.appendChild(document.createTextNode(v.slice(last,m.index)));frag.appendChild(im);last=m.index+s.length}
  if(!frag)return;if(last<v.length)frag.appendChild(document.createTextNode(v.slice(last)));
  /* v1.21.9: the pictures go in a wrapper that remembers the original text (as its __sig). The page's patcher matches
     pieces by that text, so when the list around it redraws (someone comes online, a new DM) this wrapper is kept as it
     is, instead of being swapped for the text and drawn again: that was the flashing in DMs. */
  const w=document.createElement('span');w.className='emo-w';w.__sig=v;w.appendChild(frag);t.replaceWith(w)}
function doTree(root){if(!root)return;if(root.nodeType===3){doText(root);return}if(root.nodeType!==1||!cur||!PACKS[cur].url)return;
  if(SKIP.has(root.tagName)||root.isContentEditable)return;if(!QUICK.test(root.textContent||''))return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>QUICK.test(n.nodeValue||'')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}),list=[];
  let n;while((n=w.nextNode()))list.push(n);list.forEach(doText)}
let mo=null;
function start(){if(mo)return;mo=new MutationObserver(ms=>{if(!PACKS[cur].url)return;for(const m of ms){if(m.type==='characterData')doText(m.target);else m.addedNodes.forEach(doTree)}});
  mo.observe(document.body,{childList:true,subtree:true,characterData:true});doTree(document.body)}
/* switching packs: swap every picture, or put the text back for "Your device" */
function apply(pack){if(!valid(pack))pack=DEF;const was=cur;cur=pack;try{localStorage.setItem(LS,pack)}catch(_){}
  document.documentElement.dataset.emoji=pack;if(!document.body)return;
  if(!PACKS[pack].url){document.querySelectorAll('img.emo').forEach(im=>im.replaceWith(document.createTextNode(im.alt)));document.querySelectorAll('span.emo-w').forEach(w=>{const t=document.createTextNode(w.textContent);w.replaceWith(t)});document.querySelectorAll('span.emo-txt').forEach(s=>s.replaceWith(document.createTextNode(s.textContent)));return}
  if(was!==pack){document.querySelectorAll('img.emo').forEach(im=>{const n=names(im.alt,PACKS[pack].tw);im.dataset.n=n.join(' ');im.dataset.i='0';im.src=PACKS[pack].url(n[0])});
    document.querySelectorAll('span.emo-txt').forEach(s=>s.replaceWith(document.createTextNode(s.textContent)))}
  doTree(document.body)}
/* a small sample row for the settings page, in a given pack */
function sample(pack,str){const p=PACKS[pack];str=str||'\u{1F480}\u{1F62D}\u2764\uFE0F\u{1F525}\u{1F44D}\u{1F384}';
  if(!p.url)return '<span class="emo-sample no-emo sys">'+str+'</span>';
  return '<span class="emo-sample">'+[...str.matchAll(SEQ)].map(m=>{const n=names(m[0],p.tw);return '<img class="emo-fixed" alt="'+m[0]+'" data-p="'+pack+'" data-n="'+n.join(' ')+'" data-i="0" src="'+p.url(n[0])+'" draggable="false">'}).join('')+'</span>'}
/* follow the saved setting once you're signed in */
function syncFromPrefs(){try{const S=ICH.Store;if(!S||!S.meId||!S.meId())return;const v=S.pref('emojiPack',null);if(v&&valid(v)&&v!==cur)apply(v)}catch(_){}}
/* swap the emoji shown in an element without a blank moment: the new picture is loaded first, then put in place
   (the chat box emoji button changes face on hover) */
const ready=new Map();
function preload(list){const p=PACKS[cur];if(!p||!p.url)return;list.forEach(s=>{const u=p.url(names(s,p.tw)[0]);if(ready.has(u))return;const im=new Image();im.decoding='async';ready.set(u,im);im.src=u;(im.decode?im.decode():Promise.resolve()).catch(()=>{})})}
function swap(el,s){if(!el)return;const p=PACKS[cur],im=el.querySelector&&el.querySelector('img.emo');
  if(!p||!p.url||!im){el.textContent=s;return}
  const n=names(s,p.tw),u=p.url(n[0]),put=()=>{if(!el.contains(im))return;im.alt=s;im.dataset.n=n.join(' ');im.dataset.i='0';im.src=u};
  let pre=ready.get(u);if(!pre){pre=new Image();pre.src=u;ready.set(u,pre)}
  if(pre.complete&&pre.naturalWidth)put();else (pre.decode?pre.decode():new Promise(r=>pre.onload=r)).then(put).catch(()=>{})}
ICH.EmojiPack={PACKS,DEF,preload,swap,get:()=>cur,set(pack){if(!valid(pack))return;apply(pack);try{if(ICH.Store&&ICH.Store.meId&&ICH.Store.meId())ICH.Store.setPref('emojiPack',pack)}catch(e){console.warn('[emoji] save',e)}},sample,names,apply,doTree};
ICH.actions=ICH.actions||{};
ICH.actions.setEmojiPack=el=>{const v=el.dataset.v;if(!valid(v))return;ICH.EmojiPack.set(v);ICH.render&&ICH.render();ICH.toast&&ICH.toast('Emoji: '+PACKS[v].name)};
document.documentElement.dataset.emoji=cur;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
setInterval(syncFromPrefs,3000);window.addEventListener('ich-ready',syncFromPrefs);
})();
