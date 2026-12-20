/* js/features/avatar-media.js - v1.21.5 pictures for your profile (used by js/features/profile.js):
 *
 *   ICH.AvMedia.animated(file, {maxBytes, size})  an animated avatar that fits the database. A GIF (or animated WebP / PNG,
 *        which GIPHY often hands out) bigger than the limit used to fall back to its first frame, so most GIFs "didn't work".
 *        Now it is redrawn at avatar size (256 px, then smaller / fewer frames until it fits) with js/vendor/gifenc.js.
 *        Resolves {gif: 'data:image/gif;base64,...', shrunk} or null (not animated, or this browser can't read frames).
 *   ICH.AvMedia.crop(src, {w, h, title})          Discord's "Edit Image" window for banners: drag to move, slider / wheel to
 *        zoom, then Apply. Resolves a JPEG data URL of w x h, or null when cancelled.
 *   ICH.AvMedia.pickGif(kind)                     the Choose GIF window: GIPHY search, your GIF Favorites, or paste a link.
 *        Resolves a File, or null.
 *   ICH.AvMedia.sniff(blob)                       the real picture type from its first bytes (links often lie about it). */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH;
const AM=ICH.AvMedia={};
const yieldUi=()=>new Promise(r=>setTimeout(r,0));

/* ---------- what a picture really is ---------- */
async function sniff(blob){try{const b=new Uint8Array(await blob.slice(0,16).arrayBuffer());
  if(b[0]===0x47&&b[1]===0x49&&b[2]===0x46)return 'image/gif';
  if(b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50)return 'image/webp';
  if(b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47)return 'image/png';
  if(b[0]===0xff&&b[1]===0xd8)return 'image/jpeg';}catch(_){}
  return String(blob.type||'').toLowerCase()}
AM.sniff=sniff;
const blobToDataUrl=blob=>new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(String(fr.result));fr.onerror=()=>rej(fr.error);fr.readAsDataURL(blob)});
AM.dataUrl=blobToDataUrl;
const canDecode=async t=>{try{return typeof ImageDecoder==='function'&&await ImageDecoder.isTypeSupported(t)}catch(_){return false}};

/* ---------- animated avatars ---------- */
const FRAME_CAP=200;   /* more frames than this are thinned out evenly (their delays are added together) */
/* every frame drawn square (cover, centred) at `S` px: [{px: ImageData, ms}] */
async function readFrames(blob,type,S){const dec=new ImageDecoder({data:await blob.arrayBuffer(),type});
  try{await dec.tracks.ready;const tr=dec.tracks.selectedTrack,n=tr?tr.frameCount:0;if(!(n>1))return null;
    const every=Math.ceil(n/FRAME_CAP),c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d',{willReadFrequently:true});
    const out=[];let carry=0;
    for(let i=0;i<n;i++){const r=await dec.decode({frameIndex:i});const f=r.image;
      const ms=Math.max(20,Math.round((f.duration||100000)/1000));
      if(i%every){carry+=ms;f.close();continue}
      const w=f.displayWidth,h=f.displayHeight,s=Math.min(w,h);x.clearRect(0,0,S,S);x.drawImage(f,(w-s)/2,(h-s)/2,s,s,0,0,S,S);f.close();
      if(out.length)out[out.length-1].ms+=carry;carry=0;out.push({px:x.getImageData(0,0,S,S),ms});if(i%8===7)await yieldUi()}
    if(out.length)out[out.length-1].ms+=carry;return out.length>1?out:null}
  finally{try{dec.close()}catch(_){}}}
function scaled(fr,from,to){if(from===to)return fr.px.data;const a=document.createElement('canvas');a.width=a.height=from;a.getContext('2d').putImageData(fr.px,0,0);
  const b=document.createElement('canvas');b.width=b.height=to;const y=b.getContext('2d',{willReadFrequently:true});y.imageSmoothingQuality='high';y.drawImage(a,0,0,to,to);return y.getImageData(0,0,to,to).data}
async function encode(frames,S0,size,step,colors){const G=ICH.GifEnc,gif=G.GIFEncoder();
  for(let i=0;i<frames.length;i+=step){let ms=0;for(let k=i;k<Math.min(i+step,frames.length);k++)ms+=frames[k].ms;
    const d=scaled(frames[i],S0,size),pal=G.quantize(d,colors,{format:'rgba4444',oneBitAlpha:true}),idx=G.applyPalette(d,pal,'rgba4444'),ti=pal.findIndex(p=>p[3]===0);
    gif.writeFrame(idx,size,size,{palette:pal,delay:ms,transparent:ti>=0,transparentIndex:ti>=0?ti:0});if((i/step)%6===5)await yieldUi()}
  gif.finish();return new Blob([gif.bytes()],{type:'image/gif'})}
