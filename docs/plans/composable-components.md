# Composable Fabricator UI for agents and developers

Status: planning

## Goal and scope

Make the shortest working example the starting point for a real feature. An agent asked to build a work queue should find a board, open the same record from a table, add one product-specific field and handle a failed save without rebuilding the controls or copying their appearance.

Keep Fabricator's current look, density, typography, motion, focus and touch behavior. Start with one connected board, table, record and calendar using the same records. Prove the parts also work in an unrelated media library. Apply the resulting rules across the catalog. This plan covers Fabricator UI, its CLI, consumer skill and docs. Relay and SharpOS supply scenarios. Their source, data, business rules and upgrades stay with those projects.

## Decisions

The proposal below uses the recommended choices pending review.

| Decision       | Recommended choice                                                    | Alternative                                                                    | Status |
| -------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------ |
| Compatibility  | Add optional shortcuts and parts. Keep existing imports and defaults. | Replace APIs in a major release with migration tooling.                        | Open   |
| First delivery | Prove the board-to-record flow before rolling out across the library. | Cover every complex family together, or start with agent guidance alone.       | Open   |
| Discovery      | Share tested examples through CLI, skill and docs.                    | Limit discovery to skill and docs, or also maintain a dedicated MCP interface. | Open   |

## What breaks today

The 15 December 2026 study, `relay/outputs/relay-ui-audit.html` in the local checkout, measured Relay's 334 px view strip in 72 px at a 1,180 px window. At 390 px, 752 px of actions competed for 370 px. In two archived SharpOS captures the first card moved down 114 px as the header changed. Those are integration observations. They neither isolate a Kanban defect nor establish current SharpOS behavior.

A source review at `905ebaa4` found three ways Fabricator itself steers agents off course.

| Evidence                                                                                                                                                                                                                                                                                          | First change                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Patterns](../../skills/fabricator/patterns.md) points to Kanban and `board-01`. [The component chooser](../../skills/fabricator/components.md) also tells agents to assemble an actual board from Item and a drag library.                                                                       | Route stage-based work to Kanban. Link a minimal example, a small customization and the [complete block](../../apps/web/registry/fabricator/shared/blocks/board-01/page.tsx). |
| [Platform guidance](../../skills/fabricator/platforms.md) and [DESIGN.md](../../DESIGN.md) exclude native Data Table. The [native registry](../../apps/web/registry/native/items/data.ts) and [package exports](../../packages/react-native/package.json) include it.                             | Check availability from built artifacts, separate availability from interaction differences and show the installed version's options.                                         |
| Five advanced Data Table pages, including [the controller](../../apps/web/content/docs/advanced/data-table/controller.mdx), put `table` on the frame. [DataTable](../../apps/web/registry/fabricator/shared/ui/data-table.tsx) accepts view settings there. The table instance goes to its parts. | A strict local declaration probe reproduced TS2322 and passed with the frame prop removed. Correct all five examples and compile the actual examples distributed to agents.   |

The current [catalog test](../../apps/web/lib/skill-catalog.test.ts) checks name coverage. The [CLI skill tests](../../packages/cli/src/setup/skill.test.ts) check installation and links. Both can pass while a recommended composition fails to build.

## Expected behavior

[Open the interactive walkthrough](./composable-components.html) to try the board, table and record with shared sample data. The before and after examples distinguish current APIs from proposed changes. The simulations run locally and reset on reload.

An agent receives “Show jobs by stage, show the client on each card, and let me edit a due date without leaving the board.” It checks the project's dependencies, aliases and local wrappers, finds the board example by task and starts with the smallest version matching the installed target. It can explain which part owns the interaction and what the app supplies.

