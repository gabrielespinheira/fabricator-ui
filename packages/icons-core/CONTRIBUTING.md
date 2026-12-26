# Contributing to Fabricator Icons

`@fabricator-ui/icons-core` holds the icon sources and the tooling every icon package builds from. It is private: nothing here is published.

## Sources

| Path                            | What                                                              | Edited by                                       |
| ------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------- |
| `sources/lucide/`               | Frozen import of drawings, metadata and notices                   | Read-only reference                             |
| `sources/categories.json`       | Category labels and added memberships for frozen imports          | you                                             |
| `sources/outline/`              | Custom icons, Fabricator's own: `<name>.svg` + `<name>.json`      | you                                             |
| `sources/brands/allowlist.json` | Which brand marks ship, where each comes from, held marks and why | you                                             |
| `sources/brands/*.svg, *.json`  | Imported marks                                                    | `bun run --cwd packages/icons-core brands` only |
| `sources/rounded/`              | Canonical drawing overrides: `<name>-<weight>.svg`                | you                                             |
| `src/files/`                    | Files drawings: shapes, hues, folder frames and badges            | you                                             |
| `sources/files/icons/`          | The Files SVGs the packages build from                            | `bun run --cwd packages/icons-core files` only  |
| `sources/files/metadata.json`   | Which icon each filename, extension and folder name gets          | you                                             |
| `src/emoji/`                    | Fabricator Emoji drawings, see its [README](src/emoji/README.md)  | you                                             |
| `sources/emoji/`                | Unicode 17 emoji names and groups, with the Unicode licence       | a new Unicode version                           |
| `fixtures/sharpos-brands.json`  | SharpOS's brand set, for the parity test                          | exported once                                   |

## Catalog ownership

Fabricator maintains the shipped names, categories, drawings and variants in this repository. The catalog includes the frozen Lucide import in `icons.lock.json` to preserve existing names and aliases. Add new icons and redraw existing entries here.

```sh
bun run --cwd packages/icons-core compare --ref <tag>
```

Use this read-only report to compare a Lucide tag with the frozen import. The compatibility fixtures use the version recorded in `icons.lock.json`.

## Adding a UI icon

Fabricator's own icons form the Custom category. Every icon in `sources/outline/` is in it automatically, on top of any other category it names.

1. Choose a kebab-case name that is free in the Fabricator catalog, including its aliases. Use an override in `sources/rounded/` to redraw an existing icon.
2. Draw on a 24 × 24 grid with a 1.75-unit round stroke. Keep the visible stroke inside the 1-unit margin and match the proportions of related Fabricator icons.
3. Add `sources/outline/<name>.svg` and `<name>.json` with `tags`, `categories` and any aliases. Use category names from `sources/categories.json`. The generator adds Custom and derives Fill, Duotone and Animated from the new entry.
4. Run `bun run --cwd packages/icons-core validate` and `bun run --cwd packages/icons-core sheet <name>`. Review the drawing at 14, 16 and 18 px in both themes and attach the sheet to the PR.

For a frozen import, add its canonical name to the category's `importedIcons` list in `sources/categories.json`. Its source metadata and previous categories are preserved.

## Adding a brand mark

1. Add an entry to `sources/brands/allowlist.json`: `name` (kebab-case), `title`, `group`, `tags`, `aliases`, and `mono` (and `art` for multi-colour marks) pointing at Simple Icons, Iconify's `logos` set, or official brand assets.
   - Give a mark `art` when its logo has more than one colour or white details, so `color="brand"` shows the real logo. Use Iconify's `logos` set (`{ "from": "logos", "icon": "chrome" }`); add `"unfilled": "#000000"` when the artwork leaves black shapes unfilled, and `"recolor"` to swap a colour the brand has since changed. When the logos artwork is outdated, `{ "from": "underlay", "shape": "circle" | "square" }` draws the current one-colour path over white, so its cut-outs read white.
   - When neither set has the mark, copy it from the brand's own site or kit into `sources/brands/kits/` and point at it with `{ "from": "kit", "file": "<name>.svg", "url": "<where you copied it>", "terms": "<the brand's logo terms>" }`, for `mono` (one path, any viewBox) or `art`. Copy the shapes as published. Resolve CSS variables to their colours and flatten SVG serialization only when it preserves the drawing.
   - Use `{ "from": "art", "mergeShapes": true }` for `mono` only when the artwork's solid paths and ellipses form the same legible silhouette in one colour. Set `guidelines` when the owner's current terms differ from the source's guidelines or the source has none.
   - Linear and radial gradients are kept, renamed to local ids (`g0`, `g1`, …) that every renderer prefixes per copy. Masks, clip paths, `<use>`, filters and gradients that inherit from another (`href`) are refused; such marks keep their official flat colour. The exception is a filter that only paints a shadow behind a shape: `"dropShadows": true` on the `logos` source removes it and keeps the shape.
