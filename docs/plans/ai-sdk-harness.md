# AI SDK and agent harnesses in Fabricator UI

Status: built, uncommitted (2026-12-25). Every phase is in; the checks still failing come from other work in the tree (see **Checks**).

Research behind it: [agent-sessions-ai-sdk.md](agent-sessions-ai-sdk.md) compares Relay's agent layer with the AI SDK, and [agent-sessions.md](agent-sessions.md) lists the component gaps. Relay stays out of this plan; it can move to the same pieces later.

## Goal and scope

Fabricator's AI components run on the AI SDK from end to end. `useChat` holds the conversation on every client, the UI message stream carries it, and the AI SDK's harnesses run coding agents on the server: Claude Code, Codex, Antigravity, Cursor, Grok Build, GitHub Copilot and any other agent that speaks ACP. An app gets one agent chat that works in a browser, a desktop window and a phone, against any of those agents, with no agent-specific code in its UI.

Agents run on the user's own machine with the login the user made in each agent's CLI, so they run on the user's subscription. Fabricator's code adds no login: no sign-in screen, no OAuth client, no token storage, no credential brokering. When an agent isn't signed in, the app names the command that signs it in. Three AI SDK adapters, Cursor, Grok Build and GitHub Copilot, read their CLI's login on the machine and hand it to the agent process they start. That is the adapters' own code, not Fabricator's, and the docs say so.

In scope:

- The client binding (`thread-ai-sdk`, `chain-of-thought-ai-sdk`) reads every part the AI SDK and its harnesses send today. A typed message is shared by client and server.
- Server code as copy-in registry items: `agent-stream` maps a harness stream to Fabricator's parts, and `agent-runtime` is a local runtime on web `Request` and `Response`.
- A client hook and an Agent Chat block, for React web and React Native.
- Verification in a localhost Bun server, the Electron demo's main process, the website (replayed recordings) and the React Native demo in the iOS Simulator.
- Docs: a new AI section, updated component pages and the changelog.

Out of scope:

- Relay.
- Authentication of any kind, including OpenAI's Sign in with ChatGPT client registration.
- Running agents for other people: hosted runtimes, API-key billing and cloud sandboxes. The docs show the switch; this plan doesn't verify it.
- Reaching the runtime from another device (LAN, tunnels, pairing), a Tauri sidecar, an OS-level fence around local agents, a `create` template, and the `/ai` guide page.

## Decisions

| Decision                 | Choice                                                                                                                                                                                                                                           | Set by                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Claude on a subscription | The user's own Claude Code, through `claude-agent-acp` and `@ai-sdk/harness-acp`. Fabricator never touches Claude tokens.                                                                                                                        | You                                               |
| Where agents run         | Handlers on web `Request` and `Response`, verified in a localhost Bun server and the Electron demo's main process. Other windows and phones connect by URL. Tauri comes later.                                                                   | You                                               |
| How server code ships    | Copy-in registry items the app owns. Client bindings and the shared message type also ship in `@fab-js/react` and `@fab-js/react-native`.                                                                                                        | You                                               |
| Logins                   | None implemented. Each agent uses the login the user made in its CLI, as in Relay.                                                                                                                                                               | You                                               |
| Codex                    | `codex-acp` through `@ai-sdk/harness-acp`, on Codex's own login. The Codex harness (`@ai-sdk/harness-codex`) reads and brokers tokens and needs a sandbox with request transformations, so it stays a hosted option.                             | Follows from the four above                       |
| Agents                   | Claude Code, Codex and Antigravity verified live. Cursor and Grok Build smoke-tested here. GitHub Copilot is a preset this machine can't test (CLI not installed). Gemini CLI only with an API key: Google's terms bar its login in other tools. | Your earlier messages and the CLIs installed here |
| Local session            | Unfenced, on the host: agents run as they do in a terminal, as Relay runs them. Their own permission modes and Fabricator's approvals guard them. `ai-sdk-sandbox-local` 0.1.2, with the `getPortEndpoint` harness 2 calls added by the runtime. | Relay's model                                     |
| Steering                 | ACP has none yet, so a message sent during a reply queues (`experimental_queue`). Steer shows only when the runtime reports it.                                                                                                                  | ACP's limits                                      |
| Remote access            | The runtime listens on loopback only.                                                                                                                                                                                                            | Scope                                             |

## Expected behavior

### Developer

1. `npx fabcli@latest add agent-chat` installs the component, the hook, the bindings and the shared message type for the project's platform.
2. `npx fabcli@latest add agent-runtime` writes the runtime into the app's `lib` folder and adds its dependencies at exact versions.
3. They start it: `bun lib/agent-runtime-serve.ts` serves `http://127.0.0.1:4111`, or they mount `runtime.handle` in a Next.js route (`basePath`) or call `startAgentRuntime` in an Electron main process.
4. They render Agent Chat with the runtime's URL, or compose `useAgentChat` with Thread and Chat Input themselves.

