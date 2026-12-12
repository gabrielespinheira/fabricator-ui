# React and React Native component parity

## Implementation status, 12 December 2026

All 127 component pages now have both docs halves, both built registry payloads and matching explorer entries. The 19 additional App Shell references are checked against both export lists. Density lives in theme settings and Foundations. The six guides below moved to their owners with redirects. Existing install names remain available.

Native Data Table uses the shared hook and model with virtualized rows. Date Picker supports time selection and editable text, File Diff supports wide split views, Event Calendar renders draft notices, Field shares accessible text, and vertical Drawers snap. Chart Kit exposes the presence hook and exit props. The checker now reads local named prop aliases, catches props moved between declared parts and rejects stale or incomplete exceptions.

### Verification and remaining work

- All 127 demos opened on the iPhone simulator with zero reported warnings or failures. Verified Data Table paging and a same-day time edit. The browser suite exercised 106 live previews in both themes, including sorting, selection, editing and filtering by search. Axe reported no violations in the main content of the six tested destinations at phone and desktop widths.
- Strict parity accounts for 144 of 163 UI files after exceptions. The 19 helper files below and 14 blocks remain deferred. The Data Table renderer has 93 recorded slot and style differences. Native lacks the web column manager, drag resizing and fixed pinned columns. The Expo demo resolves TanStack from the existing workspace. The installed item declares its own dependency.
- The checker compares names and declared parts. Full TypeScript assignability, inherited props, callback signatures, default behavior and fresh CLI installs still need consumer fixtures. Run Android and screen-reader checks before claiming device parity. Android Editor remains read-only. Track the remaining interaction differences in the [compatibility guide](../../apps/web/content/docs/installation/react-native-differences.mdx).
- The original inventory below records the starting point. Its counts and route statuses predate implementation.

## Original audit

Based on `3802da78` plus the local Density change.

**Keep Toast as the notification component.** Fold Sonner into its migration guide and retain the existing adapters. Move five other one-sided pages to their owners. Build Data Table for native. That would leave 127 component pages, each with a working React and React Native example. The count assumes all six moves and no additions.

## What the site actually serves

| Docs under `/docs/components` | Pages | What ships |
| --- | ---: | --- |
| Both platforms | 126 | 126 paired registry items |
| React Native tab only | 5 | Direction and Sonner ship on both. Fabricator Root, Text and Time Wheel have standalone native items only. |
| React tab only | 2 | Data Table ships on web. Typography is a guide with no item on either platform. |
| Total | 133 | 129 web items, 131 native items, 128 common names |

The sidebar's 152 includes 19 additional [App Shell references](../../apps/web/content/docs/app-shell). All 19 titles resolve to exports in both `app-shell.tsx` files, including `IconSlot`. They share the parent install. Check the snippets on both targets and link to the parent's platform selector. Avoid creating 19 registry entries.

