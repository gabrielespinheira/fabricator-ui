import { expect, it } from "vitest"

import {
  buildPackageStyles,
  buildPackageStylesheets,
  buildPackageTailwindTheme,
} from "./package-styles"

it("applies text rendering inside React components without resetting the host document", async () => {
  const css = await buildPackageStyles(["fab:font-medium"])
  expect(css).toContain("-webkit-font-smoothing:antialiased")
  expect(css).toContain("-moz-osx-font-smoothing:grayscale")
  expect(css).toContain("font-kerning:normal")
  expect(css).not.toMatch(/html\s*\{[^}]*font-smoothing/)
}, 30000)

it("draws the radius scale's corners on the package's own elements only", async () => {
  const css = await buildPackageStyles(["fab:rounded-md"])
  const rules = css.match(/[^{}]+\{[^{}]*corner-shape:[^{}]*\}/g) ?? []
  expect(rules.length).toBeGreaterThan(0)
  for (const rule of rules) {
    expect(rule.split("{")[0]).toContain("[class^=fab\\:]")
  }
}, 30000)

it("lets text inside a mono element inherit its font", async () => {
  // The package sets the sans font on each of its elements, so a token's span
  // inside a line of code would draw in Inter without this rule.
  const css = await buildPackageStyles(["fab:font-mono", "fab:font-medium"])
  const sans = css.search(
    /\}:where\(\[class\^=fab[^{]*\{[^}]*font-family:var\(--font-sans/
  )
  const inherit = css.search(
    /:where\(\.fab\\:font-mono\)[^{]*\{font-family:inherit\}/
  )
  expect(inherit).toBeGreaterThan(-1)
  expect(sans).toBeLessThan(inherit)
}, 30000)

it("takes the browser's margins, bullets and underlines off its own elements only", async () => {
  // An app without Tailwind has no preflight: code sat a line below its
  // numbers, and lists drew bullets.
  const css = await buildPackageStyles(["fab:flex"])
  // Every element, not only the buttons and fields.
  expect(css).toMatch(/\}:where\(\[class\^=fab[^{]*\{[^}]*margin:0;padding:0/)
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  for (const reset of [
    "list-style:none",
    "text-decoration:inherit",
    "font-size:inherit;font-weight:inherit",
  ]) {
    const matches = rules.filter(([, , body]) => body?.includes(reset))
    expect(matches.length, reset).toBeGreaterThan(0)
    for (const [, selector] of matches)
      expect(selector, reset).toContain("[class^=fab\\:]")
  }
}, 30000)

it("reads its own spacing, which an app without Tailwind doesn't define", async () => {
  const { base, files } = await buildPackageStylesheets(
    new Map([["ui/list.tsx", ["fab:scroll-fade-y", "fab:p-4"]]])
  )
  const css = `${base}${files.get("ui/list.tsx")}`
  expect(css).toContain("--scroll-fade")
  expect(css).toMatch(/--fab-spacing:\s*\.25rem/)
  expect(css).not.toContain("var(--spacing)")
}, 30000)

it("splits one stylesheet per file and keeps shared rules in the base", async () => {
  const { base, files } = await buildPackageStylesheets(
    new Map([
      [
        "ui/button.tsx",
        ["fab:inline-flex", "fab:[&_svg:not([class^='size-'])]:size-4"],
      ],
      ["ui/card.tsx", ["fab:animate-in", "fab:p-4"]],
      ["lib/model.ts", []],
    ])
  )
  const button = files.get("ui/button.tsx") ?? ""
  expect(base.startsWith("@layer theme, base, components, utilities;")).toBe(
    true
  )
  expect(button).toContain("@layer components")
  expect(button).not.toContain("@layer utilities")
  const consumer = await buildPackageTailwindTheme()
  expect(consumer).toContain("--color-surface-2:")
  expect(consumer).not.toContain("shadcn/")
  expect(consumer).not.toContain("prefix(fab)")
  expect(button).toContain(".fab\\:inline-flex{display:inline-flex}")
  expect(button).toContain("size-\\'")
  expect(button).not.toContain("@property")
  expect(files.get("ui/card.tsx")).toContain(".fab\\:p-4")
  expect(files.get("ui/card.tsx")).not.toContain("@keyframes")
  expect(files.has("lib/model.ts")).toBe(false)
  expect(base).toContain("@property --tw-enter-opacity")
  expect(base).toContain("@keyframes enter")
  expect(base).toContain(":where(:root)")
  // Increase Contrast reaches package apps, without the page's own base.
  expect(base).toMatch(/prefers-contrast:more\)\{:root,[^{]*\{--input:/)
}, 30000)

it("orders utilities by layer, whatever order the files load in", async () => {
  // The sidebar hides below md; a later file repeats `hidden` on its own.
  const { base, files } = await buildPackageStylesheets(
    new Map([
      ["ui/sidebar.tsx", ["fab:hidden", "fab:md:block", "fab:p-4", "fab:px-2"]],
      ["ui/sheet.tsx", ["fab:hidden", "fab:p-4"]],
    ])
  )
  // The last layer opened before the selector.
  const layerOf = (css: string, selector: string) => {
    const at = css.search(new RegExp(selector))
    return [...css.slice(0, at).matchAll(/@layer (l[0-9a-z]+)\{/g)].at(-1)?.[1]
  }
  const sidebar = files.get("ui/sidebar.tsx") ?? ""
  const sheet = files.get("ui/sheet.tsx") ?? ""
  const order =
    /@layer components\{@layer ([^;]+);\}/.exec(base)?.[1]?.split(",") ?? []
  const rank = (name?: string) => order.indexOf(name ?? "")
  expect(layerOf(sheet, "\\.fab\\\\:hidden")).toBe(
    layerOf(sidebar, "\\.fab\\\\:hidden")
  )
  expect(rank(layerOf(sidebar, "\\.fab\\\\:hidden"))).toBeLessThan(
    rank(layerOf(sidebar, "\\.fab\\\\:md\\\\:block"))
  )
  expect(rank(layerOf(sidebar, "\\.fab\\\\:p-4"))).toBeLessThan(
    rank(layerOf(sidebar, "\\.fab\\\\:px-2"))
  )
}, 30000)

it("declares important layers last to first, since importance reverses layer order", async () => {
  const { base, files } = await buildPackageStylesheets(
    new Map([
      ["ui/toggle.tsx", ["fab:bg-transparent!", "fab:aria-pressed:bg-muted!"]],
    ])
  )
  const css = files.get("ui/toggle.tsx") ?? ""
  const layerOf = (selector: string) => {
    const at = css.search(new RegExp(selector))
    return [...css.slice(0, at).matchAll(/@layer ([il][0-9a-z]+)\{/g)].at(
      -1
    )?.[1]
  }
  const order =
    /@layer components\{@layer ([^;]+);\}/.exec(base)?.[1]?.split(",") ?? []
  // The later utility wins when its important layer comes first.
  expect(order.indexOf(layerOf("aria-pressed") ?? "")).toBeLessThan(
    order.indexOf(layerOf("bg-transparent") ?? "")
  )
}, 30000)

it("ships a utility many files use once, in the base, in its own layer", async () => {
  const { base, files } = await buildPackageStylesheets(
    new Map(
      Array.from({ length: 4 }, (_, index) => [
        `ui/part-${index}.tsx`,
        ["fab:hidden", `fab:p-${index + 1}`],
      ])
    )
  )
  const rule = ".fab\\:hidden{display:none}"
  expect(base.split(rule)).toHaveLength(2)
  expect(base.indexOf("@layer components{@layer l")).toBeLessThan(
    base.indexOf(rule)
  )
  for (const css of files.values()) expect(css).not.toContain(rule)
  expect(files.get("ui/part-0.tsx")).toContain(".fab\\:p-1")
}, 30000)
