"""Builds Geist Mono Code, the font every Fabricator UI code block draws in.

Geist Mono 1.7 keeps its ligatures in an optional set (ss11), which React
Native can't turn on by itself and Tailwind's reset turns off inside <pre> and
<code>. This build moves them to `calt`, which every text engine applies by
default, keeps the characters code needs, and names the family apart so a copy
of Geist Mono without them never replaces it. The outlines don't change.

Run it only when the source fonts or this file change, from apps/web:

  uv run --no-project --with fonttools==4.69.1 --with brotli==1.2.1 \
    --with uharfbuzz python scripts/build-code-font.py

The files it writes to registry/fabricator/assets/fonts/code are committed;
code-font.test.ts checks them. The licence (SIL OFL 1.1) has no reserved name
and ships beside them.
"""

import io
from pathlib import Path

import uharfbuzz as hb
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

FONTS = Path(__file__).resolve().parent.parent / "registry/fabricator/assets/fonts"
FAMILY = "Geist Mono Code"
POSTSCRIPT = FAMILY.replace(" ", "")
LIGATURES = "ss11"

# Fontsource's Latin subset, with the box drawing directory trees need.
UNICODES = [
    *range(0x0020, 0x0100),
    0x0131,
    *range(0x0152, 0x0154),
    *range(0x2000, 0x2070),
    0x20AC,
    0x2122,
    *range(0x2190, 0x2194),
    0x2212,
    0x2215,
    *range(0x2500, 0x2580),
    0xFEFF,
    0xFFFD,
]

# Browsers read the variable files. React Native picks a static cut by weight.
CUTS = [
    ("GeistMonoVariable.ttf", "GeistMonoCode.woff2", None, "Regular"),
    ("GeistMonoVariable-Italic.ttf", "GeistMonoCode-Italic.woff2", None, "Italic"),
    ("GeistMonoVariable.ttf", "GeistMonoCode-Medium.ttf", 500, "Medium"),
    ("GeistMonoVariable-Italic.ttf", "GeistMonoCode-MediumItalic.ttf", 500, "Medium Italic"),
    ("GeistMonoVariable.ttf", "GeistMonoCode-Bold.ttf", 700, "Bold"),
]


# Shaped with default features before a file is written. A ligature keeps one
# glyph per character and the same width, so a caret still lands between them.
JOINED = ["=>", "->", "<-", ">=", "<=", "==", "===", "!=", "!==", "??", "...", "|>", ":="]
APART = ["&&", "||", "//", "ab", "()"]


def check_ligatures(font, target):
    buffer = io.BytesIO()
    flavor, font.flavor = font.flavor, None
    font.save(buffer)
    font.flavor = flavor
    face = hb.Font(hb.Face(buffer.getvalue()))

    def shape(text, features):
        run = hb.Buffer()
        run.add_str(text)
        run.guess_segment_properties()
        hb.shape(face, run, features)
        glyphs = [info.codepoint for info in run.glyph_infos]
        return glyphs, sum(position.x_advance for position in run.glyph_positions)

    for text in [*JOINED, *APART]:
        glyphs, width = shape(text, {})
        plain, plain_width = shape(text, {"calt": False})
        if (glyphs != plain) != (text in JOINED):
            raise SystemExit(f"{target}: {text} should {'' if text in JOINED else 'not '}join.")
        if width != plain_width or len(glyphs) != len(text):
            raise SystemExit(f"{target}: {text} changes width or glyph count.")


def rename(font, style, weight):
    """One family for every cut: iOS groups cuts by the typographic family."""
    italic = "Italic" in style
    # Name IDs 1 and 2 only know four styles, so other weights take their own.
    legacy = style if style in ("Regular", "Italic", "Bold") else "Italic" if italic else "Regular"
    legacy_family = FAMILY if weight in (None, 700) else f"{FAMILY} Medium"
    postscript = f"{POSTSCRIPT}-{style.replace(' ', '')}"
    names = {
        1: legacy_family,
        2: legacy,
        3: f"{font['name'].getDebugName(5)};{postscript}",
        4: f"{FAMILY} {style}",
        6: postscript,
        16: FAMILY,
        17: style,
        25: POSTSCRIPT,
    }
    table = font["name"]
    # Drops the trademark (7) too: this family is not one of Vercel's.
    table.names = [n for n in table.names if n.nameID not in {*names, 7, 21, 22}]
    for name_id, value in names.items():
        if name_id == 25 and weight is not None:
            continue
        table.setName(value, name_id, 3, 1, 0x409)
    if weight is None:
        return
    font["OS/2"].usWeightClass = weight
    # fsSelection and macStyle: italic, bold, and regular only without either.
    selection = font["OS/2"].fsSelection & ~0b1100001
    bold = weight == 700
    selection |= (0b1 if italic else 0) | (0b100000 if bold else 0)
    if not italic and not bold:
        selection |= 0b1000000
    font["OS/2"].fsSelection = selection
    font["head"].macStyle = (0b1 if bold else 0) | (0b10 if italic else 0)


def build(source, target, weight, style):
    font = TTFont(FONTS / source, recalcTimestamp=False)
    if weight is not None:
        font = instancer.instantiateVariableFont(font, {"wght": weight})
    moved = 0
    for record in font["GSUB"].table.FeatureList.FeatureRecord:
        if record.FeatureTag == LIGATURES:
            record.FeatureTag = "calt"
            record.Feature.FeatureParams = None
            moved += 1
    if moved == 0:
        raise SystemExit(f"{source} has no {LIGATURES}: check where its ligatures moved.")

    options = subset.Options()
    options.layout_features = ["ccmp", "locl", "calt"]
    options.name_IDs = ["*"]
    options.drop_tables += ["meta"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=UNICODES)
    subsetter.subset(font)
    rename(font, style, weight)
    check_ligatures(font, target)

    output = FONTS / "code" / target
    output.parent.mkdir(exist_ok=True)
    font.flavor = "woff2" if output.suffix == ".woff2" else None
    font.save(output)
    print(f"{target}: {output.stat().st_size:,} bytes")


for cut in CUTS:
    build(*cut)
