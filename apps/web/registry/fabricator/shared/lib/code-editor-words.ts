// The file's own words, offered as you type. The nearest ones first and no more
// than are useful, so a word starts as fast in a long file as in a short one.

import type {
  CompletionContext,
  CompletionResult,
  CompletionSource,
} from "@codemirror/autocomplete"
import type { Text } from "@codemirror/state"

/** Words offered at most: each is compared with what's typed on every key. */
const WORD_LIMIT = 2000
/** Characters looked through at most, where a file says little that's new. */
const TEXT_LIMIT = 400_000

/** The text is a tree of short pieces, and an edit makes only a few of them new. */
const wordsOf = new WeakMap<
  Text,
  { source: string; words: readonly string[] }
>()

function readWords(piece: Text, pattern: RegExp) {
  const known = wordsOf.get(piece)
  if (known?.source === pattern.source) return known.words
  const words = [...new Set(piece.toString().match(pattern))]
  wordsOf.set(piece, { source: pattern.source, words })
  return words
}

/** The pieces of a text from the one at `from` on, or from there back. */
function* readPieces(
  text: Text,
  from: number,
  step: 1 | -1
): Generator<Text, void> {
  if (!text.children) {
    yield text
    return
  }
  let edge = step === 1 ? 0 : text.length
  for (const piece of step === 1
    ? text.children
    : [...text.children].reverse()) {
    const start = step === 1 ? edge : edge - piece.length
    if (step === 1 ? edge + piece.length >= from : start <= from) {
      yield* readPieces(piece, from - start, step)
    }
    edge += step * (piece.length + 1)
  }
}

/** The words around a place, the nearest first. */
function findNearWords(doc: Text, at: number, pattern: RegExp) {
  const found = new Set<string>()
  const sides = [readPieces(doc, at, 1), readPieces(doc, at, -1)]
  let left = TEXT_LIMIT
  while (sides.length > 0 && left > 0) {
    for (const side of [...sides]) {
      const { value: piece } = side.next()
      if (!piece) {
        sides.splice(sides.indexOf(side), 1)
        continue
      }
      left -= piece.length
      // One line of everything, as a bundler writes it, has no words to offer.
      if (piece.length > TEXT_LIMIT / 4) continue
      for (const word of readWords(piece, pattern)) {
        found.add(word)
        if (found.size >= WORD_LIMIT) return found
      }
    }
  }
  return found
}

/** The file's words, without the one being typed and what the language offers. */
async function completeWords(
  context: CompletionContext
): Promise<CompletionResult | null> {
  const { state, pos } = context
  const [extra = ""] = state.languageDataAt<string>("wordChars", pos)
  const letters = `[\\p{Alphabetic}\\p{Number}_${extra.replace(/[\]\-\\]/g, "\\$&")}]+`
  const typed = context.matchBefore(new RegExp(`${letters}$`, "u"))
  if (!typed && !context.explicit) return null
  const from = typed?.from ?? pos
  const words = findNearWords(state.doc, pos, new RegExp(letters, "gu"))
  if (typed) words.delete(typed.text)
  const sources = state.languageDataAt<
    CompletionSource | readonly { label: string }[]
  >("autocomplete", pos)
  for (const source of sources) {
    if (source === completeWords) continue
    const found =
      typeof source === "function"
        ? await source(context)
        : { options: source as readonly { label: string }[] }
    for (const { label } of found?.options ?? []) words.delete(label)
  }
  if (words.size === 0) return null
  return {
    from,
    options: Array.from(words, (label) => ({ type: "text", label })),
    validFor: new RegExp(`^${letters}$`, "u"),
  }
}

export { completeWords, findNearWords }
