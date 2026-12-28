import type { LessonId } from "./lessons"
import { PASTED_ITINERARY } from "./runs"

// The parts of the AI app on /ai, read from the live page by their
// data-slot. Each names the JSX you'd write, what it does there, its docs and
// the lesson whose props and code the inspector shows for it. Slots not here
// (a part's own pieces, such as a tool call's icon) select their nearest
// listed ancestor.

export type AnatomyPart = {
  /** The JSX name, as you'd write it. */
  name: string
  /** What it does in this app. */
  role: string
  /** Its docs page. */
  href: string
  lesson: LessonId
  /** Outlined and named all at once while inspecting. */
  isLandmark?: boolean
  /** What tells one apart from its siblings in the structure. */
  hint?: "text" | "label"
}

const docs = (name: string, hash = "") => `/docs/components/${name}${hash}`

export const ANATOMY: Readonly<Record<string, AnatomyPart>> = {
  // The app around the chat.
  "app-shell": {
    name: "AppShell",
    role: "The app's frame: sidebar, header, content and panels",
    href: docs("app-shell"),
    lesson: "shell",
  },
  sidebar: {
    name: "Sidebar",
    role: "The column that lists the chats; a drawer on phones",
    href: docs("sidebar"),
    lesson: "shell",
  },
  "app-nav": {
    name: "AppNav",
    role: "The chats as rows, from data",
    href: docs("app-nav"),
    lesson: "shell",
  },
  "sidebar-inset": {
    name: "AppShellMain",
    role: "The main column, beside the sidebar",
    href: docs("app-shell"),
    lesson: "shell",
  },
  "app-shell-header": {
    name: "AppShellHeader",
    role: "The chat's title, and the toggle for the side panel",
    href: "/docs/app-shell/header",
    lesson: "shell",
    isLandmark: true,
  },
  "app-shell-content": {
    name: "AppShellContent",
    role: "The page's body; here, all of it is the Thread",
    href: "/docs/app-shell/main#content",
    lesson: "shell",
  },
  "app-shell-panel": {
    name: "AppShellPanel",
    role: "A side column; here, this inspector",
    href: "/docs/app-shell/panel",
    lesson: "shell",
  },

  // The chat.
  thread: {
    name: "Thread",
    role: "The whole chat, run by a controller",
    href: docs("thread"),
    lesson: "thread",
  },
  "message-scroller": {
    name: "ThreadViewport",
    role: "Scrolls the transcript; ThreadMessages draws each message in it",
    href: docs("message-scroller"),
    lesson: "thread",
  },
  "thread-empty": {
    name: "ThreadEmpty",
    role: "The greeting, before the first message",
    href: docs("thread"),
    lesson: "thread",
    isLandmark: true,
  },
  "thread-suggestions": {
    name: "ThreadSuggestions",
    role: "Starters that send when picked",
    href: docs("thread"),
    lesson: "thread",
  },
  "thread-user-message": {
    name: "ThreadUserMessage",
    role: "What the person sent, as a Message bubble",
    href: docs("message"),
    lesson: "thread",
    isLandmark: true,
    hint: "text",
  },
  "message-text": {
    name: "MessageText",
    role: "The person's text; past a few lines it folds, with Show more",
    href: docs("message"),
    lesson: "thread",
  },
  "thread-assistant-message": {
    name: "ThreadAssistantMessage",
    role: "One reply: its work, its answer and its actions",
    href: docs("message"),
    lesson: "reply",
  },
  "thread-author": {
    name: "ThreadAuthor",
    role: "The assistant's face and name",
    href: docs("bot-face"),
    lesson: "reply",
  },

  // A reply.
  "chain-of-thought": {
    name: "ChainOfThought",
    role: "The reply's work, a line for each piece, folded once you move on",
    href: docs("chain-of-thought"),
    lesson: "work",
    isLandmark: true,
  },
  "chain-of-thought-message": {
    name: "ChainOfThoughtMessage",
    role: "Narration: what the agent says between steps",
    href: docs("chain-of-thought"),
    lesson: "work",
    hint: "text",
  },
  "chain-of-thought-sources": {
    name: "ChainOfThoughtSources",
    role: "The pages the reply read",
    href: docs("citation"),
    lesson: "reply",
  },
  reasoning: {
    name: "Reasoning",
    role: "The model's thinking, folded to how long it took",
    href: docs("reasoning"),
    lesson: "reply",
  },
  "tool-call": {
    name: "ToolCall",
    role: "One call: what it did, its input and output",
    href: docs("tool-call"),
    lesson: "work",
    hint: "text",
  },
  "file-diff": {
    name: "FileDiff",
    role: "What an edit changed",
    href: docs("file-diff"),
    lesson: "work",
  },
  "todo-list": {
    name: "TodoList",
    role: "The agent's plan, ticking off",
    href: docs("todo-list"),
    lesson: "work",
  },
  "message-response": {
    name: "MessageResponse",
    role: "The answer, as streaming Markdown",
    href: docs("message-response"),
    lesson: "reply",
    isLandmark: true,
  },
  "citation-group": {
    name: "CitationGroup",
    role: "A [1] mark that opens the source it cites",
    href: docs("citation"),
    lesson: "reply",
  },
  "message-actions": {
    name: "MessageActions",
    role: "Copy, retry and feedback, under a finished reply",
    href: docs("message-actions"),
    lesson: "reply",
  },

  // Requests.
  "thread-request": {
    name: "ThreadRequest",
    role: "A request, waiting at the end of the reply",
    href: docs("thread"),
    lesson: "request",
    isLandmark: true,
  },
  "tool-approval": {
    name: "ToolApproval",
    role: "Allow once, always, or deny a step",
    href: docs("tool-approval"),
    lesson: "request",
  },
  questionnaire: {
    name: "Questionnaire",
    role: "askUser's question, with choices",
    href: docs("questionnaire"),
    lesson: "request",
  },

  // Your UI.
  "chat-component": {
    name: "ChatComponent",
    role: "Your component, rendered for the model's call",
    href: docs("chat-component"),
    lesson: "component",
  },
  artifact: {
    name: "Artifact",
    role: "The frame your component draws in",
    href: docs("artifact"),
    lesson: "component",
    isLandmark: true,
  },
  "thread-panel": {
    name: "ThreadPanel",
    role: "Where a component opens beside the chat",
    href: docs("thread"),
    lesson: "component",
  },

  // The composer.
  "thread-composer": {
    name: "ThreadComposer",
    role: "Docks the composer and wires it to the thread",
    href: docs("thread"),
    lesson: "composer",
  },
  "thread-activity": {
    name: "ThreadActivity",
    role: "What's happening now: the plan's task, a request or the queue",
    href: docs("thread", "#whats-happening-now"),
    lesson: "composer",
  },
  "chat-input": {
    name: "ChatInput",
    role: "The composer: field, tools and actions",
    href: docs("chat-input"),
    lesson: "composer",
    isLandmark: true,
  },
  "chat-input-attachments": {
    name: "ChatInputAttachments",
    role: "Files waiting to send",
    href: docs("attachment"),
    lesson: "composer",
  },
  "chat-input-textarea": {
    name: "ChatInputTextarea",
    role: "The field; it grows with what you write",
    href: docs("chat-input"),
    lesson: "composer",
  },
  "chat-input-tools": {
    name: "ChatInputTools",
    role: "Buttons at the start of the footer",
    href: docs("chat-input"),
    lesson: "composer",
  },
  "chat-input-actions": {
    name: "ChatInputActions",
    role: "Buttons at the end, by send",
    href: docs("chat-input"),
    lesson: "composer",
  },
  "chat-input-button": {
    name: "ChatInputButton",
    role: "One of your composer's buttons",
    href: docs("chat-input", "#chatinputbutton"),
    lesson: "composer",
    hint: "label",
  },
  "chat-input-context-meter": {
    name: "ChatInputContextMeter",
    role: "How full the model's context is",
    href: docs("context-window"),
    lesson: "composer",
  },
  "model-picker-trigger": {
    name: "ModelPicker",
    role: "Opens the model and its effort, in a Popover",
    href: docs("model-picker"),
    lesson: "composer",
  },
  "chat-input-submit": {
    name: "ChatInputSubmit",
    role: "Send, or Stop while a reply runs",
    href: docs("chat-input", "#chatinputsubmit"),
    lesson: "composer",
  },
}

