/* js/features/netcheck.js - v1.27.0: VPNs, emulators / spoofed devices, and new accounts on a banned person's computer can't chat in
 * the ICH server until account 3000 allows the account (Owner Tools > Security > "VPNs & fake devices"). DMs and other servers: never affected.
 *
 *   The page checks itself and reports to sec/net/st/<id>; the database refuses ICH messages and reactions without a clean report from
 *   the last 2 hours (tools/rules_v1240.js, part 14). Account 3000 is never checked. Everyone else is, mods too.
 *   Network   who owns the address (IPLocate; ipapi.is when that one finds something or doesn't answer; then GeoJS: free, no key).
 *             v1.30.1: ONE service calling a home connection a VPN isn't enough, it has to be both, or a second sign: calls leave through
 *             somebody else's network + the clock is in another time zone. A VPN / server company by name, or Tor, counts at once.
 *             School web filters and iCloud Private Relay don't count.
 *   Device    v1.30.1: signs have a weight. 2 = can't be true on a real device (a "Chromebook" with Windows graphics), blocked at once.
 *             1 = odd, but real devices have it too (a privacy add-on, an x86 Android tablet): only two different ones together block.
 *   Computer  h = a hash of this computer's hardware + its network. It stays the same in a private window, a guest profile or after
 *             clearing everything. A punished account locks its h for up to 8 days, for accounts made in the last 3 days only: a school
 *             full of the same Chromebooks on one network shares it, so older accounts there are never touched.
 *   Can't do  a web page never sees a MAC address (so changing one does nothing here), and somebody who rewrites the page can send a
 *             false report: there is no server to check it. */
(function(){
'use strict';
const ICH=window.ICH;if(ICH.MODE!=='online'||!ICH.Guardian)return;
const {esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,R=ICH.Remote,A=ICH.actions,GD=ICH.Guardian;
const SUPER=String(ICH.SUPER_ID||'3000'),OFF=()=>(ICH.CONFIG&&ICH.CONFIG.OFFICIAL_SERVER)||'ich',NT='sec/net/',SV={'.sv':'timestamp'};
const FRESH=7200e3,YOUNG=259200e3,GRACE=1800e3,EVERY=600e3,HKMAX=6912e5-6e4;
/* the tests' fake database only exists on localhost; there the answers can be put in by hand */
const LAB=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&!!window.__ICH_FAKE_FB;
const now=()=>Date.now()+(+R.skew||0),myId=()=>String(S().meId()||'');
const G={me:null,c:null,okAt:null,st:null,hk:null,hkFor:null,subs:[],started:false,reg:null,net:null,netAt:0,checking:null};
async function hash(t){const b=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)));return btoa(String.fromCharCode.apply(null,b)).replace(/\+/g,'-').replace(/\//g,'_').slice(0,22)}

/* ---------------- the network ---------------- */
const SCHOOL=/zscaler|netskope|iboss|umbrella|opendns|securly|lightspeed|goguardian|contentkeeper|linewize|forcepoint|menlo security|barracuda|school|\bk-?12\b|\bisd\b|\busd\b|district|universit|college|academy|educat|department of ed/i;
const NAMED=/\bm247\b|datacamp|cdn77|\bovh|digital ?ocean|linode|akamai|vultr|choopa|constant company|hetzner|leaseweb|\baws\b|amazon (web|technologies|data)|google cloud|cloudflare|fastly|tzulo|quadranet|performive|clouvider|xtom|hostroyale|packethub|worldstream|zenlayer|psychz|contabo|scaleway|alibaba|tencent|31173|mullvad|proton|nordvpn|tefincom|surfshark|expressvpn|private layer|private internet access|windscribe|hide\.?me|\bvpn\b|colo(cation)?crossing/i;
/* these words are also in the names of ordinary internet providers and offices: they only count when a service says "server" too */
const SERVERISH=/amazon|google llc|microsoft|\boracle\b|\bvps\b|hosting|data ?cent(er|re)|dedicated servers?|colocation/i;
const RELAYNET=/cloudflare|akamai|fastly/i;
async function getJson(u){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),6000);try{const r=await fetch(u,{cache:'no-store',signal:ac.signal,credentials:'omit',referrerPolicy:'no-referrer'});return r.ok?await r.json():null}catch(_){return null}finally{clearTimeout(t)}}
const nameOf=(...a)=>String(a.find(x=>typeof x==='string'&&x)||'').slice(0,80);
const IPRE=/^[0-9a-fA-F:.]{3,45}$/;
/* each answer becomes {ip, vpn, proxy, tor, relay, host, org, kind (isp / hosting / business / education ...), tz}; part = it can't recognise a VPN */
const kindOf=(...a)=>String(a.find(x=>x&&typeof x.type==='string')&&a.find(x=>x&&typeof x.type==='string').type||'').toLowerCase();
const SOURCES=[
  async ip=>{const j=await getJson('https://iplocate.io/api/lookup/'+(ip||''));const p=j&&j.privacy;if(!p||typeof p.is_vpn!=='boolean')return null;
    return {ip:j.ip,vpn:p.is_vpn,proxy:p.is_proxy===true,tor:p.is_tor===true,relay:p.is_icloud_relay===true,host:p.is_hosting===true||p.is_datacenter===true,org:nameOf(j.company&&j.company.name,j.asn&&j.asn.name),kind:kindOf(j.asn,j.company),tz:j.time_zone}},
  async ip=>{const j=await getJson('https://api.ipapi.is/'+(ip?'?q='+encodeURIComponent(ip):''));if(!j||typeof j.is_vpn!=='boolean')return null;
    return {ip:j.ip,vpn:j.is_vpn,proxy:j.is_proxy===true,tor:j.is_tor===true,relay:false,host:j.is_datacenter===true,org:nameOf(j.company&&j.company.name,j.asn&&j.asn.org),kind:kindOf(j.asn,j.company),tz:j.location&&j.location.timezone}},
  async ip=>{const j=await getJson('https://get.geojs.io/v1/ip/geo'+(ip?'/'+encodeURIComponent(ip):'')+'.json');if(!j||!j.ip)return null;
    return {ip:j.ip,vpn:false,proxy:false,tor:false,relay:false,host:false,org:nameOf(j.organization_name,j.organization),kind:'',part:true,tz:j.timezone}}];
