"""Port the Zippet Claude Design artboards to Astro markup.

Purely mechanical. The canvas runtime constructs are resolved against the
artboard's own prop defaults; every inline style is carried across untouched
apart from mapping literal hexes onto the design tokens, keeping the original
literal as the var() fallback so the rendered colour cannot change.
"""
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[2]   # sites/zippet
ROOT = SITE.parents[1]                       # repo root
SRC = ROOT / 'ZIPPET'                        # the Claude Design artboards
OUT = SITE / 'src'

# hex -> token, transcribed from Design System 01-04.
# Deliberately partial: #fff/#000 are ambiguous (page bg vs on-dark text) and
# one-off values stay literal rather than being over-tokenised.
TOKENS = {
    '#0e9f6e': 'accent',
    '#0b7f58': 'color-accent-deep',
    '#e9f6f0': 'color-accent-tint',
    '#f3faf6': 'color-accent-tint-2',
    '#d3ebdd': 'color-accent-border',
    '#bfe5d2': 'color-accent-border-2',
    '#e3eee7': 'color-accent-border-3',
    '#ffb020': 'color-star',
    '#111013': 'color-ink',
    '#2b2930': 'color-ink-soft',
    '#3f3d43': 'color-text-1',
    '#55535b': 'color-text-2',
    '#6f6d75': 'color-text-muted',
    '#8a8890': 'color-text-meta',
    '#a5a2a8': 'color-text-faint',
    '#faf9fa': 'color-surface-1',
    '#f6f4f6': 'color-surface-2',
    '#f4f1f4': 'color-surface-2-alt',
    '#f3f1f3': 'color-surface-2-alt2',
    '#fdf8e3': 'color-surface-note',
    '#fdf3d7': 'color-surface-mark',
    '#efedee': 'color-border-rule',
    '#ececec': 'color-border-rule-2',
    '#eceaec': 'color-border-card',
    '#e7e4e6': 'color-border-field',
    '#e9e6e8': 'color-border-card-2',
    '#f1eef0': 'color-border-inner',
    '#c9c5c8': 'color-border-strong',
    '#332a2e': 'color-dark-bg',
    '#2b2328': 'color-dark-card',
    '#3f363b': 'color-dark-raised',
    '#4a4146': 'color-dark-chip',
    '#453c41': 'color-dark-border',
    '#e9e3e6': 'color-dark-text-1',
    '#b9b2b5': 'color-dark-text-2',
    '#8a8085': 'color-dark-text-3',
    '#f0edfb': 'color-tag-databases-bg',
    '#7c5ce8': 'color-tag-databases-fg',
    '#eaf1fe': 'color-tag-react-bg',
    '#2e6bf6': 'color-tag-react-fg',
    '#fef0e8': 'color-tag-tools-bg',
    '#e8632c': 'color-tag-tools-fg',
    '#fdeef3': 'color-tag-design-bg',
    '#d4526a': 'color-tag-design-fg',
    '#b7791f': 'color-tag-performance-fg',
    '#ff4500': 'color-source-reddit',
    '#0a66c2': 'color-source-linkedin',
    '#ff0000': 'color-source-youtube',
    '#24292f': 'color-source-github',
    '#d97757': 'color-source-claude',
}

# style-hover values -> the classes defined in global.css (Design System 05)
HOVER_CLASS = {
    'filter:brightness(1.06); color:#fff;': 'btn-primary',
    'background:#2b2930; color:#fff;': 'btn-dark',
    'border-color:#c9c5c8; color:#111013;': 'btn-secondary',
    'border-color:#d3ebdd; color:#111013;': 'btn-tint',
    'border-color:#8a8085; color:#fff;': 'btn-dark-outline',
    'color:#111013;': 'link-ink',
    'color:#0B7F58;': 'link-accent',
    'color:#0B7F58; text-decoration:underline;': 'link-accent-underline',
    'filter:brightness(1.06);': 'hov-brighten',
    'background:#2b2930;': 'hov-ink-soft',
    'border-color:#c9c5c8;': 'hov-border-strong',
    'background:#d3ebdd;': 'hov-accent-border-bg',
    'background:#3f363b;': 'hov-dark-raised',
}

HEX_RE = re.compile(r'#[0-9a-fA-F]{6}\b')