### Person using the app

| Situation              | What they see                                                                                                                                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choosing an agent      | The Model Picker lists the installed agents. Picking one starts it and fills in its models and modes; until then it shows Default. An agent that isn't installed shows Not installed and a link to install it. |
| Agent not signed in    | The first send ends in a notice that names the command, such as "Claude Code isn't signed in. Run `claude`, then `/login`." Retry sends again. Nothing asks for a password or token.                           |
| A reply                | Reasoning, tool calls (reads, edits with diffs, commands, searches), the plan and the answer stream into the Thread. The context meter updates when the agent reports usage.                                   |
| Approval               | A command or edit that needs permission shows Tool Approval: Allow, Allow always when the agent offers it, or Deny with an optional reason. The agent continues either way.                                    |
| Question               | A question from the agent shows the Questionnaire. The answer goes back and the reply continues.                                                                                                               |
| Sending during a reply | The message waits in the queue above the composer, where it can be edited, removed or sent now. Send now stops the reply and sends it.                                                                         |
| Stop                   | The agent's turn stops: the runtime cancels it, not just the connection. The run shows Cancelled.                                                                                                              |
| Model or mode          | The Model Picker sets the model and effort, and Chat Input's options set the agent's mode (ask, accept edits, plan). The next turn uses them.                                                                  |
| Reload                 | The chat comes back, and a reply still running keeps streaming.                                                                                                                                                |
| Runtime down           | A connection notice with Retry.                                                                                                                                                                                |
| Agent fails            | The run shows the error with Retry. A rate limit shows when to retry, if the agent says.                                                                                                                       |
| Phone                  | The React Native app shows the same chat from the same runtime.                                                                                                                                                |

## Technical approach

### What exists

- `thread-ai-sdk`: `useAiSdkThread(chat)` turns `useChat`'s result into a `ThreadController` with versions for retry and edit, its own queue, the draft, feedback, approvals (`addToolApprovalResponse`) and client tool answers (`addToolOutput`) (`apps/web/registry/fabricator/shared/lib/thread-ai-sdk.ts`).
- `chain-of-thought-ai-sdk`: `fromAiSdkMessage` reads text, reasoning, tool, source, file and `data-*` parts structurally and skips any other part (`shared/lib/chain-of-thought-ai-sdk.ts`).
- Both are in the native registry and in both packages. The site pins `ai` 7.1.1 and `@ai-sdk/react` 4.0.196; `@ai-sdk/harness` 2.0.14 depends on `ai` 7.1.20, and `@ai-sdk/react` is at 4.0.216.
- `chain-of-thought-acp`, `chain-of-thought-claude-agent` and `chain-of-thought-codex` read vendor events on the client, for apps that run those SDKs themselves. They stay as they are.

What the AI SDK sends today that the binding drops or handles differently:

| From the AI SDK                                   | Today                      | Change                                                  |
| ------------------------------------------------- | -------------------------- | ------------------------------------------------------- |
| `steering-message` part                           | Skipped                    | A steering step: the person's message inside the run    |
| `custom` part (`{provider}.{type}`)               | Skipped                    | Skipped unless a kind is mapped, such as compaction     |
| `reasoning-file` part                             | Skipped                    | Media under the reasoning                               |
| `approval.reason`, `isAutomatic`, `output-denied` | Partly read                | Deny reason and an automatic-approval label on the step |
| Message metadata                                  | Ignored                    | Usage, model and finish reason on the run               |
| `experimental_queue` in `useChat`                 | The binding's own queue    | The SDK's queue when it's on                            |
| `stop()`                                          | Closes the connection only | Also cancels the turn on the runtime                    |

### Layers

```mermaid
flowchart TB
  subgraph client["Client: website, Electron window, React Native"]
    components["Thread, Chat Input, Model Picker, Context Window"]
    binding["useAgentChat, useAiSdkThread, fromAiSdkMessage"]
    chat["useChat and its transport"]
    components --> binding --> chat
  end
  subgraph runtime["agent-runtime: Bun server or Electron main"]
    handlers["Handlers: chat, stop, steer, agents"]
    harness["HarnessAgent with ACP adapters"]
    mapping["agent-stream"]
    session["Local session"]
    handlers --> harness
    harness --> mapping
    harness --> session
  end
  subgraph machine["User's machine"]
    clis["Agent CLIs"]
    logins[("Each CLI's own login")]
    clis --> logins
  end
  chat -->|request| handlers
  mapping -->|UI message stream| chat
  session --> clis
```

