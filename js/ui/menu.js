/* js/ui/menu.js - the ONE context menu / dropdown system */
(function(){
'use strict';
const ICH=window.ICH,{esc,$,icon}=Object.assign({},ICH,{icon:ICH.icon});
let root=null,openSubs=[],items0=null,focusIdx=-1;
function close(){if(root){root.remove();root=null}openSubs.forEach(s=>s.remove());openSubs=[];document.removeEventListener('keydown',onKey,true);document.removeEventListener('mousedown',onDown,true);window.removeEventListener('blur',close)}
function onDown(e){if(root&&!root.contains(e.target)&&!openSubs.some(s=>s.contains(e.target)))close()}
function onKey(e){
  if(!root)return;const els=[...root.querySelectorAll('.mi:not(.dis)')];
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();focusIdx=(focusIdx+(e.key==='ArrowDown'?1:-1)+els.length)%els.length;els.forEach((x,i)=>x.classList.toggle('focus',i===focusIdx));els[focusIdx]&&els[focusIdx].scrollIntoView({block:'nearest'})}
  if(e.key==='Enter'&&els[focusIdx]){e.preventDefault();els[focusIdx].click()}
  if(e.key==='ArrowRight'&&els[focusIdx]&&els[focusIdx].dataset.sub){els[focusIdx].dispatchEvent(new Event('mouseenter'))}
}
function build(items,cls){
  const el=document.createElement('div');el.className='menu '+(cls||'');el.setAttribute('role','menu');
  const map=[];
  items.filter(Boolean).forEach((it,i)=>{
    if(it.sep){const s=document.createElement('div');s.className='msep';el.appendChild(s);return}
    if(it.header){const s=document.createElement('div');s.className='mnhead';s.textContent=it.header;el.appendChild(s);return}
    const b=document.createElement('div');b.className='mi'+(it.danger?' danger':'')+(it.disabled?' dis':'')+(it.checked!==undefined?' chk':'');b.setAttribute('role','menuitem');b.tabIndex=-1;
    b.innerHTML=(it.dot?'<span class="mdot" style="background:'+it.dot+'"></span>':'')+(it.statusHtml||'')+'<span class="ml"><span class="mt">'+(it.labelHtml||esc(it.label))+'</span>'+(it.desc?'<span class="md">'+esc(it.desc)+'</span>':'')+'</span>'+
      (it.checked!==undefined?'<span class="mc'+(it.checked?' on':'')+'">'+(it.checked?ICH.icon('check',14):'')+'</span>':'')+(it.hint?'<span class="mh">'+esc(it.hint)+'</span>':'')+(it.icon?'<span class="mic">'+ICH.icon(it.icon,16)+'</span>':'')+(it.sub?'<span class="mr">'+ICH.icon('right',14)+'</span>':'');
    if(it.sub)b.dataset.sub='1';
    if(!it.disabled){
      b.addEventListener('click',e=>{e.stopPropagation();if(it.sub)return;if(!it.keepOpen)close();it.onClick&&it.onClick(e,b)});
      b.addEventListener('mouseenter',()=>{
        const mine=el;[...openSubs].forEach(s=>{if(s.__parent===mine){s.remove();openSubs=openSubs.filter(x=>x!==s)}});
        el.querySelectorAll('.mi.focus').forEach(x=>x.classList.remove('focus'));
        if(it.sub){const sub=build(it.sub,'sub');sub.__parent=mine;document.body.appendChild(sub);openSubs.push(sub);const r=b.getBoundingClientRect(),w=sub.offsetWidth,h=sub.offsetHeight;
          let x=r.right+4;if(x+w>innerWidth-8)x=r.left-w-4;let y=r.top-6;if(y+h>innerHeight-8)y=innerHeight-h-8;sub.style.left=Math.max(8,x)+'px';sub.style.top=Math.max(8,y)+'px'}
      });
    }
    el.appendChild(b);
  });
  return el;
}
function open(items,x,y,cls){
  close();root=build(items,cls);document.body.appendChild(root);
  const w=root.offsetWidth,h=root.offsetHeight;
  root.style.left=Math.max(8,Math.min(x,innerWidth-w-8))+'px';root.style.top=Math.max(8,Math.min(y,innerHeight-h-8))+'px';
  focusIdx=-1;setTimeout(()=>{document.addEventListener('mousedown',onDown,true);document.addEventListener('keydown',onKey,true);window.addEventListener('blur',close)},0);
  return root;
}
function openFor(el,items,o){o=o||{};const r=el.getBoundingClientRect();
  const m=open(items,0,0,o.cls);const w=m.offsetWidth,h=m.offsetHeight;
  let x=o.side==='right'?r.right+6:(o.align==='right'?r.right-w:r.left),y=o.side==='right'?r.top:(o.up?r.top-h-6:r.bottom+6);
  m.style.left=Math.max(8,Math.min(x,innerWidth-w-8))+'px';m.style.top=Math.max(8,Math.min(y,innerHeight-h-8))+'px';return m}
/* v1.20: going somewhere closes any open menu (on phones it is a bottom sheet that used to stay up) */
window.addEventListener('hashchange',()=>{if(root)close()});
ICH.menu={open,openFor,close,isOpen:()=>!!root};
})();
