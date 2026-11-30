/* js/core/config.js - deployment settings (v1.5). The ONE place to change the database, links and keys. */
(function(){
'use strict';
const ICH=window.ICH=window.ICH||{};
const q=new URLSearchParams(location.search);
ICH.CONFIG={
  /* Firebase project (same database as the v54 site; the new site writes under ich2/) */
  FIREBASE:{apiKey:"AIzaSyCns_X-7DF2aQawb2Q3p4YsoaQmvBMuAgM",authDomain:"itsuki-chat.firebaseapp.com",databaseURL:"https://itsuki-chat-default-rtdb.firebaseio.com",projectId:"itsuki-chat",storageBucket:"itsuki-chat.firebasestorage.app",messagingSenderId:"1028361304425",appId:"1:1028361304425:web:6c21e0fdce02c2bccce5f8"},
  FIREBASE_SDK:'10.12.2',
  /* Invite links are built on this address (the site usually runs in an about:blank launcher window). */
  SITE_URL:'https://itsukis-chat-hub.vercel.app/',
  /* GET /api/ipcheck -> {h} : a scrambled network fingerprint used for per-server IP bans. '' = off. */
  IP_API:'https://itsukis-chat-hub.vercel.app',
  /* GIPHY (100 calls/hour on this key). Results are cached per search so typing doesn't burn calls. */
  SELLER_USERNAME:'suki',  /* purchases: 'DM Suki' opens a DM with this account */
  GIPHY_KEY:'rSfMofm8bePWkD83uXERpzIQ9pJPIxfD',
  /* The official server. Bans there only stop chatting (no kick, no IP ban). */
  OFFICIAL_SERVER:'ich',
  /* Auth alias for username-only accounts (unchanged from v54 so every existing account signs in). */
  ALIAS_DOMAIN:'@itsuki.local',
  USERNAME_RE:/^[0-9a-zA-Z._-]{1,20}$/,
};
/* local = the offline IndexedDB preview with demo data (used by the test suite). Default is online. */
/* the site owner's account id: always an owner, can never be banned/suspended (the rules say the same) */
ICH.SUPER_ID='3000';
ICH.MODE=(q.get('mode')==='local'||window.ICH_FORCE_LOCAL)?'local':'online';
})();
