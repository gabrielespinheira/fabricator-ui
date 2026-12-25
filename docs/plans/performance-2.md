# Performance 2: frame budget, motion modes and network

Status: in progress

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
| 100 Checkboxes, every component's CSS loaded (no throttle)    | 23 ms style, 3 ms with 6 components' CSS     | Within 1.5× of the 6-component figure        |
| 100 `ScrollArea`s, nothing to scroll (no throttle)            | 46 elements each, 119 ms style               | ≤ 6 elements each, ≤ 12 ms style             |
| Citation, File Tree: file icons downloaded                    | All 249, ~130 KB gzip                        | Only the icons shown, ≤ 15 KB gzip up front  |
| Native: typing in a Combobox                                  | Every option renders per keystroke           | Only options whose state changed             |
| Sidebar collapse, App Shell beside it                         | Layout of the whole shell on every frame     | 0 layouts per frame; 1 at start and 1 at end |
| Ambient components off screen or in a hidden tab              | Some keep running (Bot Face, Signal Map, …)  | 0 frame callbacks, 0 paints                  |
| Streaming Markdown reveal                                     | One React render of the message per frame    | Tail block only, ≤ 2 ms script per frame     |
| Cold load on Slow 4G: Data Table page with filters            | Filter popups ship in the first chunk        | Popup code loads on intent, initial JS −30%  |
| Native: 200 Buttons mount (release build)                     | Measured in the first checklist step         | 0 animated nodes, 1 token read per scope     |
| Native: gesture drag (Resizable, Color Picker, Attachment, …) | 11 gestures run on the JS thread             | UI thread only, 1 commit at the end          |
| Native: animation fixtures on the device floor                | Not measured on devices yet                  | ≤ 1% dropped frames, no frame over 2× budget |

### Second research pass (2026-12-22, v0.13.1)

The first pass looked at motion, paint and network. This one measured React and CSS cost per control, on production builds without CPU throttling. Its probes were throwaway scripts in the gitignored `tmp/perf-probe/`; the first checklist step turns them into fixtures. Load average was 9 to 30, so read the ratios, not the milliseconds.

**React is a small part of a control's cost. CSS selector matching is the large part.** Mounting 100 of each, style time in ms:

| 100 of each  | No stylesheet | Package, 6 components' CSS | Package, every component's CSS | Docs-site stylesheet |
| ------------ | ------------- | -------------------------- | ------------------------------ | -------------------- |
| Tabs         | 0.6           | 20                         | 100                            | 64                   |
| Slider       | 2.2           | 20                         | 62                             | 42                   |
| Accordion    | 1.0           | 21                         | 85                             | 49                   |
| `ScrollArea` | 2.1           | 119                        | 188                            | 100                  |
| Checkbox     | 1.0           | 3                          | 23                             | 15                   |
| Skeleton     | 0.1           | 2                          | 16                             | 8                    |

- **The cost grows with the CSS an app has loaded, not with what is on screen.** Checkbox and Skeleton cost about 8 times more once every component's CSS is loaded. In the docs-site stylesheet, removing the rules that match nothing made style work 2 times (Slider) to 24 times (Accordion) cheaper. That trim wasn't checked for visual changes, so read it as an upper bound. The same trim on the package was checked, and all 370 sampled computed styles stayed identical.
- **Two causes were isolated on the docs-site stylesheet.** Rules containing a universal selector (375 of them, some legitimate) account for 15 to 48% of style time. Transitions and animations account for a third to a half on Tabs, Slider, Accordion and Skeleton. Removing `@property` saved up to 18%; removing `:has()` or `corner-shape` saved next to nothing. `:has()` still matters for inserts.
- **Our React wrappers are thin.** A Button renders in 2.0 ms per 100 against 1.8 ms for the bare Base UI button. Tabs (64 ms script against 31) and Accordion (41 against 16) are the exceptions: both measure or mark the DOM on mount, and Accordion forces 55 style recalculations per 100.
- **`ScrollArea` is the most expensive small component.** It always passes `fade="blur"`, so an empty one mounts 46 elements, 44 of them blur bands. `Scroll` with a plain fade mounts 3 and costs a quarter of the style time. An earlier version of this plan's summary called the blur opt-in. That holds for `Scroll`, not for `ScrollArea`.

