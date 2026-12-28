import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { expect, test } from "vitest"

// Only the recording stub is on PATH. The two jobs have separate checkouts.
function run(step: "stage" | "promote", deployments: unknown[] = []) {
  const cwd = mkdtempSync(path.join(tmpdir(), "fabricator-vercel-"))
  try {
    writeFileSync(
      path.join(cwd, "vercel"),
      `#!/bin/sh
echo "$@" >> calls
if [ "$1" = list ]; then echo "$RESULT"; fi
`,
      { mode: 0o755 }
    )
    const result = spawnSync(
      process.execPath,
      [path.join(import.meta.dirname, "vercel.ts"), step],
      {
        cwd,
        env: {
          PATH: cwd,
          RELAY_CI_TREE: "checked-tree",
          RELAY_CI_SHA: step === "stage" ? "head" : "merge",
          RELAY_CI_BRANCH: step === "stage" ? "next" : "main",
          RESULT: JSON.stringify({ deployments }),
        },
        encoding: "utf8",
      }
    )
    return { ...result, calls: readFileSync(path.join(cwd, "calls"), "utf8") }
  } finally {
    rmSync(cwd, { force: true, recursive: true })
  }
}

const ready = {
  name: "fabricator-ui",
  id: "dpl_checked",
  target: "production",
  state: "READY",
  meta: { relayTree: "checked-tree" },
}

test("stages without moving the domain and promotes the same tree after merge", () => {
  const staged = run("stage")
  expect(staged.status, staged.stderr).toBe(0)
  expect(staged.calls).toContain("build --prod")
  expect(staged.calls).toContain(
    "deploy --prebuilt --archive=tgz --prod --skip-domain --meta relayTree=checked-tree --meta githubCommitSha=head"
  )
  expect(staged.calls).not.toContain("promote")
  const published = run("promote", [ready])
  expect(published.status, published.stderr).toBe(0)
  expect(published.calls).toContain("--meta relayTree=checked-tree")
  expect(published.calls).toContain(
    "promote dpl_checked --yes --scope sharphaw"
  )
})

test("never promotes a missing, unrelated or unfinished deployment", () => {
  for (const deployments of [
    [],
    [{ ...ready, meta: { relayTree: "other" } }],
    [{ ...ready, state: "BUILDING" }],
    [{ ...ready, target: "preview" }],
    [{ ...ready, name: "other" }],
  ]) {
    const result = run("promote", deployments)
    expect(result.status).toBe(1)
    expect(result.calls).not.toContain("promote")
  }
})
