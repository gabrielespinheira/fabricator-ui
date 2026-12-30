// Mentions picked into a draft, kept as plain text in the field. A picked
// mention is its label, such as "@checkout.ts", at a word boundary; this
// model finds those labels again on every edit, so the field stays a plain
// textarea (input methods, paste, undo and screen readers keep working)
// while the composer treats each label as one piece and sends it as a
// structured part.

/** A mention picked into the draft: what its label in the text refers to. */
type ChatInputMention = {
  /** The text in the draft, with its sigil: "@checkout.ts". */
  label: string
  /** What it is, such as `file`, `doc`, `person` or `tool`. */
  kind: string
  id: string
}

type ChatInputTextPart = { type: "text"; text: string }

type ChatInputMentionPart = {
  type: "mention"
  kind: string
  id: string
  label: string
  /** Where the label sits in the draft. */
  start: number
  end: number
}

type ChatInputPart = ChatInputTextPart | ChatInputMentionPart

const BEFORE_MENTION = /\s|[(["'“‘]/
const AFTER_MENTION = /[\s.,;:!?)\]"'”’]/

function isBoundary(text: string, start: number, end: number) {
  const before = start === 0 || BEFORE_MENTION.test(text[start - 1] ?? "")
  const after = end === text.length || AFTER_MENTION.test(text[end] ?? "")
  return before && after
}

/** Every mention label in the text, left to right, the longest where two start together. */
function findChatInputMentions(
  text: string,
  mentions: readonly ChatInputMention[]
): ChatInputMentionPart[] {
  const byLength = [...mentions].sort((a, b) => b.label.length - a.label.length)
  const found: ChatInputMentionPart[] = []
  let index = 0
  while (index < text.length) {
    const mention = byLength.find(
      (candidate) =>
        text.startsWith(candidate.label, index) &&
        isBoundary(text, index, index + candidate.label.length)
    )
    if (!mention) {
      index += 1
      continue
    }
    const end = index + mention.label.length
    found.push({
      type: "mention",
      kind: mention.kind,
      id: mention.id,
      label: mention.label,
      start: index,
      end,
    })
    index = end
  }
  return found
}

/** The draft as text and mention parts, ready for a message's data parts. */
function splitChatInputParts(
  text: string,
  mentions: readonly ChatInputMention[]
): ChatInputPart[] {
  const parts: ChatInputPart[] = []
  let cursor = 0
  for (const mention of findChatInputMentions(text, mentions)) {
    if (mention.start > cursor)
      parts.push({ type: "text", text: text.slice(cursor, mention.start) })
    parts.push(mention)
    cursor = mention.end
  }
  if (cursor < text.length)
    parts.push({ type: "text", text: text.slice(cursor) })
  return parts
}

/** The draft's text: what the field shows for some parts. */
function getChatInputPartsText(
  parts: readonly ({ type: "text"; text: string } | { label: string })[]
) {
  return parts.map((part) => ("text" in part ? part.text : part.label)).join("")
}

// A stored draft writes a mention as a link, `[@checkout.ts](mention:file/1)`,
// so it is still words to read, to search and to send to a model. What the
// person typed is escaped only where it would read as one.
const STORED_MENTION =
  /\[((?:[^[\]\\]|\\.)*)\]\(mention:([^/()\s]+)\/([^()\s]*)\)/g

const escapeLabel = (label: string) => label.replace(/[[\]\\]/g, "\\$&")
// Parentheses would end the link; `encodeURIComponent` leaves them.
const encodeId = (id: string) =>
  encodeURIComponent(id).replace(
    /[()]/g,
    (sign) => `%${sign.charCodeAt(0).toString(16)}`
  )

/** A draft as text that keeps its mentions, to store or to queue. */
function serializeChatInputParts(
  parts: readonly (
    ChatInputTextPart | Omit<ChatInputMentionPart, "start" | "end">
  )[]
) {
  return parts
    .map((part) =>
      part.type === "text"
        ? part.text.replace(/\](\\*)\(mention:/g, "]$1\\(mention:")
        : `[${escapeLabel(part.label)}](mention:${encodeId(part.kind)}/${encodeId(part.id)})`
    )
    .join("")
}

/** The parts of a stored draft, with each mention's place in its text. */
function parseChatInputParts(stored: string): ChatInputPart[] {
  const parts: ChatInputPart[] = []
  let length = 0
  let from = 0
  const addText = (text: string) => {
    if (!text) return
    const typed = text.replace(/\](\\*)\\\(mention:/g, "]$1(mention:")
    parts.push({ type: "text", text: typed })
    length += typed.length
  }
  for (const match of stored.matchAll(STORED_MENTION)) {
    const [whole, name = "", kind = "", id = ""] = match
    let mention: ChatInputMention
    try {
      mention = {
        label: name.replace(/\\(.)/g, "$1"),
        kind: decodeURIComponent(kind),
        id: decodeURIComponent(id),
      }
    } catch {
      // Not one this wrote: it stays the text it is.
      continue
    }
    addText(stored.slice(from, match.index))
    parts.push({
      type: "mention",
      ...mention,
      start: length,
      end: length + mention.label.length,
    })
    length += mention.label.length
    from = match.index + whole.length
  }
  addText(stored.slice(from))
  return parts
}

/** The mention right before the caret (Backspace) or right after it (Delete). */
function findChatInputMentionAt(
  text: string,
  caret: number,
  mentions: readonly ChatInputMention[],
  direction: "backward" | "forward"
) {
  return (
    findChatInputMentions(text, mentions).find((mention) =>
      direction === "backward" ? mention.end === caret : mention.start === caret
    ) ?? null
  )
}

/**
 * A caret that landed inside a mention, moved to the edge it was heading
 * for: the end when it moved right, the start when it moved left.
 */
function snapChatInputCaret(
  text: string,
  caret: number,
  previous: number,
  mentions: readonly ChatInputMention[]
) {
  const inside = findChatInputMentions(text, mentions).find(
    (mention) => caret > mention.start && caret < mention.end
  )
  if (!inside) return caret
  return caret > previous ? inside.end : inside.start
}

/**
 * After a deletion that cut into a mention (a phone's backspace, a cut
 * through its middle), the draft with the whole mention gone instead. Null
 * when the edit left every mention whole.
 */
function removeChatInputMentionCut(
  previous: string,
  next: string,
  mentions: readonly ChatInputMention[]
) {
  if (next.length >= previous.length) return null
  let prefix = 0
  while (prefix < next.length && previous[prefix] === next[prefix]) prefix += 1
  let suffix = 0
  while (
    suffix < next.length - prefix &&
    previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]
  )
    suffix += 1
  if (prefix + suffix !== next.length) return null
  const cutStart = prefix
  const cutEnd = previous.length - suffix
  const cut = findChatInputMentions(previous, mentions).filter(
    (mention) =>
      mention.start < cutEnd &&
      mention.end > cutStart &&
      !(mention.start >= cutStart && mention.end <= cutEnd)
  )
  if (cut.length === 0) return null
  const start = Math.min(cutStart, ...cut.map((mention) => mention.start))
  const end = Math.max(cutEnd, ...cut.map((mention) => mention.end))
  return { text: previous.slice(0, start) + previous.slice(end), caret: start }
}

/** An item that can be a folder: `items` holds what's inside it. */
type ChatInputFolderItem<Item> = { value: string; items?: readonly Item[] }

/** The items inside the folders a path names, and the path as "src/payments/". */
function getChatInputFolder<Item extends ChatInputFolderItem<Item>>(
  items: readonly Item[],
  path: readonly string[]
): { label: string | null; items: readonly Item[] } {
  let current = items
  const walked: string[] = []
  for (const name of path) {
    const folder = current.find((item) => item.value === name && item.items)
    if (!folder?.items) break
    current = folder.items
    walked.push(name)
  }
  return {
    label: walked.length > 0 ? `${walked.join("/")}/` : null,
    items: current,
  }
}

export {
  findChatInputMentionAt,
  findChatInputMentions,
  getChatInputFolder,
  getChatInputPartsText,
  parseChatInputParts,
  removeChatInputMentionCut,
  serializeChatInputParts,
  snapChatInputCaret,
  splitChatInputParts,
  type ChatInputFolderItem,
  type ChatInputMention,
  type ChatInputMentionPart,
  type ChatInputPart,
  type ChatInputTextPart,
}