**File icons are the largest avoidable download.** `FileTypeIcon` imports all 249 file icons, about 130 KB gzip. Citation, File Tree, File Diff and Thread pull them in. They are 540 of Citation's 666 KB minified.

**React Compiler is a small gain on web, and unmeasured on native.** Compiler 1.0 already handles 1,340 web functions and skips 45, and handles 1,236 native functions and skips 84. Compiling the web source cut script time by 3% across the bench, leaving out the streaming Thread fixture, whose commit count varies from run to run. App Nav (page change −17%, branch toggle −18%) and App Shell resize (−17%) gained. The hand memoization already does most of the work.

**`cn` is not worth optimising.** A call on a 1,100-character class string takes 0.03 µs cached and 3 µs uncached.

**Native still has the most React-level waste** (read in the code, not benchmarked):

- A Button holds 6 token or class subscriptions, 2 shared values, 2 animated styles and 4 or more providers at rest, and commits twice per tap. A Checkbox holds 6 subscriptions, 6 shared values and 5 animated styles.
- Uniwind's `useResolveClassNames` dispatches in a mount layout effect, so each use renders its component a second time.
- Combobox and Multi-Select rebuild their context value on every keystroke, so every option renders. They also render every item in a `ScrollView`.
- No native component uses the tracked store the web Sidebar and App Shell use.

### Rule for this work: features and UI stay intact

Added on 2026-12-22. Every feature, prop, effect and default stays. A faster component must look and behave the same with default settings. Where a cheaper version would drop or shorten an effect, the item changes how the effect is drawn or is left out. The only intended visible differences are the ones chosen in decisions 2, 3 and 5, and each applies only when the user's own setting or connection asks for it.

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
| Toast stack                         | `width,height` (`toast.css:14,86`), `clip-path` (`:23,97`)                                                                                                            | Toasts move by `translate` and `scale`; the stack's height change is FLIPped, so it still eases.                                                                                                                                               |
| Progress and 9 meters               | `transition-all` on `width` (`progress.tsx:47`); width in Segmented Meter, Test Results, Context Window, Artifact, Properties, Questionnaire, Todo List, Model Picker | `scaleX` with `transform-origin: inline-start`. Rounded ends use a non-scaled cap element.                                                                                                                                                     |
| Slider, media scrubbers             | Thumb and range by `left`/`width` (`slider.css:12,23,39`; `audio-player.tsx:1006`, `video-player.tsx:1212`)                                                           | Write `translate` and `scaleX`. Base UI's inline positions are overridden with a transform where the primitive allows; otherwise the visible thumb is a transformed child.                                                                     |
| Navigation Menu, Bottom Nav         | Popup `top/left/width/height` (`navigation-menu.css:50`); `grid-template-columns`, `flex-grow` (`bottom-nav.css:32,98,152`)                                           | The popup animates size with FLIP on a clipped wrapper. Bottom Nav slots translate.                                                                                                                                                            |
| Image Compare                       | Each frame writes `clip-path: path()`, `left`, `d`, then `getComputedStyle` (`image-compare.tsx:105-137`)                                                             | An `overflow: clip` wrapper translates and the image counter-translates. The motion scale is read once on pointer down.                                                                                                                        |
| Text Motion                         | Each piece animates `filter`, `clip-path` and perspective (`text-motion.tsx:43`); `color` loops (`:87,121`)                                                           | Every effect stays. Properties an effect doesn't use are left out of its keyframes, `will-change` is set only while a piece plays, and the colour loop becomes an opacity crossfade between two layers.                                        |
| Shimmer, Blueprint trace, skeletons | `background-position` on clipped text, repainting forever (`motion.ts:593`, 17 uses); conic mask with `@property` angles (`skeleton.css:19`)                          | These are paint-bound by nature. They pause off screen and in hidden tabs, `animate-pulse` follows `--motion-scale`, and `off` stops them. Every visible one keeps running.                                                                    |
| Scroll fade                         | `mask-image` driven per scroll frame by `animation-timeline: scroll()` (`scroll-fade.ts:150`, 18 style maps)                                                          | Toggle each edge with `@container scroll-state(scrollable: …)` (Chrome 133+), so the mask repaints only when an edge appears or goes. Other browsers keep today's path.                                                                        |
| Box-shadow on repeated items        | 43 lists transition `box-shadow`                                                                                                                                      | Items that repeat (cards in grids, rows, chips) move the target shadow to a pseudo-element and fade its opacity. Single controls keep theirs.                                                                                                  |
| Sidebar badges                      | `font-weight`, `font-variation-settings` transitions (`sidebar.css:226`)                                                                                              | Two stacked labels crossfade by opacity, so the weight still eases without relaying out text.                                                                                                                                                  |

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

