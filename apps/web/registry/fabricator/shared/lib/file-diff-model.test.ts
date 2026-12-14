import { describe, expect, it } from "vitest"

import {
  diffWords,
  foldUnchangedLines,
  getFileDiffWordChanges,
  getFileDiffCounts,
  getFileDiffShare,
  highlightFileDiff,
  InvalidPatchError,
  isFileDiffTooLarge,
  parsePatch,
  splitFilePath,
  splitTokensAtRanges,
  toSplitRows,
  type FileDiffLine,
} from "./file-diff-model"
import { type SyntaxToken } from "./syntax-highlight-model"

const PATCH = [
  "diff --git a/src/agents/runner.ts b/src/agents/runner.ts",
  "index 3f1c2aa..8b0d9e1 100644",
  "--- a/src/agents/runner.ts",
  "+++ b/src/agents/runner.ts",
  "@@ -18,4 +18,5 @@ export async function run(task: Task) {",
  "   const started = performance.now()",
  "-  const result = await tool.call(task.input)",
  "-  return result",
  "+  const controller = new AbortController()",
  "+  try {",
  "+    return await tool.call(task.input, { signal: controller.signal })",
  " }",
  "\\ No newline at end of file",
].join("\n")

const context = (content: string, oldNumber: number, newNumber: number) =>
  ({ kind: "context", content, oldNumber, newNumber }) as const
const added = (content: string, newNumber: number) =>
  ({ kind: "added", content, newNumber }) as const
const removed = (content: string, oldNumber: number) =>
  ({ kind: "removed", content, oldNumber }) as const

describe("parsePatch", () => {
  it("reads a git patch into numbered lines", () => {
    const [file] = parsePatch(PATCH)
    expect(file.path).toBe("src/agents/runner.ts")
    expect(file.change).toBe("modified")
    expect(file.isBinary).toBe(false)
    expect(file.lines).toEqual([
      {
        kind: "hunk",
        content: "@@ -18,4 +18,5 @@ export async function run(task: Task) {",
      },
      context("  const started = performance.now()", 18, 18),
      removed("  const result = await tool.call(task.input)", 19),
      removed("  return result", 20),
      added("  const controller = new AbortController()", 19),
      added("  try {", 20),
      added(
        "    return await tool.call(task.input, { signal: controller.signal })",
        21
      ),
      context("}", 21, 22),
    ])
  })

  it("reads new, deleted and renamed files", () => {
    const [created, deleted, renamed] = parsePatch(
      [
        "diff --git a/docs/plan.md b/docs/plan.md",
        "new file mode 100644",
        "--- /dev/null",
        "+++ b/docs/plan.md",
        "@@ -0,0 +1,1 @@",
        "+# Plan",
        "diff --git a/styles/legacy.css b/styles/legacy.css",
        "deleted file mode 100644",
        "--- a/styles/legacy.css",
        "+++ /dev/null",
        "@@ -1 +0,0 @@",
        "-.legacy {}",
        "diff --git a/lib/trace.ts b/lib/trace-model.ts",
        "similarity index 90%",
        "rename from lib/trace.ts",
        "rename to lib/trace-model.ts",
      ].join("\n")
    )
    expect(created).toMatchObject({ path: "docs/plan.md", change: "added" })
    expect(created.lines.at(-1)).toEqual(added("# Plan", 1))
    expect(deleted).toMatchObject({
      path: "styles/legacy.css",
      change: "deleted",
    })
    expect(renamed).toMatchObject({
      path: "lib/trace-model.ts",
      previousPath: "lib/trace.ts",
      change: "renamed",
      lines: [],
    })
  })

  it("marks binary files", () => {
    const [file] = parsePatch(
      [
        "diff --git a/public/logo.png b/public/logo.png",
        "Binary files a/public/logo.png and b/public/logo.png differ",
      ].join("\n")
    )
    expect(file).toMatchObject({ path: "public/logo.png", isBinary: true })
  })

  it("reads a bare hunk with no file header", () => {
    const [file] = parsePatch("@@ -1,2 +1,2 @@\n a\n-b\n+c")
    expect(file.path).toBeUndefined()
    expect(getFileDiffCounts(file.lines)).toEqual({ added: 1, removed: 1 })
  })

  it("keeps a half-streamed hunk", () => {
    const [file] = parsePatch("@@ -1,9 +1,9 @@\n a\n-b\n+c")
    expect(file.lines.at(-1)).toEqual(added("c", 2))
  })

  it("reads a blank line inside a hunk as an empty unchanged line", () => {
    const [file] = parsePatch("@@ -1,3 +1,3 @@\n a\n\n-b\n+c")
    expect(file.lines[2]).toEqual(context("", 2, 2))
  })

  it("drops the newline a patch ends with", () => {
    const [file] = parsePatch("@@ -1,1 +1,1 @@\n-a\n+b\n")
    expect(file.lines.at(-1)).toEqual(added("b", 1))
  })

  it("throws on a malformed hunk header", () => {
    expect(() => parsePatch("@@ -x +1 @@\n a")).toThrow(InvalidPatchError)
  })

  it("returns nothing for an empty patch", () => {
    expect(parsePatch("")).toEqual([])
  })
})

