import { EditorState } from "@codemirror/state"
import { describe, expect, it } from "vitest"

import { type CodeSearch, findMatches, toQuery } from "./code-editor-search"

const LINES = [
  "const total = totals.total + subtotal // TOTAL",
  "aaaaa aaa ﬁle file Ｆile",
  "",
  "  $total $ total$ total_x é total é",
  "if (a === b) return `${a}`",
]
const TEXT = Array.from({ length: 4000 }, (_, i) => LINES[i % 5]).join("\n")

/** As the engine finds them, going through the text in one go. */
function findWithEngine(state: EditorState, search: CodeSearch) {
  const cursor = toQuery(search, false).getCursor(state)
  const found: { from: number; to: number }[] = []
  for (let next = cursor.next(); !next.done; next = cursor.next()) {
    const { from, to } = next.value
    if (to > from) found.push({ from, to })
  }
  return found
}

describe("the matches of a search", () => {
  it.each<CodeSearch>([
    { text: "total" },
    { text: "Total", matchCase: true },
    { text: "TOTAL" },
    { text: "total", wholeWord: true },
    { text: "aa" },
    { text: "aaa", wholeWord: true },
    { text: "file" },
    { text: "ﬁ" },
    { text: "é" },
    { text: "$" },
    { text: "\n\n" },
    { text: "^\\w+", isRegex: true },
    { text: "a*$", isRegex: true },
    { text: "\\s+return", isRegex: true },
    { text: "[^a]\\nif", isRegex: true },
    { text: "nothing like it" },
  ])("are the engine's own: %o", (search) => {
    const state = EditorState.create({ doc: TEXT })
    const found = [...findMatches(state, toQuery(search, false))].flat()
    expect(found).toEqual(findWithEngine(state, search))
  })
})
