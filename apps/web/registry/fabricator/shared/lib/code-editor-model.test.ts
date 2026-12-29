import { describe, expect, it } from "vitest"

import {
  applyCodeEdit,
  type CodeEdit,
  type CodeSelection,
  findCodeMatches,
  getCodeCaret,
  getCodeColumns,
  getCodeLineChanges,
  getIndentEdit,
  getIndentUnit,
  getLineEnding,
  getNewlineEdit,
  getNextMatch,
  getToggleCommentEdit,
  reuseCodeTokens,
  toEditedText,
  toFileText,
} from "./code-editor-model"
import { highlightCode } from "./syntax-highlight-model"

// "|" marks the selection: one is a caret, two are its ends.
function read(marked: string) {
  const start = marked.indexOf("|")
  const end = marked.lastIndexOf("|")
  const text = marked.replaceAll("|", "")
  const selection = { start, end: end === start ? start : end - 1 }
  return { text, selection }
}

function write(text: string, { start, end }: CodeSelection) {
  if (start === end) return `${text.slice(0, start)}|${text.slice(start)}`
  return `${text.slice(0, start)}|${text.slice(start, end)}|${text.slice(end)}`
}

function run(
  marked: string,
  edit: (text: string, selection: CodeSelection) => CodeEdit | null
) {
  const { text, selection } = read(marked)
  const result = edit(text, selection)
  return result && write(applyCodeEdit(text, result), result.selection)
}

describe("getIndentUnit", () => {
  it("follows the file, then the setting", () => {
    expect(getIndentUnit("a\n\tb", 2)).toBe("\t")
    expect(getIndentUnit("a\n    b\n        c", 2)).toBe("    ")
    expect(getIndentUnit("a\n  b\n    c", 4)).toBe("  ")
    expect(getIndentUnit("a", 4)).toBe("    ")
  })

  it("isn't misled by a comment block's single space", () => {
    expect(getIndentUnit("/**\n * a\n */\n  b", 4)).toBe("  ")
  })
})

describe("getIndentEdit", () => {
  const indent = (marked: string) =>
    run(marked, (text, at) => getIndentEdit(text, at, "  "))
  const outdent = (marked: string) =>
    run(marked, (text, at) => getIndentEdit(text, at, "  ", true))

  it("fills to the next stop at a caret", () => {
    expect(indent("|a")).toBe("  |a")
    expect(indent("abc|")).toBe("abc |")
  })

  it("replaces a selection within one line", () => {
    expect(indent("a|bc|d")).toBe("a |d")
  })

  it("indents every selected line, leaving blank ones", () => {
    expect(indent("a|a\n\nb|b")).toBe("  a|a\n\n  b|b")
  })

  it("leaves out a last line the selection only touches", () => {
    expect(indent("|a\n|b")).toBe("|  a\n|b")
  })

  it("takes one step off, or what there is", () => {
    expect(outdent("    a|a")).toBe("  a|a")
    expect(outdent("|  a\n b|")).toBe("|a\nb|")
    expect(outdent("\ta|")).toBe("a|")
    expect(outdent("a|")).toBeNull()
  })
})

describe("getNewlineEdit", () => {
  const enter = (marked: string) =>
    run(marked, (text, at) => getNewlineEdit(text, at, "  "))

  it("keeps the line's indent", () => {
    expect(enter("  a|")).toBe("  a\n  |")
    expect(enter("a|")).toBe("a\n|")
  })

  it("keeps only the indent before the caret", () => {
    expect(enter(" |  a")).toBe(" \n |  a")
  })

  it("steps in after an opening bracket and spreads a pair", () => {
    expect(enter("f(() => {|")).toBe("f(() => {\n  |")
    expect(enter("  {|}")).toBe("  {\n    |\n  }")
    expect(enter("[|)")).toBe("[\n  |)")
  })

  it("replaces a selection", () => {
    expect(enter("  a|bc|d")).toBe("  a\n  |d")
  })
})

describe("getToggleCommentEdit", () => {
  const toggle = (marked: string, language: string | null) =>
    run(marked, (text, at) => getToggleCommentEdit(text, at, language))

  it("comments at the shallowest indent and takes it off again", () => {
    const on = toggle("  |a\n    b|\n", "ts")
    expect(on).toBe("  |// a\n  //   b|\n")
    expect(toggle(on ?? "", "ts")).toBe("  |a\n    b|\n")
  })

  it("comments the rest of a partly commented block", () => {
    expect(toggle("|// a\nb|", "tsx")).toBe("|// // a\n// b|")
  })

  it("skips blank lines", () => {
    expect(toggle("|a\n\nb|", "python")).toBe("|# a\n\n# b|")
  })

  it("wraps where a language has only block comments", () => {
    expect(toggle("|<p>|", "html")).toBe("|<!-- <p> -->|")
    expect(toggle("|<!-- <p> -->|", "html")).toBe("|<p>|")
  })

  it("does nothing without a comment syntax", () => {
    expect(toggle("|a", "json")).toBeNull()
    expect(toggle("|a", null)).toBeNull()
  })
})

