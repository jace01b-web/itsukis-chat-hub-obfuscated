/* js/features/sodium.js - v1.25: Itsuki's Chat Hub inside Sodium.
 *
 * When Chat Hub is opened from the Chat Hub app in Sodium (the page runs in Sodium's frame, same origin, and Sodium offers
 * window.WavedICHLink), the account is tied to the Sodium account that opened it:
 *   - First launch: a Sodium-only sign-up (username, display name, date of birth, then picture / banner colour / pronouns /
 *     about me). No password is asked: Sodium makes a long random one and keeps it (encrypted) for that Sodium account.
 *   - Every launch after that signs in by itself with what Sodium kept.
 *   - Settings > Account > "Add Password" sets a password of your own, so the same account can log in on the regular
 *     Chat Hub with username + password. Sodium keeps signing in automatically (it's told the new password).
 *   - Already have an account? "Link it": log in once with your password and Sodium remembers it.
 *   - If the password was changed somewhere else, Sodium asks for it once and links again.
 *   - Every account linked in Sodium (made there, linked there, or just signed in there) gets the "Sodium" badge
 *     (ich2/users/<id>/halcyon = the database's time it was first linked; once set only 3000 can change or remove it).
 * Outside Sodium nothing here changes how the site works, except the badge and the "no password yet" note in Settings.
 * Nothing here runs in ?mode=local. */