const flagged=n=>!!(n&&(n.vpn||n.proxy||n.tor||n.host));
/* -> [answer, second opinion]. The second service is only asked when the first one found something, so most visits cost one lookup */
async function lookup(ip){if(LAB){const L=window.__ICH_NET;return L?[L.look,L.look2||null]:[null,null]}
  const ask=async(f,a)=>{const v=await f(a).catch(()=>null);return v&&IPRE.test(String(v.ip||''))?v:null};
  const a=await ask(SOURCES[0],ip);if(a&&!flagged(a))return [a,null];const b=await ask(SOURCES[1],a?a.ip:ip);if(a||b)return a?[a,b]:[b,null];return [await ask(SOURCES[2],ip),null]}
/* who owns the address calls leave from (only asked when it looks like somebody else's) */
async function ownerOf(ip){if(LAB)return window.__ICH_NET&&window.__ICH_NET.rtcOrg||'';const v=await SOURCES[2](ip).catch(()=>null);return v&&v.org||''}
/* the address calls leave from: most VPN add-ons for browsers don't cover it */
function callIp(){if(LAB)return Promise.resolve(window.__ICH_NET&&window.__ICH_NET.rtc||null);
  return new Promise(res=>{let pc=null;const end=v=>{if(!pc)return;const p=pc;pc=null;try{p.close()}catch(_){}res(v)};
    try{pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});pc.onicecandidate=e=>{if(!e.candidate)return end(null);const m=/ (\d{1,3}(?:\.\d{1,3}){3}) \d+ typ srflx/.exec(e.candidate.candidate||'');if(m)end(m[1])};
      pc.createDataChannel('x');pc.createOffer().then(o=>pc&&pc.setLocalDescription(o)).catch(()=>end(null));setTimeout(()=>end(null),3500)}catch(_){if(pc)end(null);else res(null)}})}
const offsetOf=(tz,t)=>{try{const p={};new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(t).forEach(x=>p[x.type]=+x.value);return Math.round((Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-t)/6e4)}catch(_){return null}};
const V4=/^\d+\.\d+\./;
function odd(n,x){const a=V4.exec(n&&n.ip||''),b=V4.exec(x&&x.rtc||''),t=n&&n.tz?offsetOf(n.tz,Math.floor(Date.now()/6e4)*6e4):null;
  return !!(a&&b&&a[0]!==b[0])&&t!=null&&typeof x.off==='number'&&Math.abs(t-x.off)>=120}
/* "Comcast Cable Communications, LLC" and "AS7922 COMCAST-7922" are the same company */
const words=t=>String(t||'').toLowerCase().split(/[^a-z]+/).filter(w=>w.length>3&&!/^(cable|communications?|telecom|internet|network|networks|wireless|mobile|corp|corporation|company|limited|services?|group|holdings|enterprises)$/.test(w));
const sameOrg=(a,b)=>{const A=words(a);return words(b).some(w=>A.some(v=>v.startsWith(w)||w.startsWith(v)))};
/* n = an answer from above, x = {n2: a second opinion, rtc, ro: who owns rtc, off: this computer's minutes from UTC, apple}
   -> {v, w: [reasons], o, no: [things that were noticed but don't count], part} */