- **Start with defaults.** Give the board records, columns and one change handler. A read-only view omits mutations. Preserve an existing app wrapper when it already provides the behavior.
- **Change one detail.** Use a visible property for the client. If the client needs custom content, replace only that region. Keep title navigation, selection, menu, keyboard moves and drag behavior.
- **Change the layout.** Put filters in the page header and open a record from any view. Keep one controller per mounted view and one active record ID in the app. A checked row, a focused row and an open record are independent.
- **Recover.** A rejected edit retains the draft and exposes retry. A missing or forbidden record shows a safe state with a way back. Closing an overlay restores focus one level at a time, even after sorting.
- **Respect product boundaries.** The app chooses priorities, permission checks, routes, persistence, revision handling, time zones and conflict resolution. Fabricator supplies layout behavior, interaction mechanics, accessible defaults and feedback.

## Technical approach

### Teach three ways to use the same component

Show **start**, **customize one part** and **compose the layout** in that order. Each example changes one requirement against the same data. The advanced path uses the same rendering and behavior as the default. Keep simple primitives simple.

Use these rules for new APIs and preserve established names on existing components.

| When the app needs to…                      | Prefer                                                                             | What stays in Fabricator                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Supply data or choose a built-in appearance | Typed records, variants and field definitions                                      | Layout, tokens, responsive behavior and built-in states                     |
| Change one region                           | A named child for static content or a typed render callback for per-record content | The surrounding element, accessible name, ref, events and keyboard handling |
| Own state                                   | `value`, `defaultValue`, `onValueChange` or the existing domain equivalents        | One state owner, documented defaults and predictable callback timing        |
| Rearrange a feature                         | Exported parts wired to one controller                                             | Shared model, focus rules, feedback and accessible interactions             |

Every customization example identifies the required parent, what the callback replaces, what survives, which state is controlled and how to return to defaults. Use variants and semantic tokens for appearance. Reserve `className` for layout. A consumer that needs private imports, a second interaction engine, or selectors into component internals has found a gap worth testing.

Today this is enough for a mutable [Kanban](../../apps/web/registry/fabricator/shared/ui/kanban.tsx) with records shaped like `{ id, title, columnId }`. The app supplies the state and columns.

```tsx
<Kanban
  items={items}
  columns={columns}
  onCardsChange={(change) => setItems(change.apply)}
  openId={openId}
  onOpenCard={(item) => setOpenId(item.id)}
/>
```

For a new field, try `properties` and `view.visibleProperties` first. For a new command, use `getCardActions`. For a fully custom face, use `renderCard`. On web that path uses a button over the content in place of the default title link. Show the consequence next to the example. For a custom layout, use the root's child function with `KanbanToolbar` and `KanbanBoard`. Keep the root's announcements, notices and selection bar. Use `useKanban` directly only when the consumer takes responsibility for those pieces.

**Proposed addition to test first.** A board needs a live build result under the existing fields. A media queue needs a processing summary there. Both still need the standard title link and menu. If fields cannot express both, add one optional `renderCardFooter(item)` to the existing renderer type and pass it through the board, card and drag preview on both platforms.

```tsx
<Kanban
  items={items}
  columns={columns}
  getHref={(item) => item.url}
  renderCardFooter={(item) => <Badge>{item.buildResult}</Badge>}
/>
```

This sketch targets web. Native uses `onOpenCard` for navigation and has no `getHref` in its renderer type. The footer is supplementary content with the card's spacing and type. Interactive commands go through the menu. A full `renderCard` replacement owns the entire face and takes precedence. Document and test that combination. If a custom property solves both tasks cleanly, ship that example and omit the prop.

### Simplify the connected workflow

