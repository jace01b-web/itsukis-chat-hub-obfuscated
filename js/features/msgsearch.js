/* js/features/msgsearch.js - v1.21.5 message search, like Discord's.
 *
 * Why it "didn't work": the top bar is rebuilt whenever anything in it changes (someone's status or activity, a topic,
 * the voice chip...), and that wiped what you were typing and took the cursor out of the box. Now the box keeps its text
 * and cursor through redraws, and the search lives here:
 *   - the dropdown under the box (on focus): Filters (from: / in: / has: / mentions: / more: before: after: during:
 *     pinned:), suggestions for each filter (people, channels, types, dates) and your search History (with a bin).
 *     Arrow keys / Enter / Tab pick; Escape closes.
 *   - the results panel on the right (where the member list is, which it hides while open): "N Results", Sort
 *     (Newest / Oldest / Most Relevant), results grouped by channel (# name) or DM (@ name), each a card like the Pinned
 *     Messages ones, with Jump. 25 a page with page buttons. Jumping keeps the panel open, like Discord.
 *   - v1.23.1: results come up as you type, and the channel you're in is searched to its very first message. This device keeps
 *     its own searchable copy of a channel's text (IX, saved in the browser per account; no pictures or files), filled once and
 *     then only topped up with what's new, so later searches don't read the database again. (Before: 2,000 messages back,
 *     400 in other channels, read again for every search, and a page with a deleted message in it ended the search.)
 *     Other channels of the server: 2,000 back, and all of it with "Search all of every channel" or in:channel (reading
 *     everything costs database traffic). Results from the saved copy are checked when shown: deleted ones disappear.
 *   - Ctrl+F (Cmd+F) jumps to the box.
 * Pinned Messages (chat.js A.showPins) uses the same cards (ICH.MsgSearch.card). */
