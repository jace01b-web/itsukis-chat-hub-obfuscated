/* js/ui/controls.js - v1.9.5: themed replacements for the browser's own pickers, so nothing on the site looks like
 * a default OS control.
 *  - every <input type="color"> opens the site's colour picker (saturation square, hue bar, hex box, eyedropper
 *    where the browser has one, recent colours) instead of the OS dialog. The input keeps its value and still fires
 *    'input' while you drag and 'change' when you close it, so existing code needs no changes.
 *  - every <select> opens a themed dropdown list. The real <select> stays (value, keyboard, forms all work) and
 *    gets 'input' + 'change' events when you pick.
 * Checkboxes, radios, ranges and number boxes are restyled in css/controls.css. */
(function(){
'use strict';
const ICH=window.ICH,esc=ICH.esc;
/* ---------------- colour maths ---------------- */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function hexToRgb(h){h=String(h||'').trim().replace(/^#/,'');if(/^[0-9a-f]{3}$/i.test(h))h=h.split('').map(c=>c+c).join('');if(/^[0-9a-f]{8}$/i.test(h))h=h.slice(0,6);if(!/^[0-9a-f]{6}$/i.test(h))return null;
  return {r:parseInt(h.slice(0,2),16),g:parseInt(h.slice(2,4),16),b:parseInt(h.slice(4,6),16)}}
const hx=n=>clamp(Math.round(n),0,255).toString(16).padStart(2,'0');
const rgbToHex=({r,g,b})=>'#'+hx(r)+hx(g)+hx(b);
function rgbToHsv({r,g,b}){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;
  if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360}return {h,s:mx?d/mx:0,v:mx}}
function hsvToRgb({h,s,v}){const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;let r=0,g=0,b=0;
  if(h<60)[r,g,b]=[c,x,0];else if(h<120)[r,g,b]=[x,c,0];else if(h<180)[r,g,b]=[0,c,x];else if(h<240)[r,g,b]=[0,x,c];else if(h<300)[r,g,b]=[x,0,c];else [r,g,b]=[c,0,x];
  return {r:(r+m)*255,g:(g+m)*255,b:(b+m)*255}}
const RECENT_KEY='ich.recentColors';
const recent=()=>{try{const v=JSON.parse(localStorage.getItem(RECENT_KEY)||'[]');return Array.isArray(v)?v.filter(x=>/^#[0-9a-f]{6}$/i.test(x)).slice(0,8):[]}catch(_){return []}};
const pushRecent=c=>{try{localStorage.setItem(RECENT_KEY,JSON.stringify([c].concat(recent().filter(x=>x!==c)).slice(0,8)))}catch(_){}};
const PRESETS=['#ffffff','#f23f43','#f0b232','#23a55a','#00a8fc','#5865f2','#eb459e','#9b59b6','#1abc9c','#000000'];
/* ---------------- colour picker ---------------- */
let cp=null;
function closeColor(commit){if(!cp)return;const {el,input,start}=cp;el.remove();document.removeEventListener('mousedown',cp.onDown,true);document.removeEventListener('keydown',cp.onKey,true);window.removeEventListener('resize',cp.place);
  input.classList.remove('cp-open');
  if(commit===false&&input.value!==start){input.value=start;input.dispatchEvent(new Event('input',{bubbles:true}))}
  if(input.value!==start){pushRecent(input.value.toLowerCase());input.dispatchEvent(new Event('change',{bubbles:true}))}
  cp=null}
function openColor(input){if(cp&&cp.input===input)return closeColor(true);closeColor(true);
  const start=(input.value||'#000000').toLowerCase();let hsv=rgbToHsv(hexToRgb(start)||{r:0,g:0,b:0});
  const el=document.createElement('div');el.className='cpick';el.setAttribute('role','dialog');el.setAttribute('aria-label','Pick a colour');
  const hasEye=typeof window.EyeDropper==='function';
  el.innerHTML='<div class="cp-sv" tabindex="0" aria-label="Saturation and brightness"><div class="cp-sv-w"></div><div class="cp-sv-b"></div><span class="cp-dot"></span></div>'+
    '<div class="cp-row">'+(hasEye?'<button type="button" class="cp-eye" data-tip="Pick a colour from the screen" aria-label="Eyedropper"><svg width="18" height="18" viewBox="0 0 24 24"><path fill="currentColor" d="M20.7 3.3a3.4 3.4 0 0 0-4.8 0l-2.6 2.6-1.1-1.1-1.4 1.4 1.1 1.1-7.3 7.3a2 2 0 0 0-.6 1.4V18l-1.7 1.7 1.4 1.4L5.4 19.4h1.9a2 2 0 0 0 1.4-.6L16 11.5l1.1 1.1 1.4-1.4-1.1-1.1 2.6-2.6a3.4 3.4 0 0 0 0-4.8ZM7.3 17.4H5.6v-1.7l7.3-7.3 1.7 1.7-7.3 7.3Z"/></svg></button>':'')+
    '<span class="cp-now"></span><div class="cp-hue" tabindex="0" aria-label="Hue"><span class="cp-knob"></span></div></div>'+
    '<div class="cp-row cp-in"><label class="cp-hex"><span>#</span><input maxlength="7" spellcheck="false" aria-label="Hex colour"></label>'+
    ['r','g','b'].map(k=>'<label class="cp-ch"><input data-ch="'+k+'" inputmode="numeric" maxlength="3" aria-label="'+k.toUpperCase()+'"><small>'+k.toUpperCase()+'</small></label>').join('')+'</div>'+
    '<div class="cp-sw"></div>';
  document.body.appendChild(el);input.classList.add('cp-open');
  const sv=el.querySelector('.cp-sv'),dot=el.querySelector('.cp-dot'),hue=el.querySelector('.cp-hue'),knob=el.querySelector('.cp-knob'),now=el.querySelector('.cp-now'),hexIn=el.querySelector('.cp-hex input'),chs=[...el.querySelectorAll('[data-ch]')],sw=el.querySelector('.cp-sw');
  const swatches=()=>{const r=recent(),list=r.length?r.concat(PRESETS.filter(p=>!r.includes(p))).slice(0,10):PRESETS;sw.innerHTML=list.map(c=>'<button type="button" class="cp-s" style="background:'+c+'" data-c="'+c+'" aria-label="'+c+'"></button>').join('')};
  const paint=(skip)=>{const rgb=hsvToRgb(hsv),hex=rgbToHex(rgb);sv.style.background='hsl('+hsv.h+',100%,50%)';dot.style.left=(hsv.s*100)+'%';dot.style.top=((1-hsv.v)*100)+'%';dot.style.background=hex;
    knob.style.left=(hsv.h/360*100)+'%';knob.style.background='hsl('+hsv.h+',100%,50%)';now.style.background=hex;
    if(skip!=='hex')hexIn.value=hex.slice(1);if(skip!=='rgb')chs.forEach(i=>i.value=Math.round(rgb[i.dataset.ch]));return hex};
  const emit=(skip)=>{const hex=paint(skip);if(input.value.toLowerCase()!==hex){input.value=hex;input.dispatchEvent(new Event('input',{bubbles:true}))}};
  const drag=(area,fn)=>{area.addEventListener('pointerdown',e=>{e.preventDefault();area.setPointerCapture&&area.setPointerCapture(e.pointerId);fn(e);area.focus({preventScroll:true});
    const mv=ev=>fn(ev),up=()=>{area.removeEventListener('pointermove',mv);area.removeEventListener('pointerup',up);area.removeEventListener('pointercancel',up)};
    area.addEventListener('pointermove',mv);area.addEventListener('pointerup',up);area.addEventListener('pointercancel',up)})};
  drag(sv,e=>{const r=sv.getBoundingClientRect();hsv.s=clamp((e.clientX-r.left)/r.width,0,1);hsv.v=1-clamp((e.clientY-r.top)/r.height,0,1);emit()});
  drag(hue,e=>{const r=hue.getBoundingClientRect();hsv.h=clamp((e.clientX-r.left)/r.width,0,1)*359.9;emit()});
  sv.addEventListener('keydown',e=>{const d=e.shiftKey?.1:.02;if(e.key==='ArrowLeft')hsv.s=clamp(hsv.s-d,0,1);else if(e.key==='ArrowRight')hsv.s=clamp(hsv.s+d,0,1);else if(e.key==='ArrowUp')hsv.v=clamp(hsv.v+d,0,1);else if(e.key==='ArrowDown')hsv.v=clamp(hsv.v-d,0,1);else return;e.preventDefault();emit()});
  hue.addEventListener('keydown',e=>{const d=e.shiftKey?20:4;if(e.key==='ArrowLeft'||e.key==='ArrowDown')hsv.h=(hsv.h-d+360)%360;else if(e.key==='ArrowRight'||e.key==='ArrowUp')hsv.h=(hsv.h+d)%360;else return;e.preventDefault();emit()});
  hexIn.addEventListener('input',()=>{const rgb=hexToRgb(hexIn.value);if(rgb){const h0=hsv.h;hsv=rgbToHsv(rgb);if(!hsv.s)hsv.h=h0;emit('hex')}});
  hexIn.addEventListener('paste',e=>{const t=(e.clipboardData&&e.clipboardData.getData('text')||'').trim();if(/^#?[0-9a-f]{3,8}$/i.test(t)){e.preventDefault();hexIn.value=t.replace('#','').slice(0,6);hexIn.dispatchEvent(new Event('input'))}});
  chs.forEach(i=>i.addEventListener('input',()=>{i.value=i.value.replace(/\D/g,'');const rgb={};chs.forEach(c=>rgb[c.dataset.ch]=clamp(+c.value||0,0,255));const h0=hsv.h;hsv=rgbToHsv(rgb);if(!hsv.s)hsv.h=h0;emit('rgb')}));
  el.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();closeColor(true);input.focus()}});
  sw.addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;hsv=rgbToHsv(hexToRgb(b.dataset.c));emit()});
  const eye=el.querySelector('.cp-eye');if(eye)eye.onclick=async()=>{try{const r=await new window.EyeDropper().open();const rgb=hexToRgb(r.sRGBHex);if(rgb){hsv=rgbToHsv(rgb);emit()}}catch(_){}};
  const place=()=>{const r=input.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;let top=r.bottom+8;if(top+h>innerHeight-8)top=Math.max(8,r.top-h-8);el.style.top=top+'px';el.style.left=clamp(r.left,8,innerWidth-w-8)+'px'};
  const onDown=e=>{if(el.contains(e.target)||e.target===input)return;closeColor(true)};
  const onKey=e=>{if(e.key==='Escape'&&cp){e.preventDefault();e.stopPropagation();closeColor(false);input.focus()}};
  cp={el,input,start,onDown,onKey,place};
  swatches();paint();place();requestAnimationFrame(place);
  document.addEventListener('mousedown',onDown,true);document.addEventListener('keydown',onKey,true);window.addEventListener('resize',place)}
const isColor=t=>t&&t.tagName==='INPUT'&&t.type==='color'&&!t.disabled;
document.addEventListener('click',e=>{const t=e.target;if(!isColor(t))return;e.preventDefault();openColor(t)},true);
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&isColor(e.target)){e.preventDefault();openColor(e.target)}},true);
/* a picker whose input was removed (the editor re-rendered) closes itself */
setInterval(()=>{if(cp&&!cp.input.isConnected){cp.el.remove();cp=null}},500);
/* ---------------- select dropdown ---------------- */
let sd=null;
function closeSelect(){if(!sd)return;sd.el.remove();sd.sel.classList.remove('sel-open');document.removeEventListener('mousedown',sd.onDown,true);document.removeEventListener('keydown',sd.onKey,true);window.removeEventListener('resize',closeSelect);window.removeEventListener('scroll',sd.onScroll,true);sd=null}
function openSelect(sel){if(sd&&sd.sel===sel)return closeSelect();closeSelect();
  const opts=[...sel.options];if(!opts.length)return;
  const el=document.createElement('div');el.className='sdrop';el.setAttribute('role','listbox');
  el.innerHTML=opts.map((o,i)=>o.hidden?'':'<div class="sd-o'+(o.selected?' on':'')+(o.disabled?' dis':'')+(o.value===''?' ph':'')+'" role="option" data-i="'+i+'" aria-selected="'+o.selected+'"><span>'+esc(o.textContent)+'</span>'+(o.selected?'<svg class="sd-ck" width="18" height="18" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m8 12.5 2.8 2.8L16.5 9.6" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>':'')+'</div>').join('');
  document.body.appendChild(el);sel.classList.add('sel-open');
  const r=sel.getBoundingClientRect();el.style.minWidth=r.width+'px';const h=Math.min(el.scrollHeight,300);
  let top=r.bottom+4;if(top+h>innerHeight-8&&r.top-h-4>8)top=r.top-h-4;el.style.top=top+'px';el.style.left=clamp(r.left,8,Math.max(8,innerWidth-el.offsetWidth-8))+'px';el.style.maxHeight=Math.min(300,Math.max(120,innerHeight-top-8))+'px';
  const on=el.querySelector('.sd-o.on');if(on)on.scrollIntoView({block:'center'});
  let fi=opts.findIndex(o=>o.selected);
  const pick=i=>{const o=opts[i];if(!o||o.disabled)return;const ch=sel.selectedIndex!==i;sel.selectedIndex=i;closeSelect();sel.focus({preventScroll:true});if(ch){sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}))}};
  el.addEventListener('mousedown',e=>e.preventDefault());
  el.addEventListener('click',e=>{const o=e.target.closest('.sd-o');if(o)pick(+o.dataset.i)});
  const focus=i=>{el.querySelectorAll('.sd-o.focus').forEach(x=>x.classList.remove('focus'));const n=el.querySelector('.sd-o[data-i="'+i+'"]');if(n){n.classList.add('focus');n.scrollIntoView({block:'nearest'})}};
  const onKey=e=>{if(e.key==='Escape'||e.key==='Tab'){if(e.key==='Escape'){e.preventDefault();e.stopPropagation()}closeSelect();return}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();let n=fi;do{n=n+(e.key==='ArrowDown'?1:-1)}while(opts[n]&&(opts[n].disabled||opts[n].hidden));if(opts[n]){fi=n;focus(fi)}}
    else if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();pick(fi)}};
  const onDown=e=>{if(el.contains(e.target)||e.target===sel)return;closeSelect()};
  const onScroll=e=>{if(!el.contains(e.target))closeSelect()};
  sd={el,sel,onDown,onKey,onScroll};
  document.addEventListener('mousedown',onDown,true);document.addEventListener('keydown',onKey,true);window.addEventListener('resize',closeSelect);window.addEventListener('scroll',onScroll,true)}
