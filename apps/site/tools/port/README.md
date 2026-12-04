# Artboard porter

Turns the Claude Design artboards in `ZIPPET/*.dc.html` into Astro pages, and
proves the result still matches the design.

The `.dc.html` files are canvas artboards, not plain HTML. They carry a handful
of runtime constructs that no browser understands, and this is what resolves
them — mechanically, so nobody has to hand-copy 100KB of markup and hope.

```
python3 tools/port/build_home.py         # -> src/pages/index.astro + Header/Footer
python3 tools/port/build_styleguide.py   # -> src/pages/styleguide.astro
python3 tools/port/build_legal.py        # -> src/pages/privacy.astro + terms.astro
pnpm run build
python3 tools/port/verify.py             # homepage:   build vs artboard
python3 tools/port/verify_sg.py          # styleguide: build vs artboard
python3 tools/port/verify_legal.py       # privacy + terms: build vs artboard
```

## What gets resolved

| Canvas construct | Becomes |
|---|---|
| `<x-dc>`, `<helmet>`, `support.js` | dropped; head content lives in `Layout.astro` |
| `{{ prop }}` | the artboard's own `data-props` default |
| `<sc-if value="{{ x }}">` | kept or dropped per that default |
| `style-hover="…"` | a class in `global.css` (values from Design System §05) |
| `onClick="{{ openFaqN }}"` | `data-faq-row`, driven by `src/scripts/faq.ts` |
| (added) `data-hero`, `data-chrome-cta` | scroll hooks for `src/scripts/header-cta.ts` |
| CTA `href="#"` | `/coming-soon` (see below) |
| header/footer `href="#how"` etc. | `/#how`, so they work from every page |
| footer `href="#"` | its route, or no `href` + `aria-disabled` until it exists (`FOOTER_TARGET` in `convert.py`) |
| `<image-slot>` | the static placeholder it renders as |
| `<input …></input>`, `<img …></img>` | self-closing (Astro rejects void closers) |
| literal `{` in prose | `&#123;` (Astro reads a bare `{` as an expression) |
| `#hex` in inline styles | `var(--token, #hex)` |
| hand-drawn brand glyphs | Iconify marks (see below) |
| em dashes in copy | rewritten (see below) |

Everything else — every inline style, every inline SVG — is copied byte for
byte. The design is finished; this does not restyle it.

## Why the colours still carry their literal

`var(--color-text-2, #55535b)` renders `#55535b` whether or not the variable
resolves, so tokenising cannot change what paints. The variable is what makes
`src/styles/tokens.css` a real theme switch rather than documentation. The
artboard already used this pattern for `var(--accent, #0E9F6E)`.

Hexes with no unambiguous token stay literal: `#fff`/`#000` (page background vs
on-dark text), brand marks (the Google logo, source glyphs), mesh gradient
stops, and the hex codes the styleguide prints as prose.

## Brand icons

The artboard was drawn without an icon set, so every brand mark is an
approximation — Chrome is a CSS gradient, LinkedIn is a rounded rect with the
letters "in" as SVG `<text>`, YouTube is a rect plus a triangle.
`swap_brand_icons()` in `convert.py` replaces all 33, matching each glyph on its
distinctive path signature and preserving the design's own pixel size.

Two shapes, two treatments:

- Where the design's glyph **is** the brand mark → the full-colour `logos:*` icon.
- Where the design draws a **white glyph on a solid shape** (X, GitHub, Medium,
  Claude, Instagram) → keep the shape exactly as designed, including its fill or
  gradient, and inset a white monochrome `simple-icons:*` glyph. The mark gets
  correct without disturbing the composition.

| Design glyph | Becomes | n |
|---|---|--:|
| CSS gradient circle | `logos:chrome` | 3 |
| orange circle + dot eyes | `logos:reddit-icon` | 6 |
| blue rect + `<text>in</text>` | `logos:linkedin-icon` | 4 |
| red rect + triangle | `logos:youtube-icon` | 8 |
| black rect + white strokes | chip + `simple-icons:x` | 5 |
| dark circle + octocat | chip + `simple-icons:github` | 3 |
| gradient rect + camera | chip + `simple-icons:instagram` | 1 |
| black rect + ellipses | chip + `simple-icons:medium` | 1 |
| clay circle + white glyph | chip + `simple-icons:claude` | 2 |