/** The part a slot names, if it's one the inspector lists. */
export function getAnatomyPart(slot: string | null | undefined) {
  return slot ? ANATOMY[slot] : undefined
}

export const ANATOMY_SELECTOR = Object.keys(ANATOMY)
  .map((slot) => `[data-slot="${slot}"]`)
  .join(",")

export type ScenarioId =
  | "new"
  | "quick"
  | "stay"
  | "guide"
  | "review"
  | "trip"
  | "day-trip"
  | "museum"
  | "dinner"
  | "flight"
  | "walk"
  | "hotels"
  | "weather"

export type ScenarioGroup = "Conversations" | "Agent work" | "Your UI"

/** The app's chats. Each plays a run that shows a lesson's parts. */
export const SCENARIOS: readonly {
  id: ScenarioId
  title: string
  lesson: LessonId
  group?: ScenarioGroup
  prompt?: string
}[] = [
  { id: "new", title: "New chat", lesson: "thread" },
  {
    id: "quick",
    title: "Do I need cash?",
    lesson: "thread",
    group: "Conversations",
    prompt: "Do I need cash in Lisbon?",
  },
  {
    id: "stay",
    title: "Where to stay",
    lesson: "reply",
    group: "Conversations",
    prompt: "Where should I stay in Lisbon?",
  },
  {
    id: "guide",
    title: "Three-day guide",
    lesson: "reply",
    group: "Conversations",
    prompt: "Write me a three-day guide to Lisbon",
  },
  {
    id: "review",
    title: "Check my itinerary",
    lesson: "thread",
    group: "Conversations",
    prompt: PASTED_ITINERARY,
  },
  {
    id: "trip",
    title: "Planning the trip",
    lesson: "thread",
    group: "Conversations",
    prompt: "Put it all into one plan",
  },
  {
    id: "day-trip",
    title: "Best day trip",
    lesson: "model",
    group: "Conversations",
    prompt: "What's the best day trip from Lisbon?",
  },
  {
    id: "museum",
    title: "Fix the museum day",
    lesson: "work",
    group: "Agent work",
    prompt: "Fix the museum day in my itinerary",
  },
  {
    id: "dinner",
    title: "Book dinner",
    lesson: "request",
    group: "Agent work",
    prompt: "Book dinner for my first night",
  },
  {
    id: "flight",
    title: "Is my flight on time?",
    lesson: "work",
    group: "Agent work",
    prompt: "Is TP 1351 on time on Friday?",
  },
  {
    id: "walk",
    title: "Walk through Alfama",
    lesson: "component",
    group: "Your UI",
    prompt: "Map a walk through Alfama",
  },
  {
    id: "hotels",
    title: "Pick a hotel",
    lesson: "component",
    group: "Your UI",
    prompt: "Show me hotels near the centre",
  },
  {
    id: "weather",
    title: "Weather this week",
    lesson: "component",
    group: "Your UI",
    prompt: "What's the weather while we're there?",
  },
]

