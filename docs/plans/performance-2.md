# Performance 2: frame budget, motion modes and network

Status: planning

## Goal and scope

Every Fabricator UI component holds the display's frame rate while it moves, does no work while it sits still or off screen, honours the OS reduced-motion setting the same way on web and native, and costs little to load on a slow or metered connection. The frontend is never the bottleneck: a screen built from our components keeps 60 fps on the device floor and 120 fps where the display offers it.

This plan follows [`component-performance.md`](component-performance.md) (2026-12-10 to 12-11), which cut render work (Fluid Hover hit-testing, tracked stores, incremental Markdown, the File Tree and Combobox windows, Spinner). Its open items are carried into this plan's checklist. When this plan is approved, the old plan is marked superseded. This plan adds three areas the old one left out:

1. **Motion on the compositor.** Animations that run on the GPU without main-thread work per frame.
2. **Motion modes.** One reduced-motion policy for web, native and HTML, with an app override.
3. **Network.** Lazy code, media loading rules and a shared lite-mode signal.

**In scope:** the components and the shared code they run on. That means `bases/base/ui`, `fabricator/shared/{ui,lib,hooks}`, the style maps, the foundations (`motion.ts`, `loader.ts`, `scroll-fade.ts`, `foundations.ts`), `FabricatorRoot` on web and native, `native/{ui,lib}`, the packages' build, `packages/setup` defaults, the perf bench and CI.

**Out of scope:** the website's own pages beyond the docs-page fixture, app-level data fetching and caching, and Data Table internals (they have their own plan).

### What "10x" means here

"10x faster" has no single number. After the December pass, most interactive paths already commit once or not at all. The cost that remains sits in three places: the browser's style and paint work, motion that runs on the main thread, and native controls that do work while at rest. The plan commits to a scorecard (below) where each row has today's figure and a target. Most targets are 10x or better. Where 10x means nothing (0 commits today), the target is to stay at 0 under a CI gate.

Today's figures were taken on 2026-12-20 with `bun run perf page scroll heavy-demos blueprint charts --throttle 4` on Base UI. The machine's load average was 7 to 10, so the counts can be trusted and the milliseconds can only rank scenarios. The baseline is rerun on an idle machine in the first checklist step.

| Scenario (web unless noted)                                   | Today                                        | Target                                       |
| ------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------- |
| Docs-page fixture (86 demos): insert one element              | 814 of 3,217 elements restyled, ~75 ms style | ≤ 80 elements, ≤ 8 ms                        |
| Docs-page fixture: mount                                      | 1,243 ms script, 2,302 ms style              | ≤ 600 ms script, ≤ 450 ms style              |
| Line chart draw-in                                            | 46 commits, 158 ms script                    | 2 commits, ≤ 30 ms                           |
| Line chart pointer sweep                                      | 44 commits, 167 ms style                     | 0 plot commits, ≤ 20 ms style                |
| Dashboard of six charts drawing in                            | 39 commits, 480 ms style                     | ≤ 12 commits, ≤ 60 ms style                  |
| Blueprint: 11 sketches playing                                | 887 ms script, worst frame 49.9 ms           | ≤ 90 ms script, no frame over 16.7 ms        |
| Heat Calendar mount                                           | 277 ms script, 265 ms style                  | ≤ 60 ms each                                 |
| Data Table mount                                              | 279 ms script, 403 ms style                  | ≤ 80 ms script, ≤ 80 ms style                |
| Sidebar collapse, App Shell beside it                         | Layout of the whole shell on every frame     | 0 layouts per frame; 1 at start and 1 at end |
| Ambient components off screen or in a hidden tab              | Some keep running (Bot Face, Signal Map, …)  | 0 frame callbacks, 0 paints                  |
| Streaming Markdown reveal                                     | One React render of the message per frame    | Tail block only, ≤ 2 ms script per frame     |
| Cold load on Slow 4G: Data Table page with filters            | Filter popups ship in the first chunk        | Popup code loads on intent, initial JS −30%  |
| Native: 200 Buttons mount (release build)                     | Measured in the first checklist step         | 0 animated nodes, 1 token read per scope     |
| Native: gesture drag (Resizable, Color Picker, Attachment, …) | 11 gestures run on the JS thread             | UI thread only, 1 commit at the end          |
| Native: animation fixtures on the device floor                | Not measured on devices yet                  | ≤ 1% dropped frames, no frame over 2× budget |

## Decisions

Chosen on 2026-12-20.

| #   | Decision               | Choice                                                                                                                                                                                                                                          |
| --- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Visual-change policy   | **Same look, frames may vary.** Resting states stay pixel-identical. In-between frames may differ when a side-by-side film reads as the same motion.                                                                                            |
| 2   | Network scope          | **Bytes and an adaptive lite mode.** Lazy code, media loading rules and a shared `data-network="lite"` signal.                                                                                                                                  |
| 3   | Reduced-motion meaning | **Strict.** The OS setting behaves like `data-motion="off"` everywhere: every transition and animation is instant, fades included. Apps that want it without the OS setting already have `motion: "off"`, so the theme contract doesn't change. |
| 4   | Device floor           | **iPhone 15 and a mid-range Android, at 60 fps.** The iPhone 15 has a 60 Hz display, so 120 fps is checked on web on a ProMotion Mac only; a 120 Hz phone stays unverified.                                                                     |
| 5   | Reduced transparency   | **Honoured.** `prefers-reduced-transparency` and the iOS and Android settings turn backdrop blur into a solid tint, which is also the cheapest paint.                                                                                           |

