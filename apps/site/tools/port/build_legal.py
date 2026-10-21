"""Emit privacy.astro and terms.astro from the two legal artboards.

One script for both: the artboards are structurally identical -- same header,
same hero band, same sticky-nav + article grid, same footer -- so two copies of
build_home.py would be two copies of the same twenty lines.

Neither artboard carries an <sc-if>, an <image-slot>, an onClick or a brand
glyph, and its only {{ mustache }} and style-hover live in the header we drop.
So the port is a slice plus the standard transform chain, with no FLAGS to map
and no icon tally.

Per tools/port/README.md, each page's own header and footer are dropped in
favour of the shared Header.astro / Footer.astro.
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from convert import (SRC, OUT, LEGAL_EDITS, rewrite_copy, strip_canvas_noise,
                     tokenise_attrs, escape_braces, clean_comments,
                     assert_no_em_dash, indent)

# artboard, route, container-open line, (body first, body last)
#   header 22-33 and footer 152-155 / 138-141 are deliberately not in range.
PAGES = [
    ('Zippet Privacy Policy.dc.html',   'privacy', 35, (37, 150)),
    ('Zippet Terms of Service.dc.html', 'terms',   35, (37, 136)),
]

BANNER = ('<!-- Ported verbatim from ZIPPET/%s (lines %d-%d).\n'
          '     Inline styles are the design as shipped - do not restyle.\n'
          '     Colours reference tokens with the original literal as fallback.\n'
          '     The artboard\'s own header and footer are dropped; the shared\n'
          '     Header.astro / Footer.astro stand in for them. -->')

# The §12 contact link was drawn as href="#" -- a canvas has nowhere to send
# mail. Each page declares its address and the count is asserted, the same
# contract COPY_EDITS and retarget_ctas use.
CONTACT = {'privacy': 'privacy@getzippet.com', 'terms': 'legal@getzippet.com'}

# Cross-page links inside the ported body. Terms §4 points at the privacy
# policy; the canvas could only name it by artboard path. Counts are asserted
# per page (0 is a real expectation, not a skip) because nothing downstream
# checks an href -- verify_legal.py diffs text, tags and inline styles only.
CROSS_LINKS = {
    'privacy': [],
    'terms': [('./Zippet Privacy Policy.dc.html', '/privacy', 1)],
}


def port(html):
    html = strip_canvas_noise(html)
    html = tokenise_attrs(html)
    html = escape_braces(html)
    html = clean_comments(html)
    return html.strip('\n')


def wire_cross_links(html, route):
    for src, dst, n in CROSS_LINKS[route]:
        found = html.count('href="%s"' % src)
        if found != n:
            sys.exit('%s: expected %d link(s) to %s, found %d' % (route, n, src, found))
        html = html.replace('href="%s"' % src, 'href="%s"' % dst)
    # nothing may reach the build still pointing at an artboard
    if '.dc.html' in re.sub(r'<!--.*?-->', '', html, flags=re.S):
        sys.exit('%s: an artboard path survived outside the provenance comment' % route)
    return html


def wire_contact(html, route):
    addr = CONTACT[route]
    html, n = re.subn(r'<a href="#"([^>]*)>%s</a>' % re.escape(addr),
                      r'<a href="mailto:%s"\1>%s</a>' % (addr, addr), html)
    if n != 1:
        sys.exit('%s: expected 1 contact link for %s, found %d' % (route, addr, n))
    return html


for filename, route, container_line, (body_a, body_b) in PAGES:
    raw = (SRC / filename).read_text()
    raw = rewrite_copy(raw, LEGAL_EDITS[route])   # strip em dashes before slicing
    lines = raw.split('\n')                       # file line N == lines[N-1]

    container_src = lines[container_line - 1]
    body_src = '\n'.join(lines[body_a - 1:body_b])

    # A re-exported artboard must fail here rather than slice garbage.
    assert 'max-width:1180px' in container_src, container_src
    assert body_src.lstrip().startswith('<section'), body_src[:80]
    assert body_src.rstrip().endswith('</div>'), body_src[-80:]
    assert lines[body_b].strip() == '', repr(lines[body_b])
    assert lines[body_b + 1].lstrip().startswith('<footer'), lines[body_b + 1][:60]

    container = port(container_src)
    body = wire_cross_links(wire_contact(port(body_src), route), route)

    for name, block in (('container', container), (route, body)):
        assert_no_em_dash(block, name)
        leftover = re.findall(r'\{\{|sc-if|style-hover|image-slot|onClick', block)
        if leftover:
            sys.exit('%s still has canvas constructs: %s' % (name, set(leftover)))

    # No title/description props: src/content/seo/<route>.yaml owns the head
    # and beats page props, so hardcoding them here would be dead weight.
    page = '''---
import Layout from '../layouts/Layout.astro';
import Header from '../components/Header.astro';
import Footer from '../components/Footer.astro';
---

%s
<Layout>
  <div style="background:#fff; min-height:100vh;">
    <Header />

    %s

%s

      <Footer />
    </div>
  </div>
</Layout>
''' % (BANNER % (filename, body_a, body_b), container, indent(body, '      '))

    (OUT / 'pages' / ('%s.astro' % route)).write_text(page)
    print('%-8s %5d bytes  <- %s lines %d-%d'
          % (route, len(page), filename, body_a, body_b))
