# Advanced component performance plan

## Implementation results, December 11, 2026

All 11 Advanced components received changes. Both web bases use the same authored implementations. React Native has ten of the items, including an iOS-only Editor. Electron and Tauri consume the web components. The [group mapping](../../apps/web/lib/component-groups.ts) defines the inventory.

| Component | Implemented | Observed result or behavior check |
| --- | --- | --- |
| Syntax Highlight | Optional precomputed tokens, opt-in fixed-height line window on web and native, bounded highlighted and diff ranges. Whole-source copy and inline wrapping remain available. | 5,000 TypeScript lines in a 320 px viewport went from 60,009 elements to 309. In one 4× run, style work fell from 5,288 to 61 ms and layout from 349 to 2.8 ms. At 4×, the installed Base UI viewer used 317 ms of mount script with synchronous tokenization and 5.2 ms with tokens prepared in advance. UI SDK measured 332 and 6.5 ms respectively. The precomputed measurements exclude token preparation and transfer. |
| Data Table | One-page copy on remote edits, stable sparse lookup indexes, stale-response protection, optional cache retention limit and windowed high-cardinality filters with pinned keyboard focus. | 2,000 options went from 22,016 elements to 173 in the source fixture (174 with installed icons on both bases). Search, select, Tab and Shift+Tab reach offscreen options. Remote sort, edit, search and scrolling exercised the table through its UI. |
| File Tree | Indexed web navigation and selection. Bounded native trees use LegendList. Inline trees can still expand inside their parent scroller. | Web mounted 116 elements for 5,000 files. The iOS simulator exposed 21 rows for a 1,000-file tree, and selecting and scrolling worked. |
| Kanban | Cache normalized search fields and drag geometry. Binary search finds the drop slot. The drag loop sleeps at rest and wakes for scroll, layout or input. | Holding a card over the destination for 12 frames reduced column rectangle reads from 60 to zero. A real drop still moved the card to the intended lane. |
| Canvas | Indexed snap candidates preserve ties and zoom tolerance. Native reuses static edge geometry, updating paths with a moving endpoint. | Tests compare indexed results against exhaustive search on overlapping geometry. Whole-edge-list iteration can still occur on native. |
| Editor | Skip unobserved serialization, reuse unchanged Markdown blocks, and keep the web tree stable on selection-only updates. Large iOS documents use revisioned UTF-16 text and style patches, local TextKit restyling and full snapshot recovery. | An emoji edit with formatting in 2,000 paragraphs used 270 JSON bytes versus 212,277 for a full snapshot. The rebuilt iOS app accepted edits in the 2,000-paragraph fixture. |
| Event Calendar | Reuse converted stable events while previewing edits and retain untouched month-cache identities. | Month/week/agenda browser interactions and the existing pan and selection checks passed. |
| Video Player | Visible-only web progress painting, display-aware clock updates, indexed chapter/caption lookup, cancellation of obsolete native captions, and on-demand media loading. | With `preload="none"`, 20 mounted videos made zero idle media requests. Starting one by keyboard fetched that source. First-tap playback worked on iOS. |
| Audio Player | Separate native clock work from static controls, skip immaterial web ticks, suspend offscreen painting and defer source loading on request. | With `preload="none"`, 50 mounted players made zero idle media requests. Normal preloading fetched all 50. Keyboard playback and first-tap iOS playback worked. |
| Image Compare | Uncontrolled drag updates the handle and accessible value directly. Bounds are shared within a paint frame and the gesture retains eight samples. | Thirty pointer updates caused zero React commits. Release reported the final accessible value. |
| Morph Island | Sample web radius when retargeted, skip unchanged style writes and run the native frame callback only while moving. | The existing motion model and behavior suites cover spring settling and interruption. Isolated native power consumption remains unmeasured. |

### Reproducing the measurements

Build both registry bases first. The installed fixtures resolve the CLI's actual copy-in JSON, including Fabricator icons. The bundle reporter minifies ESM, excludes the React and React DOM host peers, and counts initial and deferred JavaScript separately. Its incremental figure is the size of all 11 items minus the size of the other ten, including shared dependencies and changes to compression. CSS and media are outside those byte totals.