The client knows the UI message stream and Fabricator's data parts, nothing about agents. The runtime owns everything agent-specific, and it is copy-in code the app can change. The harness packages are experimental, so that boundary is what lets an AI SDK release break the runtime without touching the components.

### A turn with an approval

```mermaid
sequenceDiagram
  participant T as Thread
  participant C as useAgentChat
  participant R as agent-runtime
  participant H as HarnessAgent
  participant A as Agent CLI
  T->>C: send
  C->>R: POST /chat
  R->>H: stream
  H->>A: session/prompt
  A-->>H: thoughts, tool calls, text
  H-->>R: stream parts
  R-->>C: UI message stream
  C-->>T: steps
  A-->>H: permission request
  H-->>R: approval request
  R-->>C: tool part, approval-requested
  T->>C: addToolApprovalResponse
  C->>R: POST /chat with the response
  R->>H: sendToolApprovalResponses
  H->>A: permission outcome
  opt Stop
    T->>C: stop
    C->>R: POST /chat/:id/stop
    R->>H: cancel
    H->>A: session/cancel
  end
```

### The shared message (`agent-ui-message`)

`AgentUIMessage` is `UIMessage<AgentMetadata, AgentDataParts>`. The types import nothing, so the packages take no new dependency; the schemas passed to `useChat` (`messageMetadataSchema`, `dataPartSchemas`) live in `agent-client`, which already depends on `ai`. A data part the client doesn't know stays a data step, as today.

| Part or field                    | Carries                                                                                   | Shows as                                                  |
| -------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Metadata                         | Agent, model, mode, usage, context window and the part used, finish reason, start and end | Run usage, Context Window, stop reason                    |
| `data-agent-plan`, updated by id | Entries with status and priority                                                          | Plan step                                                 |
| `data-agent-notice`              | Severity, message, code, retry time, the command to run                                   | Notice step: not signed in, rate limit, compaction, retry |
| `data-agent-session`, transient  | State, mode, model, the modes and models offered, capabilities (steer, allow always)      | The hook's session, for Chat Input and the Model Picker   |
| Tool part extras                 | ACP kind, title, locations, diffs, terminal output                                        | Tool step kind, phrase, file chips and diffs              |

The last row depends on what `@ai-sdk/harness-acp` puts on tool parts; the spike records it.

### Server items, copy-in

- **`agent-stream`**: `toAgentUIMessageStream(result, options)` wraps the harness result's `toUIMessageStream` in `createUIMessageStream`. It writes the metadata and turns the harness's `raw` parts (ACP plan, mode, usage and command updates) into `data-agent-*` parts. An agent error that means "not signed in" becomes a notice with that agent's command.
- **`agent-runtime`**: `createAgentRuntime({ agents, workspace, dataDirectory })` returns `{ handle(request) }`:
  - `POST /chat` streams a turn: a new message, or an approval or answer that continues one.
  - `GET /chat/:id/stream` resumes a reply still running; `GET /chat/:id` returns the saved messages.
  - `POST /chat/:id/stop` cancels the turn. `POST /chat/:id/steer` exists only for an agent that supports it.
  - `GET /agents` lists the installed agents with their models, modes and capabilities.
  - Presets for Claude Code, Codex, Antigravity, Cursor, Grok Build and GitHub Copilot: an AI SDK adapter or a `createACP` profile each, with no credential settings, so each CLI uses its own login. Antigravity gets a `createACP` profile for `agy acp`. Detection checks only that the CLI is on the `PATH`.
  - The local session, and chats saved as JSON in the data directory through `onEnd` with `originalMessages`.
  - `serve.ts` runs `Bun.serve` on `127.0.0.1`, with CORS for the app's origins. Electron calls `startAgentRuntime({ port })` from main.
  - It passes no credential environment variables to agents and reads no credential files. A test guards both.
- The ACP harness installs npm-sourced agents with pnpm when a session starts, so the runtime's machine needs pnpm on the `PATH` (Corepack provides it). Contract 7 covers this repository's installs, not that bootstrap; PLATFORMS.md notes it.

### Client items

- **`agent-client`**: `useAgentChat({ url, chatId })` composes `useChat` (transport, schemas, `experimental_queue`, `resume`), `useAiSdkThread` and the session part into `{ thread, session }`, and its stop cancels the turn on the runtime too. React Native uses `expo/fetch` and the polyfills the AI SDK's Expo guide lists. It also holds `createReplayTransport(chunks)`, a `ChatTransport` that plays a recorded stream, for previews and tests.
- **`thread-ai-sdk`**: the SDK's queue when it's on, an optional `steer`, the deny reason, and `always` when the agent offers it.
- **`chain-of-thought-ai-sdk`**: the new parts and data parts above, with metadata into `ChainRun.usage` and `stopReason`.
- **Components**, additive only (contract 1), web and native in the same change (contract 9):
  - Chain of Thought: a `steering` step type.
  - Tool Approval: the deny reason and an automatic-approval label.
  - Model Picker: a provider can be unavailable, with a reason and an action.
  - Thread and Chat Input: `steer` on the controller, and a Steer action beside the queue when it's there.
