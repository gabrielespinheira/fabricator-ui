import { describe, expect, it } from "vitest"

import {
  getChangedFiles,
  runCommand,
} from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-commands"
import { createSaasState } from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-data"
import {
  NORTHWIND,
  saasReducer,
} from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-model"

const start = createSaasState(new Date(2026, 10, 25, 9, 41))
const type = (command: string, state = start) =>
  runCommand(command, state).map(({ mark, text }) =>
    mark ? `${mark} ${text}` : text
  )

describe("saas-01 terminal", () => {
  it("answers from the files the editor has open", () => {
    expect(type("git status")).toEqual([
      "On branch fix/stream-export",
      "Differs from main:",
      "A src/export/export.test.ts",
      "M src/export/export.ts",
    ])
    expect(type("ls")).toEqual(["README.md  package.json  src/"])
    expect(type("ls src/")).toEqual(["export/  lib/"])

    const edited = [
      {
        type: "file-draft" as const,
        path: "README.md",
        draft: "# Acme\n",
      },
      { type: "file-save" as const, path: "README.md" },
    ].reduce(saasReducer, start)
    expect(type("cat ./README.md", edited)).toEqual(["# Acme"])
    expect(type("git diff README.md", edited)).toContain("+ # Acme")
  })

  it("has nothing left to compare after the merge", () => {
    const merged = saasReducer(start, { type: "merge" })
    expect(getChangedFiles(merged.files)).toEqual([])
    expect(type("git status", merged)).toEqual([
      "On branch main",
      "Nothing differs from main",
    ])
    expect(type("git diff", merged)).toEqual([])
  })

  it("says what it can't run or find", () => {
    expect(type("")).toEqual([])
    expect(type("rm -rf /")[0]).toBe("zsh: command not found: rm -rf /")
    expect(type(`cat ${NORTHWIND.ticket}`)[0]).toMatch(/No such file/)
    expect(type("ls nowhere")[0]).toMatch(/No such file/)
    expect(type("git diff nowhere.ts")[0]).toMatch(/No such file/)
  })
})
