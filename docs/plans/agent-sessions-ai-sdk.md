# Relay's agent layer compared with the AI SDK

Status: research, written 2026-12-25. Relay was read, not edited, at its checkout of that day. The AI SDK was read from its docs at ai-sdk.dev the same day. Its harness packages are labelled experimental, with "Expect breaking changes between releases." In the tables, **Not documented** means the docs are silent, which isn't the same as unsupported.

This compares Relay's own code for running agents (Claude Code, Codex, Antigravity and the rest) with what the AI SDK offers for the same job: its harnesses for running agents, and AI SDK UI for the clients. It answers one question: what would Relay keep, gain and lose if it used the AI SDK instead of its own code? It follows [agent-sessions.md](agent-sessions.md), whose §6 recommended a Fabricator SDK of its own; that direction is replaced by this one.

## Summary

- **Relay's agent layer is 32,513 lines of TypeScript in `apps/node-adapters`:** six agent drivers and a scripted fake (10,549), the services around them (3,983: accounts, quota, availability, CLI installs, process priority, titles), the Node host the Rust daemon calls into (4,257, mostly app methods), and the session service that runs turns (13,724). Each client also keeps its own event reducer: web 1,062 lines, mobile 699.
- **AI SDK UI can carry Relay's conversations today.** `useChat` works on web and in Expo. On top of that: the UI message stream; approvals that carry a reason both ways; queued messages; an experimental steering-message part; typed data parts and message metadata; and stream resume. Of 8 client features, it fully covers 4 and partly covers 3. Only paging inside a long turn is missing.
- **AI SDK harnesses cover the core run loop** for Claude Code, Codex, OpenCode, Grok Build and others: resumable sessions, queued prompts, steering, pause, cancel, approvals and durable runs, plus sub-agents and background tasks for Claude Code. They add things Relay doesn't have: steering for Claude Code, pause, and agents Relay doesn't support yet.
- **They don't reach most of Relay's depth.** Of 53 agent-side features below, harnesses fully cover 14 and partly cover 13. The other 26 are unsupported or not documented. Among them: goals, compaction, fast mode, changing the permission mode mid-session, session-wide approval rules, the agent's own questions, plan approval, diffs, streamed tool output, MCP status, cost, prompt cache, context breakdown, rate limits, quota, wake turns, rewind and fork, hooks, and several accounts.
- **Three blockers for Relay today:**
  - The Claude Code, Codex and ACP harnesses run the agent inside a network sandbox, and only Vercel Sandbox is documented. Nothing runs on the person's own machine.
  - Codex's ChatGPT sign-in and Antigravity aren't covered.
  - The harness API is experimental.
- **Recommendation: a hybrid.**
  - Adopt AI SDK UI now, as the contract between Relay's backend, both of its clients and Fabricator.
  - Keep Relay's drivers, changed to emit the AI SDK stream.
  - Move one agent at a time onto a harness once it runs locally and its gaps close, and contribute the missing pieces upstream instead of keeping them in Relay.

## 1. What's compared

**Relay** (`~/Dev/app-ideas/relay`):

