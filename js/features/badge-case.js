/* js/features/badge-case.js - v1.30.6: all of somebody's badges, in the Badges tab of their full profile. "+X" on any card opens it.
 * Reads the same badges the card shows (ui.badges), so paid, server and Nitro badges are in here too. The big one on top is the badge you picked. */
(function(){
'use strict';
const ICH=window.ICH,ui=ICH.ui,esc=ICH.esc,S=()=>ICH.Store;
const ABOUT={owner:'Owns Itsuki’s Chat Hub.',mod:'Helps keep ICH safe.',dev:'Builds ICH.',contributor:'Helped make ICH better.',early:'Was here early on.',bug:'Found and reported bugs.',quest:'Completed a Quest.',boost:'Boosted a server.',halcyon:'From Halcyon.',
  /* #1 has all four, so these say who gets them, not "#2" */wf26gold:'For 1st place in Winterfest 2026.',wf26silver:'For the top 2 of Winterfest 2026.',wf26bronze:'For the top 3 of Winterfest 2026.',wf26top10:'For the top 10 of Winterfest 2026.'};
/* [{k, name, lines, about, art, ev}] in the order of the card */
function list(u){const t=document.createElement('template');t.innerHTML=ui.badges(u)||'';const X=ICH.XMAS;
  return [...t.content.querySelectorAll('.bdg')].map((e,i)=>{const k=e.dataset.b||'',tip=(e.dataset.tip||(e.querySelector('[data-tip]')||{dataset:{}}).dataset.tip||'').split('\n'),it=X&&X.ITEMS['bd_'+k];
    e.querySelectorAll('[data-tip]').forEach(x=>x.removeAttribute('data-tip'));e.removeAttribute('data-tip');
    const plan=e.classList.contains('plan-bdg'),own=e.classList.contains('ms-bdg'),paid=e.classList.contains('rfx-badge');
    let name=tip[0]||'Badge',lines=tip.slice(1).filter(x=>x&&!/^Earned in /.test(x)),about=ABOUT[k]||(it?it.desc:'');
    if(plan){const m=/^(.*?)(?: since (.*?))?(?: \((.*)\))?$/.exec(name);if(m){name=m[1]==='Subscriber'?'Nitro':m[1];lines=[m[2]?'Since '+m[2]:'',m[3]||''].filter(Boolean);about='Subscribed to '+name.replace(/ subscriber$/,'')+'.'}}
    else if(own){const a=name.split(' · ');name='Server Owner';lines=a[1]?[a[1]]:[];about=a[0]+'.'}
    else if(paid)about='Has the '+name+' role.';
    return {i,k,name,lines,about,art:e.outerHTML,ev:!!it}})}
const big=b=>'<div class="bc-big"><span class="bc-glow" aria-hidden="true">'+b.art+'</span><span class="bc-art">'+b.art+'</span></div><div class="bc-txt"><b>'+esc(b.name)+'</b>'+(b.about?'<p>'+esc(b.about)+'</p>':'')+(b.lines.length?'<div class="bc-facts">'+b.lines.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+'</div>';
/* the short line under a tile: the place or the date, whatever says most */
const small=b=>{const p=b.lines.map(x=>(/^Placed (#\d+)/.exec(x)||/^(#1 in week [\d, ]+\d)/.exec(x)||[])[1]).find(Boolean),d=(b.lines.map(x=>(/^(?:Awarded|Since) (.*)$/.exec(x)||[])[1]).find(Boolean)||'').replace(/^(\w{3})\w* /,'$1 ');return p?p+(d?' · '+d:''):d};
const tile=(b,on)=>'<button class="bc-tile'+(on?' on':'')+'" type="button" data-bc="'+b.i+'" aria-pressed="'+on+'"><span class="bc-art">'+b.art+'</span><b>'+esc(b.name)+'</b><small>'+esc(small(b))+'</small></button>';
ICH.BadgeCase={count:u=>list(u).length,
  html(u,sel){const l=list(u);if(!l.length)return '';const s=l[sel]||l[0],grp=(t,a)=>a.length?'<div class="bc-h">'+esc(t)+'<i>'+a.length+'</i></div><div class="bc-grid">'+a.map(b=>tile(b,b===s)).join('')+'</div>':'';
    return '<div class="bc"><div class="bc-show" aria-live="polite">'+big(s)+'</div>'+grp('Itsuki’s Chat Hub',l.filter(b=>!b.ev))+grp('Winterfest 2026',l.filter(b=>b.ev))+'</div>'},
  pick(box,u,i){const b=list(u)[i];if(!b)return;box.querySelector('.bc-show').innerHTML=big(b);box.querySelectorAll('.bc-tile').forEach(t=>{const on=+t.dataset.bc===i;t.classList.toggle('on',on);t.setAttribute('aria-pressed',String(on))});
    box.querySelector('.bc-show').scrollIntoView({block:'nearest',behavior:document.documentElement.classList.contains('reduce-motion')?'auto':'smooth'})}};
})();
