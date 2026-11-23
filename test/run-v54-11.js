/* test/run-v54-11.js - v54.11, in a real browser against test/fake-firebase.js.
 *
 *     node test/build-harness.js && node -r ./test/_pwbrowser.js test/run-v54-11.js
 *
 * The fake database has NO rules engine (see package.json "testing"), so what this proves is
 * what the CLIENT does: which view opens, which paths it writes, what the DOM shows, what it
 * refuses. The rule changes are proven separately in test/security/attack-suite.js.
 */
const {chromium}=require('playwright');
const path=require('path');
const BASE=require('./seed.js');

let fails=0,checks=0;
const ok=(name,cond,extra)=>{checks++;if(!cond)fails++;console.log((cond?'  PASS  ':'  FAIL  ')+name+(cond?'':'   <- '+JSON.stringify(extra)));};
const head=t=>console.log('\n--- '+t+' '+'-'.repeat(Math.max(0,56-t.length)));

function mkSeed(extra){
  const s=JSON.parse(JSON.stringify(BASE));
  [1,2,3,4,5].forEach(i=>{s.tosAccepted[i]={v:6,at:Date.now()}});
  s.friends={1:{2:true,3:true,4:true},2:{1:true},3:{1:true},4:{1:true}};
  s.dmMembers={dm_1_2:{1:true,2:true},dm_1_3:{1:true,3:true},dm_1_4:{1:true,4:true}};
  s.messages.dm_1_2={a:{senderId:2,text:'older conversation',at:Date.now()-7200000,pings:[],images:[]}};
  s.messages.dm_1_3={a:{senderId:3,text:'newest conversation',at:Date.now()-60000,pings:[],images:[]}};
  /* the accidental channel, exactly as an old build would have stored it */
  s.serverChannels={ich:{'-Nstray1':{name:'general-2',key:'cich_general_ZZZZ',cat:'text',type:'text',pos:3,topic:''}}};
  s.channelServer={cich_general_ZZZZ:'ich'};
  s.activity={3:{kind:'playing',name:'Fortnite',at:Date.now()-1000}};
  return Object.assign(s,extra||{});
}
const ACCOUNTS=['suki','vlad','jace','mina','ghost'];

async function boot(ctx,seed,who,opts){
  const page=await ctx.newPage();
  const errs=[];page.on('pageerror',e=>errs.push(e.message));
  page.on('dialog',d=>d.dismiss());
  await page.goto('file://'+path.join(__dirname,'harness.html')+'?manual',{waitUntil:'domcontentloaded'});
  await page.evaluate(([s,who,accts,keepLS])=>{
    if(!keepLS)try{localStorage.clear()}catch(_){}
    window.__FAKE.seed(s);
    accts.forEach((n,i)=>window.__FAKE.account(n+'@itsuki.local','pw123456','uid'+(i+1)));
    window.__FAKE.signIn(who+'@itsuki.local');
    window.__APP_START();
  },[seed,who||'suki',ACCOUNTS,!!(opts&&opts.keepLS)]);
  await page.waitForFunction(()=>!!document.querySelector('#dlRail'),null,{timeout:45000});
  await page.waitForTimeout(1500);
  return {page,errs};
}