VAR_RE = re.compile(r'var\(--[\w-]+,\s*#[0-9a-fA-F]{3,8}\)')


def tokenise(css):
    """Hexes -> var(--token,#literal). Values the design already wrote as a
    var() with a hex fallback are left alone, so we never nest var()s."""
    held = []

    def hold(m):
        held.append(m.group(0))
        return '\x00%d\x00' % (len(held) - 1)

    css = VAR_RE.sub(hold, css)

    def sub(m):
        lit = m.group(0)
        name = TOKENS.get(lit.lower())
        return 'var(--%s,%s)' % (name, lit) if name else lit

    css = HEX_RE.sub(sub, css)
    return re.sub(r'\x00(\d+)\x00', lambda m: held[int(m.group(1))], css)


def tokenise_attrs(html):
    """style="..." plus SVG paint attributes. The artboard already proves var()
    resolves in SVG presentation attributes: fill="var(--accent,#0E9F6E)"."""
    return re.sub(
        r'\b(style|fill|stroke|stop-color)="([^"]*)"',
        lambda m: '%s="%s"' % (m.group(1), tokenise(m.group(2))),
        html,
    )


def resolve_sc_if(html, keep):
    """<sc-if value="{{ x }}" ...>C</sc-if> -> C if x else ''."""
    pat = re.compile(r'<sc-if value="\{\{\s*(\w+)\s*\}\}"[^>]*>(.*?)</sc-if>', re.S)

    def sub(m):
        name, body = m.group(1), m.group(2)
        if name not in keep:
            sys.exit('unmapped sc-if: %s' % name)
        return body if keep[name] else ''

    prev = None
    while prev != html:            # handles nesting
        prev = html
        html = pat.sub(sub, html)
    return html


def convert_hovers(html):
    def mark(m):
        rule = m.group(1).strip()
        cls = HOVER_CLASS.get(rule)
        if cls is None:
            sys.exit('unmapped style-hover: %r' % rule)
        return '@@CLASS:%s@@' % cls

    html = re.sub(r'\s*style-hover="([^"]*)"', mark, html)

    def fold(m):
        tag = m.group(0)
        classes = re.findall(r'@@CLASS:([\w-]+)@@', tag)
        if not classes:
            return tag
        tag = re.sub(r'@@CLASS:[\w-]+@@', '', tag)
        found = re.search(r'\sclass="([^"]*)"', tag)
        if found:
            merged = ('%s %s' % (found.group(1), ' '.join(classes))).strip()
            return tag.replace(found.group(0), ' class="%s"' % merged)
        return tag[:-1].rstrip() + ' class="%s">' % ' '.join(classes)

    return re.sub(r'<[a-zA-Z][^>]*>', fold, html)


def strip_canvas_noise(html):
    html = re.sub(r'\s*data-screen-label="[^"]*"', '', html)
    html = re.sub(r'\s*hint-placeholder-val="[^"]*"', '', html)
    html = html.replace('autoComplete=', 'autocomplete=')
    # The canvas emits void elements with an explicit closing tag
    # (<input ...></input>, <img ...></img>). Astro rejects those, so fold each
    # pair into a single self-closing tag.
    for tag in ('input', 'img', 'br', 'hr', 'source', 'area', 'col', 'embed'):
        html = re.sub(r'(<%s\b[^>]*?)\s*/?>\s*</%s>' % (tag, tag), r'\1 />', html)
        html = re.sub(r'(<%s\b[^>]*[^/])>' % tag, r'\1 />', html)
    return html


# ---------------------------------------------------------------------------
# Brand glyphs -> Iconify.
#
# The artboard was drawn without an icon set, so every brand mark is an
# approximation: Chrome is a CSS gradient, LinkedIn is a rounded rect with the
# letters "in" set as SVG <text>, YouTube is a rect plus a triangle. Each is
# drawn in an 18x18 viewBox at a per-site pixel size.
#
# Two shapes, two treatments:
#   * where the design's glyph IS the brand mark -> the full-colour logos:* icon
#   * where the design draws a WHITE GLYPH ON A SOLID SHAPE (X, GitHub) -> keep
#     the shape exactly as designed and inset a monochrome simple-icons:* glyph,
#     so the mark is correct without altering the composition.
# ---------------------------------------------------------------------------

