// The code each lesson shows, written from its options. Pure, so the page and
// its tests read the same text. Paths are the ones an installed project has.

export type ThreadOptions = {
  greeting: "center" | "bottom"
  suggestions: boolean
  size: "sm" | "default" | "lg"
}

export type ReplyOptions = {
  author: boolean
  thinking: boolean
  sources: boolean
}

export type ComposerOptions = {
  composer: "default" | "custom"
  attach: boolean
  search: boolean
  dictation: boolean
  model: boolean
  context: boolean
}

export type ShellOptions = {
  panel: boolean
}

export type WorkOptions = {
  reads: boolean
  edits: boolean
  commands: boolean
  plan: boolean
  narration: "inside" | "interleaved"
}

export type RequestOptions = {
  request: "approval" | "question"
  approvals: "composer" | "inline"
}

export type ComponentOptions = {
  display: "inline" | "panel"
}

export type Backend = "ai-sdk" | "local" | "acp" | "claude" | "codex"

export type ModelOptions = {
  backend: Backend
}

export type LessonFile = { filename: string; code: string }

/** Joins lines, dropping the ones a disabled option leaves out (`false`). */
function lines(...entries: readonly (string | false | undefined)[]) {
  return entries.filter((entry) => typeof entry === "string").join("\n")
}

function importList(names: readonly string[], from: string) {
  const sorted = [...names].sort((a, b) => a.localeCompare(b))
  if (sorted.length <= 2)
    return `import { ${sorted.join(", ")} } from "${from}"`
  return `import {\n${sorted.map((name) => `  ${name},`).join("\n")}\n} from "${from}"`
}

function sizeProp(size: ThreadOptions["size"]) {
  return size === "default" ? "" : ` size="${size}"`
}

export function getThreadCode(options: ThreadOptions): LessonFile {
  const parts = [
    "Thread",
    "ThreadComposer",
    "ThreadEmpty",
    "ThreadMessages",
    "ThreadViewport",
    ...(options.suggestions ? ["ThreadSuggestions"] : []),
  ]
  const placement =
    options.greeting === "center" ? "" : ` placement="${options.greeting}"`
  return {
    filename: "components/chat.tsx",
    code: lines(
      `"use client"`,
      ``,
      `import { useLocalThread } from "@/hooks/use-local-thread"`,
      importList(parts, "@/components/ui/thread"),
      `import { streamReply } from "@/lib/assistant"`,
      ``,
      options.suggestions &&
        `const STARTERS = ["Plan three days in Lisbon", "Explain a stack trace"]\n`,
      `export function Chat() {`,
      `  // Your model call: select the model in the sidebar for the options.`,
      `  const thread = useLocalThread({ run: streamReply })`,
      ``,
      `  // <Thread controller={thread} /> alone renders all of this. Compose`,
      `  // its parts when you want to change one.`,
      `  return (`,
      `    <Thread controller={thread}${sizeProp(options.size)}>`,
      `      <ThreadViewport>`,
      `        <ThreadEmpty${placement}>`,
      `          <h2>Where to next?</h2>`,
      options.suggestions &&
        `          <ThreadSuggestions suggestions={STARTERS} />`,
      `        </ThreadEmpty>`,
      `        <ThreadMessages />`,
      `      </ThreadViewport>`,
      `      <ThreadComposer />`,
      `    </Thread>`,
      `  )`,
      `}`
    ),
  }
}

