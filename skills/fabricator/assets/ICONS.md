# Icons

## Origin

This product uses Fabricator Icons (`@fabricator-ui/icons` on the web, `@fabricator-ui/icons-react-native` on phones). Icons drawn for it live in `<icons folder>`, are built into components by the Fabricator skill's `icons.mjs`, and must read as members of that set: rounded, front-on, single-colour line icons at the weight of the UI text. The set's rules win over the product's other visuals.

## Rules

- **Canvas:** `viewBox="0 0 24 24"`, coordinates on a 0.25 grid. One drawing serves every size from 12 to 48 px.
- **Live area:** the visible stroke stays inside 1 to 23. Centre each drawing on (12, 12) by its mass. Measured on the stroke centre-lines, the longer side spans 20.5 for most objects, 20 for panels, windows and devices, 19.5 for geometric shapes and math, 19 for letters and digits, and up to 20.25 for arrows and chevrons. Small marks under 9 units (a dot, punctuation, a short connector) stay small.
- **Weight:** 1.75 units, round caps and joins. The `<svg>` sets `fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"`; shapes carry geometry only.
- **View:** front-on and flat. Boxes and cubes use the set's isometric hexagon (`package`, `cuboid`).
- **Corners:** soft. A container rounds its corners by about a quarter of its shorter side (`square` 19 → 5, `message-square` 14.75 → 4.75, `file` 16 → 3.75), drawn as cubics whose handles reach about two thirds of the radius, softer than a circular arc: `H16.5C19.7 2.5 21.5 4.3 21.5 7.5`. Curves meet tangentially.
- **Bodies and marks:** a body is one closed path, so Fill and Duotone have a face. Open marks (a fold, a flap, a handle) end in round caps.
- **Gaps:** checked at 14 px, where the stroke is 2.286 units. Two strokes that must read apart keep their centre-lines at least 4 units apart (1 display pixel clear), 5 where there is room.
- **Detail:** two to five parts. No letters or digits unless the concept is the letter.
- **State marks:** plus, check, x, minus and dot keep the family's slot. A body with a free face (`file`, `folder`, `shield`) takes the mark centred in that face, about 7 units across. Otherwise the mark sits at the lower right, about 7 units across around (17.75, 16.75), and the body opens around it (`user-plus`, `mail-check`). A notification dot sits at the upper right (`bell-dot`).
- **Fill (`<name>-fill.svg`):** the `<svg>` sets `fill="currentColor" stroke="none"`. The body keeps the Outline's path and adds `stroke="currentColor"`, so its edge lands where the Outline's ink does. Details inside become `fill-rule="evenodd"` holes at least 4 units wide, or stay strokes with `fill="none" stroke="currentColor"`. The silhouette alone names the object.
- **Duotone (`<name>-duotone.svg`):** the Outline drawing plus `<g id="secondary" fill="currentColor" fill-opacity="0.2" stroke="none">` holding the closed faces it tints: the body, or the face below a divider (calendars). Openings and the space behind line marks stay untinted.

## Sizes

Components size icons with the density tokens: 16 px for an icon that names an action or a thing (18 at spacious density and in item lists), 14 for auxiliary icons, 12 in caption-size rows. With a numeric size the stroke thickens as the icon shrinks: 2.5 at 12, 2.286 at 14, 2.125 at 16, 2 at 18, 1.75 at 24.

## Decisions

- One drawing for every size, unlike a set drawn per pixel size: the runtime corrects the weight, so per-size redraws would drift from the set.
- Selected states swap to the `-fill` drawing; a CSS `fill` on the Outline is never the selected look.
- Only `path`, `circle`, `rect`, `line`, `polyline`, `polygon` and `ellipse`, with no masks, clip paths, transforms or per-shape weight, so the drawing renders the same through `createIcon` on web and React Native.
- Brand marks are never drawn: they come from `@fabricator-ui/icons/brands`, a user-provided official asset, or a text label.

## Neighbours

`square`, `circle`, `file`, `mail` and `bell-dot`, plus the set icons each custom icon appears beside.

## Files icons

Files icons are the one set in colour, and the one drawn as solid shapes in two layers. The part that faces you is solid. What sits behind it (a page fold, a chip's pins, a whole folder behind its mark) is the same hue at 45%. Details are cut out of the shape, and cuts and gaps are at least 1.5 units, 1 px at 16 px. Letters appear only when the logo or the format's name is letters. Every named folder shares the plain folder's frame, with its mark in front at the lower right. Config, lock and definition files share one gray badge in the same corner. An icon uses one of ten hues, each at 3:1 or more on the light and dark page. Generic files and folders are gray.