describe("getCodeCaret", () => {
  it("counts from one, as editors do", () => {
    expect(getCodeCaret("ab\ncd", { start: 0, end: 0 })).toEqual({
      line: 1,
      column: 1,
      selected: 0,
    })
    expect(getCodeCaret("ab\ncd", { start: 1, end: 4 })).toEqual({
      line: 2,
      column: 2,
      selected: 3,
    })
  })
})

describe("getCodeColumns", () => {
  it("measures tabs and wide characters", () => {
    expect(getCodeColumns("\ta", 4)).toBe(5)
    expect(getCodeColumns("a\tb", 4)).toBe(5)
    expect(getCodeColumns("漢字", 4)).toBe(4)
  })
})

describe("findCodeMatches", () => {
  it("ignores case until asked", () => {
    expect(findCodeMatches("Foo foo", "foo")).toEqual([
      { start: 0, end: 3 },
      { start: 4, end: 7 },
    ])
    expect(findCodeMatches("Foo foo", "foo", { matchCase: true })).toEqual([
      { start: 4, end: 7 },
    ])
  })

  it("finds nothing for nothing, and text rather than a pattern", () => {
    expect(findCodeMatches("a.b", "")).toEqual([])
    expect(findCodeMatches("a.b axb", "a.b")).toHaveLength(1)
  })

  it("keeps offsets right after letters that change length in lowercase", () => {
    expect(findCodeMatches("İ foo", "foo")).toEqual([{ start: 2, end: 5 }])
  })

  it("steps from the caret and wraps", () => {
    const matches = findCodeMatches("a a a", "a")
    expect(getNextMatch(matches, 1, 1)).toBe(1)
    expect(getNextMatch(matches, 5, 1)).toBe(0)
    expect(getNextMatch(matches, 2, -1)).toBe(0)
    expect(getNextMatch(matches, 0, -1)).toBe(2)
    expect(getNextMatch([], 0, 1)).toBeNull()
  })
})

describe("line endings", () => {
  it("reads the ending most of the file has", () => {
    expect(getLineEnding("a\r\nb\r\nc")).toBe("\r\n")
    expect(getLineEnding("a\nb")).toBe("\n")
    expect(getLineEnding("a\r\nb\r\nc\nd")).toBe("\r\n")
    expect(getLineEnding("a\r\nb\nc\nd")).toBe("\n")
    expect(getLineEnding("a")).toBeNull()
  })

  it("gives a file its own ending back after an edit", () => {
    const file = "a\r\nb\r\n"
    const edited = toEditedText(file)
    expect(edited).toBe("a\nb\n")
    expect(toFileText(`x${edited}`, "\r\n")).toBe("xa\r\nb\r\n")
    expect(toFileText(edited, "\n")).toBe("a\nb\n")
  })
})

describe("getCodeLineChanges", () => {
  const changes = (before: string, after: string) =>
    Object.fromEntries(getCodeLineChanges(before, after))

  it("marks added and changed lines, and where lines went", () => {
    expect(changes("a\nb\nc", "a\nb\nc")).toEqual({})
    expect(changes("a\nc", "a\nb\nc")).toEqual({ 1: "added" })
    expect(changes("a\nb\nc", "a\nB\nc")).toEqual({ 1: "changed" })
    expect(changes("a\nb\nc", "a\nc")).toEqual({ 1: "removed" })
    expect(changes("a\nb", "a")).toEqual({ 0: "removed" })
  })

  it("keeps edits far apart separate", () => {
    expect(changes("a\nb\nc\nd\ne", "A\nb\nc\nd\ne\nf")).toEqual({
      0: "changed",
      5: "added",
    })
  })

  it("stays quick on a rewritten file", () => {
    const before = Array.from({ length: 4000 }, (_, i) => `a${i}`).join("\n")
    const after = Array.from({ length: 4000 }, (_, i) => `b${i}`).join("\n")
    const started = performance.now()
    expect(getCodeLineChanges(before, after).size).toBe(4000)
    expect(performance.now() - started).toBeLessThan(500)
  })
})

describe("reuseCodeTokens", () => {
  const text = (lines: Readonly<ReturnType<typeof highlightCode>>) =>
    lines.map((line) => line.tokens.map((token) => token.content).join(""))

  it("shows the new text at once, keeping untouched lines' tokens", () => {
    const before = "const a = 1\nconst b = 2\nconst c = 3"
    const after = "const a = 1\nconst bb = 2\nlet d\nconst c = 3"
    const tokens = highlightCode(before, "ts")
    const lines = reuseCodeTokens(before, tokens, after, "ts")
    expect(text(lines)).toEqual(after.split("\n"))
    expect(lines[0]).toBe(tokens[0])
    expect(lines[3]).toBe(tokens[2])
    expect(lines[1]?.tokens[0]?.kind).toBe("keyword")
  })

  it("keeps a trailing blank line", () => {
    expect(text(reuseCodeTokens("a", highlightCode("a"), "a\n", null))).toEqual(
      ["a", ""]
    )
  })
})
