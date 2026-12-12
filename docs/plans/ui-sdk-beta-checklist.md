# UI SDK usable beta checklist

12 December 2026 · React copy-in · `release/v0.12.0` at `563de55b` with local work in progress · [Previous audit and design decisions](ui-sdk-base.md)

**Hold the public beta.** The web catalog already covers every Base UI `registry:ui` name. Finish the install path, make the docs show what people actually copy and verify behavior in installed apps. Keep Base UI the default. Keep the optional agent bridge disabled in production examples until it passes the separate data and write checks below.

### Delivery order

1. **Fix standalone installs.** Add a failing test for `assistant-01`, correct the missing dependencies, then run all 19 SDK blocks in isolation.
2. **Prove the docs design on four pages.** Button shows a direct primitive, Multi Select spans multiple files, Rating delegates to a different helper and Card has generated selector differences. Switch bases with Code open. Copy and compile both versions before migrating the other pages.
3. **Qualify the core interactions.** Start with Field, Input, Textarea, Switch, Rating, Combobox, Multi Select, Select, Dialog, Dropdown Menu, Tabs and Toast. Run the settings flow and the ten parity cases. Then finish the remaining component groups and block flows.
4. **Verify distribution.** Test an upgrade and clean public installs. Publish a support matrix and the known beta differences. Qualify runtime agents and the saved-views pilot independently.

