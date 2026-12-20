import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { describe, expect, test } from "vitest"

// `bun lint`, `bun fmt` and `bun check` run a package's script of the same
// name when it has one. Bun before 1.5 has no `bun lint`, so a `lint` script
// that calls `bun lint` (or another script calling it beside one) runs itself
// until the machine runs out of processes. Name scripts so that never happens.
const BUILT_INS = ["lint", "fmt", "check", "compile"]

function findShadowedBuiltIns(scripts: Record<string, string>) {
  return Object.entries(scripts).flatMap(([name, command]) =>
    BUILT_INS.filter(
      (builtIn) =>
        builtIn in scripts && new RegExp(`\\bbun ${builtIn}\\b`).test(command)
    ).map((builtIn) => `${name} calls \`bun ${builtIn}\``)
  )
}

describe("findShadowedBuiltIns", () => {
  test("finds a script that calls a built-in its package shadows", () => {
    expect(findShadowedBuiltIns({ lint: "bun lint" })).toEqual([
      "lint calls `bun lint`",
    ])
    expect(
      findShadowedBuiltIns({
        check: "bun run typecheck",
        typecheck: "bun check",
      })
    ).toEqual(["typecheck calls `bun check`"])
  })

  test("allows built-ins no script shadows", () => {
    expect(
      findShadowedBuiltIns({
        "lint:code": "bun lint",
        check: "bun fmt --check",
      })
    ).toEqual([])
  })
})

test("no package script calls a Bun built-in its package shadows", () => {
  const files = execFileSync("git", ["ls-files", "*package.json"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)
  const problems = files.flatMap((file) => {
    const { scripts = {} } = JSON.parse(readFileSync(file, "utf8")) as {
      scripts?: Record<string, string>
    }
    return findShadowedBuiltIns(scripts).map((problem) => `${file}: ${problem}`)
  })
  expect(problems).toEqual([])
})