function judgeNet(n,x){if(!n)return {v:2,w:['the check was blocked'],o:'',no:[]};x=x||{};const all=[n,x.n2].filter(Boolean),any=f=>all.some(f),org=n.org||'',w=[],no=[],part=!!n.part,out=v=>({v,w,o:org,no,part});
  if(any(a=>SCHOOL.test(a.org||'')||a.kind==='education'))return out(0);
  if(any(a=>a.relay)||(x.apple&&RELAYNET.test(org)&&!n.vpn)){no.push('iCloud Private Relay');return out(0)}
  const named=any(a=>NAMED.test(a.org||'')),hosting=any(a=>a.kind==='hosting'),isp=!named&&!hosting&&any(a=>a.kind==='isp'),many=k=>all.filter(a=>a[k]).length;
  const vpn=many('vpn'),proxy=many('proxy'),host=many('host'),alone=!x.n2;
  const swap=odd(n,x)&&!!x.ro&&!sameOrg(org,x.ro);/* the page goes out through one company, calls through another, and the clock fits neither */
  if(any(a=>a.tor))w.push('Tor');
  if(named)w.push(vpn?'VPN':'server / VPN company');
  else if(isp){if(vpn>1||vpn&&swap)w.push('VPN');else if(proxy&&swap)w.push('proxy')}
  else{if(vpn&&(vpn>1||alone||hosting||swap))w.push('VPN');if(proxy&&(proxy>1||alone||hosting||swap))w.push('proxy');
    if(!w.length&&host&&(host>1||hosting||any(a=>SERVERISH.test(a.org||''))))w.push('server / VPN company')}
  if(!w.length&&swap)w.push('calls use another network','time zone doesn’t match');
  if(w.length)return out(1);
  if(vpn||proxy)no.push('one service says '+(vpn?'VPN':'proxy')+', not enough to block');else if(host)no.push('one service says server, not enough to block');
  return out(0)}

/* ---------------- the device ---------------- */
const osOf=ua=>/Android/.test(ua)?'android':/CrOS/.test(ua)?'cros':/iPhone|iPad|iPod/.test(ua)?'ios':/Windows/.test(ua)?'win':/Macintosh|Mac OS X/.test(ua)?'mac':/Linux|X11/.test(ua)?'linux':'';
const VM=/android emulator|sdk_gphone|google_sdk|bluestacks|\bnox\b|ldplayer|\bmemu\b|genymotion|virtualbox|vmware|svga3d|parallels|\bqemu\b/i;
const PHONEGPU=/Adreno|\bMali\b|Immortalis|PowerVR|Xclipse|Tegra/i;
/* s = what sense() found -> {d: true = blocked, w: [reasons], no: [odd things that don't count by themselves]}.
   Never a reason: "request desktop site", a hidden graphics card, no graphics support, a different browser name on the same system. */
function weigh(s){const big=[],small=[],ua=String(s.ua||''),os=osOf(ua),gpu=String(s.gpu||''),pl=String(s.plat||''),touch=+s.touch>0;
  if(s.auto)big.push('automated browser');
  if(VM.test(ua+' '+gpu)||(os!=='cros'&&/virgl|virtio/i.test(gpu)))big.push('emulator or virtual machine');/* ChromeOS itself uses virgl */
  /* a real phone or tablet that asks for the desktop site: its browser may call itself Windows, Mac or Linux */
  const desk=(os==='win'||os==='mac'||os==='linux')&&touch&&/^Linux (arm|aarch)/i.test(pl)&&(!gpu||PHONEGPU.test(gpu));
  if(!desk){
    const d3d=/Direct3D/i.test(gpu),mesa=/\bMesa\b/i.test(gpu),metal=/Metal Renderer|Apple M\d|OpenGL Engine/i.test(gpu),soft=/swiftshader|llvmpipe/i.test(gpu),pc=/GeForce|Quadro|Intel\(R\)|Intel Iris/i.test(gpu),amd=/Radeon/i.test(gpu);
    if((os==='android'&&(d3d||metal||pc))||(os==='ios'&&(d3d||mesa||soft||pc||amd))||((os==='cros'||os==='linux'||os==='mac')&&d3d)||((os==='cros'||os==='linux'||os==='win')&&metal)||(os==='mac'&&mesa))big.push('graphics card doesn’t fit the device');
    else if(os==='android'&&(mesa||soft||amd))small.push('unusual graphics card for a phone');
    if((os==='win'&&pl&&!/^Win/.test(pl))||(os&&os!=='win'&&/^Win/.test(pl))||((os==='android'||os==='cros'||os==='linux')&&/^Mac/.test(pl))||(os==='ios'&&/^Linux/.test(pl))||(os==='mac'&&/^Linux/.test(pl)))big.push('system doesn’t match the browser');
    else if(os==='android'&&/x86|i[3-6]86/.test(pl))small.push('phone with a PC processor');
    else if(os==='ios'&&/^Mac/.test(pl)&&!touch)small.push('iPhone / iPad that says it’s a Mac');/* iPads say MacIntel, with a touch screen */
    if((os==='android'||os==='ios')&&s.touch===0)small.push('phone without a touch screen');
    if(os==='ios'&&(s.uad||/ANGLE/.test(gpu)))small.push('not Safari’s engine');
    const u={windows:'win',macos:'mac',android:'android','chrome os':'cros','chromium os':'cros',linux:'linux'}[String(s.uad||'').toLowerCase()];
    if(u&&os&&u!==os&&os!=='ios'&&!(os==='linux'&&u==='android')){if((os==='linux'&&u==='cros')||(os==='cros'&&u==='linux'))small.push('two names for the system');else big.push('browser gives two different systems')}
    /* a changed browser name usually isn't changed everywhere. Only another SYSTEM counts: Opera, Vivaldi, Edge and web compatibility
       lists really do use slightly different names for the same browser */
    for(const o of [s.wua,s.fua]){const k=o?osOf(o):'';if(k&&os&&k!==os&&!((os==='linux'&&k==='android')||(os==='mac'&&k==='ios'))){big.push('changed browser name');break}}}
  /* add-ons that rewrite what the browser says. Privacy add-ons do one of the two; hiding the system AND the graphics card is spoofing */
  if(s.fkId)small.push('an add-on changes the browser name');if(s.fkGl)small.push('an add-on hides the graphics card');
  const d=big.length>0||small.length>1;return {d,w:d?[...new Set(big.concat(small))]:[],no:d?[]:small}}
