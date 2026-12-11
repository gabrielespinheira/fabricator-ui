import { execFileSync, spawnSync } from "node:child_process"
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, expect, it } from "vitest"

import { BASE_VALUES } from "../packages/setup/src/setup"

const root = mkdtempSync(join(tmpdir(), "fabricator-ignore-"))
const gitOptions = {
  cwd: root,
  encoding: "utf8",
  // A test invoked by a Git hook must only write the fixture's index.
  env: {
    PATH: process.env.PATH,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
  },
} as const
const gitConfig = ["-c", "core.excludesFile=/dev/null"]

beforeAll(() => {
  execFileSync("git", [...gitConfig, "init", "-q"], gitOptions)
  for (const file of [
    ".gitignore",
    "apps/web/.gitignore",
    "demos/react-native/.gitignore",
    "demos/tauri/.gitignore",
    "packages/icons/.gitignore",
  ]) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    copyFileSync(new URL("../" + file, import.meta.url), join(root, file))
  }
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

function expectIgnored(file: string, ignored: boolean) {
  mkdirSync(dirname(join(root, file)), { recursive: true })
  writeFileSync(join(root, file), "")
  const result = spawnSync(
    "git",
    [...gitConfig, "check-ignore", "--no-index", "-v", file],
    gitOptions
  )
  // Verbose output includes negated rules. Quiet mode reports the final decision.
  const decision = spawnSync(
    "git",
    [...gitConfig, "check-ignore", "--no-index", "-q", file],
    gitOptions
  )
  expect(decision.status, file + "\n" + result.stdout + decision.stderr).toBe(
    ignored ? 0 : 1
  )
}

it("covers every authored registry base", () => {
  const bases = fileURLToPath(
    new URL("../apps/web/registry/bases/", import.meta.url)
  )
  const authored = readdirSync(bases).filter((name) =>
    existsSync(join(bases, name, "ui", "_registry.ts"))
  )
  expect(authored.sort()).toEqual([...BASE_VALUES].sort())
})

it.each(BASE_VALUES)(
  "keeps %s scratch files out of Git while the builder is running",
  (base) => {
    const scratch = `apps/web/registry/${base}-fabricator/ui/button.tsx`
    expectIgnored(scratch, true)
    expectIgnored(`apps/web/registry-${base}-fabricator.json`, true)
    expectIgnored(`apps/web/registry/bases/${base}/ui/button.tsx`, false)
    expectIgnored(`apps/web/registry/bases/${base}/ui/_registry.ts`, false)
    execFileSync("git", [...gitConfig, "add", "-f", "--", scratch], gitOptions)
    const guard = spawnSync(
      "bash",
      [
        fileURLToPath(new URL("./check-generated-output.sh", import.meta.url)),
        "registry:build",
      ],
      gitOptions
    )
    expect(guard.status).toBe(1)
    expect(guard.stderr).toContain("Git tracks files")
    expect(guard.stderr).toContain(scratch)
  }
)

it("preserves authored exceptions across the workspace", () => {
  for (const file of [
    "apps/web/styles/README.md",
    "apps/web/.env.example",
    "apps/web/registry/styles/fabricator/button.css",
    "apps/web/examples/native/__index__.ts",
    "demos/tauri/src-tauri/src/lib.rs",
    "packages/cli/templates/mobile-tauri/gitignore",
  ])
    expectIgnored(file, false)
  for (const file of [
    "apps/web/.env.local",
    "apps/web/styles/ui-sdk-fabricator/ui/button.tsx",
    "demos/react-native/ios/Pods/probe",
    "demos/tauri/src-tauri/target/probe",
    "packages/icons/src/generated/probe.ts",
    ".worktrees/probe/package.json",
  ])
    expectIgnored(file, true)
})
