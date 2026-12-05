#!/usr/bin/env python3
"""tools/build_launch.py - builds the files the launcher loads.

  launch.html   the whole site in ONE file (every css/js inlined, same order as index.html). The launcher fetches
                this from GitHub and shows it in a frame, where relative css/js paths can't work.
  version.json  {build, n, version, file, bytes} - tiny, polled by the site and the launcher to spot new releases.
  js/core/version.js gets the same build id, so the multi-file site (index.html) knows its build too.

Run it (python3 tools/build_launch.py) after every change, then upload everything to the GitHub repo.
"""
import json, os, re, time, datetime, subprocess, sys
subprocess.check_call([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)),'sync_filter.py')])
subprocess.check_call([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)),'sync_xmas.py')])   # v1.12: the event config's display copy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()

ver_js = rd('js/core/version.js')
version = re.search(r"VERSION='([^']+)'", ver_js).group(1)
now = datetime.datetime.now(datetime.timezone.utc)
n = int(now.strftime('%Y%m%d%H%M%S'))
build = version + '+' + now.strftime('%Y%m%d.%H%M%S')

# stamp the build into version.js (index.html and launch.html both read it from there)
ver_js = re.sub(r"\nwindow\.ICH\.BUILD_ID=.*", "", ver_js)
ver_js = re.sub(r"\nwindow\.ICH\.BUILD_N=.*", "", ver_js)
ver_js = ver_js.rstrip('\n') + "\nwindow.ICH.BUILD_ID='" + build + "';\nwindow.ICH.BUILD_N=" + str(n) + ";\n"
open(os.path.join(ROOT, 'js/core/version.js'), 'w', encoding='utf-8').write(ver_js)

html = rd('index.html')

def inline_css(m):
    href = m.group(1)
    if re.match(r'https?:', href): return m.group(0)
    css = rd(href).replace('</style', '<\\/style')
    return '<style data-src="' + href + '">\n' + css + '\n</style>'

def inline_js(m):
    src = m.group(1)
    if re.match(r'https?:', src): return m.group(0)
    js = rd(src)
    # a literal </script> inside the code would end the inline block early
    js = re.sub(r'</(script)', r'<\\/\1', js, flags=re.I)
    return '<script data-src="' + src + '">\n' + js + '\n</script>'

out = re.sub(r'<link rel="stylesheet" href="([^"]+)">', inline_css, html)
out = re.sub(r'<script src="([^"]+)"></script>', inline_js, out)
assert not re.search(r'<script src="(?!https?:)', out) and not re.search(r'<link rel="stylesheet" href="(?!https?:)', out), 'something was not inlined'
out = out.replace('<head>', '<head>\n<meta name="ich-build" content="' + build + '">\n<script>window.ICH_BUNDLED=true;</script>', 1)
open(os.path.join(ROOT, 'launch.html'), 'w', encoding='utf-8').write(out)

meta = {"build": build, "n": n, "version": version, "file": "launch.html", "bytes": len(out.encode('utf-8')),
        "at": now.strftime('%Y-%m-%dT%H:%M:%SZ')}
open(os.path.join(ROOT, 'version.json'), 'w').write(json.dumps(meta, indent=2) + '\n')
print('launch.html', meta['bytes'] // 1024, 'KB  build', build)
