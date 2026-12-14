/* js/ui/modal.js - modal stack, confirm dialog, toasts, popouts, tooltips */
(function(){
'use strict';
const ICH=window.ICH,{esc,$}=ICH;
const stack=[];
function open(o){
  const wrap=document.createElement('div');wrap.className='modal-wrap';
  wrap.innerHTML='<div class="modal-back"></div><div class="modal '+(o.cls||'')+'" role="dialog" aria-modal="true" tabindex="-1">'+(o.raw?o.html:
    (o.title?'<div class="modal-head"><h2>'+esc(o.title)+'</h2>'+(o.sub?'<p>'+esc(o.sub)+'</p>':'')+(o.dismissable!==false&&!o.noX?'<button class="modal-hx" type="button" data-close aria-label="Close">'+ICH.icon('x',20)+'</button>':'')+'</div>':'')+'<div class="modal-body">'+(o.html||'')+'</div>'+(o.footer?'<div class="modal-foot">'+o.footer+'</div>':''))+'</div>';
  $('#modalRoot').appendChild(wrap);const entry={wrap,close:null};
  const close=(val)=>{if(!wrap.isConnected)return;wrap.classList.add('out');setTimeout(()=>wrap.remove(),140);const i=stack.indexOf(entry);if(i>=0)stack.splice(i,1);o.onClose&&o.onClose(val);const t=stack[stack.length-1];t&&t.wrap.querySelector('.modal').focus&&0};
  entry.close=close;stack.push(entry);
  if(o.dismissable!==false)wrap.querySelector('.modal-back').addEventListener('mousedown',()=>close());
  wrap.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>close()));
  o.mount&&o.mount(wrap.querySelector('.modal'),close);
  const f=wrap.querySelector('[autofocus]')||wrap.querySelector('.modal');f&&f.focus();
  return {el:wrap.querySelector('.modal'),close};
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stack.length&&!ICH.menu.isOpen()){e.preventDefault();stack[stack.length-1].close()}});
function confirm(o){return new Promise(res=>{
  const m=open({title:o.title,html:'<p class="muted">'+esc(o.text||'')+'</p>',cls:'sm',
    footer:'<button class="btn ghost" data-close>'+esc(o.cancel||'Cancel')+'</button><button class="btn '+(o.danger?'danger':'primary')+'" data-ok autofocus>'+esc(o.ok||'Confirm')+'</button>',
    onClose:v=>res(!!v),mount:(el,close)=>{el.querySelector('[data-ok]').onclick=()=>close(true)}});
})}
function prompt(o){return new Promise(res=>{
  open({title:o.title,html:'<label class="lbl">'+esc(o.label||'')+'</label><input class="input" id="pmIn" value="'+esc(o.value||'')+'" maxlength="'+(o.max||100)+'" autofocus>',cls:'sm',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>'+esc(o.ok||'Save')+'</button>',
    onClose:v=>res(v===undefined?null:v),mount:(el,close)=>{const i=el.querySelector('#pmIn');el.querySelector('[data-ok]').onclick=()=>close(i.value);i.onkeydown=e=>{if(e.key==='Enter')close(i.value)}}});
})}
ICH.modal={open,confirm,prompt,closeAll:()=>[...stack].forEach(e=>e.close()),count:()=>stack.length};
/* toasts */
ICH.toast=function(msg,kind){const box=$('#toasts');if(!box)return;msg=String(msg==null?'':msg);
  /* the same message already on screen: keep that one up a bit longer instead of stacking another (v1.12.1) */
  const same=[...box.children].find(x=>!x.classList.contains('out')&&x.__msg===msg);if(same){clearTimeout(same.__t1);clearTimeout(same.__t2);same.__t1=setTimeout(()=>same.classList.add('out'),3200);same.__t2=setTimeout(()=>same.remove(),3500);return}
  while(box.children.length>=4)box.firstElementChild.remove();
  const t=document.createElement('div');t.__msg=msg;t.className='toast '+(kind||'');t.innerHTML=(kind==='err'?ICH.icon('x',16):kind==='ok'?ICH.icon('check',16):ICH.icon('info',16))+'<span>'+esc(msg)+'</span>';
  box.appendChild(t);t.__t1=setTimeout(()=>t.classList.add('out'),3200);t.__t2=setTimeout(()=>t.remove(),3500)};
/* popout (profile card, account panel) anchored to an element */
let pop=null;
function popClose(){if(pop){pop.remove();pop=null;document.removeEventListener('mousedown',pd,true);document.removeEventListener('keydown',pk,true)}}
const pd=e=>{if(pop&&!pop.contains(e.target)&&!e.target.closest('.menu'))popClose()},pk=e=>{if(e.key==='Escape'&&!ICH.menu.isOpen())popClose()};
function popOpen(html,anchor,o){o=o||{};popClose();ICH.menu.close();
  pop=document.createElement('div');pop.className='popout '+(o.cls||'');pop.innerHTML=html;document.body.appendChild(pop);
  const r=anchor.getBoundingClientRect?anchor.getBoundingClientRect():anchor,w=pop.offsetWidth,h=pop.offsetHeight;let x,y;
  if(o.place==='top'){x=r.left;y=r.top-h-8}else if(o.place==='left'){x=r.left-w-8;y=r.top}else{x=r.right+8;y=r.top}
  if(x+w>innerWidth-8)x=r.left-w-8;if(x<8)x=Math.max(8,Math.min(r.left,innerWidth-w-8));
  y=Math.max(8,Math.min(y,innerHeight-h-8));pop.style.left=x+'px';pop.style.top=y+'px';
  setTimeout(()=>{document.addEventListener('mousedown',pd,true);document.addEventListener('keydown',pk,true)},0);return pop}
ICH.popout={open:popOpen,close:popClose,el:()=>pop};
window.addEventListener('hashchange',()=>popClose());
/* tooltips */
let tipEl=null;
document.addEventListener('mouseover',e=>{const t=e.target.closest('[data-tip]');if(!t){if(tipEl){tipEl.remove();tipEl=null}return}
  if(tipEl&&tipEl.__t===t)return;if(tipEl)tipEl.remove();tipEl=document.createElement('div');tipEl.className='tip';tipEl.textContent=t.dataset.tip;tipEl.__t=t;document.body.appendChild(tipEl);
  const r=t.getBoundingClientRect(),side=t.dataset.tipSide||'top';let x,y;
  if(side==='right'){x=r.right+10;y=r.top+r.height/2-tipEl.offsetHeight/2}else if(side==='bottom'){x=r.left+r.width/2-tipEl.offsetWidth/2;y=r.bottom+8}else{x=r.left+r.width/2-tipEl.offsetWidth/2;y=r.top-tipEl.offsetHeight-8}
  tipEl.style.left=Math.max(6,Math.min(x,innerWidth-tipEl.offsetWidth-6))+'px';tipEl.style.top=Math.max(6,y)+'px'});
document.addEventListener('mousedown',()=>{if(tipEl){tipEl.remove();tipEl=null}});
})();
