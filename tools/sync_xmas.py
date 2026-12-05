#!/usr/bin/env python3
"""tools/sync_xmas.py - copies the event config the backend uses (api/_xmas_config.js) to the page's display copy
(js/db/xmas-config.js). build_launch.py runs this, so the two can never drift apart."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'api/_xmas_config.js'), encoding='utf-8').read()
head = '/* js/db/xmas-config.js - DISPLAY COPY of api/_xmas_config.js (written by tools/sync_xmas.py - edit the api/ file, not this one) */\n'
open(os.path.join(ROOT, 'js/db/xmas-config.js'), 'w', encoding='utf-8').write(head + src)
print('xmas config synced')
