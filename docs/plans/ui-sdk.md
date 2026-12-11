# UI SDK base and agent layer

Status: proposed on 2026-12-10, nothing built. Written from UI SDK's docs and source, upstream's `ui-sdk` base and this repo's code. No other plan in `docs/plans/` was read, on purpose, so this one may overlap with them.

## Summary

1. **Retire Radix and React Aria first.** They are 277,257 lines of mirrored TypeScript and 259 docs pages across 2,680 files, and every web change is written three times. Freeze what is published, then delete the trees.
2. **Add `ui-sdk` as the second base, opt-in and marked beta,** the way upstream did on 2026-12-03. Base UI stays the default until the exit gate in [Phase 8](#phase-8-choose-the-default).
3. **Never hand-write a second copy where the consumer API is the same.** Examples, docs pages and shared blocks compile for both bases from one source. Real differences live in one differences file.
4. **Build the agent layer upstream doesn't have.** Upstream wraps UI SDK's components and stops. Fabricator UI adds the bridge setup, confirmation and undo surfaces, agent actions on its own components, an agent test in the definition of done, and a skill that teaches agents to build new components from behaviors in the Fabricator look.
5. **React Native stays on the native tree.** UI SDK has no native renderer. The pure models stay shared, and the agent tool contract is mirrored on native later.

The order matters: remove two trees before adding one, so the repo never holds four.

## What UI SDK is

UI SDK (`vercel-labs/ui`, https://ui-sdk.dev) is a library of interface behaviors written once in framework-free TypeScript, with an agent bridge built in.

| Fact               | Value on 2026-12-10                                                              |
| ------------------ | -------------------------------------------------------------------------------- |
| Repository         | `vercel-labs/ui`, created 2026-10-26, Apache-2.0, 171 open issues                |
| Version            | `0.1.0-beta.25`, 22 releases since the first on 2026-11-12                       |
| Packages           | `@ui-sdk/core`, and adapters `react`, `vue`, `svelte`, `solid`, `web`, `angular` |
| React requirements | React 19 or later, `@ui-sdk/core` as a peer                                      |
| No build step      | `web.js` and `web.css` from ui-sdk.dev load the web components on a plain page   |
| React Native       | None. Proposal `vercel-labs/ui#1530` is open with no maintainer answer           |

### Three layers

- **The kernel.** `definePrimitive({ name, options, state, api, slots, agent })` describes a component with no rendering. A slot declares a part: its role, how it takes focus, the keys it handles, its attributes from state, `press`, DOM events, and `bind` for work on the element. TypeScript rejects a slot whose role lacks what the WAI-ARIA pattern needs, such as an option without `focus`.
- **Behaviors.** Over 50 helpers the primitive's `api` composes: roving and grid focus, typeahead, selection and cell ranges, lasso, drag, reorder, tree reorder, transfer between lists, move, resize, spans on tracks, swipe actions, listbox, virtualizer, stick to bottom, scroll picker, inline edit, tree collections, panels and enter and exit animation, popups and layers, preferences and colour scheme, canvas viewport and connections, announcements, shortcuts, undo stacks.
- **Components.** About 55 unstyled components built from those behaviors, one entry each (`@ui-sdk/react/select`). The set covers upstream's primitives and adds ones upstream has no wrapper for: Tree, Listbox, Autocomplete, Token Input, Trigger Menu, Color Picker, Rating, Segmented Control, Number Input, Date Input, Time Input, Password Input, File Input, Image Cropper, Timeline, Waterfall, Toolbar.

An adapter renders a primitive: `createParts(primitive, { root: "button" })` returns the parts for that framework.

### How it differs from Base UI

Its consumer API follows Base UI: the `render` prop, `data-starting-style` and `data-ending-style`, `--anchor-width`, `--available-height`, `--transform-origin`. The differences that matter here:

- **Popups render in place.** Menus, popovers, selects, tooltips and dialogs are not portalled. They stay beside their trigger in the DOM and reach the browser's top layer through the `popover` attribute or a `<dialog>`. Where the top layer is missing, the adapter renders into the body. There are no `*Portal` parts, `z-index` does not order them, and an ancestor's `overflow` does not clip them.
- **No providers.** No `TooltipProvider`, no `DirectionProvider`. Direction comes from `dir` on the page.
- **Every part writes its own `data-slot`,** named `<primitive>` or `<primitive>-<slot>`. Some differ from upstream's names: the dialog's backdrop is `dialog-backdrop`, not `dialog-overlay`.
- **Boolean state attributes are empty strings** (`data-selected=""`), so `data-selected:` from `shadcn/tailwind.css` misses them and the bracket form `data-[selected]:` is needed. `data-open:`, `data-closed:`, `data-checked:` and `data-unchecked:` already match.
- **Changes carry their cause.** `onValueChange(value, details)` gives `details.reason` (`item-press`, `escape-key`, …), `details.source` (`keyboard`, `mouse`, `agent`, …) and `details.cancel()`.
- **A CSS layer.** The global stylesheet starts with `@layer ui-sdk;` above every import, so UI SDK's few runtime styles rank below the project's classes.
- **Fewer packages.** Toast, Command, Carousel, Calendar, OTP Input and Resizable are UI SDK's own, which replaces `sonner` (and its `next-themes` import), `cmdk`, `embla-carousel-react`, `react-day-picker`, `input-otp` and `react-resizable-panels`.

### The agent bridge

`createAgent()` from `@ui-sdk/react/agent` lets an agent read and drive the components on a page without screenshots or clicks.

| Call                                    | What it does                                                                                                            |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `snapshot()`                            | Lists every UI SDK component: ref, kind, accessible name, state, items, available actions                               |
| `act({ steps })`                        | Runs `{ ref, action, args }` steps in order through each component's API. A ref can be a label in the words of the task |
| `query({ text, within, kind, closed })` | Finds components and list items, and can read behind closed tabs and sections                                           |
| `subscribe(listener)`                   | Reports every settled change, by a person or an agent                                                                   |
| `agentTools`                            | The three tools as names, descriptions and JSON Schemas, importable on a server                                         |
| `registerTools(agent, { allow })`       | Offers the tools to a browser's own agent through WebMCP (`document.modelContext`)                                      |

- **Permissions.** `allow(step)` approves or refuses each step. `data-agent-confirm="<what it does>"` marks what needs a person, `data-agent-secret` a value an agent may fill but never read, `data-agent-hidden` a region it never sees. Password, card and one-time-code fields are redacted already.
- **History.** `createHistory` records who changed what and can undo the agent's changes. `stageChanges` tries a set of values on the real controls and can put the old ones back.
- **Custom components join by declaration.** The `agent` key on a primitive lists the API methods an agent may call (`actions`), whether its value is always one of its items (`closed`), whether closed items hide other components (`reveals`), and `secret`, `shown`, `items`. The key is marked experimental.
- **Only UI SDK parts are visible.** A plain `<button>`, `<input>` or `<a>` is not in the snapshot.
- **In development,** a `data-review-loc="file:line"` attribute becomes the entry's `source`, so an agent goes from a control to the code that renders it.

UI SDK publishes a benchmark: one settings task took 2 tool calls, 21.8k tokens and 13 s through the bridge, against 17 calls, 291.1k tokens and 56 s with browser tools on Base UI (medians of three runs, Sonnet in Claude Code). We have not reproduced it. Phase 0 does.

### What it gives agents that build

- A skill (`npx skills@latest add vercel-labs/ui --skill ui-sdk`, also inside `@ui-sdk/core/skills/`) with two paths: build from components, or build a missing component from behaviors. Both end with "make it agent-ready" and "test it".
- Markdown docs for the installed version in every package (`node_modules/@ui-sdk/react/docs/llms.txt`).
- A testing kit (`@ui-sdk/core/testing`) for keyboard, focus, ARIA and server-rendered attributes.

## How upstream added it

`shadcn-ui/ui#12942` merged on 2026-12-03 and shipped in `shadcn` 4.24.0. Thirteen `fix(ui-sdk)` commits followed in four days.

- **A fourth base.** `registry/bases/ui-sdk/` beside `base`, `radix` and `aria`, with 63 `ui/` files (Base UI has 65: no `direction` or `sonner`, and `toast` instead). It has only 7 examples and the two preview blocks, where Base UI has 69 and 175 files.
- **The base item** depends on `@ui-sdk/react` and `@ui-sdk/core`, pinned to an exact beta in `apps/v4/package.json`, and carries `css: { "@layer ui-sdk": {} }`. The CLI hoists a bodiless `@layer` above the imports.
- **Styles.** All eight styles compile as `ui-sdk-<style>`. Rules that differ get a `-ui-sdk` suffix class, like the existing `-aria` ones: `cn-command-item-ui-sdk` uses `data-highlighted:`, `cn-tabs-trigger-ui-sdk` uses `data-[selected]`, and `cn-button-group-orientation-horizontal-ui-sdk` skips `[popover]` children because popups now sit inside the group.
- **Source.** Wrappers drop their own `data-slot` and every `*Portal`, add `data-closed:fill-mode-forwards` for exits, and wrap `@ui-sdk/react/<name>` where Base UI's wrapped `@base-ui/react/<name>`.
- **CLI.** `init`, `add`, `docs`, `info` and presets accept `--base ui-sdk`. The RTL transform knows UI SDK's popup sides.
- **Docs.** None on ui.shadcn.com. `shadcn docs <component>` links to ui-sdk.dev.
- **Skill.** `skills/shadcn/rules/ui-sdk.md` lists the differences an agent must know.

Consumer differences from the Base UI tree, from that rules file:

| Area            | Base UI                           | UI SDK                                                    |
| --------------- | --------------------------------- | --------------------------------------------------------- |
| Link button     | `render` + `nativeButton={false}` | `render` alone                                            |
| Providers       | `TooltipProvider`                 | None                                                      |
| Portals         | `DialogPortal` and others         | None                                                      |
| Select          | `items` with a `null` placeholder | `placeholder` on `Select`, `items` optional               |
| Slider          | Number or array                   | Array. A number draws two stacked thumbs (upstream bug)   |
| Checkbox        | `indeterminate` prop              | `checked="indeterminate"`                                 |
| Calendar        | react-day-picker, `Date`          | UI SDK Calendar, ISO strings, `value` and `onValueChange` |
| Toast           | `toast.add()`, or Sonner          | `Toaster` once, then `toast()`                            |
| Popup side      | `inline-start`, `inline-end`      | `start`, `end`. `data-side` is always physical            |
| Child selectors | Popups are elsewhere in the DOM   | `*:w-full` on a wrapper also hits its popup               |

## Where Fabricator UI stands

Authored source per base, measured on `main`:

| Tree                                      | `base` | `radix` | `aria` |
| ----------------------------------------- | ------ | ------- | ------ |
| `registry/bases/<base>/` (lines)          | 58,286 | 59,311  | 56,452 |
| `registry/fabricator/<base>/` (lines)     | 30,067 | 29,703  | 30,588 |
| `examples/<base>/` (lines)                | 52,464 | 50,868  | 50,335 |
| `examples/<base>/` (files)                | 841    | 818     | 817    |
| `content/docs/components/<base>/` (pages) | 129    | 130     | 129    |

- `registry/fabricator/shared/` (164,430 lines) already holds one source for every base and reaches base code through `@/registry/bases/__base__/…`.
- `@fabricator-ui/react`, `@fabricator-ui/html` and package setup are Base UI only. Nothing published as a package uses Radix or React Aria.
- `shadcn` is pinned at 4.23.0, one minor before `--base ui-sdk`. `upstream.lock.json` records 2026-10-02, before UI SDK existed.
- The site already depends on `@tanstack/ai`, and the registry has chat parts and `tool-approval-menu`.
- Base lists are hard-coded in `packages/setup/src/setup.ts:62`, `packages/cli/src/utils/urls.ts:6` and `scripts/test-parity.ts:64`. Two places read the base as the text before the first hyphen, which turns `ui-sdk-nova` into `ui`: `packages/cli/src/utils/config.ts:83` and `apps/web/lib/format-code.ts:16`.
- 38 of the 134 Fabricator style-map files use `data-selected:`, `data-highlighted:`, `data-pressed:` or `data-active:` and need checking against UI SDK's empty-string attributes. The maps already hold 37 `-aria` suffix rules, the same mechanism `-ui-sdk` uses.

## Decisions

### Retire Radix and React Aria: yes

- Every component change is written three times and checked three times, and contract 5 makes that a rule. The two trees differ from Base UI by 4,266 and 8,960 lines in the overrides alone, so they are not mechanical copies.
- The product already treats Base UI as the one that counts: it is the first to be written, native parity matches its API, and the packages ship only it.
- Adding UI SDK without removing them makes four trees.
- Cost: projects with `radix-*` or `aria-*` in `components.json` lose updates. They keep working, because the registry keeps serving the last build ([Phase 1](#phase-1-retire-radix-and-react-aria)).

### Add `ui-sdk` beside Base UI, not instead of it

- UI SDK is six weeks old, on its 22nd beta, from a Labs organisation, with an experimental `agent` key. Upstream calls its own base beta and patched it 13 times in four days.
- The agent bridge and the behaviors are worth having now, and they need real use to judge.
- Two trees with shared examples and docs cost less than today's three. If UI SDK stalls, the base is deleted and little else is lost.

### One consumer API where a shim is additive

Fabricator's `ui-sdk` wrappers keep upstream's exports and add back what makes the two bases interchangeable, which contract 1 allows: `DialogPortal`-style parts and `TooltipProvider` that pass children through, `nativeButton` accepted and ignored, `indeterminate` on Checkbox mapped to `checked`, a number accepted by Slider. Real differences (Calendar values, Select's placeholder, the toast call) go in `registry/fabricator/ui-sdk/differences.ts`, the way the native tree has `differences.ts`. That file drives the docs callouts, the skill's rules and the tests.

### Alternatives rejected

- **Replace Base UI with UI SDK now.** Too early: a beta with no stable API under `@fabricator-ui/react`, `@fabricator-ui/html` and every installed project.
- **Keep all three and add a fourth.** The problem this plan starts from, made worse.
- **Skip UI SDK and write our own bridge on Base UI.** We would rebuild `snapshot`, `act`, label matching, permissions and WebMCP, and still not have the behaviors.

## Target architecture

| Layer                      | Web, desktop, Tauri mobile                                         | React Native                            |
| -------------------------- | ------------------------------------------------------------------ | --------------------------------------- |
| Foundations and tokens     | `registry/fabricator/*.ts`                                         | The same, through `native-theme.ts`     |
| Look                       | Style maps, with `-ui-sdk` suffix rules where a base differs       | `styles/native/`                        |
| Pure models                | `shared/lib/*-model.ts`                                            | The same files                          |
| Interaction                | Base UI (default), or UI SDK components and behaviors              | The native tree's own                   |
| Fabricator-only components | `shared/ui/`, with an agent primitive on the `ui-sdk` base         | `registry/native/ui/`                   |
| Agent kit                  | Bridge, confirm, activity, undo, suggestions, WebMCP, server tools | The same tool contract, later (Phase 7) |
| Agent guidance             | `skills/fabricator`, `DESIGN.md`                                   | The same                                |

A model computes, a primitive wires the model to behaviors and declares what an agent may do, a wrapper applies the look. Models stay free of the DOM so React Native keeps sharing them.

## Phases

Sizes are relative: S is days, M a week or two, L several weeks.

### Phase 0: spike (S)

Answer the questions that could change the plan, in `tmp/`, with nothing merged.

1. Build `button`, `input`, `checkbox`, `dialog`, `tabs` and `select` on `@ui-sdk/react` with the Fabricator style map. Check fluid hover, the sliding selection, sounds, density and motion inside an in-place popup, backdrop blur, and exits.
2. Confirm in-place popups inherit `data-density` and `data-motion` from their ancestors. If they do, the portal workarounds in the overrides are not needed on this base.
3. Write an agent primitive for one Fabricator-only component without rewriting it: a `definePrimitive` whose state follows the component's props and whose `api` calls its handlers. Try `rating` (simple) and `data-table` (sort, filter, select, page).
4. Compile one example file for both bases from a single source.
5. Run the bridge inside Electron and both Tauri hosts, and note whether popups use the top layer or the body fallback on the oldest supported macOS, iOS and Android WebView.
6. Reproduce UI SDK's benchmark on one Fabricator settings block: Base UI with browser tools against `ui-sdk` with the bridge.
7. Measure bundle size and interaction cost against Base UI with `bun run perf`, in production builds.

**Done when:** each question has a written answer in this file, and the decisions above are confirmed or changed.

### Phase 1: retire Radix and React Aria (M)

1. **Announce.** A changelog section and a banner on the Radix and React Aria docs pages, with the date updates stop.
2. **Freeze.** Build `radix-fabricator` and `aria-fabricator` one last time and commit the output as static files served at the same `/r/fabricator/<base>-<style>/<name>.json` URLs. Installed projects keep resolving every name.
3. **Migration guide.** A docs page and a skill reference for moving a project to Base UI: `asChild` to `render`, the Select, ToggleGroup, Slider and Accordion differences already in `skills/fabricator/rules/base-vs-radix.md`, then `init --base base --force` and `add --overwrite` per component.
4. **Delete** `registry/bases/{radix,aria}/`, `registry/fabricator/{radix,aria}/`, `examples/{radix,aria}/`, `content/docs/components/{radix,aria}/`, their generated indexes, `radix-ui` and `react-aria-components` from `apps/web`, and the `meta.baseRegistryDependencies` entries for them.
5. **Stop the sync re-adding them.** Add both upstream trees to `EXCLUDED` in `scripts/sync-upstream.ts`.
6. **Shrink the lists.** `BASE_VALUES` in `packages/setup`, `BASES` in the CLI, `/create`'s base step, the docs base switcher, `test:parity`'s default styles, the e2e scenarios, `apps/web/scripts/build-fabricator.sh`.
7. **Update the docs that own the convention:** `AGENTS.md` (vocabulary, contract 5), `COMPONENTS.md` (Bases, Overrides, Examples, Dependencies, Done when), `docs/REGISTRY.md`, `docs/PLATFORMS.md`, `skills/fabricator/rules/base-vs-radix.md`.

**Done when:**

- [ ] `bun run check`, `bun run test`, `bun run test:parity` and `bun run test:e2e` pass with one base.
- [ ] `add button` in a project whose `components.json` says `radix-nova` still installs the frozen item.
- [ ] No authored file outside the frozen output names `radix` or `aria` as a base.

### Phase 2: upstream sync and CLI bump (M)

1. `bun run sync:upstream --ref <sha>` at or after `c666d3cf` (2026-12-08), which brings `registry/bases/ui-sdk/` and the `-ui-sdk` rules in the eight upstream style maps. Merge, `bun run rebrand`, full build.
2. Bump `shadcn` to 4.24.x in its own change, with `ts-morph` if upstream moved it.
3. Add `ui-sdk` to the base lists from Phase 1, and replace both `split("-")` reads with a match against the known bases.
4. Pin `@ui-sdk/react` and `@ui-sdk/core` to upstream's exact version. They move only with an upstream sync, like `@base-ui/react`.
5. Extend `test:parity` to `ui-sdk-nova`.

**Done when:**

- [ ] `bun run test:parity --styles all` is byte-identical for `base-*` and `ui-sdk-*`.
- [ ] `shadcn add --dry-run` resolves a `ui-sdk-<style>` item from the local registry.

### Phase 3: the `ui-sdk` base in the Fabricator look (L)

1. **Init payload.** `/init` writes `@layer ui-sdk;` first in the stylesheet and `"style": "ui-sdk-<upstream style>"` (contract 2). `create` and `init` take `--base ui-sdk`. `/create` shows it with a Beta tag.
2. **Style maps.** Add `-ui-sdk` suffix rules to `registry/styles/fabricator/*.css` for every placeholder upstream suffixed. Audit the 38 files with boolean `data-*:` variants and every rule that selects children (`*:`, `>`, `:has(~ …)`, `:last-child`), because an open popup is now a child of its wrapper. The coverage lint fails until each has a rule.
3. **Overrides.** Port the 55 files of `registry/fabricator/base/ui/` to `registry/fabricator/ui-sdk/ui/`, Base UI first as the reference. Drop portal handling that in-place popups make unnecessary. Add the additive shims and write `differences.ts`.
4. **Blocks.** Port `registry/fabricator/base/blocks/` (16 files). Shared blocks keep using only what both bases share, checked by compiling them for both.
5. **Single-source examples and docs.** Move examples that compile on both bases to `examples/shared/`, compiled per base through `__base__`. A base keeps its own file only for an entry in `differences.ts`. Docs pages become one page per component with a callout generated from the differences file, not a second set of 129 pages.
6. **Docs links.** `docs <component>` on this base points to the Fabricator page and names the installed UI SDK page (`node_modules/@ui-sdk/react/docs/components/<name>.md`).
7. **Fabricator components UI SDK already has.** Where `color-picker`, `rating`, `number-field`, `time-input`, `date-picker`, `multi-select`, `toolbar` or the file tree hand-roll what a UI SDK component does, build this base's version on that component and keep the Fabricator API.

**Done when:**

- [ ] Every item installs with `add` on `ui-sdk-fabricator` in a fresh Vite and a fresh Next.js app, and `tsc` and the build pass.
- [ ] The site renders every example on both bases, light and dark, each density and motion speed, keyboard only, phone and desktop widths, axe clean.
- [ ] `native:parity --strict` still passes against the Base UI API, and every `ui-sdk` difference is in `differences.ts`.
- [ ] No example or docs page exists twice unless `differences.ts` names the reason.

### Phase 4: the agent kit (L)

A registry item, `@fabricator/agent`, for the `ui-sdk` base. This is where the library goes past upstream.

1. **Bridge.** `lib/agent.ts` creates the bridge once in client code, with `allow` wired to the confirmation surface below.
2. **Confirmation.** `agent-confirm`: an Alert Dialog that shows the `data-agent-confirm` sentence and what the step will change, and answers `allow`. In a chat, the same request renders through `tool-approval-menu`.
3. **Activity.** `agent-activity`: from `subscribe` and `elementOf`, a short highlight on the control the agent just changed, and a toast that names the change with Undo, from `createHistory`. Press sounds and haptics stay silent when `details.source` is `agent`.
4. **Suggestions.** `agent-suggestions`: `stageChanges` previews proposed values on the real controls, with Accept and Discard.
5. **Transports.** A WebMCP registration behind its own `allow`, and a server recipe that passes `agentTools` to `@tanstack/ai` and routes each call to the page.
6. **Assistant block.** A screen block: an App Shell panel with the chat parts, where the assistant operates the page through the bridge and every approval is visible.
7. **Marks in the library.** Destructive confirm buttons in blocks carry `data-agent-confirm`. A development warning names a destructive button without one, and any control with no accessible name.
8. **Source mapping.** Scaffolds add `data-review-loc` in development so a snapshot entry names its file and line. Find out in Phase 0 whether UI SDK ships a build plugin for it or we write one.
9. **Scaffolding.** An Agent-ready extra on `/create` and `create --agent` add the item and mount it. `packages/setup` owns the choice.
10. **The agent test.** `registry/fabricator/__tests__/agent-ready.test.tsx` renders every `ui-sdk` example and block in jsdom and fails when a snapshot entry has no label, a control the example names is missing, an `act` step does not take, or a marked step runs without approval.

**Done when:**

- [ ] The agent test passes for every block and is a line in `AGENTS.md`'s definition of done.
- [ ] In the running site, an agent completes a settings block's task through the bridge, a destructive step waits for the person, and Undo restores the previous values.
- [ ] The benchmark from Phase 0 is rerun on the finished block and published on the docs page with its method.

### Phase 5: Fabricator-only components as primitives (L, incremental)

Upstream's own components (Sidebar, Table, Card) are plain markup and invisible to the bridge. Ours should not be.

1. **Agent primitives first.** Each interactive Fabricator-only component gets a primitive with domain actions, using the pattern proven in Phase 0. Examples: Data Table `sortBy`, `filter`, `selectRows`, `setPage`. Kanban `moveCard`, `addCard`. Event Calendar `goTo`, `createEvent`, `moveEvent`. Canvas `addNode`, `connect`. App Shell `navigate`, `toggleSidebar`. File tree `open`, `rename`. Every action validates its arguments and throws a message that lists the valid ones, because the bridge returns it to the agent.
2. **Behaviors where they delete code or a dependency.** One component at a time, each measured against the current one before it replaces it: `createReorder` and `createTransfer` for Kanban and sortable lists, `createGridFocus` and `createCellRange` for Data Table, `createVirtualizer` for long lists, `createSpans` for the timeline views, `createStickToBottom` for the message scroller, `bindScrollPicker` for Time Wheel, `createTreeCollection` for the file tree, `createViewport` and `createConnect` for Canvas.
3. **Models do not move.** A primitive's `api` calls the existing `*-model.ts`. Nothing DOM-bound enters a model.

**Done when:**

- [ ] Every interactive Fabricator-only component appears in `snapshot()` with a name and the actions its docs page lists.
- [ ] Each replaced dependency is gone from the `ui-sdk` items' `dependencies`, with before and after numbers in the PR.

### Phase 6: the skill and the docs agents read (M)

1. **`rules/ui-sdk.md`** in `skills/fabricator`, from upstream's file plus Fabricator's shims and `differences.ts`. `rules/base-vs-radix.md` becomes `rules/bases.md`.
2. **`agent-ready.md`:** the checklist (name every control, use library parts, state through change callbacks, the three `data-agent-*` marks, the `agent` key) and the agent test.
3. **`custom-components.md`:** when a screen needs what the library lacks, build a primitive from behaviors and give it the Fabricator look: placeholders, a style-map rule per placeholder with tokens only, `data-slot` per part, the `agent` key, a model for anything that computes, tests with `@ui-sdk/core/testing`. It points to the installed UI SDK docs and skill instead of copying them.
4. **Routing in `SKILL.md`:** compose components and blocks, then build the missing piece, then make it agent-ready, then verify.
5. **Verification through the bridge.** `probe.js` reads `window.agent.snapshot()` when a bridge exists, so the refine loop checks state without a screenshot. Screenshots stay for the look.
6. **`DESIGN.md`** gains the agent-ready rules in the same words as the skill, within its one-read budget. `evals/evals.json` gets cases for a `ui-sdk` screen, a custom component and an agent-ready check.

**Done when:**

- [ ] `skill.test.ts` and the catalog test pass, and the new evals pass on a fresh project.
- [ ] An agent with only the skill builds a screen with one custom component on `ui-sdk`, in the Fabricator look, and the agent test passes without a human fix.

### Phase 7: every platform (M, research first)

1. **Desktop and Tauri mobile.** The `ui-sdk` base runs in Electron and both Tauri hosts with the scaffolds from `packages/cli/templates/`. Record the minimum OS versions where popups use the top layer.
2. **React Native agent contract.** Design a bridge for the native tree that answers the same three tools with the same schemas, fed by `FabricatorRoot`: each native component registers its name, state and actions. One agent can then drive a web and a native screen with the same calls. Write the design here before building, and follow `vercel-labs/ui#1530`.
3. **`@fabricator-ui/html`.** Evaluate building it on `@ui-sdk/web`, which would make wireframes drivable by an agent too. Decide after Phase 3.
4. **`@fabricator-ui/react`.** Stays on Base UI until Phase 8.

**Done when:**

- [ ] `create --desktop <runtime>` and `create --mobile-runtime tauri` produce working `ui-sdk` apps.
- [ ] The native bridge has a written design and a yes or no.

### Phase 8: choose the default

Make `ui-sdk` the default, freeze Base UI the way Phase 1 froze Radix, and reach one tree, when all of these hold:

- [ ] UI SDK has a stable release and the `agent` key is no longer experimental.
- [ ] Two consecutive upstream syncs needed no emergency fix on this base.
- [ ] Size and interaction cost are within the budget set in Phase 0.
- [ ] Every Fabricator item exists on `ui-sdk`, and `@fabricator-ui/react` and `@fabricator-ui/html` build from it.
- [ ] The React Native question from Phase 7 has an answer.

If UI SDK stalls or breaks its API past repair, delete the `ui-sdk` tree and keep the agent kit's design for another bridge. Single-source examples and docs keep that cheap.

## Contract and doc changes

| Where                  | Change                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `AGENTS.md` vocabulary | Base: `base` (Base UI, primary) and `ui-sdk` (UI SDK, beta)                                                              |
| Contract 1             | Upstream's `ui-sdk` tree is the reference for that base; Fabricator's shims are additions                                |
| Contract 2             | `ui-sdk-<upstream style>` is a valid id from `shadcn` 4.24                                                               |
| Contract 5             | A change lands in both trees, or in `differences.ts` with its reason                                                     |
| Contract 8             | `NOTICE.md` names UI SDK (Apache-2.0) if any of its text or code is copied. Depending on it needs no notice              |
| Contract 9             | Native keeps matching the Base UI flavour of the API until Phase 8                                                       |
| Definition of done     | The agent test passes for a touched `ui-sdk` example or block                                                            |
| `COMPONENTS.md`        | Bases, Source (`data-slot` comes from the primitive on `ui-sdk`), style-map variants, Overrides, Dependencies, Done when |

## Risks

| Risk                                                                       | Handling                                                                                                               |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Beta churn: 22 releases in four weeks                                      | Exact pins, moved only with an upstream sync and its parity run                                                        |
| A Labs project may be dropped                                              | Base UI stays the default; single-source examples make deleting the base cheap                                         |
| Two overlay systems on one page: a UI SDK modal makes other overlays inert | No base mixing in a project. Third-party overlays (FullCalendar, xyflow) sit in a `bindPersistentLayer` wrapper        |
| In-place popups break child selectors and `:has()` rules                   | The Phase 3 audit, and a browser test that opens every popup inside every container component                          |
| `data-slot` names differ between bases (`dialog-backdrop`)                 | Style maps select by placeholder first; slot selectors that differ go behind `-ui-sdk` rules and into `differences.ts` |
| Label matching makes ambiguous names fail                                  | The agent test and the development warning; blocks give row actions their own verbs                                    |
| Page text reaches the model through tool results                           | Document it as untrusted; `data-agent-confirm` on anything destructive; redaction for secrets                          |
| Existing Radix and React Aria projects                                     | Frozen registry output, a dated notice, a migration guide                                                              |
| Older WebViews lack the top layer                                          | Measure in Phase 0; UI SDK falls back to rendering in the body                                                         |

## Open questions

1. How many installed projects use Radix or React Aria? It sets how long the frozen output and the notice stay.
2. Do the additive shims hold for every upstream `ui-sdk` wrapper, or do some need a real fork? Phase 0 answers.
3. Does an agent primitive around a non-UI SDK component give correct `snapshot` state when the component is controlled by its parent? Phase 0 answers.
4. Should the default Fabricator Calendar on `ui-sdk` be UI SDK's (ISO strings) or stay on react-day-picker until the default changes?
5. Does the Agent-ready extra default to on for new `ui-sdk` projects?

## Sources

- UI SDK docs: https://ui-sdk.dev/llms.txt and the Core, Agents, Guides and React files it links, read on 2026-12-10.
- UI SDK source: `vercel-labs/ui` at `12379238`, including `packages/core/skills/ui-sdk/`.
- Upstream: `shadcn-ui/ui` at `c666d3cf`, pull request `#12942`, `skills/shadcn/rules/ui-sdk.md`, `apps/v4/registry/bases/ui-sdk/`.
- This repo on `main` at `a78c15c1`. Counts come from `wc -l` over `.ts` and `.tsx` files.
- Not verified: nothing was built or run. The benchmark figures are UI SDK's own.
