#!/usr/bin/env python3
"""tools/gen_frames.py - writes css/frames.css: the Profile Frames (v1.15).

Up to v1.14 a frame was a box-shadow drawn OUTSIDE the profile card. The small profile and the full profile both clip
everything outside their edge, so the frame was invisible in the full profile and only a stray stripe showed under the
small one. Now a frame is a layer on top of the profile, drawn just INSIDE its edge (.pfr), plus a soft glow outside
the whole popup / window (.has-pfr). Nothing can clip it.

  python3 tools/gen_frames.py
Each frame: inset bands (--pfi), an outer glow (--pfo) and optional ornaments (SVG in ::before / ::after).
"""
import os, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def svg(view, body):
    s = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='" + view + "'>" + body + "</svg>"
    return 'url("data:image/svg+xml,' + urllib.parse.quote(s, safe=" =:/;,'()-.") + '")'

# ---------- ornaments ----------
def corner(rot):   # gilded corner flourish, 28x28, drawn for the top-left and rotated for the others
    g = ("<g transform='rotate(" + str(rot) + " 14 14)'>"
         "<path d='M3 25V9Q3 3 9 3H25' fill='none' stroke='#5c3d00' stroke-width='4' stroke-linecap='round'/>"
         "<path d='M3 25V9Q3 3 9 3H25' fill='none' stroke='#f3c64a' stroke-width='2' stroke-linecap='round'/>"
         "<path d='M8 16Q8 8 16 8' fill='none' stroke='#f3c64a' stroke-width='1.3' stroke-linecap='round'/>"
         "<path d='M9 4.5L12 9L9 13.5L6 9Z' transform='translate(0 0) rotate(-45 9 9)' fill='#fff3c4' stroke='#8d5f06' stroke-width='.8'/>"
         "</g>")
    return svg('0 0 28 28', g)

def baubles():
    def b(x, y, r, col, dark, string):
        return ("<path d='M" + str(x) + " 0V" + str(y - r - 3) + "' stroke='#c9a227' stroke-width='1.2'/>"
                "<g class='sw'><rect x='" + str(x - 3.2) + "' y='" + str(y - r - 4) + "' width='6.4' height='4.6' rx='1' fill='#e6b422' stroke='#8d5f06' stroke-width='.7'/>"
                "<circle cx='" + str(x) + "' cy='" + str(y) + "' r='" + str(r) + "' fill='" + col + "' stroke='" + dark + "' stroke-width='1'/>"
                "<path d='M" + str(x - r + 1.5) + " " + str(y + 1) + "Q" + str(x) + " " + str(y + r * .55) + " " + str(x + r - 1.5) + " " + str(y + 1) + "' fill='none' stroke='#f3d36b' stroke-width='1.3'/>"
                "<ellipse cx='" + str(x - r * .38) + "' cy='" + str(y - r * .38) + "' rx='" + str(r * .22) + "' ry='" + str(r * .34) + "' transform='rotate(35 " + str(x - r * .38) + " " + str(y - r * .38) + ")' fill='#fff' fill-opacity='.6'/></g>")
    return svg('0 0 96 56', b(16, 26, 10, '#c8102e', '#6e0718', 1) + b(46, 38, 12, '#e6b422', '#8d5f06', 1) + b(78, 22, 9, '#c8102e', '#6e0718', 1))