export function getReplyCode(options: ReplyOptions): LessonFile {
  return {
    filename: "lib/assistant.ts",
    code: lines(
      `import { type LocalThreadRun } from "@/hooks/use-local-thread"`,
      `import {`,
      `  applyChainEvent,`,
      `  type ChainEvent,`,
      `} from "@/lib/chain-of-thought-model"`,
      ``,
      `// Thread draws each step your run streams: thinking as Reasoning, text`,
      `// as Message Response${options.sources ? ", sources as Citation" : ""}.`,
      `export async function streamReply({ messages, update }: LocalThreadRun) {`,
      `  const emit = (event: ChainEvent) =>`,
      `    update((run, now) => applyChainEvent(run, event, now))`,
      ``,
      options.thinking &&
        lines(
          `  emit({`,
          `    type: "step-start",`,
          `    step: { id: "think", type: "reasoning", visibility: "full" },`,
          `  })`,
          `  for await (const text of model.think(messages)) {`,
          `    emit({ type: "step-delta", id: "think", text })`,
          `  }`,
          `  emit({ type: "step-end", id: "think" })`,
          ``
        ),
      options.sources &&
        lines(
          `  // Sources come before the answer, as a search does. A "[1]" in the`,
          `  // answer then opens the first one.`,
          `  emit({`,
          `    type: "step-start",`,
          `    step: { id: "sources", type: "sources", sources: await model.search(messages) },`,
          `  })`,
          `  emit({ type: "step-end", id: "sources" })`,
          ``
        ),
      `  emit({ type: "step-start", step: { id: "answer", type: "message", text: "" } })`,
      `  for await (const text of model.answer(messages)) {`,
      `    emit({ type: "step-delta", id: "answer", text })`,
      `  }`,
      `  emit({ type: "step-end", id: "answer" })`,
      `}`,
      options.author &&
        lines(
          ``,
          `// components/chat.tsx: a name and a Bot Face for every reply.`,
          `<Thread`,
          `  controller={thread}`,
          `  assistant={{ id: "fabricator-ai", name: "Fabricator AI", color: "info" }}`,
          `/>`
        )
    ),
  }
}

