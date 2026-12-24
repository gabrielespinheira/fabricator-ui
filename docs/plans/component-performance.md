# Component performance

> Superseded by [`performance-2.md`](performance-2.md), which carries its open items over.

Make every Fabricator UI component cheap enough that the library is never the slow part of an app, on the web (Base UI first, then Radix and React Aria) and on React Native. Nothing here changes a pixel, a timing curve, a prop or a `data-slot`: it changes how much work a component does to mount, to re-render, to follow a pointer and to hold ten thousand rows.

This plan comes from a source audit of the whole registry on 2026-12-10 (v0.11.0). It extends the two earlier passes: the Data Table work in [`data-table.md`](data-table.md) and `perf(registry): reduce repeated work across web and native components` (5ef36d1c).

## What the audit covered

| Tree                                   | Files | Lines  | How it was read                                                             |
| -------------------------------------- | ----- | ------ | --------------------------------------------------------------------------- |
| `registry/bases/base/ui`               | 63    | 9,200  | Every file                                                                  |
| `registry/fabricator/base/ui`          | 55    | 23,100 | Every file; the eight largest by hooks, contexts, observers and hot regions |
| `registry/fabricator/shared/ui`        | 90    | 46,100 | Every file by pattern, hot regions in full                                  |
| `registry/fabricator/shared/hooks,lib` | 150   | 40,000 | Runtime files; models by their callers                                      |
| `registry/styles/fabricator/*.css`     | 134   | 628 KB | Selector and transition scans                                               |
| `registry/native/ui`, `native/lib`     | 205   | 92,200 | Foundations in full; components by pattern, hot regions in full             |
| `packages/icons`, `icons-react-native` |       |        | The icon factories and context                                              |
| Uniwind 1.14.1 runtime                 |       |        | `useCSSVariable`, `useResolveClassNames`, `useStyle`, the store's cache     |

Two limits on this pass. The primitives (the first two rows) got a full line-by-line read. The composites in `shared/ui` and the native components got pattern scans across every file plus full reads of the foundations and of each hot region the scans found; a second line-by-line pass over them was cut short. P0.8 finishes it before their workstreams start, so expect their lists to grow.

Nothing was benchmarked in this pass: five other sessions were loading the machine, and the Data Table work showed numbers taken under load mislead. Every finding below is a fact about the source with its file and line. Severity is a judgment until Phase 0 measures it, and Phase 0 comes first for that reason.

Scan totals for the Base UI tree (non-test files): 202 client files, 57 contexts, 11 files with `React.memo`, 3 with a virtualizer, 0 lazy imports, 12 subtree `MutationObserver`s, 31 files with their own `requestAnimationFrame` loop, 60 ancestor-position `:has()` rules in 14 style maps. For native: 145 contexts, 8 files with `memo`, 3 with a virtualized list against 28 with a `ScrollView`, 248 `onLayout` handlers in 70 files, 329 Uniwind hook calls in 81 files.

## The ten findings that matter most

1. **A default `<Spinner />` mounts about 482 SVG elements.** Without `variant` it renders all 22 patterns and hides 21 with a CSS variable (`shared/ui/spinner.tsx:70`). Every loading button, row and card pays it.
2. **Five composite contexts re-render every row on every keystroke or pointer move.** Chat Input (`chat-input.tsx:560`, value, caret and focus in one context), Sidebar (`sidebar.tsx:379`, `setWidth` per pointer move at 1051), Tab Strip (`tab-strip.tsx:228`, unmemoized), App Nav (`app-nav.tsx:364`, unmemoized with inline closures) and App Shell (`app-shell.tsx:640`, the shell width beside static fields).
3. **Fluid Hover does O(rows) layout reads per pointer frame.** `getItems()` runs `querySelectorAll`, then `closest`, `matches` and `offsetParent` per row; `pickNearest` then measures every row (`fluid-hover.tsx:199`, `:85`). It ships in menus, selects, tabs, the sidebar, tables and the file tree.
4. **Markdown re-parses the whole document on every render** (`markdown.tsx:533`), so a streamed reply costs O(n²) over its length, and an open code fence is re-tokenized per token. Syntax Highlight imports 29 Prism grammars up front and draws every line.
5. **Three observers watch the whole page.** Sound Effects observes `document.body` (`sound-effects.tsx:597`), the App Shell its whole subtree (`app-shell.tsx:383`), and both run `querySelector` on every inserted node: each virtual row scrolled in, each streamed word. **Measured on 2026-12-10 and withdrawn for two of the three:** Sound Effects costs about 1.2 µs per DOM change with sounds on and nothing with them off, the App Shell about 0.3 µs, and a bulk insert of 20,000 elements costs neither anything measurable. See W5.5 and W5.6.
6. **No long-list path outside Data Table, Kanban and the agenda.** Select, Combobox, Multi-Select, Command, the sidebar's closed branches, File Tree, File Diff, Syntax Highlight and Test Results render every item. Base UI's Combobox already supports `virtualized`.
7. **One popup root per row.** Tooltip, Context Menu, Dropdown Menu, Popover and Preview Card roots are mounted per sidebar row, app nav row, avatar, citation and swatch. Base UI 1.9 ships detached triggers (`createHandle`) that make it one root per list.
8. **Charts animate through React state.** The reveal and every data tween call `setState` per frame (`chart-kit.tsx:200`), so a chart re-renders about 40 times to draw in.
9. **A native control is expensive at rest.** A `Button` reads about a dozen theme variables through separate Uniwind subscriptions, resolves class names three times, nests two `IconProvider`s and mounts two animated nodes before anyone touches it; a `Checkbox` mounts an SVG with two animated paths and about eight Reanimated mappers, checked or not. The native `IconProvider` rebuilds its context value on every render, so every icon under any re-rendering control re-renders.
10. **The native Table measures every cell.** Each cell's `onLayout` reports a width into state that every cell reads through context (`native/ui/table.tsx:56`), inside a `ScrollView` that mounts every row.

## Rules for this work

- **No visual change.** Same pixels at rest, same motion. The gate is the existing capture pipeline: `registry:capture` and `pages:capture` before and after must match, in light and dark, and the browser checks for motion (`*.browser.mjs`) must pass untouched.
- **The contract holds.** Every change lands in `base`, `radix` and `aria` together (contract 5) and in the native tree or a dated exception (contract 9). Upstream styles stay byte-identical (`bun run test:parity`), so changes to upstream-derived files go in overrides.
- **APIs only grow.** A faster path that needs information the component doesn't have (a list's items as data, a row height) is an additive prop that follows Base UI's naming.
- **Measure, then change, then measure.** No item merges without its before and after from the Phase 0 harness, taken in one session against a HEAD baseline on a production build. Every finding in this plan that came from a pattern scan is a hypothesis until a fixture shows the cost: two of the first six (W5.5, W5.6) measured as free and were dropped, and one (W5.10) changes build time only.
- **Logic stays in models.** Windowing maths, geometry caches, incremental parsing and schedulers are pure functions in `shared/lib/*-model.ts`, tested first, shared by web and native.
- **No new runtime dependency without the written reason** COMPONENTS.md asks for. This plan needs none on the web. Native adds `expo-image` (see N9) and nothing else.

## Budgets

Targets, to be confirmed or corrected by the Phase 0 baseline. Web figures are for a production build in Chrome at 4x CPU throttle; native figures for a release build on a mid-range 2022 Android phone and an iPhone 12.

| Budget                                                              | Target                                                         |
| ------------------------------------------------------------------- | -------------------------------------------------------------- |
| React commits while a pointer moves, a drag runs or a tween plays   | 0 outside the element that visibly changes                     |
| Elements restyled by inserting or removing one row, card or token   | The row's own subtree; never the document                      |
| Layout reads per pointer frame in any list                          | O(1) at rest, one measure pass after a resize or mutation      |
| Hover, press, open, type: interaction to next paint                 | Under 100 ms with 5,000 options, 2,000 rows or 1,000 messages  |
| Scroll, drag, resize                                                | No frame over 16.7 ms of script and style in the fixtures      |
| DOM nodes per leaf control                                          | A committed number per component (see P0.4)                    |
| Streaming a 20,000 character reply                                  | Work per token independent of the reply's length               |
| JS a page needs for one component                                   | A committed size per item; popup-only code loads when it opens |
| Native: JS-thread work per frame during a gesture or animation      | 0 (UI-thread worklets only); one commit when it ends           |
| Native: animated nodes and theme subscriptions of a control at rest | 0 animated nodes; one token read per density scope             |
| Native: a 1,000-row list screen                                     | Mounts one window of rows; scrolls at the display's rate       |

## Phase 0: measure before touching

Nothing else starts until this exists, because it decides the order of everything after it.

