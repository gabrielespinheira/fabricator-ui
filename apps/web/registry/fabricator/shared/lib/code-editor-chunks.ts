// Two versions of a text compared by lines: which ones differ, which words in
// them, and the edit that puts one side's lines in the other. What a diff and
// an agent's proposal are both drawn from.

import { Change, type Chunk } from "@codemirror/merge"
import {
  type ChangeDesc,
  type EditorState,
  type Extension,
  Prec,
  type Range,
  type RangeSet,
  type RangeValue,
  type Text,
} from "@codemirror/state"
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view"

import type { TextRange } from "./code-editor-drawn"
import { getCodeHunks } from "./code-editor-model"
import { diffWords, type FileDiffRange } from "./word-diff-model"

// MARK: What changed

/** The lines that differ, as the merge view takes them. */
function diffLines(before: string, after: string): readonly Change[] {
  const [a, b] = [before.split("\n"), after.split("\n")]
  const getStarts = (lines: readonly string[]) => {
    const starts = [0]
    for (const line of lines)
      starts.push((starts.at(-1) ?? 0) + line.length + 1)
    return starts
  }
  const [startsA, startsB] = [getStarts(a), getStarts(b)]
  return getCodeHunks(a, b).map((hunk) => {
    const isOneSided =
      hunk.beforeFrom === hunk.beforeTo || hunk.afterFrom === hunk.afterTo
    // Whole lines come and go with their break; a changed one keeps it.
    const back = isOneSided ? 0 : 1
    const isAtEnd = hunk.beforeTo === a.length || hunk.afterTo === b.length
    const lead =
      isOneSided && isAtEnd && hunk.beforeFrom > 0 && hunk.afterFrom > 0 ? 1 : 0
    return new Change(
      (startsA[hunk.beforeFrom] ?? 0) - lead,
      Math.min(before.length, (startsA[hunk.beforeTo] ?? 0) - back),
      (startsB[hunk.afterFrom] ?? 0) - lead,
      Math.min(after.length, (startsB[hunk.afterTo] ?? 0) - back)
    )
  })
}

const DIFF = { override: diffLines }

type Side = "a" | "b"

/** A chunk's lines on one side, by number, or null when it has none there. */
function getChunkLines(chunk: Chunk, doc: Text, side: Side) {
  const [from, to] =
    side === "a" ? [chunk.fromA, chunk.toA] : [chunk.fromB, chunk.toB]
  if (from === to) return null
  return {
    first: doc.lineAt(Math.min(doc.length, from)).number,
    last: doc.lineAt(Math.min(doc.length, to - 1)).number,
  }
}

const getStart = (chunk: Chunk, side: Side) =>
  side === "a" ? chunk.fromA : chunk.fromB
const getEnd = (chunk: Chunk, side: Side) =>
  side === "a" ? chunk.toA : chunk.toB

/** The place among the chunks of the first one that ends at `from` or later. */
function findChunkIndex(chunks: readonly Chunk[], from: number, side: Side) {
  let [low, high] = [0, chunks.length]
  while (low < high) {
    const middle = (low + high) >> 1
    const chunk = chunks[middle]
    if (
      chunk &&
      Math.max(getStart(chunk, side), getEnd(chunk, side) - 1) < from
    )
      low = middle + 1
    else high = middle
  }
  return low
}

/** The first chunk with something between two offsets. */
function findChunk(
  chunks: readonly Chunk[],
  from: number,
  to: number,
  side: Side
) {
  const chunk = chunks[findChunkIndex(chunks, from, side)]
  return chunk && getStart(chunk, side) <= to ? chunk : undefined
}

/**
 * What is drawn for a side's chunks after an edit: only the ones it compared
 * again are drawn again, and the rest move with their lines. The engine keeps
 * a chunk's `changes` for as long as it leaves the chunk alone.
 */
function followChunks<Value extends RangeValue>(
  drawn: RangeSet<Value>,
  edit: ChangeDesc,
  before: readonly Chunk[],
  after: readonly Chunk[],
  side: Side,
  draw: (chunks: readonly Chunk[]) => readonly Range<Value>[]
): RangeSet<Value> {
  const moved = drawn.map(edit)
  const shared = Math.min(before.length, after.length)
  const isSame = (a: Chunk | undefined, b: Chunk | undefined) =>
    a !== undefined && a.changes === b?.changes
  let head = 0
  while (head < shared && isSame(before[head], after[head])) head += 1
  let tail = 0
  while (
    tail < shared - head &&
    isSame(before.at(-1 - tail), after.at(-1 - tail))
  ) {
    tail += 1
  }
  if (head === before.length && head === after.length) return moved
  // Between the chunks that stayed on either side, everything is new.
  const previous = after[head - 1]
  const next = tail > 0 ? after.at(-tail) : undefined
  const start = previous
    ? Math.max(getStart(previous, side), getEnd(previous, side) - 1)
    : -1
  // One past the last line is drawn at the end of it.
  const end = next ? Math.min(edit.newLength, getStart(next, side)) : Infinity
  return moved.update({
    filterFrom: Math.max(0, start),
    ...(next ? { filterTo: end } : {}),
    filter: (from) => from <= start || from >= end,
    add: draw(after.slice(head, after.length - tail)),
  })
}

