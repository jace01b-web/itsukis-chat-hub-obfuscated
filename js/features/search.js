/* js/features/search.js - quick switcher / global search (Ctrl+K): friends, DMs, servers, channels, messages, settings */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui;
const Search=ICH.Search={};
const SETTINGS=[['account','My Account'],['profiles','Profiles'],['privacy','Privacy & Safety'],['notifications','Notifications'],['appearance','Appearance'],['accessibility','Accessibility'],['voice','Voice & Video'],['advanced','Advanced / Data']];
function results(q,filter){
  const ql=q.toLowerCase().trim(),me=S().meId(),out=[];
  const m=(t)=>!ql||t.toLowerCase().includes(ql);
  if(!filter||filter==='dm'||filter==='user'){
    S().dms().forEach(d=>{const t=S().dmTitle(d);if(m(t))out.push({g:'Direct Messages',t,ic:d.type==='group'?'friends':null,u:d.type==='dm'?S().user(S().dmOther(d)):null,go:()=>ICH.go('dm/'+d.id)})});
    S().users().filter(u=>u.id!==me&&!u.deleted&&(m(u.display)||m(u.username))&&!S().dms().some(d=>d.type==='dm'&&S().dmOther(d)===u.id)).slice(0,6).forEach(u=>out.push({g:'Users',t:u.display,sub:u.username,u,go:()=>{const r=S().openDm(u.id);r.ok?ICH.go('dm/'+r.dm.id):ICH.Profile.openFull(u)}}))}
  if(!filter||filter==='server'){S().serversOf().forEach(s=>{if(m(s.name))out.push({g:'Servers',t:s.name,srv:s,go:()=>ICH.actions.openServer({dataset:{id:s.id}})})})}
  if(!filter||filter==='channel'){S().serversOf().forEach(s=>S().channels(s.id).filter(c=>c.type!=='category'&&m(c.name)).forEach(c=>out.push({g:'Channels',t:c.name,sub:s.name,ic:c.type==='voice'?'speaker':'hash',go:()=>c.type==='voice'?ICH.Voice.join(c.id):ICH.go('server/'+s.id+'/'+c.id)})))}
  if(!filter&&ql.length>1||filter==='message'){const ids=new Set(S().dms().map(d=>d.id));S().serversOf().forEach(s=>S().channels(s.id).forEach(c=>ids.add(c.id)));
    ICH.IDB.all('messages').filter(x=>ids.has(x.chId)&&(x.text||'').toLowerCase().includes(ql)&&ql).sort((a,b)=>b.at-a.at).slice(0,6).forEach(x=>{const sid=S().channelServerId(x.chId);out.push({g:'Messages',t:(x.text||'').slice(0,70),sub:S().displayName(x.authorId)+' \u2022 '+ICH.stamp(x.at),ic:'chat',go:()=>{sid?ICH.go('server/'+sid+'/'+x.chId):ICH.go('dm/'+x.chId);setTimeout(()=>ICH.actions.jumpTo({dataset:{id:x.id}}),150)}})})}
  if(!filter){[['Friends','friends/online','friends'],['Shop','shop/featured','shop'],['Quests','quests','quest'],['Nitro','nitro','nitro'],['Discover','discover','compass']].forEach(([l,to,i])=>{if(m(l))out.push({g:'Pages',t:l,ic:i,go:()=>ICH.go(to)})});
    SETTINGS.forEach(([k,l])=>{if(m(l)&&ql)out.push({g:'Settings',t:l,ic:'settings',go:()=>ICH.go('settings/'+k)})})}
  return out.slice(0,40);
}
Search.open=function(initial){
  let sel=0,list=[],filter=null;
  ICH.modal.open({raw:true,cls:'qs',html:'<div class="qs-in"><input id="qsq" autofocus placeholder="Where would you like to go?" autocomplete="off" aria-label="Quick switcher"></div><div class="qs-filters">'+[['','All'],['dm','DMs & Users'],['server','Servers'],['channel','Channels'],['message','Messages']].map(([k,l])=>'<button class="chipbtn'+(k===''?' active':'')+'" data-f="'+k+'">'+l+'</button>').join('')+'</div><div class="qs-list" id="qsl"></div><div class="qs-foot"><b>PROTIP:</b> Start searches with <kbd>@</kbd> users, <kbd>#</kbd> channels, <kbd>*</kbd> servers, <kbd>!</kbd> messages</div>',
   mount:(el,close)=>{const i=$('#qsq',el),L=$('#qsl',el);
     const draw=()=>{let q=i.value,f=filter;if(q[0]==='@'){f='dm';q=q.slice(1)}else if(q[0]==='#'){f='channel';q=q.slice(1)}else if(q[0]==='*'){f='server';q=q.slice(1)}else if(q[0]==='!'){f='message';q=q.slice(1)}
       list=results(q,f);sel=Math.min(sel,Math.max(0,list.length-1));let g='',h='';
       list.forEach((r,n)=>{if(r.g!==g){g=r.g;h+='<div class="qs-g">'+g+'</div>'}h+='<div class="qs-r'+(n===sel?' sel':'')+'" data-n="'+n+'">'+(r.u?ui.avatar(r.u,24,{status:true}):r.srv?ui.srvIcon(r.srv,24):'<span class="qs-ic">'+icon(r.ic||'hash',16)+'</span>')+'<b>'+esc(r.t)+'</b>'+(r.sub?'<small>'+esc(r.sub)+'</small>':'')+'</div>'});
       L.innerHTML=h||ui.empty('search','No results','Try another search, or remove a filter.')};
     i.value=initial||'';draw();i.oninput=()=>{sel=0;draw()};
     i.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();sel=Math.min(list.length-1,sel+1);draw();$('.qs-r.sel',L)&&$('.qs-r.sel',L).scrollIntoView({block:'nearest'})}
       if(e.key==='ArrowUp'){e.preventDefault();sel=Math.max(0,sel-1);draw();$('.qs-r.sel',L)&&$('.qs-r.sel',L).scrollIntoView({block:'nearest'})}
       if(e.key==='Enter'&&list[sel]){e.preventDefault();const r=list[sel];close();r.go()}};
     ICH.on(el,'click','.qs-r',r=>{const x=list[+r.dataset.n];close();x.go()});
     ICH.on(el,'click','.chipbtn',b=>{filter=b.dataset.f||null;$$('.chipbtn',el).forEach(x=>x.classList.toggle('active',x===b));draw();i.focus()})}});
};
Search.results=results;
})();
