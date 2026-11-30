/* tests/serve.js - tiny static server (no deps). node tests/serve.js [port] [prefix]
 * prefix simulates GitHub Pages project sites, e.g. /itsukis-chat-hub/  */
const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),port=+process.argv[2]||8080;let prefix=process.argv[3]||'/';if(!prefix.endsWith('/'))prefix+='/';
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);
  if(!u.startsWith(prefix)){r.writeHead(404);return r.end('not found (served under '+prefix+')')}
  u=u.slice(prefix.length)||'index.html';const f=path.join(root,u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('404')}
  r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(r)}).listen(port,()=>console.log('serving '+root+' at http://127.0.0.1:'+port+prefix));
