/* js/features/v124.js - v1.24.0: profile backgrounds, style presets, profile stats, server milestone badges.
 *
 *   Backgrounds   ich2/users/<id>/pbg = 'p:<preset>' or 'i:<time>'; an uploaded picture is in ich2/pbg/<id> (a JPEG) and is only
 *                 downloaded when a profile that uses it is opened.
 *   Style presets your saved looks: ich2/prefs/<id>/stylePresets (10 at most), plus a few ready-made ones from free items.
 *   Stats         ich2/stats/<id>: t {m minutes, at}, f friends, mu {n timeouts, u}, hide. Time is counted 5 minutes at a time while
 *                 you're using the page; the database's clock limits it to real time. Everything counts from v1.24.0 on.
 *   Milestones    ich2/milestones/<server> {o owner, t tier, n members, nm name, at}. Only account 3000's page counts and writes
 *                 them (every 3 hours while it's open), so nobody can hand themselves a badge. */
(function(){
'use strict';
const ICH=window.ICH,{$,esc,icon}=ICH,S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions,P=ICH.Profile,C=ICH.Catalog;
const ONLINE=ICH.MODE==='online',R=()=>ICH.Remote,SUPER=String(ICH.SUPER_ID||'3000'),OFF=(ICH.CONFIG&&ICH.CONFIG.OFFICIAL_SERVER)||'ich';
const num=v=>typeof v==='number'&&isFinite(v)?v:0,isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v),ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(_){return null}};

/* ================================ profile backgrounds ================================ */
const BGS=[['aurora','Aurora','radial-gradient(120% 70% at 15% 10%,#19c39a 0,transparent 55%),radial-gradient(110% 80% at 90% 30%,#6d4bff 0,transparent 60%),linear-gradient(180deg,#071b2c,#0a0f22)'],
  ['sunset','Sunset','radial-gradient(60% 30% at 50% 62%,#ffd27a 0,transparent 70%),linear-gradient(180deg,#3b1d5e 0,#a8355f 42%,#f07a4a 66%,#2b1230 67%,#160a1c)'],
  ['ocean','Deep Ocean','radial-gradient(90% 45% at 50% 0,#4cc9f0 0,transparent 70%),linear-gradient(180deg,#0b5c8a,#062a4d 55%,#02101f)'],
  ['galaxy','Galaxy','radial-gradient(1.5px 1.5px at 12% 18%,#fff 99%,transparent),radial-gradient(1.5px 1.5px at 78% 12%,#fff 99%,transparent),radial-gradient(1px 1px at 34% 44%,#cfe 99%,transparent),radial-gradient(1.5px 1.5px at 62% 58%,#fff 99%,transparent),radial-gradient(1px 1px at 88% 72%,#fff 99%,transparent),radial-gradient(1.5px 1.5px at 22% 82%,#fce 99%,transparent),radial-gradient(1px 1px at 50% 26%,#fff 99%,transparent),radial-gradient(80% 40% at 70% 40%,#7b2ff755 0,transparent 70%),radial-gradient(70% 40% at 20% 70%,#f1078755 0,transparent 70%),linear-gradient(160deg,#0b0b24,#150a2c)'],
  ['sakura','Sakura','radial-gradient(70% 45% at 85% 8%,#ffd1e4 0,transparent 65%),radial-gradient(60% 40% at 10% 45%,#ff8fc0 0,transparent 70%),linear-gradient(180deg,#8a3b63,#3a1730)'],
  ['forest','Forest','radial-gradient(80% 35% at 50% 5%,#d9f99d66 0,transparent 70%),linear-gradient(180deg,#2f6b45,#123322 60%,#07150e)'],
  ['frost','Frost','radial-gradient(80% 45% at 20% 0,#e0f4ff 0,transparent 65%),radial-gradient(70% 50% at 100% 60%,#6fb7ff66 0,transparent 70%),linear-gradient(180deg,#4f86c6,#16304f)'],
  ['lava','Lava','radial-gradient(60% 25% at 30% 90%,#ffb347 0,transparent 70%),radial-gradient(50% 25% at 80% 78%,#ff5b2e 0,transparent 70%),linear-gradient(180deg,#1a0a0a,#5c130c 70%,#8f240c)'],
  ['neon','Neon Grid','repeating-linear-gradient(0deg,#ff2fd01f 0 1px,transparent 1px 26px),repeating-linear-gradient(90deg,#22e1ff1f 0 1px,transparent 1px 26px),radial-gradient(80% 40% at 50% 0,#ff2fd077 0,transparent 70%),linear-gradient(180deg,#1c0636,#07031a)'],
  ['candy','Candy','repeating-linear-gradient(45deg,#ffffff14 0 14px,transparent 14px 28px),linear-gradient(160deg,#ff7eb3,#7b61ff)'],
  ['lagoon','Lagoon','radial-gradient(80% 50% at 80% 0,#a7f3d0 0,transparent 65%),linear-gradient(170deg,#0f766e,#0b3b4a)'],
  ['mono','Graphite','radial-gradient(90% 50% at 20% 0,#6b7280 0,transparent 70%),linear-gradient(180deg,#2b2d33,#0f1013)']];
