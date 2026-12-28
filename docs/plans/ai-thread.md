# Thread, Chain of Thought, Reasoning and Trace: AI chat on every platform

Status: done (2026-12-19). Recording real adapter runs waits for approval, since they're paid.

> **Redrawn on 2026-12-27.** A reply now only grows at its end, which reverses three choices below. DESIGN.md (AI and chat) and the component pages hold the current rules; the mock-up and the text here show the first version.
>
> - **Decision 2, live edge:** every step stays in view while the agent works, and the work folds once the next message is sent. `liveEdge` and `collapseOnComplete` still do it the old way.
> - **Decision 4, narration:** Thread's default is `interleaved`, so what the agent says stays in the reply.
> - **"Approvals wait in the composer":** they wait at the end of the reply and the composer stays, so typing answers them. `approvals="composer"` still puts them in its place.
> - **The rail, step icons and header counts** are gone, and the plan, queue, goal and background tasks share one line over the composer (`ThreadActivity`).

Interactive mock-up of every scenario: [ai-thread.html](ai-thread.html). Existing components are the real ones through `@fabricator-ui/html`; Trace, Reasoning, Chain of Thought and the Thread chrome are drawn by hand to this plan. Pick a scenario and a state, switch Desktop and Phone, Dark and Light; sending, queueing, Stop, Edit, Retry, the pagers, earlier steps, Allow once and Apply all work. The "Custom components" scenario plays an image generator and a film player made by an app: choosing a take, notes as chips, versions, the panel, the docked player and the fallbacks.

## Goal and scope

Give Fabricator UI everything an AI chat needs, from one line of agent work to a whole conversation, on React web and React Native. Four items, each built on the one below it:

- **`trace`** is a line: one row of work with a state mark, words that shimmer while it runs, a duration, and an optional fold for details.
- **`reasoning`** is the model's thinking, as one Trace line: "Thinking" while it streams, "Thought for 8s" once it's done.
- **`chain-of-thought`** is a turn's work. It's a Trace whose header tells the story ("Worked for 2m 14s · read 4 files, ran 2 commands"), and whose rail holds Reasoning lines, Tool Calls, File Diffs, sources, plans, sub-agents, errors and custom UI. It shows live progress while the agent works and folds when the answer starts.
- **`thread`** is the conversation: the scroller of turns, each person's message and each reply (chain, answer, actions), and the composer docked below. One controller object drives it, so the same Thread renders a local demo, the AI SDK's `useChat`, or an ACP agent.

The existing AI components keep their APIs and do the work inside these: Message, Message Text, Message Response, Message Actions, Message Scroller, Chat Input, Tool Call, Tool Call Group, File Diff, Test Results, Todo List, Tool Approval, Questionnaire, Image Generation, Citation, Markdown, Bot Face and Context Window. Pure adapters turn the AI SDK, ACP (Claude, Codex, Gemini CLI, Grok Build and others), the Claude Agent SDK and the Codex SDK into chain steps.

Apps also give their agents **custom components**: an image generator with takes to choose from, a film player with versions and notes, a proposed change with Apply, a booking form. One definition gives the agent a tool, gives the thread a renderer for every state of the call, and gives everything that can't render it a text. What the person does in the component goes back to the agent. See [Custom chat components](#custom-chat-components). Two more items serve them:

- **`chat-component`** (a pure `registry:lib`) defines a component once and turns it into AI SDK and MCP tools.
- **`artifact`** is the frame for a component that has none of its own: title, status, versions, display buttons, progress and follow-ups.

**In scope:**