I checked the page files, generated native halves, registry declarations, built web and native JSON, source shapes and exception records. I reproduced “Not on React yet” on [Sonner](http://localhost:4000/docs/components/sonner). This is a static catalog audit with a browser spot check. Device behavior, fresh consumer installs and package export coverage still need verification.

[The route](../../apps/web/app/(app)/docs/[[...slug]]/page.tsx) infers React from the absence of a generated native-only marker and React Native from the presence of a native MDX half. [The generator](../../apps/web/scripts/build-native-docs.mts) creates a native-only stub when there is no authored web page. Missing prose can therefore produce an incorrect availability claim. [The page test](../../apps/web/lib/component-page-set.test.ts) explicitly allows Sonner and Direction. A missing live preview also says nothing about installation. Of 131 native halves, 109 request a live preview, Message Scroller has a static image, and 21 have neither preview tag.

## Decisions for all seven one-sided pages

| Page | Evidence | Proposed destination and acceptance test |
| --- | --- | --- |
| [Sonner](../../apps/web/registry/fabricator/shared/ui/sonner.tsx) | Web exports `Toaster` and uses the external `sonner` function. [Native](../../apps/web/registry/native/ui/sonner.tsx) exports its own `toast`, `ExternalToast` and `ToasterProps` over Toast. It discards `position`. A later dialog can cover a toast. | Remove the separate listing after adding a compatibility section to [Toast](../../apps/web/content/docs/components/toast.mdx). Keep both install paths. Show imports, mapping from callable toast to the manager, action handlers, IDs, duration, pending/success/error, dismissal and unsupported placement. Test repeated IDs, rejected promises, unmount and overlays. Never redirect the registry payload to a different API. |
| Direction | Web re-exports Base UI's provider and hook. [Native](../../apps/web/registry/native/ui/direction.tsx) returns children and always reports `ltr`. | Remove the listing. Explain left-to-right support in the introduction's compatibility section. Preserve imports. Test nested providers and document the differing result for `rtl`. A real RTL feature would require layout, gestures and keyboard changes together. |
| Fabricator Root | [Native root](../../apps/web/registry/native/ui/fabricator-root.tsx) owns gestures, safe areas, device sizing and overlays. | Move to [React Native installation](../../apps/web/content/docs/installation/react-native.mdx#wrap-your-app). Keep the native setup dependency. Verify a fresh app with an overlay, keyboard and safe area. |
| Text | [Native Text](../../apps/web/registry/native/ui/text.tsx) provides a required text host, styling context and helpers. | Move its API and example to [Typography foundations](../../apps/web/content/docs/foundations/typography.mdx) under React Native. Preserve the native item and all exports. Test nested text, scaling, truncation and inherited control styles. |
| Time Wheel | Web Time Input installs `ui/time-wheel.tsx`. [Native Time Input](../../apps/web/registry/native/items/forms.ts) depends on a separate `time-wheel` item whose docs metadata already points to Time Input. | Move both examples to [Time Input](../../apps/web/content/docs/components/time-input.mdx). Keep the standalone native install and the existing web file. Verify direct imports after installing Time Input, bounds, 12/24 hour mode, snapping and accessibility adjustment. |
| Typography | [Reading examples](../../apps/web/content/docs/foundations/typography.mdx) have no registry item. Foundations already covers type roles. | Merge the examples into Typography foundations alongside native Text. Preserve heading anchors, copyable examples and links. Verify reading and control roles at all densities. |
| Data Table | [Web](../../apps/web/content/docs/components/data-table.mdx) installs a complete item with typed cells, a hook and a model. Native has Table, with no Data Table item or cells. | Keep the page and show accurate web-only status until the native implementation passes the tests below. Never substitute a plain Table installation. |

**Deletion boundary.** Remove redundant catalog entries and generated stubs only once the destination works. Keep old commands, file targets, exports, props and slots. A later API deletion needs a separately approved breaking release, migration examples, changelog and checks of downstream imports. Do not stub platform-only infrastructure on web just to enable a tab.

## Where both tabs hide gaps

[Strict parity](../../apps/web/scripts/check-native-parity.mts) passed with 142 of 163 web UI source files clean after exceptions, 21 deferred and zero unaccounted missing files. It separately reported 14 deferred blocks, outside this component audit. Its denominator includes helpers and bundled parts. [The comparator](../../apps/web/scripts/native-parity.ts) checks web names against native, pools inline props across functions, permits extra native exports and maps some host props. It misses named prop aliases, per-part mismatches, incompatible types and ignored values.

[The exception file](../../apps/web/registry/native/parity-exceptions.json) contains 11 prop and two export records. Six Date Picker props and one File Diff export surfaced in a fresh unfiltered comparison of the page entry files. Check the other records against resolved types and behavior before retiring them. **32 two-tab pages have no native differences entry**, including all four of Date Picker, Event Calendar, File Diff and Kanban.

| Priority | Surface | Difference and required proof |
| --- | --- | --- |
| P0 | Date Picker | Native lacks the web field contract for `editable`, `hasTime`, `hasSeconds`, `step`, `hourCycle` and `timeLabel`. Compose the existing native time controls. Test single and range values, same-day clock edits, invalid input, clearing, bounds and daylight-saving changes. |
| P0 | Event Calendar | Native lacks `renderDraftNotice` and `fullCalendar`. Render the draft callback in the native editor. Keep engine-specific options explicitly web-only, expose shared behavior through portable props and document unsupported options. Test draft cancellation, validation failures, drag changes and time zones. |
| P0 | File Diff | Web exports `FileDiffView` and accepts `view`. Native wraps unified rows only. Add the type and working split presentation on wide layouts. Define narrow-screen behavior and test switching, long lines, empty patches and line numbering. |
| P0 | Editor | [Native code](../../apps/web/registry/native/ui/editor.tsx) selects the editable native view on iOS. Android renders read-only. State this before installation, include development-build requirements, and gate an Android editing claim on typing, selection, undo, paste and persistence on device. |
| P0 | Field, Drawer | Native Field lacks the web description/error wiring. Verify VoiceOver and TalkBack announce the right label, error and help on Input and Textarea. Drawer accepts and discards `snapPoints`. Implement snapping and test controlled state, keyboard, back, cancellation and nested scrolling. |
| P1 | Theme Toggle, User Menu | Both accept `variant` and `start` without the web reveal. Test actual theme changes and reduced motion. Record the effect limitation separately from the supported prop types. Assess cost before introducing a capture dependency. |
| P1 | Chart Kit and charts | Check `useChartPresence` and `leaving` at their public import boundary. Verify inspection, exit, empty data and accessible values across every chart using the kit. |
| P1 | Carousel, Tabs, Progress, Skeleton | Native rewind differs from continuous looping. Verify position announcements and focus, overflow and selected-tab visibility, indeterminate status and motion, and the Blueprint loader fallback. Test reduced motion and long labels. |
| P1 | Command, Dropdown Menu, Resizable, Table | Native preserves result order, maps lateral placement to bottom, lacks panel collapse and lacks row spans respectively. Compare each supported value and callback with the web contract. Implement portable behavior or identify the exact limitation before the example. |
| P1 | App Shell, App Nav, Sidebar, Tab Strip, Toolbar, File Tree | Verify phone sheets, tablet rail, drag/reorder, action reachability, selection, keyboard and focus restoration. Provide an accessible alternative for each pointer gesture. |
| P1 | File Upload, Audio Player, Video Player, Chat Input, Toast | Test URI assets versus browser files, permission refusal, canceled picks, playback interruption, offline errors, send-key behavior and overlay stacking. Document host responsibilities. |

### Resolve the 21 deferred files by owner

Only Data Table and `data-table-cells` represent a missing top-level feature. For the other 19, compare public imports, exported parts and behavior before adding files. A feature implemented inline on native can satisfy a user action while still breaking an import.

| Owner | Deferred files | Verify |
| --- | --- | --- |
| Kanban | `kanban-{actions,card,column,composer,drag,toolbar}` | Card and column movement, composition, cancellation, action access |
| Properties | `property-{controls,editor,files,icons,manager,settings,value}` | Editing, validation, attachments, settings, value changes |
| Canvas, Record View | `canvas-commands`, `record-view-parts` | Action invocation and composed detail views |
| Citation, Image Generation | `citation-hover-card`, `image-generation-viewer` | Touch disclosure, accessible preview, dismissal and focus return |
| Message Actions, Tool Approval | `message-actions-button`, `tool-approval-menu` | Accessible actions, scope choice, cancellation and pending decisions |

## Implementation order

1. **Lock the inventory first.** Extend the existing page-set and native parity tests. Join docs, registry items, generated payloads and platform metadata by slug in both directions. Include `registry:component` where user-facing. App Nav, User Menu and Workspace Switcher use that type on web and `registry:ui` on native. Keep the existing Form compatibility exception under Field. Classify the example helper and Sounds separately. Assert all 19 shell part imports. Fail a fixture where a missing web document hides a real item.
2. **Make the six moves together with navigation tests.** Use registry metadata for compatibility, setup, foundation and bundled items. Keep file types and targets intact. Teach the docs producer and explorer builders which items own pages. Author destinations before removing generated stubs. Update groups, galleries, search, setup, demos, `public/llms.txt`, changelog badges, sitemap and registry links. Cover old HTML and Markdown routes, platform queries, fragment anchors and copy-page output. For anchors, preserve the original IDs at the destination. Check [explorer install names](../../apps/web/lib/component-explorer.ts), which still maps Data Table to four prerequisites. Update the owning conventions in COMPONENTS.md and docs/WEBSITE.md, PLATFORMS.md and COMPONENT-GROUPS.md.
3. **Prove the public contract.** Extend the current checker with TypeScript-resolved declarations per export and part. Include re-exports, named prop types, generics, callback payloads, requiredness, defaults, controlled state, variant values, slots and return types. Compile shared usage fixtures against both installed trees. Check supported package subpaths separately. Review the 14 entry files with native-only exports in the inventory. Preserve useful host additions. Record intentional host mappings such as click/press, keyboard/touch, DOM refs/native handles and browser links/router actions. Require a reason, date, owner, test and review point for each remaining difference. Fail CI on new, stale or unmatched exceptions.
4. **Publish accurate capability notes and close P0 gaps.** Use the existing native differences source and generator. Distinguish missing items, platform-specific behavior, unsupported OS features and preview availability. Where a browser preview cannot run, show an accurate capture or a runnable device example with prerequisites and an explicit fallback for load failure. Add failing behavior tests before each implementation. Close P1 by owner and verify every deferred part.
5. **Deliver native Data Table as its own feature.** Map web exports, typed column helpers, cells, model and `useDataTable` first. Share pure sorting, filtering, selection, pagination and editing logic. Isolate DOM rendering and native virtualized rows, gestures and accessible actions. Test stable row IDs, controlled and server-driven state, stale requests, retry, loading, empty versus filtered-empty, invalid edits, rollback, focus and large lists. Validate narrow screens, horizontal scroll and tablet resizing. Ship the native item, dependencies, demo, docs and changelog together. Remove both deferrals only after clean installation and passing fixtures.

### Release gates

- Run `bun run registry:build`, then in `apps/web` run `bun run native:docs`, `bun run native:parity --strict`, `bun run native:previews` and `bun run native:previews:check`. Rebuild twice and check for stale or unrelated generated changes. Run root `bun run check`, `bun run test` and `bun run demo check` when demos change.
- Verify fresh and upgrading web and Expo consumers, including old Sonner, Direction, Time Wheel, Text and Fabricator Root imports. Confirm no dependency is lost through reclassification. Compare package builds and size changes where affected.
- Exercise both tabs and deep links for every remaining component. Check keyboard, touch, light/dark, narrow/wide, density, large text, reduced motion, axe, VoiceOver and TalkBack on web, iOS and Android as applicable. A browser simulation alone cannot certify native behavior.
- Exit when every catalog component installs and demonstrates the same portable API on both platforms, each host difference has a tested explanation, and no unsupported option silently succeeds. If a move breaks an install or deep link, restore its previous classification and route while keeping the compatibility implementation.

## Page-by-page inventory

Each row names the route suffix. W means React web and N means React Native. The docs and install columns are independent. “Tier” is the current label from [native differences](../../apps/web/registry/native/differences.ts), not an audit verdict. A dash means unclassified or inapplicable. Preview describes native MDX markup, not a successful runtime test.

The last column reports the raw entry-file comparison before exceptions. S counts missing slot names and P counts missing style placeholders. Plus names occur only on the native side of that comparison. These are review leads. A blank comparison means the lightweight scan found no difference in the names it reads. It cannot certify behavior or inherited props.

| Component | Docs | Install | Tier | Preview | Source findings |
| --- | --- | --- | --- | --- | --- |
| accordion | WN | WN | same | live |  |
| alert | WN | WN | same | live |  |
| alert-dialog | WN | WN | same | live |  |
| app-nav | WN | WN | touch | live |  |
| app-shell | WN | WN | touch | live | S7, P6 |
| area-chart | WN | WN | - | none |  |
| aspect-ratio | WN | WN | same | live |  |
| attachment | WN | WN | same | live |  |
| audio-player | WN | WN | engine | none | S7, P6 |
| avatar | WN | WN | same | live |  |
| badge | WN | WN | same | live | +`badgeTextVariants` |
| bar-chart | WN | WN | - | live |  |
| blueprint | WN | WN | engine | none |  |
| bot-face | WN | WN | touch | live |  |
| bottom-nav | WN | WN | touch | live |  |
| breadcrumb | WN | WN | same | live |  |
| bubble | WN | WN | same | live |  |
| bump-chart | WN | WN | - | live |  |
| button | WN | WN | same | live | +`ButtonJoinedContext`, +`buttonTextVariants` |
| button-group | WN | WN | same | live |  |
| calendar | WN | WN | engine | live | +`DateRange` |
| candlestick-chart | WN | WN | - | live |  |
| canvas | WN | WN | engine | none |  |
| card | WN | WN | same | live |  |
| carousel | WN | WN | engine | live |  |
| chat-input | WN | WN | touch | none | S2, P2, +`ChatInputFile` |
| checkbox | WN | WN | same | live |  |
| citation | WN | WN | - | none |  |
| collapsible | WN | WN | same | live | +`DisclosurePanel` |
| color-picker | WN | WN | touch | live | S2, P2 |
| combobox | WN | WN | engine | live |  |
| command | WN | WN | engine | live |  |
| composition-chart | WN | WN | - | live |  |
| context-menu | WN | WN | touch | live |  |
| context-window | WN | WN | - | live |  |
| data-table | W | W | - | - | See page decision |
| date-picker | WN | WN | - | live | prop `editable`, prop `hasSeconds`, prop `hasTime`, prop `hourCycle`, prop `step`, prop `timeLabel`, S5, P5 |
| delta | WN | WN | - | live |  |
| device | WN | WN | touch | live | +`useDeviceInsets` |
| dialog | WN | WN | same | live |  |
| direction | N | WN | noop | live |  |
| donut-chart | WN | WN | - | live |  |
| drawer | WN | WN | engine | live |  |
| dropdown-menu | WN | WN | same | live |  |
| editor | WN | WN | engine | none | S13, P14 |
| empty | WN | WN | same | live |  |
| event-calendar | WN | WN | - | none | S2, P4 |
| fabricator-root | N | N | - | none | See page decision |
| field | WN | WN | same | live |  |
| file-diff | WN | WN | - | none | export `FileDiffView`, S1, P3 |
| file-tree | WN | WN | touch | none |  |
| file-upload | WN | WN | touch | live | S2, P1, +`FileUploadFile`, +`FileUploadPicker`, +`FileUploadPickerProvider` |
| folder | WN | WN | touch | live |  |
| funnel-chart | WN | WN | - | live |  |
| heat-calendar | WN | WN | - | live |  |
| hold-button | WN | WN | touch | live |  |
| hover-card | WN | WN | touch | live |  |
| image-compare | WN | WN | touch | live |  |
| image-generation | WN | WN | touch | live |  |
| input | WN | WN | same | live |  |
| input-group | WN | WN | same | live |  |
| input-otp | WN | WN | engine | live | +`REGEXP_ONLY_CHARS`, +`REGEXP_ONLY_DIGITS`, +`REGEXP_ONLY_DIGITS_AND_CHARS` |
| instrument-dial | WN | WN | - | live | P1 |
| item | WN | WN | same | live |  |
| kanban | WN | WN | - | none | S1 |
| kbd | WN | WN | same | live |  |
| label | WN | WN | same | live |  |
| line-chart | WN | WN | - | none |  |
| markdown | WN | WN | same | none | S1, P1 |
| marker | WN | WN | same | live |  |
| message | WN | WN | same | live |  |
| message-actions | WN | WN | - | none |  |
| message-scroller | WN | WN | engine | image |  |
| model-picker | WN | WN | touch | live |  |
| morph-island | WN | WN | same | live |  |
| multi-select | WN | WN | engine | live |  |
| navigation-menu | WN | WN | touch | live |  |
| number-field | WN | WN | touch | live |  |
| pagination | WN | WN | same | live |  |
| particle-chart | WN | WN | - | live | S1 |
| password-strength | WN | WN | same | live |  |
| pie-chart | WN | WN | - | live |  |
| popover | WN | WN | same | live |  |
| preview-rail | WN | WN | touch | live |  |
| progress | WN | WN | same | live |  |
| properties | WN | WN | - | live |  |
| questionnaire | WN | WN | same | live | S1, P1, +`QuestionnaireAnswers`, +`useQuestionnaire` |
| radar-chart | WN | WN | - | live |  |
| radial-chart | WN | WN | - | live |  |
| radio-group | WN | WN | same | live |  |
| rating | WN | WN | touch | live |  |
| record-view | WN | WN | - | live | P1 |
| resizable | WN | WN | engine | live |  |
| sankey-chart | WN | WN | - | live |  |
| scroll-area | WN | WN | same | live | S2, P2 |
| segmented-meter | WN | WN | same | live |  |
| select | WN | WN | touch | live |  |
| separator | WN | WN | same | live |  |
| sheet | WN | WN | engine | live | +`SheetOverlay` |
| sidebar | WN | WN | touch | live | S1, P2, +`SidebarChevron`, +`SidebarFrameContext`, +`SidebarIcon`, +`useShellInsets`, +`useSidebarLayout`, +`useSidebarMenuRow`, +`useSidebarPortal` |
| signal-map | WN | WN | - | live | P3 |
| skeleton | WN | WN | same | live | +`usePulse` |
| slide-to-confirm | WN | WN | touch | live |  |
| slider | WN | WN | same | live |  |
| sonner | N | WN | engine | live | P8, +`ExternalToast`, +`ToasterProps`, +`toast` |
| spinner | WN | WN | same | live |  |
| status-bar | WN | WN | - | live | P1 |
| stepper | WN | WN | same | live |  |
| switch | WN | WN | same | live |  |
| syntax-highlight | WN | WN | same | none |  |
| tab-strip | WN | WN | touch | live | P1 |
| table | WN | WN | same | live |  |
| tabs | WN | WN | same | live |  |
| test-results | WN | WN | - | none | P1 |
| text | N | N | - | live | See page decision |
| text-motion | WN | WN | engine | live |  |
| textarea | WN | WN | same | live |  |
| theme-toggle | WN | WN | engine | none |  |
| time-input | WN | WN | touch | live | S1 |
| time-wheel | N | N | touch | live | See page decision |
| toast | WN | WN | engine | live | +`ToastBody`, +`ToastIcon`, +`ToastItem`, +`ToastManager`, +`ToastMessage` |
| todo-list | WN | WN | - | live |  |
| toggle | WN | WN | same | live |  |
| toggle-group | WN | WN | same | live |  |
| tool-approval | WN | WN | - | none | P1 |
| tool-call | WN | WN | - | none |  |
| toolbar | WN | WN | touch | live |  |
| tooltip | WN | WN | touch | live | S1, P2 |
| treemap | WN | WN | - | live |  |
| typography | W | - | - | - | See page decision |
| user-menu | WN | WN | same | live |  |
| video-player | WN | WN | engine | none | S6, P6 |
| workspace-switcher | WN | WN | same | live | S1, P3 |
