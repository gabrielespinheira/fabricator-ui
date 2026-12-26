# Chat expansion: plan

Status: planned on 2026-12-08. Nothing is built. Wireframes for every reference are in [`chat-expansion/`](chat-expansion/index.html); open `index.html` in a browser (Dark toggles the theme, each page shows the anatomy, then every state).

Seventeen references for agent and chat UI, redrawn in the Fabricator look and sorted into what we build, what we extend and what we only compose. The Chat group has 9 components today; this adds 10 new ones, extends 4 existing items, and adds one block and one canvas example.

## 1. Verdicts

| #   | Reference                                                                          | Verdict    | Fabricator item                                                             | Why                                                                                                   |
| --- | ---------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 1   | [Tool approval](https://beui.dev/components/agents/tool-approval)                  | New        | `tool-approval`                                                             | No permission surface exists. Questionnaire asks questions; this grants access with scope and risk    |
| 2   | [Tool result](https://beui.dev/components/agents/tool-result)                      | New        | `tool-call`                                                                 | Marker draws one line; this streams output, folds and retries                                         |
| 3   | [File diff](https://beui.dev/components/agents/file-diff)                          | New        | `file-diff`                                                                 | Needs a diff model (unified patch, hunks, counts) SyntaxHighlight doesn't have                        |
| 4   | [Todo list](https://beui.dev/components/agents/todo-list)                          | New        | `todo-list`                                                                 | An agent plan with live status. Not a Stepper: tasks aren't steps the person walks                    |
| 5   | [Citations](https://beui.dev/components/agents/citations)                          | New        | `citation`                                                                  | Inline marks, HoverCard previews and a source list, plus a Markdown hook                              |
| 6   | [Image generation](https://beui.dev/components/agents/image-generation)            | New        | `image-generation`                                                          | Staged media with reserved space                                                                      |
| 16  | [Image results](https://www.aisdkagents.com/ai-components/image-results)           | Merged     | `image-generation` → `ImageGenerationGrid`                                  | A set of slots with one prompt. Two items would be two status models                                  |
| 7   | [Streaming response](https://beui.dev/components/agents/streaming-response)        | Upgrade    | `markdown` (`streaming`) + `message` (`MessageActions`)                     | The reply is already Markdown in a Message. A second reply component would be a parallel approach     |
| 8   | [Test results](https://elements.ai-sdk.dev/components/test-results)                | New        | `test-results`                                                              | Suites, failures and stacks; built on SegmentedMeter and Collapsible                                  |
| 9   | [Context window](https://www.aisdkagents.com/ai-components/context-window)         | New + hook | `context-window`; `ChatInputContextMeter` opens it                          | The meter exists and tells you to bring "a popover of your own". This is that popover                 |
| 10  | [Slash command menu](https://www.aisdkagents.com/ai-components/slash-command-menu) | Upgrade    | `ChatInputCommands`                                                         | The menu exists. Missing: groups, recent, arguments, async search                                     |
| 11  | [Mention menu](https://www.aisdkagents.com/ai-components/mention-menu)             | Upgrade    | `ChatInputCommands sigil="@"` + mention chips in `ChatInputTextarea`        | Same menu, another sigil. Missing: group filter, leading visuals, atomic chips, structured parts      |
| 12  | [Selection actions](https://www.aisdkagents.com/ai-components/selection-actions)   | New        | `selection-actions`                                                         | Uses Toolbar's `inverted` variant, which exists for exactly this                                      |
| 13  | [Publish review](https://www.aisdkagents.com/ai-components/publish-review)         | Block      | `agent-publish-review`                                                      | Every part exists (Card, Item, Badge, Alert, HoldButton). The value is the layout and the button rule |
| 14  | [Workflow canvas](https://www.aisdkagents.com/ai-components/workflow-canvas)       | Example    | `canvas-agent-workflow` on `canvas`                                         | Canvas already has run status, animated edges, undo, minimap and dagre layout                         |
| 15  | [Workflow step](https://www.aisdkagents.com/ai-components/workflow-step)           | Upgrade    | `canvas-node`: `CanvasNodeBranches`, `CanvasNodeOutput`, `WorkflowStepNode` | CanvasNode parts exist; branches with their own handles and a run output row don't                    |
| 17  | [Trace waterfall](https://kobra.systems/components/trace-waterfall)                | New        | `trace-waterfall`                                                           | Spans on a time axis with a tree, playback and KPIs. Nothing close exists                             |

Names follow the references except `tool-call` (the reference's "Tool Result" names only the end state) and `citation` (one mark is the unit; `Citations` is a part).

## 2. Open decision: the group

Six of the new items show an agent's work rather than a conversation (Tool Call, File Diff, Test Results, Trace Waterfall, the workflow parts, Publish Review). The Chat rule in [`COMPONENT-GROUPS.md`](../COMPONENT-GROUPS.md) says "exists for conversations".

- **Pick: rename Chat to "AI"**, holding "parts for a conversation with an assistant and the work it does". One place to look for everything agent-shaped; the group count stays at eight.
- Keep "Chat" and stretch its definition: cheapest, but the name lies about a trace waterfall.
- Keep "Chat" and send Trace Waterfall to Charts, the workflow parts to Advanced: honest per rule, but splits one product surface across three groups.

The rename touches `lib/component-groups.ts`, the generated catalogs, docs sidebars, the demos' group lists and `COMPONENT-GROUPS.md`. It lands as its own commit before the first new item.

## 3. Shared foundations

Built first, because most items need them.

### 3.1 Agent status vocabulary

One status type and one look for every item that reports work, so a running tool, task, test, step and span read the same.

- `registry/fabricator/shared/lib/agent-status.ts` (+ test): `AgentStatus = "pending" | "running" | "success" | "warning" | "error" | "cancelled" | "skipped"`, the mapping from each item's own names (`completed`, `passed`, `failed`, `denied`) and the icon and role per status.
- Look: pending is a hairline ring, running a spinner with shimmering text, success a check, warning a triangle, error a cross in destructive, cancelled a ban icon with grey text, skipped 50% opacity. Colour never alone: each has its icon and an `aria-description`.
- Canvas already has run statuses (`idle`, `running`, `success`, `warning`, `error`, `skipped`); its model maps onto this type, not the other way round.

### 3.2 The fold

Tool Call, File Diff, Todo List and Test Results each have a header row that opens a body and folds itself when the work finishes. That is four uses, so it becomes one internal part: `AgentDisclosure` (header slot, body slot, `status`, `collapseOnComplete`, `open`/`defaultOpen`/`onOpenChange`). Built on each base's Collapsible, so it lives in the base trees. Not exported in docs; each component exposes its own names.

Rules: the header is a real button with `aria-expanded`; folding on complete never steals focus; if focus is inside the body when it folds, it moves to the header; a person who opened it by hand keeps it open (manual state wins over `collapseOnComplete`).

### 3.3 Run events

`applyRunEvents` in the canvas model (page 14), and small reducers per component (`tool-call-model`, `todo-list-model`, `test-results-model`, `trace-model`) that take AI SDK and Claude Agent SDK shapes and return view data. Pure and tested; components only render. Each model ships with fixtures recorded from real SDK output.

### 3.4 Parsers

- Unified diff → `FileDiffLine[]` with hunks and counts (`file-diff-model`).
- JUnit XML and Vitest/Bun JSON → `TestSuite[]` (`test-results-model`). XML through `DOMParser` on web; native gets JSON only (parity exception for XML).
- OpenTelemetry GenAI spans (`gen_ai.*` attributes) → `TraceSpan[]` (`trace-model`).

## 4. Per item

Each item lists its API, what it reuses, and anything not already drawn on its wireframe. States (loading, empty, error, partial, disabled, long values) are on the wireframes and in the "Every state" list in §6.

### 4.1 `tool-approval` ([wireframe](chat-expansion/tool-approval.html))

- `ToolApproval` (`status`: `pending | approving | approved | denied | running | complete | error | expired`, `risk`: `default | high`, `placement`: `inline | composer`), `ToolApprovalHeader`, `ToolApprovalBadge`, `ToolApprovalDescription`, `ToolApprovalDetails` (Collapsible) with `ToolApprovalParameter` rows, `ToolApprovalCode` (SyntaxHighlight, wrapped), `ToolApprovalActions`.
- Callbacks: `onApprove`, `onAlwaysAllow(scope)` with `scopes` (default `["chat", "project"]`, shown in a DropdownMenu on the split button), `onDeny(reason?)`.
- High risk: HoldButton replaces Allow once; Always allow is hidden.
- After a decision it collapses to a Marker line with Details (and Undo for "always").
- Queue: `index`/`total` shows "2 of 3" and an "Allow all" action when the app passes `onApproveAll`.
- Keyboard: in `composer` placement it takes focus; ↵ allow once, ⌘↵ always, Esc deny. Shortcuts render as Kbd. Inline placement registers no global keys.
- Native: same parts. HoldButton exists natively; the split button becomes a second button opening an ActionSheet-style menu.

### 4.2 `tool-call` ([wireframe](chat-expansion/tool-call.html))

- `ToolCall` (`status`, `kind`: `terminal | request | custom`, `title`, `tool`, `meta`, `startedAt` for a live duration), `ToolCallOutput` (SyntaxHighlight, follows the stream, max 168px, `role="log"`), `ToolCallInput`, `ToolCallRequest` (method, path, status code; Response/Request tabs when both are given), `ToolCallGroup` ("Ran 4 tools" summary of consecutive calls, built from the children).
- Actions: Copy (on hover and focus), Stop while running (`onStop`), Retry on error (`onRetry`), "Show all N lines" when output is truncated (`maxLines`).
- The live duration ticks once a second through one shared timer, not one per call.

### 4.3 `file-diff` ([wireframe](chat-expansion/file-diff.html))

- `FileDiff` (`path`, `lines` or `patch`, `status`: `streaming | complete | error`, `change`: `modified | added | deleted | renamed`, `previousPath`, `view`: `unified | split`, `language`), `FileDiffStats`, `FileDiffContent`, `FileDiffGroup` ("Edited 3 files" with per-file rows).
- Tokens from `syntax-highlight-model`, the tokenizer SyntaxHighlight already shares with native. No new highlighter dependency.
- Unchanged runs over 6 lines fold into an expandable row. Files over 1,000 changed lines or binary show the "too large" row with `onOpenFile`.
- File-type icon from Fabricator Icons' file set by extension.
- Split view only above 720px of container width (container query), unified below.
- Native: unified only (parity exception for split).

### 4.4 `todo-list` ([wireframe](chat-expansion/todo-list.html))

- `TodoList` (`items: { id, content, status, activeForm? }[]`, matching the Claude Agent SDK `TodoWrite` and AI SDK shapes; `activeForm` is shown while in progress), `TodoListProgress`, `TodoListItem`.
- The mark morphs between statuses on the `move` timing; reduced motion swaps without the morph.
- Status changes announced politely, one at a time; a burst of changes announces only the latest.
- Folds to "Plan done · 5 of 5 · 3m 12s" when all are complete.

### 4.5 `citation` ([wireframe](chat-expansion/citations.html))

- `Citation` (inline mark: `index`, `sourceId`), `CitationPreview` (HoverCard: favicon, site, title, snippet, Open), `Citations` (the trigger with favicon stack and count), `CitationList`, `CitationFavicon`.
- `Markdown` gets a `citations` prop: `[^1]`, `【1】` and `[1]` markers resolve to `Citation`. Marks that point to a missing source render dimmed with a "Source unavailable" preview.
- Three or more adjacent marks collapse to `2` `+2`; the preview pages through them.
- Clicking a mark scrolls its row into view and lights it for 1.5s.
- Favicons: `https://<host>/favicon.ico` only when the app opts in with `faviconUrl`; default is a letter tile, so no third-party request happens unasked.
- Native: preview opens as a popover on press.

### 4.6 `image-generation` ([wireframe](chat-expansion/image-generation.html), [grid](chat-expansion/image-results.html))

- `ImageGeneration` (`status`: `queued | generating | refining | complete | error`, `aspectRatio`, `size`: `compact | fluid`, `progress?`, `preview?` for a partial image, `prompt`, `onRetry`), `ImageGenerationMedia`, `ImageGenerationStatus`, `ImageGenerationActions`.
- `ImageGenerationGrid` (1 to 4 slots; arrow keys move, Enter focuses one large with thumbs, Esc returns, D downloads), with `onUse`, `onDownload`, `onRegenerate(index?)`.
- The dot field is CSS (a masked radial pattern), not canvas: cheap, themeable, static under reduced motion.
- Full screen uses Dialog.

### 4.7 Streaming in `markdown` and `message` ([wireframe](chat-expansion/streaming-response.html))

- `Markdown streaming`: incremental parse so an open list, table or code fence never reflows; new words fade in over 500ms; a caret at the end. Word spans are only kept for the last ~40 words, then merged, so a long reply stays a plain DOM.
- `MessageActions` with `MessageAction` presets: copy (icon swap to a check for 2s), retry, feedback up and down (`aria-pressed`, a follow-up row of reasons on down), branch pager ("2 / 2").
- Interrupted: an inline destructive Alert with Retry under the partial text. Stopped: a grey "Stopped" line with Continue.
- No new item. Both existing items get a minor version note in the changelog.

### 4.8 `test-results` ([wireframe](chat-expansion/test-results.html))

- `TestResults` (`suites`, `status`, `duration`), `TestResultsSummary`, `TestResultsBar` (SegmentedMeter with status colours, a documented exception to "series colours only" because these are statuses), `TestResultsFilter` (ToggleGroup: All, Failed, Skipped; Failed is the default when anything failed), `TestSuite`, `Test`, `TestError` (message and stack; file:line links through `onOpenLocation`).
- One primary action, optional: `onFixFailures` renders "Fix failures".
- Crashed run: `error` with the crash text and Run again.

### 4.9 `context-window` ([wireframe](chat-expansion/context-window.html))

- `ContextWindow` (`model`, `limit?`, `categories: { id, label, tokens, estimated?, items? }[]`, `onRemoveItem`, `onCompact`, `onClear`, `compacting`).
- SegmentedMeter in series colours, free space as the track. Thresholds match the meter's `data-level`: warning from 80%, destructive from 95%. Compact turns primary from 80%.
- `ChatInputContextMeter` gains `children` or a `details` slot that renders a Popover around the existing ring button. No change to the ring.
- No `limit`: shows the used total only.

### 4.10 Slash commands in `ChatInputCommands` ([wireframe](chat-expansion/slash-commands.html))

- New on `ChatInputCommand`: `group`, `args?: { name, placeholder, required?, choices? }[]`. New on the menu: `recent?: string[]`, `onSearch?(query): Promise<ChatInputCommand[]>`, `footer` (key hints; hidden under 360px and on coarse pointers).
- After a pick with `args`, the draft shows the command as a chip and the remaining arguments as ghost text; the current one is underlined. Tab moves to the next argument; an argument with `choices` opens a second list in the same menu surface.
- Send is disabled while a required argument is empty; the reason is in the tooltip and announced.
- `onRun(command, args)` receives parsed arguments. Existing `onRun(command)` callers keep working.
- Async: local results show at once, remote ones stream in under a spinner in their group label; a failed remote source shows one row with Retry and leaves built-ins usable.

### 4.11 Mentions in `ChatInputCommands` and `ChatInputTextarea` ([wireframe](chat-expansion/mention-menu.html))

- Items gain `leading` (an icon, Avatar or brand mark) and `detail`. A group filter (ToggleGroup) appears with three or more groups; ←/→ switch it.
- `mentionChips` on `ChatInputTextarea`: a picked mention becomes an atomic chip. Backspace beside it selects it, a second Backspace deletes it. Undo restores it whole.
- `onSubmit` receives `parts: (TextPart | MentionPart)[]` next to the plain text, with `MentionPart = { type: "mention", kind, id, label }`, ready for AI SDK data parts.
- Folders: Tab drills in, Backspace on an empty query goes up.
- Unconnected sources render disabled with a Connect row (`onConnect`).
- The hard part is the editable field with atomic chips. The current textarea draws tinted mentions over a plain `<textarea>`. Chips need either a `contenteditable` field or the same overlay technique with chip-sized placeholders. Spike both before committing (see §7).

### 4.12 `selection-actions` ([wireframe](chat-expansion/selection-actions.html))

- `SelectionActions` (wraps content; `actions`: built-ins `ask | explain | shorten | quote | copy` or custom `{ id, label, icon }`; `onAction(action, { text, messageId, range })`), `SelectionActionsToolbar`.
- Positioning with the same anchoring the Popover uses, from the selection's client rect; above, or below near the top edge; it follows scroll.
- Ask morphs the toolbar into a one-line field. Quote puts the text into the ChatInput tray as a quote entry (new `ChatInputTrayQuote`).
- Keyboard: Shift+F10 focuses the toolbar when text inside is selected; arrows move; Esc closes and restores the selection.
- Native: custom items in the system text menu (`menuItems` on selectable Text where supported). Parity exception for the floating bar.

### 4.13 Block `agent-publish-review` ([wireframe](chat-expansion/publish-review.html))

- Card, ItemGroup, Badge, Spinner, Textarea, Alert, Button, HoldButton, Sheet (diff of a change via `file-diff`).
- Button rule: disabled with the reason beside it while a check runs; Publish when all pass; HoldButton "Publish anyway" when a check regressed; disabled with a destructive Alert when a blocking check failed. After publishing: progress per channel, then "Version 4 is live" with a 30s Undo.

### 4.14 Example `canvas-agent-workflow` ([wireframe](chat-expansion/workflow-canvas.html))

Built in [Canvas 2](canvas-2.md) as part of `canvas-automation`, whose names and data replace the ones below.

- Uses `WorkflowStepNode`, `canvas-layout` (Tidy), a bottom Toolbar (Add step, zoom, Tidy, Undo), the minimap, and a Sheet inspector for the selected step.
- New in the canvas model: `applyRunEvents(graph, events)` and `edge.data.state` (`idle | taken | skipped | flowing`) styled in the canvas map. One node commit per event, as the canvas plan requires.
- The screen-reader summary of the graph already exists in the canvas plan; this example fills it with branch names.

### 4.15 `canvas-node` additions ([wireframe](chat-expansion/workflow-step.html))

Built in [Canvas 2](canvas-2.md) as part of `canvas-automation`, whose names and data replace the ones below.

- `CanvasNodeBranches` / `CanvasNodeBranch` (`id`, `label`, `taken`): each branch owns a source handle on the right edge, at its row's centre.
- `CanvasNodeOutput`: the last run's result and an optional trailing value.
- `WorkflowStepNode` preset: `data: { kind: "trigger" | "model" | "tool" | "condition" | "handoff", title, detail, branches?, run? }`. Model kinds take the provider's brand mark when `provider` is set.
- Standalone use (a read-only step in a chat reply) hides handles.
- Native canvas engine: branch handles need per-row anchor positions; this is the main native cost of the item.

### 4.16 `trace-waterfall` ([wireframe](chat-expansion/trace-waterfall.html))

- `TraceWaterfall` (`spans: TraceSpan[]`, `now`/`defaultNow`/`onNowChange`, `playing`/`defaultPlaying`/`onPlayingChange`, `speed`/`defaultSpeed`/`onSpeedChange`, `onSelectSpan`), `TraceWaterfallHeader`, `TraceWaterfallStats` (the KPI row), `TraceWaterfallTimeline`, `TraceWaterfallControls`, `TraceWaterfallLegend`.
- `TraceSpan = { id, parentId?, kind: "model" | "tool" | "wait" | "handoff", name, start, end?, status, tokens?, cost?, input?, output?, error? }`. No `end` means running.
- Colours: model series 1, tool series 3, handoff series 7, wait hatched grey, failure series 8 with its icon in the tree. Legend items toggle kinds.
- Tree is a `treegrid`; a visually hidden table lists every span. Search filters rows and highlights matches; no match shows an Empty.
- Over 200 spans: rows virtualize with `@tanstack/react-virtual`, already in the registry, depth past 2 starts collapsed, bars have a 2px minimum width.
- Playback uses one `requestAnimationFrame` loop that writes a CSS variable for the playhead; bars grow by transform, not layout.
- Phone: KPIs three per row, each span a row with its bar under the name.

## 5. Platforms and bases

- **Bases.** Items built only on HTML ship one source for every base, as SegmentedMeter does: `todo-list`, `image-generation`, `test-results` (its ToggleGroup and Collapsible come in through the base's own items), `trace-waterfall`. Items that compose base primitives directly (`tool-approval`, `tool-call`, `file-diff`, `citation`, `context-window`, `selection-actions`, `AgentDisclosure`) get a file per base tree in the same change (contract 5). The `chat-input` upgrades follow `chat-input`'s current layout.
- **Native.** Every new item ships in `registry/native/` in the same change, or adds a dated entry to `parity-exceptions.json` (contract 9). Planned exceptions: File Diff split view, JUnit XML parsing, Selection Actions' floating bar (system menu instead), Trace Waterfall's hover card (press opens the Sheet).
- **Desktop.** Nothing desktop-specific. Check the `/desktop` route once the composer upgrades land: the mention chips and the command menu must still respect app-region rules.
- **Registry.** Each item declared in `registry/fabricator/registry.ts` with `@fabricator/` dependencies (contract 3); new tokens, if any, in the item's `cssVars` (contract 4). Full `bun run registry:build` after each item.

## 6. Every state

Covered on the wireframes; listed here so nothing is dropped in the build.

| Item              | Loading              | Empty                      | Error                                    | Partial / live                     | Disabled / long values                                 |
| ----------------- | -------------------- | -------------------------- | ---------------------------------------- | ---------------------------------- | ------------------------------------------------------ |
| Tool Approval     | Approving            | n/a                        | Expired, failed                          | Queue "2 of 3"                     | Narrow stacks; long commands wrap                      |
| Tool Call         | Running, no output   | No output: header only     | Exit code, tail, Retry                   | Streaming output                   | Truncated output with "Show all"; cancelled            |
| File Diff         | Streaming rows       | n/a                        | Patch didn't apply                       | Counts tick while streaming        | Too large, binary, rename, long paths truncate the dir |
| Todo List         | Planning skeleton    | "No tasks yet"             | Failed task                              | In progress                        | Cancelled task, stopped run, long names wrap           |
| Citations         | Sources skeleton     | No sources: no trigger     | Missing source                           | Marks before sources arrive        | Many sources: 5 then "Show more"                       |
| Image Generation  | Queued               | n/a                        | Safety filter, provider error            | Refining, grid with slots arriving | One failed slot keeps its place                        |
| Streaming         | Thinking             | Empty reply: "No response" | Interrupted mid-stream                   | Streaming                          | Stopped, feedback given, copy confirmation             |
| Test Results      | Running counts       | No tests matched           | Run crashed                              | Live bar                           | All passed folds                                       |
| Context Window    | Skeleton             | Fresh                      | Compact failed (toast, values unchanged) | Compacting                         | Unknown limit; Clear disabled when fresh               |
| Slash commands    | Remote group spinner | No match                   | Remote source failed                     | Argument hints                     | Send disabled on a missing required argument           |
| Mentions          | Remote group spinner | Nothing found + Browse     | Source not connected                     | Folder drill-in                    | Chip selected before delete                            |
| Selection Actions | Working              | n/a                        | Action failed (toast)                    | Ask field                          | Narrow: icons; touch: system menu                      |
| Publish Review    | Checks running       | Nothing to publish         | Blocked, failed to publish               | Rolling out per channel            | Regressed: hold to publish                             |
| Workflow Canvas   | Graph skeleton       | Add a trigger              | Failed step with Retry                   | Run in progress                    | Read-only; skipped branch dims                         |
| Workflow Step     | Running              | Idle                       | Failed                                   | Waiting on approval                | Long titles truncate with a tooltip                    |
| Trace Waterfall   | Skeleton             | Waiting for first step     | Failed span                              | Live playhead                      | Search no match; 200+ spans virtualize                 |

Every item: light and dark, three densities, keyboard only, screen reader names and live regions, reduced motion, phone and desktop widths, RTL (the composer chips and the trace tree mirror).

## 7. Risks

- **Mention chips in the composer** are the riskiest change: caret, IME composition, undo, paste and screen readers all touch it. Spike `contenteditable` against the current overlay technique on all three bases and native before the item is scheduled. If neither is solid, ship grouped mentions without chips first.
- **Streaming Markdown** is on the path of every chat. It needs a perf budget: no long task over 16ms at 60 tokens a second on a 5,000-word reply, measured in a production build. No ancestor `:has()` selectors and no `backdrop-filter` in reply rendering: both have made long docs pages restyle or blank before.
- **Trace Waterfall** at 1,000+ spans: virtualize from the start, not as a follow-up.
- **Scope creep.** References carry features we don't need (beUI's sound effects, cell-grid context map). The wireframes show what's in; anything not drawn is out.

## 8. Order of work

Each step is shippable on its own and listed in `unreleased.mdx` as it lands.

1. Group decision (§2), then `agent-status` and `AgentDisclosure` with tests.
2. `tool-call`, `tool-approval`, `todo-list`: the core agent transcript.
3. `file-diff` and the diff parser; `test-results` and its parsers.
4. Streaming in `markdown` and `MessageActions`; `citation` with the Markdown hook.
5. `context-window` and the meter's popover; slash command upgrades.
6. Mention spike, then mention upgrades.
7. `image-generation` with the grid; `selection-actions`.
8. Canvas: `CanvasNodeBranches`, `CanvasNodeOutput`, the step node, `applyRunEvents`, the `canvas-agent-workflow` example. Built in [Canvas 2](canvas-2.md).
9. `trace-waterfall`.
10. Block `agent-publish-review`; a full "agent chat" block that puts steps 2 to 5 in one transcript.

## Build status

Updated as each step lands. Everything is uncommitted on the working tree until asked.

| Step                                         | State                 | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. `agent-status`, `AgentDisclosure`         | Built                 | Internal lib item. `AgentDisclosure` is plain HTML (a button, a grid-rows panel with `inert`) in one shared file instead of each base's Collapsible: the fold has no base behaviour to inherit, and one file keeps the three bases identical.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2. `tool-call`, `tool-approval`, `todo-list` | Built, web and native | Tool Approval's statuses are `pending`, `approving`, `approved`, `denied`, `expired` and `error` (no `running` or `complete`: once answered the card folds into one line). Its scope menu is the only per-base file (`tool-approval-menu.tsx`). Todo List rows use `data-task`, since `data-status` on the root already carries the list's status. Native simulator checks pending.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 3a. `file-diff`                              | Built, web and native | One shared file for every base (AgentDisclosure is plain HTML). Highlighting reads the old and new sides as separate files so multi-line strings keep their colour. Split view switches on a ResizeObserver at 720px. The name keeps its width in `ch` (the path is mono) so the folder and notes give way first. Adds `SyntaxHighlightTokens` to Syntax Highlight. Native is unified with wrapping rows (dated parity exceptions).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 3b. `test-results`                           | Built, web and native | One shared file for every base. The bar is three status segments inline rather than SegmentedMeter (its header, legend and series colours don't fit statuses); the filter is a group of pressed buttons rather than each base's ToggleGroup, as in Tool Call's request switch. JUnit XML has a small pure parser, so native reads it too and the planned XML exception isn't needed. Suites open when their first failure lands mid-run.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 4a. `markdown` streaming                     | Built, web and native | `streaming` runs the source through `prepareStreamingMarkdown` (closes an open fence, holds a table until its divider row, drops half-written rows, lone markers and unclosed inline marks, turns a half link into its text). Nodes are keyed by position, since block ids are new on every parse. The last 40 words fade in behind a caret; native shows the caret only (nested Text can't fade per word, dated exception).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 4b. `message-actions`                        | Built, web and native | A new item, not a change to `message`: Message is upstream's, and editing it would break byte parity with the upstream styles. Shared UI with one per-base file, `message-actions-button.tsx` (the base's Tooltip), as Tool Approval does. Copy reports a refused clipboard. Continue is an outline xs button, as the interrupted Alert's Retry, because Fabricator's ghost buttons are muted. The interrupted state is an example composed with Alert, not a part.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 4c. `citation`                               | Built, web and native | Markdown gets `components.cite` rather than a `citations` prop, so Markdown never depends on Citation: the same port as `components.a`. Marks, trigger and list share a `CitationProvider`. The hover card is the one per-base file (`citation-hover-card.tsx`); React Aria's mark is its `Link` without `href`, since PreviewTrigger needs a focusable child and an `href` would navigate. A folded run is named by sr-only text ("Sources 2, 5, 6 and 7") so its name holds the visible "2+3". Mark numbers are the text colour at 70%: muted grey measured 4.16:1 on the pill. Native opens the preview in a Popover on press.                                                                                                                                                                                                                                                                                                                                                                                           |
| 5a. `context-window`                         | Built, web and native | Levels follow Chat Input's meter (calm under 70%, high under 90%, full beyond), not the 80/95 this plan first named. The root is a `group` named by its title rather than a `section`: several panels on a page made duplicate region landmarks. "Clear disabled when fresh" is left to the app: leave out `onClear` and the button goes. Compact failing is the app's toast, the panel's values unchanged. The meter popover is an example per base (React Aria wraps the meter in `Pressable`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 5b. Slash commands in `ChatInputCommands`    | Built, web and native | Logic in a new `chat-input-commands-model.ts`. Remote results sit under one `searchLabel` section (their own `group` is ignored), and a failed load is a Retry option the arrows reach. No `footer` prop: the existing header already lists the keys, now hidden on coarse pointers too. Send waits with the reason as its `title` and an announcement on ↵. Native draws the argument hint in a strip over the card, since a TextInput can't hold ghost text. Fixed on the way: the highlighted row's description was 4.17:1 in dark.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 6. Mentions in `ChatInputCommands`           | Built, web and native | Spike decided for the overlay over contenteditable: the textarea keeps plain text, so input methods, paste, native undo and screen readers keep working, and the overlay draws each picked mention as a chip with its icon over an invisible sigil. Logic in `chat-input-mentions-model.ts`. Backspace beside a chip selects it, a second deletes it natively (so undo restores it), and any cut into a chip takes it whole. `onSubmit` gains the parts. No `ChatInputMention` component: a mention is a command with `target`, a folder one with `items`. Native has no Tab: a tap opens a folder and a back button in the header leaves it; a chip is its tinted name (a TextInput holds no icons, a dated parity exception), and the whole-chip cut runs a frame after the change event, which drops a draft set during it. Fixed on the way: the native build expanded a placeholder only in the first `cva()` naming it (`expandCvaPlaceholders`), which had blanked variants in Tabs, Card, Tab Strip and Chat Input. |
| 7a. `image-generation`                       | Built, web and native | One shared file with `ImageGenerationGrid` in it; the full-screen view is the one per-base file (`image-generation-viewer.tsx`, the base's Dialog). Radix returns focus by hand on close, since its Dialog only returns to a `DialogTrigger`. A single image's error box drops the "Couldn't generate" title, since the status line says it; a grid slot keeps one. Error text is the foreground at 75%: muted measured 4.31:1 on the muted fill. Native lays the grid out in rows of `flex-1` slots (Uniwind rejects `calc(50% - …)`), reads the viewer's ratio from the loaded image, and blurs the partial image with `blurRadius`. Added the 2px density step on the way: `--density-2` was named across the styles but undefined.                                                                                                                                                                                                                                                                                      |

## 9. Docs and files per item

Per new item, as in [`toolbar.md`](toolbar.md): model + test in `shared/lib`, UI per base or shared, style in `registry/styles/fabricator/<item>.css` (placeholders only), native UI and style, registry declarations, examples per base (`<item>-demo` plus one per state group), docs pages per base and native, `meta.json`, group entry, catalog card, `skills/fabricator/components.md` (the Conversation and AI table), `DESIGN.md` where it sets a rule (status vocabulary, citation marks), unreleased changelog with the sidebar badge.

## 10. Done when

- Every row of §1 is built, merged into an existing item, or recorded as dropped with the reason.
- §6 states exist as examples and render in the running site in light and dark, at phone and desktop widths, keyboard only, axe clean.
- `bun run check`, `bun run test`, full `bun run registry:build`, and `bun run demo check` for native examples pass.
- Native parity holds or each gap has a dated exception.
- The group decision is applied everywhere `COMPONENT-GROUPS.md` lists.
