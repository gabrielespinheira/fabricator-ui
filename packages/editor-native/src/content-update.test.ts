import { describe, expect, it } from "vitest"

import { getContentUpdate } from "./content-update"
import type { EditorNativeContent } from "./index"

function document(lines: string[], version: number): EditorNativeContent {
  let offset = 0
  const paragraphs = lines.map((text) => {
    const start = offset
    offset += text.length + 1
    return { start, end: offset - 1, kind: "paragraph" as const }
  })
  return {
    version,
    text: lines.join("\n"),
    paragraphs,
    spans: paragraphs.map(({ start, end }) => ({ start, end, bold: true })),
  }
}

describe("native editor content updates", () => {
  it("sends a bounded UTF-16 edit halfway through 2,000 marked paragraphs", () => {
    const lines = Array.from(
      { length: 2000 },
      (_, index) => "Paragraph " + index + " 😀"
    )
    const previous = document(lines, 1)
    lines[1000] = "Paragraph 1000 😅!"
    const next = document(lines, 4)
    const update = getContentUpdate(previous, next)
    if (!("patch" in update)) throw new Error("expected a delta")
    expect(update.patch.baseVersion).toBe(1)
    expect(update.text).toBe("😅!")
    expect(
      previous.text.slice(0, update.patch.start) +
        update.text +
        previous.text.slice(update.patch.start + update.patch.removed)
    ).toBe(next.text)
    expect(JSON.stringify(update).length).toBeLessThan(800)
    for (const [before, inserted, after, index, removed] of [
      [
        previous.spans,
        update.spans,
        next.spans,
        update.patch.spanIndex,
        update.patch.removedSpans,
      ],
      [
        previous.paragraphs,
        update.paragraphs,
        next.paragraphs,
        update.patch.paragraphIndex,
        update.patch.removedParagraphs,
      ],
    ] as const) {
      const shift = next.text.length - previous.text.length
      expect([
        ...before.slice(0, index),
        ...inserted,
        ...before.slice(index + removed).map((entry) => ({
          ...entry,
          start: entry.start + shift,
          end: entry.end + shift,
        })),
      ]).toEqual(after)
    }
  })

  it("sends a snapshot on mount or replacement, and preserves changes to marks outside a text edit", () => {
    const before = document(Array(300).fill("a paragraph"), 8)
    expect(getContentUpdate(null, before)).toBe(before)
    const after = document(Array(300).fill("other"), 9)
    expect(getContentUpdate(before, after)).toBe(after)
    const formatted = {
      ...before,
      version: 10,
      spans: before.spans.map((span, i) =>
        i === 220 ? { ...span, italic: true } : span
      ),
    }
    const update = getContentUpdate(before, formatted)
    if (!("patch" in update)) throw new Error("expected a delta")
    expect(update.patch.spanIndex).toBe(220)
    expect(update.spans).toEqual([formatted.spans[220]])
  })
})