(function(){
'use strict';
const ICH=window.ICH;if(ICH.MODE!=='online')return;
const {$,esc}=ICH,R=ICH.Remote,C=()=>ICH.CONFIG,Auth=ICH.Auth,A=ICH.actions,S=()=>ICH.Store;

/* ---------- is this page running in Halcyon (or an old Sodium)? js/features/halcyon.js looked for it. The link API is only used from the same origin. ---------- */
const HAL=!!(ICH.Halcyon&&ICH.Halcyon.on),HOST=ICH.Halcyon&&ICH.Halcyon.host||null,OS=HOST&&!HAL?'Sodium':'Halcyon';
const SD=ICH.Sodium={on:!!HOST,link:null,info:{},pwSet:null,relink:false,err:null,pending:null,step:'welcome',draft:{}};
const plain=v=>v==null?v:JSON.parse(JSON.stringify(v));
function call(fn,arg){return new Promise((res,rej)=>{if(!HOST)return rej(new Error('Not in '+OS));let done=0;
  const t=setTimeout(()=>{if(!done){done=1;rej(new Error(OS+' didn’t answer'))}},8000);
  try{Promise.resolve(HOST.WavedICHLink[fn](plain(arg))).then(v=>{if(!done){done=1;clearTimeout(t);res(plain(v))}},e=>{if(!done){done=1;clearTimeout(t);rej(new Error(String(e&&e.message||e)))}})}
  catch(e){done=1;clearTimeout(t);rej(e)}})}
SD.call=call;
const code=e=>String(e&&(e.code||e.message)||'');
function secret(){const b=crypto.getRandomValues(new Uint8Array(32));return 'na1.'+btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
const emailOf=name=>String(name||'').trim().toLowerCase()+C().ALIAS_DOMAIN;
const hex6=c=>/^#[0-9a-fA-F]{6}$/.test(c||'')?c.toLowerCase():(/^#[0-9a-fA-F]{3}$/.test(c||'')?('#'+c.slice(1).split('').map(x=>x+x).join('')).toLowerCase():'');
function firstAuth(){return new Promise(res=>{let off=null,done=false;const fin=u=>{if(done)return;done=true;setTimeout(()=>{try{off&&off()}catch(_){}},0);res(u)};
  try{off=R.FB.onAuthStateChanged(R.auth,fin)}catch(_){fin(R.auth&&R.auth.currentUser||null)}setTimeout(()=>fin(R.auth&&R.auth.currentUser||null),8000)})}

/* ---------- the badge (shown everywhere, not only in Sodium) ---------- */
SD.markBadge=async function(id,tries){try{await R.update({['ich2/users/'+id+'/halcyon']:{'.sv':'timestamp'}})}
  catch(e){if((tries||0)<3)setTimeout(()=>SD.markBadge(id,(tries||0)+1),5000)}};

/* ---------- password status (ich2/private/<id>/halcyon = {pw:false} while the account only signs in through Sodium) ---------- */
SD.loadPw=async function(){const id=S().meId();if(!id)return;try{const v=await R.get('ich2/private/'+id+'/halcyon').catch(()=>null)||await R.get('ich2/private/'+id+'/sodium');/* the second: accounts made in the old Sodium */SD.pwSet=!(v&&v.pw===false)}catch(_){SD.pwSet=null}
  if(ICH.ready&&ICH.route&&ICH.route.page==='settings')ICH.render()};

if(!SD.on){
  /* outside Sodium: only the Settings note (an account with no password of its own). startApp is defined later (boot.js),
     so it's hooked when the boot starts. */
  const _b0=ICH.onlineBoot;ICH.onlineBoot=function(){hookStart();return _b0.apply(this,arguments)};hookSettings();return;
}

document.documentElement.classList.add('in-sodium');
/* tell Sodium when a password changes (Settings > Change Password, or Add Password), so it keeps signing in */
function wrapFb(){const FB=R.FB;if(!FB||FB.__sdWrap)return;FB.__sdWrap=1;const up=FB.updatePassword;
  FB.updatePassword=async function(u,n){const r=await up.apply(this,arguments);
    try{if(SD.link&&u&&String(u.email||'').toLowerCase()===String(SD.link.email||'').toLowerCase()){SD.link=Object.assign({},SD.link,{secret:n,pwSet:true,pending:false});await call('save',SD.link)}}catch(e){console.warn('[sodium] save',e)}
    return r}}

/* ---------- boot: sign in with the Sodium link before the normal boot looks at who is signed in ---------- */
const _boot=ICH.onlineBoot;
ICH.onlineBoot=async function(){
  hookStart();
  const loading=$('#boot'),say=t=>{const p=loading&&loading.querySelector('p');if(p)p.textContent=t};
  try{say('Connecting to '+OS+'…');
    const [link,info]=await Promise.all([call('get').catch(()=>null),call('profile').catch(()=>({}))]);
    SD.info=info||{};SD.link=link&&link.email&&link.secret?link:null;
    if(link&&link.pending){/* the sign-up didn't finish last time: try it, the account may exist */}
    await R.within(R.loadSdk(),20000,'sdk-timeout');wrapFb();
    const cur=await firstAuth();
    if(SD.link){
      if(cur&&String(cur.email||'').toLowerCase()===SD.link.email.toLowerCase()){/* already signed in as the linked account */}
      else{if(cur)await R.FB.signOut(R.auth).catch(()=>{});say('Signing you in…');
        try{await R.within(R.FB.signInWithEmailAndPassword(R.auth,SD.link.email,SD.link.secret),25000,'auth-timeout');
          if(SD.link.pending){SD.link.pending=false;call('save',SD.link).catch(()=>{})}}
        catch(err){const c=code(err);if(SD.link.pending&&/not-found|invalid/.test(c)){call('forget').catch(()=>{});SD.link=null}
          else if(/invalid|wrong|not-found|user-disabled/.test(c))SD.relink=true;else SD.err=err}}}
    /* a sign-in that isn't this Sodium account's (another Sodium user on this browser, or a plain ICH login) is closed */
    else if(cur&&!HAL)await R.FB.signOut(R.auth).catch(()=>{});
  }catch(e){console.warn('[sodium]',e);SD.err=e}
  return _boot.apply(this,arguments)};

/* every sign-in screen is Sodium's own while in Sodium */
const _show=Auth.show.bind(Auth);
Auth.show=function(mode,pre){if(mode==='claim')return _show(mode,pre);
  SD.step=SD.link?(SD.relink?'relink':'resume'):'welcome';return render(pre)};
Auth.morph=function(){return render()};

/* ---------- screens ---------- */
const NA=HAL?ICH.Halcyon.logo():'<span class="sd-na" aria-hidden="true">Na</span>';
function LOGO(s){return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#fff"/><path d="M8 9h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3v-3H8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" fill="#5865f2"/><circle cx="12" cy="15" r="1.6" fill="#fff"/><circle cx="16" cy="15" r="1.6" fill="#fff"/><circle cx="20" cy="15" r="1.6" fill="#fff"/></svg>'}
const CHEV='<svg class="chev" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.3 9.3a1 1 0 0 1 1.4 0L12 14.6l5.3-5.3a1 1 0 1 1 1.4 1.4l-6 6a1 1 0 0 1-1.4 0l-6-6a1 1 0 0 1 0-1.4z"/></svg>';
const BTN=(t,cls)=>'<button class="btn '+(cls||'primary')+' w100 big au-submit" type="submit"><span class="lbl-t">'+t+'</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></button>';
const field=(id,label,type,val,ac,req,extra)=>'<div class="af"><label for="'+id+'" id="l_'+id+'">'+label+(req?' <i class="req">*</i>':'')+'</label><input id="'+id+'" name="'+id+'" type="'+type+'" value="'+esc(val||'')+'" autocomplete="'+ac+'" spellcheck="false" autocapitalize="off" maxlength="'+(type==='password'?128:32)+'"'+(extra||'')+'></div>';
function dobField(d){d=d||{};const y=new Date().getFullYear(),opt=(v,t,sel)=>'<option value="'+v+'"'+(sel?' selected':'')+'>'+t+'</option>';
  return '<div class="af"><label id="l_auDob" for="auDobM">DATE OF BIRTH <i class="req">*</i></label><div class="dob">'+
    '<div class="sel"><select id="auDobM" required aria-label="Month"><option value="" disabled'+(d.m?'':' selected')+' hidden>Month</option>'+ICH.MONTHS.map((m,i)=>opt(i+1,m,d.m===i+1)).join('')+'</select>'+CHEV+'</div>'+
    '<div class="sel"><select id="auDobD" required aria-label="Day"><option value="" disabled'+(d.d?'':' selected')+' hidden>Day</option>'+Array.from({length:31},(_,i)=>opt(i+1,i+1,d.d===i+1)).join('')+'</select>'+CHEV+'</div>'+
    '<div class="sel"><select id="auDobY" required aria-label="Year"><option value="" disabled'+(d.y?'':' selected')+' hidden>Year</option>'+Array.from({length:120},(_,i)=>opt(y-3-i,y-3-i,d.y===y-3-i)).join('')+'</select>'+CHEV+'</div>'+
    '</div><p class="hint-under">Only you can see this. You need to be '+Auth.MIN_AGE+' or older.</p></div>'}
const who=()=>{const i=SD.info||{};return i.signedIn?'<b>'+esc(i.displayName||i.username)+'</b> <span class="muted">(@'+esc(i.username)+')</span>':'<b>Guest</b> <span class="muted">(not signed in to '+OS+')</span>'};
const head=(title,sub)=>'<div class="sd-head"><div class="sd-pair">'+NA+'<span class="sd-plus" aria-hidden="true"><i></i><i></i><i></i></span>'+LOGO(HAL?56:34)+'</div><h1>'+title+'</h1>'+(sub?'<p class="sub">'+sub+'</p>':'')+'</div>';
const steps=n=>'<div class="sd-steps" aria-label="Step '+n+' of 2"><i class="'+(n>=1?'on':'')+'"></i><i class="'+(n>=2?'on':'')+'"></i></div>';
const SWATCH=['#5865f2','#7dd3fc','#23a55a','#f0b232','#f23f43','#eb459e','#9b59b6','#1abc9c','#e67e22','#2b2d31'];
const initial=s=>{const t=String(s||'?').trim();return esc((ICH.first?ICH.first(t):t.charAt(0))||'?').toUpperCase()};

function cardHtml(){const d=SD.draft,i=SD.info||{};
  switch(SD.step){
  case 'welcome':return '<form id="authForm" class="ac-form sd-form" novalidate>'+head('Chat Hub on '+OS,HAL?'Make an account in a few seconds, or link the one you have. Halcyon signs you in every time you open Chat Hub here.':'Sodium members get a Chat Hub account made just for them. No password to remember: it signs you in by itself every time you open Chat Hub here.')+
    (HAL?'':'<div class="sd-who">'+icon('user',16)+'<span>Using '+OS+' as '+who()+'</span></div>')+
    (SD.err?'<div class="sd-err" role="alert">'+esc(errText(SD.err))+'</div>':'')+
    '<button class="btn primary w100 big" type="button" data-sd="create">Create my account</button>'+
    '<button class="btn secondary w100 big sd-gap" type="button" data-sd="link">I already have an account</button>'+
    (HAL?'<ul class="sd-perks hal">'+[['link','Signs you in by itself','On this device, every time'],['star','The Halcyon badge','On your profile, for everyone to see'],['sparkle','The glass look','Your wallpaper shows through the whole app']].map(p=>'<li><i>'+icon(p[0],18)+'</i><span><b>'+p[1]+'</b><small>'+p[2]+'</small></span></li>').join('')+'</ul>':
    '<ul class="sd-perks"><li>'+icon('check',14)+'Signs in automatically in '+OS+', on every device</li><li>'+icon('check',14)+'The <b>'+OS+'</b> badge on your profile</li><li>'+icon('check',14)+'Add a password any time to use the regular Chat Hub too</li></ul>')+
    '<label id="l_auUser" class="sd-errlbl"></label></form>';
  case 'create1':return '<form id="authForm" class="ac-form sd-form" novalidate>'+steps(1)+head('Pick your name','This is the account you’ll use in Chat Hub.')+
    field('auDisp','DISPLAY NAME','text',d.display!=null?d.display:(i.displayName&&i.signedIn?i.displayName:''),'nickname',0)+'<p class="hint-under">How others see you. Emoji and special characters are fine.</p>'+
    field('auUser','USERNAME','text',d.username!=null?d.username:suggestName(),'username',1)+'<p class="hint-under">1–20 letters, numbers, periods, underscores or dashes.</p>'+
    dobField(d.dob)+'<div id="auForm" class="auerr" role="alert"></div>'+BTN('Next')+
    '<p class="au-switch"><a href="#" data-sd="welcome">Back</a></p></form>';
  case 'create2':{const bc=hex6(d.banner)||hex6(i.bannerColor)||'#5865f2';
    return '<form id="authForm" class="ac-form sd-form sd-wide" novalidate>'+steps(2)+head('Make it yours','You can change all of this later in Settings → Profiles.')+
    '<div class="sd-prev"><div class="sd-pban" id="sdBan" style="background:'+esc(bc)+'"></div><div class="sd-pav" id="sdAv">'+(d.avatar?'<img alt="" src="'+esc(d.avatar)+'">':'<span>'+initial(d.display||d.username)+'</span>')+'</div>'+
      '<div class="sd-pmeta"><b>'+esc(d.display||d.username)+'</b><span class="bdg" style="color:#7dd3fc" title="'+OS+'">'+ICH.Catalog.BADGES.halcyon.svg+'</span><small>@'+esc(d.username)+(d.pronouns?' · '+esc(d.pronouns):'')+'</small><p id="sdBioP">'+esc(d.bio||'')+'</p></div></div>'+
    '<div class="af"><label>PROFILE PICTURE</label><div class="sd-row"><button class="btn secondary sm" type="button" data-sd="pick">'+(d.avatar?'Change picture':'Upload picture')+'</button>'+(d.avatar?'<button class="btn ghost sm" type="button" data-sd="unpick">Remove</button>':'')+'<input type="file" id="sdFile" accept="image/png,image/jpeg,image/webp,image/gif" hidden></div></div>'+
    '<div class="af"><label>BANNER COLOUR</label><div class="sd-sw">'+SWATCH.map(c=>'<button type="button" class="sd-swb'+(c===bc?' on':'')+'" data-col="'+c+'" style="background:'+c+'" aria-label="'+c+'"></button>').join('')+'<input type="color" id="sdCol" value="'+esc(bc)+'" aria-label="Custom colour"></div></div>'+
    field('sdPro','PRONOUNS','text',d.pronouns||'','off',0,' maxlength="30"')+
    '<div class="af"><label for="sdBio">ABOUT ME</label><textarea id="sdBio" maxlength="150" rows="3" class="sd-ta">'+esc(d.bio!=null?d.bio:(i.bio||''))+'</textarea></div>'+
    '<label id="l_auUser" class="sd-errlbl"></label><div id="auForm" class="auerr" role="alert"></div>'+BTN('Create Account')+
    '<p class="sd-small">No password is needed: '+OS+' keeps one for this '+(i.signedIn?OS+' account':'browser')+'. '+(HAL?'Add one in Settings → Account so you can’t lose it if this browser’s data is cleared.':'Want to log in on the regular Chat Hub too? Add a password in Settings → Account.')+'</p>'+
    '<p class="au-switch"><a href="#" data-sd="create1">Back</a></p></form>'}
  case 'link':return '<form id="authForm" class="ac-form sd-form" novalidate>'+head('Link your account','Log in once and '+OS+' will sign you in by itself from now on.')+
    field('auUser','USERNAME OR EMAIL','text',d.lname||'','username',1)+field('auPass','PASSWORD','password','','current-password',1)+
    '<div id="auForm" class="auerr" role="alert"></div>'+BTN('Log In & Link')+'<p class="au-switch"><a href="#" data-sd="welcome">Back</a></p></form>';
  case 'relink':return '<form id="authForm" class="ac-form sd-form" novalidate>'+head('Enter your password','The password for <b>@'+esc(SD.link&&SD.link.username||'')+'</b> was changed, so '+OS+' can’t sign you in by itself. Enter it once to link again.')+
    field('auPass','PASSWORD','password','','current-password',1)+'<label id="l_auUser" class="sd-errlbl"></label>'+
    '<div id="auForm" class="auerr" role="alert"></div>'+BTN('Continue')+'<p class="au-switch"><a href="#" data-sd="other">Use a different account</a></p></form>';
  case 'resume':return '<form id="authForm" class="ac-form sd-form" novalidate>'+head('Welcome back!',(HAL?'This browser':'This '+OS+' account')+' is linked to <b>@'+esc(SD.link&&SD.link.username||'')+'</b>.')+
    (SD.err?'<div class="sd-err" role="alert">'+esc(errText(SD.err))+'</div>':'')+'<label id="l_auUser" class="sd-errlbl"></label>'+
    BTN('Continue as @'+esc(SD.link&&SD.link.username||''))+'<p class="au-switch"><a href="#" data-sd="other">Use a different account</a></p></form>'}
  return ''}
const icon=(n,s)=>ICH.icon?ICH.icon(n,s):'';
function errText(e){const c=code(e);if(c==='sdk-timeout')return 'Couldn’t load the sign-in system (www.gstatic.com). A network filter or ad blocker may be blocking it.';
  if(/auth-timeout|network/.test(c))return 'Signing in is taking too long. Check your connection and try again.';if(/too-many/.test(c))return 'Too many attempts. Wait a minute and try again.';
  if(/Halcyon|Sodium/.test(c))return c;return 'Couldn’t sign you in ('+c.replace(/^auth\//,'')+').'}
function suggestName(){const i=SD.info||{};if(!i.signedIn)return '';const n=String(i.username||'').replace(/[^0-9a-zA-Z._-]/g,'').slice(0,20);return /^(guest|user)$/i.test(n)?'':n}

function render(pre){
  document.body.classList.remove('ready');document.body.dataset.page='auth';
  const loading=$('#boot');if(loading)loading.remove();
  $('#app').innerHTML='<div class="auth sd-auth" id="authRoot">'+'<a class="auth-brand" aria-label="Itsuki’s Chat Hub">'+LOGO(36)+'<b>Itsuki’s Chat Hub</b><span class="sd-tag">'+NA+' '+OS+'</span></a>'+
    '<main class="auth-card mode-register sd-card sd-'+SD.step+'" id="authCard"><div class="ac-stage" id="acStage">'+cardHtml()+'</div></main>'+(ICH.Legal?ICH.Legal.small('in-auth'):'')+'</div>';
  document.body.classList.add('auth-ready');Auth.mode='sodium';wire();
  const f=$('#authForm'),first=f&&f.querySelector('input:not([type=file]):not([type=color]),select,textarea');if(first&&SD.step!=='create2')first.focus({preventScroll:true})}
SD.render=render;
const go=step=>{SD.err=null;SD.step=step;render()};

function setErr(id,msg){const l=$('#l_'+id);if(!l)return;if(msg){l.classList.add('bad');l.dataset.err=msg;const inp=$('#'+id)||(id==='auDob'&&$('#auDobM'));inp&&inp.setAttribute('aria-invalid','true')}else{l.classList.remove('bad');delete l.dataset.err}}
function busy(on){const b=$('#authForm button[type=submit]');if(!b)return;b.classList.toggle('loading',on);b.disabled=on;if(on)b.setAttribute('aria-busy','true');else b.removeAttribute('aria-busy')}
function shake(){const c=$('#authCard');if(!c)return;c.classList.remove('shake');void c.offsetWidth;c.classList.add('shake')}
const v=id=>{const x=$('#'+id);return x?x.value:''};
function saveDraft(){const d=SD.draft;if($('#auDisp'))d.display=v('auDisp');if($('#auUser')&&SD.step==='create1')d.username=v('auUser').trim();
  if($('#auDobM'))d.dob={y:+v('auDobY')||0,m:+v('auDobM')||0,d:+v('auDobD')||0};if($('#sdPro'))d.pronouns=v('sdPro').trim();if($('#sdBio'))d.bio=v('sdBio');if(SD.step==='link'&&$('#auUser'))d.lname=v('auUser').trim()}

function wire(){
  const f=$('#authForm');if(!f)return;
  f.addEventListener('click',async e=>{const b=e.target.closest('[data-sd]');if(!b)return;e.preventDefault();const k=b.dataset.sd;saveDraft();
    if(k==='create'){SD.draft={};go('create1')}else if(k==='link'||k==='welcome'||k==='create1')go(k);
    else if(k==='pick')$('#sdFile').click();
    else if(k==='unpick'){SD.draft.avatar=null;render()}
    else if(k==='other'){const ok=await confirmOther();if(!ok)return;await call('forget').catch(()=>{});SD.link=null;SD.relink=false;try{await R.FB.signOut(R.auth)}catch(_){}go('welcome')}});
  f.addEventListener('input',e=>{const id=String(e.target.id||'');setErr(id.startsWith('auDob')?'auDob':id,null);
    if(SD.step==='create2'){saveDraft();const p=$('#sdBioP');if(p&&id==='sdBio')p.textContent=SD.draft.bio;if(id==='sdCol')pickCol(e.target.value);if(id==='sdPro'){const sm=$('.sd-pmeta small');if(sm)sm.textContent='@'+SD.draft.username+(SD.draft.pronouns?' · '+SD.draft.pronouns:'')}}});
  f.querySelectorAll('.sd-swb').forEach(b=>b.addEventListener('click',()=>{pickCol(b.dataset.col);const c=$('#sdCol');if(c)c.value=b.dataset.col}));
  const file=$('#sdFile');if(file)file.addEventListener('change',async()=>{const fl=file.files&&file.files[0];if(!fl)return;
    try{saveDraft();SD.draft.avatar=await squareJpeg(fl,256);render()}catch(_){ICH.toast&&ICH.toast('Couldn’t read that picture. Try a PNG or JPG.','err')}});
  f.onsubmit=async ev=>{ev.preventDefault();const b=f.querySelector('button[type=submit]');if(!b||b.classList.contains('loading'))return;saveDraft();
    ['auDisp','auUser','auPass','auDob'].forEach(id=>setErr(id,null));const fe=$('#auForm');if(fe)fe.textContent='';
    busy(true);try{await (SUBMIT[SD.step]||(()=>{}))()}catch(err){console.error(err);showErr({form:'Something went wrong. Please try again.'})}};
}
function showErr(er){busy(false);const map={display:'auDisp',username:'auUser',password:'auPass',dob:'auDob'};
  Object.entries(er||{}).forEach(([k,m])=>{if(k==='form'){if($('#auPass'))setErr('auPass',m);setErr('auUser',m);const fe=$('#auForm');if(fe&&!$('#l_auUser'))fe.textContent=m}else setErr(map[k],m)});
  if(er&&er.form)shake();const firstBad=document.querySelector('#authForm label.bad');if(firstBad){const t=$('#'+firstBad.getAttribute('for'));t&&t.focus()}}
function pickCol(c){c=hex6(c);if(!c)return;SD.draft.banner=c;const ban=$('#sdBan');if(ban)ban.style.background=c;document.querySelectorAll('.sd-swb').forEach(x=>x.classList.toggle('on',x.dataset.col===c))}
function confirmOther(){const l=SD.link;if(!l)return Promise.resolve(true);
  const text=l.pwSet===false?'@'+l.username+' doesn’t have a password yet. If you unlink it you won’t be able to sign in to it again. Open it and add a password first (Settings → Account) if you want to keep it.':OS+' will forget @'+l.username+'. You can link it again any time with its password.';
  return ICH.modal&&ICH.modal.confirm?ICH.modal.confirm({title:'Use a different account?',text,ok:'Unlink',danger:true}):Promise.resolve(confirm(text))}
function squareJpeg(file,size){return new Promise((res,rej)=>{const r=new FileReader();r.onerror=rej;r.onload=()=>{const img=new Image();img.onerror=rej;img.onload=()=>{
  const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d'),m=Math.min(img.width,img.height);
  x.fillStyle='#2b2d31';x.fillRect(0,0,size,size);x.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,size,size);res(c.toDataURL('image/jpeg',0.86))};img.src=r.result};r.readAsDataURL(file)})}

/* ---------- what each screen's button does ---------- */
const SUBMIT={
  async welcome(){busy(false);SD.draft={};go('create1')},
  async create1(){const d=SD.draft,e={};
    if(d.display&&d.display.length>32)e.display='Must be 32 or fewer in length';
    const eu=Auth.validateUsername(d.username);if(eu)e.username=eu;const ed=Auth.validateDob(d.dob);if(ed)e.dob=ed;
    if(!e.username){try{const key=d.username.toLowerCase();if(await R.getT('usernames/'+key,12000)!=null||await R.getT('usernameLogin/'+key+'/alias',12000))e.username='Username is unavailable. Try adding numbers, letters, underscores _, or periods.'}
      catch(err){e.username=err&&err.code==='db-timeout'?'Can’t reach the chat database right now. Try again.':'Couldn’t check that username. Try again.'}}
    if(Object.keys(e).length)return showErr(e);
    if(!d.display)d.display='';busy(false);go('create2')},
  async create2(){const d=SD.draft,username=d.username.trim(),key=username.toLowerCase(),pw=secret();
    /* Sodium keeps the password BEFORE the account exists, so a closed tab can't leave an account nobody can sign in to */
    const rec={email:emailOf(key),secret:pw,username,pwSet:false,pending:true,at:Date.now()};
    try{await call('save',rec)}catch(err){return showErr({form:OS+' couldn’t save your sign-in ('+(err&&err.message||err)+'). Try again.'})}
    SD.link=rec;SD.pending={display:(d.display||'').trim().slice(0,32),pronouns:d.pronouns||'',bio:(d.bio||'').slice(0,150),banner:hex6(d.banner)||hex6((SD.info||{}).bannerColor)||'',avatar:d.avatar||null};
    const r=await Auth.register({username,display:d.display||'',password:pw,dob:d.dob});
    if(!r.ok){SD.pending=null;SD.link=null;await call('forget').catch(()=>{});
      if(r.errors&&(r.errors.username||r.errors.display||r.errors.dob)){busy(false);SD.step='create1';render();return showErr(r.errors)}return showErr(r.errors)}
    rec.pending=false;rec.id=String(r.id);SD.link=rec;call('save',rec).catch(()=>{});
    /* onAuthStateChanged (online.js) loads the account; startApp then applies the profile (afterStart) */},
  /* the password is handed over before signing in: afterStart links the account once it has opened */
  async link(){const d=SD.draft,pw=v('auPass');SD._lp=pw;const r=await Auth.login(d.lname,pw);if(!r.ok){SD._lp=null;return showErr(r.errors)}},
  async relink(){const pw=v('auPass');if(!pw)return showErr({password:'This field is required'});SD._lp=pw;
    try{await R.within(R.FB.signInWithEmailAndPassword(R.auth,SD.link.email,pw),25000,'auth-timeout')}
    catch(err){SD._lp=null;return showErr({form:/invalid|wrong|not-found/.test(code(err))?'That password is wrong.':errText(err)})}
    SD.relink=false;Auth.watchdog&&Auth.watchdog()},
  async resume(){SD.err=null;try{await R.within(R.FB.signInWithEmailAndPassword(R.auth,SD.link.email,SD.link.secret),25000,'auth-timeout');Auth.watchdog&&Auth.watchdog()}
    catch(err){if(/invalid|wrong|not-found/.test(code(err))){SD.relink=true;busy(false);go('relink');return}SD.err=err;busy(false);render()}}
};

/* ---------- after the app opens ---------- */
function hookStart(){if(hookStart.done||!ICH.startApp)return;hookStart.done=1;const _start=ICH.startApp;
  ICH.startApp=function(){const r=_start.apply(this,arguments);try{afterStart()}catch(e){console.warn('[sodium] afterStart',e)}return r}}
function afterStart(){const id=S().meId(),me=S().me();if(!id||!me)return;
  if(SD.on&&SD._lp){const u=R.auth&&R.auth.currentUser;if(u&&u.email){SD.link={email:String(u.email).toLowerCase(),secret:SD._lp,username:me.username,id:String(id),pwSet:true,at:Date.now()};SD.relinked=true;
    call('save',SD.link).catch(e=>ICH.toast&&ICH.toast(OS+' couldn’t save the link: '+e.message,'err'))}SD._lp=null}
  /* every account linked in Sodium wears the badge: made there, linked there, or just signing in there */
  if(HAL&&!SD.pending&&!(me.badges||[]).includes('halcyon'))setTimeout(()=>SD.markBadge(id),1500);
  if(SD.on&&SD.link){/* fill in what Sodium keeps about the link (username / id) */const l=SD.link;if(l.username!==me.username||l.id!==String(id)){SD.link=Object.assign({},l,{username:me.username,id:String(id)});call('save',SD.link).catch(()=>{})}}
  if(SD.on&&SD.pending){const p=SD.pending;SD.pending=null;SD.pwSet=false;
    const patch={};if(p.display)patch.display=p.display;if(p.pronouns)patch.pronouns=p.pronouns;if(p.bio)patch.bio=p.bio;if(p.banner)patch.banner=Object.assign({},me.banner||{},{color:p.banner});if(p.avatar)patch.avatarImg=p.avatar;
    setTimeout(()=>{try{if(Object.keys(patch).length)S().updateMe(patch)}catch(e){console.warn(e)}},400);
    R.update({['ich2/private/'+id+'/halcyon']:{pw:false,at:{'.sv':'timestamp'}}}).catch(()=>{});
    if(HAL)setTimeout(()=>SD.markBadge(id),1500);
    setTimeout(welcome,900);return}
  if(SD.relinked){SD.relinked=false;ICH.toast&&ICH.toast('Linked to '+OS+'. Chat Hub will sign you in by itself from now on.','ok')}
  SD.loadPw()}
function welcome(){if(!ICH.modal)return;const me=S().me()||{};
  ICH.modal.open({cls:'sm sd-hello',raw:true,html:'<div class="fp-body"><div class="sd-pair big">'+NA+'<span class="sd-plus" aria-hidden="true"><i></i><i></i><i></i></span>'+LOGO(HAL?56:44)+'</div><h2>Welcome, '+esc(me.display||me.username||'')+'!</h2>'+
    '<p>Your Chat Hub account <b>@'+esc(me.username||'')+'</b> is ready, and it’s linked to '+OS+': opening Chat Hub here signs you in by itself.</p>'+
    '<p class="fp-small">'+(HAL?'Add a password so you can’t lose it: right now only this browser can open it.':'Want to use the regular Chat Hub too? Add a password in <b>Settings → Account</b>.')+'</p></div>'+
    '<div class="modal-foot"><button class="btn ghost" data-sdpw>Add a password</button><button class="btn primary" data-close autofocus>Let’s go</button></div>',
    mount:(el,close)=>{el.querySelector('[data-sdpw]').onclick=()=>{close();ICH.go('settings/account');setTimeout(()=>A.sodiumAddPw(),350)}}})}

/* ---------- Settings > Account ---------- */
hookSettings();
function hookSettings(){const SP=ICH.settingsSections;if(!SP||!SP.account||SP.account.__sd)return;const _acc=SP.account;
  SP.account=function(){let h=_acc.apply(this,arguments);const me=S().me()||{};const r=(l,val,b)=>'<div class="acc-row"><b>'+l+'</b><span class="v">'+val+'</span>'+(b||'')+'</div>';
    if(SD.pwSet===false){
      h=h.replace(/<div class="acc-row"><b>Password<\/b>[\s\S]*?data-act="changePw">[^<]*<\/button><\/div>/,r('Password','<span class="muted">Not set. You sign in through '+OS+'.</span>',SD.on?'<button class="btn primary sm" data-act="sodiumAddPw">Add Password</button>':''));
      h=h.replace(/(<div class="acc-row"><b>Recovery Email<\/b>[\s\S]*?)<button class="btn [^"]*" data-act="recoveryEmail">[^<]*<\/button>/,'$1<span class="muted sm sd-req">Add a password first</span>')}
    const rows=[];
    if(SD.on)rows.push(SD.link?r(OS+' Link','Signs you in by itself on '+(SD.info&&SD.info.signedIn?'the '+OS+' account <b>@'+esc(SD.info.username)+'</b>':'this browser'),'<button class="btn secondary sm" data-act="sodiumUnlink">Unlink</button>'):r(OS+' Link','<span class="muted">Not linked</span>'));
    if(SD.pwSet===false&&!SD.on)rows.push(r('Add a Password','<span class="muted">Open Chat Hub in '+OS+' to add a password for this account.</span>'));
    if((me.badges||[]).includes('halcyon'))rows.push(r(OS+' Badge','<span class="sd-badge-row">'+ICH.Catalog.BADGES.halcyon.svg+'</span> Chat Hub on '+OS+(me.halcyonAt?' since '+esc(new Date(me.halcyonAt).toLocaleDateString()):'')+'.'));
    if(HAL){const l=SD.link,g=ICH.Halcyon.glass();
      const sec='<h3>Halcyon</h3><div class="hal-card"><div class="hal-top">'+ICH.Halcyon.logo()+'<div><b>'+(l?'Linked to Halcyon':'You’re on Halcyon')+'</b><small>'+(l?'Opening Chat Hub here signs you in as @'+esc(me.username||'')+' by itself.':SD.on?'Link this account and Halcyon signs you in by itself.':'Update Halcyon to link your account.')+'</small></div>'+
        (l?'<button class="btn secondary sm" data-act="sodiumUnlink">Unlink</button>':SD.on?'<button class="btn primary sm" data-act="halcyonLink">Link account</button>':'')+'</div>'+
        (l&&SD.pwSet===false?'<div class="hal-warn"><span>This account has no password. If this browser’s data is cleared, nobody can open it again.</span><button class="btn primary sm" data-act="sodiumAddPw">Add password</button></div>':'')+
        '<div class="hal-row"><div><b>Glass look</b><small>Your wallpaper shows through Chat Hub.</small></div><button class="sc-sw'+(g?' on':'')+'" role="switch" aria-checked="'+g+'" aria-label="Glass look" data-act="halcyonGlass"><i></i></button></div>'+
        ((me.badges||[]).includes('halcyon')?'<div class="hal-row"><div><b>Halcyon badge</b><small>On your profile'+(me.halcyonAt?' since '+esc(new Date(me.halcyonAt).toLocaleDateString()):'')+'.</small></div><span class="sd-badge-row">'+ICH.Catalog.BADGES.halcyon.svg+'</span></div>':'')+'</div>';
      const k=h.indexOf('<h3>Account Status</h3>');return k>0?h.slice(0,k)+sec+h.slice(k):h+sec}
    if(rows.length){const sec='<h3>'+OS+'</h3><div class="acc-sec sd-sec">'+rows.join('')+'</div>';const k=h.indexOf('<h3>Account Status</h3>');h=k>0?h.slice(0,k)+sec+h.slice(k):h+sec}
    return h};SP.account.__sd=1}

A.sodiumAddPw=function(){if(!SD.on||!SD.link)return ICH.toast('Open Chat Hub in '+OS+' to add a password.','err');
  ICH.modal.open({title:'Add a password',cls:'sm',html:'<p class="muted">With a password you can log in on the regular Chat Hub as <b>@'+esc((S().me()||{}).username||'')+'</b>. '+OS+' keeps signing you in by itself.</p>'+
    '<label class="lbl">New password</label><input class="input" type="password" id="sdPw1" autocomplete="new-password" maxlength="128"><label class="lbl">Confirm password</label><input class="input" type="password" id="sdPw2" autocomplete="new-password" maxlength="128"><p class="err-t" id="sdPwErr"></p>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-sdok>Save Password</button>',
    mount:(el,close)=>{const b=el.querySelector('[data-sdok]'),er=el.querySelector('#sdPwErr');setTimeout(()=>{const i=el.querySelector('#sdPw1');i&&i.focus()},50);
      const goSave=async()=>{const p1=el.querySelector('#sdPw1').value,p2=el.querySelector('#sdPw2').value,bad=Auth.validatePassword(p1);er.textContent='';
        if(bad)return er.textContent=bad;if(p1!==p2)return er.textContent='The passwords don’t match.';b.disabled=true;
        try{const FB=R.FB,u=R.auth.currentUser;await FB.reauthenticateWithCredential(u,FB.EmailAuthProvider.credential(u.email,SD.link.secret));await FB.updatePassword(u,p1);
          await R.update({['ich2/private/'+S().meId()+'/halcyon']:{pw:true,at:{'.sv':'timestamp'}}}).catch(()=>{});SD.pwSet=true;close();
          ICH.toast('Password added. You can now log in on the regular Chat Hub as @'+((S().me()||{}).username||'')+'.','ok');if(ICH.route&&ICH.route.page==='settings')ICH.render()}
        catch(x){b.disabled=false;er.textContent=/requires-recent-login/.test(code(x))?'Close Chat Hub and open it again, then try once more.':/wrong-password|invalid-credential/.test(code(x))?''+OS+'’s saved sign-in no longer works. Close Chat Hub and open it again.':'Couldn’t save the password ('+code(x).replace(/^auth\//,'')+').'}};
      b.onclick=goSave;el.querySelectorAll('input').forEach(i=>i.onkeydown=e=>{if(e.key==='Enter')goSave()})}})};
A.halcyonGlass=function(){ICH.Halcyon.setGlass(!ICH.Halcyon.glass());if(ICH.route&&ICH.route.page==='settings')ICH.render()};
A.halcyonLink=function(){if(!SD.on)return;const u=R.auth&&R.auth.currentUser,me=S().me()||{};if(!u||!u.email)return ICH.toast('Log in first.','err');
  ICH.modal.open({cls:'sm sd-hello',raw:true,html:'<div class="fp-body"><div class="sd-pair big">'+NA+'<span class="sd-plus" aria-hidden="true"><i></i><i></i><i></i></span>'+LOGO(56)+'</div><h2>Link @'+esc(me.username||'')+'</h2><p>Enter your Chat Hub password once. Halcyon keeps it encrypted on this device and signs you in from now on.</p>'+
    '<input class="input" type="password" id="halPw" aria-label="Chat Hub password" placeholder="Chat Hub password" autocomplete="current-password" maxlength="128"><p class="err-t" id="halErr" role="alert"></p></div><div class="modal-foot"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-halok>Link account</button></div>',
    mount:(el,close)=>{const i=el.querySelector('#halPw'),b=el.querySelector('[data-halok]'),er=el.querySelector('#halErr');setTimeout(()=>i.focus(),60);
      const go2=async()=>{if(!i.value){er.textContent='Enter your password.';return i.focus()}b.disabled=true;er.textContent='';
        try{const FB=R.FB;await FB.reauthenticateWithCredential(u,FB.EmailAuthProvider.credential(u.email,i.value));
          const l={email:String(u.email).toLowerCase(),secret:i.value,username:me.username,id:String(S().meId()),pwSet:true,at:Date.now()};await call('save',l);SD.link=l;close();
          ICH.toast('Linked to Halcyon. You’ll be signed in by itself from now on.','ok');if(ICH.route&&ICH.route.page==='settings')ICH.render()}
        catch(x){b.disabled=false;er.textContent=/wrong|invalid|not-found/.test(code(x))?'That password is wrong.':/too-many/.test(code(x))?'Too many attempts. Wait a minute and try again.':'Couldn’t link the account ('+code(x).replace(/^auth\//,'')+').';i.select()}};
      b.onclick=go2;i.onkeydown=e=>{if(e.key==='Enter')go2()}}})};
A.sodiumUnlink=async function(){const l=SD.link;if(!l)return;
  if(SD.pwSet===false)return ICH.modal.confirm({title:'Add a password first',text:'This account has no password, so after unlinking nobody could sign in to it. Add a password, then you can unlink.',ok:'Add Password'}).then(ok=>{if(ok)A.sodiumAddPw()});
  const ok=await ICH.modal.confirm({title:'Unlink from '+OS+'?',text:OS+' will stop signing you in to @'+((S().me()||{}).username||'')+' and you’ll be logged out here. Log in again with your password any time to link it back.',ok:'Unlink',danger:true});if(!ok)return;
  await call('forget').catch(()=>{});SD.link=null;SD.relink=false;ICH.toast('Unlinked from '+OS+'.','ok');Auth.logout()};
})();
