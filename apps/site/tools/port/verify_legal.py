"""Legal-pages fidelity check: resolve each artboard the same way build_legal.py
did, then diff visible text, tag sequence and inline style declarations.

One script for both pages, mirroring build_legal.py.

The built-side slice is where this differs from verify.py. The homepage gets
away with anchoring on the screen wrapper and the last `</div></div>` because
its Header.astro / Footer.astro *are* the artboard's own header and footer.
Here they are substitutes: the artboard's chrome was dropped at port time, so
the comparison has to start after the shared header and stop before the shared
footer, or the tag sequences cannot line up. Anchoring on the 1180px container
open and the first `<footer` after it does exactly that.
"""
import re
import sys
from pathlib import Path
from difflib import unified_diff

sys.path.insert(0, str(Path(__file__).parent))
from convert import LEGAL_EDITS, rewrite_copy

SITE = Path(__file__).resolve().parents[2]
ROOT = SITE.parents[1]
ART = ROOT / 'ZIPPET'

# artboard, route, container-open line, (body first, body last)
# Must stay in step with PAGES in build_legal.py.
PAGES = [
    ('Zippet Privacy Policy.dc.html',   'privacy', 35, (37, 150)),
    ('Zippet Terms of Service.dc.html', 'terms',   35, (37, 136)),
]

CONTAINER = '<div style="max-width:1180px; margin:0 auto; border-left'


def untokenise(s):
    prev = None
    while prev != s:
        prev = s
        s = re.sub(r'var\(--[\w-]+,\s*(#[0-9a-fA-F]{3,8})\)', r'\1', s)
    return s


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


ok = True
for filename, route, container_line, (body_a, body_b) in PAGES:
    raw = rewrite_copy((ART / filename).read_text(), LEGAL_EDITS[route])
    lines = raw.split('\n')
    art = '\n'.join(lines[container_line - 1:container_line] + lines[body_a - 1:body_b])
    art = re.sub(r'\s*(data-screen-label|style-hover)="[^"]*"', '', art)

    built = (SITE / 'dist' / route / 'index.html').read_text()
    i = built.index(CONTAINER)
    built = built[i:built.index('<footer', i)]

    art, built = untokenise(art), untokenise(built)

    print('%s: artboard vs build' % route)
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
