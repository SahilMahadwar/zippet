# Brand raster assets

Two sets of PNGs are derived from `public/favicon.svg`'s Stack Z mark. This
README lives here rather than next to them because `public/` is copied verbatim
into `dist/` — a note in there would be served to the internet.

## `og-logo.png` (this directory)

Not served. Composited into the social cards by `src/pages/og/[...route].ts`,
so it is an input to the build rather than an output of it: the header lockup
(mark plus the wordmark in Archivo Bold from `src/fonts/`) on a transparent
background, sized for a 1200×630 card.

Its middle bar is a lighter green rather than the SVG's 50% alpha. That alpha
reads *lighter* over the white site and would read *darker* over the card's dark
gradient, inverting the mark against itself.

```py
from PIL import Image, ImageDraw, ImageFont
ACCENT, MID = (0x0E, 0x9F, 0x6E), (0x87, 0xCF, 0xB7)
RECTS = [(14, 9, 26, 8, ACCENT), (11, 20, 26, 8, MID), (8, 31, 26, 8, ACCENT)]
SS, MARK, GAP, FONT_PX = 6, 72, 20, 60  # SS supersamples for antialiasing

font = ImageFont.truetype('src/fonts/Archivo-Bold.ttf', FONT_PX * SS)
tw = int(font.getlength('Zippet'))
w, h = MARK * SS + GAP * SS + tw, MARK * SS
img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
d, k = ImageDraw.Draw(img), MARK * SS / 48
for x, y, rw, rh, color in RECTS:
    d.rounded_rectangle([x*k, y*k, (x+rw)*k, (y+rh)*k], radius=4*k, fill=color + (255,))
d.text((MARK * SS + GAP * SS, h / 2), 'Zippet', font=font, fill=(255, 255, 255, 255), anchor='lm')
img.resize((w // SS, h // SS), Image.LANCZOS).save('src/assets/og-logo.png')
```

## `public/apple-touch-icon.png`, `icon-192.png`, `icon-512.png`

Served, and linked from `Layout.astro` and `site.webmanifest`. They exist
because iOS ignores an SVG favicon and a web manifest wants concrete sizes.
They are opaque white rather than transparent: iOS composites a transparent
touch icon onto black, which would lose the mark's lighter middle bar.

```py
from PIL import Image, ImageDraw
RECTS = [(14, 9, 26, 8, 255), (11, 20, 26, 8, 128), (8, 31, 26, 8, 255)]  # favicon.svg's rects, in its 48x48 viewBox
ACCENT, SS = (0x0E, 0x9F, 0x6E), 8

def render(size):
    s = size * SS; k = s / 48
    img = Image.new('RGBA', (s, s), (255, 255, 255, 255))
    for x, y, w, h, a in RECTS:
        layer = Image.new('RGBA', (s, s), (0, 0, 0, 0))
        ImageDraw.Draw(layer).rounded_rectangle([x*k, y*k, (x+w)*k, (y+h)*k], radius=4*k, fill=ACCENT + (a,))
        img = Image.alpha_composite(img, layer)
    return img.resize((size, size), Image.LANCZOS)

for size, name in ((180, 'apple-touch-icon'), (192, 'icon-192'), (512, 'icon-512')):
    render(size).save(f'public/{name}.png')
```

`site.webmanifest` declares `display: browser` on purpose: this is a marketing
site, not an installable app, and a standalone mode would strip the URL bar from
anyone who added it to a home screen.
