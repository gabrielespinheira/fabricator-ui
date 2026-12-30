// The words that changed within a line, for File Diff and the Code Editor's
// diffs. Apart from File Diff's model, which brings Syntax Highlight's grammars.

/** A run of characters within a line, end exclusive. */
export type FileDiffRange = { start: number; end: number }

/** Lines longer than this skip word changes: the table grows with both. */
const WORD_DIFF_TOKEN_LIMIT = 240

/** Below this share of matching characters a line reads as rewritten. */
const WORD_DIFF_MIN_SHARED = 0.4

const WORD = /\w+|\s+|[^\w\s]/g

/**
 * The words that changed between two versions of a line: words, runs of
 * space and single marks compared by their longest common run. Neighbouring
 * changes join into one range and ranges never start or end on a space.
 * Null when the lines share too little for a word change to mean anything.
 */
export function diffWords(
  before: string,
  after: string
): { removed: FileDiffRange[]; added: FileDiffRange[] } | null {
  if (before === after) return { removed: [], added: [] }
  const a = before.match(WORD) ?? []
  const b = after.match(WORD) ?? []
  if (a.length > WORD_DIFF_TOKEN_LIMIT || b.length > WORD_DIFF_TOKEN_LIMIT) {
    return null
  }
  // lengths[i][j]: the longest common run of a[i..] and b[j..].
  const width = b.length + 1
  const lengths = new Uint16Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i * width + j] =
        a[i] === b[j]
          ? lengths[(i + 1) * width + j + 1]! + 1
          : Math.max(lengths[(i + 1) * width + j]!, lengths[i * width + j + 1]!)
    }
  }
  const keptA = new Array<boolean>(a.length).fill(false)
  const keptB = new Array<boolean>(b.length).fill(false)
  let shared = 0
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) {
      keptA[i] = true
      keptB[j] = true
      shared += a[i]!.length
      i++
      j++
    } else if (lengths[(i + 1) * width + j]! >= lengths[i * width + j + 1]!) {
      i++
    } else {
      j++
    }
  }
  if (shared / Math.max(before.length, after.length) < WORD_DIFF_MIN_SHARED) {
    return null
  }
  return { removed: toRanges(a, keptA), added: toRanges(b, keptB) }
}

/** Changed words to ranges, joined across the spaces between them. */
function toRanges(words: readonly string[], kept: readonly boolean[]) {
  const ranges: FileDiffRange[] = []
  let offset = 0
  let open: FileDiffRange | null = null
  words.forEach((word, index) => {
    const end = offset + word.length
    offset = end
    if (/^\s+$/.test(word)) return
    if (kept[index]) open = null
    else if (open) open.end = end
    else {
      open = { start: end - word.length, end }
      ranges.push(open)
    }
  })
  return ranges
}