def _icon(name, size, height=None):
    return ('<Icon name="%s" style="width:%spx; height:%s; flex-shrink:0;" />'
            % (name, size, height or (size + 'px')))


def _chip(bg, radius, inner, name, size):
    """The design's coloured shape, with a white library glyph centred in it."""
    return (
        '<span style="width:%spx; height:%spx; flex-shrink:0; border-radius:%s; '
        'background:%s; display:inline-flex; align-items:center; '
        'justify-content:center;">'
        '<Icon name="%s" style="width:%s; height:%s; color:#fff;" />'
        '</span>' % (size, size, radius, bg, name, inner, inner))


# each entry: (regex over the artboard glyph, builder taking the px size)
BRAND_ICONS = [
    # Chrome: a <span> painted with radial+conic gradients
    (re.compile(r'<span style="width:(\d+)px; height:\d+px;[^"]*'
                r'conic-gradient\(from 60deg[^"]*"></span>'),
     lambda n: _icon('logos:chrome', n)),

    # Reddit: orange circle, optional dot eyes and smile
    (re.compile(r'<svg width="(\d+)"[^>]*>(?:(?!</svg>).)*?'
                r'circle cx="9" cy="10" r="6" fill="#FF4500"(?:(?!</svg>).)*?</svg>', re.S),
     lambda n: _icon('logos:reddit-icon', n)),

    # LinkedIn: blue rounded rect with <text>in</text>
    (re.compile(r'<svg width="(\d+)"[^>]*>(?:(?!</svg>).)*?'
                r'>in</text>(?:(?!</svg>).)*?</svg>', re.S),
     lambda n: _icon('logos:linkedin-icon', n)),

    # YouTube: red rounded rect + play triangle. The real mark is 256x180, so
    # pin the width and let the height follow rather than distorting it.
    (re.compile(r'<svg width="(\d+)"[^>]*>(?:(?!</svg>).)*?'
                r'rect x="1" y="3\.5" width="16" height="11"(?:(?!</svg>).)*?</svg>', re.S),
     lambda n: _icon('logos:youtube-icon', n, 'auto')),

    # X: white cross on a black rounded square (rx=4 of 18 == 22%),
    # strokes spanning 4.5->13.5 == 50% of the box.
    (re.compile(r'<svg width="(\d+)"[^>]*>(?:(?!</svg>).)*?'
                r'M4\.5 4\.5l9 9M13\.5 4\.5l-9 9(?:(?!</svg>).)*?</svg>', re.S),
     lambda n: _chip('#111013', '22%', '52%', 'simple-icons:x', n)),

    # GitHub: light octocat on a dark circle
    (re.compile(r'<svg width="(\d+)"[^>]*>(?:(?!</svg>).)*?'
                r'fill="#24292F"(?:(?!</svg>).)*?</svg>', re.S),
     lambda n: _chip('#24292F', '50%', '62%', 'simple-icons:github', n)),

    # Instagram: white camera on the brand gradient. Iconify only carries a
    # monochrome Instagram in the sets we ship (`logos:instagram-icon` is a flat
    # outline), so keep the artboard's own gradient -- its stops, its 45deg
    # direction -- and put the real camera glyph on top.
    (re.compile(r'<svg width="(\d+)"[^>]*>(?:(?!</svg>).)*?'
                r'fill="url\(#igg\)"(?:(?!</svg>).)*?</svg>', re.S),
     lambda n: _chip('linear-gradient(45deg,#FD5949,#D6249F 50%,#285AEB)',
                     '28%', '66%', 'simple-icons:instagram', n)),

    # Medium: white wordmark ellipses on a black rounded square
    (re.compile(r'<svg width="(\d+)"[^>]*>(?:(?!</svg>).)*?'
                r'rx="4" fill="#111013"></rect><ellipse(?:(?!</svg>).)*?</svg>', re.S),
     lambda n: _chip('#111013', '22%', '64%', 'simple-icons:medium', n)),

    # Claude: white glyph on the Anthropic clay circle
    (re.compile(r'<svg width="(\d+)"[^>]*>(?:(?!</svg>).)*?'
                r'fill="#D97757"(?:(?!</svg>).)*?</svg>', re.S),
     lambda n: _chip('#D97757', '50%', '58%', 'simple-icons:claude', n)),
]