Decided from the evidence, so no question was needed:

- The old plan's open items move into this plan, and the old plan becomes history.
- The gates count work (commits, restyled elements, layouts, frame callbacks, nodes, bytes). Milliseconds are only compared against HEAD in the same session.
- The library will not lower its own quality automatically when it measures dropped frames. A look that changes mid-session from a frame-rate probe would flicker and confuse users. Lite mode comes only from explicit signals.

## Expected behavior

### People using an app built with Fabricator UI

- **Motion holds the frame rate.** Opening a menu, collapsing the sidebar, expanding an accordion, dismissing a toast and dragging a slider play at the display's rate on the device floor, including while the page streams a chat reply.
- **Nothing runs unseen.** Ambient motion stops when it is off screen, when the tab or app is in the background, and when the window is hidden. That covers loaders, shimmer, Bot Face, Signal Map, the Instrument Dial in live mode, Text Motion loops, the Image Generation drift and the Blueprint trace. Each resumes where it left off.
- **Reduce Motion** (macOS, iOS, Android, Windows) makes the library still, as `data-motion="off"` does today. Popups, dialogs, sheets, toasts and disclosures appear and leave at once, with no fade. Hover colour changes snap. The Fluid Hover highlight jumps. Infinite loops, autoplay, smooth scrolling, staggered entrances, chart reveals, the Markdown character reveal and Text Motion show their final state. The same rules hold on web and native.
- **Loading indicators are the one exception.** Spinner, the progress sweep and the Blueprint trace are essential motion under WCAG 2.3.3, because a still spinner looks frozen, so they keep moving. They follow the platforms, where activity indicators keep spinning under Reduce Motion.
- **Reduced transparency** draws popups, sheets, edge blur and translucent bars with a solid tint.
- **On a slow or metered connection** (lite mode):
  - Video and audio players fetch nothing until the user presses play: no autoplay and no preload.
  - Images below the fold wait until they are near the viewport.
  - Hover and focus stop prefetching popup code.
  - Decorative loops are paused.
  - Syntax grammars load only for a language that is on screen.
  - The layout is identical to full mode. Only network use and decorative motion change.

### App developers

- Under the OS setting, the theme's `motion` value behaves as `off`. An app that wants stillness regardless of the OS already sets `motion: "off"`. This is a behaviour change from "reduce keeps fades", so it gets its own changelog entry.
- `FabricatorRoot` accepts `network="auto" | "full" | "lite"` as an environment prop. It defaults to the system's signals, so existing apps change nothing.
- `useMotionPolicy()` and `useNetwork()` (web and native) return `{ still, reduced, transparency, hidden }` and `{ lite, effectiveType, saveData, expensive }` from one shared store, so app code can follow the same rules.
- Components gain optional props only: `loading`, `fetchPriority`, `width`/`height` and `placeholder` on image-bearing parts, and `preload` on players. Nothing is renamed (contract 1).
- `@fabricator-ui/react` splits popup and engine code into chunks that a bundler loads on demand. The export names stay the same.

### Contributors

- `bun run perf` prints the scorecard. CI fails a pull request whose counted metrics regress past the committed baseline. Today the docs-page restyle gate already fails on HEAD (814 restyled against a limit of 459), and nothing in CI runs it.
- Static guards fail a style map that transitions a layout property outside an allow list, a component that calls `matchMedia('(prefers-reduced-motion…')` itself, and a frame loop outside the scheduler.

## Technical approach

### Measure what users feel

The bench (`apps/web/registry/fabricator/__tests__/perf/`) already reports commits, restyles, layouts, frame p95 and long frames. It gains:

- **Frame quality per motion scenario.** A trace with the `disabled-by-default-devtools.timeline.frame` and `benchmark` categories gives the main-thread and compositor work per frame, dropped frames and long animation frames (`PerformanceObserver('long-animation-frame')`). The new metrics are `droppedPct`, `mainMsPerFrame` and `layoutsPerFrame`.
- **Emulation runs.** `Emulation.setEmulatedMedia` runs each scenario a second time with `prefers-reduced-motion: reduce` and `prefers-reduced-transparency: reduce`. Under reduce, any animation or transition with a duration above 0 fails the run, except the loading indicators.
- **Network profiles.** `Network.emulateNetworkConditions` (Slow 4G at 400 ms RTT and 1.6 Mbps; 3G) with the cache disabled and `Save-Data: on`, against a production build of the React explorer (`demos/react`). It records bytes before the first interaction, LCP, CLS and the time from opening a popup to its content.
- **Production builds only.** Development React runs 3 to 10 times slower and misled earlier measurements.
- **CI.** Counted metrics run on every pull request that touches `apps/web/registry/**`, compared with the committed baseline. Milliseconds run on demand and before a release.
- **Native.** The existing `demos/react-native/src/performance/performance-screen.tsx` gains motion fixtures (a sidebar collapse, an accordion, a toast stack, a list fling, each ambient component, 200 Buttons). It runs in release builds on the device floor. Android uses Perfetto `FrameTimeline` and `dumpsys gfxinfo framestats`; iOS uses the Instruments Animation Hitches template. Simulators only rank scenarios.