type WordPair = Record<Side, readonly TextRange[]> & {
  before: string
  after: string
}

/** Lines already compared, for as long as the engine leaves their chunk alone. */
const knownWords = new WeakMap<readonly Change[], Map<number, WordPair>>()

/**
 * The words that changed on a line against the one it replaced: the first
 * line that went with the first that came, as File Diff pairs them.
 */
function getWords(
  chunk: Chunk,
  number: number,
  side: Side,
  a: Text,
  b: Text
): readonly TextRange[] {
  const [linesA, linesB] = [
    getChunkLines(chunk, a, "a"),
    getChunkLines(chunk, b, "b"),
  ]
  if (!linesA || !linesB) return []
  const index = number - (side === "a" ? linesA.first : linesB.first)
  const [numberA, numberB] = [linesA.first + index, linesB.first + index]
  if (numberA > linesA.last || numberB > linesB.last) return []
  const [before, after] = [a.line(numberA).text, b.line(numberB).text]
  const pairs = knownWords.get(chunk.changes) ?? new Map<number, WordPair>()
  knownWords.set(chunk.changes, pairs)
  let pair = pairs.get(index)
  if (pair?.before !== before || pair.after !== after) {
    const words = diffWords(before, after)
    const toRanges = (found: readonly FileDiffRange[] = []) =>
      found.map(({ start, end }) => ({ from: start, to: end }))
    pair = {
      before,
      after,
      a: toRanges(words?.removed),
      b: toRanges(words?.added),
    }
    pairs.set(index, pair)
  }
  return pair[side]
}

/** One side of a diff, whichever layout draws it. */
type DiffSide = {
  side: Side
  getChunks: (state: EditorState) => readonly Chunk[]
  /** The other text. */
  getOther: (state: EditorState) => Text
}

const word = Decoration.mark({ class: "cm-code-word" })
const LINE = {
  a: Decoration.line({ class: "cm-code-removed" }),
  b: Decoration.line({ class: "cm-code-added" }),
}

/** Colours a side's changed lines on screen, and their words. */
function changedLines({
  side,
  getChunks: read,
  getOther,
}: DiffSide): Extension {
  const draw = ({ state, visibleRanges }: EditorView): DecorationSet => {
    const ranges: Range<Decoration>[] = []
    const { doc } = state
    const other = getOther(state)
    const [a, b] = side === "a" ? [doc, other] : [other, doc]
    const chunks = read(state)
    for (const visible of visibleRanges) {
      for (
        let index = findChunkIndex(chunks, visible.from, side);
        index < chunks.length;
        index += 1
      ) {
        const chunk = chunks[index]
        if (!chunk || getStart(chunk, side) > visible.to) break
        const lines = getChunkLines(chunk, doc, side)
        if (!lines) continue
        const from = doc.line(lines.first).from
        const { to } = doc.line(lines.last)
        if (visible.from > to || visible.to < from) continue
        const first = doc.lineAt(Math.max(from, visible.from)).number
        const last = doc.lineAt(Math.min(to, visible.to)).number
        for (let number = first; number <= last; number += 1) {
          const line = doc.line(number)
          ranges.push(LINE[side].range(line.from))
          for (const found of getWords(chunk, number, side, a, b)) {
            if (found.to > found.from) {
              ranges.push(
                word.range(line.from + found.from, line.from + found.to)
              )
            }
          }
        }
      }
    }
    return Decoration.set(ranges, true)
  }
  const plugin = ViewPlugin.define(
    (view) => ({
      decorations: draw(view),
      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.viewportChanged ||
          read(update.startState) !== read(update.state)
        ) {
          this.decorations = draw(update.view)
        }
      },
    }),
    { decorations: ({ decorations }) => decorations }
  )
  // Around the tokens, so words that changed together are one mark.
  return Prec.lowest(plugin)
}

/**
 * The change that puts lines of another text in place of some of this one's.
 * Both stretches end past their last line's break, as a chunk's do.
 */
function getLineChange(
  doc: Text,
  [start, end]: readonly [number, number],
  source: Text,
  [first, last]: readonly [number, number]
) {
  let insert = source.sliceString(first, Math.max(first, last - 1))
  if (first !== last && end <= doc.length) insert += "\n"
  // The last line goes, and the break before it with it.
  const from = end > doc.length && first === last ? start - 1 : start
  const inside = (at: number) => Math.min(doc.length, Math.max(0, at))
  return { from: inside(from), to: inside(end), insert }
}

export {
  changedLines,
  DIFF,
  diffLines,
  findChunk,
  followChunks,
  getChunkLines,
  getLineChange,
  getWords,
}
export type { DiffSide }
