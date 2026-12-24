import { describe, expect, it } from "vitest"

// Through the entry: react-package and setup import each other.
import {
  getPackageScope,
  toPackageImports,
  toPackageItem,
  toPackageScope,
  toScopedName,
} from "."

describe("toPackageImports", () => {
  it("points registry imports at the package's subpaths", () => {
    expect(
      toPackageImports(
        [
          'import { Button } from "@/registry/base-fabricator/ui/button"',
          'import { useMobile } from "@/registry/base-fabricator/hooks/use-mobile"',
          'import { look } from "@/registry/native/lib/fabricator/look"',
        ].join("\n"),
        "@fab-js/react"
      )
    ).toBe(
      [
        'import { Button } from "@fab-js/react/button"',
        'import { useMobile } from "@fab-js/react/hooks/use-mobile"',
        'import { look } from "@fab-js/react/lib/fabricator/look"',
      ].join("\n")
    )
  })

  it("keeps the files written beside it local", () => {
    expect(
      toPackageImports(
        'import { Plot } from "@/registry/base-fabricator/ui/chart-bar-plot"',
        "@fab-js/react",
        new Set(["chart-bar-plot"])
      )
    ).toBe('import { Plot } from "./chart-bar-plot"')
  })

  it("refuses an import a package app can't resolve", () => {
    expect(() =>
      toPackageImports('import x from "@/lib/site"', "@fab-js/react")
    ).toThrow("@/lib/site")
  })
})

describe("package scopes", () => {
  it("keeps the scope an app already installs, else @fab-js", () => {
    expect(getPackageScope({ "@fabricator-ui/react": "0.12.0" })).toBe(
      "@fabricator-ui"
    )
    expect(getPackageScope({ "@fab-js/react-native": "0.13.0" })).toBe(
      "@fab-js"
    )
    // A copy-in app's icons don't make it a package app.
    expect(getPackageScope({ "@fabricator-ui/icons": "0.12.0" })).toBe(
      "@fab-js"
    )
    expect(getPackageScope(undefined)).toBe("@fab-js")
  })

  it("moves only the mirrored packages to another scope", () => {
    expect(
      toPackageScope(
        [
          'import { HouseIcon } from "@fabricator-ui/icons"',
          'import { Icon } from "@fabricator-ui/icons-react-native/animated"',
          'import "@fabricator-ui/react-native/styles.css"',
          'import { svg } from "@fabricator-ui/icons-static"',
          'import { prompt } from "@fabricator-ui/setup"',
        ].join("\n"),
        "@fab-js"
      )
    ).toBe(
      [
        'import { HouseIcon } from "@fab-js/icons"',
        'import { Icon } from "@fab-js/icons-react-native/animated"',
        'import "@fab-js/react-native/styles.css"',
        'import { svg } from "@fabricator-ui/icons-static"',
        'import { prompt } from "@fabricator-ui/setup"',
      ].join("\n")
    )
    expect(toScopedName("@fabricator-ui/theme", "@fab-js")).toBe(
      "@fab-js/theme"
    )
    expect(toScopedName("@fabricator-ui/editor-native", "@fab-js")).toBe(
      "@fabricator-ui/editor-native"
    )
  })

  it("writes a package item in the app's scope", () => {
    const item = {
      files: [
        {
          path: "app-shell-layout.tsx",
          type: "registry:component",
          content: [
            'import { Sidebar } from "@/registry/base-fabricator/ui/sidebar"',
            'import { HouseIcon } from "@fabricator-ui/icons"',
          ].join("\n"),
        },
      ],
      dependencies: ["@fabricator-ui/icons"],
      registryDependencies: ["@fabricator/sidebar"],
    }
    expect(toPackageItem(item, "web")).toEqual({
      dependencies: ["@fab-js/react", "@fab-js/icons"],
      files: [
        {
          ...item.files[0],
          content: [
            'import { Sidebar } from "@fab-js/react/sidebar"',
            'import { HouseIcon } from "@fab-js/icons"',
          ].join("\n"),
        },
      ],
    })
    expect(
      toPackageItem(item, "native", "@fabricator-ui").files[0]?.content
    ).toBe(
      [
        'import { Sidebar } from "@fabricator-ui/react-native/sidebar"',
        'import { HouseIcon } from "@fabricator-ui/icons"',
      ].join("\n")
    )
  })
})
