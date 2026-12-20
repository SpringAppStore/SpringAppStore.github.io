#!/usr/bin/env python3
"""Generates one folder per language (us/, it/, fr/, jp/ ...) from templates/*.html, and the root index.html that
sends visitors to their language. Run it after editing templates/ or js/i18n.js:  python3 scripts/gen_langs.py"""
import os, re, shutil, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, "js", "i18n.js"), encoding="utf-8").read()
block = src[src.index("const LANGS = ["):src.index("];", src.index("const LANGS = ["))]
LANGS = [m for m in re.findall(r"\['(\w+)',\s*'([^']*)',\s*'([^']*)',\s*'([^']*)'(?:,\s*'(\w+)')?\]", block)]
RTL = re.findall(r"'(\w+)'", re.search(r"RTL_LANGS = \[([^\]]*)\]", src).group(1))
DEFAULT = LANGS[0][0]

for code, region, language, locale, base in LANGS:
    out = os.path.join(ROOT, code)
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    dictname = base or code
    langjs = '<script src="../js/lang/%s.js"></script>' % dictname if os.path.exists(os.path.join(ROOT, "js", "lang", dictname + ".js")) else ""
    for name in sorted(os.listdir(os.path.join(ROOT, "templates"))):
        html = open(os.path.join(ROOT, "templates", name), encoding="utf-8").read()
        html = html.replace("{{R}}", "../").replace("{{L}}", code).replace("{{LANGJS}}", langjs)
        attrs = 'lang="%s"%s' % (locale, ' dir="rtl"' if code in RTL else "")
        html = re.sub(r'<html lang="[^"]*">', "<html %s>" % attrs, html, count=1)
        open(os.path.join(out, name), "w", encoding="utf-8").write(html)

loc, prefix = {}, {}
for code, region, language, locale, base in LANGS:
    loc.setdefault(locale.lower(), code)
    prefix.setdefault(locale.split("-")[0].lower(), code)
prefix.update({"nn": "no", "nb": "no", "iw": "he", "in": "id", "ms": "my"})
codes = [l[0] for l in LANGS]
redirect = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Spring App Store</title>
<script>(function(){var L=%s,LOC=%s,P=%s,s;try{s=localStorage.getItem('spring.lang')}catch(e){}
if(!s||L.indexOf(s)<0){var n=(navigator.language||'en').toLowerCase();s=LOC[n]||P[n.split('-')[0]]||'%s'}
location.replace(s+'/'+location.search+location.hash)})()</script>
<style>body{font:14px/1.8 'Lucida Grande',Helvetica,Arial,sans-serif;text-align:center;padding:50px 20px;background:#f2f2f2;color:#555}a{color:#0088cc;margin:0 6px;white-space:nowrap}</style></head>
<body><p>Spring App Store</p><p>%s</p><noscript><p>JavaScript is required to choose your language automatically.</p></noscript></body></html>
""" % (json.dumps(codes), json.dumps(loc), json.dumps(prefix), DEFAULT,
       " ".join('<a href="%s/">%s — %s</a>' % (l[0], l[1], l[2]) for l in LANGS))
open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8").write(redirect)
print("Generated %d languages: %s" % (len(LANGS), ", ".join(codes)))
