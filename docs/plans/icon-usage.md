# Fabricator UI icon usage

12 December 2026 · Baseline `9c4f641e` · Implementation reference

[Open the before and after review](icon-usage.html) · [Search the catalog](icon-usage.html#catalog) · [Compare densities](icon-usage.html#scale)

**Keep the existing icon scale. Fix the components that change the box without changing the stroke.** Start with Card lists, Pagination and Multi-select. They expose three different decisions about hierarchy, symmetry and target size. No icon drawing, public prop or global stroke default needs to change.

The HTML works offline. The arrows move between 28 comparisons. Use the icon selector to inspect different slots, turn on box guides, and switch themes. Each pair uses a browser capture of the current React example or page and a second capture after a temporary change to its rendered DOM or CSS. The zoomed symbols retain their original viewBox. These captures preserve the original baseline and design trials. The registry implementation follows below, so the review remains useful after the changes ship.

## Evidence and limits

- The React explorer manifest contains **134 UI entries**, plus Sounds, the Typography guide and **46 blocks**. All 182 have a catalog row. The UI total includes the Form compatibility entry, native entries and providers. The manifest is the scope of this count.
- A fresh React demo build supplied **752 examples** covering 127 UI entries plus the Typography guide. Chrome opened all of them and all 46 blocks at 1120 × 800. Of these 798 initial renders, 424 contained a measured Fabricator icon. The catalog embeds a crop for each of those and 11 additional open states. Expand a row and change the example to see its measurements.
- The seven UI entries without a standalone React scenario are Density, Direction, Fabricator Root, Form, Sonner, Text and Time Wheel. Their rows point to source or related components. Sounds has no standalone scenario either.
- The scan counted mounted, visible `svg.fab-icon` elements with nonzero bounds. It records box dimensions, computed root stroke and nearest slot. Repeated layers, nested controls, overflow and transforms can affect the measurements. A missing match says nothing about hidden menus, custom SVG paths, CSS indicators or canvas artwork. Open-state samples cover menus, dialogs, Sheet and selection controls. Toast timing and every possible interaction remain outside this sample.
- The site pass covered `/`, `/docs/components/button`, `/features`, `/create`, `/components`, `/blocks` and `/icons` at 1440 px. The catalog’s page section links to proposed changes. The shared header and gallery expand actions already use the action stroke. Keep the icon browser’s user-controlled preview stroke independent.
- Visual evidence comes from React with Base UI and Fabricator Icons. The source inventory maps shared, base-specific and native files. Native findings require runtime confirmation. No separate Electron, Tauri, iOS or Android captures were taken. Light and dark pairs show the selected examples at their rendered densities. The scale view shows the token contract across densities.
- The [earlier audit](component-icon-audit.md) predates several fixes. Keep the paired Breadcrumb marks, first-line Alert alignment and steady Sidebar leads. Tab Strip now uses a small 12 px cross in a slot with a 24 px minimum. Correct the outdated action-size sentence in [STYLES.md](../STYLES.md#density) when adopting this guidance.

## Decisions for the first pass

All measurements below use the default density unless stated. A stroke is in SVG user units, abbreviated **u**. The box is in CSS pixels.

| Priority and example | Measured today | Proposed treatment |
| --- | --- | --- |
| 1 · [Card list](icon-usage.html#card-list) and [Finance](icon-usage.html#finance-01) | Card lifts Item’s leading glyph to 18 px but leaves 2.125 u. The example uses a 16 px end chevron at 1.75 u. | Pair 18 px with 2 u. Center the lead on the first title line instead of a fixed 2 px translation. Use a steady 14 px / 2.286 u chevron centered on the whole row. Keep the card inset. |
| 1 · [Pagination](icon-usage.html#pagination-demo) | Previous uses 16 px / 2.125 u. Next uses 14 px / 2.286 u. Button chooses by inline position. | Give the pair a shared rule in Pagination. Use 14 px while labelled, 16 px when icon-only. Try equal 12 px outside padding while labelled. Center the unlabelled pair in equal targets. |
| 1 · [Multi-select](icon-usage.html#multi-select-demo) | A 16 px cross occupies a 20 px target in a caption chip. | Compare 12 px / 2.5 u in a 24 px target. Reclaim 4 px of end padding at default density. Keep chip width stable. In compact mode, test the target against the chip height and wrap before increasing row height. |
| 1 · [Dropdown Menu](icon-usage.html#dropdown-menu-demo) | The default account menu has no leading icons. The Icons example already renders 16 px / 2.125 u actions. | Teach the action column in the default example. Try a 208 px menu with 8 px gaps, preserved shortcuts and aligned nested triggers. Use inset for actions without a fitting symbol. Keep choice lists plain. |
| 2 · [Date Picker](icon-usage.html#date-picker-sizes), [Calendar](icon-usage.html#calendar-demo) and [Time Input](icon-usage.html#time-input-duration) | Date prefixes resize to 16 / 16 / 18 px but keep 1.75 u. Month navigation and time separators also keep 1.75 u. | Pair the prefix and month actions with their effective action step. Preserve smaller disclosure indicators. Make the time separator a 14 px mark inside a reserved column. Check the mini calendar and date range composition. |
| 2 · [Attachments](icon-usage.html#attachment-sizes), [Kanban](icon-usage.html#kanban-demo) and [queued chat](icon-usage.html#chat-input-agent) | Each shrinks a 16 px icon to 14 px while retaining 2.125 u. | Use 2.286 u at 14 px. Match Attachment’s native size choice. Fix the Kanban mismatch in Properties’ card variant. Keep tray action targets independent of the glyphs. |
| 2 · [Workspace Switcher](icon-usage.html#workspace-switcher-demo), [Input Group](icon-usage.html#input-group-dropdown) and [Collapsible](icon-usage.html#collapsible-demo) | The current workspace check is 16 px / 1.75 u. The input dropdown has a fixed 12 px / 1.75 u arrow. Collapsible uses 16 px / 1.5 u and thickens on expansion. | Align these marks with Select’s steady 14 px / 2.286 u example. Reserve a 16 px end column for selection. Let rotation, color and the label communicate state. |
| 3 · [Static bullets](icon-usage.html#card-small), [Item links](icon-usage.html#item-link) and [Card identity](icon-usage.html#card-link) | Static sentences look actionable. Linked rows use fixed 16 px marks. The identity tile forces 1.5 u onto its SVGs. | Remove the static chevrons. Keep navigation marks muted and smaller than their labels’ leading action. Compare the identity stroke with its adjacent menu. Protect logos and media from generic selectors. |

## Scale and placement

Use the existing [density variables](../../apps/web/registry/fabricator/density.ts) and [stroke calculation](../../packages/icons-core/src/runtime/attributes.ts). Each cell gives box / stroke. At the library’s 1.75 u base weight, the formula simplifies to `1 + 18 / size`. At 16 px on an unscaled 24-unit viewBox, 2.125 u paints about 1.42 CSS px. Optical viewBoxes change that result. Compare real glyphs at actual size before judging the magnified detail.

| Role | Compact | Default | Spacious | Placement |
| --- | --- | --- | --- | --- |
| Caption · step 12 | 12 / 2.5 | 12 / 2.5 | 14 / 2.286 | Tab close, caption controls and proposed chip remove. Center in the larger target. |
| Mark · step 14 | 12 / 2.5 | 14 / 2.286 | 16 / 2.125 | Disclosure, end check, metadata and labelled direction. Keep weight steady. |
| Action · step 16 | 16 / 2.125 | 16 / 2.125 | 18 / 2 | Leading action, field prefix, status and icon-only navigation. Use 4 / 6 / 8 px gaps in labelled buttons. |
| Navigation · step 18 | 16 / 2.125 | 18 / 2 | 20 / 1.9 | Sidebar and prominent row leads. Share one start edge. Keep sidebar weight steady. |

A region owns density. The component that owns the icon slot chooses its size, stroke and alignment. Pair `--density-icon-14` with `--density-icon-stroke-14`, and likewise for each step. An explicit size can opt a child out of a parent’s stroke selector. Check the computed result after composition. CSS cannot make an icon recalculate the numeric size prop it received at render time.

Use the existing quarter-unit emphasis only on eligible actions. Never apply a blanket stroke to every SVG. Leave filled shapes, checkbox paths, loader marks, player artwork, animated sidebar controls, brand and file art, ratings, chart marks and transformed device previews under their own rules. For example, the File Upload list’s 20 px File inherits Item’s 2.125 u while dropzone artwork intentionally uses 1.75 u. Review those contexts separately.

## Delivery sequence

1. **Lock the behavior first.** Extend the existing density and slot tests. Add a rendered fixture for each priority-one row and reproduce its measured mismatch before changing the implementation. Assert the computed stroke, box, label start, center, accessible name and active target. Include an explicit caller size, stroke, nested button and custom SVG.
2. **Change shared slots.** Start in [Card](../../apps/web/registry/styles/fabricator/card.css), [Item](../../apps/web/registry/styles/fabricator/item.css), [Pagination](../../apps/web/registry/fabricator/shared/ui/pagination.tsx) and [Multi-select](../../apps/web/registry/styles/fabricator/multi-select.css). Use scoped selectors and logical start/end padding. Preserve existing props, slots and caller overrides. Keep ordinary Button’s trailing behavior intact. Use the [menu example](../../apps/web/examples/base/dropdown-menu-demo.tsx) for the action-column trial.
3. **Carry the same rules through controls and dense work surfaces.** Follow the source locations in the HTML. Check both layers of [Hold Button](icon-usage.html#hold-button-demo), the [slide thumb](icon-usage.html#slide-to-confirm-demo), [drag grips](icon-usage.html#properties-manager), [boolean cells](icon-usage.html#data-table-variants), [voice input](icon-usage.html#chat-input-demo), [File Diff](icon-usage.html#file-diff-group) and [generation errors](icon-usage.html#image-generation-states). Check queued, empty, retry, disabled, selected and loading replacements. Preserve the target and surrounding copy as symbols change.
4. **Update page compositions.** Pair the [docs navigation](icon-usage.html#docs) arrows with the adjacent Copy action. Keep [Copy and Copied](icon-usage.html#home) in the same 16 px slot. Use the mark step on [Features](icon-usage.html#features) links and the prominent step for [setup](icon-usage.html#create) outline choices. Review sidebar search, mail metadata and onboarding choices from the block catalog. Keep provider art untouched.
5. **Maintain parity.** Apply authored changes to every supported web base and the corresponding native tree, or record a dated native exception. Use native numeric sizes and [icon stroke helpers](../../apps/web/registry/native/lib/icon-stroke.ts). Check explicitly sized children under nested providers. Data Table already has a [native exception](../../apps/web/registry/native/parity-exceptions.json). Do not edit generated files. No new dependency or client bundle is needed for the review.
6. **Publish guidance with implementation.** Update [DESIGN.md](../../DESIGN.md#iconography), [COMPONENTS.md](../../COMPONENTS.md) and [STYLES.md](../STYLES.md#density) together. Resolve small auxiliary glyphs versus independent actions with the target rule above. Add the user-visible registry changes to Unreleased, following the [website badge policy](../WEBSITE.md#docs) for broad styling changes.

## Acceptance checks for implementation

- [ ] At all three densities, each owned outline pairs the right box and stroke. At rest and after hover, selection, open and focus, equivalent label edges and icon centers stay within 1 CSS px. Test short, translated, wrapped and truncated labels, mixed-density children, portals and RTL.
- [ ] Test 390, 834 and 1440 px at 1× and 2× raster density in both themes. Compare real-size screenshots. Check touch, keyboard-only, reduced motion, forced colors and high zoom. Test one alternate icon pack and filled or brand art.
- [ ] Aim for 24 × 24 CSS px minimum web action targets and 44 px on touch layouts. Check neighboring targets for overlap. Preserve visible focus, meaningful names and tooltips, decorative hiding and text equivalents. Check essential icon contrast independently of text. Run axe on touched pages.
- [ ] Verify native removal, disclosure and selection with iOS, Android and tablet layouts. Inspect desktop titlebar and rail controls in Electron and Tauri. Compare real installed output with the site and packaged React.
- [x] Run the full registry build, parity checks, root check and root tests after implementation. Run demo checks if demo sources change. Recapture affected site and block previews. Keep registry and release work separate from this review.

## Implementation and verification

The Base UI registry, examples, native components and site now use the existing density scale for the reviewed slots. The drawings, public props and global stroke default are unchanged. The HTML preserves the design trials for comparison.

| Composed control | Verified at default density |
| --- | --- |
| Card list | The lead measures 18 px at 2 u and centers on the title’s first line. The row chevron measures 14 px at 2.286 u. Explicitly sized children and nested buttons keep their own stroke. |
| Pagination | Both labelled arrows measure 14 px at 2.286 u. Without labels they use the action step. In the spacious phone preview that gives 18 px arrows centered in 44 px links. |
| Multi-select | Both chips kept their original widths. The 12 px cross measures 2.5 u in a 24 px button. Backspace removes one selection. |
| Dropdown Menu | The account menu measures 208 px wide. Leading actions use 16 px at 2.125 u at rest and share one column. The submenu disclosure remains at 14 px. |

The [React browser check](../../demos/react/scripts/check-browser.ts) exercises these four examples at phone and desktop widths. The first run failed on the old Card stroke. The rebuilt examples passed. The same examples passed axe checks at 390, 834 and 1440 px in both themes. The Card example now keeps each task link inside a list item.

The full registry build, native parity, native docs, root checks, tests and demo checks passed. The local Pagination install dry run resolved the Base UI registry. The React Native Web preview check covered 110 examples in light and dark. The gallery pictures for Assistant, Board, Calendar, Finance, Mail and Onboarding were recaptured in both themes.

Device checks on iOS, Android, Electron and Tauri remain open. The browser samples do not cover every state, alternate pack, locale or high-contrast setting.