def swap_brand_icons(html):
    """Returns (html, {brand: count}) so the caller can assert the tally."""
    counts = {}
    for pattern, build in BRAND_ICONS:
        hits = [0]

        def sub(m):
            hits[0] += 1
            return build(m.group(1))

        html = pattern.sub(sub, html)
        name = build('16').split('name="')[1].split('"')[0]
        counts[name] = hits[0]
    return html, counts


# ---------------------------------------------------------------------------
# Copy edits: strip every em dash.
#
# Each is rewritten on its own terms rather than swapped for one stock
# character -- a paired parenthetical wants brackets, a label wants a colon, an
# aside wants a comma. (n) is how many times the string must appear; the porter
# asserts it, so a reworded artboard fails loudly instead of silently keeping
# its dashes.
# ---------------------------------------------------------------------------
COPY_EDITS = [
    # CTA button, hero + closing banner
    ("Add to Chrome &mdash; it's free", "Add to Chrome, it's free", 2),

    # step eyebrows
    ("01 &mdash; CAPTURE", "01 / CAPTURE", 1),
    ("02 &mdash; UNDERSTAND", "02 / UNDERSTAND", 1),
    ("03 &mdash; FIND", "03 / FIND", 1),

    # paired parenthetical -> brackets
    ("with it &mdash; the source, author, date, title, and link &mdash; so your library",
     "with it (the source, author, date, title, and link) so your library", 1),

    # trailing asides -> comma
    ("together &mdash; even when they came",
     "together, even when they came", 1),
    ("other MCP clients &mdash; right where you already work",
     "other MCP clients, right where you already work", 1),
    ("one search away &mdash; wherever you found it",
     "one search away, wherever you found it", 1),

    # list -> colon
    ("gets interesting &mdash; search, summarize",
     "gets interesting: search, summarize", 1),

    # export rows: the dash sits in its own grey <span> after a bold label,
    # so the colon goes on the label rather than being left orphaned in grey
    ("<strong>Notion</strong> <span style=\"color:#8a8890;\">&mdash; library as a database",
     "<strong>Notion:</strong> <span style=\"color:#8a8890;\">library as a database", 1),
    ("<strong>Obsidian</strong> <span style=\"color:#8a8890;\">&mdash; Markdown notes",
     "<strong>Obsidian:</strong> <span style=\"color:#8a8890;\">Markdown notes", 1),
    ("<strong>Readwise</strong> <span style=\"color:#8a8890;\">&mdash; highlights where",
     "<strong>Readwise:</strong> <span style=\"color:#8a8890;\">highlights where", 1),

    # attributions
    ("this is.” &mdash; you, four apps ago",
     "this is.” You, four apps ago.", 1),
    ("&mdash; Founder, Zippet", "Founder, Zippet", 1),

    # footer blurb
    ("save online &mdash; organized for you, ready when you need it",
     "save online, organized for you and ready when you need it", 1),
    # footer Company column: the artboard's "Blog" has no page; the guides do.
    # FOOTER_TARGET sends "Guides" to /guides.
    (">Blog</a>", ">Guides</a>", 1),
]


def rewrite_copy(html, edits=COPY_EDITS):
    """Apply the em-dash edits to a whole artboard, before it is sliced up.
    Every entry must match its stated count, so a reworded artboard fails
    loudly instead of quietly shipping its dashes.

    `edits` defaults to the homepage's table; the legal pages pass their own
    (LEGAL_EDITS below) through the same contract."""
    for src, dst, n in edits:
        src = src.replace('&mdash;', '—')
        found = html.count(src)
        if found != n:
            sys.exit('copy edit expected %d occurrence(s), found %d: %r'
                     % (n, found, src))
        html = html.replace(src, dst)
    return html


