import { EditorSelection } from "@codemirror/state"
import { describe, expect, it, vi } from "vitest"

import { fakeView } from "./__fixtures__/code-view"
import { createCodeDocument } from "./code-document"

const agent = { id: "a", name: "Agent" }

describe("a document", () => {
  it("keeps a file's own line endings", () => {
    const file = createCodeDocument({ text: "a\r\nb\r\n" })
    file.edit([{ from: 0, insert: "x\n" }])
    expect(file.text).toBe("x\r\na\r\nb\r\n")
    file.setLineEnding("\n")
    expect(file.text).toBe("x\na\nb\n")
  })

  it("is dirty until it is back at what was saved", () => {
    const file = createCodeDocument({ text: "a" })
    expect(file.isDirty).toBe(false)
    file.edit([{ from: 1, insert: "b" }])
    expect(file.isDirty).toBe(true)
    file.undo()
    expect(file.isDirty).toBe(false)
    file.setLineEnding("\r\n")
    expect(file.isDirty).toBe(true)
    file.markSaved()
    expect(file.isDirty).toBe(false)
  })

  it("takes places as lines and columns", () => {
    const file = createCodeDocument({ text: "one\ntwo" })
    file.edit([
      { from: { line: 2, column: 1 }, to: { line: 2, column: 4 }, insert: "2" },
      { from: { line: 1, column: 99 }, insert: "!" },
    ])
    expect(file.text).toBe("one!\n2")
  })

  it("formats in one step, touching only what differs", () => {
    const file = createCodeDocument({ text: "a\n  b\nc" })
    const view = fakeView(file, 5)
    view.type("!")
    file.replaceText("a\n    b!\nc")
    // The caret stays after what it was after.
    expect(view.caret).toBe(8)
    expect(file.undo()).toBe(true)
    expect(file.text).toBe("a\n  b!\nc")
    expect(file.undo()).toBe(true)
    expect(file.text).toBe("a\n  b\nc")
    expect(file.canUndo).toBe(false)
    file.redo()
    expect(file.text).toBe("a\n  b!\nc")
  })

  it("tells its listeners once per change, not for a caret that moves", () => {
    const file = createCodeDocument({ text: "a" })
    const listener = vi.fn()
    const stop = file.subscribe(listener)
    const view = fakeView(file)
    view.move(1)
    expect(listener).not.toHaveBeenCalled()
    view.type("b")
    file.replaceText("ab")
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
    view.type("c")
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe("two views", () => {
  it("share the text and one undo", () => {
    const file = createCodeDocument({ text: "a\nb" })
    const [left, right] = [fakeView(file, 0), fakeView(file, 3)]
    left.type("1")
    right.type("2")
    expect([left.text, right.text, file.text]).toEqual([
      "1a\nb2",
      "1a\nb2",
      "1a\nb2",
    ])
    file.undo()
    expect(left.text).toBe("1a\nb")
    file.undo()
    expect(right.text).toBe("a\nb")
  })

  it("gives the caret back to the view someone was in", () => {
    const file = createCodeDocument({ text: "a\nb" })
    const [left, right] = [fakeView(file, 0), fakeView(file, 3)]
    right.type("2")
    right.move(0)
    file.undo()
    expect(right.caret).toBe(3)
    expect(left.caret).toBe(0)
  })

  it("lets go of a view that closed", () => {
    const file = createCodeDocument({ text: "a" })
    const view = fakeView(file, 1)
    view.close()
    file.edit([{ from: 1, insert: "b" }])
    expect(view.text).toBe("a")
  })
})

describe("someone else's edits", () => {
  it("stay out of the person's undo", () => {
    const file = createCodeDocument({ text: "a\nb" })
    const view = fakeView(file, 1)
    view.type("1")
    file.edit([{ from: { line: 2 }, insert: "agent " }], { author: agent })
    expect(file.text).toBe("a1\nagent b")
    file.undo()
    expect(file.text).toBe("a\nagent b")
    expect(file.canUndo).toBe(false)
  })

  it("can be taken back after more typing, which stays", () => {
    const file = createCodeDocument({ text: "a\nb" })
    const receipt = file.edit([{ from: 2, to: 3, insert: "agent" }], {
      author: agent,
    })
    const view = fakeView(file, 0)
    view.type("1")
    view.move(5)
    view.type("X")
    expect(file.text).toBe("1a\nagXent")
    expect(receipt.revert()).toBe(true)
    expect(file.text).toBe("1a\nbX")
    expect(receipt.revert()).toBe(false)
    file.undo()
    expect(file.text).toBe("1a\nb")
  })

  it("gathers several into one receipt", () => {
    const file = createCodeDocument({ text: "a" })
    const receipt = file.edit([{ from: 1, insert: "b" }], { author: agent })
    fakeView(file, 0).type("1")
    file.edit([{ from: 3, insert: "c" }], { author: agent, receipt })
    file.edit([{ from: 4, insert: "d" }], { author: agent, receipt })
    expect(file.text).toBe("1abcd")
    receipt.revert()
    expect(file.text).toBe("1a")
  })
})

describe("rewind", () => {
  it("forgets a change that was turned down", () => {
    const file = createCodeDocument({ text: "a" })
    const view = fakeView(file)
    view.move(1)
    const { state } = file.engine
    view.type("b")
    file.engine.rewind(state)
    expect([view.text, view.caret, file.text]).toEqual(["a", 1, "a"])
    expect(file.canUndo).toBe(false)
  })

  it("puts several carets back", () => {
    const file = createCodeDocument({ text: "a\nb" })
    const view = fakeView(file)
    view.select(
      EditorSelection.create([
        EditorSelection.cursor(1),
        EditorSelection.cursor(3),
      ])
    )
    view.type("!")
    expect(file.text).toBe("a!\nb!")
    file.undo()
    expect(view.carets).toEqual([1, 3])
  })
})
