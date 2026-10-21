"""Styleguide fidelity check: resolve the artboard the same way the converter
did, then diff visible text, tag sequence and inline style declarations."""
import re
import sys
from pathlib import Path
from difflib import unified_diff

SITE = Path(__file__).resolve().parents[2]
ROOT = SITE.parents[1]
SRC = ROOT / 'ZIPPET' / 'Zippet Design System.dc.html'
DIST = SITE / 'dist' / 'styleguide' / 'index.html'

lines = SRC.read_text().split('\n')
art = '\n'.join(lines[24:46] + lines[47:48] + lines[49:2560])
art = art.replace('--accent: {{ accent }}; ', '')

built = DIST.read_text()
i = built.index('<div style="background:#fff; min-height:100vh;">')
j = built.rindex('</div></div>')
built = built[i:j]

VALUES = {
    'monthlyBg': '#ffffff', 'monthlyFg': '#111013',
    'monthlyShadow': '0 2px 8px rgba(17,16,19,0.08)',
    'yearlyBg': 'transparent', 'yearlyFg': '#6f6d75', 'yearlyShadow': 'none',
    'proPrice': '$12', 'teamPrice': '$18',
    'proNote': 'or $9/month billed yearly',
    'teamNote': 'or $14/user billed yearly',
}
KEEP = {'flyoutOpen': True, 'mobileNavOpen': True,
        'isMonthly': True, 'isYearly': False}

for k, v in VALUES.items():
    art = art.replace('{{ %s }}' % k, v)

# resolve sc-if exactly as the converter does; FAQ branches are all kept
pat = re.compile(r'<sc-if value="\{\{\s*(\w+)\s*\}\}"[^>]*>(.*?)</sc-if>', re.S)
prev = None
while prev != art:
    prev = art
    art = pat.sub(lambda m: m.group(2) if KEEP.get(m.group(1), True) else '', art)

art = re.sub(r'\s*(hint-placeholder-val|data-screen-label|style-hover)="[^"]*"', '', art)
art = re.sub(r'\s*on[A-Z]\w*="\{\{[^}]*\}\}"', '', art)
art = re.sub(r'\s*(aria-expanded|aria-pressed|required)="\{\{[^}]*\}\}"', '', art)
for tag in ('input', 'img'):
    art = re.sub(r'(<%s\b[^>]*?)\s*/?>\s*</%s>' % (tag, tag), r'\1 />', art)


def untokenise(s):
    prev = None
    while prev != s:
        prev = s
        s = re.sub(r'var\(--[\w-]+,\s*(#[0-9a-fA-F]{3,8})\)', r'\1', s)
    return s


def strip_hooks(s):
    s = re.sub(r'\s*(aria-expanded|aria-pressed|data-faq-row|data-faq-panel|'
               r'required|hidden)(="[^"]*")?(?=[\s>])', '', s)
    s = re.sub(r'\s*class="(btn|link|hov)-[a-z-]+"', '', s)
    return s


art = strip_hooks(untokenise(art))
built = strip_hooks(untokenise(built))


def text_of(s):
    s = re.sub(r'<[^>]+>', ' ', s)
    for a, b in (('&amp;', '&'), ('&quot;', '"'), ('&#39;', "'"), ('&lt;', '<'),
                 ('&gt;', '>'), ('&nbsp;', ' '), ('&#123;', '{'), ('&#125;', '}')):
        s = s.replace(a, b)
    return [w for w in re.split(r'\s+', s) if w]


def tags_of(s):
    return re.findall(r'<(/?[a-zA-Z][\w-]*)', s)


def styles_of(s):
    out = []
    for m in re.finditer(r'style="([^"]*)"', s):
        for d in m.group(1).split(';'):
            d = re.sub(r'\s+', '', d)
            if d:
                out.append(d.lower())
    return out


print('styleguide: artboard vs build')
ok = True
for name, fn in (('text', text_of), ('tags', tags_of), ('styles', styles_of)):
    a, b = fn(art), fn(built)
    if a == b:
        print('  OK   %-7s %d items match' % (name, len(a)))
    else:
        ok = False
        print('  FAIL %-7s artboard=%d built=%d' % (name, len(a), len(b)))
        d = list(unified_diff(a, b, 'artboard', 'built', lineterm='', n=1))
        print('\n'.join('       ' + x for x in d[:30]))
sys.exit(0 if ok else 1)
