/* js/features/vusblock.js - v1.20.6: VUS (VUS Unblocked Hub) isn't allowed anywhere on Itsuki's Chat Hub.
 *
 *   - Sending or editing a message that says VUS (or links to it) is refused: here, and by the database rules for any page
 *     (the pattern is api/_filter.json "vus", the same one the rules use).
 *   - Links that don't say VUS but lead there (a shortened link, a renamed site) are caught from their embed: if the page's
 *     name, title, description or real address says VUS, the message is treated the same way.
 *   - A VUS message is hidden for everyone at once, and deleted: by its author's page (anyone can delete their own), or,
 *     a little later, by the page of anyone allowed to delete it (server owners / ICH staff), in case the author left.
 *   - A reply to a VUS message shows the original as deleted. */
(function(){
'use strict';
const ICH=window.ICH=window.ICH||{};const S=()=>ICH.Store;
const MSG='Links to or mentions of VUS aren’t allowed on Itsuki’s Chat Hub.';
const text=s=>!!(s&&ICH.Filter&&ICH.Filter.isVus&&ICH.Filter.isVus(s));
/* what a link turned out to be (its embed), once some page has looked it up */
function linkIsVus(u){if(text(u))return true;const E=ICH.Embeds;if(!E||!E.peek)return false;let d=null;try{d=E.peek(u)}catch(_){}
  if(!d||typeof d!=='object')return false;
  return ['site','title','desc','author','url','siteUrl','authorUrl','foot'].some(k=>typeof d[k]==='string'&&text(d[k]))}
const urlMemo=new Map();
function urlsOf(t){let l=urlMemo.get(t);if(l)return l;try{l=ICH.Embeds&&ICH.Embeds.urlsOf?ICH.Embeds.urlsOf(t):[]}catch(_){l=[]}
  if(urlMemo.size>3000)urlMemo.clear();urlMemo.set(t,l);return l}
function isMsg(m){if(!m||m.sys||typeof m.text!=='string'||!m.text)return false;
  if(m.authorId!=null&&ICH.textFree(m.authorId))return false;   /* v1.26.2: account 3000 may */
  const plain=ICH.Mentions&&ICH.Mentions.plain?(()=>{try{return ICH.Mentions.plain(m.text)}catch(_){return m.text}})():m.text;
  if(text(m.text)||text(plain))return true;
  if(m.text.indexOf('http')<0&&m.text.indexOf('www.')<0)return false;
  return urlsOf(m.text).some(linkIsVus)}
ICH.Vus={MSG,text,isMsg,linkIsVus};

/* ---- remove the ones that got through (sent before this version, from an old page, or a link whose embed says VUS) ---- */
const tried=new Map();   /* id -> when we first saw it */
function sweep(){const St=S(),D=ICH.IDB;if(!St||!D||!D.all||!St.meId||!St.meId())return;let all=[];try{all=D.all('messages')||[]}catch(_){return}
  const me=St.meId(),now=Date.now();
  all.forEach(m=>{if(!m||!m.id||m.sending||m.failed||m.cached||m.local||m.ephemeral||m.visibleTo)return;
    let bad=false;try{bad=isMsg(m)}catch(_){}if(!bad)return;
    const first=tried.get(m.id);if(first===-1)return;if(!first){tried.set(m.id,now);if(String(m.authorId)!==String(me))return}
    /* the author removes it at once; anyone else who may delete it waits 8-20 s so the author's page goes first */
    if(String(m.authorId)!==String(me)&&now-(first||now)<8000+(Number(String(me).slice(-2))||0)*120)return;
    let can=false;try{can=St.canDeleteMsg(m)}catch(_){}if(!can){tried.set(m.id,-1);return}
    tried.set(m.id,-1);try{const r=St.deleteMessage(m.id);if(r&&r.ok)console.info('[ich] removed a VUS message',m.id)}catch(e){console.warn('[ich] VUS remove',e)}})}
setInterval(sweep,2500);
/* a redraw (a link's embed arriving, new messages) can turn up a new one: check soon after */
let soon=0;const later=()=>{if(soon)return;soon=setTimeout(()=>{soon=0;sweep()},400)};
const hook=()=>{const D=ICH.IDB;if(D&&D.onChange){D.onChange(s=>{if(s==='messages'||s==='*')later()});return true}return false};
if(!hook()){const t=setInterval(()=>{if(hook())clearInterval(t)},1000)}
})();
