# Agent sessions: Fabricator UI as the frontend for Relay and other agent apps

Status: report and plan, written 2026-12-25. Nothing is built. Relay was read, not edited; its paths below are relative to `~/Dev/app-ideas/relay` as checked out on 2026-12-25. Line counts exclude tests unless they say otherwise.

This plan compares Relay's session UI, and the agent runtimes behind it, with Fabricator UI's AI items. It lists what Fabricator needs before Relay, or any app that runs coding or creative agents, can build its session screen from Fabricator items. It covers every scenario Relay handles today, plus the ones an agent app will meet that neither handles yet, and it proposes the hooks and SDK layer underneath.

**Narrowed by [agent-sessions-v0-15.md](agent-sessions-v0-15.md) (2026-12-29),** which checks these gaps against v0.14 and says what to build next.

Related plans: [ai-thread.md](ai-thread.md) (Thread, Chain of Thought, chat components; built), [chat-expansion.md](chat-expansion.md) (tool and chat items; mostly built), [message-ai-chat.md](message-ai-chat.md), [ai-components-refinement-2026-12.md](ai-components-refinement-2026-12.md), [ai-chat-guide.md](ai-chat-guide.md).

## Summary

- **Relay uses almost none of Fabricator's AI items.** It imports Chat Input (as a frame: Relay runs its own keys, menus and mention chips inside it), Bot Face, Attachment and the Markdown parse and serialize libs. The rest is its own: 20,408 lines in 126 files under `apps/client/src/features/session` (plus 3,175 lines of tests), about 3,700 lines of provider-neutral presentation models in `packages/protocol`, the event-stream reducer and query hooks (1,556 lines), and a second session UI for mobile (16,035 lines).
- **The blocker is the data model, not the look.** Fabricator's Thread is shaped around a chat the client runs: `useLocalThread` and `useAiSdkThread` call the model, and editing a message makes a new branch. Relay's daemon owns sessions, turns and items, and the client only applies upserts and deltas from one event stream. The agent CLIs behind it are append-only: you rewind the last message or fork into a new session, and there are no branches. `ThreadController` is already store-agnostic (state plus optional actions; a feature is hidden without its action), but nothing turns a stream of turns and items into one, and its models can't hold what a Relay turn holds.
- **Most of the gap is detail in items that exist.** A turn's model, effort, cost, route and stop reason. A tool call's MCP annotations, assets, test counts and decline note. Approvals with a session scope, a note, a reason and plan approval. And the work-view rules Relay refined over months: icon tallies, a sticky header, fold all, call folding with summaries, runs of one tool, parallel lanes, an output tail, a clamped thinking window and a live status line.
- **The rest is new surface:** a session list and header, a notice registry, a tool-view registry, a sub-agent roster, task reports, a resources panel, steering, goals, usage-limit and capacity states, a prompt-cache reading and permission modes.
- **Hooks and SDK.** The AI SDK is the layer under the components, not an SDK of Fabricator's own: AI SDK UI (`useChat` and the UI message stream) between every backend and the clients, and its harnesses for running agents where they fit. [agent-sessions-ai-sdk.md](agent-sessions-ai-sdk.md) compares it with Relay's agent code, feature by feature, and sets the path. §6 keeps the earlier proposal for the record.
- **Outcome, if every phase lands:** Relay's web session folder drops from about 20.4k lines to about 4.7k (its own tool views, notices, pinned cards, commands and layout). About 3.7k lines of models move into Fabricator with their tests or give way to its models. The mobile session UI collapses onto the same items through `@fab-js/react-native`.

## 1. How Relay runs agents

### 1.1 Shape

- **`relayd`,** a Rust daemon (`crates/relay-core`, `relay-providers`, `relay-store`, `relay-http` and others), owns projects, sessions, turns and items, stores them, and serves an HTTP API plus one event stream. Relay's AGENTS.md: backend and CLI behaviour is implemented once, in Rust.
- **`apps/node-adapters`,** one Node process the daemon drives over newline-delimited JSON-RPC, hosts the provider drivers that need a JavaScript SDK.
- **`apps/client`** (web and desktop) and the Expo app read the API and the event stream. Neither talks to a provider.

### 1.2 Providers

| Provider           | How Relay talks to it                                                                                          | What it brings that the others don't                                                                                                                                                                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `claude-code`      | Claude Agent SDK, pinned to 0.3.347, in process. Relay's own CLI is exposed to the agent as an in-process tool | Partial-message stream events, `tool_progress`, rate-limit and API-retry events, compaction boundaries, permission denials, `ExitPlanMode` plans, `Task` sub-agents, `TodoWrite`                                                                                              |
| `codex`            | Codex app-server over JSON-RPC                                                                                 | Thread goals (`thread/goal/*`), item lifecycle with deltas (agent message, reasoning summary and text, command output), turn plans, MCP server startup status and tool progress, token usage, image generation, sub-agent and collaborator items, sandbox escalation requests |
| `antigravity`      | `agy acp` (CLI 1.5.26 or newer), with a legacy `.par` fallback                                                 | Approvals that carry the auto-reviewer's reason                                                                                                                                                                                                                               |
| `acp`              | A generic Agent Client Protocol client                                                                         | Any ACP agent, such as Gemini CLI                                                                                                                                                                                                                                             |
| `grok`, `opencode` | ACP                                                                                                            |                                                                                                                                                                                                                                                                               |
| `fake`             | Scripted, for tests                                                                                            |                                                                                                                                                                                                                                                                               |

Claude Code's tools map to kinds in `apps/node-adapters/src/providers/claude-code/tool-mapping.ts`: Bash is shell; Edit, MultiEdit, Write and NotebookEdit are file edits; Read is a file read; Grep and Glob are searches; WebFetch and WebSearch are web; TodoWrite is todo; Task and Agent are sub-agents; `mcp__<server>__<tool>` is MCP.

### 1.3 One event contract for every provider

`apps/node-adapters/src/providers/types.ts` (351 lines) normalises all of them:

| Group             | Events                                                                                                                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text and thinking | `text.delta`, `reasoning.delta`, `message.completed`, `thinking.progress`                                                                                                                                                                               |
| Tools             | `tool.started` (kind, name, title, input, MCP server and tool), `tool.progress`, `tool.output`, `tool.completed` (output, failed, assets, MCP content blocks and structured content, patch), `approval.requested` (request id, reason), `files.written` |
| Session state     | `session.bound`, `goal.changed`, `effort.applied`, `speed.unavailable`, `mcp.status`, `tasks.changed`                                                                                                                                                   |
| Usage and context | `usage` (cost, cumulative cost, tokens, cached, thinking), `tokens.progress`, `prompt-cache.used` (TTL), `context` (used, window, categories, breakdown), `context.compacting`, `context.compacted`, `quota.limited` (resets at)                        |
| End               | `turn.completed` (ok, interrupted or error, with a recovery hint)                                                                                                                                                                                       |
| Native sub-agents | `cli_agent.item`, `cli_agent.progress`                                                                                                                                                                                                                  |

