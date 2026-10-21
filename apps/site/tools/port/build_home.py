"""Emit Header.astro, Footer.astro and index.astro from Zippet Homepage.dc.html."""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from convert import (SRC, OUT, tokenise_attrs, resolve_sc_if, convert_hovers,
                     strip_canvas_noise, escape_braces, swap_brand_icons,
                     rewrite_copy, clean_comments, assert_no_em_dash,
                     retarget_ctas, retarget_legal, retarget_footer,
                     root_section_anchors, indent)

raw = (SRC / 'Zippet Homepage.dc.html').read_text()
raw = rewrite_copy(raw)          # strip em dashes before slicing
lines = raw.split('\n')          # 0-indexed; file line N == lines[N-1]


def seg(a, b):
    return '\n'.join(lines[a - 1:b])


header_src = seg(33, 52)
container_open = seg(54, 54)     # 1180px column with the hairline side edges
sections_src = seg(56, 708)      # all 14 sections
footer_src = seg(709, 748)       # sits inside the container; </div> is line 750

assert header_src.lstrip().startswith('<header'), header_src[:80]
assert footer_src.lstrip().startswith('<footer'), footer_src[:80]
assert footer_src.rstrip().endswith('</footer>'), footer_src[-80:]
assert 'max-width:1180px' in container_open, container_open
assert lines[749].strip() == '</div>' and lines[750].strip() == '</div>'

# ---------------------------------------------------------------------------
# FAQ: the one piece of real interactivity.
# The canvas drove it from a DCLogic state machine (state = { faq: 0 }).
# Both branches of each row are emitted, the inactive one carrying `hidden`,
# so the initial paint matches the artboard exactly and faq.ts only toggles.
# ---------------------------------------------------------------------------
OPEN_ROW = 0                     # DCLogic: state = { faq: 0 }


def wire_faq(html):
    # row container: <div onClick="{{ openFaqN }}" style="...">
    def row(m):
        n = int(m.group(1))
        expanded = 'true' if n == OPEN_ROW else 'false'
        return ('<div data-faq-row="%d" role="button" tabindex="0"'
                ' aria-expanded="%s" aria-controls="faq-panel-%d"' % (n, expanded, n))

    html = re.sub(r'<div onClick="\{\{\s*openFaq(\d)\s*\}\}"', row, html)

    # the three sc-if branches per row: open icon, closed icon, answer panel
    pat = re.compile(
        r'<sc-if value="\{\{\s*faq(\d)(Open|Closed)\s*\}\}"[^>]*>(.*?)</sc-if>', re.S)

    def branch(m):
        n, kind, body = int(m.group(1)), m.group(2), m.group(3)
        is_open_row = (n == OPEN_ROW)
        shown = is_open_row if kind == 'Open' else not is_open_row
        hide = '' if shown else ' hidden'

        if body.lstrip().startswith('<svg'):
            marker = ' data-faq-icon="%s"%s' % (kind.lower(), hide)
            return body.replace('<svg', '<svg' + marker, 1)

        if body.lstrip().startswith('<p'):
            marker = ' id="faq-panel-%d" data-faq-panel%s' % (n, hide)
            return body.replace('<p', '<p' + marker, 1)

        sys.exit('unexpected faq branch: %r' % body[:60])

    return pat.sub(branch, html)


sections_src = wire_faq(sections_src)

# ---------------------------------------------------------------------------
# Remaining sc-if flags resolve against the artboard's data-props defaults:
#   altHeadline: false  ->  mainHeadline wins
#   showFounderNote: true
# ---------------------------------------------------------------------------
FLAGS = {'mainHeadline': True, 'altHeadline': False, 'showFounderNote': True}

# <image-slot> is a canvas-only element. Design System 06 specifies the
# treatment: "Avatar 44px on a pastel fill."
sections_src = re.sub(
    r'<image-slot[^>]*id="founder-photo"[^>]*></image-slot>',
    '<span aria-hidden="true" style="width:44px; height:44px; flex-shrink:0; '
    'border-radius:50%; background:#cdeedd; display:inline-block;"></span>',
    sections_src,
)


ICON_TALLY = {}


