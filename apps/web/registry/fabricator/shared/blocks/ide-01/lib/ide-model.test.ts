import { describe, expect, it } from "bun:test"

import { checkProject } from "@/registry/fabricator/shared/blocks/ide-01/lib/ide-checks"
import {
  getWords,
  runCommand,
} from "@/registry/fabricator/shared/blocks/ide-01/lib/ide-commands"
import { PROJECT } from "@/registry/fabricator/shared/blocks/ide-01/lib/ide-data"
import {
  countMatches,
  findByName,
  findInFiles,
  getDiff,
  getFileNodes,
  getPathError,
  getReplacement,
  type IdeQuery,
  parseTabId,
  toTabId,
} from "@/registry/fabricator/shared/blocks/ide-01/lib/ide-model"
import { createIdeProject } from "@/registry/fabricator/shared/blocks/ide-01/lib/ide-project"
import { getTestRun } from "@/registry/fabricator/shared/blocks/ide-01/lib/ide-tests"

const FORMAT = "src/lib/format.ts"
const CURRENCIES = "src/lib/currencies.ts"
const ORDERS = "src/lib/orders.ts"

const open = () => createIdeProject(PROJECT)
type Project = ReturnType<typeof open>

const getFile = (project: Project, path: string) =>
  project.getSnapshot().files.find((file) => file.path === path)
const getChanges = (project: Project) =>
  project
    .getSnapshot()
    .files.filter(({ staged, unstaged }) => staged || unstaged)
    .map(({ path }) => path)

const query = (text: string, rest: Partial<IdeQuery> = {}): IdeQuery => ({
  text,
  isCaseSensitive: false,
  isWholeWord: false,
  isRegex: false,
  ...rest,
})

describe("the project", () => {
  it("knows what changed since the last commit", () => {
    const project = open()
    expect(getChanges(project)).toEqual([
      "src/cart/cart.tsx",
      CURRENCIES,
      FORMAT,
    ])
    expect(getFile(project, CURRENCIES)?.unstaged).toBe("untracked")
    expect(getFile(project, FORMAT)?.unstaged).toBe("modified")
  })

  it("follows an edit everywhere, and its undo", () => {
    const project = open()
    let calls = 0
    project.subscribe(() => calls++)
    const document = project.getDocument(ORDERS)
    document?.edit([{ from: 0, insert: "// Orders\n" }])
    expect(calls).toBe(1)
    expect(getFile(project, ORDERS)).toMatchObject({
      isDirty: true,
      unstaged: "modified",
    })
    document?.undo()
    expect(getFile(project, ORDERS)).toMatchObject({
      isDirty: false,
      unstaged: null,
    })
  })

  it("gives the same snapshot while only the text changes", () => {
    const project = open()
    const document = project.getDocument(FORMAT)
    document?.edit([{ from: 0, insert: "a" }])
    const before = project.getSnapshot()
    document?.edit([{ from: 0, insert: "b" }])
    expect(project.getSnapshot()).toBe(before)
    expect(project.getVersion()).toBe(2)
  })

  it("stages a file as it is, and shows what came after apart", () => {
    const project = open()
    project.stage([FORMAT])
    expect(getFile(project, FORMAT)).toMatchObject({
      staged: "modified",
      unstaged: null,
    })
    project.getDocument(FORMAT)?.edit([{ from: 0, insert: "// Later\n" }])
    expect(getFile(project, FORMAT)).toMatchObject({
      staged: "modified",
      unstaged: "modified",
    })
    project.discard([FORMAT])
    expect(project.getText(FORMAT)).toBe(project.getStaged(FORMAT))
  })

  it("commits what's staged and leaves the rest", () => {
    const project = open()
    project.stage([CURRENCIES])
    const { files, undo } = project.commit()
    expect(files.map(({ path }) => path)).toEqual([CURRENCIES])
    expect(getChanges(project)).toEqual(["src/cart/cart.tsx", FORMAT])
    expect(project.getSnapshot().ahead).toBe(1)
    undo()
    expect(getFile(project, CURRENCIES)?.staged).toBe("added")
    expect(project.getSnapshot().ahead).toBe(0)
  })

  it("commits everything when nothing is staged", () => {
    const project = open()
    expect(project.commit().files).toHaveLength(3)
    expect(getChanges(project)).toEqual([])
  })

  it("discards a change, and takes that back", () => {
    const project = open()
    const text = project.getText(FORMAT)
    const undo = project.discard([FORMAT, CURRENCIES])
    expect(project.getText(FORMAT)).toBe(project.getHead(FORMAT))
    expect(project.getText(CURRENCIES)).toBeNull()
    undo()
    expect(project.getText(FORMAT)).toBe(text)
    expect(getFile(project, CURRENCIES)?.unstaged).toBe("untracked")
  })

  it("deletes a file, and brings it back with its undo", () => {
    const project = open()
    const document = project.getDocument(ORDERS)
    document?.edit([{ from: 0, insert: "x" }])
    const undo = project.remove(ORDERS)
    expect(getFile(project, ORDERS)).toMatchObject({
      exists: false,
      unstaged: "deleted",
    })
    undo()
    expect(project.getDocument(ORDERS)?.canUndo).toBe(true)
  })

  it("renames a file, and takes that back", () => {
    const project = open()
    const undo = project.rename(ORDERS, "src/lib/order.ts")
    expect(getFile(project, "src/lib/order.ts")?.unstaged).toBe("untracked")
    undo()
    expect(getFile(project, "src/lib/order.ts")).toBeUndefined()
    expect(getFile(project, ORDERS)?.unstaged).toBeNull()
  })
})