/* tries from best to smallest; skips tries that can't possibly fit going by the last result */
const TRIES=[[256,1,256],[224,1,256],[192,1,256],[160,1,256],[160,2,256],[128,2,192],[128,3,128],[112,3,128],[96,4,96],[80,5,64]];
AM.animated=async function(file,o){o=o||{};const max=o.maxBytes||2*1048576,type=await sniff(file);
  if(!/^image\/(gif|webp|png)$/.test(type))return null;
  /* a GIF that already fits is kept exactly as it is (best quality) */
  if(type==='image/gif'&&file.size<=max&&!o.force){const d=await blobToDataUrl(file);return {gif:d.replace(/^data:[^;,]*/,'data:image/gif'),shrunk:false}}
  if(!ICH.GifEnc||!await canDecode(type)){if(type==='image/gif')throw Object.assign(new Error('This browser can’t shrink GIFs. Pick one under '+(max/1048576).toFixed(1).replace(/\.0$/,'')+' MB.'),{tooBig:true});return null}
  const S0=TRIES[0][0],frames=await readFrames(file,type,S0);if(!frames)return null;
  let last=null;
  for(const [size,step,colors] of TRIES){
    if(last){const est=last.bytes*(size*size)/(last.size*last.size)*(last.step/step)*(colors<last.colors?.8:1);if(est>max*1.25)continue}
    const b=await encode(frames,S0,size,step,colors);last={bytes:b.size,size,step,colors};
    if(b.size<=max){const d=await blobToDataUrl(b);return {gif:d,shrunk:true,size,frames:Math.ceil(frames.length/step)}}}
  throw Object.assign(new Error('That GIF is too long to animate, even made smaller. Try a shorter one.'),{tooBig:true})};

/* ---------- Edit Image (crop) ---------- */
AM.crop=function(src,o){o=o||{};const W0=o.w||680,H0=o.h||240;
  return new Promise(res=>{let done=false;
    ICH.modal.open({title:o.title||'Edit Image',cls:'sm crpm',
      html:'<div class="crp-stage" style="aspect-ratio:'+W0+'/'+H0+'"><img class="crp-img" alt="" draggable="false"><div class="crp-frame" aria-hidden="true"></div></div>'+
        '<div class="crp-zoom"><span aria-hidden="true">'+ICH.icon('image',14)+'</span><input type="range" class="crp-z" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><span aria-hidden="true">'+ICH.icon('image',20)+'</span></div>'+
        '<p class="muted sm crp-tip">Drag to move. Use the slider or your mouse wheel to zoom.</p>',
      footer:'<button class="btn ghost crp-reset" type="button">Reset</button><span class="crp-sp"></span><button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>Apply</button>',
      onClose:v=>{if(!done)res(v||null)},
      mount:(el,close)=>{const st=el.querySelector('.crp-stage'),im=el.querySelector('.crp-img'),zr=el.querySelector('.crp-z');
        let iw=0,ih=0,z=1,ox=0,oy=0;
        const box=()=>({W:st.clientWidth||W0,H:st.clientHeight||H0});
        const base=()=>{const {W,H}=box();return Math.max(W/iw,H/ih)};
        const clamp=()=>{const {W,H}=box(),dw=iw*base()*z,dh=ih*base()*z;ox=Math.min(0,Math.max(W-dw,ox));oy=Math.min(0,Math.max(H-dh,oy))};
        const draw=()=>{clamp();const b=base()*z;im.style.width=(iw*b)+'px';im.style.height=(ih*b)+'px';im.style.transform='translate('+ox+'px,'+oy+'px)'};
        const centre=()=>{const {W,H}=box(),b=base()*z;ox=(W-iw*b)/2;oy=(H-ih*b)/2;draw()};
        const zoomAt=(nz,cx,cy)=>{nz=Math.min(4,Math.max(1,nz));const b0=base()*z,b1=base()*nz;ox=cx-(cx-ox)*b1/b0;oy=cy-(cy-oy)*b1/b0;z=nz;zr.value=z;draw()};
        im.onload=()=>{iw=im.naturalWidth;ih=im.naturalHeight;if(!iw||!ih){ICH.toast('Not a valid image','err');return close()}centre()};
        im.onerror=()=>{ICH.toast('Not a valid image','err');close()};im.src=src;
        zr.oninput=()=>{const {W,H}=box();zoomAt(+zr.value,W/2,H/2)};
        st.addEventListener('wheel',e=>{e.preventDefault();const r=st.getBoundingClientRect();zoomAt(z*(e.deltaY<0?1.1:1/1.1),e.clientX-r.left,e.clientY-r.top)},{passive:false});
        let drag=null;
        st.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,ox,oy};st.setPointerCapture(e.pointerId);st.classList.add('grab')});
        st.addEventListener('pointermove',e=>{if(!drag)return;ox=drag.ox+e.clientX-drag.x;oy=drag.oy+e.clientY-drag.y;draw()});
        const end=()=>{drag=null;st.classList.remove('grab')};st.addEventListener('pointerup',end);st.addEventListener('pointercancel',end);
        st.tabIndex=0;st.setAttribute('aria-label','Image position. Arrow keys move it.');
        st.onkeydown=e=>{const d={ArrowLeft:[10,0],ArrowRight:[-10,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];if(d){e.preventDefault();ox+=d[0];oy+=d[1];draw()}};
        el.querySelector('.crp-reset').onclick=()=>{z=1;zr.value=1;centre()};
        el.querySelector('[data-ok]').onclick=()=>{if(!iw)return;const {W}=box(),k=W0/W,b=base()*z,c=document.createElement('canvas');c.width=W0;c.height=H0;
          const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,W0,H0);x.imageSmoothingQuality='high';x.drawImage(im,ox*k,oy*k,iw*b*k,ih*b*k);
          let out=c.toDataURL('image/jpeg',.9);for(let q=.82;out.length>140000&&q>.3;q-=.08)out=c.toDataURL('image/jpeg',q);
          done=true;res(out);close(out)};
        new ResizeObserver(()=>{if(iw)draw()}).observe(st)}})})};

