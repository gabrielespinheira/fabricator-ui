import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

// The agent skill teaches the App Shell by its parts, so the parts it names
// must exist and every part it exports must be taught.

const SHELL_SOURCE_PATH = path.join(
  import.meta.dirname,
  "../registry/fabricator/shared/ui/app-shell.tsx"
)
const SKILL_DIRECTORY = path.join(
  import.meta.dirname,
  "../../../skills/fabricator"
)
const SHELL_PART = /\bAppShell[A-Z]\w*/g

function readSkill(file: string) {
  return readFileSync(path.join(SKILL_DIRECTORY, file), "utf8")
}

const taught = [
  "app-shell.md",
  "recipes/app-shell.md",
  "recipes/app-shell-parts.md",
]
  .map(readSkill)
  .join("\n")
const exported = readFileSync(SHELL_SOURCE_PATH, "utf8")
  .split("\nexport {")
  .at(-1)
const components = exported?.replace(/^\s*type .+$/gm, "")

describe("the agent skill's App Shell reference", () => {
  it("names only parts the App Shell exports", () => {
    const named = new Set(taught.match(SHELL_PART))
    expect([...named].filter((part) => !exported?.includes(part))).toEqual([])
  })

  it("teaches every part a frame is composed from", () => {
    const parts = new Set(components?.match(SHELL_PART))
    expect(
      [...parts].filter((part) => !new RegExp(`\\b${part}\\b`).test(taught))
    ).toEqual([])
  })
})