const BG=new Map(BGS.map(b=>[b[0],b])),pics=new Map();/* id|time -> object URL ('' = still loading) */
const toBlobUrl=d=>{try{const i=d.indexOf(','),bin=atob(d.slice(i+1)),u=new Uint8Array(bin.length);for(let j=0;j<bin.length;j++)u[j]=bin.charCodeAt(j);return URL.createObjectURL(new Blob([u],{type:(/^data:([^;,]+)/.exec(d)||[])[1]||'image/jpeg'}))}catch(_){return ''}};
const okPic=d=>typeof d==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(d);
const PB=ICH.ProfileBg={LIST:BGS,
  /* v1.30.0: Nitro only. Without Nitro a saved background isn't drawn (and comes back with it) */
  can:id=>{try{return String(id)===SUPER||ICH.Entitlements.has(String(id),'profileBg')}catch(_){return false}},
  /* the CSS image(s) for someone's background, or '' */
  css(u){const v=u&&u.pbg;if(!v||v==='none')return '';if(v[0]==='p'){const b=BG.get(v.slice(2));return b?b[2]:''}
    if(u.pbgImg)return 'url("'+u.pbgImg+'")';const k=u.id+'|'+v,c=pics.get(k);if(c)return 'url("'+c+'")';if(c===undefined)load(u.id,k);return ''},
  on:u=>!!(u&&u.pbg&&u.pbg!=='none'&&(u.pbg[0]!=='p'||BG.has(u.pbg.slice(2)))),
  async save(img){const me=String(S().meId()),v='i:'+Date.now();if(!okPic(img))throw new Error('bad picture');
    if(ONLINE)await R().writeAny({['ich2/pbg/'+me]:img},30000);else ls('ich-pbg:'+me,img);pics.set(me+'|'+v,toBlobUrl(img));S().updateMe({pbg:v})},
  clearPic(){const me=String(S().meId());if(ONLINE)R().update({['ich2/pbg/'+me]:null}).catch(()=>{});else ls('ich-pbg:'+me,'')}};
async function load(id,k){pics.set(k,'');let d=null;try{d=ONLINE?await R().get('ich2/pbg/'+id):ls('ich-pbg:'+id)}catch(_){pics.delete(k);return}
  if(!okPic(d))return;pics.set(k,toBlobUrl(d));document.querySelectorAll('.pcard.has-pbg[data-uid="'+id+'"]').forEach(el=>{const u=S().user(id),c=PB.css(u);if(c&&!el.classList.contains('preview'))el.style.setProperty('--pbg',c)})}