export function getComposerCode(options: ComposerOptions): LessonFile {
  if (options.composer === "default") {
    return {
      filename: "components/chat.tsx",
      code: lines(
        `// ThreadComposer brings Chat Input with send, stop, the queue and`,
        `// approvals already wired.`,
        `<Thread controller={thread}>`,
        `  <ThreadViewport>`,
        `    <ThreadMessages />`,
        `  </ThreadViewport>`,
        `  <ThreadComposer />`,
        `</Thread>`
      ),
    }
  }
  const chatInput = [
    "ChatInput",
    "ChatInputActions",
    "ChatInputFooter",
    "ChatInputSubmit",
    "ChatInputTextarea",
    ...(options.attach || options.search
      ? ["ChatInputButton", "ChatInputTools"]
      : options.dictation
        ? ["ChatInputButton"]
        : []),
    ...(options.context ? ["ChatInputContextMeter"] : []),
    ...(options.attach
      ? [
          "ChatInputAttachment",
          "ChatInputAttachments",
          "useChatInputAttachments",
        ]
      : []),
  ]
  return {
    filename: "components/composer.tsx",
    code: lines(
      importList(chatInput, "@/components/ui/chat-input"),
      importList(
        [
          "ThreadComposer",
          "useThreadComposer",
          "useThreadPlaceholder",
          ...(options.attach ? ["useThread"] : []),
        ],
        "@/components/ui/thread"
      ),
      ``,
      (options.attach || options.search || options.dictation) &&
        importList(
          [
            ...(options.attach ? ["PaperclipIcon"] : []),
            ...(options.search ? ["GlobeIcon"] : []),
            ...(options.dictation ? ["MicIcon"] : []),
          ],
          "@fabricator-ui/icons"
        ),
      options.model && `import { ModelMenu } from "@/components/model-menu"`,
      options.dictation &&
        `import { useDictation } from "@/hooks/use-dictation"`,
      ``,
      `// Your own Chat Input. useThreadComposer hands it the thread's status,`,
      `// send, stop and queue, so every behaviour stays.`,
      `export function Composer() {`,
      `  const composer = useThreadComposer()`,
      `  const placeholder = useThreadPlaceholder("Ask about your trip")`,
      options.dictation &&
        lines(
          `  // What you say goes into the draft, through the composer's API.`,
          `  const dictation = useDictation((text) =>`,
          `    composer.apiRef.current?.setValue(text)`,
          `  )`
        ),
      options.attach &&
        lines(
          `  const thread = useThread()`,
          `  const files = useChatInputAttachments()`
        ),
      ``,
      `  return (`,
      `    <ThreadComposer>`,
      options.attach
        ? lines(
            `      <ChatInput`,
            `        {...composer}`,
            `        onSubmit={(text) => {`,
            `          // Words alone also answer a request that waits.`,
            `          if (files.attachments.length === 0) return composer.onSubmit(text)`,
            `          // Files go with the text, so send through the thread.`,
            `          const attachments = files.attachments.map(({ id, name }) => ({ id, name }))`,
            `          thread.send({ text, attachments })`,
            `          files.clear()`,
            `        }}`,
            `        onAttach={files.attach}`,
            `        hasContent={files.hasContent}`,
            `        isUploading={files.isUploading}`,
            `      >`,
            `        <ChatInputAttachments>`,
            `          {files.attachments.map((file) => (`,
            `            <ChatInputAttachment`,
            `              key={file.id}`,
            `              name={file.name}`,
            `              src={file.src}`,
            `              onRemove={() => files.remove(file.id)}`,
            `            />`,
            `          ))}`,
            `        </ChatInputAttachments>`
          )
        : `      <ChatInput {...composer}>`,
      options.dictation
        ? `        <ChatInputTextarea placeholder={dictation.isDictating ? "Listening…" : placeholder} />`
        : `        <ChatInputTextarea placeholder={placeholder} />`,
      `        <ChatInputFooter>`,
      (options.attach || options.search) &&
        lines(
          `          <ChatInputTools>`,
          options.attach &&
            `            <ChatInputButton aria-label="Attach files" onClick={pickFiles}>\n              <PaperclipIcon />\n            </ChatInputButton>`,
          options.search &&
            `            <ChatInputButton aria-label="Search the web" aria-pressed={search} onClick={toggleSearch}>\n              <GlobeIcon />\n            </ChatInputButton>`,
          `          </ChatInputTools>`
        ),
      `          <ChatInputActions>`,
      options.context &&
        `            <ChatInputContextMeter value={0.42} label="84K" />`,
      options.model && `            <ModelMenu />`,
      options.dictation &&
        `            <ChatInputButton\n              aria-label={dictation.isDictating ? "Stop dictation" : "Dictate"}\n              aria-pressed={dictation.isDictating}\n              onClick={dictation.toggle}\n            >\n              <MicIcon />\n            </ChatInputButton>`,
      `            <ChatInputSubmit />`,
      `          </ChatInputActions>`,
      `        </ChatInputFooter>`,
      `      </ChatInput>`,
      `    </ThreadComposer>`,
      `  )`,
      `}`
    ),
  }
}

