// A new version of a file as it's written, line by line: what's there so far,
// then the lines of the file it hasn't reached. Only what comes after the two
// last agreed is compared, so a word costs the same at the end of a long file
// as at its start.

import { Text } from "@codemirror/state"

import { getCodeHunks } from "./code-editor-model"

/** Lines in a row that are the same on both sides before what's above them is settled. */
const AGREED = 8
/** Lines of the file to look through for the ones just written, and per line. */
const REACH = 1000
const REACH_PER_LINE = 20
/** No line of a text is this: it holds the end of what's compared open. */
const END = "\n"

type Draft = {
  /** The file as it would be. */
  text: Text
  /** What to change in the last one to get it, or null for nothing. */
  change: { from: number; to: number; insert: Text } | null
}

function createDraft(base: Text) {
  const lines = base.toJSON()
  let last = base
  /** Whole lines compared before, and where both sides were last the same. */
  let written = ""
  let settled = { base: 0, lines: 0, length: 0 }
  /** Characters of the file at the end of `last`, as it hasn't reached them. */
  let rest = base.length

  /** The first line of the file that isn't reached, from 0. */
  const compare = (tail: readonly string[]) => {
    const reach = Math.max(REACH, tail.length * REACH_PER_LINE) + tail.length
    const ahead = lines.slice(settled.base, settled.base + reach)
    const hunks = getCodeHunks([...ahead, END], tail)
    const [previous, end] = hunks.slice(-2)
    if (previous && end) {
      // The last lines written, a closing bracket maybe, may be in the file more
      // than once: the first of them is as far as it is known to have come.
      const run = tail.slice(previous.afterTo, end.afterFrom)
      for (let at = previous.beforeFrom; at < previous.beforeTo; at += 1) {
        if (!run.every((line, index) => ahead[at + index] === line)) continue
        previous.beforeTo = at
        end.beforeFrom = at + run.length
        break
      }
    }
    const reached = settled.base + (hunks.at(-1)?.beforeFrom ?? 0)
    for (let index = hunks.length - 1; index >= 0; index -= 1) {
      const hunk = hunks[index]
      if (!hunk) continue
      if (hunk.afterFrom - (hunks[index - 1]?.afterTo ?? 0) < AGREED) continue
      // All but the last of them, for what comes next to start beside.
      const done = tail.slice(0, hunk.afterFrom - 1)
      settled = {
        base: settled.base + hunk.beforeFrom - 1,
        lines: settled.lines + done.length,
        length: done.reduce(
          (sum, line) => sum + line.length + 1,
          settled.length
        ),
      }
      break
    }
    return reached
  }

  /** Takes all that is written so far. The line being written waits for its end. */
  return (text: string): Draft => {
    const whole = text.slice(0, text.lastIndexOf("\n") + 1)
    if (!whole.startsWith(written)) settled = { base: 0, lines: 0, length: 0 }
    written = whole
    const { length: kept } = settled
    const tail = whole.slice(kept).split("\n").slice(0, -1)
    const head = last.length >= kept ? last.slice(0, kept) : Text.empty
    const reached = tail.length > 0 ? compare(tail) : settled.base
    const isAtEnd = reached >= lines.length
    const ending = isAtEnd
      ? Text.empty
      : base.slice(base.line(reached + 1).from)
    const next = head
      .append(Text.of(isAtEnd ? tail : [...tail, ""]))
      .append(ending)
    // The lines neither has reached are the same ones.
    const shared = Math.min(rest, ending.length)
    const [to, end] = [last.length - shared, next.length - shared]
    const [before, after] = [
      last.sliceString(kept, to),
      next.sliceString(kept, end),
    ]
    let same = 0
    const most = Math.min(before.length, after.length)
    while (same < most && before[same] === after[same]) same += 1
    const change =
      before === after
        ? null
        : { from: kept + same, to, insert: next.slice(kept + same, end) }
    last = next
    rest = ending.length
    return { text: next, change }
  }
}

export { createDraft }
export type { Draft }
