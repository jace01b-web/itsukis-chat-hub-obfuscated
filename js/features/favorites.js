/* js/features/favorites.js - the rail star = Favorites (v1.2). Favorited DMs and channels live in their own
 * sidebar (channels grouped by server). Opening one keeps you inside Favorites: #/favorites/<dmId|channelId>. */
(function(){
'use strict';
const ICH=window.ICH,{esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),S=()=>ICH.Store,ui=ICH.ui;
function base(R){const c=ICH.Chat.ctxInfo(R);if(c.dm)return ICH.pages.dm;if(c.ch)return ICH.Chat.channelPage;return null}
function valid(R){if(!R.a)return false;return S().favorites().some(f=>f.id===R.a)}
function overview(){
  const favs=S().favorites();
  if(!favs.length)return '<div class="fav-home">'+ui.empty('star','Your Favorites live here','Right-click any DM or text channel and pick “Add to Favorites”. Favorited channels are grouped by server in the sidebar, and the star in the server list lights up when something new arrives.')+'</div>';
  return '<div class="fav-home"><h2>Favorites</h2><p class="muted">Pick a conversation from the sidebar. Unread favorites show a badge on the star.</p><div class="fav-grid">'+favs.map(f=>{
    if(f.kind==='dm'){const d=ICH.IDB.get('dms',f.id),o=d.type==='dm'?S().user(S().dmOther(d)):null,un=S().unreadCount(d.id);
      return '<button class="fav-card" data-act="openFav" data-id="'+d.id+'">'+(o?ui.avatar(o,40,{status:true}):'<span class="gicon">'+icon('friends',20)+'</span>')+'<span><b>'+esc(S().dmTitle(d))+'</b><small>'+(un?un+' unread':'Direct message')+'</small></span></button>'}
    const c=S().channel(f.id),sv=S().server(c.serverId),un=S().unreadCount(c.id);
    return '<button class="fav-card" data-act="openFav" data-id="'+c.id+'">'+ui.srvIcon(sv,40)+'<span><b>#'+esc(c.name)+'</b><small>'+esc(sv.name)+(un?' • '+un+' unread':'')+'</small></span></button>'}).join('')+'</div></div>';
}
ICH.pages.favorites={
  watch:['dms','channels','members','bans','roles','blocks','mutes','settings'],
  title:()=>icon('starf',16)+' Favorites',docTitle:()=>'Favorites',
  top(R){if(!valid(R))return '<div class="tb-left">'+icon('starf',22)+'<h1>Favorites</h1></div>';const b=base(R);return b?b.top(R):''},
  main(R){if(R.a&&!valid(R)){setTimeout(()=>ICH.go('favorites'),0);return overview()}if(!R.a)return overview();
    const c=ICH.Chat.ctxInfo(R);if(c.ch&&c.ch.type==='voice'){return ICH.Voice.main(c.ch)}
    const b=base(R);return b?b.main(R):overview()},
  aside(R){if(!valid(R))return '';const b=base(R);return b&&b.aside?b.aside(R):''},
  mount(R,page){if(!valid(R))return;const c=ICH.Chat.ctxInfo(R);if(c.ch&&c.ch.type==='voice')return;const b=base(R);b&&b.mount&&b.mount(R,page)},
  update(R,ch){if(!valid(R)){return ch.has('settings')?false:true}const c=ICH.Chat.ctxInfo(R);if(c.ch&&c.ch.type==='voice')return false;const b=base(R);
    if(ch.has('settings')&&!ch.has('messages')&&ch.size===1)return true;return b&&b.update?b.update.call(b,R,ch):false}
};
const prevOpenFav=ICH.actions.openFav;
ICH.actions.openFav=el=>{const c=S().channel(el.dataset.id);if(c&&c.type==='voice'){ICH.Voice.join(c.id);return}ICH.go('favorites/'+el.dataset.id)};
void prevOpenFav;
})();
