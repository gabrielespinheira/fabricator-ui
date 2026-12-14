// File Diff's model: a unified patch in, numbered lines out, plus the counts,
// the five-square share, folded unchanged runs, split rows, the tokens each
// line is coloured with and the words that changed within a line. No DOM and no React, so the website and React Native
// read a patch the same way. It reads a patch as it streams: a hunk cut off
// half way keeps the lines it has.

import { highlightCode, type SyntaxToken } from "./syntax-highlight-model"

export type FileDiffLineKind = "context" | "added" | "removed" | "hunk"

export type FileDiffLine = {
  kind: FileDiffLineKind
  content: string
  /** The line's number before the edit; unset on added lines and hunks. */
  oldNumber?: number
  /** The line's number after the edit; unset on removed lines and hunks. */
  newNumber?: number
}

export type FileDiffChange = "modified" | "added" | "deleted" | "renamed"

export type FileDiffPatch = {
  /** The file's path after the edit; unset for a bare hunk. */
  path?: string
  /** The path before a rename. */
  previousPath?: string
  change: FileDiffChange
  isBinary: boolean
  lines: FileDiffLine[]
}

export type FileDiffCounts = { added: number; removed: number }

export class InvalidPatchError extends Error {
  constructor(line: string) {
    super(`Not a hunk header: ${line}`)
    this.name = "InvalidPatchError"
  }
}

const HUNK_HEADER = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/
const GIT_HEADER = /^diff --git a\/(.+) b\/(.+)$/
const RENAME = /^rename (from|to) (.+)$/

