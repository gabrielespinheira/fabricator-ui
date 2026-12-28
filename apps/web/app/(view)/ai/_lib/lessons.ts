import {
  type ComponentOptions,
  type ComposerOptions,
  getComponentCode,
  getComposerCode,
  getModelCode,
  getReplyCode,
  getRequestCode,
  getShellCode,
  getThreadCode,
  getWorkCode,
  type LessonFile,
  type ModelOptions,
  type ReplyOptions,
  type RequestOptions,
  type ShellOptions,
  type ThreadOptions,
  type WorkOptions,
} from "./lesson-code"

/** A component a lesson teaches, with what it does there. */
export type LessonPart = { name: string; href: string; role: string }

export type LessonOption =
  | {
      id: string
      label: string
      type: "choice"
      choices: readonly { value: string; label: string }[]
      /** Whether the option applies with the others as they are. */
      isAvailable?: (options: Record<string, unknown>) => boolean
    }
  | {
      id: string
      label: string
      type: "switch"
      isAvailable?: (options: Record<string, unknown>) => boolean
    }

export type LessonOptionsById = {
  shell: ShellOptions
  thread: ThreadOptions
  reply: ReplyOptions
  composer: ComposerOptions
  work: WorkOptions
  request: RequestOptions
  component: ComponentOptions
  model: ModelOptions
}

export type LessonId = keyof LessonOptionsById

export type Lesson<Id extends LessonId = LessonId> = {
  id: Id
  name: string
  title: string
  lead: string
  parts: readonly LessonPart[]
  options: readonly LessonOption[]
  defaults: LessonOptionsById[Id]
  code: (options: LessonOptionsById[Id]) => LessonFile[]
  /** What the reader sends to see it, played once the lesson is in view. */
  prompt?: string
}

type AnyLesson = { [Id in LessonId]: Lesson<Id> }[LessonId]

const docs = (name: string, hash = "") => `/docs/components/${name}${hash}`

const THREAD: Lesson<"thread"> = {
  id: "thread",
  name: "Thread",
  title: "The chat is one component",
  lead: "Thread is the whole chat: the transcript, every reply, the composer and the requests in between. Give it a controller and it works. Compose its parts, as this app does, when you want to change one, such as the greeting or the starters.",
  parts: [
    {
      name: "Thread",
      href: docs("thread"),
      role: "The chat, wired end to end",
    },
    {
      name: "Message Scroller",
      href: docs("message-scroller"),
      role: "Keeps the reply in view as it streams",
    },
    {
      name: "Chat Input",
      href: docs("chat-input"),
      role: "The composer, with send, stop and queue",
    },
  ],
  options: [
    {
      id: "greeting",
      label: "Greeting",
      type: "choice",
      choices: [
        { value: "center", label: "Centre" },
        { value: "bottom", label: "Bottom" },
      ],
    },
    { id: "suggestions", label: "Starters", type: "switch" },
    {
      id: "size",
      label: "Size",
      type: "choice",
      choices: [
        { value: "sm", label: "Small" },
        { value: "default", label: "Default" },
        { value: "lg", label: "Large" },
      ],
    },
  ],
  defaults: {
    greeting: "center",
    suggestions: true,
    size: "default",
  },
  code: (options) => [getThreadCode(options)],
}

const REPLY: Lesson<"reply"> = {
  id: "reply",
  name: "Replies",
  title: "What a reply is made of",
  lead: "Your run streams steps and Thread draws each with the component made for it. Thinking becomes Reasoning, text becomes Message Response, sources become Citation chips, and Message Actions sit under every finished reply.",
  parts: [
    {
      name: "Message",
      href: docs("message"),
      role: "One turn: the bubble or the reply",
    },
    {
      name: "Message Response",
      href: docs("message-response"),
      role: "The answer, as streaming Markdown",
    },
    {
      name: "Reasoning",
      href: docs("reasoning"),
      role: "The model's thinking, folded",
    },
    { name: "Citation", href: docs("citation"), role: "The sources it read" },
    {
      name: "Message Actions",
      href: docs("message-actions"),
      role: "Copy, retry and feedback",
    },
    {
      name: "Bot Face",
      href: docs("bot-face"),
      role: "The assistant's face and name",
    },
  ],
  options: [
    { id: "thinking", label: "Thinking", type: "switch" },
    { id: "sources", label: "Sources", type: "switch" },
    { id: "author", label: "Named assistant", type: "switch" },
  ],
  defaults: { thinking: true, sources: true, author: false },
  code: (options) => [getReplyCode(options)],
  prompt: "Where should I stay in Lisbon?",
}

