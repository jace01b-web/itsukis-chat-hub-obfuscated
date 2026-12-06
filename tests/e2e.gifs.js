/* tests/e2e.gifs.js - v1.15.3 the viewer (no close button, click off, Download) and GIF Favorites, end to end on the fake Firebase
 * goes through the real firebase/rules.json (tests/rulesim.js), so anything the rules would refuse fails here too.
 *   python3 -m http.server 8123   (in the site folder)      then:   NODE_PATH=$(npm root -g) node tests/e2e.gifs.js */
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
const GIF=Buffer.from('R0lGODlhAgACAPABAP8AAP///yH5BAAKAAAAIf8LTkVUU0NBUEUyLjADAQAAACwAAAAAAgACAAACAoRRADs=','base64');
/* GIPHY (no internet here): a fake search API and fake GIF pictures */
async function fakeGiphy(p){const item=(id,t)=>({id,title:t,images:{fixed_width:{url:'https://media1.giphy.com/media/'+id+'/200w.gif',width:'200',height:'150'},downsized_medium:{url:'https://media1.giphy.com/media/'+id+'/giphy.gif',width:'480',height:'360'}}});
  await p.route(/api\.giphy\.com/,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({data:[item('AAAAAAA1','cat dance'),item('BBBBBBB2','dog wave'),item('CCCCCCC3','frog')]})}));
  await p.route(/giphy\.com\/media\//,r=>r.fulfill({status:200,contentType:'image/gif',headers:{'access-control-allow-origin':'*'},body:GIF}))}
const favs=id=>{const v=(sim.get('ich2/prefs/'+id+'/gifFavs')||{}).value;return Array.isArray(v)?v:v?Object.values(v):[]};
(async()=>{const b=await chromium.launch();
  console.log('Viewer + GIF Favorites e2e (every read and write checked by firebase/rules.json)');
  const p=await openPage(b,'alice'),pb=await openPage(b,'bob');await fakeGiphy(p);await fakeGiphy(pb);
  /* Alice uploads a GIF */
  await go(p,'#/server/ich/global');await sleep(800);
  await p.setInputFiles('#fileIn',[{name:'party.gif',mimeType:'image/gif',buffer:GIF}]);await sleep(1200);
  await p.focus('#composer');await p.press('#composer','Enter');await sleep(5000);
  const up=Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===101&&m.files).pop()||{},fid=(Object.values(up.files||{})[0]||{}).url.slice(6);
  ok(/^[A-Za-z0-9_-]{20}$/.test(fid),'Alice’s GIF is uploaded');
  /* Bob: the star on the uploaded GIF */
  await go(pb,'#/server/ich/global');await sleep(2500);
  const box='.fgif[data-fid="'+fid+'"]';
  await pb.hover(box);await sleep(200);
  ok(await pb.$eval(box+' .gfav',e=>getComputedStyle(e).opacity==='1'&&!e.classList.contains('on')),'hovering a GIF shows the star (not favorited yet)');
  await pb.click(box+' .gfav');await sleep(1500);await pb.hover(box);await sleep(200);await pb.screenshot({path:path.join(OUT,'gifs-star.png')});
  ok(favs(102).some(x=>x.k==='f:'+fid&&x.f===fid),'star → saved to ich2/prefs/102/gifFavs (rules allow it)');
  ok(await pb.$eval(box+' .gfav',e=>e.classList.contains('on')),'the star lights up');
  ok(!(await pb.evaluate(()=>!!document.querySelector('.lbx'))),'pressing the star doesn’t open the viewer');
  /* the viewer */
  await pb.click(box+' img');await sleep(500);
  ok(await pb.evaluate(()=>!!document.querySelector('.modal.lbx')&&!document.querySelector('.modal.lbx .modal-x')),'viewer opens with no X button');
  ok(await pb.evaluate(()=>{const s=document.querySelector('.lbx .gstar');return !!s&&s.classList.contains('on')}),'viewer shows the star (on)');
  ok(await pb.evaluate(()=>(document.querySelector('.lbx .lbx-name')||{}).textContent==='party.gif'),'viewer shows the file name');
  await pb.screenshot({path:path.join(OUT,'gifs-viewer.png')});await pb.click('.lbx .lbx-media img');await sleep(300);
  ok(await pb.evaluate(()=>!!document.querySelector('.modal.lbx')),'clicking the GIF itself keeps it open');
  let dl=pb.waitForEvent('download',{timeout:8000}).catch(()=>null);await pb.click('.lbx [data-lbxdl]');let d=await dl;
  ok(d&&d.suggestedFilename()==='party.gif'&&fs.readFileSync(await d.path()).equals(GIF),'Download saves the GIF, byte for byte');
  await pb.mouse.click(20,20);await sleep(400);
  ok(!(await pb.evaluate(()=>!!document.querySelector('.modal.lbx'))),'clicking off closes the viewer');
  await pb.click(box+' img');await sleep(400);const bb=await pb.$eval('.lbx-bar',e=>{const r=e.getBoundingClientRect();return {x:r.left+4,y:r.top+r.height/2}});
  await pb.mouse.click(bb.x,bb.y);await sleep(400);ok(!(await pb.evaluate(()=>!!document.querySelector('.modal.lbx'))),'clicking the empty part of the bar closes it too');
  await pb.click(box+' img');await sleep(400);await pb.keyboard.press('Escape');await sleep(300);ok(!(await pb.evaluate(()=>!!document.querySelector('.modal.lbx'))),'Esc closes it');
  /* pictures use the same viewer, with Download */
  await pb.evaluate(g=>ICH.Viewer.open({src:'data:image/gif;base64,'+g,kind:'image',name:'image'}),GIF.toString('base64'));await sleep(300);
  ok(await pb.evaluate(()=>!!document.querySelector('.modal.lbx [data-lbxdl]')&&!document.querySelector('.modal.lbx .gstar')),'pictures: Download, no star');
  dl=pb.waitForEvent('download',{timeout:8000}).catch(()=>null);await pb.click('.lbx [data-lbxdl]');d=await dl;ok(d&&d.suggestedFilename()==='image.gif','pictures download with a sensible name');
  await pb.mouse.click(20,20);await sleep(300);
  /* the GIF picker: Favorites tile, a star on GIPHY results */
  await pb.click('[data-act="picker"][data-tab="gif"]');await sleep(1500);
  await pb.screenshot({path:path.join(OUT,'gifs-picker-home.png')});ok(await pb.evaluate(()=>{const g=document.querySelector('.expick .ex-grid.gifs');return !!g&&g.firstElementChild.classList.contains('gfav-tile')&&g.querySelectorAll('.gphy').length===3}),'picker: Favorites tile first, then GIPHY results');
  const nB=()=>Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===102).length,n0=nB();
  await pb.hover('.gphy[data-gphy="BBBBBBB2"]');await pb.click('.gphy[data-gphy="BBBBBBB2"] .gfav');await sleep(1200);
  ok(favs(102).some(x=>x.k==='g:BBBBBBB2'&&/giphy\.com/.test(x.u)),'picker: starring a GIPHY result favorites it');
  ok(await pb.evaluate(()=>!!document.querySelector('.expick')),'picker: starring didn’t send it or close the picker');
  ok(nB()===n0,'…and nothing was sent');
  await pb.click('.gfav-tile');await sleep(800);
  await sleep(1200);await pb.screenshot({path:path.join(OUT,'gifs-favs.png')});ok(await pb.evaluate(()=>document.querySelectorAll('.ex-grid[data-favs] .gfv').length===2),'Favorites shows both (newest first)');
  ok(await pb.evaluate(()=>document.querySelector('.ex-grid[data-favs] .gfv').dataset.gfsend==='g:BBBBBBB2'),'…newest first');
  await sleep(1500);ok(await pb.evaluate(f=>{const t=document.querySelector('.gfv[data-gffid="'+f+'"]');return !!t&&t.classList.contains('ready')},fid),'the uploaded favorite shows its GIF');
  /* send the uploaded favorite */
  await pb.click('.gfv[data-gffid="'+fid+'"]');await sleep(3500);
  let mine=Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===102).pop()||{};let f0=Object.values(mine.files||{})[0]||{};
  ok(f0.url==='ich2f:'+fid&&f0.kind==='gif'&&/(^|,)r:1(,|$)/.test(f0.preview||''),'sending an uploaded favorite reuses the file, marked r:1 ('+JSON.stringify(f0)+')');
  ok(!denials.some(x=>/messages\/global|prefs/.test(x)),'nothing refused by the rules'+(denials.length?' '+denials.slice(-3).join(' / '):''));
  /* Bob deletes that message: Alice's file stays */
  const bmid=await pb.evaluate(()=>ICH.Store.messages('global').filter(x=>x.authorId==='102'&&(x.attach||[]).some(a=>a.fid)).pop().id);
  ok(await pb.evaluate(id=>!!ICH.IDB.get('messages',id).attach[0].re,bmid),'the copy knows the file isn’t its own');
  await pb.evaluate(id=>ICH.IDB.del('messages',id),bmid);await sleep(3000);
  ok(!!sim.get('ich2/files/'+fid+'/m'),'deleting the copy keeps Alice’s original file');
  /* send the GIPHY favorite, open it in the viewer */
  await pb.click('[data-act="picker"][data-tab="gif"]');await sleep(1200);await pb.click('.gfav-tile');await sleep(500);await pb.click('.gfv[data-gfsend="g:BBBBBBB2"]');await sleep(2500);
  mine=Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===102).pop()||{};f0=Object.values(mine.files||{})[0]||{};
  ok(/^https:\/\/media1\.giphy\.com\/media\/BBBBBBB2\//.test(f0.url||''),'sending a GIPHY favorite sends its link');
  await sleep(800);const gsel='.gifimg[data-mk]';
  ok(await pb.evaluate(s=>{const g=[...document.querySelectorAll(s)].pop();return !!g&&g.querySelector('.gfav.on')},gsel),'GIPHY GIF in chat has its star lit');
  await pb.evaluate(s=>[...document.querySelectorAll(s)].pop().querySelector('img').click(),gsel);await sleep(400);
  ok(await pb.evaluate(()=>!!document.querySelector('.modal.lbx .gstar.on')),'GIPHY GIFs open in the viewer, with the star');
  dl=pb.waitForEvent('download',{timeout:8000}).catch(()=>null);await pb.click('.lbx [data-lbxdl]');d=await dl;ok(d&&/\.gif$/.test(d.suggestedFilename())&&fs.readFileSync(await d.path()).equals(GIF),'GIPHY GIF downloads ('+(d&&d.suggestedFilename())+')');
  await pb.click('.lbx .gstar');await sleep(1200);ok(!favs(102).some(x=>x.k==='g:BBBBBBB2'),'un-starring in the viewer removes it');
  ok(await pb.evaluate(s=>![...document.querySelectorAll(s)].pop().querySelector('.gfav.on'),gsel),'…and the chat star turns off too');
  await pb.mouse.click(20,20);await sleep(300);
  /* the favorites follow the account: Alice's page has none; a second page for Bob sees his */
  ok(favs(101).length===0&&await p.evaluate(()=>ICH.GifFavs.list().length===0),'favorites are per account');
  ok(await pb.evaluate(()=>ICH.GifFavs.list().length)===1,'Bob still has 1 favorite');
  /* a deleted favorite: sending it removes it instead */
  await p.evaluate(()=>{const m=ICH.Store.messages('global').filter(x=>x.authorId==='101'&&(x.attach||[]).some(a=>a.fid)).pop();ICH.IDB.del('messages',m.id)});await sleep(3500);
  ok(!sim.get('ich2/files/'+fid+'/m'),'Alice deleting her message deletes her file');
  await pb.evaluate(f=>{ICH.Files.cachedMeta(f);},fid);
  await pb.click('[data-act="picker"][data-tab="gif"]');await sleep(1200);await pb.click('.gfav-tile');await sleep(600);
  await pb.evaluate(()=>{});const before=Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===102).length;
  await pb.click('.gfv[data-gffid="'+fid+'"]');await sleep(2000);
  const ICH_hasFid=await pb.evaluate(f=>ICH.GifFavs.list().some(x=>x.f===f),fid);
  const after=Object.values(sim.get('messages/global')||{}).filter(m=>m.senderId===102).length;
  ok(after===before,'a deleted favorite isn’t sent');ok(/deleted/i.test(await toasts(pb))&&!ICH_hasFid,'…it says so and drops it from Favorites');
  await pb.screenshot({path:path.join(OUT,'gifs-picker.png')}).catch(()=>{});
  for(const pg of [p,pb])ok(!pg.__errs.length,'no page errors'+(pg.__errs.length?': '+pg.__errs.slice(0,2).join(' | '):''));
  await b.close();
  console.log('\n'+pass+' passed, '+fail+' failed');if(fail){console.log(fails.join('\n'));process.exit(1)}process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
