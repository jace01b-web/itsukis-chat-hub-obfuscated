/* Itsuki's Chat Hub loader (v1.24.0). tools/build_site.py puts this and the file list into index.html.
 *
 * index.html works on its own, wherever it is opened: on the site next to its files, in the launcher's about:blank frame, on
 * another site, or as a saved file. Each file of the site is taken from the first place that has the right copy:
 *   this device (saved from last time) -> next to this page -> jsDelivr -> GitHub -> more mirrors
 * and checked against the list (SHA-256), so an old or changed copy is skipped. Only files that changed are downloaded again.
 * If this page itself is older than the published one and its files are gone, it opens the published one instead. */
(function(){
'use strict';
var M=window.ICH_FILES,B=M.repo,RAW='https://raw.githubusercontent.com/'+B+'/main/',JSD='https://cdn.jsdelivr.net/gh/'+B+'@main/',web=/^https?:$/.test(location.protocol),LOCAL=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
var say=function(t,bad){var b=document.getElementById('boot'),p=b&&b.querySelector('p');if(p)p.textContent=t;if(bad&&b&&!document.getElementById('ldRetry')){var r=document.createElement('button');r.id='ldRetry';r.textContent='Try again';r.setAttribute('style','margin-top:10px;padding:9px 18px;border:0;border-radius:6px;background:#5865f2;color:#fff;font:600 14px system-ui;cursor:pointer');r.onclick=function(){r.remove();start()};b.appendChild(r)}};
var db=null;function idb(mode,fn){db=db||new Promise(function(res,rej){try{var r=indexedDB.open('ich-code',1);r.onupgradeneeded=function(){r.result.createObjectStore('f')};r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)};setTimeout(function(){rej(new Error('slow'))},2500)}catch(e){rej(e)}});
  return db.then(function(d){return new Promise(function(res,rej){var t=d.transaction('f',mode),q=fn(t.objectStore('f'));t.oncomplete=function(){res(q&&q.result)};t.onerror=t.onabort=function(){rej(t.error)}})})}
function get(u,ms){var c=new AbortController(),t=setTimeout(function(){c.abort()},ms||15000);return fetch(u,{cache:'no-cache',signal:c.signal}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.text()}).then(function(x){clearTimeout(t);return x},function(e){clearTimeout(t);throw e})}
var enc=new TextEncoder();
/* right copy? (pages without a secure address have no SHA-256: then the size has to match) */
function right(f,txt){var b=enc.encode(txt);if(b.length!==f[1])return Promise.resolve(false);if(!(window.crypto&&crypto.subtle))return Promise.resolve(true);
  return crypto.subtle.digest('SHA-256',b).then(function(d){return Array.from(new Uint8Array(d),function(x){return x.toString(16).padStart(2,'0')}).join('')===f[2]})}
var shaP=null;function commit(){return shaP||(shaP=fetch('https://api.github.com/repos/'+B+'/commits/main',{headers:{Accept:'application/vnd.github.sha'}}).then(function(r){return r.ok?r.text():''}).catch(function(){return ''}).then(function(s){s=s.trim();if(!/^[0-9a-f]{40}$/.test(s))throw new Error('no commit id');return s}))}
var SRC=[{k:'self',on:web,u:function(p){return new URL(p,document.baseURI).href}},{k:'jsd',on:true,u:function(p){return JSD+p}},{k:'raw',on:true,u:function(p){return RAW+p+'?v='+M.n}},{k:'fastly',on:true,u:function(p){return JSD.replace('cdn.','fastly.')+p}},
  {k:'commit',on:true,u:function(p){return commit().then(function(s){return 'https://cdn.jsdelivr.net/gh/'+B+'@'+s+'/'+p})}},{k:'statically',on:true,u:function(p){return 'https://cdn.statically.io/gh/'+B+'/main/'+p}}];
var trouble={};/* a place that doesn't answer (blocked by a school filter...) goes to the back of the line */
function order(){return SRC.filter(function(s){return s.on}).map(function(s,i){return [(trouble[s.k]>=2?100:0)+i,s]}).sort(function(a,b){return a[0]-b[0]}).map(function(x){return x[1]})}
var nears=0,far=0,near1=0;/* files that weren't the listed copy; files that came from somewhere else than next to this page */
function load(f){var near=null;
  return idb('readonly',function(s){return s.get(f[0])}).catch(function(){return null}).then(function(c){if(c&&c.h===f[2]&&typeof c.t==='string')return right(f,c.t).then(function(ok){return ok?c.t:null});return null}).then(function(t){if(t!=null)return t;
    var list=order(),i=0;return (function next(){if(i>=list.length){if(near!=null){nears++;console.warn('[loader] '+f[0]+' is not the copy this page was built with. Run tools/build_site.py before uploading.');return near}throw Object.assign(new Error('Couldn\u2019t download '+f[0]),{file:f[0]})}
      var s=list[i++];return Promise.resolve().then(function(){return s.u(f[0])}).then(get).then(function(x){trouble[s.k]=0;return right(f,x).then(function(ok){if(ok){if(s.k!=='self')far++;else near1++;idb('readwrite',function(st){return st.put({h:f[2],t:x},f[0])}).catch(function(){});return x}
          if((s.k==='raw'||s.k==='self')&&!/^\s*<(!doctype|html)/i.test(x)&&near==null)near=x;/* the site's own copy, but not the one listed */return LOCAL&&s.k==='self'&&near!=null?near:next()})},function(e){if(!/^HTTP 4/.test(e&&e.message||''))trouble[s.k]=(trouble[s.k]||0)+1;return next()})})()})}
