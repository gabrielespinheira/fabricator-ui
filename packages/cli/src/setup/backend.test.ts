import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs"
import os from "node:os"
import path from "node:path"
import { DEFAULT_PROJECT_SETUP, type ProjectSetup } from "@fabricator-ui/setup"
import { describe, expect, it } from "vitest"

import {
  buildBackendClientFile,
  buildBackendPackage,
  getAppBackendDependencies,
  getBackendRootScripts,
  insertBackendStatus,
  wireAppToBackend,
  withNextTranspiledBackend,
  workspaceVersion,
  writeBackendPackage,
} from "./backend"
import { buildRootPackage } from "./workspace-config"

const setup = (changes: Partial<ProjectSetup> = {}): ProjectSetup => ({
  ...DEFAULT_PROJECT_SETUP,
  name: "acme",
  ...changes,
})

const NEXT_PAGE = `import { Button } from "@workspace/ui/components/button"

export default function Page() {
  return (
    <div>
      <Button className="mt-2">Button</Button>
    </div>
  )
}
`

describe("insertBackendStatus", () => {
  it("adds the row after the button and the import after the imports", () => {
    expect(insertBackendStatus(NEXT_PAGE, "@/components/backend-status", false))
      .toBe(`import { Button } from "@workspace/ui/components/button"
import { BackendStatus } from "@/components/backend-status"

export default function Page() {
  return (
    <div>
      <Button className="mt-2">Button</Button>
      <BackendStatus />
    </div>
  )
}
`)
  })

  it("hydrates it as an island in Astro", () => {
    const page = `---
import { Button } from "@workspace/ui/components/button"
---
<div>
  <Button client:load className="mt-2">Button</Button>
</div>
`
    expect(
      insertBackendStatus(page, "../components/backend-status", true)
    ).toContain("  <BackendStatus client:load />")
  })

  it("leaves a page alone the second time, and gives up on one it can't place", () => {
    const once = insertBackendStatus(NEXT_PAGE, "./status", false) ?? ""
    expect(insertBackendStatus(once, "./status", false)).toBe(once)
    expect(
      insertBackendStatus("export default 1\n", "./status", false)
    ).toBeNull()
  })
})

describe("withNextTranspiledBackend", () => {
  it("joins the template's transpiled packages", () => {
    expect(
      withNextTranspiledBackend('  transpilePackages: ["@workspace/ui"],')
    ).toBe('  transpilePackages: ["@workspace/backend", "@workspace/ui"],')
  })

  it("fills the package scaffold's empty config", () => {
    expect(
      withNextTranspiledBackend("const nextConfig: NextConfig = {}\n")
    ).toContain('transpilePackages: ["@workspace/backend"]')
  })

  it("returns null for a config it doesn't recognize", () => {
    expect(withNextTranspiledBackend("export default withX({})")).toBeNull()
  })
})

describe("the backend's package", () => {
  it("runs Hono on Bun for bun, and on Node otherwise", () => {
    expect(buildBackendPackage("hono", "bun").scripts.dev).toBe(
      "bun --hot src/server.ts"
    )
    const node = buildBackendPackage("hono", "pnpm")
    expect(node.scripts.dev).toBe("tsx watch src/server.ts")
    expect(node).toMatchObject({
      dependencies: { "@hono/node-server": expect.any(String) },
    })
  })

  it("links the workspace the way each package manager reads it", () => {
    expect(workspaceVersion("npm")).toBe("*")
    expect(workspaceVersion("bun")).toBe("workspace:*")
  })

  it("writes the template with this project's ports and runtime", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "fabricator-backend-"))
    writeBackendPackage(root, setup({ backend: "hono" }), "npm")
    const dir = path.join(root, "packages/backend")
    const server = readFileSync(path.join(dir, "src/server.ts"), "utf8")
    expect(server).toContain("@hono/node-server")
    expect(server).not.toMatch(/__\w+__/)
    expect(readFileSync(path.join(dir, ".gitignore"), "utf8")).toContain(
      "node_modules"
    )
  })

  it("leaves no token unfilled in any backend's template", () => {
    for (const backend of ["convex", "supabase", "hono"] as const) {
      const root = mkdtempSync(path.join(os.tmpdir(), "fabricator-backend-"))
      writeBackendPackage(root, setup({ backend }), "bun")
      const files = readTree(path.join(root, "packages/backend"))
      for (const [file, content] of files) {
        expect(content, `${backend}: ${file}`).not.toMatch(/__[A-Z_]+__/)
      }
    }
  })
})

