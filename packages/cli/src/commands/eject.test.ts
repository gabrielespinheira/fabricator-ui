import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import cliPackage from "../../package.json" with { type: "json" }
import { importedPackages } from "../utils/imports"
import { logger } from "../utils/logger"
import { eject, getEjectUrl } from "./eject"

const BUTTON = {
  type: "registry:ui",
  dependencies: ["@base-ui/react"],
  files: [
    {
      path: "registry/base-fabricator/ui/button.tsx",
      content: [
        'import { Button as ButtonPrimitive } from "@base-ui/react/button"',
        'import { cva } from "class-variance-authority"',
        'import { cn } from "cn"',
        'import { useDensity } from "@/registry/base-fabricator/ui/density"',
        "export function Button() { return null }",
        "",
      ].join("\n"),
    },
  ],
}

let root: string
let output: string[]

function app({
  version = cliPackage.version,
  tailwind = true,
}: { version?: string; tailwind?: boolean } = {}) {
  root = mkdtempSync(path.join(tmpdir(), "fabricator-eject-"))
  const write = (file: string, content: string) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    writeFileSync(path.join(root, file), content)
  }
  write(
    "package.json",
    JSON.stringify({
      name: "web",
      dependencies: {
        "@fab-js/react": version,
        "@base-ui/react": "1.0.0",
        "class-variance-authority": "0.7.0",
        cn: "1.0.0",
        react: "19.3.1",
        "react-dom": "19.3.1",
      },
      devDependencies: { vite: "8.4.0" },
    })
  )
  write("vite.config.ts", "export default {}\n")
  write(
    "tsconfig.json",
    '{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } }\n'
  )
  write(
    "node_modules/@fab-js/react/package.json",
    JSON.stringify({
      name: "@fab-js/react",
      version,
      dependencies: { "class-variance-authority": "0.7.1", cn: "0.5.2" },
      exports: {
        "./button": "./dist/ui/button.js",
        "./density": "./dist/ui/density.js",
        "./styles.css": "./dist/styles.css",
      },
    })
  )
  write("node_modules/@fab-js/react/dist/styles.css", "")
  write("src/main.tsx", 'import "./index.css"\n')
  write(
    "src/index.css",
    tailwind ? '@import "tailwindcss";\n' : "body { color: red; }\n"
  )
  write(
    "src/app.tsx",
    'import { Card } from "@fab-js/react/card"\nimport { Button } from "@fab-js/react/button"\n'
  )
  return root
}

beforeEach(() => {
  output = []
  vi.spyOn(logger, "log").mockImplementation((message: unknown) => {
    output.push(String(message))
  })
  vi.spyOn(logger, "info").mockImplementation(() => {})
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) =>
      new URL(url).pathname.endsWith("/button.json")
        ? Response.json(BUTTON)
        : Response.json({ type: "registry:block", files: [] })
    )
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("eject", () => {
  it("writes the source with package imports and lists the app's imports to change", async () => {
    app()
    await eject(["button"], { cwd: root })
    const file = path.join(root, "src/components/ui/button.tsx")
    const source = readFileSync(file, "utf8")
    expect(source).toContain('from "@fab-js/react/density"')
    expect(source).toContain('from "cn"')
    expect(source).not.toContain("@/registry")
    // The app's own files are left alone.
    expect(readFileSync(path.join(root, "src/app.tsx"), "utf8")).toContain(
      "@fab-js/react/button"
    )
    expect(output.join("\n")).toContain(
      "src/app.tsx:2  @fab-js/react/button → @/components/ui/button"
    )
    expect(
      JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))
        .fabricator.ejected
    ).toEqual({ button: cliPackage.version })
  })

  // Without the copy, an item's icons are placeholders only shadcn's CLI fills in.
  it("takes the copy whose icons follow the app's theme", async () => {
    app()
    await eject(["button"], { cwd: root, dryRun: true })
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/button.json?icons=fabricator-themed"),
      expect.anything()
    )
    expect(getEjectUrl("https://x.dev", "select", true)).toBe(
      "https://x.dev/r/fabricator/native/select.json?icons=fabricator-themed"
    )
  })

  it("adds what the source imports and the app lacks, at the package's versions", async () => {
    app()
    const manifestFile = path.join(root, "package.json")
    const manifest = JSON.parse(readFileSync(manifestFile, "utf8"))
    delete manifest.dependencies["class-variance-authority"]
    writeFileSync(manifestFile, JSON.stringify(manifest))
    await eject(["button"], { cwd: root, dryRun: true })
    // @base-ui/react and cn are declared; @fab-js/react is the package.
    expect(logger.info).toHaveBeenCalledWith(
      "Would add: class-variance-authority@0.7.1."
    )
  })

  it("reads the packages a source imports", () => {
    const source = [
      'import { Button } from "@base-ui/react/button"',
      'import type { VariantProps } from "class-variance-authority"',
      'import "tw-animate-css"',
      'const Chart = lazy(() => import("recharts"))',
      'export { x } from "@fab-js/react/density"',
      'import { y } from "./local"',
      'import { z } from "@/lib/utils"',
      'import fs from "node:fs"',
    ].join("\n")
    expect(importedPackages(source)).toEqual(
      new Set([
        "@base-ui/react",
        "class-variance-authority",
        "tw-animate-css",
        "recharts",
        "@fab-js/react",
      ])
    )
  })

  it("takes a value called from for a value, not an import", () => {
    const source = 'choice("from", "From", ["Billing", "Support"])'
    expect([...importedPackages(source)]).toEqual([])
    expect([...importedPackages('export*from"cn"')]).toEqual(["cn"])
  })

  it("leaves out the words of a message, and code held as text", () => {
    const source = [
      "import type {",
      "  A,",
      '} from "cn"',
      'const undo = "Removed Leo from "',
      'const teams = ["Design"]',
      'const SAMPLE = `import { expect } from "bun:test"',
      'import { createRoot } from "react-dom/client"',
      "`",
      'import"tw-animate-css"',
    ].join("\n")
    expect([...importedPackages(source)]).toEqual(["cn", "tw-animate-css"])
  })

  it("writes nothing on a dry run", async () => {
    app()
    await eject(["button"], { cwd: root, dryRun: true })
    expect(existsSync(path.join(root, "src/components/ui/button.tsx"))).toBe(
      false
    )
    expect(output.join("\n")).toContain(
      "Would write src/components/ui/button.tsx"
    )
  })

  it("stops when the package is another version, unless forced", async () => {
    app({ version: "0.1.0" })
    await expect(eject(["button"], { cwd: root })).rejects.toThrow(
      `serves Fabricator UI ${cliPackage.version}, and this app has @fab-js/react@0.1.0`
    )
    await eject(["button"], { cwd: root, force: true })
    expect(existsSync(path.join(root, "src/components/ui/button.tsx"))).toBe(
      true
    )
  })

  it("asks for Tailwind first, since the source styles itself with it", async () => {
    app({ tailwind: false })
    await expect(eject(["button"], { cwd: root })).rejects.toThrow(
      '@import "@fab-js/react/tailwind.css"'
    )
  })

  it("refuses an existing file and anything that isn't a component", async () => {
    app()
    await eject(["button"], { cwd: root })
    await expect(eject(["button"], { cwd: root })).rejects.toThrow(
      "already exists"
    )
    await expect(eject(["density"], { cwd: root })).rejects.toThrow(
      "not a component"
    )
  })
})
