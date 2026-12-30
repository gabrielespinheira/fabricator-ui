import { Chunk } from "@codemirror/merge"
import {
  ChangeSet,
  type Range,
  RangeSet,
  RangeValue,
  Text,
} from "@codemirror/state"
import { describe, expect, it } from "vitest"

import {
  DIFF,
  diffLines,
  findChunk,
  followChunks,
  getChunkLines,
  getLineChange,
} from "./code-editor-chunks"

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

/** A mark on each line a chunk has, and one where it only took lines out. */
class Mark extends RangeValue {
  override point = true
  readonly name: string
  constructor(name: string) {
    super()
    this.name = name
  }
  override eq(other: Mark) {
    return other.name === this.name
  }
}

const list = (set: RangeSet<Mark>) => {
  const found: string[] = []
  for (const step = set.iter(); step.value; step.next()) {
    found.push(`${step.from} ${step.value.name}`)
  }
  return found
}

describe("followChunks", () => {
  it("draws what drawing all of it again would", () => {
    let kept = 0
    for (let seed = 1; seed <= 60; seed += 1) {
      const random = createRandom(seed)
      const original = Text.of(
        Array.from(
          { length: 400 },
          (_, index) => `line ${index} ${"-".repeat(9)}`
        )
      )
      const edit = (doc: Text) => {
        const from = random(doc.length + 1)
        const to = Math.min(
          doc.length,
          from + (random(3) === 0 ? random(90) : 0)
        )
        const insert = Text.of(
          [["x"], ["", ""], ["x", "y"], [""]][random(4)] ?? [""]
        )
        return ChangeSet.of({ from, to, insert }, doc.length)
      }
      let doc = original
      for (let turn = 0; turn < 8; turn += 1) doc = edit(doc).apply(doc)
      let chunks = Chunk.build(original, doc, DIFF)
      let drawn = 0
      const draw = (given: readonly Chunk[]) =>
        given.flatMap((chunk): Range<Mark>[] => {
          drawn += 1
          const lines = getChunkLines(chunk, doc, "b")
          if (!lines) {
            return [
              new Mark("removed").range(Math.min(doc.length, chunk.fromB)),
            ]
          }
          return Array.from({ length: lines.last - lines.first + 1 }, (_, i) =>
            new Mark("line").range(doc.line(lines.first + i).from)
          )
        })
      let set = RangeSet.of(draw(chunks), true)
      for (let turn = 0; turn < 30; turn += 1) {
        const changes = edit(doc)
        const before = chunks
        doc = changes.apply(doc)
        chunks = Chunk.updateB(chunks, original, doc, changes, DIFF)
        drawn = 0
        set = followChunks(set, changes, before, chunks, "b", draw)
        kept += chunks.length - drawn
        expect(list(set)).toEqual(list(RangeSet.of(draw(chunks), true)))
        const at = doc.lineAt(random(doc.length + 1))
        expect(findChunk(chunks, at.from, at.to, "b")).toBe(
          chunks.find(
            ({ fromB, toB }) =>
              fromB <= at.to && Math.max(fromB, toB - 1) >= at.from
          )
        )
      }
    }
    expect(kept).toBeGreaterThan(5000)
  })
})