```sh
bun run registry:build
bun run perf data-table-options syntax-highlight file-tree advanced-gestures media-feed --installed --base base --throttle 4 --json
bun run perf data-table-options syntax-highlight file-tree advanced-gestures media-feed --installed --base ui-sdk --throttle 4 --json
bun apps/web/registry/fabricator/__tests__/perf/installed-registry.mjs base
bun apps/web/registry/fabricator/__tests__/perf/installed-registry.mjs ui-sdk
```

The measured desktop is an Apple M3 Max running arm64 macOS and Chrome 158.0.8127.108, with Bun 1.4.4. The comparison fixtures used a 1,280 × 1,000 viewport at 4× CPU slowdown where indicated. Element totals include the fixture shell. Timings are local samples. The native samples are development builds on an iOS 27 simulator. Hardware frame deadlines, retained native memory, decoder allocation, power, desktop WebViews and VoiceOver/TalkBack traversal remain open validation work.

### Installed JavaScript size

All values are KiB gzip. Columns within each base show initial JS, deferred JS, and the incremental cost of adding that component to an app with the other ten installed. The entry includes the primary UI module and its item’s declared hooks.

| Item | Base initial | Base deferred | Base incremental | UI SDK initial | UI SDK deferred | UI SDK incremental |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| audio-player | 24.9 | 0.0 | 5.6 | 24.9 | 0.0 | 6.5 |
| canvas | 224.0 | 0.0 | 117.0 | 229.5 | 14.1 | 119.0 |
| data-table | 224.0 | 0.0 | 55.7 | 243.7 | 14.6 | 60.4 |
| editor | 103.6 | 0.0 | 46.0 | 103.6 | 0.0 | 47.8 |
| event-calendar | 265.1 | 0.0 | 127.1 | 295.3 | 1.1 | 131.2 |
| file-tree | 167.4 | 0.0 | 140.3 | 167.4 | 0.0 | 141.0 |
| image-compare | 15.7 | 0.0 | 3.1 | 15.7 | 0.0 | 3.1 |
| kanban | 205.5 | 0.0 | 35.3 | 218.1 | 1.5 | 36.2 |
| morph-island | 13.1 | 0.0 | 1.5 | 13.1 | 0.0 | 1.6 |
| syntax-highlight | 56.2 | 0.0 | 0.1 | 56.2 | 0.0 | 0.2 |
| video-player | 27.5 | 0.0 | 7.3 | 27.5 | 0.0 | 7.5 |
| combined | 798.7 | 0.0 | n/a | 834.3 | 1.1 | n/a |

### Verification

The full registry build, root checks, root tests and demo checks passed. The web suite ran 5,251 tests across 318 files. The native parity checker reported zero new gaps and zero missing items. All five installed web fixtures passed on both bases. Browser interaction checks also passed for remote Data Table, Audio Player and Event Calendar. Axe found no violations in the checked Base UI component roots across 11 demos in light and dark at phone and desktop widths. The native Editor compiled with Xcode, and the simulator exercised typing, tree selection and first-tap playback for both deferred players.

The 100 ms startup target is still open. On the final installed 4× fixtures, mounting 70 deferred players used 139–146 ms of script even with zero media requests, and opening a 2,000-option filter used 120–154 ms. These are total script times for the measured action, separate from input-to-next-paint. Consumers rendering a feed should also window its player cards when they need bounded mount cost.

### Remaining experiments

Prioritize a real 200-column table trace and map header, pinned cells, focus and active-editor retention before introducing horizontal windowing. For precomputed syntax tokens, measure worker startup and revision transfer on the consuming app's actual grammar and source sizes. Profile agenda-only Calendar startup, optional asynchronous Canvas layout, transformed Morph Island shells, high-resolution image decoding and native UI-thread scrubbing against the thresholds below. Each changes the default cost or interaction behavior enough to need its own evidence.

## Original assessment

Reviewed the checkout at `de750c87`, including the staged registry optimizations. Syntax Highlight on large files, remote Data Table edits and native File Tree were the first priorities. This assessment superseded the November review and used the December status in the [registry-wide performance plan](component-performance.md). The following observations and proposals describe the starting point.

## Evidence and limits

