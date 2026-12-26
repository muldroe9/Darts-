"""Makes the letters in src/fonts from Barlow (SIL Open Font License, see src/fonts/OFL.txt).

Barlow Condensed is for scores and titles, Barlow for the rest. Out of the box both sit low in their line and Barlow
Condensed is small for its size. This sets the size and puts capitals and figures in the middle of the line, in the font
itself: the css way (size-adjust, ascent-override) does not work in Safari.

    npm pack @fontsource/barlow @fontsource/barlow-condensed   # and unpack both in one folder
    pip install fonttools brotli
    python3 scripts/fonts.py <that folder>
"""

import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem

CAPS = 0.7  # height of the capitals in Barlow, in em
OUT = Path(__file__).parent.parent / 'src' / 'fonts'

# family: (size, height of the line, weights)
FAMILIES = {
    'barlow-condensed': (1.22, 1.1, (700, 800)),
    'barlow': (1.07, 1.21, (400, 500, 600, 700)),
}

source = Path(sys.argv[1])
for family, (size, line, weights) in FAMILIES.items():
    for weight in weights:
        for subset in ('latin', 'latin-ext'):
            name = f'{family}-{subset}-{weight}-normal.woff2'
            font = TTFont(source / family / 'files' / name)
            em = font['head'].unitsPerEm
            scale_upem(font, round(em * size))
            font['head'].unitsPerEm = em
            up = round(em * (line + CAPS * size) / 2)
            down = round(em * line) - up
            hhea, os2 = font['hhea'], font['OS/2']
            hhea.ascent, hhea.descent, hhea.lineGap = up, -down, 0
            os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = up, -down, 0
            os2.usWinAscent, os2.usWinDescent = up, down
            font.flavor = 'woff2'
            font.save(OUT / name.replace('-normal', ''))
