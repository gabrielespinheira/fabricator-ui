# Custom icons

For a meaning Fabricator Icons doesn't cover, or an icon the person asks for that only this product needs (its domain objects, its features, its own concepts). A custom icon is drawn to the set's rules, built into a component with the same API as the set's, and used exactly like one.

[icons.mjs](icons.mjs) sits beside this file. Run it with Node from the project or the workspace that owns the UI: `node <skill>/icons.mjs <command>`, where `<skill>` is this skill's folder. It needs `@fabricator-ui/icons` or `@fabricator-ui/icons-react-native` installed, and nothing else.

## 1. Search the set

`node <skill>/icons.mjs find <word>...` searches the installed set's names, aliases and tags. Search the object, not the action ("receipt", not "billing"), with two or three synonyms in one call. The set holds thousands of icons and covers most product meanings, including families with state marks (`file-plus`, `user-check`, `calendar-clock`).

Draw only when:

- nothing found reads as the meaning at 16 px, or the nearest match already stands for something else in this product (one icon per meaning);
- the person asked for an icon of their own for a feature or concept.

Brand marks are never drawn ([rules/icons.md](rules/icons.md#web-package-entry-points)), and an icon is never an illustration.

Done when you have either picked a set icon or can name the words searched and why each near match fails.

## 2. Set up the folder and the spec

- **Folder:** one per product, beside the shared components (`components/icons/` next to `components/ui/`, or the UI package of a monorepo). Reuse it if it exists. It holds the drawings (`<name>.svg`, with `<name>-fill.svg` and `<name>-duotone.svg` when needed) and the generated `index.ts`.
- **Spec:** `ICONS.md` at the project root. If it's missing, copy [assets/ICONS.md](assets/ICONS.md) there and write the folder's path in its Origin. If it exists, it holds this product's earlier decisions: read it and keep it. It is the brief for every drawing, the draw-icons skill reads it as its spec, and a later session starts from it.
- **Names:** kebab case, named after the object drawn (`pallet`, `forklift-fork`), never after the feature (`inventory-tab`). The build refuses names the set already uses.

## 3. Draw

**Load the draw-icons skill when it is installed** (it appears in your skill list, or under `.claude/skills/` or `.agents/skills/`) and follow its steps 2 to 5 with `ICONS.md` as the spec. With Fabricator, its other steps change:

- The list is the icons this work needs, and the style is already decided: show the person options only when choosing between metaphors.
- Its step 3 sizes the canvas to the display size. Here the canvas is 24 units at every size (`ICONS.md`, Decisions).
- Building and putting icons in the product follow steps 4 and 5 below, not its own.

Without draw-icons, draw by these rules:

- **Metaphor:** the object, in the convention people know (a gear for settings). A concept only this product has is a known object plus a state mark in the family's slot.
- **Start from the set.** `node <skill>/icons.mjs export <tmp-dir> <name>...` writes set icons as SVG files (`--set fill` or `--set duotone` for the other weights). Read two or three that sit near the new one, take their keyshapes and proportions, and reuse their parts' exact coordinates: a file icon starts from `file`'s body and fold, a state mark from a sibling that has it. Fabricator Icons is MIT; path data from any other library is someone else's licensed drawing and carries its style, so never use it.
- **Compute geometry** you'd otherwise approximate: a throwaway Node script in a temp folder, with `paper` and `paperjs-offset` for unions, holes and outlined strokes.
- **Write** each drawing as an SVG file in the folder, following every rule in `ICONS.md`. Draw the Outline first. Add `-fill` only when a state swaps to it (a selected tab, an active toggle) and `-duotone` only when the product uses Duotone elsewhere.

## 4. Build and use

`node <skill>/icons.mjs build <folder>` checks each drawing against the format and writes `<folder>/index.ts`: `PalletIcon`, plus `PalletFillIcon` and `PalletDuotoneIcon` for the drawings that have them, each made with the set's own `createIcon`. It picks the package from the nearest `package.json`. When a shared package depends on both, it writes `index.ts` for the web and `index.native.ts` for Metro; `--package <name>` chooses explicitly. `--check` exits non-zero when the index no longer matches the drawings. Run it after every change to a drawing, and never edit the index by hand.

A custom icon is used exactly like a set icon, and every rule in [rules/icons.md](rules/icons.md) applies to it:

```tsx
import { PalletIcon } from "@/components/icons"

<Button>
  <PalletIcon data-icon="inline-start" />
  Add pallet
</Button>
<SidebarMenuButton icon={PalletIcon} tooltip="Pallets" />
```

It takes the same props (`size`, `strokeWidth`, `absoluteStrokeWidth`, `className`), picks the same thicker stroke as it shrinks, carries the `fab-icon` class components size and colour through, and is `aria-hidden` until it gets a label. Import it from the project's folder, beside the package's import.

What only the set has:

- **`DynamicIcon` and `searchIcons`** know only the set. Where stored data can name a custom icon, look it up first: `customIcons[name] ?? <DynamicIcon name={name} fallback={<FolderIcon />} />`, with `customIcons` an object of the folder's exports.
- **Animated icons** exist only in the set. A custom icon stays still.
- **Wireframes:** `<fab-icon>` knows only the set. In an HTML wireframe, paste the drawing's SVG in its place.

## 5. Look

`node <skill>/icons.mjs preview <tmp-dir>/icons.html <folder> <neighbour>...` writes a page with every custom drawing beside the set icons you name (the ones it will sit next to, plus one of `ICONS.md`'s neighbours) at 14, 16, 18, 24 and 48 px with the strokes the components use, enlarged pixels at 14 and 16 px, beside a label, muted, in light and dark. Open it in the browser, take a screenshot, and read the image:

- You can name each new icon at 14 px without its label.
- It looks as big and as dark as its neighbours: a heavier one has too many parts, a bigger one overshoots the live area.
- Every gap stays open in the pixel rows; nothing fills in.
- The Fill silhouette still names the object; the Duotone tint covers only its faces.
- It reads in the dark panel as well as the light one.

Fix the drawing, build, and look again until nothing fails. Then see it in the screen it was made for, through [refine.md](refine.md).

Done when every new drawing passed the list on the preview in both themes, the index is built, and `ICONS.md` names any new decision with its reason.
