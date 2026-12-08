# Component UX pass: Modern Web Guidance

A read of the registry's components against the Modern Web Guidance catalog (`npx modern-web-guidance`, skill version 2026_12_03), looking for UX and accessibility gains that keep the look. Seventeen findings, three of them bugs. Before and after wireframes for each: [`modern-web-ux/index.html`](modern-web-ux/index.html) (open in a browser; sections marked Live use the real platform feature).

## Method

- 57 guides retrieved and condensed into checkable rules: every component pattern guide that matches a registry item (dialog, tooltip, tabs, accordion, menu, carousel, progress, skeleton, table, sortable table, toolbar, copy button, …) plus the cross-cutting ones (color, dark mode, forms, IME, scroll hints, form factors).
- Each rule checked against the sources that ship: `registry/bases/<base>/ui`, the overrides in `registry/fabricator/{base,radix,aria}/ui`, `registry/fabricator/shared`, the style maps in `registry/styles/fabricator` and the foundations in `registry/fabricator/foundations.ts`.
- The suspected bugs were measured on the running site (port 4000) with headless Chrome. Evidence in [`modern-web-ux/evidence/`](modern-web-ux/evidence/).
- Already right, left alone: checkbox and radio hit areas (upstream's `after:-inset-*`), Spinner's reduced motion, Input OTP's `one-time-code` and `inputMode`, Syntax Highlight's copy button, Chat Input and Editor's IME handling, Theme Toggle's system mode, Combobox's `overscroll-contain`, Message Scroller's `content-visibility`, Data Table's selection announcements, the Fabricator-only controls' ARIA (Rating, Image Compare, Time Wheel, File Tree, players).

## Decisions

- **Keep the primitives.** The guides build from native `<dialog>`, popover, `<details>` and `<input switch>`. Swapping Base UI, Radix and React Aria for them would break the superset (contract 1) and base parity (contract 5), and the primitives already give focus management. Every change here applies the guidance on top of them.
- **Keep the look.** Changes live in media queries the default look never hits (`forced-colors`, `prefers-contrast`), in overflow cases that are broken today, or in ARIA, keyboard and timing.
- **Upstream styles untouched.** Fabricator style maps and overrides only, so `bun run test:parity` is unaffected.
- **Browser support.** Baseline widely available features ship plainly (`:user-invalid`, `overscroll-behavior` on scrollers, `scroll-padding`). Newer ones are progressive with today's behaviour as the fallback: `hidden="until-found"` (not Safari), `field-sizing` (Baseline June 2026), scroll-driven fades (already behind `scroll-fade`'s own fallback).
- **One logic home.** New logic is a pure model with a colocated test (`keyboard-model`, the Data Table sort announcement, the carousel key routing), per COMPONENTS.md.

## Evidence

| Check                                | Result                                                                                                                                                               |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dialog with long content at 390×700  | Spans −656px to 1357px; `overflow-y: visible`, `max-height: none`. Title, close and footer unreachable. [Screenshot](modern-web-ux/evidence/dialog-tall-390x700.png) |
| Dialog under `forced-colors: active` | Dialog `box-shadow: none`; focused input `outline: none`, `box-shadow: none`: no focus indicator                                                                     |
| Tabs with six triggers at 390px      | 486px list in a 373px container, `overflow-x: visible`; both ends clipped. [Screenshot](modern-web-ux/evidence/tabs-overflow-390.png)                                |
| Table at 390px                       | `table-container` 343px of content in 276px; no `tabindex`, role or name; no mask                                                                                    |
| Progress `value={null}`              | Indicator has no width; no indeterminate rule in `progress.css`                                                                                                      |
| Carousel source                      | `onKeyDownCapture` on the root; `disabled={!canScrollNext}` on the focused button; slides `role="group"` without position                                            |
| Enter handlers in text fields        | 11 components with no composition check, 4 with `isComposing` but no `keyCode 229`                                                                                   |
| Field wiring                         | 19 of 25 examples and blocks using `FieldError` wire `aria-describedby` by hand; 6 don't                                                                             |

## Findings

Priority: **P0** a bug or a blocker for a group of people, **P1** a clear UX gain, **P2** polish. Effort: S under half a day, M a day or two, L more.

### 01 Forced colors: surfaces and focus · P0 · M

