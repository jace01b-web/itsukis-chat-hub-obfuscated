/* tests/e2e.embeds.js - v1.17 link embeds (js/features/embeds.js), end to end on the fake Firebase. Every outside service
 * (noembed, the page relays, fxtwitter, GitHub, Wikipedia, wsrv, YouTube's player...) is faked, so no internet is needed.
 *   python3 -m http.server 8123   (in the site folder)      then:   NODE_PATH=$(npm root -g) node tests/e2e.embeds.js */
'use strict';
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const {makeSim}=require('./rulesim');
const X=require('../api/_xmas_config.js'),E=X.EVENT;
const RULES=JSON.parse(fs.readFileSync(process.env.ICH_RULES||path.join(__dirname,'..','firebase','rules.json'),'utf8'));
const URL0=(process.env.ICH_URL||'http://127.0.0.1:8123/')+(process.env.ICH_PAGE||'index.html');
const OUT=path.join(__dirname,'screenshots');
let pass=0,fail=0;const fails=[];const ok=(c,n)=>{if(c)pass++;else{fail++;fails.push(n);console.log('  ✗ '+n)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T0=Date.now(),DAY=864e5;
function seed(){const users={3000:'suki',101:'alice',102:'bob',103:'carol'};
  const s={users:{},idToUid:{},uidToId:{},usernames:{},usernameLogin:{},owners:{103:1},ich2:{orbs:{101:{n:2000},102:{n:100}},private:{}},messages:{global:{'-Mold00000000001':{senderId:102,at:T0-3600e3,text:'hello from bob earlier today'}}},
    sec:{cfg:{}},counters:{userId:200}};
  for(const [id,n] of Object.entries(users)){s.users[id]={username:n,createdAt:T0-90*DAY};s.idToUid[id]='u'+id;s.uidToId['u'+id]=Number(id);s.usernames[n]=Number(id);s.usernameLogin[n]={alias:n};s.ich2.private[id]={dob:'2008-05-05'}}
  return s}
const sim=makeSim(RULES,seed());
const denials=[];
/* queries on plain data, the way the SDK does them */
function query(v,cons){if(!v||typeof v!=='object'||!cons||!cons.length)return v;let ord=null,st=null,en=null,eq,first=null,last=null;
  for(const c of cons){if(c.t==='key')ord={k:'key'};else if(c.t==='child')ord={k:'child',c:c.k};else if(c.t==='value')ord={k:'value'};else if(c.t==='start')st=c.v;else if(c.t==='end')en=c.v;else if(c.t==='eq')eq=c.v;else if(c.t==='first')first=c.n;else if(c.t==='last')last=c.n}
  const kv=k=>!ord||ord.k==='key'?k:ord.k==='value'?v[k]:(v[k]&&v[k][ord.c]);
  let keys=Object.keys(v).sort((a,b)=>{const x=kv(a),y=kv(b);if(x===y)return a<b?-1:1;if(x==null)return -1;if(y==null)return 1;return x<y?-1:1});
  if(eq!==undefined)keys=keys.filter(k=>kv(k)===eq);if(st!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)>=st);if(en!=null)keys=keys.filter(k=>kv(k)!=null&&kv(k)<=en);
  if(first!=null)keys=keys.slice(0,first);if(last!=null)keys=keys.slice(-last);const o={};keys.forEach(k=>o[k]=v[k]);return Object.keys(o).length?o:null}
const pages=new Set();let pending=new Set(),nT=0;
function changed(paths){paths.forEach(p=>pending.add(p));if(!nT)nT=setTimeout(async()=>{nT=0;const ps=[...pending];pending.clear();for(const pg of pages)await pg.evaluate(x=>window.__fbNotify&&window.__fbNotify(x),ps).catch(()=>{})},25)}
async function openPage(b,user){const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.__errs=errs;p.__user=user;
  await p.exposeFunction('__fbGet',async(pth,cons,uid)=>{if(pth==='.info/serverTimeOffset')return 0;if(pth==='.info/connected')return true;
    if(!sim.read(uid,pth,Date.now())){return {__denied:true}}return query(sim.get(pth),cons)});
  await p.exposeFunction('__fbWrite',async(up,uid)=>{const r=sim.update(uid,up,Date.now());if(!r.ok){denials.push(user+': '+r.why+' :: '+Object.keys(up).join(','));return {denied:true,why:r.why}}changed(Object.keys(up));return true});
  await p.addInitScript({content:'window.__FAKE_USERS='+JSON.stringify({'alice@itsuki.local':{uid:'u101',pw:'pw123456'},'bob@itsuki.local':{uid:'u102',pw:'pw123456'},'suki@itsuki.local':{uid:'u3000',pw:'pw123456'},'carol@itsuki.local':{uid:'u103',pw:'pw123456'}})+';'});
  await p.addInitScript({path:path.join(__dirname,'fakefb.browser.js')});
  let backendCalls=0;await p.route(/\/api\/z/,r=>{backendCalls++;return r.abort()});p.__backend=()=>backendCalls;
  pages.add(p);await p.goto(URL0);await p.waitForSelector('#auUser',{timeout:20000});
  await p.fill('#auUser',user);await p.fill('#auPass','pw123456');await p.click('button[type=submit]');
  await p.waitForFunction(()=>window.ICH&&ICH.ready&&ICH.Store.meId(),null,{timeout:25000});await sleep(1500);return p}
const X_week=()=>X.weekKey(Date.now());
const go=async(p,h)=>{await p.evaluate(x=>location.hash=x,h);await sleep(900)};
const toasts=p=>p.evaluate(()=>[...document.querySelectorAll('#toasts .toast')].map(t=>t.innerText).join(' | '));

/* a 640x360 picture (two colour bands) so the screenshots look like real embeds */
const PNG=(()=>{const zlib=require('zlib'),W=640,H=360,raw=Buffer.alloc((W*3+1)*H);for(let y=0;y<H;y++){raw[y*(W*3+1)]=0;for(let x=0;x<W;x++){const o=y*(W*3+1)+1+x*3;raw[o]=40+Math.round(x/W*120);raw[o+1]=60+Math.round(y/H*90);raw[o+2]=140}}
  const crc=b=>{let c,t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}let r=0xffffffff;for(const x of b)r=t[(r^x)&255]^(r>>>8);return (r^0xffffffff)>>>0};
  const chunk=(ty,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(ty),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c])};
  const ih=Buffer.alloc(13);ih.writeUInt32BE(W,0);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])})();