const judgeDev=s=>weigh(s).w;
function workerUa(){return new Promise(res=>{let w=null,u=null;const end=v=>{if(u===0)return;try{w&&w.terminate()}catch(_){}try{u&&URL.revokeObjectURL(u)}catch(_){}u=0;res(v)};
  try{u=URL.createObjectURL(new Blob(['postMessage(navigator.userAgent)'],{type:'text/javascript'}));w=new Worker(u);w.onmessage=e=>end(typeof e.data==='string'?e.data:null);w.onerror=()=>end(null);setTimeout(()=>end(null),3000)}catch(_){end(null)}})}
function gpuOf(){try{const c=document.createElement('canvas'),g=c.getContext('webgl')||c.getContext('experimental-webgl');if(!g)return '';let r='';const x=g.getExtension('WEBGL_debug_renderer_info');r=x?g.getParameter(x.UNMASKED_VENDOR_WEBGL)+' | '+g.getParameter(x.UNMASKED_RENDERER_WEBGL):String(g.getParameter(g.RENDERER)||'');const l=g.getExtension('WEBGL_lose_context');if(l)l.loseContext();return r}catch(_){return ''}}
let hw=null;
async function sense(){const N=navigator;if(!hw)hw={gpu:gpuOf(),wua:await workerUa()};
  const s={ua:N.userAgent,plat:N.platform,uad:N.userAgentData&&N.userAgentData.platform||'',touch:N.maxTouchPoints,auto:N.webdriver===true&&!LAB,gpu:hw.gpu,wua:hw.wua,fua:null,fkId:false,fkGl:false,hc:N.hardwareConcurrency,mem:N.deviceMemory,sw:Math.max(screen.width,screen.height),sh:Math.min(screen.width,screen.height),cd:screen.colorDepth};
  let f=null;try{f=document.createElement('iframe');f.style.display='none';document.documentElement.appendChild(f);const W=f.contentWindow;s.fua=W.navigator.userAgent;
    const say=W.Function.prototype.toString,real=fn=>typeof fn!=='function'||/\[native code\]/.test(say.call(fn)),P=Object.getPrototypeOf(N),get=k=>{const d=Object.getOwnPropertyDescriptor(P,k);return !d||!d.get||real(d.get)};
    const own=Object.getOwnPropertyNames(N);s.fkId=['userAgent','platform','userAgentData'].some(k=>own.includes(k)||!get(k));
    s.fkGl=['WebGLRenderingContext','WebGL2RenderingContext'].some(k=>window[k]&&!real(window[k].prototype.getParameter))}catch(_){}finally{if(f)f.remove()}
  return LAB&&window.__ICH_DEV?Object.assign(s,window.__ICH_DEV):s}

/* ---------------- check + report ---------------- */
async function look(force){const ip=LAB?(window.__ICH_NET&&window.__ICH_NET.look||{}).ip:await GD.myIp();
  /* a full answer is kept for as long as the address stays; an incomplete one isn't, and a block is looked at again after 10 minutes */
  if(G.net&&G.net.j.v!==2&&!G.net.j.part&&!(G.net.j.v===1&&Date.now()-G.netAt>EVERY)&&(ip?ip===G.net.ip:Date.now()-G.netAt<36e5)&&!(force&&Date.now()-G.netAt>6e4))return G.net;
  const [[n,n2],rtc]=await Promise.all([lookup(ip),callIp()]);const at=n&&n.ip||ip||'',x={n2,rtc,off:-new Date().getTimezoneOffset(),apple:/iPhone|iPad|Macintosh/.test(navigator.userAgent)&&!/Chrome|Firefox/.test(navigator.userAgent)};
  if(odd(n,x))x.ro=await ownerOf(rtc);
  G.net={ip:at,j:judgeNet(n,x)};G.netAt=Date.now();return G.net}
/* the network's name in a report. The rules never let a network that was a VPN turn clean, and up to v1.30.0 that also kept people blocked
   after a mistake. The answer is part of the name now, so a full, clean check clears it; "couldn't check" still doesn't. */