`logos:youtube-icon` (256×180) and `logos:github-icon` (256×250) are not square,
unlike the boxes the design drew, so YouTube pins its width and lets the height
follow. `verify.py` asserts no mark is distorted.

The blue globe beside "Web" is deliberately left alone — it is a generic
source indicator, not a brand.

## Header CTA reveal

The nav's "Add to Chrome" is hidden until the hero has scrolled past, so it is
not echoing the hero's own CTA while that is still on screen. The porter tags
the first `<section>` with `data-hero` and the header's Chrome anchor with
`data-chrome-cta`; `src/scripts/header-cta.ts` puts an IntersectionObserver on
the hero, pulling its top `rootMargin` in by the header's height so the switch
fires as the hero's bottom slides under the header, not under the viewport top.

The button is hidden with `visibility`, never `display`. The header's right-hand
group is right-aligned, so a zero-width button would let "Login" sit flush to
the edge and jump inwards on reveal; holding the box keeps Login at the same x
in both states. Without JS the button stays hidden, which is fine — the hero
carries the same CTA.

## CTA targets

The artboard drew every button as `href="#"` — it is a design canvas, it has
nowhere to link to. `retarget_ctas()` in `convert.py` points the four
acquisition CTAs at `/coming-soon` while the extension is in Web Store review:
"Add to Chrome" and "Login" in the nav, and the two "Add to Chrome, it's free"
buttons in the hero and the closing banner. Each call declares how many it must
find and exits if the count is off, the same contract `COPY_EDITS` uses.

Everything else keeps its `href="#"`. The footer's About / Blog / Legal columns
point at pages that are not built yet, and sending them to a coming-soon
interstitial would claim something the site does not mean.

This is safe with respect to the fidelity contract in both directions:
`verify.py` diffs visible text, tag names and inline `style="…"` only, and
never looks at an `href`, so retargeting one can neither break the check nor
hide behind it. The reason it lives in the porter rather than in the generated
file is durability — a re-port would otherwise restore the dead anchors.

`src/pages/coming-soon.astro` itself is **hand-authored**, not ported: there is
no such artboard, so nothing here owns it and no `verify_*.py` covers it. It
reuses the design's vocabulary (eyebrow pill, hero grid + glow backdrop, card
and row radii) but deliberately not `Header.astro` / `Footer.astro`, whose
links are homepage-only anchors and whose CTAs now point at that page itself.

## Copy edits

`COPY_EDITS` in `convert.py` strips every em dash from the homepage, because
they read as machine-written. Each one is rewritten on its own terms rather than
swapped for a single stock character:

| Where | Becomes |
|---|---|
| paired parenthetical (`with it — … — so`) | brackets |
| trailing aside (`together — even when`) | comma |
| list intro (`gets interesting — search,`) | colon |
| bold label + grey dash (`Notion — library as…`) | colon on the label |
| step eyebrow (`01 — CAPTURE`) | `01 / CAPTURE` |
| quote attribution (`… — you, four apps ago`) | `… You, four apps ago.` |

Every entry declares how many times it must appear and `rewrite_copy()` asserts
it, so a reworded artboard fails loudly instead of quietly shipping its dashes.
`assert_no_em_dash()` then checks the whole block, comments included, since
section comments ship in view-source even though they never render.

`verify.py` applies the same edits to the artboard side, so the two stay
comparable and the text diff still means something.

## Verification

`verify.py` resolves the artboard the same way the porter does, collapses every
`var()` back to its fallback on both sides, and diffs three things: visible
text, tag sequence, and every inline style declaration. All three must match
exactly. Swapped brand glyphs are folded to a placeholder on both sides and
asserted by count, so the swap cannot hide a regression elsewhere. Current
state:

```
homepage    text 1658   tags 1508   styles 2488   + 33 icons
styleguide  text 6618   tags 4702   styles 8831
privacy     text  718   tags  165   styles  268
terms       text  716   tags  149   styles  247
```

Run both after any change to the porter — a passing build proves nothing about
fidelity, only these do. `pnpm run verify` runs all three checks.