### One motion policy, read once

Today 36 `matchMedia('(prefers-reduced-motion…')` calls sit in 31 web files, most read once and go stale, and 5 subscribe once per instance. Native mixes `useReducedMotion()` with 49 `ReduceMotion.Never` uses. This approach replaces all of them:

- **`shared/lib/motion-policy.ts`**, pure and tested: one external store per document. It holds `reduced` (the OS setting), `still` (reduced, `data-motion="off"` or `--motion-scale: 0` at the root), `transparency`, `hidden` (`visibilitychange` and the page lifecycle `freeze` event) and `lite` (see Network). One listener per signal for the whole document. `useMotionPolicy()` uses `useSyncExternalStore`. A scoped `data-motion` still resolves per element through the existing token read, which happens once when an animation starts.
- **Reduce becomes off in CSS.** The block at `foundations.ts:162` (9 custom properties set with `!important` on every element) is replaced by the `off` tokens (`STILL` in `motion.ts`) on `:root`, inside `@media (prefers-reduced-motion: reduce)`, with `!important` so a scoped `data-motion` speed can't undo it. `--motion-scale: 0` already zeroes every role's duration. These still need their own fix:
  - Animations that don't read `--motion-scale`: Tailwind's `animate-pulse` and `animate-spin`, the keyframes in style maps, Base UI's `data-instant`-less transitions and inline WAAPI calls. Each is found by the reduced-motion bench run and fixed.
  - The loading indicators, which are kept on purpose and opt out with a `motion-essential` marker that the bench run recognises.
  - The `motion-reduce:` and `motion-safe:` classes in style maps. They keep working, but the ones that only dropped travel become dead code and are removed.
- **Native:** `native/lib/motion-policy.ts` combines Reanimated's `useReducedMotion`, `--motion-scale`, `AppState` and screen focus into one context value. Under reduce, `useMotion` reports `isOff` and `useMotionSprings` returns `null`, so every caller's existing off path runs. The 49 `ReduceMotion.Never` uses, which kept the fade, become `ReduceMotion.System`, except in the Spinner and the skeleton loaders. Attachment's zoom and pan settle (`native/ui/attachment.tsx:912`) gets the off path too, with a test.
- **Off-screen pause.** One shared `IntersectionObserver` on web. On native, the policy's visibility combines screen focus with a viewport check made once per layout and scroll stop. Every ambient animation subscribes by element.

### Motion on the compositor (web)

The rule, added to COMPONENTS.md: motion animates `transform`, `opacity` or `filter` on an element that moves alone. Animating a property that triggers layout or paint needs an entry in an allow list with its reason. The audit counted 250 `transition-[…]` lists: 73 include layout properties, 43 box-shadow and 24 filter, clip-path, mask or radius. Six use `transition-all`.

