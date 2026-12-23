/* js/core/util.js - tiny helpers shared by every module */
(function(){
'use strict';
const ICH=window.ICH=window.ICH||{};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* v1.19.1: half an emoji (a "lone surrogate") made encodeURIComponent throw "URI malformed", which crashed drawing the whole
   channel for everyone who opened it. It gets in when text is cut in the middle of an emoji (.slice / charAt(0) on a name
   that starts with one) or from a modified client. wf() swaps any half-emoji for the replacement character; cut() trims to
   n characters without splitting an emoji. encodeURIComponent itself no longer throws on such text. */
const LONE=/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g;
const wf=s=>{s=String(s==null?'':s);return typeof s.isWellFormed==='function'&&s.isWellFormed()?s:s.replace(LONE,c=>c.length===2?c:'�')};
const cut=(s,n)=>{s=wf(s);if(s.length<=n)return s;let e=n;const c=s.charCodeAt(e-1);if(c>=0xD800&&c<=0xDBFF)e--;return s.slice(0,e)};
const first=s=>{s=wf(s).trim();if(!s)return '';try{if(typeof Intl!=='undefined'&&Intl.Segmenter){const it=new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s)[Symbol.iterator]().next();if(!it.done)return it.value.segment}}catch(_){}return Array.from(s)[0]};
['encodeURIComponent','encodeURI'].forEach(k=>{try{const E=window[k];if(typeof E!=='function'||E.__ichSafe)return;const F=function(s){try{return E(s)}catch(e){if(e instanceof URIError)return E(wf(s));throw e}};F.__ichSafe=true;window[k]=F}catch(_){}});
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const uid=(p)=>(p||'id')+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const pad=n=>String(n).padStart(2,'0');
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function sameDay(a,b){a=new Date(a);b=new Date(b);return a.toDateString()===b.toDateString()}
function time(t){const d=new Date(t);let h=d.getHours();try{if(window.ICH&&ICH.Store&&ICH.Store.meId&&ICH.Store.meId()&&ICH.Store.pref('time24',false)===true)return pad(h)+':'+pad(d.getMinutes())}catch(_){}const ap=h>=12?'PM':'AM';h=h%12||12;return h+':'+pad(d.getMinutes())+' '+ap}
function dateLong(t){const d=new Date(t);return MONTHS[d.getMonth()]+' '+d.getDate()+', '+d.getFullYear()}
function dateShort(t){const d=new Date(t);return (d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear()}
function stamp(t){const now=Date.now();if(sameDay(t,now))return 'Today at '+time(t);if(sameDay(t,now-864e5))return 'Yesterday at '+time(t);return dateShort(t)+' '+time(t)}
function ago(t){const s=Math.max(1,Math.floor((Date.now()-t)/1000));if(s<60)return s+'s';const m=Math.floor(s/60);if(m<60)return m+'m';const h=Math.floor(m/60);if(h<24)return h+'h';return Math.floor(h/24)+'d'}
function dur(ms){ms=Math.max(0,ms);const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.floor(ms%36e5/6e4);return d?d+'D '+h+'H':h?h+'H '+m+'M':m+'M'}
function hash(s){let h=2166136261;s=String(s);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function debounce(f,ms){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>f(...a),ms)}}
function clamp(n,a,b){return Math.max(a,Math.min(b,n))}
function money(n){return '$'+n.toFixed(2)}
async function copy(t){try{await navigator.clipboard.writeText(t);return true}catch(_){try{const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();return true}catch(e){return false}}}
function download(name,text,type){const b=new Blob([text],{type:type||'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
/* chat text -> safe html, Discord's markdown (v1.18.4):
 *   blocks (at the start of a line):  # / ## / ### headers   -# subtext   > quote line   >>> quote everything after
 *                                     - or * lists (indent 2 spaces to nest)   1. numbered lists   ```lang code blocks```
 *   inline:  **bold**  *italic*  _italic_  ***bold italic***  __underline__  ~~strike~~  ||spoiler||  `code`
 *            [label](https://link)  <t:unix:R> timestamps (t T d D f F R)  \* escapes   links, @mentions, <@id>
 * Everything is escaped first; code and escapes are set aside so nothing inside them is formatted. */
const MD_ESC_RE=/\\(&gt;|&lt;|&amp;|[*_~`|\\#\-\[\]()>.:])/g;
function mdTime(t,f){const d=new Date(t*1000);if(isNaN(d))return null;const L=undefined;
  const o={t:{hour:'numeric',minute:'2-digit'},T:{hour:'numeric',minute:'2-digit',second:'2-digit'},d:{year:'numeric',month:'2-digit',day:'2-digit'},D:{year:'numeric',month:'long',day:'numeric'},
    f:{year:'numeric',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'},F:{weekday:'long',year:'numeric',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'}};
  if(f==='R'){const s=Math.round((d.getTime()-Date.now())/1000),a=Math.abs(s),U=[[31536000,'year'],[2592000,'month'],[86400,'day'],[3600,'hour'],[60,'minute'],[1,'second']];
    for(const [n,u] of U)if(a>=n||n===1){const v=Math.max(1,Math.floor(a/n));try{return new Intl.RelativeTimeFormat(L,{numeric:'always'}).format(s<0?-v:v,u)}catch(_){return (s<0?v+' '+u+(v>1?'s':'')+' ago':'in '+v+' '+u+(v>1?'s':''))}}}
  try{return d.toLocaleString(L,o[f]||o.f)}catch(_){return d.toString()}}
function md(text,opts){
  const keep=[],put=h=>''+(keep.push(h)-1)+'',back=x=>x.replace(/(\d+)/g,(_,n)=>back(keep[+n]));
  let s=esc(text);
  /* code blocks (a language name on the first line is hidden, like Discord), then inline code */
  s=s.replace(/```(?:([a-z0-9_+#.-]{1,20})\n)?([\s\S]+?)```/gi,(_,lang,c)=>put('<pre class="code"'+(lang?' data-lang="'+lang.toLowerCase()+'"':'')+'>'+c.replace(/^\n/,'').replace(/\n$/,'')+'</pre>'));
  s=s.replace(/`([^`\n]+)`/g,(_,c)=>put('<code>'+c+'</code>'));
  s=s.replace(MD_ESC_RE,(_,c)=>put(c));
  /* links, @mentions and <@ids> (never inside code) */
  const links=x=>x.replace(/&lt;(https?:\/\/[^\s<]+?)&gt;|https?:\/\/[^\s<]+/g,(m,sup)=>{let u=sup||m,tail='';
    if(!sup)for(;;){const t=/(?:[.,:;!?]|&quot;|&#39;|&gt;)$/.exec(u);if(t){tail=t[0]+tail;u=u.slice(0,-t[0].length);continue}
      if(/[)\]]$/.test(u)){const c=u.slice(-1),o=c===')'?'(':'[';if(u.split(o).length<u.split(c).length){tail=c+tail;u=u.slice(0,-1);continue}}break}
    return put('<a class="lnk" href="'+u+'" target="_blank" rel="noopener noreferrer">'+u+'</a>')+tail});
  const ment=x=>x.replace(/(^|[^\w\/@;])@([a-zA-Z0-9_.-]{1,32})/g,(m,pre,n)=>{if(/^(everyone|here)$/i.test(n)){/* v1.21.3: like Discord, it's plain text when the author may not ping everyone */const St=ICH.Store,o=opts||{};if(o.emoAuthor&&St&&St.everyoneOk&&!St.everyoneOk(o.emoSid,o.emoAuthor))return m;return pre+'<span class="at-mention">@'+n+'</span>'}
    const St=ICH.Store;if(!St)return m;let u=St.userByName(n),tail='';if(!u){const t=n.replace(/[.\-]+$/,'');if(t&&t!==n){u=St.userByName(t);if(u)tail=n.slice(t.length)}}
    return u?pre+'<span class="at-mention" data-act="profile" data-id="'+u.id+'" data-un="'+esc(u.username)+'">@'+esc(u.display||u.username)+'</span>'+tail:m});
  /* v1.24.0 <@&role>: the role's name in its colour */
  const rolePing=x=>x.indexOf('&lt;@&amp;')<0?x:x.replace(/&lt;@&amp;([A-Za-z0-9_-]{1,40})&gt;/g,(m,id)=>{const St=ICH.Store,r=St&&St.roleByKey?St.roleByKey((opts||{}).emoSid,id):null;if(!r)return '<span class="at-mention dead">@deleted-role</span>';
    const c=/^#[0-9a-f]{3,8}$/i.test(r.color||'')?r.color:'';return '<span class="at-mention role-mention"'+(c?' style="--rc:'+c+'"':'')+' data-act="rolePing" data-sid="'+esc(r.serverId)+'" data-id="'+esc(r.id)+'" data-un="'+esc(r.name)+'" role="button" tabindex="0">@'+esc(r.name)+'</span>'});
  const ids=x=>rolePing(x).replace(/&lt;@([A-Za-z0-9_-]{1,40})&gt;/g,(m,id)=>{const St=ICH.Store,u=St&&St.user(id);
    if(!u){try{ICH.Remote&&ICH.Remote.wantLegacyUser&&ICH.Remote.wantLegacyUser(id)}catch(_){}return '<span class="at-mention dead">@unknown-user</span>'}
    return '<span class="at-mention" data-act="profile" data-id="'+esc(u.id)+'" data-un="'+esc(u.username)+'">@'+esc(u.display||u.username)+'</span>'});
  /* <t:1700000000:R> timestamps */
  s=s.replace(/&lt;t:(-?\d{1,13})(?::([tTdDfFR]))?&gt;/g,(m,t,f)=>{const v=mdTime(+t,f||'f');if(v==null)return m;return put('<span class="md-ts" data-tip="'+esc(mdTime(+t,'F'))+'">'+esc(v)+'</span>')});
  /* [label](https://link): the label can be formatted, the address is shown on hover */
  s=s.replace(/\[([^\[\]\n]{1,200})\]\((?:&lt;)?(https?:\/\/[^\s()<]+?)(?:&gt;)?\)/g,(m,label,u)=>put('<a class="lnk" href="'+u+'" target="_blank" rel="noopener noreferrer" data-tip="'+u+'">'+inline(label,true)+'</a>'));
  function inline(x,noLinks){
    x=x.replace(/\*\*\*([^*\n]+?)\*\*\*/g,'<b><i>$1</i></b>').replace(/\*\*([^*\n]+?)\*\*/g,'<b>$1</b>').replace(/__([^_\n]+?)__/g,'<u>$1</u>')
      .replace(/(^|[^\w*])\*(?!\s)([^*\n]+?)\*(?!\w)/g,'$1<i>$2</i>').replace(/(^|[^\w])_(?!\s)([^_\n]+?)_(?![\w])/g,'$1<i>$2</i>')
      .replace(/~~([^~\n]+?)~~/g,'<s>$1</s>').replace(/\|\|([^|\n]+?)\|\|/g,'<span class="spoiler" data-act="spoiler">$1</span>');
    return noLinks?x:ids(ment(links(x)))}
  /* blocks, line by line */
  const out=[];let list=null;
  const closeList=()=>{if(!list)return;while(list.stack.length){const t=list.stack.pop();list.html+='</li></'+t.tag+'>'}out.push({b:1,h:list.html});list=null};
  function line(l){
    let m=/^(#{1,3}) +(\S.*)$/.exec(l);if(m){closeList();out.push({b:1,h:'<h'+(m[1].length)+' class="md-h md-h'+m[1].length+'">'+inline(m[2])+'</h'+m[1].length+'>'});return}
    m=/^-# +(\S.*)$/.exec(l);if(m){closeList();out.push({b:1,h:'<small class="md-sub">'+inline(m[1])+'</small>'});return}
    m=/^( *)([-*]|(\d{1,9})\.) +(\S.*)$/.exec(l);
    if(m){const lvl=Math.min(4,Math.floor(m[1].length/2)),tag=m[3]?'ol':'ul';
      if(!list)list={stack:[],html:''};
      while(list.stack.length>lvl+1){const t=list.stack.pop();list.html+='</li></'+t.tag+'>'}
      if(list.stack.length===lvl+1&&list.stack[lvl].tag!==tag){const t=list.stack.pop();list.html+='</li></'+t.tag+'>'}
      if(list.stack.length===lvl+1)list.html+='</li><li>';
      else{while(list.stack.length<lvl+1){const first=list.stack.length===lvl;list.html+='<'+tag+' class="md-list"'+(first&&m[3]&&+m[3]!==1?' start="'+(+m[3])+'"':'')+'><li>';list.stack.push({tag})}}
      list.html+=inline(m[4]);return}
    closeList();out.push({b:0,h:inline(l)})}
  const L=s.split('\n');let q=null;const flushQ=()=>{if(!q)return;const inner=md.blocks(q,line,out,closeList);out.push({b:1,h:'<blockquote class="md-quote">'+inner+'</blockquote>'});q=null};
  for(let i=0;i<L.length;i++){const l=L[i];
    if(/^&gt;&gt;&gt; ?/.test(l)){closeList();flushQ();q=[l.replace(/^&gt;&gt;&gt; ?/,'')].concat(L.slice(i+1));i=L.length;break}
    const mq=/^&gt; ?(.*)$/.exec(l);if(mq&&(/^&gt; /.test(l)||l==='&gt;')){closeList();(q=q||[]).push(mq[1]);continue}
    flushQ();line(l)}
  closeList();flushQ();
  /* join: plain lines with <br>, blocks stand on their own */
  let h='';out.forEach((x,i)=>{if(i&&!x.b&&!out[i-1].b)h+='<br>';h+=x.h});
  h=back(h);
  if(/^(\p{Extended_Pictographic}|\s)+$/u.test(text)&&text.trim())h='<span class="jumbo">'+h+'</span>';
  return h;
}
/* the lines of a quote, formatted like the rest (headers and lists work inside quotes, like Discord) */
md.blocks=function(lines,line,out,closeList){const start=out.length;lines.forEach(line);closeList();const part=out.splice(start);let h='';part.forEach((x,i)=>{if(i&&!x.b&&!part[i-1].b)h+='<br>';h+=x.h});return h};
Object.assign(ICH,{esc,wf,cut,first,$,$$,uid,time,dateLong,dateShort,stamp,ago,dur,hash,debounce,clamp,money,copy,download,md,sameDay,MONTHS});
})();

/* replace the address without a page load. Uses this document's own address, because inside the launcher's frame
   (about:srcdoc) a relative URL would resolve against the LAUNCHER's address and the browser refuses it. */
window.ICH=window.ICH||{};window.ICH.setHash=function(h){h=h||'';try{history.replaceState(null,'',location.href.split('#')[0]+h)}catch(_){try{if(h)location.hash=h}catch(__){}}};