| Area              | Path                                                                                        | Lines  | What it does                                                                                                                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract          | `providers/types.ts`                                                                        | 351    | `AgentProvider`, `AgentSession` and the normalised `AgentEvent`; see [agent-sessions.md §1.3](agent-sessions.md#13-one-event-contract-for-every-provider)                                                                                                                                |
| Claude Code       | `providers/claude-code/`                                                                    | 2,249  | Claude Agent SDK in process: fast mode, permission modes, approvals with session rules, the agent's questions, background tasks, sub-agent admission, compaction, goals, quota, context breakdown, Relay's CLI as an in-process tool, hooks                                              |
| Codex             | `providers/codex/`                                                                          | 2,882  | Codex app-server over JSON-RPC: goals, steering, compaction, command, file-change and permission approvals, user input, MCP elicitation and startup status, plan updates, turn diffs, command output deltas, background terminals, rate limits, model list, settings mid-thread, history |
| ACP family        | `providers/acp/`, `antigravity/`, `grok/`, `opencode/`                                      | 3,831  | A generic ACP client, plus Antigravity (`agy acp`, a Keychain account vault, quota, installer), Grok Build (quota, goals) and OpenCode                                                                                                                                                   |
| Fake              | `providers/fake/`                                                                           | 1,587  | A scripted agent for tests and demos                                                                                                                                                                                                                                                     |
| Provider services | `providers/*.ts`                                                                            | 3,983  | Several accounts with serialized switching (1,690), quota readings, availability and sign-in actions, managed CLIs, process priority, idle stop, one-shot calls, titles, MCP content                                                                                                     |
| Node host         | `providers/host/`                                                                           | 4,257  | The RPC surface the Rust daemon calls; most of its methods are app features                                                                                                                                                                                                              |
| Session service   | `sessions/`                                                                                 | 13,724 | Turns, queue, steering, interrupts, rewind, fork, wake turns, sub-agents, CLI agents, background tasks, goals, usage limits, turn slots, recovery after restarts, routing, orchestration, turn changes, titles, context map                                                              |
| Clients           | `apps/client/src/lib/event-stream.ts`, `apps/mobile/src/features/connection/apply-event.ts` | 1,761  | Each client applies the daemon's events into TanStack Query                                                                                                                                                                                                                              |

Paths are under `apps/node-adapters/src/` unless they say otherwise.

**AI SDK:**

- **Harnesses:** `HarnessAgent` from `@ai-sdk/harness`, plus adapters.
  - Following the newer V2 spec: `@ai-sdk/harness-claude-code`, `-codex`, `-opencode`, `-pi`, `-ai-sdk` and `-fx`.
  - Still on V1, "will be migrated to V2 soon": `-cline`, `-cursor`, `-deepagents`, `-github-copilot`, `-grok-build` and `-acp`.
  - Announced: Amp, Goose and Mastra.
  - All labelled experimental.
- **AI SDK UI:** `useChat` from `@ai-sdk/react`, its transports, the UI message stream protocol, data parts and message metadata.

## 2. Agents

| Agent        | Relay today                                                                                         | AI SDK                                                                                                                                                                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code  | The Claude Agent SDK (pinned to 0.3.347) on the person's machine, signed in with their subscription | `@ai-sdk/harness-claude-code`: the Agent SDK in the host process, the `claude` CLI in a sandbox. Auth: API key, AI Gateway, or a Claude OAuth login (`CLAUDE_CODE_OAUTH_JSON` or the host's own login). Steering, durable runs, structured output, images |
| Codex        | The app-server on the person's machine, signed in with ChatGPT                                      | `@ai-sdk/harness-codex`: the app-server over stdio, in a sandbox. Auth: `OPENAI_API_KEY`, `CODEX_API_KEY` or AI Gateway; ChatGPT sign-in not documented. Steering, durable runs, structured output, images                                                |
| Antigravity  | `agy acp`, with several accounts, pooled quota and its installer                                    | No adapter. An ACP harness profile can name any command (`executable: "agy"`, `args: ["acp"]`), but it needs a sandbox and an install `source`, and its sign-in isn't documented                                                                          |
| Gemini CLI   | Through Relay's generic ACP client                                                                  | No adapter; an ACP profile, with the same limits                                                                                                                                                                                                          |
| Grok Build   | ACP, with quota and goals                                                                           | `@ai-sdk/harness-grok-build` (V1, through ACP): uses the host's own subscription; no steering, durable runs or structured output                                                                                                                          |
| OpenCode     | ACP                                                                                                 | `@ai-sdk/harness-opencode` (V2): runs in the host process                                                                                                                                                                                                 |
| Not in Relay |                                                                                                     | Cursor, GitHub Copilot, Cline, Pi, Deep Agents and the AI SDK's own agent; Amp, Goose and Mastra announced                                                                                                                                                |

