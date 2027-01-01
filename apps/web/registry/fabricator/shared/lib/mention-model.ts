// Mentions in text: a sigil (@ for files, / for skills, $ for artifacts, #
// for cards) at the start, after a space or after an opening bracket or
// quote, then a name. Chat Input tints them while they're typed, Message
// draws them as chips once sent, and Markdown finds them in a reply, all with
// these rules, so a mention reads the same wherever it appears. No React and
// no DOM, so the website and React Native share it.

type MentionSegment = { text: string; sigil?: string }

/** The colour a mention takes: Chat Input's tint for its sigil. */
type MentionTone = "info" | "skill" | "warning" | "success" | "primary"

// What may come right before a sigil, and what may end a sentence after a
// name without being part of it.
const BEFORE_SIGIL = "\\s([{\"'“‘"
const TRAILING = /[.,;:!?)\]}"'”’]$/

const SIGIL_TONES: Record<string, MentionTone> = {
  "@": "info",
  "/": "skill",
  $: "warning",
  "#": "success",
}

const KIND_TONES: Record<string, MentionTone> = {
  file: "info",
  folder: "info",
  doc: "info",
  skill: "skill",
  command: "skill",
  artifact: "warning",
  card: "success",
}

function escapeForPattern(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
}

/** The token, then the token without each trailing punctuation mark in turn. */
function getCandidates(token: string, sigil: string) {
  const candidates = [token]
  let candidate = token
  while (TRAILING.test(candidate) && candidate.length > sigil.length + 1) {
    candidate = candidate.slice(0, -1)
    candidates.push(candidate)
  }
  return candidates
}

/**
 * Splits text into plain text and mentions. Without `isKnown`, a mention is
 * its sigil and the name up to the next space, less any punctuation that ends
 * the sentence. With it, the longest of those the predicate knows. An empty
 * sigil offers every word to the predicate, for names that have none, such as
 * a file path. `holdEnd` leaves a mention that runs to the end of the text as
 * text, for a reply that is still arriving: the next character decides where
 * its name ends. The segments join back into the text exactly, so an overlay
 * drawn from them lines up with it.
 */
function splitMentions(
  text: string,
  sigils: readonly string[],
  isKnown?: (mention: string) => boolean,
  holdEnd = false
): MentionSegment[] {
  // Longest sigil first, so "@@" wins over "@". Only the predicate can tell a
  // name with no sigil from any other word.
  const ordered = sigils
    .filter((sigil) => sigil !== "" || isKnown)
    .sort((a, b) => b.length - a.length)
  if (ordered.length === 0 || text === "") return [{ text }]
  const starts = ordered
    .map((sigil) => escapeForPattern(sigil) || `(?![${BEFORE_SIGIL}])`)
    .join("|")
  const pattern = new RegExp(`(^|[${BEFORE_SIGIL}])((?:${starts})[^\\s]+)`, "g")
  const segments: MentionSegment[] = []
  let cursor = 0
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const start = match.index + (match[1]?.length ?? 0)
    const token = match[2] ?? ""
    const sigil = ordered.find((candidate) => token.startsWith(candidate))
    if (sigil === undefined) continue
    const candidates = getCandidates(token, sigil)
    const mention = isKnown
      ? candidates.find((candidate) => isKnown(candidate))
      : candidates.at(-1)
    if (!mention || mention.length <= sigil.length) {
      // A word that names nothing may still hold a mention, as in "see(@a.ts)".
      if (sigil === "") pattern.lastIndex = start + 1
      continue
    }
    const end = start + mention.length
    if (holdEnd && end === text.length) continue
    if (start > cursor) segments.push({ text: text.slice(cursor, start) })
    segments.push({ text: mention, sigil })
    cursor = end
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor) })
  return segments.length > 0 ? segments : [{ text }]
}

/** The tint for a mention: its sigil's, then its kind's, then the primary role's. */
function getMentionTone({
  sigil,
  kind,
}: {
  sigil?: string
  kind?: string
}): MentionTone {
  if (sigil !== undefined) return SIGIL_TONES[sigil] ?? "primary"
  return (kind && KIND_TONES[kind]) || "primary"
}

/** A label's sigil and the name after it. A label without one stays whole. */
function getMentionName(
  label: string,
  sigils: readonly string[] = Object.keys(SIGIL_TONES)
): { sigil?: string; name: string } {
  const sigil = [...sigils]
    .sort((a, b) => b.length - a.length)
    .find(
      (candidate) =>
        label.startsWith(candidate) && label.length > candidate.length
    )
  return sigil ? { sigil, name: label.slice(sigil.length) } : { name: label }
}

export { getMentionName, getMentionTone, splitMentions }
export type { MentionSegment, MentionTone }
