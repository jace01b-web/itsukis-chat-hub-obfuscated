/* js/db/entitlements.js - THE single place that knows what each premium plan includes (v1.2).
 * Every premium check in the app calls Entitlements.has(userId, perk) or Entitlements.limit(userId, key).
 * Never test tiers directly anywhere else.
 *
 * Legacy mapping (persisted on every entitlement row as `legacy`, documented in docs/DATA_COMPATIBILITY.md):
 *   Firebase  vip/{id}  ==>  Nitro Basic  ($10 / month)
 *   Firebase  mvp/{id}  ==>  Nitro        ($30 / month)
 *
 * To change the offer, edit PLANS / PERKS / LIMITS below. `live:false` marks a perk that is listed and
 * entitled but whose feature isn't built in the preview yet (the plans page says so honestly). */
(function(){
'use strict';
const ICH=window.ICH,D=()=>ICH.IDB;
const PERKS={
  badge:          {label:'Nitro badge on your profile',               icon:'nitro',   live:true},
  uploads50:      {label:'50 MB uploads',                              icon:'upload',  live:true},
  emojiAnywhere:  {label:'Custom emoji and custom emoji reactions',     icon:'smile',   live:true},
  stickersAnywhere:{label:'Server stickers anywhere',                  icon:'sparkle', live:true},
  uploads500:     {label:'100 MB uploads',                             icon:'upload',  live:true},
  longMessages:   {label:'Longer messages (up to 4,000 characters)',   icon:'text',    live:true},
  profileThemes:  {label:'Profile themes (gradient colours)',          icon:'palette', live:true},
  profileBanner:  {label:'Custom profile banner image',                icon:'image',   live:true},
  profileBg:      {label:'Profile backgrounds (ready-made or your own picture)',icon:'image',live:true},
  longBio:        {label:'Longer About Me (up to 600 characters)',     icon:'text',    live:true},
  extraSpin:      {label:'A second Daily Spin every day',              icon:'starf',   live:true},
  animatedAvatar: {label:'Animated avatar (GIF upload)',               icon:'image',   live:true},
  perServerProfiles:{label:'Different profile per server',             icon:'user',    live:false},
  superReactions: {label:'Unlimited Super Reactions',                  icon:'react',   live:false},
  hdStreaming:    {label:'HD screen share (1080p / Source, 60 FPS)',   icon:'screen',  live:true},
  serverBoosts:   {label:'2 Server Boosts included',                   icon:'boost',   live:true},
};
const PLANS={
  basic:{tier:'basic',legacy:'vip',name:'Nitro Basic',price:10,color:'#00b0f4',tagline:'The essentials, for less.',
    perks:['badge','uploads50','emojiAnywhere','stickersAnywhere']},
  nitro:{tier:'nitro',legacy:'mvp',name:'Nitro',price:30,color:'#ff73fa',tagline:'Everything in Basic, and then some.',
    perks:['badge','emojiAnywhere','stickersAnywhere','uploads500','longMessages','profileThemes','profileBanner','profileBg','longBio','extraSpin','animatedAvatar','perServerProfiles','superReactions','hdStreaming','serverBoosts']},
};
/* numeric limits by tier ('free' = no plan) */
/* v1.21.3: uploads 20 MB without a plan, 50 MB with Nitro Basic, 100 MB with Nitro (the rules allow Nitro 100 MB) */
const LIMITS={uploadMB:{free:20,basic:50,nitro:100},msgLength:{free:2000,basic:2000,nitro:4000},bio:{free:190,basic:190,nitro:600}}/* the rules have the same About Me numbers (tools/rules_v1240.js, part 18) */;
const LEGACY_TO_TIER={vip:'basic',mvp:'nitro'};
const E=ICH.Entitlements={
  PERKS,PLANS,LIMITS,LEGACY_TO_TIER,
  /* row = {id:userId, tier, legacy, since, source:'legacy-import'|'preview-toggle'|'seed', until?} */
  row(userId){const r=D().get('entitlements',userId);if(!r)return null;if(r.until&&r.until<Date.now())return null;return PLANS[r.tier]?r:null},
  tier(userId){const r=E.row(userId);return r?r.tier:'free'},
  plan(userId){const r=E.row(userId);return r?PLANS[r.tier]:null},
  has(userId,perk){const p=E.plan(userId);return !!p&&p.perks.includes(perk)},
  limit(userId,key){const l=LIMITS[key];return l?l[E.tier(userId)]:undefined},
  perksOf(tier){return (PLANS[tier]?PLANS[tier].perks:[]).map(k=>Object.assign({key:k},PERKS[k]))},
  /* writes: only the Store / importer / preview toggle call these */
  grant(userId,tier,source){if(!PLANS[tier])return {ok:false,error:'Unknown plan'};const r={id:userId,tier,legacy:PLANS[tier].legacy,since:Date.now(),source:source||'preview-toggle'};D().put('entitlements',r);return {ok:true,row:r}},
  grantLegacy(userId,legacyKey,source){const t=LEGACY_TO_TIER[legacyKey];return t?E.grant(userId,t,source||'legacy-import'):{ok:false,error:'Unknown legacy key'}},
  revoke(userId){D().del('entitlements',userId);return {ok:true}},
};
})();