# ---------------------------------------------------------------------------
# CTA targets.
#
# The artboard drew every button as `href="#"` -- it is a design canvas, it has
# nowhere to link to. The two acquisition CTAs ("Add to Chrome", "Login") are
# the exception: while the extension is in Web Store review they point at
# /coming-soon (src/pages/coming-soon.astro) rather than at nothing.
#
# This is done in the porter, not by hand in the generated file, so re-running
# build_home.py cannot quietly restore the dead anchors. It is safe with
# respect to the fidelity contract: verify.py diffs visible text, tag names and
# inline `style="..."` only -- it never looks at an href -- so retargeting one
# can neither break the check nor hide behind it. Every other `href="#"` (the
# footer's About/Blog/Legal columns) is left alone; those are unbuilt pages,
# not CTAs, and pointing them at a coming-soon interstitial would be a lie.
# ---------------------------------------------------------------------------
CTA_TARGET = '/coming-soon'

_A_TAG = re.compile(r'<a\b([^>]*)>(.*?)</a>', re.S)


def _is_cta(inner):
    text = re.sub(r'<[^>]+>', '', inner).strip()
    return 'Add to Chrome' in text or text == 'Login'


def retarget_ctas(html, label, expected):
    """Point every `href="#"` acquisition CTA at CTA_TARGET.

    `expected` is asserted, so a reworded or restructured artboard fails loudly
    here instead of shipping buttons that go nowhere -- the same contract
    COPY_EDITS uses.
    """
    hits = []

    def sub(m):
        attrs, inner = m.group(1), m.group(2)
        if 'href="#"' not in attrs or not _is_cta(inner):
            return m.group(0)
        hits.append(re.sub(r'<[^>]+>', '', inner).strip())
        return '<a%s>%s</a>' % (
            attrs.replace('href="#"', 'href="%s"' % CTA_TARGET, 1), inner)

    html = _A_TAG.sub(sub, html)
    if len(hits) != expected:
        sys.exit('%s: expected %d CTA(s) to retarget, found %d %s'
                 % (label, expected, len(hits), hits))
    return html


def clean_comments(html):
    """The artboard's section comments carry em dashes too. They never render,
    but they do ship in view-source, so normalise them as well."""
    return re.sub(r'<!--.*?-->',
                  lambda m: m.group(0).replace('—', '/'), html, flags=re.S)


def assert_no_em_dash(html, label):
    """Checks the whole block, markup and comments included -- not just text
    nodes -- so nothing slips through in the shipped source."""
    if '—' in html:
        ctx = [re.sub(r'\s+', ' ', html[max(0, m.start() - 70):m.start() + 70])
               for m in re.finditer('—', html)]
        sys.exit('%s still has em dashes:\n   %s' % (label, '\n   '.join(ctx)))


def escape_braces(html):
    """Astro reads a bare `{` in text as the start of an expression, and the
    block library's prop lists contain literal ones (`columns[{title,links[]}]`).
    Escape braces in text nodes only; attribute values are left alone."""
    parts = re.split(r'(<[^>]*>)', html)
    for i in range(0, len(parts), 2):          # even indices are text nodes
        parts[i] = parts[i].replace('{', '&#123;').replace('}', '&#125;')
    return ''.join(parts)


def body_of(path, start_marker):
    """Everything between the artboard's screen wrapper and </x-dc>."""
    raw = path.read_text()
    i = raw.index(start_marker)
    j = raw.index('</x-dc>')
    return raw[i:j]


def indent(block, pad='  '):
    return '\n'.join(pad + ln if ln.strip() else ln for ln in block.split('\n'))


# ---------------------------------------------------------------------------
# Legal pages: em-dash edits.
#
# COPY_EDITS above is the homepage's table. The privacy and terms artboards
# carry four dashes of their own, keyed here by page slug because the counts
# are per-file. Same contract: rewrite_copy() asserts each stated count, so a
# reworded artboard fails loudly. verify_legal.py applies the same table to
# the artboard side, exactly as verify.py does for the homepage.
# ---------------------------------------------------------------------------
LEGAL_EDITS = {
    'privacy': [
        # list intro -> colon
        ("Google account ID &mdash; the basic profile scope",
         "Google account ID: the basic profile scope", 1),

        # trailing asides -> comma
        ("safety of users &mdash; and we'll notify you",
         "safety of users, and we'll notify you", 1),
        ("delete your account &mdash; all from account settings",
         "delete your account, all from account settings", 1),
    ],
    'terms': [
        # paired parenthetical -> brackets
        ("to Zippet &mdash; links, highlights, notes, files &mdash; stays yours",
         "to Zippet (links, highlights, notes, files) stays yours", 1),
    ],
}