## 3. Feature by feature

Columns: **Relay** is what Relay's code does today. **AI SDK** is the harnesses for rows in A to D and AI SDK UI for rows in E. Yes, Partial, No or Not documented, with the API that does it.

### A. Running the agents

| Feature                                                | Relay                                                         | AI SDK                                                                                                                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agents run on the person's own machine                 | Yes                                                           | No for Claude Code, Codex and ACP: they need a network sandbox, and only `@ai-sdk/sandbox-vercel` is documented. OpenCode, Pi, Cline and the AI SDK agent run in the host process |
| Sign-in with the person's subscription                 | Yes: Claude, ChatGPT, Google (Antigravity), grok.com          | Partial: Claude OAuth login, Grok Build's host subscription; Codex by API key only                                                                                                |
| Several accounts per provider, switching, pooled quota | Yes (`account-service.ts`)                                    | Not documented                                                                                                                                                                    |
| Detect, install, update and sign in to agent CLIs      | Yes (`detect()`, `runAction`, installers)                     | Partial: the sandbox installs the agent from a `source`                                                                                                                           |
| Subscription quota readings                            | Yes: Claude, Codex, Antigravity, Grok                         | Not documented                                                                                                                                                                    |
| Run priority, idle stop of warm agents, turn slots     | Yes (`agent-priority.ts`, `idle-stop.ts`, `turn-capacity.ts`) | Not documented                                                                                                                                                                    |
| Runs that survive a restart or a lost connection       | Yes: recovery, and an event log clients resume from           | Yes: a `world` from Workflow DevKit (`@workflow/world-local`, `-vercel`), `readStream`; `withDurableHarnessAgent` for Next.js                                                     |
| A scripted fake agent for tests                        | Yes                                                           | Not documented for harnesses                                                                                                                                                      |

### B. Sessions and turns