const netId=(v,ip)=>hash('ich3|'+(v===1?1:0)+'|'+ip);
async function run(force){const me=G.me,[n,s]=await Promise.all([look(force),sense()]);if(!me||me!==G.me||me!==String(R.me))return;
  const dw=weigh(s),ip=n.ip,part=ip.includes(':')?ip.split(':').slice(0,4).join(':'):ip;
  const h=await hash('ich1|'+[s.gpu,s.hc,s.mem,s.sw,s.sh,s.cd,s.plat].join('|')+'|'+part);
  /* w = the reasons, then " · " and the graphics card, so 3000 can see what it was */
  const dt=dw.d?dw.w.join(', ')+(s.gpu?' · '+String(s.gpu).slice(0,90):''):'',row={v:n.j.v,d:dw.d?1:0,h,at:SV,w:[n.j.w.join(', '),dt].filter(Boolean).join(', ').slice(0,240),o:n.j.o};
  /* only the service that can't recognise VPNs answered: that doesn't clear a network that was one */
  if(ip&&n.j.part&&row.v===0){const was=G.st||await R.get(NT+'st/'+me).catch(()=>null);if(was&&was.v===1&&was.n===await netId(1,ip))row.v=2}
  if(ip)row.n=await netId(row.v,ip);
  const up=r=>R.update({[NT+'st/'+me]:r,[NT+'h/'+me+'/'+h]:SV});
  try{await up(row)}catch(e){/* refused: this network was a VPN before, and an account doesn't get clean on the same one. Keep that, renew the rest */
    const old=await R.get(NT+'st/'+me).catch(()=>null);if(!old||old.v!==1)throw e;await up(Object.assign({},row,{v:1,n:old.n,w:[String(old.w||'VPN').split(', ')[0],dt].filter(Boolean).join(', ').slice(0,240),o:old.o||''}))}
  G.st=await R.get(NT+'st/'+me).catch(()=>G.st);watchHk();
  const l=GD.state&&GD.state.lk;if(GD.active(l)&&String(l.u)===me)lock(me,l.t).catch(()=>{})}
function check(force){if(G.checking)return G.checking;return G.checking=run(force).catch(e=>console.warn('[netcheck]',e&&e.message)).finally(()=>{G.checking=null;queue();repaint()})}

/* ---------------- may I chat in ICH? The same questions as the rules ---------------- */
const on=k=>{const v=+(G.c&&G.c[k]);return v>0&&v<=now()};
const young=()=>typeof G.reg==='number'&&now()-G.reg<YOUNG;
const stale=()=>!G.st||!(+G.st.at>now()-FRESH);
function reason(){if(!G.started||G.me===SUPER||G.me!==String(R.me)||G.okAt||!G.c||(!on('vpn')&&!on('dev'))||!G.st)return null;const s=G.st;
  if(on('vpn')){if(s.v===1)return 'vpn';if(s.v===2&&(G.c.unk===2||(G.c.unk!==0&&young())))return 'unk'}
  if(on('dev')){if(s.d===1)return 'dev';if(young()&&G.hk&&+G.hk.t>now()&&String(G.hk.u)!==G.me)return 'twin'}
  return null}
const END=' If this is wrong, Suki can allow your account. DMs and other servers still work.';
const because=()=>{const w=String(G.st&&G.st.w||'').split(' · ')[0];return w?' ('+w+')':''};
const TEXT={vpn:'Your connection looks like a VPN or proxy%, so you can’t chat in ICH. If you use one, turn it off and wait a moment.'+END,
  unk:'Your connection couldn’t be checked, so new accounts can’t chat in ICH from it yet. If you use an ad blocker, allow this site.'+END,
  dev:'This looks like an emulator, a virtual machine or a faked device%, so you can’t chat in ICH from it.'+END,
  twin:'This device belongs to someone who was timed out or banned in ICH, so new accounts can’t chat in ICH from it.'+END};
const why=()=>{const r=reason();return r?TEXT[r].replace('%',because):null};
let qLast=null;function queue(){if(!G.started||G.me===SUPER)return;const w=!!reason();if(qLast===w||(qLast===null&&!w))return;qLast=w;R.update({[NT+'q/'+G.me]:w?SV:null}).catch(()=>{qLast=null})}
let rpT=0,wasWhy=null;function repaint(){if(rpT)return;rpT=setTimeout(()=>{rpT=0;queue();const w=why();if(w===wasWhy)return;wasWhy=w;if(ICH.ready&&ICH.Chat&&ICH.Chat.recomposer)ICH.Chat.recomposer()},150)}

if(ICH.Chat){const _g=ICH.Chat.gate;ICH.Chat.gate=function(ctx){const g=_g?_g.apply(this,arguments):null;if(g)return g;const c=ctx&&ctx.ch;return c&&c.serverId===OFF()?why():null}}
{const St=S(),_send=St.sendMessage;St.sendMessage=function(ch){const c=St.channel?St.channel(ch):null;if(c&&c.serverId===OFF()){const w=why();if(w)return {ok:false,error:w}}return _send.apply(this,arguments)}}
{const _w=GD.whyNot;GD.whyNot=function(){return _w.apply(this,arguments)||why()}}
/* remote.js waits for Guard.ensure before it writes messages: renew a report that's too old first (a laptop that slept) */
if(ICH.Guard){const _e=ICH.Guard.ensure;ICH.Guard.ensure=async function(){if(G.started&&G.me!==SUPER&&!G.okAt&&(on('vpn')||on('dev'))&&(!G.st||!(+G.st.at>now()-FRESH+6e4)))await Promise.race([check(false),new Promise(r=>setTimeout(r,8000))]);return _e.apply(this,arguments)}}
/* a refused ICH message: the report was too old (a laptop that slept)? Check again and send it. Otherwise the usual explanations. */
{const _d=R.onDenied,again=new Set(),KEY=/(?:^| )messages\/([^\/ ]+)\/([^\/ ]+)/;R.onDenied=function(patch){const self=this,args=arguments,pass=()=>_d&&_d.apply(self,args),m=KEY.exec(Object.keys(patch||{}).join(' '));
  const c=m&&!/^g?dm_/.test(m[1])&&G.started&&G.me!==SUPER&&!G.okAt&&G.c&&(on('vpn')||on('dev'));if(!c||again.has(m[2]))return pass();again.add(m[2]);const old=stale();
  check(false).then(()=>{const w=why();if(w)return ICH.toast(w,'err');if(!old||stale())return pass();const x=S().retryMessage(m[2]);if(x&&x.ok===false)pass()}).catch(pass)}}