[Basics](#basics-18) · [Forms](#forms-26) · [Overlays](#overlays-11) · [Structure](#structure-20) · [Content](#content-9) · [Charts](#charts-18) · [Chat](#chat-18) · [Advanced](#advanced-11) · [Supporting items](#supporting-items)

| What can we claim? | Required evidence |
| --- | --- |
| A developer can evaluate the branch locally | Use the branch CLI and matching local registry. Declare known failures. Do not send users to the published command yet. |
| A developer can use the web beta | Pass [installation](#1-installation), [documentation](#2-documentation), [behavior](#3-behavior-and-parity), [component checks](#4-component-checklist) and [block checks](#5-block-checklist). Verify the [public release](#7-release-decision) before recommending it. |
| An app can enable runtime agents | Also pass [agent checks](#6-optional-runtime-agents) in an app with real authorization and persistence. Otherwise keep agent items and demos explicitly experimental and out of default installs. |
| A platform can advertise support | Qualify that exact renderer. React Native keeps its own implementation. The React and HTML packages stay on Base UI. |
| Remove the Beta label | Upstream is stable, the SDK exception ledger is closed, bundle costs are accepted and the required webviews pass. Decide the default separately. |

**How to use this list.** A checked box records a specific observation. An unchecked component needs verification or a fix. It does not imply the component is missing. Attach the passing test or build, commit, SDK pin and any dated exception when checking an item off. A documented difference can ship in beta if the advertised workflow works and the page offers a tested alternative. Broken installs, incorrect copied code, data disclosure, lost edits and inaccessible essential actions block the affected feature.

## Baseline

- [x] Compared the two emitted Fabricator Icons catalogs. Both have 128 UI names. The SDK has 127 with source plus the fileless Form compatibility entry. App Nav, User Menu and Workspace Switcher are three additional `registry:component` items. The Base UI-only `example` scaffold is outside the product checklist.
- [x] Bundled each item's TypeScript entries separately with esbuild, allowing only the base index, the item and its recursive `@fabricator/` dependencies. All 127 SDK UI items with files, three additional components, 35 libraries with files and two hooks resolved their local imports. Form and Foundations have no TS entry. External packages were excluded. Actual CLI install, types, CSS, hydration and interactions remain open.
- [x] Reproduced 10/19 SDK and 43/46 Base UI block bundles passing this same check. See [the block list](#5-block-checklist).
- [x] Compared the generated example trees. All 773 paired TSX files matched after normalizing the style import prefix. Only `typography-inline-code.tsx` was missing on SDK. The demo comparison covers source equality, not runtime parity.
- [x] Counted 278 `ComponentSource` uses across 122 component pages. **221 paths on 65 pages** hardcode `styles/base-fabricator/`. **33 pages** include a Base UI install command. **30 pages** reference `base-ui.com`. These counts overlap.
- [ ] Repeat this inventory in CI after the full registry build. Compare catalog names, types, files, exports, public props, variants, installed paths, dependency closures, examples and supported docs variants. Fail on adds, removals and changed exceptions without a matching review. Keep [component groups](../../apps/web/lib/component-groups.ts) and registry declarations authoritative.

## 1. Installation

Start with a failing single-block test. A grouped install can supply a file the block forgot to declare.

- [ ] Extend the existing [registry file traversal](../../apps/web/scripts/package-registry-files.ts) to check namespaced dependencies, local and relative imports, package imports, CSS, aliases and conflicting targets for both icon variants. Include the CLI's actual init prerequisites. Report the failing item, importer and missing dependency.
- [ ] Move shared Toast requirements out of the Base UI-only lists in [block declarations](../../apps/web/registry/fabricator/blocks.ts). Correct inherited Base UI dependencies. Rebuild and require all 19 SDK and 46 Base UI blocks to bundle independently. Audit installable example items separately.
- [ ] Add independent [CLI scenarios](../../packages/tests/src/e2e.ts) for Vite with only `assistant-01`, Next with only `settings-01`, and the same Base UI controls. Use production builds, hydrate, open a popup and trigger a Toast. Cover a clean app, supported monorepo, both icon choices and a second install.
- [ ] Validate resolved React and React DOM 19+, applicable React types 19.2.10+, and a single resolved core instance shared by the app and adapter at the [exact pin](../../apps/web/registry/bases/ui-sdk/ui-sdk-version.ts). Test missing packages, shorthand ranges, workspace links, hoisting and duplicates in [preflight](../../packages/cli/src/utils/ui-sdk-requirements.ts) and [doctor](../../packages/cli/src/commands/doctor.ts).
- [ ] Test create, init, add, apply, update and doctor. Confirm `ui-sdk-nova`, the namespaced registry, `@layer ui-sdk;` first and the core layer import. Preserve user edits and show the existing conflict flow. Unsupported React, removed bases and package distribution with a base flag must fail before writes with actionable guidance.
- [ ] Keep both SDK packages on the same tested release. Baseline is `0.1.0-beta.24`. Evaluate any newer pin as a separate change under the repository age policy. Repeat this matrix on both pins. Check unbounded dependency declarations including Calendar's `react-day-picker@latest` and the sortable adapter's caret ranges.

## 2. Documentation

### What the reader sees

Keep the existing **Base UI / UI SDK Beta** toggle from the first reference. It controls the whole React page. In the existing **Code** view, show the app example first, then the selected base's implementation with a filename header like the second reference. Readers should see the first meaningful difference without hunting through Manual installation. On phones, stack the same sections and keep horizontal scrolling inside the code.

**Example for Button.** Both bases keep the same app code in `button-demo.tsx`.

```tsx
import { Button } from "@/components/ui/button"

export function SaveButton() {
  return <Button type="submit">Save changes</Button>
}
```

This is an illustrative app snippet for the design. Ship the actual compiled example. Under it, show **Implementation** and `components/ui/button.tsx`. Switching the base changes the source while Code stays open.

| Base UI selected | UI SDK Beta selected |
| --- | --- |
| `import { Button as ButtonPrimitive } from "@base-ui/react/button"` | `import { Button as ButtonPrimitive, type ButtonActionDetails } from "@ui-sdk/react/button"` |
| Fabricator sets the Button slot. | The primitive owns its slot. The wrapper marks destructive actions for confirmation. |
| Show the Base UI wrapper and its dependencies. | Show the SDK wrapper, pinned package pair and CSS prerequisites. |

The table shows the relevant lines for review. In the site, only the selected complete file is copied. Use a short **What changes** note above the implementation. For a shared wrapper, say **Same source on both bases** and link to the differing dependency when there is one. Example: Rating delegates to `lib/agent-surface.tsx`. Never manufacture an SDK import for shared code.

### Implementation checklist

- [ ] Drive the [page options](../../apps/web/components/fabricator/docs-platform-options.tsx), [previews](../../apps/web/components/base-preview.tsx), examples, installation commands, file list, API notes, upstream links, copy buttons and Markdown from one resolved platform and base. Reuse [useDocsBase](../../apps/web/hooks/use-docs-base.ts) and [component-page](../../apps/web/lib/component-page.ts). Keep the canonical URL bare and support direct links like `/docs/components/button?base=ui-sdk`. React Native wins over a base parameter and hides the base switch. Restore the selected base on return.
- [ ] Change [ComponentPreview](../../apps/web/components/component-preview.tsx), [Code tabs](../../apps/web/components/component-preview-tabs.tsx) and [ComponentSource](../../apps/web/components/component-source.tsx) together. Resolve examples by demo name and implementations by owning item and target file. A demo may use several components. Use explicit ownership, not a filename guess or the first file. Include inline, framed and block previews.
- [ ] Generate selected source from emitted payloads using [registry lookups](../../apps/web/lib/registry.ts) and [formatCode](../../apps/web/lib/format-code.ts). Allow only built names and paths. Convert UI, lib, hook and component imports to the same targets as the CLI. Keep correct icon imports, client directives and multi-file exports. Compare formatted display, clipboard and installed source. Prevent internal aliases, placeholders and wrong-base imports.
- [ ] Replace the 221 hardcoded path references and audit the other source calls. **63 component items own multiple files.** Show installed paths in a file picker, with related registry dependencies separately identified. Show each file once. Verify Multi Select, Morph Island, Data Table and Editor. Link Manual to the same source rather than rendering duplicate highlighted payloads.
- [ ] Derive dependency instructions from the selected item, its transitive requirements and init. Review all 33 hardcoded install pages, 30 vendor-link pages and base-specific prose, including the Multi Select introduction. Keep the shared `add` command for initialized projects. Explain the base choice at init. Never recommend the Base UI-only package for SDK.
- [ ] Add implementation access for Properties, Record View, Bot Face, Kanban and File Tree, whose React pages currently lack `ComponentSource`. Restore React sections for Density, Direction and Sonner. Keep Form documented under Field. Keep Text and Fabricator Root native-only. Time Wheel currently travels with Time Input on web. Do not advertise standalone web installation until it is declared. Keep Typography as a guide with the correct redirect.
- [ ] Replace the [builder's](../../apps/web/scripts/build-registry.mts) string search with actual import detection. Restore the Typography Inline Code demo. Assert that every supported shared demo has a corresponding SDK preview and code. Explain unsupported variants and disable their copy actions.
- [ ] Load source on demand using the [native source route](../../apps/web/app/api/native-source/[name]/route.ts) as a precedent. Cache by build, base, icon set, item and file. Keep selected view, focus, scroll and file when possible. Clear stale results on switch. Reserve space, disable copy during loading, announce failure, link the selected registry JSON and allow retry after a rejected import. Never put a Base UI file under an SDK heading.
- [ ] Update the [Markdown endpoint](../../apps/web/app/(app)/llm/[[...slug]]/route.ts), page-copy action, docs index and CLI-facing documentation. Include shared usage once, labelled implementation sections and the correct file links for both web bases, plus React Native when offered. Update [website conventions](../WEBSITE.md), [component rules](../../COMPONENTS.md), the repository skill and unreleased notes.
- [ ] Run browser tests for direct links, switching while Code or Manual is open, clipboard contents, network failure and retry, rapid switches, history, keyboard, screen reader labels, axe, light/dark and 390px/desktop. Capture before and after. Track initial HTML and DOM against the existing 25% budget and avoid layout shifts. Compile copied files in both clean consumers.

### Show how SDK primitives are composed

- [ ] Add a **Build a user picker** recipe to the UI SDK guide, linked from Combobox and Multi Select. Lead with the normal Fabricator usage. Put the lower-level custom implementation in its own named example. Only label it as installed component source if the component actually uses it.
- [ ] In `user-picker.ts`, demonstrate the second reference's `definePrimitive`, popup state, `createChange`, `createPopup`, `createListbox`, `createSelection` and trigger, content and option bindings. Import `popoverPreset` from `@ui-sdk/core/popover`. Include the state, selection order, event handling and accessible relationships omitted by the cropped screenshot. Check against the installed core types.
- [ ] In `user-picker.tsx`, show the React binding, a labelled trigger, search, selected person, disabled options and empty or failed results. Pass only approved IDs and labels. Test keyboard movement, Enter, Escape, pointer selection, focus return and one accepted change. Provide a runnable demo and copyable files. Keep this optional example out of the standard Combobox bundle.
- [ ] Follow with actual examples for Dialog positioning, Tabs slot differences, Toast lifecycle and Rating's reversible action. Prefer a small working case with a test over a gallery of unverified primitive snippets.

## 3. Behavior and parity

Every row below maps to the [ten dated exceptions](../../apps/web/registry/bases/ui-sdk/parity-exceptions.json). Give each a regression test, owner, review date and an explicit beta limitation or fix. Keep exceptions visible beside the affected API.

- [ ] **Windowing.** Test Combobox and Multi Select with 1,000+ grouped options. Evaluate `createVirtualizer` with keyboard travel to unmounted rows, filtering, scroll restoration, chips, screen-reader position and agent query. Document practical limits until it passes.
- [ ] **Combobox render types.** Compile list, collection and value callbacks against strings and typed objects. Fix inference or show explicit types in shared examples.
- [ ] **Chip identity.** Select two records with identical labels, remove one and verify stable values after refetch.
- [ ] **Focus callbacks.** Test element, ref, function and boolean results on open and close, including nested dialogs and a removed trigger.
- [ ] **Offset callbacks.** Check side and size changes while open. Resolve or document the current one-time offset evaluation.
- [ ] **Tooltip tracking.** Implement or explicitly restrict `trackCursorAxis`. Verify horizontal, vertical and keyboard behavior.
- [ ] **Direction.** Test document and nested `dir`, provider values, arrow keys and in-place popup placement together.
- [ ] **Portal props.** Test container and keep-mounted behavior for Dialog, Alert Dialog, Sheet, Drawer, Dropdown Menu, Context Menu and Toast. Document the in-place equivalent when portal behavior cannot be reproduced.
- [ ] **Collision padding.** Test viewport edges and custom padding. Show the SDK 8px versus Base UI 5px default where relevant.
- [ ] **Inherited variables.** Compare type, color, radius, density and custom tokens inside cards, headings and nested overlays. Check wrapper child selectors, layer order, z-order and scroll clipping.

## 4. Component checklist

For each item, install the declared dependencies alone, typecheck shared usage on both bases, compare actual exports and variants, render and hydrate, verify slots and accessibility, run the specific check below and copy the selected docs source into the fixture. Include controlled, uncontrolled, disabled, read-only and error cases where supported. Pure display items need no agent action.

**Source key** · `SDK /name` means a direct `@ui-sdk/react/name` import. **Variant** means the emitted source differs without a direct SDK import, including style or selector rewrites. **Shared** means the item's own files match after normalizing the registry prefix. Dependencies can still differ. The snapshot contains 33 direct integrations, 26 variants, 71 shared source items and one fileless entry. The source key describes today's code. Recompute it after changes.


### Basics (18)

- [ ] `density` · Shared · Add the React docs half. Check nested density, compact controls and inherited popup spacing.
- [ ] `theme-toggle` · Shared · 4 files · Switch system, light and dark across hydration. Preserve the chosen theme after reload.
- [ ] `button` · SDK `/button` · Compare both primitive imports, render-as-link behavior, disabled presses and destructive confirmation.
- [ ] `hold-button` · Shared · 2 files · Release early, leave the target or press Escape. Only a completed hold confirms, including by keyboard.
- [ ] `slide-to-confirm` · Shared · 2 files · Cancel midway and reject an async confirmation. Reset safely and prevent a second submission.
- [ ] `toggle` · SDK `/toggle` · Control pressed state, cancel a change and check the accessible pressed value.
- [ ] `badge` · Shared · Render as a link and as plain text. Preserve slot, ref and focus behavior.
- [ ] `avatar` · SDK `/avatar` · Break the image URL, then replace it. Check fallback timing, accessible name and group overlap.
- [ ] `kbd` · Shared · Verify shortcut text and reading order inside a menu without adding a tab stop.
- [ ] `separator` · SDK `/separator` · Verify decorative and semantic modes in both orientations.
- [ ] `spinner` · Shared · Check accessible loading text, reduced motion and a single announcement alongside a pending button.
- [ ] `skeleton` · Shared · Reserve final dimensions and keep placeholders out of reading and focus order.
- [ ] `alert` · Variant · Check title and description with and without icons or actions. Avoid duplicate announcements.
- [ ] `toast` · SDK `/toast` · Exercise add, update, promise, close and action. Check stack offsets, focus, live regions and one active manager.
- [ ] `sonner` · Shared · Add the React half. Explain when to use Toast and prevent duplicate regions in mixed examples.
- [ ] `empty` · Shared · Verify first use, filtered empty and retry actions with long translated labels.
- [ ] `aspect-ratio` · Shared · Remove any spurious primitive install instruction. Reserve image space before loading and after resizing.
- [ ] `scroll-area` · SDK `/scroll-area` · Verify keyboard scrolling, RTL, scroll thumb size and nested wheel or touch boundaries.

### Forms (26)

- [ ] `properties` · Variant · 10 files · Add source access. Edit a value, reject invalid input, cancel and retry without losing adjacent values.
- [ ] `input` · SDK `/input` · Check controlled and uncontrolled values, Field linkage, reset, numeric strings, password redaction and undo.
- [ ] `textarea` · Shared · Bind the SDK Textarea behind the existing props. Test IME, multiline submission, reset, labels and agent edits.
- [ ] `label` · Variant · Verify label activation and explicit IDs in two fields. Derive dependencies from the actual wrapper.
- [ ] `checkbox` · SDK `/checkbox` · Test mixed, checked and disabled states, form submission, reset and one change per press.
- [ ] `radio-group` · SDK `/radio` · Test null initial value, roving focus, disabled choices, RTL and submitted value.
- [ ] `switch` · SDK `/switch` · Verify label click, Space, controlled rejection, checked state and reversible agent edits.
- [ ] `slider` · SDK `/slider` · Separate continuous changes from one commit. Test keyboard, drag cancellation, bounds and multiple thumbs.
- [ ] `rating` · Shared · 2 files · Fix accepted state, cancellation and history. Preserve slider semantics, half stars, form value and read-only display.
- [ ] `field` · Variant · Connect generated IDs, hints and validation errors. Test repeated forms and focus on the first invalid field.
- [ ] `form` · Compatibility · Keep the compatibility item fileless. Route users to Field and verify the React Hook Form recipe on both bases.
- [ ] `input-group` · Shared · Check addon focus, icon button labels and popup isolation inside grouped controls.
- [ ] `input-otp` · Shared · Verify paste, deletion, focus, autofill, completion and absence of one-time codes in agent outputs.
- [ ] `select` · SDK `/select` · Check object values, placeholder, typeahead, controlled rejection, popup focus and disabled items.
- [ ] `combobox` · SDK `/combobox` · Name every trigger. Verify both anchor modes, grouped filtering, chip keys, typed render functions and long lists.
- [ ] `number-field` · SDK `/number-input` · Check localized decimals, empty values, min/max, step buttons and a single commit on blur.
- [ ] `password-strength` · Shared · 2 files · Keep validation feedback accessible and raw passwords out of derived messages, tools and logs.
- [ ] `file-upload` · Shared · 2 files · Test keyboard picker, drop, invalid type, oversize, duplicate selection, removal and retry.
- [ ] `color-picker` · Variant · 2 files · Test typed color, pointer and keyboard adjustments, invalid values and dismissal without an unintended commit.
- [ ] `button-group` · Variant · Test nested groups, orientation and popup corners. Group styles must skip in-place overlays.
- [ ] `toggle-group` · SDK `/toggle` · Check single and multiple modes, empty selection, disabled options and arrow navigation.
- [ ] `toolbar` · SDK `/toggle`, `/toolbar` · 2 files · Test roving focus, embedded inputs, disabled actions and menu return focus on the pinned version.
- [ ] `calendar` · Shared · Check week starts, disabled dates, range boundaries, keyboard navigation and a reproducible dependency version.
- [ ] `date-picker` · Shared · 2 files · Verify clear, invalid dates, timezone boundaries and focus return from Calendar.
- [ ] `multi-select` · SDK `/combobox` · 3 files · Verify chip identity, removal, disabled and duplicate labels, remote results and projected agent values.
- [ ] `time-input` · Variant · 4 files · Check partial typing, overnight ranges, wheel scrolling and cancellation. Show the bundled Time Wheel file.

### Overlays (11)

- [ ] `record-view` · SDK `/dialog` · 3 files · Add source access. Check side, overlay and full modes, URL restoration, missing records and retry.
- [ ] `dialog` · SDK `/dialog` · Verify nested focus trapping, initial and final focus callbacks, Escape, backdrop and scroll lock.
- [ ] `alert-dialog` · SDK `/alert-dialog` · Test Cancel as the safe path, destructive refusal and one confirmed action after async resolution.
- [ ] `sheet` · SDK `/dialog` · Check all supported sides, narrow widths, nested menus, dismissal and focus return.
- [ ] `drawer` · SDK `/drawer` · Verify swipe versus scroll, cancelled gestures, disabled pointer dismissal and keyboard close.
- [ ] `popover` · SDK `/popover` · Check element, ref and virtual anchors, callback offsets, viewport edges and repositioning on scroll.
- [ ] `hover-card` · SDK `/hover-card` · Verify pointer travel, focus entry, delayed dismissal and touch access to the underlying action.
- [ ] `tooltip` · SDK `/tooltip` · Resolve cursor-axis tracking. Test focus, Escape, delays, disabled triggers and viewport collision.
- [ ] `dropdown-menu` · SDK `/menu` · Check submenu travel, typeahead, radio and checkbox items, destructive refusal, sound and focus return.
- [ ] `context-menu` · SDK `/menu` · Check right-click, keyboard invocation and touch hold on an inactive row without changing selection.
- [ ] `command` · Variant · Verify search, groups, empty and disabled items, shortcuts, focus return and one execution per command.

### Structure (20)

- [ ] `direction` · Variant · Add the React half. Make provider direction agree with DOM direction, nested RTL and popup navigation.
- [ ] `sidebar` · Variant · Test mobile sheet versus desktop collapse, shortcut conflicts, persisted state and focus after navigation.
- [ ] `app-shell` · Variant · Check first paint, nested scroll, panels, title-bar drag exclusions and popups inside the shell.
- [ ] `app-nav` · Shared · Keep the active link stable across collapse, group moves and cancelled drag. Check the keyboard alternative.
- [ ] `tab-strip` · Shared · Preserve active document and focus on close or reorder. Check overflow, pinned tabs and the move menu.
- [ ] `workspace-switcher` · Variant · Change workspace while requests are pending. Remove previous data and reject stale tool calls.
- [ ] `user-menu` · SDK `/menu` · Verify avatar and row triggers, theme radio group, sign-out confirmation and focus return.
- [ ] `navigation-menu` · SDK `/navigation-menu` · Verify hover intent, keyboard entry and exit, links, RTL and content positioning.
- [ ] `tabs` · SDK `/tabs` · Check tab and panel IDs, selected indicator, orientation, RTL arrows, controlled value and panel retention.
- [ ] `breadcrumb` · Shared · Preserve current-page semantics and access to collapsed ancestors on narrow screens.
- [ ] `stepper` · Shared · 2 files · Expose the current step. Keep display-only mode inert and prevent navigation past validation.
- [ ] `bottom-nav` · Shared · Check phone safe area, long labels, current route and a single focusable target per item.
- [ ] `pagination` · Shared · Test first, last and empty pages, disabled controls and current-page naming after a data refresh.
- [ ] `preview-rail` · Shared · 2 files · Match section links and active tick on scroll. Provide focus access to pointer previews.
- [ ] `accordion` · SDK `/accordion` · Verify single and multiple expansion, disabled sections, headings, keyboard and reduced motion.
- [ ] `collapsible` · SDK `/collapsible` · Check controlled open state, trigger linkage and focus when content collapses.
- [ ] `resizable` · Shared · Test keyboard sizing, pointer cancellation, minimum sizes and persistence after a viewport resize.
- [ ] `card` · Variant · Check interactive children and nested popups without double activation or leaked child styles.
- [ ] `item` · Variant · Preserve link or button semantics, trailing actions and readable wrapping at compact density.
- [ ] `carousel` · Shared · Check previous and next limits, swipe versus page scroll, keyboard access and motion preferences.

### Content (9)

- [ ] `text-motion` · Shared · 2 files · Check static text for assistive technology and reduced motion. Avoid duplicate or clipped text.
- [ ] `blueprint` · Variant · 2 files · Test content arriving early, late and on failure. Preserve layout and skip drawing with motion off.
- [ ] `table` · Shared · Verify headers, captions, horizontal overflow, row actions and empty state at phone width.
- [ ] `progress` · SDK `/progress` · Check named determinate, zero, complete and indeterminate states with a single announcement.
- [ ] `segmented-meter` · Shared · 2 files · Verify zero totals, rounding and legend values without relying on color.
- [ ] `delta` · Shared · 2 files · Check positive, negative and unchanged values, sign meaning and accessible text.
- [ ] `folder` · Variant · 2 files · Check missing previews, hover and keyboard equivalence, long labels and motion off.
- [ ] `device` · Variant · 2 files · Verify resizing and clipping for desktop and phone frames without trapping interactive content.
- [ ] `markdown` · Variant · 6 files · Check streaming fragments, links, code copy, nested content and safe rendering of untrusted text.

### Charts (18)

- [ ] `area-chart` · Shared · 3 files · Verify gaps and negative values, tooltip placement and readable values without hover.
- [ ] `line-chart` · Shared · 3 files · Check sparse series, crosshair alignment and legend toggles after resizing.
- [ ] `bar-chart` · Shared · 3 files · Check zero baseline, negative values, long categories and narrow-screen labels.
- [ ] `particle-chart` · Shared · 2 files · Preserve the final values through live changes and reduced motion. Stop work on unmount.
- [ ] `composition-chart` · Shared · 4 files · Test a zero column and rounding to a whole. Match the breakdown to the selected date.
- [ ] `candlestick-chart` · Shared · 2 files · Verify high, low, open and close values around equal prices and missing intervals.
- [ ] `bump-chart` · Shared · 2 files · Check tied ranks, missing periods and long labels at both ends.
- [ ] `pie-chart` · Shared · 3 files · Test empty, one-slice and tiny-slice charts with accessible labels.
- [ ] `donut-chart` · Shared · 3 files · Match center totals and selected segment values after updates.
- [ ] `radial-chart` · Shared · 2 files · Check bounds, zero values and ring labels under density changes.
- [ ] `instrument-dial` · Shared · 2 files · Verify range boundaries, static needle position and accessible units.
- [ ] `radar-chart` · Shared · 2 files · Test uneven scales, missing series and axis label collisions at narrow widths.
- [ ] `treemap` · Shared · 2 files · Check zero-area and tiny cells, pointer hit targets and alternate value access.
- [ ] `funnel-chart` · Shared · 2 files · Verify zero starting volume, conversion labels and stage order.
- [ ] `sankey-chart` · Shared · 2 files · Match link totals, highlight and labels after layout changes.
- [ ] `signal-map` · Shared · 3 files · Provide readable origin and destination data and stop moving arcs with motion off.
- [ ] `heat-calendar` · Shared · 2 files · Check week boundaries, leap dates, absent days and keyboard-readable values.
- [ ] `status-bar` · Shared · 2 files · Verify uptime percentage, incident labels and unknown days with no color dependency.

### Chat (18)

- [ ] `bot-face` · Shared · 7 files · Add source access. Test rapid state transitions, reduced motion and teardown.
- [ ] `chat-input` · Variant · 4 files · Check IME, mention selection, attachments, busy state, failed send and duplicate-submit protection.
- [ ] `model-picker` · Shared · 2 files · Check grouped search, unavailable choices and effort slider focus inside the popup.
- [ ] `message` · Variant · Check streaming to completion or error, stable IDs and safe content rendering.
- [ ] `message-scroller` · Shared · Keep reading position while loading history. Follow new content only when appropriate.
- [ ] `bubble` · Variant · Check grouping, collapse, reactions and long messages with interactive descendants.
- [ ] `attachment` · Variant · Verify preview failure, removal, upload cancellation and retry of a single file.
- [ ] `marker` · Variant · Keep status and separator semantics distinct in a live conversation.
- [ ] `questionnaire` · Shared · Test required and skippable answers, back navigation and draft retention.
- [ ] `tool-call` · Shared · 2 files · Verify pending, partial result, failure and cancellation without exposing private payloads.
- [ ] `tool-approval` · Variant · 3 files · Require explicit human approval. Test denial, expiry and duplicate responses.
- [ ] `todo-list` · Shared · 2 files · Check pending, completed and failed tasks when the list is replaced during streaming.
- [ ] `file-diff` · Shared · 2 files · Check additions, deletions, empty files, long lines and horizontal scrolling.
- [ ] `test-results` · Shared · 2 files · Match summary counts, individual failures and expandable details after reruns.
- [ ] `message-actions` · Shared · 3 files · Test copy failure, retry, rating and paging while another reply streams.
- [ ] `citation` · Shared · 3 files · Check source numbering, keyboard opening, touch and focus return to the correct marker.
- [ ] `context-window` · Shared · 4 files · Check zero, near-limit and exhausted budgets with accessible units.
- [ ] `image-generation` · Shared · 3 files · Test queued, cancelled, failed and complete states. Ignore stale completions after retry.

### Advanced (11)

- [ ] `kanban` · Shared · 11 files · Add source access. Test cross-column moves, rejection, cancellation and rollback after another edit.
- [ ] `data-table` · Variant · 4 files · Check server paging, sorting, filters, empty results, virtual rows and selection by stable ID.
- [ ] `event-calendar` · Shared · 8 files · Test all-day and timed changes, DST, recurrence scope, conflicting moves and undo.
- [ ] `canvas` · Shared · 16 files · Check zoom, pan, selection, nested menus, keyboard commands and cancellation.
- [ ] `editor` · Shared · 12 files · Preserve selection, composition and undo through toolbar popups, focus changes and paste.
- [ ] `file-tree` · Shared · 2 files · Add source access. Test expand, collapse, arrow traversal, selection and removed focused nodes.
- [ ] `syntax-highlight` · Shared · 2 files · Test long code, unknown language, theme changes and literal copy without line numbers.
- [ ] `image-compare` · Shared · 2 files · Check handle limits, keyboard changes, touch scroll and failed image loading.
- [ ] `morph-island` · Shared · 2 files · Check interrupted transitions, focus continuity, motion off and copied helper paths.
- [ ] `video-player` · Shared · 3 files · Verify play refusal, captions, seeking, fullscreen and keyboard focus after exit.
- [ ] `audio-player` · Variant · 4 files · Check waveform seeking, playback speed, volume, load failure and teardown.

### Supporting items

Exercise these through their consumers and separately where installable. Record a failure against the smallest responsible item.

- [ ] **Setup and composition.** `foundations`, `utils`, `use-render`, `field-control`. Check layer order, token availability, merged refs, labels, event cancellation and prop forwarding. Verify CSS-only items without a TS entry.
- [ ] **Popups and choices.** `popup-dialect`, `combobox-dialect`, `toast-stack`, `tooltip-travel`, `submenu-aim`, `radio-glide`, `fluid-hover`, `pointer-focus`. Exercise actual rendered slots, not just string rewrites. Include touch, stylus and keyboard interaction.
- [ ] **Navigation and movement.** `sortable`, `scroll-region`, `scroll-reveal`, `keyboard`, `sounds`, `spring-model`, `number-roll`, `use-mobile`, `desktop-window`. Test cleanup, reduced motion, nested scrolling, non-drag alternatives and SDK `menu-content` sound resolution.
- [ ] **Shared models.** `accordion-shape`, `avatar-group-parting`, `app-shell-model`, `sidebar-model`, `canvas-layout`, `carousel-model`, `chart-kit`, `input-search-model`, `palette-model`, `record-properties-model`, `slider-model`, `spinner-model`, `tracked-store`. Verify browser consumers import the right files and remain independent of private site code.
- [ ] **Agent integration.** `agent-status`, `agent-surface`, `agent-bridge`, `agent-webmcp`. Keep status display independent from tool execution. Keep SDK dependencies out of the Base UI graph.

### Where to use more of the SDK

Treat these as targeted experiments after the corresponding tests exist. Replacing a working library is unnecessary for beta unless it blocks a promised behavior.

| Order | Candidate on the installed pin | Decision test |
| --- | --- | --- |
| 1 | Textarea via `@ui-sdk/react/textarea` | Fix missing registration while preserving DOM props, submit semantics, Field wiring and reset. |
| 2 | Rating via the existing `agent-surface` adapter | The SDK Rating uses a radio group. Fabricator uses a slider. Keep the slider and wire validated `rate` and `setValue` to a single change path unless equivalence is proven. |
| 3 | Combobox and Multi Select via `createVirtualizer` | Keep only if long-list performance improves without losing keyboard, screen reader or offscreen query coverage. |
| 4 | Tabs and App Nav via `createReorder` | Compare complete saved views against the current sortable adapter. Include drag handles, touch, accessible alternatives, announcements and the cost of the real binding. |
| 5 | Command, File Tree, Input OTP, File Upload, Color Picker, Date Picker and Time Input | Compare the existing implementation with SDK `command`, `tree`, `otp-input`, `file-input`, `color-picker`, `date-picker` and `time-input` respectively. Require parity in behavior, bundle impact, styling and the public API before migrating. |
| 6 | Inline rename and Kanban via `createInlineEdit` and `createTransfer` | Preserve IME, validation, stable IDs, permissions and rollback. Reuse app commands across manual and agent actions. |

## 5. Block checklist

Each block must install alone, typecheck, hydrate and complete a representative task on both bases. **Missing Toast** marks a reproduced dependency failure. The other ten resolved local imports and still need browser checks.

- [ ] `app-shell-01` · Switch organizations, open a record and close the detail panel by keyboard.
- [ ] `app-shell-02` · Switch tabs, open resources and return focus from the peeking sidebar.
- [ ] `app-shell-03` · Collapse the sidebar and use both menus from icon-only triggers.
- [ ] `app-shell-04` · Verify tabs and popups remain interactive in desktop drag regions before claiming desktop support.
- [ ] `app-shell-05` · Check phone navigation, the primary action and return from a message.
- [ ] `sign-in-01` · Test invalid credentials, password visibility, pending and retry without disclosing secrets.
- [ ] `sign-up-01` · Check validation, one submit and the email confirmation state.
- [ ] `forgot-password-01` · Paste a code, reject expiry and retry without duplicate submission.
- [ ] `finance-01` · **Missing Toast.** Check payment review, cancellation and status feedback using synthetic data.
- [ ] `assistant-01` · **Missing Toast.** Rename a conversation, refuse deletion and recover from a failed response.
- [ ] `messenger-01` · **Missing Toast.** Reply, retry a failed attachment and preserve scroll on return.
- [ ] `mail-01` · **Missing Toast.** Open a thread by keyboard, edit a draft and cancel compose.
- [ ] `board-01` · **Missing Toast.** Filter, open a ticket and reject an invalid column move.
- [ ] `automation-01` · Repair a validation error, inspect the selected step and stop a test run.
- [ ] `calendar-app-01` · Open an event, handle a conflict and verify the phone day view.
- [ ] `settings-01` · **Missing Toast.** Exercise save failure, rollback, retry and the separate agent draft below.
- [ ] `members-01` · **Missing Toast.** Validate pasted invites and deny an unauthorized role change.
- [ ] `billing-01` · **Missing Toast.** Review a plan change and cancel before any charge. Use a test adapter.
- [ ] `onboarding-01` · **Missing Toast.** Navigate backward, retain selections and recover from a failed final step.

Keep the 27 inherited blocks on Base UI only. Ensure the SDK CLI explains their availability before writing. Fix `sidebar-02` missing Collapsible and `signup-01` and `signup-05` missing Field on Base UI. Keep inherited example items and `combobox-window` out of the SDK install list.

## 6. Optional runtime agents

The [earlier browser probes](ui-sdk-base.md#what-the-audit-reproduced) found two independent failures. A selected object carried extra fields into tool outputs. A removed input's value remained readable in the same document even after creating a new bridge. Action approval alone cannot protect reads.

- [ ] Use a dedicated settings draft with Input, Textarea, Switch, Multi Select and Rating. Keep the existing autosave block separate. Expose a review of the actual accepted values, then an explicit Save.
- [ ] Project choices down to permitted IDs and labels. Test synthetic private markers in snapshots, queries, success, refusal, history, change events and logs. Verify password, one-time code, secret and hidden regions. Keep raw records outside agent-facing controls.
- [ ] Switch from workspace A to B in one document and after logout. Try repeated labels, remembered off-page entries and a late response from A. Reject stale actions before resolving refs. Allow only current authorized results. Leave raw WebMCP off mixed-scope pages unless document isolation is verified.
- [ ] Share a restrictive policy across direct and registered calls. Require explicit human approval for consequential operations, with denial, timeout, cancellation and navigation tests. Check missing WebMCP, registration, cleanup and remount in a supported browser.
- [ ] Record and restore Rating via `createChange` and the registered setter. Check the visible value with `expect` or readback before dependent writes. A successful step or empty undo failure list alone cannot prove acceptance. Verify rejected controlled changes, disabled state, partial batches and intervening human edits.
- [ ] Validate data and authorize the user and workspace at the server. Test a delayed response, repeated tool call, rejected save, lost acknowledgment, retry, revision conflict and reload. Assert one saved mutation, zero writes on cancellation and no loss of human edits. Treat persisted undo as a new authorized command.
- [ ] Run a scripted assistant against the installed feature before connecting a provider. Require correct end state with and without the bridge. Add Data Table, Kanban, Event Calendar, Stepper, Command and Chat Input actions only after their manual commands and refusal tests pass. Paid benchmarks require separate approval.

## 7. Release decision

### Required for the web beta

- [ ] Run `bun run registry:build`, the generated-output check, `bun run check`, `bun run test` and `bun run --cwd apps/web native:parity --strict`. Keep the [CI workflow](../../.github/workflows/ci.yml) and [consumer harness](../../packages/tests/README.md) aligned. Run `bun run demo check` if demos change.
- [ ] Build the CLI, run the focused clean installs on every change and run the complete end-to-end matrix before release. Verify registry dry runs and copied source against both bases. Run `bun run --cwd apps/web blocks:check` and the docs route, page-set and redirect tests.
- [ ] Run the installed SDK's `checkPattern` for each applicable supported pattern with inert actions. Cover Chrome, Firefox and Safari, keyboard-only operation, touch, RTL, reduced motion, screen reader labels, axe, narrow and wide layouts, light and dark. Keep browser evidence for the changed pages.
- [ ] Build the [fixed 20-item page](ui-sdk-base.md#measured-cost-of-choosing-the-sdk) in production on both bases. Record JS and CSS gzip, deferred bridge size, hydration, layout shift, large-list latency and mounted rows. Confirm the Base UI app ships zero SDK modules and the SDK app loads no bridge until requested. Import-only numbers do not settle this.
- [ ] Update the changelog and component badges for actual user-facing fixes. Publish known differences and migration instructions. After an authorized release, confirm the public SDK Button URL returns the correct JSON, check its dependency closure and run the published guide's exact commands from an empty project. The previous audit found a public 404. Repeat the check before recommending installation.
- [ ] Record release commit, exact versions, browser matrix, install logs, open exceptions and rollback owner. If public installation, copied code or core interaction fails, hold the recommendation and restore the last tested CLI, registry and package pins together. Preserve local edits.

### First production pilot and later targets

- [ ] **Sortable saved views.** Start reading Mine. Move Snoozed ahead of Mine while Overview stays fixed. Drag, a visible move menu and keyboard must emit one stable-ID command. Keep the current conversation and focus. Reopen on another device and undo the acknowledged move. Reject stale revisions, deleted targets and cancelled gestures without an unintended write. Use the [full pilot cases](ui-sdk-base.md#4-ship-sortable-saved-views-as-the-first-production-pilot).
- [ ] **Composable primitives.** The separate `feat/primitives` experiment is not an installed API. Test automatic child registration through fragments and custom rows before promoting it. Preserve existing Tabs, context menu and motion APIs. Verify the form-builder and App Nav uses before generalizing.
- [ ] **Additional platforms.** Qualify Electron, WKWebView, WebView2 and Android WebView at the supported minimums for in-place popups, focus, clipping and drag regions. Offer Base UI where the top layer is unavailable. Test Expo swipe versus reorder, gesture cancellation, accessibility moves and motion preferences on iOS and Android. Keep platform claims independent from the web beta.
