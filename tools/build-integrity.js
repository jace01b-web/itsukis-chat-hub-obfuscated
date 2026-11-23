#!/usr/bin/env node
/* tools/build-integrity.js  (v54.11.1)
 *
 *   node tools/build-integrity.js          writes build.json
 *   node tools/build-integrity.js --check  exits 1 if build.json is missing or out of date
 *
 * WHY. index.html loads every stylesheet and script from the GitHub repo at runtime, trying
 * raw.githubusercontent first and two CDN mirrors after it. The mirrors can be hours behind a
 * push (jsDelivr caches a branch for up to 12 hours), so without a check a single hiccup on raw
 * could boot the NEW index.html with an OLD file from a mirror - two releases mixed together.
 * build.json records, for this build label, a checksum of every file the page loads. The page
 * only uses a copy whose checksum matches (see fetchRel() in index.html).
 *
 * RUN IT whenever any css/ or js/ file, or the build label, changes - `npm run build` does it,
 * and `npm test` fails while build.json is stale. Push build.json together with the files.
 *
 * The checksum is cyrb53 over the text with carriage returns and a leading BOM removed, plus the
 * length. It is the same function as sig() in index.html; test/security/integrity.js checks
 * that the two agree. It detects a different VERSION of a file. It is not a signature and is not
 * meant to stop an attacker who can already write to the repository.
 */
'use strict';
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');

function norm(t){return String(t).replace(/^﻿/,'').replace(/\r/g,'')}
function sig(t){
  t=norm(t);
  let h1=0xdeadbeef,h2=0x41c6ce57;
  for(let i=0;i<t.length;i++){const ch=t.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507);h1^=Math.imul(h2^(h2>>>13),3266489909);
  h2=Math.imul(h2^(h2>>>16),2246822507);h2^=Math.imul(h1^(h1>>>13),3266489909);
  return (h2>>>0).toString(16).padStart(8,'0')+(h1>>>0).toString(16).padStart(8,'0')+':'+t.length;
}

/* The lists index.html actually loads, read out of index.html itself. */
function loaderLists(html){
  const grab=name=>{
    const m=new RegExp('var '+name+'=(\\[[^\\]]*\\]);').exec(html);
    if(!m)throw new Error('index.html: could not find the '+name+' list in the raw-link bootstrap');
    return JSON.parse(m[1]);
  };
  const css=grab('CSS').map(f=>'css/'+f+'.css');
  const js=grab('JS');
  const late=grab('STATIC_LATE');
  return {css,js,late};
}
function buildLabel(html){
  const m=/<meta name="build-version" content="([^"]+)">/.exec(html);
  if(!m)throw new Error('index.html has no <meta name="build-version">');
  return m[1];
}
function compute(root){
  root=root||ROOT;
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const L=loaderLists(html);
  const all=[...new Set([...L.css,...L.js,...L.late])].sort();
  const missing=all.filter(f=>!fs.existsSync(path.join(root,f)));
  if(missing.length)throw new Error('index.html lists files that do not exist:\n  '+missing.join('\n  '));
  const files={};
  all.forEach(f=>{files[f]=sig(fs.readFileSync(path.join(root,f),'utf8'))});
  return {build:buildLabel(html),algo:'cyrb53-nocr',generated:'tools/build-integrity.js',files};
}
function serialize(o){return JSON.stringify(o,null,1)+'\n'}

module.exports={sig,norm,compute,loaderLists,buildLabel,serialize};

if(require.main===module){
  const want=compute();
  const out=path.join(ROOT,'build.json');
  if(process.argv.includes('--check')){
    let have=null;try{have=JSON.parse(fs.readFileSync(out,'utf8'))}catch(_){}
    if(!have){console.error('build.json is missing. Run: node tools/build-integrity.js');process.exit(1)}
    const bad=[];
    if(have.build!==want.build)bad.push('build label: build.json says '+have.build+', index.html says '+want.build);
    Object.keys(want.files).forEach(f=>{if(have.files[f]!==want.files[f])bad.push(f+(have.files[f]?' changed':' not listed'))});
    Object.keys(have.files||{}).forEach(f=>{if(!want.files[f])bad.push(f+' listed but no longer loaded')});
    if(bad.length){console.error('build.json is out of date:\n  '+bad.join('\n  ')+'\nRun: node tools/build-integrity.js');process.exit(1)}
    console.log('build.json is current ('+Object.keys(want.files).length+' files, build '+want.build+')');
  }else{
    fs.writeFileSync(out,serialize(want));
    console.log('wrote build.json: build '+want.build+', '+Object.keys(want.files).length+' files');
  }
}