| Need                               | Starting point                                                                                                                                                                                                                               | Proposed change and limit                                                                                                                                                                                                                                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fit commands alongside views       | [Toolbar](../../apps/web/registry/bases/base/ui/toolbar.tsx), [AppShellHeaderActions](../../apps/web/registry/fabricator/shared/ui/app-shell.tsx), [editor fit logic](../../apps/web/registry/fabricator/shared/lib/editor-surface-model.ts) | Add an optional `ToolbarActions` part for command data. Reuse the shell's `id`, `label`, `onSelect`, `icon` and `disabled` shape. Prefer array order for priority and a separate primary action. Keep tabs, search and editable controls outside that list. Existing arbitrary children still scroll.                       |
| Show a table from the same records | [useDataTable](../../apps/web/registry/fabricator/shared/hooks/use-data-table.ts), `DataTable`, `DataTableContent`                                                                                                                           | First teach local `data`, typed columns, stable IDs and a bounded frame. Introduce `load` separately. Trial the shortcut below for the common case. Keep the existing parts for selection, custom search and pagination.                                                                                                    |
| Open and edit one record           | [RecordView](../../apps/web/registry/bases/base/ui/record-view.tsx), [PropertyList](../../apps/web/registry/fabricator/shared/ui/properties.tsx)                                                                                             | Map the shared ID to `open`, `onOpenChange`, `title` and `aside`. Reuse field definitions across cards and detail. Map supported fields explicitly to typed table columns. Keep one ID-based focus return policy with an app fallback for removed rows. Prototype scoped overlays only if nested controls fail.             |
| Save safely                        | [PropertyEditor](../../apps/web/registry/fabricator/shared/ui/property-editor.tsx), Button, Dialog and Sheet                                                                                                                                 | Test asynchronous rejection and synchronous throws. Model draft, confirmed value, edit session and pending save separately. Expose optional edit start and cancel callbacks only if needed to capture the original revision. Trial `busy` independently of `disabled`. Show a scrollable form body with reachable actions.  |
| Schedule an existing record        | [EventCalendar](../../apps/web/registry/fabricator/shared/ui/event-calendar.tsx) and [its controller](../../apps/web/registry/fabricator/shared/hooks/use-event-calendar.ts)                                                                 | Map records to events by ID. Start with `events` and `onEventChange`, then demonstrate `renderEvent` and controlled parts. Bind each Undo notice to its accepted change. Keep keyboard Undo on the latest eligible change. An unscheduled record gets a date through an accessible picker before considering external drag. |

**Proposed table shortcut.** For a local list, let the frame create its own controller and content. Keep typed columns and the same row callback in both paths.

```tsx
// Current composition
const table = useDataTable({ data: jobs, columns, getRowId: (job) => job.id })

return (
  <DataTable className="h-full">
    <DataTableContent
      table={table}
      onRowClick={(row) => openJob(row.original.id)}
    />
  </DataTable>
)
```

```tsx
// Proposed shorthand in the same bounded parent
<DataTable
  className="h-full"
  data={jobs}
  columns={columns}
  getRowId={(job) => job.id}
  onRowClick={(row) => openJob(row.original.id)}
/>
```

Use a typed shorthand branch that mounts a child owning `useDataTable` and the existing content. Preserve the current frame branch, its DOM props and child types. Reject mixing shorthand data with children or a second controller. Check generic inference, existing `ComponentProps` consumers and native View props. If those regress or two apps immediately need custom children, keep the short composition as a recipe. Never require a new table engine, app-wide schema or provider.

**Proposed command composition.** This is the complete command region in a header that already owns the active view and search. A secondary action keeps its handler and disabled state when it moves to More.

```tsx
<Toolbar aria-label="Job actions">
  <ToolbarActions
    primaryAction={{ id: "new", label: "New job", onSelect: createJob }}
    actions={[
      { id: "assign", label: "Assign", onSelect: assign, disabled: !canAssign },
      { id: "export", label: "Export", onSelect: exportJobs },
    ]}
  />
</Toolbar>
```

**Overflow rules.** Measure the remaining pane after the active view and primary action. Reserve More only when needed. Fold trailing commands in order, keep one interactive instance per command, and move focus to More if its focused command folds. If even the minimum cannot fit, put the actions on a second row. Reuse the editor's pure fit rules with regression tests for existing editor behavior. Keep DOM measurement and native layout events in their respective renderers.

