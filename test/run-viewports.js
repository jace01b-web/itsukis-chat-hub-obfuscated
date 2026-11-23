/* test/run-viewports.js  (v54.11.1)
 *
 *     node test/build-harness.js && node -r ./test/_pwbrowser.js test/run-viewports.js
 *     SHOTS=/some/dir  ... also writes a screenshot of every screen at every width
 *
 * The real app (test/harness.html, fake database) at the ten widths the release brief lists,
 * on the screens v54.11 added or rebuilt plus the core ones. For each it checks things a person
 * would notice, not pixels:
 *   - the page never scrolls sideways (nothing wider than the window),
 *   - the controls that matter on that screen are inside the window AND are what a tap at their
 *     centre would actually hit (not covered by another layer),
 *   - an open dialog fits inside the window,
 *   - no page errors.
 */
const {chromium}=require('playwright');
const path=require('path'),fs=require('fs');
const BASE=require('./seed.js');

let fails=0,checks=0;
const ok=(name,cond,extra)=>{checks++;if(!cond)fails++;if(!cond||process.env.VERBOSE)console.log((cond?'  PASS  ':'  FAIL  ')+name+(cond?'':'   <- '+JSON.stringify(extra).slice(0,300)));};
const SHOTS=process.env.SHOTS||'';
if(SHOTS)fs.mkdirSync(SHOTS,{recursive:true});

const WIDTHS=[[320,640],[360,740],[390,844],[430,932],[768,1024],[820,1180],[900,1100],[1280,800],[1440,900],[1920,1080]];

function mkSeed(){
  const s=JSON.parse(JSON.stringify(BASE));
  const NOW=Date.now();
  [1,2,3,4,5].forEach(i=>{s.tosAccepted[i]={v:6,at:NOW}});
  s.rulesAgreed={1:{v:99,at:NOW},2:{v:99,at:NOW},3:{v:99,at:NOW}};
  s.friends={1:{2:true,3:true,4:true},2:{1:true},3:{1:true},4:{1:true}};
  s.friendRequests={1:{5:{at:NOW-5000,msg:'hey! met you in #general, want to be friends?'}}};
  s.dmMembers={dm_1_2:{1:true,2:true},dm_1_3:{1:true,3:true}};
  s.messages.dm_1_3={a:{senderId:3,text:'newest conversation',at:NOW-60000,pings:[],images:[]}};
  s.activity={3:{kind:'playing',name:'A game with a rather long name that needs to truncate',at:NOW-1000}};
  s.onlineUsers=Object.assign({},s.onlineUsers||{},{1:true,2:true,3:true});
  return s;
}

async function boot(ctx,signedIn){
  const page=await ctx.newPage();
  const errs=[];page.on('pageerror',e=>errs.push(e.message));
  page.on('dialog',d=>d.dismiss());
  await page.goto('file://'+path.join(__dirname,'harness.html')+'?manual',{waitUntil:'domcontentloaded'});
  await page.evaluate(([s,signed])=>{
    try{localStorage.clear()}catch(_){}
    window.__FAKE.seed(s);
    ['suki','vlad','jace','mina','ghost'].forEach((n,i)=>window.__FAKE.account(n+'@itsuki.local','pw123456','uid'+(i+1)));
    if(signed)window.__FAKE.signIn('suki@itsuki.local');
    window.__APP_START();
  },[mkSeed(),signedIn]);
  if(signedIn)await page.waitForFunction(()=>!!document.querySelector('#dlRail'),null,{timeout:45000});
  else await page.waitForFunction(()=>{const a=document.getElementById('authPage');return a&&!a.classList.contains('hidden')},null,{timeout:45000});
  await page.waitForTimeout(900);
  return {page,errs};
}

