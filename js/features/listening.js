/* js/features/listening.js - v1.29.0 "Listening to HalcyonOS", like Discord's Spotify card.
 *
 *   Halcyon's Music app is in the page around this one (js/features/halcyon.js finds it), so this only looks at what it plays and
 *   writes activity/<me> = {kind:'listening', name song, detail artist, at when it started, dur seconds, art cover, app:'halcyon'}.
 *   One write per song (and when you skip around in it); pausing, closing Music or losing the connection takes it away.
 *   Needs Chat Hub open in Halcyon (minimized is fine). Not shared while you're invisible, or with Settings > Activity Privacy off.
 *   Without the v1.29.0 rules it still works, just without the cover and the time bar. */
(function(){
'use strict';
const ICH=window.ICH,{esc,icon}=ICH,S=()=>ICH.Store,R=()=>ICH.Remote,ui=ICH.ui,H=ICH.Halcyon;
const mmss=s=>{s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),p=n=>String(n).padStart(2,'0');return (h?h+':':'')+p(Math.floor(s/60)%60)+':'+p(s%60)};
const on=u=>!!(u&&u.activity&&u.activity.type==='listening'&&S().presence(u)!=='offline');
const small=a=>a.replace(/\/\d+x\d+(bb)?(\.[a-z]+)$/,(_,b,e)=>'/160x160'+(b||'')+e);   /* both servers make any size: 160 px is enough */
const at=(s,d)=>{const t=Math.min(d,Math.max(0,(Date.now()-s)/1000));return [mmss(t),(d?t/d*100:0).toFixed(2)+'%']};

/* ---------- drawing ---------- */
const body=a=>{const [t,w]=at(a.since,a.dur);
  return '<div class="lis-r"><span class="lis-art">'+icon('music',26)+(a.art?'<img src="'+esc(small(a.art))+'" alt="" draggable="false" referrerpolicy="no-referrer">':'')+'</span><div class="lis-t"><b title="'+esc(a.name)+'">'+esc(a.name)+'</b>'+(a.detail?'<small title="'+esc(a.detail)+'">'+esc(a.detail)+'</small>':'')+
    (a.dur?'<div class="lis-bar" data-s="'+Math.round(a.since)+'" data-d="'+a.dur+'"><time>'+t+'</time><i><u style="width:'+w+'"></u></i><time>'+mmss(a.dur)+'</time></div>':'')+'</div></div>'};
const L=ICH.Listen={
  card:u=>on(u)?'<div class="pc-act pc-lis"><div class="lis-h"><span>Listening to HalcyonOS</span>'+H.logo()+(u.id===S().meId()?'<button class="lis-more" type="button" data-act="lisMenu" data-tip="Activity Privacy" aria-label="Activity privacy">'+icon('moreh',16)+'</button>':'')+'</div>'+body(u.activity)+'</div>':'',
  active:u=>'<div class="actcard" data-ctx="user:'+esc(u.id)+'"><div class="ac-top" data-act="profile" data-id="'+esc(u.id)+'">'+ui.avatar(u,32,{status:true,lite:true})+'<div><b>'+esc(S().displayName(u.id))+'</b><small>Listening to HalcyonOS</small></div>'+H.logo()+'</div><div class="ac-body">'+body(u.activity)+'</div></div>'};
ICH.actions.lisMenu=()=>{ICH.popout&&ICH.popout.close();ICH.go('settings/activity')};
/* a cover that can't load (blocked at school) leaves the music note */
document.addEventListener('error',e=>{const t=e.target;if(t&&t.matches&&t.matches('.lis-art img'))t.remove()},true);
/* open profiles follow the song */
let qd=0;ICH.IDB.onChange(s=>{if(s!=='presence'&&s!=='users'||qd)return;qd=requestAnimationFrame(()=>{qd=0;document.querySelectorAll('.lis-slot').forEach(el=>{const u=S().user(el.dataset.lisof);if(!u)return;const v=S().profileView(u),k=on(v)?JSON.stringify(v.activity):'';if(el.__k===k||el.__k===undefined&&!k&&!el.firstChild)return;el.__k=k;el.innerHTML=L.card(v)})})});
setInterval(()=>{if(document.hidden)return;document.querySelectorAll('.lis-bar').forEach(el=>{const [t,w]=at(+el.dataset.s,+el.dataset.d);if(el.firstChild.textContent===t)return;el.firstChild.textContent=t;el.children[1].firstChild.style.width=w})},1000);

/* ---------- sharing my own ---------- */
if(!H.on||ICH.MODE!=='online')return;
const text=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n).replace(/[\ud800-\udbff]$/,'');
const ART=/^https:\/\/([a-z0-9-]+\.mzstatic\.com|resources\.tidal\.com\/images)\/[A-Za-z0-9._\/:%+~-]+$/;
/* null = nothing, 'wait' = between songs (leave it as it is), or the row */
function want(){const st=H.music(),t=st&&st.track;if(!t)return null;if(st.loading||st.buffering)return 'wait';
  if(!st.playing||/^fs-/.test(String(t.id||'')))return null;   /* a file opened from somebody's own folder stays private */
  const name=text(t.title,80);if(!name)return null;const dur=Math.round(Math.min(43200,Math.max(0,+st.duration||0))),art=String(t.art||'');
  return Object.assign({kind:'listening',name,detail:text(t.artist,80),at:Math.round(Date.now()+(+R().skew||0)-(+st.currentTime||0)*1000),dur,app:'halcyon'},art.length<=300&&ART.test(art)?{art}:{})}
let sent=null,sentAt=0,seen='',seenAt=0,offAt=0,gen=0,basic=false,busy=false;
const song=r=>r.name+'\n'+r.detail;
async function put(row){busy=true;const g=R().gen;
  try{await R().setAct(!row?null:basic?{kind:row.kind,name:row.name,detail:row.detail,at:row.at}:row);if(g===R().gen){sent=row;sentAt=Date.now()}}
  catch(e){sentAt=Date.now();if(row&&!basic&&/denied/i.test(e&&(e.code||e.message)||''))basic=true,sentAt=0;else if(!row)sent=null}   /* older rules: without the cover and the length */
  finally{busy=false}}
function step(){const me=S().meId&&S().meId();if(!me||!R()||busy)return;if(gen!==R().gen){gen=R().gen;sent=null;basic=false}
  const w=S().pref('privacy.activity',true)!==false&&S().presence(me)!=='offline'?want():null,t=Date.now();if(w==='wait')return;
  if(!w){seen='';if(!sent)return;if(!offAt)offAt=t;if(t-offAt<2500)return;offAt=0;const r=R().actRow();if(r&&r.name!==sent.name){sent=null;return}return put(null)}   /* another device of yours took over: leave its row */
  offAt=0;const k=song(w);if(k!==seen){seen=k;seenAt=t}
  if(sent&&song(sent)===k&&Math.abs(sent.at-w.at)<4000){if(R().actRow()||t-sentAt<15000)return}   /* still right; gone from the database (the connection dropped): put it back */
  if(t-seenAt<2500||t-sentAt<5000)return;   /* skipping through songs doesn't write every one */
  put(w)}
setInterval(()=>{try{step()}catch(e){console.warn('[listening]',e&&e.message)}},1500);
})();
