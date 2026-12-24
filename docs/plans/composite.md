# Composite

Implementation plan · 12 December 2026 · Release pass 24 December 2026

> The [release pass](#release-pass) at the end records what changed since this plan. Where the two differ, it wins.

**Keep the name Composite** in the header and the docs. Explain how Primitives give a design structure and Traits add interactions.

A reader should be able to open a drawer, see which line makes it float, remove its backdrop, change the motion and copy the resulting code. An agent should be able to find the same example by URL, read the props in Markdown and install exactly what the example imports.

## What ships

- **[Composite on the website](#the-website)** at `/composite`. One guided lesson, interactive coverage of all seven primitives and ten Traits, and eight UI recreations.
- **[Composite in the docs](#the-docs)** at `/composite/docs`. An overview, three collapsible groups, a reference per building block, an Examples index and a page for every example. That gives us 27 docs pages, plus the website page.
- **Working source** for the primitives and Traits used by the lessons. Publish only verified import paths, props and install commands. Keep the existing components available to applications that need the full interaction.

The examples teach appearance and local interaction. They use sample data. They do not implement account changes, persistence, uploads, application routing or the full state machines of the original components. The teaching controls and the docs shell can use existing Fabricator UI components. The recreation inside each preview has a stricter rule described [below](#eight-ui-recreations).

## The website

### Entry and navigation

Add **Composite** between Components and Blocks in [siteConfig.navItems](../../apps/web/lib/config.ts). The shared [SiteHeader](../../apps/web/components/fabricator/site-header.tsx) supplies the homepage and full-width routes. Verify the mobile menu and command menu receive the same entry. Keep Get started visible. Check the narrowest desktop header at the current breakpoint and move the switch to mobile earlier if the extra label collides.

Build `apps/web/app/(app)/composite/page.tsx` next to Features. Reuse its static page layout, metadata conventions, preview stage, typography, syntax highlighting and copy control. Add a canonical URL, social preview and [sitemap entry](../../apps/web/app/sitemap.ts). Use the existing site settings for theme, density, shape and motion. No new settings panel.

### Examples walkthrough, from a Surface to a Drawer

Place the working drawer sketch under Examples after the individual lessons. Use a framed application viewport containing a short terms document and an Agree button. Keep the document, viewport and code aligned as the construction changes. The example starts assembled. The reader can step back to one Surface or jump to any step.

```text
Drawer
[Surface] [Content] [Float] [Fade] [Resize] [Motion]

┌──────────────────────────────────────────────────────────┐
│ [Composite] [Original]                             Reset │
│                                                          │
│   ┌──────────────────────────────────────────────────┐   │
│   │ Usage terms                                    × │   │
│   │ Document text                                    │   │
│   │ 12 photos                                 Agree  │   │
│   └──────────────────────────────────────────────────┘   │
│ Entrance [Slide]  Speed [Smooth]   Read docs   Hide code │
├──────────────────────────────────────────────────────────┤
│ drawer.tsx                                     Copy code │
│ <Motion enter="slide">                                   │
│   <Resize axis="y">                                      │
│     <Surface level={5}>…</Surface>                       │
│   </Resize>                                              │
│ </Motion>                                                │
└──────────────────────────────────────────────────────────┘
```

The sketch shows an excerpt. Copy code always returns the complete selected step, including imports and local state. Publish code only after the actual source compiles.

| Step    | Visible change                                         | What the reader can try                                                     |
| ------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| Surface | A raised panel on the page                             | Compare a transparent layout parent with levels 0, 3 and 5.                 |
| Content | Text, icon button, scrollable body and a raised footer | Change the document length. See why a second Surface is useful.             |
| Float   | The panel docks to the bottom of the preview           | Switch between the bottom and right edges. Keep the page itself stationary. |
| Fade    | The scene behind the panel dims                        | Adjust backdrop strength without fading the document.                       |
| Resize  | A grip changes panel height or width                   | Drag or use the keyboard. Switch edges and observe the axis change.         |
| Motion  | Opening and closing now have a transition              | Replay a slide or fade, then try instant motion. The backdrop still dims.   |

Highlight the changed lines and explain one consequence per step. Selecting a step must actually remove later pieces from the rendered tree and code. Use the same drawer source as the Examples page. Keep Agree local, show a brief acknowledgement and offer Reset. Frame viewport-bound examples using the existing preview frame pattern. Trap neither the site nor the reader inside a demo.

### Explore the pieces

Give all seven Primitives and ten Traits their own sections on the page. A sticky index highlights the current lesson and links to each section. On smaller screens offer a jump menu and chapter links. Keep existing links such as `/composite?trait=fade#traits` working and share new links as `/composite#fade`.

Each lesson pairs a short explanation and controls with its own live preview. On phones put the preview between the description and controls. Keep the example mounted while opening or closing View code. Update the copyable code with the selected values. Reset only the current lesson. Include a direct link to its reference.

Finish with an Examples index. Give the preview and source the full available width at every breakpoint. Put the controls under the preview and open the code beneath them on request. Keep the code open while stepping through the Drawer. In the docs, expand the source by default. Each entry opens its reconstruction, lists the pieces used and links to the real component. Include **Original / Composite** so readers can compare the same content at the same size without a layout jump. Keep the original in a separate preview module, outside the copied source.

## The docs

Give Composite its own documentation at `/composite/docs`. Share the App Shell and page layout with the library docs. Use a toy brick for **Overview**, followed by a **Reference** section. Scope sidebar preferences, search and pagination to Composite. The entire Primitives and Traits rows toggle their children without navigating. Examples links to its index and has a separate chevron to toggle its children. The active branch opens on first load, client navigation and Back. Preserve other branches the reader opened. Use the same hierarchy in the phone drawer.

```text
Composite
  Overview                      /composite/docs
  ▾ Primitives
      Surface                   /composite/docs/primitives/surface
      Group                     /composite/docs/primitives/group
      Text · Icon · Image · Button · Input
  ▾ Traits
      Float                     /composite/docs/traits/float
      Motion · Drag · Drop · Sort · Scroll · Fade · Resize · Swipe · ContextMenu
  ▾ Examples                    /composite/docs/examples
      Avatar                    /composite/docs/examples/avatar
      Card · Search input · Tooltip · Tab strip · Drawer · Carousel · Kanban
```

Each leaf gets a page. Primitives and Traits are groups only. Use kebab-case slugs, including `context-menu`, `search-input` and `tab-strip`. Preserve the order shown. Overview explains how to choose a primitive, a Trait or an existing component. The Examples index shows a live example and links to all eight studies.

- Create `apps/web/content/docs/composite/index.mdx`, an `examples/index.mdx` page, the leaf MDX files and ordered folder metadata. Register the folder in [the docs tree](../../apps/web/content/docs/meta.json).
- Use [docs-explorer.ts](../../apps/web/lib/docs-explorer.ts) to keep the categories in teaching order. Keep Composite out of the library sidebar and use the same order for its previous and next links. Redirect the former `/docs/composite` pages and Markdown exports to the new section.
- [DocsAppShell](../../apps/web/components/fabricator/docs-app-shell.tsx) consumes that model. Verify default expansion, current-page styling, badges, search, mobile closing and focus restoration there. Preserve the existing Components count and gallery filters. Composite is outside the eight component groups.
- Keep existing canonical component pages, including Button, Input, Text and Context Menu. A Composite reference explains the part's role in composition, links to the existing component and shares its API data. Use distinct search labels such as “Button · Composite / Primitives” and “Button · Components”. Do the same for Motion in Foundations and Traits.
- Include all 27 pages in search, sitemap, `public/llms.txt`, Markdown exports and the full text export. Extend [the link coverage test](../../apps/web/lib/llms-index.test.ts) to normalize nested `index.mdx` URLs. Export readable snippets and prop tables even when the interactive preview is absent. Check the docs copy action as well as direct `.md` requests.

### Reference page template

1. **Purpose.** Start with a concrete decision. For Group, explain when a layout needs a shared set of items. Link to Surface for arranging those items.
2. **Try it.** Stack a full-width working preview, editable props and highlighted source. Reset returns to the documented defaults. A callback preview shows what fired and which item it targeted.
3. **Install and use.** Show the verified install command, consumer imports, simplest use, then one controlled example. Include platform differences where they matter.
4. **Properties.** Group by part and purpose. Show name, exact type, allowed values, default or inheritance, required status, effect, valid combinations and platform support. For events show payload, timing, cancellation and ownership of the next value. Use stacked rows on phones.
5. **Composition.** Show one pairing, one failure to avoid and which element owns focus or input. Link to examples that use the piece. Explain touch, keyboard, screen reader and reduced motion behavior where relevant.

For example, the **Fade** lesson opens on a scrollable list. Scroll to the bottom and the bottom edge clears. Change the example to **Backdrop** and the same control now dims the scene behind a panel. Below the preview, highlight the prop that changed. Link to **Motion** under “Animate the change” and to **Drawer** under “See it in a component”. This lets a reader see the difference between opacity, masking and timing before reading the API table.

## What each reference teaches

These are proposed teaching targets for implementation. Existing source takes precedence over proposed prop spellings. Resolve gaps in the public API before publishing the corresponding lesson. Never display a working control for an option the installed code ignores.

### Primitives

| Page    | Properties and parts to cover                                                                                   | Live lesson                                                                                                                                       |
| ------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surface | Level, flex or grid layout, direction, alignment, gap, padding, shape and radius                                | Turn one layout into a card and a nested footer. Show transparent layout versus level 0.                                                          |
| Group   | Stable item IDs, selection mode, controlled or default selection, disabled items, orientation and change events | Build tabs from Button and Surface using itemId and panelFor. Keep the installed Tabs component in the page controls. Keep the layout on Surface. |
| Text    | Semantic heading or paragraph, typography role, emphasis, editable value, draft change, commit and cancel       | Change an item's title, cancel with Escape, then commit. Preserve the heading level while changing the type role.                                 |
| Icon    | Fabricator icon, size, supported style, inherited color and accessible name                                     | Compare automatic and explicit strokes across icon sizes. Use a named root import.                                                                |
| Image   | Source, alternative text, dimensions, aspect ratio, fit, focal point, loading and fallback                      | Crop the same local image two ways, then show a broken source. Explain responsive web and optional Next Image settings separately.                |
| Button  | Variant, size, disabled, press, href and child content                                                          | Compare a local action with a real link. Show the rendered semantics and an icon-only button.                                                     |
| Input   | Type, value, change event, multiline, disabled, invalid, accessible label and start/end slots                   | Add a search icon and a clear button. Show why clearing keeps the editing focus.                                                                  |

Composite defaults to Squircle. A Surface passes its shape to descendants and subtracts its padding from nested corners. A primitive can override its own shape. Use the [existing shape roles and presets](../../apps/web/registry/fabricator/radius.ts). Group is logical and must not introduce a layout box. Give children a stable identity independently of an input's editable value or a button's form value.

### Traits

| Page        | Properties and parts to cover                                                        | Live lesson                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Float       | Reference, placement, offset, bounds, collision handling and open state              | Anchor a hint near an edge, then dock a panel to the preview viewport. Show how moving the anchor changes placement. |
| Motion      | Speed, motion role, entry and exit, text effect, splitting and sequencing            | Apply inherited speed to a group, reveal text by word and switch a panel from slide to fade.                         |
| Drag        | Axis, bounds, handle, disabled, start, move, end and cancel                          | Move a note freely, then lock it to one axis. Escape restores its position.                                          |
| Drop        | Accepted payload, target ID, over state, rejection and drop event                    | Move a sample card into a valid lane. Explain why a second lane rejects it. Include a button alternative.            |
| Sort        | Group, item IDs, axis, handle, move policy and move event                            | Reorder saved views, keep one fixed and move an inactive item without activating it. Sort means manual order here.   |
| Scroll      | Axis, viewport constraints, overflow, scrollbar and position events                  | Compare a horizontal strip with a vertical document. Reveal a focused item without scrolling the page.               |
| Fade        | Edge mask or backdrop, edges, extent, strength and overflow awareness                | Fade the ends of a scroller, then dim a drawer's background. Keep foreground content legible and interactive.        |
| Resize      | Axis, handle, minimum, maximum, snap points, value and change events                 | Resize a split pane by pointer and keyboard. Change the bounds and show the size clamping.                           |
| Swipe       | Direction, threshold, completion, cancellation and disabled state                    | Reveal an action or advance a slide. Recover from a partial swipe and offer explicit buttons.                        |
| ContextMenu | Target ID, actions, labels, disabled and destructive actions, open and action events | Open the same menu on two different rows by pointer, keyboard or touch. Demonstrate targeting without selecting.     |

Motion consumes [foundation speeds and springs](../../apps/web/registry/fabricator/motion.ts) and reuses [Text Motion](../../apps/web/registry/fabricator/shared/ui/text-motion.tsx). The existing speeds are smooth, default, snappy and instant. Local overrides must respect reduced motion. Fade sets the mask or dimming. Motion changes it over time. Float positions content. Focus, modal isolation and dismissal still belong to the relevant accessible interaction.

## Eight UI recreations

Each example page starts with the finished result, a comparison with the original and a short explanation of what is reproduced. Follow with the assembly steps, the full source, a list of linked primitives and Traits, one variation and a link to the production component. State what is intentionally omitted next to the code.

| Example and original                                                   | Allowed pieces for the main idea                                      | What to reproduce and where to stop                                                                                                                                   |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Avatar](../../apps/web/content/docs/components/avatar.mdx)            | Image, Surface, Text                                                  | Portrait, shape and initials fallback. Leave out group overflow.                                                                                                      |
| [Card](../../apps/web/content/docs/components/card.mdx)                | Surface, Image, Text, Icon, Button                                    | A project preview with title, metadata and action. Compare layout and elevation independently.                                                                        |
| [Search input](../../apps/web/content/docs/components/input-group.mdx) | Input, Icon, Button                                                   | Leading icon, typing and clear action. No remote search.                                                                                                              |
| [Tooltip](../../apps/web/content/docs/components/tooltip.mdx)          | Button, Float, Surface, Text, Motion                                  | A named hint on hover and focus with Escape dismissal. Link to Tooltip for full timing and pointer travel.                                                            |
| [Tab strip](../../apps/web/content/docs/components/tab-strip.mdx)      | Surface, Group, Button, Text, Icon, Scroll, Sort, ContextMenu, Motion | A row of locally selectable saved views with reordering and a menu. Use pressed buttons unless real tab and panel semantics are implemented. Omit document lifecycle. |
| [Drawer](../../apps/web/content/docs/components/drawer.mdx)            | Surface, Text, Button, Icon, Float, Fade, Scroll, Resize, Motion      | The framed opening lesson. Keep it a contained, non-modal panel with a close action. Explain the production Drawer’s focus and dismissal guarantees.                  |
| [Carousel](../../apps/web/content/docs/components/carousel.mdx)        | Group, Surface, Image, Button, Icon, Swipe, Motion                    | One picture at a time with previous and next actions, bounded swiping and a current position. Omit autoplay and infinite looping.                                     |
| [Kanban](../../apps/web/content/docs/components/kanban.mdx)            | Surface, Group, Text, Button, Drag, Drop, Scroll                      | Two lanes, a movable card, a rejected drop and an equivalent move button. Omit the board engine and persistence.                                                      |

**Enforce the constraint in code.** Restrict the example source to the seven primitives, ten Traits, React state, local fixture data and Fabricator icon assets. Allow only the documented parts of those APIs. No raw layout elements, direct gesture libraries, prebuilt target components, CSS replicas or local helper components that hide a forbidden import. Check imports and JSX through the TypeScript syntax tree, including aliases and local re-exports. Keep the comparison original, controls and preview frame outside that boundary. The installed pieces may reuse existing low-level engines internally.

## Implementation and verification

### 1. Prove the source and installation model

Start each increment with a failing test for the next observable behavior. Keep the tests with the model or page they cover. The verification list below applies throughout implementation.

- Inventory current exports and signatures before writing examples. Button, Input, native Text and ContextMenu already exist. Reuse them and add compatible optional props where needed. Verify Button with href renders an anchor on web and uses the native navigation path. Verify Input slots place actions alongside the actual input. Treat these as implementation work until tested.
- Build the simplest Card with Surface, Text and Button first. Add the image and icon when those pieces are ready. Prove a clean install, one interactive lesson, a reference, a UI-only example and a Markdown export from the same source. Keep unfinished routes out of public navigation.
- Follow the [registry ownership rules](../REGISTRY.md). Extend existing items, use shared library modules for reusable internals, and publish genuinely new UI components through the normal component pipeline. For every new UI item retain its canonical component page, group, examples and gallery obligations. Composite pages are learning guides, never a second registry or aliases that overwrite an existing item.
- Keep the public contract consistent between Base UI and a future native port. Use platform adapters for gestures, positioning, image and link rendering. Label the platform support in each lesson and the registry docs. Avoid package imports unless the export map and a clean consumer prove them. No dependency or package release is assumed.

### 2. Build the lessons once

- Use one typed catalog in `apps/web/lib/composite.ts` for kind, slug, display name, order, summary, docs URL, demo ID and related entries. Keep renderers out of the navigation data. Use explicit lazy imports for interactive previews. Sidebar groups, website selectors and related links read the catalog. Check MDX metadata against it.
- Keep reference rows keyed to public prop types. Mark inherited platform props separately and link their underlying element. Check authored defaults against the implementation and validate preset choices against the exported token lists. Playground controls expose a useful subset of the full reference. Compile every published snippet, including controlled examples with event handlers, against a clean copy-in project.
- Reuse the Features preview stage and the Components playground's controls, value formatting and prop rows. Extract shared code only where both routes use it. Keep pure state and code formatting in tested models. Use the existing source formatting, icon restoration, Shiki and CopyButton pipeline. Default snippets come from the rendered example. Changed controls must update the rendered JSX and copied text together, including escaped strings, imports, callbacks and initial values.
- Author examples under `apps/web/examples/base/` following the [component authoring rules](../../COMPONENTS.md). Use the existing MDX previews and source tooling. Native source follows the native example pipeline. Register an MDX helper only if the existing blocks cannot render the lesson. Include complete code in exported Markdown. Do not rely on fetching the website from the docs.
- Render the written lesson and initial source statically. Load interactive demos on demand, reserve their dimensions, unmount inactive gesture listeners and close portals on navigation. Compare route JS and first-load requests with Features. Keep unused gesture, media and syntax-highlighting work out of the initial client bundle.

### 3. Deliver in reviewable increments

| Order | Deliverable                                                                 | Exit check                                                                                               |
| ----- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1     | Contract inventory and Card slice                                           | A copied example compiles in a clean project and matches the preview.                                    |
| 2     | Website layout, docs hierarchy and shared source controls                   | Test deep links, mobile navigation, pagination, copy and reset with the slice.                           |
| 3     | Remaining primitives, Avatar and Search input                               | All seven primitives have examples, tested props and accessible names.                                   |
| 4     | Float, Fade, Motion, Scroll and Resize with Tooltip and Drawer              | The opening lesson runs in its frame and respects reduced motion and keyboard input.                     |
| 5     | Drag, Drop, Sort, Swipe and ContextMenu with Tab strip, Carousel and Kanban | Gesture conflicts, cancellation and keyboard alternatives pass. All 17 pieces appear in the recreations. |
| 6     | Full references, Examples index, header link and release checks             | All 27 docs pages and the public showcase are reachable, tested and cross-linked.                        |

### 4. Handle failures and verify the release

- Write failing Vitest tests first for catalog completeness, slug uniqueness, collapsible group ordering, docs neighbours, active expansion, missing entries, URL parsing, reset, code generation and allowed example imports. Extend `docs-explorer.test.ts`, `explorer-coverage.test.ts` and `llms-index.test.ts`. Preserve the existing order when no Composite pages are present.
- Test nested Groups, removed items, edit cancellation and text composition. A long press on a label opens its menu, a held grip sorts, a normal swipe scrolls. A cancelled gesture commits nothing. Drag owns live coordinates and Motion handles settling. Closing a floating child returns focus to its trigger without closing its parent.
- Reserve space during preview loading. On failure keep the text and code readable and offer Retry. If source fails, keep the preview and retry source separately. Clipboard denial leaves selectable source and a manual copy instruction. Never show a copied confirmation after a failed write. Test a missing image, empty group, long label, rejected drop, disabled control and interrupted transition. Reset cancels transient interactions.
- Run `bun run registry:build` after registry edits, then `bun run check`, `bun run test` and `bun run rebrand --check`. Run the documented Base UI dry run and clean install, native docs and parity checks, and `bun run demo check` for demo changes. Verify generated changes through the owning builders. Test the production build within the [website memory budget](../WEBSITE.md#build-memory).
- Verify all routes, hashes and Markdown exports. Test the header, sidebar toggles, Examples index links, search, deep links, Back, copy and replay in the running site. Check phone, tablet, desktop and the header breakpoint in both themes, all density settings and reduced motion. Verify keyboard-only operation, screen-reader names, visible focus, touch targets, no layout shifts or console errors, and axe on every new page including open overlays. Exercise supported native interactions on iOS and Android.
- Capture before and after images of the homepage header and docs navigation. Capture the new page, lesson steps and original versus recreation at matching sizes. Review visual differences separately from intentionally omitted functionality.
- Update [website conventions](../WEBSITE.md), relevant component and registry guidance, the Fabricator skill and the unreleased changelog with the appropriate new or updated entries. Keep versions unchanged. No deployment is part of this plan.

## Release pass

24 December 2026. What was missing before Composite could ship with a release, and what was decided.

**It ships in the React package.** `@fabricator-ui/react/composite` is built with the components, so an app has one copy of Button, one theme and no stylesheet to load. The separate package carried its own copy of the controls it uses and of the tokens, and ignored the app's theme. `@fabricator-ui/composite` remains as a re-export.

**One file per part.** The three large files became one per Primitive and Trait behind a barrel, so an app bundles what it imports. The shared pieces have one job each: turning a press into a drag, lifting a piece out of the page, scrolling near an edge, choosing a destination.

**Nothing renders while something moves.** Drag, Resize and Swipe write to the element once per frame. Content that reads the live state renders on its own. Sort has its own engine in place of dnd-kit, because dnd-kit rendered every row on each step and restyled the whole list when a drag started.

**Corners and type follow the library.** The default shape comes from the theme instead of always Squircle. Text takes the steps of the type scale instead of its own six names.

**Tests drive a real browser.** Pure rules stay in unit tests. `composite:test` covers what a person does, by mouse, touch and keyboard, in right-to-left, reduced motion and contrast themes, from the source and from the built package. `perf composite` holds a budget for each mount and each gesture.

**React web only.** The native gap is recorded in the [parity exceptions](../../apps/web/registry/native/parity-exceptions.json). A port needs its own gesture and layout engine.
