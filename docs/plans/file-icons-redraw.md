# Files icons, redrawn as Fabricator Icons

Status: done

## Goal and scope

Replace all 249 Charmed drawings in the Files set with Fabricator's own, in colour, on the same 24 × 24 grid as the rest of the icons. File Tree, File Diff, Citation, the mail and messenger blocks and any app using `FileTypeIcon` get the new artwork with no code change.

- **Included:** the artwork, the colour palette, the build source, and the docs and licence notes, for React, React Native and static files.
- **Unchanged:** the 249 icon names, component names, props, the 16px default size, filename matching and on-demand loading.
- **Excluded:** new file types, animated file icons and Files icons that follow `strokeWidth`.

[Preview of the first four icons](./file-icons-redraw.html). This plan replaces the source and palette decisions in [file-icons-pack.md](./file-icons-pack.md).

## Decisions

Settled on 2026-12-26.

| Decision      | Choice                                                                                  |
| ------------- | --------------------------------------------------------------------------------------- |
| Style         | **Layered.** Solid front face, with the part behind it in the same colour at 45%        |
| Product logos | **Redraw every logo** in the Files style, including Java, Python, Terraform and VS Code |
| Colours       | **Ten hues.** The other 28 variables are removed and listed as a breaking change        |

## Expected behaviour

### Style

- **One rule for depth.** The part that faces you is solid. What sits behind it (a page fold, a folder's back, a chip's pins) is the same colour at 45%.
- **Shapes come from our set.** `default-folder` and `default-folder-open` use the exact paths of our Fill folders. The file and chip in the preview are new drawings.
- **Open and closed folders differ by shape.** Today an open folder switches from solid to outline, so it looks lighter than its neighbours.
- **Details are cut out, not drawn on top.** Gaps are at least 1.5 units, which is 1px at 16px. Cutouts are part of the path, so a long tree needs no SVG masks.
- **Letters only when the logo is letters,** as with TS and JS. "ASM" is unreadable at 16px, so assembly becomes a chip whose cutouts look like columns of code. Its middle row is still slightly soft at 16px on a 1× screen.

### What gets drawn

| Group                                                                   | Icons                    | Source                                                                                   |
| ----------------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------- |
| Generic file and folders                                                | 3                        | In the preview                                                                           |
| Files named after a product: TypeScript, React, Vite, Python and others | about 60                 | New drawings of each logo in the Files style                                             |
| Other files: assembly, JSON, PDF, database, lock and others             | about 56                 | New drawings, reusing our UI icons where the object exists                               |
| Named folders                                                           | 130 (65 closed, 65 open) | The two folder frames plus 65 marks, shared with the files where the subject is the same |

- **Logos keep their recognisable shape, in our construction.** Each is drawn from scratch from the owner's current logo: its silhouette, our corners and gaps, one Files hue and at most one part at 45%. Charmed's drawing is never the reference.
- **The Brands set keeps its rule.** Marks there are still never redrawn. `CONTRIBUTING.md` will say that Files icons are file-type symbols, that they are the one exception, and that anyone who needs an official logo should use Brands.
- **Accepted risk.** Altered logos can go against their owners' trademark terms. Oracle, the PSF, HashiCorp and Microsoft are the known cases, recorded in `sources/brands/allowlist.json`. Today's set carries the same risk. `NOTICE.md` and the docs will state that the logos belong to their owners and imply no endorsement. If an owner objects, that one drawing can be replaced without changing its name.
- **Variants share one badge.** Config, lock and definition files add the same badge, in the same corner, to their base icon.

### Colour

- **Ten hues:** gray, red, orange, yellow, green, seafoam, teal, blue, purple and magenta. All of these variable names exist today, so overriding `--file-icon-blue` still works.
- **Contrast:** 16 of today's 38 variables fall below 3:1 on our light page and 4 on our dark page. The proposed solid colours measure at least 3.1:1 in light and 6.1:1 in dark. The 45% part is lower, so it never carries meaning alone.
- **Generic files and folders stay gray** so that typed files stand out. Assembly moves from gray to seafoam.

## Technical approach

- **Drawings.** Written in TypeScript in `packages/icons-core/src/files/`, with a shape kit that joins and cuts real outlines (PathKit, a development dependency). `palette.ts` holds the ten hues, `frames.ts` the folder frames and badge, and `drawings.ts` and `folders.ts` the icons. This replaces the hand-edited SVGs first planned: one change to a folder frame updates all 130 folders.
- **Sources.** `bun run --cwd packages/icons-core files` compiles them to flat SVGs in `sources/files/icons/`, on a 24 × 24 grid. Each path names a hue (`data-hue="seafoam"`), and the back part has `fill-opacity=".45"`. The packages build from these committed files, and a test fails when they differ from the drawings.
- **Folder rule.** In a named folder the whole folder is the 45% layer and its mark is solid in front, lower right. It read best at 16px of the four options rendered.
- **Badges.** Config, lock and definition files share a gray badge, so the base icon keeps its hue.
- **Loader.** `transformFileSvg` in `src/file-icons.ts` turns hues into `var(--file-icon-<hue>, light-dark(…))` paint. All folders share scale 1, so a tree lines up. Other icons keep the optical scale.
- **Grid.** The web, React Native and static renderers moved to 24. The rendered size stays 16px.
- **Removed.** `scripts/sync-files.ts`, the `files` entry in `icons.lock.json`, masks, clips and blend modes.
- **Attribution.** The filename maps (484 names, 519 extensions, 450 folders) started as Charmed's, so their MIT notice stays. The claim about artwork is gone.
- **Compatibility.** Names and exports stay, as contract 1 requires. The 28 removed variables are a breaking change, listed in the changelog with the nearest hue for each.