describe("the tree", () => {
  it("puts folders first, and marks what changed", () => {
    const nodes = getFileNodes(open().getSnapshot().files)
    expect(nodes.map(({ name }) => name)).toEqual([
      "src",
      "tests",
      "index.html",
      "package.json",
      "README.md",
      "tsconfig.json",
    ])
    const lib = nodes[0]?.children?.find(({ name }) => name === "lib")
    expect(lib?.children?.find(({ id }) => id === FORMAT)?.status).toBe(
      "modified"
    )
  })

  it("says why a name won't do", () => {
    const { files } = open().getSnapshot()
    expect(getPathError("src/lib/tax.ts", files)).toBeNull()
    expect(getPathError("", files)).toContain("name")
    expect(getPathError(FORMAT, files)).toContain("already")
    expect(getPathError(`${FORMAT}/a.ts`, files)).toContain("not a folder")
    expect(getPathError("src//a.ts", files)).toContain("folder")
  })
})

describe("finding text", () => {
  const files = [
    { path: "a.ts", text: "const Price = 1\nconst price = price2" },
    { path: "b.ts", text: "nothing" },
  ]

  it("finds it in every file, by its place", () => {
    const [first] = findInFiles(files, query("price"))
    expect(first?.path).toBe("a.ts")
    expect(first?.matches.map(({ line, column }) => [line, column])).toEqual([
      [1, 7],
      [2, 7],
      [2, 15],
    ])
  })

  it("can mind the case, and stop at a word's end", () => {
    const count = (rest: Partial<IdeQuery>) =>
      countMatches(findInFiles(files, query("price", rest)))
    expect(count({ isCaseSensitive: true })).toBe(2)
    expect(count({ isWholeWord: true })).toBe(2)
  })

  it("takes an expression, and waits while it isn't one", () => {
    const rest = { isRegex: true }
    expect(countMatches(findInFiles(files, query("price\\d", rest)))).toBe(1)
    expect(findInFiles(files, query("(", rest))).toEqual([])
    expect(findInFiles(files, query("x*", rest))).toEqual([])
  })

  it("puts what an expression caught in its replacement", () => {
    const find = query("(\\w+) = (\\w+)", { isRegex: true })
    const match = findInFiles(files, find)[0]?.matches[1]
    if (!match) throw new Error("No match")
    expect(getReplacement(match, find, "$2: $1 $$")).toBe("price2: price $")
    expect(getReplacement(match, query("price"), "$1")).toBe("$1")
  })
})