2. Read the brand's terms. If they forbid redistributing the logo, add the entry with `held` and the reason instead.
3. Run `bun run --cwd packages/icons-core brands --measure --only <name>` to import the mark and record its compatibility scale. Repeat `--only` for several marks. A full import updates the source versions in `icons.lock.json`, and targeted imports record their provenance on each mark. The package generator measures the published viewport for the one-colour and full-colour artwork.
4. Run `bun run --cwd packages/icons-core validate` and `bun run test`.

Marks are never redrawn: the only change allowed is the uniform scale. Files icons are the one exception, because they stand for a kind of file rather than the brand.

## Drawing a Files icon

Files icons are colour drawings for File Tree and other lists of files. They are written in TypeScript with the shape kit in `src/files/shape.ts`, which joins and cuts real outlines, so an icon needs no masks.

1. Add the drawing to `src/files/drawings.ts` or `src/files/folders.ts`. A folder is a frame plus a mark (`namedFolder`), and its open twin is generated. Config, lock and definition files add a gray badge to their base icon (`withBadge`).
2. Follow the layers in [`ICONS.md`](../../ICONS.md#files-icons): `front` is solid, and `back` is what sits behind it, at 45%. Pick one of the ten hues in `src/files/palette.ts`.
3. For a product's files, redraw its current logo from the owner's own artwork, in the Files style. Never copy another icon set.
4. Map its filenames in `sources/files/metadata.json`.
5. Run `bun run --cwd packages/icons-core files --sheet <names>`. It writes the SVGs and a sheet at 14, 16, 20, 24 and 48px in both themes. A test fails when the SVGs and the drawings differ.

## UI drawing weights

Use the shared shapes in `src/ui-glyphs.ts`, `src/ui-common-glyphs.ts`, `src/ui-families.ts`, and `src/ui-state-glyphs.ts` when a drawing belongs to a family. Keep its frame and place the state mark in the space reserved for it. Calendar state drawings use `src/ui-calendar-glyphs.ts` and the body, corner, divider and pins from `sources/rounded/calendar-outline.svg`. In `src/ui-grid.ts`, most illustrations fit a 20.5-unit silhouette, panels use 20 units, and compact controls and punctuation reserve more breathing room. The fitting step preserves the aspect ratio and applies one mapping to the authored Outline, Fill, and Duotone.

Use `sources/rounded/<name>-outline.svg`, `<name>-fill.svg`, and `<name>-duotone.svg` for individual drawings. Fill uses enclosed faces and transparent cutouts, or heavier strokes for open glyphs. Duotone uses the Outline drawing and a group named `secondary` with 20% weight. Review the artwork in light and dark at 14, 16 and 18 px, then check the curves and cutouts at 24 and 48 px. The 3-unit preview stroke must fit the canvas.

A Duotone source can contain just the `secondary` group when the resolved Outline already has the right stroke geometry. Draw these closed faces on the resolved Outline's 24 × 24 grid. Trace the visible surface, including faces made from separate strokes, and preserve openings with a compound path or separate faces.

Circle and square letters generally align by the centre of the painted stroke, with small shifts that preserve space inside the frame. C aligns by its outer bounds to keep its horizontal extents symmetric. Fill cuts the same lettering out of the solid frame.

## Optical sizing

The generator measures rendered ink, including translucent layers and cutouts, on a normalized 24-unit grid. It uses span, reach from the centre, and painted area to size the viewport. Outline and Duotone share a viewport across the catalog. A family with a shared frame uses one viewport across its states and weights, keeping its edges aligned when the mark or weight changes. Brand artwork and file icons are measured in their own sets. Compact symbols keep their intended size, and open and closed file folders share a viewport. Animated icons use their corresponding static viewport at rest.

## Animated icons

Every UI icon animates in Outline, Fill and Duotone from one rig: data that names parts of the outline drawing and the tracks that move them. The generator compiles each icon's rig into its module in `@fabricator-ui/icons/animated`, with each weight's drawing split by part, and the web package's player (`create-animated-icon.tsx`) plays it with Motion.

`src/motion/index.ts` gives an icon the first rig that applies:

1. **A hero rig** written for the icon, in a group file in `src/motion/heroes/`.
2. **A composed rig** for an icon built from a frame and a mark (`circle-check`), a base icon and a state or badge (`folder-check`, `bell-plus`), or a base and a slash (`camera-off`), from `src/motion/families.ts`. The base braces or reacts with its own motion, softened, and the mark does its verb.
3. **A part-aware rig** found in the drawing, from `src/motion/parts.ts`: list rows, chart bars, clock hands, sun rays, signal arcs, ticks, weather and an object's small details.
4. **The whole-icon archetype** for the icon's kind of motion, which `src/icon-motion.ts` assigns, from `src/motion/archetypes.ts`.

### Motion language

- Act out what the icon means with its own parts: a lid opens, a bell rings, a download drops into its tray. Move the whole glyph only as a second beat.
- Anticipate by 5 to 15 % of the move, overshoot by 5 to 10 %, and settle. A second part answers the first 60 to 180 ms later, or on its landing.
- A story lasts 0.5 to 1 s and moves from its first frame.
- The rest drawing never changes: every track starts and ends at rest. A turn that lands on a symmetry angle sets itself back without motion (`reset`).
- What leaves the icon passes through a `clip` and comes back from the other side. Ink may reach 2 units past the 24-unit box (`MAX_REACH`). Composed and archetype rigs shrink until they fit; heroes are written to fit.
- `pathLength` is only for marks that are written, such as ticks and slashes (`redraw`). Never erase the object.
- Leaving springs every value home. A hold story (`hold: true`: lock, menu, eye, plug-zap) keeps its end pose while it is triggered, because that pose means ready.
- Rigs are original. Study timing and technique anywhere, but never copy another set's code, keyframes or artwork.

### Writing a hero rig

A rig names parts by the outline shapes they take, then moves them:

```ts
// The lid lifts off its right-hand hinge, hangs, drops and bounces once;
// the can squats before and takes the landing.
trash: {
  parts: {
    lid: { take: ["1:0", "1:1"], origin: [21.25, 5.5] },
    can: { take: ["0", "1:2", "1:3"], origin: [12, 21.75] },
  },
  play: [
    {
      part: "lid",
      at: 0.04,
      duration: 0.8,
      times: [0, 0.14, 0.42, 0.6, 0.8, 0.9, 1],
      ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
      values: { y: [0, 0.4, -1, -0.85, 0, -0.3, 0], rotate: [0, -2, 11, 9.5, 0, 2, 0] },
    },
    // …the can's squat
  ],
}
```

1. `bun run --cwd packages/icons-core motion:parts <name>` lists the outline shapes by take, `"2"` or `"2:1"` for a subpath, and the rig the icon plays now.
2. Write the rig in a group file in `src/motion/heroes/`, under a comment that tells its story. `src/motion/kit.ts` has the eases (`out`, `inOut`, `launch` and Motion's), the `BEAT` offsets, moves (`hop`, `swing`, `redraw`, `pop`, …) and effects (`flash`, `echo`, `streak`): shapes drawn only while the story plays. `src/motion/spec.ts` documents the format.
3. `bun run --cwd packages/icons-core motion:check <name>` compiles it in all three weights and reports its length and reach. Without a name it checks every icon. It runs without type checks, so run `bun run --cwd packages/icons-core typecheck` too.
4. `bun run --cwd packages/icons audit:animated --film <name>,… --film-only` records filmstrips of each weight in `.tmp-audit/films/`. Check Fill and Duotone too: their shapes join the part of the outline shape they copy, or else the part whose outline holds them, so a part drawn as one silhouette with the rest of the Fill icon can tear. Keep that move small, or move what is separate in Fill. Where a weight cuts a hole for a part, like the knob in Duotone's tinted toggle, `still: ["duotone"]` keeps the part on its parent in that weight.

### Checks

- `bun run --cwd packages/icons-core test`: every icon's rig compiles in all three weights, keeps within 2 units of the box, lasts 0.5 to 1 s, moves from its first frame and keeps every shape of each weight when split.
- `bun run --cwd packages/icons audit:animated`: in Chrome on a virtual clock, each icon at rest draws its static icon, moves, keeps its ink near the box and inside its clips, leaves no stray dot, and comes back to rest after its story, after hover and after stopping. Reduced motion and `data-motion="off"` keep it still.
- `packages/icons/scripts/size.ts` (part of its `test`) keeps an animated `BellIcon` under 4,300 B, minified and gzipped, without Motion.

`sources/animated/` remains the pinned upstream animation reference. Update it only through `bun run --cwd packages/icons-core animated`.