**Editing rules.** Seed a draft once per record and field. A remote refresh must not overwrite dirty input. Notify the app of a conflict, keep the draft, and wait for an explicit retry or discard. Ignore stale completions after switching records. Block duplicate submissions at the form handler. Keep an upload queue activatable while busy. Make cancel restore the latest confirmed value. Retain the existing immediate path for simple toggles.

### Make examples the source agents read

Route a request to the smallest matching example. For “add a status to my cards”, return the field example before the complete board. For “build a workspace with saved views”, start with the block. Use a small task index keyed by stable recipe IDs. Authors supply task phrases, the preferred component, example IDs, supported customization points, required parents, app responsibilities and fallback guidance. Resolve imports, dependencies, platform availability and links from the built registry, package exports and parity data. Do not copy prop lists into a second schema.

```mermaid
flowchart TD
  A[Task descriptions] --> C[Recipe build]
  B[Web and native examples] --> C
  D[Registry and package exports] --> C
  C --> E{Consumer checks pass?}
  E -->|No| F[Fail with recipe and target]
  E -->|Yes| G[Verified examples and index]
  G --> H[Docs and Markdown]
  G --> I[Portable skill]
  G --> J[CLI task search]
```

- **Author once per renderer.** Use runnable examples under `apps/web/examples/base` and `apps/web/examples/native`. Reuse the block for the complete application. Keep a focused example independently compilable. Generate snippets from those sources, resolving package subpaths or copy-in aliases. Check a fresh package and a clean registry install independently. Blocks remain copy-in examples.
- **Deliver locally.** Keep the existing authored guidance. Generate a compact index and per-task snippets under `skills/fabricator/recipes/generated` with a documented producer and freshness check. Reuse the [CLI bundle](../../packages/cli/scripts/build.ts) and installed skill. Load one matching recipe on demand. Keep evaluation prompts outside the shipped skill. Keep the web component page, advanced topics, Markdown export and `llms.txt` aligned. Native differences stay in the generated guide.
- **Expose opt-in lookup.** Extend [search](../../packages/cli/src/commands/search.ts) and [docs](../../packages/cli/src/commands/docs.ts) with `--recipe`. Preserve current commands and JSON shapes without the flag. Rank exact task IDs, aliases and keyword matches deterministically. Return a short ranked list with reasons. An unknown task returns no fabricated match and suggests component search.
- **Check the actual project.** Read the relevant workspace's dependencies, package exports, `components.json` and existing imports. Prefer compatible local wrappers. Report ambiguous targets, changed copy-in source or older versions explicitly. Show a supported fallback or ask for the target if necessary. A matching export alone cannot prove a prop exists. Verify against local types before using newer options. Discovery is read-only and works offline from the bundled version.

A web package consumer could use the following two proposed commands.

```sh
npx fabricator-ui@latest search "jobs by stage" --recipe --json
npx fabricator-ui@latest docs board-record --recipe --json
```

The first result is `board-record` with the reason “move work between stages.” The second returns the recipe version, target and compatibility status, imports, minimal source, focused customization, application-owned state, accessibility checks and links. A copied-source app gets its aliases. An Expo app gets the native example and supported differences. Lookup leaves project files untouched. Offline use assumes the CLI or skill is already available locally.

### Decide which APIs earn a place

Fix false guidance first. Then try the current API in two unrelated features. If only discovery fails, improve the recipe. If both consumers reconstruct the same interaction, extract the smallest typed part or behavior. Require a demonstrated reduction in consumer code or duplicated state, equivalent behavior and unchanged default visuals. Record rejected proposals too.

