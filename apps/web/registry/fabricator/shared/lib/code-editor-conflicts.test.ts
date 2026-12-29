import { EditorState } from "@codemirror/state"
import { describe, expect, it } from "vitest"

import { conflictLines, conflicts } from "./code-editor-conflicts"
import { findCodeConflicts } from "./code-editor-model"

const FILE = [
  "let a",
  "<<<<<<< main",
  "let b = 1",
  "||||||| base",
  "let b",
  "=======",
  "let b = 2",
  "let c",
  ">>>>>>> feature/two",
  "let d",
  "",
  "<<<<<<< main",
  "=======",
  "let e",
  ">>>>>>> feature/two",
].join("\n")

const create = (doc: string) =>
  EditorState.create({ doc, extensions: conflictLines })

/** The same numbers each run. */
function createRandom(seed: number) {
  let state = seed
  return (limit: number) => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648
    return Math.floor((state / 2_147_483_648) * limit)
  }
}

describe("conflicts in a file being edited", () => {
  it("finds after any edit what reading it all again would", () => {
    const random = createRandom(7)
    const pieces = [
      "x",
      "\n",
      "<",
      "=",
      "<<<<<<< a\n",
      "\n=======\n",
      ">>>>>>> b\n",
      "||||||| c\n",
      "\nq\nr",
      "",
    ]
    let state = create(FILE)
    let count = 0
    for (let turn = 0; turn < 4000; turn += 1) {
      if (turn % 40 === 0) state = create(FILE)
      const changes = Array.from({ length: 1 + random(2) }, () => {
        const from = random(state.doc.length + 1)
        const to = Math.min(state.doc.length, from + random(3) * random(12))
        return { from, to, insert: pieces[random(pieces.length)] }
      }).sort((a, b) => a.from - b.from)
      const [first, second] = changes
      state = state.update({
        changes: first && second && second.from <= first.to ? [first] : changes,
      }).state
      const found = state.field(conflicts)
      expect(found).toEqual(findCodeConflicts(state.doc.iterLines()))
      count += found.length
    }
    expect(count).toBeGreaterThan(500)
  })

  it("keeps the same conflicts while an edit leaves them alone", () => {
    const state = create(FILE)
    const found = state.field(conflicts)
    const after = state.update({ changes: { from: 3, insert: "!" } }).state
    expect(after.field(conflicts)).toBe(found)
    const below = after.update({ changes: { from: 0, insert: "\n" } }).state
    expect(below.field(conflicts).map(({ from }) => from)).toEqual([3, 13])
  })
})
