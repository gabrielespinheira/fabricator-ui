import { execFile } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

const execute = promisify(execFile)
const cli = path.resolve("src/index.ts")
let cwd: string

beforeEach(async () => {
  cwd = await mkdtemp(path.join(os.tmpdir(), "fabricator-init-ui-sdk-"))
})

afterEach(async () => {
  await rm(cwd, { recursive: true, force: true })
})

function runUiSdkInit() {
  return execute(
    "bun",
    [cli, "init", "-b", "ui-sdk", "--dry-run", "--cwd", cwd],
    { env: { ...process.env, FABRICATOR_REGISTRY_URL: "http://127.0.0.1:1" } }
  )
}

function writePackageJson(
  dependencies: Record<string, string>,
  devDependencies: Record<string, string>
) {
  return writeFile(
    path.join(cwd, "package.json"),
    JSON.stringify({
      name: "app",
      private: true,
      dependencies,
      devDependencies,
    })
  )
}

describe("init -b ui-sdk", () => {
  it("stops on React 18 before any write, with the versions to install", async () => {
    await writePackageJson(
      { react: "^18.3.1", "react-dom": "^18.3.1", vite: "8.0.0" },
      { "@types/react": "^18.3.3" }
    )
    await expect(runUiSdkInit()).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining(
        "UI SDK needs react 19.0.0 or later (this project has 18.3.1)"
      ),
    })
  })

  it("goes ahead on React 19 with current types", async () => {
    await writePackageJson(
      { react: "^19.2.0", "react-dom": "^19.2.0", vite: "8.0.0" },
      { "@types/react": "^19.2.10" }
    )
    const { stdout } = await runUiSdkInit()
    expect(stdout).toContain("ui-sdk")
  })
})