def holly(flip):
    leaf = ("<path d='M0 0C6-2 9-8 16-8C14-5 17-2 20-3C18 0 20 4 24 4C19 7 12 7 8 5C6 8 2 7 0 0Z' fill='#1f8a48' stroke='#0b3d1f' stroke-width='1.1' stroke-linejoin='round'/>"
            "<path d='M1 0Q12-1 22 3' fill='none' stroke='#0b3d1f' stroke-width='.8'/>")
    body = ("<g transform='translate(8 40) rotate(-38)'>" + leaf + "</g><g transform='translate(10 42) rotate(-80) scale(.9)'>" + leaf + "</g>"
            "<circle cx='12' cy='38' r='4.2' fill='#e3263d' stroke='#7a0a1c'/><circle cx='18' cy='42' r='3.8' fill='#e3263d' stroke='#7a0a1c'/><circle cx='11' cy='45' r='3.4' fill='#e3263d' stroke='#7a0a1c'/>"
            "<circle cx='10.7' cy='36.6' r='1.1' fill='#fff' fill-opacity='.8'/><circle cx='17' cy='40.7' r='1' fill='#fff' fill-opacity='.8'/>")
    if flip:
        body = "<g transform='translate(52 0) scale(-1 1)'>" + body + "</g>"
    return svg('0 0 52 52', body)

def thorns(rot):
    body = ("<g transform='rotate(" + str(rot) + " 30 30)'>"
            "<path d='M4 56C6 30 16 12 56 4' fill='none' stroke='#1d3d13' stroke-width='4.5' stroke-linecap='round'/>"
            "<path d='M4 56C6 30 16 12 56 4' fill='none' stroke='#3f7d2a' stroke-width='2.2' stroke-linecap='round'/>"
            + ''.join("<path d='M%s %sl%s %s l%s %s z' fill='#2b5a1c' stroke='#0e1a0a' stroke-width='.6'/>" % p for p in
                      [(6, 44, -5, -3, 5, -2), (9, 30, -5, -4, 6, -1), (16, 19, -3, -6, 6, 2), (27, 11, -1, -6, 6, 3), (40, 6, 0, -6, 5, 4)])
            + "<path d='M13 24c-6-1-9 3-9 3c4 2 8 1 9-3z' fill='#4f9a35' stroke='#1d3d13' stroke-width='.7'/>"
            "<path d='M33 8c1-5 6-6 6-6c1 4-2 7-6 6z' fill='#4f9a35' stroke='#1d3d13' stroke-width='.7'/></g>")
    return svg('0 0 60 60', body)

def sparkle(c='#fff3c4'):
    return svg('0 0 20 20', "<path d='M10 0Q11.4 8.6 20 10Q11.4 11.4 10 20Q8.6 11.4 0 10Q8.6 8.6 10 0Z' fill='" + c + "' stroke='#b07d0a' stroke-width='.6'/>")

def icicles():
    body = ("<path d='M0 0H48L45 0L43.5 9L42 0L36 0L34 13L32 0L25 0L23.8 7L22.5 0L15 0L13 12L11 0L5 0L3.8 8L2.5 0Z' fill='#d9f1ff' stroke='#4a9be0' stroke-width='.8' stroke-linejoin='round'/>"
            "<path d='M33.4 2L33.6 9M12.4 2L12.6 8' stroke='#fff' stroke-width='.9' stroke-linecap='round'/>")
    return svg('0 0 48 14', body)

def snowflake():
    arm = "<path d='M12 12V1M12 4L9.5 2M12 4L14.5 2M12 8L9 6M12 8L15 6' stroke='#e9f8ff' stroke-width='1.4' stroke-linecap='round' fill='none'/>"
    return svg('0 0 24 24', ''.join("<g transform='rotate(" + str(a) + " 12 12)'>" + arm + "</g>" for a in range(0, 360, 60)))

def embers():
    dots = ''.join("<circle cx='%s' cy='%s' r='%s' fill='%s'/>" % d for d in
                   [(6, 30, 1.6, '#ffb347'), (22, 18, 1.1, '#ff7a1a'), (37, 34, 1.4, '#ffd27a'), (51, 12, 1, '#ff9a3c'), (66, 26, 1.7, '#ff7a1a'),
                    (81, 8, 1.2, '#ffd27a'), (94, 31, 1.3, '#ffb347'), (108, 16, 1.5, '#ff7a1a')])
    return svg('0 0 120 40', dots)