/* ---------- Choose GIF ---------- */
const giphyId=u=>{const s=String(u||''),m=/giphy\.com\/media\/(?:v1\.[^/]+\/)?([A-Za-z0-9]{6,40})\//.exec(s)||/i\.giphy\.com\/(?:media\/)?([A-Za-z0-9]{6,40})(?:\/|\.(?:gif|webp))/.exec(s)||/giphy\.com\/(?:gifs|stickers)\/(?:[^/?#]*-)?([A-Za-z0-9]{6,40})(?:[/?#]|$)/.exec(s);return m?m[1]:null};
const proxyUrl=id=>{const G=ICH.Guard,b=G&&G.bases&&G.bases()[0];return b?b+(ICH.CONFIG.API_EP||'/api/z')+'?g='+encodeURIComponent(id):''};
async function grab(u){const r=await fetch(u,{mode:'cors'});if(!r.ok)throw new Error('HTTP '+r.status);const b=await r.blob();if(!/^image\//.test(await sniff(b)))throw new Error('not a picture');return b}
/* a GIF link -> its picture. GIPHY page links work too; every GIPHY GIF can also come from i.giphy.com or our backend */
async function fetchGif(u){const id=giphyId(u),tries=[];
  if(/^https?:\/\/(www\.)?tenor\.com\/view\//i.test(u))throw new Error('That’s a Tenor page, not the GIF itself. Right-click the GIF and choose “Copy image address”, then paste that.');
  if(!(id&&/giphy\.com\/(gifs|stickers)\//.test(u)))tries.push(u);
  if(id){tries.push('https://i.giphy.com/media/'+id+'/giphy.gif');const p=proxyUrl(id);if(p)tries.push(p)}
  tries.push('https://wsrv.nl/?url='+encodeURIComponent(u)+'&output=gif&n=-1');
  for(const t of tries){try{return await grab(t)}catch(_){}}
  throw new Error('Couldn’t load that GIF. Try another link.')}
AM.fetchGif=fetchGif;
AM.pickGif=function(kind){const GF=ICH.GifFavs,favs=(GF&&GF.list?GF.list():[])||[],GP=ICH.Giphy&&ICH.Giphy.search;
  return new Promise(res=>{let done=false;
    const finish=(close,f)=>{done=true;res(f);close()};
    ICH.modal.open({title:'Choose a GIF',cls:'sm agif',
      html:(GP?'<input class="input agif-q" placeholder="Search GIPHY" aria-label="Search GIFs" autocomplete="off">':'')+
        '<div class="agif-tabs">'+(GP?'<button type="button" class="agif-tab sel" data-t="search">'+(ICH.icon('search',14)||'')+' GIPHY</button>':'')+'<button type="button" class="agif-tab'+(GP?'':' sel')+'" data-t="favs">★ Favorites <small>'+favs.length+'</small></button></div>'+
        '<div class="agif-grid" role="list"></div>'+
        '<div class="agif-link"><input class="input agif-u" placeholder="…or paste a GIF link (GIPHY, Tenor image address, any .gif)" aria-label="GIF link" maxlength="800"><button class="btn primary sm agif-go" type="button">Use link</button></div>'+
        (kind==='banner'?'<p class="muted sm">Banners can’t move: you’ll crop the GIF’s first frame.</p>':''),
      onClose:()=>{if(!done)res(null)},
      mount:(el,close)=>{const grid=el.querySelector('.agif-grid'),q=el.querySelector('.agif-q');let tab=GP?'search':'favs',seq=0;
        const busy=on=>{el.classList.toggle('agif-busy',!!on)};
        const use=async(get)=>{if(el.classList.contains('agif-busy'))return;busy(true);try{const b=await get();const t=await sniff(b);finish(close,new File([b],'pick.'+(t.split('/')[1]||'gif'),{type:t}))}catch(e){busy(false);ICH.toast((e&&e.message)||'Couldn’t use that GIF.','err')}};
        const tile=(i,thumb,label)=>'<button type="button" class="agif-t" data-i="'+i+'" aria-label="'+esc(label||'GIF')+'"><img src="'+esc(thumb)+'" alt="" loading="lazy"></button>';
        const showFavs=()=>{grid.__list=favs;if(!favs.length){grid.innerHTML='<p class="muted pad">No favorite GIFs yet. Star GIFs in chat and they show up here.</p>';return}
          grid.innerHTML=favs.map((x,i)=>x.u?tile(i,x.u,x.t):'<button type="button" class="agif-t" data-i="'+i+'" aria-label="'+esc(x.t||'GIF')+'"><span class="spin sm"></span></button>').join('');
          favs.forEach((x,i)=>{if(!x.f||!ICH.Files)return;ICH.Files.url(x.f).then(u=>{const b=grid.querySelector('.agif-t[data-i="'+i+'"]');if(b&&grid.__list===favs)b.innerHTML='<img src="'+u+'" alt="">'}).catch(()=>{const b=grid.querySelector('.agif-t[data-i="'+i+'"]');if(b){b.disabled=true;b.innerHTML=ICH.icon('x',14)}})})};
        const search=async v=>{const my=++seq;grid.innerHTML='<p class="muted pad">Loading GIFs…</p>';try{const l=await GP(v);if(my!==seq||tab!=='search')return;grid.__list=l;
            grid.innerHTML=l.length?l.map((g,i)=>tile(i,g.thumb,g.title)).join(''):'<p class="muted pad">No GIFs found.</p>'}catch(e){if(my===seq)grid.innerHTML='<p class="muted pad">'+esc((e&&e.message)||'GIFs unavailable.')+'</p>'}};
        const show=t=>{tab=t;el.querySelectorAll('.agif-tab').forEach(b=>b.classList.toggle('sel',b.dataset.t===t));if(q)q.hidden=t!=='search';if(t==='favs')showFavs();else search(q?q.value:'')};
        el.querySelectorAll('.agif-tab').forEach(b=>b.onclick=()=>show(b.dataset.t));
        let qt=0;if(q)q.oninput=()=>{clearTimeout(qt);qt=setTimeout(()=>search(q.value),450)};
        grid.onclick=e=>{const b=e.target.closest('.agif-t');if(!b||b.disabled)return;const x=(grid.__list||[])[+b.dataset.i];if(!x)return;
          if(grid.__list===favs){if(x.f)return use(async()=>{const u=await ICH.Files.url(x.f);return (await fetch(u)).blob()});return use(()=>fetchGif(x.u))}
          use(()=>fetchGif(x.url||x.thumb))};
        const u=el.querySelector('.agif-u'),go=()=>{const v=String(u.value||'').trim();if(!/^https?:\/\//i.test(v))return ICH.toast('Paste a link that starts with https://','err');use(()=>fetchGif(v))};
        el.querySelector('.agif-go').onclick=go;u.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
        show(tab);if(q)setTimeout(()=>q.focus(),30)}})})};
})();