/* ---------------- start / stop with the account ---------------- */
function listen(p,cb){try{const FB=R.FB;G.subs.push(FB.onValue(FB.ref(R.db,p),s=>cb(s.val()),()=>cb(null)))}catch(_){}}
let hkOff=null;function watchHk(){const h=G.st&&G.st.h||null;if(h===G.hkFor)return;G.hkFor=h;if(hkOff){try{hkOff()}catch(_){}hkOff=null}G.hk=null;if(!h)return;const FB=R.FB;hkOff=FB.onValue(FB.ref(R.db,NT+'hk/'+h),s=>{G.hk=s.val();repaint()},()=>{})}
function stop(){G.subs.forEach(f=>{try{f&&f()}catch(_){}});if(hkOff){try{hkOff()}catch(_){}hkOff=null}Object.assign(G,{subs:[],started:false,me:null,c:null,okAt:null,st:null,hk:null,hkFor:null,reg:null});qLast=null;wasWhy=null}
function start(){const me=myId();if(!R.ready||!me||me!==String(R.me))return;G.started=true;G.me=me;let first=true,seenOk=false;
  listen(NT+'c',v=>{G.c=v&&typeof v==='object'?v:{};
    /* switched on by itself half an hour after 3000 first opens this version, so everyone's page has time to update */
    if(first&&me===SUPER&&G.c.vpn==null&&G.c.dev==null&&v===null)R.get(NT+'c').then(x=>{if(x==null)return R.update({[NT+'c/vpn']:Math.round(now()+GRACE),[NT+'c/dev']:Math.round(now()+GRACE)})}).catch(()=>{});
    first=false;repaint()});
  if(me===SUPER)return;
  listen(NT+'ok/'+me,v=>{const was=G.okAt;G.okAt=v||null;const f=seenOk;seenOk=true;if(f&&v&&!was)ICH.toast('Suki allowed your account in ICH.','ok');if(!!v!==!!was)wasWhy=undefined;/* the other locks change too: redraw the box */repaint()});
  listen(NT+'st/'+me,v=>{G.st=v;watchHk();repaint()});
  R.get('sec/reg/'+R.uid+'/at').then(v=>{G.reg=typeof v==='number'?v:null;repaint()}).catch(()=>{});
  setTimeout(()=>{if(G.me===me)check()},700)}
setInterval(()=>{if(G.started&&(G.me!==String(R.me)||!R.ready))stop();if(!G.started&&ICH.ready&&R.ready)start()},500);
let lastRun=Date.now();const tick=ms=>{if(!G.started||G.me===SUPER||Date.now()-lastRun<ms)return;lastRun=Date.now();check()};
setInterval(()=>{const r=reason();tick(r==='vpn'||r==='dev'?45e3:EVERY);repaint()},LAB?3e3:30e3);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick(12e4)});
let cT=0;const moved=()=>{clearTimeout(cT);cT=setTimeout(()=>tick(0),3000)};addEventListener('online',moved);try{navigator.connection&&navigator.connection.addEventListener('change',()=>{clearTimeout(cT);cT=setTimeout(()=>tick(3e4),3000)})}catch(_){}

/* ---------------- a punished account's computers (guardian.js calls these with its browser locks) ---------------- */
async function lock(uid,t){uid=String(uid);const v=uid===G.me&&!R.isModId(uid)&&!R.isAdminId(uid)&&G.st?{[G.st.h]:now()}:await R.get(NT+'h/'+uid).catch(()=>null);
  const hs=Object.keys(v||{}).filter(k=>/^[A-Za-z0-9_-]{22}$/.test(k)).sort((a,b)=>v[b]-v[a]).slice(0,10),end=Math.round(Math.min(+t>0?+t:Infinity,now()+HKMAX));if(end<=now())return;
  for(const h of hs)try{await R.update({[NT+'hk/'+h]:{u:Number(uid)||uid,t:end,at:SV}})}catch(_){}}
async function unlock(uid){uid=String(uid);const v=await R.get(NT+'h/'+uid).catch(()=>null);
  await Promise.all(Object.keys(v||{}).map(async h=>{const k=await R.get(NT+'hk/'+h).catch(()=>null);if(k&&String(k.u)===uid)await R.update({[NT+'hk/'+h]:null}).catch(()=>{})}))}

