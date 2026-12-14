/* tests/rules.cursor.test.js - v1.19.4: the custom cursor setting (Fancy Cursor included) saves, bad values are refused. */
const {makeSim}=require('./rulesim.js');const rules=require('../firebase/rules.json');
const tree={uidToId:{U1:'3000',U2:'4000'},idToUid:{'3000':'U1','4000':'U2'},users:{'3000':{username:'suki'},'4000':{username:'b'}}};
const F='abcdefghijklmnopqrstuv';
const cases=[
 ['fancy only',{on:true,size:28,hot:'tl',t:1,fancy:true},true],
 ['old (no fancy)',{on:true,size:28,hot:'c',t:1,n:{fid:F,from:'file'}},true],
 ['both pics + link',{on:false,size:16,hot:'tl',t:2,fancy:false,n:{fid:F,from:'link',url:'https://x.com/a.png'},p:{fid:F,from:'file'}},true],
 ['fancy not bool',{on:true,size:28,hot:'tl',t:1,fancy:'yes'},false],
 ['too big',{on:true,size:300,hot:'tl',t:1},false],
 ['picture data in pref',{on:true,size:28,hot:'tl',t:1,n:{fid:F,from:'file',src:'data:image/png;base64,AAAA'}},false],
 ['extra key',{on:true,size:28,hot:'tl',t:1,junk:1},false],
 ['bad link',{on:true,size:28,hot:'tl',t:1,n:{fid:F,from:'link',url:'javascript:alert(1)'}},false],
];
let bad=0;for(const [n,v,want] of cases){const sim=makeSim(rules,JSON.parse(JSON.stringify(tree)));let ok;try{const r=sim.update('U1',{'ich2/prefs/3000/cursor':{value:v}},Date.now());ok=r===undefined||r===true||(r&&r.ok!==false&&!r.error)}catch(e){ok=false}
 console.log((ok===want?'PASS':'FAIL'),n,ok);if(ok!==want)bad++}
{const sim=makeSim(rules,JSON.parse(JSON.stringify(tree)));let ok;try{const r=sim.update('U2',{'ich2/prefs/3000/cursor':{value:{on:true,size:28,hot:'tl',t:1,fancy:true}}},Date.now());ok=r===undefined||r===true||(r&&r.ok!==false&&!r.error)}catch(e){ok=false}console.log(ok?'FAIL':'PASS','someone else');if(ok)bad++}
{const sim=makeSim(rules,JSON.parse(JSON.stringify(tree)));let ok;try{const r=sim.update('U1',{'ich2/prefs/3000/emojiFavs':{value:['😀']},'ich2/prefs/3000/cursor':null},Date.now());ok=r===undefined||r===true||(r&&r.ok!==false&&!r.error)}catch(e){ok=false}console.log(ok?'PASS':'FAIL','other prefs + delete');if(!ok)bad++}
console.log("rules.cursor: "+(10-bad)+" passed, "+bad+" failed");process.exit(bad)
