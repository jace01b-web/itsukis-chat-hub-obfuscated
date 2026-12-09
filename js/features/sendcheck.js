/* js/features/sendcheck.js - v1.18.13: "I sent it, it saved, but I can't see it until I restart."
 *
 * Seen on one school-managed PC only (couldn't be reproduced anywhere else). So after every message you send:
 *   - 1.5 s later, check that it is actually on screen in the channel you're looking at;
 *   - if it isn't: scroll it into view / redraw the chat (what restarting did), then check again;
 *   - write down what was wrong (plus any page errors) so the real cause can be found.
 * Ctrl+Shift+D (or typing /debug and sending it) opens that report, with a Copy button.
 */
(function(){
'use strict';
const ICH=window.ICH=window.ICH||{};const S=()=>ICH.Store;
/* recent page errors, newest last */
const errs=ICH.__errs=ICH.__errs||[];
const note=s=>{try{errs.push(new Date().toTimeString().slice(0,8)+' '+String(s).slice(0,300));if(errs.length>25)errs.shift()}catch(_){}};
addEventListener('error',e=>note((e.message||'error')+' @ '+String(e.filename||'').split('/').pop()+':'+(e.lineno||0)));
addEventListener('unhandledrejection',e=>note('promise: '+(e.reason&&(e.reason.message||e.reason))));
{const ce=console.error;console.error=function(){try{note([...arguments].map(a=>a&&a.stack?String(a.stack).split('\n').slice(0,2).join(' '):a&&a.message?a.message:String(a)).join(' '))}catch(_){}return ce.apply(this,arguments)}}

const reports=[];let toldOnce=false;
const msgsEl=()=>document.getElementById('msgs');
const elOf=id=>{const m=msgsEl();if(!m)return null;try{return m.querySelector('.msg[data-mid="'+(window.CSS&&CSS.escape?CSS.escape(id):id)+'"]')}catch(_){return null}};
function state(chId,id){const m=msgsEl(),el=elOf(id),R=ICH.route||{};
  const inCache=!!(S()&&S().byChannel&&S().byChannel(chId).some(x=>x.id===id));
  const o={here:R.b===chId,inCache,drawn:!!el,shown:false,why:''};
  if(!o.here){o.why='left the channel';return o}
  if(!inCache){o.why='not in the page’s memory any more';return o}
  if(!el){o.why='in memory but not drawn';return o}
  const r=el.getBoundingClientRect(),mr=m.getBoundingClientRect(),cs=getComputedStyle(el);
  o.box=Math.round(r.top)+'..'+Math.round(r.bottom)+' in '+Math.round(mr.top)+'..'+Math.round(mr.bottom);o.style='op '+cs.opacity+' vis '+cs.visibility+' disp '+cs.display;
  if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity<.05||r.height<2){o.why='drawn but invisible ('+o.style+')';return o}
  if(r.top>=mr.bottom-4||r.bottom<=mr.top+4){o.why='drawn but out of view';return o}
  o.shown=true;return o}
function env(){const d=document.documentElement,m=msgsEl();let rm=false;try{rm=matchMedia('(prefers-reduced-motion: reduce)').matches}catch(_){}
  return {version:(ICH.VERSION||'?')+' build '+(ICH.BUILD_N||'?'),mode:ICH.MODE,page:location.protocol==='blob:'||location.href==='about:blank'?'launcher':location.pathname.split('/').pop(),
    ua:navigator.userAgent,dpr:devicePixelRatio,size:innerWidth+'x'+innerHeight,reducedMotion:rm,classes:d.className,
    scroll:m?Math.round(m.scrollTop)+' / '+m.scrollHeight+' (view '+m.clientHeight+')':'no list',
    drawn:m?m.querySelectorAll('.msg').length:0,connected:navigator.onLine}}
function fix(chId,id,st){const m=msgsEl();
  if(st.why==='drawn but out of view'&&m){m.__pin=true;m.scrollTop=m.scrollHeight;const el=elOf(id);if(el&&el.scrollIntoView)el.scrollIntoView({block:'end'});return}
  try{ICH.render(true)}catch(e){note('redraw failed: '+(e&&e.message))}
  setTimeout(()=>{const mm=msgsEl();if(mm){mm.__pin=true;mm.scrollTop=mm.scrollHeight}},50)}
function check(chId,id,round){let st;try{st=state(chId,id)}catch(e){note('check failed: '+(e&&e.message));return}
  if(round===0&&(st.shown||!st.here))return;
  if(round===0){reports.push({at:new Date().toTimeString().slice(0,8),first:st.why,detail:st,env:env(),errors:errs.slice(-8)});if(reports.length>10)reports.shift();
    if(st.inCache)fix(chId,id,st);setTimeout(()=>check(chId,id,1),1200);return}
  const r=reports[reports.length-1];if(r){r.afterFix=st.why||'fixed';r.errorsAfter=errs.slice(-8)}
  if(!st.here)return;
  if(!st.shown)ICH.toast&&ICH.toast('Your message was sent, but this page couldn’t show it. Press Ctrl+Shift+D and send Claude a photo of the report.','err');
  else if(!toldOnce){toldOnce=true;ICH.toast&&ICH.toast('Your message didn’t show at first, so the chat was redrawn. (Ctrl+Shift+D shows what happened.)')}}
function hook(){const St=S();if(!St||!St.sendMessage||St.sendMessage.__sc)return false;const _send=St.sendMessage;
  St.sendMessage=function(chId,o){if(o&&String(o.text||'').trim().toLowerCase()==='/debug'){show();return {ok:false,error:''}}
    const r=_send.apply(this,arguments);try{if(r&&r.ok&&r.message&&r.message.id){const id=r.message.id;setTimeout(()=>check(chId,id,0),1500)}}catch(_){}return r};
  St.sendMessage.__sc=true;return true}
if(!hook())document.addEventListener('DOMContentLoaded',hook);
function text(){return ['ICH send report',JSON.stringify(env(),null,1),'--- messages that didn’t show ---',reports.length?JSON.stringify(reports,null,1):'(none yet: send a message first)','--- recent page errors ---',errs.join('\n')||'(none)'].join('\n')}
function show(){let p=document.getElementById('scReport');if(p)p.remove();p=document.createElement('div');p.id='scReport';
  p.style.cssText='position:fixed;inset:6% 8%;z-index:2147483646;background:#1e1f22;color:#dbdee1;border:1px solid #444;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;font:12px/1.4 monospace;box-shadow:0 10px 40px rgba(0,0,0,.6)';
  const pre=document.createElement('pre');pre.style.cssText='flex:1;overflow:auto;margin:0;white-space:pre-wrap;word-break:break-word';pre.textContent=text();
  const bar=document.createElement('div');bar.style.cssText='display:flex;gap:8px;justify-content:flex-end';
  const btn=(l,f)=>{const b=document.createElement('button');b.textContent=l;b.style.cssText='padding:6px 14px;border-radius:6px;border:0;background:#5865f2;color:#fff;cursor:pointer;font:600 13px sans-serif';b.onclick=f;bar.appendChild(b)};
  btn('Copy',()=>{try{navigator.clipboard.writeText(pre.textContent).then(()=>ICH.toast&&ICH.toast('Copied'))}catch(_){}});btn('Close',()=>p.remove());
  p.appendChild(pre);p.appendChild(bar);document.body.appendChild(p)}
ICH.sendReport=show;ICH.__sendCheck=check;
document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.shiftKey&&(e.key==='D'||e.key==='d')){e.preventDefault();show()}});
})();
