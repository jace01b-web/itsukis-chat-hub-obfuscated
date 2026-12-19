/* js/holiday/events.js - v1.21.3 holiday events: one entry per holiday, reused every year.
 *
 * Each holiday has a folder of its own under holiday/ (holiday/christmas/ holds the Christmas songs) and an entry here:
 *   name     what the page calls it
 *   active   when it's on (t = the server-corrected time); Christmas follows Winterfest's live dates
 *   songs    the playlist: f = the file in the folder, t = the title, d = its length in seconds (only for display)
 *
 * The player (js/holiday/music.js) plays whichever holiday is active, and each person's on/off and volume are saved per
 * holiday under ich2/prefs/<id>/hol (one shared rule for every holiday, so adding Halloween or New Year needs no rules).
 *
 * Adding a holiday: make holiday/<id>/, drop the songs in it, add an entry below. Songs are MP3s (128 kbps is plenty).
 * The files load from the site itself, or from the GitHub repo through jsDelivr when the site runs from the launcher. */
(function(){
'use strict';
const ICH=window.ICH;
const X=()=>ICH.XMAS,XS=()=>ICH.Xmas;

const EVENTS={
  christmas:{
    name:'Christmas',
    /* Winterfest's own dates (the owner can move them live); without the event config, December 1 - January 1 */
    active(t){const x=X();if(x&&x.EVENT){const lv=XS()&&XS().live||{},s=+lv.start||x.EVENT.start,e=+lv.end||x.EVENT.end;return t>=s&&t<=e}
      const d=new Date(t);return d.getMonth()===11||(d.getMonth()===0&&d.getDate()===1)},
    songs:[
      {f:'01-aesthetic-christmas-instrumental.mp3',t:'Aesthetic Christmas Instrumental',d:157},
      {f:'02-sleigh-bells.mp3',t:'Sleigh Bells',d:106},
      {f:'03-all-i-want-for-christmas-remix.mp3',t:'All I Want for Christmas (Remix)',d:38},
      {f:'04-merry-little-christmas.mp3',t:'Merry Little Christmas',d:162},
      {f:'05-cozy-instrumental.mp3',t:'Cozy Instrumental',d:123},
      {f:'06-jingle-bell-rock-remix.mp3',t:'Jingle Bell Rock (Remix)',d:63},
      {f:'07-santa-tell-me-remix.mp3',t:'Santa Tell Me (Remix)',d:51},
      {f:'08-christmas-instrumental.mp3',t:'Christmas Instrumental',d:153},
      {f:'09-rudolph-the-red-nosed-reindeer-remix.mp3',t:'Rudolph the Red-Nosed Reindeer (Remix)',d:146}]}
};

const now=()=>Date.now()+(ICH.MODE==='online'&&ICH.Remote?(+ICH.Remote.skew||0):0);
ICH.Holidays={EVENTS,
  /* the holiday on right now (the first one listed wins if two overlap), or null */
  current(t){t=t==null?now():t;for(const [id,e] of Object.entries(EVENTS)){try{if(e.songs&&e.songs.length&&e.active(t))return id}catch(_){}}return null},
  get:id=>EVENTS[id]||null,
  now};
})();