A session (`AgentSession`) can `send`, `steer` (add input to the running turn), `interrupt`, `compact`, `setModel`, `setSpeed`, `setPermissionMode`, `resolveApproval(requestId, allow_once | allow_session | decline, { answers, asked, note })`, `stopTask`, read a task's output, `observe` the work that wakes it between turns (background tasks, written files, goals, CLI agents) and `close`. A provider declares whether a decline takes a note, whether it can compact and keep goals, its prompt-cache TTL, its models, tiers, quota and accounts.

### 1.4 What the client holds

From `packages/protocol/src/session.ts` (711 lines) and `item.ts` (234):

- **Session:** status (idle, running, awaiting approval, error); the current step (a tool phrase, a thinking headline, writing, or waiting in line); tokens, with tokens per second; the prompt cache (expires at, TTL); queued messages; background tasks; agents working; the goal; `resumesAt` after a usage limit; routing (Auto, orchestrate); the team; the permission mode (bypass, auto-edit, ask, plan); model, effort and speed; its kind (session, fork, sub-agent, routine) and, for a sub-agent, its brief, evidence, review and returns.
- **Turn:** status (running, ok, interrupted, error), cost, thinking tokens, the Auto route's decision, file changes with a summary, and a stop reason (`user_stop`, `steer`, `restart`).
- **Items,** five kinds: the person's message (sent by voice, or from a canvas or browser selection); the assistant's message (streaming); reasoning (streaming); a tool call (kind; status pending approval, running, completed, failed or declined; MCP facts; operation; assets; patch hunks; the approval with its decision and reason); and a notice (a level and one of many payloads: bot threads, provider changes, sandbox setup, sub-agent and routine runs, artifact and task reports, motion previews).

`apps/client/src/lib/event-stream.ts` (1,062 lines) applies each event to the TanStack Query cache (`session.upserted`, `item.upserted`, `item.delta`, `items.removed`, `turn.upserted`, `cli_agent.*`, `session_resources.changed` and more). `features/sessions/session-queries.ts` (494 lines) gives the screens their hooks: sessions, session detail with a selector, load earlier, thread pages, send, rewind, start the turn now, interrupt, compact, steer a queued message, resume after a limit, a background task's output and Stop, remove a queued message, resolve an approval, fork, create a sub-agent, update, mark viewed.

Long sessions page. The transcript loads its tail, then earlier turns; a turn with thousands of rows loads its newest window, with tallies of what's above it (`packages/protocol/src/transcript-paging.ts`).

### 1.5 What the session tab draws

Top to bottom, from `features/session/session-view.tsx`:

1. **Header:** crumbs (project, session, sub-agent), provider and status; a Chat and Crew switch (⌘⇧E); a Resources rail on the right, with its column reserved so the transcript doesn't jump.
2. **Transcript,** grouped by day, one block per turn (`turn-blocks.ts`):
   - the person's message, with Copy and Fork, and Edit or Remove on the last one (a rewind); answers to a questionnaire render as a Q&A message;
   - the opening notice and sandbox setup, when the turn has them;
   - the work (`activity.tsx`): a sticky header ("Worked for 2m" with icon counts), then narration, thoughts and calls, with pinned cards woven in where they happened (sub-agents, previews, generation cards, plans), and the live edge;
   - the answer, with Message Actions and the turn's meta: the provider's logo and the model, with effort, route, duration, cost and thinking tokens in a tooltip;
   - what ran in the background, the live status line while the turn runs, and notices.
   - Some turns have no message from the person: wake turns (the agent resumed for a finished task), background operations and routine runs.
3. **Composer band:** the tray (goal, usage limit, queued messages with Steer and Remove, working agents); an approval dock or a question card; the field, with six mention sigils and attachments inline or in a tray; and the footer: the add menu, session settings (model, speed, permission mode, raw instructions, context, prompt cache), the model picker, the mode picker, the context meter, voice, and Send, which turns into Stop.

## 2. What Fabricator has

