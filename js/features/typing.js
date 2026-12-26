/* js/features/typing.js - v1.9 "<name> is typing..." under the composer, Discord style.
 * Online it uses v54's typing/<key>/<id> = timestamp (the old site reads and writes the same node, so typing shows
 * across both sites). A stamp older than 6 s is ignored; mine is refreshed every 3 s and removed when I stop. */
(function(){
'use strict';
const ICH=window.ICH,{$,esc}=ICH,S=()=>ICH.Store;
const online=()=>ICH.MODE==='online'&&ICH.Remote&&ICH.IDB===ICH.Remote.api&&ICH.Remote.watchTyping;
const STALE=6000,PUSH=3000;
let key=null,off=null,typers={},mine=null,lastPush=0,sig='';
const skew=()=>online()?(+ICH.Remote.skew||0):0;
const curKey=()=>{const r=ICH.route||{};if(!S().me())return null;if(r.page==='dm'&&r.a)return r.a;if(r.page==='server'&&r.b&&r.b[0]!=='@'){const c=S().channel(r.b);return c&&c.type!=='voice'?c.id:null}return null};
function bar(){const w=$('#composerWrap');if(!w)return null;let b=document.getElementById('typingBar');
  if(!b||b.previousElementSibling!==w){if(b)b.remove();b=document.createElement('div');b.id='typingBar';b.className='typing-bar';b.setAttribute('aria-live','polite');w.after(b);sig=''}return b}
function names(){const t=Date.now()+skew(),me=S().meId();
  return Object.keys(typers).filter(id=>id!==me&&+typers[id]&&t-(+typers[id])<STALE&&!S().iBlocked?.(id)).sort().map(id=>{const u=S().user(id);return u&&!u.deleted?S().displayName(id):'Someone'})}
function draw(){const b=bar();if(!b)return;const n=key?names():[];const s=n.join('\u0001');if(s===sig)return;sig=s;
  if(!n.length){b.classList.remove('show');return}
  const B=x=>'<b>'+esc(x)+'</b>';
  const txt=n.length===1?B(n[0])+' is typing…':n.length===2?B(n[0])+' and '+B(n[1])+' are typing…':n.length===3?B(n[0])+', '+B(n[1])+', and '+B(n[2])+' are typing…':'Several people are typing…';
  b.innerHTML='<span class="tdots" aria-hidden="true"><i></i><i></i><i></i></span><span class="ttxt">'+txt+'</span>';b.classList.add('show')}
function watch(k){if(off){off();off=null}typers={};key=k;sig='\u0002';draw();if(!k)return;
  if(online())off=ICH.Remote.watchTyping(k,v=>{if(key!==k)return;typers=v||{};draw()})}/* v1.26.1: only when the names change (every keystroke of anyone used to restart the dots) */
function stopMine(){if(mine&&online())ICH.Remote.setTyping(mine,false);mine=null;lastPush=0}
function tick(){const k=curKey();if(k!==key){stopMine();watch(k)}else if(!ICH.away)draw()}
document.addEventListener('input',e=>{if(!e.target||e.target.id!=='composer')return;const k=curKey();if(!k)return;
  if(!e.target.value.trim()){stopMine();return}
  const t=Date.now();if(mine===k&&t-lastPush<PUSH)return;if(mine&&mine!==k)stopMine();
  mine=k;lastPush=t;if(online())ICH.Remote.setTyping(k,true)},true);
/* sending (Enter or the button) ends my typing straight away */
document.addEventListener('keydown',e=>{if(e.target&&e.target.id==='composer'&&e.key==='Enter'&&!e.shiftKey)setTimeout(()=>{const c=$('#composer');if(!c||!c.value.trim())stopMine()},0)},true);
const _send=S().sendMessage;S().sendMessage=function(){const r=_send.apply(this,arguments);stopMine();return r};
window.addEventListener('hashchange',()=>setTimeout(tick,0));
window.addEventListener('beforeunload',stopMine);
setInterval(tick,1000);
ICH.Typing={tick,set:(id,at)=>{typers[id]=at;draw()}};
})();