- **P0.1 Web bench.** Grow `__tests__/component-performance.browser.mjs` into a runner with one fixture per component under `__tests__/perf/<name>.fixture.tsx`. It already bundles real registry source with `Bun.build` and can load a file from `git show HEAD:` as the baseline; keep both. Scenarios per fixture, as applicable: mount 1,000; re-render the parent 100 times; sweep the pointer across; open and close; type into a filter over 5,000 items; scroll; stream 20,000 characters; drag. Metrics from a `devtools.timeline` trace: script time, `UpdateLayoutTree` count and elements, layout count, paint, long tasks, React commit count (a profiler wrapper), DOM node count, heap after GC. Output is JSON per run plus a table against the baseline.
- **P0.2 The site's stylesheet as a second run.** The `:has()` finding only shows with the docs site's CSS, so each scenario runs twice: slim CSS (the component's own cost) and the full Fabricator stylesheet (what an app that installed everything pays).
- **P0.3 Native bench.** A `bench` screen in `demos/react-native` behind a dev flag: mount N of a control, a 1,000-row list per list component, a drag, a tween. Measures: time to first frame after navigation (`performance.now()` marks), commits (React Profiler), UI and JS frame times (Reanimated's performance monitor in release-like builds; `adb shell dumpsys gfxinfo` on Android, Instruments on iOS), and counts of animated nodes and Uniwind subscriptions read from a test-only counter. Run on real devices; the simulator only ranks.
- **P0.4 Static guards**, as Vitest files beside `density-usage.test.ts`, each with an allow list that starts as today's offenders and only shrinks:
  - `has-usage.test.ts`: no `group-has-*`, `peer-has-*`, `in-[…:has(…)]` or `:root:has` in a style map or in source.
  - `universal-selector-usage.test.ts`: no `**:` or `*:` variant where a slot selector would do.
  - `provider-value.test.ts` (ts-morph, already a dependency): a context `value` is a memoized identifier or a primitive, never a literal or a variable assigned from a literal in render.
  - `frame-loop-usage.test.ts`: no `requestAnimationFrame` outside the scheduler (W6) once it exists.
  - `observer-usage.test.ts`: a `MutationObserver` with `subtree: true` needs an entry with its reason.
  - `dom-weight.test.tsx`: renders each component's default example and compares the node count with a committed baseline, failing on growth. This would have caught the Spinner.
  - Native: `animated-at-rest.test.tsx` renders each control with Reanimated mocked and asserts zero `useAnimatedStyle` calls before a press (after N2).
- **P0.5 React Compiler check.** A CI job runs `babel-plugin-react-compiler` over the Base UI and native sources and fails when the count of components it skips grows. Apps that turn the compiler on then get its memoization through our source, and the job is the list of files to fix.
- **P0.6 Size baseline.** Extend the idea in `packages/html/size-baseline.json` to the React package: min+gzip per export, committed, failing on growth past a margin.
- **P0.7 CI.** Guards and size run on every pull request. The browser bench runs on demand and before a release, compared with the previous tag: shared CI machines are too noisy to gate on milliseconds, so the gates are counts (commits, restyled elements, layouts, nodes), which are deterministic.

- **P0.8 Finish the read.** A line-by-line pass over the 90 `shared/ui` files and the 144 native components, one group at a time, each finding added to the table in [Component by component](#component-by-component) with its file and line. The scans already rank the files (hook, observer and `onLayout` density), so the pass goes in that order.

Done when: `bun run perf` prints a table for every fixture against HEAD, the guards pass with their starting allow lists, and the baseline JSON is committed under `apps/web/registry/fabricator/__tests__/perf/baseline/`.

## Web workstreams

Order within the plan is in [Order of work](#order-of-work). Paths are under `apps/web/registry/`.

### W1. Style cost

What the browser does after React is done. The Data Table work found this was most of a scroll frame on the site.

1. **Remove ancestor-position `:has()`.** 60 uses in 14 style maps (`app-shell` 6 rules with 28 variants, `card` 4, `message` 3, `tab-strip`, `input-group`, `switch`, `sidebar`, `radio-group`, `questionnaire`, `item`, `checkbox`, `avatar`, `alert`, `alert-dialog`) and 8 inline in source (`card`, `field`, `command`, `combobox`, `app-shell`). Each makes an insert anywhere restyle the document. Replace each with a `data-*` attribute the parent sets: from a prop it already has (`data-variant` on the sidebar wrapper), from context (a child registers and the parent sets `data-has-description`), or from `Children` at render for static structure (`Alert` with an icon). Upstream-derived placeholders keep their names; only the Fabricator rule changes, so parity is untouched. Inline upstream classes are overridden in the Fabricator override file.
2. **Keep subject-position `has-*` only where the subject is one element** (a field, a card header). Rows, cells and items never carry one: `table.tsx:85` `has-aria-expanded:` on every row becomes `data-expanded` set by the row's trigger.
3. **Replace universal descendant variants.** About 150 `**:` and `*:` uses (`bubble` 20, `alert` 14, `avatar` 11, `properties` 10, `tooltip`, `folder`, `command`, `combobox` 8 each). A rule that ends in a universal or bare attribute selector is matched against every element inserted under it. Move the classes onto the part they style, which already has a `data-slot`.
4. **No transitions on inherited properties above a leaf.** `color` on a container restyles every descendant on every frame of the transition (the Data Table measured 1,846 elements a frame). Audit the 157 `transition-colors` and `color` transitions; a container that changes text colour changes it at once, and its icon and label leaves carry the transition. The bench's restyled-element count per frame finds the offenders.
5. **Live values never sit in an inherited custom property on an ancestor.** Known cases: `--chat-input-voice-level` written per frame, `--event-calendar-column` on the engine root, sidebar and panel widths while dragging, the App Shell's size variables. Register each with `@property … inherits: false` and read it only on the element that uses it, or write the value on the leaf. Tokens (`--density-*`, `--motion-*`) stay inherited: they change on a theme switch, not per frame.
6. **Compositor-only loops.** Infinite animations that paint every frame: the blueprint loader's conic mask (`loader.ts`, two registered angles), Spinner's SVG children, `stroke-dashoffset` draws, shimmer gradients. For each, keep the picture and move the motion to `transform` or `opacity` on its own layer where the picture allows; where it doesn't (the trace), pause it off screen with one shared `IntersectionObserver` and cap how many run at once.
7. **Cap repeated blur.** Check components that repeat a `backdrop-filter` per item, including image generation tiles and translucent menus. Event Calendar now uses an opaque `color-mix` tint at every event count because even its sparse preview could partially paint.
8. **Containment for repeated parts.** `content-visibility: auto` with `contain-intrinsic-size` on parts that repeat down a scroll and have a predictable size, as Message Scroller's items already do: kanban cards below the virtual threshold, sidebar groups, command and select groups, file tree rows, test result rows, diff hunks, todo items, timeline rows. `contain: layout style` on popups, cards, chart plots and the fluid hover overlay so their changes stop at their box. Each needs a check that focus rings, shadows and sticky children still show (the surface shadow is the edge, so `paint` containment needs the ring inside the box or `overflow-clip-margin`).

Done when: the full-stylesheet run restyles only the inserted subtree for a virtual row, a chat token and a toast; `has-usage` and `universal-selector-usage` have empty allow lists; captures match.

### W2. Fluid Hover 2

One file (`shared/lib/fluid-hover.tsx`) behind about thirty components, so it pays back first.

1. **Hit-test under the pointer. Done 2026-12-10.** `document.elementsFromPoint` gives the items under the pointer (a table row is never hit itself, its cells are, so each hit resolves through `closest(items)`); the one that contains the point on the cross axis is the answer. The nearest-item search over every item runs only in a gap. Sweeping 40 frames over 2,000 rows at 4x throttle: 686 → 158 ms in a list, 1,131 → 78 ms in a table; the lit sequence is identical to HEAD on three bases.
2. **The item list is cached. Done 2026-12-10**, in place of the geometry cache: the list of owned items is built once and dropped on a mutation, on attach and on pointer enter. Rects are still read for the candidates only, so there is no cache to go stale on scroll.
3. **Ownership without `closest` per item. Done** with item 2: the filter runs when the list is built, not on every query.
4. **Attach lazily: dropped after measuring.** Mounting 300 strips of three items costs 37 ms and two commits; the observers and listeners are not in the profile's first twenty functions.
5. **Narrow the mutation observer.** Attribute filter built from the selectors actually passed; `childList` only when a cache exists; callbacks coalesced to one per frame.
6. **Hover state leaves the container. Done 2026-12-10.** `hover` and `selection` are stores (`createOverlayStore`) that only the two overlay components subscribe to, so a target change renders the overlay and nothing else. The values hosts pass to `FluidHoverHighlight` and `FluidHoverSelection` keep their names and stay opaque. Before, every target change rendered the container component, and on Radix every item with it (Radix's group context is a new array each render).
7. **Read motion once: dropped after measuring.** `readEdgeSprings` is not in the same profile either.
8. **Cheaper overlay frames: dropped after measuring.** A glide across 12 rows among 2,000 siblings is 44 layouts and 82 ms at 4x throttle, about 0.5 ms a frame unthrottled. `contain: strict` and `contain: layout style` on the overlay and `contain: layout` on the list changed nothing; the `clip-path` rewrite risks the radius for half a millisecond.
9. **The Table's fast path. Done** with item 1: the shared hit test covers tables.
10. **Submenu aim** (`use-submenu-aim.ts:159`): ten window listeners per open menu level, each running a `querySelector` over the rows. Attach them only while a submenu is open, track the open trigger from the primitive's attribute change, drop the `mouse*` duplicates of the `pointer*` handlers.

Done when: a pointer sweep over a 2,000-row table and a 500-item menu shows zero forced layouts and zero React commits per frame after the first; idle containers hold no observers; `fluid-hover.test.tsx` and the motion browser checks pass.

### W3. Render isolation

A context is a broadcast. Five of ours broadcast per keystroke or per pixel.

1. **The store pattern, once. Done 2026-12-10** as `shared/lib/tracked-store.ts` (registry item `tracked-store`): `createTrackedStore`, `useTracked(store)` and `useTrackedSelector(store, select)` on `useSyncExternalStore`. `useTracked` returns the value in its own shape and records the fields a component reads; the component renders again when one of those changes. So a hook that returned a context value returns the same thing, and every consumer, ours and an app's, narrows itself with no API change. The provider sets the store in a layout effect, so readers follow in a second synchronous pass before paint.
2. **Chat Input. Done 2026-12-10, without the store.** The docs composer holds the draft in the app (as `useChat` does), so the app re-renders every part with each keystroke whatever the context carries: a store would save nothing there. What a keystroke did cost was three commits and two forced layouts. Now one commit (the caret reported from four places is set once; a caret, which can never select a chip, shares one selection object) and one forced layout (the field's room and line height are read before the height is written back, and each side of the stacking flip reads only its own measure). 40 characters: 122 → 45 commits. Wrapping a long draft and deleting it: 1,644 → 581. Field heights and stacking identical to HEAD at 16 points on three bases.
3. **Sidebar. Done 2026-12-10.** Rows read a collapse-only context, and `useSidebar()` reads a tracked store. Dragging the rail 30 frames beside 200 rows: 6,000 → 0 row renders, 172 → 2 ms rendering. The width stays state and `--sidebar-width` stays on the wrapper: it is the upstream contract app CSS reads, and the App Shell's own rules read it outside the sidebar, so the style cost of an inherited variable (2.7 ms a frame over 5,500 elements) stays. The trailing state's second render on mount stays too: it renders the row's `li` and nothing under it.
4. **Tab Strip. Done 2026-12-10**, the two items that count: the `actions` default is a module constant, and the storage write happens after the commit. A memoized value and per-tab selectors were not built: the strip's tabs are the app's children, so the app renders them on every change it makes, and the strip's own state (`renaming`, `menuTab`, `isDragging`) changes on a right-click, a double-click and a drag.
5. **App Nav. Done 2026-12-10.** Rows are memoized behind a light wrapper that reads the nav's state and hands down plain values (`isCurrent`, `holdsActive`, the saved open choice); handlers come from a context that never changes; a row's two menus are built inside their popups. `applied` is memoized on `order` and `hidden`, so opening a branch keeps every item's identity. With 200 rows: rail drag 2,742 → 130 ms script (4,800 → 0 row renders), ten page changes 879 → 68 ms (1,600 → 20), a branch toggle 1,600 → 10, mount 351 → 266 ms. The fast path needs a stable `groups` and `renderLink` from the app; an inline `renderLink` renders every row on a page change, as before, because a row can't know what the new function closes over.
6. **App Shell. Done 2026-12-10.** `useAppShell()` reads a tracked store, and the measured widths go to the store without passing through the shell's state. Panels select their placement, and the resize handle its limit, with `useTrackedSelector`. Resizing 60 pixels inside a breakpoint: 60 → 3 ms rendering, 137 → 33 ms script. A page that reads `useAppShell().size` (eight of our blocks) no longer renders on every pixel. Sizes, placements and handle limits identical to HEAD from 1260 to 360 px and back on three bases.
7. **The smaller ones:** Carousel (`:211`, slides read orientation only), Toggle Group (`:84`), Toolbar (`:76`), Event Calendar (`:319`, `calendar` and `grabbed` together), upstream Chart (`:62`).
8. **Registration without a second render.** Field (`field-control.tsx:75`), Avatar Group names, Accordion shape, Number Field roll, Scroll Region, App Shell panels: ids come from one `useId` in the parent and a naming rule, counts live in refs, and anything CSS can read becomes a `data-*` attribute written in the ref callback.
9. **Controllers keep their identity.** `useKanban` (`use-kanban.ts:709`), `useEventCalendar` (`:824`) and `useCanvas` return a new object on every render, so nothing can memoize on `board` or `calendar`, and a Kanban card recomputes its shown properties from `board.properties` on every board render (`kanban-card.tsx:57`). Each hook returns a stable controller (actions in refs, data behind selectors), and per-card derived data is computed once per item and view.
10. **Editor's change path.** With `onValueChange` set, every edit serializes the whole document to Markdown on a zero-delay timer (`editor.tsx:186`), O(document) per keystroke. Serialize on idle (the existing `use-delayed-save` timing) and immediately on blur and on `getMarkdown()`; cache serialized blocks by block identity so an edit re-serializes one block.
11. **`React.memo` on repeated parts** whose parent re-renders for reasons they don't share: kanban cards and columns, canvas nodes (xyflow memoizes its own; ours wrap them), event chips, command and select rows, file tree rows, diff and code lines, chips, sidebar rows, table rows in the primitive. Props to them are stable by construction (ids and store selectors, not objects built in render). Where P0.5 shows the compiler already does it, the manual memo is not added.
12. **Second renders on mount.** `use-mobile` in the base tree moves to `useSyncExternalStore` like the shared one; `useState(element)` patterns (`use-accordion-shape`, `use-number-roll`, Fluid Hover's `container`) become ref callbacks with cleanup.

Done when: typing in Chat Input commits two components; dragging the sidebar rail commits none until release; resizing the window between breakpoints commits none; `provider-value.test.ts` has an empty allow list.

### W4. Long lists

1. **`shared/lib/list-window-model.ts`**, pure and tested: fixed and measured row heights, the visible range for a scroll offset, overscan, a sticky set (the focused row, the active row, an open row), `aria-setsize` and `aria-posinset`, and type-ahead over data. Web and native both use it.
2. **Combobox and Multi-Select**: above 100 items given as data (`items`), render through Base UI's `virtualized` mode with `@tanstack/react-virtual`, already in the registry for Data Table and Kanban (about 11.5 KB min+gzip, loaded only by the items that use it, and lazily here: below the threshold it is never imported). Filtering runs on a deferred value (`useDeferredValue`), on a lowercased index built once per `items` identity. Options keep their indicator, but the check icon mounts only on the selected ones.
3. **Command**: cmdk scores and reorders every item on each keystroke. Above the threshold, `shouldFilter={false}` with our own filter over the same index and the windowed list. Radix and Aria get the same model; Aria's `ListBox` has its own virtualizer.
4. **Select**: the primitive can't window. Items get `content-visibility: auto`, and `DESIGN.md` sends lists past 100 options to Combobox.
5. **Sidebar and App Nav**: closed branches unmount after their close transition (today they stay mounted and `inert`, `sidebar.tsx:1345`), with `content-visibility: hidden` during it. One context menu and one actions menu per nav (W5.2). `@dnd-kit` loads only when reordering is on.
6. **File Tree, Test Results, Todo List, File Diff, Syntax Highlight**: windowed above a threshold with the same model; below it, `content-visibility`. Code and diffs window by line with a fixed line height, keep the full text in one hidden-from-layout node for copy and for find-in-page (see [Scenarios](#scenarios-beyond-the-main-path)).
7. **Calendar**: the year dropdown renders its options once, not twice (`calendar.tsx:315`); day labels come from one cached `Intl.DateTimeFormat` (`:253`).
8. **The Table primitive** stays a plain table. With W2 it holds a couple of thousand rows; its docs point past that to Data Table.
9. **Message Scroller** already uses `content-visibility`. Add an optional windowed mode for threads past 500 messages that keeps the scroll anchor, driven by the same model.

Done when: each list fixture at 5,000 items mounts a window, filters within the budget and keeps keyboard navigation, type-ahead, selection and screen reader counts.

### W5. Per-instance cost

1. **Spinner**: render the one pattern the look selects. The look already publishes its pattern as `--spinner-variant` (`spinner-model.ts:159`), which the native Spinner reads; the web one resolves it once per look scope through a small external store and renders that pattern, with the default look's pattern on the server so hydration matches. With `variant` set nothing changes. About 482 nodes become at most 51.
2. **One popup root per list: measured, not built for tooltips.** 200 tooltips at 4x throttle: 218 ms with a root each, 150 ms with one root and detached triggers, 11 ms for plain buttons. The trigger is most of the cost, so a shared root saves a third on Base UI only (Radix and Aria have no handles), for 3 to 14 ms on a sidebar of 10 to 40 rows. Rendering a row's tooltip only while the sidebar is collapsed would remove all of it, but swapping the tree remounts the row's button in the middle of the collapse transition. Left as it is; the menus in App Nav are lazy instead (W3.5). The original idea: a `shared/lib/popup-handle.tsx` helper over Base UI's `createHandle()` and `payload`: one Tooltip, Menu, Popover or Preview Card root for a whole list, with light detached triggers per row (Base UI 1.9 exports handles for those four and for Dialog, Alert Dialog and Drawer; Context Menu has none, so a list shares one context menu by wrapping the list and reading the row from the event target). Apply to: Sidebar row tooltips (and render them only while collapsed), App Nav row menus, Avatar tooltips, Message Actions, Citation hover cards, Property Controls tooltips, Color Picker swatches, Tab Strip tabs, Toolbar. Radix and Aria have no handles: there the helper keeps one controlled root and re-anchors it to the hovered or focused trigger. How each primitive takes an external anchor is checked against its current docs before this is built; where one can't, that base keeps a root per row and the gap is recorded in the item's `meta`. Document the pattern for apps with a tooltip or menu per table row.
3. **Checkbox, Radio, Switch**: the kept-mounted indicator SVG mounts on first check and then stays, so the exit animation is unchanged and a never-checked row carries no mark. Promote Data Table's `DataTableCheckbox` to `shared/ui`, for rows that only need the look and a `checked` prop, and use it in Multi-Select options, Todo List and Kanban.
4. **Avatar**: no `useId`, context read or effect without a tooltip; the group's portalled label mounts on first hover or focus instead of living in `body` per group (`avatar-group-parting.tsx:286`); the parting effect gets deps.
5. **Sound Effects: dropped after measuring.** 7,500 separate inserts and removals cost 8.9 ms of script with sounds on (37 ms at 4x CPU throttle) and 0.02 ms with them off; mounting 5,000 rows at once costs the same with and without the listener. A set lookup in place of the selector match changed nothing (8.6 to 8.3 ms): the cost is the browser delivering the records. Observing only `body`'s children would miss surfaces that mount inside a portal container after it. Left as it is.
6. **App Shell's sidebar-gap observer: dropped after measuring.** 1.4 to 2.2 ms for the same 7,500 changes (7 ms at 4x throttle), 0.07 ms for a bulk insert. Not worth coupling the Sidebar to the shell in three bases.
7. **Per-instance observers**: Radio Group glide, Accordion shape, Tabs overflow, Scroll Region, Number Field roll and Toast stack each narrow to the attributes and nodes they need, attach on first interaction where they only serve interaction, and stop re-attaching on every render (inline refs become stable).
8. **Intl and parsing out of render**: `getLocaleHourCycle` cached at module level (`time-input-model.ts:258`), shortcut labels, `parseDateText` only while the picker is editable and open, chart tooltip number formats.
9. **Chip presence** (`use-chip-presence.ts:94`): one read pass, one write pass, one flush, in place of a read, write and forced reflow per chip.
10. **Imports**: `@base-ui/react/combobox` in place of the root barrel in Combobox and Multi-Select; named imports in `resizable`.
11. **Pointer handlers**: Color Picker caches its rect on pointer down and coalesces commits to a frame (`:261`); Slider stops mirroring a controlled value into state (`:85`); panel resize caches its queries on pointer down.

Done when: `dom-weight` baselines drop for Spinner, Checkbox, Radio, Avatar, Sidebar rows and App Nav rows; a 200-row sidebar mounts one tooltip root and two menu roots.

### W6. Animation without React

1. **`shared/lib/frame-scheduler.ts`**: one `requestAnimationFrame` loop for the library with a read phase and a write phase, so two components animating in one frame never interleave reads and writes; it stops when idle, and a subscriber can be tied to an element so it pauses while that element is off screen (one shared `IntersectionObserver`). The 31 files with their own loop move onto it as they are touched.
2. **Charts**: the reveal and tween progress become a value the plot reads in the write phase and applies to its marks (attributes, or one registered custom property per plot that the marks' CSS reads), with React rendering once at the start and once at the end. Hover moves a separate inspector layer that selects the active index from a store; the plot's marks don't re-render. The measure hook takes sizes from the `ResizeObserver` entry and font size only on a density change, and the inspector caches its rect on pointer enter.
3. **Players**: the scrubber, the time text and the buffered range update from `timeupdate` and `progress` by ref; React state keeps play state, duration and what menus need.
4. **Number roll, Text Motion, Morph Island, Bot Face, Instrument Dial, Signal Map, Particle Chart, Blueprint, Image Compare, Time Wheel**: confirm each writes styles or canvas in its loop and never sets state per frame; move the exceptions.
5. **Reduced motion and `data-motion="off"`** are read from one shared source, not per instance per frame.

Done when: the chart fixtures show two commits per reveal; no fixture has a commit per frame; every loop stops off screen.

### W7. Streaming and code

1. **Incremental Markdown.** `markdown-parse` gains a block cache: finished blocks are keyed by their source text and reused as the same objects; only the last, unfinished block is parsed again per token. `Markdown` memoizes the parse on `children` and `syntax`, `MarkdownBlock` is memoized on block identity, so a token re-renders one block. Editor shares the parser and gets the same cache.
2. **Code while it streams.** An open fence shows as plain lines and is tokenized when the fence closes, or at most every 150 ms on a deferred value, in slices that yield to input.
3. **Grammars on demand.** `syntax-highlight-model` keeps `core` and a small eager set (to be chosen from the docs' own usage: `tsx`, `json`, `bash`, `diff`, `markdown`); the rest load through `import()` the first time a language is asked for, showing plain text until then with no size change. `registerLanguage` stays. Native does the same through its bundler.
4. **Windowed lines** from W4.6 for long files and diffs; tokens of off-screen lines are never created.
5. **Chat parts**: Tool Call, Tool Approval, Citation, Agent Status, Context Window and Message Actions are memoized against the message they belong to, so a new token in the last message doesn't touch the others.

Done when: streaming the 20,000 character fixture costs the same per token at the start and the end, and a page with one Markdown message loads no grammar it doesn't use.

### W8. What a page loads

1. **Popup content is lazy.** Code only a popup needs loads when the popup first opens, with `React.lazy` behind the popup's own skeleton: Data Table's date filter (Calendar, `react-day-picker`, `date-fns`) and its other filter editors; Property Controls' Calendar, Command and Color Picker; Event Calendar's Date Picker; Chat Input's command and mention menus; Editor's floating toolbar. Preloaded on pointer enter or focus of the trigger so it's there by the click.
2. **Heavy engines stay behind their item** (`@xyflow/react`, `@fullcalendar`, dagre, d3) and split from the shell around them: a Canvas or Event Calendar route shows its frame and toolbar at once and the engine as it arrives.
3. **`"use client"` only where needed.** 202 files carry it. Parts that are markup (Card, Badge, Empty, Item, Bubble, Message, Marker, the static parts of Sidebar and App Shell) stay server components, and a composite's static parts move to a server file where its client file is large.
4. **Size gates** from P0.6 per export.
5. **Project setup.** `packages/setup` writes the faster build config for new projects: the `cn` build plugin (`cn/next`, `cn/vite`), the React Compiler where the template supports it, and `optimizePackageImports` for `@fabricator-ui/icons` on Next. Each is checked against the template in `packages/tests` before it becomes a default.

Done when: the docs page of each affected component shows its popup code in a separate chunk, and the size baseline is committed.

## React Native workstreams

Paths are under `apps/web/registry/native/`.

### N1. One token read per scope

`useCSSVariable` recomputes on every render and subscribes per call; inside a `DensityScope` it also allocates an object per variable read (Uniwind's `getVariableValue`). A `Button` goes through `useMotion` twice, `useMotionSprings`, `useControlSize`, `TextStyle` and a press-scale read.

- `lib/tokens.ts`: `TokensContext` holds one frozen object per scope with everything controls read: the density steps, icon sizes, motion durations and curves, springs, press scale. `FabricatorRoot` and `DensityScope` build it once (memoized on the density and the theme revision) and provide it.
- `useMotion`, `useMotionSprings`, `useControlSize`, `usePressScale` and `TextStyle` read the context. `useCSSVariable` remains for one-off reads in composites.
- Colours a control reads through `useResolveClassNames` only to pass to SVG or to an inline transition (`text.tsx:47`, `checkbox.tsx`, charts) come from the same object where they are tokens.

Done when: a `Button` holds zero Uniwind variable subscriptions of its own, and a theme or density change still reaches every control (the scope's value changes).

### N2. Static at rest

A control that nobody is touching should be plain views.

- **Animated layers mount on first press.** `PressWash`, `StateFill`, the press scale and eased text colour render as static views (or nothing) until the first `onPressIn`, then mount their animated versions and stay. The first press still animates, because the shared values exist from mount and the layer mounts in the same frame the press begins; a test proves the first frame.
- **No state for the press.** `Button` sets `isPressedIn` on press in and out (two commits of the whole control per tap, `button.tsx:289`). The lifted text colour and icon stroke follow the press progress on the UI thread.
- **Checkbox, Radio, Switch**: the mark's SVG and animated paths mount on first check, as on the web. Mount no longer starts a `withTiming` to the value it already has (`checkbox.tsx:138`).
- **Class work once.** `cva` and `cn` results for a control's variant and size are memoized per instance; `withTrailingIconStep` and `renderTextChildren` run once per children identity.
- **Flatten.** `Button` renders `DensityScope > TextStyle > TextEase > IconProvider > IconProvider > Pressable`. One provider carries text class, icon defaults and ease together.

Done when: `animated-at-rest` passes for every control; 200 buttons mount with zero animated nodes; a tap commits nothing.

### N3. Icons and text

- `IconProvider` in `packages/icons-react-native/src/context.ts` memoizes its value on its fields; today it spreads a new object every render, which re-renders every icon below any control that re-renders.
- `useIconDefaults` stops calling `useColorScheme` per icon: the scheme comes through the provider.
- `Text` memoizes its merged class on `(inherited, className)`. `EasedText` is used only where `eases` is set and the colour can change.

### N4. Lists

- `Select`, `Combobox`, `Multi-Select`, `Command`, `Table`, `File Tree`, `Todo List`, `Test Results`, `File Diff`, `Syntax Highlight`, `Markdown` blocks, `Model Picker` and the sidebar's menus render every item in a `ScrollView`. Above a threshold they render through `@legendapp/list` (already a dependency, used by Kanban and the agenda) with the shared `list-window-model` for keys and sizes.
- Both current `LegendList` uses set `recycleItems={false}`. Make rows recyclable (no state in the row that should belong to the item; state keyed by id in the list's store) and turn recycling on.
- Kanban passes `extraData={[board, drag?.activeId, target, openId]}` (`kanban.tsx:1774`), a new array on every render, so the list re-renders every card each time. It takes a stable value that changes only when one of the four does.
- Combobox, Multi-Select and Select build their context value as a literal in render (`combobox.tsx:183`, `multi-select.tsx:153`, `select.tsx:137`), so each typed character re-renders every row. They move to the store pattern (N8).
- Rows are memoized and take ids; row state (lit, selected, checked) comes from per-row selectors, as `useFluidRowLit` already does.

### N5. Table

- Column widths: measure the header row and the first screen of rows once, then fix the widths; a `remeasure()` runs when data or the container width changes. No `onLayout` per cell for every row for the table's whole life.
- Widths reach cells as a shared value or a style array held outside React state, so a width change doesn't re-render every cell through `TableContext`.
- The per-cell `TableColumnContext` provider and the per-row `TableRowPosition` wrapper go: the row passes `column` and `isLast` as props when it maps its cells.
- The body windows vertically (N4) inside the horizontal scroller.

### N6. Fluid Hover

- A row's rect comes from its own `onLayout` when it is a direct child of the list; `measureLayout` runs only for nested rows and only when a gesture starts. Today any row's layout change re-measures every row on the next frame (`lib/fluid-hover.tsx:271`).
- The `rows` shared value is rebuilt per registration; batch registrations into one sync per frame.
- Rows in a windowed list register as they mount and never trigger a measure of the others.

### N7. Gestures and animation on the UI thread

- Audit every `scheduleOnRN` and `runOnJS` (97 calls in 25 files; Canvas engine 13, Carousel 7, Sidebar 6, Canvas node 6, Kanban drag 6, Sortable 5, Image Compare 5, Chart Kit 5): a gesture reports to JS when it starts, when it crosses a threshold that changes what's rendered, and when it ends. Nothing per frame.
- `useState` setters reached from `onScroll` or `onLayout` in loops (Sidebar 15 `onLayout`s, Chat Input 11, Calendar, Accordion, Resizable 10 each) become shared values where they only drive style.
- Spinner drives every dot from one clock with one mapper per spinner instead of one `useAnimatedStyle` per dot.
- Charts: one clock per chart drives the reveal; paths that don't change between frames are not animated props.

### N8. Contexts

145 contexts in 79 files, 26 of them with a value built as a literal in render (Attachment, Alert, Bubble, both menus' radio groups, Folder, File Upload, Message, Item, Number Field, Progress, Toolbar, App Nav, App Shell, Combobox, Multi-Select, Questionnaire, Resizable, Select, Tab Strip, Toggle Group). Memoize the small ones, and for the composites apply W3's store pattern to Chat Input, Sidebar, App Shell, Tab Strip, App Nav, Kanban, Canvas, Event Calendar and Properties, sharing the store module with the web.

### N9. Images and media

- `Avatar`, Kanban covers, Citation, File Upload previews, Markdown images and Image Generation use React Native's `Image`. Move to `expo-image` for decoding off the main thread, memory and disk caching and recycling in lists. Reason for the dependency: it ships with Expo, follows the SDK version (left bare so `expo install --fix` pins it), and has no web cost.
- Video and audio players: progress by shared value, state for play and duration only.

### N10. Streaming and code

Native Markdown already memoizes its parse (`markdown.tsx:757`); it gets the block cache and memoized blocks from W7 through the shared parser, lazy grammars, and windowed code lines.

## Shared between platforms

- **Models first.** `list-window-model`, the block cache in `markdown-parse`, `store`, the chart progress interpolation and the frame scheduler's pure ordering are shared files with tests written before the code that uses them.
- **React Compiler readiness** (P0.5) for both trees: no ref reads in render, no mutation of props or hook results, stable hook order. Files the compiler skips are fixed or carry a comment saying why.
- **Docs.** `COMPONENTS.md` gains a Performance section with the rules this plan establishes (context values, observers, frame loops, `:has()`, transitions on inherited properties, static at rest, list thresholds), and its Done-when list gains "the component's perf fixture and `dom-weight` baseline exist and pass". `DESIGN.md` gains the thresholds that choose between Select and Combobox, Table and Data Table. `registry/native/README.md` gains N1, N2 and N4 as rules.

## Component by component

What each item gets. "Shared" means it has no finding of its own and improves through the workstreams named (most often W1 style rules, W2 or N6 Fluid Hover, N1 tokens, N2 static at rest). Rows marked P0.8 wait on the second read for anything beyond what is listed.

### Controls

| Component                                                                          | Web                                                                                  | Native                                                                   |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Button, Button Group                                                               | Clean. W1 (4 `has-` rules)                                                           | N1, N2: no press state, lazy wash, one provider                          |
| Checkbox                                                                           | W5.3 lazy mark, light variant; W1 (`group-has`)                                      | N2: SVG and mappers on first check; no mount animation                   |
| Radio Group                                                                        | W5.3, W5.7 glide observer per group re-attached each render                          | N2                                                                       |
| Switch                                                                             | W1 (`group-has`)                                                                     | N2 (4 mappers, 8 token reads at rest)                                    |
| Toggle, Toggle Group                                                               | W3.7 unmemoized context (`:84`), W2                                                  | N8 literal context (`:73`), N6                                           |
| Slider                                                                             | W5.11 mirrors controlled value into state per step (`:85`)                           | N1; already on the UI thread                                             |
| Input, Textarea, Input Group                                                       | W3.8 Field registration; W1 (7 `has-` rules in Input Group)                          | N2: animated input only after first focus                                |
| Input OTP, Number Field                                                            | W5.7 roll observer and second render per field                                       | N2, N8 (Number Field literal context)                                    |
| Field, Label                                                                       | W3.8 two extra renders on mount (`field-control.tsx:75`); W1                         | Shared (N1)                                                              |
| Select                                                                             | W4.4 `content-visibility`, threshold to Combobox; W2                                 | N4 windowed list, N8 (`:137`)                                            |
| Combobox                                                                           | W4.2 `virtualized`, deferred filter; W5.10 barrel import; W1                         | N4, N8 (`:183`)                                                          |
| Multi-Select                                                                       | W4.2; W5.9 chip presence reflow loop; W5.10; lazy option indicators                  | N4, N8 (`:153`)                                                          |
| Command                                                                            | W4.3 own filter and window above threshold; hidden check per item; W1                | N4 (renders every row)                                                   |
| Calendar, Date Picker                                                              | W4.7; W5.8 Intl per day; inline ref re-attaching Fluid Hover (`date-picker.tsx:262`) | Shared (N1, N6); 10 `onLayout`s to review in P0.8                        |
| Time Input, Time Wheel                                                             | W5.8 locale hour cycle per render; popover root per input                            | N7 (Time Wheel reports to JS 4 ways)                                     |
| Color Picker                                                                       | W5.11 rect and state per pointer move; W5.2 swatch tooltips                          | P0.8                                                                     |
| Rating, Hold Button, Slide to Confirm, Password Strength, Segmented Meter, Stepper | Shared (W1, W6.4)                                                                    | N2 (Slide to Confirm 11 mappers, Stepper 7, Password Strength 6 at rest) |
| Questionnaire                                                                      | W1 (2 rules)                                                                         | N8 (two literal contexts)                                                |

### Overlays and navigation

| Component                                                                                | Web                                                                                         | Native                                                         |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Tooltip                                                                                  | W5.2 one root per list; W1 (8 universal variants)                                           | Shared (N1)                                                    |
| Popover, Hover Card, Dialog, Alert Dialog, Sheet, Drawer                                 | Clean; none stays mounted while closed. W1 (`group-has` in Alert Dialog)                    | Shared (N1); overlays already unmount                          |
| Dropdown Menu, Context Menu                                                              | W2.10 submenu aim listeners; W2                                                             | N8 literal radio context, N6                                   |
| Navigation Menu                                                                          | W1 (`transition-all` in the viewport rule), W2                                              | Shared                                                         |
| Toast, Sonner                                                                            | W5.7 stack observer watches text changes                                                    | Shared (already on shared values)                              |
| Tabs                                                                                     | W5.7 overflow reads and observer per list; `Children.toArray` per trigger; W2               | N6                                                             |
| Tab Strip                                                                                | W3.4 unmemoized context, re-registration every render, storage write in updater             | N8 (`:256`), 8 `onLayout`s                                     |
| Sidebar                                                                                  | W3.3 width per pointer move, double render per row; W4.5 closed branches; W5.2 row tooltips | N8, N7 (15 `onLayout`s, 6 JS hops per gesture)                 |
| App Nav                                                                                  | W3.5 unmemoized context; W5.2 two menu roots per row; active check per row; dnd-kit always  | N8 (`:357`)                                                    |
| App Shell                                                                                | W3.6 width in the static context; W5.6 subtree observer; W1 (28 `:has` variants)            | N8 (`:2203`), 20 states and 9 `onLayout`s                      |
| Bottom Nav, Breadcrumb, Pagination, User Menu, Workspace Switcher, Toolbar, Theme Toggle | W3.7 Toolbar context; menus read the whole Sidebar context for `isMobile`                   | N8 (Toolbar), shared                                           |
| Accordion, Collapsible                                                                   | W5.7 shape observer over the whole subtree, O(n²) on change; animates `grid-template-rows`  | 10 `onLayout`s; height as a shared value (N7)                  |
| Carousel                                                                                 | W3.7 every slide re-renders on scroll state                                                 | N7 (7 JS hops)                                                 |
| Resizable, Scroll Area                                                                   | Namespace import in Resizable                                                               | N8 Resizable literal context; Scroll Area is the model to copy |

### Data and content

| Component                                                                                        | Web                                                                                                      | Native                                                   |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Table                                                                                            | W2.9 pointer path; W1 (`has-aria-expanded` per row); scroll-region observer                              | N5 in full                                               |
| Data Table                                                                                       | W1 only; W8.1 lazy filter editors                                                                        | Deferred item                                            |
| Kanban                                                                                           | W3.9 controller identity, per-card derived data; W3.11 memo cards and columns; W1 blur on the drag ghost | N4 `extraData`, recycling off; N7 drag                   |
| Event Calendar                                                                                   | W3.7 context, W3.9 controller; W1.5 `--event-calendar-column` on the root; W8.1, W8.2                    | N4 agenda recycling; P0.8                                |
| Canvas                                                                                           | W8.2 engine behind the frame; `useCanvas` identity (39 callbacks); P0.8                                  | N7 (19 JS hops across engine and node)                   |
| File Tree                                                                                        | W4.6 window; W2                                                                                          | N4                                                       |
| File Diff, Syntax Highlight                                                                      | W4.6 line window; W7.2, W7.3 grammars                                                                    | N4, N10                                                  |
| Test Results, Todo List                                                                          | W4.6                                                                                                     | N4                                                       |
| Properties, Record View                                                                          | Property Controls: every option re-renders per keystroke, O(n·m) selected check; W8.1                    | P0.8 (Properties is 1,549 lines with one `ScrollView`)   |
| Avatar                                                                                           | W5.4; W1 (`group-has` sizes, 11 universal variants)                                                      | N9 `expo-image`; 5 states per avatar to review           |
| Badge, Card, Item, Empty, Alert, Kbd, Separator, Skeleton, Aspect Ratio, Marker, Delta, Progress | Clean. W1: Card 4 `:has` rules, Alert 14 universal variants, Item 1                                      | N8 (Alert, Item, Progress literal contexts)              |
| Spinner                                                                                          | W5.1                                                                                                     | N7 one clock, one mapper                                 |
| Device, Folder, Blueprint, Bot Face, Morph Island, Text Motion, Image Compare, Preview Rail      | W6.4 confirm no state per frame, pause off screen; W1.6                                                  | N2, N7 (Blueprint 14 mappers, Bot Face 11 shared values) |

### Charts

| Component                                                                                                                                                              | Web                                                                        | Native                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------- |
| Chart Kit and every chart built on it (Area, Bar, Line, Pie, Donut, Radar, Radial, Funnel, Sankey, Treemap, Bump, Candlestick, Composition, Heat Calendar, Status Bar) | W6.2 no commit per frame, inspector layer, measure from the observer entry | N7 one clock per chart; N1 (5 to 9 token reads per chart) |
| Particle Chart, Signal Map, Instrument Dial                                                                                                                            | W6.4; already on canvas or pausing off screen                              | Instrument Dial 8 `onLayout`s; P0.8                       |

### Chat and media

| Component                                                                                                   | Web                                                             | Native                                              |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------- |
| Chat Input                                                                                                  | W3.2 store; W1.5 voice level variable; W8.1 lazy menus          | N8; 32 token reads, 19 states, 11 `onLayout`s       |
| Message Scroller, Message, Bubble                                                                           | W4.9 windowed mode; W1 (Message 3 `:has`, Bubble 20 universal)  | Already a `FlatList`; N8 (Message, Bubble contexts) |
| Markdown                                                                                                    | W7.1 block cache and memo                                       | N10; parse already memoized                         |
| Editor                                                                                                      | W3.10 serialize per keystroke; W7.1 shared parser; W8.1 toolbar | P0.8                                                |
| Tool Call, Tool Approval, Citation, Agent Status, Context Window, Message Actions, Model Picker, Attachment | W7.5 memo per message; W5.2 one hover card and tooltip root     | N8 (Attachment), N4 (Model Picker list)             |
| Video Player, Audio Player                                                                                  | W6.3 scrubber by ref                                            | N7 progress by shared value (Audio 11 mappers)      |
| Image Generation, File Upload                                                                               | W1.7 blur per tile; P0.8 for object URLs                        | N9 (17 `Image`s in Image Generation)                |

### Foundations

| Piece         | Web                                   | Native                                 |
| ------------- | ------------------------------------- | -------------------------------------- |
| Fluid Hover   | W2                                    | N6                                     |
| Density       | Clean (one context read)              | N1                                     |
| Motion roles  | W6.5 one shared reduced-motion source | N1                                     |
| Sound Effects | W5.5                                  | Clean (no observer, a module function) |
| Icons         | W8.5 import optimization              | N3                                     |
| Text          |                                       | N3                                     |

## Scenarios beyond the main path

Each one is a test in the workstream that causes it.

**Windowed lists (W4, N4)**

- **Screen readers.** Rows carry `aria-setsize` and `aria-posinset` (lists) or `aria-rowindex` against `aria-rowcount` (grids), so a count reads right with 30 rows mounted. The focused or active row is always in the sticky set, so it never unmounts under the reader.
- **Keyboard.** Home, End, Page Up, Page Down and type-ahead work over data, then scroll the target into the window and move focus when it mounts. Focus never falls to `body` when the focused row scrolls out: it stays mounted until focus moves.
- **Find in page and copy.** A windowed code block or diff keeps its full text reachable: copy uses the source string, and the block un-windows while it has a selection that crosses the window or when the browser's find fires (`beforematch` on a `hidden="until-found"` mirror where supported; where it isn't, the threshold for windowing code is high enough, 2,000 lines, that ordinary files are never windowed).
- **Unknown heights.** Rows that wrap are measured and cached by id; a new item gets the commonest measured height, as Kanban does, so the scrollbar doesn't jump.
- **Below the threshold** nothing changes: same DOM as today, so small lists pay nothing and existing tests hold.
- **Items as children, not data.** A Combobox or Command written with JSX children can't be windowed. It keeps today's path, gets `content-visibility`, and the docs show the data form for long lists.
- **Empty, loading, error.** The empty row, a loading row at the end and an inline retry row are items in the window model, so they virtualize like any other and keep their place.
- **Print.** A print media rule un-windows where the list is the page's content (Markdown code, diffs).

**Lazy code (W7.3, W8)**

- **Chunk fails to load** (offline, a deploy replaced the file): a grammar falls back to plain text and retries on the next request for that language; a lazy popup shows its inline error state with a retry, inside the popup's frame, and never an unhandled rejection. An error boundary sits at each lazy boundary.
- **Slow network.** The popup opens at once with its skeleton at the final size, so nothing shifts when the content arrives. Preloading starts on pointer enter, focus and touch start.
- **Server rendering.** Lazy boundaries render their fallback on the server only for content that is closed at first paint (popups). Anything visible at first paint is never lazy.
- **No layout shift.** A code block is the same height before and after its grammar loads (plain lines, then coloured lines).
- **Bundlers.** `import()` of a grammar and `React.lazy` work in Next (Turbopack and webpack), Vite and Metro; `packages/tests` adds a build of each template that opens a lazy popup.

**Stores and contexts (W3, N8)**

- **Controlled and uncontrolled** both work: a controlled `value` syncs into the store during render (no effect, no extra commit), and `onValueChange` fires once per change.
- **Server rendering and hydration.** `useSyncExternalStore` gets a server snapshot; nothing reads `window` in render.
- **StrictMode and remounts.** Stores are created in `useState`, subscriptions clean up, and registration is idempotent.
- **Portals.** Popups read the same store through context as today; density still reaches them.
- **A consumer's own context.** Public hooks (`useSidebar`, `useChatInput`, `useKanban`, …) keep their return shape. They become selectors over the store with the same fields; a hook that returns everything still re-renders on everything, and the parts stop using it.

**Fluid Hover (W2, N6)**

- A list that changes under a still pointer (rows streaming in, a filter applied) re-resolves the lit row from the last pointer position on the next frame.
- A container that scrolls, a popup still scaling in, nested containers (submenus), disabled rows, wrapped strips and grids keep their current behaviour; each has a test today or gets one.
- Touch, pen and keyboard paths don't build the cache.
- Reduced motion and `data-motion="off"` changed while the pointer is inside take effect on the next target.

**Animation (W6, N2, N7)**

- **Interrupted tweens.** New data mid-reveal blends from the current drawn value, as now.
- **Hidden tabs and off-screen elements.** Loops stop; on return, time-based animations jump to where they should be and don't replay.
- **First press on native.** The animated layer mounts in the frame the press begins; a test asserts the first press animates and that a press during a list scroll doesn't mount a layer for a row that never got the press.
- **Recycled native rows.** A recycled row resets its press, wash and check state from the new item before paint.
- **Reanimated reduced motion** and motion off produce static views with no mappers at all.

**Style changes (W1)**

- Replacing `:has()` with a parent attribute must hold when the child mounts late, unmounts, or is conditionally rendered: the attribute is set and removed by the child's own lifecycle (ref callback with cleanup), and server rendering sets it from props where it can so there is no flash.
- Forced colours, RTL-ready logical classes and the three bases' state attributes (`data-pressed`, `data-selected`, `data-focus-visible`) are in each rewritten rule's test.
- `content-visibility` never applies to an element with a sticky child, an open popup anchored inside it, or a focus ring that must paint outside its box.

**Spinner and tokens (W5.1, N1)**

- The look switches at run time, on the page or on a subtree: the spinner store follows the nearest scope that sets `--spinner-variant`, so a scoped look still gets its own pattern.
- Server render shows the default look's pattern. A project whose look differs from the default sets it in CSS, so the first client read can differ from the server's: the spinner then swaps pattern once after hydration, without a hydration error (the pattern group is keyed, never patched). Phase 0 checks whether that swap is visible; if it is, `init` writes the look's pattern into the project's Spinner as its default.
- Native token scopes nest (a compact card inside a default screen), update on theme change, and reach portalled overlays through `useDensity()` as now.

## Order of work

Each phase is shippable alone and ends with a changelog section in `unreleased.mdx` under one "Performance" heading.

| Phase | Work                                                                                                           | Why here                                                         |
| ----- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 0     | P0.1 to P0.7                                                                                                   | Decides everything after it; the guards stop new debt at once    |
| 1     | W5.1 Spinner, N3 icon context, W5.5 Sound Effects, W5.6 App Shell observer, W5.10 imports, W3.7 small contexts | One-file fixes with library-wide reach                           |
| 2     | W2 Fluid Hover 2, N6                                                                                           | One file behind thirty components per platform                   |
| 3     | W3 stores (Chat Input, Sidebar, Tab Strip, App Nav, App Shell), N8                                             | The largest re-render fan-outs                                   |
| 4     | N1 tokens, N2 static at rest                                                                                   | Every native control, before the native lists that multiply them |
| 5     | W4 and N4 lists, N5 Table, W5.2 popup handles                                                                  | Needs the window model and the stores                            |
| 6     | W1 style cost                                                                                                  | Wide and mechanical; safest once the bench can see every restyle |
| 7     | W7 streaming, N10, W6 scheduler and charts, N7                                                                 | Self-contained component work                                    |
| 8     | W8 loading and setup defaults, remaining W5 items, docs                                                        | Needs the size baseline and settled file layout                  |

Within a phase, Base UI lands first with its fixture, then Radix and Aria in the same pull request, then native. One sub-agent at a time on builds; fixtures run against a production build.

## What this plan leaves alone

- **Data Table**, apart from W1 (its remaining scroll cost on the site is the stylesheet's `:has()` rules) and reusing its checkbox.
- **A web worker for tokenizing or parsing.** Copy-in source can't assume a bundler's worker syntax. Time-slicing covers it; revisit if a fixture still blocks input.
- **A canvas or WebGL renderer for charts on the web, Skia on native.** Both add a dependency and a second drawing path. The plan takes the SVG path to its floor first (fewer nodes, no per-frame commits); the bench decides if anything remains.
- **Replacing a primitive library's internals** (Base UI's `getAnimations` call in Avatar and Checkbox, Radix `Presence` reading computed style). We route around them with light markup where rows multiply, and report them upstream.
- **Upstream styles and upstream-only items.** `chart` (recharts), `menubar` and `native-select` are excluded from the Fabricator registry; their findings (`chart.tsx:5`, `:62`, `:83`) are fixed only if the item returns.

## Risks

| Risk                                                        | Guard                                                                                          |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A "no visual change" edit changes a pixel or a frame        | Capture diff in both themes, the motion browser checks, native screenshots per `check:screens` |
| Windowing breaks accessibility                              | Axe on every fixture, keyboard scripts, VoiceOver and TalkBack passes listed in Done when      |
| Bases drift (a fix lands in `base` only)                    | Contract 5 in review; every fixture runs once per base                                         |
| Imperative writes fight React (stale DOM after a re-render) | Writes go through the scheduler's write phase and are re-applied from the store on commit      |
| Lazy boundaries regress first interaction                   | Preload on intent; the bench measures open-to-content on a throttled network                   |
| Numbers taken on a loaded machine mislead                   | Gates are counts; milliseconds are compared against HEAD in the same session only              |
| Scope: about 300 files across four trees                    | Phases ship alone; allow lists shrink per pull request; each workstream has its own Done when  |

## Done when

- [ ] Phase 0's bench, guards, compiler check and size baseline exist and run from one command.
- [ ] Every budget in [Budgets](#budgets) is met in its fixture, or the plan records the measured floor and why.
- [ ] All guard allow lists are empty or hold only entries with a written reason.
- [ ] Captures before and after match in light and dark for every touched component; the motion browser checks pass; axe is clean on touched pages.
- [ ] Every change is in `base`, `radix` and `aria`; `bun run test:parity` passes; the native item follows or has a dated exception; `bun run native:parity` passes.
- [ ] `bun run check`, `bun run test`, `bun run demo check` and a full `bun run registry:build` pass.
- [ ] Windowed lists pass keyboard-only runs and VoiceOver and TalkBack checks on devices.
- [ ] Native benches were run on a physical Android phone and an iPhone in release builds.
- [ ] `COMPONENTS.md`, `DESIGN.md` and `registry/native/README.md` carry the new rules; `unreleased.mdx` has the Performance section with each component in `updated`.

## Status (2026-12-10)

**Scope changed on 2026-12-10:** Radix and React Aria are being removed, so work from W1's last rules on lands in Base UI and the native tree only. Changes made before that are in all three bases.

Committed: the plan, the bench, W5.1, W2.6, W5.10, N3 and W3.7. Everything below "Built since" is not committed.

**Built and committed**

- **P0.1 The bench.** `bun run perf [fixture…] [--compare] [--base radix|aria] [--throttle 4] [--json]` runs `__tests__/perf/run.mjs`. `--compare` bundles the same fixture from `git show HEAD:` and prints before → after.
- **W5.1 Spinner.** 200 default spinners: 96,402 → 2,002 elements, 289 → 18 ms script, 135 → 20 ms style. Pixel-identical to HEAD for all 22 looks.
- **W2.6 Fluid Hover state out of the container.** Toggle Group sweep: 132 → 0 item renders on Base UI and Radix, 132 → 19 on React Aria.
- **W3.7 Contexts.** Carousel, Toggle Group and Toolbar memoize their values.
- **W5.10** Combobox and Multi-Select import `@base-ui/react/combobox`.
- **N3 Icon provider.** `IconProvider` memoizes its value.
- **P0.4 `provider-value-usage.test.ts`.** Fails on a provider value written in the JSX.

**Built since, not committed**

- **P0.2 The real stylesheet.** A fixture with `stylesheet = true` compiles `app/globals.css` and the Fabricator style map (HEAD's for the baseline) with Tailwind, scanning only that fixture's bundle. `countsRestyles = true` adds the `restyled` column: elements restyled per scenario, from a light trace.
- **W2.1 to W2.3, W2.9 Fluid Hover hit test.** Numbers in W2.
- **W3.1 to W3.6** Tracked store, Chat Input, Sidebar, Tab Strip, App Nav, App Shell. Numbers in W3.
- **W7.1 Incremental Markdown.** A top-level block after a blank line starts a section that parses the same alone (`parseMarkdownSections`), so a new token re-parses from the last settled section; blocks are reused by fingerprint and `MarkdownNode` is memoized on `isSameMarkdownNode`. Falls back to a whole parse with syntax kits, link definitions, footnotes, open frontmatter or a parser fault. Equal to a whole parse at every cut of a reply, of every Markdown fixture, of CRLF variants and of every plan in `docs/plans/`. Last 2,000 chars of a 20,000-char reply: 80 → 20 ms script; a thread of 5 replies re-rendered 10 times: 201 → 8 ms. Web and native. `Markdown` stays a Server Component (`useMemo`, not state).
- **W1.1 Ancestor `:has()`.** The rule, found by experiment: with `:has()` off the subject, Chrome restyles on any insert every element the last compound could match (`>:first-child` or `*` the page, `[data-slot]` half of it, a tag all of that tag, a class only those). Of 244 distinct `:has()` rules on the page fixture, 21 were harmful; all are rewritten: App Nav (opacity through a custom property), Tab Strip, Avatar (icon size through a custom property), Button Group with Select, Number Field, Multi-Select, Field with Checkbox and Radio, Sidebar menu selection, Card (controls read two custom properties at no specificity), Input Group, App Shell (the shell reads its sidebar and panels from its DOM with a narrowed `MutationObserver`, only in a window, and says the answers in attributes; it marks the body for the drag-region rule) and the site's copy button. Page fixture (86 docs demos in the workbench shell, 2,929 elements): one insert restyled ~2,600 elements, now ~240 (labels still answer to the Field label rule, which ends at their class); 10 inserts 423 → 51 ms style; mount 555 → 259 ms style. `page.perf.mjs` fails above a seventh of the page per insert. `rules.perf.mjs` compares every computed property of every element and pseudo-element with HEAD across 64 states of the affected components (hover, keyboard focus, press, drag, window modes, panels): identical on Base UI, and it fails when a rule is mutated. The rule is in `COMPONENTS.md`.
- **W4.2 Long Combobox and Multi-Select.** `shared/lib/combobox-window.tsx` (registry item `combobox-window`, `@tanstack/react-virtual`): a flat `items` array past 100 sets Base UI's `virtualized` and renders the filtered options in view, each with `index`, `aria-setsize` and `aria-posinset`; a highlight at either end or without a key scrolls into view. Grouped items, `createItems()` collections and any explicit `virtualized` render as before. 5,000 options, HEAD → now: Combobox open 294 → 17 ms script and 541 → 9 ms style, clear 542 → 16 ms, 20 arrow presses 188 → 37 ms script and 2,244 → 10 ms style; Multi-Select open 285 → 7 ms and 1,685 → 9 ms style, clear 598 → 15 ms. Rows are placed with `top`, not a transform, because Fluid Hover places its highlight from offsets (a transform left it on the first row). Shown options after typing, highlighted option after the arrows and after wrapping, the highlight's box on that option, the picked value, list box, scroll height and the options seen at the top and middle of the list are identical to HEAD (`lists.perf.mjs`). Base UI only.

- **N8 Contexts, 12 of 13.** Alert, Attachment, Bubble, Context Menu and Dropdown Menu radio groups, Folder (a memoized place per file), Item, Message, Number Field, Progress, Toolbar and its toggle group memoize their provider values; `provider-value-usage.test.ts` allows only File Upload now, whose handlers are rebuilt each render. The guard skips the `node_modules` link the native typecheck leaves in the tree.

**Measured, not changed:** W6.2 charts. With the real stylesheet a 365-day line draws in with 46 commits, 39 ms script and 62 ms style; a pointer sweep is 32 ms script and 74 ms style over 161 recalcs; six charts draw in with 65 ms script and 241 ms style. Style dominates, so moving the tween out of React state saves little script; the per-frame `d` attribute writes are the cost.

**Measured and dropped:** W7.3 grammars on demand saves 19 KB gzip (all 29 grammars 39 KB, `core` with `tsx`, `json`, `bash`, `diff` and `markdown` 20 KB), but a block in a lazy language (Python, Go, Rust, common in replies) would first paint as plain text, which is a visual change. W7.2: re-highlighting an open fence costs 182 ms over an 8,000-character `tsx` block streamed 100 characters at a time, about 2.3 ms a token on average and 4.5 ms at the end, unthrottled; anything cheaper shows an uncoloured tail for a moment. Both need a decision on what may change on screen before they are built. W5.3: a Checkbox mark mounted on first check would mount already checked and skip its draw-in, and a select-all would pop marks in rather than draw them; dropped.

**Behaviour that follows the parts more strictly now** (in the changelog): a bare `<input>` in an Input Group gets no addon spacing; a foreign `role="checkbox"` in a horizontal Field gets no 1px nudge; an App Nav icon with its own opacity shows at full opacity at rest; in a linked Card a control with its own `position` or `z-index` keeps it.

**Found, not fixed:** the native `Markdown` never passes `isStreaming` to its nodes, so the streaming caret never shows on native (a visual change, so left).

**Checks run on the uncommitted work:** `bun run check`, `bun run test` (5,447 web tests), `bun run registry:build`, `bun run test:parity`, `native:parity` (clean), the `demos/react-native` typecheck, `bun run perf --compare` on Base UI.

**Not done:** P0.3 and P0.5 to P0.8; W1.2 to W1.8; W2.5, W2.10; W3.8 to W3.12; W4.1 (the shared model), W4.3 to W4.9; W5.2, W5.4, W5.7 to W5.9, W5.11; W6; W7.2 to W7.5; W8; N1, N2, N4 to N7, N9, N10, and File Upload's context in N8. The heavy mounts from the demo triage (Heat Calendar 1,846 ms at 4x throttle, Event Calendar, Status Bar, Kanban, Canvas, Calendar; the Data Table demo timed out) are unexamined.

**Next:** W7.3 grammars on demand and W7.2 code while streaming, then W5.3 and W3.9, then the native workstreams on a device.

## Status (2026-12-11)

The previous pass landed in `5ba1c04f`. The registry now uses Base UI and has retired Radix and React Aria. This performance pass targets Base UI and React Native, and web components in the shared tree keep their existing registry contract.

- **File Tree (W4.6).** From 200 visible entries, a scrolling tree renders a viewport window and keeps the roving tab stop and selected row mounted. The Base UI benchmark covers 5,000 entries, arrow selection, Home, End, ARIA positions and row alignment inside a scaled surface. At 4× CPU throttle, mount dropped from about 25,000 DOM nodes to 116 and style work from 1,385 ms to 11 ms. Ten arrow selections went from 894 ms to 45 ms of script and from 50,000 icon renders to zero. TanStack Virtual and the windowing code add 12.2 KiB gzip to the standalone File Tree fixture bundle.
- **Chart reveals (W6.2).** Heat Calendar and Status Bar write each reveal frame to their SVG marks. The heavy-demo benchmark measured 42 to 2 React commits for Heat Calendar and 46 to 2 for Status Bar. Data morphs still use the existing tween path.
- **Controllers and repeated work.** Kanban groups swimlanes once per data change and shares the logic between web and native. Canvas retains its selection through graph movement and preserves literal IDs. Event Calendar reuses grid configuration and menu handlers. Multi Select batches chip measurements and writes. Calendar forwards each dropdown selection through one hidden option. Test Results and Todo List reuse summaries, and the web media players reuse the browser's buffered ranges and skip identical style writes.
- **Event Calendar painting and panning (W1.5, W1.7).** The dark docs preview partially painted in Chromium at 2× pixel density with only 23 blurred chips. The web style uses the existing surface tint at every event count. Sideways panning updates the three column rows directly. Across 36 frames, the Base UI benchmark went from 39,960 element restyles to 108 and from 495 ms to 9 ms of style work. The separate loader trace with 353 mounted chips went from about 2.5 seconds to 7 ms of style work.
- **Native benchmark (P0.3, partial).** An opt-in screen measures first layout, JS frame gaps and React commits where profiling is enabled. It covers 200 buttons, 1,000 Kanban cards, 1,000 files and a slider gesture. File Upload's context (N8) is memoized and press feedback reads its tokens in one subscription. Native Fluid Hover batches its measurement snapshots (N6). Release runs and UI-thread measurements on physical Android and iOS are still open.
- **React package size (P0.6).** `bun run --cwd apps/web react:size` measures each JavaScript export with its runtime dependencies beyond React and React DOM. CI runs it after building the React package. The checked-in baseline allows 5% growth in minified and gzipped bytes.
- **Heavy demos.** The Base UI benchmark mounts Heat Calendar, Event Calendar, Status Bar, Kanban, Canvas, Calendar and Data Table successfully. The remaining work includes CSS isolation, the other scroll windows, the controller and animation work beyond the changes above, popup chunks, compiler coverage, and the remaining native workstreams.
