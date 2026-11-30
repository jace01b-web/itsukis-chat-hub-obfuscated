/* js/db/quests-data.js - quest definitions (progress/claims live in IndexedDB `quests`) */
(function(){
'use strict';
const DAY=864e5,H=36e5;
window.ICH.QUESTS=[
 {id:'q_neon',title:'Neon Harbor 2099',sponsor:'Harbor+',desc:'Watch the featured trailer to earn Orbs.',reward:240,goal:1,event:'watch',kind:'video',hours:9*24+18,art:{a:'#0b1a33',b:'#e11d74',glyph:'bolt',seed:'neon'},req:'Watch the trailer (simulated)'},
 {id:'q_msg',title:'Chatterbox',sponsor:'ICH',desc:'Send 5 messages anywhere.',reward:240,goal:5,event:'message',kind:'play',hours:6*24,art:{a:'#14532d',b:'#22d3ee',glyph:'ghost',seed:'msg'},req:'Send 5 messages'},
 {id:'q_friend',title:'Say Hello',sponsor:'ICH',desc:'Send a friend request to someone new.',reward:150,goal:1,event:'friendRequest',kind:'play',hours:3*24,art:{a:'#7c2d12',b:'#f59e0b',glyph:'paw',seed:'fr'},req:'Send 1 friend request'},
 {id:'q_profile',title:'Fresh Look',sponsor:'ICH',desc:'Change a cosmetic on your profile.',reward:200,goal:1,event:'profile',kind:'play',hours:18.9,art:{a:'#4c1d95',b:'#ec4899',glyph:'star',seed:'pf'},req:'Edit your profile'},
 {id:'q_shop',title:'Window Shopper',sponsor:'ICH',desc:'Open the Shop.',reward:100,goal:1,event:'shopVisit',kind:'play',hours:48,art:{a:'#0f172a',b:'#6366f1',glyph:'moon',seed:'sh'},req:'Visit the Shop'},
 {id:'q_server',title:'Founder',sponsor:'ICH',desc:'Create your own server.',reward:400,goal:1,event:'serverCreate',kind:'play',hours:12*24,art:{a:'#064e3b',b:'#a3e635',glyph:'leaf',seed:'sv'},req:'Create 1 server'},
 {id:'q_react',title:'Reactionary',sponsor:'ICH',desc:'React to 3 messages.',reward:120,goal:3,event:'react',kind:'play',hours:5*24,art:{a:'#831843',b:'#fb7185',glyph:'ghost',seed:'rx'},req:'Add 3 reactions'},
 {id:'q_voice',title:'Say Something',sponsor:'ICH',desc:'Join a voice channel (simulated).',reward:180,goal:1,event:'voice',kind:'play',hours:7*24,art:{a:'#0c4a6e',b:'#38bdf8',glyph:'bot',seed:'vc'},req:'Join a voice channel'},
];
})();