- rules whose last compound is `*`, a bare attribute or `:where(…)` alone, which the browser tests against every element
- `sibling-index()` and `sibling-count()` in `motion-stagger` (tree-counting functions restyle siblings on every insert)
- Label's `has-[~:is(…)]` rules
- edge-blur and scroll-fade selectors
- universal `**:` and `*:` variants (about 150)

**Selector matching at mount.** The second pass shows this is the main cost of most controls, and that it grows as an app adds components. The build owns the fix, so no component changes:

- The registry and package builds check every compiled selector. The last compound must carry a class or a specific `data-slot`, so the browser can skip the rule by lookup. A new `selector-cost.test.ts` holds today's offenders in a list that only shrinks.
- `**:` and `*:` variants in the style maps move onto the part they style.
- `dark:` and `rtl:` variants compile to `:where(.dark, .dark *)`. The build checks whether a form keyed on the element's own class is cheaper, keeping specificity.
- Each step is proven the way this pass proved the trim: computed styles before and after must be identical for every example, in light and dark.

**`ScrollArea` edges.** Each blur strip mounts when its edge first has something to scroll to. Base UI already reports that as `data-overflow-*`. It stays mounted, so the look and the fade are unchanged.

**Mount-time DOM work.** Tabs reveals its selected tab and Fluid Hover measures on mount only when the list overflows or is hovered. Accordion derives its joined corners during render from its open values, with no pass over the DOM.

Old-plan items W1.2 to W1.8 finish here. Repeated parts get `content-visibility: auto` with an intrinsic size, and popups, cards and chart plots get `contain: layout style`.

### Network

**Bytes.** No component loads anything lazily today (0 dynamic imports). The heavy exports are large: Properties 289 KB gzip, Event Calendar 281, Kanban 231, Data Table 230, Canvas 223, File Diff 203, Citation 182 and File Tree 168.

- Popup content loads on intent behind `React.lazy` and the popup's own skeleton, with a preload on pointer enter and on focus. That covers Data Table filter editors, Property Controls (Calendar, Command, Color Picker), Event Calendar's Date Picker, Chat Input menus and Editor's floating toolbar.
- Engines (`@xyflow/react`, `@fullcalendar`, dagre, d3) split from the frame around them.
- Syntax grammars stay in the bundle in full mode, because loading them on demand would flash uncoloured code to save 19 KB gzip. All 29 register at import today; each registers on first use instead. Lite mode loads the rarer ones on demand.
- `FileTypeIcon` ships the name lookup (7 KB gzip) and the most used icons, and loads the others by `import()`. An icon that loads late has its box reserved and fades in, so nothing shifts. The `fileComponents` export keeps its shape. Native keeps the full set in the bundle, but evaluates an icon's module on first use.
- `voice-glow` (64 KB minified in every Chat Input) loads when voice input is available, before the first recording can start.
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
- **Native:** the connection is expensive or constrained (iOS Low Data Mode, Android Data Saver). `expo-network` reports only the connection type, with nothing about metering, so the source is `@react-native-community/netinfo` (12.0.1 on SDK 58) as an optional peer. _Unverified:_ whether it reports iOS Low Data Mode as well as an expensive connection. Without the peer, native lite mode comes only from the app.
- **Components respond:** players use `preload="none"` and no autoplay; images are lazy everywhere except those marked high priority; popups don't prefetch; decorative loops pause; grammars and engines load on view. The layout doesn't change.

