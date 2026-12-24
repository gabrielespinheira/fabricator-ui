import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"

import {
  buildAddArgs,
  buildDlxCommand,
  buildInstallArgs,
  detectPackageManager,
  getRunningPackageManager,
  getUserAgentEnv,
} from "./package-manager"

describe("package managers", () => {
  it("reads the one running this", () => {
    expect(
      getRunningPackageManager({ npm_config_user_agent: "pnpm/11.0.0 node" })
    ).toBe("pnpm")
    expect(getRunningPackageManager({})).toBe("npm")
  })

  it("prefers a project's lockfile", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "fabricator-pm-"))
    writeFileSync(path.join(dir, "pnpm-lock.yaml"), "")
    expect(detectPackageManager(dir, { npm_config_user_agent: "bun/1" })).toBe(
      "pnpm"
    )
    rmSync(dir, { recursive: true, force: true })
  })

  it("never installs with a frozen lockfile", () => {
    expect(buildInstallArgs("pnpm")).toContain("--no-frozen-lockfile")
    expect(buildInstallArgs("yarn")).toContain("--no-immutable")
  })

  it("adds packages with flags every manager accepts", () => {
    expect(buildAddArgs("pnpm", ["a@1.0.0"], { isExact: true })).toEqual([
      "add",
      "-E",
      "a@1.0.0",
    ])
    expect(
      buildAddArgs("npm", ["a@^1.0.0"], { isDev: true, isExact: false })
    ).toEqual(["install", "--no-audit", "--no-fund", "-D", "a@^1.0.0"])
    expect(
      buildAddArgs("bun", ["a@1.0.0", "b@1.0.0"], {
        isDev: true,
        isExact: true,
      })
    ).toEqual(["add", "-D", "-E", "a@1.0.0", "b@1.0.0"])
  })

  it("runs packages through each one's runner", () => {
    expect(buildDlxCommand("npm", ["a"])).toEqual({
      command: "npx",
      args: ["--yes", "a"],
    })
    expect(buildDlxCommand("bun", ["a"]).command).toBe("bunx")
    expect(buildDlxCommand("pnpm", ["a"]).args).toEqual(["dlx", "a"])
  })
})

describe("getUserAgentEnv", () => {
  // The shadcn engine installs with the package manager in the user agent, so
  // a project that installs with Bun must say so, or npm writes package-lock.json.
  it("names Bun when the project installs with Bun but npm ran the CLI", () => {
    const env = getUserAgentEnv("bun", { npm_config_user_agent: "npm/11.0.0" })
    expect(getRunningPackageManager(env)).toBe("bun")
  })

  it("keeps the user agent of the package manager that ran the CLI", () => {
    expect(
      getUserAgentEnv("pnpm", { npm_config_user_agent: "pnpm/11.25.0" })
    ).toEqual({})
  })
})
