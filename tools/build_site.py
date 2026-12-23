#!/usr/bin/env python3
"""tools/build_site.py - makes index.html (v1.24.0; replaces build_launch.py, launch.html is gone).

  index.html    a small page that works anywhere: tools/index.template.html + tools/loader.js + the list of the site's files with
                their size and SHA-256. The launcher opens this same index.html. It isn't edited by hand.
  version.json  {build, n, version, file, bytes} - tiny, polled by the site and the launcher to spot new releases.

Run it (python3 tools/build_site.py) after EVERY change to a js / css file, then upload everything to the GitHub repo.
To add a file: put its <link> / <script> line in tools/index.template.html (the order matters) and run this.
"""
import datetime, hashlib, json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
for t in ('sync_filter.py', 'sync_xmas.py'):
    subprocess.check_call([sys.executable, os.path.join(HERE, t)])
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8', newline='').read()
def wr(p, s): open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='\n').write(s)

ver_js = rd('js/core/version.js')
version = re.search(r"VERSION='([^']+)'", ver_js).group(1)
now = datetime.datetime.now(datetime.timezone.utc); n = int(now.strftime('%Y%m%d%H%M%S')); build = version + '+' + now.strftime('%Y%m%d.%H%M%S')
ver_js = re.sub(r"\nwindow\.ICH\.BUILD_(ID|N)=.*", "", ver_js).rstrip('\n') + "\nwindow.ICH.BUILD_ID='" + build + "';\nwindow.ICH.BUILD_N=" + str(n) + ";\n"
wr('js/core/version.js', ver_js)

html = rd('tools/index.template.html')
CSS, JS = r'<link rel="stylesheet" href="((?!https?:)[^"]+)">\n?', r'<script src="((?!https?:)[^"]+)"></script>\n?'
paths = re.findall(CSS, html) + re.findall(JS, html)
assert len(paths) == len(set(paths)) and len(paths) > 80, 'a file is listed twice, or the template is broken'
files = []
for p in paths:
    s = rd(p)
    if '\r' in s: s = s.replace('\r\n', '\n').replace('\r', '\n'); wr(p, s)   # GitHub may change line endings: always the same ones
    b = s.encode('utf-8'); assert not b.startswith(b'\xef\xbb\xbf'), p + ' starts with a BOM'
    files.append([p, len(b), hashlib.sha256(b).hexdigest()])
html = re.sub(JS, '', re.sub(CSS, '', html))
listing = json.dumps({"build": build, "n": n, "repo": "jace01b-web/itsukis-chat-hub-obfuscated", "files": files}, separators=(',', ':')).replace('],[', '],\n[')
listing = listing.replace('<', '\\u003c')
loader = rd('tools/loader.js'); assert '</script' not in loader.lower()
html = html.replace('<!--LOADER-->', '<script data-ich="loader">window.ICH_FILES=' + listing + ';\n' + loader + '</script>')
assert 'window.ICH_FILES=' in html, 'the template needs a <!--LOADER--> line'
html = re.sub(r'<meta name="ich-build"[^>]*>', '<meta name="ich-build" content="' + build + '">', html)
wr('index.html', html)
wr('version.json', json.dumps({"build": build, "n": n, "version": version, "file": "index.html", "bytes": len(html.encode()), "at": now.strftime('%Y-%m-%dT%H:%M:%SZ')}, indent=2) + '\n')
print('index.html', len(html.encode()) // 1024, 'KB,', len(files), 'files,', sum(f[1] for f in files) // 1024, 'KB together, build', build)
