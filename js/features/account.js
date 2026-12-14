/* js/features/account.js - bottom-left account popout, status menu, account switcher */
(function(){
'use strict';
const ICH=window.ICH,{$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
const ST=[['online','Online',''],['idle','Idle',''],['dnd','Do Not Disturb','You will not receive desktop notifications'],['invisible','Invisible','You will appear offline']];
let timer=null;
function setStatus(s,ms){S().setStatus(s);clearTimeout(timer);if(ms&&s!=='online')timer=setTimeout(()=>S().setStatus('online'),ms);ICH.toast('Status: '+ST.find(x=>x[0]===s)[1])}
function statusItems(){
  const cur=S().me().status;
  const dur=s=>[{label:'Until I change it',onClick:()=>setStatus(s)},{label:'For 30 minutes',onClick:()=>setStatus(s,18e5)},{label:'For 1 hour',onClick:()=>setStatus(s,36e5)}];
  return ST.map(([k,l,d])=>({label:l,desc:d,checked:undefined,statusHtml:'<span class="mst">'+ICH.statusSvg(k)+'</span>',sub:k==='online'?null:dur(k),onClick:k==='online'?()=>setStatus('online'):null,keepOpen:false}));
}
A.accountPop=el=>{
  const me=S().me();if(!me)return;const nm=S().orbs();
  const frame=me.frame&&me.frame!=='none'?' frame-'+me.frame:'';
  /* v1.19.4: Discord's order - name, bio, Game Collection, then what you're doing, then the menus */
  const gbar='<div class="gamebar acct-gb"><span>Game Collection</span><span class="gtiles">'+['Blockcraft','Granny\u2019s Attic','Riftrunner'].map(g=>'<i style="background:linear-gradient(135deg,hsl('+(ICH.hash(g)%360)+',60%,35%),hsl('+((ICH.hash(g)+60)%360)+',70%,50%))"></i>').join('')+'</span></div>';
  let ch=ICH.Profile.card(me,{noActions:true,noBubble:false,noSince:true,cls:'acct'});{const k=ch.indexOf('<div class="pc-act">');if(k>0)ch=ch.slice(0,k)+gbar+ch.slice(k);else{const z=ch.lastIndexOf('</div></div>');ch=z>0?ch.slice(0,z)+gbar+ch.slice(z):ch+gbar}}
  const html=ch+
   '<div class="acct-list">'+
   '<div class="menu-card">'+
   '<button class="mrow2" data-act="editProfile">'+icon('edit',16)+'<span>Edit Profile</span></button>'+
   '<button class="mrow2" data-act="statusMenu"><span class="mst">'+ICH.statusSvg(S().presence(me)==='offline'?'invisible':me.status)+'</span><span>'+(ST.find(x=>x[0]===me.status)||ST[0])[1]+'</span><i class="sp"></i>'+icon('right',14)+'</button>'+
   '<button class="mrow2" data-act="badgesInfo">'+icon('badge',16)+'<span>Badges</span></button>'+
   '<button class="mrow2" data-act="clipsInfo">'+icon('clips',16)+'<span>Clips</span><i class="sp"></i>'+icon('right',14)+'</button>'+
   '<button class="mrow2" data-act="goOrbs">'+icon('nitro',16)+'<span>'+nm.toLocaleString()+' Orbs</span><span class="chip newc">NEW</span><i class="sp"></i>'+icon('right',14)+'</button></div>'+
   '<div class="menu-card"><button class="mrow2" data-act="switchMenu">'+icon('user',16)+'<span>Switch Accounts</span><i class="sp"></i>'+icon('right',14)+'</button><button class="mrow2" data-act="copyMyId">'+icon('id',16)+'<span>Copy User ID</span></button><button class="mrow2 logout" data-act="logout">'+icon('logout',16)+'<span>Log Out</span></button></div></div>';
  ICH.popout.open(html,el,{place:'top',cls:'acctpop'});
};
A.statusMenu=el=>ICH.menu.openFor(el,statusItems(),{side:'right',cls:'statusmenu'});
A.switchMenu=el=>{const me=S().meId();ICH.menu.openFor(el,S().accounts().map(u=>({label:u.username,statusHtml:'<span class="mav">'+ui.avatar(u,24,{deco:false})+'</span>',checked:u.id===me||undefined,onClick:()=>{if(u.id===me)return;const r=S().switchAccount(u.id);ICH.popout.close();if(r&&r.relogin)return;ICH.applyAppearance();ICH.toast('Switched to '+u.username,'ok');ICH.go('friends/online');ICH.refresh(['*'])}})).concat([{sep:1},{label:'Manage Accounts',onClick:()=>{ICH.popout.close();ICH.go('settings/accounts')}}]),{side:'right'})};
A.copyMyId=()=>ICH.copy(S().meId()).then(()=>{ICH.toast('Copied User ID','ok');ICH.popout.close()});
A.badgesInfo=()=>{const me=S().me();ICH.menu.open((me.badges||[]).map(b=>({label:ICH.Catalog.BADGES[b].name,icon:ICH.Catalog.BADGES[b].icon,disabled:true})).concat(me.badges.length?[]:[{label:'No badges yet',disabled:true}]),innerWidth/2-100,innerHeight/2-60)};
A.clipsInfo=()=>ICH.toast('Clips are not part of this preview');
A.goOrbs=()=>{ICH.popout.close();ICH.go('shop/orbs')};
})();