const COMPOSER: Lesson<"composer"> = {
  id: "composer",
  name: "Composer",
  title: "The composer is yours to change",
  lead: "ThreadComposer brings Chat Input already wired: Enter sends, Stop stops, a message sent mid-reply waits in the queue. To add files, tools, dictation or a model picker, render your own Chat Input inside it and spread useThreadComposer into it, so none of that is lost.",
  parts: [
    {
      name: "Chat Input",
      href: docs("chat-input"),
      role: "Textarea, tools, actions and trays",
    },
    {
      name: "Attachment",
      href: docs("attachment"),
      role: "Files waiting to send",
    },
    {
      name: "Model Picker",
      href: docs("model-picker"),
      role: "Model and effort, in the actions",
    },
    {
      name: "Context Window",
      href: docs("context-window"),
      role: "How full the context is",
    },
  ],
  options: [
    {
      id: "composer",
      label: "Composer",
      type: "choice",
      choices: [
        { value: "default", label: "Default" },
        { value: "custom", label: "Your own" },
      ],
    },
    {
      id: "attach",
      label: "Files",
      type: "switch",
      isAvailable: (options) => options.composer === "custom",
    },
    {
      id: "search",
      label: "Search tool",
      type: "switch",
      isAvailable: (options) => options.composer === "custom",
    },
    {
      id: "dictation",
      label: "Dictation",
      type: "switch",
      isAvailable: (options) => options.composer === "custom",
    },
    {
      id: "model",
      label: "Model Picker",
      type: "switch",
      isAvailable: (options) => options.composer === "custom",
    },
    {
      id: "context",
      label: "Context meter",
      type: "switch",
      isAvailable: (options) => options.composer === "custom",
    },
  ],
  defaults: {
    composer: "custom",
    attach: true,
    search: true,
    dictation: true,
    model: true,
    context: true,
  },
  code: (options) => [getComposerCode(options)],
}

const WORK: Lesson<"work"> = {
  id: "work",
  name: "Work",
  title: "Show the work as it happens",
  lead: "When the model calls tools, each call is one line of the reply, in the order it happened. The line in progress shimmers, and pressing one opens it: a command's output, an edit's diff. A plan is one line over the composer, and its list opens from there.",
  parts: [
    {
      name: "Chain of Thought",
      href: docs("chain-of-thought"),
      role: "One reply's work, a line each",
    },
    {
      name: "Tool Call",
      href: docs("tool-call"),
      role: "Each call, its input and output",
    },
    {
      name: "File Diff",
      href: docs("file-diff"),
      role: "What an edit changed",
    },
    {
      name: "Todo List",
      href: docs("todo-list"),
      role: "The plan, ticking off",
    },
    {
      name: "Trace",
      href: docs("trace"),
      role: "One line with a fold, to build your own",
    },
  ],
  options: [
    { id: "plan", label: "Plan", type: "switch" },
    { id: "reads", label: "Reads", type: "switch" },
    { id: "edits", label: "Edits", type: "switch" },
    { id: "commands", label: "Commands", type: "switch" },
    {
      id: "narration",
      label: "Narration",
      type: "choice",
      choices: [
        { value: "interleaved", label: "Stays in the reply" },
        { value: "inside", label: "Folds with the work" },
      ],
    },
  ],
  defaults: {
    plan: true,
    reads: true,
    edits: true,
    commands: true,
    narration: "interleaved",
  },
  code: (options) => [getWorkCode(options)],
  prompt: "Fix the museum day in my itinerary",
}

const REQUEST: Lesson<"request"> = {
  id: "request",
  name: "Requests",
  title: "Ask before acting",
  lead: "Some steps need the person: permission to book a table, or a choice only they can make. The run waits on the step, the question sits at the end of the reply, and the answer, pressed or typed, comes back to your code.",
  parts: [
    {
      name: "Tool Approval",
      href: docs("tool-approval"),
      role: "Allow once, always or deny",
    },
    {
      name: "Questionnaire",
      href: docs("questionnaire"),
      role: "A question with choices",
    },
    {
      name: "Chat Component",
      href: docs("chat-component", "#askuser"),
      role: "askUser, the built-in question",
    },
  ],
  options: [
    {
      id: "request",
      label: "Request",
      type: "choice",
      choices: [
        { value: "approval", label: "Approval" },
        { value: "question", label: "Question" },
      ],
    },
    {
      id: "approvals",
      label: "Waits in",
      type: "choice",
      choices: [
        { value: "inline", label: "Reply" },
        { value: "composer", label: "Composer" },
      ],
      isAvailable: (options) => options.request === "approval",
    },
  ],
  defaults: { request: "approval", approvals: "inline" },
  code: (options) => [getRequestCode(options)],
  prompt: "Book dinner for my first night",
}

const COMPONENT: Lesson<"component"> = {
  id: "component",
  name: "Your UI",
  title: "Put your own UI in the chat",
  lead: "A chat component is a piece of your app the model can show: a route, a set of options, a form. Define it once; the server turns it into a tool, and Thread renders your card in every state of the call, in an Artifact frame.",
  parts: [
    {
      name: "Chat Component",
      href: docs("chat-component"),
      role: "defineChatComponent and its renderer",
    },
    {
      name: "Artifact",
      href: docs("artifact"),
      role: "The card your UI draws in",
    },
    {
      name: "Image Generation",
      href: docs("image-generation"),
      role: "Takes that render in place",
    },
    { name: "MCP App", href: docs("mcp-app"), role: "UI an MCP server sends" },
  ],
  options: [
    {
      id: "display",
      label: "Opens",
      type: "choice",
      choices: [
        { value: "inline", label: "Inline" },
        { value: "panel", label: "In a panel" },
      ],
    },
  ],
  defaults: { display: "panel" },
  code: (options) => [getComponentCode(options)],
  prompt: "Map a walk through Alfama",
}

