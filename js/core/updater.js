/* js/core/updater.js - keeps every open copy of the site on the newest release.
 *
 * Every few minutes (and whenever the tab comes back into view) it reads version.json from the GitHub repo.
 * When a newer build is out:
 *   - tab in the background -> restarts straight away (you aren't looking, nothing is lost)
 *   - tab in view -> a "new version" bar with Restart; it also restarts by itself the next time you leave the tab.
 * Restarting:
 *   - opened from the launcher (index.html in a frame): asks the launcher to load the new build
 *     ({type:'ich:update'}); if the launcher is an older one that doesn't answer, the page fetches the new
 *     index.html itself and swaps to it (as a fresh blob: page).
 *   - on a real address next to its files: reloads. (tools/loader.js only downloads the files that changed.)
 * Sources, in order: raw.githubusercontent (fresh, ~5 min cache) -> the GitHub API's latest commit + jsDelivr pinned
 * to that commit (never stale) -> jsDelivr / Statically by branch (can be hours behind, so only a NEWER build counts).
 * The GitHub API allows 60 calls an hour per network, so it is only asked when raw fails, and its answer is reused. */
(function(){
'use strict';
const ICH=window.ICH=window.ICH||{};
const REPO={o:'jace01b-web',r:'itsukis-chat-hub-obfuscated',b:'main'};
const BASE=REPO.o+'/'+REPO.r;
const EVERY=4*60e3;
const cur=()=>+ICH.BUILD_N||0;
function get(url,ms,type){const c=('AbortController' in window)?new AbortController():null,t=c&&setTimeout(()=>c.abort(),ms||12000);
  return fetch(url,{cache:'no-store',signal:c&&c.signal,headers:type?{Accept:type}:undefined}).then(r=>{if(t)clearTimeout(t);if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e}return r.text()},e=>{if(t)clearTimeout(t);throw e})}
const bust=()=>'?v='+Date.now().toString(36);
/* latest commit id: GitHub API (rate limited) -> jsDelivr's resolver. Remembered for 3 minutes. */
let shaMemo=null;
async function latestSha(){if(shaMemo&&Date.now()-shaMemo.at<180e3)return shaMemo.sha;let sha=null;
  try{const t=(await get('https://api.github.com/repos/'+BASE+'/commits/'+REPO.b,8000,'application/vnd.github.sha')).trim();if(/^[0-9a-f]{40}$/.test(t))sha=t}catch(_){}
  if(!sha)try{const j=JSON.parse(await get('https://data.jsdelivr.com/v1/packages/gh/'+BASE+'/resolved?specifier='+REPO.b,8000));if(j&&/^[0-9a-f]{40}$/.test(j.version||''))sha=j.version}catch(_){}
  if(sha)shaMemo={sha,at:Date.now()};return sha}
/* one file from the repo, newest copy we can reach */
async function repoText(path,check){const tries=[()=>'https://raw.githubusercontent.com/'+BASE+'/'+REPO.b+'/'+path+bust()];
  tries.push(async()=>{const s=await latestSha();if(!s)throw new Error('no sha');return 'https://cdn.jsdelivr.net/gh/'+BASE+'@'+s+'/'+path});
  tries.push(()=>'https://cdn.jsdelivr.net/gh/'+BASE+'@'+REPO.b+'/'+path,()=>'https://fastly.jsdelivr.net/gh/'+BASE+'@'+REPO.b+'/'+path,()=>'https://cdn.statically.io/gh/'+BASE+'/'+REPO.b+'/'+path+bust());
  let last;for(const mk of tries){try{const u=await mk();const t=await get(u);if(check&&!check(t))throw new Error('bad copy');return t}catch(e){last=e}}throw last||new Error('unreachable')}
async function remoteVersion(){const t=await repoText('version.json',x=>/"build"/.test(x));const j=JSON.parse(t);return j&&+j.n?j:null}
let latest=null,bar=null,restarting=false;
function showBar(v){if(bar||!document.body)return;bar=document.createElement('div');bar.className='upd-bar';bar.setAttribute('role','status');
  bar.innerHTML='<span class="upd-dot"></span><span class="upd-t"><b>Update ready.</b> A new version of Itsuki’s Chat Hub is out'+(v.version?' ('+String(v.version).replace(/[<>&"]/g,'')+')':'')+'.</span><button class="upd-go" type="button">Restart</button><button class="upd-x" type="button" aria-label="Later">×</button>';
  document.body.appendChild(bar);requestAnimationFrame(()=>bar.classList.add('in'));
  bar.querySelector('.upd-go').onclick=()=>restart(true);bar.querySelector('.upd-x').onclick=()=>{bar.classList.remove('in');setTimeout(()=>{bar&&bar.remove();bar=null},250)}}
/* while a message is being typed or a modal is open, wait */
const busy=()=>{const c=document.getElementById('composer');return !!(c&&c.value.trim())||!!document.querySelector('.modal-back')};
/* v1.11: never loop. A restart that comes back on the same old build (a CDN still serving the old file) is only tried
   again after 10 minutes; until then the bar stays up and the person can restart by hand. */
const SK='ich_upd_try';
function triedRecently(target){try{const t=JSON.parse(sessionStorage.getItem(SK)||'null');return !!(t&&t.b===target&&Date.now()-t.at<10*60e3)}catch(_){return false}}
function markTry(target){try{sessionStorage.setItem(SK,JSON.stringify({b:target,at:Date.now()}))}catch(_){}}
async function restart(manual){if(restarting)return;if(!manual&&latest&&triedRecently(latest.n)){showBar(latest);return}if(latest)markTry(latest.n);restarting=true;
  if(!ICH_BUNDLED()){location.reload();return}
  /* launcher first */
  let answered=false;const onMsg=e=>{if(e.data&&e.data.type==='ich:update-ok')answered=true};window.addEventListener('message',onMsg);
  try{window.parent&&window.parent!==window&&window.parent.postMessage({type:'ich:update',build:latest&&latest.build},'*')}catch(_){}
  await new Promise(r=>setTimeout(r,1500));window.removeEventListener('message',onMsg);if(answered)return;
  /* an older launcher: swap to the new build ourselves */
  try{const html=await repoText('index.html',t=>/<\/html>/i.test(t)&&/name="ich-build"/.test(t));
    /* we share the launcher's origin, so we can reload our own frame with the new page; otherwise open it as a blob: page */
    let fe=null;try{fe=window.frameElement}catch(_){}
    if(fe&&'srcdoc' in fe){fe.srcdoc=html;return}
    const keep=location.hash||'';location.replace(URL.createObjectURL(new Blob([html],{type:'text/html'}))+keep)}
  catch(e){restarting=false;console.warn('[update] could not fetch the new build',e);ICH.toast&&ICH.toast('Couldn’t download the update. It will try again soon.','err')}}
const ICH_BUNDLED=()=>!!window.ICH_BUNDLED||location.protocol==='about:'||location.protocol==='blob:';
async function check(){if(restarting||!cur()||ICH.MODE==='local')return;let v;try{v=await remoteVersion()}catch(_){return}
  if(!v||v.n<=cur())return;latest=v;console.info('[update] new build',v.build,'(running',ICH.BUILD_ID+')');
  if(document.hidden&&!busy())return restart();showBar(v);try{ICH.Guard&&ICH.Guard.checkLatest&&ICH.Guard.checkLatest(v)}catch(_){}}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&latest&&!busy())restart();else if(!document.hidden)check()});
setTimeout(check,20e3);setInterval(check,EVERY);
ICH.Updater={check,restart,repoText,latestSha,REPO,latest:()=>latest,triedRecently};
/* the launcher hands over invite links: {type:'ich:open', invite:CODE} once we say we're ready */
window.addEventListener('message',e=>{const d=e.data;if(!d||d.type!=='ich:open'||!d.invite||!/^[A-Za-z0-9_-]{4,40}$/.test(d.invite))return;
  const go=()=>{if(ICH.ready){location.hash='#/invite/'+d.invite}else setTimeout(go,300)};go()});
const readyPing=setInterval(()=>{if(!ICH.ready)return;clearInterval(readyPing);try{window.parent!==window&&window.parent.postMessage({type:'ich:ready',build:ICH.BUILD_ID},'*')}catch(_){}},400);
})();