/* picking a picture: kept in its own shape, at most 1000 px tall, saved as a JPEG */
function pickPic(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>{const f=i.files&&i.files[0];if(!f)return;if(!/^image\//.test(f.type))return ICH.toast('Pick a picture.','err');if(f.size>25e6)return ICH.toast('That picture is too big (25 MB at most).','err');
    const url=URL.createObjectURL(f);const im=new Image();im.onload=async()=>{try{const c=document.createElement('canvas'),s=Math.min(1,900/im.naturalWidth,1200/im.naturalHeight);c.width=Math.max(1,Math.round(im.naturalWidth*s));c.height=Math.max(1,Math.round(im.naturalHeight*s));const g=c.getContext('2d');g.fillStyle='#111';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);
        let out=c.toDataURL('image/jpeg',.85);for(let q=.75;out.length>400000&&q>.3;q-=.1)out=c.toDataURL('image/jpeg',q);if(out.length>590000)throw new Error('big');
        if(ICH.Safety){let v='c';try{v=await Promise.race([ICH.Safety.check(out),new Promise(r=>setTimeout(()=>r('c'),9000))])}catch(_){}if(v==='n')return ICH.toast('That picture looks like nudity or sexual content, so it can’t be a profile background.','err')}
        const d=P.editor.draft;if(!d)return;d.pbg='i:0';d.pbgImg=out;tryOnly();P.editor.rerender()}catch(_){ICH.toast('Couldn’t use that picture.','err')}finally{URL.revokeObjectURL(url)}};im.onerror=()=>{URL.revokeObjectURL(url);ICH.toast('Not a valid image','err')};im.src=url};i.click()}
const mayBg=()=>PB.can(S().meId()),tryOnly=()=>{if(!mayBg())ICH.toast('Profile backgrounds are a Nitro perk. Preview only.')};
A.pbgPick=el=>{const d=P.editor.draft;if(!d)return;d.pbg=el.dataset.v||'none';d.pbgImg=null;if(d.pbg!=='none')tryOnly();P.editor.rerender()};
A.pbgUpload=()=>pickPic();
P.extra.bg=d=>'<div class="ed-imgrow"><button class="btn primary sm" data-act="pbgUpload">'+icon('image',14)+' '+((d.pbg||'')[0]==='i'?'Change Picture':'Upload a Picture')+'</button>'+(d.pbg&&d.pbg!=='none'?'<button class="btn ghost sm" data-act="pbgPick" data-v="none">Remove Background</button>':'')+'</div>'+
  '<p class="ed-hint">Fills your whole profile card, behind everything. Tall pictures fit best.'+(mayBg()?'':' <span class="chip nitro-chip">'+icon('nitro',10)+' NITRO</span> You can try one here, but it only saves with Nitro.')+'</p><div class="sub-h">Ready-made</div><div class="pick-grid">'+[['none','None','']].concat(BGS).map(([k,n,css])=>{const v=k==='none'?'none':'p:'+k,sel=(d.pbg||'none')===v;
    return '<button class="pick'+(sel?' sel':'')+'" data-act="pbgPick" data-v="'+v+'" aria-label="'+n+'" aria-pressed="'+sel+'"><div class="pick-prev"><div class="sw pbg-sw" style="'+(css?'background-image:'+css:'background:var(--bg-float)')+'"></div></div><span>'+n+'</span></button>'}).join('')+'</div>';

/* ================================ style presets ================================ */
const KEYS=['themeColors','deco','frame','effect','nameplate','nameStyle','nameFont','nameEffect','nameColors','pbg'],DEF={deco:'none',frame:'none',effect:'none',nameplate:'none',nameStyle:'default',pbg:'none'},MAXP=10;
const READY=[['Fresh Snow',{bannerColor:'#5b8def',pbg:'p:frost',deco:'ice',frame:'glass',effect:'snow',nameplate:'tide'}],['Night Sky',{bannerColor:'#2a1a5e',pbg:'p:galaxy',frame:'glass'}],['Cherry Blossom',{bannerColor:'#d6679a',pbg:'p:sakura',deco:'vines'}],
  ['Deep Sea',{bannerColor:'#0b5c8a',pbg:'p:ocean',nameplate:'tide'}],['Arcade',{bannerColor:'#7a1fa2',pbg:'p:neon',nameStyle:'pixel'}],['Jungle',{bannerColor:'#2f6b45',pbg:'p:forest',deco:'vines'}],['Golden Hour',{bannerColor:'#f07a4a',pbg:'p:sunset',frame:'glass'}],['Clean',{bannerColor:'#5865f2'}]];