const isSel=t=>t&&t.tagName==='SELECT'&&!t.multiple&&!t.disabled&&!(t.size>1)&&!t.closest('[data-native]');
document.addEventListener('mousedown',e=>{const t=e.target;if(!isSel(t)||e.button!==0)return;e.preventDefault();t.focus({preventScroll:true});openSelect(t)},true);
/* phones: a tap would open the OS wheel; stop it and show ours (touchend runs before the synthetic mousedown) */
document.addEventListener('touchend',e=>{const t=e.target;if(!isSel(t))return;e.preventDefault();t.focus({preventScroll:true});openSelect(t)},{capture:true,passive:false});
document.addEventListener('keydown',e=>{const t=e.target;if(!isSel(t)||sd)return;if((e.altKey&&(e.key==='ArrowDown'||e.key==='ArrowUp'))||e.key==='F4'||e.key===' '||(e.key==='Enter')){e.preventDefault();openSelect(t)}},true);
setInterval(()=>{if(sd&&!sd.sel.isConnected)closeSelect()},500);
/* ---------------- range sliders: the filled part of the track follows the thumb ---------------- */
const fill=r=>{const mn=+r.min||0,mx=r.max===''?100:+r.max,v=+r.value;r.style.setProperty('--fill',(mx>mn?(v-mn)/(mx-mn)*100:0)+'%')};
document.addEventListener('input',e=>{if(e.target&&e.target.type==='range')fill(e.target)},true);
let fq=0;const fillAll=()=>{fq=0;document.querySelectorAll('input[type=range]').forEach(fill)};
if(window.MutationObserver)new MutationObserver(ms=>{if(fq)return;for(const m of ms){if(m.addedNodes.length){fq=requestAnimationFrame(fillAll);return}}}).observe(document.documentElement,{childList:true,subtree:true});
ICH.Controls={openColor,closeColor,openSelect,closeSelect,hexToRgb,rgbToHex};
})();
