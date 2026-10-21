"""Compare the built page against the source artboard.

Un-tokenises the build (var(--x,#lit) -> #lit) and resolves the artboard's
canvas constructs the same way the converter did, then diffs three things:
visible text, tag sequence, and every inline style declaration.
"""
import re
import sys
from pathlib import Path
from difflib import unified_diff

sys.path.insert(0, str(Path(__file__).parent))
from convert import BRAND_ICONS, rewrite_copy

SITE = Path(__file__).resolve().parents[2]
ROOT = SITE.parents[1]
SRC = ROOT / 'ZIPPET' / 'Zippet Homepage.dc.html'
DIST = SITE / 'dist' / 'index.html'

raw = SRC.read_text()
lines = raw.split('\n')
# wrapper div + header + container + sections + footer
artboard = '\n'.join(lines[30:52] + lines[53:54] + lines[55:748])
artboard = artboard.replace('--accent: {{ accent }}; ', '')
# the porter's em-dash copy edits, applied to the artboard so the two sides
# stay comparable -- rewrite_copy asserts its own counts against the full file
raw_edited = rewrite_copy(SRC.read_text())
lines_edited = raw_edited.split('\n')
artboard = '\n'.join(lines_edited[30:52] + lines_edited[53:54] + lines_edited[55:748])
artboard = artboard.replace('--accent: {{ accent }}; ', '')

built = DIST.read_text()
i = built.index('<div style="background:#fff; min-height:100vh;">')
j = built.rindex('</div></div>')
built = built[i:j]

# --- normalise both sides -------------------------------------------------
def untokenise(s):
    """var(--token,#lit) -> #lit. Applied to BOTH sides: the artboard already
    ships some values as var(--accent,#0E9F6E), and the converter adds more, so
    collapsing every var() back to its fallback compares what actually paints."""
    prev = None
    while prev != s:
        prev = s
        s = re.sub(r'var\(--[\w-]+,\s*(#[0-9a-fA-F]{3,8})\)', r'\1', s)
    return s


ICON = '<brandicon/>'


def fold_icons_artboard(s):
    """Collapse each hand-drawn brand glyph to a placeholder, using the very
    regexes the porter swaps on."""
    n = 0
    for pattern, _ in BRAND_ICONS:
        s, k = pattern.subn(ICON, s)
        n += k
    return s, n


def fold_icons_built(s):
    """Collapse each rendered Iconify icon to the same placeholder. Chips first
    -- they wrap an <svg> that would otherwise match on its own."""
    chip = re.compile(r'<span style="[^"]*justify-content:center;">'
                      r'<svg\b[^>]*data-icon="[^"]*"'
                      r'(?:(?!</svg>).)*?</svg></span>', re.S)
    bare = re.compile(r'<svg\b[^>]*data-icon="(?:logos|simple-icons):'
                      r'(?:(?!</svg>).)*?</svg>', re.S)
    s, a = chip.subn(ICON, s)
    s, b = bare.subn(ICON, s)
    return s, a + b


def strip_canvas(s):
    # Resolve sc-if the way the converter does: altHeadline is false, so that
    # branch is dropped; every other branch (incl. both FAQ states, which the
    # build emits with `hidden`) is unwrapped.
    pat = re.compile(r'<sc-if value="\{\{\s*(\w+)\s*\}\}"[^>]*>(.*?)</sc-if>', re.S)
    prev = None
    while prev != s:
        prev = s
        s = pat.sub(lambda m: '' if m.group(1) == 'altHeadline' else m.group(2), s)
    s = re.sub(r'\s*data-screen-label="[^"]*"', '', s)
    s = re.sub(r'\s*style-hover="[^"]*"', '', s)
    s = re.sub(r'\s*onClick="\{\{[^}]*\}\}"', '', s)
    # the founder avatar: <image-slot> -> the static span the converter emits
    s = re.sub(r'<image-slot[^>]*></image-slot>',
               '<span style="width:44px; height:44px; flex-shrink:0; '
               'border-radius:50%; background:#cdeedd; display:inline-block;"></span>', s)
    s = re.sub(r'(<input\b[^>]*?)\s*></input>', r'\1 />', s)
    return s


artboard, n_art = fold_icons_artboard(strip_canvas(artboard))
built, n_built = fold_icons_built(built)
artboard, built = untokenise(artboard), untokenise(built)

EXPECTED_ICONS = 33
if not (n_art == n_built == EXPECTED_ICONS):
    print('  FAIL icons     artboard=%d built=%d expected=%d'
          % (n_art, n_built, EXPECTED_ICONS))
    sys.exit(1)
print('  OK   icons     %d brand glyphs swapped on both sides' % n_art)

# The artboard renders BOTH faq branches inline (canvas resolves them); the
# build emits both with `hidden`. Drop hidden/aria/data hooks before comparing.
def strip_hooks(s):
    for attr in ('hidden', r'role="button"', r'tabindex="0"'):
        s = re.sub(r'\s+' + attr + r'(?=[\s>])', '', s)
    s = re.sub(r'\s*(aria-expanded|aria-controls|data-faq-row|data-faq-icon|'
               r'data-faq-panel|id="faq-panel-\d+"|class="btn-[\w-]+"|'
               r'class="link-ink"|aria-hidden)(="[^"]*")?', '', s)
    return s


artboard = strip_hooks(artboard)
built = strip_hooks(built)


def text_of(s):
    s = re.sub(r'<[^>]+>', ' ', s)
    s = s.replace('&amp;', '&').replace('&quot;', '"').replace('&#39;', "'")
    s = s.replace('&lt;', '<').replace('&gt;', '>').replace('&nbsp;', ' ')
    return [w for w in re.split(r'\s+', s) if w]


def tags_of(s):
    return re.findall(r'<(/?[a-zA-Z][\w-]*)', s)


def styles_of(s):
    out = []
    for m in re.finditer(r'style="([^"]*)"', s):
        for decl in m.group(1).split(';'):
            decl = re.sub(r'\s+', '', decl)
            if decl:
                out.append(decl.lower())
    return out


def report(name, a, b):
    if a == b:
        print('  OK   %-9s %d items match' % (name, len(a)))
        return True
    print('  FAIL %-9s artboard=%d built=%d' % (name, len(a), len(b)))
    d = list(unified_diff(a, b, 'artboard', 'built', lineterm='', n=1))
    print('\n'.join('       ' + x for x in d[:40]))
    return False


print('homepage: artboard vs build')
ok = True
ok &= report('text', text_of(artboard), text_of(built))
ok &= report('tags', tags_of(artboard), tags_of(built))
ok &= report('styles', styles_of(artboard), styles_of(built))
sys.exit(0 if ok else 1)
