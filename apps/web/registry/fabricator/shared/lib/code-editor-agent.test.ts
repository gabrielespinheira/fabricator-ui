import { ChangeSet, EditorState } from "@codemirror/state"
import { describe, expect, it } from "vitest"

import { completeText } from "./code-editor-proposals"
import { readTyped } from "./code-editor-suggestions"

describe("a proposal as it's written", () => {
  const base = "one\ntwo\nthree\nfour\n"

  it("is the file until a line is done", () => {
    expect(completeText(base, "")).toBe(base)
    expect(completeText(base, "on")).toBe(base)
  })

  it("keeps the lines it hasn't reached", () => {
    expect(completeText(base, "one\nTWO\n")).toBe(
      "one\nTWO\ntwo\nthree\nfour\n"
    )
    // Past one that is the same, what changed before it is known.
    expect(completeText(base, "one\nTWO\nthree\nfo")).toBe(
      "one\nTWO\nthree\nfour\n"
    )
  })

  it("is what was written once all of it is", () => {
    const next = "one\nthree\nfour\nfive\n"
    expect(completeText(base, `${next}x`)).toBe("one\nthree\nfour\nfive\n")
  })
})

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