| Component                           | Today                                                                                                                                                                 | Change                                                                                                                                                                                                                                         |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sidebar and App Shell collapse      | `width`, `left/right/padding` (`sidebar.css:7,11`), each row's `width,height,padding` (`:182`), shell `width,margin,border-width` (`app-shell.css:221`)               | FLIP: commit the final layout once, then play the panel and content as transforms (the panel translates, rows clip under a counter-scaled mask), or use a same-document View Transition where supported. Rows lose their own size transitions. |
| Accordion, Collapsible              | `height` keyframes (`accordion.css:43`), margin and radius per item (`:23`)                                                                                           | The content animates `clip-path: inset()` plus a translate, and the siblings below are FLIPped. The bounce stays on the transform.                                                                                                             |
| Toast stack                         | `width,height` (`toast.css:14,86`), `clip-path` (`:23,97`)                                                                                                            | The stack height jumps once; toasts move by `translate` and `scale`.                                                                                                                                                                           |
| Progress and 9 meters               | `transition-all` on `width` (`progress.tsx:47`); width in Segmented Meter, Test Results, Context Window, Artifact, Properties, Questionnaire, Todo List, Model Picker | `scaleX` with `transform-origin: inline-start`. Rounded ends use a non-scaled cap element.                                                                                                                                                     |
| Slider, media scrubbers             | Thumb and range by `left`/`width` (`slider.css:12,23,39`; `audio-player.tsx:1006`, `video-player.tsx:1212`)                                                           | Write `translate` and `scaleX`. Base UI's inline positions are overridden with a transform where the primitive allows; otherwise the visible thumb is a transformed child.                                                                     |
| Navigation Menu, Bottom Nav         | Popup `top/left/width/height` (`navigation-menu.css:50`); `grid-template-columns`, `flex-grow` (`bottom-nav.css:32,98,152`)                                           | The popup animates size with FLIP on a clipped wrapper. Bottom Nav slots translate.                                                                                                                                                            |
| Image Compare                       | Each frame writes `clip-path: path()`, `left`, `d`, then `getComputedStyle` (`image-compare.tsx:105-137`)                                                             | An `overflow: clip` wrapper translates and the image counter-translates. The motion scale is read once on pointer down.                                                                                                                        |
| Text Motion                         | Each piece animates `filter`, `clip-path` and perspective (`text-motion.tsx:43`); `color` loops (`:87,121`)                                                           | Opacity and transform per piece. Blur stays only on the `smooth` speed and is capped at 40 pieces. The colour loop becomes an opacity crossfade between two layers.                                                                            |
| Shimmer, Blueprint trace, skeletons | `background-position` on clipped text, repainting forever (`motion.ts:593`, 17 uses); conic mask with `@property` angles (`skeleton.css:19`)                          | These are paint-bound by nature. They pause off screen and in hidden tabs, at most 8 shimmers run at once, `animate-pulse` follows `--motion-scale`, and `off` stops them.                                                                     |
| Scroll fade                         | `mask-image` driven per scroll frame by `animation-timeline: scroll()` (`scroll-fade.ts:150`, 18 style maps)                                                          | Toggle each edge with `@container scroll-state(scrollable: …)` (Chrome 133+), so the mask repaints only when an edge appears or goes. Other browsers keep today's path.                                                                        |
| Box-shadow on repeated items        | 43 lists transition `box-shadow`                                                                                                                                      | Items that repeat (cards in grids, rows, chips) move the target shadow to a pseudo-element and fade its opacity. Single controls keep theirs.                                                                                                  |
| Sidebar badges                      | `font-weight`, `font-variation-settings` transitions (`sidebar.css:226`)                                                                                              | The change is instant, which is allowed under decision 1.                                                                                                                                                                                      |

Springs that only start and land already compile to CSS `linear()` (`ease-<name>-spring`). Interruptible motion that rAF springs drive today (the Fluid Hover edges, Morph Island) is measured first. If its frame work exceeds 1 ms at 4x CPU throttle, it moves to WAAPI with a `linear()` easing that is re-sampled on retarget from the current velocity (`spring-model.ts`), so the compositor runs it. If not, it stays.

### JavaScript animation without React per frame

`shared/lib/frame-scheduler.ts` (item W6.1 in the old plan) gives the library one `requestAnimationFrame` loop. Each frame runs all reads first, then all writes. The loop stops when nothing is subscribed, and a subscriber tied to an element pauses through the motion policy's visibility. Components move onto it in this order:

| Component                                    | Problem                                                                                                                                                                    | Fix                                                                                                                                                      |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signal Map                                   | `setNow` and `setSignals` on every frame re-render the map (`signal-map.tsx:296-310`)                                                                                      | Signals are drawn by direct writes or a canvas layer; React renders when the signal set changes.                                                         |
| Instrument Dial                              | `setNeedle` every frame; in live mode it stops when the tab is hidden and never resumes (`instrument-dial.tsx:186`)                                                        | Writes the needle's transform; the scheduler resumes it on `visibilitychange`. The resume bug is fixed first with a regression test.                     |
| Bot Face                                     | Writes two `d` values and three transforms every frame at rest; observes every ancestor's attributes; reads rects on every window pointermove (`bot-face.tsx:152,262,286`) | Idles at rest (blinks on a timer), observes only its theme scope, caches its rect on pointer enter.                                                      |
| Markdown reveal                              | `setShown` every frame while streaming (`markdown-stream.ts:298`)                                                                                                          | Settled blocks are memoized and the reveal is capped at the display rate. Under reduce it shows text as it arrives.                                      |
| Particle Chart                               | `setShown` per frame while grains move (`particle-chart.tsx:299`)                                                                                                          | Draws by direct writes; React renders at the start and end.                                                                                              |
| Chain of Thought, Tool Call, Todo List       | `scrollHeight` read on every render (`chain-of-thought.tsx:779`); two forced layouts and a WAAPI height animation per chunk (`tool-call.tsx:793`, `todo-list.tsx:300`)     | Measures through a `ResizeObserver` and animates once per settle (at most one per 150 ms) as a transform.                                                |
| Data Table column drag                       | Each frame calls `querySelectorAll` and `getBoundingClientRect` on every header after a `scrollLeft` write (`data-table.tsx:1675`)                                         | Header rects are cached on pointer down; the loop runs only while the pointer moves or the table auto-scrolls.                                           |
| Charts (line, area, bars, dashboard)         | Reveal and morph still commit about 45 times; hover sweeps commit about 40 times                                                                                           | Applies W6.2, already done for Heat Calendar and Status Bar, to `chart-kit`: frame writes to marks plus a hover inspector layer that reads from a store. |
| Chat Input voice level, Text Motion scramble | Writes every frame even when the value hasn't changed                                                                                                                      | Skips the write when the value is equal.                                                                                                                 |

