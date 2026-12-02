import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { removeExpoDemo } from "./expo-demo"

let mobileDir: string

function write(file: string) {
  const target = path.join(mobileDir, "src", file)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, "")
}

beforeEach(() => {
  mobileDir = mkdtempSync(path.join(tmpdir(), "expo-demo-"))
})

afterEach(() => {
  rmSync(mobileDir, { recursive: true, force: true })
})

describe("removeExpoDemo", () => {
  it("removes the demo and the folders it leaves empty", () => {
    write("app/_layout.tsx")
    write("app/explore.tsx")
    write("components/ui/collapsible.tsx")
    write("components/themed-text.tsx")
    write("constants/theme.ts")
    write("hooks/use-theme.ts")

    removeExpoDemo(mobileDir)

    const src = path.join(mobileDir, "src")
    expect(existsSync(path.join(src, "app/explore.tsx"))).toBe(false)
    expect(existsSync(path.join(src, "app/_layout.tsx"))).toBe(true)
    expect(existsSync(path.join(src, "components"))).toBe(false)
    expect(existsSync(path.join(src, "constants"))).toBe(false)
    expect(existsSync(path.join(src, "hooks"))).toBe(false)
  })

  it("keeps a folder that still holds files of the app", () => {
    write("components/ui/collapsible.tsx")
    write("components/ui/button.tsx")

    removeExpoDemo(mobileDir)

    const ui = path.join(mobileDir, "src/components/ui")
    expect(existsSync(path.join(ui, "collapsible.tsx"))).toBe(false)
    expect(existsSync(path.join(ui, "button.tsx"))).toBe(true)
  })

  it("declares CSS modules for TypeScript", () => {
    write("app/_layout.tsx")

    removeExpoDemo(mobileDir)

    expect(readFileSync(path.join(mobileDir, "src/css.d.ts"), "utf8")).toBe(
      'declare module "*.css"\n'
    )
  })
})