const stripPrefix = (path: string) => path.replace(/^[ab]\//, "")

function createPatch(): FileDiffPatch {
  return { change: "modified", isBinary: false, lines: [] }
}

/** Every file in a unified or git patch, in order. */
export function parsePatch(patch: string): FileDiffPatch[] {
  const files: FileDiffPatch[] = []
  let file: FileDiffPatch | undefined
  let isInHunk = false
  let oldNumber = 0
  let newNumber = 0

  const startFile = () => {
    file = createPatch()
    files.push(file)
    isInHunk = false
    return file
  }

  const source = patch.replace(/\r\n?/g, "\n").replace(/\n$/, "")
  for (const line of source.split("\n")) {
    const gitHeader = GIT_HEADER.exec(line)
    if (gitHeader) {
      const next = startFile()
      next.path = gitHeader[2]
      continue
    }

    if (line.startsWith("@@")) {
      const header = HUNK_HEADER.exec(line)
      if (!header) throw new InvalidPatchError(line)
      const current = file ?? startFile()
      oldNumber = Number(header[1])
      newNumber = Number(header[2])
      current.lines.push({ kind: "hunk", content: line })
      isInHunk = true
      continue
    }

    if (isInHunk && file) {
      const marker = line[0]
      const content = line.slice(1)
      if (marker === "+") {
        file.lines.push({ kind: "added", content, newNumber: newNumber++ })
        continue
      }
      if (marker === "-") {
        file.lines.push({ kind: "removed", content, oldNumber: oldNumber++ })
        continue
      }
      if (marker === " " || line === "") {
        file.lines.push({
          kind: "context",
          content,
          oldNumber: oldNumber++,
          newNumber: newNumber++,
        })
        continue
      }
      if (marker === "\\") continue
      isInHunk = false
    }

    if (line.startsWith("--- ") || line.startsWith("+++ ")) {
      const current = file ?? startFile()
      const path = line.slice(4).trim()
      if (path === "/dev/null") {
        current.change = line.startsWith("---") ? "added" : "deleted"
      } else if (line.startsWith("+++") || current.change === "deleted") {
        current.path = stripPrefix(path)
      } else {
        current.path ??= stripPrefix(path)
      }
      continue
    }

    if (!file) continue
    const rename = RENAME.exec(line)
    if (rename) {
      file.change = "renamed"
      if (rename[1] === "to") file.path = rename[2]
      else file.previousPath = rename[2]
    } else if (line.startsWith("new file mode")) file.change = "added"
    else if (line.startsWith("deleted file mode")) file.change = "deleted"
    else if (
      line.startsWith("Binary files") ||
      line.startsWith("GIT binary patch")
    ) {
      file.isBinary = true
    }
  }

  return files
}

export function getFileDiffCounts(
  lines: readonly FileDiffLine[]
): FileDiffCounts {
  let added = 0
  let removed = 0
  for (const line of lines) {
    if (line.kind === "added") added++
    else if (line.kind === "removed") removed++
  }
  return { added, removed }
}

export type FileDiffSquare = "added" | "removed" | "empty"

/**
 * Five squares split by the share of added and removed lines. Under five
 * changed lines each line takes one square; above, a side that changed at
 * all keeps at least one.
 */
export function getFileDiffShare(
  added: number,
  removed: number,
  squares = 5
): FileDiffSquare[] {
  const total = added + removed
  if (total < squares) {
    return [
      ...Array<FileDiffSquare>(added).fill("added"),
      ...Array<FileDiffSquare>(removed).fill("removed"),
      ...Array<FileDiffSquare>(squares - total).fill("empty"),
    ]
  }
  const minimum = added > 0 ? 1 : 0
  const maximum = removed > 0 ? squares - 1 : squares
  const addedSquares = Math.min(
    maximum,
    Math.max(minimum, Math.round((added / total) * squares))
  )
  return [
    ...Array<FileDiffSquare>(addedSquares).fill("added"),
    ...Array<FileDiffSquare>(squares - addedSquares).fill("removed"),
  ]
}

export type FileDiffRow =
  | { type: "line"; line: FileDiffLine }
  | { type: "fold"; id: string; lines: FileDiffLine[] }
  | { type: "gap"; id: string; line: FileDiffLine }

const isChange = (line: FileDiffLine) =>
  line.kind === "added" || line.kind === "removed"

/**
 * A hunk header carries no code, so it never shows: the first is dropped and
 * a later one becomes a gap where the line numbers jump.
 */
const getGapId = (hunk: FileDiffLine) =>
  `gap-${HUNK_HEADER.exec(hunk.content)?.[2] ?? hunk.content}`

/**
 * Unchanged runs keep `context` lines next to each change and fold the rest
 * into one row, when that hides at least `minimumFolded` lines. While a patch
 * streams (`isOpenEnded`), the run after the last change folds from its first
 * extra line, so a line never shows and then folds away.
 */
export function foldUnchangedLines(
  lines: readonly FileDiffLine[],
  { context = 3, minimumFolded = 4, isOpenEnded = false } = {}
): FileDiffRow[] {
  const rows: FileDiffRow[] = []
  let index = 0
  for (let line = lines[index]; line !== undefined; line = lines[index]) {
    if (line.kind === "hunk") {
      if (rows.length > 0) rows.push({ type: "gap", id: getGapId(line), line })
      index++
      continue
    }
    if (line.kind !== "context") {
      rows.push({ type: "line", line })
      index++
      continue
    }
    let end = index
    while (lines[end]?.kind === "context") end++
    const run = lines.slice(index, end)
    const previous = lines[index - 1]
    const following = lines[end]
    const keepBefore = previous && isChange(previous) ? context : 0
    const keepAfter = following && isChange(following) ? context : 0
    const folded = run.length - keepBefore - keepAfter
    const isStreamingTail = isOpenEnded && end === lines.length
    const isFolded = isStreamingTail
      ? keepBefore > 0 && folded > 0
      : folded >= minimumFolded
    const hidden = run.slice(keepBefore, run.length - keepAfter)
    const [firstHidden] = hidden
    if (!isFolded || firstHidden === undefined) {
      for (const item of run) rows.push({ type: "line", line: item })
    } else {
      for (const item of run.slice(0, keepBefore)) {
        rows.push({ type: "line", line: item })
      }
      rows.push({
        type: "fold",
        id: `fold-${firstHidden.newNumber ?? firstHidden.oldNumber}`,
        lines: hidden,
      })
      for (const item of run.slice(run.length - keepAfter)) {
        rows.push({ type: "line", line: item })
      }
    }
    index = end
  }
  return rows
}

export type FileDiffSplitRow =
  | { old: FileDiffLine | undefined; new: FileDiffLine | undefined }
  | { gap: string }

/** Side-by-side rows: each removed line beside the added line replacing it. */
export function toSplitRows(
  lines: readonly FileDiffLine[]
): FileDiffSplitRow[] {
  const rows: FileDiffSplitRow[] = []
  let index = 0
  for (let line = lines[index]; line !== undefined; line = lines[index]) {
    if (line.kind === "hunk") {
      if (rows.length > 0) rows.push({ gap: getGapId(line) })
      index++
      continue
    }
    if (line.kind === "context") {
      rows.push({ old: line, new: line })
      index++
      continue
    }
    const removedLines: FileDiffLine[] = []
    const addedLines: FileDiffLine[] = []
    for (
      let next = lines[index];
      next?.kind === "removed";
      next = lines[index]
    ) {
      removedLines.push(next)
      index++
    }
    for (let next = lines[index]; next?.kind === "added"; next = lines[index]) {
      addedLines.push(next)
      index++
    }
    const length = Math.max(removedLines.length, addedLines.length)
    for (let pair = 0; pair < length; pair++) {
      rows.push({ old: removedLines[pair], new: addedLines[pair] })
    }
  }
  return rows
}

const plain = (content: string): SyntaxToken => ({
  content,
  kind: "plain",
  isStrong: false,
  isEmphasis: false,
})

/**
 * Each line's tokens. The old and new sides are read as their own files, so
 * a string or comment that spans lines keeps its colour on both.
 */
export function highlightFileDiff(
  lines: readonly FileDiffLine[],
  language?: string | null
): SyntaxToken[][] {
  const highlightSide = (side: "old" | "new") => {
    const sideLines = lines.filter(
      (line) =>
        line.kind === "context" ||
        line.kind === (side === "old" ? "removed" : "added")
    )
    const highlighted = highlightCode(
      sideLines.map((line) => line.content).join("\n"),
      language
    )
    return new Map(
      sideLines.map((line, index) => [line, highlighted[index]?.tokens ?? []])
    )
  }
  // Context is drawn from the new side, so an additions-only diff has no old tokens to read.
  const oldTokens = lines.some(({ kind }) => kind === "removed")
    ? highlightSide("old")
    : undefined
  const newTokens = highlightSide("new")
  return lines.map((line) => {
    if (line.kind === "hunk") return [plain(line.content)]
    return (line.kind === "removed" ? oldTokens : newTokens)?.get(line) ?? []
  })
}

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

/**
 * Each removed line paired with the added line in its place, the first
 * removed with the first added of the run after it, marked with the words
 * that changed. Lines with no partner, or rewritten whole, stay unmarked.
 */
export function getFileDiffWordChanges(
  lines: readonly FileDiffLine[]
): Map<FileDiffLine, FileDiffRange[]> {
  const changes = new Map<FileDiffLine, FileDiffRange[]>()
  let index = 0
  while (index < lines.length) {
    if (lines[index]!.kind !== "removed") {
      index++
      continue
    }
    const removed: FileDiffLine[] = []
    while (lines[index]?.kind === "removed") removed.push(lines[index++]!)
    const added: FileDiffLine[] = []
    while (lines[index]?.kind === "added") added.push(lines[index++]!)
    for (let pair = 0; pair < Math.min(removed.length, added.length); pair++) {
      const before = removed[pair]!
      const after = added[pair]!
      const words = diffWords(before.content, after.content)
      if (!words) continue
      if (words.removed.length > 0) changes.set(before, words.removed)
      if (words.added.length > 0) changes.set(after, words.added)
    }
  }
  return changes
}

/** A line's tokens cut where its changed ranges start and end. */
export function splitTokensAtRanges(
  tokens: readonly SyntaxToken[],
  ranges: readonly FileDiffRange[]
): { isChanged: boolean; tokens: SyntaxToken[] }[] {
  if (ranges.length === 0) return [{ isChanged: false, tokens: [...tokens] }]
  const segments: { isChanged: boolean; tokens: SyntaxToken[] }[] = []
  const push = (isChanged: boolean, token: SyntaxToken) => {
    const last = segments.at(-1)
    if (last && last.isChanged === isChanged) last.tokens.push(token)
    else segments.push({ isChanged, tokens: [token] })
  }
  const isChangedAt = (offset: number) =>
    ranges.some(({ start, end }) => offset >= start && offset < end)
  let offset = 0
  for (const token of tokens) {
    // Cut points inside this token: every range edge it crosses.
    const cuts = ranges
      .flatMap(({ start, end }) => [start, end])
      .filter((edge) => edge > offset && edge < offset + token.content.length)
      .sort((x, y) => x - y)
    let from = 0
    for (const cut of [...new Set(cuts), offset + token.content.length]) {
      const to = cut - offset
      push(isChangedAt(offset + from), {
        ...token,
        content: token.content.slice(from, to),
      })
      from = to
    }
    offset += token.content.length
  }
  return segments
}

/** "src/agents/" and "runner.ts", so the name never truncates. */
export function splitFilePath(path: string) {
  const slash = path.lastIndexOf("/")
  return {
    directory: path.slice(0, slash + 1),
    name: path.slice(slash + 1),
  }
}

/** Past this many changed lines a diff shows one row and Open file. */
export const FILE_DIFF_LINE_LIMIT = 1000

export function isFileDiffTooLarge(
  { added, removed }: FileDiffCounts,
  limit = FILE_DIFF_LINE_LIMIT
) {
  return added + removed > limit
}
