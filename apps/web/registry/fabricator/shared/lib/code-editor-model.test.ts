import { describe, expect, it } from "vitest"

import {
  type CodeTextEdit,
  findCodeConflicts,
  findIndentUnit,
  findLanguages,
  getCodeColumns,
  getCodeEditorFont,
  getCodeLineChanges,
  getLineEnding,
  getMarkedLines,
  getMinimapLayout,
  getTextEdits,
  highlightCodePreview,
  parseLineQuery,
  pickLanguages,
  PREVIEW_LINES,
  resolveCodeConflict,
  resolveCodeEditorSettings,
  resolveIndent,
  toEditedText,
  toFileText,
} from "./code-editor-model"

function applyEdits(text: string, edits: readonly CodeTextEdit[]) {
  let result = ""
  let at = 0
  for (const { from, to = from, insert = "" } of edits) {
    expect(from).toBeGreaterThanOrEqual(at)
    result += text.slice(at, from) + insert
    at = to
  }
  return result + text.slice(at)
}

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

describe("indent", () => {
  it("is what the file does already", () => {
    expect(findIndentUnit("a\n    b\n        c")).toBe("    ")
    expect(findIndentUnit("a\n\tb")).toBe("\t")
    // One space is a comment's star, not an indent.
    expect(findIndentUnit("/**\n * a\n */\nif (b) {\n  c\n}")).toBe("  ")
    expect(findIndentUnit("a\nb")).toBeNull()
  })

  it("follows the settings when the file has none, or isn't asked", () => {
    const indent = (text: string, settings: object) =>
      resolveIndent(text, resolveCodeEditorSettings(settings))
    expect(indent("a", {})).toBe("  ")
    expect(indent("a", { tabSize: 4 })).toBe("    ")
    expect(indent("a", { insertSpaces: false })).toBe("\t")
    expect(indent("a\n\tb", { tabSize: 4 })).toBe("\t")
    expect(indent("a\n\tb", { tabSize: 4, detectIndentation: false })).toBe(
      "    "
    )
  })
})

describe("getCodeColumns", () => {
  it("counts tabs to their stop and wide characters twice", () => {
    expect(getCodeColumns("a\tb", 4)).toBe(5)
    expect(getCodeColumns("\t", 2)).toBe(2)
    expect(getCodeColumns("日本", 2)).toBe(4)
    expect(getCodeColumns("👍a", 2)).toBe(3)
  })
})