/* in the page: is this element on screen and actually the thing a tap at its centre reaches? */
const PROBE=([sels,scroll])=>{
  const out={overflowX:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-window.innerWidth,missing:[],off:[],covered:[]};
  sels.forEach(sel=>{
    const el=[...document.querySelectorAll(sel)].find(e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'});
    if(!el){out.missing.push(sel);return}
    /* inside a scrolling dialog/list a person scrolls to reach it - do the same */
    if(scroll)try{el.scrollIntoView({block:'nearest',inline:'nearest'})}catch(_){}
    const r=el.getBoundingClientRect();
    if(r.left<-1||r.right>window.innerWidth+1||r.top<-1||r.bottom>window.innerHeight+1){out.off.push(sel+' '+Math.round(r.left)+','+Math.round(r.top)+' '+Math.round(r.width)+'x'+Math.round(r.height));return}
    const x=Math.min(window.innerWidth-1,Math.max(0,r.left+r.width/2)),y=Math.min(window.innerHeight-1,Math.max(0,r.top+r.height/2));
    const hit=document.elementFromPoint(x,y);
    if(!hit||!(hit===el||el.contains(hit)||hit.contains(el)))out.covered.push(sel+' <- '+(hit?hit.tagName.toLowerCase()+(hit.id?'#'+hit.id:'')+'.'+String(hit.className).split(' ')[0]:'nothing'));
  });
  const m=document.querySelector('#modalRoot .dmodal, #modalRoot .modal, #modalRoot [role=dialog]');
  if(m){const r=m.getBoundingClientRect();out.modal={l:Math.round(r.left),r:Math.round(r.right),w:Math.round(r.width),fits:r.left>=-1&&r.right<=window.innerWidth+1}}
  return out;
};

const SCREENS=[
  {name:'sign-in',signed:false,go:async()=>{},need:['#inId','#inPw','#formIn button[type=submit]']},
  {name:'ICH #general',signed:true,go:async p=>{await p.evaluate(()=>{window.__T.DiscordShell.openServer('ich')})},need:['#msgIn','#sendBtn']},
  {name:'Friends',signed:true,go:async p=>{await p.evaluate(()=>{window.__T.DiscordShell.openFriendsTab('online');window.__T.openChat('dms');window.__T.view.dmView='friends';window.__T.view.roomKey=null;window.__T.renderChat()})},need:['#frAdd']},
  {name:'Friends - Pending (with note)',signed:true,go:async p=>{await p.evaluate(()=>{window.__T.DiscordShell.openFriendsTab('pending');window.__T.openChat('dms');window.__T.view.dmView='friends';window.__T.view.roomKey=null;window.__T.renderChat()})},need:['.dl-fr-row .dl-fr-act']},
  {name:'Add Friend',signed:true,go:async p=>{await p.evaluate(()=>{window.__T.DiscordShell.openAddFriendPage()})},need:['#afName','#afSend']},
  {name:'Nitro Home',signed:true,go:async p=>{await p.evaluate(()=>{window.__T.openChat('dms');window.__T.view.dmView='nitro';window.__T.view.roomKey=null;window.__T.renderChat()})},need:['.nh-page .nh-btn']},
  {name:'DM conversation',signed:true,go:async p=>{await p.evaluate(()=>{window.__T.openChat('dms');window.__T.view.dmView='chat';window.__T.selectRoom('dm_1_3')})},need:['#msgIn','#sendBtn']},
  {name:'Create Your Server',signed:true,scroll:true,go:async p=>{await p.evaluate(()=>{window.__T.openAddServer()})},need:['[data-tpl="own"]','[data-tpl="club"]','[data-join]']},
  {name:'Customize Your Server (template)',signed:true,scroll:true,go:async p=>{await p.evaluate(()=>{window.__T.openCreateServer('study')})},need:['#csName']},
  {name:'Settings',signed:true,go:async p=>{await p.evaluate(()=>{window.__T.openSettings()})},need:[]}
];

(async()=>{
  const browser=await chromium.launch();
  for(const [w,h] of WIDTHS){
    console.log('\n--- '+w+'x'+h+' '+'-'.repeat(40));
    const isPhone=w<=430;
    const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:isPhone,isMobile:isPhone});
    let signed=null,signedOut=null;
    for(const sc of SCREENS){
      let b;
      if(sc.signed){if(!signed)signed=await boot(ctx,true);b=signed}
      else{if(!signedOut)signedOut=await boot(ctx,false);b=signedOut}
      const {page,errs}=b;
      try{
        await page.evaluate(()=>{const m=document.getElementById('modalRoot');if(m)m.innerHTML='';try{window.__T.closeNav&&window.__T.closeNav()}catch(_){} });
        await sc.go(page);await page.waitForTimeout(450);
        const r=await page.evaluate(PROBE,[sc.need,!!sc.scroll]);
        const tag=w+'px '+sc.name;
        ok(tag+': no sideways scrolling',r.overflowX<=1,r.overflowX);
        ok(tag+': key controls present',!r.missing.length,r.missing);
        ok(tag+': key controls inside the window',!r.off.length,r.off);
        ok(tag+': key controls not covered by another layer',!r.covered.length,r.covered);
        if(r.modal)ok(tag+': the dialog fits the window',r.modal.fits,r.modal);
        if(SHOTS)await page.screenshot({path:path.join(SHOTS,String(w).padStart(4,'0')+'-'+sc.name.replace(/[^a-z0-9]+/gi,'_')+'.png')});
      }catch(e){ok(w+'px '+sc.name+': screen opened',false,String(e.message||e))}
      ok(w+'px '+sc.name+': no page errors',!errs.length,errs.slice(0,3));
      errs.length=0;
    }
    await ctx.close();
  }
  await browser.close();
  console.log('\nchecks run: '+checks+'   passed: '+(checks-fails)+'   FAILED: '+fails);
  process.exit(fails?1:0);
})();
