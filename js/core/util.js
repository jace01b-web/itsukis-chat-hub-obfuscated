/* js/core/util.js - tiny helpers shared by every module */
(function(){
'use strict';
const ICH=window.ICH=window.ICH||{};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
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
/* chat text -> safe html (bold, italic, code, links, spoilers, mentions, custom emoji shortcodes) */
function md(text,opts){
  let s=esc(text);
  s=s.replace(/```([\s\S]+?)```/g,(_,c)=>'<pre class="code">'+c.replace(/^\n/,'')+'</pre>');
  s=s.replace(/`([^`\n]+)`/g,'<code>$1</code>');
  s=s.replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])\*([^*\n]+)\*/g,'$1<i>$2</i>').replace(/__([^_\n]+)__/g,'<u>$1</u>').replace(/~~([^~\n]+)~~/g,'<s>$1</s>');
  s=s.replace(/\|\|([^|\n]+)\|\|/g,'<span class="spoiler" data-act="spoiler">$1</span>');
  /* v1.17: like Discord, <https://...> is a link with no embed (the brackets aren't shown), trailing punctuation such as
     "see https://x.com." isn't part of the link, and links inside `code` stay plain text */
  const links=x=>x.replace(/&lt;(https?:\/\/[^\s<]+?)&gt;|https?:\/\/[^\s<]+/g,(m,sup)=>{let u=sup||m,tail='';
    if(!sup)for(;;){const t=/(?:[.,:;!?]|&quot;|&#39;|&gt;)$/.exec(u);if(t){tail=t[0]+tail;u=u.slice(0,-t[0].length);continue}
      if(/[)\]]$/.test(u)){const c=u.slice(-1),o=c===')'?'(':'[';if(u.split(o).length<u.split(c).length){tail=c+tail;u=u.slice(0,-1);continue}}break}
    return '<a class="lnk" href="'+u+'" target="_blank" rel="noopener noreferrer">'+u+'</a>'+tail});
  /* v1.15.2: @everyone / @here, usernames with dashes or 1 letter, and "@bob." (trailing punctuation) */
  /* mentions never inside code (v1.15.3) */
  const ment=x=>x.replace(/(^|[^\w\/@;])@([a-zA-Z0-9_.-]{1,32})/g,(m,pre,n)=>{if(/^(everyone|here)$/i.test(n))return pre+'<span class="at-mention">@'+n+'</span>';
    const St=ICH.Store;if(!St)return m;let u=St.userByName(n),tail='';if(!u){const t=n.replace(/[.\-]+$/,'');if(t&&t!==n){u=St.userByName(t);if(u)tail=n.slice(t.length)}}
    return u?pre+'<span class="at-mention" data-act="profile" data-id="'+u.id+'" data-un="'+esc(u.username)+'">@'+esc(u.display||u.username)+'</span>'+tail:m});
  /* v1.15.3: pings by id (<@123>) always show the person's current name */
  const ids=x=>x.replace(/&lt;@([A-Za-z0-9_-]{1,40})&gt;/g,(m,id)=>{const St=ICH.Store,u=St&&St.user(id);
    if(!u){try{ICH.Remote&&ICH.Remote.wantLegacyUser&&ICH.Remote.wantLegacyUser(id)}catch(_){}return '<span class="at-mention dead">@unknown-user</span>'}
    return '<span class="at-mention" data-act="profile" data-id="'+esc(u.id)+'" data-un="'+esc(u.username)+'">@'+esc(u.display||u.username)+'</span>'});
  s=s.split(/(<pre class="code">[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>)/).map((x,i)=>i%2?x:ids(ment(links(x)))).join('');
  if(/^(\p{Extended_Pictographic}|\s)+$/u.test(text)&&text.trim())s='<span class="jumbo">'+s+'</span>';
  return s.replace(/\n/g,'<br>');
}
Object.assign(ICH,{esc,$,$$,uid,time,dateLong,dateShort,stamp,ago,dur,hash,debounce,clamp,money,copy,download,md,sameDay,MONTHS});
})();

/* replace the address without a page load. Uses this document's own address, because inside the launcher's frame
   (about:srcdoc) a relative URL would resolve against the LAUNCHER's address and the browser refuses it. */
window.ICH=window.ICH||{};window.ICH.setHash=function(h){h=h||'';try{history.replaceState(null,'',location.href.split('#')[0]+h)}catch(_){try{if(h)location.hash=h}catch(__){}}};
