import {
  toArtifactMarkdown,
  toFileSlug,
  type AssistantArtifact,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-artifact-model"
import {
  getToolStepTitle,
  type ChainStep,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import {
  getReplySources,
  getThreadMessageText,
  getThreadPath,
  type ThreadNode,
  type ThreadTree,
} from "@/registry/bases/__base__/lib/thread-model"

// The assistant's chats as plain data: no React, no timers. Each chat keeps
// its conversation as a Thread tree, so retries and edits keep their
// versions; everything here reads the branch shown.

/** The data step a reply's chart and table arrive in. */
export const ARTIFACT_STEP = "artifact"

/** The data step a reply that needs a sign-in waits on. */
export const SIGN_IN_STEP = "sign_in"

export type AssistantSignIn = {
  /** The service to connect: "Gartner". */
  service: string
  /** What the reply couldn't open: "Gartner's SaaS growth report". */
  title: string
  /** Why: "Needs a sign-in". */
  detail: string
}

export type AssistantSource = {
  title: string
  domain: string
  url: string
}

export type AssistantChat = {
  id: string
  title: string
  updatedAt: string
  isPinned: boolean
  tree: ThreadTree
}

/** The branch a chat shows, oldest first. */
export function getChatMessages(chat: { tree: ThreadTree }) {
  return getThreadPath(chat.tree)
}

function flatten(steps: readonly ChainStep[]): ChainStep[] {
  return steps.flatMap((step) =>
    step.type === "tool" && step.steps ? [step, ...flatten(step.steps)] : [step]
  )
}

function getArtifactSteps(message: ThreadNode) {
  if (message.role !== "assistant") return []
  return flatten(message.run.steps).flatMap((step) =>
    step.type === "data" && step.name === ARTIFACT_STEP
      ? [step.data as AssistantArtifact]
      : []
  )
}

/** The artifacts of a conversation, oldest first. */
export function getChatArtifacts(messages: readonly ThreadNode[]) {
  return messages.flatMap(getArtifactSteps)
}

function getDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

/** The pages a reply used, each once, with the site they came from. */
export function getAssistantSources(message: ThreadNode): AssistantSource[] {
  if (message.role !== "assistant") return []
  return getReplySources(message.run).flatMap((source) =>
    source.url
      ? [
          {
            title: source.title,
            domain: getDomain(source.url),
            url: source.url,
          },
        ]
      : []
  )
}

/** A reply cut into words, each with the spacing after it, to stream. */
export function splitIntoChunks(text: string) {
  return text.match(/^\s+|\S+\s*/g) ?? []
}

const TITLE_LENGTH = 40

/** A new chat's name, from the first thing the person asked. */
export function getChatTitle(text: string) {
  // split always returns at least one part.
  const [first = ""] = text.trim().split(/[.?!\n]/)
  const sentence = first.replace(/\s+/g, " ").trim()
  if (!sentence) return "New chat"
  if (sentence.length <= TITLE_LENGTH) return sentence

  const words: string[] = []
  for (const word of sentence.split(" ")) {
    if ([...words, word].join(" ").length > TITLE_LENGTH) break
    words.push(word)
  }
  return `${words.join(" ")}…`
}

const DAY = 24 * 60 * 60 * 1000

const RECENCY = [
  { id: "today", label: "Today", maxDays: 0 },
  { id: "yesterday", label: "Yesterday", maxDays: 1 },
  { id: "week", label: "Previous 7 days", maxDays: 7 },
  { id: "older", label: "Older", maxDays: Infinity },
] as const

function getDay(date: Date) {
  return Math.floor(date.getTime() / DAY)
}

function sortByRecency<T extends { updatedAt: string }>(chats: readonly T[]) {
  return chats.toSorted(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
  )
}

/**
 * Chats under Pinned, Today, Yesterday, Previous 7 days and Older, newest
 * first. Days are UTC days, so the server and the browser agree.
 */
export function groupAssistantChats<
  T extends { updatedAt: string; isPinned: boolean },
>(chats: readonly T[], now: Date) {
  const sorted = sortByRecency(chats)
  const recent = sorted.filter((chat) => !chat.isPinned)
  const today = getDay(now)
  const daysAgo = (chat: T) => today - getDay(new Date(chat.updatedAt))

  return [
    {
      id: "pinned",
      label: "Pinned",
      chats: sorted.filter((chat) => chat.isPinned),
    },
    ...RECENCY.map((group, index) => {
      const after = RECENCY[index - 1]?.maxDays ?? -Infinity
      return {
        id: group.id,
        label: group.label,
        chats: recent.filter((chat) => {
          const days = daysAgo(chat)
          return days > after && days <= group.maxDays
        }),
      }
    }),
  ].filter((group) => group.chats.length > 0)
}

function normalizeSearch(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}

/** The line a search found, without its Markdown. */
function getSnippet(messages: readonly ThreadNode[], word: string) {
  for (const message of messages) {
    const line = getThreadMessageText(message)
      .split("\n")
      .find((entry) => normalizeSearch(entry).includes(word))
    if (line) return line.replace(/[*#`|]|^[-\d]+[.\s]+/g, "").trim()
  }
  return null
}

/**
 * Chats that hold every word typed, in the title or the conversation. Titles
 * come first; a match inside a chat brings the line it was found in.
 */
export function searchAssistantChats(
  chats: readonly AssistantChat[],
  query: string
) {
  const sorted = sortByRecency(chats)
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean)
  const [firstWord] = words
  if (!firstWord) return sorted.map((chat) => ({ chat, snippet: null }))

  const inTitle: { chat: AssistantChat; snippet: string | null }[] = []
  const inMessages: { chat: AssistantChat; snippet: string | null }[] = []
  for (const chat of sorted) {
    const title = normalizeSearch(chat.title)
    if (words.every((word) => title.includes(word))) {
      inTitle.push({ chat, snippet: null })
      continue
    }
    const messages = getChatMessages(chat)
    const text = normalizeSearch(
      [chat.title, ...messages.map(getThreadMessageText)].join("\n")
    )
    if (!words.every((word) => text.includes(word))) continue
    const bodyWord = words.find((word) => !title.includes(word)) ?? firstWord
    inMessages.push({ chat, snippet: getSnippet(messages, bodyWord) })
  }
  return [...inTitle, ...inMessages]
}

/** "48 KB" for an attachment's size. */
export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatStep(step: ChainStep) {
  if (step.type === "tool") {
    const title = getToolStepTitle(step)
    return step.status === "cancelled" ? `_${title}: stopped_` : `_${title}_`
  }
  if (step.type === "data" && step.name === ARTIFACT_STEP) {
    return toArtifactMarkdown(step.data as AssistantArtifact)
  }
  if (step.type === "message" && step.phase === "answer") {
    return step.text.trim()
  }
  return null
}

/** The conversation as a Markdown document, for exporting. */
export function formatChatAsMarkdown(
  title: string,
  messages: readonly ThreadNode[]
) {
  const sections = [`# ${title}`]
  for (const message of messages) {
    if (message.role === "assistant") {
      sections.push(
        "## Assistant",
        ...message.run.steps.flatMap((step) => formatStep(step) ?? [])
      )
      continue
    }
    if (message.role !== "user") continue
    sections.push("## You", message.text)
    if (message.attachments?.length) {
      sections.push(
        `Attached: ${message.attachments.map(({ name }) => name).join(", ")}`
      )
    }
  }
  return `${sections.join("\n\n")}\n`
}

/** "q3-revenue-analysis.md" for "Q3 revenue: analysis!". */
export function toMarkdownFileName(title: string) {
  return `${toFileSlug(title) || "chat"}.md`
}
