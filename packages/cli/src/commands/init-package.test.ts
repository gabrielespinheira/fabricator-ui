import { execFile } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { getInitDistribution } from "./init"

const execute = promisify(execFile)
const cli = path.resolve(import.meta.dirname, "../index.ts")
let cwd: string

beforeEach(async () => {
  cwd = await mkdtemp(path.join(os.tmpdir(), "fabricator-init-package-"))
})

afterEach(async () => {
  await rm(cwd, { recursive: true, force: true })
})

function runPackageInit(platform: string) {
  return execute(
    "bun",
    [
      cli,
      "init",
      "--distribution",
      "package",
      "--platform",
      platform,
      "--dry-run",
      "--cwd",
      cwd,
    ],
    { env: { ...process.env, FABRICATOR_REGISTRY_URL: "http://127.0.0.1:1" } }
  )
}

function writePackageJson(dependencies: Record<string, string>) {
  return writeFile(
    path.join(cwd, "package.json"),
    JSON.stringify({ name: "app", private: true, dependencies })
  )
}

describe("init --distribution package --platform", () => {
  it("checks an Expo app for package setup with --platform native", async () => {
    await writePackageJson({ expo: "~1.0.0", react: "19.2.0" })
    await expect(runPackageInit("native")).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("Package setup requires an Expo SDK"),
    })
  })

  it("names the platform a web app is when --platform native", async () => {
    await writePackageJson({
      react: "19.2.0",
      "react-dom": "19.2.0",
      vite: "8.0.0",
    })
    await writeFile(path.join(cwd, "vite.config.ts"), "export default {}\n")
    await expect(runPackageInit("native")).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("--platform web"),
    })
  })
})

describe("init's install method", () => {
  async function viteApp() {
    await writePackageJson({
      react: "19.2.0",
      "react-dom": "19.2.0",
      vite: "8.0.0",
    })
    await writeFile(path.join(cwd, "vite.config.ts"), "export default {}\n")
  }

  it("installs the package in a React app without components.json", async () => {
    await viteApp()
    expect(getInitDistribution(cwd, [], {}, false)).toEqual({
      distribution: "package",
    })
  })

  it("keeps a copy-in project copy-in, quietly", async () => {
    await viteApp()
    expect(getInitDistribution(cwd, [], {}, true)).toEqual({
      distribution: "source",
    })
    expect(getInitDistribution(cwd, [], { template: "vite" }, false)).toEqual({
      distribution: "source",
    })
  })

  it("copies in, and says why, for what only copy-in does", async () => {
    await viteApp()
    expect(getInitDistribution(cwd, ["button"], {}, false)).toMatchObject({
      distribution: "source",
      reason: expect.stringContaining("button"),
    })
    expect(getInitDistribution(cwd, [], { rtl: true }, false)).toMatchObject({
      distribution: "source",
      reason: "--rtl needs it.",
    })
    expect(
      getInitDistribution(cwd, [], { platform: "native" }, false)
    ).toMatchObject({ distribution: "source" })
  })

  it("copies in where the package can't go", async () => {
    await writePackageJson({ astro: "6.0.0", react: "19.2.0" })
    expect(getInitDistribution(cwd, [], {}, false)).toMatchObject({
      distribution: "source",
      reason: expect.stringContaining("Package setup supports"),
    })
  })

  it("follows --distribution", async () => {
    expect(
      getInitDistribution(cwd, ["button"], { distribution: "package" }, true)
    ).toEqual({ distribution: "package" })
  })
})