function newest(){return get(RAW+'version.json?v='+Date.now(),8000).catch(function(){return get(JSD+'version.json',8000)}).then(function(t){var v=JSON.parse(t);if(!(+v.n>M.n))return false;
  return get(RAW+'index.html?v='+v.n).catch(function(){return get(JSD+'index.html')}).then(function(h){var m=/window\.ICH_FILES=\{[^\n]*?"n":(\d+)/.exec(h);if(!m||+m[1]<=M.n)return false;document.open();document.write(h);document.close();return true})}).catch(function(){return false})}
function add(tag,f,txt){var e=document.createElement(tag);e.setAttribute('data-src',f[0]);e.textContent=txt+(tag==='script'?'\n//# sourceURL='+f[0]:'');document.head.appendChild(e)}
var parsed=new Promise(function(r){document.readyState==='loading'?document.addEventListener('DOMContentLoaded',function(){setTimeout(r,0)},{once:true}):r()});
function run(txt){M.files.forEach(function(f,i){if(/\.css$/.test(f[0]))add('style',f,txt[i])});M.files.forEach(function(f,i){if(/\.js$/.test(f[0]))add('script',f,txt[i])});
  document.dispatchEvent(new Event('DOMContentLoaded'));/* the site's files wait for this, and the real one is over */
  setTimeout(function(){var keep={};M.files.forEach(function(f){keep[f[0]]=1});idb('readonly',function(s){return s.getAllKeys()}).then(function(k){k=k.filter(function(x){return !keep[x]});if(k.length)return idb('readwrite',function(s){k.forEach(function(x){s.delete(x)})})}).catch(function(){})},8000)}
var tries=0;
function start(){nears=far=near1=0;say('Loading Itsuki\u2019s Chat Hub\u2026');var out=[],n=0,at=0,fail=null;
  function lane(){if(fail||at>=M.files.length)return Promise.resolve();var i=at++;return load(M.files[i]).then(function(t){out[i]=t;n++;if(n%10===0)say('Loading Itsuki\u2019s Chat Hub\u2026 '+Math.round(n/M.files.length*100)+'%');return lane()},function(e){fail=fail||e})}
  var l=[];for(var i=0;i<12;i++)l.push(lane());
  return Promise.all(l.concat([parsed])).then(function(){if(!fail){var go=function(){/* updating: a page next to its files just reloads, any other one fetches the new index.html */
        if(!web)return true;try{if(near1)localStorage.removeItem('ich-far');else if(far)localStorage.setItem('ich-far','1');return !near1&&(far>0||localStorage.getItem('ich-far')==='1')}catch(e){return !near1&&far>0}};
      if(!nears||LOCAL&&!far){window.ICH_BUNDLED=go();return run(out)}
      return newest().then(function(sw){if(!sw){window.ICH_BUNDLED=go();run(out)}})}
    return newest().then(function(sw){if(sw)return;if(tries++<2){say('Still loading\u2026');return new Promise(function(r){setTimeout(r,1500*tries)}).then(start)}
      console.error('[loader]',fail);say('Couldn\u2019t load Itsuki\u2019s Chat Hub. Check your connection, or your network may be blocking GitHub and jsDelivr.',true)})})}
/* opened as a file with the site's folder around it: plain tags (a page opened as a file can't read its neighbours) */
if(location.protocol==='file:'){var js=M.files.filter(function(f){return /\.js$/.test(f[0])}),t0=document.createElement('script');t0.src=js[0][0];t0.setAttribute('data-src',js[0][0]);t0.onerror=function(){t0.remove();start()};
  t0.onload=function(){M.files.forEach(function(f){if(/\.css$/.test(f[0])){var e=document.createElement('link');e.rel='stylesheet';e.href=f[0];document.head.appendChild(e)}});var left=js.length-1;js.slice(1).forEach(function(f){var e=document.createElement('script');e.async=false;e.src=f[0];e.setAttribute('data-src',f[0]);e.onload=e.onerror=function(){if(!--left)parsed.then(function(){document.dispatchEvent(new Event('DOMContentLoaded'))})};document.head.appendChild(e)})};document.head.appendChild(t0)}
else start();
})();