### Style invalidation and containment (web)

The docs-page fixture now restyles 814 elements per insert, above the 459 its own check allows, and nothing in CI runs that check. The `rules` fixture pinpoints which rules cause it. The suspects are rules added since 2026-12-11:

- `sibling-index()` and `sibling-count()` in `motion-stagger` (tree-counting functions restyle siblings on every insert)
- Label's `has-[~:is(…)]` rules
- edge-blur and scroll-fade selectors
- universal `**:` and `*:` variants (about 150)

Old-plan items W1.2 to W1.8 finish here. Repeated parts get `content-visibility: auto` with an intrinsic size, and popups, cards and chart plots get `contain: layout style`.

### Network

**Bytes.** No component loads anything lazily today (0 dynamic imports). The heavy exports are large: Properties 289 KB gzip, Event Calendar 281, Kanban 231, Data Table 230, Canvas 223, File Diff 203, Citation 182 and File Tree 168.

- Popup content loads on intent behind `React.lazy` and the popup's own skeleton, with a preload on pointer enter and on focus. That covers Data Table filter editors, Property Controls (Calendar, Command, Color Picker), Event Calendar's Date Picker, Chat Input menus and Editor's floating toolbar.
- Engines (`@xyflow/react`, `@fullcalendar`, dagre, d3) split from the frame around them.
- Syntax grammars load on demand. Old-plan item W7.3 was dropped for being a visual change; decision 1 allows it now. The block reserves its final size and shows plain text in the same font for at most one frame on a warm cache.
- Citation (182 KB) is checked for why it pulls Markdown and syntax highlighting into a popover.
- The `react:size` baseline adds an initial-chunk budget per export, separate from lazy chunks.

**Media.** Web has 23 `<img>` sites, 4 with `loading="lazy"`, and none with intrinsic size or `fetchpriority`. Every image-bearing part gets:

- intrinsic `width` and `height`, or `aspect-ratio`, against layout shift
- `loading="lazy"` and `decoding="async"` by default
- `fetchPriority` and `loading` props passed through
- an optional `placeholder` (a colour or a data URL)

Native has about 22 React Native `Image` sites. They move to `expo-image`, which brings caching, decoding off the main thread, `recyclingKey` in lists and placeholders. That reason was already recorded in old-plan item N9.

**Fonts.** The packages load Fontsource variable fonts; Inter uses the optical-size axis file. The plan measures their bytes, adds metric-matched fallbacks (`size-adjust`, `ascent-override`) so a late font doesn't shift text, and in lite mode loads the `wght`-only file in place of the optical-size one.

**Lite mode** (decision 2). `FabricatorRoot` writes `data-network="lite"` from these signals:

- **Web:** `navigator.connection.saveData`, or `effectiveType` of `slow-2g`, `2g` or `3g`. This is Chromium only, so Safari and Firefox stay full unless the app passes `network="lite"`. A server that reads the `Save-Data` header can set it before hydration.
- **Native:** the connection is expensive or constrained (iOS Low Data Mode, Android Data Saver). _Unverified:_ which of `expo-network` and `@react-native-community/netinfo` exposes "constrained" on SDK 58. The library adds whichever does, as an optional peer; without it, native lite mode comes only from the app.
- **Components respond:** players use `preload="none"` and no autoplay; images are lazy everywhere except those marked high priority; popups don't prefetch; decorative loops pause; grammars and engines load on view. The layout doesn't change.

### React Native

Old-plan items N1, N2, N4, N5, N7 and N9 carry over, together with what the motion audit found.

**Already planned:**

- **Tokens once per scope (N1):** 241 `useCSSVariable` calls in the native tree are replaced by one frozen tokens object per density or motion scope.
- **Static at rest (N2):** press layers mount on first press, there is no state for the press, and the Checkbox mark mounts on first check (allowed by decision 1).

**From the motion audit:**

- **Gestures on the UI thread.** 11 gestures use `.runOnJS(true)`:
  - Attachment pinch and pan (`attachment.tsx:942,973`; its comment says "UI thread")
  - Resizable (`setLayout` on every update, `resizable.tsx:249`)
  - the audio and video scrubbers
  - Color Picker, Rating, Preview Rail, Model Picker

  They become worklets that report to JS on start, on a threshold crossing and on end. Six per-update `runOnJS` calls (Image Compare, Chart Kit, Canvas Engine, Canvas Node ×2, Kanban drag) follow the same rule.

