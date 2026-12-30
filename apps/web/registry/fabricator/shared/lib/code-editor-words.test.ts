import { Text } from "@codemirror/state"
import { describe, expect, it } from "vitest"

import { findNearWords } from "./code-editor-words"

const WORD = /[\p{Alphabetic}\p{Number}_]+/gu
const toText = (lines: readonly string[]) => Text.of([...lines])

describe("the words around the caret", () => {
  it("are all of a short file's, once each", () => {
    const lines = Array.from(
      { length: 900 },
      (_, i) => `const a${i} = b${i % 9}`
    )
    const doc = toText(lines)
    for (const at of [0, 5000, doc.length]) {
      expect([...findNearWords(doc, at, WORD)].toSorted()).toEqual(
        [...new Set(doc.toString().match(WORD))].toSorted()
      )
    }
  })

  it("are the nearest of a long file's", () => {
    const doc = toText(Array.from({ length: 40_000 }, (_, i) => `word${i}`))
    const words = [...findNearWords(doc, doc.line(20_000).from, WORD)]
    expect(words).toHaveLength(2000)
    const numbers = words.map((word) => Number(word.slice(4)))
    expect(Math.min(...numbers)).toBeGreaterThan(18_000)
    expect(Math.max(...numbers)).toBeLessThan(22_000)
  })
})