## `verify_data.py`

The third check, and the only one that is not about the porter. The six FAQ
strings live in two places: `src/content/faq/home.yaml`, which feeds the
homepage's FAQPage JSON-LD, and `index.astro`, which renders the accordion.
Single-sourcing them would mean teaching the porter to emit data-driven markup
— trading away the property that makes it trustworthy, for no SEO gain, since
JSON-LD needs the data and not the render. So the duplication stays and this
script makes it a checked invariant: it asserts the YAML, the rendered panels
and the emitted JSON-LD all agree, and fails if any pair diverges.

## The legal pages

`build_legal.py` ports both `/privacy` and `/terms` from
`ZIPPET/Zippet Privacy Policy.dc.html` and `ZIPPET/Zippet Terms of Service.dc.html`.
One script, because the two artboards are the same shape -- header, hero band,
sticky-nav + article grid, footer -- and two copies of `build_home.py` would be
two copies of the same twenty lines. Neither carries an `<sc-if>`, an
`<image-slot>`, an `onClick` or a brand glyph, and its only `{{ mustache }}` and
`style-hover` sit in the header that gets dropped, so there are no `FLAGS` to
map and no icon tally.

Three things are specific to them:

- **`LEGAL_EDITS`** in `convert.py` is their em-dash table, keyed by route
  because the counts are per file. `rewrite_copy()` takes the table as an
  argument now; `COPY_EDITS` stays the default for the homepage.
- **The §12 contact links** were drawn as `href="#"`. `wire_contact()` points
  each at its `mailto:`, asserting one hit per page.
- **`CROSS_LINKS`** rewrites the artboard paths that survive into the body.
  Terms §4 links to the privacy policy, and the canvas could only name it as
  `./Zippet Privacy Policy.dc.html`. Privacy's list is empty, declared rather
  than omitted, and `wire_cross_links()` then hard-fails on any `.dc.html`
  left outside the provenance comment — nothing else would catch it, since
  `verify_legal.py` cannot see an href any more than `verify.py` can.
- **`verify_legal.py`'s built-side slice differs from `verify.py`'s.** The
  homepage can anchor on the screen wrapper and the last `</div></div>` because
  its `Header.astro` / `Footer.astro` *are* the artboard's chrome. Here they are
  substitutes, so the comparison runs from the 1180px container open to the
  first `<footer` after it -- after the shared header, before the shared footer
  -- or the tag sequences could not line up.

Their `href="#"` footer links are live: `retarget_legal()` in `convert.py`
points the two Legal-column anchors and the two bottom-bar anchors at
`/privacy` and `/terms`, and `build_home.py` calls it on the footer block. It
lives in the porter for the same durability reason `retarget_ctas()` does.
`Security` and the About/Blog columns stay dead -- those pages do not exist.

## The remaining pages

`features`, `pricing`, `how-it-works`, `login` are not ported yet.
`build_home.py` is the template to copy: set the line ranges, map the
artboard's `data-props` defaults into `FLAGS`, and add a matching
`verify_*.py`. Two things to know before starting:

- **Their headers and footers differ from the homepage's.** The decision was to
  use the homepage's `Header.astro` / `Footer.astro` everywhere, so drop each
  page's own and reuse the components.
- **Cross-page links are still artboard paths.** Rewrite `./Zippet Features.dc.html`
  → `/features`, `./Zippet Homepage.dc.html#faq` → `/#faq`, and so on. Note that
  `verify.py` cannot see `href` attributes at all — it diffs visible text, tag
  names and `style="…"` only — so a wrong link passes every existing check.
- **Each new page needs an SEO record.** Add `src/content/seo/<route>.yaml`;
  the `seo-audit` integration warns on any built route that has none. Records
  for all four already exist and are inert until the page is built.

## The head is not the porter's

`verify.py` slices `dist/index.html` from the hero `<div>` to the **last**
`</div></div>`, so nothing in `<head>` is compared — which is what lets the SEO
layer own head tags without touching this contract. The corollary matters: any
markup injected at the end of `<body>` would move that `rindex` anchor and
silently truncate the comparison into a green-but-meaningless check. This is
why the JSON-LD is emitted in `<head>`.
