# Agent sessions on Thread: what v0.14 still lacks

Status: built 2026-12-29 on web and native, for the next release. [What is left](#what-is-left) lists the rest. The defects and gaps below describe v0.14.0, checked in its source and the built web package the same day.

This plan narrows [agent-sessions.md](agent-sessions.md) to what an agent app still can't build on v0.14. That plan predates the Thread redesign of 2026-12-27, which closed or replaced many of its gaps. Where the two disagree about Thread, Chat Input or Bot Face, this one wins. [agent-sessions-ai-sdk.md](agent-sessions-ai-sdk.md) still decides the transport.

Both plans use ids such as D1 and G1. Here they mean this file's defects and parts, which Relay's own plans cite. An id from the older plan is written "old D1". [Every old gap](#every-old-gap) says where each one went.

## What it is for

The best chat for agents, in any app. Relay is its first test, not its spec: a part is here because most apps that run agents would use it. What only Relay needs stays in Relay, [listed below](#left-to-the-app).

## How the gaps were found

Relay's session screen was rebuilt as a working prototype on `@fabricator-ui/react` 0.14.0: ten scenarios, at 1180 and 390 px. Each gap below is a place where the prototype had to reach into the kit's DOM, or where a Relay feature had no prop to go to. The prototype is in the Relay repository at `docs/features/sessions/plans/assets/sessions-on-thread/wireframe.html`.

**What already works, with no change:** interleaved narration and work, inline approvals and questions with the composer kept, typing a reason to deny, the plan on the activity line, queueing, recall, sections in the activity list, mention chips, three sigil menus, attachments, the model picker, and the phone layout. Relay can delete its own versions.

| Measured in headless Chromium  | Relay today  | Prototype  |
| ------------------------------ | ------------ | ---------- |
| Main thread per key typed      | 13–16 ms     | 3.3–3.7 ms |
| Style recalculation per key    | 8.4–9.6 ms   | 1.3–1.5 ms |
| Main thread with one live face | not compared | 8%         |

The prototype has far less on the page than Relay, so its typing numbers show what Chat Input costs, not what Relay will reach.

## Contracts

- Every change is additive. Existing markup and defaults stay as they are.
- Web and native ship together: `shared/ui/*` and `native/ui/*`, with the same prop names. A platform exception is dated in this file.
- Rules live in `shared/lib` models with tests. Components draw them.
- Docs, examples, the registry and the changelog land with each part.

## Fix first: defects in v0.14

| #   | Defect                                                                            | Checked                                                                                                                                                                                                                                                                            | Fix                                                                                                                                                                                                                      |
| --- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | `ThreadActivity` says "Done" after a failed reply, and after a stopped one        | Reproduced. `ThreadActivity` only asks whether the run is live                                                                                                                                                                                                                     | "Failed" and "Stopped"                                                                                                                                                                                                   |
| D2  | "Done" stays over a settled thread with nothing to open                           | Reproduced with `expectWork` and a short reply                                                                                                                                                                                                                                     | Keep the height and say nothing, unless the app gives G2's `restingLabel`                                                                                                                                                |
| D3  | Without `retry` a failed reply has no way back; with it every reply shows Retry   | Reproduced. One `retry` feeds the failure card and every actions row                                                                                                                                                                                                               | G1's `canRetry`                                                                                                                                                                                                          |
| D4  | The packaged web CSS has no `corner-shape` base rule                              | Confirmed. `baseRules` in `apps/web/scripts/package-styles.ts` writes `getFoundations().base` only with a `pageBase`, and `styles.css` is built without one. The 1.35 radius scale still ships, so corners are too round as well as the wrong curve                                | Add `RADIUS_BASE_CSS` to the package's own rules, scoped to its elements                                                                                                                                                 |
| D5  | Copied source and the native package fail under `noUncheckedIndexedAccess`        | Confirmed, in other files than first listed: `color-roles.ts`, `foundation-tokens.ts`, `surface-tint.ts` and one line of `theme.ts`. `bot-face-contour.ts` passes. The web package ships `.d.ts` files, so it isn't affected                                                       | Type-check these files with the flag on, in `check`                                                                                                                                                                      |
| D6  | A reply that fails before its first step shows nothing: no error and no Try again | New, reproduced. `isChainEmpty` is true for a failed run with no steps, so Chain of Thought returns `null`, on web and native                                                                                                                                                      | Draw the failure card; only a run with no steps and no failure is empty                                                                                                                                                  |
| D7  | Thread's composer loses files, and mention data                                   | New, from reading the code. `useThreadComposer` calls `send({ text })`. Recall, Edit on a queued message and the draft handed back after an edit also return text only                                                                                                             | Pass `attachments` and `data` through `send`, the queue and the draft                                                                                                                                                    |
| D8  | Typing in Chat Input makes the browser recheck the whole page's styles            | New, traced in Relay on a production build. React writes a controlled textarea's `defaultValue` on each key, which swaps its text node. Every `:has(…)` rule with a descendant after it, such as the button spinner's, is then checked against the page: about 6 ms a key in Relay | Stop the write from reaching the DOM, or make the field uncontrolled inside; narrow the `:has()` rules. Relay holds `defaultValue` still on the element (`holdDefaultValue` in its `composer.tsx`): 12.0 to 4.4 ms a key |

## G1. Message actions and append-only agents

**Scenario.** A reply from a command line agent offers Copy, Fork and the model that wrote it. Its last question can be rewound. There are no versions to page through.

**Today.** `ThreadAssistantMessage` children replace the body only. The actions row has a fixed set, so the prototype used a portal.

```ts
type ThreadProps = {
  /** Drawn after the kit's own actions, before the changes. */
  renderActions?: (message: ThreadMessage) => React.ReactNode
}
type ThreadController = {
  /** Which replies may run again. Default: all, when `retry` exists. */
  canRetry?: (message: ThreadMessage) => boolean
  /** Which messages may be edited. `rewind` drops what follows; `branch` keeps versions. */
  canEdit?: (message: ThreadMessage) => boolean
  editMode?: "branch" | "rewind"
}
type ThreadAssistantNode = {
  meta?: {
    model?: string
    provider?: string
    effort?: string
    costUsd?: number
  }
}
```

**Accept when** Fork sits beside Copy on web and native with no DOM query; a rewound message removes the later ones after a confirmation; a failed reply shows Try again while settled ones show no Regenerate.

## G2. The activity line

**Scenario.** One line over the composer says what the agent is doing. A Bit's face sits at its start and acts out the step. At rest the line can offer something useful, or nothing.

**Today.** The leading mark is always the plan's dial or the request icon. The queue's row says "Send now", and it stops the reply. Relay also steers: the message joins the running turn.

```ts
type ThreadActivityProps = {
  /** Replaces the dial and the request icon. */
  mark?: React.ReactNode
  /** Said when nothing runs. Absent: the line keeps its height and is empty. */
  restingLabel?: React.ReactNode
}
type ThreadController = {
  /** Adds a queued message to the running turn. With it, Steer shows beside Send now. */
  steerQueued?: (id: string) => void
}
```

`ThreadComposer` takes `activityProps` and passes them on. A goal, a usage limit and a wait for a free slot are the app's own `sections`, built from `ThreadActivityRow`. One docs example shows all three; the kit exports no row for them.

**Accept when** the mark can be a live Bot Face without changing the line's height, and the line stays the same height from idle to working to idle.

## G3. Requests an agent really makes

**Scenario.** Codex asks to leave its sandbox and says why. Claude Code asks three questions at once, one of them with several answers and one with pictures. A plan waits for approval with a note.

**Today.** Thread hard-codes one scope, "In this chat". `ChainQuestion` holds one prompt with single-choice options. Nothing carries risk or a reason. "1 of 3" and Approve all already work. `getQuestion` in the Claude Agent adapter keeps only the first question, and drops option descriptions and `multiSelect`.

```ts
type ChainApprovalRequest = {
  title?: string
  reason?: string
  risk?: "low" | "medium" | "high"
  scopes?: readonly { id: string; label: string }[]
  /** Whether the provider can pass on a reason for the denial. */
  takesNote?: boolean
  plan?: string // Markdown, for a plan that waits for approval
}
type ChainToolStep = { request?: ChainApprovalRequest }
type ChainQuestion = {
  prompt: string
  header?: string
  options?: readonly {
    id: string
    label: string
    description?: string
    preview?: { src: string; alt: string }
  }[]
  multiple?: boolean
}
type ChainToolStep = {
  questions?: readonly ChainQuestion[]
  canSkip?: boolean
}
type ThreadResponse =
  | {
      type: "approval"
      approved: boolean
      scope?: string
      reason?: string
      always?: boolean
    }
  | {
      type: "answers"
      answers: readonly { optionIds: string[]; text?: string }[]
      skipped?: boolean
    }
```

`question` and `{ type: "answer" }` keep working. When `takesNote` is false, typed text during an approval queues instead of denying; left out, it denies with a reason, as today. First use is said in `reason`. Approving a plan into a mode uses `scopes`. The Claude Agent adapter fills all of it: every question, `multiSelect`, and `ExitPlanMode` as an approval with `plan`.

**Accept when** three mixed questions can be answered, skipped or answered in free text, with the keyboard alone, on web and native; the chosen scope reaches `respond`; and an inline approval has a keyboard path to Allow and Deny (its ⌘↵ and Esc shortcuts exist only with `approvals="composer"`).

## G4. A slower Bot Face

**Scenario.** An agent works for hours with its face on screen. The face draws on every frame the display has, and each one makes the browser redraw.

**Today.** Bot Face draws from `startFrames` on web and `useFrameCallback` on native, with no limit. An app can pace CSS animations itself, as Relay does, but it can't reach these.

```ts
type BotFaceProps = {
  /** Frames a second while nobody interacts with it. Default: the display's own rate. */
  frameRate?: number
}
```

A gesture, a poke or a pointer the face follows gets the full rate. `startFrames` takes the limit per task, so faces with the same rate draw on the same frames.

**Accept when** with `frameRate={20}` one working face causes at most 20 style recalculations a second (about 60–70 today), and three faces cause no more than one.

## G5. Bots as authors

**Scenario.** Quill, Mira and Otto each work in one conversation. Every reply, sub-agent line and activity row shows the right face.

**Today.** `ThreadAuthor` has `avatar` and `color`, and Thread draws a name with an image. Sub-agent lines draw one generic robot.

```ts
type ThreadAuthor = {
  face?: { shape: BotFaceShape; color: BotFaceColor; eyes: BotFaceEyes }
}
type ThreadChainOptions = {
  /** The author of a sub-agent call, for its mark and name. */
  resolveAgent?: (step: ChainToolStep) => ThreadAuthor | undefined
}
```

Faces in the transcript are still. The only live one is the mark in G2.

## G6. Bot Face outside React

- **Models without React: already true.** `@fabricator-ui/react/lib/bot-face-model`, `-motion` and `-session` are exported, and nothing they import reaches React or CSS. What stays is the package's peer dependency on React, which a server can ignore. So no new package: say so in the docs, and add a test that walks their imports. Relay can then drop its copy from v0.9, which knows 10 of the 26 states.
- **Optional `revision`.** Without one, `useBotFaceState` compares the facts. Relay wraps the hook today because several facts share one timestamp.
- **`paused` maps to `sleeping`,** with `cancelled` still at rest.
- **`getBotFaceActivity(step)`** maps a live chain step to an activity: read to `reading`, search and web to `searching`, edit and answer text to `writing`, reasoning to `thinking`, anything else to `working`. The table in the prototype is the test fixture.

## G7. Drafts and menus

- **One draft format.** Export `serializeChatInputParts` and `parseChatInputParts`, so a stored draft or a queued message keeps its chips. Relay stores plain text with links.
- **Send can fail.** Today the field clears as `onSubmit` is called. `clearOn="accept"` keeps the draft and shows sending until the promise `onSubmit` returns settles, and keeps the text and files if it rejects. The default stays `"submit"`: an app may already pass an async handler that lasts the whole reply, and waiting for it would hold the draft in the field. The promise means the message was accepted, not answered.
- **Search that filters itself.** `onSearch` results are already ranked by the app; `filter={false}` stops the menu filtering them again.
- **Found while Relay moved its composer to v0.14.** Relay works around each of these today:
  - `ChatInputCommands` matches names only, so rows Relay found by title or fuzzy match need a second list.
  - `emptyText` shows above async results when no local row matches.
  - A row's label can't differ from the text it inserts.
  - A row that runs still runs on ↩ after Escape closed the menu, and the draft is lost.

## G8. Notices and tool views

**Scenario.** Relay's transcript holds notices ("Switched to Codex", a sandbox being set up, a release that finished) and about a dozen rich results: browser, simulator, generation, task report.

```ts
type ThreadSystemNode = { kind?: string; data?: unknown }
type ThreadProps = {
  notices?: Readonly<
    Record<string, React.ComponentType<{ message: ThreadMessage }>>
  >
  tools?: Readonly<
    Record<
      string,
      {
        view: React.ComponentType<{ step: ChainToolStep }>
        phrase?: (step: ChainToolStep) => string
        isPinned?: boolean
      }
    >
  >
}
```

Keys match the tool's name first, then `mcp__server__*`, then its kind. A notice also says why a reply started when nobody asked for it ("Started by the daily report"), so replies need no field for it. A view that throws shows the plain call instead of losing the thread. `phrase` may return parts with an `href`, so a file's name opens the file.

## G9. Days and scroll

- **Days.** `ThreadMessages groupBy="day"` draws a sticky day label.
- **Scroll per session.** `scrollKey` remembers and restores the position when the app switches threads.

## G10. Runs of the same call

New: the check found it, and Relay's work rows depend on it.

**Scenario.** An agent runs six commands, then calls one MCP tool six times.

**Today.** `getChainLines` merges reads, searches, pages, edits and sub-agents. Six reads are one line; six commands are six, and so are six calls to one MCP tool. Relay folds both.

Settled commands in a row become "Ran 6 commands", and calls to one tool become "Called get_issue ×6". They merge from the second one, as reads do: folding only at three would take away rows already read. The rules that keep a line apart stay: failed, denied, asking, in the background, or with the app's own phrase. As with reads, what still runs has a line of its own, so nothing above it moves.

**Accept when** a run of six commands grows by one line at most, on web and native.

## G11. Markdown that apps can extend

**Scenario.** A reply holds a Mermaid diagram, a formula, a table wider than the column and a screenshot.

**Today.** `MarkdownComponents` has `a`, `img`, `cite` and `mention`. Code always draws as code. Tables scroll, with no Copy or Expand. Images don't open.

```ts
type MarkdownComponents = {
  /** Code blocks by language: `{ mermaid: MermaidDiagram }`. Others draw as code. */
  code?: Readonly<
    Record<
      string,
      React.ComponentType<{
        code: string
        language: string
        streaming: boolean
      }>
    >
  >
}
```

- **Code blocks.** The kit ships the port and a docs recipe for Mermaid and math. It takes on neither dependency.
- **Tables.** Copy (as Markdown and as cells) and Expand, shown on hover and focus, always on touch.
- **Images.** Pressing one opens it large. An image inside a link stays a link, and `components.img` still replaces all of it.

Markdown renders in Server Components, so what needs state is a client part, as `MarkdownImage` is. Thread passes `components` to its replies.

**Accept when** a Mermaid block draws in a Thread reply on web and native, an unfinished one doesn't break while it streams, and table and image actions work from the keyboard alone.

## G12. Terminal and MCP results

**Scenario.** Tests fail with coloured output and exit code 1. An MCP server returns a list of issues and a screenshot.

**Today.** Terminal output draws as Bash code, with no ANSI colour or exit code. MCP results print as text or JSON, and the Claude Agent adapter keeps only their text blocks.

```ts
type ChainToolStep = {
  exitCode?: number
  /** An MCP result's blocks, in order. Without it, `output` draws as today. */
  content?: readonly ToolContentBlock[]
  /** An MCP result's `structuredContent`. */
  data?: unknown
}
type ToolContentBlock =
  | { type: "text"; text: string }
  | { type: "image" | "audio"; url: string; alt?: string }
  | { type: "resource"; uri: string; title?: string; text?: string }
```

- **Terminal.** ANSI colours use the look's own colour tokens; other escape codes are removed, and Copy gives plain text. A code other than 0 shows after the line: "exit 1".
- **MCP.** Blocks draw in order. In `data`, a list of like objects is a table and an object is labelled rows. Anything deeper is a JSON tree with Copy.
- **Adapters.** Claude Agent, Codex, ACP and AI SDK fill these fields where the provider sends them.

An app's own G8 view wins over all of it.

**Accept when** the fixture results above read without opening raw JSON, on web and native, and output with escape codes never shows them.

## Left to the app

| Item                                | Why                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------- |
| Pages inside one reply              | Few apps store replies of thousands of steps. The app sends the steps it has loaded |
| An action on the empty send button  | Voice chat already goes there, through `onVoiceActiveChange`                        |
| A "goal reached" face               | An app can set `celebrating` itself                                                 |
| Goal, usage limit and capacity rows | `sections` already takes them; the docs show how                                    |

## Order

Everything here lands together, as one piece of work. Build it in this order, so each step rests on the last:

1. D1–D8, with `canRetry`, `restingLabel` and `activityProps`.
2. Models and types: G3, G6, G7's draft format, G10, and G12's fields and adapters.
3. Thread, its activity line, requests and composer: G1, G2, G5, G7, G8, G9.
4. Results and Markdown: G11, G12.
5. G4, then docs, examples and the performance fixture.

Relay can start on its composer once G7's draft format exists.

## Every old gap

From reading the web source, except where a defect above says it was reproduced. **Closed**: in v0.14. **Replaced**: the redesign solves it another way. **Part**: in this plan. **App**: the app builds it from what exists. **Later**: missing, and not in this plan.

| Old gap                                                                | Now           | Notes                                                                                                       |
| ---------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------- |
| A1 server-owned store                                                  | App           | `ThreadController` is enough; Relay writes `session-controller.ts`                                          |
| A2 turns nobody typed                                                  | Part G8       | A notice before the reply                                                                                   |
| A3 turn facts                                                          | Part G1       | Changed files are closed. Route, speed and tokens per second are Later                                      |
| A4 append-only                                                         | Part G1       | Fork goes through `renderActions`                                                                           |
| A5 windows inside a turn                                               | App           | The app sends the steps it has loaded                                                                       |
| A6 many sessions                                                       | Later         |                                                                                                             |
| A7 steering                                                            | Part G2       |                                                                                                             |
| A8 choices inside an action                                            | Parts G1, G3  |                                                                                                             |
| B1 header tallies                                                      | Replaced      | The turn's line says only the time                                                                          |
| B2 sticky header, turn navigation                                      | Later         |                                                                                                             |
| B3 fold rules                                                          | Replaced      | Work stays open and folds once off screen                                                                   |
| B4, B5 call folding, one tool ×N                                       | Part G10      | Reads, searches, edits and agents already merge                                                             |
| B6 parallel lanes                                                      | Replaced      | Agents and lookups share a line; other calls get one each                                                   |
| B7 device runs                                                         | App           | A G8 view                                                                                                   |
| B8 live edge tally                                                     | Replaced      | "N earlier", without counts by kind                                                                         |
| B9 thinking window                                                     | Replaced      | Closed by default; opens into a scrolling box                                                               |
| B10 live status line                                                   | Partly closed | Time and the plan's step show. Tokens per second is Later                                                   |
| B11 row details                                                        | Partly closed | Progress, live output and the denial's reason show. Risk is G3; test counts and the duration rule are Later |
| B12 pinned in place                                                    | Closed        |                                                                                                             |
| C1 tool views                                                          | Part G8       |                                                                                                             |
| C2 phrase targets                                                      | Part G8       | `href` parts                                                                                                |
| C3 shell                                                               | Part G12      | Colour and exit code. Summaries by intent are Later                                                         |
| C4 MCP results                                                         | Part G12      | Argument schemas and server status are Later                                                                |
| C5 file reads and searches                                             | Later         |                                                                                                             |
| C6 web                                                                 | Closed        |                                                                                                             |
| C7 change sets                                                         | Closed        | Counts and `onReview`; the list is the app's, as in `agent-01`                                              |
| C8 sub-agent calls                                                     | Partly closed | Nested work shows. Stats and Open are Later                                                                 |
| C9 assets                                                              | Part G12      | Images and audio in results; a strip is a G8 view                                                           |
| C10 JSON tree, redaction                                               | Part G12      | The tree. An adapter can redact before it renders                                                           |
| D1, D2, D7 answers, plans, questions                                   | Part G3       |                                                                                                             |
| D3 several at once                                                     | Closed        | Approve all doesn't pick out the safe ones                                                                  |
| D4 first use                                                           | Part G3       | Said in `reason`                                                                                            |
| D5 dock                                                                | Replaced      | Requests sit in the reply and the field stays free                                                          |
| D6 keys                                                                | Part G3       |                                                                                                             |
| E1 steer                                                               | Part G2       |                                                                                                             |
| E2–E4 goal, limit, capacity                                            | App           | `ThreadActivity` sections, with a docs example                                                              |
| E5, E6 agents, background tasks                                        | App           | `ThreadActivity` sections                                                                                   |
| E7, E8 pickers, settings                                               | App           | Effort, routes and views exist. No speed control                                                            |
| E9 prompt cache                                                        | Later         |                                                                                                             |
| E10 field details                                                      | Part G7       | Rotating placeholders, voice and Stop are closed                                                            |
| E11 keys and sources                                                   | Partly closed | Any sigil, groups and async search work. No `keymap`                                                        |
| F1, F2 session list, header                                            | Later         | `agent-01` has examples of both                                                                             |
| F3 empty session                                                       | Closed        |                                                                                                             |
| F4, F5 roster, CLI agents                                              | Later         | Names and faces are G5                                                                                      |
| F6, F8 reports, notices                                                | Part G8       |                                                                                                             |
| F7, F11, F13–F15 resources, links and find, notifications, seen, voice | Later         |                                                                                                             |
| F9, F12 days, side by side                                             | Part G9       |                                                                                                             |
| F10 errors per row                                                     | Part G8       | Chat components already have it                                                                             |
| F16 groups                                                             | Part G5       |                                                                                                             |
| G1, G7 paced reveal, code chips                                        | Closed        |                                                                                                             |
| G2 code fence port                                                     | Part G11      | Mermaid is a docs recipe, not an item                                                                       |
| G3 wide tables                                                         | Part G11      |                                                                                                             |
| G4 lightbox                                                            | Part G11      |                                                                                                             |
| G6 heading anchors                                                     | Later         |                                                                                                             |
| G5 resolvers                                                           | App           | `components.a` and `components.img`                                                                         |

**What this means for Relay.** Its session list, heading anchors, command summaries and paging inside a turn stay in Relay. The older plan's estimate of about 15,700 lines retired assumed all of them moved, so it no longer holds. Relay's plan waits for paging inside a turn in G9; that part is now its own to draw.

v0.14 also ships `agent-chat`, `use-agent-chat` and `agent-runtime`, which the older plan predates. They cover an app that runs agents through the AI SDK. Relay doesn't need them, but G1–G3 must work through `useAiSdkThread` too.

## Done when

- [ ] Relay's prototype runs with no DOM query and no portal into kit markup.
- [x] Each part has a docs example drawn from its scenario, on web and native.
- [x] Models have tests; `bun run check`, `bun run test` and `bun run registry:build` pass.
- [x] The Thread perf fixture grows from 200 turns to 1,000, plus a reply of 2,000 steps, and still meets the budgets in [ai-thread.md](ai-thread.md), with one changed: at that length a key may take up to 8 ms more than in an empty thread, where it was 10%.
- [x] Approvals, questions, queue rows and the activity list work from the keyboard alone.

## What is left

- **Relay on the kit.** Its prototype still has to move to these props, in Relay's repository.
- **D5 in native components.** `check` type-checks the shared files with `noUncheckedIndexedAccess` (`apps/web/tsconfig.copied.json`). About 230 errors remain in about 48 native component files, which matter to an app that sets the flag and copies native source or installs the native package, since that ships TSX.
- **Native exceptions.** Day labels scroll with the messages instead of sticking, and a rewind asks on the composer's "Editing message" line. Each has a dated entry in `apps/web/registry/native/parity-exceptions.json`.

## Decisions

1. **One piece of work.** Nothing is split across releases.
2. **`tools` and `notices` are props on Thread,** as `components` already is.

## Question

1. Does Relay accept what the redesign dropped: icon tallies, parallel lanes and the docked approval? Recommended: yes. If not, Relay keeps its own work rows.
