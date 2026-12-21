import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"

import {
  findPackageStylesheet,
  hasSupportedNativeReact,
  wirePackageStyles,
} from "./package-install"

let root = ""
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
})

function app() {
  root = mkdtempSync(path.join(tmpdir(), "fabricator-package-"))
  mkdirSync(path.join(root, "src"))
  return root
}

describe("package CSS setup", () => {
  it("puts the Tailwind theme after Tailwind, once, and preserves app CSS", () => {
    const root = app()
    const main = path.join(root, "src/main.tsx")
    const css = path.join(root, "src/index.css")
    writeFileSync(main, 'import "./index.css"\n')
    writeFileSync(
      css,
      '@charset "UTF-8";\n@import "tailwindcss";\nbody { color: red; }\n'
    )
    expect(findPackageStylesheet(root, "vite")).toBe(css)
    expect(wirePackageStyles(root, "vite")).toEqual([])
    const after = readFileSync(css, "utf8")
    expect(after).toBe(
      '@charset "UTF-8";\n@import "tailwindcss";\n@import "@fab-js/react/tailwind.css";\nbody { color: red; }\n'
    )
    expect(wirePackageStyles(root, "vite")).toEqual([])
    expect(readFileSync(css, "utf8")).toBe(after)
  })

  it("loads the compiled base in an app without Tailwind", () => {
    const root = app()
    const css = path.join(root, "src/index.css")
    writeFileSync(path.join(root, "src/main.tsx"), 'import "./index.css"\n')
    writeFileSync(css, "body { color: red; }\n")
    expect(wirePackageStyles(root, "vite")).toEqual([])
    expect(readFileSync(css, "utf8")).toBe(
      '@import "@fab-js/react/styles.css";\nbody { color: red; }\n'
    )
  })

  it("keeps an app's @fabricator-ui scope and sees its existing import", () => {
    const root = app()
    const css = path.join(root, "src/index.css")
    writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({ dependencies: { "@fabricator-ui/react": "0.12.0" } })
    )
    writeFileSync(path.join(root, "src/main.tsx"), 'import "./index.css"\n')
    writeFileSync(css, '@import "tailwindcss";\n')
    wirePackageStyles(root, "vite")
    const after = readFileSync(css, "utf8")
    expect(after).toBe(
      '@import "tailwindcss";\n@import "@fabricator-ui/react/tailwind.css";\n'
    )
    wirePackageStyles(root, "vite")
    expect(readFileSync(css, "utf8")).toBe(after)
  })

  it("prints the import when the entry and stylesheet are unknown", () => {
    const root = app()
    expect(wirePackageStyles(root, "next")).toEqual([
      'Add import "@fab-js/react/styles.css" to your app entry or root layout.',
    ])
  })
})

describe("hasSupportedNativeReact", () => {
  it("accepts the tested versions and anything newer", () => {
    expect(hasSupportedNativeReact("19.3.0", "0.88.2")).toBe(true)
    expect(hasSupportedNativeReact("19.4.0", "0.89.0")).toBe(true)
  })

  it("rejects older or unresolved versions", () => {
    expect(hasSupportedNativeReact("19.2.0", "0.88.2")).toBe(false)
    expect(hasSupportedNativeReact("19.3.0", "0.87.0")).toBe(false)
    expect(hasSupportedNativeReact(undefined, "0.88.2")).toBe(false)
  })
})
