/* js/features/auth.js - Log In / Register (USERNAME + password, no email). Local to this browser (IndexedDB).
 * Passwords are never stored: only a per-user random salt + PBKDF2-SHA256 (120k iterations) hash, in the
 * `credentials` store, which is excluded from exports/backups. (Phase 2 replaces this with real server auth.)
 * v1.2: Discord-style two-column login card (QR panel = honest "coming soon"), Register with Date of Birth,
 * animated card morph between modes, loading spinner while hashing, shake on bad credentials,
 * "Forgot your password?" ALWAYS reports that reset is unavailable. Background art is original SVG. */
(function(){
'use strict';
const ICH=window.ICH,{$,esc}=ICH,S=()=>ICH.Store,D=()=>ICH.IDB;
const ITER=120000,MIN_AGE=13;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const rnd=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
async function derive(pw,salt,iter){
  if(window.crypto&&crypto.subtle){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
    return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:iter,hash:'SHA-256'},k,256))}
  /* insecure-context fallback (http on a LAN): weak, local preview only */
  let h=pw+salt;for(let i=0;i<2000;i++)h=ICH.hash(h+salt).toString(16)+h.length;return 'weak:'+h;
}
function ageOn(y,m,d,at){const t=new Date(at||Date.now());let a=t.getFullYear()-y;if(t.getMonth()+1<m||(t.getMonth()+1===m&&t.getDate()<d))a--;return a}
const Auth=ICH.Auth={
  MIN_AGE,
  async setPassword(userId,pw,extra){const salt=rnd(),prev=D().get('credentials',userId)||{};await D().put('credentials',Object.assign({},prev,extra||{},{id:userId,salt,iter:ITER,hash:await derive(pw,salt,ITER),at:Date.now()}))},
  async verify(userId,pw){const c=D().get('credentials',userId);if(!c)return false;return (await derive(pw,c.salt,c.iter))===c.hash},
  validateUsername(u){u=String(u||'').trim();if(!u)return 'This field is required';if(u.length<2||u.length>32)return 'Must be between 2 and 32 in length';if(!/^[a-z0-9_.]+$/.test(u))return 'Only lowercase letters, numbers, underscores and periods';if(/\.\./.test(u))return 'Cannot have two periods in a row';return null},
  validatePassword(p){if(!p)return 'This field is required';if(p.length<8)return 'Must be at least 8 characters';if(p.length>128)return 'Must be 128 or fewer in length';return null},
  /* dob = {y,m,d} numbers. Returns an error string or null. */
  validateDob(dob){if(!dob||!dob.y||!dob.m||!dob.d)return 'This field is required';
    const dt=new Date(dob.y,dob.m-1,dob.d);if(dt.getMonth()!==dob.m-1||dt.getDate()!==dob.d)return 'Please enter a valid date of birth';
    if(dt.getTime()>Date.now())return 'Please enter a valid date of birth';
    if(ageOn(dob.y,dob.m,dob.d)<MIN_AGE)return 'You need to be '+MIN_AGE+' or older to use Itsuki’s Chat Hub';return null},
  async register({username,display,password,dob}){
    username=String(username||'').trim().toLowerCase();const e={};
    if(display&&display.length>32)e.display='Must be 32 or fewer in length';
    const eu=Auth.validateUsername(username);if(eu)e.username=eu;else if(S().userByName(username))e.username='Username is unavailable. Try adding numbers, letters, underscores _, or periods.';
    const ep=Auth.validatePassword(password);if(ep)e.password=ep;
    const ed=Auth.validateDob(dob);if(ed)e.dob=ed;
    if(Object.keys(e).length)return {ok:false,errors:e};
    const id=ICH.uid('u'),h=ICH.hash(username)%360;
    await D().put('users',{id,username,display:(display||'').trim()||username,pronouns:'',bio:'',avatar:{c1:'hsl('+h+',65%,42%)',c2:'hsl('+((h+55)%360)+',70%,52%)',glyph:null},banner:{color:'hsl('+h+',60%,45%)'},deco:'none',frame:'none',effect:'none',nameplate:'none',nameStyle:'default',status:'online',customStatus:'',activity:null,badges:[],connections:[],widgets:[],memberSince:Date.now()});
    /* the birth date is private: it lives next to the hash in `credentials`, which is never exported */
    await Auth.setPassword(id,password,{dob:dob.y+'-'+String(dob.m).padStart(2,'0')+'-'+String(dob.d).padStart(2,'0')});
    await D().put('accounts',{id});await D().put('wallet',{id,orbs:500,history:[{at:Date.now(),n:500,why:'Welcome gift'}]});
    D().all('servers').filter(s=>s.community&&s.id==='s_ich').forEach(s=>D().put('members',{id:s.id+':'+id,serverId:s.id,userId:id,roles:[],nick:'',joinedAt:Date.now()}));
    D().put('notifications',{id:ICH.uid('n'),userId:id,kind:'system',text:'Welcome to Itsuki’s Chat Hub! You’ve been added to the community server.',at:Date.now(),read:false});
    return {ok:true,id};
  },
  async login(username,password){
    username=String(username||'').trim().toLowerCase();const e={};if(!username)e.username='This field is required';if(!password)e.password='This field is required';
    if(Object.keys(e).length)return {ok:false,errors:e};
    const u=S().userByName(username);const bad={ok:false,errors:{form:'Login or password is invalid.'}};
    if(!u||u.deleted||u.username.toLowerCase()!==username){await derive(password,'x'+username,ITER);return bad}
    return (await Auth.verify(u.id,password))?{ok:true,id:u.id}:bad;
  },
  async enter(id){await D().put('accounts',{id});await D().meta.set('me',id);await D().meta.set('session',id);await D().flush();ICH.startApp()},
  async logout(){ICH.ready=false;await D().meta.set('session',null);await D().flush();ICH.voice&&(ICH.voice.channel=null);ICH.setHash('');Auth.show('login')},
  async afterSeed(){await Auth.setPassword('u_me','demo1234');await Auth.setPassword('u_alt','demo1234');await D().meta.set('session','u_me')},
  mode:null,
  show(mode,pre){
    document.body.classList.remove('ready');document.body.dataset.page='auth';
    $('#app').innerHTML='<div class="auth" id="authRoot">'+ART()+
      '<a class="auth-brand" aria-label="Itsuki’s Chat Hub">'+LOGO(36)+'<b>Itsuki’s Chat Hub</b></a>'+
      '<main class="auth-card mode-'+mode+'" id="authCard"><div class="ac-stage" id="acStage">'+cardHtml(mode,pre)+'</div></main>'+
      (ICH.Legal?ICH.Legal.small('in-auth'):'')+
      '<p class="demo-hint"'+(mode==='login'&&ICH.MODE!=='online'?'':' hidden')+'>Preview account: <code>aniitsuki</code> / <code>demo1234</code></p></div>';
    document.body.classList.add('auth-ready');Auth.mode=mode;wire(mode);focusFirst();
  },
  /* animated switch between Log In and Register (height/width morph + content slide; no layout jump) */
  morph(mode,pre){
    const card=$('#authCard'),stage=$('#acStage');if(!card||!stage||Auth.mode==='claim'){return Auth.show(mode,pre)}
    if(mode===Auth.mode)return;
    const reduce=document.documentElement.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dir=mode==='register'?1:-1,from=card.getBoundingClientRect();
    const next=document.createElement('div');next.className='ac-stage';next.id='acStage';next.innerHTML=cardHtml(mode,pre);
    card.className='auth-card mode-'+mode;stage.replaceWith(next);Auth.mode=mode;wire(mode);
    const hint=$('.demo-hint');if(hint)hint.hidden=mode!=='login'||ICH.MODE==='online';
    if(reduce){focusFirst();return}
    const to=card.getBoundingClientRect();
    card.style.width=from.width+'px';card.style.height=from.height+'px';card.classList.add('morphing');
    next.style.setProperty('--dir',dir);next.classList.add('enter');
    void card.offsetWidth;
    card.style.width=to.width+'px';card.style.height=to.height+'px';next.classList.remove('enter');
    let done=false;const end=()=>{if(done)return;done=true;card.style.width='';card.style.height='';card.classList.remove('morphing')};
    card.addEventListener('transitionend',function te(e){if(e.target===card&&e.propertyName==='height'){card.removeEventListener('transitionend',te);end()}});
    setTimeout(end,520);setTimeout(focusFirst,60);
  }
};
function focusFirst(){const f=$('#authForm');const first=f&&f.querySelector('input,select');first&&first.focus({preventScroll:true})}
function LOGO(s){return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#fff"/><path d="M8 9h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3v-3H8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" fill="#5865f2"/><circle cx="12" cy="15" r="1.6" fill="#fff"/><circle cx="16" cy="15" r="1.6" fill="#fff"/><circle cx="20" cy="15" r="1.6" fill="#fff"/></svg>'}
const field=(id,label,type,val,ac,req,extra)=>'<div class="af"><label for="'+id+'" id="l_'+id+'">'+label+(req?' <i class="req">*</i>':'')+'</label><input id="'+id+'" name="'+id+'" type="'+type+'" value="'+esc(val||'')+'" autocomplete="'+ac+'" spellcheck="false" autocapitalize="off" maxlength="128"'+(extra||'')+'></div>';
function dobField(){
  const y=new Date().getFullYear(),opt=(v,t)=>'<option value="'+v+'">'+t+'</option>';
  return '<div class="af"><label id="l_auDob" for="auDobM">DATE OF BIRTH <i class="req">*</i></label><div class="dob">'+
    '<div class="sel"><select id="auDobM" required aria-label="Month"><option value="" disabled selected hidden>Month</option>'+ICH.MONTHS.map((m,i)=>opt(i+1,m)).join('')+'</select>'+CHEV+'</div>'+
    '<div class="sel"><select id="auDobD" required aria-label="Day"><option value="" disabled selected hidden>Day</option>'+Array.from({length:31},(_,i)=>opt(i+1,i+1)).join('')+'</select>'+CHEV+'</div>'+
    '<div class="sel"><select id="auDobY" required aria-label="Year"><option value="" disabled selected hidden>Year</option>'+Array.from({length:120},(_,i)=>opt(y-3-i,y-3-i)).join('')+'</select>'+CHEV+'</div>'+
    '</div></div>';
}
const CHEV='<svg class="chev" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.3 9.3a1 1 0 0 1 1.4 0L12 14.6l5.3-5.3a1 1 0 1 1 1.4 1.4l-6 6a1 1 0 0 1-1.4 0l-6-6a1 1 0 0 1 0-1.4z"/></svg>';
function cardHtml(mode,pre){
  pre=pre||{};
  if(mode==='claim'){const us=D().all('accounts').map(a=>S().user(a.id)).filter(Boolean);
    return '<form id="authForm" class="ac-form" novalidate><h1>Set a password</h1><p class="sub">This browser has imported data with no local password yet. Pick your account and choose one.</p><div class="af"><label for="auAcc">ACCOUNT <i class="req">*</i></label><div class="sel"><select id="auAcc">'+us.map(u=>'<option value="'+esc(u.id)+'">'+esc(u.username)+'</option>').join('')+'</select>'+CHEV+'</div></div>'+field('auPass','PASSWORD','password','','new-password',1)+'<div id="auForm" class="auerr" role="alert"></div>'+BTN('Continue')+'</form>'}
  if(mode==='register')return '<form id="authForm" class="ac-form" novalidate><h1>Create an account</h1>'+
    field('auDisp','DISPLAY NAME','text',pre.display,'nickname',0)+'<p class="hint-under">This is how others see you. You can use special characters and emoji.</p>'+
    field('auUser','USERNAME','text',pre.username,'username',1)+'<p class="hint-under">Please only use numbers, letters, underscores _ , or periods.</p>'+
    field('auPass','PASSWORD','password','','new-password',1)+dobField()+
    '<div id="auForm" class="auerr" role="alert"></div>'+BTN('Continue')+'<p class="sub" style="font-size:12px;opacity:.7;margin:10px 0 0">To stop spam and ban evasion, and for legal requests, the network address (IP) you sign up from is kept privately. Only the site owner can see it.</p>'+
    '<p class="legal">By clicking Continue, you agree to the community guidelines and understand that during the preview your account is stored only in this browser.</p>'+
    '<p class="au-switch"><a href="#" data-act="authMode" data-m="login">Already have an account?</a></p></form>';
  return '<form id="authForm" class="ac-form" novalidate><h1>Welcome back!</h1><p class="sub">We’re so excited to see you again!</p>'+
    field('auUser','USERNAME','text',pre.username,'username',1)+field('auPass','PASSWORD','password','','current-password',1)+
    '<a href="#" class="forgot" data-act="forgotPw">Forgot your password?</a><div id="auForm" class="auerr" role="alert"></div>'+BTN('Log In')+
    '<p class="au-switch">Need an account? <a href="#" data-act="authMode" data-m="register">Register</a></p></form>'+
    '<div class="ac-qr" aria-label="Log in with QR code, coming soon"><div class="qr-box"><div class="qr-ghost" aria-hidden="true">'+
    '<svg width="64" height="64" viewBox="0 0 64 64"><rect x="18" y="6" width="28" height="52" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><rect x="27" y="50" width="10" height="3" rx="1.5" fill="currentColor"/><circle cx="44" cy="44" r="13" fill="var(--qr-bg)" stroke="currentColor" stroke-width="3"/><path d="M44 37v8l5 3" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round"/></svg>'+
    '</div><span class="qr-chip">COMING SOON</span></div><h2>Log in with QR Code</h2><p>QR log-in will work once the Itsuki’s Chat Hub mobile app exists. For now, use your username and password.</p></div>';
}
const BTN=t=>'<button class="btn primary w100 big au-submit" type="submit"><span class="lbl-t">'+t+'</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></button>';
function setErr(id,msg){const l=$('#l_'+id);if(!l)return;if(msg){l.classList.add('bad');l.dataset.err=msg;const inp=$('#'+id)||(id==='auDob'&&$('#auDobM'));inp&&inp.setAttribute('aria-invalid','true')}else{l.classList.remove('bad');delete l.dataset.err}}
function wire(mode){
  const f=$('#authForm');if(!f)return;
  f.addEventListener('input',e=>{const id=e.target.id.startsWith('auDob')?'auDob':e.target.id;setErr(id,null);if(mode==='login'&&e.target.id!=='auUser')setErr('auUser',null);if(mode==='login'&&e.target.id==='auUser')setErr('auPass',null)});
  f.onsubmit=async ev=>{ev.preventDefault();const btn=f.querySelector('button[type=submit]');if(btn.classList.contains('loading'))return;
    btn.classList.add('loading');btn.disabled=true;btn.setAttribute('aria-busy','true');
    const v=id=>{const x=$('#'+id);return x?x.value:''};
    let r;
    try{
      if(mode==='claim'){const e=Auth.validatePassword(v('auPass'));r=e?{ok:false,errors:{password:e}}:(await Auth.setPassword(v('auAcc'),v('auPass')),{ok:true,id:v('auAcc')})}
      else if(mode==='register'){const dob={y:+v('auDobY')||0,m:+v('auDobM')||0,d:+v('auDobD')||0};r=await Auth.register({username:v('auUser'),display:v('auDisp'),password:v('auPass'),dob})}
      else r=await Auth.login(v('auUser'),v('auPass'));
    }catch(err){console.error(err);r={ok:false,errors:{form:'Something went wrong. Please try again.'}}}
    if(!r.ok){btn.classList.remove('loading');btn.disabled=false;btn.removeAttribute('aria-busy');
      ['auDisp','auUser','auPass','auDob'].forEach(id=>setErr(id,null));$('#auForm').textContent='';
      const er=r.errors||{},map={display:'auDisp',username:'auUser',password:'auPass',dob:'auDob'};
      Object.entries(er).forEach(([k,m])=>{if(k==='form'){setErr('auUser',m);setErr('auPass',m)}else setErr(map[k],m)});
      if(er.form){const c=$('#authCard');c.classList.remove('shake');void c.offsetWidth;c.classList.add('shake');c.addEventListener('animationend',()=>c.classList.remove('shake'),{once:true})}
      const firstBad=f.querySelector('label.bad');if(firstBad){const t=$('#'+firstBad.getAttribute('for'));t&&t.focus()}
      return}
    Auth.enter(r.id)};
}
ICH.actions.authMode=el=>Auth.morph(el.dataset.m,{username:($('#auUser')||{}).value});
/* ALWAYS unavailable, regardless of what was typed (by design for the preview) */
ICH.actions.forgotPw=()=>ICH.modal.open({cls:'sm fp-modal',raw:true,html:
  '<div class="fp-body"><div class="fp-ic" aria-hidden="true"><svg width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="28" fill="rgba(240,178,50,.16)"/><rect x="17" y="25" width="22" height="17" rx="4" fill="#f0b232"/><path d="M21 25v-4a7 7 0 0 1 14 0v4" fill="none" stroke="#f0b232" stroke-width="3.5"/><rect x="26.5" y="30" width="3" height="7" rx="1.5" fill="#2b2d31"/></svg></div>'+
  '<h2 id="fpTitle">Password reset unavailable</h2><p>Password reset is unavailable at the moment. Please try again later.</p>'+
  '<p class="fp-small">Can’t get in? You can still create a new account, or use the preview account shown on the login screen.</p></div>'+
  '<div class="modal-foot"><button class="btn primary" data-close autofocus>Okay</button></div>'});
ICH.actions.logout=async()=>{if(await ICH.modal.confirm({title:'Log Out',text:'Are you sure you want to log out? Your data stays saved in this browser.',ok:'Log Out',danger:true})){ICH.modal.closeAll();ICH.popout.close();Auth.logout()}};

/* ---------- original background illustration (no Discord artwork) ---------- */
function ART(){
  const cloud=(x,y,s,o,cls)=>'<svg class="aa cloud '+(cls||'')+'" style="left:'+x+';top:'+y+';width:'+s+'px;opacity:'+o+'" viewBox="0 0 220 90" aria-hidden="true"><path d="M30 80c-17 0-28-11-28-24s11-24 26-24c4-17 18-28 36-28 15 0 28 8 34 21 5-3 11-5 18-5 18 0 32 13 33 30 4-2 9-3 14-3 16 0 29 11 29 25s-12 8-28 8z" fill="#7d8cff"/></svg>';
  const spark=(x,y,s,c,d)=>'<svg class="aa spark" style="left:'+x+';top:'+y+';width:'+s+'px;animation-delay:'+d+'s" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z" fill="'+c+'"/></svg>';
  return '<div class="auth-art" aria-hidden="true">'+
    cloud('6%','62%',300,.55,'drift-a')+cloud('58%','8%',260,.45,'drift-b')+cloud('30%','74%',420,.5,'drift-b')+cloud('70%','70%',320,.42,'drift-a')+cloud('20%','14%',200,.35,'drift-a')+
    /* paper plane + dotted trail (top-left) */
    '<svg class="aa bob-a hide-sm" style="left:16%;top:13%;width:170px" viewBox="0 0 170 80"><path d="M6 70c30-10 55-34 92-38" fill="none" stroke="#c8ceff" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/><path d="M98 30l66-26-30 62-12-22z" fill="#fff"/><path d="M122 44l42-40-54 32z" fill="#dfe3ff"/><path d="M122 44l2 18 8-18z" fill="#b9c1ff"/></svg>'+
    /* game controller (top-right) */
    '<svg class="aa bob-b hide-sm" style="right:13%;top:12%;width:150px" viewBox="0 0 150 100"><g transform="rotate(-12 75 50)"><path d="M30 28h90c16 0 26 14 28 34 2 18-6 30-18 30-10 0-16-10-24-18H44c-8 8-14 18-24 18-12 0-20-12-18-30 2-20 12-34 28-34z" fill="#23a55a"/><path d="M30 28h90c10 0 18 5 22 14H8c4-9 12-14 22-14z" fill="#3bc779"/><rect x="28" y="46" width="22" height="7" rx="3" fill="#0d3b22"/><rect x="35.5" y="38.5" width="7" height="22" rx="3" fill="#0d3b22"/><circle cx="106" cy="44" r="5" fill="#ffd34d"/><circle cx="118" cy="54" r="5" fill="#ff6b8b"/><circle cx="94" cy="54" r="5" fill="#7cc7ff"/><circle cx="106" cy="64" r="5" fill="#fff"/></g></svg>'+
    /* ringed planet (right middle) */
    '<svg class="aa bob-c hide-md" style="right:5%;top:40%;width:130px" viewBox="0 0 130 130"><circle cx="65" cy="65" r="38" fill="#ff8fb4"/><path d="M40 52c10 6 40 6 52-4M34 74c16 8 46 8 62-2" stroke="#ff6f9f" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="65" cy="68" rx="62" ry="14" fill="none" stroke="#ffe28a" stroke-width="6" transform="rotate(-14 65 68)"/><path d="M27 60a38 38 0 0 1 76 0" fill="#ff8fb4" transform="rotate(-14 65 68)"/><circle cx="52" cy="48" r="5" fill="#ffc3d6"/></svg>'+
    /* rocket (left middle) */
    '<svg class="aa bob-b hide-md" style="left:6%;top:30%;width:96px" viewBox="0 0 96 150"><g transform="rotate(18 48 75)"><path d="M48 4c22 18 28 48 22 86H26C20 52 26 22 48 4z" fill="#fff"/><path d="M48 4c22 18 28 48 22 86h-8C66 56 62 28 48 4z" fill="#dfe3ff"/><circle cx="48" cy="48" r="11" fill="#5865f2" stroke="#2f3ab2" stroke-width="4"/><path d="M26 74L8 98l20-4zM70 74l18 24-20-4z" fill="#f23f43"/><path d="M34 90h28l-6 12H40z" fill="#b9c1ff"/><path class="flame" d="M38 104c2 18 8 30 10 38 2-8 8-20 10-38z" fill="#ffb02e"/><path class="flame" d="M43 104c1 10 4 18 5 24 1-6 4-14 5-24z" fill="#fff3b0"/></g></svg>'+
    /* headphone blob lounging in a hammock-cloud (bottom-left) */
    '<svg class="aa bob-a hide-sm" style="left:7%;bottom:3%;width:250px" viewBox="0 0 250 190"><ellipse cx="125" cy="168" rx="112" ry="20" fill="#4651d6" opacity=".5"/><path d="M30 120c0-46 40-80 92-80s94 34 94 80c0 30-28 46-94 46S30 150 30 120z" fill="#2fd38a"/><path d="M30 120c0 30 28 46 92 46s94-16 94-46c-24 22-56 28-94 28s-70-6-92-28z" fill="#22b574"/><ellipse cx="96" cy="104" rx="11" ry="13" fill="#0f2e22"/><ellipse cx="150" cy="104" rx="11" ry="13" fill="#0f2e22"/><circle cx="99" cy="100" r="4" fill="#fff"/><circle cx="153" cy="100" r="4" fill="#fff"/><path d="M108 128c8 8 22 8 30 0" stroke="#0f2e22" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M58 92c4-48 128-48 132 0" stroke="#f5f6ff" stroke-width="10" fill="none" stroke-linecap="round"/><rect x="40" y="82" width="26" height="40" rx="12" fill="#ff6b8b"/><rect x="182" y="82" width="26" height="40" rx="12" fill="#ff6b8b"/><circle cx="76" cy="122" r="7" fill="#7ff0b8" opacity=".7"/><circle cx="172" cy="122" r="7" fill="#7ff0b8" opacity=".7"/><g class="notes"><path d="M222 40v-26l18-4v24" stroke="#fff" stroke-width="4" fill="none"/><circle cx="218" cy="42" r="6" fill="#fff"/><circle cx="236" cy="36" r="6" fill="#fff"/></g></svg>'+
    /* speech bubble (above blob) */
    '<svg class="aa bob-c hide-sm" style="left:19%;bottom:31%;width:96px" viewBox="0 0 96 70"><path d="M12 4h72a10 10 0 0 1 10 10v28a10 10 0 0 1-10 10H40L22 66v-14H12A10 10 0 0 1 2 42V14A10 10 0 0 1 12 4z" fill="#fff"/><circle class="typing" cx="30" cy="28" r="6" fill="#5865f2"/><circle class="typing t2" cx="48" cy="28" r="6" fill="#5865f2"/><circle class="typing t3" cx="66" cy="28" r="6" fill="#5865f2"/></svg>'+
    /* waving fox-cat with a mug (bottom-right) */
    '<svg class="aa bob-b hide-sm" style="right:6%;bottom:4%;width:210px" viewBox="0 0 210 220"><circle cx="105" cy="118" r="96" fill="#3d48c9" opacity=".55"/><circle cx="105" cy="118" r="80" fill="none" stroke="#2fd38a" stroke-width="8"/><path d="M60 214c0-50 20-78 45-78s45 28 45 78z" fill="#ffb347"/><path d="M60 80l10-42 26 28zM150 80l-10-42-26 28z" fill="#ff9a2e"/><path d="M66 70l7-22 14 15zM144 70l-7-22-14 15z" fill="#ffd9b3"/><ellipse cx="105" cy="100" rx="48" ry="42" fill="#ffb347"/><path d="M70 110c10 26 60 26 70 0-10 12-60 12-70 0z" fill="#fff1e0"/><circle cx="88" cy="96" r="6" fill="#2a1a0e"/><circle cx="122" cy="96" r="6" fill="#2a1a0e"/><path d="M98 112l7 5 7-5" stroke="#2a1a0e" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="76" cy="110" r="6" fill="#ff8fb4" opacity=".6"/><circle cx="134" cy="110" r="6" fill="#ff8fb4" opacity=".6"/><g class="wave"><path d="M150 150c14-10 22-30 22-42" stroke="#ffb347" stroke-width="14" stroke-linecap="round" fill="none"/><circle cx="172" cy="104" r="11" fill="#ffd9b3"/></g><rect x="74" y="160" width="30" height="34" rx="5" fill="#fff"/><path d="M104 168c12 0 12 18 0 18" stroke="#fff" stroke-width="5" fill="none"/><path d="M82 152c-2-6 4-8 2-14M94 152c-2-6 4-8 2-14" stroke="#fff" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/></svg>'+
    /* floating donut (top center-left) */
    '<svg class="aa bob-c hide-md" style="left:34%;top:6%;width:72px" viewBox="0 0 72 72"><circle cx="36" cy="38" r="30" fill="#e8a46a"/><path d="M8 34a28 26 0 0 1 56 0c0 6-6 4-8 8s-6 2-10 0-8 4-12 2-8-4-12-2-8 0-10-4-4-2-4-4z" fill="#ff7eb6"/><circle cx="36" cy="36" r="9" fill="#5865f2"/><g stroke-linecap="round" stroke-width="3"><path d="M20 26l4 2" stroke="#fff"/><path d="M48 22l3-3" stroke="#ffe28a"/><path d="M52 34l4 1" stroke="#7cc7ff"/><path d="M26 44l-3 3" stroke="#7ff0b8"/></g></svg>'+
    spark('28%','26%',22,'#fff',0)+spark('66%','24%',16,'#ffe28a',.6)+spark('80%','34%',26,'#bdf0ff',1.2)+spark('12%','52%',18,'#ffe28a',1.8)+spark('46%','88%',20,'#fff',.9)+spark('88%','58%',14,'#fff',2.2)+spark('52%','14%',12,'#bdf0ff',1.5)+
  '</div>';
}
})();
