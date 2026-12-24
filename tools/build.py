#!/usr/bin/env python3
"""Bouwt de app uit de losse bronbestanden in src/.

src/app.html   : de pagina met twee plaatshouders (/*@@CSS@@*/ en /*@@JS@@*/)
src/css/app.css: de hoofdstijl
src/js/*.js    : de code, in de volgorde van de bestandsnamen (00-, 01-, ... 99-)

Uitvoer: financien.html (één bestand, voor de webversie) en
app/src/main/assets/index.html (voor de APK, met shim.js).
Gebruik: python3 tools/build.py [pad/naar/financien.html]
"""
import os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(R, 'src')
js = ''.join(open(os.path.join(src, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(src, 'js'))) if f.endswith('.js'))
css = open(os.path.join(src, 'css', 'app.css'), encoding='utf-8').read()
tpl = open(os.path.join(src, 'app.html'), encoding='utf-8').read()
out = tpl.replace('/*@@CSS@@*/', css, 1).replace('/*@@JS@@*/', js, 1)
dst = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'financien.html')
open(dst, 'w', encoding='utf-8').write(out)
apk = out.replace('<meta charset="utf-8">', '<meta charset="utf-8"><script src="shim.js"></script>', 1)
open(os.path.join(R, 'app', 'src', 'main', 'assets', 'index.html'), 'w', encoding='utf-8').write(apk)
print(f'{dst}: {len(out)//1024} kB uit {len(os.listdir(os.path.join(src, "js")))} codebestanden')