| Next family                                     | Exercise before adding API                                                                                                                                                                                      |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Item, forms and overlays                        | Group settings rows in a static list and an externally virtualized list. Test long labels, label alignment, nested pickers and one reachable submit action. Add row position only if the list cannot convey it. |
| App Shell, Tab Strip and scrolling              | Compact tab trigger, custom scroller, bottom inset and panel restoration in a desktop workspace and a tablet inspector. Keep routing and the list engine local.                                                 |
| Chat Input, messages and Editor                 | Replace the composer editor while retaining tools, selection, attachment tray and focus. Preserve the reader's position during streaming. Try existing context and EditorKit first.                             |
| File Tree, calendar extensions and large boards | Try a trailing sync marker, external scheduling and a virtual board. Preserve rename, keyboard alternatives and one drag owner. Keep file operations and scheduling policy local.                               |
| Remaining catalog                               | Map each family to its shortest example and one real customization. Check task routing for every published item. Add advanced recipes only where the feature needs them.                                        |

## Implementation

- [ ] Freeze the current examples, installed versions, test data, agent prompts and baseline screenshots. Reproduce the audit cases in bounded fixtures. Record which failures are in the release, current source or consumer composition.
- [ ] Add failing checks for the contradictory Kanban route, missing native claims, invalid table frame props and stale snippets. Extend [skill evaluations](../../skills/fabricator/evals/evals.json) with feature prompts that omit component names. Record baseline outcomes before fixing guidance.
- [ ] Correct the conflicting guidance and five advanced examples. Build the connected fixture with current public APIs. Record the smallest remaining failure for each candidate addition.
- [ ] Add regression tests before changes to overflow, busy actions, focus return, stale panel state, async edits, canceled native sort and calendar Undo. Verify the historical web patch cases for number drafts, disabled range selection and redirected hover clicks against built exports before scheduling fixes.
- [ ] Implement proven fixes and the accepted shortcuts with tested shared models, Base UI rendering and native counterparts. Exercise the same interactions in the media library. Remove any experimental API that fails its comparison before publishing examples.
- [ ] Generate the recipe index and focused snippets. Add strict consumer compilation, stale-output checks and CLI lookup tests for both install paths. Generate candidates after registry compilation. Validate them against freshly built packages and copy-in consumers in CI before distribution. The standalone CLI build bundles the checked-in output without rebuilding the website.
- [ ] Update the portable skill, [consumer design guide](../../DESIGN.md), component pages, advanced references, Markdown exports and discovery links. Update [component conventions](../../COMPONENTS.md), [registry ownership](../REGISTRY.md), [CLI](../CLI.md), [platform](../PLATFORMS.md) and [website](../WEBSITE.md) guidance where changed. Regenerate native differences. Add user-visible changes and applicable badges to [unreleased](../../apps/web/content/docs/changelog/unreleased.mdx).
- [ ] Run the pilot acceptance checks below, compare agent results and review matching captures. Pause broader rollout if the recipes regress behavior or fail the agent target. Keep working existing paths available.
- [ ] Apply the same tests and decision rule to the remaining families. Publish a coverage table of tasks, verified targets, remaining overrides and intentional gaps. Recheck links, generated output, package size and project checks for each change.

## Acceptance Criteria