- **`agent-chat` block**: Thread, Chat Input with the Model Picker and mode options, Context Window and inline approvals, on web and native.

### Where previews and demos get a stream

- The website can't run agents. Its examples replay streams recorded in the spike through `createReplayTransport`, so the docs show real Claude Code and Codex turns through the real `useChat`. Each example inlines its trimmed recording, so a reader who copies it gets a working file.
- **Electron demo:** main bundles the runtime (`bun build --target node`), starts it on loopback and hands its URL to the page through the preload. A `/desktop` page opens Agent Chat against it, and against a replay in a browser.
- **React Native demo:** an Agent Chat screen pointed at `http://127.0.0.1:4111`, which the iOS Simulator reaches on its host.

### Vendor terms the docs state

| Agent          | Using its login from a local app                                                                                                                                            | Source                                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code    | The user signs in to unmodified Claude Code. Apps may not offer Claude.ai login or handle its tokens without Anthropic's approval; a product confirms with Anthropic first. | [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), [Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) |
| Codex          | Local and open-source apps may keep using Codex's own login; OpenAI recommends Sign in with ChatGPT. Never for hosted commercial services.                                  | [App server](https://learn.chatgpt.com/docs/app-server)                                                                                       |
| Antigravity    | Its terms allow wrapping it in another interface through ACP.                                                                                                               | [Terms](https://antigravity.google/terms/)                                                                                                    |
| Gemini CLI     | Its login may not be used through other software, so API key only.                                                                                                          | [Terms](https://geminicli.com/docs/resources/tos-privacy/)                                                                                    |
| GitHub Copilot | ACP mode is documented for other clients, in public preview. Billing isn't stated.                                                                                          | [ACP server](https://docs.github.com/en/copilot/reference/copilot-cli-reference/acp-server)                                                   |
| Cursor         | Not verified.                                                                                                                                                               |                                                                                                                                               |
| Grok Build     | Not verified.                                                                                                                                                               |                                                                                                                                               |

### Risks

- **Experimental harnesses.** The server items pin exact versions, the fixture tests fail on a changed stream, and the app owns its copy.
- **`ai-sdk-sandbox-local`** is a 0.x community package typed against harness 1: its session reads as `any`, and it lacks the `getPortEndpoint` harness 2 calls, which the runtime adds. A harness release that needs more from the session breaks the runtime first; the live pass catches it.
- **Agents act with the user's permissions**, as in a terminal. Presets start in the agent's asking mode.
- **Private `HOME`.** ACP agents installed by an install command get a private `HOME`, which would hide the user's login; the presets' wrapper restores the real one.
- **No steering** for Claude Code and Codex until ACP has it. The V2 harnesses steer, but only with token brokering.

### Upstream

Proposals to the AI SDK once the spike confirms them: a local sandbox session package, an ACP source for an installed binary with the user's `HOME`, ACP permission option kinds (allow always) in approvals, ACP plan, mode and usage updates as typed parts, and steering once ACP supports it.

## Implementation

### Phase 1: spike

Phase 2 depends on these results.

- [x] Set up a scratch project outside the repository (the session scratchpad, so no Markdown lands in `tmp/`) with exact versions of `ai` 7.1.20, `@ai-sdk/harness` 2.0.14, `@ai-sdk/harness-acp` 1.0.166, `-cursor`, `-grok-build`, `ai-sdk-sandbox-local` 0.1.2, `@agentclientprotocol/claude-agent-acp` 0.119.2 and `@agentclientprotocol/codex-acp` 2.18.0 (`@zed-industries/codex-acp` is deprecated in its favour).
- [x] Run one turn per installed agent through `HarnessAgent` on a local session, with no credential settings, and record logins, harness state and cleanup.
- [x] Record UI message streams in a neutral sample workspace: plain answers, reasoning, a read, an edit allowed and denied with a reason, a shell command, a stop during a reply followed by another turn, and an agent with no login. A question and a plan were not captured: Claude Code now loads its todo tools on demand and neither agent asked a question.
- [x] Note where raw ACP updates, tool input, file changes, approvals, cancel and usage land.
- [x] Check approvals across requests and stopping a turn.
- [x] Decide the local session and each agent's status, and write **Spike results** below.

### Phase 2: build

- [x] **Versions.** Bump `ai` and `@ai-sdk/react` in `apps/web` and the React Native demo to the harness's `ai` version, add the harness packages the server items import as exact-version dev dependencies of `apps/web`, fix type errors, and run the AI SDK tests.
  - Done: `ai` 7.1.18 and `@ai-sdk/react` 4.0.214 in both, plus `@ai-sdk/harness` 2.0.12, `@ai-sdk/harness-acp` 1.0.164 and `ai-sdk-sandbox-local` 0.1.2 as dev dependencies. These trail the spike's versions because `bunfig.toml` installs nothing younger than 48 hours (`minimumReleaseAge`).
- [x] **Fixture tests first.** Replay each recording through `readUIMessageStream` and `fromAiSdkMessage`, asserting steps, statuses, approvals and usage (`chain-of-thought-ai-sdk.test.ts`, new `agent-stream.test.ts`). They fail until the bindings change.
  - Done: nine recordings in `__fixtures__/agent/`.
- [x] **`agent-ui-message`** (registry lib, web and native): the types, exported from both packages.
- [x] **`chain-of-thought-ai-sdk`**: steering, custom, reasoning-file, approval reason, automatic approval, `output-denied`, metadata and `data-agent-*`.
  - Done: everything except steering, `custom` and `reasoning-file`, which no ACP agent emits (see Changes to Phase 2).
  - A turn the runtime stopped shows as Stopped, with the cut-off tool cancelled.
- [x] **`thread-ai-sdk`**: the SDK queue, `steer`, the deny reason and `always`, tested against the fake chat.
  - Done: the deny reason. Thread's own queue already holds messages during a reply, so `experimental_queue` stays unused. Steer and `always` are left out.
- [x] **Components**: the steering step (Chain of Thought), deny reason and automatic label (Tool Approval), unavailable providers (Model Picker) and Steer (Thread, Chat Input), on web and native, with an example each.
  - Done: Tool Approval's deny reason (`askReason`, `reason`, `onDeny(reason?)`) and its automatic label, on web and native, shown in `tool-approval-deny-reason` and the native example.
  - On web the reason field loads Input lazily, so Thread doesn't carry Input's number field unless an approval asks for a reason.
  - Model Picker needed no change: Agent Chat shows an agent that isn't installed as a disabled item marked Not installed.
  - The steering step and Steer are left out.
- [x] **`agent-stream`** (web registry only), tested on the fixtures: metadata, raw parts into data parts, and each agent's not-signed-in notice.
  - Done: 8 tests, including Cursor's `Authentication required` arriving as an ACP error object and a stopped turn's `finishReason: "abort"`.
- [x] **`agent-runtime`** (web registry only): handlers, presets, detection, the local session, storage and `serve.ts`. Tests with a fake harness cover each route, stop cancelling the turn, resume, the loopback-only listener, CORS, and that adapters get no credential settings or environment.
  - Also added: `basePath`, `hosts`, and port `0` for Electron.
  - Nine route tests cover:
    - the agent list;
    - origins and CORS;
    - hosts and the base path;
    - request checks and a missing CLI;
    - resume and load before a turn;
    - the free-port listener.
  - A preset test checks that no credential setting or variable reaches an agent.
  - HarnessV2's `drive` contract is too deep to fake, so stop, resume mid-turn and approvals were checked live (see **Live pass**).
- [x] **Registry entries**: exact-version `dependencies`, `@fabricator/` registry dependencies (contract 3), and the server items recorded as web-only the way REGISTRY.md says, with a dated parity exception if the native check asks for one.
  - Done: the server items stay copy-in through `SITE_ONLY_ITEMS`. `native:parity --strict` asked for no exception.
- [x] **`agent-client`** (web and native): `useAgentChat` and `createReplayTransport`, exported from both packages.
- [x] **`agent-chat` block**, web and native, with examples for idle, streaming, approval, question, queue, error, not signed in and an unavailable agent.
  - Built as a component, `agent-chat`: it is Thread wired to `useAgentChat`, and a page composes it like Thread rather than copying a screen.
  - Examples:
    - a Claude Code turn with Allow and Deny (`agent-chat-demo`);
    - a Codex session with slash commands and the context meter (`agent-chat-session`);
    - not signed in (`agent-chat-sign-in`);
    - the runtime down then found, with an agent that isn't installed (`agent-chat-runtime`).
  - Native shows the same, plus the computer's own runtime.
  - Streaming, the queue and errors appear within those examples. A question example waits on a question fixture.
- [x] **Electron demo**: bundle the runtime for main, start it on loopback, pass the URL through the preload, add the `/desktop` Agent Chat page, and run `bun run demo check`.
  - Done: `demos/electron/scripts/build-runtime.ts` compiles the runtime with its packages external, `main.mjs` starts it on a free port and stops it on `will-quit`, and the preload's `getAgentRuntime()` feeds the `/desktop` Agents tab.
  - Checked in the window: `GET /agents` listed all five agents, the composer and suggestions sit outside every drag region, and quitting stopped every agent process within seconds, with or without a session open.
- [x] **React Native demo**: the Agent Chat screen against the host's runtime, then `bun run --cwd apps/web registry:native`.
  - Done: the native Agent Chat example's "This computer's agents" talks to `http://127.0.0.1:4111`; the other three replay recordings.
- [x] **Docs**: a new `content/docs/ai/` section with `index.mdx` (the AI SDK binding, the message, data parts, stop and queue) and `agents.mdx` (the runtime, presets, logins and vendor terms, hosting it in Bun, Next.js and Electron, phones, and the hosted switch to API keys), a `GUIDE_SECTIONS` entry with `/docs/ai` as its parent, and links in `public/llms.txt`.
- [x] **Component pages**: Thread, Chain of Thought, Tool Approval, Model Picker, Chat Input and Context Window, plus `bun run --cwd apps/web native:differences` if a difference changes.
  - Done: Agent Chat's new page, plus Thread, Chain of Thought and Tool Approval. Model Picker, Chat Input and Context Window didn't change.
  - `native:differences` adds Agent Chat's row.
- [x] **Owner docs**: REGISTRY.md (server items), PLATFORMS.md (the desktop runtime, the simulator's loopback, pnpm), WEBSITE.md (the AI section), `skills/fabricator/components.md` (Agent Chat), and §6 of [agent-sessions-ai-sdk.md](agent-sessions-ai-sdk.md) pointing here.
  - Also updated: `skills/fabricator/rules/chat.md`, `SKILL.md`, and the HTML kit's `exceptions.json`. Agent Chat is listed there without examples, like Thread, since it runs from a controller.
- [x] **Changelog**: sections in `unreleased.mdx`, with the new items under `new` and the changed components under `updated`.
- [ ] **Checks**: a full `bun run registry:build`, `bun run check`, `bun run test`, `bun run demo check`, `bun run --cwd apps/web native:parity --strict`, the React Native typecheck, `bun scripts/rebrand.ts --check`, and `react:size` with only these entries merged into the baseline.
  - Last run on 2026-12-25, with other sessions' unfinished work in the same tree. Passed: the full registry build, `react:build`, `react-native:build`, the HTML kit's build, check and smoke test, `native:differences`, lint, every typecheck (the React Native one too), the rebrand check, and the tests of every package but the website.
  - Left open by other work in the tree: formatting of four files another session was editing, two website tests about new `requestAnimationFrame` calls and the fluid-hover overlay's `instant` field, `react:size` on `use-accordion-shape`, parity's `select` gap from commit 8feefc053, and the demo test that expects BotFace without a release badge, failing since commit fe2c9a130. This plan's own entries are within their size budgets.
- [x] **Live pass** on this machine: each supported agent through the Bun server, the Electron demo and the iOS Simulator.
  - Bun server, each agent reading `package.json` in the sample folder: Claude Code 11 s, Codex 124 s on its first start (it installs Codex) and 11 s after, Antigravity 13 s, Grok Build 7 s with reasoning, and Cursor, not signed in here, ending with its sign-in notice. With Claude Code: Allow, Deny with a reason that reached the agent, Stop with the cut-off call cancelled, and a reply resumed after the connection dropped.
  - Electron demo: a Claude Code turn from the Agents tab (12 s, two commands) and a Codex turn through the app's runtime (11 s); quitting stopped every agent.
  - iOS Simulator (iPhone 18 Pro Max): the demo's "This computer's agents" listed the runtime's agents, streamed a Claude Code edit, showed the approval, and applied the edit after Allow once, ending with the answer and the context meter.
  - Claude Code's own Remote Control banner, on in this machine's settings, shows as the first quote of each Claude Code reply: the user's setup applies, as in a terminal.
- [x] **UI checks** in the running site: light and dark, keyboard only, phone and desktop widths, axe clean on the touched pages.
  - Agent Chat and Tool Approval pages at 1280 and 390 wide, light and dark: no overflow or console errors, and axe reports only the site-wide `region` rule, which every docs page has.
  - Keyboard: a suggestion sends, the approval takes focus, Tab reaches Deny, Enter opens the reason field with focus in it, and Enter sends the reason.
  - Tool Approval headers at 1280, 390 and 320 wide: no title breaks inside a word or overflows; at desktop width the badge stays beside the title.

## Spike results

Run on 2026-12-25 on this machine, with each CLI signed in the way its user signed it in.

| Agent       | How it runs                                                                   | Result                                                                                          |
| ----------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Claude Code | `@agentclientprotocol/claude-agent-acp` 0.119.2, npm-locked source            | Works on the user's own login. About 11 s to the first token on a cold session.                 |
| Codex       | `@agentclientprotocol/codex-acp` 2.18.0 (bundles `@openai/codex`), npm-locked | Works on the user's own ChatGPT login. The first session spends minutes installing Codex.       |
| Antigravity | The installed `agy acp`                                                       | Works on its own login.                                                                         |
| Grok Build  | The installed `grok agent stdio`                                              | Works on its own login, with reasoning streamed.                                                |
| Cursor      | The installed `cursor-agent acp`                                              | Not signed in here: the stream ends with `Authentication required`, which a notice can explain. |

- **Harness state** lives in `~/.ai-sdk-harness/`: `.harness-bootstrap/<harnessId>` holds each npm-locked agent (about 1.2 GB each for Claude Code and Codex) and `.agent-runs/` holds session logs. With `sandboxConfig: { workDir: '.' }` nothing is written to the workspace; without it, sessions work in `<workspace>/<harnessId>-<sessionId>`.
- **Local session.** `ai-sdk-sandbox-local` 0.1.2 lacks the `getPortEndpoint` that harness 2 requires. It resolves to the same loopback URL as its `getPortUrl`, so the runtime adds it to the session rather than shipping a session of its own.
- **Installed CLIs keep their login.** An install-command source gets a private `HOME`. The preset's install command writes a wrapper into that `HOME`'s `.local/bin` that restores the real `HOME` and runs the CLI already on the `PATH`. Fabricator never reads or copies a credential.
- **Tool parts.** Tools the harness doesn't know arrive as `tool-input-error` with `AI_NoSuchToolError`, and before their input is complete. Declaring the agent's tools as builtins with their required fields fixes both (an `Edit` then carries `old_string` and `new_string`). Claude Code loads tools on demand (`ToolSearch`), so `agent-stream` also turns that error on a provider-executed tool into ordinary dynamic tool input.
- **File changes** also arrive as a dynamic `fileChange` tool (`{ event, path }`), linked to its tool by `providerMetadata.acp.toolCallId`; the binding folds it into that tool's step. Codex's shell output arrives as a terminal reference with no text.
- **Approvals.** A V1 harness emits `tool-approval-request` and ends the request with `finishReason: 'tool-calls'`. The answer is the AI SDK's ordinary flow: the client's messages, through `convertToModelMessages`, end in a `tool-approval-response` that continues the same turn on the next `stream({ messages })`, reason included. `sendToolApprovalResponses` is V2 only. ACP's permission options (allow always) are not exposed, so `always` is dropped.
- **Stop.** Aborting the request's `abortSignal` ends the stream with an `abort` chunk, and the session takes the next turn.
- **Raw updates.** `fullStream` carries every ACP session update as a `raw` part: `available_commands_update`, `usage_update` (`used`, `size`), `session_info_update`, `current_mode_update`, `config_option_update` and `plan`. `toUIMessageStream` drops them; `agent-stream` turns them into data parts.
- **Cleanup.** `session.destroy()` and the sandbox's `destroy()` stop every bridge and agent process. A host killed without them leaves both running, so the runtime destroys its sessions on exit.
- **The user's own setup applies.** Claude Code reads the user's settings, MCP servers and features, as it does in a terminal (one fixture carried its Remote Control banner, removed from the recordings).
- **Not run:** GitHub Copilot (not installed). Electron 45.6.1 runs Node 24.23.0, checked in the Electron step.

### Changes to Phase 2

- `agent-runtime` keeps `ai-sdk-sandbox-local` and adds the `getPortEndpoint` it lacks.
- Presets: Claude Code and Codex npm-locked; Antigravity, Grok Build and Cursor through the installed-CLI wrapper. GitHub Copilot is left to a profile the app writes, documented, untested.
- No preset steers or offers allow-always, so Steer and `always` are left out; Thread's controller gains neither.
- `agent-stream` gains the tool normalising and the `fileChange` folding; the binding learns `fileChange` too.
- No ACP agent emits `custom` or `reasoning-file` parts, so the binding leaves them out.
- Agent Chat is a component rather than a block, because every app hosts it in its own layout.
- The agent and mode lock after the first message, because the runtime starts the session with both. Model switching mid-chat is left out.
- The runtime answers at once and opens the session inside the stream. A first start that installs an adapter takes minutes, and Bun's `fetch` gave up after about five minutes without headers. After two seconds a `starting` notice says why the turn is waiting.
- The runtime saves the chat with the person's message before the reply, so a reload during the first reply finds it.
- A main-process bundle keeps the runtime's packages external. `@ai-sdk/harness-acp` reads its bridge files from beside its own code, so a single-file bundle failed the first session with `ENOENT … bridge/index.mjs`.
- Electron ignores `app.quit()` called while `will-quit` is still running, which is when `runtime.close()` resolves with no session open, and the app hung. The demo and the docs quit on the next task, and give up on closing after 5 s.
- Codex sometimes sends `exec_command` before its input (in the `codex-plan` recording and live in Electron), so the harness reports `Invalid input for tool exec_command` for a command that then ran. `agent-stream` treats that error on a provider-executed tool like the unknown-tool one: an ordinary call, static when the harness declares the tool.
- Tool Approval's title broke inside words in a narrow card, seen first on the phone ("comm / and?"). The title and its status now share a wrapping row in which the title keeps 10rem, so a narrow card puts the badge under the title, on web and native. On native the title caps at the row (`max-w-full`) instead of shrinking: Yoga never breaks the line before an item that both grows and shrinks.

## Acceptance Criteria

| Observable outcome         | Verification                                                                                                                                                                                               |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A reply streams in full    | Fixture test per agent asserts step order and statuses. Live, in the Electron demo: ask Claude Code, then Codex, to read `package.json` and summarise it. Steps appear while streaming and settle to done. |
| Allow                      | Live, in the asking mode: ask the agent to run `ls`. Tool Approval appears; Allow; the command's output shows in the step. A fixture test asserts approval requested, approved, then output.               |
| Deny with a reason         | Deny with "use git status instead". The step shows Denied and the reason, and the next reply runs `git status` or answers without `ls`.                                                                    |
| Allow always               | With an agent that offers it: Allow always, then ask for the same command; it runs without asking. With one that doesn't, the option isn't there.                                                          |
| Question                   | Replay the question fixture: the Questionnaire shows, the answer is sent, and the next step carries it.                                                                                                    |
| Queue                      | During a reply, send two messages; both wait in order. Remove one; the other sends when the reply ends. Send now on a queued message stops the reply and sends it.                                         |
| Stop cancels the agent     | Ask for `sleep 30 && touch done.txt`, allow it, then Stop. The run shows Cancelled, the runtime logs the cancel, and `done.txt` never appears.                                                             |
| Model and mode             | Pick another model and Plan mode. The next turn's metadata names both, and the agent answers in plan mode.                                                                                                 |
| Reload                     | Reload the page during a reply. The messages return and the reply streams to its end.                                                                                                                      |
| Not signed in              | Replay the no-login fixture, and live with a CLI that has no login: a notice names the CLI's command, and nothing asks for a password or token.                                                            |
| Not installed              | Start the runtime with a `PATH` that lacks `agy`. The picker shows Antigravity as Not installed with a link, and it can't be picked.                                                                       |
| Runtime down               | Stop the server and send: a connection notice with Retry. Start it and Retry: the message sends.                                                                                                           |
| No credential handling     | Runtime test: adapters receive no credential settings and no credential environment variables. Code check: `agent-runtime` and `agent-stream` read no credential file, keychain or token variable.         |
| Loopback only              | Runtime test: the server binds `127.0.0.1`, and a request from an origin outside the list gets 403.                                                                                                        |
| Steer when supported       | Fake runtime that reports steer: Steer appears while a reply runs and posts to `/steer`; the replayed `steering-message` shows as a steering step. With the presets, Steer is absent.                      |
| Phone                      | iOS Simulator: the React Native demo's Agent Chat streams a Claude Code reply from the host's runtime and handles an approval.                                                                             |
| Native parity              | Native examples show the steering step, the deny reason and an unavailable provider. `registry:native` and `native:parity --strict` pass.                                                                  |
| Packages                   | A package app imports `agent-ui-message`, `useAgentChat` and the updated bindings from `@fab-js/react` and `@fab-js/react-native`, and typechecks.                                                         |
| Docs                       | `/docs/ai` and `/docs/ai/agents` render under AI in the sidebar, the component pages show the new examples, the `llms.txt` links resolve, and the changelog badges show.                                   |
| A harness change is caught | Rename a part type in one fixture: the fixture tests fail and name the part.                                                                                                                               |

## Definition of Done

Every item above is checked and every criterion verified, with its evidence noted in the plan. `bun run check`, `bun run test` and `bun run demo check` pass. A full `bun run registry:build` ran after the last registry change, its committed indexes are in the commit, and no gitignored output is staged. Contracts 1, 3, 5, 6, 7, 9 and 10 hold, and the **Done when** lists in REGISTRY.md, PLATFORMS.md and WEBSITE.md pass. The UI was checked in the running site in light and dark, keyboard only, at phone and desktop widths, axe clean. `unreleased.mdx` has the sections and frontmatter, and the docs that own a changed convention are updated.
