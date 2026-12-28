/* js/core/config.js - deployment settings (v1.5). The ONE place to change the database, links and keys. */
(function(){
'use strict';
const ICH=window.ICH=window.ICH||{};
const q=new URLSearchParams(location.search);
/* v1.11: backend address and keys are stored scrambled so a quick search of the page doesn't turn them up */
const un=a=>a.map(c=>String.fromCharCode(c^23)).join('');
ICH.CONFIG={
  /* Firebase project (same database as the v54 site; the new site writes under ich2/) */
  FIREBASE:{apiKey:"AIzaSyCns_X-7DF2aQawb2Q3p4YsoaQmvBMuAgM",authDomain:"itsuki-chat.firebaseapp.com",databaseURL:"https://itsuki-chat-default-rtdb.firebaseio.com",projectId:"itsuki-chat",storageBucket:"itsuki-chat.firebasestorage.app",messagingSenderId:"1028361304425",appId:"1:1028361304425:web:6c21e0fdce02c2bccce5f8"},
  FIREBASE_SDK:'10.12.2',
  /* Invite links are built on this address (the site usually runs in an about:blank launcher window). */
  SITE_URL:'https://itsukis-chat-hub.vercel.app/',
  /* v1.13: no backend. Everything runs on Firebase and its rules. (A backend address here, or under Security Center ->
     Backup backend addresses, turns the optional extras back on: per-network sign-up limits, network blocks, the auto-mod.) */
  IP_API:'',
  API_EP:un([56, 118, 103, 126, 56, 109]),
  /* GIPHY (100 calls/hour on this key). Results are cached per search so typing doesn't burn calls. */
  SELLER_USERNAME:'suki',  /* purchases: 'DM Suki' opens a DM with this account */
  GIPHY_KEY:un([101, 68, 113, 90, 120, 113, 122, 47, 117, 114, 71, 64, 124, 83, 47, 36, 98, 79, 82, 69, 103, 109, 94, 70, 46, 103, 93, 71, 94, 111, 113, 83]),
  /* v1.17 link embeds (js/features/embeds.js). There's no backend, so each page looks links up itself: open provider APIs
     first (YouTube/noembed, Vimeo, X via fxtwitter, GitHub, Wikipedia), any other site through Jina Reader (reader, free,
     ~20 look-ups a minute per network) with the relays in pageProxies racing it, then Microlink (5 a day), then noembed.
     {u} = the link (encoded), {raw} = the link as is. on:false turns embeds off.
     1.17.1: codetabs and corsproxy.io removed (corsproxy now needs a paid key); allorigins kept as a backup but it is often down. */
  EMBEDS:{on:true,max:5,
    imgProxy:'https://wsrv.nl/?url={u}&w={w}&we&default={u}',   /* pictures from unknown sites ('' = load them directly) */
    reader:'https://r.jina.ai/{raw}',
    pageProxies:['https://api.allorigins.win/get?url={u}'],
    microlink:'https://api.microlink.io/?url={u}',noembed:'https://noembed.com/embed?url={u}'},
  /* v1.20 voice chat: audio goes straight between people's devices (WebRTC); Firebase only passes the tiny "how to reach
     me" notes, which are deleted straight away (nothing is recorded or stored). STUN = free public servers that tell each
     device its own address. On networks that block direct calls (some schools), a TURN relay is needed: add one here, e.g.
     {urls:'turn:your.relay:443?transport=tcp',username:'...',credential:'...'} (Metered / Cloudflare have free tiers). */
  VOICE:{max:99,big:12,backup:true,backupMB:150,/* v1.23.0: voices go through the database when a direct call can't connect (MB a day per person) */ice:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},{urls:'stun:stun.cloudflare.com:3478'}],turn:[]},
  /* v1.20 Surge AI (sidebar > Surge AI): the Surge Cloud servers, tried in order (Pages first: school filters that block
     *.workers.dev let it through). Their ALLOWED_ORIGINS must allow this site (* is simplest; "null" covers the launcher). */
  AI:{servers:['https://surge-a1.pages.dev','https://surge.jace01b.workers.dev'],models:[['llama-3.3-70b-versatile','Smart'],['openai/gpt-oss-120b','Smartest'],['llama-3.1-8b-instant','Fast']],
    /* v1.20.1: pictures go to these (the first that's switched on at Groq) */
    vision:['meta-llama/llama-4-maverick-17b-128e-instruct','meta-llama/llama-4-scout-17b-16e-instruct']},
  /* The official server. Bans there only stop chatting (no kick, no IP ban). */
  OFFICIAL_SERVER:'ich',
  /* Auth alias for username-only accounts (unchanged from v54 so every existing account signs in). */
  ALIAS_DOMAIN:'@itsuki.local',
  USERNAME_RE:/^[0-9a-zA-Z._-]{1,20}$/,
};
/* local = the offline IndexedDB preview with demo data (used by the test suite). Default is online. */
/* the site owner's account id: always an owner, can never be banned/suspended (the rules say the same) */
ICH.SUPER_ID='3000';
/* v1.28.0: boosts needed for level 1 / 2 / 3, and the emoji slots of level 0 / 1 / 2 / 3 */
ICH.BOOST_LV=[3,7,14];ICH.EMOJI_SLOTS=[50,75,100,150];ICH.boostLv=n=>ICH.BOOST_LV.filter(x=>n>=x).length;
ICH.MODE=(q.get('mode')==='local'||window.ICH_FORCE_LOCAL)?'local':'online';
})();
