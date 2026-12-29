import { Chunk } from "@codemirror/merge"
import { Text } from "@codemirror/state"
import { describe, expect, it } from "vitest"

import { DIFF, diffLines, getLineChange } from "./code-editor-chunks"

/** The same numbers every run, so a failure can be read again. */
function createRandom(seed: number) {
  let state = seed
  return (limit: number) => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648
    return state % limit
  }
}

/** Two versions of a text, a few edits apart, with blank and repeated lines. */
function createPair(seed: number) {
  const random = createRandom(seed)
  const word = () => ["", "a", "b", "b", "{", "}", "  x"][random(7)] ?? ""
  const before = Array.from({ length: 1 + random(12) }, word)
  const after = [...before]
  for (let edits = 1 + random(4); edits > 0; edits -= 1) {
    after.splice(
      random(after.length + 1),
      random(3),
      ...Array.from({ length: random(3) }, word)
    )
  }
  return [before.join("\n"), after.join("\n")] as const
}

const SEEDS = Array.from({ length: 400 }, (_, index) => index + 1)

describe("diffLines", () => {
  it("turns one text into the other, whatever they are", () => {
    const wrong = SEEDS.filter((seed) => {
      const [before, after] = createPair(seed)
      let text = before
      for (const { fromA, toA, fromB, toB } of [
        ...diffLines(before, after),
      ].reverse()) {
        text = text.slice(0, fromA) + after.slice(fromB, toB) + text.slice(toA)
      }
      return text !== after
    })
    expect(wrong).toEqual([])
  })

  it("keeps whole lines on both sides, in order", () => {
    const wrong = SEEDS.filter((seed) => {
      const [before, after] = createPair(seed)
      const [a, b] = [before, after].map((text) => Text.of(text.split("\n")))
      if (!a || !b) return true
      const chunks = Chunk.build(a, b, DIFF)
      const isStart = (doc: Text, at: number) =>
        at > doc.length || doc.lineAt(at).from === at
      let [lastA, lastB] = [-1, -1]
      return !chunks.every(({ fromA, toA, fromB, toB }) => {
        const isInOrder = fromA >= lastA && fromB >= lastB
        ;[lastA, lastB] = [toA, toB]
        return (
          isInOrder &&
          [fromA, toA].every((at) => isStart(a, at)) &&
          [fromB, toB].every((at) => isStart(b, at))
        )
      })
    })
    expect(wrong).toEqual([])
  })

  it("puts every change in, and takes every one back", () => {
    const wrong = SEEDS.filter((seed) => {
      const [before, after] = createPair(seed)
      const [a, b] = [before, after].map((text) => Text.of(text.split("\n")))
      if (!a || !b) return true
      const chunks = Chunk.build(a, b, DIFF)
      const put = (doc: Text, side: "a" | "b") =>
        // From the last to the first, one at a time, as a person would.
        chunks.toReversed().reduce((text, { fromA, toA, fromB, toB }) => {
          const [here, there] = [
            [fromA, toA],
            [fromB, toB],
          ] as const
          const { from, to, insert } =
            side === "a"
              ? getLineChange(text, here, b, there)
              : getLineChange(text, there, a, here)
          return text.replace(from, to, Text.of(insert.split("\n")))
        }, doc)
      return (
        put(a, "a").toString() !== after || put(b, "b").toString() !== before
      )
    })
    expect(wrong).toEqual([])
  })

  it("has nothing to say about the same text", () => {
    expect(diffLines("a\nb", "a\nb")).toEqual([])
  })
})