const mine=()=>{const v=S().pref('stylePresets',[]);return (Array.isArray(v)?v:Object.values(v||{})).filter(x=>isObj(x)&&typeof x.n==='string')};
const lookOf=d=>{const o={};KEYS.forEach(k=>{const v=d[k];if(v!=null&&v!==''&&v!==DEF[k])o[k]=v});if(o.pbg&&o.pbg[0]==='i')delete o.pbg;/* the picture itself isn't part of a preset */const bc=(d.banner||{}).color;if(bc)o.bannerColor=bc;return JSON.parse(JSON.stringify(o))};
function applyLook(s){const d=P.editor.draft;if(!d)return;const ok=(t,k,v)=>P.owned(t,v)||v===S().me()[k],skipped=[];
  KEYS.forEach(k=>{let v=s[k]!=null?s[k]:(DEF[k]!=null?DEF[k]:null);if((k==='nameColors'||k==='themeColors')&&v&&!Array.isArray(v))v=typeof v==='string'?v.split(','):Object.values(v);
    const t={deco:'deco',frame:'fr',effect:'fx',nameplate:'np',nameStyle:'ns'}[k];if(t&&v!==DEF[k]&&!ok(t,k,v)){skipped.push(k);v=DEF[k]}d[k]=v});
  d.pbgImg=null;if(d.pbg!=='none'&&!mayBg())d.pbg='none';/* v1.30.0: backgrounds in presets need Nitro */if(s.bannerColor)d.banner=Object.assign({},d.banner,{color:s.bannerColor});if(d.banner)delete d.banner.grad;P.editor.rerender();
  ICH.toast(skipped.length?'Preset applied, without the items you don’t own. Press Save Changes to keep it.':'Preset applied. Press Save Changes to keep it.')}
const swatch=s=>{const css=s.pbg&&s.pbg[0]==='p'&&BG.get(s.pbg.slice(2));const th=s.themeColors?(Array.isArray(s.themeColors)?s.themeColors:Object.values(s.themeColors)):null;const u=Object.assign({},S().me(),{deco:s.deco||'none'});
  return '<span class="spr-card" style="'+(css?'background-image:'+esc(css[2]):th?'background:linear-gradient(180deg,'+esc(th.join(','))+')':'')+'"><i class="spr-bn" style="background:'+esc(s.bannerColor||'#5865f2')+'"></i><span class="spr-av">'+ui.avatar(u,34,{})+'</span></span>'};
P.extra.presets=d=>{const l=mine();return '<div class="ed-imgrow"><button class="btn primary sm" data-act="sprSave">'+icon('plus',14)+' Save This Look</button><small class="ed-hint">'+l.length+' / '+MAXP+'</small></div><p class="ed-hint">A preset keeps your theme, banner color, background, decoration, effect, frame, nameplate and name style. Your avatar, banner picture, uploaded background and text stay as they are.</p>'+
  '<div class="sub-h">Your presets</div>'+(l.length?'<div class="spr-grid">'+l.map((x,i)=>'<div class="spr"><button class="spr-b" data-act="sprUse" data-i="'+i+'">'+swatch(x.s||{})+'<b>'+esc(x.n)+'</b></button><span class="spr-x"><button class="ibtn sm" data-act="sprName" data-i="'+i+'" aria-label="Rename" data-tip="Rename">'+icon('edit',14)+'</button><button class="ibtn sm" data-act="sprDel" data-i="'+i+'" aria-label="Delete" data-tip="Delete">'+icon('trash',14)+'</button></span></div>').join('')+'</div>':'<p class="ed-hint">Nothing saved yet. Set up a look, then press Save This Look.</p>')+
  '<div class="sub-h">Ready-made</div><div class="spr-grid">'+READY.map((x,i)=>'<div class="spr"><button class="spr-b" data-act="sprReady" data-i="'+i+'">'+swatch(x[1])+'<b>'+x[0]+'</b></button></div>').join('')+'</div>'};