export function getWorkCode(options: WorkOptions): LessonFile {
  const tools = [
    options.reads &&
      `  { id: "read", type: "tool", name: "Read", kind: "read", input: { file_path: "itinerary.md" } },`,
    options.edits &&
      `  { id: "edit", type: "tool", name: "Edit", kind: "edit", diffs: [{ path: "itinerary.md", oldText, newText }] },`,
    options.commands &&
      `  { id: "check", type: "tool", name: "Bash", kind: "terminal", input: { command: "bun run check-links" } },`,
  ].filter((entry): entry is string => typeof entry === "string")
  return {
    filename: "lib/assistant.ts",
    code: lines(
      options.narration === "inside"
        ? lines(
            `// Each tool call is a step, and a line of the reply. The work, and what`,
            `// the agent says during it, folds once the next message is sent.`
          )
        : lines(
            `// Each tool call is a step, and a line of the reply. The work folds`,
            `// once the next message is sent, and what the agent says stays.`
          ),
      options.plan &&
        lines(
          `emit({`,
          `  type: "step-start",`,
          `  step: {`,
          `    id: "plan",`,
          `    type: "plan",`,
          `    entries: [`,
          `      { content: "Read the itinerary", status: "completed" },`,
          `      { content: "Fix the museum day", status: "in_progress" },`,
          `    ],`,
          `  },`,
          `})`
        ),
      ``,
      options.narration === "inside"
        ? `// Text that more work follows folds with the work.`
        : `// Text that more work follows stays in the reply, between its steps.`,
      `emit({`,
      `  type: "step-start",`,
      `  step: { id: "intro", type: "message", text: "I'll read the itinerary first." },`,
      `})`,
      tools.length > 0 &&
        lines(
          `for (const step of [`,
          ...tools,
          `] satisfies ChainStepInput[]) {`,
          `  emit({ type: "step-start", step })`,
          `  const output = await runTool(step)`,
          `  emit({ type: "step-update", id: step.id, patch: { output } })`,
          `  emit({ type: "step-end", id: step.id })`,
          `}`
        ),
      ``,
      `// components/chat.tsx`,
      `<Thread`,
      `  controller={thread}`,
      `  chain={{ narration: "${options.narration}" }}`,
      `/>`
    ),
  }
}

export function getRequestCode(options: RequestOptions): LessonFile {
  const question = options.request === "question"
  return {
    filename: "lib/assistant.ts",
    code: lines(
      question
        ? lines(
            `// askUser is a built-in chat component: its question waits at the end`,
            `// of the reply, and the answer comes back to your run.`,
            `emit({`,
            `  type: "step-start",`,
            `  step: {`,
            `    id: "ask",`,
            `    type: "tool",`,
            `    name: "askUser",`,
            `    kind: "custom",`,
            `    awaiting: true,`,
            `    input: {`,
            `      question: "What kind of evening?",`,
            `      options: [`,
            `        { label: "Fado and petiscos" },`,
            `        { label: "Seafood by the river" },`,
            `      ],`,
            `    },`,
            `  },`,
            `})`,
            `const answer = await waitForResponse("ask")`
          )
        : lines(
            `// A step that asks first. Tool Approval shows it; the run waits.`,
            `emit({`,
            `  type: "step-start",`,
            `  step: {`,
            `    id: "book",`,
            `    type: "tool",`,
            `    name: "book_table",`,
            `    kind: "request",`,
            `    phrase: "Book a table at Taberna da Rua",`,
            `    input: { place: "Taberna da Rua", time: "20:00", people: 2 },`,
            `    approval: "requested",`,
            `  },`,
            `})`,
            `const answer = await waitForResponse("book")`,
            `if (answer.type === "approval" && !answer.approved) return`
          ),
      ``,
      `// components/chat.tsx`,
      `<Thread`,
      `  controller={thread}`,
      question && `  components={[askUser.render(null)]}`,
      options.approvals === "composer" && `  approvals="composer"`,
      `/>`
    ),
  }
}

export function getComponentCode(options: ComponentOptions): LessonFile {
  return {
    filename: "components/chat.tsx",
    code: lines(
      `import { z } from "zod"`,
      ``,
      `import { defineChatComponent } from "@/lib/chat-component-model"`,
      `import { Artifact, ArtifactContent, ArtifactHeader, ArtifactTitle } from "@/components/ui/artifact"`,
      `import { type ChatComponentPropsOf } from "@/components/ui/chat-component"`,
      ``,
      `// One definition, shared with the server, which turns it into a tool.`,
      `const route = defineChatComponent({`,
      `  name: "show_route",`,
      `  title: "Walking route",`,
      `  input: z.object({ stops: z.array(z.string()) }),`,
      `  displays: ${options.display === "panel" ? `["inline", "panel"]` : `["inline"]`},`,
      `  text: ({ input }) => \`Mapped \${input.stops?.length ?? 0} stops\`,`,
      `})`,
      ``,
      `// Your UI for it, in every state of the call.`,
      `function RouteCard(props: ChatComponentPropsOf<typeof route>) {`,
      `  return (`,
      `    <Artifact {...props}>`,
      `      <ArtifactHeader>`,
      `        <ArtifactTitle />`,
      `      </ArtifactHeader>`,
      `      <ArtifactContent>{/* the stops */}</ArtifactContent>`,
      `    </Artifact>`,
      `  )`,
      `}`,
      ``,
      `<Thread controller={thread} components={[route.render(RouteCard)]} />`,
      options.display === "panel" &&
        `// With "panel", Open shows the card beside the chat on wide screens.`
    ),
  }
}

