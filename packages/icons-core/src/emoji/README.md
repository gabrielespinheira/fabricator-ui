# Fabricator Emoji

Original flat drawings for all 1,914 emoji in Unicode 17, without the skin-tone variants. Apple's set is the reference for what each emoji shows and which way it faces. Never trace or copy its artwork.

`loadEmojis()` matches the drawings to `sources/emoji/unicode-17.json` and throws when one is missing, drawn twice or not in the list. `sources/emoji/keywords.json` holds the English search keywords from CLDR 48, less the words already in the name. `icons-static` writes them to `emoji/<name>.svg`. `icons` and `icons-react-native` turn each into a component in their `/emoji` entry, and `Emoji` there looks one up by its character.

## Style

- **Flat.** Two to four solid tones, with no gradients, shadows, textures, fonts or ids. A glossy object gets one light arc at its upper left.
- **24 × 24, about 22 filled.** Keep every stroke inside the canvas.
- **Readable at 14 px.** The silhouette carries the meaning. Give inner marks 1.3 units or more, and drop detail before making it thinner.
- **Soft corners.** Strokes are round. Add `+1` to soften a hard polygon.
- **Shared parts.** Faces are the yellow disc with upright capsule eyes. The heart and flame are the Fabricator Icons paths. People come from `people-kit.ts`.
- **Works on both themes.** Outer shapes use tones 1 to 4. White things are `s1`, or white with an `s2` rim. Black things are `s6`, with an `s5` rim when nothing else marks the edge. Marks that stand alone, such as ✔️, use `s4`.
- **Direction.** Animals and vehicles face left, as Apple's do.
- **Flags** share one set of colours and simplify emblems to what reads at 24 px. Script on a flag is suggested, not legible.

## Notation

A drawing is a list of items split by `;`, painted in order: `[%]colour[/width | +width][b | s] shape`.

| Part             | Meaning                                                            |
| ---------------- | ------------------------------------------------------------------ |
| `r2`, `#93cbff`  | A palette colour from `palette.ts`, or lowercase hex               |
| `%`              | Also draws the shape mirrored around x = 12                        |
| `/2`             | Stroke only, 2 units wide                                          |
| `+1`             | Fill plus a stroke of the same colour, which rounds the corners    |
| `b`, `s`         | Butt caps, or butt caps with sharp joins                           |
| `M…`             | SVG path data                                                      |
| `c x y r`        | Circle                                                             |
| `e x y rx ry a`  | Ellipse, turned by `a` degrees                                     |
| `r x y w h r a`  | Rectangle with radius `r`, turned by `a`                           |
| `q x y rx ry`    | Squircle                                                           |
| `p x y x y …`    | Polygon                                                            |
| `[t1 2 r45 s.8;` | Opens a group: move, rotate, scale, `m` to mirror. Closes with `]` |
| `< r1 4 22 16;`  | Opens a clip to a convex shape. Closes with `>`                    |

Transforms apply right to left, around the centre unless a point follows. Clips are cut into the geometry when it compiles, so the output has no `clipPath`. Text comes from `glyphs.ts`, where each letter is a stroke.

## Changing a drawing

1. Edit it in its module. Name a repeated shape once and reuse it.
2. Run `bun run --cwd packages/icons-core emoji` and open `.tmp-sheet/emoji.html`. Check it from 14 to 160 px in light and dark, beside its neighbours.
3. Run `bun run --cwd packages/icons-core test` and `bun run --cwd packages/icons-static test`.

For a new Unicode version, add the rows to the catalog, their CLDR keywords to `keywords.json`, and draw what the loader reports.