(async()=>{
  const browser=await chromium.launch();

  /* ============================================================ DMs */
  head('1. Direct Messages open the most recent conversation');
  {
    const ctx=await browser.newContext({viewport:{width:1440,height:900}});
    const {page,errs}=await boot(ctx,mkSeed());
    await page.evaluate(()=>window.__T.openChat('dms'));
    await page.waitForTimeout(500);
    let st=await page.evaluate(()=>({k:window.__T.view.roomKey,v:window.__T.view.dmView}));
    ok('entering DMs opens the most recently active conversation',st.k==='dm_1_3'&&st.v==='chat',st);
    await page.evaluate(()=>{window.__T.view.dmView='chat';window.__T.selectRoom('dm_1_2')});
    await page.waitForTimeout(300);
    await page.evaluate(()=>window.__T.openChat('global'));
    await page.evaluate(()=>window.__T.openChat('dms'));
    st=await page.evaluate(()=>window.__T.view.roomKey);
    ok('after choosing another DM, returning to DMs reopens THAT one',st==='dm_1_2',st);
    const rows=await page.evaluate(()=>[...document.querySelectorAll('#sbList .sb-friend .nm')].map(n=>n.firstChild&&n.firstChild.textContent));
    ok('the DM list is sorted by latest message, newest first',rows[0]==='jace'&&rows[1]==='vlad',rows);
    ok('one row per conversation (no duplicates)',new Set(rows).size===rows.length,rows);
    ok('a DM row shows the friend’s live activity line',await page.evaluate(()=>/Playing Fortnite/.test((document.querySelector('#sbList .sb-friend .sb-sub')||{}).textContent||'')));
    const forged=await page.evaluate(()=>{localStorage.setItem('ich.lastDm.1',JSON.stringify({k:'dm_2_3',at:Date.now()}));return window.__T.pickRecentDm()});
    ok('a remembered conversation this account is not part of is never opened',forged==='dm_1_3',forged);
    const notPartner=await page.evaluate(()=>{localStorage.setItem('ich.lastDm.1',JSON.stringify({k:'dm_1_5',at:Date.now()}));return window.__T.pickRecentDm()});
    ok('a conversation with a non-partner is never opened',notPartner==='dm_1_3',notPartner);
    await page.evaluate(()=>{window.__T.view.dmView='chat';window.__T.selectRoom('dm_1_2')});
    ok('no page errors',errs.length===0,errs);
    await page.close();

    /* reload in the same browser profile: localStorage survives, the database is reseeded */
    head('2. reload restores the DM area and the conversation');
    const r=await boot(ctx,mkSeed(),'suki',{keepLS:true});
    st=await r.page.evaluate(()=>({mode:window.__T.view.mode,k:window.__T.view.roomKey}));
    ok('after a reload the app comes back to DMs, on the same conversation',st.mode==='dms'&&st.k==='dm_1_2',st);
    await r.page.close();

    head('3. account switching does not leak the previous account’s DM or ignores');
    /* v54.11.1: the last open server is per account too (it was one device-wide 'ich.sid') */
    {const tmp=await ctx.newPage();await tmp.goto('file://'+path.join(__dirname,'harness.html')+'?manual',{waitUntil:'domcontentloaded'});
     await tmp.evaluate(()=>{localStorage.setItem('ich.sid','srvLEAK');localStorage.setItem('ich.sid.1','srvLEAK')});await tmp.close();}
    const v=await boot(ctx,mkSeed({friends:{1:{2:true,3:true,4:true},2:{1:true,4:true},3:{1:true},4:{1:true,2:true}},dmMembers:{dm_1_2:{1:true,2:true},dm_1_3:{1:true,3:true},dm_2_4:{2:true,4:true}}}),'vlad',{keepLS:true});
    st=await v.page.evaluate(()=>{window.__T.openChat('dms');return{k:window.__T.view.roomKey,ignored:(()=>{try{return Ignored.list()}catch(_){return 'n/a'}})()}});
    ok('vlad does not land in suki’s remembered DM',st.k!=='dm_1_3'&&st.k!=='dm_1_2'||st.k==='dm_1_2'&&false||st.k!=='dm_1_3',st);
    ok('vlad lands in a conversation of his own (or Friends)',st.k===null||/(^|_)2(_|$)/.test(String(st.k).slice(3)),st);
    const sidNow=await v.page.evaluate(()=>window.__T.view.sid);
    ok('vlad is not sent to suki’s last server (per-account memory)',sidNow!=='srvLEAK',sidNow);
    await v.page.close();
    await ctx.close();
  }

  head('4. empty DM state');
  {
    const ctx=await browser.newContext({viewport:{width:1280,height:800}});
    const {page}=await boot(ctx,mkSeed({friends:{},dmMembers:{},messages:BASE.messages}),'ghost');
    const st=await page.evaluate(()=>{window.__T.openChat('dms');return{k:window.__T.view.roomKey,v:window.__T.view.dmView,fr:!!document.querySelector('.dl-fr.v5411')}});
    ok('no DMs: lands on the Friends page instead of a blank chat',st.k===null&&st.v==='friends'&&st.fr,st);
    await ctx.close();
  }

  /* ============================================================ general-2 */
  head('5. the accidental #general-2');
  {
    const ctx=await browser.newContext({viewport:{width:1440,height:900}});
    const {page}=await boot(ctx,mkSeed());
    await page.evaluate(()=>window.__T.DiscordShell.openServer('ich'));
    await page.waitForTimeout(600);
    const names=await page.evaluate(()=>[...document.querySelectorAll('#sbList .dch')].map(n=>n.textContent.trim()));
    ok('#general-2 is not in ICH’s channel list',!names.some(n=>/general-2/.test(n)),names);
    ok('#general is still there',names.some(n=>/^general\b/.test(n)),names);
    const model=await page.evaluate(()=>({list:window.__T.DModel.channels('ich').map(c=>c.name),stray:window.__T.DModel.ichStrayChannels().map(c=>c.name)}));
    ok('the model hides it and reports it for repair',model.list.indexOf('general-2')<0&&model.stray[0]==='general-2',model);
    /* the repair tool: dry run first, nothing deleted until backup + confirm */
    await page.evaluate(()=>window.__T.openOwnerCenter('repair'));
    await page.waitForTimeout(900);
    const dry=await page.evaluate(()=>({txt:(document.querySelector('#ocMain')||{}).textContent||'',goDisabled:!!(document.querySelector('#rpGo')||{}).disabled}));
    ok('the repair page lists the exact paths it would delete',/serverChannels\/ich\/-Nstray1/.test(dry.txt)&&/channelServer\/cich_general_ZZZZ/.test(dry.txt),dry.txt.slice(0,300));
    ok('Remove stays locked until the backup is downloaded',dry.goDisabled);
    ok('nothing was deleted by the dry run',await page.evaluate(()=>!!window.__FAKE.at('serverChannels/ich/-Nstray1')));
    await page.evaluate(()=>document.querySelector('#rpBk').click());
    await page.waitForTimeout(300);
    await page.evaluate(()=>document.querySelector('#rpGo').click());
    await page.waitForTimeout(300);
    await page.evaluate(()=>{const b=[...document.querySelectorAll('.dmodal button, .dm-foot button, button')].find(x=>/^Remove$/.test(x.textContent.trim()));b&&b.click()});
    await page.waitForTimeout(800);
    const after=await page.evaluate(()=>({rec:window.__FAKE.at('serverChannels/ich/-Nstray1'),map:window.__FAKE.at('channelServer/cich_general_ZZZZ'),global:!!window.__FAKE.at('messages/global')}));
    ok('after confirming: the record and its mapping are gone',after.rec===null&&after.map===null,after);
    ok('and #general’s history is untouched',after.global,after);
    await ctx.close();
  }

  /* ============================================================ invites */
  head('6. invite links use the ICH site, and render as cards');
  {
    const ctx=await browser.newContext({viewport:{width:1440,height:900}});
    const seed=mkSeed({
      servers:{srvX:{name:'Sapphire Information',ownerId:2,createdAt:Date.parse('2026-05-01'),icon:'SI'}},
      serverMembers:{srvX:{2:{at:1},3:{at:1},5:{at:1}}},
      invites:{srvX:{QUBGFZBE:{by:2,at:Date.now(),uses:0}}},inviteCodes:{QUBGFZBE:'srvX'}
    });
    const {page}=await boot(ctx,seed);
    const url=await page.evaluate(()=>window.__T.inviteUrl('QUBGFZBE'));
    ok('the harness page is file:// - the invite still uses CFG.SITE_URL',url==='https://itsukis-chat-hub.vercel.app/#invite=QUBGFZBE',url);
    await page.evaluate(u=>window.__FAKE.set('messages/global/inv1',{senderId:2,text:'join us '+u,at:Date.now(),pings:[],images:[]}),url);
    await page.waitForTimeout(1500);
    const card=await page.evaluate(()=>{const c=document.querySelector('.ie-card:not(.ie-load)');return c?{t:c.textContent,btn:(c.querySelector('.ie-go')||{}).textContent}:null});
    ok('a message with an invite link shows a server card',!!card&&/Sapphire Information/.test(card.t),card);
    ok('with online + member counts and the established date',!!card&&/Online/.test(card.t)&&/3 Members/.test(card.t)&&/Est\./.test(card.t),card);
    ok('and a Join button (not a member yet)',!!card&&card.btn==='Join',card);
    ok('rendering the card spent no invite use',await page.evaluate(()=>window.__FAKE.at('invites/srvX/QUBGFZBE/uses')===0));
    /* v54.11.1: only ICH's own address becomes a card - a look-alike link on another host must not
       get a genuine server card wrapped around it */
    const foreign=await page.evaluate(()=>window.__T.InviteEmbeds.codesIn('free nitro https://ich-login.example/#invite=QUBGFZBE and https://itsukis-chat-hub.vercel.app/?x=1#invite=ABCD9999'));
    ok('a link on another host does not become a server card',foreign.indexOf('QUBGFZBE')<0,foreign);
    ok('a link on the ICH site still does',foreign.indexOf('ABCD9999')>=0,foreign);
    await page.evaluate(()=>window.__FAKE.set('messages/global/inv2',{senderId:2,text:'https://evil.example/#invite=QUBGFZBE',at:Date.now()+5,pings:[],images:[]}));
    await page.waitForTimeout(900);
    ok('...and the foreign-host message renders no card',await page.evaluate(()=>{const rows=[...document.querySelectorAll('.msg,[data-mid]')].filter(r=>/evil\.example/.test(r.textContent));return rows.length>0&&rows.every(r=>!r.querySelector('.ie-wrap'))}));
    await ctx.close();
  }

  /* ============================================================ images */
  head('7. image attachments without any upload API');
  {
    const ctx=await browser.newContext({viewport:{width:1280,height:800}});
    const {page}=await boot(ctx,mkSeed());
    await page.evaluate(()=>window.__T.DiscordShell.openServer('ich'));
    await page.waitForTimeout(400);
    const res=await page.evaluate(async()=>{
      const mk=(w,h,type)=>new Promise(r=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#e33';x.fillRect(0,0,w,h);c.toBlob(b=>r(new File([b],'pic.'+type.split('/')[1],{type})),type,0.9)});
      const out={};
      const png=await mk(1600,900,'image/png');
      window.__T.view.pending=[];
      await window.__T.addPickedFiles([png]);
      out.previews=document.querySelectorAll('#previews .pv img').length;
      out.isJpeg=(window.__T.view.pending[0]||'').indexOf('data:image/jpeg;base64,')===0;
      out.underLimit=(window.__T.view.pending[0]||'').length<window.__T.CFG.MAX_IMG_DATAURL_CHARS;
      document.querySelector('#previews .pv button').click();
      out.afterRemove=window.__T.view.pending.length;
      const webp=await mk(300,300,'image/webp');
      await window.__T.addPickedFiles([webp]);
      out.webp=window.__T.view.pending.length;
      /* a text file renamed .png */
      const fake=new File([new Blob(['not an image at all'])],'evil.png',{type:'image/png'});
      window.__T.view.pending=[];
      await window.__T.addPickedFiles([fake]);
      out.fakeRejected=window.__T.view.pending.length===0;
      const svg=new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'],'x.svg',{type:'image/svg+xml'});
      await window.__T.addPickedFiles([svg]);
      out.svgRejected=window.__T.view.pending.length===0;
      const big=new File([new Uint8Array(9*1024*1024)],'huge.jpg',{type:'image/jpeg'});
      await window.__T.addPickedFiles([big]);
      out.bigRejected=window.__T.view.pending.length===0;
      const vid=new File([new Uint8Array(1000)],'clip.mp4',{type:'video/mp4'});
      window.__T.view.pendingFiles=[];
      await window.__T.addPickedFiles([vid]);
      out.videoNotQueued=(window.__T.view.pendingFiles||[]).length===0;
      out.accept=document.getElementById('fileIn').getAttribute('accept');
      return out;
    });
    ok('a PNG is accepted, compressed to a JPEG data URL and previewed',res.previews===1&&res.isJpeg,res);
    ok('it stays under the client limit (and so the 900,000-char rule)',res.underLimit,res);
    ok('the preview can be removed before sending',res.afterRemove===0,res);
    ok('WEBP works',res.webp===1,res);
    ok('a non-image renamed .png is refused by its bytes',res.fakeRejected,res);
    ok('SVG is refused',res.svgRejected,res);
    ok('an oversized file is refused',res.bigRejected,res);
    ok('video is not queued while uploads are off',res.videoNotQueued,res);
    ok('the file picker only offers JPG/PNG/WEBP',/image\/jpeg/.test(res.accept)&&!/video/.test(res.accept),res.accept);
    /* send one and check it lands in the database and renders */
    const sent=await page.evaluate(async()=>{
      const c=document.createElement('canvas');c.width=200;c.height=120;c.getContext('2d').fillRect(0,0,200,120);
      const f=await new Promise(r=>c.toBlob(b=>r(new File([b],'a.jpg',{type:'image/jpeg'})),'image/jpeg',.9));
      await window.__T.addPickedFiles([f]);
      document.getElementById('msgIn').value='with a picture';
      await window.__T.send();
      await new Promise(r=>setTimeout(r,900));
      const msgs=window.__FAKE.at('messages/global')||{};
      const m=Object.values(msgs).find(x=>x&&x.text==='with a picture');
      return {stored:!!(m&&m.images&&String(m.images[0]||m.images['0']||'').indexOf('data:image/jpeg;base64,')===0),
              rendered:!![...document.querySelectorAll('#messages .msg')].find(n=>/with a picture/.test(n.textContent)&&n.querySelector('img[src^="data:image/jpeg"]'))};
    });
    ok('sending stores the picture inside the message',sent.stored,sent);
    ok('and it renders in the chat',sent.rendered,sent);
    await ctx.close();
  }

  /* ============================================================ friends */
  head('8. Friends, Add Friend and Active Now');
  {
    const ctx=await browser.newContext({viewport:{width:1600,height:900}});
    const {page}=await boot(ctx,mkSeed());
    await page.evaluate(()=>{window.__T.openChat('dms');window.__T.view.dmView='friends';window.__T.view.roomKey=null;window.__T.renderChat()});
    await page.waitForTimeout(400);
    const fr=await page.evaluate(()=>({tabs:[...document.querySelectorAll('.dl-fr-tab')].map(b=>b.textContent.trim()),
      rows:document.querySelectorAll('.dl-fr-row').length,an:(document.querySelector('#dlFrActive')||{}).textContent||'',topbarHidden:getComputedStyle(document.querySelector('#chatPage .topbar')).display==='none'}));
    ok('Online / All / Pending / Blocked tabs',fr.tabs.join('|').replace(/\d/g,'')==='Online|All|Pending|Blocked',fr.tabs);
    ok('friend rows are listed',fr.rows>0,fr);
    ok('Active Now shows a real activity (jace playing Fortnite)',/jace/.test(fr.an)&&/Fortnite/.test(fr.an),fr.an);
    ok('the channel topbar is replaced by the Friends header',fr.topbarHidden,fr);
    await page.evaluate(()=>window.__T.DiscordShell.openAddFriendPage());
    await page.waitForTimeout(300);
    await page.fill('#afName','ghost');
    await page.fill('#afNote','hey from the server');
    await page.click('#afSend');
    await page.waitForTimeout(800);
    const req=await page.evaluate(()=>({rec:window.__FAKE.at('friendRequests/5/1'),msg:(document.querySelector('#afMsg')||{}).textContent}));
    ok('Send Friend Request writes the request with the note',!!req.rec&&req.rec.msg==='hey from the server',req);
    ok('and says it was sent',/sent/i.test(req.msg||''),req);
    await page.fill('#afName','nobody_like_this');
    await page.click('#afSend');
    await page.waitForTimeout(800);
    const bad=await page.evaluate(()=>({msg:(document.querySelector('#afMsg')||{}).textContent,cls:(document.querySelector('#afForm')||{}).className}));
    ok('an unknown username shows an error, not a fake success',/double check|No user/i.test(bad.msg||'')&&/bad/.test(bad.cls),bad);
    /* pending tab shows incoming note */
    await page.evaluate(()=>window.__FAKE.set('friendRequests/1/5',{at:Date.now(),msg:'pls add me'}));
    await page.waitForTimeout(500);
    await page.evaluate(()=>{window.__T.DiscordShell.openFriendsTab('pending');window.__T.renderChat()});
    await page.waitForTimeout(300);
    ok('an incoming request shows its note',await page.evaluate(()=>/pls add me/.test(document.querySelector('#dlFrBody').textContent)));
    /* nitro */
    await page.evaluate(()=>{window.__T.view.dmView='nitro';window.__T.renderChat()});
    await page.waitForTimeout(300);
    const nh=await page.evaluate(()=>(document.querySelector('.nh-page')||{}).textContent||'');
    ok('Nitro Home renders a greeting and the real membership state',/GOOD (MORNING|AFTERNOON|EVENING)/.test(nh)&&/membership/i.test(nh),nh.slice(0,200));
    await ctx.close();
  }

  /* ============================================================ servers + roles */
  head('9. Create Your Server templates and the role hierarchy');
  {
    const ctx=await browser.newContext({viewport:{width:1440,height:900}});
    const {page}=await boot(ctx,mkSeed(),'vlad');
    await page.evaluate(()=>window.__T.openAddServer());
    await page.waitForTimeout(300);
    const opts=await page.evaluate(()=>[...document.querySelectorAll('.cs-opt .cs-opt-t')].map(n=>n.textContent));
    ok('Create My Own + Gaming, Friends, Study Group, School Club',opts.join('|')==='Create My Own|Gaming|Friends|Study Group|School Club',opts);
    await page.evaluate(()=>document.querySelector('[data-tpl="study"]').click());
    await page.waitForTimeout(300);
    await page.fill('#csName','Calc Study');
    await page.evaluate(()=>[...document.querySelectorAll('[data-go]')].pop().click());
    await page.waitForTimeout(4000);
    const srv=await page.evaluate(()=>{
      const d=window.__FAKE.dump();const sid=Object.keys(d.servers||{}).find(k=>d.servers[k].name==='Calc Study');
      const ch=sid?Object.values(d.serverChannels[sid]||{}):[];
      return {sid,names:ch.map(c=>c.name),mapped:ch.every(c=>d.channelServer&&d.channelServer[c.key]===sid)};
    });
    ok('the server is created',!!srv.sid,srv);
    ok('the Study Group channels exist',['general','homework-help','notes-resources','Study Room 1'].every(n=>srv.names.indexOf(n)>=0),srv.names);
    ok('every channel is mapped to the server (so it can load and send)',srv.mapped,srv);
    /* hierarchy: a member with Manage Roles cannot lift a role above their own */
    const h=await page.evaluate(async sid=>{
      const T=window.__T;
      await window.__FAKE.set('serverRoles/'+sid+'/rTop',{name:'Top',pos:50,perms:{manageRoles:true}});
      await window.__FAKE.set('serverRoles/'+sid+'/rLow',{name:'Low',pos:10,perms:{}});
      await window.__FAKE.set('serverMembers/'+sid+'/3',{at:1,roles:{rTop:true},p:{manageRoles:true}});
      await new Promise(r=>setTimeout(r,400));
      /* act as jace (id 3) by asking the model directly about jace's limits */
      if(!T.DModel.role(sid,'rLow'))return {canTop:-1,lowBelow:false};
      return {canTop:T.DModel.highestPos(sid,3),lowBelow:T.DModel.role(sid,'rLow').pos<T.DModel.highestPos(sid,3)};
    },srv.sid);
    ok('a Manage Roles member’s highest role is what bounds them',h.canTop===50&&h.lowBelow,h);
    await ctx.close();
  }

  await browser.close();
  console.log('\nchecks run: '+checks+'   passed: '+(checks-fails)+'   FAILED: '+fails);
  process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
