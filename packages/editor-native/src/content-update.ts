import type {
  EditorNativeContent,
  EditorNativeParagraph,
  EditorNativeSpan,
} from "./index"

type ContentPatch = {
  baseVersion: number
  start: number
  removed: number
  spanIndex: number
  removedSpans: number
  paragraphIndex: number
  removedParagraphs: number
}

export type ContentUpdate = EditorNativeContent & { patch?: ContentPatch }

function getChangedRange<T>(
  before: readonly T[],
  after: readonly T[],
  shift: number,
  equal: (a: T, b: T, shift: number) => boolean
) {
  const equalAt = (left: number, right: number, offset: number) => {
    const a = before[left],
      b = after[right]
    return a !== undefined && b !== undefined && equal(a, b, offset)
  }
  let first = 0
  let oldEnd = before.length
  let newEnd = after.length
  while (first < oldEnd && first < newEnd && equalAt(first, first, 0)) first++
  while (
    oldEnd > first &&
    newEnd > first &&
    equalAt(oldEnd - 1, newEnd - 1, shift)
  ) {
    oldEnd--
    newEnd--
  }
  return { first, removed: oldEnd - first, values: after.slice(first, newEnd) }
}

function sameSpan(a: EditorNativeSpan, b: EditorNativeSpan, shift: number) {
  return (
    a.start + shift === b.start &&
    a.end + shift === b.end &&
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.strike === b.strike &&
    a.code === b.code &&
    a.link === b.link &&
    a.raw === b.raw &&
    a.token === b.token
  )
}
function sameParagraph(
  a: EditorNativeParagraph,
  b: EditorNativeParagraph,
  shift: number
) {
  return (
    a.start + shift === b.start &&
    a.end + shift === b.end &&
    a.kind === b.kind &&
    a.level === b.level &&
    a.indent === b.indent &&
    a.marker === b.marker &&
    a.checked === b.checked &&
    a.label === b.label &&
    (a.table === b.table || JSON.stringify(a.table) === JSON.stringify(b.table))
  )
}

function isLowSurrogate(code: number) {
  return code >= 0xdc00 && code <= 0xdfff
}

/** Unsent suffix records retain every field and shift by the UTF-16 text delta. */
export function getContentUpdate(
  previous: EditorNativeContent | null,
  next: EditorNativeContent
): EditorNativeContent | (EditorNativeContent & { patch: ContentPatch }) {
  if (!previous || next.text.length < 2048 || next.version === previous.version)
    return next
  if (
    !previous.paragraphs.length ||
    !next.paragraphs.length ||
    [previous, next].some(({ paragraphs }) =>
      paragraphs.some(
        (paragraph, index) =>
          paragraph.start < (paragraphs[index - 1]?.start ?? 0)
      )
    )
  )
    return next
  const before = previous.text
  const after = next.text
  let start = 0
  let oldEnd = before.length
  let newEnd = after.length
  if (before === after) start = oldEnd
  else {
    while (
      start < oldEnd &&
      start < newEnd &&
      before.charCodeAt(start) === after.charCodeAt(start)
    )
      start++
    if (
      start > 0 &&
      (isLowSurrogate(before.charCodeAt(start)) ||
        isLowSurrogate(after.charCodeAt(start)))
    )
      start--
    while (
      oldEnd > start &&
      newEnd > start &&
      before.charCodeAt(oldEnd - 1) === after.charCodeAt(newEnd - 1)
    ) {
      oldEnd--
      newEnd--
    }
    if (
      isLowSurrogate(before.charCodeAt(oldEnd)) ||
      isLowSurrogate(after.charCodeAt(newEnd))
    ) {
      oldEnd++
      newEnd++
    }
    if (newEnd - start > after.length / 2) return next
  }
  const shift = after.length - before.length
  const spans = getChangedRange(previous.spans, next.spans, shift, sameSpan)
  const paragraphs = getChangedRange(
    previous.paragraphs,
    next.paragraphs,
    shift,
    sameParagraph
  )
  return {
    version: next.version,
    text: after.slice(start, newEnd),
    spans: spans.values,
    paragraphs: paragraphs.values,
    patch: {
      baseVersion: previous.version,
      start,
      removed: oldEnd - start,
      spanIndex: spans.first,
      removedSpans: spans.removed,
      paragraphIndex: paragraphs.first,
      removedParagraphs: paragraphs.removed,
    },
  }
}