- **Problem.** Surface edges and focus rings are `box-shadow` ("the ring is the edge"). Forced-colors mode removes box-shadows and forces backgrounds, so popovers, menus and dialogs lose their edge, focused controls show nothing, and checked, selected and filled states (checkbox, switch, slider range, progress, the selected tab's raised pill) flatten.
- **Guidance** (`color`). Don't convey borders or state with `box-shadow`; in `@media (forced-colors: active)` provide `outline`/`border` in system colours. `forced-color-adjust: none` only where colour is the information.
- **Change.** One `@media (forced-colors: active)` block in `foundations.ts`'s base layer, keyed on `data-slot`s and roles so no component source changes: surfaces `outline: 1px solid CanvasText`; fields and buttons the same; `:focus-visible` `outline: 2px solid Highlight; outline-offset: 2px`; checked controls, slider range, progress indicator and switch track `background: Highlight`; selected tabs, toggle and segmented items a 2px `Highlight` underline; disabled `GrayText`. `forced-color-adjust: none` on Color Picker swatches, chart series and Syntax Highlight tokens. Add the rule to COMPONENTS.md's Focus section.
- **Bases.** All, through the foundations. **Native.** Not applicable (iOS and Android have no forced-colors mode; their increased-contrast settings are a separate audit).
- **Tests.** A `forced-colors.browser.mjs` check (Playwright or puppeteer, `emulateMediaFeatures`) asserting a non-`none` outline on a focused input, button and menu item, and on an open popover and dialog. Manual pass in Chrome's forced-colors emulation and on Windows High Contrast (Night sky, Desert).
- **Scenarios.** Light and dark themes underneath; every density; disabled and invalid fields; the fluid hover highlight (must not draw a second outline); charts with their table fallback.

### 02 Root color scheme per theme · P2 · S

- **Problem.** The `.dark` block swaps tokens only; Input alone sets `scheme-dark`. next-themes sets `color-scheme` for Next.js apps by default, but an app that toggles `.dark` itself gets light scrollbars, `<select>` popups, date pickers and autofill inside a dark UI.
- **Guidance** (`dark-mode`). Apply `color-scheme` to `:root`; browsers read the root to theme native UI.
- **Change.** `:root { color-scheme: light }` and `.dark { color-scheme: dark }` in the foundations' base layer. Keep Input's own classes (a light preview inside the dark site needs them).
- **Tests.** Extend `fabricator-init-css.test.ts` to assert both declarations.

### 03 Scrollbar contrast · P2 · S

- **Problem.** Fine-pointer thumbs are 8% of the foreground on a transparent track, with no path for people who ask the OS for more contrast.
- **Guidance** (`adapt-scrollbar-to-contrast-preferences`). An explicit `@media (prefers-contrast: more)` override; never transition `scrollbar-color`.
- **Change.** In `foundations.ts`, under `prefers-contrast: more`: thumb at 55% foreground, track at 6%; the `::-webkit-scrollbar-thumb` rules the same. The default look stays.
- **Considered.** Raising the default thumb to 3:1 changes the look; left to a design call.

### 04 Dialog, Alert Dialog, Sheet: tall content · P0 · S

- **Problem.** `cn-dialog-content` is `inset-0 m-auto h-fit` with no maximum height or overflow; tall content runs off both ends with the page locked, so the title, close button and actions are unreachable (measured above). Phones in landscape and an open keyboard hit it with ordinary forms. `cn-sheet-content` has no overflow either, and `cn-command-list` scrolls without containment inside non-modal popovers.
- **Guidance** (`dialog`, `prevent-page-scroll-under-modal-dialog`). Keep the dialog within the viewport, scroll inside it, `overscroll-behavior: contain` on its scroll container.
- **Change.** Style maps only: `cn-dialog-content`, `cn-dialog-content-aria`, `cn-alert-dialog-content` (and its aria rule) get `max-h-[calc(100dvh-2*var(--density-16))] overflow-y-auto overscroll-contain scroll-fade`; `cn-sheet-content` `overflow-y-auto overscroll-contain`; `cn-command-list` `overscroll-contain`. The close button stays absolutely positioned, so it scrolls with the title; a sticky header is a follow-up only if a block needs it.
- **Native.** Check the native Dialog and Sheet with long content; they render through their own scroll views, so likely an exception-free no-op.
- **Tests.** A browser check that opens a dialog with 40 paragraphs at 390×700 and asserts the title's top ≥ 0 and the last button reachable by scrolling the dialog; same for a sheet.
- **Scenarios.** Short dialogs unchanged (no fade when nothing scrolls); a dialog with a Select or Combobox inside (its popup must still position against the trigger while the dialog scrolls); a form whose submit shows an error at the bottom; keyboard opening on iOS (`dvh`); compact and spacious densities.

### 05 Tooltip: first-open delay and toggletips · P2 · S

- **Problem.** `TooltipProvider` defaults `delay` to 0 (as upstream), so moving across a toolbar flashes a tooltip on every icon. Tooltips never open on touch, so help that lives only in a tooltip is lost on phones.
- **Guidance** (`tooltip`, `hovercard`). A delay before showing (platform default 0.5s), 0 once one is open; tooltips carry only missable clarification; help goes in a toggletip opened by click, tap and hover.
- **Change.** The Fabricator tooltip overrides default the provider delay to about 400ms (Base UI `delay`, Radix `delayDuration`, Aria `delay`); the provider's group timeout keeps neighbours instant and the travel animation unchanged. A `popover-toggletip` example per base (Popover with `openOnHover` on Base UI, a hover-and-click trigger on Radix and Aria) and a DESIGN.md line: a tooltip names a control, help is a toggletip.
- **Native.** No hover on native; note it in the docs, no exception needed.
- **Considered.** `interestfor` and `popover="hint"` are Chrome-only today; the primitives already meet WCAG 1.4.13 (hoverable, Esc, persistent).

### 06 Inline editors: IME-safe Enter · P0 · M

- **Problem.** Enter in a text field commits without checking for an active composition in 11 components: Tab Strip rename, Data Table cell editor, Kanban board and column titles, Record View, Property Manager, Property Controls, Color Picker hex, Date Picker and Time Input typing, and the Automation block's title. Kanban Composer, Property Editor, Property Settings and File Tree check `isComposing` but not `keyCode 229`, which Safari needs. Japanese, Chinese and Korean typists commit half-converted text.
- **Guidance** (`ime-safe-enter-submit`). Every custom Enter handler returns early on `event.isComposing || event.keyCode === 229`, including single-line rename and dialog fields.
- **Change.** `registry/fabricator/shared/lib/keyboard-model.ts` with `isImeComposing(event: Pick<KeyboardEvent, "isComposing" | "keyCode">)` and its test; every handler above calls it first for Enter and Escape, in the three bases and the shared components. Chat Input and Editor move their private checks to it.
- **Tests.** Per component, Enter with `isComposing: true` and with `keyCode: 229` does not commit; plain Enter still does. Manual: macOS Japanese input in Safari and Chrome.

### 07 Field: link the description and error · P1 · M

- **Problem.** Field is layout only; `FieldDescription` and `FieldError` aren't tied to the control, so screen readers hear the label and value only. Authors wire ids by hand (19 of 25 places), 6 miss it. `FieldError` is `role="alert"`, which interrupts as the message changes while typing.
- **Guidance** (`accessible-error-announcement`, `forms`). Tie errors with `aria-invalid` and `aria-describedby`; set them when the visual error shows; don't announce while the person is typing.
- **Change.** New `field.tsx` override per base with a `FieldContext` (control id, description id, error id, invalid). `FieldLabel` fills `htmlFor`, `FieldDescription` and `FieldError` fill `id`. New Input and Textarea overrides, plus the Select trigger, Combobox input and Number Field, merge `id`, `aria-describedby` (error first) and `aria-invalid` from context, with author props winning. `FieldError` becomes `aria-live="polite"` and is announced when it first appears. Remove the hand-wired ids from the 19 examples.
- **Considered.** Base UI's own `Field` primitive wires this for Base UI inputs only; Radix and Aria would differ, so one context for all three.
- **Native.** Field's native item passes the description and error as `accessibilityHint` on the control; confirm or add an exception.
- **Tests.** One test per base: the control's `aria-describedby` lists the error and description ids, `aria-invalid` follows `data-invalid`, explicit props win, a Field with two controls (a checkbox group) labels each.

### 08 Input, Textarea: errors after interaction · P1 · S

- **Problem.** Only `aria-invalid` is styled, so native constraints (`required`, `type="email"`, `pattern`, `min`) give no feedback without JS; authors who style `:invalid` show errors on pristine forms.
- **Guidance** (`validate-input-after-interaction`, `required-field-feedback`). Style `:user-invalid` (Baseline widely available) and keep `aria-invalid` in sync.
- **Change.** Every rule that styles `aria-invalid:` on a native field (Input, Textarea, Input Group, Number Field, Input OTP) also styles `user-invalid:`; Field's label and error follow with `has-[:user-invalid]:`. The Field context (item 07) sets `aria-invalid` on the control's `invalid` event and clears it on valid input, so assistive tech matches the screen.
- **Scenarios.** Submit with empty required fields (all turn red at once, focus moves to the first); fixing a field clears it live; a reset form returns to quiet; React Hook Form or Zod errors keep working through `aria-invalid`.

### 09 Chat Input: grow with field-sizing · P2 · S

- **Problem.** Chat Input sets `height: auto` and reads `scrollHeight` on each input event: a forced layout per keystroke in the component most sensitive to typing latency.
- **Guidance** (`form-fields-automatically-fit-contents`). `field-sizing: content` with min and max sizes; script only as the fallback.
- **Change.** `cn-chat-input-textarea` gets `field-sizing-content`; the resize code runs only when `CSS.supports("field-sizing", "content")` is false. The one-line "wraps" check moves to a `ResizeObserver`.
- **Gate.** Record a Performance trace typing 200 characters before and after; ship only if the forced layouts go and nothing else regresses.

### 10 Tabs: when they don't fit · P1 · M

- **Problem.** The list is `inline-flex` with visible overflow; extra tabs are clipped at both ends and can't be reached (measured above). Tab Strip already handles overflow; Tabs doesn't.
- **Guidance** (`tabs`, `scrollability-affordance-hints`). Tabs never wrap; overflow scrolls on its own axis with edge hints, and the selected tab is scrolled into view.
- **Change.** `cn-tabs-list` (horizontal): `max-w-full overflow-x-auto overscroll-x-contain no-scrollbar scroll-fade-x`, start-aligned while overflowing. The Tabs overrides scroll the selected trigger into view on value change (`scrollIntoView({ block: "nearest", inline: "nearest" })`, instant under reduced motion). The fluid hover selection must follow the scroll; check it measures in the list's scroll coordinates. Vertical tabs unchanged.
- **Native.** The list becomes a horizontal `ScrollView`, or a dated exception.
- **Scenarios.** Two tabs (unchanged), many tabs, a long label, keyboard arrows past the edge, a tab selected from outside (URL state) on first render, dark and light fades on the `subtle` variant.

### 11 Accordion, Collapsible: find in page · P1 · M

- **Problem.** Closed panels are `display: none`, so find-in-page and `#fragment` links can't reach their text.
- **Guidance** (`accordion`, `search-hidden-content`). `hidden="until-found"` on collapsed panels; open the item on `beforematch`.
- **Change.** Base: `hiddenUntilFound` on `AccordionPrimitive.Panel` and `Collapsible.Panel` (Base UI 1.9). Radix: `forceMount`, `hidden="until-found"` while closed and an `onbeforematch` listener that sets the item open; if that fights Radix's presence animation, a dated parity note. Aria: Disclosure already does it (`useDisclosure`); add a test. Check the bounce animation starts cleanly from a found state.
- **Support.** Chrome, Edge, Firefox 148+; Safari keeps today's behaviour.
- **Follow-up.** The same for inactive Tabs panels (the tabs guide asks for it) once Tabs has its overflow fix.

### 12 Table: the scroll container · P1 · S

- **Problem.** `table-container` scrolls sideways with no `tabindex`, role or name, and no hint of hidden columns.
- **Guidance** (`responsive-table`, `scrollability-affordance-hints`). `tabindex="0"`, `role="region"`, a name from the caption; hints only where more content exists.
- **Change.** The Table overrides add `tabIndex={0}`, `role="region"` and `aria-labelledby` (the caption's id) or an `aria-label` prop, only while the container overflows (one `ResizeObserver`), so tables that fit add no Tab stop. `cn-table-container`: `scroll-fade-x overscroll-x-contain` and the region ring through `usePointerFocus`, like the App Shell.
- **Considered.** The guide's stacked card layout on narrow containers changes the look; not proposed.

### 13 Data Table: sort semantics and the sticky head · P1 · S

- **Problem.** Every sortable header gets `aria-sort="none"` until sorted; sorts aren't announced; rows and cells take focus but the viewport has no `scroll-padding`, so a focused row can sit under the 40px sticky head or a sticky footer (WCAG 2.4.11).
- **Guidance** (`sortable-table`, `form-factor-adaptation`). `aria-sort` only on the sorted header, never `"none"`; one status announces the sort; scroll padding at least the sticky bars' height.
- **Change.** `data-table.tsx` in the three bases: `aria-sort` undefined when unsorted, `aria-description="Sortable"` on sortable header buttons, a visually hidden status fed by a pure `getSortAnnouncement(sorting, columns)` in `data-table-model.ts`. `cn-data-table-viewport`: `scroll-pt-(--data-table-head-height)` and a bottom padding equal to the footer when there is one.
- **Tests.** Model test for the announcement (single, multi-sort, cleared); a browser check that arrowing up from row 20 leaves the focused row fully below the head.

### 14 Carousel: keys, focus, positions · P1 · M

- **Problem.** Upstream's root handles `onKeyDownCapture`, stealing ← → from fields inside slides; when the focused Next button disables at the end, focus drops to `<body>`; slides have no position; nothing is announced; a vertical carousel still uses ← →.
- **Guidance** (`carousel`). Slides labelled "n of m"; a polite status after scrolling settles; redirect focus when a control disables; don't intercept keys from links, fields or buttons; `overscroll-behavior-x: contain` on the track.
- **Change.** A Fabricator carousel override (plain HTML and Embla, one source for the three bases if the imports allow, otherwise three thin copies): keys handled only when the target is the region or a slide, by orientation (`shouldHandleCarouselKey(target, orientation, key)` in a `carousel-model.ts`); focus moves to the other arrow when the focused one disables; each `CarouselItem` gets `aria-label` "n of m" (overridable); a visually hidden `role="status"` updates on Embla's `settle`; `overscroll-x-contain` (or `-y`) on the viewport. The `carousel-plugin` example gains a pause button and pauses on hover and focus (WCAG 2.2.2).
- **Native.** Check the native Carousel's accessibility labels; add positions there too.

### 15 Progress: indeterminate state · P1 · S

- **Problem.** `value={null}` renders an empty track; no rule styles the indeterminate state.
- **Guidance** (`progress`). Animate a short segment along the track; never stop it, slow it under reduced motion. Prefer a Spinner unless a value will follow soon.
- **Change.** `cn-progress-indicator`: a 35% segment animated with `translate` in `cqi` on Base UI's `data-indeterminate`, Radix's `data-state="indeterminate"` and a `data-indeterminate` the Aria source sets from `isIndeterminate`; `cn-progress-track` becomes a size container. Duration from the move role, multiplied under reduced motion instead of stopped (the foundations' reduced-motion rules don't touch it). A `progress-indeterminate` example; a DESIGN.md line.
- **Native.** Same animation through `useMotion`; or an exception.

### 16 Editor code block copy · P2 · S

- **Problem.** The Editor's code block copy swaps `aria-label` only (not reliably announced), leaves a rejected clipboard write unhandled, and never clears its timer.
- **Guidance** (`copy-button`). Confirm through a live region; handle failure.
- **Change.** Match Syntax Highlight's copy: an sr-only `aria-live="polite"` span, `try`/`catch` around the write, the reset timer in an effect with cleanup. Extract a shared `useCopy` only if a third copy button appears.

### 17 Skeleton: a loading region · P2 · S

- **Problem.** Skeletons are empty boxes; nothing tells assistive tech a region is loading or loaded, and focus can enter half-built content.
- **Guidance** (`skeleton`). `aria-busy="true"` and `inert` on the loading container, placeholders hidden from assistive tech, one status element present before loading that announces start and end.
- **Change.** Skeleton gets `aria-hidden` by default. The skeleton examples and the blocks' loading states (dashboard, members, mail) follow the pattern; DESIGN.md's loading row names it. No new component API.

## Status (2026-12-08)

Implemented, uncommitted: 01 to 08 and 10 to 17. Where the work differs from the findings above:

- **05.** The 400ms delay ships in the three tooltip overrides. The `popover-toggletip` example is not written; DESIGN.md names the pattern.
- **07.** Input and Textarea read the Field. Select trigger, Combobox input and Number Field don't yet. The hand-wired ids in the examples stay: the author's props win, so they still work. The control doesn't yet follow the browser's `invalid` event (08's sync).
- **09.** Not started: it waits for the performance trace.
- **11.** Radix can't: its Content renders children only while open, even with `forceMount`. Commented in the Radix overrides.
- **12.** The region's name comes from the caption, else the table's `aria-label` or `aria-labelledby`; no new prop. A grid (React Aria) gets the name but no Tab stop.
- **13.** "Sortable" is visually hidden text inside the header button, not `aria-description`, which the lint rules reject.
- **14.** The status updates on Embla's `select`, not `settle`, which never reached the handler in testing. Embla moves slides with transforms, so `overscroll-behavior` has nothing to contain. The `carousel-plugin` example is synced from upstream and keeps no pause button.
- **15.** Radix and React Aria needed Progress overrides: upstream Radix never passed `value` to the root.
- **17.** A `skeleton-loading-region` example per base shows the pattern. The blocks' loading states are unchanged.
- **Native.** Skeleton hides itself from assistive tech. Progress, Tabs, Carousel and Field have dated look exceptions.

## Order of work

Each line is one commit (Conventional Commits, scope in brackets) with its examples, docs and changelog entry.

1. **P0.** `fix(styles)` 04 dialog and sheet overflow · `fix(registry)` 06 IME guard · `feat(tokens)` 01 forced colors.
2. **P1.** `fix(registry)` 13 Data Table · `feat(registry)` 10 Tabs overflow · `feat(registry)` 12 Table region · `feat(registry)` 11 find in page · `fix(registry)` 14 Carousel · `feat(styles)` 15 indeterminate Progress · `feat(registry)` 07 Field wiring, then `feat(styles)` 08 `:user-invalid`.
3. **P2.** `feat(tokens)` 02 and 03 · `fix(registry)` 16 · `feat(registry)` 05 tooltip delay and toggletip · `docs(registry)` 17 skeleton pattern · `refactor(registry)` 09 only if the trace says so.

## Considered, not proposed

- **Native `<dialog>`, popover, `<details>`, `<input switch>`, customizable `<select>`.** Breaks the superset and base parity; the primitives already manage focus and dismissal.
- **Breadcrumb auto-collapse** (keep the first and last two, fold the middle). Changes layout and API; upstream's manual `BreadcrumbEllipsis` stays.
- **Anchor positioning, interest invokers, `popover="hint"`.** Floating UI already positions and flips every popup; the newer features are Chrome-first.
- **Toast queueing behind modals.** The primitives pause on hover and focus; holding toasts while a dialog is open is an app decision.
- **OS text scale (`<meta name="text-scale">`).** A page-level opt-in for the website and apps, not for components.

## Docs to update with the work

- COMPONENTS.md: forced colors under Focus; the IME rule under Responsive and input; overlay scroll containment under Shape or Rendering.
- DESIGN.md: tooltip vs toggletip, indeterminate Progress vs Spinner, skeleton loading regions.
- `apps/web/content/docs/changelog/unreleased.mdx` and its `updated` frontmatter for each touched component.
- `registry/native/parity-exceptions.json` for any native gap above.

## Done when

- [ ] Each item's change is in every base tree, the style rules carry why-comments, and no rule writes a fixed size, colour or duration.
- [ ] New logic (`keyboard-model`, the sort announcement, carousel key routing) is a tested model; `bun run check` and `bun run test` pass.
- [ ] `bun run registry:build` ran; `bun run test:parity` passes.
- [ ] Each change was seen in the running site: light and dark, keyboard only, phone and desktop widths, forced-colors emulation for 01, reduced motion for 10 and 15, a Japanese IME for 06, VoiceOver for 07, 13, 14 and 17; axe clean.
- [ ] Native items follow or have dated exceptions; `bun run native:parity` passes.
- [ ] The wireframes' "after" matches what shipped, or this plan says why not.
