import { describe, expect, it } from "vitest"

import { transformPackageSource } from "./react-package-source"

describe("React package source", () => {
  it("rewrites registry imports and prefixes styles without changing the public API", () => {
    const { content, candidates, dependencies } = transformPackageSource(
      "ui/dialog.tsx",
      `"use client"
import { cva } from "class-variance-authority"
import { Button } from "@/registry/base-fabricator/ui/button"
const styles = cva("group/dialog flex", { variants: { size: { sm: "p-4" } } })
export const Dialog = ({ className }) => <Button data-slot="dialog" className={cn("px-2", className)}><span className="sr-only">Close</span></Button>`,
      new Set(["ui/button.tsx", "ui/dialog.tsx"])
    )
    expect(content).toContain('"use client"')
    expect(content).toContain('from "./button.js"')
    expect(content).toContain('data-slot="dialog"')
    expect(content).toContain('sm: "fab:p-4"')
    expect(content).toContain('cn("fab:px-2", className)')
    expect(candidates).toEqual([
      "fab:group/dialog",
      "fab:flex",
      "fab:p-4",
      "fab:px-2",
      "fab:sr-only",
    ])
    expect(dependencies).toEqual(["class-variance-authority"])
  })

  it("prefixes String.raw classes and keeps them a template literal", () => {
    const { content, candidates } = transformPackageSource(
      "ui/calendar.tsx",
      'const classes = cn(String.raw`rtl:**:[.rdp-button_next>svg]:rotate-180`, "p-2")',
      new Set(["ui/calendar.tsx"])
    )
    expect(content).toBe(
      'const classes = cn(String.raw`fab:rtl:**:[.rdp-button_next>svg]:rotate-180`, "fab:p-2")'
    )
    expect(candidates).toEqual([
      "fab:rtl:**:[.rdp-button_next>svg]:rotate-180",
      "fab:p-2",
    ])
  })

  it("marks elements the browser styles, so the reset reaches them", () => {
    const { content, candidates } = transformPackageSource(
      "ui/thread.tsx",
      `const list = <ul id="queue"><li><p className="flex">a</p><p {...props} /><Card /></li></ul>`,
      new Set(["ui/thread.tsx"])
    )
    expect(content).toBe(
      `const list = <ul className="fab:reset" id="queue"><li><p className={"fab:flex"}>a</p><p {...props} /><Card /></li></ul>`
    )
    expect(candidates).toEqual(["fab:flex"])
  })

  it("rewrites a lazy import like any other", () => {
    const result = transformPackageSource(
      "ui/control-color.tsx",
      `const load = () => import("@/registry/base-fabricator/ui/color-picker")`,
      new Set(["ui/control-color.tsx", "ui/color-picker.tsx"])
    )

    expect(result.content).toBe(
      `const load = () => import("./color-picker.js")`
    )
  })

  it("fails on aliases outside the installed component closure", () => {
    expect(() =>
      transformPackageSource(
        "ui/dialog.tsx",
        'import { Button } from "@/lib/site-icons"',
        new Set()
      )
    ).toThrow("site-icons")
  })

  it("prefixes constants that reach a class list", () => {
    const { content, candidates } = transformPackageSource(
      "ui/table.tsx",
      `const WIDTHS = ["w-1/2", "w-2/3"]
const hidden = "sr-only fixed"
const label = "Open"
export const Cell = ({ i, on }) => <td className={cn(on && hidden, WIDTHS[i])} title={label} />`,
      new Set(["ui/table.tsx"])
    )
    expect(content).toContain('["fab:w-1/2", "fab:w-2/3"]')
    expect(content).toContain('const hidden = "fab:sr-only fab:fixed"')
    expect(content).toContain('const label = "Open"')
    expect(candidates).toContain("fab:sr-only")
  })

  it("prefixes the class a component falls back to", () => {
    const { content } = transformPackageSource(
      "ui/link.tsx",
      `export const Link = ({ className }) => <a className={className ?? "flex p-2"} />`,
      new Set()
    )
    expect(content).toContain(`className ?? "fab:flex fab:p-2"`)
  })

  it("adds extensions to relative imports on the web", () => {
    const { content } = transformPackageSource(
      "lib/audio-model.ts",
      'import { seek } from "./video-model"',
      new Set(["lib/audio-model.ts", "lib/video-model.ts"])
    )
    expect(content).toBe('import { seek } from "./video-model.js"')
  })

  it("points selectors at the prefixed utility class", () => {
    const { content, candidates } = transformPackageSource(
      "ui/field.tsx",
      'const css = `[data-slot="x"] > .sr-only { position: static; }`\nexport const Field = () => <div className="[&>.sr-only]:w-auto" />',
      new Set(["ui/field.tsx"])
    )
    expect(content).toContain(`[data-slot="x"] > [class~='fab:sr-only'] {`)
    expect(candidates).toEqual(["fab:[&>[class~='fab:sr-only']]:w-auto"])
    expect(content).toContain(`"fab:[&>[class~='fab:sr-only']]:w-auto"`)
  })

  it("leaves native classes for Uniwind", () => {
    const source =
      'export const Box = () => <View className={cn("flex-1", "p-2")} />'
    expect(
      transformPackageSource("ui/box.tsx", source, new Set(), "native").content
    ).toBe(source)
  })
})