| Starting point and action                                                                                                                                                                                                                                               | Passing result                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Give a fresh agent six tasks without naming components. Build a stage board, add card metadata, open a table record, recover a rejected date edit, fit actions in a narrow pane and reschedule a job. Repeat on a package app and a copy-in app.                        | In at least 11 of 12 first submissions the code compiles, the requested interaction passes and existing Fabricator behavior and appearance are reused. Both paths pass the board and record tasks. A submission counts before human corrections, with normal tools and self-checks allowed. Review each failure. No new unsupported API claims in shipped examples. |
| Repeat the same prompts before and after with fixed model, budget, data and tool access. Include the skill for half the tasks and CLI/docs alone for the others. Reserve a separate unseen task, such as a repair queue with a warranty status and a technician picker. | Report first-pass successes, wrong props/imports, hand-built equivalents, style overrides and repair attempts by task. Improve the baseline or maintain a perfect score with less glue. The unseen task can customize the same parts. Local domain adapters do not count as failures.                                                                               |
| Build each distributed example with strict types and `noUncheckedIndexedAccess` for web and Expo, package and copied source. Remove an export in a test fixture and try an older install offline.                                                                       | All current examples compile. A stale recipe fails CI with its ID and target. Lookup identifies version uncertainty, offers a valid alternative and leaves project files untouched. Existing unflagged CLI snapshots pass.                                                                                                                                          |
| Compare default, customized and rearranged versions with identical data. Add a field, then open a record, use the menu, select and move a card.                                                                                                                         | Untouched regions match baseline captures. Title links, accessible names, keyboard moves and selection survive. One action fires. No cloned card shell, extra drag library or custom appearance CSS. Existing frame consumers still type-check.                                                                                                                     |
| Sweep 1,160 → 1,180 → 1,160 px windows and 320, 390, 560, 720, 896 and 1,024 px panes. Resize while focused. Try long translations and 200% zoom.                                                                                                                       | Measure actual pane width. Active view and primary action remain usable. All commands are reachable once. No clipped pinned action, duplicate focus stop or repeated heading. Peer views scroll independently.                                                                                                                                                      |
| Load, filter to zero results, fail and retry. Open by keyboard, sort, open a nested picker and dismiss each level. Remove the origin or change routes while open.                                                                                                       | Clear loading, first-use, no-match, refresh, error and missing states. Retry succeeds. Return to the same ID or declared fallback. No orphaned focus, blank panel or accidental row activation from an editor.                                                                                                                                                      |
| Start editing at revision 7, receive revision 8, reject or throw on save, retry, switch records and deliver the old response. Submit twice. Try a read-only record and a busy upload.                                                                                   | Dirty input survives, one error is announced, one save runs, cancel restores confirmed data and stale completion leaves the new edit alone. No forbidden mutation. Upload accepts another file without shifting its label.                                                                                                                                          |
| Move A, move B, invoke A's Undo, then keyboard Undo. Repeat with a newer change to A, rejection, canceled gesture and an all-day date in Lisbon, Tokyo and Los Angeles.                                                                                                 | Only A reverts first, then B. Stale inverses cannot overwrite a later edit. Rejection recovers, cancel emits no move, and a date-only value keeps its day. Touch users can schedule without dragging.                                                                                                                                                               |
| Compare the original suite and held-out workflow across themes, devices and install paths.                                                                                                                                                                              | Existing API fixtures pass unchanged. Each new public part has two distinct uses. Every catalog family has a verified starting point or a documented gap with a supported alternative.                                                                                                                                                                              |

## Definition of Done

Complete every task, record the acceptance results and verify that the documentation matches the shipped code. Run agent trials only with an authorized runtime and budget. Keep unrun trials and device checks open.

- Run `bun run registry:build`, inspect generated diffs, dry-run changed items against the local registry and verify example freshness. Run `bun run rebrand --check`, `bun run check` and `bun run test`.
- From `apps/web` run `bun run react:build`, `bun run react:size`, `bun run react-native:build`, `bun run native:differences` and `bun run native:parity --strict`. Review new size costs and dated exceptions. Confirm simple imports pull in no unrelated heavy peers.
- Run `bun run cli:build` and `bun run test:e2e` with `bun run dev` serving the local registry. Check clean Expo installation, `bun run demo react-native:check` and `bun run demo check` for demo changes. Verify documentation links, Markdown, CLI text and JSON, and the installed skill offline.
- Attach matching before and after captures at 390 and 1,440 px in both themes plus the measured overflow cases. Check compact and default density, reduced motion, keyboard, axe, desktop drag regions, iPhone, split-view iPad, Android, enlarged text, VoiceOver and TalkBack. Record remaining consumer patches separately from verified fixes.