| Feature                                                    | Relay                                                | AI SDK                                                                                         |
| ---------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Create and resume a session                                | Yes                                                  | Yes: `createSession`; resume by `sessionId`, `sandboxId`, `runId`                              |
| Read the agent's own history, hand off                     | Yes (Codex `thread/items/list`, `readNativeHandoff`) | Partial: `exportCheckpoint`, `createSession({ resumeFrom })`                                   |
| Queue messages while a turn runs                           | Yes                                                  | Yes: `agent.prompt` ("queued if a turn is already running"); `useChat` `experimental_queue`    |
| Steer the running turn                                     | Partial: Codex and some ACP agents; not Claude Code  | Yes for Claude Code and Codex: `agent.steer`, an experimental `steering-message` part; not ACP |
| Interrupt                                                  | Yes                                                  | Yes: `agent.cancel` (`useChat`'s `stop` only closes the connection)                            |
| Pause and continue                                         | No                                                   | Yes: `agent.pause`, `agent.continue`                                                           |
| Rewind the last message                                    | Yes                                                  | Not documented                                                                                 |
| Fork a session                                             | Yes                                                  | Not documented                                                                                 |
| Compact now, and compaction events                         | Yes: Claude Code, Codex, ACP vendors                 | Not documented; only the AI SDK's own agent compacts, automatically                            |
| Turns the agent starts itself, when a background task ends | Yes (`observe`, `ownTurn`, task reports)             | Not documented                                                                                 |
| Goals                                                      | Yes: Codex, Claude Code, Grok                        | Not documented                                                                                 |
| Change model and reasoning effort between turns            | Yes                                                  | Yes: `prepareCall` (`model`, `reasoning`)                                                      |
| Fast mode                                                  | Yes: Claude Code, Codex                              | Not documented                                                                                 |
| Change the permission mode mid-session                     | Yes                                                  | No: set when the agent is created (`autoMode`, approval policies)                              |
| Instructions, skills, working folder, images               | Yes                                                  | Yes: `instructions`, `skills`, `sandboxConfig.workDir`, image input                            |
| Session titles                                             | Yes (one-shot calls)                                 | Partial: any `generateText` call                                                               |

### C. Tools and requests

| Feature                                                                       | Relay                                                          | AI SDK                                                                                                      |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Tool calls with a kind (shell, edit, read, search, web, MCP, sub-agent, todo) | Yes                                                            | Partial: tool parts by name, ACP calls as `dynamic-tool`; no kinds                                          |
| Tool output as it streams, progress text                                      | Yes: Codex output deltas, Claude `tool_progress`, MCP progress | Not documented                                                                                              |
| File patches and a turn's diff                                                | Yes (`patch`, Codex `turn/diff/updated`)                       | Not documented                                                                                              |
| MCP results: content blocks, structured content, failures                     | Yes                                                            | Partial: results pass through as tool output                                                                |
| The person's own MCP servers, stdio included                                  | Yes, from each CLI's own settings                              | Partial: `mcpServers` takes remote Streamable HTTP servers                                                  |
| MCP server status                                                             | Yes                                                            | Not documented                                                                                              |
| MCP elicitation                                                               | Yes (Codex)                                                    | Not documented                                                                                              |
| App tools served to the agent                                                 | Yes (Relay's CLI, in process)                                  | Yes: `tools`, through a harness-owned MCP server                                                            |
| App tools only, native tools off                                              | Yes (`toolPolicy: "relay-only"`)                               | Partial: `activeTools`, `inactiveTools`                                                                     |
| Approval requests with a reason                                               | Yes                                                            | Yes: the `tool-approval-request` chunk; `part.approval.requestReason`                                       |
| Allow once, deny                                                              | Yes                                                            | Yes                                                                                                         |
| Deny with a note the agent reads                                              | Yes                                                            | Yes: `addToolApprovalResponse({ id, approved, reason })`; the reason reaches the model                      |
| Allow for the session, or always                                              | Yes (Claude Code's permission suggestions)                     | Not documented                                                                                              |
| The agent asks the person questions                                           | Yes: Claude `AskUserQuestion`, Codex `requestUserInput`        | Partial: the AI SDK agent's `askUserQuestions` tool, an ACP option; not documented for Claude Code or Codex |
| Plan mode and plan approval                                                   | Yes                                                            | Not documented                                                                                              |
| Hooks: guarding file edits, steering browser use                              | Yes                                                            | No: harnesses don't read project hooks                                                                      |

### D. Reporting the work

| Feature                                     | Relay                                                             | AI SDK                                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Text and reasoning as they stream           | Yes                                                               | Yes                                                                                       |
| Sub-agents                                  | Yes: Claude Code, Codex, Grok, Antigravity, with launch admission | Partial: Claude Code (`agents`; progress summaries as `raw` parts); others not documented |
| A CLI's own sub-agent transcripts           | Yes                                                               | Partial: Claude Code's `forwardSubagentText`, as `raw` parts                              |
| Background tasks: list, output, stop        | Yes: Claude Code, Codex                                           | Partial: Claude Code's `backgroundTasks`; output and stop not documented                  |
| Plans and todos                             | Yes: Codex plan updates, Claude Code's TodoWrite                  | Not documented; they show only as tool calls                                              |
| Files written by sub-agents                 | Yes                                                               | Not documented                                                                            |
| Token usage                                 | Yes                                                               | Yes: `usage`, `totalUsage`; ACP per turn only                                             |
| Cost in dollars                             | Yes                                                               | Not documented; Claude Code's `maxBudgetUsd` is a cap, not a reading                      |
| Thinking tokens, live tokens per second     | Yes                                                               | Not documented                                                                            |
| Prompt cache window                         | Yes                                                               | Not documented                                                                            |
| Context window and its breakdown            | Yes                                                               | Not documented                                                                            |
| Rate limits, usage limits with a reset time | Yes                                                               | Not documented                                                                            |
| Errors with recovery hints                  | Yes                                                               | Partial: `onError`, finish reasons                                                        |

### E. Clients

| Feature                                        | Relay                                         | AI SDK UI                                                                                        |
| ---------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Conversation state on web and mobile           | Its own reducers, one per client              | Yes: `useChat`, `Chat` instances shared by several hooks; Expo 52 or newer with `expo/fetch`     |
| Wire format                                    | Its own events over SSE                       | Yes: the UI message stream (`x-vercel-ai-ui-message-stream: v1`) over SSE; a WebSocket transport |
| Reconnect and resume                           | Yes: `Last-Event-ID`, a ring of 10,000 events | Yes: `resume`, `resumeStream`, the `resumable-stream` package                                    |
| A turn the server starts, reaching the clients | Yes                                           | Partial: `resumeStream` once the app hears of it                                                 |
| Many sessions at once                          | Yes                                           | Partial: one `Chat` per session; the list is the app's                                           |
| Custom content: goals, notices, plans, costs   | Its own types                                 | Yes: typed `data-*` parts that update by id, transient parts, message metadata                   |
| Paging long sessions, windows inside a turn    | Yes                                           | No: the app pages, and a turn is one message                                                     |
| Several devices on one session                 | Yes                                           | Partial: resumable streams; fanning out is the server's job                                      |

### Tally

|                      | Yes | Partial | No  | Not documented |
| -------------------- | --- | ------- | --- | -------------- |
| Agent side (A–D, 53) | 14  | 13      | 3   | 23             |
| Clients (E, 8)       | 4   | 3       | 1   | 0              |

Relay has 59 of the 61, is partial on steering (Claude Code can't) and has no pause.

## 4. What Relay would gain

- **Integrations someone else maintains.** Relay pins the Claude Agent SDK and follows the Codex app-server's protocol itself. Harness adapters track both.
- **Steering for Claude Code, plus pause and continue,** and structured output from Claude Code and Codex.
- **More agents:** Cursor, GitHub Copilot, Cline, Pi, Deep Agents and OpenCode on V2; Amp, Goose and Mastra are announced.
- **Cloud runs when wanted:** durable runs in a sandbox, for sessions that shouldn't depend on the person's machine being awake.
- **One client contract for every app:** `useChat` on web and Expo, which Fabricator renders.

## 5. What Relay would lose by switching fully today

- **Local runs,** the largest loss. The Claude Code, Codex and ACP harnesses need a network sandbox.
- **Codex's ChatGPT sign-in, Antigravity, several accounts and quota.**
- **The features that make Relay's sessions deep:** goals, compaction, fast mode, permission modes mid-session, session-wide approval rules, the agent's questions, plan approval, diffs, streamed output, MCP status and elicitation, cost, prompt cache, context breakdown, rate limits, wake turns, rewind and fork, hooks, and stdio MCP servers.
- **Stability:** an experimental API, with breaking changes expected and the V1 adapters still to be migrated.

## 6. Recommended path

Fabricator UI's side of this path is planned and tracked in [ai-sdk-harness.md](ai-sdk-harness.md): the agent message, the runtime on the harnesses, Agent Chat, and the bindings it changes. Relay's side waits for it.

1. **Now: AI SDK UI is the contract.**
   - Relay's drivers emit the UI message stream: text, reasoning, tool parts with approvals, steering messages.
   - Anything without a standard part goes in typed `data-*` parts and message metadata: goals, plans, diffs, usage, cost, context, limits, background tasks, sub-agents and notices.
   - Both clients move to `useChat`, one `Chat` per session, with Fabricator's components.
   - This retires the session half of both client reducers and the session UI counted in [agent-sessions.md §8](agent-sessions.md#8-relay-migration).
   - New code: a mapping from `AgentEvent` to stream chunks, the data part schemas, and a transport for the daemon.
2. **Keep the drivers and the session service** wherever the AI SDK has no equivalent. That's most of them today.
3. **Move one agent at a time onto a harness** once it runs locally, its sign-in matches, and its gaps in §3 close. First candidates:
   - OpenCode, which already runs in the host process;
   - Claude Code, which already takes the person's own login, once a local sandbox exists;
   - Codex, once ChatGPT sign-in and local runs exist.
4. **Contribute upstream instead of keeping forks:**
   - a local sandbox (Relay's own Sandboxes could be one, if the sandbox interface opens up);
   - events for diffs, plans, cost, rate limits, compaction and MCP status;
   - session-wide approval scopes;
   - Claude Code's questions and plan approval;
   - ChatGPT sign-in for Codex;
   - an Antigravity profile.
5. **Prove before committing:**
   - the Claude Code harness against Relay's fixtures, for parity;
   - `useChat` with a 1,000-turn session and a 2,000-step turn, on web and Expo;
   - approval round trips, with deny reasons and several requests pending;
   - a turn the agent starts by itself reaching an idle client.

## 7. Code impact

Estimates from reading the files, not from a migration.

| Relay area                             | Lines  | Hybrid, now                                                           | Harnesses, later                                                                                                                         |
| -------------------------------------- | ------ | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Client event reducers                  | 1,761  | Their session parts go; `useChat` holds conversations                 | Same                                                                                                                                     |
| Client session UI (web; mobile 16,035) | 20,408 | About 15,700 web lines go, per [agent-sessions.md](agent-sessions.md) | Same                                                                                                                                     |
| Claude Code and Codex drivers          | 5,131  | Stay; their output becomes AI SDK chunks                              | The protocol clients and event mappers go (about 1,750 lines), and much of the two provider classes; quota, goals and Relay's tools stay |
| ACP drivers                            | 3,831  | Stay                                                                  | Grok Build and OpenCode go; Antigravity stays until an adapter exists                                                                    |
| Provider services                      | 3,983  | Stay                                                                  | Stay; the AI SDK has no accounts, quota or installs                                                                                      |
| Session service                        | 13,724 | Stays                                                                 | Queueing, steering, interrupts and recovery shrink; sub-agents, goals, limits, routing and the rest stay                                 |
| Fake agent                             | 1,587  | Stays                                                                 | Stays                                                                                                                                    |

The client side is where the AI SDK pays off now. The agent side pays off later, one agent at a time, as the harnesses mature.

## Sources

- AI SDK harnesses: [overview](https://ai-sdk.dev/docs/ai-sdk-harnesses), [HarnessAgent](https://ai-sdk.dev/docs/ai-sdk-harnesses/harness-agent), [adapters](https://ai-sdk.dev/docs/ai-sdk-harnesses/harness-adapters), [UI](https://ai-sdk.dev/docs/ai-sdk-harnesses/ui), [Claude Code](https://ai-sdk.dev/providers/ai-sdk-harnesses/claude-code), [Codex](https://ai-sdk.dev/providers/ai-sdk-harnesses/codex), [ACP](https://ai-sdk.dev/providers/ai-sdk-harnesses/acp), [OpenCode](https://ai-sdk.dev/providers/ai-sdk-harnesses/opencode), [Grok Build](https://ai-sdk.dev/providers/ai-sdk-harnesses/grok-build), [AI SDK agent](https://ai-sdk.dev/providers/ai-sdk-harnesses/ai-sdk).
- AI SDK UI: [chatbot](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot), [`useChat` reference](https://ai-sdk.dev/docs/reference/ai-sdk-ui/use-chat), [transport](https://ai-sdk.dev/docs/ai-sdk-ui/transport), [persistence](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence), [resuming streams](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-resume-streams), [streaming data](https://ai-sdk.dev/docs/ai-sdk-ui/streaming-data), [message metadata](https://ai-sdk.dev/docs/ai-sdk-ui/message-metadata), [stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol), [Expo](https://ai-sdk.dev/docs/getting-started/expo), [tool approvals](https://ai-sdk.dev/docs/agents/tool-approvals).
- ACP: [registry](https://agentclientprotocol.com/registry).