- **Layout props in animated styles.** About 25 `useAnimatedStyle` calls animate width, height or margins: Morph Island, App Shell, Sidebar, Toast, Collapsible, Accordion, Switch, Bottom Nav, Slide to Confirm, Hold Button, Model Picker, Carousel, Segmented Meter and Video Player. Each moves to transforms where the layout allows. Where it doesn't, the animation runs once on the UI thread with a commit at the end.
- **Frame callbacks and loops.** Image Compare's `useFrameCallback` never stops (`native/ui/image-compare.tsx:150`). Bot Face writes `d` at rest and has no off-screen pause. The 10 `withRepeat` loops don't pause off screen. All follow the native motion policy's visibility.
- **Layout transitions on streamed rows.** Tool Call (one per chunk), File Diff (`entering` per row while streaming), Todo List, Command and Multi-Select. These animate only rows the user added, never rows a stream added.
- **Lists (N4).** LegendList recycling turns on, rows are memoized, Kanban gets a stable `extraData`, and the Table measures once (N5).
- **Reanimated CSS transitions** for plain state changes (a switch thumb, a badge), which are declarative and run on the UI thread. _Unverified:_ which Reanimated 4.8 static feature flags speed up non-layout prop updates (for example, synchronous UI prop updates). They are checked against the 4.8.1 docs before `packages/setup` recommends them.

### Setup defaults and docs