# ---------------------------------------------------------------------------
# Legal link targets.
#
# The footer's Legal column and bottom bar were drawn as dead `href="#"`
# anchors because the pages did not exist. They do now. Like retarget_ctas(),
# this lives in the porter rather than in the generated Footer.astro, so a
# re-port cannot quietly restore the dead anchors.
#
# "Security" keeps its `href="#"` -- there is no such page, and pointing it
# anywhere would claim something the site does not mean.
# ---------------------------------------------------------------------------
LEGAL_TARGET = {
    'Privacy Policy': '/privacy',
    'Terms of Service': '/terms',
    'Terms': '/terms',
}


def retarget_legal(html, label, expected):
    """Point every `href="#"` legal anchor at its real route.

    `expected` is asserted for the same reason retarget_ctas() asserts its
    own: a restructured footer should fail here, not ship links that go
    nowhere. Fidelity-safe and fidelity-invisible -- verify.py never reads an
    href -- which also means nothing checks the result but a human.
    """
    hits = []

    def sub(m):
        attrs, inner = m.group(1), m.group(2)
        text = re.sub(r'<[^>]+>', '', inner).strip()
        target = LEGAL_TARGET.get(text)
        if 'href="#"' not in attrs or target is None:
            return m.group(0)
        hits.append(text)
        return '<a%s>%s</a>' % (
            attrs.replace('href="#"', 'href="%s"' % target, 1), inner)

    html = _A_TAG.sub(sub, html)
    if len(hits) != expected:
        sys.exit('%s: expected %d legal link(s) to retarget, found %d %s'
                 % (label, expected, len(hits), hits))
    return html


# ---------------------------------------------------------------------------
# The rest of the footer's dead links.
#
# A link with a real destination gets it. A link whose page or profile does
# not exist yet loses its `href` and is marked aria-disabled: it still renders
# exactly as drawn (verify.py diffs text, tags and inline styles, never
# attributes), but it is no longer a focusable link that jumps to the top of
# the page. Fill a None in when the destination exists and re-port.
#
# "Security" is here rather than in LEGAL_TARGET because it has no page.
# ---------------------------------------------------------------------------
FOOTER_TARGET = {
    'About': '/about',
    'Changelog': None,
    'Guides': '/guides',
    'X / Twitter': None,   # the brand profile, once it exists
    'GitHub': None,        # the brand org, once it exists
    'Email us': None,      # mailto: the public contact address
    'Security': None,
}


def retarget_footer(html, label):
    """Resolve every remaining `href="#"` footer anchor via FOOTER_TARGET.

    Every dead anchor must be named in the map -- an unknown one fails the
    port, so a new link in the artboard cannot ship pointing nowhere.
    """
    unknown = []

    def sub(m):
        attrs, inner = m.group(1), m.group(2)
        if 'href="#"' not in attrs:
            return m.group(0)
        text = re.sub(r'<[^>]+>', '', inner).strip()
        if text not in FOOTER_TARGET:
            unknown.append(text)
            return m.group(0)
        target = FOOTER_TARGET[text]
        if target:
            attrs = attrs.replace('href="#"', 'href="%s"' % target, 1)
        else:
            attrs = attrs.replace(' href="#"', ' aria-disabled="true"', 1)
        return '<a%s>%s</a>' % (attrs, inner)

    html = _A_TAG.sub(sub, html)
    if unknown:
        sys.exit('%s: dead footer link(s) with no FOOTER_TARGET entry: %s'
                 % (label, unknown))
    return html


# ---------------------------------------------------------------------------
# Section anchors in the shared header and footer.
#
# The artboard drew "How Zippet works", "Features", ... as same-page anchors
# (#how) because it is a single page. Header.astro and Footer.astro are shared
# by every page, and on /privacy or a guide those anchors go nowhere. Rooting
# them at "/" keeps the in-place scroll on the homepage and makes them work
# everywhere else. Bare "#" is left for retarget_footer() to resolve.
# ---------------------------------------------------------------------------
def root_section_anchors(html, label, expected):
    html, n = re.subn(r'href="#([\w-]+)"', r'href="/#\1"', html)
    if n != expected:
        sys.exit('%s: expected %d section anchor(s) to root, found %d'
                 % (label, expected, n))
    return html