(function(){
'use strict';
const ICH=window.ICH,{esc}=ICH,icon=ICH.icon,S=()=>ICH.Store,ui=ICH.ui,A=ICH.actions;
const MS=ICH.MsgSearch={};
Object.assign(ICH.ICONS,{paperclip:'<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  sort:'<path d="m3 16 4 4 4-4M7 20V4M21 8l-4-4-4 4M17 4v16"/>'});
const RM=()=>(ICH.MODE==='online'&&ICH.Remote&&ICH.Remote.scan)?ICH.Remote:null;
const ST={chId:null,q:'',open:false,sort:'new',page:0,res:[],busy:false,run:0,read:0,scope:null,sel:-1,items:[],dropOpen:false,lastQ:'',deep:false};
const PER=25,MAXRES=5000,LIM=2000;
const plainOf=m=>(ICH.Mentions?ICH.Mentions.plain(m.text||''):(m.text||''));
const HAS=[['link','link','A link'],['embed','link','An embed (a link preview)'],['file','paperclip','Any file'],['image','image','An image'],['video','video','A video'],['sound','music','A sound or voice message'],['gif','gif','A GIF'],['sticker','smile','A sticker'],['poll','chart','A poll']];
/* ---------------- this device's searchable copy of a channel (v1.23.1) ---------------- */
const IX=new Map();MS._ix=IX;
const ixKey=ch=>'srch1:'+S().meId()+':'+ch;
/* only what search needs; pictures stored inside a message are left out */
function slimRow(m){const o={id:m.id,chId:m.chId,authorId:m.authorId,at:m.at,text:m.text||''};if(m.sys)o.sys=m.sys;if(m.pinned)o.pinned=true;
  if(m.attach&&m.attach.length)o.attach=m.attach.map(a=>{const x={type:a.type};if(a.name)x.name=a.name;if(/^https:/.test(a.src||''))x.src=a.src;return x});return o}
/* {m: id -> row, lo: read back to here, hi: newest read, done: reached the very first message} */
function ixOf(ch){const k=ixKey(ch);let x=IX.get(k);if(x)return x;x={k,ch,m:new Map(),lo:Infinity,hi:0,done:false,read:0,saved:0,job:null,err:false};
  x.load=(async()=>{const R=RM();try{const v=R&&await R.KV.get(k);if(v&&Array.isArray(v.rows)){v.rows.forEach(m=>{if(!x.m.has(m.id)){m.old=true;x.m.set(m.id,m)}});x.lo=v.lo;x.hi=v.hi;x.done=v.done===true;x.saved=x.m.size}}catch(_){}})();IX.set(k,x);return x}
function ixSave(x){const R=RM();if(!R||(x.m.size===x.saved&&x.savedDone===x.done))return;x.saved=x.m.size;x.savedDone=x.done;
  try{const p=R.KV.set(x.k,{rows:[...x.m.values()].map(m=>{const o=Object.assign({},m);delete o.old;delete o.p;delete o.ok;return o}),lo:x.lo,hi:x.hi,done:x.done});if(p&&p.catch)p.catch(()=>{})}catch(_){}}
/* logging out removes the copies from this browser */
MS.forget=()=>{closePanel();const me=S().meId();IX.clear();const R=RM();if(R&&me)R.KV.wipe('srch1:'+me+':')};
/* bring a channel's copy up to date, then back to `lim` messages (Infinity = its first one). One reader per channel. */
function ixFill(ch,lim,alive,tick){const x=ixOf(ch);x.want=Math.max(x.want||0,lim);
  if(x.job)return x.job.then(()=>x.done||x.m.size>=lim||x.err||!alive()?null:ixFill(ch,lim,alive,tick));
  x.job=(async()=>{await x.load;const R=RM();if(!R)return;x.err=false;const N=400,start=Date.now()+(+R.skew||0)+6e4;
    const page=async before=>{let p;try{p=await R.scanPage(ch,before,N)}catch(_){p=await R.scanPage(ch,before,N)}p.rows.forEach(m=>x.m.set(m.id,slimRow(m)));x.read+=p.rows.length;tick();return p};
    try{
      /* 1. what's new since last time (kept separate until it meets the old copy, so a stop halfway can't leave a hole) */
      if(!(x.fresh>Date.now()-15e3)){let b=start,top=x.hi,first=x.hi>0;
        if(first){let nh=x.hi;for(;;){const p=await page(b);p.rows.forEach(m=>{if(m.at>nh)nh=m.at});if(!p.more||p.lo<=top)break;b=p.lo<b?p.lo:b-1;if(!alive()){x.fresh=0;return}}x.hi=nh}
        else{const p=await page(start);p.rows.forEach(m=>{if(m.at>x.hi)x.hi=m.at});if(!x.hi)x.hi=1;x.lo=p.lo===null?0:p.lo;x.done=!p.more}
        x.fresh=Date.now()}
      /* 2. older and older */
      let n=0;while(!x.done&&x.m.size<x.want&&alive()){const b=x.lo,p=await page(b);x.done=!p.more;if(p.lo!==null)x.lo=p.lo<b?p.lo:b-1;if(++n%15===0)ixSave(x)}
    }catch(e){x.err=true;console.warn('[search]',ch,e&&(e.code||e.message))}finally{ixSave(x)}})().finally(()=>{x.job=null;x.want=0});return x.job}
/* ---------------- where we are ---------------- */
function scope(){const r=ICH.route||{},me=S().meId();
  if(r.page==='dm'&&r.a){const d=S().dm(r.a);if(!d)return null;return {kind:'dm',chId:d.id,chs:[d.id],users:d.members.map(String),name:S().dmTitle(d)}}
  if(r.page==='server'&&r.a&&r.b){const s=S().server(r.a),c=S().channel(r.b);if(!s||!c)return null;
    const seen=x=>(x.type==='text'||x.type==='announce')&&(!ICH.chAllowed||ICH.chAllowed(x,me,'view'));
    return {kind:'server',sid:s.id,chId:c.id,chs:S().channels(s.id).filter(seen).map(x=>x.id),users:null,name:s.name}}
  return null}
function people(sc){if(!sc)return [];let ids=sc.users;
  if(!ids){const set=new Set();sc.chs.forEach(ch=>S().messages(ch).slice(-300).forEach(m=>set.add(String(m.authorId))));
    try{S().membersOf(sc.sid).slice(0,4000).forEach(m=>set.add(String(m.userId)))}catch(_){}ids=[...set]}
  return ids.map(id=>S().user(id)).filter(u=>u&&!u.deleted)}
/* ---------------- the query ---------------- */
const KEYS=['from','mentions','has','in','before','after','during','pinned'];
function tokens(q){const out=[],re=/(\b(?:from|mentions|has|in|before|after|during|pinned):)(?:"([^"]*)"|(\S*))/gi;let m,rest=q;
  while((m=re.exec(q))){out.push({k:m[1].slice(0,-1).toLowerCase(),v:(m[2]!=null?m[2]:m[3]||'').trim()})}
  rest=q.replace(re,' ').replace(/\s+/g,' ').trim();return {f:out.filter(t=>t.v),text:rest}}
const day=s=>{s=String(s||'').toLowerCase().trim();const n=new Date();n.setHours(0,0,0,0);if(s==='today')return n.getTime();if(s==='yesterday')return n.getTime()-864e5;
  let m=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);if(m)return new Date(+m[1],+m[2]-1,+m[3]).getTime();
  m=/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);if(m)return new Date(+m[3]<100?2000+ +m[3]:+m[3],+m[1]-1,+m[2]).getTime();return NaN};
function userOf(v,sc){v=String(v||'').replace(/^@/,'').toLowerCase();if(!v)return null;const l=people(sc);
  return l.find(u=>String(u.username||'').toLowerCase()===v)||l.find(u=>String(S().displayName(u.id)||'').toLowerCase()===v)||(S().userByName&&S().userByName(v))||null}
function chanOf(v,sc){v=String(v||'').replace(/^#/,'').toLowerCase();if(!sc||sc.kind!=='server')return null;return sc.chs.map(id=>S().channel(id)).find(c=>c&&String(c.name).toLowerCase()===v)||null}
/* a test for one message, from the query */
function compile(q,sc){const {f,text}=tokens(q),bad=[];const terms=text.toLowerCase().split(/\s+/).filter(Boolean);
  const from=new Set(),ment=new Set(),has=new Set(),ins=new Set();let lo=-Infinity,hi=Infinity,pin=null;
  f.forEach(t=>{if(t.k==='from'||t.k==='mentions'){const u=userOf(t.v,sc);if(!u)return bad.push(t.k+':'+t.v);(t.k==='from'?from:ment).add(String(u.id))}
    else if(t.k==='has'){const v=t.v.toLowerCase();if(!HAS.some(h=>h[0]===v))return bad.push('has:'+t.v);has.add(v)}
    else if(t.k==='in'){const c=chanOf(t.v,sc);if(!c)return bad.push('in:'+t.v);ins.add(c.id)}
    else if(t.k==='pinned'){pin=/^(true|yes|1)$/i.test(t.v)}
    else{const d=day(t.v);if(!isFinite(d))return bad.push(t.k+':'+t.v);if(t.k==='before')hi=Math.min(hi,d);else if(t.k==='after')lo=Math.max(lo,d+864e5-1);else{lo=Math.max(lo,d-1);hi=Math.min(hi,d+864e5)}}});
  const kinds=m=>{const a=m.attach||[],t=m.text||'',k=new Set();if(/https?:\/\/\S/i.test(t)){k.add('link');k.add('embed')}
    if(a.length)k.add('file');a.forEach(x=>{const ty=x&&x.type;if(ty==='image')k.add('image');if(ty==='gif'){k.add('gif');k.add('image')}if(ty==='video')k.add('video');if(ty==='audio')k.add('sound');if(ty==='sticker'){k.add('sticker');k.delete('file')}});if(m.poll)k.add('poll');return k};
  const test=m=>{if(!m||m.sys||m.deleted||(ICH.Vus&&ICH.Vus.isMsg(m))||S().hiddenKind(m))return 0;
    if(from.size&&!from.has(String(m.authorId)))return 0;if(ins.size&&!ins.has(m.chId))return 0;if(!(m.at>lo&&m.at<hi))return 0;if(pin!=null&&!!m.pinned!==pin)return 0;
    if(ment.size){const t=m.text||'';if(![...ment].some(id=>t.indexOf('<@'+id+'>')>=0))return 0}
    if(has.size){const k=kinds(m);if(![...has].every(h=>k.has(h)))return 0}
    if(!terms.length)return 1;let p=m.p;if(p===undefined){p=(plainOf(m)+' '+(m.attach||[]).map(a=>a&&a.name||'').join(' ')).toLowerCase();if(m.old!==undefined||m.idx)m.p=p}let score=0;
    for(const w of terms){const i=p.indexOf(w);if(i<0)return 0;score+=1+(p.split(w).length-2)*.3}return score};
  return {test,terms,bad,empty:!f.length&&!terms.length,ins}}
/* ---------------- history ---------------- */
const hist=()=>{const h=S().pref('searchHist',[]);return Array.isArray(h)?h.filter(x=>typeof x==='string').slice(0,8):[]};
function remember(q){const h=hist().filter(x=>x!==q);h.unshift(q);S().setPref('searchHist',h.slice(0,8))}
/* ---------------- the box ---------------- */
let input=null;
MS.bind=function(c){const i=document.getElementById('chatSearch');if(!i)return;input=i;const sc=scope();const id=sc?sc.chId:null;
  /* a new channel: a new search (Discord keeps one per channel) */
  if(ST.chId!==id){ST.deep=false;if(ST.open&&!(sc&&ST.scope&&sc.kind==='server'&&ST.scope.kind==='server'&&sc.sid===ST.scope.sid))closePanel(true);if(!ST.open)ST.q='';ST.chId=id}
  i.value=ST.q;i.setAttribute('autocomplete','off');i.setAttribute('spellcheck','false');const box=i.closest('.tsearch');if(box)box.classList.toggle('has-q',!!ST.q);
  if(box&&!box.querySelector('.ts-x')){const x=document.createElement('button');x.type='button';x.className='ts-x';x.setAttribute('aria-label','Clear search');x.innerHTML=icon('x',14);x.onmousedown=e=>{e.preventDefault();clear(true)};box.appendChild(x)}
  i.onfocus=()=>{ST.focus=true;warm();if(box)box.classList.add('foc');if(!(ST.open&&i.value.trim()&&!cur().key))drop()};/* results showing: the menu would cover them */
  i.onblur=()=>{setTimeout(()=>{if(document.activeElement!==input){ST.focus=false;if(box)box.classList.remove('foc');closeDrop()}},120)};
  i.oninput=()=>{ST.q=i.value;if(box)box.classList.toggle('has-q',!!ST.q);ST.sel=-1;typed()};
  i.onkeydown=e=>{const n=ST.items.length;
    if(e.key==='ArrowDown'&&ST.dropOpen&&n){e.preventDefault();ST.sel=(ST.sel+1)%n;mark()}
    else if(e.key==='ArrowUp'&&ST.dropOpen&&n){e.preventDefault();ST.sel=(ST.sel-1+n)%n;mark()}
    else if((e.key==='Enter'||e.key==='Tab')&&ST.dropOpen&&ST.sel>=0&&ST.items[ST.sel]){e.preventDefault();pick(ST.items[ST.sel])}
    else if(e.key==='Enter'){e.preventDefault();clearTimeout(liveT);go()}
    else if(e.key==='Escape'){e.preventDefault();if(ST.dropOpen)closeDrop();else if(ST.q)clear(false);else i.blur()}};
  if(ST.refocus){ST.refocus=false;i.focus();try{i.setSelectionRange(ST.caret,ST.caret)}catch(_){}}};
/* chat.js calls this before it rebuilds the top bar, so the cursor stays in the box */
MS.beforeRedraw=()=>{const i=document.getElementById('chatSearch');if(i&&document.activeElement===i){ST.refocus=true;ST.caret=i.selectionStart}};
function clear(keepFocus){ST.q='';if(input){input.value='';const b=input.closest('.tsearch');if(b)b.classList.remove('has-q');if(keepFocus)input.focus()}closePanel();if(keepFocus)drop()}
/* ---------------- the dropdown ---------------- */
let dropEl=null;
function closeDrop(){ST.dropOpen=false;ST.items=[];ST.sel=-1;if(dropEl){dropEl.remove();dropEl=null}}
function cur(){const v=input?input.value:'',pos=input?input.selectionStart:v.length,before=v.slice(0,pos),m=/(\S*)$/.exec(before),w=m?m[1]:'';
  const t=/^(from|mentions|has|in|before|after|during|pinned):(.*)$/i.exec(w);return {w,start:pos-w.length,end:pos,key:t?t[1].toLowerCase():null,val:t?t[2]:null}}
function drop(){if(!input||!ST.focus)return;const sc=scope();if(!sc)return closeDrop();const c=cur(),items=[];let h='';
  const row=(it,ic,main,sub)=>{items.push(it);return '<div class="sd-row" data-i="'+(items.length-1)+'" role="option">'+(ic||'')+'<div class="sd-t"><b>'+main+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</div></div>'};
  if(c.key==='from'||c.key==='mentions'){const v=c.val.replace(/^@/,'').toLowerCase();
    const l=people(sc).filter(u=>!v||String(u.username||'').toLowerCase().indexOf(v)>=0||String(S().displayName(u.id)||'').toLowerCase().indexOf(v)>=0).slice(0,8);
    h='<div class="sd-h">'+(c.key==='from'?'From user':'Mentions user')+'</div>'+(l.length?l.map(u=>row({ins:c.key+':'+u.username+' '},ui.avatar(u,24,{deco:false}),esc(S().displayName(u.id)),esc(u.username))).join(''):'<p class="sd-none">No one matches.</p>')}
  else if(c.key==='has'){const v=c.val.toLowerCase();h='<div class="sd-h">Message contains</div>'+HAS.filter(x=>!v||x[0].indexOf(v)===0).map(x=>row({ins:'has:'+x[0]+' '},'<span class="sd-ic">'+icon(x[1],18)+'</span>',x[0],x[2])).join('')}
  else if(c.key==='in'){if(sc.kind!=='server')h='<p class="sd-none">in: works in servers.</p>';else{const v=c.val.replace(/^#/,'').toLowerCase();
    h='<div class="sd-h">In channel</div>'+sc.chs.map(id=>S().channel(id)).filter(x=>x&&(!v||String(x.name).toLowerCase().indexOf(v)>=0)).slice(0,10).map(x=>row({ins:'in:'+x.name+' '},'<span class="sd-ic">'+icon('hash',18)+'</span>',esc(x.name),'')).join('')}}
  else if(c.key==='before'||c.key==='after'||c.key==='during'){const n=new Date(),f=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    h='<div class="sd-h">Date (YYYY-MM-DD)</div>'+[0,1,7,30,365].map(k=>{const d=new Date(n.getTime()-k*864e5);return row({ins:c.key+':'+f(d)+' '},'<span class="sd-ic">'+icon('calendar',18)+'</span>',f(d),k===0?'Today':k===1?'Yesterday':k===7?'A week ago':k===30?'A month ago':'A year ago')}).join('')}
  else if(c.key==='pinned'){h='<div class="sd-h">Pinned</div>'+row({ins:'pinned:true '},'<span class="sd-ic">'+icon('pin',18)+'</span>','true','Only pinned messages')+row({ins:'pinned:false '},'<span class="sd-ic">'+icon('pin',18)+'</span>','false','Only messages that aren’t pinned')}
  else{const F=[['from:','user','From a specific user','from: user'],sc.kind==='server'?['in:','hash','Sent in a specific channel','in: channel']:null,['has:','paperclip','Includes a specific type of data','has: link, embed or file'],['mentions:','at','Mentions a specific user','mentions: user']].filter(Boolean);
    h='<div class="sd-h">Filters</div>'+F.map(x=>row({ins:x[0],raw:1},'<span class="sd-ic">'+icon(x[1],20)+'</span>',esc(x[2]),'<b>'+esc(x[3].split(':')[0])+':</b>'+esc(x[3].split(':')[1]))).join('');
    if(ST.more)h+=[['before:','calendar','Before a date','before: 2026-12-01'],['after:','calendar','After a date','after: 2026-12-01'],['during:','calendar','On a day','during: today'],['pinned:','pin','Pinned or not','pinned: true']].map(x=>row({ins:x[0],raw:1},'<span class="sd-ic">'+icon(x[1],20)+'</span>',esc(x[2]),'<b>'+esc(x[3].split(':')[0])+':</b>'+esc(x[3].split(':').slice(1).join(':')))).join('');
    else h+=row({more:1},'<span class="sd-ic">'+icon('sliders',20)+'</span>','More filters','dates, pinned, and more');
    const H=hist().filter(x=>!c.w||x.toLowerCase().indexOf(input.value.trim().toLowerCase())>=0);
    if(H.length)h+='<div class="sd-sep"></div><div class="sd-h">History<button class="sd-bin" type="button" data-bin="1" aria-label="Clear search history" data-tip="Clear History">'+icon('trash',16)+'</button></div>'+H.map(x=>row({q:x},'<span class="sd-ic">'+icon('search',18)+'</span>',esc(x),'')).join('')}
  ST.items=items;if(ST.sel>=items.length)ST.sel=-1;
  if(!dropEl){dropEl=document.createElement('div');dropEl.className='sdrop';dropEl.setAttribute('role','listbox');document.body.appendChild(dropEl);
    dropEl.addEventListener('mousedown',e=>{e.preventDefault();const b=e.target.closest('[data-bin]');if(b){S().setPref('searchHist',[]);drop();return}const r=e.target.closest('.sd-row');if(r)pick(ST.items[+r.dataset.i])})}
  dropEl.innerHTML=h;ST.dropOpen=true;place();mark()}
function place(){if(!dropEl||!input)return;const r=(input.closest('.tsearch')||input).getBoundingClientRect(),w=Math.min(400,innerWidth-16);dropEl.style.width=w+'px';
  dropEl.style.left=Math.max(8,Math.min(r.right-w,innerWidth-w-8))+'px';dropEl.style.top=(r.bottom+6)+'px';dropEl.style.maxHeight=(innerHeight-r.bottom-20)+'px'}
addEventListener('resize',place);
function mark(){if(!dropEl)return;dropEl.querySelectorAll('.sd-row').forEach(r=>r.classList.toggle('sel',+r.dataset.i===ST.sel));const s=dropEl.querySelector('.sd-row.sel');if(s)s.scrollIntoView({block:'nearest'})}
function pick(it){if(!it||!input)return;if(it.more){ST.more=true;drop();return}
  if(it.q){input.value=ST.q=it.q;go();return}
  const c=cur(),v=input.value;let nv,pos;
  if(it.raw){const sp=c.w&&!c.key?c.start:c.end;nv=v.slice(0,sp)+(sp&&!/\s$/.test(v.slice(0,sp))?' ':'')+it.ins+v.slice(c.end);pos=nv.length-v.slice(c.end).length}
  else{nv=v.slice(0,c.start)+it.ins+v.slice(c.end).replace(/^\s+/,'');pos=c.start+it.ins.length}
  input.value=ST.q=nv;const b=input.closest('.tsearch');if(b)b.classList.add('has-q');input.focus();try{input.setSelectionRange(pos,pos)}catch(_){}ST.sel=-1;drop()}
/* ---------------- searching ---------------- */
let liveT=0;
/* typing: results straight away. While a filter (from: ...) is being typed, or the box is empty, its suggestions show instead */
function typed(){clearTimeout(liveT);const q=input?input.value.trim():'',c=cur();if(!q){closePanel();drop();return}if(c.key){drop();return}
  if(tokens(q).text.length===1&&!tokens(q).f.length){drop();return}
  liveT=setTimeout(()=>{closeDrop();go(true)},90)}
/* clicking into the box already starts reading this channel, so the first search is quicker too */
function warm(){const sc=scope();if(!sc||!RM()||ST.busy)return;const ch=sc.chId;ixFill(ch,Infinity,()=>ST.focus||ST.open,()=>{if(ST.open&&ST.scope&&ST.scope.chId===ch)refind()}).catch(()=>{})}
/* every match in what this device has: the open messages (always current) plus the copies */
function find(){const C=ST.C,chs=ST.chs,res=new Map(),R=RM(),add=(m,ix)=>{if(res.size>=MAXRES||res.has(m.id)||(R&&R.isGone(m.id)))return;if(ix)m.idx=true;const s=C.test(m);if(s)res.set(m.id,Object.assign({},m,{_s:s}))};
  chs.forEach(ch=>{const live=new Set();S().messages(ch).forEach(m=>{live.add(m.id);add(m)});if(R)ixOf(ch).m.forEach(m=>{if(!live.has(m.id))add(m,true)})});
  ST.res=[...res.values()];ST.read=R?chs.reduce((a,ch)=>a+ixOf(ch).m.size,0):0}
let findT=0;function refind(){if(findT)return;findT=setTimeout(()=>{findT=0;if(!ST.open||!ST.C)return;find();show()},120)}
function go(live){const q=(input?input.value:ST.q).trim();ST.q=q;const sc=scope();if(!live)closeDrop();if(!q||!sc)return;
  const C=compile(q,sc);if(C.bad.length&&C.empty)return live?undefined:ICH.toast('Couldn’t understand '+C.bad.join(', ')+'.','err');
  if(C.empty)return;if(!live){remember(q);if(input)input.blur()}
  const same=ST.open&&ST.lastQ===q&&ST.scope&&ST.scope.chId===sc.chId;if(!same)ST.page=0;ST.lastQ=q;ST.scope=sc;ST.open=true;ST.bad=C.bad;ST.C=C;ST.chs=C.ins.size?[...C.ins]:sc.chs;
  find();show();fill(sc,C)}
function fill(sc,C){if(!RM())return;const run=++ST.run,alive=()=>run===ST.run&&ST.open,chs=ST.chs;ST.busy=true;
  (async()=>{await Promise.all(chs.map(ch=>ixOf(ch).load));if(!alive())return;refind();
    const order=[sc.chId].concat(chs.filter(x=>x!==sc.chId)).filter(x=>chs.includes(x)),full=ch=>ch===sc.chId||C.ins.size>0||ST.deep||chs.length===1;
    /* the channel you're in first, then the others three at a time */
    const one=ch=>ixFill(ch,full(ch)?Infinity:LIM,alive,refind).catch(()=>{});if(order[0]===sc.chId)await one(order.shift());
    await Promise.all([0,1,2].map(async()=>{while(order.length&&alive())await one(order.shift())}));
    if(!alive())return;ST.busy=false;find();show()})()}
A.srchDeep=()=>{ST.deep=true;if(ST.scope&&ST.C){fill(ST.scope,ST.C);show()}};
/* results that came from the saved copy: make sure they still exist (and still say that) once they're on screen */
let verT=0;function verify(l){const R=RM();if(!R||!R.msgNow)return;clearTimeout(verT);verT=setTimeout(async()=>{let ch=false;
    await Promise.all(l.map(async m=>{const x=IX.get(ixKey(m.chId)),r=x&&x.m.get(m.id);if(!r||r.ok||S().messages(m.chId).some(z=>z.id===m.id))return;r.ok=true;const n=await R.msgNow(m.chId,m.id);
      if(n===undefined){r.ok=false;return}if(n===null){x.m.delete(m.id);ch=true}else{const y=slimRow(n);y.ok=true;if(y.text!==r.text||!!y.pinned!==!!r.pinned)ch=true;x.m.set(m.id,y)}if(n===null||ch)x.saved=-1}));
    if(ch){IX.forEach(x=>{if(x.saved===-1&&!x.job)ixSave(x)});refind()}},60)}
MS.run=q=>{clearTimeout(liveT);if(input){input.value=q;ST.q=q}go()};
/* ---------------- results panel ---------------- */
function sorted(){const l=ST.res.slice();if(ST.sort==='old')l.sort((a,b)=>a.at-b.at);else if(ST.sort==='rel')l.sort((a,b)=>(b._s-a._s)||(b.at-a.at));else l.sort((a,b)=>b.at-a.at);return l}
const hl=(t,terms)=>{let h=esc(t);if(!terms.length)return h;const re=new RegExp('('+terms.map(w=>esc(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','gi');return h.replace(re,'<mark>$1</mark>')};
/* one message as a card (search results and Pinned Messages) */
MS.card=function(m,o){o=o||{};const u=S().user(m.authorId)||{id:m.authorId},txt=plainOf(m),a=(m.attach||[]).filter(Boolean),img=a.find(x=>(x.type==='image'||x.type==='gif')&&x.src&&/^(data:image\/|https:)/.test(x.src));
  const other=a.filter(x=>x!==img).map(x=>x.type==='sticker'?'Sticker':x.type==='audio'?'Voice message':x.type==='video'?'Video':x.type==='gif'?'GIF':x.type==='image'?'Image':(x.name||'File'));
  return '<div class="mcard'+(o.cls?' '+o.cls:'')+'" data-act="'+(o.act||'srchJump')+'" data-id="'+esc(m.id)+'" data-ch="'+esc(m.chId||'')+'" role="button" tabindex="0">'+ui.avatar(u,40,{deco:false})+
    '<div class="mc-b"><div class="mc-h"><span class="mc-n">'+(ui.name?ui.name(u):esc(S().displayName(u.id)))+'</span><small>'+ICH.stamp(m.at)+'</small></div>'+
    (txt?'<div class="mc-t">'+hl(txt.length>900?txt.slice(0,900)+'…':txt,o.terms||[])+'</div>':'')+
    (img?'<img class="mc-img" src="'+esc(img.src)+'" alt="" loading="lazy">':'')+(other.length?'<div class="mc-att">'+icon('paperclip',14)+' '+esc(other.join(', '))+'</div>':'')+(m.poll?'<div class="mc-att">'+icon('chart',14)+' Poll</div>':'')+'</div>'+
    '<div class="mc-tools">'+(o.tools||'')+'<button class="mc-jump" type="button" data-act="'+(o.act||'srchJump')+'" data-id="'+esc(m.id)+'" data-ch="'+esc(m.chId||'')+'">Jump</button></div></div>'};
function panelHtml(){const l=sorted(),n=l.length,pages=Math.max(1,Math.ceil(n/PER)),p=Math.min(ST.page,pages-1),terms=ST.C?ST.C.terms:[],sc=ST.scope;
  let h='<div class="srp-head"><b>'+(n>=MAXRES?MAXRES+'+':n)+(ST.busy?'+':'')+' Result'+(n===1&&!ST.busy?'':'s')+'</b><span class="srp-sp"></span>'+
    '<button class="btn sm secondary srp-b" data-act="srchSort">'+icon('sort',16)+' '+({new:'Newest',old:'Oldest',rel:'Relevant'}[ST.sort])+'</button><button class="ibtn" data-act="srchClose" data-tip="Close" aria-label="Close search">'+icon('x',18)+'</button></div>'+
    '<div class="srp-q">'+icon('search',14)+' '+esc(ST.lastQ)+'</div>'+(ST.bad&&ST.bad.length?'<p class="srp-warn">'+icon('alert',14)+' Ignored: '+esc(ST.bad.join(', '))+'</p>':'');
  h+='<div class="srp-list">';
  if(!n&&!ST.busy)h+='<div class="srp-empty">'+icon('search',56)+'<b>No results found</b><p class="muted">Try a different word or filter'+(sc&&sc.kind==='server'?'':'')+'.</p></div>';
  let last=null;l.slice(p*PER,p*PER+PER).forEach(m=>{if(m.chId!==last){last=m.chId;const c=S().channel(m.chId),d=!c&&S().dm(m.chId);
      h+='<div class="srp-g">'+(c?icon('hash',16)+' '+esc(c.name):'@ '+esc(d?S().dmTitle(d):''))+'</div>'}h+=MS.card(m,{terms})});
  if(ST.busy)h+='<div class="loadmore auto"><span class="spin"></span>Searching older messages… ('+ST.read.toLocaleString()+' so far). Next time this is instant.</div>';
  else{const x=RM()?(ST.chs||[]).map(ixOf):[],bad=x.filter(y=>y.err),part=x.filter(y=>!y.err&&!y.done);
    if(bad.length)h+='<p class="srp-foot">Couldn’t read all of '+esc(bad.slice(0,3).map(y=>{const c=S().channel(y.ch);return c?'#'+c.name:'this chat'}).join(', '))+'. Press Enter to try again.</p>';
    if(part.length)h+='<p class="srp-foot">Other channels: the newest '+LIM.toLocaleString()+' messages in each. <button class="lnk" type="button" data-act="srchDeep">Search all of every channel</button></p>'}
  h+='</div>';
  if(pages>1){const b=(i,lab,dis)=>'<button class="srp-pg'+(i===p&&!lab?' on':'')+'" data-act="srchPage" data-p="'+i+'"'+(dis?' disabled':'')+'>'+(lab||i+1)+'</button>';let s='';const from=Math.max(0,Math.min(p-2,pages-5)),to=Math.min(pages,from+5);
    s+=b(p-1,icon('left',14),p===0);for(let i=from;i<to;i++)s+=b(i);s+=b(p+1,icon('right',14),p>=pages-1);h+='<div class="srp-pages">'+s+'</div>'}
  return '<div class="srp" role="region" aria-label="Search results">'+h+'</div>'}
let pT=0;
function show(){if(pT)return;pT=requestAnimationFrame(()=>{pT=0;paint()})}
function paint(){if(!ST.open)return;const ct=document.getElementById('content');if(!ct)return;let el=document.getElementById('srchPanel');
  if(!el){el=document.createElement('aside');el.id='srchPanel';const a=document.getElementById('aside');ct.insertBefore(el,a||null)}
  const k=el.querySelector('.srp-list'),top=k?k.scrollTop:0,h=panelHtml();if(el.__h!==h){el.innerHTML=h;el.__h=h;const k2=el.querySelector('.srp-list');if(k2&&!el.__reset)k2.scrollTop=top;el.__reset=false}
  ct.classList.add('srch-open');const l=sorted(),p=Math.min(ST.page,Math.max(0,Math.ceil(l.length/PER)-1));verify(l.slice(p*PER,p*PER+PER));l.slice(p*PER,p*PER+PER).forEach(m=>{const R=RM();if(R&&R.wantUser)R.wantUser(String(m.authorId))})}
function closePanel(silent){ST.open=false;ST.run++;ST.busy=false;ST.res=[];ST.C=null;const el=document.getElementById('srchPanel');if(el)el.remove();const ct=document.getElementById('content');if(ct)ct.classList.remove('srch-open')}
MS.close=closePanel;MS.isOpen=()=>ST.open;
/* the panel survives page redraws (they rebuild #content's children only for the page / side panel, but just in case) */
new MutationObserver(()=>{if(ST.open&&!document.getElementById('srchPanel')){const sc=scope();if(sc&&ST.scope&&(sc.chId===ST.chId||(sc.kind==='server'&&ST.scope.kind==='server'&&sc.sid===ST.scope.sid)))paint();else closePanel()}}).observe(document.documentElement,{childList:true,subtree:true});
/* ---------------- actions ---------------- */
A.srchClose=()=>clear(false);
A.srchPage=el=>{ST.page=Math.max(0,+el.dataset.p||0);const p=document.getElementById('srchPanel');if(p)p.__reset=true;paint();const k=document.querySelector('#srchPanel .srp-list');if(k)k.scrollTop=0};
A.srchSort=el=>ICH.menu.openFor(el,[{header:'Sort by'},{label:'Newest',checked:ST.sort==='new',onClick:()=>{ST.sort='new';ST.page=0;paint()}},{label:'Oldest',checked:ST.sort==='old',onClick:()=>{ST.sort='old';ST.page=0;paint()}},{label:'Most Relevant',checked:ST.sort==='rel',onClick:()=>{ST.sort='rel';ST.page=0;paint()}}],{align:'right'});
/* Jump: goes to the channel if it's another one, loads the messages around it and flashes it. The panel stays open. */
A.srchJump=el=>{const id=String(el.dataset.id||''),ch=String(el.dataset.ch||'');if(!id)return;const r=ICH.route||{};
  const here=(r.page==='dm'&&r.a===ch)||(r.page==='server'&&r.b===ch);
  if(here||!ch){ICH.Chat.jump(r.page==='dm'?r.a:r.b,id);return}
  const c=S().channel(ch);if(c){ST.chId=ch;ICH.go('server/'+c.serverId+'/'+ch)}else if(S().dm(ch))ICH.go('dm/'+ch);else return;
  let n=0;const t=setInterval(()=>{const R2=ICH.route||{};if((R2.b===ch||R2.a===ch)&&document.getElementById('msgs')){clearInterval(t);ICH.Chat.jump(ch,id)}else if(++n>40)clearInterval(t)},100)};
document.addEventListener('keydown',e=>{if(e.target&&e.target.matches&&e.target.matches('.mcard')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();const a=A[e.target.dataset.act];if(a)a(e.target)}
  /* Ctrl+F / Cmd+F: the search box (on a chat page) */
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&String(e.key).toLowerCase()==='f'){const i=document.getElementById('chatSearch');if(i&&i.offsetParent){e.preventDefault();i.focus();i.select()}}});
MS._state=ST;
})();