A.sprUse=el=>{const x=mine()[+el.dataset.i];if(x)applyLook(x.s||{})};A.sprReady=el=>applyLook(READY[+el.dataset.i][1]);
A.sprSave=async()=>{const l=mine();if(l.length>=MAXP)return ICH.toast('You can keep '+MAXP+' presets. Delete one first.','err');const s=lookOf(P.editor.draft);const n=await ICH.modal.prompt({title:'Save this look',label:'Name',value:'My look '+(l.length+1),max:24});if(!n||!n.trim())return;
  S().setPref('stylePresets',l.concat({n:n.trim().slice(0,24),s,at:Date.now()}));P.editor.rerender();ICH.toast('Preset saved','ok')};
A.sprName=async el=>{const l=mine().slice(),i=+el.dataset.i;if(!l[i])return;const n=await ICH.modal.prompt({title:'Rename preset',label:'Name',value:l[i].n,max:24});if(!n||!n.trim())return;l[i]=Object.assign({},l[i],{n:n.trim().slice(0,24)});S().setPref('stylePresets',l);P.editor.rerender()};
A.sprDel=async el=>{const l=mine(),i=+el.dataset.i;if(!l[i]||!await ICH.modal.confirm({title:'Delete preset?',text:'“'+l[i].n+'” is removed. Your profile doesn’t change.',ok:'Delete',danger:true}))return;S().setPref('stylePresets',l.filter((_,j)=>j!==i));P.editor.rerender()};

/* ================================ stats ================================ */
const cache=new Map(),ST=ICH.Stats={};const fresh=8e3;
async function stats(id,force){id=String(id);const c=cache.get(id);if(c&&!force&&Date.now()-c.at<fresh)return c.v;if(!ONLINE)return {t:{m:0},f:friends()};let v=null;try{v=await R().get('ich2/stats/'+id)}catch(_){return c?c.v:null}v=isObj(v)?v:{};cache.set(id,{v,at:Date.now()});return v}
const friends=()=>{const me=String(S().meId());return ICH.IDB.all('friends').filter(f=>String(f.a)===me||String(f.b)===me).length};
const hrs=m=>{m=num(m);return m<60?m+'m':m<6000?(m/60).toFixed(m<600?1:0).replace(/\.0$/,'')+'h':Math.round(m/60).toLocaleString()+'h'};
const box=(ic,v,l,tip)=>'<div class="pst"'+(tip?' data-tip="'+esc(tip)+'"':'')+'>'+icon(ic,16)+'<b>'+esc(String(v))+'</b><small>'+l+'</small></div>';
const three=(v,own)=>box('friends',num(own?friends():v.f).toLocaleString(),num(own?friends():v.f)===1?'Friend':'Friends')+box('clock',hrs((v.t||{}).m),'On ICH','Time spent on ICH since December 2026')+box('shield',num((v.mu||{}).n),num((v.mu||{}).n)===1?'Timeout':'Timeouts','Times timed out in Itsuki’s Chat Hub since December 2026');
P.statsHtml=u=>u.limited||u.deleted?'':'<div class="pc-sec pc-stats" data-stid="'+esc(u.id)+'" hidden></div>';
function fill(el){if(el.__st)return;el.__st=1;const id=el.dataset.stid,own=id===String(S().meId());stats(id).then(v=>{if(!v||!el.isConnected||v.hide===true&&!own)return;if(!own&&!num(v.f)&&!(v.t&&v.t.m)&&!(v.mu&&v.mu.n))return;
  el.innerHTML='<div class="pc-lbl">Stats'+(own&&v.hide===true?' <small>(hidden from others)</small>':'')+'</div><div class="pst-row">'+three(v,own)+'</div>';el.hidden=false}).catch(()=>{})}