# ---------- the frames ----------
F = {
  'gold': dict(pfi='inset 0 0 0 1px #5c3d00,inset 0 0 0 4px #d4a017,inset 0 0 0 5px #fff1b8,inset 0 0 0 6px #8d5f06,inset 0 0 22px 3px rgba(212,160,23,.32)',
               pfo='0 0 0 1px rgba(92,61,0,.9),0 0 18px rgba(212,160,23,.45)',
               after='inset:3px;background:' + corner(0) + ' left top/30px no-repeat,' + corner(90) + ' right top/30px no-repeat,' + corner(270) + ' left bottom/30px no-repeat,' + corner(180) + ' right bottom/30px no-repeat'),
  'neon': dict(pfi='inset 0 0 0 2px #ff2bd6,inset 0 0 10px 2px rgba(255,43,214,.7),inset 0 0 34px rgba(0,255,255,.16)',
               pfo='0 0 18px rgba(255,43,214,.5)',
               before='inset:6px;border:1.5px solid rgba(0,255,255,.85);border-radius:max(0px,calc(var(--pfrad) - 6px));box-shadow:0 0 7px rgba(0,255,255,.6),inset 0 0 7px rgba(0,255,255,.35)',
               anim='pfNeon 5s steps(1) infinite'),
  'glass': dict(pfi='inset 0 0 0 1px rgba(255,255,255,.6),inset 0 0 0 5px rgba(255,255,255,.1),inset 0 0 0 6px rgba(255,255,255,.3),inset 0 0 30px rgba(255,255,255,.1)',
                pfo='0 0 0 1px rgba(255,255,255,.25),0 0 18px rgba(200,230,255,.18)',
                after='inset:0;border-radius:inherit;background:linear-gradient(135deg,rgba(255,255,255,.22) 0,rgba(255,255,255,0) 18%),linear-gradient(315deg,rgba(255,255,255,.12) 0,rgba(255,255,255,0) 14%)'),
  'thorn': dict(pfi='inset 0 0 0 1px #0e1a0a,inset 0 0 0 4px #3f7d2a,inset 0 0 0 5px #1d3d13,inset 0 0 18px rgba(63,125,42,.35)',
                pfo='0 0 0 1px rgba(14,26,10,.9),0 0 14px rgba(63,125,42,.35)',
                after='inset:2px;background:' + thorns(-90) + ' left bottom/64px no-repeat,' + thorns(180) + ' right bottom/64px no-repeat'),
  'ember': dict(pfi='inset 0 0 0 2px #ff6a00,inset 0 0 0 3px #3a1000,inset 0 0 18px 4px rgba(255,106,0,.42)',
                pfo='0 0 18px rgba(255,106,0,.5)',
                after='left:6px;right:6px;bottom:4px;height:44px;background:' + embers() + ' 0 100%/120px 40px repeat-x;animation:pfEmber 2.8s linear infinite',
                anim='pfEmberGlow 2.2s ease-in-out infinite'),
  'wfornament': dict(pfi='inset 0 0 0 2px #e6b422,inset 0 0 0 5px #c8102e,inset 0 0 0 6px #e6b422,inset 0 0 18px 4px rgba(200,16,46,.38)',
                     pfo='0 0 0 1px rgba(110,7,24,.9),0 0 18px rgba(200,16,46,.5)',
                     after='top:5px;right:58px;width:116px;height:68px;background:' + baubles() + ' 0 0/116px 68px no-repeat;transform-origin:50% 0;animation:pfSwing 3.6s ease-in-out infinite'),
  'wfholly': dict(pfi='inset 0 0 0 2px #0e0e11,inset 0 0 0 5px #1f8a48,inset 0 0 0 6px #0e0e11,inset 0 0 16px 3px rgba(31,138,72,.35)',
                  pfo='0 0 16px rgba(31,138,72,.45)',
                  after='inset:3px;background:' + holly(False) + ' left bottom/66px no-repeat,' + holly(True) + ' right bottom/66px no-repeat'),
  'wfgold': dict(pfi='inset 0 0 0 2px #0e0e11,inset 0 0 0 5px #e6b422,inset 0 0 0 6px #8d5f06,inset 0 0 18px 4px rgba(240,178,50,.38)',
                 pfo='0 0 20px 2px rgba(240,178,50,.5)',
                 after='inset:2px;background:' + sparkle() + ' 12px 10px/16px no-repeat,' + sparkle() + ' calc(100% - 9px) 46%/12px no-repeat,' + sparkle() + ' 9px calc(100% - 36px)/11px no-repeat,' + sparkle() + ' calc(100% - 30px) calc(100% - 10px)/15px no-repeat;animation:pfTwinkle 2.6s ease-in-out infinite'),
  'wfice': dict(pfi='inset 0 0 0 2px #0e0e11,inset 0 0 0 5px #bfe6ff,inset 0 0 0 6px #4a9be0,inset 0 0 18px 4px rgba(127,199,255,.42)',
                pfo='0 0 18px 2px rgba(127,199,255,.5)',
                after='top:6px;left:8px;right:8px;height:14px;background:' + icicles() + ' 0 0/48px 14px repeat-x',
                before='right:10px;bottom:10px;width:22px;height:22px;background:' + snowflake() + ' center/contain no-repeat;opacity:.85;animation:pfSpin 14s linear infinite'),
}