I ran `bun run perf file-tree heavy-demos --base base --throttle 4 --json` on the current checkout. Both fixtures passed. The heavy-demo runner switches between demos in one Chromium page, waits for a slot, and includes 1.2 seconds of settling. The table shows cumulative work in each scenario and the final page element count. These figures rank follow-up investigations. Cold navigation, input latency, actual installed icons, UI SDK, and device frame times need separate measurements. The harness uses a production profiling build and stubs `IconPlaceholder`. [Runner](../../apps/web/registry/fabricator/__tests__/perf/harness.mjs) and [scenarios](../../apps/web/registry/fabricator/__tests__/perf/heavy-demos.perf.mjs).

| Base UI scenario, one run at 4× CPU | Final elements | React commits | Script / style / layout (ms) | Implication |
| --- | ---: | ---: | ---: | --- |
| Data Table demo mount | 1,572 | 4 | 254 / 282 / 21 | Compare cell structure and stylesheet invalidation before spending time on React memoization. |
| Event Calendar demo mount | 975 | 6 | 326 / 184 / 26 | Split engine startup, event conversion and chip mount. |
| Event Calendar, 36 sideways pan frames | 975 | 0 | 8 / 37 / 0 | Preserve the direct column writes. Only 108 elements were restyled in total. |
| Kanban demo mount | 639 | 1 | 98 / 140 / 13 | Measure the drag separately. The mount already finishes in one commit. |
| Canvas demo mount | 219 | 7 | 154 / 60 / 43 | Attribute the 79 layouts to initial fit, animation and measurement before changing the engine. |
| File Tree, mount 5,000 files | 116 | 3 | 48 / 18 / 150 | Web windowing works. Isolate the initial layout in an installed fixture. |
| File Tree, ten arrow selections | 116 | 20 | 57 / 54 / 1 | Zero new elements and zero counted icon renders. Measure navigation lookup and focus work next. |

I also timed the shared `highlightCode` directly in Bun 1.4.4. The input was one TypeScript declaration per line, `export const entryN = { ready: true, count: N }`, with N starting at zero. One warmup per size, then the median of seven calls with the same string. At 100 / 1,000 / 5,000 lines the tokenizer took **4.9 / 19.5 / 85.2 ms** and returned **1,200 / 12,000 / 60,000 tokens**. This excludes React, layout, and paint. Both renderers currently visit all lines and tokens on a source change. This gives tokenization and mounting distinct budgets. [Tokenizer](../../apps/web/registry/fabricator/shared/lib/syntax-highlight-model.ts).

Keep the earlier protections. The November model benchmarks recorded 644.1 → 2.2 ms for repeated membership checks over 10,000 File Tree IDs and 144.9 → under 0.01 ms for 200 word-count reads of an unchanged 2,000-block document. The December work added web tree windowing, shared Kanban lane grouping, stable Canvas selection, cheaper Calendar panning, memoized syntax rows and media buffered-range reuse. Those results are historical. The proposals below are hypotheses until their own fixtures pass.

## Acceptance budgets and measurement

| Interaction | Proposed target | How to decide |
| --- | --- | --- |
| Typing, selecting, opening a filter or starting a drag | p95 input to first meaningful paint ≤100 ms in the 4× desktop fixture. Show progress in that interval when final results take longer. | Mark first feedback and final correct result separately. Use the same input sequence, hardware and viewport. Track field INP separately if the host already collects it. |
| Sustained scroll, drag, pan and scrub | At least 95% of presented frame intervals within one refresh interval plus 1 ms of sampling tolerance. Target ≤8 ms p95 main-thread component work at 60 Hz and ≤4 ms at 120 Hz. | Trace missed vs expected vsync, layout, paint and React commits. On native, record both UI and JS threads in release builds. |
| Scaling from 1× to 10× data at fixed viewport | Mounted rows, cells, chips or tokens stay within the visible window, explicit overscan and pinned interaction targets on the windowed path. | Record exact counts for each fixture. One row edit invalidates one row and its dependents. Count full-model scans during scroll or caret-only movement. |
| Startup and idle | Proposed ≤100 ms main-thread component work to first usable viewport in a warm 4× fixture. Zero component-owned frame callbacks once settled and invisible, barring active user-visible playback surfaces. | Measure first usable paint, parse/eval, real per-item initial and deferred gzip bytes, decoder count and idle wakeups. A loading placeholder has its own mark. |
| Long sessions | Cache size respects an explicit per-instance bound. No growth in live subscriptions, timers, observers, or player handles after teardown. | Navigate 100 remote windows, switch sources, and run 30 mount/interact/unmount cycles. Compare post-GC retained objects and native memory after warmup. |

