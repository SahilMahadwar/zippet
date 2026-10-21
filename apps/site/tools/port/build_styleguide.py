"""Emit styleguide.astro from Zippet Design System.dc.html.

Rendered at the artboard's own initial state:
    state = { flyout: true, mobileNav: true, billing: 'monthly', faq: 0 }
The FAQ block stays interactive (it reuses faq.ts); the billing toggle and the
nav disclosures are snapshots, since the page is a block reference, not a
working pricing page.
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from convert import (SRC, OUT, tokenise_attrs, resolve_sc_if, convert_hovers,
                     strip_canvas_noise, escape_braces, indent)

raw = (SRC / 'Zippet Design System.dc.html').read_text()
lines = raw.split('\n')


def seg(a, b):
    return '\n'.join(lines[a - 1:b])


header_src = seg(27, 46)
container_open = seg(48, 48)
body_src = seg(50, 2560)

assert header_src.lstrip().startswith('<header')
assert 'max-width:1180px' in container_open
assert lines[2560].strip() == '</div>' and lines[2561].strip() == '</div>'

# --- scalar mustaches, resolved for billing === 'monthly' -------------------
VALUES = {
    'monthlyBg': '#ffffff',
    'monthlyFg': '#111013',
    'monthlyShadow': '0 2px 8px rgba(17,16,19,0.08)',
    'yearlyBg': 'transparent',
    'yearlyFg': '#6f6d75',
    'yearlyShadow': 'none',
    'proPrice': '$12',
    'teamPrice': '$18',
    'proNote': 'or $9/month billed yearly',
    'teamNote': 'or $14/user billed yearly',
}

FLAGS = {
    'flyoutOpen': True,
    'mobileNavOpen': True,
    'isMonthly': True,
    'isYearly': False,
}

OPEN_ROW = 0          # state.faq === 0


def wire_faq(html):
    """FA1 already ships real <button aria-expanded aria-controls> — only the
    canvas bindings need replacing."""
    html = re.sub(r'onClick="\{\{\s*openFaq(\d)\s*\}\}"',
                  lambda m: 'data-faq-row="%s"' % m.group(1), html)

    html = re.sub(r'aria-expanded="\{\{\s*faq(\d)Open\s*\}\}"',
                  lambda m: 'aria-expanded="%s"' % (
                      'true' if int(m.group(1)) == OPEN_ROW else 'false'), html)

    def panel(m):
        n, body = int(m.group(1)), m.group(2)
        hide = '' if n == OPEN_ROW else ' hidden'
        return body.replace('<p', '<p data-faq-panel' + hide, 1)

    return re.sub(
        r'<sc-if value="\{\{\s*faq(\d)Open\s*\}\}"[^>]*>(.*?)</sc-if>', panel,
        html, flags=re.S)


body_src = wire_faq(body_src)

# static snapshot: the remaining canvas handlers have no static equivalent
body_src = re.sub(r'\s*onClick="\{\{\s*(toggleFlyout|toggleMobileNav|setMonthly|setYearly)\s*\}\}"',
                  '', body_src)
body_src = re.sub(r'\s*onSubmit="\{\{\s*noSubmit\s*\}\}"', '', body_src)

for name, val in VALUES.items():
    body_src = body_src.replace('{{ %s }}' % name, val)

# drop the canvas's placeholder hints before collapsing {{ true }}/{{ false }}
body_src = re.sub(r'\s*hint-placeholder-val="[^"]*"', '', body_src)

# boolean-valued attributes (aria-expanded / aria-pressed on the disclosures
# and the billing toggle) and the canvas's required="{{ true }}" form fields
BOOL_ATTRS = dict(FLAGS, **{'true': True, 'false': False})
body_src = re.sub(
    r'(aria-expanded|aria-pressed)="\{\{\s*(\w+)\s*\}\}"',
    lambda m: '%s="%s"' % (m.group(1), str(BOOL_ATTRS[m.group(2)]).lower()),
    body_src)
body_src = re.sub(r'(\w[\w-]*)="\{\{\s*true\s*\}\}"', r'\1', body_src)
body_src = re.sub(r'\s*[\w-]+="\{\{\s*false\s*\}\}"', '', body_src)


def port(html, flags):
    html = resolve_sc_if(html, flags)
    html = convert_hovers(html)
    html = strip_canvas_noise(html)
    html = tokenise_attrs(html)
    html = escape_braces(html)
    return html.strip('\n')


header = port(header_src, {})
container = port(container_open, {})
body = port(body_src, FLAGS)

for label, block in (('header', header), ('body', body)):
    # `onSubmit` also appears as prose in the block library's prop lists, so
    # only flag it where it is still an attribute binding.
    leftover = re.findall(
        r'\{\{|<sc-if|style-hover=|image-slot|on[A-Z]\w*="', block)
    if leftover:
        sys.exit('%s still has canvas constructs: %s' % (label, set(leftover)))

page = '''---
import Layout from '../layouts/Layout.astro';
---

<!-- Ported from ZIPPET/Zippet Design System.dc.html.
     Internal reference: the token spec (01-07) plus the 16-family block
     library. Rendered at the artboard's initial state (billing: monthly).
     Keep this in step with src/styles/tokens.css. -->

<Layout
  title="Zippet design system"
  description="Token reference and block library for the Zippet site."
>
  <div style="background:#fff; min-height:100vh;">
%s

    %s

%s
    </div>
  </div>
</Layout>

<script>
  import '../scripts/faq';
</script>
''' % (indent(header, '    '), container, indent(body, '      '))

(OUT / 'pages' / 'styleguide.astro').write_text(page)
print('styleguide %d bytes' % len(page))