let fT=0;new MutationObserver(()=>{if(fT)return;fT=requestAnimationFrame(()=>{fT=0;document.querySelectorAll('.pc-stats[data-stid]').forEach(fill)})}).observe(document.documentElement,{childList:true,subtree:true});
/* a timeout counts once: whoever sees it first (the staff member's page, or the page of the person who got it) writes it */
ST.countMute=id=>{if(!ONLINE)return;id=String(id);setTimeout(async()=>{try{const u=await R().get('muted/'+id);if(!(num(u)>Date.now()+num(R().skew)))return;const m=await R().get('ich2/stats/'+id+'/mu');if(isObj(m)&&m.u===u)return;await R().update({['ich2/stats/'+id+'/mu']:{n:num(m&&m.n)+1,u}});cache.delete(id)}catch(_){}},1500+Math.random()*1500)};
let gen=0,cur=null,fSent=null,muSeen=0;
const tk=()=>'ich-time:'+S().meId();
async function tick(){if(!ONLINE||!ICH.ready||!R().ready||!S().meId())return;const me=String(S().meId());
  if(gen!==R().gen){gen=R().gen;cur=null;fSent=null;muSeen=0;msStart()}
  if(cur===null){const v=await stats(me,true);if(!v)return;cur=num((v.t||{}).m);fSent=v.f==null?null:num(v.f)}
  const G=ICH.Guard,active=!document.hidden&&Date.now()-num(G&&G.lastActive)<15*60e3,inVoice=!!(ICH.voice&&ICH.voice.channel);let acc=num(+ls(tk()));if(active||inVoice)acc++;
  if(acc>=5){try{await R().update({['ich2/stats/'+me+'/t']:{m:cur+5,at:{'.sv':'timestamp'}}});cur+=5;acc-=5;cache.delete(me)}catch(_){acc=5;/* another tab counted these minutes */const v=await stats(me,true);if(v)cur=num((v.t||{}).m)}}
  ls(tk(),String(acc));const f=friends();if(f!==fSent&&ICH.IDB.all('friends').length>=0){fSent=f;R().update({['ich2/stats/'+me+'/f']:f}).catch(()=>{})}
  const mu=S().isMuted(OFF,me)&&S().mute(OFF,me);if(mu&&mu.until&&mu.until!==muSeen){muSeen=mu.until;ST.countMute(me)}}
setInterval(()=>{tick().catch(()=>{})},60e3);setTimeout(()=>tick().catch(()=>{}),12e3);ST._tick=tick;ST.get=stats;
/* Settings > My Stats */
let mv=null,mvBusy=false;
async function loadMine(){if(mvBusy)return;mvBusy=true;const me=String(S().meId()),o={v:await stats(me,true)||{},voice:0,at:Date.now(),me};
  if(ONLINE){const d=new Date(),ms=[];for(let i=0;i<12;i++){const x=new Date(d.getFullYear(),d.getMonth()-i,1);if(x<new Date(2026,11,1))break;ms.push(x.getFullYear()+String(x.getMonth()+1).padStart(2,'0'))}
    for(const m of ms)try{const x=await R().get('voice/usage/'+m+'/'+me);o.voice+=num(x&&x.mins)}catch(_){}}
  mv=o;mvBusy=false;if(ICH.route.page==='settings')ICH.render()}
if(ICH.settingsSections)ICH.settingsSections.stats=function(){const me=S().me(),id=String(me.id);if(!mv||mv.me!==id||Date.now()-mv.at>60e3)setTimeout(loadMine,0);const v=mv&&mv.me===id?mv.v:{},sv=S().serversOf().filter(s=>s&&!s.official),own=sv.filter(s=>String(s.ownerId)===id),sk=/^(\d+),/.exec(me.streak||''),days=me.memberSince>0?Math.max(1,Math.floor((Date.now()-me.memberSince)/864e5)):0;
  return '<h2>My Stats</h2><p class="muted">Time and timeouts count from version 1.24.0 on (December 2026); there’s no record from before that.</p><div class="pst-grid">'+three(v,true)+box('speaker',hrs(mv&&mv.voice),'In voice')+box('grid',sv.length,sv.length===1?'Server joined':'Servers joined')+box('crown',own.length,own.length===1?'Server owned':'Servers owned')+(sk?box('sparkle',sk[1],'Day streak'):'')+(days?box('calendar',days.toLocaleString(),days===1?'Day on ICH':'Days on ICH'):'')+'</div>'+
    '<h3>Privacy</h3><div class="srow"><div><b>Show my stats on my profile</b><small>Other people see your friends, hours and timeouts when they open your full profile.</small></div><div class="sctl">'+ui.toggle(v.hide!==true,'stHide','')+'</div></div>'+
    '<h3>Your profile</h3><button class="btn secondary" data-act="editProfile">Edit Profile</button>'};