const MODEL_CODE: Record<Backend, LessonFile[]> = {
  "ai-sdk": [
    {
      filename: "components/chat.tsx",
      code: lines(
        `"use client"`,
        ``,
        `import { useChat } from "@ai-sdk/react"`,
        ``,
        `import { useAiSdkThread } from "@/hooks/use-ai-sdk-thread"`,
        `import { Thread } from "@/components/ui/thread"`,
        ``,
        `export function Chat() {`,
        `  const thread = useAiSdkThread(useChat())`,
        `  return <Thread controller={thread} />`,
        `}`
      ),
    },
    {
      filename: "app/api/chat/route.ts",
      code: lines(
        `import { anthropic } from "@ai-sdk/anthropic"`,
        `import { convertToModelMessages, streamText } from "ai"`,
        ``,
        `export async function POST(request: Request) {`,
        `  const { messages } = await request.json()`,
        `  const result = streamText({`,
        `    model: anthropic("claude-sonnet-5-5"),`,
        `    messages: await convertToModelMessages(messages),`,
        `  })`,
        `  return result.toUIMessageStreamResponse({ sendReasoning: true })`,
        `}`
      ),
    },
  ],
  local: [
    {
      filename: "components/chat.tsx",
      code: lines(
        `const thread = useLocalThread({`,
        `  async run({ messages, update, signal }) {`,
        `    const response = await fetch("/api/chat", {`,
        `      method: "POST",`,
        `      body: JSON.stringify({ messages }),`,
        `      signal,`,
        `    })`,
        `    // Each line your server sends is one ChainEvent.`,
        `    for await (const event of readEvents(response)) {`,
        `      update((run, now) => applyChainEvent(run, event, now))`,
        `    }`,
        `  },`,
        `})`
      ),
    },
  ],
  acp: [
    {
      filename: "components/chat.tsx",
      code: lines(
        `import { applyAcpUpdate } from "@/lib/chain-of-thought-acp"`,
        ``,
        `// Claude Code, Codex, Gemini CLI and other agents over the Agent`,
        `// Client Protocol: each session update becomes a step.`,
        `const thread = useLocalThread({`,
        `  async run({ messages, update, signal }) {`,
        `    for await (const event of agent.prompt(messages, { signal })) {`,
        `      update((run, now) => applyAcpUpdate(run, event, now))`,
        `    }`,
        `  },`,
        `})`
      ),
    },
  ],
  claude: [
    {
      filename: "components/chat.tsx",
      code: lines(
        `import { applyClaudeAgentMessage } from "@/lib/chain-of-thought-claude-agent"`,
        ``,
        `// The Claude Agent SDK's messages, streamed from your server.`,
        `const thread = useLocalThread({`,
        `  async run({ messages, update, signal }) {`,
        `    for await (const message of streamAgent(messages, { signal })) {`,
        `      update((run, now) => applyClaudeAgentMessage(run, message, now))`,
        `    }`,
        `  },`,
        `})`
      ),
    },
  ],
  codex: [
    {
      filename: "components/chat.tsx",
      code: lines(
        `import { applyCodexEvent } from "@/lib/chain-of-thought-codex"`,
        ``,
        `// The Codex SDK's thread events, streamed from your server.`,
        `const thread = useLocalThread({`,
        `  async run({ messages, update, signal }) {`,
        `    for await (const event of streamCodex(messages, { signal })) {`,
        `      update((run, now) => applyCodexEvent(run, event, now))`,
        `    }`,
        `  },`,
        `})`
      ),
    },
  ],
}