/* ---------------- Owner Tools > Security: only account 3000 ---------------- */
const P={at:0,busy:false,rows:null,ok:[],c:{},test:null};
const isMe=()=>myId()===SUPER,rerender=()=>{if(ICH.route&&ICH.route.page==='settings')ICH.render()};
const nm=id=>{const u=S().user(String(id));return (u?esc(S().displayName(String(id)))+' ':'')+'<small style="display:inline">'+(u&&u.username?'@'+esc(u.username):'#'+esc(id))+'</small>'};
/* allowed, but their own punishment still stops them: say so */
async function still(id){const [mu,ban,sus,uid,gate]=await Promise.all(['muted/'+id,'ich2/bans/ich/'+id,'banned/'+id,'idToUid/'+id,'sec/cfg/gate'].map(p=>R.get(p)));
  if(sus===true)return 'suspended';if(ban!=null)return 'banned from ICH chat';if(typeof mu==='number'&&mu>now())return 'timed out for '+GD.fmtLeft(mu-now());
  if(typeof gate==='number'&&uid){const b=await R.get('sec/bld/'+uid+'/n');if(!(b>=gate))return 'on an old version of the site (you locked those out), so they need to update'}return ''}
async function load(){if(P.busy)return;P.busy=true;P.at=Date.now();
  try{const [c,q,ok]=await Promise.all(['c','q','ok'].map(k=>R.get(NT+k)));P.c=c||{};const list=v=>Object.entries(v||{}).filter(e=>e[1]).sort((a,b)=>b[1]-a[1]);
    P.ok=list(ok).map(([id,at])=>({id,at}));const oks=new Set(P.ok.map(x=>x.id));
    P.rows=await Promise.all(list(q).filter(([id])=>!oks.has(id)).slice(0,60).map(async([id,at])=>{const s=await R.get(NT+'st/'+id).catch(()=>null)||{},k=s.h?await R.get(NT+'hk/'+s.h).catch(()=>null):null;return {id,at,s,k:k&&+k.t>now()&&String(k.u)!==id?k:null}}));
    P.rows.forEach(r=>{R.wantUser(r.id);if(r.k)R.wantUser(String(r.k.u))});P.ok.slice(0,60).forEach(r=>R.wantUser(r.id));await Promise.all(P.ok.slice(0,40).map(async r=>{r.no=await still(r.id).catch(()=>'')}));P.err=false}
  catch(_){P.err=true}finally{P.busy=false;rerender()}}
const sw=(k,t,d)=>{const v=+P.c[k]||0,o=v>0;return '<div class="sc-row"><span><b>'+t+(o&&v>now()?' <span class="chip">starts in '+esc(GD.fmtLeft(v-now()))+'</span>':'')+'</b><small>'+d+'</small></span><button type="button" class="sc-sw'+(o?' on':'')+'" data-act="ncSw" data-k="'+k+'" aria-label="'+t+'" aria-pressed="'+o+'"><i></i></button></div>'};
function card(){if(!isMe())return '';if(!P.at||Date.now()-P.at>20000)load();const unk=typeof P.c.unk==='number'?P.c.unk:1;
  const row=r=>{const w=[r.s.w?esc(r.s.w):'',r.k?'same device as '+nm(r.k.u)+', who is locked':''].filter(Boolean).join(', ');return '<div class="ot-li"><span class="ot-who" style="display:flex;flex-direction:column;align-items:flex-start;flex:1;min-width:0;max-width:none"><b>'+nm(r.id)+'</b><small>'+(w||'waiting')+(r.s.o?' · '+esc(r.s.o):'')+'</small></span><button class="btn primary sm" style="margin-left:auto" data-act="ncAllow" data-u="'+esc(r.id)+'">Allow</button></div>'};
  return '<section class="sc"><div class="ot-card" id="ncCard"><h4>'+icon('shield',16)+' VPNs &amp; fake devices (ICH only)</h4>'+
    '<div class="ot-note">'+icon('info',16)+' Anyone caught here can’t chat or react in ICH until you press Allow. Allow also skips the browser lock and new-account wait, but not that person’s own ban or timeout. Only you can allow people. DMs and other servers are never affected.</div>'+
    (P.err?'<p class="muted pad">Couldn’t load this. Publish the new firebase/rules.json first.</p>':'')+
    sw('vpn','Block VPNs and proxies','VPN, proxy, Tor and server networks. A home connection needs two signs. School web filters don’t count.')+
    sw('dev','Block fake devices','Emulators, virtual machines, browsers that pretend to be another device, and accounts under 3 days old on a banned person’s device.')+
    '<div class="sc-row"><span><b>When the VPN check is blocked</b><small>Some school networks and ad blockers stop the check.</small></span><select class="input sc-sel" data-act="ncUnk">'+[[1,'New accounts wait (default)'],[0,'Let everyone chat'],[2,'Everyone waits']].map(([v,t])=>'<option value="'+v+'"'+(v===unk?' selected':'')+'>'+t+'</option>').join('')+'</select></div>'+
    '<h4 style="margin-top:14px">Waiting for you'+(P.rows&&P.rows.length?' ('+P.rows.length+')':'')+' <button class="lnk" data-act="ncReload">Refresh</button></h4>'+
    (P.rows&&P.rows.length?'<div class="ot-list">'+P.rows.map(row).join('')+'</div>':'<p class="muted pad">'+(P.rows?'Nobody is waiting.':'Loading…')+'</p>')+
    '<h4 style="margin-top:14px">Allowed accounts'+(P.ok.length?' ('+P.ok.length+')':'')+'</h4>'+
    '<div style="display:flex;gap:8px;margin:8px 0"><input class="input" id="ncName" placeholder="Username" value="'+esc(P.q||'')+'" autocomplete="off" aria-label="Account to allow"><button class="btn primary" data-act="ncAdd">Allow</button></div><div style="position:relative"><div id="ncSugg" class="ot-sugg" style="top:-4px" hidden></div></div>'+
    (P.ok.length?'<div class="ot-list">'+P.ok.map(r=>'<div class="ot-li"><span class="ot-who" style="display:flex;flex-direction:column;align-items:flex-start;flex:1;min-width:0;max-width:none"><b>'+nm(r.id)+'</b><small>'+(r.no?'<b style="color:#f0b232">Still can’t chat: '+esc(r.no)+'</b>':'since '+esc(new Date(r.at).toLocaleDateString()))+'</small></span><button class="btn secondary sm" style="margin-left:auto" data-act="ncRemove" data-u="'+esc(r.id)+'">Remove</button></div>').join('')+'</div>':'')+
    '<div class="sc-row" style="margin-top:14px"><span><b>Test it on yourself</b><small>'+(P.test?P.test:'Turn a VPN on, then press Test. You’re never blocked yourself.')+'</small></span><button class="btn secondary sm" data-act="ncTest">Test</button></div></div></section>'}