| Item                                                                                                              | What it does now                                                                                                                                                                                       | Relay uses it              |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| `thread`                                                                                                          | The conversation: scroller, rows, composer, requests (in the composer's place or inline), queue, banner, panel and docked player for chat components, `isPinned`, `renderStep`, a render prop for rows | No                         |
| `chain-of-thought`                                                                                                | A turn's work from a `ChainRun`: header words, a live edge of 3 with "N earlier steps", narration inside or interleaved; adapters for the AI SDK, ACP, the Claude Agent SDK and the Codex SDK          | No                         |
| `reasoning`, `trace`                                                                                              | Thinking as one Trace line; a row of work with state, shimmer, duration and a fold                                                                                                                     | No                         |
| `tool-call`                                                                                                       | One call: kind words, a phrase, state, output, approval                                                                                                                                                | No                         |
| `tool-approval`                                                                                                   | Scopes, Always allow per scope, Approve all; Deny takes no note                                                                                                                                        | No                         |
| `questionnaire`                                                                                                   | Questions with single or multiple choice                                                                                                                                                               | No                         |
| `chat-input`                                                                                                      | Field, mentions with any sigil and atomic chips, a commands menu, attachments, an options popover, trays at three levels, a context meter, a mic, `submitOn`                                           | As a frame                 |
| `model-picker`                                                                                                    | Effort slider, Auto and routing tiles, models by provider, setting views                                                                                                                               | No (Relay's has 989 lines) |
| `context-window`                                                                                                  | The window and its categories, with removable entries                                                                                                                                                  | No                         |
| `markdown`                                                                                                        | Parser; streaming with a fade and a caret; ports for `a`, `img`, `cite` and `mention`                                                                                                                  | Parse and serialize only   |
| `message`, `message-response`, `message-actions`                                                                  | Bubbles, the reply's reading size and fold, actions and feedback                                                                                                                                       | No                         |
| `file-diff`, `test-results`, `todo-list`, `citation`, `image-generation`, `artifact`, `mcp-app`, `chat-component` | As named                                                                                                                                                                                               | No                         |
| `bot-face`, `attachment`                                                                                          | As named                                                                                                                                                                                               | Yes                        |

What's strong, and stays:

- `ThreadController` (`apps/web/registry/fabricator/shared/lib/thread-model.ts:197`) is a plain object of state and optional actions, and Thread draws a feature only when its action exists. Any store can produce one.
- `ChainRun` and `ChainEvent` (`chain-of-thought-model.ts:163` and `:181`) are a sound step model: stable ids, nested steps for sub-agents, approvals, questions, background calls, progress and data steps.
- Chat components and MCP Apps already cover generative UI, which Relay doesn't have.
- Rows are cached per message, and Message Scroller sets `content-visibility: auto` on every item, so long threads stay cheap.
- Every item above has a React Native version.

## 3. Surface by surface

Verdicts: **Replace** (Fabricator covers it once the listed gaps close), **Extend** (an existing item grows), **New** (a new item, model or block), **Stays** (Relay's own; it registers into a Fabricator slot). Gap ids refer to §4.

| Relay surface                         | Relay files (lines)                                                                                                                                                                                                              | Fabricator today                                               | Verdict              | Gaps           |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------- | -------------- |
| Session tab frame                     | session-view 477                                                                                                                                                                                                                 | Thread, App Shell panels                                       | Extend               | F2, F7         |
| Transcript, turn blocks, paging, days | transcript 982, turn-blocks 207, chat-scroll 204, transcript-loaders 319, day-fold 183, day-groups 113, block-boundary 52, content-height 14, sent-at 16                                                                         | Thread, ThreadMessages, Message Scroller                       | Extend               | A1–A6, F9, F10 |
| Work view                             | activity 1,326, thinking-indicator 106, thinking 95, turn-fold 7                                                                                                                                                                 | Chain of Thought, Reasoning, Trace                             | Extend               | B1–B12         |
| Turn header                           | turn-header 283                                                                                                                                                                                                                  | `getChainHeader`                                               | Extend               | B1, B2         |
| Tool phrases and icons                | tool-phrase-view 203, tool-icon 110                                                                                                                                                                                              | Tool Call kinds and phrase                                     | Extend               | C2             |
| Generic tool details                  | tool-details 304, shell-card 143, diff-card 81, code-rows 308, code-tokens 73, file-result-view 49, read-result 31, web-result-view 112, web-result 80, mcp-call-view 371, mcp-call 139, agent-call-view 187, agent-tool-view 82 | Tool Call, File Diff, Syntax Highlight, Citation, Test Results | Extend, New registry | C1–C10         |
| Relay's own tool views                | relay-command-view 499, browser-result-view 73, simulator-result-view 111, playbook-result-view 49, playbook-result 55, asked-artifact-line 78, filter-compare 96                                                                | None                                                           | Stays, registered    | C1             |
| Approvals                             | approval-dock 123, approval-actions 195, first-use 25                                                                                                                                                                            | Tool Approval, ThreadRequest                                   | Extend               | D1–D6          |
| Questions                             | question-card 225, questions 112, interview 106, interview-fold 93                                                                                                                                                               | Questionnaire, ThreadQuestion                                  | Extend               | D7             |
| Composer field                        | composer 1,502, mention-textarea 227, mention-chip 407, mention-plugin 83, mention-text 65, mention-styles 31, suggestions 695, compact-stack 75, rotating-placeholder 41, attachment-tray 242, attachments 25                   | Chat Input                                                     | Replace              | E10, E11       |
| Composer tray                         | composer-tray 392, agents-tray 214                                                                                                                                                                                               | Chat Input trays, ThreadQueue                                  | Extend               | E1–E6          |
| Model and mode                        | model-picker 989, mode-picker 188                                                                                                                                                                                                | Model Picker, ChatInputOptions                                 | Replace              | E7             |
| Context and cache                     | context-meter 273, prompt-cache 57                                                                                                                                                                                               | Context Window, ChatInputContextMeter                          | Extend               | E9             |
| Markdown                              | markdown 344, smooth-text 85, heading-ids 42, image-lightbox 70, response-table 229, table-cells 40, mermaid-diagram 309, mermaid-theme 409                                                                                      | Markdown                                                       | Extend               | G1–G7          |
| The person's message, rewind          | user-message 165, rewind-message 137                                                                                                                                                                                             | Message, ThreadUserMessage, ThreadEditor                       | Extend               | A4, S22        |
| Sub-agents and CLI agents             | agents-block 809, agents-block-model 63, cli-agent-row 458, cli-agent-transcript 118, cli-agent-face 44, agent-faces 65, agent-mark 53, cli-agent-queries 38, new-subagent-dialog 175                                            | Bot Face, nested chain steps                                   | New, Stays           | C8, F4, F5     |
| Task and artifact reports             | task-reports 422, artifact-reports 136                                                                                                                                                                                           | Artifact, Todo List                                            | New                  | F6             |
| Generation and media                  | generation-card 471, generation-header 80, generation 108, motion-versions 168, audio-player 286, waveform-bars 27, idea-round 176                                                                                               | Image Generation, Artifact, Audio Player                       | Extend, Stays        | C9             |
| Session chrome                        | session-header 155, session-crumbs 97, session-empty 67, session-status 8, session-view-model 39, use-remembered-selection 26                                                                                                    | ThreadEmpty, Breadcrumb                                        | New                  | F2, F3         |
| Notices                               | notice-caption 46, provider-change-notice 33                                                                                                                                                                                     | ThreadSystemMessage, chain notices                             | Extend               | F8             |
| Turn changes                          | turn-commit-actions 275                                                                                                                                                                                                          | File Diff                                                      | New, Stays (git)     | C7, F7         |
| MCP servers                           | mcp-dialog 129                                                                                                                                                                                                                   | None                                                           | New                  | C4             |
| Session list (`features/sessions`)    | project-sessions, session-menu, session-groups, session-family, session-status, navigation-sessions                                                                                                                              | None                                                           | New                  | F1             |

Presentation models in `packages/protocol/src` that are provider-neutral, and would move into Fabricator models with their tests or give way to Fabricator's own: `turn-header` 185, `activity-steps` 256, `tool-activity` 179, the generic half of `tool-phrase` (about 550 of 1,100), `command-intent` 749, `command-summary` 489, `shell-command` 201, `diff-model` 468, `approval-model` 56, `test-results` 41, `transcript-paging` 159, `composer-tray` 78, `session-goal` 93, `limit-resume` 17, `plan-progress` 57, `mcp` 106 and `table-model` 43. Relay's wire schema (`session.ts`, `item.ts`) stays in Relay and maps onto Fabricator's types.

## 4. Gaps

Each gap has an id that the scenarios (§5) and the phases (§7) cite. Names in code are proposals.

### A. Data and control

**A1. A server-owned session store.** Relay applies upserts and deltas, and Fabricator has no model for that. Add an `agent-session` model: sessions, turns, items and requests; events; a pure `applyAgentEvent(state, event)`; selectors (`getTurnBlocks`, `getTurnRun`); and `toThreadController(state, sessionId, actions)`. Deltas coalesce per frame. A client id on the person's message lets the server's echo replace the optimistic copy.

**A2. Turns that don't start with the person.** A wake turn (a background task finished, a sub-agent reported back, a routine ran) or a background operation has no message from the person. Fabricator's tree can hold a reply after a reply, but nothing says why it started, so Thread can't draw Relay's compact wake line or its "Worked in the background" header. Add `origin` to the assistant node: `person`, `wake`, `background`, `routine` or `opening`, with a reason and a link to what woke it.

**A3. Turn facts.** `ChainRun` has usage, a stop reason string and an error. A turn also needs its provider and model, effort, speed, the Auto route (decision, reason, override), cost (for the turn and the session), thinking tokens, tokens per second, a stop-reason vocabulary (`user`, `steer`, `restart`, `max_tokens`, `refusal`, `error`, `usage_limit`), and its file changes (paths with added and removed counts). Add `ChainRun.meta` and a `MessageMeta` row that reads it: the provider's logo and the model, with the rest in a tooltip, as Relay's `TurnMeta` draws it.

**A4. Append-only agents.** Agent CLIs can't branch. Relay offers Edit and Remove on the last message (a rewind: the turn and its reply go, and the edited text is sent again) and Fork on any message (a new session up to that point). Add `editMode: "branch" | "rewind"` to the controller, with `remove?(messageId)` and `fork?(messageId)`. Under `rewind`, Edit shows only on the last message and the version pager never shows.

**A5. Windows inside a turn.** `loadEarlier` pages whole messages. A turn with 2,000 rows needs its newest window, a count of what's hidden ("142 earlier steps", with an icon tally) and a way to load more of that turn. Add `ChainRun.window` (`{ hiddenBefore: ChainCount }`) and `loadEarlierSteps?(messageId)`.

**A6. Many sessions.** Lists, statuses, unread and viewed state, pinning and archiving, and families: a session with its sub-agents and forks. The session model (A1) holds them; `useAgentSessions` reads them (§6).

**A7. Steering.** Codex and Claude Code accept input into the running turn. Fabricator's queue has Send now, which stops the turn and sends. Add `steer?(queuedId)`; the queue row shows Steer when the controller has it.

**A8. Choices inside an action.** "Hidden without its action" works for whole actions. Choices inside one need flags: whether a decline takes a note, whether "Allow for this session" exists, which speeds and efforts a model has. They travel on the request and the model (D1, E7).

### B. Work view

**B1. The header.** Fabricator's says "Worked for 2m 14s · read 4 files, ran 2 commands". Relay's shows icons with counts (up to four kinds, then "+N"), a failed count and a summary of agents, with a label per state: Working for, Thinking for, Waiting for you, Worked for, Stopped after, Failed after. Background turns read "Worked in the background", and wake turns get a compact one-line header. Add a `tally` presentation and these states to `getChainHeader`.

**B2. Sticky header and turn navigation.** The header sticks while its turn scrolls past. Stuck, it shows the live line and a button that jumps to the turn's newest row. ⌥-click on any header folds or opens every turn; ⌘↑ and ⌘↓ move between headers. Add `sticky` to the chain header and a `useTurnNavigation` hook.

**B3. Fold rules.** The work stays open while it runs or waits for the person; the person's own toggle beats the automatic one; the rail is a toggle too; and the current row opens by itself when it fails or carries diffs. Fabricator folds when the answer starts and has none of the rest.

**B4. Call folding with summaries.** Between two pieces of narration, three or more calls (or any coordination calls) fold into one line: "Ran 6 commands, read 3 files · 1 failed · 42s". Shell commands count by intent: tests run, packages installed, searches made. This needs the command model (C3).

**B5. Runs of one tool.** Three or more calls in a row to the same MCP tool become one row with "×N".

**B6. Parallel calls.** Calls that start together draw as one group, "3 at once", in lanes.

**B7. Device runs.** A sequence of browser or simulator calls shows a strip of its screenshots. The generic part is a media strip for any tool's image assets (C9); the device rule stays in Relay as a registered view.

**B8. The live edge's tally.** Fabricator shows "N earlier steps". Relay adds icons with counts for what's hidden.

**B9. Thinking while it streams.** Relay shows the newest 1,500 or so characters in a three-line clamped window, then "Thought for 4s" when it ends. Reasoning has no clamped live window.

**B10. A live status line.** Under a running turn, one line like a CLI's: the current phrase, a thinking headline, Writing, or "Waiting ahead in line"; the elapsed time; thinking tokens; tokens per second. While the session waits for capacity it offers Run now.

**B11. Row details.** The last two lines of output with a caret while a call runs; test counts read from the output; a Destructive badge from MCP annotations; Declined, with the person's note; durations hidden under 10 seconds unless hovered; progress text; the MCP server's monogram; and a "Waiting for you" row that moves focus to the approval dock.

**B12. Pinned steps in place.** Fabricator's `isPinned` moves steps below the chain. Relay weaves them into the turn where they happened: a plan, a generation card, a sub-agent block, a preview. Add `pinned: "below" | "inline"`.

### C. Tool views

**C1. A tool-view registry.** Relay picks icons, phrases, badges and details with if-chains spread over `tool-details`, `tool-icon`, `tool-phrase` and `activity`. Add `defineToolView({ match, icon, phrase, badges, summary, detail, pinned })`; Thread takes `tools={[...]}`, and Chain of Thought and Tool Call read it. A chat component replaces a call's row with the app's own UI; a tool view keeps the row and fills in its icon, words and detail. Relay registers its own views (Relay CLI commands, browser, simulator, playbook) and drops the chains.

**C2. Phrase targets.** A phrase's target has a kind (file, artifact, skill, URL, quote, code or text), so a file opens in the app and a URL in a browser; plus a suffix, a description and an error. Tool Call's phrase is a string today.

**C3. Shell.** A command bar (the command, its folder, exit code and duration), output with ANSI colour, an intent summary ("ran tests · 12 passed") and test counts. Move `command-intent`, `command-summary` and `shell-command` (1,439 lines, with their tests) into a `shell-command-model` that ships with Tool Call.

**C4. MCP.** Arguments labelled from the tool's schema; results as content blocks (text, image, audio, resource links, embedded resources); `structuredContent` as a JSON tree or a table; `isError`; annotations (destructive, read-only, open world); Show all for long results; and the status of a session's servers (starting, ready, failed).

**C5. File reads and searches.** An excerpt with Syntax Highlight's `startLine` and a highlighted range; found files as a list with file icons.

**C6. Web.** Search results (the query, titles, favicons) and fetched pages (URL, title, excerpt), feeding Citation's sources.

**C7. Change sets.** File Diff draws one file. A turn's changes need a list of files with added and removed counts, folded when it's long, each opening its diff.

**C8. Sub-agent calls.** Stats (tools used, tokens, time), the nested chain, and Open to read it as a thread of its own.

**C9. Assets.** Images, audio, video and files a tool returns, as a strip with a lightbox.

**C10. Fallback and redaction.** Input and output as a JSON tree with Copy, and a `redact` hook so an app can mask secrets in output before it renders.

### D. Requests

**D1. The approval answer.** `ThreadResponse` is `{ approved, always? }`. Agents need `{ decision: "allow-once" | "allow-session" | "allow-always" | "deny", scope?, note? }`, and `takesNote` on the request, so Deny opens a note field only when the agent will read it. The request carries its kind (shell, edit, MCP, operation, plan, permissions, question, other), which picks its body, and a reason when the agent gives one (Antigravity's auto-reviewer; Codex asking to leave its sandbox). "Allow always" makes a rule the app stores; listing those rules is the app's.

**D2. Plan approval.** Claude Code's `ExitPlanMode` asks with a plan. Approving it picks the permission mode to continue in (auto-edit or ask); declining keeps planning, with a note.

**D3. Several at once.** A pager ("1 of 3") and "Allow all safe (2)", where safe means read-only and not destructive.

**D4. First use.** A note when a tool or a server is used for the first time in a session.

**D5. Placement.** `approvals="composer"` puts the request in the composer's place. Relay docks it above a field that still works, so the person can queue or steer while it waits. Add `approvals="dock"`.

**D6. Keys.** ⏎ allows once, ⌘⏎ allows for the session, Esc declines, and the waiting row moves focus to the dock.

**D7. Questions.** Several questions on pages; single and multiple choice; Other, with free text; Skip; options with previews (images, takes from an artifact); browsing a library for an answer; and the answers shown afterwards as the person's message in Q&A form. `ChainQuestion` is one prompt with options.

### E. Composer

**E1. Steer** a queued message into the running turn (A7).

**E2. Goals.** A goal model: the objective; a status of active, paused, blocked, usage limited, budget limited or complete; the token budget and tokens used; iterations; the last reason; time used. A tray preset draws it with a budget ring and Pause, Resume and Clear. Chat Input has the tray levels but no goal.

**E3. Usage limits.** "Resumes at 3:40 PM" with Resume now and Never, and quota per provider account.

**E4. Waiting for capacity.** "Waiting ahead in line" with Run now.

**E5. Working agents.** Faces of the sub-agents at work, in the tray.

**E6. Background tasks.** A tray preset: each task with its elapsed time, a peek at its output, and Stop.

**E7. Pickers.** Fabricator's Model Picker already has effort, Auto and models by provider. Relay's adds speed (with an unavailable state), provider accounts and MCP servers as setting views. The permission mode (full access, auto-edit, ask, read only) is a ChatInputOptions preset with a small mode model.

**E8. Session settings.** One popover kit: model, speed, permission mode, raw instructions, a context reading that opens Context Window, and the prompt cache.

**E9. Prompt cache.** A ring that counts down to the cache's expiry, beside the context meter.

**E10. Field details.** Drafts kept per session (`storageKey`); rotating placeholders; attachments inline or in a tray, by count; a voice mode in the send slot; a Send button that shows a spinner and turns into Stop on hover; and a label per state (Stop (Esc), Attaching…, Queue message, Send message).

**E11. Keys stay with Chat Input.** Relay runs every key itself, because it needed six sigils with menus of their own, ⌘↩ for a new line, ↑ to recall and Esc to stop. Chat Input has sigils and `submitOn`. Add a `keymap` so an app can add or change bindings without owning the field, and make sure `ChatInputCommands` takes async, grouped sources for every sigil.

### F. Session level

**F1. Session list.** A list item (title, status glyph, unread dot, provider, model, time) and a list: pinned first, then by project or by day, sub-agents and forks nested under their session, search, rename, and a menu with Fork, Archive and Delete.

**F2. Session header.** Crumbs (project › session › sub-agent), status, model and actions.

**F3. Empty session.** Suggestions and a model choice: ThreadEmpty and ThreadSuggestions, plus the picker.

**F4. Agent roster.** Sub-agents as rows: state, brief, a peek at the newest line, Open, Steer and Stop, and what each returned.

**F5. CLI agents.** The agents a CLI starts by itself (Codex collaborators, Claude Code tasks), each with a face and its own transcript.

**F6. Task reports.** A background task's result, posted into the thread; it may wake a turn.

**F7. Resources panel.** A block: the session's changes by turn (Stage and Commit stay with the app), background tasks, the context map and artifacts.

**F8. Notice registry.** `ThreadSystemNode` is text. Relay draws a dozen kinds: provider changes, sandbox setup, sub-agent and routine runs, bot threads, peer messages, task and artifact reports. Add `kind` and `data` to the system node, and a `notices={[...]}` registry on Thread like `components`.

**F9. Days.** Dividers (Today, Yesterday, a date), with older days folded.

**F10. Errors per row.** A row that throws shows a small error in its place, and the transcript stays.

**F11. Links into a session.** Permalinks to a turn or a row; jumping to an agent's place in the transcript; find in session.

**F12. Side by side.** Two sessions in panes, each keeping its scroll position and draft.

**F13. Notifications.** When a hidden session finishes or waits for the person, a system notification, with permission asked on the first send. A `useAgentNotifications` hook.

**F14. Seen.** A session is marked viewed while it's visible, for the unread dot.

**F15. Voice conversations.** Talking with the agent turn by turn while the transcript fills in. Relay has `features/voice-chat` (1,772 lines); Fabricator has the mic and the audio player, but no voice session.

**F16. Groups.** Several agents and people in one session. `ThreadAuthor` names who wrote a reply; a person other than you, and agents talking to each other, need rows of their own.

### G. Markdown

**G1. Paced reveal.** Relay paces bursts from a backlog so text arrives at an even speed; Fabricator fades the newest words. Add `pace`.

**G2. A port for code fences.** `components.code`, by language: Mermaid diagrams, math, anything an app adds. Mermaid ships as an optional `markdown-mermaid` item whose theme follows the look.

**G3. Wide tables.** Fit or scroll, Expand and Copy, numbers aligned right.

**G4. Images** open in a lightbox.

**G5. Resolvers.** Links and images relative to a project or a document's folder resolve through the app (`resolveHref`, `resolveSrc`).

**G6. Heading anchors.**

**G7. Code as chips.** Inline code that names a file, or a known mention, renders as a chip.

### H. Native

Relay's mobile app keeps a second copy of the session UI: the transcript model (613 lines), work rows (1,253), the composer (779), the question card (397), task reports (427), agent rows (609), CLI agent rows (539), message rows (546), crew plans (598) and more, 16,035 lines in all. Every addition in this plan lands in the native tree in the same change (contract 9), so Relay's mobile app can move with web.

### I. Accessibility and performance

- A live region announces a turn's end, a request that waits, and errors. Relay sets `aria-live="polite"` on the whole list, which reads too much.
- Every request and question works from the keyboard alone, with the keys in D6.
- A thousand turns, or one turn of 2,000 rows, stays smooth: rows cached per message (exists), windows inside a turn (A5), deltas coalesced per frame (A1), and no ancestor `:has()` selectors.
- Reduced motion turns off the shimmer, the paced reveal and the scrolling of the reasoning window.

## 5. Scenarios

**Yes** is covered, **Partial** needs a gap closed, **No** is missing. In the Relay column, "Not found" means a search of its client found nothing.

### 5.1 Conversation

| #   | Scenario                                                                                | Relay     | Fabricator              | Gaps     | Phase |
| --- | --------------------------------------------------------------------------------------- | --------- | ----------------------- | -------- | ----- |
| S1  | Empty session: suggestions, model choice                                                | Yes       | Partial                 | F3       | 6     |
| S2  | A question and a streamed answer                                                        | Yes       | Yes                     |          |       |
| S3  | Thinking that streams, then folds                                                       | Yes       | Partial                 | B9       | 2     |
| S4  | A long answer: fold, copy, actions                                                      | Yes       | Yes                     |          |       |
| S5  | Narration between calls                                                                 | Yes       | Yes                     |          |       |
| S6  | Stop mid-turn, and why it stopped (you, a steer, a restart, a refusal, the token limit) | Yes       | Partial                 | A3       | 1     |
| S7  | Continue after an interruption or the token limit                                       | Yes       | Yes                     |          |       |
| S8  | A provider error mid-turn, Retry, a recovery hint                                       | Yes       | Partial                 | A3       | 1     |
| S9  | Usage limit: resumes at a time, Resume now, Never                                       | Yes       | Partial                 | E3       | 5     |
| S10 | Waiting for capacity, Run now                                                           | Yes       | No                      | B10, E4  | 2, 5  |
| S11 | Offline, reconnecting, resuming the stream                                              | Yes       | Yes                     |          | 8     |
| S12 | Edit the last message on an append-only agent (rewind)                                  | Yes       | No                      | A4       | 1     |
| S13 | Edit an earlier message into a branch                                                   | No        | Yes                     |          |       |
| S14 | Fork into a new session from a message                                                  | Yes       | No                      | A4       | 1     |
| S15 | Retry the answer                                                                        | Yes       | Partial (branches only) | A4       | 1     |
| S16 | Queue while running; edit, remove, recall                                               | Yes       | Yes                     |          |       |
| S17 | Steer a queued message into the running turn                                            | Yes       | No                      | A7, E1   | 1, 5  |
| S18 | Attachments: paste, drop, inline or in a tray                                           | Yes       | Partial                 | E10      | 5     |
| S19 | Mentions across sigils with async sources                                               | Yes       | Partial                 | E11      | 5     |
| S20 | Slash commands that open dialogs                                                        | Yes       | Partial                 | E11      | 5     |
| S21 | Voice input and voice mode                                                              | Yes       | Partial                 | E10, F15 | 5, 6  |
| S22 | Context from a selection (canvas, browser, document) shown on the message               | Yes       | Partial (references)    | A1       | 1     |
| S23 | Export or share a session as Markdown                                                   | Not found | No                      | §6       | 8     |
| S24 | Find in a session                                                                       | Not found | No                      | F11      | 6     |

### 5.2 Work

| #   | Scenario                                                                             | Relay     | Fabricator            | Gaps       | Phase |
| --- | ------------------------------------------------------------------------------------ | --------- | --------------------- | ---------- | ----- |
| S25 | A call from start to end; failed; declined with a note                               | Yes       | Partial               | B11, D1    | 2, 4  |
| S26 | Many calls: folding, summaries, tallies                                              | Yes       | Partial               | B1, B4, B8 | 2     |
| S27 | Calls in parallel                                                                    | Yes       | No                    | B6         | 2     |
| S28 | The same tool ×N                                                                     | Yes       | No                    | B5         | 2     |
| S29 | A long call: progress and an output tail                                             | Yes       | Partial               | B11        | 2     |
| S30 | File edits and a turn's change set                                                   | Yes       | Partial               | C7         | 3     |
| S31 | Shell: command bar, intent summary, test counts                                      | Yes       | Partial               | C3         | 3     |
| S32 | Web search and fetch, with sources                                                   | Yes       | Partial               | C6         | 3     |
| S33 | MCP calls: arguments, content blocks, structured results, annotations, server status | Yes       | Partial               | C4         | 3     |
| S34 | MCP Apps                                                                             | Not found | Yes                   |            |       |
| S35 | A plan that updates, and approving it into a mode                                    | Yes       | Partial               | D2         | 4     |
| S36 | Sub-agents: nested work, roster, peek, steer, stop                                   | Yes       | Partial               | C8, F4     | 3, 6  |
| S37 | A CLI's own sub-agents, with their transcripts                                       | Yes       | No                    | F5         | 6     |
| S38 | Background tasks: output, Stop                                                       | Yes       | Partial               | E6         | 5     |
| S39 | Wake turns and task reports                                                          | Yes       | No                    | A2, F6     | 1, 6  |
| S40 | Generated images, audio and video with takes and versions                            | Yes       | Yes (chat components) | C9         | 3     |
| S41 | Reports and artifacts posted to the thread                                           | Yes       | Partial               | F6         | 6     |
| S42 | Browser or simulator runs with screenshots                                           | Yes       | No                    | B7, C9     | 2, 3  |
| S43 | Restore files to before a turn                                                       | Not found | No                    | A3, F7     | 6     |

### 5.3 Session state

| #   | Scenario                                                          | Relay | Fabricator        | Gaps    | Phase |
| --- | ----------------------------------------------------------------- | ----- | ----------------- | ------- | ----- |
| S44 | Context: meter, categories, compacting, compacted, Compact now    | Yes   | Partial           | A1, F8  | 1, 6  |
| S45 | Cost, tokens, tokens per second, thinking tokens                  | Yes   | Partial           | A3, B10 | 1, 2  |
| S46 | A prompt-cache countdown                                          | Yes   | No                | E9      | 5     |
| S47 | Auto routing, and a change of provider mid-session                | Yes   | No                | A3, F8  | 1, 6  |
| S48 | Model, effort, speed and account mid-session                      | Yes   | Partial           | E7      | 5     |
| S49 | Permission modes                                                  | Yes   | Partial (options) | E7      | 5     |
| S50 | Approvals: scopes, a note, a reason, several, first use, the dock | Yes   | Partial           | D1–D6   | 4     |
| S51 | Questions: pages, Other, Skip, previews, the Q&A message          | Yes   | Partial           | D7      | 4     |
| S52 | Goals with a budget, Pause and Resume                             | Yes   | Partial (trays)   | E2      | 5     |

### 5.4 App

| #   | Scenario                                                     | Relay         | Fabricator | Gaps     | Phase |
| --- | ------------------------------------------------------------ | ------------- | ---------- | -------- | ----- |
| S53 | Session list: status, unread, pin, archive, search, families | Yes           | No         | F1       | 6     |
| S54 | Session header and crumbs                                    | Yes           | No         | F2       | 6     |
| S55 | Two sessions side by side, each keeping its scroll and draft | Yes           | Partial    | E10, F12 | 5, 6  |
| S56 | Very long sessions and turns                                 | Yes           | Partial    | A5, I    | 1     |
| S57 | Sticky headers, fold all, ⌘↑ and ⌘↓                          | Yes           | No         | B2       | 2     |
| S58 | Days                                                         | Yes           | No         | F9       | 6     |
| S59 | Notifications when a session is done or waiting              | Yes           | No         | F13      | 6     |
| S60 | Resources: changes, background tasks, context map            | Yes           | No         | F7       | 6     |
| S61 | Several agents and people, peer messages                     | Yes           | Partial    | F16      | 6     |
| S62 | A copilot in a side panel                                    | Yes           | Yes        |          |       |
| S63 | Notices from other sessions, bots and routines               | Yes           | No         | F8       | 6     |
| S64 | A realtime voice conversation                                | Yes           | No         | F15      | Later |
| S65 | The same session open on a phone and a desktop at once       | Yes           | Partial    | §6       | 8     |
| S66 | React Native                                                 | Separate code | Partial    | H        | All   |
| S67 | Desktop (Electron, Tauri)                                    | Yes           | Yes        |          |       |
| S68 | Keyboard only, and screen readers                            | Partial       | Partial    | I        | All   |

## 6. Hooks and SDK

Replaced on 2026-12-25: the AI SDK takes this role, so Fabricator doesn't build an SDK of its own. See [agent-sessions-ai-sdk.md](agent-sessions-ai-sdk.md). What follows is the earlier proposal, kept for the record; Phase 8 and decisions 1 and 2 in §9 follow it and are replaced with it.

### 6.1 What exists elsewhere

- **assistant-ui's ExternalStoreRuntime** is for apps that already keep messages in their own store (Redux, Zustand, TanStack Query); its LangChain and AG-UI integrations are built on it. `ThreadController` is the same idea. What Fabricator lacks is the layer underneath, for agent sessions.
- **AG-UI** is an event protocol between agent backends and UIs: run lifecycle, text messages, tool calls, state snapshots and deltas, reasoning, activity, and interrupts for human-in-the-loop, over SSE, WebSockets or anything else. One secondary source dates a 1.0 to 2026-09-30; check the official repository before relying on it.
- **ACP** connects an agent to a client (an editor) over JSON-RPC: `session/update` carries message chunks, thoughts, tool calls and plans; `session/request_permission` asks with options; `session/cancel` stops. A v2 RFC folds `tool_call` into `tool_call_update` and gives permission requests a subject. Fabricator has an ACP chain adapter, and Relay speaks ACP to Antigravity, Grok and OpenCode.
- **AI SDK UI message streams** are what `useAiSdkThread` reads.

None of these describes a server-owned, multi-session agent app the way Relay needs one: sessions, turns, queued and steered input, goals, limits, background tasks, sub-agents and notices. AG-UI and ACP describe one run, or one session's updates; Relay's contract describes the whole app. So Fabricator should own a session model and treat every protocol as an adapter into it, the way chain adapters work today.

### 6.2 Layers

| Layer       | What                                                                                                                                                | Lives in                                              | Relay uses it                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------- |
| L0 (exists) | Chain and thread models, chain adapters, the local and AI SDK controllers                                                                           | Registry libs                                         | Through L1                                                                    |
| L1, model   | `agent-session`: types, events, the reducer, selectors, `toThreadController`, the goal, limit and request models                                    | A registry lib, also at `@fab-js/react/agent-session` | Yes: its event stream calls `applyAgentEvent` inside its TanStack Query cache |
| L2, client  | The wire format (JSON Schema from the TypeScript types), a client with SSE, WebSocket and in-process transports, and the hooks                      | `@fab-js/agents` and registry hooks                   | Yes: the hooks. Its Rust daemon emits the format                              |
| L3, host    | Drivers for the Claude Agent SDK, the Codex app-server, ACP and the AI SDK; approvals, steering, interrupts, compaction, goals and background tasks | `@fab-js/agents/server` (Node and Bun)                | No, its backend stays in Rust; its node-adapters could take the drivers       |

### 6.3 API sketch

```tsx
// L2: one client per app
const client = createAgentClient({
  transport: sseTransport("/api/agents/events"),
  actions: httpActions("/api/agents"), // send, steer, interrupt, respond, …
})

function SessionScreen({ id }: { id: string }) {
  const { controller } = useAgentSession(id)
  useAgentNotifications({ on: ["awaiting", "done"], whenHidden: true })
  return (
    <Thread
      controller={controller}
      approvals="dock"
      chain={{ pinned: "inline" }}
      tools={toolViews}
      notices={notices}
    />
  )
}

const sessions = useAgentSessions({ project, status: ["running", "awaiting"] })
```

```ts
// L1: pure, for apps with their own store (Relay)
let state = createAgentSessionState()
state = applyAgentEvent(state, event)
const controller = toThreadController(state, sessionId, actions)
```

**Events** follow Relay's proven set under neutral names: `session.upserted`, `session.removed`, `turn.upserted`, `item.upserted`, `item.delta` (text, output or reasoning), `items.removed`, `request.opened`, `request.resolved`, `queue.changed`, `goal.changed`, `usage.changed`, `context.changed`, `limit.changed`, `tasks.changed`, `agents.changed` and `notice.added`.

**Actions:** send, steer, interrupt, respond (with the decision of D1), rewind, remove, fork, compact, set model, effort, speed and mode, pause, resume or clear the goal, stop a task and read its output, mark viewed, and load earlier turns or steps.

**Wire:** a snapshot, then deltas with a sequence number per session; resuming from a cursor after a reconnect; several sessions on one connection. A server in Rust or Go emits it from the JSON Schema, as Relay's daemon would.

**Adapters** into the model: `agent-session-acp`, `-ag-ui`, `-ai-sdk`, `-claude-agent` and `-codex-app-server`. The last is new: today's Codex adapter reads the Codex SDK's exec events, which have no deltas, approvals or goals.

**Out of scope for the SDK:** storage, accounts, billing and authentication. Apps keep sessions where they like; the host emits events and takes actions.

## 7. Phases

Every phase lands web and native together (contract 9), gives each new item a docs page in the AI group (contract 10), adds a changelog section, and stays additive (contract 1): new optional props, fields and items, nothing renamed. `ThreadResponse.approved` stays; `decision` is added beside it, and adapters fill both.

**Phase 0, decisions and fixtures.** Settle §9. Build fixtures: event logs that cover every scenario in §5, from Relay's fake provider and, with approval, scrubbed exports of real Relay sessions, which would give the real provider recordings that [ai-thread.md](ai-thread.md) still waits for.

**Phase 1, the session model and controller** (A1–A8; S6, S8, S12, S14, S15, S17, S22, S39, S44, S45, S47, S56):

- `agent-session` lib: types, events, the reducer with deltas coalesced per frame, selectors, `toThreadController`.
- `ThreadController`: `editMode`, `remove`, `fork`, `steer`, `loadEarlierSteps`.
- The assistant node's `origin`; `ChainRun.meta` and `ChainRun.window`; the stop-reason vocabulary.
- `MessageMeta`, which Thread draws from `run.meta`.
- Done when the fixtures replay into the rows Relay draws, on web and native.

**Phase 2, the work view** (B1–B12; S3, S10, S25–S29, S42, S45, S57):

- The header's tally and states, `sticky`, `useTurnNavigation`, fold all; the fold rules.
- Call folding with summaries, runs of one tool, parallel lanes.
- The clamped reasoning window; the live status line; the output tail, test counts, Destructive, Declined and the duration rule; `pinned: "inline"`.
- `shell-command-model`, moved from Relay, for the summaries.

**Phase 3, tool views** (C1–C10; S30–S33, S36, S40, S42): `defineToolView` and Thread's `tools`; views for shell, file reads, searches, web, MCP results, change sets, sub-agent calls and assets; the JSON fallback; `redact`.

**Phase 4, requests** (D1–D7; S25, S35, S50, S51): the decision shape; Tool Approval's note, reason and kinds; plan approval; the pager and Allow all safe; first use; `approvals="dock"`; the keys; Questionnaire pages with Other, Skip, previews and browsing; the Q&A message.

**Phase 5, the composer** (E1–E11; S9, S10, S17–S21, S38, S46, S48, S49, S52, S55): Steer in ThreadQueue; the goal model and its tray preset; the limit, capacity and agents lines; the background preset; speed, accounts and MCP views in Model Picker; the permission-mode preset; the settings kit; the prompt-cache ring in Context Window; drafts, placeholders, the Send button and `keymap`.

**Phase 6, the session level** (F1–F16; S1, S24, S36, S37, S39, S41, S43, S44, S47, S53–S55, S58–S61, S63): new items `session-list` and `session-header`; the notice registry; days; errors per row; permalinks and find; `agent-roster` with CLI agents' transcripts as nested threads; the task report notice; a resources block; notifications; seen state; groups. `agent-01` moves onto the session model, and a new block, `agent-workspace-01`, puts the list, the header, the thread and the resources together.

**Phase 7, Markdown** (G1–G7): `pace`; the `components.code` port; `markdown-mermaid`; math; tables; the lightbox; resolvers; anchors; chips.

**Phase 8, protocol, transports and SDK** (§6; S11, S23, S65): the JSON Schema; the client and its transports; the hooks; the adapters; Markdown export; and, if §9 says so, the host package.

**Phase 9, Relay** (in Relay's repository, with its own plan, and only with the go-ahead to edit it): the web session tab by §8's groups, then mobile. Phases 1 to 3 alone free the transcript and the work view, the largest share.

## 8. Relay migration

### 8.1 The web session folder

Estimates from reading the files. Real numbers come from the migration's diff.

| Group                 | Relay files                                                                                                                                                                                                                                                                          | Lines      | Retired     | What stays                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ----------- | ------------------------------------------------------------------ |
| Transcript and scroll | transcript, turn-blocks, chat-scroll, transcript-loaders, day-fold, day-groups, block-boundary, content-height, sent-at, session-view                                                                                                                                                | 2,567      | about 2,100 | The layout: Crew switch, Resources rail, pinned-card registrations |
| Work view             | activity, turn-header, thinking-indicator, thinking, turn-fold, tool-phrase-view, tool-icon                                                                                                                                                                                          | 2,130      | about 1,950 | Relay's pinned cards                                               |
| Generic tool views    | tool-details, shell-card, diff-card, code-rows, code-tokens, file-result-view, read-result, web-result-view, web-result, mcp-call-view, mcp-call, agent-call-view, agent-tool-view                                                                                                   | 1,960      | about 1,900 | Registry wiring                                                    |
| Relay's tool views    | relay-command-view, browser-result-view, simulator-result-view, playbook-result-view, playbook-result, asked-artifact-line, filter-compare                                                                                                                                           | 961        | about 150   | The views, registered                                              |
| Requests              | approval-dock, approval-actions, first-use, question-card, questions, interview, interview-fold                                                                                                                                                                                      | 879        | about 830   |                                                                    |
| Composer              | composer, mention-textarea, mention-chip, mention-plugin, mention-text, mention-styles, suggestions, compact-stack, rotating-placeholder, attachment-tray, attachments, composer-tray, agents-tray, model-picker, mode-picker, context-meter, prompt-cache, and three one-line files | 5,509      | about 4,500 | Relay's commands, Bit threads, voice, mention sources, model data  |
| Markdown              | markdown, smooth-text, heading-ids, image-lightbox, response-table, table-cells, mermaid-diagram, mermaid-theme                                                                                                                                                                      | 1,528      | about 1,350 | Resolver settings                                                  |
| Messages              | user-message, rewind-message                                                                                                                                                                                                                                                         | 302        | about 250   |                                                                    |
| Agents and reports    | agents-block, agents-block-model, cli-agent-row, cli-agent-transcript, cli-agent-face, agent-faces, agent-mark, cli-agent-queries, new-subagent-dialog, task-reports, artifact-reports                                                                                               | 2,381      | about 1,500 | Crew orchestration, creating sub-agents                            |
| Chrome and notices    | session-header, session-crumbs, session-empty, session-status, session-view-model, use-remembered-selection, notice-caption, provider-change-notice, turn-commit-actions, mcp-dialog                                                                                                 | 875        | about 600   | Git actions                                                        |
| Media                 | generation-card, generation-header, generation, motion-versions, idea-round, audio-player, waveform-bars                                                                                                                                                                             | 1,316      | about 600   | Motion versions, idea rounds                                       |
| **All 126 files**     |                                                                                                                                                                                                                                                                                      | **20,408** | **~15,700** | **~4,700**                                                         |

Tests move with the models they test; the 3,175 test lines shrink by about the same share.

### 8.2 Shared models, transport and mobile

- **`packages/protocol`:** the models listed under §3, about 3,700 lines, move into Fabricator or give way to its models. The wire schema stays.
- **`lib/event-stream.ts`** (1,062 lines): its session and item branches become calls to `applyAgentEvent`. **`session-queries.ts`** (494) stays as Relay's transport, behind `useAgentSession`.
- **Mobile** (16,035 lines): its duplicated files alone (transcript model, work rows, composer, question card, task reports, agent and CLI agent rows, message rows, crew plans) add up to 5,761 lines, and each has a Fabricator native counterpart after Phases 1 to 6. Screens, settings and the new-session flow move as their web halves do.

### 8.3 Beyond the session folder

| Relay                               | Lines  | Fabricator                                                                                                                                                                                                                                                                       |
| ----------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `features/sessions`, `all-sessions` | 2,141  | `session-list` (F1), on the session model (A6)                                                                                                                                                                                                                                   |
| `features/session-resources`        | 11,171 | The resources block (F7) takes changes, background tasks and the context map; git, sandboxes and previews stay                                                                                                                                                                   |
| `features/voice-chat`               | 1,772  | A voice session (F15), later                                                                                                                                                                                                                                                     |
| `features/crew`                     | 3,077  | Stays; it could draw on Canvas                                                                                                                                                                                                                                                   |
| `packages/ui` (`@relay/ui`)         | 12,410 | Most has a Fabricator item already: Button, Popover, Dialog, Badge, Select, Spinner, Switch, Tabs, Collapsible, Event Calendar, Data Table, Date Picker, Time Input, Image Generation. Its ask-user-questions (2,030 lines) goes to Questionnaire after D7; its JSON tree to C10 |

## 9. Decisions

1. **The SDK's scope.** Recommended: the model, the hooks and the wire format first (Phases 1 and 8), proven by Relay's migration; the TypeScript host with provider drivers after, ported from Relay's node-adapters. Each driver tracks an SDK that changes often (the Claude Agent SDK, the Codex app-server, ACP v2), so the host is a standing cost.
2. **The wire format.** Recommended: Fabricator's own events (§6.3), with adapters from AG-UI, ACP and the AI SDK. The alternative is AG-UI as the wire format, with session-level events as custom ones.
3. **Defaults.** Thread keeps its defaults (contract 1); the agent blocks set `approvals="dock"` and `pinned: "inline"`.
4. **Mermaid.** Recommended: an optional `markdown-mermaid` item, so Markdown doesn't carry Mermaid's weight.
5. **Real fixtures.** Exporting real Relay sessions needs approval, and scrubbing of paths, secrets and names.
6. **Relay's side.** Its migration plan lives in Relay's repository and is written when Phase 1 starts.

## Done when

- [ ] Relay's web session tab draws from Fabricator items, Relay registers only its own tool views, notices and pinned cards, and the folder is at or under about 5k lines.
- [ ] Relay's mobile session screen does the same through `@fab-js/react-native`.
- [ ] Every scenario in §5 is Yes, or is marked as the app's with a docs recipe.
- [ ] The fixture replays render the same rows on web and native.
- [ ] Axe is clean; approvals, questions and turn navigation work from the keyboard alone; reduced motion is honoured.
- [ ] The perf fixtures (1,000 turns; a 2,000-row turn; 50 deltas a second across three sessions) meet the [ai-thread.md](ai-thread.md) budgets.
- [ ] Each phase passes `bun run check`, `bun run test` and a full `bun run registry:build`, with docs pages and changelog entries.

## Sources

- AG-UI: [github.com/ag-ui-protocol/ag-ui](https://github.com/ag-ui-protocol/ag-ui); the 1.0 date is from [Sanity's glossary](https://www.sanity.io/glossary/ag-ui-agent-user-interaction-protocol), unverified.
- assistant-ui: [ExternalStoreRuntime](https://www.assistant-ui.com/docs/runtimes/custom/external-store).
- ACP: [tool calls](https://agentclientprotocol.com/protocol/tool-calls), [v2 permission requests](https://agentclientprotocol.com/rfds/v2/permission-requests), [v2 tool call updates](https://agentclientprotocol.com/rfds/v2/tool-call-updates).