const CORS={'access-control-allow-origin':'*'};
const ARTICLE='<html><head><title>fallback</title><meta property="og:site_name" content="The Example Times"><meta property="og:title" content="Cats learn to code"><meta property="og:description" content="A long story about cats who write JavaScript."><meta property="og:image" content="/img/cat.png"><meta name="theme-color" content="#e67e22"></head><body>hi</body></html>';
const BIGART='<html><head><meta property="og:site_name" content="Big Site"><meta property="og:title" content="Huge picture story"><meta property="og:image" content="https://img.bigsite.org/hero.jpg"><meta name="twitter:card" content="summary_large_image"></head></html>';
const calls={relay:0,noembed:0,fx:0,gh:0,wiki:0,wsrv:0,yt:0,ytplayer:0};
async function fakeNet(p){
  await p.route(/noembed\.com/,r=>{calls.noembed++;const u=new URL(r.request().url()).searchParams.get('url')||'';
    if(/youtu/.test(u))return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify({title:'Never Gonna Give You Up',author_name:'Rick Astley',author_url:'https://www.youtube.com/@RickAstley',provider_name:'YouTube',thumbnail_url:'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'})});
    return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:'{"error":"no matching providers found"}'})});
  /* Jina Reader answers with the page's <meta> tags as JSON (like the real one); allorigins is dead, like it is today */
  await p.route(/r\.jina\.ai\//,r=>{calls.relay++;const u=r.request().url().replace(/^https:\/\/r\.jina\.ai\//,'');const hd=r.request().headers();
    if(!/json/.test(hd['accept']||''))return r.fulfill({status:400,headers:CORS,body:'want json'});
    if(/down\.example/.test(u))return r.abort();
    const meta=/example\.com\/article/.test(u)?{'og:site_name':'The Example Times','og:title':'Cats learn to code','og:description':'A long story about cats who write JavaScript.','og:image':'/img/cat.png','theme-color':'#e67e22'}
      :/bigsite/.test(u)?{'og:site_name':'Big Site','og:title':'Huge picture story','og:image':'https://img.bigsite.org/hero.jpg','twitter:card':'summary_large_image'}
      :/instagram\.com\/?$/.test(u)?{'og:site_name':'Instagram','og:title':'Instagram','Description':'Create an account or log in to Instagram.','og:image':'https://img.example.org/ig.png'}:{};
    const title=Object.keys(meta).length?'':'Just a moment...';
    return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify({code:200,data:{title,description:'',url:u,finalUrl:u,metadata:meta,httpStatus:200}})})});
  await p.route(/api\.allorigins\.win/,r=>r.abort());
  await p.route(/api\.allorigins\.win_unused/,r=>{calls.relay++;const u=new URL(r.request().url()).searchParams.get('url')||'';
    const html=/example\.com\/article/.test(u)?ARTICLE:/bigsite/.test(u)?BIGART:/slow\.example/.test(u)?null:'<html><head><title>Just a moment...</title></head></html>';
    if(html===null)return r.abort();
    return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify({contents:html,status:{url:u,http_code:200}})})});
  await p.route(/codetabs\.com|corsproxy\.io|microlink\.io/,r=>r.abort());
  await p.route(/api\.fxtwitter\.com/,r=>{calls.fx++;return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify({code:200,tweet:{text:'hello from the bird site https://example.com/x',author:{name:'Jack',screen_name:'jack',avatar_url:'https://pbs.twimg.com/profile_images/1/a.jpg'},created_timestamp:1142974214,likes:12345,retweets:678,replies:9,media:{photos:[{url:'https://pbs.twimg.com/media/p1.jpg',width:1200,height:800},{url:'https://pbs.twimg.com/media/p2.jpg',width:1200,height:800}]}}})})});
  await p.route(/api\.github\.com\/repos\//,r=>{calls.gh++;return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify({full_name:'speedrunnerthis/hoops',description:'54s HOOPS, a 3D basketball game',stargazers_count:42,forks_count:3,language:'JavaScript'})})});
  await p.route(/wikipedia\.org\/api\/rest_v1/,r=>{calls.wiki++;return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify({title:'Basketball',extract:'Basketball is a team sport in which two teams of five players face each other.',thumbnail:{source:'https://upload.wikimedia.org/b.png',width:200,height:200}})})});
  await p.route(/wsrv\.nl/,r=>{calls.wsrv++;return r.fulfill({status:200,contentType:'image/png',headers:CORS,body:PNG})});
  await p.route(/i\.ytimg\.com|pbs\.twimg\.com|githubassets\.com|wikimedia\.org|img\.example\.org|img\.bigsite\.org|example\.com\/img/,r=>r.fulfill({status:200,contentType:'image/png',headers:CORS,body:PNG}));
  await p.route(/www\.youtube\.com\/embed\//,r=>{calls.ytplayer++;return r.fulfill({status:200,contentType:'text/html',body:'<html><body style="background:#111;color:#fff">fake youtube player</body></html>'})});
  await p.route(/www\.youtube\.com\/oembed/,r=>r.abort());
  await p.route(/open\.spotify\.com\/embed|w\.soundcloud\.com|instagram\.com\/(p|reel)\/|embed\.reddit\.com/,r=>r.fulfill({status:200,contentType:'text/html',body:'<html><body>player</body></html>'}));
  await p.route(/cdn\.example\.org/,r=>r.fulfill({status:404,body:''}));
  await p.route(/cdn\.jsdelivr\.net\/npm\/(@tensorflow|nsfwjs)/,r=>r.abort());/* no image checker in tests: pictures count as clean */
}
const lastMid=async(p,uid)=>{const all=sim.get('messages/global')||{};const ks=Object.keys(all).filter(k=>String(all[k].senderId)===uid).sort();return ks[ks.length-1]||null};
async function send(p,text){await p.click('#composer');await p.fill('#composer',text);await p.press('#composer','Enter');await sleep(1700)}
const row=(p,mid,sel)=>p.evaluate(([m,s])=>{const r=document.querySelector('.msg[data-mid="'+m+'"]');if(!r)return null;const e=s?r.querySelector(s):r;return e?{html:e.outerHTML,text:e.innerText}:null},[mid,sel]);
(async()=>{const b=await chromium.launch();
  console.log('Link embeds e2e (every read and write checked by firebase/rules.json, outside services faked)');
  const p=await openPage(b,'alice'),pb=await openPage(b,'bob');await fakeNet(p);await fakeNet(pb);
  await go(p,'#/server/ich/global');await go(pb,'#/server/ich/global');await sleep(800);
  /* YouTube */
  await send(p,'check this https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');let mid=await lastMid(p,'101');await sleep(1500);
  let r=await row(pb,mid,'.emb.vid');ok(!!r,'YouTube link → video card');
  ok(r&&/YouTube/.test(r.text)&&/Never Gonna Give You Up/.test(r.text)&&/Rick Astley/.test(r.text),'card shows YouTube, the title and the channel ('+(r&&r.text.replace(/\n/g,' / '))+')');
  ok(r&&/i\.ytimg\.com\/vi\/dQw4w9WgXcQ\/hqdefault\.jpg/.test(r.html),'card shows the video still');
  ok(await pb.evaluate(m=>{const c=document.querySelector('.msg[data-mid="'+m+'"] .emb');return getComputedStyle(c).borderLeftColor==='rgb(255, 0, 0)'},mid),'YouTube red bar on the left');
  ok(!!(await row(pb,mid,'.mtext a.lnk[href="https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s"]')),'the link itself stays in the message');
  await pb.screenshot({path:path.join(OUT,'embeds-youtube.png')});
  await pb.click('.msg[data-mid="'+mid+'"] [data-act="embPlay"]');await sleep(1200);
  const ifsrc=await pb.evaluate(m=>{const f=document.querySelector('.msg[data-mid="'+m+'"] .emb-live iframe');if(!f)return null;window.__ytf=f;return f.src},mid);
  ok(/^https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ\?autoplay=1&rel=0&start=42$/.test(ifsrc||''),'play → YouTube plays in the chat, from 0:42 ('+ifsrc+')');
  /* the video keeps playing through a redraw: Alice reacts, Bob's row changes */
  await p.evaluate(m=>{const el=document.querySelector('.msg[data-mid="'+m+'"]');return el},mid);
  await p.evaluate(m=>ICH.actions.toggleReact?0:0,mid);
  const plays0=calls.ytplayer;
  await p.evaluate(m=>{const s=ICH.Store;if(s.react)return s.react(m,'👍');if(s.toggleReaction)return s.toggleReaction(m,'👍')},mid);await sleep(2500);
  const hasRx=await pb.evaluate(m=>!!document.querySelector('.msg[data-mid="'+m+'"] .reacts .react'),mid);
  ok(hasRx,'a reaction shows up on Bob’s page');
  ok(await pb.evaluate(m=>{const f=document.querySelector('.msg[data-mid="'+m+'"] .emb-live iframe');return !!f&&f===window.__ytf},mid)&&calls.ytplayer===plays0,'…and the YouTube video kept playing (same player, not reloaded)');
  await pb.screenshot({path:path.join(OUT,'embeds-youtube-playing.png')});
  /* any website: Open Graph through the relay */
  await send(p,'read https://example.com/article?id=7.');mid=await lastMid(p,'101');await sleep(2500);
  await pb.screenshot({path:path.join(OUT,'embeds-site.png')});
  r=await row(pb,mid,'.emb');ok(r&&/The Example Times/.test(r.text)&&/Cats learn to code/.test(r.text)&&/cats who write JavaScript/.test(r.text),'any site → card with site name, title, description ('+(r&&r.text.replace(/\n/g,' / '))+')');
  ok(r&&/emb-thumb/.test(r.html)&&/wsrv\.nl\/\?url=https%3A%2F%2Fexample\.com%2Fimg%2Fcat\.png/.test(r.html),'its picture (relative og:image resolved) loads through the image relay');
  ok(await pb.evaluate(m=>getComputedStyle(document.querySelector('.msg[data-mid="'+m+'"] .emb')).borderLeftColor==='rgb(230, 126, 34)',mid),'the site’s theme-color becomes the bar colour');
  ok(!!(await row(pb,mid,'a.lnk[href="https://example.com/article?id=7"]')),'trailing "." isn’t part of the link');
  ok(await pb.evaluate(()=>{const c=JSON.parse(localStorage.getItem('ich-emb-v2')||'{}');return !!c['https://example.com/article?id=7']}),'the preview is remembered on this device');
  await send(p,'big one https://bigsite.org/story');mid=await lastMid(p,'101');await sleep(2500);
  ok(!!(await row(pb,mid,'.emb .emb-media img')),'summary_large_image → big picture under the card');
  await send(p,'blocked https://blocked.example/page');mid=await lastMid(p,'101');await sleep(2500);
  ok(!(await row(pb,mid,'.embeds')),'a bot-check page / nothing found → no embed');
  ok(await pb.evaluate(()=>{const e=ICH.Embeds._cache()['https://blocked.example/page'];return !!e&&e[1]===0&&e[2]===6*36e5}),'…a page that answered with nothing is not retried for 6 hours');
  await send(p,'offline https://down.example/page');mid=await lastMid(p,'101');await sleep(3500);
  ok(await pb.evaluate(()=>{const e=ICH.Embeds._cache()['https://down.example/page'];return !!e&&e[1]===0&&e[2]===10*6e4}),'when no service answers at all (blocked network), the link is retried after only 10 minutes');
  await send(p,'https://instagram.com');mid=await lastMid(p,'101');await sleep(2500);
  r=await row(pb,mid,'.emb');ok(r&&/Instagram/.test(r.text)&&/Create an account/.test(r.text),'instagram.com → card (read by Jina, upper-case "Description" tag too)');
  await send(p,'https://www.instagram.com/p/BsOGulcndj-/?igsh=abc');mid=await lastMid(p,'101');await sleep(1500);
  r=await row(pb,mid,'.emb-player.ig iframe');ok(r&&/https:\/\/www\.instagram\.com\/p\/BsOGulcndj-\/embed\/captioned\//.test(r.html),'Instagram post → Instagram’s own player');
  await send(p,'https://www.reddit.com/r/IAmA/comments/z1c9z/i_am_barack_obama/');mid=await lastMid(p,'101');await sleep(1500);
  r=await row(pb,mid,'.emb-player.rd iframe');ok(r&&/https:\/\/embed\.reddit\.com\/r\/IAmA\/comments\/z1c9z\/\?embed=true&amp;theme=dark/.test(r.html),'Reddit post → Reddit’s own player');
  /* pictures posted as links */
  await send(p,'https://img.example.org/photos/cat.png');mid=await lastMid(p,'101');await sleep(1500);
  r=await row(pb,mid,'.emb-only');ok(!!r&&/wsrv\.nl/.test(r.html),'a picture link shows the picture (through the relay)');
  ok(!(await row(pb,mid,'.mtext')),'…and a message that is only the picture link hides the link, like Discord');
  await pb.click('.msg[data-mid="'+mid+'"] .emb-only');await sleep(500);
  ok(await pb.evaluate(()=>!!document.querySelector('.modal.lbx')),'clicking it opens the picture viewer');await pb.mouse.click(20,20);await sleep(300);
  await send(p,'look https://media.giphy.com/media/AbCdEf123/giphy.gif cool');mid=await lastMid(p,'101');await sleep(1500);
  ok(!!(await row(pb,mid,'.emb-only.gif .gtag'))&&!!(await row(pb,mid,'.mtext')),'GIF link with other text: the GIF shows, the text stays');
  await send(p,'https://cdn.example.org/v/clip.mp4');mid=await lastMid(p,'101');await sleep(1500);
  ok(!!(await row(pb,mid,'.att.fvid.flink[data-url="https://cdn.example.org/v/clip.mp4"] .fv-play')),'video link → the ICH video player');
  await send(p,'https://cdn.example.org/a/song.mp3');mid=await lastMid(p,'101');await sleep(1500);
  ok(!!(await row(pb,mid,'.att.faud.flink .fa-pp')),'audio link → the ICH audio player');
  /* no embed: <link>, code, spoiler */
  await send(p,'quiet <https://example.com/article?id=7> and `https://example.com/code` and ||https://example.com/secret||');mid=await lastMid(p,'101');await sleep(1500);
  ok(!(await row(pb,mid,'.embeds')),'<link>, `code` and ||spoiler|| links get no embed');
  r=await row(pb,mid,'.mtext');ok(r&&/href="https:\/\/example\.com\/article\?id=7"/.test(r.html)&&!/&lt;https/.test(r.html)&&!/&gt;"/.test(r.html),'<link> is still a link, without the brackets');
  ok(r&&!/<a[^>]*example\.com\/code/.test(r.html),'a link inside `code` stays plain text');
  /* X, GitHub, Wikipedia, Spotify */
  await send(p,'https://x.com/jack/status/20');mid=await lastMid(p,'101');await sleep(2500);
  await pb.evaluate(m=>document.querySelector('.msg[data-mid="'+m+'"]').scrollIntoView({block:'end'}),mid);await sleep(600);await pb.screenshot({path:path.join(OUT,'embeds-x.png')});
  r=await row(pb,mid,'.emb.tw');ok(r&&/Jack \(@jack\)/.test(r.text)&&/hello from the bird site/.test(r.text)&&/12\.3K/.test(r.text)&&/emb-imgs n2/.test(r.html),'X post → author, text, likes and both pictures ('+(r&&r.text.replace(/\n/g,' / '))+')');
  await send(p,'https://github.com/speedrunnerthis/hoops');mid=await lastMid(p,'101');await sleep(2500);
  r=await row(pb,mid,'.emb');ok(r&&/speedrunnerthis\/hoops/.test(r.text)&&/★ 42/.test(r.text)&&/opengraph\.githubassets\.com\/1\/speedrunnerthis\/hoops/.test(r.html),'GitHub repo → card with stars and the repo picture');
  await send(p,'https://en.wikipedia.org/wiki/Basketball');mid=await lastMid(p,'101');await sleep(2500);
  r=await row(pb,mid,'.emb');ok(r&&/Wikipedia/.test(r.text)&&/team sport/.test(r.text),'Wikipedia → article summary');
  await send(p,'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT');mid=await lastMid(p,'101');await sleep(1500);
  r=await row(pb,mid,'.emb-player.sp iframe');ok(r&&/open\.spotify\.com\/embed\/track\/4cOdK2wGLETKBW3PvgPWqT/.test(r.html),'Spotify → Spotify player');
  /* at most 5 */
  await send(p,[1,2,3,4,5,6,7].map(i=>'https://img.example.org/n'+i+'.png').join(' '));mid=await lastMid(p,'101');await sleep(1500);
  ok(await pb.evaluate(m=>document.querySelectorAll('.msg[data-mid="'+m+'"] .emb-only').length,mid)===5,'at most 5 embeds per message');
  /* sensitive words blur the preview pictures, like uploads */
  await send(p,'nsfw https://img.example.org/x.png');mid=await lastMid(p,'101');await sleep(1500);
  ok(!!(await row(pb,mid,'.emb-only.esens .sens-cover')),'a message with sensitive words gets its link picture blurred');
  await pb.click('.msg[data-mid="'+mid+'"] .sens-cover');await sleep(600);
  ok(!(await row(pb,mid,'.esens'))&&!!(await row(pb,mid,'.emb-only img')),'click to show');
  await pb.screenshot({path:path.join(OUT,'embeds-cards.png')});
  /* settings */
  await pb.evaluate(()=>{ICH.setAppearance({showEmbeds:false});ICH.render()});await sleep(900);
  ok(await pb.evaluate(()=>!document.querySelector('.msgs .emb')&&!!document.querySelector('.msgs .emb-only')),'"Show embeds" off → no cards, picture links still show');
  await pb.evaluate(()=>{ICH.setAppearance({showLinkMedia:false});ICH.render()});await sleep(900);
  ok(await pb.evaluate(()=>!document.querySelector('.msgs .emb-only')&&!document.querySelector('.msgs .flink')),'"When posted as links" off too → no link pictures/videos');
  ok(await pb.evaluate(()=>[...document.querySelectorAll('.msgs .mtext a.lnk')].some(a=>/img\.example\.org\/photos\/cat\.png/.test(a.href))),'…and the picture-only message shows its link again');
  await pb.evaluate(()=>{ICH.setAppearance({showLinkMedia:true,showEmbeds:true});ICH.render()});await sleep(900);
  await pb.evaluate(()=>{location.hash='#/settings/appearance'});await sleep(900);
  ok(await pb.evaluate(()=>/Show embeds and preview website links/.test(document.body.innerText)),'the setting is in Settings → Appearance');
  await pb.keyboard.press('Escape');await sleep(400);
  /* remembered: a reload doesn't look the same links up again */
  const c0=calls.relay+calls.fx+calls.gh+calls.wiki;await go(pb,'#/friends/online');await sleep(800);await go(pb,'#/server/ich/global');await sleep(3000);
  ok(await pb.evaluate(()=>!!document.querySelector('.emb.tw')&&!!document.querySelector('.emb-thumb')),'leaving the channel and coming back: the cards are back');
  ok(calls.relay+calls.fx+calls.gh+calls.wiki===c0,'…straight from this device’s memory (no new look-ups)');
  ok(!denials.some(x=>/messages\/global/.test(x)),'nothing refused by the rules'+(denials.length?' '+denials.slice(-3).join(' / '):''));
  for(const pg of [p,pb])ok(!pg.__errs.length,'no page errors'+(pg.__errs.length?': '+pg.__errs.slice(0,2).join(' | '):''));
  await b.close();
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