out = ['/* css/frames.css - Profile Frames (generated by tools/gen_frames.py: edit that, then run it). v1.15: drawn as a layer just inside',
       '   the profile\'s edge (.pfr) plus a glow outside the popup / window (.has-pfr), so the popup can\'t clip them away. */',
       '.pfr{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:40;box-shadow:var(--pfi);--pfrad:8px}',
       '.pfr::before,.pfr::after{content:"";position:absolute;pointer-events:none}',
       '.has-pfr{box-shadow:var(--pfo),0 8px 24px rgba(0,0,0,.45)!important}',
       '.profilepop.has-pfr,.fullprofile.has-pfr{overflow:visible}',
       '.profilepop>.pp-in{max-height:calc(100vh - 16px);overflow:auto;border-radius:inherit;overscroll-behavior:contain}',
       '.pcard.framed>.pfr{z-index:40}']
for k, v in F.items():
    o = '.pf-' + k + '{--pfi:' + v['pfi'] + (';animation:' + v['anim'] if v.get('anim') else '') + '}'
    out.append(o)
    out.append('.pfo-' + k + '{--pfo:' + v['pfo'] + '}')
    for pe in ('before', 'after'):
        if v.get(pe):
            out.append('.pf-' + k + '::' + pe + '{' + v[pe] + '}')
out += [
 '.pf-neon::before{animation:pfNeon 5s steps(1) infinite .7s}',
 '@keyframes pfNeon{0%,90%,94%,97%,100%{opacity:1}91%,96%{opacity:.35}}',
 '@keyframes pfEmber{0%{transform:translateY(6px);opacity:0}25%{opacity:1}100%{transform:translateY(-26px);opacity:0}}',
 '@keyframes pfEmberGlow{50%{box-shadow:inset 0 0 0 2px #ff8a1f,inset 0 0 0 3px #3a1000,inset 0 0 26px 6px rgba(255,120,0,.55)}}',
 '@keyframes pfSwing{0%,100%{transform:rotate(-2.5deg)}50%{transform:rotate(2.5deg)}}',
 '@keyframes pfTwinkle{0%,100%{opacity:1}50%{opacity:.35}}',
 '@keyframes pfSpin{to{transform:rotate(360deg)}}',
 '.lite .pfr,.lite .pfr::before,.lite .pfr::after{animation:none!important}',
 '@media (prefers-reduced-motion:reduce){.pfr,.pfr::before,.pfr::after{animation:none!important}}',
]
open(os.path.join(ROOT, 'css', 'frames.css'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('css/frames.css:', sum(len(x) for x in out) // 1024, 'KB,', len(F), 'frames')