Extend the existing web runner and opt-in native performance screen. Add UI SDK resolution using the compiled registry when testing the installed path. The current harness accepts Base UI only. Run small default, large, and adversarial shapes against the same implementation. Pair isolated CSS with the full site stylesheet, slim placeholders with real icons, cold with warm loads, and enabled with reduced motion. Benchmark both controlled and uncontrolled modes where public. Record machine, OS, browser, refresh rate, viewport/DPR, throttling, revision and staged input. Repeat cold mounts in fresh pages and collect at least 30 interactions per latency case. Compare medians and p95 on the same machine with interleaved before/after runs.

Use deterministic work counts as PR gates. Keep wall-time acceptance on dedicated hardware, including a midrange Android phone, an iPhone, and a high-refresh device. Simulator results can rank experiments. If a target is missed, retain the trace, identify the dominant cost, and revise the implementation or document the measured floor. Rendering fewer controls while delaying an edit, dropping a selection, or showing stale results fails the scenario. [Interaction latency guidance](https://web.dev/articles/optimize-inp) and [native list tradeoffs](https://reactnative.dev/docs/optimizing-flatlist-configuration).

## Component work, in delivery order

### 1. Syntax Highlight

**First change.** Separate token production, line decoration and mounting. Both `SyntaxHighlightContent` implementations map the whole token array. `getLineNumbers` expands each marked interval integer by integer, even outside the document. Intersect decorations with actual line bounds, merge overlapping intervals, and query only rendered lines. Preserve `startLine`, diff precedence and multiline grammar state. For a constrained viewer, window lines above a measured threshold, with measured heights or an explicit full-layout path for wrapping, text scaling and embeds. Use the original source for whole-file copy.

**Larger win.** Accept an optional pretokenized result or consumer-supplied async tokenizer for large documents. Key results by source revision, language and grammar configuration. Cancel obsolete jobs or discard late results and bound cache bytes. Measure worker startup and structured-clone cost against the synchronous path. Keep small snippets and SSR deterministic. The prior grammar-splitting experiment saved about 19 KB gzip but changed first-paint colors. Keep bundled language behavior as the default. A virtual viewer must account for native text selection, browser find, accessibility and print. Offer it explicitly if transparent parity is infeasible.

**Gate.** Use 100, 1,000 and 5,000 lines, one extremely long line, multiline comments, a registered grammar, overlapping ranges and a 20 KB streamed fence. Compare tokens with a fresh full parse after every edit. Decoration-only changes must perform zero tokenizations. Measure clipboard fidelity, cancellation, rendered tokens and longest main-thread task independently. [Web renderer](../../apps/web/registry/fabricator/shared/ui/syntax-highlight.tsx) and [native renderer](../../apps/web/registry/native/ui/syntax-highlight.tsx).

### 2. Data Table

**First change.** `replaceWindowRow` sorts and maps every resident window to edit one row. `indexWindows` then sorts the windows and rebuilds dense row and position arrays. Loading additional windows accumulates them within the query. Maintain a row locator across page arrivals and replace only the affected page. Add bounded retention by distance from the viewport, with explicit handling for pending edits, focus, selection by ID and in-flight requests. Preserve custom `getRowId(row, index)` semantics, out-of-order arrivals, sparse positions, total row count, scroll anchoring, and rollback. Validate consumers that read loaded rows before changing default eviction behavior.

**Second change.** The option filter maps facet rows and renders every matching option. Window high-cardinality option lists. Reuse typed facet/aggregate results by data, filter and column revision. Prefer supplied server aggregates for remote data and distinguish partial local counts. Use the full stylesheet trace to localize expensive restyles. For wide sheets, prototype a horizontal window for the unpinned center, with pinned columns, active editor and header/footer alignment retained. Keep narrow tables on the simpler path.

**Gate.** Test 10,000 local rows × 20 and 200 columns, then 1M remote positions visited in 100 sparse windows. Count windows copied per edit (target one), cells mounted, peak resident records, requests after rapid search, and sort/filter/menu latency. Cover duplicate page requests, abort, retry, late responses, keyboard range selection and edits while a window leaves view. [Controller](../../apps/web/registry/fabricator/shared/hooks/use-data-table.ts), [renderer](../../apps/web/registry/fabricator/shared/ui/data-table.tsx) and [earlier table measurements](data-table.md).

### 3. File Tree

**First change.** The native tree maps every expanded row into `FluidHoverList`. Reuse the installed LegendList pattern for large, bounded native trees. Key rows by node ID, update selected styling by ID, and register hover/focus targets as rows enter and leave. Preserve small inline trees in parent scroll views. On web, reuse a single enabled-row index for navigation and selection. The model filters rows, searches indexes and allocates rotated arrays for typeahead. Use indexed next/parent/first-child lookups and a wraparound search by index. Only splice an expanded branch into the flat projection if expand/collapse benchmarks still miss budget.

**Gate.** Wide and deep 5,000/50,000-node trees, typeahead from the end, shift selection, disabled descendants, collapse of a focused branch, and native long press. Doubling offscreen siblings should add zero mounted native cells at fixed height. Preserve the existing web gates of ≤250 elements and ≤10 unchanged icon renders for the 5,000-file fixture. Test VoiceOver/TalkBack traversal and focus restoration with recycling. [Tree model](../../apps/web/registry/fabricator/shared/lib/file-tree-model.ts) and [native rows](../../apps/web/registry/native/ui/file-tree.tsx).

### 4. Kanban

**First change.** The web drag frame calls `findColumn` to autoscroll, then calls it again through `locateDrop`; both read the column rectangles. `readBoxes` also reads each mounted target card's offsets after scroll writes. Snapshot column bounds and virtual item offsets once, update for scroll deltas, and invalidate on resize, virtualization or lane changes. Reuse the same target for autoscroll and insertion, using binary search over ordered card midpoints. Stop scheduling when the pointer, tilt and scroll are all settled. Keep the existing blocked-drop check and landing animation.

**Second change.** `useKanban` formats property values during each changed local search. Cache normalized searchable fields by record and schema/formatter identity, retaining per-field substring semantics. Reuse sort keys for stable records. Both web and native already window card lists. Profile offscreen columns and swimlanes before windowing across the board. On native, measure worklet/JS crossings and invalidations during drag.

**Gate.** 1,000 then 10,000 cards, 20 columns, variable heights, swimlanes and a partially loaded destination. Assert no repeated column-wide measurements on a stationary frame, identical drop indices during autoscroll, keyboard movement, and exact rollback on rejected drops. Measure search-result latency alongside typing feedback. [Drag loop](../../apps/web/registry/fabricator/shared/ui/kanban-drag.tsx) and [query controller](../../apps/web/registry/fabricator/shared/hooks/use-kanban.ts).

### 5. Canvas

**First change.** Web already enables React Flow viewport culling above 300 nodes. Drag snapping still constructs candidate rectangles and scans edge/center coordinates on both axes. Build sorted x/y guide indexes on structural geometry changes, query within the snap threshold, and preserve the original tie order, parent coordinate space and zoom tolerance. Keep one gesture snapshot and update it when another node moves or resizes. Native already culls nodes and moves the node on the UI thread, but its edge geometry iterates the edge list when drag offset changes. Index incident edges by node, retain unchanged paths, and update moving endpoints in the frame drawing path. Include long crossing edges when culling.

**Larger win.** Profile minimap work and zoomed-out detail separately. Cache static minimap geometry while the viewport marker moves. Keep optional Dagre layout behind its existing item. If arranging a large graph still blocks interaction, test versioned async layout with one undoable application of the final result.

**Gate.** 100 / 1,000 / 5,000 nodes, sparse and high-degree graphs. Drag one node and a selection, zoom across the culling threshold, resize a parent and undo. Compare guides against exhaustive search on randomized geometry. Edge recomputations for a single drag should scale with incident edges. Verify keyboard focus and that controlled callbacks keep their ordering. [Web engine](../../apps/web/registry/fabricator/shared/ui/canvas-engine.tsx), [guide model](../../apps/web/registry/fabricator/shared/lib/canvas-guides.ts) and [native engine](../../apps/web/registry/native/ui/canvas-engine.tsx).

### 6. Editor

**First change.** Both Markdown-value subscriptions schedule whole-document serialization after edits even when there is no change listener. Skip unobserved serialization while preserving controlled echo detection, external value changes and imperative `getMarkdown()`. For observed edits, reuse serialized blocks where boundaries and syntax permit. Keep full serialization as the correctness oracle for custom syntax, list renumbering and document replacement. Preserve stable block IDs, existing word counts and IME behavior.

**Native and large documents.** The iOS editor derives full view content per changed document. The Swift same-text path calls `restyle()`, which applies the styler to the document. Measure JS projection, bridge bytes and TextKit time separately. Send revisioned dirty paragraph ranges, restyle adjacent dependent paragraphs, and resync from a snapshot on a revision gap. Retain the current protection for marked text and late JS echoes. On web, compare changed-block rendering with rebuilding the Markdown tree. Only trial offscreen containment after testing selection spanning paragraphs, IME candidate positioning, screen-reader navigation and browser find.

**Gate.** 2,000 blocks, a single long code block, 100 caret moves, typing, a 100 KB paste, controlled autosave, undo/redo and external replacement during composition. Zero serialization for caret moves and unobserved uncontrolled typing. A normal one-character edit should send a bounded native delta. Compare emitted Markdown byte for byte and verify UTF-16 offsets with emoji. [Web editor](../../apps/web/registry/fabricator/shared/ui/editor.tsx), [native editor](../../apps/web/registry/native/ui/editor.tsx) and [TextKit update path](../../packages/editor-native/ios/EditorNativeTextView.swift).

### 7. Event Calendar

**First change.** Preserve month eviction, event indexing, agenda virtualization and the direct pan updates. Instrument recurrence expansion, event conversion and chip mounts independently. The grid engine maps `visibleEvents` alongside changing draft/preview state. Reuse converted stable events, updating the draft and affected occurrences independently. `patchChunks` visits every loaded month on an edit. Return unchanged month identities for unaffected dates and handle a recurring series that spans cached months explicitly. Profile the native engine and its adjacent swipe pages separately.

**Larger win.** The web engine imports day-grid, time-grid and interaction plugins at module scope. Measure installed bytes and parse/eval for agenda-only and read-only views. If splitting wins, prefetch on view-switch intent and preserve synchronous initial sizing, first accessible event and retry after a load failure.

**Gate.** Sparse and dense month/week/day/agenda views, 5,000 source events, overlapping and recurring events across DST, drag/resize one occurrence, slow navigation then reverse direction, failed load/retry and rejected edit. Count conversions and chip commits per move. Keep the existing 36-frame pan budget of ≤216 restyled elements. Check fractional scaling and 2× DPR in both themes. [Grid](../../apps/web/registry/fabricator/shared/ui/event-calendar-engine.tsx) and [month cache](../../apps/web/registry/fabricator/shared/lib/event-calendar-loader.ts).

### 8. Video Player

**First change.** Media events update the web root, while a frame loop already drives seek progress. Native subscribes to Expo time updates at the root and fetches caption text with a stale-result guard. Give time, active chapter/cue and buffer progress narrow subscriptions. Update labels only when displayed text changes. Abort obsolete caption downloads on source/track change. Suspend hidden control painting while preserving playback, captions, external events, fullscreen and picture-in-picture. Keep seek completion and paused frames event-driven.

**Feed path.** Web requests metadata for mounted videos and native creates a player for each source. Offer poster-first activation for feeds if 20 inactive players show material network or decoder cost. Reserve aspect ratio, retain keyboard/play intent across activation, and measure first frame on a cold network. Preserve autoplay and explicit preload behavior.

**Gate.** 20 posters, one playing video, seeks across chapters, stall/recovery, rapid track/source changes, detached PiP and native background/foreground. Measure metadata requests, live decoders, time to first frame, dropped video frames and static-control commits. Verify track failure leaves playback usable. [Web player](../../apps/web/registry/fabricator/shared/ui/video-player.tsx) and [native player](../../apps/web/registry/native/ui/video-player.tsx).

### 9. Audio Player

**First change.** The waveform already memoizes bars and the web playhead writes a CSS variable. Root media-state updates and native `useAudioPlayerStatus` still deliver clock changes to a larger tree. Separate transport events from time display. Put smooth progress on the visible seek surface, update accessible values and elapsed labels at meaningful boundaries, and move continuous native scrub feedback off the JS gesture path. Preserve the existing continuous seek behavior, commit position and event order. Sample buffer ranges on events that can change them.

**Gate.** One playing waveform among 50 idle players, 100,000 input peaks, resize, scrub, playback-rate change, unknown duration, background audio and source failure. Measure bar derivations on resize separately from elapsed-time updates. Target zero waveform reconstruction from clock ticks and zero visual loops for offscreen players. Measure metadata/Expo player cost before applying the feed activation policy. [Web player](../../apps/web/registry/fabricator/shared/ui/audio-player.tsx) and [native player](../../apps/web/registry/native/ui/audio-player.tsx).

### 10. Image Compare

**First change.** Web drawing already updates the curve, clip and handle directly. Pointer moves still read `getBoundingClientRect()`, rebuild an eight-sample array and set uncontrolled React state. Cache gesture bounds, invalidate on ancestor scroll, resize or transformed-layout changes, and use a bounded sample buffer. Coalesce drawing to the newest sample per frame while preserving velocity, ARIA values, controlled updates and live/commit callbacks. Native uses Reanimated and SVG clipping. Profile path paint and image decode independently before changing renderers.

**Asset path and gate.** Compare an above-the-fold pair with a scrollable gallery, using display-sized assets and 4K originals. Measure transferred bytes, decode-to-visible, peak decoded memory and drag paint. Support responsive sources when the installed image API cannot express display size. Prioritize a visible pair and defer distant pairs without double-fetching. Test failed/slow second image, pointer cancellation, resize mid-drag, keyboard steps, labels and rapid source replacement. Target at most one draw per displayed frame and zero repeated bounds reads while geometry is stable. [Web gesture](../../apps/web/registry/fabricator/shared/ui/image-compare.tsx) and [native renderer](../../apps/web/registry/native/ui/image-compare.tsx).

### 11. Morph Island

**First change.** Web `draw()` reads the computed radius and writes width, height, radius and scale every spring frame. Sample radius when starting or retargeting a morph, invalidate on an effective theme/style change, and skip identical writes. Use the active content observer's measurements where they match the current border-box semantics. Native registers a frame callback that returns early at rest. Activate it on morph or press and unregister/deactivate on settle, interruption and unmount. Preserve inactive state contents and their identity.

**Gate.** One active island beside 50 idle islands, same-size state switches, press interruption, content growth from a font or counter, and reduced motion. Count callbacks during five idle seconds, computed-style reads per active frame and layouts in surrounding content. Compare spring position, radius, hit box and final bounds frame by frame. Trial a transform-only outer layer only if layout dominates and text, clipping, focus and sibling placement match. [Web spring](../../apps/web/registry/fabricator/shared/ui/morph-island.tsx) and [native spring](../../apps/web/registry/native/ui/morph-island.tsx).

## Shipping sequence

1. **Establish reproducible baselines.** Extend the runner one scenario at a time, starting with the first three components. Verify it measures the intended operation by deliberately disabling the existing fast path in the fixture. Add a registry-item size report with runtime dependencies, initial/deferred chunks and incremental cost in a combined app. The existing React package size guard measures its published exports, which have a different scope.
2. **Ship bounded work first.** Land decoration range bounds, page-local edits and the native tree window separately with behavior tests first. Then tackle large-file rendering/tokenization and table retention. Compare small-input latency, memory, client bytes and time to first correct result for every change. Promote only the paths that improve the measured bottleneck.
3. **Ship gesture and editing changes.** Run Kanban, Canvas, Editor and Event Calendar scenarios in that order. Reuse the existing tracked store or editor selectors where a trace shows unrelated subscribers updating. Keep snapshots stable until their value changes and verify server/hydration snapshots for shared web source. [React external store contract](https://react.dev/reference/react/useSyncExternalStore).
4. **Ship media and motion changes.** Measure one instance and feeds independently, including device power/idle traces. Prototype deferred code, workers, horizontal windowing and drawing changes individually. Keep the simpler implementation when a prototype misses its target, increases the default bundle disproportionately, or changes interaction semantics.
5. **Verify each implementation through installation.** Exercise copy-in source on both bases, native where shipped, desktop WebViews for gestures/media, and the React package where it exports the item. Run `bun run check`, `bun run test`, full `bun run registry:build` for registry edits, applicable base/native parity checks, and `bun run demo check` for changed demos. Check installed pages in light/dark, keyboard-only, phone/desktop and axe, plus device screen readers. Record before/after traces, screenshots for visual work, and unresolved measured floors. Update the unreleased changelog and its component badges as user-visible changes land.