describe("finding a file by its name", () => {
  const paths = [
    "src/cart/cart.tsx",
    "src/checkout/checkout.tsx",
    "tests/cart.test.ts",
  ]
  const find = (typed: string) => findByName(paths, typed, (path) => path)

  it("puts the closest first, and drops the rest", () => {
    expect(find("check")).toEqual(["src/checkout/checkout.tsx"])
    expect(find("cktx")).toEqual(["src/checkout/checkout.tsx"])
    expect(find("test")[0]).toBe("tests/cart.test.ts")
    expect(find("")).toEqual(paths)
    expect(find("zebra")).toEqual([])
  })
})

describe("problems", () => {
  const check = (project: Project) => checkProject(project.getTexts())

  it("finds the import that's gone and the one left over", () => {
    expect(
      check(open()).map(({ path, severity, line }) => [path, severity, line])
    ).toEqual([
      ["src/cart/cart.tsx", "warning", 2],
      ["src/checkout/checkout.tsx", "error", 4],
    ])
  })

  it("puts both right with their fixes", () => {
    const project = open()
    for (const { path, fix } of check(project))
      if (fix) project.edit(path, fix.edits)
    expect(check(project)).toEqual([])
    const checkout = project.getText("src/checkout/checkout.tsx")
    expect(checkout).toContain("formatDate(arrival)")
    expect(checkout).not.toContain("formatDay")
    expect(project.getText("src/cart/cart.tsx")).toContain(
      'import { formatPrice } from "../lib/format"'
    )
  })

  it("notices a file that moved away", () => {
    const project = open()
    project.rename(ORDERS, "src/lib/order.ts")
    expect(check(project).map(({ message }) => message)).toContain(
      `There's no file at "../lib/orders".`
    )
  })
})

describe("tests", () => {
  const run = (project: Project) =>
    getTestRun(project.getTexts(), checkProject(project.getTexts()))
      .flatMap(({ tests }) => tests)
      .filter(({ status }) => status === "failed")

  it("fails over the cents until they're back", () => {
    const project = open()
    expect(run(project).map(({ name }) => name)).toEqual(["keeps the cents"])
    const text = project.getText(FORMAT) ?? ""
    project
      .getDocument(FORMAT)
      ?.replaceText(text.replace("    maximumFractionDigits: 0,\n", ""))
    expect(run(project)).toEqual([])
  })

  it("can't start with a broken import", () => {
    const project = open()
    project.rename(FORMAT, "src/lib/money.ts")
    expect(run(project)).toHaveLength(3)
  })
})

describe("the terminal", () => {
  const actions = { commit: () => 1, push: () => {} }
  const run = (project: Project, command: string) =>
    runCommand(command, project, actions).map(({ text }) => text)

  it("reads quotes as one word", () => {
    expect(getWords('git commit -m "Show euros"')).toEqual([
      "git",
      "commit",
      "-m",
      "Show euros",
    ])
  })

  it("stages and tells what changed", () => {
    const project = open()
    expect(run(project, "git add src/lib")).toEqual(["Staged 2 files"])
    expect(run(project, "git status")).toEqual([
      "On branch currencies",
      "Staged:",
      CURRENCIES,
      FORMAT,
      "Not staged:",
      "src/cart/cart.tsx",
    ])
    expect(run(project, "git commit")[0]).toContain("Say what changed")
    expect(run(project, 'git commit -m "Show euros"')[0]).toContain(
      "Show euros"
    )
  })

  it("lists and prints files", () => {
    const project = open()
    expect(run(project, "ls src")).toEqual(["cart/  checkout/  lib/  main.tsx"])
    expect(run(project, "cat nope")).toEqual(["cat: nope: No such file"])
    expect(run(project, "npm start")[0]).toContain("not found")
  })
})

describe("diffs and tabs", () => {
  it("keeps the lines both have", () => {
    expect(getDiff("a\nb\nc", "a\nx\nc")).toEqual([
      { kind: "same", text: "a" },
      { kind: "removed", text: "b" },
      { kind: "added", text: "x" },
      { kind: "same", text: "c" },
    ])
    expect(getDiff("", "a")).toEqual([{ kind: "added", text: "a" }])
  })

  it("reads a tab back from its name", () => {
    const tab = { path: "src/a:b.ts", view: "staged" } as const
    expect(parseTabId(toTabId(tab))).toEqual(tab)
  })
})