describe("getFileDiffShare", () => {
  it("splits five squares by the share of added and removed lines", () => {
    expect(getFileDiffShare(12, 4)).toEqual([
      "added",
      "added",
      "added",
      "added",
      "removed",
    ])
  })

  it("keeps one square for a side that changed at all", () => {
    expect(getFileDiffShare(400, 1)).toEqual([
      "added",
      "added",
      "added",
      "added",
      "removed",
    ])
  })

  it("leaves small edits partly empty", () => {
    expect(getFileDiffShare(1, 1)).toEqual([
      "added",
      "removed",
      "empty",
      "empty",
      "empty",
    ])
  })

  it("is all empty with no changes", () => {
    expect(getFileDiffShare(0, 0)).toEqual(Array(5).fill("empty"))
  })
})

describe("foldUnchangedLines", () => {
  const unchanged = (from: number, count: number): FileDiffLine[] =>
    Array.from({ length: count }, (_, index) =>
      context(`line ${from + index}`, from + index, from + index)
    )

  it("folds a long run between changes, keeping three lines each side", () => {
    const lines = [removed("old", 1), ...unchanged(2, 12), added("new", 14)]
    const rows = foldUnchangedLines(lines)
    expect(rows.map((row) => row.type)).toEqual([
      "line",
      "line",
      "line",
      "line",
      "fold",
      "line",
      "line",
      "line",
      "line",
    ])
    const fold = rows[4]
    expect(fold.type === "fold" && fold.lines.length).toBe(6)
  })

  it("folds the end of a file after the last change", () => {
    const rows = foldUnchangedLines([added("new", 1), ...unchanged(2, 24)])
    expect(rows.at(-1)).toMatchObject({ type: "fold" })
    expect(rows).toHaveLength(1 + 3 + 1)
  })

  it("leaves short runs open", () => {
    const lines = [removed("old", 1), ...unchanged(2, 6), added("new", 8)]
    expect(foldUnchangedLines(lines).every((row) => row.type === "line")).toBe(
      true
    )
  })

  it("gives each fold a stable id from its first line", () => {
    const rows = foldUnchangedLines([added("new", 1), ...unchanged(2, 24)])
    expect(rows.at(-1)).toMatchObject({ id: "fold-5" })
  })

  it("folds a streaming tail at once, so no line shows and then hides", () => {
    const lines = [added("new", 1), ...unchanged(2, 5)]
    const rows = foldUnchangedLines(lines, { isOpenEnded: true })
    expect(rows.map((row) => row.type)).toEqual([
      "line",
      "line",
      "line",
      "line",
      "fold",
    ])
    expect(rows.at(-1)).toMatchObject({ id: "fold-5" })
    expect(foldUnchangedLines(lines).every((row) => row.type === "line")).toBe(
      true
    )
  })

  it("keeps a streaming run open until a change arrives", () => {
    const rows = foldUnchangedLines(unchanged(1, 8), { isOpenEnded: true })
    expect(rows.every((row) => row.type === "line")).toBe(true)
  })

  it("drops the opening hunk header and marks later ones as a gap", () => {
    const first = { kind: "hunk", content: "@@ -1,2 +1,2 @@" } as const
    const second = { kind: "hunk", content: "@@ -40,2 +40,2 @@ run" } as const
    const rows = foldUnchangedLines([
      first,
      removed("a", 1),
      added("A", 1),
      second,
      removed("b", 40),
      added("B", 40),
    ])
    expect(rows.map((row) => row.type)).toEqual([
      "line",
      "line",
      "gap",
      "line",
      "line",
    ])
    expect(rows[2]).toEqual({ type: "gap", id: "gap-40", line: second })
  })
})

describe("toSplitRows", () => {
  it("pairs removed lines with the added lines that replace them", () => {
    const rows = toSplitRows([
      context("a", 1, 1),
      removed("b", 2),
      removed("c", 3),
      added("B", 2),
      context("d", 4, 3),
    ])
    expect(rows).toEqual([
      { old: context("a", 1, 1), new: context("a", 1, 1) },
      { old: removed("b", 2), new: added("B", 2) },
      { old: removed("c", 3), new: undefined },
      { old: context("d", 4, 3), new: context("d", 4, 3) },
    ])
  })

  it("drops the opening hunk header and marks later ones as a gap", () => {
    const hunk = (content: string) => ({ kind: "hunk", content }) as const
    expect(
      toSplitRows([
        hunk("@@ -1 +1 @@"),
        context("a", 1, 1),
        hunk("@@ -9 +9 @@"),
        context("b", 9, 9),
      ])
    ).toEqual([
      { old: context("a", 1, 1), new: context("a", 1, 1) },
      { gap: "gap-9" },
      { old: context("b", 9, 9), new: context("b", 9, 9) },
    ])
  })
})

