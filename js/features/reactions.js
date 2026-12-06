/* js/features/reactions.js - v1.15.2 who reacted, like Discord.
 *   hover a reaction       "Alice, Bob and Carol reacted with :fire:" - the 3 most recent (and "and N others")
 *   right-click it         the Reactions window: every emoji on the message down the left, everyone who reacted on the right
 * Reactions remember when they were added (js/db/remote.js), so "most recent" is real; reactions from before v1.15.2
 * have no time and count as the oldest. */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH,S=()=>ICH.Store,ui=()=>ICH.ui;
const emo=e=>ICH.emojiHtml?ICH.emojiHtml(e):esc(e);
function emoName(e){if(/^<:/.test(e)&&ICH.Emoji)return ICH.Emoji.toText(e);if(/^:[a-z0-9_]+:$/i.test(e))return e;const n=ICH.Emoji&&ICH.Emoji.nameOf(e);return n?':'+n+':':e}
const nameOf=id=>id===S().meId()?'You':(S().displayName?S().displayName(id):id);
const listOf=(m,e)=>(m&&m.reactions&&m.reactions[e])||[];

/* ---------- hover: the 3 most recent ---------- */
let tip=null,tipFor=null,tipT=0;
function hideTip(){clearTimeout(tipT);if(tip){tip.remove();tip=null}tipFor=null}
function showTip(btn){const m=ICH.IDB.get('messages',btn.dataset.id),e=btn.dataset.e,l=listOf(m,e);if(!l.length)return hideTip();
  const recent=l.slice(-3).reverse(),more=l.length-recent.length,names=recent.map(id=>'<b>'+esc(nameOf(id))+'</b>');
  /* "A" · "A and B" · "A, B and C" · "A, B, C and 4 others" */
  const who=more?names.join(', ')+' and '+more+' other'+(more===1?'':'s'):names.length<3?names.join(' and '):names[0]+', '+names[1]+' and '+names[2];
  const txt=who+' reacted with '+esc(emoName(e));
  if(!tip){tip=document.createElement('div');tip.className='rx-tip';tip.setAttribute('role','tooltip');document.body.appendChild(tip)}
  tip.innerHTML='<span class="rx-tip-e">'+emo(e)+'</span><span class="rx-tip-t">'+txt+'</span>';tipFor=btn;
  const r=btn.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;let x=r.left+r.width/2-w/2,y=r.top-h-8;if(y<6)y=r.bottom+8;
  tip.style.left=Math.max(6,Math.min(x,innerWidth-w-6))+'px';tip.style.top=y+'px'}
const rxBtn=t=>t&&t.closest&&t.closest('.react[data-e][data-id]');
document.addEventListener('mouseover',e=>{const b=rxBtn(e.target);if(b===tipFor)return;if(!b)return hideTip();hideTip();tipFor=b;tipT=setTimeout(()=>{if(tipFor===b&&b.isConnected)showTip(b)},250)});
document.addEventListener('focusin',e=>{const b=rxBtn(e.target);if(b&&e.target.matches(':focus-visible'))showTip(b)});
document.addEventListener('focusout',e=>{if(rxBtn(e.target))hideTip()});
['mousedown','scroll','wheel'].forEach(ev=>document.addEventListener(ev,()=>{if(tip||tipFor)hideTip()},true));
/* the counts change under the pointer (someone reacts): keep the tooltip true */
ICH.IDB.onChange(st=>{if(st==='messages'&&tip&&tipFor){requestAnimationFrame(()=>{if(!tipFor)return;if(!tipFor.isConnected){const n=document.querySelector('.react[data-id="'+CSS.escape(tipFor.dataset.id)+'"][data-e="'+CSS.escape(tipFor.dataset.e)+'"]');if(n&&n.matches(':hover'))return showTip(n);return hideTip()}showTip(tipFor)})}});

/* ---------- right-click: everyone ---------- */
let rxm=null;
function openList(mid,e0){const m=ICH.IDB.get('messages',mid);if(!m||!m.reactions||!Object.keys(m.reactions).length)return;hideTip();
  let cur=m.reactions[e0]?e0:Object.keys(m.reactions)[0];
  const sid=S().channelServerId?S().channelServerId(m.chId):null;
  const side=mm=>Object.entries(mm.reactions||{}).filter(([,l])=>l.length).map(([e,l])=>'<button class="rxm-e'+(e===cur?' on':'')+'" data-e="'+esc(e)+'" aria-pressed="'+(e===cur)+'" data-tip="'+esc(emoName(e))+'" data-tip-side="right"><span class="rxm-ei">'+emo(e)+'</span><span class="rxm-n">'+l.length+'</span></button>').join('');
  const people=mm=>{const l=listOf(mm,cur);return l.length?l.map(id=>{const u=S().user(id),nk=sid&&S().member&&S().member(sid,id)&&S().member(sid,id).nick;
      return '<div class="rxm-u">'+(u?ui().avatar(u,24,{deco:false}):'<span class="av" style="--s:24px"></span>')+'<span class="rxm-un">'+esc(nk||(u&&(u.display||u.username))||'Unknown user')+'</span><span class="rxm-uu">'+esc(u?u.username:'')+'</span></div>'}).join(''):'<p class="muted pad">Nobody reacted with this.</p>'};
  const draw=()=>{const mm=ICH.IDB.get('messages',mid);if(!mm||!rxm)return;if(!(mm.reactions||{})[cur]||!mm.reactions[cur].length){const k=Object.keys(mm.reactions||{}).find(k=>mm.reactions[k].length);if(!k)return rxm.close();cur=k}
    rxm.el.querySelector('.rxm-side').innerHTML=side(mm);rxm.el.querySelector('.rxm-list').innerHTML=people(mm)};
  const md=ICH.modal.open({title:'Reactions',cls:'rxm-modal',html:'<div class="rxm"><nav class="rxm-side" aria-label="Reactions">'+side(m)+'</nav><div class="rxm-list">'+people(m)+'</div></div>',
    mount:(el,close)=>{rxm={el,close,mid};el.addEventListener('click',ev=>{const b=ev.target.closest('.rxm-e');if(!b)return;cur=b.dataset.e;draw()})}});
  const off=()=>{rxm=null};if(md&&md.el){const mo=new MutationObserver(()=>{if(!md.el.isConnected){off();mo.disconnect()}});mo.observe(document.body,{childList:true,subtree:true})}
  rxm=rxm||{el:md.el,close:()=>ICH.modal.closeAll(),mid};rxm.draw=draw}
ICH.IDB.onChange(st=>{if(st==='messages'&&rxm&&rxm.draw)requestAnimationFrame(()=>rxm&&rxm.draw&&rxm.draw())});
document.addEventListener('contextmenu',e=>{const b=rxBtn(e.target);if(!b)return;e.preventDefault();e.stopPropagation();openList(b.dataset.id,b.dataset.e)},true);
ICH.Reactions={openList,showTip,hideTip};
})();