def port(html, flags=None):
    html = resolve_sc_if(html, flags or FLAGS)
    html = convert_hovers(html)
    html = strip_canvas_noise(html)
    # before tokenise_attrs: the glyph matchers key off literal hexes
    html, counts = swap_brand_icons(html)
    for k, v in counts.items():
        ICON_TALLY[k] = ICON_TALLY.get(k, 0) + v
    html = tokenise_attrs(html)
    html = escape_braces(html)
    html = clean_comments(html)
    return html.strip('\n')


header = port(header_src, {})

# ---------------------------------------------------------------------------
# Scroll hooks for the header CTA (see src/scripts/header-cta.ts).
# The nav's "Add to Chrome" only appears once the hero has scrolled past, so
# it isn't repeating the hero's own CTA while that is still on screen.
# ---------------------------------------------------------------------------
header, n = re.subn(r'(<a\b)((?:(?!</a>).)*?name="logos:chrome")',
                    r'\1 data-chrome-cta\2', header, count=1, flags=re.S)
if n != 1:
    sys.exit('could not tag the header Chrome CTA (found %d)' % n)
footer = port(footer_src, {})
sections = port(sections_src)

# The acquisition CTAs get a real destination; see retarget_ctas() in
# convert.py. Two in the nav (Add to Chrome, Login), two in the body (the hero
# and the closing banner). The footer's dead links are deliberately untouched.
header = retarget_ctas(header, 'header', 2)
sections = retarget_ctas(sections, 'sections', 2)
# The footer's Legal links now have somewhere to go: two in the Legal column,
# two in the bottom bar.
footer = retarget_legal(footer, 'footer', 4)
# Everything else in the footer: see FOOTER_TARGET in convert.py.
footer = retarget_footer(footer, 'footer')
# Shared on every page, so section anchors must be rooted at /.
header = root_section_anchors(header, 'header', 4)
footer = root_section_anchors(footer, 'footer', 4)
# the hero is the first section in the sliced range; it is what we observe
head = sections[:sections.index('<section') + 200]
if 'HERO' not in head:
    sys.exit('expected the hero <section> first, got: %r' % head[:90])
sections = sections.replace('<section', '<section data-hero', 1)
container = port(container_open, {})

for name, block in (('header', header), ('footer', footer), ('sections', sections)):
    assert_no_em_dash(block, name)
    leftover = re.findall(r'\{\{|sc-if|style-hover|image-slot|onClick', block)
    if leftover:
        sys.exit('%s still has canvas constructs: %s' % (name, set(leftover)))

BANNER = ('<!-- Ported verbatim from ZIPPET/Zippet Homepage.dc.html (lines %s).\n'
          '     Inline styles are the design as shipped - do not restyle.\n'
          '     Colours reference tokens with the original literal as fallback. -->')

(OUT / 'components').mkdir(parents=True, exist_ok=True)

ICON_IMPORT = "import { Icon } from 'astro-icon/components';"


def frontmatter(comment):
    return '---\n// %s\n%s\n---\n\n' % (comment, ICON_IMPORT)


(OUT / 'components' / 'Header.astro').write_text(
    frontmatter('Site header. Sticky, hairline bottom rule.')
    + (BANNER % '33-52') + '\n' + header + '\n')

(OUT / 'components' / 'Footer.astro').write_text(
    frontmatter('Site footer.')
    + (BANNER % '709-748') + '\n' + footer + '\n')

page = '''---
import Layout from '../layouts/Layout.astro';
import Header from '../components/Header.astro';
import Footer from '../components/Footer.astro';
import { Icon } from 'astro-icon/components';
---

<Layout
  title="Zippet - one searchable library for everything you save"
  description="Everything you save online, in one searchable library. Zippet organizes it for you and finds the right thing later, even when you can't remember where you put it."
>
  <div style="background:#fff; min-height:100vh;">
    <Header />

    %s

%s

      <Footer />
    </div>
  </div>
</Layout>

<script>
  import '../scripts/faq';
  import '../scripts/header-cta';
</script>
''' % (container, indent(sections, '      '))

(OUT / 'pages' / 'index.astro').write_text(page)

for name, n in sorted(ICON_TALLY.items()):
    print('  %-24s %d' % (name, n))
print('  %-24s %d' % ('TOTAL', sum(ICON_TALLY.values())))
print('header  %5d bytes' % len(header))
print('footer  %5d bytes' % len(footer))
print('page    %5d bytes' % len(page))
