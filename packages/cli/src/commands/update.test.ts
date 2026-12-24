import { execFile } from "node:child_process"
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { expect, it } from "vitest"

it("rejects a retired base before planning a component update", async () => {
  const cwd = await mkdtemp(path.join(tmpdir(), "fabricator-update-"))
  const file = path.join(cwd, "components.json")
  const config = JSON.stringify({ style: "radix-nova" })
  try {
    await writeFile(file, config)
    await expect(
      promisify(execFile)("bun", [
        path.resolve(import.meta.dirname, "../index.ts"),
        "update",
        "button",
        "--dry-run",
        "--cwd",
        cwd,
      ])
    ).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("Move the project to Base UI first"),
    })
    expect(await readdir(cwd)).toEqual(["components.json"])
    expect(await readFile(file, "utf8")).toBe(config)
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
