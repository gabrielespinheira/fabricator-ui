import { describe, expect, it } from "vitest"

// Through the entry: react-package and setup import each other.
import { toPackageImports } from "."

describe("toPackageImports", () => {
  it("points registry imports at the package's subpaths", () => {
    expect(
      toPackageImports(
        [
          'import { Button } from "@/registry/base-fabricator/ui/button"',
          'import { useMobile } from "@/registry/base-fabricator/hooks/use-mobile"',
          'import { look } from "@/registry/native/lib/fabricator/look"',
        ].join("\n"),
        "@fabricator-ui/react"
      )
    ).toBe(
      [
        'import { Button } from "@fabricator-ui/react/button"',
        'import { useMobile } from "@fabricator-ui/react/hooks/use-mobile"',
        'import { look } from "@fabricator-ui/react/lib/fabricator/look"',
      ].join("\n")
    )
  })

  it("keeps the files written beside it local", () => {
    expect(
      toPackageImports(
        'import { Plot } from "@/registry/base-fabricator/ui/chart-bar-plot"',
        "@fabricator-ui/react",
        new Set(["chart-bar-plot"])
      )
    ).toBe('import { Plot } from "./chart-bar-plot"')
  })

  it("refuses an import a package app can't resolve", () => {
    expect(() =>
      toPackageImports('import x from "@/lib/site"', "@fabricator-ui/react")
    ).toThrow("@/lib/site")
  })
})
