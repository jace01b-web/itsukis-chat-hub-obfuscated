/* js/features/legacy-import-ui.js - Settings > Advanced > "Import existing ICH data" (read-only, local file, dry run first) */
(function(){
'use strict';
const ICH=window.ICH,{$,$$,esc,icon}=Object.assign({},ICH,{icon:ICH.icon}),A=ICH.actions;
A.legacyImport=()=>{
  let res=null,loadRemote=false,meId=null;
  ICH.modal.open({title:'Import existing ICH data',sub:'Read-only. Your live database is never contacted.',cls:'legacy-imp',
    html:'<div class="scope-note">'+icon('shield',16)+'<div><b>How this stays safe</b><br>You export a JSON file yourself and pick it here. It is read in this browser tab only. Nothing is sent anywhere, nothing is written to Firebase, and emails, sessions, tokens and IP records are never copied. A backup of the current browser data is made first.</div></div>'+
      '<ol class="steps"><li>Firebase console \u2192 Realtime Database \u2192 \u22EE (top right) \u2192 <b>Export JSON</b>.</li><li>Choose that file below. You\u2019ll see a dry-run report before anything changes.</li></ol>'+
      '<label class="btn secondary up">'+icon('upload',14)+' Choose export file<input type="file" id="legFile" accept="application/json,.json" hidden></label><span id="legName" class="muted sm"></span><div id="legReport"></div>',
    footer:'<button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="legGo" disabled>Import into this browser</button>',
    mount:(el,close)=>{
      const rep=$('#legReport',el),go=$('#legGo',el);
      const draw=()=>{if(!res)return;
        if(!res.ok){rep.innerHTML='<p class="errt">'+esc(res.error)+'</p>';go.disabled=true;return}
        const c=res.counts;
        rep.innerHTML='<h3>Dry-run report</h3><div class="counts">'+Object.entries(c).filter(([k,v])=>v).map(([k,v])=>'<span class="chip">'+k+': '+v+'</span>').join('')+'</div>'+
          (res.warnings.length?'<ul class="warns">'+res.warnings.map(w=>'<li>'+icon('info',14)+' '+esc(w)+'</li>').join('')+'</ul>':'')+
          (Object.keys(res.skipped).length?'<details><summary>Left out on purpose ('+Object.keys(res.skipped).length+')</summary><ul>'+Object.entries(res.skipped).map(([k,v])=>'<li>'+esc(k)+(v>1?' ('+v+')':'')+'</li>').join('')+'</ul></details>':'')+
          '<label class="chk"><input type="checkbox" id="legRemote"> Load remote images (makes read-only image requests to wherever they are hosted)</label>'+
          '<label class="lbl">Which account is you?</label><input class="input" id="legQ" placeholder="Search username" autocomplete="off"><div class="pk-list" id="legList">'+res.candidates.slice(0,400).map(u=>'<label class="pk-row" data-q="'+esc((u.username+' '+u.display).toLowerCase())+'"><input type="radio" name="legMe" value="'+esc(u.id)+'"><span>'+esc(u.display)+' <small>'+esc(u.username)+'</small></span></label>').join('')+'</div><label class="lbl">Choose a password for logging in here</label><input class="input" id="legPw" type="password" autocomplete="new-password" placeholder="At least 8 characters (stored only as a hash in this browser)">';
        $('#legRemote',el).onchange=e=>{loadRemote=e.target.checked;analyzeFile(true)};
        $('#legQ',el).oninput=e=>$$('#legList .pk-row',el).forEach(r=>r.hidden=!r.dataset.q.includes(e.target.value.toLowerCase()));
        ICH.on(el,'change','input[name="legMe"]',i=>{meId=i.value;go.disabled=false});
        if(meId){const r=$('input[name="legMe"][value="'+CSS.escape(meId)+'"]',el);if(r){r.checked=true;go.disabled=false}}
      };
      let json=null;
      const analyzeFile=(keep)=>{if(!json)return;res=ICH.Legacy.analyze(json,{loadRemote});if(!keep)meId=null;draw()};
      $('#legFile',el).onchange=async e=>{const f=e.target.files[0];if(!f)return;$('#legName',el).textContent=' '+f.name+' ('+(f.size/1048576).toFixed(1)+' MB)';
        rep.innerHTML='<p class="muted">Reading\u2026</p>';
        try{json=JSON.parse(await f.text())}catch(err){res={ok:false,error:'That file is not valid JSON ('+err.message+').'};draw();return}
        await new Promise(r=>setTimeout(r,20));analyzeFile(false)};
      go.onclick=async()=>{if(!res||!res.ok||!meId)return;
        if(!await ICH.modal.confirm({title:'Replace current browser data?',text:'The current demo/browser data is backed up first (Settings \u2192 Advanced \u2192 Backups), then replaced with your imported data. Nothing outside this browser is touched.',ok:'Import'}))return;
        const pw=$('#legPw',el).value,pe=ICH.Auth.validatePassword(pw);if(pe)return ICH.toast('Password: '+pe,'err');
        go.disabled=true;go.textContent='Importing\u2026';
        try{await ICH.Legacy.apply(res,meId);await ICH.Auth.setPassword(meId,pw);await ICH.IDB.meta.set('session',meId);close();ICH.applyAppearance();ICH.toast('Imported. Your original data was not modified.','ok');ICH.go('friends/online');ICH.refresh(['*'])}
        catch(err){ICH.toast('Import failed: '+err.message,'err');go.disabled=false;go.textContent='Import into this browser'}};
    }});
};
})();
