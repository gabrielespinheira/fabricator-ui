import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  getStackSkills,
  SKILL_SETS,
  type StackSkill,
} from "@fabricator-ui/setup"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  findPackageDir,
  installStackSkills,
  readProjectManifests,
  SKILL_LOCK,
  type SkillLock,
} from "./agent-skills"

const GITHUB_SKILL: StackSkill = {
  name: "hono",
  source: { kind: "github", repo: "honojs/skills", path: "skills/hono" },
}

const LOCK: SkillLock = {
  repos: { "honojs/skills": "abc123" },
  skills: { hono: ["SKILL.md", "references/routing.md"] },
}

/** Answers from a map of URLs, and 404 for the rest. */
function fakeFetch(files: Record<string, string>) {
  const requested: string[] = []
  const fetch = async (url: string) => {
    requested.push(url)
    const body = files[url]
    return {
      ok: body !== undefined,
      status: body === undefined ? 404 : 200,
      arrayBuffer: async () =>
        new TextEncoder().encode(body ?? "").buffer as ArrayBuffer,
    }
  }
  return { fetch, requested }
}

describe("the skill lock", () => {
  it("pins every GitHub skill, with its SKILL.md", () => {
    for (const skill of getStackSkills(SKILL_SETS)) {
      if (skill.source.kind !== "github") continue
      expect(SKILL_LOCK.repos[skill.source.repo], skill.name).toMatch(
        /^[0-9a-f]{40}$/
      )
      expect(SKILL_LOCK.skills[skill.name], skill.name).toContain("SKILL.md")
    }
  })

  it("holds nothing the skill sets don't name", () => {
    const names = getStackSkills(SKILL_SETS).map(({ name }) => name)
    for (const name of Object.keys(SKILL_LOCK.skills)) {
      expect(names).toContain(name)
    }
  })
})

describe("installStackSkills", () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "fabricator-stack-skills-"))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  const read = (file: string) => readFileSync(path.join(root, file), "utf8")

  it("fetches a GitHub skill at its pinned commit into each assistant's folder", async () => {
    const base = "https://raw.githubusercontent.com/honojs/skills/abc123"
    const { fetch, requested } = fakeFetch({
      [`${base}/skills/hono/SKILL.md`]: "# Hono",
      [`${base}/skills/hono/references/routing.md`]: "# Routing",
    })
    mkdirSync(path.join(root, ".claude/skills/hono"), { recursive: true })
    writeFileSync(path.join(root, ".claude/skills/hono/stale.md"), "old")

    const results = await installStackSkills(
      root,
      ["claude", "codex"],
      [GITHUB_SKILL],
      { appDirs: [], fetch, lock: LOCK }
    )

    expect(results).toEqual([{ name: "hono" }])
    expect(requested).toHaveLength(2)
    for (const folder of [".claude/skills/hono", ".agents/skills/hono"]) {
      expect(read(`${folder}/SKILL.md`)).toBe("# Hono")
      expect(read(`${folder}/references/routing.md`)).toBe("# Routing")
    }
    // A fresh copy replaces the old one whole.
    expect(existsSync(path.join(root, ".claude/skills/hono/stale.md"))).toBe(
      false
    )
  })

  it("reports a skill it can't fetch, and writes none of it", async () => {
    const { fetch } = fakeFetch({
      "https://raw.githubusercontent.com/honojs/skills/abc123/skills/hono/SKILL.md":
        "# Hono",
    })
    const [result] = await installStackSkills(
      root,
      ["claude"],
      [GITHUB_SKILL],
      { appDirs: [], fetch, lock: LOCK }
    )
    expect(result?.error).toContain("404")
    expect(existsSync(path.join(root, ".claude/skills/hono"))).toBe(false)
  })

  it("copies a package's skill from the version the project installed", async () => {
    const app = path.join(root, "apps/web")
    const skillDir = path.join(
      root,
      "node_modules/@tanstack/react-start/skills/react-start"
    )
    mkdirSync(path.join(skillDir, "server-components"), { recursive: true })
    writeFileSync(
      path.join(root, "node_modules/@tanstack/react-start/package.json"),
      "{}"
    )
    writeFileSync(path.join(skillDir, "SKILL.md"), "# React Start")
    writeFileSync(
      path.join(skillDir, "server-components/SKILL.md"),
      "# Server components"
    )
    mkdirSync(app, { recursive: true })

    const results = await installStackSkills(
      root,
      ["cursor"],
      [
        {
          name: "react-start",
          source: {
            kind: "package",
            package: "@tanstack/react-start",
            path: "skills/react-start",
          },
        },
        {
          name: "start-core",
          source: {
            kind: "package",
            package: "@tanstack/start-client-core",
            path: "skills/start-core",
          },
        },
      ],
      { appDirs: [app] }
    )

    expect(results[0]).toEqual({ name: "react-start" })
    expect(results[1]?.error).toContain("@tanstack/start-client-core")
    expect(read(".agents/skills/react-start/server-components/SKILL.md")).toBe(
      "# Server components"
    )
  })
})

describe("findPackageDir", () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "fabricator-find-package-"))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it("finds a package hoisted above the app", () => {
    const pkg = path.join(root, "node_modules/hono")
    mkdirSync(pkg, { recursive: true })
    writeFileSync(path.join(pkg, "package.json"), "{}")
    mkdirSync(path.join(root, "apps/api"), { recursive: true })
    expect(findPackageDir("hono", [path.join(root, "apps/api")])).toBe(
      realpathSync(pkg)
    )
    expect(findPackageDir("convex", [root])).toBeUndefined()
  })
})

describe("readProjectManifests", () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "fabricator-manifests-"))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it("reads the root's and each workspace's package.json", () => {
    writeFileSync(path.join(root, "package.json"), '{"devDependencies":{}}')
    for (const workspace of ["apps/web", "packages/backend"]) {
      mkdirSync(path.join(root, workspace), { recursive: true })
      writeFileSync(
        path.join(root, workspace, "package.json"),
        `{"dependencies":{"${workspace}":"1"}}`
      )
    }
    // A folder without a package.json, and one that isn't JSON, are skipped.
    mkdirSync(path.join(root, "apps/notes"), { recursive: true })
    mkdirSync(path.join(root, "apps/broken"), { recursive: true })
    writeFileSync(path.join(root, "apps/broken/package.json"), "{")
    expect(
      readProjectManifests(root).map(({ dir }) => path.relative(root, dir))
    ).toEqual(["", "apps/web", "packages/backend"])
  })
})
