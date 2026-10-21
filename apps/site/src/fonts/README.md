# Fonts vendored for OG image generation

`src/pages/og/[...route].ts` renders the social cards with canvaskit, which
loads real font files — it cannot use the Google Fonts stylesheet that
`Layout.astro` links, and it does not read woff2. These two TTFs exist only for
that renderer; nothing here is served to the browser.

They are static instances (`wght` 400 and 700, `wdth` 100) cut from Google's
`Archivo[wdth,wght].ttf` variable font with fontTools:

```py
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
f = TTFont('Archivo[wdth,wght].ttf')
instantiateVariableFont(f, {'wght': 700, 'wdth': 100}, updateFontNames=True).save('Archivo-Bold.ttf')
```

Instancing rather than shipping the variable font is deliberate: canvaskit
matches a requested weight against the font manager's registered faces, so a
single variable file would render every weight at its default instance.

Archivo is SIL Open Font License 1.1 — see `OFL.txt`. Source:
https://github.com/google/fonts/tree/main/ofl/archivo