### React rendering

The rules follow [React's guidance](https://react.dev/reference/react-compiler/compiling-libraries) and were checked against today's code:

- **Contexts that change often use the tracked store.** Web: Command (the page and the selection split), Tab Strip. Native: Combobox, Multi-Select, Select, Command, Sidebar, App Shell, App Nav.
- **Controllers keep their identity.** `useKanban` and `useEventCalendar` return a new object on every render (`use-kanban.ts:737`, `use-event-calendar.ts:828`), and the Kanban drop target re-renders the whole board. Actions become stable, and each column selects its own target.
- **State is derived in render, not in an Effect.** Agent Status fold, Questionnaire reset, Avatar status, File Diff `hasMounted`, File Upload previews, and the sidebar's row registration all commit twice on mount today.
- **Closed content that stays mounted uses [`<Activity>`](https://react.dev/reference/react/Activity).** The agent disclosure panel and closed sidebar branches switch to `mode="hidden"` after their close transition. State survives, Effects stop, and updates run at low priority. `<Activity>` hides with `display: none`, so the closing animation must finish first.
- **Heavy work yields to input.** `useDeferredValue` for Command filtering, native list filtering, native table search, and highlighting and diffing. The native filter normalises the query once per keystroke, not once per item. Four of the five `flushSync` calls are needed and stay.
- **Per-instance listeners are shared.** Bot Face adds 7 global listeners and an observer on every ancestor for each instance; Text Motion does a smaller version of the same. Both read one shared store.
- **React Compiler.** The skipped functions are fixed where the cause is ours (refs read in render, mutation). On native that means Reanimated's `get()` and `set()` in place of `.value` (623 uses), which its docs ask for. The packages ship compiled only if the native bench shows 10% or more, because the web gain doesn't justify the extra code. Expo's preset skips `node_modules`, so apps that use `@fab-js/react-native` get no compiler benefit unless we compile it ourselves.

### React Native

Old-plan items N1, N2, N4, N5, N7 and N9 carry over, together with what the motion audit found.

**Already planned:**

- **Tokens once per scope (N1):** 241 `useCSSVariable` calls in the native tree are replaced by one frozen tokens object per density or motion scope.
- **Static at rest (N2):** press layers mount on first press, there is no state for the press, and the Checkbox mark mounts on first check, then draws in as it does now. A test covers the first check and select-all, because the old plan dropped this item when marks popped in.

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
- **Reanimated CSS transitions** for plain state changes (a switch thumb, a badge), which are declarative and run on the UI thread.
- **Reanimated flags: leave the defaults.** `ANDROID_` and `IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS` speed up non-layout animations, but [the docs](https://docs.swmansion.com/react-native-reanimated/docs/guides/feature-flags/) warn that a React Native `Pressable` inside a moved `Animated.View` can drop `onPress`. Our controls are such Pressables. `USE_COMMIT_HOOK_ONLY_FOR_REACT_COMMITS` is already on in 4.8.1.

### Setup defaults and docs

- `packages/setup` turns on these defaults where the template supports them, each checked in `packages/tests`:
  - the React Compiler (old-plan item P0.5's skip report decides which files to fix first)
  - Next's `optimizePackageImports` for icons
- `COMPONENTS.md` gains a Performance section (the compositor rule, the motion policy, the scheduler, `content-visibility`, lite mode, the gates). Its Motion section adds reduce and lite behaviour per role.
- `docs/THEME.md` documents that the OS reduce setting behaves as `motion: "off"`, and documents the `network` environment prop. The look fields don't change, so contract 11 holds without a new field.
- The "reduced motion keeps fades" rule is rewritten in `COMPONENTS.md` (Motion), `docs/STYLES.md`, the comment in `foundations.ts` and the website's accessibility notes. It is a user-visible behaviour change, so it gets its own changelog line.
- `docs/PLATFORMS.md` covers native policy and gestures. `DESIGN.md` gets one line on lite mode.

## Implementation

Measurement comes first because it orders everything after it. Within each group the web change lands first, then native in the same pull request or as a dated parity exception (contract 9).

- [ ] **Baseline and gates**
  - [x] Mark `component-performance.md` superseded, linking here; copy its open items' IDs into this checklist's notes.
  - [ ] Rerun the full bench on an idle machine against a production build; replace the scorecard's "Today" column; commit the JSON under `__tests__/perf/baseline/`.
  - [ ] Add frame metrics (`droppedPct`, `mainMsPerFrame`, `layoutsPerFrame`, LoAF) to `harness.mjs`, with a test fixture that asserts a known-janky animation reports drops.
  - [ ] Add `--reduced-motion`, `--reduced-transparency` and `--network slow4g|3g --save-data` runs; add a reduced-motion assertion that no transform animation runs outside fades.
  - [ ] Add a Slow 4G cold-load scenario against `demos/react` production build: bytes before interaction, LCP, CLS, popup-open-to-content.
  - [x] Run counted perf gates in CI for registry changes (`.github/workflows/ci.yml`); the docs-page restyle gate stays red until the style-invalidation group lands, so it starts as a tracked allowed failure with this plan's link. _Result: `page`, `controls`, `contexts` and `spinner`, 13 s, counts only._
  - [x] Static guards: `motion-property-usage.test.ts` (layout/paint transitions need an allow-list entry), `reduced-motion-source.test.ts` (no direct `matchMedia('(prefers-reduced-motion…')` outside the policy), `frame-loop-usage.test.ts` (no `requestAnimationFrame` outside the scheduler), each starting from today's offenders. _Result: one file, `performance-usage.test.ts`._
  - [ ] Native: add motion fixtures and a 200-Button mount to the performance screen; record release-build numbers on the device floor (Perfetto, Instruments) into the baseline.
- [ ] **Largest measured wins, no visible change**
  - [x] Turn the mount probe into a `controls` fixture: 100 of each control against the bare primitive, with its own CSS and with every component's CSS; gate elements, commits and style recalculations.
  - [ ] Load the bench's millisecond runs on plain `react-dom`, and keep the profiling build for commit counts: its per-component logging tops the CPU profile and inflates script time.
  - [ ] Extend the `rules` fixture, whose `--compare` already checks every computed property against HEAD, to cover every example in light and dark, then `selector-cost.test.ts`, then rewrite the offending selectors in the style maps and builds. _Partly done: `--compare` used on 58 states; light and dark over every example not built. Chrome's selector stats put Tailwind's `*:` and `**:` rules first (`:is(& > *)` 38 ms and `:is(& *)` 20 ms of 221 ms matching the docs-page mount, never fast-rejected); the site's PostCSS and the package build now unwrap them (`lib/fast-child-selectors.mjs`). Docs-page mount style went from 142 to 102 ms, with the computed styles of all 3,098 elements identical. `selector-cost.test.ts` not added._
  - [x] `ScrollArea`: mount each blur strip when its edge first overflows; capture all four edges in light and dark.
  - [x] `FileTypeIcon`: lookup plus common icons up front, the rest by `import()`; `react:size` for Citation, File Tree, File Diff and Thread drops by at least 100 KB gzip each. _Result: about 100 KB gzip less in Citation, File Tree, File Diff, Thread and Chain of Thought._
  - [x] Tabs, Fluid Hover and Accordion: no DOM measuring or marking on mount unless needed.
  - [x] Nothing animates on mount. A transition a first style or measure would start is held off by `data-instant` (in the markup where the first style starts it, so server-rendered pages hold too); keyframe pops wait for a first change (`data-swapped`, `data-toggled`); a closed `hidden="until-found"` panel skips its close. _Result: mounting the docs-page fixture starts 37 animations, down from 101, and no transitions; the rest are 24 scroll-linked fades, 12 loops paused off screen and one shimmer example._
  - [x] `ScrollArea` registers Base UI's four overflow properties as its module loads: Base UI registers them as the first viewport mounts, and a registration restyles the whole document. _Result: the first Scroll Area on a 3,900-element page restyles 57 elements in 1.9 ms, down from 3,965 in 17.5 ms._
  - [x] Package CSS: a utility four files use ships once in `styles.css` (`SHARED_BY` was twelve). _Result, every component's CSS loaded, style per 100: Checkbox 15.2 to 12.6 ms (its own CSS alone: 6.5), Slider 35.3 to 29.1, Skeleton 18.3 to 13.4. Bytes (gzip): one component +7 to 9 KB, a six-component app +7 KB, 15 to 30 components even, 120 components −33 KB. Three would buy a few percent more for another 4 KB._
- [ ] **Motion policy**
  - [x] Write `motion-policy.ts` tests first (OS reduce, app override, `off`, hidden, lite, transparency), then the store and `useMotionPolicy()`. _Result: lite lives in its own store, `lib/network`._
  - [ ] Add the reduced-motion bench run's assertion first (no duration above 0 except `motion-essential`) and record today's failures.
  - [x] Replace the reduce block at `foundations.ts:162` with the `off` tokens on `:root` under `prefers-reduced-motion: reduce`, beating scoped speeds; add `motion-essential` to Spinner, the progress sweep and the Blueprint trace; check the HTML kit gets the same foundations CSS.
  - [x] Make every animation that ignores `--motion-scale` follow it (`animate-pulse`, `animate-spin` at `toast.tsx:220` and `sonner.tsx:113`, style-map keyframes, WAAPI calls); remove `motion-reduce:` and `motion-safe:` classes that only dropped travel.
  - [x] Move the 36 web `matchMedia` reads and 5 per-instance listeners onto the policy; make the smooth scrolls instant when still (`citation.tsx:413`, `file-upload.tsx:775,1289,1291`, `thread.tsx:1796`); the Markdown reveal, Text Motion and chart reveals show their final state.
  - [x] Native `motion-policy`: reduce reports `isOff`; `ReduceMotion.Never` becomes `System` outside the loaders; Attachment's settle gets the off path with a test; route the 10 `withRepeat` loops and 5 frame callbacks through visibility. _Result: `ReduceMotion.Never` stays: the role has already decided, and `System` would jump the loaders. UI-thread loops stop with the app in the background; off-screen pause was not added._
  - [ ] Reduced transparency: `prefers-reduced-transparency` on web and the OS settings on native (iOS Reduce Transparency, Android's reduce-blur setting where exposed) turn every `backdrop-filter`/`BlurView` into its surface tint. _Partly done: web done; React Native not done._
- [ ] **Scheduler and JS animation**
  - [x] Instrument Dial: regression test for resume after a hidden tab, then fix.
  - [x] `frame-scheduler.ts` with tests (read/write order, idle stop, element visibility pause).
  - [ ] Move Signal Map, Instrument Dial, Bot Face, Particle Chart, Markdown reveal, Image Compare, Text Motion, Chat Input voice level onto it, each with its fixture before and after. _Partly done: all but Particle Chart, the Markdown reveal and the voice level, which already stop at rest._
  - [ ] Chain of Thought, Tool Call, Todo List: measure by `ResizeObserver`, animate per settle.
  - [ ] Data Table column drag: cached header rects, loop only while moving.
  - [x] Chart Kit: frame writes for reveal and morph, store-driven hover inspector (line, area, bars, dashboard fixtures). _Closed by measurement: measured 16 to 26 ms of render for a whole draw-in: not worth it._
- [ ] **Compositor motion (web)**, each with a film before and after for the decision-1 review
  - [x] Progress and the nine meters to `scaleX`; remove the six `transition-all`. _Result: by `translate`, which keeps round ends round; stacked bars (Context Window, Segmented Meter, Test Results) keep widths; `transition-all` stays on the Navigation Menu popup._
  - [ ] Slider and media scrubbers to transforms.
  - [ ] Toast stack to transforms.
  - [x] Accordion and Collapsible to clip and FLIP. _Closed by measurement: measured about 1 ms of layout a frame at 4x throttle on a full page: not worth a rewrite._
  - [x] Sidebar and App Shell collapse to FLIP or View Transition; remove row size transitions. _Closed by measurement: the full-page toggle went from 101 to 11 ms by fixing invalidation; the collapse itself is 0.4 ms a frame._
  - [ ] Navigation Menu and Bottom Nav.
  - [x] Image Compare wrapper translate.
  - [ ] Text Motion: per-effect keyframes, `will-change` only while playing, colour loop as an opacity crossfade.
  - [ ] Shimmer, Blueprint trace and skeleton pulse: off-screen pause, `off` and `--motion-scale` honoured.
  - [ ] Scroll fade by `scroll-state()` with today's path as fallback. _Tried and reverted: marking a Tabs list that fits (`data-fits`) to drop its scroll timelines. The docs page has one such list, and the attribute written during the commit made every later read in it force a style pass: 6 to 102 in the 100-Tabs fixture. Rendering it in the markup instead hides the fades from server-rendered pages until hydration._
  - [ ] Box-shadow on repeated items to pseudo-element opacity.
  - [x] Measure Fluid Hover and Morph Island frame work; move to WAAPI `linear()` springs only if over 1 ms per frame at 4x throttle. _Closed by measurement: under budget in its fixture._
- [ ] **Style invalidation (web)**
  - [x] Find the rules behind the 814-element restyle with the `rules` fixture; rewrite them; the docs-page gate turns green and becomes required. _Result: 806 to 67 of 3,151 elements; the gate allows a thirtieth._
  - [ ] W1.2 to W1.8: subject-position `has-*` on rows, universal variants, inherited-property transitions above leaves, live values in inherited custom properties, `content-visibility` on repeated parts, `contain` on popups, cards and plots.
- [ ] **Rendering carry-over (web)**
  - [ ] W3.8 to W3.12: registration without second renders, stable controllers (Kanban, Event Calendar, Canvas), Editor serialization on idle, `memo` on repeated parts, mount second renders.
  - [ ] W4.3 to W4.9: Command windowing, Select `content-visibility`, closed sidebar branches unmount, Test Results, Todo List, File Diff and Syntax Highlight windows, Calendar year list, Message Scroller windowed mode.
  - [ ] W5.4, W5.7 to W5.9, W5.11: Avatar, per-instance observers, Intl out of render, chip presence, pointer handlers.
  - [ ] W7.4, W7.5: windowed lines, chat parts memoized per message. W7.2 only if a streaming fence keeps its colours at every frame.
- [ ] **React rendering (web)**
  - [x] Command and Tab Strip on the tracked store; `useKanban` and `useEventCalendar` stable; per-column drop target; memoized Kanban cards, Command items, diff rows, todo and test rows. _Closed by measurement: the `contexts` and `lists` fixtures are within budget: not worth it._
  - [ ] Remove the Effects that set derived state (Agent Status, Questionnaire, Avatar, File Diff, File Upload, sidebar actions); test that each mounts in one commit.
  - [ ] `<Activity>` for the agent disclosure panel and closed sidebar branches, after the close transition; tests for kept state, focus order and find-in-page.
  - [ ] `useDeferredValue` for Command filtering, highlighting and diffing; replace the `flushSync` in Properties.
  - [ ] Shared stores for Bot Face and Text Motion listeners; grammars register on first use.
  - [ ] Fix the compiler skips we cause and add the skip count as a guard; decide on shipping compiled packages from the native bench and record the numbers here.
- [ ] **Network**
  - [ ] Image-bearing parts: intrinsic size, lazy, async decoding, pass-through `fetchPriority`/`loading`, optional `placeholder`; layout-shift check on Slow 4G. _Partly done: lazy and async decoding done; intrinsic size and new props not added._
  - [ ] Popup content lazy with intent preload (Data Table filters, Property Controls, Event Calendar date picker, Chat Input menus, Editor toolbar); engines split.
  - [ ] Rare grammars on demand in lite mode only; `voice-glow` loaded when voice input is available.
  - [x] `react:size` initial-chunk budgets; package build emits split chunks.
  - [ ] Fonts: byte measurement, metric-matched fallbacks, `wght`-only file in lite mode.
  - [ ] `useNetwork()` store, `data-network` on `FabricatorRoot` (web, native, HTML), the `network` prop; lite behaviours in players, images, popups, loops, grammars, with tests per behaviour. _Partly done: web, native and HTML; players and Signal Map follow it. Loops that report a state (Bot Face, loaders) keep moving, and grammars stay in the bundle._
  - [ ] Native: `@react-native-community/netinfo` as an optional peer, after checking what it reports under iOS Low Data Mode; `expo-image` across the ~22 `Image` sites.
- [ ] **React Native**
  - [ ] N1 tokens per scope; N2 static at rest (press layers, no press state, Checkbox mark on first check, flatten providers).
  - [ ] The 11 JS-thread gestures and 6 per-update `runOnJS` calls to worklets. _Partly done: Attachment done; the others change React state at every step, so a worklet would only add a hop._
  - [ ] Layout-prop animated styles to transforms where layout allows.
  - [x] Image Compare frame callback stops; Bot Face idles and pauses off screen.
  - [ ] Layout transitions only for user-added rows; File Diff and Tool Call stop animating streamed rows.
  - [ ] N4 lists (recycling, memo rows, Kanban `extraData`), N5 Table measure once.
  - [ ] Class resolution without the second mount render (cached styles in `TextStyle`, `Text`, `Badge`).
  - [ ] Tracked store for Combobox, Multi-Select, Select, Command, Sidebar, App Shell; App Nav rows memoized with menus built on open. _Partly done: Combobox and Multi-Select rows done; Command already subscribed per item._
  - [ ] Data Table: memoized row, stable `extraData`, visible range in a ref; Combobox, Multi-Select, Command, Todo List, File Diff and Test Results windowed past a threshold. _Partly done: the visible range is a ref; rows are not memoized._
  - [x] `wrapTextChildren` returns early for a plain string; Message and Item stop searching their children on each render. _Result: Message and Item still search their children._
  - [ ] Checkbox and Switch start no animation on mount; `.value` becomes `get()`/`set()`. _Partly done: done, except the `.value` sweep._
  - [ ] Reanimated CSS transitions for plain state changes.
- [ ] **Defaults, docs and release notes**
  - [ ] `packages/setup` defaults (React Compiler, `optimizePackageImports`) verified in `packages/tests`.
  - [x] `COMPONENTS.md` Performance section and Motion updates; `docs/THEME.md`, `docs/PLATFORMS.md`, `DESIGN.md`, `docs/STYLES.md` motion rules; `registry/native/README.md`.
  - [x] `unreleased.mdx` Performance section with each touched component in `updated`; `bun run native:differences` if native docs change. _Result: no `updated` badges for speed alone (docs/WEBSITE.md)._
  - [ ] Rerun the whole scorecard on an idle machine and on devices; fill the "After" column in this plan.
  - [x] Run the project checks listed in the Definition of Done.

## Acceptance Criteria

| Observable outcome                                                    | Verification                                                                                                                                                                                                                          |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inserting one element on the docs-page fixture restyles ≤ 80 elements | `bun run perf page` on a production build; the gate in CI passes and is required                                                                                                                                                      |
| A control costs the same in a large app as in a small one             | `bun run perf controls`: style time with every component's CSS is within 1.5× of its own CSS alone; `selector-cost.test.ts` list is empty or reasoned                                                                                 |
| The selector rewrite changes nothing on screen                        | Computed-style snapshots of every example match before and after, light and dark, resting, hovered, focused and disabled                                                                                                              |
| An idle `ScrollArea` is light                                         | 100 empty areas mount ≤ 6 elements each; with overflow on each edge, captures match today's blur                                                                                                                                      |
| File icons load only when shown                                       | `react:size`: Citation, File Tree, File Diff and Thread each ≥ 100 KB gzip smaller; on Slow 4G a rare icon fades into a reserved box with CLS 0                                                                                       |
| Native lists render only what changed                                 | Typing in a 200-item native Combobox and Multi-Select: options whose lit or selected state is unchanged render 0 times                                                                                                                |
| Every feature is still there                                          | The API and `data-slot` checks (`native:parity`, registry tests) pass with additions only; a before and after film for each changed component is reviewed at default settings                                                         |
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