describe("highlightFileDiff", () => {
  it("colours each side in the file's language", () => {
    const tokens = highlightFileDiff(
      [removed("const a = 1", 1), added("const a = 2", 1)],
      "typescript"
    )
    expect(tokens).toHaveLength(2)
    expect(tokens[0].find((token) => token.content === "const")?.kind).toBe(
      "keyword"
    )
    expect(tokens[1].map((token) => token.content).join("")).toBe("const a = 2")
  })

  it("keeps a string open across lines on the side it belongs to", () => {
    const tokens = highlightFileDiff(
      [context("const a = `one", 1, 1), removed("two`", 2), added("three`", 2)],
      "typescript"
    )
    expect(tokens[1][0].kind).toBe(tokens[2][0].kind)
  })

  it("leaves hunk headers plain", () => {
    const [tokens] = highlightFileDiff(
      [{ kind: "hunk", content: "@@ -1 +1 @@" }],
      "typescript"
    )
    expect(tokens).toEqual([
      {
        content: "@@ -1 +1 @@",
        kind: "plain",
        isStrong: false,
        isEmphasis: false,
      },
    ])
  })
})

describe("splitFilePath", () => {
  it("splits the folder from the name", () => {
    expect(splitFilePath("src/agents/runner.ts")).toEqual({
      directory: "src/agents/",
      name: "runner.ts",
    })
    expect(splitFilePath("bun.lock")).toEqual({
      directory: "",
      name: "bun.lock",
    })
  })
})

describe("isFileDiffTooLarge", () => {
  it("is too large past 1,000 changed lines", () => {
    expect(isFileDiffTooLarge({ added: 600, removed: 400 })).toBe(false)
    expect(isFileDiffTooLarge({ added: 600, removed: 401 })).toBe(true)
  })
})

describe("diffWords", () => {
  const text = (line: string, ranges: { start: number; end: number }[]) =>
    ranges.map(({ start, end }) => line.slice(start, end))

  it("marks the words added between two versions of a line", () => {
    const before = "  return result"
    const after = "  return await result"
    const changes = diffWords(before, after)
    expect(changes).not.toBeNull()
    expect(text(after, changes!.added)).toEqual(["await"])
    expect(changes!.removed).toEqual([])
  })

  it("marks a replaced word on both sides", () => {
    const before = "const delay = 250"
    const after = "const delay = 1000"
    const changes = diffWords(before, after)!
    expect(text(before, changes.removed)).toEqual(["250"])
    expect(text(after, changes.added)).toEqual(["1000"])
  })

  it("joins neighbouring changed words into one range", () => {
    const before = "call(task.input)"
    const after = "call(task.input, { signal })"
    const changes = diffWords(before, after)!
    expect(text(after, changes.added)).toEqual([", { signal }"])
  })

  it("marks nothing when the lines share too little", () => {
    expect(
      diffWords("const result = await tool.call(input)", "try {")
    ).toBeNull()
  })

  it("marks nothing for identical lines", () => {
    expect(diffWords("same", "same")).toEqual({ removed: [], added: [] })
  })
})

describe("getFileDiffWordChanges", () => {
  const line = (
    kind: FileDiffLine["kind"],
    content: string,
    number: number
  ): FileDiffLine => ({
    kind,
    content,
    oldNumber: kind === "added" ? undefined : number,
    newNumber: kind === "removed" ? undefined : number,
  })

  it("pairs each removed line with the added line in its place", () => {
    const lines = [
      line("context", "function f() {", 1),
      line("removed", "  const delay = 250", 2),
      line("removed", "  return delay", 3),
      line("added", "  const delay = 1000", 2),
      line("added", "  return delay * 2", 3),
      line("added", "  // more", 4),
    ]
    const changes = getFileDiffWordChanges(lines)
    expect(changes.get(lines[1]!)).toHaveLength(1)
    expect(changes.get(lines[3]!)).toHaveLength(1)
    expect(changes.get(lines[4]!)).toHaveLength(1)
    expect(changes.has(lines[5]!)).toBe(false)
    expect(changes.has(lines[0]!)).toBe(false)
  })

  it("leaves additions with no removed line before them unmarked", () => {
    const lines = [
      line("context", "a", 1),
      line("added", "b", 2),
      line("removed", "c", 2),
    ]
    expect(getFileDiffWordChanges(lines).size).toBe(0)
  })
})

describe("splitTokensAtRanges", () => {
  const token = (content: string, kind: SyntaxToken["kind"] = "plain") => ({
    content,
    kind,
    isStrong: false,
    isEmphasis: false,
  })

  it("cuts tokens where a changed range starts and ends", () => {
    const segments = splitTokensAtRanges(
      [token("const", "keyword"), token(" delay = "), token("250", "constant")],
      [{ start: 8, end: 17 }]
    )
    expect(
      segments.map((segment) => [
        segment.isChanged,
        segment.tokens.map((t) => `${t.kind}:${t.content}`),
      ])
    ).toEqual([
      [false, ["keyword:const", "plain: de"]],
      [true, ["plain:lay = ", "constant:250"]],
    ])
  })

  it("keeps the tokens whole when nothing changed", () => {
    const tokens = [token("a"), token("b")]
    expect(splitTokensAtRanges(tokens, [])).toEqual([
      { isChanged: false, tokens },
    ])
  })
})