function readTree(dir: string): [string, string][] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name)
    return statSync(file).isDirectory()
      ? readTree(file)
      : [[file, readFileSync(file, "utf8")] as [string, string]]
  })
}

describe("the root's scripts", () => {
  it("starts the backend beside the web app", () => {
    const pkg = buildRootPackage(
      { name: "acme" },
      {
        packageManager: "bun",
        hasWebApp: true,
        runner: "vite-plus",
        hasDesktop: false,
        backend: "convex",
      }
    )
    expect(pkg.scripts).toMatchObject({
      dev: "vp run --parallel --filter web --filter @workspace/backend dev",
      "dev:backend": "cd packages/backend && bun run dev",
      "backend:stop": "cd packages/backend && bun run stop",
    })
  })

  it("makes the backend `dev` when there's no web app", () => {
    const pkg = buildRootPackage(
      { name: "acme" },
      {
        packageManager: "npm",
        hasWebApp: false,
        runner: "turborepo",
        hasDesktop: false,
        backend: "hono",
      }
    )
    expect(pkg.scripts?.dev).toBe("cd packages/backend && npm run dev")
    expect(getBackendRootScripts("hono", "npm")).not.toHaveProperty(
      "backend:stop"
    )
  })
})

describe("the apps' wiring", () => {
  it("reads each framework's variable, with the local URL as the default", () => {
    const next = buildBackendClientFile(
      "convex",
      { framework: "next", isPackage: false },
      "acme"
    )
    expect(next).toContain("process.env.NEXT_PUBLIC_BACKEND_URL ??")
    const astro = buildBackendClientFile(
      "supabase",
      { framework: "astro", isPackage: false },
      "acme"
    )
    expect(astro).toContain("import.meta.env.PUBLIC_BACKEND_KEY ??")
    // Before the first `astro dev`, only this types import.meta.env.
    expect(astro.startsWith('/// <reference types="astro/client" />')).toBe(
      true
    )
    expect(next).not.toContain("<reference")
    const expo = buildBackendClientFile(
      "hono",
      { framework: "expo", isPackage: false },
      "acme"
    )
    expect(expo).toContain('import Constants from "expo-constants"')
  })

  it("gives Convex Web Crypto on React Native, from Expo's own package", () => {
    expect(getAppBackendDependencies("convex", "bun", "expo")).toHaveProperty(
      "expo-crypto"
    )
    expect(
      getAppBackendDependencies("convex", "bun", "next")
    ).not.toHaveProperty("expo-crypto")
    const expo = buildBackendClientFile(
      "convex",
      { framework: "expo", isPackage: false },
      "acme"
    )
    expect(expo).toContain('import { getRandomValues } from "expo-crypto"')
    expect(expo).toContain("runtime.crypto ??= { getRandomValues }")
    const next = buildBackendClientFile(
      "convex",
      { framework: "next", isPackage: false },
      "acme"
    )
    expect(next).not.toContain("expo-crypto")
  })

  it("imports through the `@/` alias in a source app, and relatively in a package app", () => {
    const appDir = mkdtempSync(path.join(os.tmpdir(), "fabricator-app-"))
    mkdirSync(path.join(appDir, "src"))
    writeFileSync(path.join(appDir, "src/app.tsx"), NEXT_PAGE)
    wireAppToBackend(
      appDir,
      { framework: "vite", isPackage: true },
      setup({ backend: "convex", distribution: "package" }),
      "npm"
    )
    expect(readFileSync(path.join(appDir, "src/app.tsx"), "utf8")).toContain(
      'from "./components/backend-status"'
    )
  })

  it("writes the client and status, and shows it on the home page", () => {
    const appDir = mkdtempSync(path.join(os.tmpdir(), "fabricator-app-"))
    mkdirSync(path.join(appDir, "app"))
    writeFileSync(path.join(appDir, "app/page.tsx"), NEXT_PAGE)
    const notes = wireAppToBackend(
      appDir,
      { framework: "next", isPackage: false },
      setup({ backend: "hono" }),
      "bun"
    )
    expect(notes).toEqual([])
    expect(readFileSync(path.join(appDir, "app/page.tsx"), "utf8")).toContain(
      'import { BackendStatus } from "@/components/backend-status"'
    )
    expect(
      readFileSync(path.join(appDir, "components/backend-status.tsx"), "utf8")
    ).toContain('from "@/lib/backend"')
  })
})
