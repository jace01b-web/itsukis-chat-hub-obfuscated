/* js/core/legal.js - v1.20.6: Itsuki's Chat Hub's copyright notice.
 * The small "© Itsuki's Chat Hub" line on the sign-in page and at the bottom of Settings opens the full notice
 * (the same text as LICENSE.md). The browser console shows a short warning too. */
(function(){
'use strict';
const ICH=window.ICH=window.ICH||{};
const YEAR=Math.max(2026,new Date().getFullYear());
const SPAN=YEAR>2026?'2026–'+YEAR:'2026';
const LINE='© '+SPAN+' Itsuki’s Chat Hub. All rights reserved.';
/* [heading, paragraphs] */
const TEXT=[
 ['Copyright','Itsuki’s Chat Hub (“ICH”), including its website, source code, design, layout, look and feel, artwork, icons, logos, nameplates, decorations, profile effects, themes, sounds, animations, text and every other part of it (together, the “Software”), is © '+SPAN+' Itsuki’s Chat Hub. All rights reserved. The Software is protected by copyright law and international treaties. It is NOT open source, and no licence to it is granted to you except the right to use the official site, as published, through a normal web browser.'],
 ['What you may NOT do','Unless you have written permission from the owner of Itsuki’s Chat Hub, you may not, in whole or in part:',
  ['copy, reproduce, download for redistribution, mirror or re-host the Software or any part of it;',
   'modify, edit, patch, adapt, translate or create derivative works of it;',
   'mod it, inject scripts into it, or make or share userscripts, extensions, clients, “themes” or tools that change how it works or looks;',
   'fork it, clone it or re-upload it, from GitHub or anywhere else, or publish your own copy or version of it under any name;',
   'steal, rip, extract, scrape or reuse its assets: art, icons, nameplates, decorations, effects, themes, sounds, code, text or designs;',
   'reverse engineer, decompile or take apart the Software, except where the law expressly allows it;',
   'remove, hide or change this notice or any copyright or ownership marks;',
   'sell, rent, license, sublicense or otherwise make money from the Software or any part of it;',
   'use it, or anything taken from it, to build a competing or look-alike chat site;',
   'or help, encourage or allow anyone else to do any of these things.']],
 ['Enforcement','Doing any of the above is copyright infringement. Copies, mirrors, forks and look-alike sites will be reported and taken down with DMCA takedown notices (to GitHub, hosting providers, domain registrars and search engines), and the owner may take further legal action and seek every remedy the law allows, including damages. Accounts involved will be banned.'],
 ['GitHub','The code being visible on GitHub does not make it free to use. Viewing it does not give you any right to copy, modify, run, host or redistribute it. Forks and copies made outside the official repository are not permitted and will be reported.'],
 ['Third-party parts','Libraries, fonts, emoji artwork and services from other companies that the Software uses (for example Firebase and Google Fonts) belong to their owners and stay under their own licences. Everything else is Itsuki’s Chat Hub’s.'],
 ['Permission and reports','To ask for permission, or to report a copy of Itsuki’s Chat Hub, message the owner (account 3000) on Itsuki’s Chat Hub.']];
function html(){const esc=ICH.esc||(s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])));
  return '<div class="legal-doc"><p class="legal-line"><b>'+esc(LINE)+'</b></p>'+TEXT.map(([h,p,list])=>'<h3>'+esc(h)+'</h3><p>'+esc(p)+'</p>'+(list?'<ul>'+list.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')).join('')+'</div>'}
function plain(){return LINE+'\n\n'+TEXT.map(([h,p,list])=>h.toUpperCase()+'\n'+p+(list?'\n'+list.map(x=>'  - '+x).join('\n'):'')).join('\n\n')}
function show(){if(ICH.modal&&ICH.modal.open)ICH.modal.open({title:'Copyright',sub:'Itsuki’s Chat Hub',cls:'legal-modal',html:html(),footer:'<button class="btn" data-close>Got it</button>'});else alert(plain())}
/* the small line: a button that opens the full notice */
const small=cls=>'<button type="button" class="legal-small'+(cls?' '+cls:'')+'" data-act="legal">'+LINE+'</button>';
ICH.Legal={LINE,TEXT,html,plain,show,small};
if(ICH.actions)ICH.actions.legal=()=>show();
try{console.log('%cSTOP!','color:#ed4245;font:900 42px sans-serif;-webkit-text-stroke:1px #000');
  console.log('%c'+LINE+'\nCopying, modifying, modding, forking, re-hosting or ripping any part of this site (code, art, assets, designs) is not allowed and will be met with DMCA takedowns and legal action.\nIf someone told you to paste something here, they are trying to take over your account.','font:600 14px sans-serif')}catch(_){}
})();
