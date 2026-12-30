"""Builds Shantell Sans Sketch, the handwriting of a hand-drawn canvas.

Shantell Sans keeps its handwritten side on an axis of its own (INFM), which
React Native can't set. This build fixes it all the way over, without the
bouncing baseline, keeps the Latin letters, and names the family apart so a
copy of plain Shantell Sans never replaces it. The outlines don't change.

Run it only when the source font or this file change, from apps/web, with the
variable font from google/fonts (ofl/shantellsans, see the README in
registry/fabricator/assets/fonts):

  uv run --no-project --with fonttools==4.69.1 --with brotli==1.2.1 \
    python scripts/build-hand-font.py <ShantellSans-VF.ttf>

The files it writes to registry/fabricator/assets/fonts/hand are committed;
hand-font.test.ts checks them. The licence (SIL OFL 1.1) has no reserved name
and ships beside them.
"""

import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUTPUT = (
    Path(__file__).resolve().parent.parent
    / "registry/fabricator/assets/fonts/hand"
)
FAMILY = "Shantell Sans Sketch"
POSTSCRIPT = FAMILY.replace(" ", "")
HAND = {"INFM": 100, "BNCE": 0, "SPAC": 0}

# Fontsource's Latin subset and its extension, which most of Europe writes in.
UNICODES = [
    *range(0x0020, 0x0180),
    *range(0x0218, 0x021C),
    *range(0x02C6, 0x02DE),
    *range(0x2000, 0x2070),
    0x20AC,
    0x2122,
    *range(0x2190, 0x2194),
    0x2212,
    0xFEFF,
    0xFFFD,
]

# Browsers read the variable file. React Native picks a static cut by weight.
CUTS = [
    ("ShantellSansSketch.woff2", None, "Regular"),
    ("ShantellSansSketch-Regular.ttf", 400, "Regular"),
    ("ShantellSansSketch-SemiBold.ttf", 600, "SemiBold"),
]


def rename(font, style, weight):
    """One family for every cut: iOS groups cuts by the typographic family."""
    postscript = f"{POSTSCRIPT}-{style}"
    names = {
        1: FAMILY if weight != 600 else f"{FAMILY} SemiBold",
        2: "Regular",
        3: f"{font['name'].getDebugName(5)};{postscript}",
        4: f"{FAMILY} {style}",
        6: postscript,
        16: FAMILY,
        17: style,
        25: POSTSCRIPT,
    }
    table = font["name"]
    table.names = [n for n in table.names if n.nameID not in {*names, 7, 21, 22}]
    for name_id, value in names.items():
        if name_id == 25 and weight is not None:
            continue
        table.setName(value, name_id, 3, 1, 0x409)
    if weight is None:
        return
    font["OS/2"].usWeightClass = weight
    # Regular, neither italic nor bold: a semibold is told by its weight.
    font["OS/2"].fsSelection = font["OS/2"].fsSelection & ~0b1100001 | 0b1000000
    font["head"].macStyle = 0


def build(source, target, weight, style):
    font = TTFont(source, recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = ["ccmp", "locl", "kern", "mark", "mkmk"]
    options.name_IDs = ["*"]
    options.drop_tables += ["meta", "DSIG"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=UNICODES)
    subsetter.subset(font)
    # After the subset, which can't follow glyphs whose variations are gone.
    place = {**HAND, "wght": weight if weight is not None else (400, 700)}
    if "ital" in [axis.axisTag for axis in font["fvar"].axes]:
        place["ital"] = 0
    font = instancer.instantiateVariableFont(font, place)
    rename(font, style, weight)

    output = OUTPUT / target
    output.parent.mkdir(exist_ok=True)
    font.flavor = "woff2" if output.suffix == ".woff2" else None
    font.save(output)
    print(f"{target}: {output.stat().st_size:,} bytes")


if len(sys.argv) != 2:
    raise SystemExit("Give the variable Shantell Sans to build from.")
for cut in CUTS:
    build(sys.argv[1], *cut)