export function getModelCode(options: ModelOptions): LessonFile[] {
  return MODEL_CODE[options.backend]
}

/**
 * The 1-based lines of `next` that `previous` didn't have, as ranges, so the
 * code panel can mark what an option changed.
 */
export function getChangedLines(
  previous: string | undefined,
  next: string
): [number, number][] {
  if (previous === undefined || previous === next) return []
  const before = previous.split("\n")
  const after = next.split("\n")
  // Longest common subsequence, then the lines of `after` outside it.
  const table = Array.from({ length: before.length + 1 }, () =>
    new Array<number>(after.length + 1).fill(0)
  )
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      table[i][j] =
        before[i] === after[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1])
    }
  }
  const changed: number[] = []
  let i = 0
  let j = 0
  while (j < after.length) {
    if (i < before.length && before[i] === after[j]) {
      i++
      j++
    } else if (i < before.length && table[i + 1][j] >= table[i][j + 1]) {
      i++
    } else {
      changed.push(j + 1)
      j++
    }
  }
  const ranges: [number, number][] = []
  for (const line of changed) {
    const last = ranges.at(-1)
    if (last && last[1] === line - 1) last[1] = line
    else ranges.push([line, line])
  }
  return ranges
}

export function getShellCode(options: ShellOptions): LessonFile {
  return {
    filename: "app/chat/page.tsx",
    code: lines(
      `"use client"`,
      ``,
      importList(
        [
          "AppShell",
          "AppShellContent",
          "AppShellHeader",
          "AppShellMain",
          ...(options.panel
            ? [
                "AppShellPanel",
                "AppShellPanelContent",
                "AppShellPanelHeader",
                "AppShellPanelTitle",
                "AppShellPanelTrigger",
              ]
            : []),
        ],
        "@/components/ui/app-shell"
      ),
      `import { AppNav } from "@/components/ui/app-nav"`,
      `import { Sidebar, SidebarContent, SidebarHeader } from "@/components/ui/sidebar"`,
      `import { Chat } from "@/components/chat"`,
      ``,
      `// The chat is one page of your app: the sidebar lists the chats, the`,
      `// header names this one, and the content holds the Thread.`,
      `export default function ChatPage() {`,
      `  return (`,
      `    <AppShell mobileNav="sidebar">`,
      `      <Sidebar>`,
      `        <SidebarHeader>Fabricator AI</SidebarHeader>`,
      `        <SidebarContent>`,
      `          <AppNav aria-label="Chats" groups={chats} activeId={chatId} />`,
      `        </SidebarContent>`,
      `      </Sidebar>`,
      `      <AppShellMain>`,
      `        <AppShellHeader>`,
      `          <h2>{title}</h2>`,
      options.panel &&
        `          <AppShellPanelTrigger panel="details" className="ms-auto" />`,
      `        </AppShellHeader>`,
      `        <AppShellContent className="flex min-h-0 flex-col p-0">`,
      `          <Chat />`,
      `        </AppShellContent>`,
      `      </AppShellMain>`,
      options.panel &&
        lines(
          `      {/* A side column: details, files or the chat's sources. */}`,
          `      <AppShellPanel id="details" label="Details">`,
          `        <AppShellPanelHeader>`,
          `          <AppShellPanelTitle>Details</AppShellPanelTitle>`,
          `        </AppShellPanelHeader>`,
          `        <AppShellPanelContent>{details}</AppShellPanelContent>`,
          `      </AppShellPanel>`
        ),
      `    </AppShell>`,
      `  )`,
      `}`
    ),
  }
}
