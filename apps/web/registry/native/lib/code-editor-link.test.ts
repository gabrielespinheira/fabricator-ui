import { ChangeSet, EditorSelection, Text } from "@codemirror/state"
import { describe, expect, it } from "vitest"

import { type CodeLinkEdit, createCodeLink } from "./code-editor-link"

/** The same numbers on every run, so a failure comes back. */
function createRandom(seed: number) {
  let state = seed
  return (below: number) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0
    return Math.floor((state / 2 ** 32) * below)
  }
}

function createSide(text: string, isFirst: boolean) {
  const link = createCodeLink(isFirst)
  const arriving: CodeLinkEdit[] = []
  let doc = Text.of(text.split("\n"))
  return {
    link,
    arriving,
    get text() {
      return doc.toString()
    },
    write: (from: number, to: number, insert: string) => {
      const changes = ChangeSet.of({ from, to, insert }, doc.length)
      doc = changes.apply(doc)
      return link.send(changes)
    },
    hear: () => {
      const edit = arriving.shift()
      if (edit) doc = link.receive(edit).apply(doc)
    },
    get length() {
      return doc.length
    },
  }
}

describe("createCodeLink", () => {
  it("ends with one text whatever order edits and messages come in", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const random = createRandom(seed)
      const app = createSide("one\ntwo\nthree", true)
      const page = createSide("one\ntwo\nthree", false)
      for (let turn = 0; turn < 60; turn += 1) {
        const [side, other] = random(2) ? [app, page] : [page, app]
        if (random(3) === 0) {
          side.hear()
          continue
        }
        const from = random(side.length + 1)
        const to = Math.min(side.length, from + random(4))
        const insert = ["", "a", "b\n", "word"][random(4)]
        other.arriving.push(side.write(from, to, insert))
      }
      while (app.arriving.length > 0) app.hear()
      while (page.arriving.length > 0) page.hear()
      expect(page.text, `seed ${seed}`).toBe(app.text)
    }
  })

  it("puts the first side's text first when both write in one place", () => {
    const app = createSide("()", true)
    const page = createSide("()", false)
    page.arriving.push(app.write(1, 1, "app"))
    app.arriving.push(page.write(1, 1, "page"))
    app.hear()
    page.hear()
    expect(app.text).toBe("(apppage)")
    expect(page.text).toBe("(apppage)")
  })

  it("places a selection that was made before an edit here", () => {
    const app = createSide("line", true)
    const page = createSide("line", false)
    app.write(0, 0, "new ")
    app.arriving.push(page.write(4, 4, "!"))
    app.hear()
    const placed = app.link.placeSelection(EditorSelection.single(5).toJSON())
    expect(app.text).toBe("new line!")
    expect(placed.main.head).toBe(9)
  })

  it("lets go of edits the other side has seen", () => {
    const app = createSide("", true)
    const page = createSide("", false)
    page.arriving.push(app.write(0, 0, "a"), app.write(1, 1, "b"))
    page.hear()
    page.hear()
    expect(page.link.unsaid).toBe(2)
    app.link.settle(page.link.say())
    expect(page.link.unsaid).toBe(0)
    // Nothing is left to move a selection over.
    const placed = app.link.placeSelection(EditorSelection.single(1).toJSON())
    expect(placed.main.head).toBe(1)
  })
})