- `packages/setup` turns on these defaults where the template supports them, each checked in `packages/tests`:
  - the React Compiler (old-plan item P0.5's skip report decides which files to fix first)
  - the `cn` build plugin
  - Next's `optimizePackageImports` for icons
- `COMPONENTS.md` gains a Performance section (the compositor rule, the motion policy, the scheduler, `content-visibility`, lite mode, the gates). Its Motion section adds reduce and lite behaviour per role.
- `docs/THEME.md` documents that the OS reduce setting behaves as `motion: "off"`, and documents the `network` environment prop. The look fields don't change, so contract 11 holds without a new field.
- The "reduced motion keeps fades" rule is rewritten in `COMPONENTS.md` (Motion), `docs/STYLES.md`, the comment in `foundations.ts` and the website's accessibility notes. It is a user-visible behaviour change, so it gets its own changelog line.
- `docs/PLATFORMS.md` covers native policy and gestures. `DESIGN.md` gets one line on lite mode.

## Implementation

Measurement comes first because it orders everything after it. Within each group the web change lands first, then native in the same pull request or as a dated parity exception (contract 9).

- [ ] **Baseline and gates**
  - [ ] Mark `component-performance.md` superseded, linking here; copy its open items' IDs into this checklist's notes.
  - [ ] Rerun the full bench on an idle machine against a production build; replace the scorecard's "Today" column; commit the JSON under `__tests__/perf/baseline/`.
  - [ ] Add frame metrics (`droppedPct`, `mainMsPerFrame`, `layoutsPerFrame`, LoAF) to `harness.mjs`, with a test fixture that asserts a known-janky animation reports drops.
  - [ ] Add `--reduced-motion`, `--reduced-transparency` and `--network slow4g|3g --save-data` runs; add a reduced-motion assertion that no transform animation runs outside fades.
  - [ ] Add a Slow 4G cold-load scenario against `demos/react` production build: bytes before interaction, LCP, CLS, popup-open-to-content.
  - [ ] Run counted perf gates in CI for registry changes (`.github/workflows/ci.yml`); the docs-page restyle gate stays red until the style-invalidation group lands, so it starts as a tracked allowed failure with this plan's link.
  - [ ] Static guards: `motion-property-usage.test.ts` (layout/paint transitions need an allow-list entry), `reduced-motion-source.test.ts` (no direct `matchMedia('(prefers-reduced-motion…')` outside the policy), `frame-loop-usage.test.ts` (no `requestAnimationFrame` outside the scheduler), each starting from today's offenders.
  - [ ] Native: add motion fixtures and a 200-Button mount to the performance screen; record release-build numbers on the device floor (Perfetto, Instruments) into the baseline.
- [ ] **Motion policy**
  - [ ] Write `motion-policy.ts` tests first (OS reduce, app override, `off`, hidden, lite, transparency), then the store and `useMotionPolicy()`.
  - [ ] Add the reduced-motion bench run's assertion first (no duration above 0 except `motion-essential`) and record today's failures.
  - [ ] Replace the reduce block at `foundations.ts:162` with the `off` tokens on `:root` under `prefers-reduced-motion: reduce`, beating scoped speeds; add `motion-essential` to Spinner, the progress sweep and the Blueprint trace; check the HTML kit gets the same foundations CSS.
  - [ ] Make every animation that ignores `--motion-scale` follow it (`animate-pulse`, `animate-spin` at `toast.tsx:220` and `sonner.tsx:113`, style-map keyframes, WAAPI calls); remove `motion-reduce:` and `motion-safe:` classes that only dropped travel.
  - [ ] Move the 36 web `matchMedia` reads and 5 per-instance listeners onto the policy; make the smooth scrolls instant when still (`citation.tsx:413`, `file-upload.tsx:775,1289,1291`, `thread.tsx:1796`); the Markdown reveal, Text Motion and chart reveals show their final state.
  - [ ] Native `motion-policy`: reduce reports `isOff`; `ReduceMotion.Never` becomes `System` outside the loaders; Attachment's settle gets the off path with a test; route the 10 `withRepeat` loops and 5 frame callbacks through visibility.
  - [ ] Reduced transparency: `prefers-reduced-transparency` on web and the OS settings on native (iOS Reduce Transparency, Android's reduce-blur setting where exposed) turn every `backdrop-filter`/`BlurView` into its surface tint.
- [ ] **Scheduler and JS animation**
  - [ ] Instrument Dial: regression test for resume after a hidden tab, then fix.
  - [ ] `frame-scheduler.ts` with tests (read/write order, idle stop, element visibility pause).
  - [ ] Move Signal Map, Instrument Dial, Bot Face, Particle Chart, Markdown reveal, Image Compare, Text Motion, Chat Input voice level onto it, each with its fixture before and after.
  - [ ] Chain of Thought, Tool Call, Todo List: measure by `ResizeObserver`, animate per settle.
  - [ ] Data Table column drag: cached header rects, loop only while moving.
  - [ ] Chart Kit: frame writes for reveal and morph, store-driven hover inspector (line, area, bars, dashboard fixtures).
- [ ] **Compositor motion (web)**, each with a film before and after for the decision-1 review
  - [ ] Progress and the nine meters to `scaleX`; remove the six `transition-all`.
  - [ ] Slider and media scrubbers to transforms.
  - [ ] Toast stack to transforms.
  - [ ] Accordion and Collapsible to clip and FLIP.
  - [ ] Sidebar and App Shell collapse to FLIP or View Transition; remove row size transitions.
  - [ ] Navigation Menu and Bottom Nav.
  - [ ] Image Compare wrapper translate.
  - [ ] Text Motion pieces to opacity and transform; blur only on `smooth`, capped.
  - [ ] Shimmer, Blueprint trace and skeleton pulse: off-screen pause, concurrency cap, `off` and `--motion-scale` honoured.
  - [ ] Scroll fade by `scroll-state()` with today's path as fallback.
  - [ ] Box-shadow on repeated items to pseudo-element opacity.
  - [ ] Measure Fluid Hover and Morph Island frame work; move to WAAPI `linear()` springs only if over 1 ms per frame at 4x throttle.
- [ ] **Style invalidation (web)**
  - [ ] Find the rules behind the 814-element restyle with the `rules` fixture; rewrite them; the docs-page gate turns green and becomes required.
  - [ ] W1.2 to W1.8: subject-position `has-*` on rows, universal variants, inherited-property transitions above leaves, live values in inherited custom properties, `content-visibility` on repeated parts, `contain` on popups, cards and plots.
- [ ] **Rendering carry-over (web)**
  - [ ] W3.8 to W3.12: registration without second renders, stable controllers (Kanban, Event Calendar, Canvas), Editor serialization on idle, `memo` on repeated parts, mount second renders.
  - [ ] W4.3 to W4.9: Command windowing, Select `content-visibility`, closed sidebar branches unmount, Test Results, Todo List, File Diff and Syntax Highlight windows, Calendar year list, Message Scroller windowed mode.
  - [ ] W5.4, W5.7 to W5.9, W5.11: Avatar, per-instance observers, Intl out of render, chip presence, pointer handlers.
  - [ ] W7.2, W7.4, W7.5: code while streaming (allowed by decision 1), windowed lines, chat parts memoized per message.
- [ ] **Network**
  - [ ] Image-bearing parts: intrinsic size, lazy, async decoding, pass-through `fetchPriority`/`loading`, optional `placeholder`; layout-shift check on Slow 4G.
  - [ ] Popup content lazy with intent preload (Data Table filters, Property Controls, Event Calendar date picker, Chat Input menus, Editor toolbar); engines split.
  - [ ] Grammars on demand with reserved size; investigate Citation's 182 KB.
  - [ ] `react:size` initial-chunk budgets; package build emits split chunks.
  - [ ] Fonts: byte measurement, metric-matched fallbacks, `wght`-only file in lite mode.
  - [ ] `useNetwork()` store, `data-network` on `FabricatorRoot` (web, native, HTML), the `network` prop; lite behaviours in players, images, popups, loops, grammars, with tests per behaviour.
  - [ ] Native: verify which network module exposes constrained/expensive on SDK 58; add it as optional peer; `expo-image` across the ~22 `Image` sites.
- [ ] **React Native**
  - [ ] N1 tokens per scope; N2 static at rest (press layers, no press state, Checkbox mark on first check, flatten providers).
  - [ ] The 11 JS-thread gestures and 6 per-update `runOnJS` calls to worklets.
  - [ ] Layout-prop animated styles to transforms where layout allows.
  - [ ] Image Compare frame callback stops; Bot Face idles and pauses off screen.
  - [ ] Layout transitions only for user-added rows; File Diff and Tool Call stop animating streamed rows.
  - [ ] N4 lists (recycling, memo rows, Kanban `extraData`), N5 Table measure once.
  - [ ] Reanimated CSS transitions for plain state changes; check 4.8.1 feature flags and record the setup recommendation.
- [ ] **Defaults, docs and release notes**
  - [ ] `packages/setup` defaults (React Compiler, `cn` build plugin, `optimizePackageImports`) verified in `packages/tests`.
  - [ ] `COMPONENTS.md` Performance section and Motion updates; `docs/THEME.md`, `docs/PLATFORMS.md`, `DESIGN.md`, `docs/STYLES.md` motion rules; `registry/native/README.md`.
  - [ ] `unreleased.mdx` Performance section with each touched component in `updated`; `bun run native:differences` if native docs change.
  - [ ] Rerun the whole scorecard on an idle machine and on devices; fill the "After" column in this plan.
  - [ ] Run the project checks listed in the Definition of Done.

## Acceptance Criteria

| Observable outcome                                                    | Verification                                                                                                                                                                                                                          |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inserting one element on the docs-page fixture restyles ≤ 80 elements | `bun run perf page` on a production build; the gate in CI passes and is required                                                                                                                                                      |
| Sidebar collapse does no layout per frame                             | `bun run perf sidebar`: `layoutsPerFrame` 0 between the first and last frame; film before and after reviewed side by side                                                                                                             |
| Accordion, Toast, Progress, Slider, meters animate on the compositor  | Their fixtures report `mainMsPerFrame` ≤ 2 at 4x throttle and 0 layouts per frame; `motion-property-usage.test.ts` allow list holds only reasoned entries                                                                             |
| Charts draw in with 2 commits and sweep with 0 plot commits           | `bun run perf charts`: line, bars and dashboard scenarios                                                                                                                                                                             |
| Blueprint group plays without a long frame                            | `bun run perf blueprint`: no frame over 16.7 ms, script ≤ 90 ms                                                                                                                                                                       |
| Ambient motion stops unseen                                           | For each ambient component: scroll it out of view and hide the tab in the fixture; frame callbacks and paints are 0 for 2 s; it resumes when shown (Instrument Dial regression test included)                                         |
| Reduce Motion makes the web library still                             | Bench run with emulated `prefers-reduced-motion: reduce` over every fixture: no animation or transition runs longer than 0 ms except `motion-essential` loaders; a popup opens in the frame after the click; smooth scroll is instant |
| Reduce overrides a scoped speed                                       | A `data-motion="smooth"` region under emulated reduce: popup and accordion durations are 0                                                                                                                                            |
| Loading indicators keep moving under reduce                           | Spinner, progress sweep and Blueprint trace fixtures under emulated reduce: their animation runs                                                                                                                                      |
| Reduce Motion on native matches web                                   | iPhone 15 with Reduce Motion on, and the mid-range Android with Remove animations on: menus, sheets and toasts appear without a fade; loops stopped except loaders; Attachment zoom settles at once                                   |
| Reduced transparency draws tints                                      | Bench with emulated `prefers-reduced-transparency: reduce`: no element with `backdrop-filter`; screenshots in light and dark                                                                                                          |
| Lite mode loads less and keeps layout                                 | Slow 4G + `Save-Data`: players request no media before play; below-fold images not requested; no popup chunk fetched on hover; CLS identical to full mode                                                                             |
| Cold load on Slow 4G is faster                                        | Data Table page in `demos/react`: initial JS down ≥ 30%; filter popup opens with content ≤ 300 ms after intent on a warm connection, skeleton otherwise                                                                               |
| Images don't shift layout                                             | Layout-shift run (fix-layout-shift method) over every image-bearing example at phone and desktop widths: CLS 0 from our parts                                                                                                         |
| Native controls are static at rest                                    | `animated-at-rest` test passes for every control; 200 Buttons mount with 0 animated nodes in the performance screen                                                                                                                   |
| Native gestures stay on the UI thread                                 | Performance screen drag fixtures: JS-thread frame time unaffected during the drag; 1 commit at release                                                                                                                                |
| Native frame rate holds on the device floor                           | Release builds on the iPhone 15 and the mid-range Android (model recorded in the baseline): ≤ 1% dropped frames per motion fixture (Perfetto FrameTimeline, Instruments Animation Hitches)                                            |
| Windowed lists stay accessible                                        | Axe on every list fixture; keyboard-only runs; VoiceOver and TalkBack read position and size                                                                                                                                          |
| No visual regression at rest                                          | `registry:capture` and `pages:capture` before and after match in light and dark                                                                                                                                                       |
| Bundle budgets hold                                                   | `bun run --cwd apps/web react:size` passes with the new initial-chunk budgets                                                                                                                                                         |

## Definition of Done

- Every checklist item is complete, and every acceptance criterion is verified with its evidence recorded here.
- `bun run check`, `bun run test` and `bun run demo check` pass. A full `bun run registry:build` has run, and its committed indexes are updated.
- `bun run perf` passes its counted gates in CI, and the scorecard's "After" column is filled from an idle machine and from the floor devices.
- `bun run --cwd apps/web react:size`, `bun run native:parity` and the `demos/react-native` typecheck pass.
- The contract holds: one API (additive props only), the theme contract on web, native and HTML, and parity or dated exceptions.
- UI was checked in the running site and explorer in light and dark, keyboard only, at phone and desktop widths, with axe clean on touched pages. Native was checked on iOS and Android.
- `unreleased.mdx` lists every touched component in `updated`, and the owning docs are updated.