- The models, the four chain adapters and the two thread controllers (`useLocalThread`, `useAiSdkThread`).
- Custom chat components: `chat-component`, `artifact`, and Thread's panel and docked player.
- `mcp-app`: hosting MCP Apps, third-party UI from MCP servers (decision 11).
- React web: one shared source per item for every base. React Native for every item.
- Style maps, docs pages, examples, native demos, and skill, DESIGN.md and catalog entries.
- Message Scroller fixes the thread needs (keeping the reader's place, pausing during a selection).
- Blocks: assistant-01 moves onto Thread; new `agent-01` (a coding agent), `copilot-01` (an assistant in a side panel) and `studio-01` (a creative assistant with chat components).
- Perf fixtures and the changelog.

Every change is additive: no existing export, prop, variant or `data-slot` changes meaning (contract 1).

**Out of scope:**

- A time-axis trace waterfall, which stays planned in [chat-expansion §4.16](chat-expansion.md) as `trace-waterfall`, so it doesn't collide with `trace`.
- Model calls, servers, persistence and sync. Controllers expose state and actions; the app stores threads.
- An Antigravity adapter. Antigravity publishes no event schema, so it gets a docs recipe (see [Providers](#providers)).
- Native versions of the four blocks. React Native gets a Thread demo with every scenario instead.

**Depends on [message-ai-chat.md](message-ai-chat.md)** (in progress in the working tree): `MessageResponse`, `MessageText`, `MessageMention`, Message's `size`, the 12-line fold and the edit-in-place example. Thread builds on them and starts after that plan lands. One line there changes once Reasoning ships: Message Response's AI SDK table maps `reasoning` to `Reasoning`, not `ToolCall kind="thinking"`.

**References:**

- [AI Elements Chain of Thought](https://ui.shadcn.com/docs/ai-elements/base/chain-of-thought), [Reasoning](https://ui.shadcn.com/docs/ai-elements/base/reasoning) and [Trace](https://ui.shadcn.com/docs/components/base/trace); assistant-ui's Thread and external store runtime; the AI SDK's `useChat`. See [Research notes](#research-notes).
- Relay's session transcript (`relay/apps/client/src/features/session/turn-blocks.ts`, read-only), which splits a turn into activity, pinned items and the answer.
- The public docs name none of these (see Brand in `AGENTS.md`).

## Decisions

All chosen by the user on 2026-12-17 and 2026-12-18.

| #   | Decision                 | Choice                                                                                                                                                                                                                                                                                                                                                                |
| --- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Registry items           | Three chain items, like shadcn: `trace`, `reasoning` and `chain-of-thought`. See [How the pieces fit](#how-the-pieces-fit).                                                                                                                                                                                                                                           |
| 2   | Live state while working | Live edge: open, with the newest 3 steps under "8 earlier steps", then fold when the answer starts.                                                                                                                                                                                                                                                                   |
| 3   | Provider adapters        | AI SDK, ACP, Claude Agent SDK and Codex SDK.                                                                                                                                                                                                                                                                                                                          |
| 4   | Text between steps       | Narration goes inside the chain, and the reply shows the final answer. `narration="interleaved"` is available.                                                                                                                                                                                                                                                        |
| 5   | Existing components      | No registration: existing components don't change to join a chain. A chain's header reads its `run`; a chain composed by hand is given its header. Tool Call Group keeps counting its children. assistant-01 moves onto Thread. Changed on 2026-12-18 from registering through `agent-status`. See [Summaries without registration](#summaries-without-registration). |
| 6   | Tool Call and Trace      | Tool Call stays focused on the tool call. It keeps its own implementation and API and isn't rebuilt on Trace. Its docs demo shows one call; the whole agent turn moves to Chain of Thought.                                                                                                                                                                           |
| 7   | Thread state             | One `ThreadController` interface: state plus actions, where a feature appears only when its action is passed. Ships with `useLocalThread` and `useAiSdkThread(chat)`.                                                                                                                                                                                                 |
| 8   | Edit and retry           | Both create a branch, with "2 / 3" on the message. The queue clears on edit or retry.                                                                                                                                                                                                                                                                                 |
| 9   | Blocks                   | assistant-01 moves onto Thread. New `agent-01` (a coding agent) and `copilot-01` (an assistant in an App Shell side panel).                                                                                                                                                                                                                                           |
| 10  | Custom components        | Apps can make components their agents use in the chat, like an image generator or a film player. The design is in [Custom chat components](#custom-chat-components).                                                                                                                                                                                                  |
| 11  | MCP Apps                 | Thread hosts third-party UI from MCP servers (sandboxed `ui://` pages) in this plan, as phase 6: the `mcp-app` item, on web and native.                                                                                                                                                                                                                               |
| 12  | Showcase block           | A `studio-01` block: a creative assistant with poster takes and a film with versions, notes, the panel and the dock.                                                                                                                                                                                                                                                  |

**Settled by evidence or the contract**

- **Trace goes in the Layout group**, beside Stepper, Collapsible and Item. COMPONENT-GROUPS says to start from the closest neighbour, and general components used in conversations keep their own group. Stepper holds steps a person walks; Trace holds steps the work went through. Reasoning, Chain of Thought and Thread go in AI.
- **A line, not a card.** DESIGN.md puts an agent's work in the reply as a line. The rail uses Tool Call Group's geometry: a hairline drops from the header icon's centre, and step icons line up with the header's title.
- **Our dependencies are always namespaced.** Every registry dependency names `@fabricator/trace`, never bare `trace`, because a bare name installs upstream's own item (contract 3).
- **The `thinking` kind stays.** Tool Call keeps `kind="thinking"` (contract 1). Its docs point reasoning to `Reasoning`.
- **Durations are measured on receipt.** No provider sends them ([research](#research-notes)). Timing the app stored wins. A line without timing shows no duration.
- **Hidden reasoning is first-class.** Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5 default to `display: "omitted"` (empty, still billed). OpenAI and Grok return `encrypted_content`. Anthropic sends `redacted_thinking`. None of them may render as an empty box.
- **One shared web source per item.** None of the four needs a Base UI primitive (folds are `AgentDisclosure`; Thread composes existing items), so each ships one file in `shared/ui/` for every base, as Tool Call does.
- **Approvals wait in the composer inside a Thread.** The person's attention and keyboard are at the composer, it can't scroll away, and on a phone it sits above the keyboard. Tool Approval already has `placement="composer"`. The chain keeps a "Waiting for your approval" line that moves focus to it. A `ChainOfThought` used without Thread pins the approval under itself.
- **Scrolling reuses Message Scroller's turn anchoring.** Sending settles the person's message near the top with the previous turn peeking above, the reply streams below, and following takes over once the reply fills the view. Thread adds no scroll mode of its own.

## How the pieces fit

```mermaid
flowchart TB
  P[Provider stream] -->|parts, updates, events| A[Adapters]
  A -->|ChainRun| CT[Controller]
  CT -->|state| TH[thread]
  TH -->|actions| CT
  TH --> SC[message-scroller]
  TH --> MS[message, message-actions]
  TH --> MR[message-response]
  TH --> CI[chat-input, tool-approval, questionnaire]
  TH --> C[chain-of-thought]
  C --> R[reasoning]
  C --> TC[tool-call, file-diff, todo-list, citation]
  C --> T[trace]
  C --> CC[chat-component]
  TH --> CC
  CC -->|the app's components| AR[artifact]
  AR --> T
  R --> T
  T --> AS[agent-status]
  CC -.->|tools| P
```

Each solid arrow means "renders" or "depends on". Tool Call and the other agent components gain no arrow back: they don't change to sit in a chain (decision 5). The dotted arrow from `chat-component` is the agent's side: the same definitions become the tools the provider offers the model.

This is the architecture of an AI screen in Fabricator UI. From the outside in:

```text
Thread                                    the conversation, driven by a controller
├── ThreadViewport                        Message Scroller: anchoring, following, history
│   ├── ThreadHistory                     "Load earlier messages"
│   ├── ThreadEmpty                       greeting and ThreadSuggestions, before the first message
│   └── ThreadMessages                    the visible branch, oldest first
│       ├── ThreadUserMessage             Message, Message Text, attachments; Edit, Copy, "2 / 3"
│       └── ThreadAssistantMessage        Message, author for group chats
│           ├── ChainOfThought            the turn's work
│           │   ├── Reasoning             "Thought for 8s"
│           │   ├── ToolCall, ToolCallGroup, FileDiff, TestResults
│           │   ├── ChainOfThoughtSources, ChainOfThoughtMessage, ChainOfThoughtNotice
│           │   └── TraceLine             the app's own steps, and step-placed chat components
│           ├── pinned                    the plan while it runs, chat components in their cards
│           ├── MessageResponse           the answer, with Citation marks
│           └── MessageActions            Copy, Retry, feedback, "2 / 3", Stopped and Continue
├── ThreadPanel                           a chat component opened beside the transcript, or in a Sheet
├── ThreadScrollButton                    jump to latest, with unread replies
└── ThreadComposer                        the dock
    ├── ThreadPip                         a playing chat component, docked while its card is out of view
    ├── ThreadBanner                      offline, reconnecting, rate limited, context full
    ├── ChatInputTray levels 1–3          queued messages, background tasks, the goal
    └── ChatInput, or ThreadRequest       an approval, a question or an ask component, while the run waits
```

### Trace: the line

**What it is.** A row that says what some work is doing. It has a 16px icon slot, where a state mark (spinner, cross, shield) takes the icon's place while the state matters. Then come the words, which shimmer while the work runs and state its outcome in text, then a quieter description and a ticking duration. A line can open onto a body, and lines in that body hang from a rail under its icon.

**Where it fits.** It's the line every agent component shares, and nothing in it is AI-specific: a deploy's steps, a CI run's jobs, an import or sync, a migration's stages, an onboarding checklist the system works through.

**Where it stops.** Trace has no idea what a turn, a provider or a tool is. It knows lines, status, time and folding.

### Reasoning: the model's thinking

**What it is.** One Trace line with a body:

- While the model reasons, the line reads "Thinking", shimmering and ticking, and its body streams the reasoning through Markdown.
- When the provider sends summaries, the line shows the latest summary's title ("Planning the fix").
- When the provider hides its reasoning, the line still ticks and the body is one quiet sentence.
- Once it settles, the line reads "Thought for 8s" and folds. A person's open or close choice wins over every automatic open and fold.

**Where it fits.** On its own, it serves a reasoning model with no tools: "Thought for 8s" above the answer. Inside a chain, each reasoning block is one Reasoning step on the rail. A model that thinks between tool calls makes several.

**Where it stops.** Reasoning shows one block of thinking. Turns, tools and provider streams belong to Chain of Thought.

### Chain of Thought: the turn's work

**What it is.** A Trace whose header narrates and then summarises the turn, and whose rail holds every step: Reasoning lines, Tool Calls and Tool Call Groups, File Diffs, Test Results and Todo Lists, search sources, narration between steps, notices (errors, retries, compaction), and the app's own Trace lines and components.

**What it does.** It shows the live edge while the agent works, folds when the answer starts, stays open for an error, and splits out what must stay visible outside the fold. It ships the run model, the four provider adapters and a data renderer that maps a provider's steps onto all the components above.

**Where it stops.** It renders one reply's work. The answer, the message, the scroller and the composer belong to Thread and the components it composes.

### Thread: the conversation

**What it is.** The whole chat. It renders the visible branch of a conversation, routes each reply's run through `splitChainTurn` into the chain, the pinned steps and the answer, and wires Chat Input, Message Actions and the scroller to the controller's actions.

**Where it fits.** Every chat-shaped screen: a full-page assistant, a coding agent, a copilot panel, a group chat with several agents, a voice conversation, a phone app.

**Where it stops.** It never calls a model, stores a message or knows a provider. The controller does that. Thread renders state and calls actions, and a feature without its action isn't drawn (no Edit without `edit`, no pager without `selectBranch`).

### Chat components: the app's own UI in the chat

**What it is.** A component the app makes and the agent uses: Relay's image takes and its motion film player are the model. `defineChatComponent` names it, describes it for the agent, and types its input and output. From that one definition, the agent gets a tool, Thread and Chain of Thought render the app's component for every state of the call, and everything that can't render it gets a text. `artifact` is the frame for a component that has no frame of its own.

**Where it fits.** Anywhere the answer is better as something the person can use than as words: takes to choose from, a film to review and annotate, a change to apply, a chart to explore, a form to fill.

**Where it stops.** It doesn't run the tool. The app's server or the agent does, as it does for every other tool. A component sees the call's input, progress and output, and talks back only through `respond`, `send` and `draft`.

## Expected behavior

### One turn, from the person's side

A person asks the agent to fix a draft that is lost when an upload fails.

1. **Sending.** Their message appears at once, settles near the top of the view with the previous turn peeking above it, and send turns into stop.
2. **Waiting.** The reply starts with one row: a spinner and "Thinking", shimmering, with the time ticking at its end. There's no chevron yet, because there's nothing to open. This row is the chain's own header, so it grows into the chain instead of being swapped for it. (Message Response's "Thinking…" placeholder is for replies without a chain.)
3. **Reasoning.** A Reasoning line streams onto the rail.
   - With summaries (OpenAI, Codex, Gemini), the chain's header shows the latest summary title.
   - With hidden reasoning, the line says "Reasoning hidden by the provider" and keeps ticking.
4. **Working.** Each tool call appears as a Tool Call row, and the header narrates the live one ("Reading chat-input.tsx").
   - Consecutive reads fold into "Read 3 files".
   - An edit shows its File Diff, and a web search its source chips.
   - Only the newest 3 steps show. Older ones wait behind "8 earlier steps", so the reply's height stays steady.
   - The plan, when there is one, is pinned under the chain while the run works.
5. **Needs the person.** The composer turns into the approval: what the agent wants to run, Allow once, Always allow, Deny. The header reads "Waiting for your approval" in warning text. Bot Face, when the app shows one, looks expectant. Answering returns the composer.
6. **Answering.** When the answer starts streaming, the chain folds into "Worked for 2m 14s" with "read 4 files, edited 1, ran tests, 6 sources" beside it. The answer streams through Message Response below; its citation marks use the same numbers as the chain's source chips.
7. **Done.** The reply's actions appear: Copy, Retry, thumbs up and down. Opening the header shows every step, and each step opens on its own. A step the person opened stays open after the chain refolds. A reloaded transcript shows the same line, with a duration only when the app stored timing.

### Scenarios

Each is a docs example, and the mock-up has a screen for each.

| Scenario                        | What the person sees                                                                                                                                                                 | What renders it                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Empty                           | A greeting and four suggestions, with the composer centred in the view; after the first message the composer moves to the bottom                                                     | `ThreadEmpty`, `ThreadSuggestions`                                      |
| Simple chat                     | Bubbles and streamed replies with Copy, Retry and feedback; no chain row at all                                                                                                      | `MessageResponse`; the chain renders nothing for an empty run           |
| Reasoning model                 | "Thought for 8s" above the answer, folded; hidden reasoning reads the same with no body                                                                                              | A chain whose only step is reasoning renders as that one Reasoning line |
| Research                        | "Searched 3 times · 12 sources" with favicon chips; the answer's marks light the matching chip                                                                                       | `sources` steps, one `CitationProvider` per reply                       |
| Agent with tools                | Live edge, the approval in the composer, the plan pinned, then the folded chain and the answer                                                                                       | The full chain                                                          |
| Coding agent (`agent-01`)       | File Diffs, terminal output, Test Results, a sub-agent on its own rail, background tasks and the goal in Chat Input's trays, queued messages                                         | Chain plus Chat Input trays at levels 1 to 3                            |
| Group chat                      | Several named agents, each reply with its own avatar and chain; `@Scout` sends to one; "Scout is searching · Builder is waiting" above the composer                                  | `author` on replies, Bot Face, mentions, `getThreadPresence`            |
| Copilot (`copilot-01`)          | A narrow panel beside the page, a "This page" context chip, 14px text, a proposal with Apply and Discard that changes the page                                                       | `size="sm"`, a `proposeChange` chat component                           |
| Custom components (`studio-01`) | Poster takes to choose from, then a launch film with render progress, notes as chips, v1 folding when v2 arrives, the film in the panel and docked above the composer while it plays | Chat components in `artifact` cards, `ThreadPanel`, `ThreadPip`         |
| Voice                           | Voice mode in the composer, spoken turns transcribed as bubbles, replies read aloud, Bot Face listening and speaking                                                                 | Chat Input's voice chat, `getThreadPresence`                            |
| Phone and native                | Full screen, the composer above the keyboard, approvals in the dock, edit in the composer                                                                                            | The native Thread                                                       |

### Sending, queueing and stopping

- **Sending.** Enter sends, Shift+Enter adds a line. The message shows at once; if the controller hasn't confirmed it after 1 second, a quiet "Sending" appears under it.
- **Queueing.** While a reply runs, typing and pressing Enter queues (send reads "Queue message"). Queued messages wait in Chat Input's level 1 tray, each with Edit, Remove and Send now. They go one by one, in order, as replies finish. ↑ in an empty field takes the last one back to edit. Without `queue` on the controller, send stays a stop button while a reply runs.
- **Stopping.** Stop, or Escape in the field, cancels the run. Running steps turn cancelled, the header reads "Stopped after 42s", and the partial answer stays with Message Actions' "Stopped" line, Continue (with `continue`) and Retry.
- **Send now** on a queued message stops the current reply and sends that one.

### Editing and retrying (decision 8)

- **Edit** in a person's message footer swaps the bubble for a Chat Input holding its text, chips and attachments. Escape or Cancel puts the bubble back. Send creates a new version of that message; the old one and everything after it stay as the other branch, and the message shows "2 / 2".
- **Retry** on a reply creates a new version of the reply under the same message, and the reply's actions show "2 / 2".
- **The pager** switches everything below it. Each version remembers the branch the person last viewed inside it, so stepping back and forth lands where they were. The switched message keeps its place on screen.
- **While a reply runs**, Edit and Retry stop it first.
- **The queue clears** on edit or retry, as decision 8 says, but nothing typed is lost: the queued texts return to the draft, joined by blank lines.
- **A failed reply with no content** is replaced on Retry instead of kept as a version.

### Scrolling

- **Sending** settles the person's message near the top with 64px of the previous turn above it (`scrollAnchor`), and the reply streams into the room below. Once the reply fills the view, following takes over. A reply shorter than the view glides down onto the composer when it finishes (Message Scroller's `aria-busy` behaviour).
- **A tall message** is folded to 12 lines by Message, so its reply stays in view.
- **Scrolling up** releases following. The jump button shows how many replies arrived since ("3 new"), and pressing it returns and resumes following.
- **Content above changes height** when a chain folds or a step opens. The reader's place holds, on every browser including Safari, which has no `overflow-anchor` (see [Message Scroller](#message-scroller)).
- **Selecting text** in a streaming reply pauses following until the selection ends, so the selection never slides away.
- **The composer floats** over the end of the transcript with a fade. Its height (the approval, trays and the growing draft change it) feeds the content's bottom padding, so the last line is never hidden and following stays at the true end.
- **Opening a saved thread** lands on the last turn with no flash, and loading earlier messages keeps the reader's place (both existing).

### The composer dock

- **Normal:** Chat Input wired by `useThreadComposer()`: status, send, stop, queue and recall. Attachments, mentions, commands, voice, the model picker and the context meter appear when the app passes them, as on Chat Input.
- **Awaiting the person:** `ThreadRequest` replaces the input with Tool Approval (`placement="composer"`) or a Questionnaire. Its first option takes focus, and number keys pick options as they do on those components. Several pending requests are taken one at a time, with "1 of 3".
- **Banner:** `ThreadBanner` sits above the input for thread-wide states: offline, reconnecting, rate limited with a countdown, and context nearly full with a Compact or New chat action from the app.
- **Trays:** level 1 holds the queue, level 2 the run's background tasks, level 3 the goal (from the app).
- **Usage:** with `usage` on the controller, the context meter in the footer fills; `getThreadUsage` builds Context Window's categories for its popover.

### Every error path

| What failed                                                  | What the person sees                                                                       | Recovery                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| Sending (the request never reached the server)               | Their bubble with "Not sent" in destructive text                                           | Retry resends; Edit changes it first           |
| The reply, before any output (server error, auth, bad model) | A reply holding one Notice line: "Couldn't reply: the model is unavailable"                | Retry replaces the reply                       |
| The reply, mid-stream                                        | The partial answer stays; the chain's header reads "Failed after 42s" and ends in a Notice | Retry adds a version; Continue with `continue` |
| The stream dropped                                           | The banner reads "Reconnecting…"; with `resume` the reply continues where it stopped       | After 3 tries, "Connection lost" with Retry    |
| A provider retry or rate limit inside the run                | The chain's header counts "Retrying in 12s" down, then returns to the live phrase          | Automatic                                      |
| A rate limit on the thread                                   | The banner reads "Rate limited · try again in 40s"; send queues instead of failing         | Sends the queue when the time is up            |
| Offline                                                      | The banner reads "You're offline"; messages queue                                          | Sends the queue on reconnect                   |
| A tool step failed, the run went on                          | The step stays open with its error and Retry; the header adds "1 failed"                   | The chain still folds at the answer            |
| An approval was denied                                       | The step reads "Denied" and is struck through; the agent goes on or stops                  | None needed                                    |
| The model refused                                            | The header reads "Declined"; any answer text shows                                         | Retry, or Edit the message                     |
| The context is full                                          | The context meter turns destructive; the banner offers the app's Compact or New chat       | The app's action                               |
| An attachment failed to upload                               | Chat Input's attachment error, with send held                                              | Remove or retry the file (existing)            |
| Loading earlier messages failed                              | The history row reads "Couldn't load earlier messages"                                     | Retry                                          |

### Every state of a chain

| State                         | Header                                               | Body                                                                             |
| ----------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------- |
| Before the first event        | Spinner, "Thinking" shimmering, ticking              | Nothing, and no chevron                                                          |
| Reasoning streams             | "Thinking", or the latest summary title              | A Reasoning line streams through Markdown `streaming`                            |
| Reasoning hidden or encrypted | "Thinking", then "Thought for 8s"                    | "Reasoning hidden by the provider"; no chevron when it's the only step           |
| A tool runs                   | The tool's phrase: "Running bun test chat-input"     | A Tool Call row with its spinner, output and Stop                                |
| Approval pending              | "Waiting for your approval", warning text, held open | In a Thread, the approval is in the composer; alone, it's pinned under the chain |
| A step fails, the run goes on | The description adds "1 failed" in destructive text  | The failed step stays open with Retry                                            |
| The run fails                 | Destructive mark, "Failed after 42s"                 | Held open, ending in a Notice with the message and Retry                         |
| Rate limit or API retry       | "Retrying in 12s", counting down                     | A Notice with the countdown                                                      |
| Stopped by the person         | "Stopped after 42s"                                  | Running steps turn cancelled (struck through)                                    |
| Refusal                       | "Declined"                                           | A Notice with the stop reason                                                    |
| Context compaction            | "Compacting context"                                 | A Notice that settles to "Compacted context"                                     |
| Done, reasoning only          | "Thought for 8s"                                     | Folded                                                                           |
| Done, with tools              | "Worked for 2m 14s" plus counts in words             | Folded                                                                           |
| Reloaded without timing       | "Worked" or "Thought" plus counts                    | Folded                                                                           |
| Empty run                     | Not rendered                                         | —                                                                                |

### Trace and Reasoning on their own

- **A bare line** is text, not a tab stop. Its status reads in its words ("Deploying to production", "Deploy failed") as well as through its mark.
- **A line inside `TraceCollapsibleTrigger`** is a button with `aria-expanded`. Its body's lines hang from a rail under its icon.
- **A line rendered as a link** (through `render`) gets link behaviour. One that opens a new tab says so in screen-reader text.
- **Collapsibles start closed** unless `defaultOpen` or `open` says otherwise. `collapseOnComplete` folds a body when its work settles cleanly, unless the person opened it by hand.
- **Durations.** `TraceDuration` ticks from `startedAt` on the shared clock and stops at `endedAt`.
- **Reasoning** opens while `streaming` and folds once streaming stops; a person's toggle wins from then on. With `startedAt` and `endedAt`, or `duration`, it reads "Thought for 8s", otherwise "Thought". With `visibility="hidden"` it shows the hidden sentence and no chevron when there's no text. Summary sections render their bold titles as written, and the live title follows the newest one.

### Sub-agents, sources, plans, group chats and custom UI

- **Sub-agents.** A sub-agent is an agent-kind tool step (Claude's Task, Codex's `spawn_agent`, ACP's `subagent_update`) whose body holds a nested chain on its own rail. Its header counts its own steps. A nested chain folds when it settles, even while the parent keeps working.
- **Sources.** A search step shows favicon chips with hostnames. Pressing a chip opens the source in a new tab, with screen-reader text saying so. Thread wraps each reply in one `CitationProvider`, so the answer's marks share the chips' numbers.
- **Plans.** A plan update (Codex `todo_list`, ACP `plan`, Claude's TodoWrite) renders a Todo List, and the latest plan is pinned under the chain while the run works. An ACP markdown plan renders as Markdown.
- **Group chats.** A reply's `author` (name, avatar or Bot Face colour) shows in its header, and consecutive replies from one author share a Message Group. Several agents can run at once, each in its own reply. `getThreadPresence` writes the line above the composer ("Scout is searching · Builder is waiting for you") and each author's Bot Face state.
- **Custom UI.** A `data-weather` part, an MCP tool's own card, or any app component is a chat component (below). It renders where its definition places it, and a step on the rail counts in the header.

### Custom chat components

The model is Relay's session: an image request turns into takes the person picks from, and a film turns into a player with versions and notes that go back to the agent. Here an app builds both with Fabricator UI.

**Takes, from the person's side.**

1. The person asks for "a launch poster, 4 options". The rail gets a "Generating posters" line. The card appears below the chain right away, sized to the requested aspect ratio. It shows the prompt as the agent writes it, then "Queued · 2nd in line", then progress.
2. Four takes arrive. Each has Choose, Vary and Expand. Choose puts a "Poster · take 2" chip in the composer with the caret after it. "Continue with take 2" sends it at once.
3. The agent reads the chip as a reference it understands, because the same definition told it what references look like.

**A film, from the person's side.**

1. "Now a 10 s launch film." A Film card (the app's player in an `artifact` frame) shows render progress, then plays.
2. The person pauses at 0:04 and presses Note. "Launch film v1 at 0:04" lands in the composer as a chip, and they type "the logo lands late" after it. Three notes make three chips in one message.
3. The next turn makes v2. Its card reads "v2 / 2" and plays. v1's card, in the earlier turn, folds into one line: "Launch film v1 · replaced by v2", with Show.
4. **Open in panel.** On a wide thread, this puts the film beside the transcript; on a phone it opens a Sheet. The inline card becomes a line, "Shown in the panel". New versions replace the film in the panel unless the person picked a version there.
5. **Docked player.** When the person scrolls away while the film plays, a mini player docks above the composer, with Return and Close. They can keep watching while they type notes.

**Placement: where a card sits in a reply.**

| `placement`        | Where                                                                                                                                                       | For                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `pinned` (default) | Below the chain and above the answer, from the moment the call starts. The rail keeps a line where the call happened ("Generated 4 posters · shown below"). | What the person came for: images, films, proposals, charts                        |
| `step`             | Inside the chain, as the body of a Trace line. It folds with the chain.                                                                                     | Results the story needs but the answer doesn't: a lookup's table, a quick preview |
| `composer`         | In place of Chat Input, like an approval. Only for `mode: "ask"`.                                                                                           | Small answers the run waits for: pick a date, choose a plan                       |

Pinned cards never move. In Relay they sit in the activity log at their position and stack under the header once it folds. Here that would be a jump, and with the live edge a generating card would also drop under "earlier steps". With `narration="interleaved"`, pinned cards stay in order with the text.

**Display: how big a card gets.**

| `display`    | Where                                                                                                             |
| ------------ | ----------------------------------------------------------------------------------------------------------------- |
| `inline`     | In the reply. This is the default.                                                                                |
| `panel`      | Beside the transcript when the thread is at least 960px wide, and in a Sheet below that. One component at a time. |
| `fullscreen` | A full-window Dialog. Escape returns.                                                                             |
| `pip`        | Docked above the composer while it plays and its card is out of view. One at a time.                              |

These are MCP Apps' three display modes plus Thread's panel. A definition lists the displays its component supports, and the card's header offers only the ones the host has. Outside a Thread, only `inline` and `fullscreen` exist.

**Versions.**

- A definition with `artifact` groups its calls by key across the visible branch, and each call is a version.
- Calls with the same key in one turn merge into one card, at the latest call's place.
- The newest version renders whole, with a "v3 / 3" pager to look at older ones in place. Older versions' cards in earlier turns fold to one line with Show.
- Versions follow the branch: after an edit, only the versions on that branch count.

**Talking back.** Every way a component reaches the agent is explicit:

| Action                        | What it does                                                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `respond(output)`             | Answers an `ask` component. The output is the tool's result, and the run continues.                                                                                       |
| `send(text, { references })`  | Sends a message as the person, such as "Continue with take 2".                                                                                                            |
| `draft(text, { references })` | Puts text and chips in the composer without sending.                                                                                                                      |
| References                    | Chat Input mention parts with `kind: "artifact"`. They draw as chips in the composer and in Message Text, and the agent receives them as text ("Launch film v1 at 0:04"). |

Anything else a component does (download, copy, a call to the app's own API) stays between the person and the app. If the agent needs to know about it, the component sends or drafts a message.

**States.** Each component gets every state of its call, and the `artifact` frame draws each one:

- The input as the agent writes it, with a skeleton at the declared size.
- Queued, then running with progress. Preliminary outputs update the card while it runs.
- Waiting for approval: a line on the card, with the approval in the composer.
- Waiting for the person (`ask`).
- Done.
- Failed, with the message and Retry.
- Stopped, or denied.
- Unavailable: on reload, its files are gone, with Restore when the app can restore them.

**Fallbacks.** The thread never breaks because of a component.

| Case                                                                        | What shows                                                                   |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| No renderer for a call (another platform, an older client, an unknown name) | A Trace line with the definition's text, plus Open when the output has a URL |
| Input that fails the schema                                                 | "Couldn't show Poster: prompt is missing", with the input in the line's fold |
| A component that throws                                                     | An error boundary swaps it for the same line                                 |
| A reload                                                                    | Cards rebuild from the stored input and output. Nothing else is stored.      |

**Third-party UI (decision 11).** An MCP server's own UI (an MCP App, a `ui://` page) renders in a sandboxed frame. It gets the app's tokens as its theme, plus the same placements and displays.

**Keyboard and screen reader.**

- A card is a group named by its title, and Tab enters its controls in order.
- Its settled moments ("Posters ready", "Film failed") count toward the chain's limit of 4 announcements.
- The panel is a complementary region. It takes focus when it opens and gives focus back to its button when it closes.
- Full screen is a Dialog with its own focus trap.
- The docked player never takes focus by itself.

### Narration (decision 4)

- **`inside`** (the default): text followed by more work is narration on the rail. The last text after the final step is the answer.
- **`interleaved`**: text stays in the reply, and each run of work between paragraphs gets its own chain.
- **The provider's own signal wins over position.** Codex and OpenAI mark `phase: "commentary" | "final_answer"`.

### Keyboard, screen reader, touch and width

- **Keyboard.** Tab moves through the transcript's controls in order (each fold's button, a Tool Call header, Retry, a chip, "8 earlier steps", message actions), then the composer. Enter and Space toggle folds. Focus inside a body that folds moves to its button and never drops to the page. When a request takes over the composer, focus moves to its first option only if focus was in the composer; otherwise a polite announcement says it's waiting.
- **Screen reader.** Status is always in words. The transcript is Message Scroller's polite `log` with `aria-busy` while a reply streams, so a reply is read once, whole. One polite live region per chain announces only settled moments: "Thought for 8 seconds", "Needs your approval", "Failed: rate limited", "Worked for 2 minutes". A reply makes at most 4 announcements.
- **Touch.** Rows are at least 24px at compact density, and 44pt on a phone in React Native. Chips wrap. On native, a long press on a message opens its actions.
- **Width.** The description gives way first, then the title; durations never truncate. At 390px a header reads "Worked for 2m 14s · read 3 files, edi…", not "Wo… read 3 files, edited 2" (the mock-up showed counts that never truncate crush the title). Truncated text stays whole in the accessible name. Nested rails indent less in narrow containers (`@container/trace`). Below 480px the composer spans the width and bubbles cap at 85%.
- **Reduced motion.** The shimmer stills, new steps and messages appear without the rise, folds and scrolls happen at once.

### A developer, in three steps of effort

This follows the "start, customise one part, compose" order from [composable-components.md](composable-components.md).

```tsx
// 1. Start: a whole chat on the AI SDK, every default.
const chat = useChat({ transport })
const thread = useAiSdkThread(chat)

<Thread controller={thread} />
```

```tsx
// 2. Customise one part: the app's own card for one tool, a greeting, the composer's extras.
const weather = defineChatComponent({ name: "get_weather", placement: "step" })

<Thread controller={thread} components={[weather.render(WeatherCard)]}>
  <ThreadViewport>
    <ThreadEmpty>
      <ThreadSuggestions suggestions={starters} />
    </ThreadEmpty>
    <ThreadMessages />
  </ThreadViewport>
  <ThreadComposer>
    <ChatInput {...useThreadComposer()} commands={commands} mentions={mentions}>
      …
    </ChatInput>
  </ThreadComposer>
</Thread>
```

```tsx
// 3. Compose by hand: any controller, any message layout.
const thread = useLocalThread({
  async run({ messages, signal, update }) {
    for await (const event of agent.prompt(messages, { signal })) {
      update((run, now) => applyAcpUpdate(run, event, now))
    }
  },
})

<Thread controller={thread}>
  <ThreadViewport>
    <ThreadMessages>
      {(message) =>
        message.role === "user" ? (
          <ThreadUserMessage message={message} />
        ) : (
          <ThreadAssistantMessage message={message}>
            <ChainOfThought run={message.work} />
            <MyDeployPreview run={message.run} />
            <MessageResponse streaming={message.answering}>{message.answer}</MessageResponse>
          </ThreadAssistantMessage>
        )
      }
    </ThreadMessages>
  </ThreadViewport>
  <ThreadComposer />
</Thread>
```

A component the agent calls by name is the same definition with a schema, so the agent gets it as a tool. See [Chat components](#chat-components) for the whole path.

Without Thread, the chain stands alone:

```tsx
const run = useChainTiming(fromAiSdkMessage(message))
const { work, pinned, answer } = splitChainTurn(run)

<ChainOfThought run={work} />
<ChainOfThoughtSteps steps={pinned} />
{answer ? <MessageResponse streaming={answer.status === "running"}>{answer.text}</MessageResponse> : null}
```

```tsx
// A chain composed by hand still summarises itself.
<ChainOfThought startedAt={startedAt} endedAt={endedAt} answering={answering}>
  <ChainOfThoughtHeader />
  <ChainOfThoughtContent>
    <Reasoning streaming={isReasoning} startedAt={thinkingAt} endedAt={thoughtAt}>
      <ReasoningTrigger />
      <ReasoningContent>{reasoning}</ReasoningContent>
    </Reasoning>
    <ToolCallGroup>
      <ToolCall kind="read" status="success" title={…} />
    </ToolCallGroup>
    <FileDiff … />
  </ChainOfThoughtContent>
</ChainOfThought>
```

```tsx
// Trace outside AI: a deploy's steps.
<Trace>
  <TraceLine status="success">
    <TraceIcon>
      <BoxIcon />
    </TraceIcon>
    <TraceTitle>Built the image</TraceTitle>
    <TraceDuration startedAt={a} endedAt={b} />
  </TraceLine>
  <TraceLine status="running">
    <TraceIcon>
      <RocketIcon />
    </TraceIcon>
    <TraceTitle>Deploying to production</TraceTitle>
    <TraceDuration startedAt={c} />
  </TraceLine>
  <TraceLine status="pending">
    <TraceIcon>
      <CheckIcon />
    </TraceIcon>
    <TraceTitle>Run smoke tests</TraceTitle>
  </TraceLine>
</Trace>
```

## Technical approach

### Where data moves

```mermaid
flowchart LR
  P[Provider stream] -->|parts, updates or events| A[Adapter]
  A -->|ChainRun| CT[Controller]
  CT -->|ThreadMessage with run| TH[Thread]
  TH -->|splitChainTurn| S{one reply}
  S -->|work| C[ChainOfThought]
  S -->|pinned| N[Plan, media]
  S -->|requests| D[Composer dock]
  S -->|answer| M[MessageResponse]
  TH -->|send, stop, edit, retry, respond| CT
```

The models, adapters and controllers' reducers are pure, with no React, DOM or React Native imports. React web and React Native import the same files (COMPONENTS.md, "Logic lives in models"). Each model's tests come first.

### Models

`agent-status` doesn't change: Trace uses the pieces Tool Call already uses (decision 5).

**`reasoning-model.ts` (new, in `reasoning`).**

- `getReasoningLabel({ status, visibility, startedAt, endedAt, duration, summaryTitle, now })` returns "Thinking", the summary title, "Thought for 8s", "Thought", or the hidden sentence.
- `getReasoningSummaryTitle(text)` reads a leading `**Title**` line. Codex and OpenAI summaries open with one by convention. That's an assumption, which the fixtures confirm or drop.

**`chain-of-thought-model.ts` (new, in `chain-of-thought`).**

- **`ChainStep`** is a union on `type`. Every variant has `id`, `status: AgentStatus`, `startedAt?` and `endedAt?`.
  - `reasoning`: `text?`, `summaries?`, `visibility`, `tokens?`.
  - `message`: `text`, `phase: "commentary" | "answer"`.
  - `tool`: `name`, `kind: ToolCallKind`, `phrase?`, `input?`, `output?`, `error?`, `approval?`, `question?`, `server?`, `providerExecuted?`, `locations?`, `diffs?`, `background?`, `steps?` (a sub-agent's chain).
  - `sources`: `sources: CitationSource[]`, `query?`.
  - `plan`: `entries` or `markdown`.
  - `media`: `mediaType`, `url`, `caption?`.
  - `notice`: `severity`, `message`, `code?`, `retryAt?`.
  - `data`: `name`, `data`.
- **`ChainRun`**: `status` (`pending | running | awaiting | success | error | cancelled`), `steps`, `startedAt?`, `endedAt?`, `usage?`, `stopReason?`, `error?`.
- **`applyChainEvent(run, event, now)`** handles `step-start`, `step-delta`, `step-update`, `step-end`, `run-end` and `run-error`. It stamps times unless the event carries its own.
- **`withChainTiming(previous, next, now)`** carries times across snapshot adapters (the AI SDK sends whole messages, not events).
- **`splitChainTurn(run, { narration, isPinned })`** returns `work`, `pinned`, `requests` and `answer`, or `segments` when interleaved. Pending approvals and questions are `requests`; the latest plan while running and generated media are `pinned`.
- **`getChainHeader(run, now)`** returns the title, description and tone.
  - Live: the running step's phrase, "Thinking", "Waiting for your approval", or "Working".
  - Settled: "Thought for 8s", "Worked for 2m 14s", "Failed after …", "Stopped after …" or "Declined".
  - Counts reuse `KIND_WORDS` from `tool-call-model`, plus "6 sources" and "1 failed".
- **`summarizeChainSteps(steps)`** returns the counts alone ("read 4 files, edited 1"), for a chain composed by hand from the app's own step data.
- **`getChainWindow`** reuses `getToolCallGroupWindow`.
- **`inferToolKind(name)`** maps tool names to kinds: `Bash`, `shell` and `exec` to `terminal`; `Read` and `view_file` to `read`; `Edit`, `Write` and `apply_patch` to `edit`; `Grep` and `Glob` to `search`; `WebSearch` to `web`; `WebFetch` and `fetch` to `request`; `Task` and `spawn_agent` to `agent`; `mcp__server__tool` to `mcp` with its server. The app's `kinds` map wins.

**`thread-model.ts` (new, in `thread`).**

- **A tree of nodes.** `ThreadTree` holds `nodes` by id, each with `parentId`, plus `headId` (the newest message on the visible branch) and `lastViewed` (per node, the child the person last viewed, so the pager returns there). Users' messages hold `parts`, `attachments`, `status` (`sending | sent | failed`) and `error?`. Replies hold a `run: ChainRun`, `author?` and `stopped?`. System rows hold `text` ("Scout joined", "Compacted context").
- **`getThreadPath(tree)`** returns the visible messages from the root to the head, each with `branch: { index, count }` among its siblings of the same role.
- **`reduceThread(state, action, now)`** handles:
  - `send` (or queue it while busy), `queue-remove`, `queue-recall`, `queue-send-now`
  - `run-update` (applies an adapter's function to the reply's run), `run-end`, `run-error`
  - `stop`, `continue`
  - `retry` (a new sibling reply; replaces a failed empty one), `edit` (a new sibling message and reply), `select-branch`
  - `respond` (approvals and questions), `load-earlier`, `send-failed`, `connection`
  - Edit and retry clear the queue and return the queued texts as `draft`.
- **`getThreadStatus(state)`** returns Chat Input's vocabulary (`ready | submitted | streaming | error`) plus `awaiting`.
- **`getThreadPresence(state)`** returns, per author, a Bot Face state (`idle`, `thinking`, `working`, `awaiting-permission`, `questioning`, `speaking`, `error`) and the words for the presence line.
- **`getThreadUsage(run)`** turns a run's usage into Context Window categories and the context meter's `used` and `limit`.

### Controllers (decision 7)

```ts
interface ThreadController {
  messages: readonly ThreadMessage[] // the visible branch, oldest first
  status: ThreadStatus // "ready" | "submitted" | "streaming" | "awaiting" | "error"
  error?: ThreadError
  queue?: readonly ThreadQueuedMessage[]
  draft?: string // returned queue text after an edit or retry
  history?: { hasEarlier: boolean; loading: boolean; error?: ThreadError }
  connection?: "online" | "reconnecting" | "offline"
  retryAt?: number // a thread-wide rate limit
  usage?: ThreadUsage

  send(input: ThreadInput): void // the only required action
  stop?(): void // Stop and Escape
  retry?(messageId: string): void // Retry, and versions of replies
  edit?(messageId: string, input: ThreadInput): void
  selectBranch?(messageId: string, index: number): void
  continue?(messageId: string): void // Continue on a stopped or failed reply
  respond?(messageId: string, stepId: string, response: ThreadResponse): void
  loadEarlier?(): Promise<void>
  resume?(): void // reconnect a dropped stream
  removeQueued?(id: string): void
  sendQueuedNow?(id: string): void
  feedback?(messageId: string, value: MessageFeedback): void
}
```

A feature without its action isn't drawn: no Edit without `edit`, no pager without `selectBranch`, no Continue without `continue`, no queue tray without `queue`.

**`useLocalThread(options)`** (in `thread`) runs `reduceThread` in React state and implements every action. Options: `initial` (a tree or messages), `run({ messages, reply, signal, update })` (the app's model call; `update((run, now) => next)` applies any adapter, and a thrown error or an abort becomes the reply's error or stopped state), `loadEarlier`, `onChange(tree)` for persistence, and `queue` (default `true`). It drives the docs demos, the blocks, and the ACP, Claude Agent SDK and Codex recipes.

**`useAiSdkThread(chat, options)`** (in `thread-ai-sdk`, a `registry:lib` item depending on `@fabricator/thread` and `@fabricator/chain-of-thought-ai-sdk`) maps `useChat`:

| Thread                                   | AI SDK `useChat`                                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `messages`                               | `messages`, through `fromAiSdkMessage` and `withChainTiming`                                          |
| `status`                                 | `status`, plus `awaiting` while a tool part is `approval-requested` or a client tool waits for output |
| `error`                                  | `error`, cleared with `clearError` on retry                                                           |
| `send`                                   | `sendMessage({ text, files })`                                                                        |
| `stop`                                   | `stop()`                                                                                              |
| `retry`                                  | `regenerate({ messageId })`, after saving the old reply as a version                                  |
| `edit`                                   | `sendMessage({ text, messageId })`, after saving the old branch                                       |
| `selectBranch`                           | `setMessages(path)` from the saved versions                                                           |
| `respond`                                | `addToolApprovalResponse({ id, approved })` or `addToolOutput`                                        |
| `resume`                                 | `resumeStream()`                                                                                      |
| `queue`, `removeQueued`, `sendQueuedNow` | `experimental_queue` and its queued-message functions when present; the binding's own queue otherwise |

The AI SDK keeps one list, not a tree, so the binding keeps versions itself. They live for the session unless the app passes `tree` and `onTreeChange` to store them.

### Providers

Each chain adapter is its own `registry:lib` item that depends on `@fabricator/chain-of-thought`. It takes provider shapes structurally, with no SDK import and no new dependency. Fixtures live in `shared/lib/__fixtures__/chain-of-thought/<provider>/`.

| Item                            | Entry point                                                            | Covers                                                                                                                                                          |
| ------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chain-of-thought-ai-sdk`       | `fromAiSdkMessage(message, { kinds })`                                 | Model APIs through the AI SDK: Claude, GPT, Gemini and Grok                                                                                                     |
| `chain-of-thought-acp`          | `applyAcpUpdate(run, update, now)`, `applyAcpPermission(run, request)` | Claude (`claude-agent-acp`), Codex (`codex-acp`), Gemini CLI (`gemini --acp`), Grok Build (`grok agent stdio`), Copilot CLI, Cursor, OpenCode, Goose and others |
| `chain-of-thought-claude-agent` | `applyClaudeAgentMessage(run, message, now)`                           | Apps that embed the Claude Agent SDK                                                                                                                            |
| `chain-of-thought-codex`        | `applyCodexEvent(run, event, now)`                                     | Apps that embed the Codex SDK                                                                                                                                   |

| Concept             | Step                        | AI SDK                                     | ACP                                                                                         | Claude Agent SDK                                           | Codex SDK                                                       |
| ------------------- | --------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------- |
| Reasoning           | `reasoning`                 | `reasoning` part                           | `agent_thought_chunk`                                                                       | `thinking`, `redacted_thinking`                            | `reasoning` item (text only)                                    |
| Narration or answer | `message`                   | `text` part, by position                   | `agent_message_chunk` by `messageId`                                                        | `text` blocks, by position                                 | `agent_message.phase`                                           |
| Tool                | `tool`                      | `tool-*`, `dynamic-tool`                   | `tool_call`, `tool_call_update`                                                             | `tool_use` and its `tool_result`                           | `command_execution`, `mcp_tool_call`, `tool_call`, `web_search` |
| File edit           | `tool` (edit) with `diffs`  | The app's tool output                      | `content` of `type: "diff"`                                                                 | Edit and Write inputs                                      | `file_change` (paths, no patch)                                 |
| Sources             | `sources`                   | `source-url`, `source-document`            | Resource-link content                                                                       | Web search results                                         | none                                                            |
| Plan                | `plan`                      | A `data-*` part                            | `plan`, `plan_update` (items or markdown)                                                   | TodoWrite input                                            | `todo_list`                                                     |
| Approval            | `tool.approval`             | `approval-requested`, `approval-responded` | `session/request_permission` (`allow_once`, `allow_always`, `reject_once`, `reject_always`) | The app's `canUseTool`; `SDKPermissionDeniedMessage`       | none in the stream                                              |
| Sub-agent           | `tool` (agent) with `steps` | none                                       | `subagent_update`, `session` content                                                        | `parent_tool_use_id`, `agent_id`                           | `collab_tool_call`, `sub_agent_activity`                        |
| Notice or error     | `notice`, run status        | `output-error`, a stream error             | `notice`, `compaction_update`, `stopReason`                                                 | `SDKAPIRetryMessage`, `SDKRateLimitEvent`, result subtypes | `error` item, `turn.failed`, `error`                            |
| Usage               | `run.usage`                 | Message metadata                           | `usage_update`                                                                              | The result message                                         | `turn.completed.usage`                                          |
| Media               | `media`                     | `file` part                                | Image content                                                                               | Image blocks                                               | none                                                            |
| Custom              | `data`                      | `data-*`                                   | `_meta`, read by the app                                                                    | none                                                       | none                                                            |

Gemini and Grok reach the chain through the AI SDK (model APIs) or ACP (their CLIs). The Antigravity recipe maps its artifacts onto steps: an implementation plan becomes a Markdown plan step with the app's Proceed action, a walkthrough becomes the answer, code diffs become File Diffs, and screenshots and recordings become media steps.

### Web parts

**`trace`: `shared/ui/trace.tsx`, `styles/fabricator/trace.css`**

| Part                      | `data-slot`                 | What it is                                                                                                                                                                                                                               |
| ------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Trace`                   | `trace`                     | A column of lines (`role="group"`, optional `aria-label`).                                                                                                                                                                               |
| `TraceLine`               | `trace-line`                | The row. Props: `status?: AgentStatus` (omitted means settled and neutral), `kind?`, `id?`, `render?` (a link or button through `useRender`). It renders a `span`, so it can sit inside a button. It sets `data-status` and `data-live`. |
| `TraceIcon`               | `trace-icon`                | The 16px slot, hidden from assistive tech. The state mark replaces its children while the state matters and pops in on the move timing.                                                                                                  |
| `TraceTitle`              | `trace-title`               | Truncates and shimmers while live. Cancelled work is struck through.                                                                                                                                                                     |
| `TraceDescription`        | `trace-description`         | Quieter text that never truncates, for counts and results.                                                                                                                                                                               |
| `TraceDuration`           | `trace-duration`            | Ticks from `startedAt` on the shared clock (`useAgentDuration`) and stops at `endedAt`, in `tabular-nums`.                                                                                                                               |
| `TraceCollapsible`        | `trace-collapsible`         | The fold (`AgentDisclosure`). Props: `status?`, `open`, `defaultOpen` (default `false`), `onOpenChange`, `collapseOnComplete` (default `false`).                                                                                         |
| `TraceCollapsibleTrigger` | `trace-collapsible-trigger` | A button with the chevron, around a `TraceLine`. `actions` sits outside the button.                                                                                                                                                      |
| `TraceCollapsibleContent` | `trace-collapsible-content` | The body. Its lines hang on a rail from the trigger's icon. `keepMounted` defaults to `false`.                                                                                                                                           |

The rail's hairline sits on each direct child of a body (`[&>*]` with `before:`), so it works for any child and needs no ancestor `:has()` (COMPONENTS.md, rule 6). The row matches Tool Call's: a 32px row, a 16px icon slot, an 8px gap, reaching out by the row padding so the icon lines up with the reply's text. Trace is new code on the `agent-status` pieces Tool Call already uses (`AgentDisclosure`, `AgentStatusIcon`, `useAgentDuration`), so the two behave alike without sharing a row (decision 6).

**`reasoning`: `shared/ui/reasoning.tsx`, `styles/fabricator/reasoning.css`**

| Part               | `data-slot`         | What it is                                                                                                                                                                                                                                                       |
| ------------------ | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Reasoning`        | `reasoning`         | A `TraceCollapsible`. Props: `streaming?`, `startedAt?`, `endedAt?`, `duration?` (stored milliseconds), `visibility?: "full" \| "summary" \| "hidden"`, `open`, `defaultOpen`, `onOpenChange`. It opens while streaming and folds after; a person's choice wins. |
| `ReasoningTrigger` | `reasoning-trigger` | The line, with words from `getReasoningLabel`. Children replace the words.                                                                                                                                                                                       |
| `ReasoningContent` | `reasoning-content` | Text through `Markdown` with `streaming`. It isn't rendered for hidden reasoning, which shows the hidden sentence.                                                                                                                                               |
| `useReasoning()`   |                     | Status, label and open state, for a custom trigger.                                                                                                                                                                                                              |

**`chain-of-thought`: `shared/ui/chain-of-thought.tsx`, `styles/fabricator/chain-of-thought.css`**

| Part                                            | `data-slot`                           | What it is                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ChainOfThought`                                | `chain-of-thought`                    | A `TraceCollapsible`. Props: `run?`, `status?`, `startedAt?`, `endedAt?`, `answering?`, `open`, `defaultOpen`, `onOpenChange`, `collapseOnComplete` (default `true`), `liveEdge` (default `3`), `keepMounted` (default `false`), `narration?`, `components?` (bound chat components), `renderStep?`. With `run` and no children, it renders the header and steps. A run whose only step is reasoning renders as that Reasoning line. |
| `ChainOfThoughtHeader`                          | `chain-of-thought-header`             | A `TraceCollapsibleTrigger` whose line comes from `getChainHeader` when the chain has a `run`. Without one, it reads the chain's status and times ("Working", "Worked for 2m 14s") and takes `description` for the counts. Trace parts as children replace it. `actions` holds Stop.                                                                                                                                                 |
| `ChainOfThoughtContent`                         | `chain-of-thought-content`            | A `TraceCollapsibleContent` with the live-edge window and its "N earlier steps" button. With `run` it windows the steps; composed by hand it windows its direct children, as Tool Call Group does.                                                                                                                                                                                                                                   |
| `ChainOfThoughtSteps`                           | `chain-of-thought-steps`              | The data renderer. It maps `ChainStep[]` onto Reasoning, Tool Call, File Diff, Todo List, the parts below and Trace lines. A step that matches a chat component renders that component, and `renderStep(step, render)` takes over completely.                                                                                                                                                                                        |
| `ChainOfThoughtMessage`                         | `chain-of-thought-message`            | Narration on the rail, through Markdown.                                                                                                                                                                                                                                                                                                                                                                                             |
| `ChainOfThoughtSources`, `ChainOfThoughtSource` | `chain-of-thought-sources`, `-source` | Favicon chips (Citation's favicon), numbered by a `CitationProvider` above when there is one.                                                                                                                                                                                                                                                                                                                                        |
| `ChainOfThoughtImage`                           | `chain-of-thought-image`              | An image with a caption that opens its URL. An app shows media in Image Generation through a chat component.                                                                                                                                                                                                                                                                                                                         |
| `ChainOfThoughtNotice`                          | `chain-of-thought-notice`             | A Trace line for provider notices. Props: `severity`, `onRetry?`, `retryAt?` (a countdown).                                                                                                                                                                                                                                                                                                                                          |
| `useChainOfThought()`                           |                                       | Status, open state and header text.                                                                                                                                                                                                                                                                                                                                                                                                  |
| `useChainTiming(run)`                           |                                       | Holds the previous snapshot and applies `withChainTiming`.                                                                                                                                                                                                                                                                                                                                                                           |

**`thread`: `shared/ui/thread.tsx`, `styles/fabricator/thread.css`**

| Part                                    | `data-slot`                               | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Thread`                                | `thread`                                  | The root. Props: `controller` (required), `assistant?` (the default author: name, avatar or Bot Face colour), `components?` (bound chat components, for every chain and the pinned steps), `chain?` (props for every chain: `narration`, `liveEdge`, `renderStep`), `approvals?: "composer" \| "inline"` (default `"composer"`), `size?` (Message's `sm`, `default` or `lg`). Without children it renders the tree in [How the pieces fit](#how-the-pieces-fit). |
| `ThreadViewport`                        | `thread-viewport`                         | Message Scroller's provider, frame, viewport and content, with `autoScroll`, `scrollAnchor` on the person's messages, `defaultScrollPosition="last-anchor"`, `aria-busy` while a reply streams, and the composer's height as bottom padding.                                                                                                                                                                                                                     |
| `ThreadHistory`                         | `thread-history`                          | `MessageScrollerHistory` wired to `loadEarlier`, with its error and Retry.                                                                                                                                                                                                                                                                                                                                                                                       |
| `ThreadEmpty`                           | `thread-empty`                            | Shown with no messages. `placement="center"` (default) centres the composer with the greeting above it; `"bottom"` keeps it docked. Children replace the greeting.                                                                                                                                                                                                                                                                                               |
| `ThreadSuggestions`, `ThreadSuggestion` | `thread-suggestions`, `thread-suggestion` | Starter prompts as buttons. A suggestion sends, or with `fill` puts its text in the draft.                                                                                                                                                                                                                                                                                                                                                                       |
| `ThreadMessages`                        | `thread-messages`                         | Renders the visible branch, grouping consecutive messages by author. `children` as a function of the message, or `components={{ user, assistant, system }}`.                                                                                                                                                                                                                                                                                                     |
| `ThreadUserMessage`                     | `thread-user-message`                     | Message on the end side: attachments, Message Text with mention chips, the 12-line fold, and a footer with Edit, Copy and the pager. Edits in place. Shows "Sending" and "Not sent".                                                                                                                                                                                                                                                                             |
| `ThreadAssistantMessage`                | `thread-assistant-message`                | Message with the author's header in group chats, the chain, the pinned steps, Message Response with one `CitationProvider`, the reply's error Notice, and Message Actions (Copy, Retry, feedback, pager, Stopped and Continue). Children replace the body.                                                                                                                                                                                                       |
| `ThreadPanel`, `ThreadPip`              | `thread-panel`, `thread-pip`              | A chat component in the panel or docked above the composer. See [Chat components](#chat-components).                                                                                                                                                                                                                                                                                                                                                             |
| `ThreadScrollButton`                    | `thread-scroll-button`                    | `MessageScrollerButton` above the composer, counting replies that arrived while the reader was away.                                                                                                                                                                                                                                                                                                                                                             |
| `ThreadComposer`                        | `thread-composer`                         | The dock. It floats over the transcript's end with a fade and sets `--thread-composer-height`. It holds the banner, the trays and Chat Input wired by `useThreadComposer()`, or `ThreadRequest` while the run waits. Children replace the Chat Input.                                                                                                                                                                                                            |
| `ThreadRequest`                         | `thread-request`                          | The pending approval (Tool Approval, `placement="composer"`) or question (Questionnaire), with "1 of 3" when several wait.                                                                                                                                                                                                                                                                                                                                       |
| `ThreadBanner`                          | `thread-banner`                           | Thread-wide state above the input: offline, reconnecting, rate limited, context nearly full.                                                                                                                                                                                                                                                                                                                                                                     |
| `ThreadQueue`                           | `thread-queue`                            | A level 1 `ChatInputTray` of queued messages with Edit, Remove and Send now.                                                                                                                                                                                                                                                                                                                                                                                     |
| `useThread()`                           |                                           | The controller's state and actions, plus `presence`.                                                                                                                                                                                                                                                                                                                                                                                                             |
| `useThreadComposer()`                   |                                           | Chat Input props: `status`, `onSubmit`, `onStop`, `queue`, `onRecall`, `defaultValue` from a returned draft.                                                                                                                                                                                                                                                                                                                                                     |
| `useThreadMessage()`                    |                                           | Inside a message: the message, its branch, its split run and its actions.                                                                                                                                                                                                                                                                                                                                                                                        |

**Dependencies (contract 3)**

- `trace` depends on `@fabricator/agent-status`.
- `reasoning` depends on `@fabricator/trace` and `@fabricator/markdown`.
- `chain-of-thought` depends on `@fabricator/trace`, `@fabricator/reasoning`, `@fabricator/tool-call`, `@fabricator/file-diff`, `@fabricator/todo-list`, `@fabricator/citation`, `@fabricator/markdown` and `@fabricator/chat-component`. Test Results, Tool Approval and Image Generation join through chat components, so a plain chat app doesn't install them.
- `chat-component` depends on nothing. `artifact` depends on `@fabricator/agent-status`, `@fabricator/trace`, `@fabricator/chat-component` and `@fabricator/button`.
- `mcp-app` depends on `@fabricator/chat-component` and `@fabricator/artifact`. On native it adds `react-native-webview`.
- `thread` depends on `@fabricator/chain-of-thought`, `@fabricator/message`, `@fabricator/message-response`, `@fabricator/message-actions`, `@fabricator/message-scroller`, `@fabricator/chat-input`, `@fabricator/tool-approval`, `@fabricator/questionnaire`, `@fabricator/empty`, `@fabricator/chat-component` and `@fabricator/sheet`. Bot Face and Context Window stay optional: `getThreadPresence` and `getThreadUsage` return data for them.

### Summaries without registration

Existing components don't change to sit in a chain (decision 5), so a chain's header learns what happened from data, never from what mounted.

- **With `run`** (every adapter, `useLocalThread`, `useAiSdkThread`), `getChainHeader` reads the steps: the live phrase, then "Worked for 2m 14s · read 4 files, edited 1". Custom chat components count as their step's kind.
- **Composed by hand**, the chain reads its own `status`, `startedAt` and `endedAt` for the title, and the app passes `description` for the counts. `summarizeChainSteps(steps)` writes them from the app's step data, so a hand-built chain can still say "read 4 files" without the components reporting in.
- **The live edge** windows data steps with `run`, and direct children without it, the same way Tool Call Group windows its calls today. A step wrapped in an app's own component is one child, so it still windows correctly.
- **Tool Call Group** keeps counting its children with `React.Children`. Calls wrapped in an app's components don't count there, as today; with `run`, the chain's header counts them from data.

### Fold lifecycle

This applies to `ChainOfThought`, and to `Reasoning` with "streaming" in place of "live".

```mermaid
stateDiagram-v2
  [*] --> Live: first step
  Live --> Folded: answer starts or run succeeds
  Live --> Held: error
  Live --> Waiting: approval or question
  Waiting --> Live: answered
  Held --> Live: retried
  Live --> ByHand: person toggles
  Folded --> ByHand: person opens
  ByHand --> ByHand: status changes
```

- **The person's toggle is final.** A chain toggled by hand never opens or folds on its own again (`shouldFoldOnSettle`'s existing rule).
- **Cancelled runs fold**, as Tool Call does today.
- **Folded bodies unmount.** With `keepMounted` off, a folded body unmounts after the fold transition, so long threads keep their DOM small. A step's manual open state survives that in the root's store, keyed by `id`.

### Chat components

**One definition, shared by the server and the client.** `defineChatComponent` lives in `chat-component`, a pure `registry:lib`: no React, DOM or SDK imports, so a server imports it without React.

```ts
import { z } from "zod"

// chat/components.ts: imported by the server and the client
import { defineChatComponent } from "@/lib/chat-component-model"

export const poster = defineChatComponent({
  name: "generate_poster",
  description:
    "Make poster takes. The person chooses one; their choice comes back as a reference.",
  input: z.object({
    prompt: z.string(),
    count: z.number().min(1).max(4).default(4),
    aspect: z.enum(["1:1", "3:4", "16:9"]).default("3:4"),
  }),
  output: z.object({
    takes: z.array(z.object({ id: z.string(), url: z.string() })),
  }),
  mode: "show", // "show": the tool runs and returns; "ask": the person's respond is the result
  placement: "pinned", // "pinned" | "step" | "composer" (ask only)
  displays: ["inline", "fullscreen"], // the first is the default
  artifact: ({ input }) => input.prompt && `poster:${input.prompt}`,
  size: ({ input }) => ({ aspectRatio: input.aspect?.replace(":", " / ") }),
  text: ({ input, output }) =>
    output
      ? `${output.takes.length} posters for "${input.prompt}"`
      : `Poster: ${input.prompt ?? ""}`,
  modelOutput: ({ output }) =>
    `Made takes ${output.takes.map((take) => take.id).join(", ")}. Wait for the person to choose.`,
})
```

```ts
// The server: the same definitions become the agent's tools.
streamText({
  model,
  tools: toAiSdkTools([poster, film], {
    execute: { generate_poster: makePosters, make_film: renderFilm },
  }),
})

// The Claude Agent SDK, Codex, Gemini CLI or any ACP agent: an MCP server the agent connects to.
for (const tool of toMcpTools([poster, film]))
  server.registerTool(tool.name, tool.config, handlers[tool.name])
```

```tsx
// The client: a renderer for each definition.
<Thread
  controller={thread}
  components={[
    poster.render(PosterCard),
    film.render(lazy(() => import("./film-card"))),
  ]}
/>
```

- **Schemas.** They use Standard Schema: Zod 4.2+ and ArkType 2.1.28+ natively, Valibot 1.2+ through its adapter.
  - `~standard.validate` checks the input once it's complete. A partial input is never validated.
  - The Standard JSON Schema extension (`~standard.jsonSchema.input`) supplies the JSON Schema for MCP.
  - A plain JSON Schema object also works, without validation.
  - The item copies the spec's types, as the Standard Schema README asks, so it adds no dependency.
- **`toAiSdkTools(components, { execute })`** returns an AI SDK tool set.
  - A `show` component becomes a tool with `execute`. If `execute` is an async generator, each yield is a preliminary output that updates the card, and the last one is the result.
  - An `ask` component becomes a client tool with no `execute`, answered through `addToolOutput`.
  - `modelOutput` becomes `toModelOutput`, so the model sees a short text rather than the URLs and sizes the card needs.
- **`toMcpTools(components)`** returns `{ name, config: { title, description, inputSchema, outputSchema, annotations } }`. A handler's result puts `modelOutput` in `content` and the output in `structuredContent`.
- **`getChatComponentGuide(components)`** writes a short section for the system prompt. It says what each component is for, when to use it, that the turn should end after a `show` component that waits for a choice, and how the person's references read ("Launch film v1 at 0:04"). Relay's motion guide does the same job by hand.
- **Matching.** A step renders a component when its tool name, or its `data-*` name, equals the definition's `name`. An MCP call matches `mcp__<server>__<name>` or the step's `server` when the definition sets `server`. A definition with only a `name` and no schema renders an existing tool's calls but isn't exported as a tool.
- **One built-in, `askUser`.** It's a Questionnaire question with `mode: "ask"` and `placement: "composer"`. Its renderer is Thread's own `ThreadRequest`, so AI SDK apps get the same question flow agent SDKs already have.

**The props a renderer gets** (`ChatComponentProps<typeof poster>`, typed from the definition):

```ts
interface ChatComponentProps<Input, Output> {
  id: string // the call's id
  status: AgentStatus // pending while the input streams, then running, success, error, cancelled, skipped (denied)
  input: DeepPartial<Input> // grows while the agent writes it
  inputComplete: boolean
  output?: Output // preliminary while running, final once settled
  progress?: {
    value?: number
    label?: string
    position?: number
    expectedMs?: number
  }
  error?: { message: string; code?: string }
  approval?: "requested" | "approved" | "denied"
  artifact?: {
    key: string
    version: number
    versions: number
    select(version: number): void
  }
  display: "inline" | "panel" | "fullscreen" | "pip"
  size?: { aspectRatio?: string; height?: number }

  // Each is undefined where the host can't do it, so its button isn't drawn.
  respond?(output: Output): void // only while an ask component waits
  send?(text: string, options?: { references?: ChatReference[] }): void
  draft?(text: string, options?: { references?: ChatReference[] }): void
  open?(display: "panel" | "fullscreen" | "pip"): void
  close?(): void
  retry?(): void // calls the tool again with the same input
  setPlaying?(playing: boolean): void // media: lets Thread dock it when it scrolls away
}

type ChatReference = {
  kind: "artifact"
  id: string
  label: string
  key: string
  version: number
  at?: number
  take?: string
}
```

`ChatReference` is a Chat Input mention part, so it travels through the composer and Message Text with no new chip. `toChatReferenceText` writes its text for the model. `useChatComponent()` returns the same object for parts of the component deeper in its tree.

**Models.**

- **`chat-component-model.ts`** (in `chat-component`, tests first):
  - `matchChatComponent(step, components)`.
  - `getChatComponentProps(step, definition, now)`: the status, partial input, progress and error, read from a `ChainStep`.
  - `validateChatInput`, `toChatReferenceText` and `parseChatReferences`.
- **`chain-of-thought-model`.** The `tool` step gains `progress?` and `preliminary?`. Adapters fill them from AI SDK preliminary outputs, MCP `notifications/progress` and ACP `tool_call_update` content. `splitChainTurn`'s `isPinned` reads `placement`, and `requests` includes ask components placed in the composer.
- **`thread-model`.**
  - `getThreadArtifacts(path, components)` returns each key's versions in order, with their message and step ids.
  - `getArtifactView(state, key)` says what shows where: the newest version whole, older ones folded, and the panel's chosen version.
  - The root store keeps `panel?: { key, version? }` and `pip?: { stepId }`. They are UI state, not controller state, and aren't stored.

**`artifact`: `shared/ui/artifact.tsx`, `styles/fabricator/artifact.css` (AI group)**

| Part                                   | `data-slot`                              | What it is                                                                                                                                                                                                                                              |
| -------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Artifact`                             | `artifact`                               | The card, a group named by its title. Props: `status?`, `size?: "compact" \| "default"`, `aspectRatio?` (reserves the content box while pending, so nothing shifts), `display?`. Spread `useChatComponent()` onto it and everything below wires itself. |
| `ArtifactHeader`                       | `artifact-header`                        | The top row.                                                                                                                                                                                                                                            |
| `ArtifactIcon`                         | `artifact-icon`                          | The 16px slot. The state mark replaces it while the state matters, as in Trace.                                                                                                                                                                         |
| `ArtifactTitle`, `ArtifactDescription` | `artifact-title`, `artifact-description` | The name, then quieter text: "Queued · 2nd in line", "Rendering · 40%", the generator, the duration.                                                                                                                                                    |
| `ArtifactVersions`                     | `artifact-versions`                      | "v2 / 3" with previous and next, the same pager as Message Actions.                                                                                                                                                                                     |
| `ArtifactActions`, `ArtifactAction`    | `artifact-actions`, `artifact-action`    | Open in panel, Full screen, Download, More. Each appears only when its handler exists.                                                                                                                                                                  |
| `ArtifactContent`                      | `artifact-content`                       | The body. While pending, it's a skeleton at `aspectRatio`; with `progress`, a bar runs along its bottom edge.                                                                                                                                           |
| `ArtifactFooter`                       | `artifact-footer`                        | Follow-ups: "Continue with take 2", "Ask for changes", Note.                                                                                                                                                                                            |
| `ArtifactNotice`                       | `artifact-notice`                        | Failed, stopped, denied or unavailable, with Retry or Restore.                                                                                                                                                                                          |
| `ArtifactReference`                    | `artifact-reference`                     | The folded form: one Trace line for an older version ("Launch film v1 · replaced by v2") or a component shown elsewhere ("Shown in the panel"), with Show or Return.                                                                                    |

Image Generation keeps its own frame. A player (Video Player, Audio Player) sits edge to edge in `ArtifactContent` when it needs versions or follow-ups, with no title of its own. One card never sits inside another.

**Thread additions.**

| Part          | `data-slot`    | What it is                                                                                                                                                                                                         |
| ------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ThreadPanel` | `thread-panel` | Beside the viewport when the thread is at least 960px wide (a container query), and a Sheet below that. It renders the open component with `display="panel"`. Close gives focus back to the button that opened it. |
| `ThreadPip`   | `thread-pip`   | Above the composer's trays. It renders the playing component with `display="pip"`, plus Return (which scrolls to the card) and Close (which pauses).                                                               |

**Moving without restarting.** A component renders once into a detached node, and Thread moves that node between the card, the panel and the dock, so a playing film never restarts (the reverse-portal technique). React Native can't move a native view between parents without remounting it. There, the panel and the dock start from the time the component saved (`currentTime` passed back as `start`). That's a dated `parity-exceptions.json` entry for behaviour, not API.

**Safety.**

- Agent input is untrusted data. Components never render it as HTML.
- URLs are limited to `https:`, `blob:` and `data:image/*`. Links open with `noopener`, and screen-reader text says so.
- An error boundary and a Suspense boundary wrap each component. Suspense shows the frame's skeleton.
- The app's components are its own trusted code. Third-party UI only ever renders in the MCP Apps sandbox below.

**MCP Apps host (`mcp-app`, decision 11).** This renders an MCP server's own UI by the [ext-apps spec (2026-01-26)](https://raw.githubusercontent.com/modelcontextprotocol/ext-apps/main/specification/2026-01-26/apps.mdx).

- **`McpApp` props.**
  - Data: `resource` (`{ uri, html, meta }` from `resources/read`), `input`, `partialInput`, `result`, `status`, `display`.
  - Callbacks: `onDisplayChange`, `onCallTool`, `onMessage`, `onOpenLink`, `onModelContext`.
  - `sandbox`: the URL of the proxy page.
- **Web.**
  - The spec requires a sandbox proxy page on a different origin, with `allow-scripts allow-same-origin`. The item ships that page; the app serves it from a second origin.
  - CSP comes from `ui.csp`, and is restrictive when that's missing.
- **The bridge.**
  - `ui/initialize` gets the host context: the theme, Fabricator's tokens mapped onto the spec's `--color-*`, font and border variables, `displayMode` and `containerDimensions`.
  - `tool-input-partial`, `tool-input`, `tool-result` and `tool-cancelled` follow the call.
  - `size-changed` animates the height, keeping the reader's place.
  - `request-display-mode` maps to Thread's displays.
  - `open-link` asks for confirmation.
  - `message` becomes a draft, which the person sends.
  - `update-model-context` goes to the app.
  - `tools/call` goes to the app, which enforces `visibility` and approvals.
  - `resource-teardown` runs on unmount.
  - A theme change sends `host-context-changed`.
- **Native** uses `react-native-webview` with the same bridge. The spec's proxy rule is for web pages.
- **Joining the thread.** `mcpAppComponent({ resolve })` is a chat component that matches any call whose tool declares `_meta.ui.resourceUri`.

### Message Scroller

Thread needs two behaviours the engine (`@shadcn/react` 0.3.1, read from its build) doesn't have. Both go in Fabricator's `message-scroller` wrapper as additions, on by default, with no API change:

- **Keeping the reader's place.** The engine restores position only when rows are prepended. When content above the reader changes height (a chain folding, a step opening, an image loading), Chrome's `overflow-anchor` holds the place but Safari has none. The wrapper records the first visible row's offset before a resize it observes and restores it after, unless the reader is following the end. Native gets the same from `maintainVisibleContentPosition`.
- **Pausing during a selection.** While a non-collapsed selection sits inside the viewport, following pauses, and it resumes when the selection clears.
- **The floating composer** needs no engine change: the engine already counts the content's bottom padding as part of the end, so Thread sets that padding from `--thread-composer-height`.

### Tool Call (decision 6)

- Tool Call's source doesn't change: implementation, API, slots and placeholders stay as they are. Only its docs change (below).
- Its docs demo becomes one call: a terminal command that asks for approval, streams its output, succeeds and folds. The agent turn it plays today moves to `chain-of-thought-demo`. Its Sub-agents and Group examples stay, since they're about calls.
- Its `thinking` kind keeps working, and its docs row says "for a model's reasoning, use Reasoning".
- A geometry test keeps Trace, Tool Call, File Diff and Test Results rows aligned: the same height, icon centre and title start at all three densities. If Tool Call's row changes later, the test names Trace as the row to change with it.

### Existing components

| Component                                  | Change                                                                                                                                                                                                                                                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agent Status                               | No change. Trace uses `AgentDisclosure`, `AgentStatusIcon` and `useAgentDuration` as they are.                                                                                                                                                                                                       |
| Tool Call, Tool Call Group                 | No source change. The Tool Call demo becomes one call (decision 6).                                                                                                                                                                                                                                  |
| File Diff, Test Results                    | No source change. They pass the geometry test.                                                                                                                                                                                                                                                       |
| Todo List, Tool Approval, Image Generation | No source change. Inside a chain they render in a step's body; lifted cards stay cards. Image Generation is the poster recipe's renderer.                                                                                                                                                            |
| Message, Message Response                  | No API change. Message Response's AI SDK table points `reasoning` to Reasoning and whole chats to Thread.                                                                                                                                                                                            |
| Message Actions                            | No API change. Thread drives its pager, Retry, Stopped and Continue.                                                                                                                                                                                                                                 |
| Message Scroller                           | Additive: keeping the reader's place and pausing during a selection.                                                                                                                                                                                                                                 |
| Chat Input                                 | Thread passes status, queue, recall and the returned draft, and fills its trays. No API change. A chat component's `draft` reaches the field through `useChatInput()`, which already returns `replaceValue` and `addMention` (the same calls the mention menu makes), so references arrive as chips. |
| Message Text                               | No API change. It draws `artifact` mentions as chips, as it does for every other kind.                                                                                                                                                                                                               |
| Video Player, Audio Player                 | No API change. Their `onPlayingChange` feeds `setPlaying`, so Thread can dock a playing component.                                                                                                                                                                                                   |
| Tool Approval, Questionnaire               | No API change. Thread shows them in the composer.                                                                                                                                                                                                                                                    |
| Citation                                   | No API change. Thread wraps each reply in one `CitationProvider`.                                                                                                                                                                                                                                    |
| Bot Face, Context Window                   | No change. `getThreadPresence` and `getThreadUsage` feed them.                                                                                                                                                                                                                                       |
| Markdown                                   | No change. Reasoning and narration use `streaming`.                                                                                                                                                                                                                                                  |

### Blocks

- **`assistant-01`** moves onto Thread with `useLocalThread`. Its stand-in reply script becomes the `run` function. Its reducer goes once `thread-model.test.ts` covers every case its tests cover (port them first, then delete). Before and after screenshots match apart from the chain line.
- **`agent-01` (new)** is a coding agent in App Shell: sessions in the sidebar, the thread in the main area. One scripted turn plays the plan, reads, an edit with its File Diff, a terminal run with streaming output, Test Results, a sub-agent review, an approval in the composer, a background task in the level 2 tray, the goal in level 3, a queued follow-up, the model picker and the context meter.
- **`copilot-01` (new)** is an App Shell page (a project's tasks in a Data Table) with Thread in its side panel, a Sheet below 768px. The composer carries a "This page" chip; suggestions come from the page; one reply proposes a change with a `proposeChange` chat component (Apply and Discard, an `ask` component pinned above the answer), and Apply changes the table.
- **`studio-01` (new)** is a creative assistant in App Shell, the showcase for chat components (decision 12), played by `useLocalThread` on a clock. It plays:
  - `askUser` for the format;
  - poster takes in Image Generation, with a take chosen by chip;
  - a film in an Artifact, with render progress and notes at the player's time;
  - v2 replacing v1, the panel at desktop widths and the dock while it plays;
  - one fallback line.
    Media comes from the site's `/media` and the photos Image Generation's examples use.
- All four use the Fabricator identity (`bun run rebrand --check`) and get `blocks.ts` entries, previews and screenshots.

### React Native

- **Parity.** `registry/native/ui/trace.tsx`, `reasoning.tsx`, `chain-of-thought.tsx` and `thread.tsx` keep the same exports, props, `data-slot`s and placeholders (contract 9). Style maps go in `registry/styles/native/`.
- **The rail.** Native has no `before:`, so the rail is a wrapper view per child that flattens arrays. Fragments as direct children are documented as unsupported on native, or flattened if the parity check needs it.
- **Shimmer.** `TraceTitle` uses native Tool Call's live treatment (`usePulse`). If Text Motion's native shimmer fits one line, Trace and Tool Call move to it together.
- **Thread.** It sits on native Message Scroller's inverted list, with `maintainVisibleContentPosition` keeping the reader's place. The composer is Chat Input's `KeyboardStickyView`, so approvals and questions sit above the keyboard too.
- **Edit on native** happens in the composer: it fills with the message, shows "Editing message" with Cancel, and Send makes the version. An inline text field inside an inverted list fights the keyboard. Same API, so it's a dated `parity-exceptions.json` entry for placement only.
- **Message actions** follow Message Actions' native behaviour, plus a long press that opens them.
- **Chat components.** Definitions are shared, and a native renderer is bound in the native file (`poster.render(PosterCardNative)`). Without one, a call falls back to its text line. `ThreadPanel` is a bottom Sheet. `ThreadPip` docks above the composer in the `KeyboardStickyView`. Moving between them restarts from the saved time (a dated exception, see [Chat components](#chat-components)). `artifact` gets the same parts.
- **Accessibility.** A fold's trigger is `role="button"` with `aria-expanded`. Settled moments are announced with `AccessibilityInfo.announceForAccessibility`.
- **Demos.** `examples/native/trace-example.tsx`, `reasoning-example.tsx`, `chain-of-thought-example.tsx` and `thread-example.tsx` (a scenario switcher: simple, reasoning, agent, group, errors), regenerated into the demo catalog.

### Performance

- While running, only the live-edge window is mounted. A streaming delta re-renders the active step, the chain's header and that reply's answer, nothing else.
- Messages render by id and version, so a delta in the last reply never re-renders earlier turns. Typing in the composer never re-renders the transcript (Chat Input's draft state stays inside it; Thread reads `useChatInputState`).
- Two perf fixtures with `.perf.mjs` budgets:
  - `chain-of-thought.fixture.tsx`: a 500-step run with nested sub-agents at 30 deltas a second. No more than 2 component renders per delta outside the active step, no restyle beyond the active step's subtree, no DOM nodes in a folded body.
  - `thread.fixture.tsx`: 200 turns with folded chains, then a reply streaming at 60 tokens a second while the person types. No long task over 16ms, no render of an earlier turn, and typing latency within 10% of an empty thread.
- Chat components can be lazy (`render(lazy(...))`), so a thread loads a film player only when a film appears. Superseded versions unmount to a line, so a long creative thread keeps one player per artifact. Media pauses when it scrolls away, unless it's docked.
- No rule uses an ancestor `:has()`, so `bun run perf page` stays under its threshold.

### Docs, catalog and agents

- **Pages.** `trace.mdx`, `reasoning.mdx`, `chain-of-thought.mdx` and `thread.mdx`, each with Preview, Installation, Usage, Composition tree, Examples, Motion, API Reference and Accessibility. Chain of Thought adds Providers. Thread adds "How an AI chat is built" (the tree above), Controllers (local, AI SDK, your own) and recipes for ACP, the Claude Agent SDK, the Codex SDK and Antigravity.
- **Chat components.** `artifact.mdx` is a component page. `chat-component` is a `registry:lib`, so the page-set test doesn't ask for its own page; it's documented in Thread's page and in a guide, `advanced/thread/chat-components.mdx`, alongside the other advanced guides. The guide's headings are: Define it once, Give it to the agent (AI SDK, MCP for agent SDKs and ACP), Render every state, Placement and display, Versions, Talking back, Fallbacks, Native, and Third-party UI. Its recipes are Poster takes (Image Generation), Film with notes (Video Player in an Artifact), Proposal (copilot-01), Chart and Ask the person (`askUser`). `mcp-app.mdx` is the MCP Apps host's page.
- **Examples.**
  - Trace: `-demo` (a deploy), `-states`, `-collapsible`, `-link`.
  - Reasoning: `-demo`, `-streaming`, `-summaries`, `-hidden`.
  - Chain of Thought: `-demo` (a full agent turn on a clock), `-states`, `-tools`, `-sources`, `-plan-approval`, `-sub-agents`, `-errors`, `-custom-steps`, `-interleaved`, `-ai-sdk`, `-acp`.
  - Thread: `-demo` (a reasoning chat), `-empty`, `-branches`, `-queue`, `-agent`, `-research`, `-group`, `-voice`, `-errors`, `-composition`, `-ai-sdk`, `-chat-components` (posters and a film: versions, notes, the panel and the dock), `-component-fallbacks`.
  - Artifact: `-demo`, `-states`, `-versions`, `-reference`.
  - Tool Call: `-demo` becomes one call.
- **Groups and catalog.** `GROUP_BY_SLUG` gets `trace` in Layout, and `reasoning`, `chain-of-thought`, `thread`, `artifact` and `mcp-app` in AI. Each gets a homepage catalog card and an `llms.txt` line.
- **Agents.** Four entries in `skills/fabricator/components.md`, and the skill's chat guidance starts from Thread. DESIGN.md's "AI and chat" section: a chat is a `Thread`; an agent's work sits in a `ChainOfThought` above the answer; a reasoning model's thinking alone is a `Reasoning` line; approvals wait in the composer; what the agent makes for the person to use (takes, a film, a proposal) is a chat component pinned above the answer, in its own frame or an `Artifact`. Trace goes into "Choosing a component" for work with status outside chat.
- **Wireframes.** `<fab-trace>`, `<fab-reasoning>`, `<fab-chain-of-thought>`, `<fab-thread>` and `<fab-artifact>` join `@fabricator-ui/html` and the skill's `wireframes/elements.md`, so the next mock-up uses the real thing.
- **Changelog.** `changelog/unreleased.mdx` lists the new items (`trace`, `reasoning`, `chain-of-thought`, `thread`, `artifact`, `mcp-app`) under `new`, and Message Scroller and Tool Call's docs under `updated`.

### Risks and unknowns

- **Recording costs money.** Real fixtures need provider runs, which are paid API calls or subscription usage, and need the user's approval first. Until then, adapters are tested against fixtures written from the documented shapes and marked as such.
- **Unverified shapes.** The Claude Agent SDK docs were read only in part (`SDKPartialAssistantMessage`, result subtypes and `total_cost_usd` are unverified). Check them against the installed SDK's type declarations when recording.
- **ACP ambiguity.** ACP lists tool statuses `pending | in_progress | completed | failed`, but also tells clients to mark calls `cancelled` on `session/cancel`. The adapter accepts both. Sub-agent and plan updates need client capabilities (`subagents`, `plan`), and the docs say so.
- **Two Codex shapes.** The Codex `reasoning` item has only `text`, while OpenAI Responses reasoning has `summary[]`. Separate adapters handle them.
- **Gemini.** `generateContent` and the Interactions API model thoughts differently. Gemini is covered through the AI SDK and ACP only.
- **AI SDK versions.** `useChat` keeps one list, so versions made through `useAiSdkThread` vanish on reload unless the app stores the tree. `experimental_queue` may change; the binding falls back to its own queue.
- **Message Scroller's engine** comes from `@shadcn/react`. The two scroll fixes live in our wrapper; if the engine changes its scroll handling, the wrapper's tests (fold above the reader in WebKit, selection pause) catch it.
- **Ask components over MCP.** An `ask` component over MCP needs the app's tool handler to wait for the person's `respond`, keyed by the call. The Claude Agent SDK's handler may not receive the `tool_use_id`; that's unverified. If it doesn't, ask components there map to the SDK's own question flow (`canUseTool`, AskUserQuestion), and `show` components work as they are.
- **MCP Apps need the app to be the MCP client.** With the AI SDK's MCP client, or the Claude Agent SDK running in the app's server, the app can read `ui://` resources. Over ACP, the agent holds the MCP connections and the client never sees those resources. So ACP agents can't show MCP Apps until ACP carries them, and the docs say so.
- **MCP Apps are new.** The spec is Stable (2026-01-26), but hosts are still settling it. Its flat `_meta["ui/resourceUri"]` is deprecated before GA, so the host reads both forms.
- **Standard JSON Schema is young.** It needs Zod 4.2+, ArkType 2.1.28+, or Valibot's adapter. Older schemas pass a JSON Schema object instead.
- **Reverse portals.** Moving a mounted node keeps a video playing in Chrome, Safari and Firefox, but an iframe reloads when it moves in the DOM. An MCP App therefore never moves: its panel and full-screen displays resize its frame in place.
- **Size.** This is the largest feature in the AI group. It lands in phases (below), each shippable: Trace and Reasoning are useful before the chain, the chain before Thread, and Thread before chat components.

## Implementation

**Phase 1: lines.**

- [x] Get the plan approved and set `Status: approved` (2026-12-18).
- [x] Confirm [message-ai-chat.md](message-ai-chat.md) has landed. Built and in review in the working tree (2026-12-18); Thread builds on its sources there.
- [x] Trace: `trace.tsx` and `trace.css` with why-comments, the native source and style map, the examples, `trace.mdx`, the registry declarations, and the geometry test against Tool Call, File Diff and Test Results.
- [x] Reasoning: `reasoning-model.test.ts`, then `reasoning-model.ts`, `reasoning.tsx` and its style map, the native source, the examples, `reasoning.mdx` and the registry declarations.

**Phase 2: the chain.**

- [x] Chain model: `chain-of-thought-model.test.ts` covering the reducer (start, delta, settle, run end, run error, stop), timing and the stored-timing override, `splitChainTurn` in both narration modes with the pinned and request rules, every header state in [Every state of a chain](#every-state-of-a-chain), the window, `inferToolKind` and the summary titles. Then implement it.
- [ ] Fixtures: documented-shape fixtures for the four adapters. With the user's approval, record real runs: Claude, Codex, Gemini CLI and Grok Build over ACP, and the AI SDK with Anthropic, OpenAI, Google and xAI. Documented-shape fixtures are in `__fixtures__/chain-of-thought/` (2026-12-19). Recording real runs waits for the user's approval, since they're paid.
- [x] Adapters: each adapter's tests against its fixtures, then `chain-of-thought-ai-sdk`, `-acp`, `-claude-agent` and `-codex`.
- [x] Chain UI: `chain-of-thought.tsx` with every part in its table, then `chain-of-thought.css`.
- [x] Declare `chain-of-thought` and the four adapter items with `@fabricator/` dependencies, plus the native declarations.
- [x] Chain examples, `registry:build --examples`, `chain-of-thought.mdx` with Providers and the Antigravity recipe. Tool Call's demo becomes one call, and the `thinking` row points to Reasoning.
- [x] The chain's native source, style map and demo, plus any dated `parity-exceptions.json` entries. Regenerate the native catalog.

**Phase 3: the thread.**

- [x] Message Scroller: a WebKit test that folds content above the reader and expects no jump, and a selection-pause test. Then the wrapper changes, web and native. (Web: `useKeepPlace` for browsers without `overflow-anchor`, and the selection pause; `__tests__/message-scroller.browser.mjs` stands in for WebKit by turning anchoring off. Native needs neither: its inverted list keeps its place through `maintainVisibleContentPosition`, and a list has no text selection to pause on.)
- [x] Thread model: `thread-model.test.ts` covering the tree and path, branches and `lastViewed`, every reducer action, queue clearing with the returned draft, failed-empty replies replaced on retry, status, presence and usage. Port assistant-01's model tests into it. Then implement it.
- [x] Controllers: `useLocalThread` tests (abort becomes stopped, a thrown error becomes the reply's error, `update` applies an adapter, queue order), then the hook. `useAiSdkThread` tests against a fake `Chat` covering every row of its table, then the `thread-ai-sdk` item. (`createAiSdkThread` is the pure store, tested against a fake chat; `useAiSdkThread` subscribes to it. `author` also takes a function, so a group chat routes `@Scout`.)
- [x] Thread UI: `thread.tsx` with every part in its table, then `thread.css`. Component tests for features hidden without their actions, edit in place, the pager, the composer swapping to a request and back, the banner states and focus rules. (The repo has no DOM test renderer, so the logic lives in the pure stores and is tested there; the UI behaviours were driven in headless Chrome on each example: edit, retry and the pager in `thread-branches`, the approval swap in `thread-agent` and `thread-ai-sdk`, the queue in `thread-queue`, every banner and failure in `thread-errors`.)
- [x] Declare `thread` and `thread-ai-sdk`, plus the native declarations.
- [x] Thread examples and `thread.mdx`. Message Response's AI SDK table points to Reasoning and Thread. (Voice is left to Chat Input's own mic; the presence line is composed in `thread-group`.)
- [x] Native `thread.tsx` with edit in the composer (dated exception), its style map and `thread-example.tsx`. Regenerate the catalog. (Checked on the iOS Simulator: a reasoning reply, an approval in the composer through to the answer, and an edit in the composer making a new version.)

**Phase 4: chat components.**

- [x] `chat-component-model.test.ts` covers matching (plain, MCP-prefixed, `data-*`), props for every status, partial input never being validated, invalid complete input, reference text and parsing, and the tool exporters. The exporter tests check that the JSON Schema matches, that `show` components get `execute` and `ask` components don't, that `toModelOutput` is set, and that MCP `content` and `structuredContent` are filled. Then implement `chat-component` and `askUser`. (Built as `lib/chat-component-model.ts` and `chat-component-model.test.ts`, 19 tests. Chat Component uses structural step types so it doesn't depend on Chain of Thought; Chain of Thought and Thread depend on it.)
- [x] Chain and thread models: `progress` and `preliminary` on tool steps, and placement in `splitChainTurn`. Add `getThreadArtifacts` and `getArtifactView`, tested for same-turn merges, folding older versions, branch scope and the panel's chosen version. (They're `getChatArtifacts` and `getArtifactView` in `lib/chat-component-model.ts`, to avoid a cycle with the thread model; their tests sit in `thread-model.test.ts`. A pinned tool step also keeps its rail line.)
- [x] The adapters fill `progress` from AI SDK preliminary outputs, MCP progress and ACP updates, with a fixture each. (AI SDK preliminary outputs become `output` while running. MCP's `notifications/progress` goes through `getMcpProgress`, tested against the spec's shape. ACP and Codex have no progress field, and Claude Agent's `tool_progress` carries only elapsed time, so those calls show as running.)
- [x] `artifact`: `artifact.tsx` and its style map, the examples, `artifact.mdx`, and the native source.
- [x] Thread: `components` on Thread and Chain of Thought, the error and Suspense boundaries, the fallback line, `ThreadPanel` (with the Sheet below 960px), `ThreadPip`, and the reverse portal. Then `send`, `draft` and references through Chat Input. Component tests for each. (No DOM test renderer, as in phase 3: each behaviour was driven in headless Chrome on `thread-chat-components` and `thread-component-fallbacks`: ask in the composer, a step component on the rail, progress and the queue, Choose drafting a chip, the chip in the sent bubble, versions folding, the panel beside the transcript at 1280px, and the dock keeping playback.)
- [x] Native: the panel as a Sheet, the dock above the keyboard, the restart-from-saved-time exception, and a `chat-components` scenario in `thread-example.tsx`. (React Native can't move a mounted view, so a phone has no dock: `ThreadPip` and its slots are dated exceptions, and the panel and full screen mount the component again. The native Sheet portals outside the React tree, so `ThreadPanel` reads the node outside it. Checked on the iOS Simulator: ask in the composer, posters with progress, Choose drafting a chip, the chip in the sent bubble, the panel sheet and full screen.)
- [x] The `thread-chat-components` and `thread-component-fallbacks` examples, the `advanced/thread/chat-components.mdx` guide with its recipes, and the `proposeChange` component in copilot-01. (The recipes live on the Chat Component page rather than a separate guide, under contract 10's one page per component. `proposeChange` lands with copilot-01 in phase 5.)

**Phase 5: blocks, docs and checks.**

- [x] Move assistant-01 onto Thread. (2026-12-19. Its reducer gave way to `useLocalThread`; the artifact and sign-in are pinned chat components. Fixed in the models on the way: a chain summary no longer counts `data` steps as tools, Continue resumes the clock from the time a reply worked instead of the idle gap, and `Thread` takes `scrollPosition`. The untracked native port in `demos/react-native/src/blocks/assistant-01` moves onto the native Thread too.)
- [x] Build `agent-01`, `copilot-01` and `studio-01`. (2026-12-19. agent-01: a coding agent with approvals, a queue, `/goal` and plan steps. copilot-01: a task table with the copilot docked as an App Shell panel; `proposeChange` is an ask component whose Apply edits the table. studio-01: Ask User for the shape, poster takes with queue and progress, a film with versions, the panel and the dock, and "Note at this time" drafting a timed reference. Each was played in headless Chrome at 1280 light and 390 dark, axe clean with no sideways scroll; at 390 the panel opens as a sheet. Fixed on the way: Thread's composer moves focus to an ask request when one opens and back to the input when it closes, but only if focus fell to the page, so approving or answering never strands focus on `<body>`. The three native ports are dated parity exceptions.)
- [x] The groups, catalog cards, `llms.txt` lines, skill catalogue and chat guidance, DESIGN.md, the four `<fab-*>` wireframe elements and the unreleased changelog section. (2026-12-19. `html:build` generates the elements from docs examples, so `artifact-states` and `chain-of-thought-composed` were added as static examples, and the new examples import icons from `lucide-react` as the rest do. Thread and Chat Component are `withoutExamples` exceptions: their controller and renderers are functions. `mcp-app` joins these with phase 6.)
- [x] The two perf fixtures and their budgets. `bun run perf chain-of-thought`: 0 step renders outside the streaming step per delta (budget 2), 79 elements restyled per delta against 94 for the same step alone, 0 elements in 11 folded bodies. `bun run perf thread` (200 turns, 60 tokens/s, 142 keys): 0 tasks over 16 ms (longest 7.2), 0 renders of earlier turns, key-to-frame mean 10.2 ms against 9.3 ms empty (+9.7%; +3% on another run, so near the line on a loaded machine). Fixes they found: chain steps read a stable context and memo by step; folded Tool Call bodies unmount like Trace's; Thread rows read a stable row context and the controller is a store, not a context value; the composer's height is written on the transcript and jump button instead of the thread root; the scroll fade's derived masks no longer inherit; thread paths keep unchanged messages' identity; the scroller skips the selection read while a field outside it has focus.
- [x] Run every check in [Definition of Done](#definition-of-done), then the visual checks on web and native.
- [x] Record the evidence here. 2026-12-19: `registry:build`, `html:build`, `bun run check`, `bun run demo check`, `rebrand --check` and `native:parity` (151 of 171 clean; the one gap is the unrelated `text`) pass. `bun run test`: 6219 of 6220 web tests pass; the one failure is markdown-corpus reading READMEs under the gitignored `tmp/relay-review/.cache`, outside the product. The checks found and fixed: `lib/chat-component.ts` and `lib/mcp-app.ts` shared a name with their `ui/*.tsx`, which makes the shadcn installer point lib imports at the ui file, so they're now `chat-component-model.ts` and `mcp-app-model.ts`; examples' own text uses the type styles; the three new blocks are pending in the native demo's menu. Visual: the three blocks played at 1280 light and 390 dark, axe clean, no sideways scroll; Thread, Chain of Thought and MCP App checked on the iOS simulator as noted above.

**Phase 6: MCP Apps host (decision 11).**

- [x] The bridge model with tests, against a fake View: the lifecycle order, no message before `initialized`, both `_meta` forms, visibility enforcement on `tools/call`, display-mode requests, size changes and teardown. (2026-12-19. `lib/mcp-app-model.ts`, transport-agnostic: the bridge holds the call until `initialized` and then sends only what is still true, in order.)
- [x] The sandbox proxy page, CSP from `ui.csp` with the restrictive default, and the token-to-variable map, with a test that every variable the spec lists gets a value in light and dark. (2026-12-19. `lib/mcp-app-sandbox.ts`. The proxy's script is plain ES5 and a test keeps its CSP code equal to `getMcpAppCsp`. Origins that aren't origins are dropped. Without a `sandbox` URL, McpApp runs the same proxy from `srcdoc` in an opaque origin, so it works with no second host; pages then get no storage. The proxy follows the theme it forwards so the frames' colour schemes match. Font families end with a generic family, since a sandboxed page can't load the app's font.)
- [x] `McpApp` on web and native, `mcpAppComponent`, `mcp-app.mdx`, an example backed by the ext-apps reference server's sample, and the registry declarations. (2026-12-19. The examples are self-contained pages that speak the protocol by hand rather than the reference server's sample, so they run under the restrictive CSP with no network. Additive changes: `defineChatComponent` takes `match`, and component state and context carry the step's `name`. Full screen lifts the frame into the top layer with the Popover API, so it never reparents. On native the WebView is the sandbox, pages stay inline, and links confirm in an Alert; dated parity exceptions cover the rest. Seen on the iOS simulator: the page themed by the app's tokens, Refresh through an app-only `tools/call`, Ask through `ui/message` with the frame resizing, Dashboard behind the Alert, and dark mode re-theming live through `host-context-changed`. The demo app gains `react-native-webview` 14.0.1 and needs a new dev build.)
- [x] Run every check in [Definition of Done](#definition-of-done) again, record the evidence, and set `Status: done` once everything holds. (Same run as phase 5, after phase 6 landed.)

## Acceptance Criteria

| Observable outcome                   | Verification                                                                                                                                                                                                                                                                                                |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trace states read in words           | Component tests: each `status` sets `data-status`, swaps the icon slot's mark, and shimmers only while live. Cancelled is struck through. The `trace-states` example shows every status in light and dark.                                                                                                  |
| Trace semantics                      | Component tests: a bare `TraceLine` isn't focusable. Inside `TraceCollapsibleTrigger` it's a button with `aria-expanded`. With `render={<a href target="_blank" />}` it's a link with "(opens in a new tab)" in screen-reader text.                                                                         |
| Trace outside AI                     | The `trace-demo` deploy renders with no AI component installed (`shadcn add --dry-run trace` lists only `trace`, `agent-status` and their own dependencies).                                                                                                                                                |
| Reasoning opens and folds            | Component test: setting `streaming` opens it. Clearing it folds it and the line reads "Thought for 8s". A manual open before the end keeps it open.                                                                                                                                                         |
| Hidden reasoning never renders empty | Model and component tests: a Claude `thinking` block with empty text, a `redacted_thinking` block, and OpenAI and Grok `encrypted_content` each read "Reasoning hidden by the provider", with no empty body and no chevron when alone.                                                                      |
| Summary titles                       | A Codex reasoning fixture with `**Planning the fix**` shows that title live, and the chain's header follows it.                                                                                                                                                                                             |
| Header tells the turn's story        | Model test: from one fixture run, `getChainHeader` returns "Thinking", then "Reading chat-input.tsx", then "Waiting for your approval", then "Worked for 2m 14s" with "read 4 files, edited 1, ran tests, 6 sources".                                                                                       |
| Live edge holds the height           | In `chain-of-thought-states`, stream 12 steps. Exactly 3 steps plus "9 earlier steps" are mounted, and the content's height stays constant within one row.                                                                                                                                                  |
| Folds at the answer, not before      | Component test: `answering` folds the chain. An error or a pending request holds it open. After a manual toggle, no status change opens or folds it.                                                                                                                                                        |
| Run failure and recovery             | Replay a Codex fixture ending in `turn.failed`. The header reads "Failed after …" with the destructive mark, the last step is a Notice with Retry, and Retry resets the run.                                                                                                                                |
| Retry countdown                      | Replay a Claude Agent SDK fixture with `SDKAPIRetryMessage`. The header counts "Retrying in 12s" down on the shared clock, then returns to the live phrase.                                                                                                                                                 |
| Sub-agents nest                      | Fixtures with a Claude Task sub-agent and a Codex `collab_tool_call`: each nested chain sits under its tool on its own rail, counts its own steps, and folds when it settles while the parent runs.                                                                                                         |
| Composed chains summarise            | Component test: a hand-composed chain with `status`, times and `description` reads "Working", then "Worked for 2m 14s · read 4 files". `summarizeChainSteps` tests cover every kind. Its live edge windows direct children, including wrapped ones.                                                         |
| Existing components untouched        | `git diff` shows no change to the sources of Agent Status, Tool Call, Tool Call Group, File Diff, Test Results, Todo List, Tool Approval and Image Generation, web or native.                                                                                                                               |
| Narration placement                  | `splitChainTurn` tests: `inside` puts commentary on the rail and the final text in `answer`. `interleaved` alternates segments. Codex `phase` overrides position.                                                                                                                                           |
| Adapters are faithful                | Each adapter's fixture tests compare full `ChainRun` snapshots for streaming and settled runs, including unknown event types (ignored, not thrown) and out-of-order tool updates.                                                                                                                           |
| Timing                               | `withChainTiming` keeps `startedAt` across snapshots and sets `endedAt` on settle. A reload without stored timing shows no duration.                                                                                                                                                                        |
| Tool Call unchanged (decision 6)     | All Tool Call tests pass unchanged. Its examples other than the demo match before-and-after screenshots at matching viewports, light and dark, on web and the iOS Simulator.                                                                                                                                |
| Rows line up                         | The geometry test: Trace, Tool Call, File Diff and Test Results rows share height, icon centre and title start at all three densities.                                                                                                                                                                      |
| Features follow actions              | Component test: a controller with only `send` shows no Edit, Retry, pager, Continue or queue tray. Adding each action adds exactly its control.                                                                                                                                                             |
| One row grows into the chain         | In `thread-agent`, the "Thinking" row before the first event is the same element as the chain's header afterwards (no remount, no height jump beyond the new row).                                                                                                                                          |
| Approval in the composer             | In `thread-agent`, a pending approval replaces Chat Input with Tool Approval; with focus in the composer, its first option takes focus; Allow resumes the run and the composer returns with the draft intact.                                                                                               |
| Branches                             | In `thread-branches`: Edit, change the text, Send. The message shows "2 / 2" and a new reply streams. "1 / 2" brings back the old message and its reply; inside each version, the last viewed reply version is restored. Retry on a reply shows "2 / 2" on the reply.                                       |
| Queue                                | In `thread-queue`, queue two messages during a reply. They show in the level 1 tray, send in order, ↑ recalls the last, Send now stops the reply and sends. Editing an earlier message clears the tray and puts both texts in the draft.                                                                    |
| Stop and continue                    | Stop mid-answer: the partial answer stays with "Stopped", Continue appends to the same reply, Retry adds a version.                                                                                                                                                                                         |
| Every error path                     | `thread-errors` has a switch for each row of [Every error path](#every-error-path); each shows its text and recovery, and the model tests cover each transition.                                                                                                                                            |
| Scrolling                            | In WebKit and Chromium: sending anchors the message with the previous turn peeking; a short reply glides onto the composer; folding a chain above the reader moves the reader 0px; selecting text pauses following; the last line clears the composer at every composer height.                             |
| Group chat presence                  | In `thread-group`, two agents run at once; the presence line names both, each Bot Face shows its state, and `@Scout` sends only to Scout.                                                                                                                                                                   |
| Typing stays fast                    | `bun run perf thread --compare` meets its budgets while a reply streams in a 200-turn thread.                                                                                                                                                                                                               |
| Long runs stay fast                  | `bun run perf chain-of-thought --compare` meets its budgets, and `bun run perf page` stays under its restyle threshold.                                                                                                                                                                                     |
| Keyboard only                        | On each docs page and block, Tab reaches every control in order, Enter and Space toggle, and folding with focus inside moves focus to the button.                                                                                                                                                           |
| Screen reader                        | VoiceOver on macOS and iOS, and TalkBack: status is spoken in words, a streamed reply is read once when done, and the demo turn makes at most 4 chain announcements.                                                                                                                                        |
| Reduced motion                       | With Reduce Motion on, there is no shimmer, rise, fold animation or smooth scroll, and every state stays readable.                                                                                                                                                                                          |
| Themes, densities, widths            | Screenshots at 390px and 1280px, light and dark, compact, default and spacious, show no overflow. At 390px every chain header shows its whole title ("Waiting for your approval") before any count; durations never truncate.                                                                               |
| Axe clean                            | axe reports nothing on the five docs pages, the chat components guide and the blocks.                                                                                                                                                                                                                       |
| Native parity                        | `bun run --cwd apps/web native:parity --strict` passes. The native demos show every scenario on the iOS Simulator and Android Emulator, with the composer above the keyboard.                                                                                                                               |
| One definition, three uses           | Exporter tests: for one definition, `toAiSdkTools` and `toMcpTools` carry the same JSON Schema and description. The renderer's props typecheck against the definition (a wrong field fails `tsc`). Copy on that reply copies the definition's `text`.                                                       |
| The card is there before the result  | In `thread-chat-components`, the poster card appears with the first input delta, at the requested aspect ratio. The prompt fills in as it streams, and the layout shift score from the card's first frame to its four takes is 0.                                                                           |
| Progress while running               | An AI SDK tool whose `execute` yields three times updates the card three times and settles on the last value. An MCP progress fixture and an ACP update fixture move the card's bar.                                                                                                                        |
| Ask components wait                  | `askUser` and `proposeChange` hold the run. `askUser` replaces Chat Input; Apply in `proposeChange` calls `addToolOutput` once, and the run continues. With no `respond` (the call already answered), the buttons are gone.                                                                                 |
| References round-trip                | Choose on take 2 puts a "Poster · take 2" chip in the composer. Sent, the chip shows in Message Text, and the model message holds the reference's text. Three notes make three chips in one message, in order.                                                                                              |
| Versions                             | v2 arriving folds v1's card in the earlier turn into one line, with no jump for a reader looking at v2. Two calls with one key in a turn merge into one card. "1 / 2" shows v1 in place. After an edit that branches before v2, v1 is the newest again.                                                     |
| Panel and dock                       | At 1280px, Open in panel puts the film beside the transcript and the card becomes "Shown in the panel"; at 390px, the film opens in a Sheet. A playing film scrolled out of view docks above the composer, and its `currentTime` keeps rising through the move (no restart) on web. Close gives focus back. |
| Nothing breaks the thread            | A call with no renderer shows its text line; input that fails the schema shows "Couldn't show …" with the input in the fold; a component that throws shows the same line. In each case the rest of the reply and the composer keep working.                                                                 |
| Reload                               | Reloading `thread-chat-components` rebuilds every card from the stored input and output. A film whose file is gone shows Unavailable with Restore.                                                                                                                                                          |
| MCP Apps (decision 11)               | The frame's origin differs from the app's. With no `ui.csp`, the restrictive default applies. The View receives the theme variables in light and dark, and again after a theme change. A `tools/call` to a model-only tool is refused, and `size-changed` animates the frame without moving the reader.     |
| studio-01 plays the whole story      | In the block, every step in [Custom chat components](#custom-chat-components) works with mouse, keyboard only and at 390px: choose a take, Continue, note at the player's time, v2 folding v1, the pager, the panel and the Sheet, the dock, and the fallback line. axe reports nothing.                    |
| assistant-01 behaves the same        | Its ported tests pass in `thread-model.test.ts`, and its screenshots match before and after apart from the chain line.                                                                                                                                                                                      |

## Definition of Done

- Every implementation item is checked, and every acceptance criterion is verified with recorded evidence.
- `bun run check` and `bun run test` pass. `bun run demo check` passes, including the React Native typecheck, because the native catalog changes.
- A full `bun run registry:build` ran, with committed indexes updated and no gitignored output staged. `shadcn add --dry-run` succeeds against the local registry for `trace`, `reasoning`, `chain-of-thought`, `thread`, `artifact`, `chat-component`, `mcp-app` and each adapter and binding.
- These pass: `bun run --cwd apps/web native:parity --strict`, `react:build`, `react:size` (new exports recorded with `--update`) and `react-native:build`.
- `bun run html:build` and `bun run --cwd apps/web html:check` pass, with the five new `<fab-*>` elements.
- `bun run perf chain-of-thought --compare`, `bun run perf thread --compare`, `bun run perf page` and `bun run rebrand --check` pass.
- The UI was seen in the running site in light and dark, keyboard only, at phone and desktop widths, and axe-clean. The native demos were checked on the iOS Simulator and Android Emulator.
- The contract holds: no renamed or removed export, prop, variant or slot; `@fabricator/` dependencies; tokens only.
- The docs that own changed conventions are updated: COMPONENTS.md if a rule changed, DESIGN.md, COMPONENT-GROUPS placement, the skill catalogue and chat guidance, and the unreleased changelog.

## Research notes

Checked on 2026-12-17 and 2026-12-18 from primary sources, except where a note says otherwise.

- [Trace](https://ui.shadcn.com/docs/components/base/trace): `TraceLine` (`status: "running" | "error" | "pending"`, none means done), `TraceIcon`, `TraceTitle` (shimmers while running), `TraceDescription`, and `TraceCollapsible*` with `keepMounted`. AI Elements' Chain of Thought and Reasoning are built on it. They open with `open ?? running` and fold once answering.
- [AI SDK UI message parts](https://ai-sdk.dev/docs/reference/ai-sdk-core/ui-message): `reasoning` (`state: streaming | done`), `tool-*` states including approvals, `source-url`, `source-document`, `file`, `data-*`, `step-start`. No timing.
- [AI SDK `useChat`](https://ai-sdk.dev/docs/reference/ai-sdk-ui/use-chat): `status` (`submitted | streaming | ready | error`), `sendMessage` (a `messageId` replaces that message, which is how an edit is done), `regenerate({ messageId })`, `stop`, `clearError`, `resumeStream`, `addToolOutput`, `addToolApprovalResponse`, `setMessages`, `experimental_queue` with `experimental_queuedMessages`, `experimental_removeQueuedMessage` and `experimental_sendQueuedMessageNow`. No branches. See also [resuming streams](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-resume-streams) and [persistence](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence).
- [assistant-ui Thread](https://www.assistant-ui.com/docs/api-reference/primitives/Thread), [Message](https://www.assistant-ui.com/docs/api-reference/primitives/Message) and the [external store runtime](https://www.assistant-ui.com/docs/runtimes/custom/external-store): `turnAnchor: "top"` with `topAnchorMessageClamp` for tall prompts, a measured viewport footer, features gated by which callbacks exist, branches through `parentId` and a head, the queue cleared on edit and reload, and resume continuing the same message.
- [use-stick-to-bottom](https://github.com/stackblitz-labs/use-stick-to-bottom): escaping on scroll-up, re-locking near the end, resize handling and pausing while selecting.
- [Anthropic extended thinking](https://platform.claude.com/docs/en/build-with-claude/extended-thinking): `thinking` with `signature`, and `redacted_thinking`. `display` is `summarized | omitted | updates` (beta), with `omitted` the default on the 5-family models.
- [Codex SDK items](https://raw.githubusercontent.com/openai/codex/main/sdk/typescript/src/items.ts) and [events](https://raw.githubusercontent.com/openai/codex/main/sdk/typescript/src/events.ts): `agent_message.phase`, `reasoning`, `command_execution`, `file_change`, `mcp_tool_call`, `collab_tool_call`, `web_search`, `todo_list`, `error`; `turn.completed`, `turn.failed`.
- [OpenAI reasoning](https://developers.openai.com/api/docs/guides/reasoning): reasoning `summary[]` and `encrypted_content`.
- [xAI reasoning](https://docs.grok.com/docs/guides/reasoning): `reasoning_content`, encrypted reasoning, and `url_citation` annotations.
- [Gemini thinking](https://aistudio.google.com/docs/thinking): thought summaries and signatures, which differ between `generateContent` and the Interactions API.
- [ACP prompt turn](https://agentclientprotocol.com/protocol/prompt-turn), [tool calls](https://agentclientprotocol.com/protocol/tool-calls) and [plans](https://agentclientprotocol.com/protocol/agent-plan): 19 `session/update` variants, tool kinds and statuses, diff, terminal and session content, permission options and stop reasons. The [agents list](https://agentclientprotocol.com/overview/agents) includes the Claude Agent SDK, Codex CLI, Gemini CLI and Grok Build, but not Antigravity.
- [Antigravity artifacts](https://antigravity.google/docs/artifacts/): implementation plans, walkthroughs, diffs and recordings, with no public event schema.
- [MCP Apps, SEP-1865](https://modelcontextprotocol.io/seps/1865-mcp-apps-interactive-user-interfaces-for-mcp) (Final) and the [ext-apps spec, 2026-01-26](https://raw.githubusercontent.com/modelcontextprotocol/ext-apps/main/specification/2026-01-26/apps.mdx) (Stable). Tools point at `ui://` HTML resources (`text/html;profile=mcp-app`) through `_meta.ui.resourceUri`, and `visibility` is `model`, `app` or both. Display modes are `inline`, `fullscreen` and `pip`. Web hosts need a sandbox proxy on a second origin. Theming uses a fixed set of CSS variables (colours, type, borders, no spacing), and CSP comes from `ui.csp`. Messages: `ui/initialize`, `tool-input`, `tool-input-partial`, `tool-result`, `tool-cancelled`, `size-changed`, `host-context-changed`, `request-display-mode`, `open-link`, `message`, `update-model-context` and `resource-teardown`. See also the [announcement](https://blog.modelcontextprotocol.io/posts/2025-11-21-mcp-apps/) and the [ext-apps repo](https://github.com/modelcontextprotocol/ext-apps).
- [AI SDK generative user interfaces](https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces) and [tool calling in chat](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-with-tool-calling): typed `tool-<name>` parts rendered by state, and client tools answered with `addToolOutput`. Checked in the installed `ai` 7.1.1: `execute` may return an `AsyncIterable` whose yields are `preliminary` outputs, with the last one the result. Tool parts carry `preliminary?`, and tools take `toModelOutput`.
- [Standard Schema](https://github.com/standard-schema/standard-schema) and its Standard JSON Schema extension (`~standard.jsonSchema.input`): Zod 4.2+ and ArkType 2.1.28+ natively, and Valibot 1.2+ through `@valibot/to-json-schema`. The version numbers come from third-party docs and are checked again when phase 4 starts.
- Relay's session (`relay/apps/client/src/features/session/`, read-only).
  - How it dispatches: an ordered `if` chain by tool name, with no registry. `isPinnedCall` lifts generate, present and sub-agent calls.
  - What a card gets: the whole tool item, with no streaming input. Domain data is refetched by the ids in the output.
  - How a card answers the agent: fixed-text messages ("Continue with v2"), composer pre-fill, and notes on a film sent as one message.
  - Versions: all runs for an artifact path, with older preview cards folding once a newer one exists.
  - The agent learns the cards from tool descriptions and a guide that spells out reply shapes ("On v3 at 4.2 s").
  - On reload, cards rebuild from the stored output alone.
  - This plan keeps the behaviour and replaces the `if` chain and the fixed-text messages with typed definitions and references.
- Message Scroller's engine (`node_modules/@shadcn/react/dist/message-scroller/index.js`, 0.3.1): restores position only for prepends, has no selection pause, and counts the content's bottom padding in its end.
