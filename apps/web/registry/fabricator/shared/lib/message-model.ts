// What Message decides without drawing anything: which parts of a sent text
// are mentions, and whether a long one folds. No React and no DOM, so the
// website and React Native share it.

import {
  getMentionName,
  getMentionTone,
  type MentionTone,
  splitMentions,
} from "./mention-model"

/**
 * A piece of a sent message: Chat Input's `onSubmit` parts have this shape,
 * so they can be stored and drawn as they are.
 */
type MessageTextPart =
  | { type: "text"; text: string }
  | { type: "mention"; label: string; kind?: string; id?: string }

/** A mention as Message draws it. */
type MessageMentionData = {
  /** As written, with its sigil: "@checkout.ts". */
  label: string
  sigil?: string
  /** The label without its sigil. */
  name: string
  /** What it is, such as `file`, `skill` or `person`, when the part says. */
  kind?: string
  id?: string
  tone: MentionTone
}

type MessageTextSegment =
  | { type: "text"; text: string }
  | { type: "mention"; mention: MessageMentionData }

/** Lines a sent message shows before it folds. */
const MESSAGE_TEXT_MAX_LINES = 12

function toMention(
  label: string,
  sigils: readonly string[] | undefined,
  kind?: string,
  id?: string
): MessageMentionData {
  const { sigil, name } = getMentionName(label, sigils)
  return {
    label,
    ...(sigil !== undefined && { sigil }),
    name,
    ...(kind !== undefined && { kind }),
    ...(id !== undefined && { id }),
    tone: getMentionTone({ sigil, kind }),
  }
}

function pushText(segments: MessageTextSegment[], text: string) {
  if (text === "") return
  const last = segments.at(-1)
  if (last?.type === "text") last.text += text
  else segments.push({ type: "text", text })
}

/**
 * A sent message as text and mentions: Chat Input's parts when there are
 * some, and mentions found by sigil in the text (all of it, or the parts'
 * text) with the composer's rules.
 */
function getMessageTextSegments({
  text,
  parts,
  mentions,
  isKnownMention,
}: {
  text?: string
  parts?: readonly MessageTextPart[]
  mentions?: readonly string[]
  isKnownMention?: (mention: string) => boolean
}): MessageTextSegment[] {
  const segments: MessageTextSegment[] = []
  const addText = (value: string) => {
    if (!mentions?.length) return pushText(segments, value)
    for (const segment of splitMentions(value, mentions, isKnownMention)) {
      if (segment.sigil === undefined) pushText(segments, segment.text)
      else
        segments.push({
          type: "mention",
          mention: toMention(segment.text, [segment.sigil]),
        })
    }
  }
  if (parts) {
    for (const part of parts) {
      if (part.type === "text") addText(part.text)
      else
        segments.push({
          type: "mention",
          mention: toMention(part.label, undefined, part.kind, part.id),
        })
    }
  } else {
    addText(text ?? "")
  }
  return segments
}

/**
 * Whether the text's own line breaks already pass the limit. A pasted log then
 * folds from its first drawing; text that only wraps has to be measured.
 */
function hasMoreLines(
  segments: readonly MessageTextSegment[],
  maxLines: number
) {
  const text = segments
    .map((segment) =>
      segment.type === "text" ? segment.text : segment.mention.label
    )
    .join("")
  return text.trimEnd().split("\n").length > maxLines
}

/** Whether text clamped to a height holds more than it shows. */
function isMessageTextClipped(scrollHeight: number, clientHeight: number) {
  return scrollHeight - clientHeight > 1
}

export {
  getMessageTextSegments,
  hasMoreLines,
  isMessageTextClipped,
  MESSAGE_TEXT_MAX_LINES,
}
export type { MessageMentionData, MessageTextPart, MessageTextSegment }