A.stHide=async()=>{if(!mv)return;const h=mv.v.hide!==true;mv.v=Object.assign({},mv.v,{hide:h});try{if(ONLINE)await R().update({['ich2/stats/'+S().meId()+'/hide']:h});cache.delete(String(S().meId()))}catch(_){mv.v.hide=!h;ICH.toast('The database refused that.','err')}ICH.render()};

/* ================================ server milestones ================================ */
const TIERS=[[50,'#d08a4e','#8a5226'],[100,'#c3ccd8','#6f7d90'],[150,'#f4c343','#a9740c'],[200,'#5fe0e6','#1a7f96'],[300,'#b18cff','#5a34c8'],[500,'#ff7ab8','#b3246f'],[1000,'#ff6b57','#a3170f']];
const tierFor=n=>{let t=null;TIERS.forEach(x=>{if(n>=x[0])t=x});return t};
/* a crest with the number on it */
const crest=t=>{const x=TIERS.find(y=>y[0]===t)||TIERS[0],s=t>=1000?'1K':String(t),fs=s.length>2?7.4:9;return '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="'+x[2]+'" d="M12 .8 21.6 4v8.4c0 5.4-3.9 9-9.6 10.9C6.3 21.4 2.4 17.8 2.4 12.400V4z"/><path fill="'+x[1]+'" d="M12 2.7 20 5.300v7c0 4.5-3.2 7.5-8 9.2-4.8-1.7-8-4.7-8-9.200v-7z"/><path fill="#fff" fill-opacity=".28" d="M12 2.7 20 5.300v3.200L4 14V5.300z"/><text x="12" y="'+(12+fs*.36+.6).toFixed(1)+'" text-anchor="middle" font-family="\'Noto Sans\',system-ui,sans-serif" font-size="'+fs+'" font-weight="900" letter-spacing="-.3" fill="#1b1408">'+s+'</text></svg>'};
let rows={},byOwner=new Map();
const MS=ICH.Milestones={TIERS:TIERS.map(x=>x[0]),of:sid=>rows[sid]||null,ofUser:id=>byOwner.get(String(id))||null,crest};
function setRows(v){rows=isObj(v)?v:{};const m=new Map();Object.entries(rows).forEach(([sid,r])=>{if(!isObj(r)||!tierFor(num(r.t)))return;const o=String(r.o),c=m.get(o);if(!c||num(r.t)>c.t||(num(r.t)===c.t&&num(r.n)>c.n))m.set(o,{sid,t:num(r.t),n:num(r.n),nm:String(r.nm||'')})});byOwner=m;
  const me=String(S().meId()),b=m.get(me);if(b){const k='ich-ms:'+me,was=+ls(k)||0;if(b.t>was){ls(k,String(b.t));ICH.toast('🎉 '+(b.nm||'Your server')+' passed '+b.t+' members! There’s a new badge on your profile.','ok')}}
  try{ICH.IDB&&ICH.ready&&ICH.refresh(['users','servers'])}catch(_){}}