/** The chat that shows a lesson's parts. */
export function getLessonScenario(lesson: LessonId) {
  return SCENARIOS.find((scenario) => scenario.lesson === lesson)
}

export type AnatomyNode = {
  key: string
  slot: string
  part: AnatomyPart
  element: Element
  hint?: string
  children: AnatomyNode[]
}

function getHint(part: AnatomyPart, element: Element) {
  const text =
    part.hint === "label"
      ? element.getAttribute("aria-label")
      : part.hint === "text"
        ? element.textContent
        : null
  const clean = text?.replace(/\s+/g, " ").trim()
  if (!clean) return undefined
  return clean.length > 36 ? `${clean.slice(0, 35)}…` : clean
}

function isHidden(element: Element) {
  return (
    typeof element.getClientRects === "function" &&
    element.getClientRects().length === 0
  )
}

/**
 * The listed parts under `root`, nested as the page nests them. Elements
 * inside `skip` (the inspector itself) stay out.
 */
export function readAnatomy(root: Element, skip?: Element | null) {
  const roots: AnatomyNode[] = []
  const stack: AnatomyNode[] = []
  const counts = new Map<string, number>()
  const elements = [
    ...(root.matches(ANATOMY_SELECTOR) ? [root] : []),
    ...root.querySelectorAll(ANATOMY_SELECTOR),
  ]
  for (const element of elements) {
    if (skip && skip !== element && skip.contains(element)) continue
    // Parts hidden at this width (a phone-only header) aren't on screen.
    if (isHidden(element)) continue
    const slot = element.getAttribute("data-slot")!
    const part = ANATOMY[slot]
    const index = counts.get(slot) ?? 0
    counts.set(slot, index + 1)
    const node: AnatomyNode = {
      key: `${slot}:${index}`,
      slot,
      part,
      element,
      hint: getHint(part, element),
      children: [],
    }
    while (stack.length > 0 && !stack.at(-1)!.element.contains(element)) {
      stack.pop()
    }
    const parent = stack.at(-1)
    if (parent) parent.children.push(node)
    else roots.push(node)
    stack.push(node)
  }
  return roots
}

/** The listed part an element belongs to: itself or its nearest ancestor. */
export function findAnatomyElement(target: EventTarget | null) {
  if (!(target instanceof Element)) return null
  return target.closest(ANATOMY_SELECTOR)
}

/** The listed ancestors of an element, outermost first. */
export function getAnatomyPath(element: Element, root: Element) {
  const path: Element[] = []
  let current: Element | null = element
  while (current && root.contains(current)) {
    if (current.matches(ANATOMY_SELECTOR)) path.unshift(current)
    current = current.parentElement
  }
  return path
}