const set=async(up,msg)=>{try{await R.update(up);ICH.toast(msg,'ok')}catch(_){ICH.toast('The database refused that. Publish the latest rules.','err')}P.at=0;await load()};
const allow=id=>isMe()&&set({[NT+'ok/'+id]:SV,[NT+'q/'+id]:null},S().displayName(String(id))+' can chat in ICH');
A.ncSw=el=>{if(!isMe())return;const k=el.dataset.k,o=+P.c[k]>0;return set({[NT+'c/'+k]:o?0:Math.round(now())},o?'Off':'On')};
ICH.on(document,'change','[data-act="ncUnk"]',el=>{if(isMe())set({[NT+'c/unk']:+el.value},'Saved')});
A.ncReload=()=>{P.at=0;load()};A.ncAllow=el=>allow(el.dataset.u);
A.ncRemove=el=>isMe()&&set({[NT+'ok/'+el.dataset.u]:null},'Removed. The checks count for this account again.');
A.ncAdd=async()=>{if(!isMe())return;const q=((document.getElementById('ncName')||{}).value||'').trim();if(!q)return ICH.toast('Type a username.','err');
  const id=await ICH.findAccount(q);if(!id)return ICH.toast('No account called '+q+'. Pick them from the list, or use their @username.','err');return A.ncPick({dataset:{u:id}})};
A.ncPick=async el=>{if(!isMe())return;const id=String(el.dataset.u);P.q='';const f=document.getElementById('ncName');if(f)f.value='';R.wantUser(id);for(let i=0;i<20&&!S().user(id);i++)await new Promise(r=>setTimeout(r,100));return allow(id)};
document.addEventListener('input',e=>{const t=e.target;if(!t||t.id!=='ncName')return;P.q=t.value;const q=t.value.trim().replace(/^@/,'').toLowerCase(),box=document.getElementById('ncSugg');if(!box)return;const hits=[];
  if(q)for(const u of S().users()){if(u.deleted||String(u.id)===SUPER)continue;const n=String(u.username||'').toLowerCase(),d=String(u.display||'').toLowerCase(),r=n===q?0:n.startsWith(q)?1:d.startsWith(q)?2:n.includes(q)||d.includes(q)?3:9;if(r<9)hits.push([r,u])}
  hits.sort((a,b)=>a[0]-b[0]);box.hidden=!hits.length;box.innerHTML=hits.slice(0,6).map(([,u])=>'<button class="ot-sg" data-act="ncPick" data-u="'+esc(u.id)+'">'+ICH.ui.avatar(u,24,{deco:false})+'<b>'+esc(S().displayName(u.id))+'</b><small>@'+esc(u.username||'')+'</small></button>').join('')});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='ncName'){e.preventDefault();A.ncAdd()}});
A.ncTest=async()=>{P.test='Checking…';rerender();G.net=null;try{const [n,s]=await Promise.all([look(true),sense()]),d=weigh(s),no=a=>a.length?'<br>Noticed, doesn’t count: '+esc(a.join(', ')):'';
    P.test='<b>Network:</b> '+['fine','would be blocked','couldn’t check'][n.j.v]+(n.j.w.length?' ('+esc(n.j.w.join(', '))+')':'')+(n.j.o?' · '+esc(n.j.o):'')+no(n.j.no)+'<br><b>Device:</b> '+(d.d?'would be blocked ('+esc(d.w.join(', '))+')':'fine')+no(d.no)+'<br><b>This browser says:</b> '+esc([osOf(s.ua)||'?',s.plat,s.uad,s.gpu||'no graphics card'].filter(Boolean).join(' · '))}catch(_){P.test='The test didn’t work. Try again.'}rerender()};
if(ICH.ownerParts){const _p=ICH.ownerParts.__guard;ICH.ownerParts.__guard=()=>card()+(_p?_p():'')}
ICH.NetCheck={allowed:()=>G.started&&!!G.okAt&&G.me===String(R.me),lock,unlock,check,why,judgeNet,judgeDev,weigh,state:G};
})();
