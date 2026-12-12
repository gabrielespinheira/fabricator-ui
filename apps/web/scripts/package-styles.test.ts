import { expect, it } from "vitest"

import { buildPackageStyles } from "./package-styles"

it("applies text rendering inside React components without resetting the host document", async () => {
  const css = await buildPackageStyles(["fab:font-medium"])
  expect(css).toContain("-webkit-font-smoothing:antialiased")
  expect(css).toContain("-moz-osx-font-smoothing:grayscale")
  expect(css).toContain("font-kerning:normal")
  expect(css).not.toMatch(/html\s*\{[^}]*font-smoothing/)
}, 30000)
