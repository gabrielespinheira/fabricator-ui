import { ChangeSet, EditorState } from "@codemirror/state"
import { describe, expect, it } from "vitest"

import { readTyped } from "./code-editor-suggestions"

describe("typing through a suggestion", () => {
  const state = EditorState.create({ doc: "const a = 1" })
  const type = (from: number, insert: string, to = from) =>
    ChangeSet.of({ from, to, insert }, state.doc.length).toJSON()

  it("reads what was typed at its place", () => {
    expect(readTyped(type(11, "0"), 11, state)).toBe("0")
    expect(readTyped(type(6, "b\nc"), 6, state)).toBe("b\nc")
    expect(readTyped(type(0, "x"), 0, state)).toBe("x")
  })

  it("is nothing when the change did anything else", () => {
    expect(readTyped(type(3, "0"), 11, state)).toBe(null)
    expect(readTyped(type(10, "2", 11), 10, state)).toBe(null)
    expect(readTyped(type(10, "", 11), 11, state)).toBe(null)
  })
})