MS._set=setRows;
function msStart(){if(!ONLINE||!R().listenRaw)return;R().listenRaw('ich2/milestones',(v,err)=>{if(!err)setRows(v)});if(String(S().meId())===SUPER)setTimeout(()=>MS.run(),45e3)}
{const _b=ui.badges;ui.badges=function(u){const h=_b.apply(this,arguments),b=u&&!u.limited&&!u.deleted&&byOwner.get(String(u.id));if(!b)return h;const x='<span class="bdg ms-bdg" data-tip="'+esc('Owns '+(b.nm||'a server')+' · '+b.t+'+ members')+'">'+crest(b.t)+'</span>';return h?h.replace('<span class="bdgs">','<span class="bdgs">'+x):'<span class="bdgs">'+x+'</span>'}}
ui.srvMilestone=sid=>{const r=rows[sid];return r&&tierFor(num(r.t))?'<span class="srv-ms" data-tip="'+num(r.t)+'+ members">'+crest(num(r.t))+'</span>':''};
/* the count (3000 only): which servers exist and how many members, without downloading their pictures (REST "shallow") */
let running=false;const keysOf=async p=>{const r=R();if(r.restOk&&r.restOk()){const v=await r.rest(p,{ms:20000},'shallow=true');return Object.keys(v||{})}return Object.keys(await r.get(p)||{})};
MS.run=async function(force){if(!ONLINE||running||String(S().meId())!==SUPER)return null;if(!force&&Date.now()-(+ls('ich-ms-run')||0)<3*36e5)return null;running=true;let changed=0,seen=0;
  try{const ids=(await keysOf('servers')).filter(x=>x!==OFF),patch={},left=ids.slice();const work=async()=>{while(left.length){const sid=left.shift();try{const n=(await keysOf('serverMembers/'+sid)).length;seen++;const old=rows[sid],t=tierFor(n);if(!t&&!old)continue;
      const o=String(await R().get('servers/'+sid+'/ownerId')),nm=String(await R().get('servers/'+sid+'/name')||'').slice(0,40);
      const best=Math.max(t?t[0]:0,old&&String(old.o)===o?num(old.t):0);/* a milestone stays once it's reached */
      if(!best){if(old){patch[sid]=null}continue}if(!old||old.t!==best||String(old.o)!==o||old.nm!==nm||Math.abs(num(old.n)-n)>=10)patch[sid]={o,t:best,n,nm,at:Math.round(Date.now()+num(R().skew))}}catch(e){console.warn('[milestones]',sid,e&&e.message)}}};
    await Promise.all([work(),work(),work(),work()]);if(ids.length)Object.keys(rows).forEach(sid=>{if(!ids.includes(sid))patch[sid]=null});
    const up={};Object.entries(patch).forEach(([sid,v])=>{up['ich2/milestones/'+sid]=v;changed++});if(changed)await R().update(up);ls('ich-ms-run',String(Date.now()));return {servers:seen,changed}}
  catch(e){console.warn('[milestones]',e&&e.message);return null}finally{running=false}};
setInterval(()=>MS.run(),30*60e3);
A.msRun=async()=>{ICH.toast('Counting members in every server…');const r=await MS.run(true);ICH.toast(r?'Checked '+r.servers+' servers, '+r.changed+' milestone'+(r.changed===1?'':'s')+' updated.':'Couldn’t count right now.',r?'ok':'err')};

/* clicking a role ping lists who has the role */
A.rolePing=el=>{const sid=el.dataset.sid,r=S().role(el.dataset.id);if(!r)return;const l=S().membersOf(sid).filter(m=>(m.roles||[]).includes(r.id)).map(m=>S().user(m.userId)).filter(Boolean);
  ICH.popout.open('<div class="rp-pop"><div class="rp-h"><i style="background:'+esc(r.color||'#99aab5')+'"></i><b>'+esc(r.name)+'</b><small>'+l.length+' member'+(l.length===1?'':'s')+'</small></div><div class="rp-l">'+(l.slice(0,50).map(u=>'<div class="rp-r" data-act="profile" data-id="'+esc(u.id)+'" data-sid="'+esc(sid)+'">'+ui.avatar(u,24,{status:true})+'<span>'+ui.name(u)+'</span></div>').join('')||'<p class="muted">Nobody has this role.</p>')+'</div></div>',el,{place:'right',cls:'rp-popout'})};
})();