const MODEL: Lesson<"model"> = {
  id: "model",
  name: "Your model",
  title: "Connect your model",
  lead: "Everything above runs on a controller. useAiSdkThread takes the AI SDK's useChat as it is. useLocalThread runs your own loop, and adapters turn coding agents' events into the same steps, so the UI never changes with the backend.",
  parts: [
    {
      name: "Thread",
      href: docs("thread", "#controllers"),
      role: "useAiSdkThread and useLocalThread",
    },
    {
      name: "Chain of Thought",
      href: docs("chain-of-thought", "#providers"),
      role: "Adapters for ACP, Claude Agent SDK, Codex",
    },
  ],
  options: [
    {
      id: "backend",
      label: "Backend",
      type: "choice",
      choices: [
        { value: "ai-sdk", label: "AI SDK" },
        { value: "local", label: "Your loop" },
        { value: "acp", label: "ACP" },
        { value: "claude", label: "Claude Agent SDK" },
        { value: "codex", label: "Codex SDK" },
      ],
    },
  ],
  defaults: { backend: "ai-sdk" },
  code: (options) => getModelCode(options),
  prompt: "What's the best day trip from Lisbon?",
}

const SHELL: Lesson<"shell"> = {
  id: "shell",
  name: "App Shell",
  title: "Put the chat in your app",
  lead: "The chat is one page of your app. App Shell lays it out: the sidebar lists the chats, the header names this one, the content holds the Thread, and a side panel shows details beside it. On a phone the sidebar and the panel become drawers.",
  parts: [
    {
      name: "App Shell",
      href: docs("app-shell"),
      role: "The frame: sidebar, header, content, panels",
    },
    {
      name: "App Nav",
      href: docs("app-nav"),
      role: "The chats, as the sidebar's rows",
    },
    {
      name: "Sidebar",
      href: docs("sidebar"),
      role: "The column App Nav sits in",
    },
  ],
  options: [],
  defaults: { panel: true },
  code: (options) => [getShellCode(options)],
}

export const LESSONS = [
  SHELL,
  THREAD,
  REPLY,
  COMPOSER,
  WORK,
  REQUEST,
  COMPONENT,
  MODEL,
] as const satisfies readonly AnyLesson[]

/** Every AI component, by the layer it sits at. */
export const COMPONENT_LAYERS: readonly {
  name: string
  description: string
  parts: readonly { name: string; href: string }[]
}[] = [
  {
    name: "The chat",
    description:
      "Start here. Thread composes everything below; Agent Chat is Thread on a coding agent.",
    parts: [
      { name: "Thread", href: docs("thread") },
      { name: "Agent Chat", href: docs("agent-chat") },
    ],
  },
  {
    name: "Its parts",
    description: "What Thread renders, to use alone or compose.",
    parts: [
      { name: "Message", href: docs("message") },
      { name: "Message Response", href: docs("message-response") },
      { name: "Message Actions", href: docs("message-actions") },
      { name: "Message Scroller", href: docs("message-scroller") },
      { name: "Chain of Thought", href: docs("chain-of-thought") },
      { name: "Chat Input", href: docs("chat-input") },
      { name: "Attachment", href: docs("attachment") },
      { name: "Model Picker", href: docs("model-picker") },
      { name: "Context Window", href: docs("context-window") },
      { name: "Bot Face", href: docs("bot-face") },
    ],
  },
  {
    name: "The steps",
    description: "What a reply's work is drawn with.",
    parts: [
      { name: "Reasoning", href: docs("reasoning") },
      { name: "Tool Call", href: docs("tool-call") },
      { name: "Tool Approval", href: docs("tool-approval") },
      { name: "File Diff", href: docs("file-diff") },
      { name: "Todo List", href: docs("todo-list") },
      { name: "Test Results", href: docs("test-results") },
      { name: "Citation", href: docs("citation") },
      { name: "Marker", href: docs("marker") },
    ],
  },
  {
    name: "Your UI",
    description: "Your app's own pieces, in the conversation.",
    parts: [
      { name: "Chat Component", href: docs("chat-component") },
      { name: "Artifact", href: docs("artifact") },
      { name: "Image Generation", href: docs("image-generation") },
      { name: "MCP App", href: docs("mcp-app") },
      { name: "Questionnaire", href: docs("questionnaire") },
    ],
  },
  {
    name: "The base",
    description: "Nothing about AI: lines for any work in progress.",
    parts: [{ name: "Trace", href: docs("trace") }],
  },
]