describe("positions", () => {
  it("reads what Go to line is given", () => {
    expect(parseLineQuery("12", 40)).toEqual({ line: 12, column: undefined })
    expect(parseLineQuery(" :12:4 ", 40)).toEqual({ line: 12, column: 4 })
    expect(parseLineQuery("90", 40)?.line).toBe(40)
    expect(parseLineQuery("-1", 40)?.line).toBe(40)
    expect(parseLineQuery("0", 40)?.line).toBe(1)
    expect(parseLineQuery("a", 40)).toBeNull()
    expect(parseLineQuery("", 40)).toBeNull()
  })

  it("takes one line or two ends in any order", () => {
    expect(getMarkedLines(4)).toEqual({ first: 4, last: 4 })
    expect(getMarkedLines([9, 4])).toEqual({ first: 4, last: 9 })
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

  it("finds two edits at the ends of a long file, quickly", () => {
    const lines = Array.from({ length: 20_000 }, (_, index) => `line ${index}`)
    const after = [...lines]
    after[10] = "changed"
    after.splice(19_000, 0, "added")
    const started = performance.now()
    expect(changes(lines.join("\n"), after.join("\n"))).toEqual({
      10: "changed",
      19_000: "added",
    })
    expect(performance.now() - started).toBeLessThan(500)
  })
})

describe("getTextEdits", () => {
  it("touches only what a formatter changed", () => {
    const before = "if (a) {\n    b()\n    c()\n}\n"
    const after = "if (a) {\n  b()\n  c()\n}\n"
    expect(getTextEdits(before, after)).toEqual([
      { from: 11, to: 13, insert: "" },
      { from: 19, to: 21, insert: "" },
    ])
  })

  it("adds and takes whole lines, also the last one", () => {
    expect(getTextEdits("a\nc", "a\nb\nc")).toEqual([
      { from: 2, to: 2, insert: "b\n" },
    ])
    expect(getTextEdits("a", "a\nb")).toEqual([
      { from: 1, to: 1, insert: "\nb" },
    ])
    expect(getTextEdits("a\nb", "a")).toEqual([{ from: 1, to: 3, insert: "" }])
  })

  it("never cuts an emoji in half", () => {
    for (const { from, to = from, insert = "" } of getTextEdits("👍", "👎")) {
      expect([from, to, insert]).toEqual([0, 2, "👎"])
    }
  })

  it("always arrives at the new text", () => {
    let seed = 7
    const random = (limit: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
      return seed % limit
    }
    const line = () => "ab{}".repeat(3).slice(random(6), 6 + random(6))
    for (let round = 0; round < 400; round += 1) {
      const before = Array.from({ length: random(12) }, line)
      const after = [...before]
      for (let edit = 0; edit <= random(4); edit += 1) {
        after.splice(
          random(after.length + 1),
          random(3),
          ...[line(), line()].slice(random(3))
        )
      }
      const [left, right] = [before.join("\n"), after.join("\n")]
      expect(applyEdits(left, getTextEdits(left, right))).toBe(right)
    }
  })

  it("finds its way through a rewrite too long to compare line by line", () => {
    const lines = Array.from({ length: 3000 }, (_, index) => `line ${index}`)
    const after = lines.flatMap((line, index) =>
      index % 7 === 0 ? [`${line}!`, "new"] : index % 11 === 0 ? [] : [line]
    )
    const [left, right] = [lines.join("\n"), after.join("\n")]
    const edits = getTextEdits(left, right)
    expect(applyEdits(left, edits)).toBe(right)
    expect(edits.length).toBeGreaterThan(300)
  })
})

describe("conflicts", () => {
  const file = [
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
  ]

  it("reads both sides, their names and what they came from", () => {
    const [conflict, ...rest] = findCodeConflicts(file)
    expect(rest).toEqual([])
    expect(conflict).toMatchObject({
      from: 2,
      to: 9,
      current: { label: "main", from: 3, to: 3, text: "let b = 1\n" },
      base: { label: "base", from: 5, to: 5, text: "let b\n" },
      incoming: { label: "feature/two", from: 7, to: 8 },
    })
    if (!conflict) return
    expect(resolveCodeConflict(conflict, "incoming")).toBe("let b = 2\nlet c\n")
    expect(resolveCodeConflict(conflict, "both")).toBe(
      "let b = 1\nlet b = 2\nlet c\n"
    )
  })

  it("takes an empty side, and skips one that never closes", () => {
    const [conflict] = findCodeConflicts([
      "<<<<<<< HEAD",
      "=======",
      "a",
      ">>>>>>> x",
    ])
    expect(conflict?.current).toMatchObject({ from: 2, to: 1, text: "" })
    expect(findCodeConflicts(["<<<<<<< HEAD", "a", "======="])).toEqual([])
    // Underlines in prose are not markers.
    expect(findCodeConflicts(["Title", "======="])).toEqual([])
  })
})

describe("settings", () => {
  it("means what VS Code means by each font key", () => {
    expect(getCodeEditorFont({})).toEqual({})
    expect(getCodeEditorFont({ fontFamily: "Fira Code" }).fontFamily).toBe(
      '"Fira Code", ui-monospace, monospace'
    )
    expect(
      getCodeEditorFont({ fontFamily: "Menlo, monospace" }).fontFamily
    ).toBe("Menlo, monospace, ui-monospace, monospace")
    expect(getCodeEditorFont({ lineHeight: 0 }).lineHeight).toContain("1.5em")
    expect(getCodeEditorFont({ lineHeight: 1.8 }).lineHeight).toContain("1.8em")
    expect(getCodeEditorFont({ lineHeight: 24 }).lineHeight).toBe("24px")
    expect(getCodeEditorFont({ fontLigatures: "'ss01'" })).toEqual({
      fontFeatureSettings: "'ss01'",
    })
    expect(getCodeEditorFont({ fontLigatures: true })).toEqual({})
  })

  it("clears the way for a screen reader", () => {
    expect(
      resolveCodeEditorSettings({
        accessibilitySupport: "on",
        wordWrap: "on",
        stickyScroll: true,
      })
    ).toMatchObject({ wordWrap: "off", stickyScroll: false, folding: false })
    expect(resolveCodeEditorSettings({ tabSize: undefined }).tabSize).toBe(2)
  })
})

describe("languages", () => {
  const languages = [
    { name: "jsx", label: "JSX", keywords: ["jsx"] },
    { name: "typescript", label: "TypeScript", keywords: ["ts", "mts"] },
    { name: "tsx", label: "TSX", keywords: ["tsx"] },
    { name: "bash", label: "Bash", keywords: ["sh", "zsh"] },
    { name: "postscript", label: "PostScript", keywords: ["ps"] },
  ]
  const find = (search: string) =>
    findLanguages(languages, search).map(({ name }) => name)

  it("puts what was meant first", () => {
    expect(find("ts")).toEqual(["typescript", "tsx", "postscript"])
    expect(find(" .TS ")).toEqual(find("ts"))
    expect(find("sh")).toEqual(["bash"])
    expect(find("script")).toEqual(["typescript", "postscript"])
    expect(find("cobol")).toEqual([])
    expect(find("")).toEqual(languages.map(({ name }) => name))
  })

  it("offers the ones an app names, in its list's order", () => {
    const pick = (names?: string[]) =>
      pickLanguages(languages, names).map(({ name }) => name)
    expect(pick(["sh", "typescript"])).toEqual(["typescript", "bash"])
    expect(pick()).toHaveLength(5)
  })
})

describe("minimap", () => {
  it("follows the scroll from the first line to the last", () => {
    const scroll = { top: 0, height: 26_000, visible: 520 }
    const start = getMinimapLayout(scroll, 300, 1000)
    expect(start).toMatchObject({ offset: 0, top: 6 })
    const end = getMinimapLayout({ ...scroll, top: 25_480 }, 300, 1000)
    expect(end.offset).toBe(1000 * 3 + 12 - 300)
    expect(end.top + end.size).toBeLessThanOrEqual(300)
  })
})

describe("first paint", () => {
  it("draws one line per line, and stops at a tall screen's worth", () => {
    expect(highlightCodePreview("", null)).toHaveLength(1)
    expect(highlightCodePreview("a\n", null)).toHaveLength(2)
    const lines = highlightCodePreview("let a\n".repeat(400), "ts")
    expect(lines).toHaveLength(PREVIEW_LINES)
    expect(lines[0]?.tokens[0]?.kind).toBe("keyword")
  })
})