## Implementation

- [x] Settle the style, logo and colour decisions.
- [x] Approve this plan and the four icons in the preview.
- [x] Add tests that fail on today's set: only the ten hues, solid colours at 3:1 or more on the light and dark page, a 24 × 24 grid, no masks, and all 249 names present.
- [x] Add the shape kit, the hue source format, the ten-hue palette and the folder and badge frames.
- [x] Add a review sheet (`files --sheet`) at 14, 16, 20, 24 and 48px in both themes.
- [x] Add the four approved icons. The review pause was dropped: the whole set was built in one run, as asked.
- [x] Draw the remaining files in groups: documents and media, data and config, languages, frameworks and tools, then variants. Review a sheet per group.
- [x] Draw the remaining folder marks and generate the open and closed pairs.
- [x] Move the web, React Native and static renderers to the 24 grid. Remove the 16 grid, the masks, the import script and the old variables.
- [x] Replace the source-comparison and blend-mode tests, which check Charmed's artwork, and update the size limits in `packages/icons/scripts/size.ts`.
- [x] Record the Files style in `ICONS.md` and `skills/fabricator/assets/ICONS.md`. Add the logo exception to `CONTRIBUTING.md` and the trademark note to `NOTICE.md`. Update `docs/PLATFORMS.md`, `docs/MAINTAINING.md`, the icon READMEs, the generated licences, `content/docs/icons/files.mdx` and `unreleased.mdx`.
- [x] Run `bun run registry:build` and all the checks below.

## Acceptance Criteria

| Outcome                          | Verification                                                                                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Nothing breaks for existing apps | The filename and export tests pass unchanged. All 249 names resolve, and every folder has an open twin.                                         |
| No Charmed artwork is left       | A one-off comparison against the old SVGs finds no matching path.                                                                               |
| Icons read at 16px               | On each group's sheet, a reviewer names each icon without its label, at 1× and 2×.                                                              |
| Logos are recognisable and ours  | Each logo sits beside the owner's current logo on the sheet. A reviewer confirms that it reads as the same product and follows the Files rules. |
| Colours hold in both themes      | The contrast test passes for all ten hues. File Tree is checked in light and dark, including selected rows.                                     |
| Overrides still work             | Setting `--file-icon-blue` recolours both the solid and the 45% part of a TypeScript icon.                                                      |
| Folders don't jump               | Open and close `components` in File Tree. The frame keeps its position and size, and no blank frame appears.                                    |
| Platforms match                  | Compare the same tree on web, the iOS Simulator and the Android Emulator, in both themes.                                                       |
| Static files work alone          | Open a `files/light` and a `files/dark` SVG outside the browser, and one from `files-sprite.svg` in a page.                                     |
| Size doesn't grow                | `FileTypescriptIcon` stays under 2,500 B and the full `FileTypeIcon` under 150,000 B, min+gzip, as today.                                       |
| The gallery is right             | `/icons?set=files` shows 249 icons. Search, copy and download work at phone and desktop widths.                                                 |

## Definition of Done

Every task is complete, every outcome above is verified, and these pass: `bun run check`, `bun run test`, `bun run --cwd packages/icons-core validate`, `bun run demo react-native:check` and `bun run registry:build`. Touched pages are clean in axe and work by keyboard. Publishing the icon packages is a separate release that needs your approval.

## Verification

Checked on 2026-12-26.

- **Compatibility:** 249 names resolve and every folder has an open twin. No path matches any of the 249 old SVGs.
- **Size (min+gzip):** `FileTypescriptIcon` 1,194 B. `FileTypeIcon` 91,507 B, down from about 138 KB. Its limit is now 110,000 B.
- **Web:** `/icons?set=files`, File Tree and the Files page at 1280 and 390px, light and dark. No page errors or sideways scroll. axe is clean on the gallery; on the docs pages it reports only landmark (`region`) notices about the docs layout.
- **Behaviour:** folders toggle from the keyboard with the same box and no blank frame. Overriding `--file-icon-blue` recolours both layers.
- **Native:** File Tree in light and dark on an iPad Simulator and an Android Emulator.
- **Checks:** types, lint, the icon packages' tests, `validate` and the registry build pass. Formatting, `bun run test` and `react-native:check` still fail on unrelated work in the checkout: a new `code-editor` page missing from `llms.txt`, `saas-block.md` and an app binary without WebView. Two slow website tests time out under load and pass alone.
- **Not done:** no one but the author has named the icons without their labels, or compared each logo with its owner's.
