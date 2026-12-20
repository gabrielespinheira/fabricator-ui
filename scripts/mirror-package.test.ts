import { MIRRORED_PACKAGES } from "@fabricator-ui/setup"
import { describe, expect, test } from "vitest"

import {
  getMirrorName,
  MIRRORED,
  toMirrorManifest,
  toMirrorText,
} from "./mirror-package"

describe("mirror-package", () => {
  test("mirrors the packages the CLI installs under @fabjs", () => {
    expect([...MIRRORED].sort()).toEqual([...MIRRORED_PACKAGES].sort())
  })

  test("points mirrored imports at @fabjs and leaves the rest", () => {
    expect(
      toMirrorText(
        [
          'import "@fabricator-ui/react/styles.css"',
          'export * from "@fabricator-ui/icons/animated/sidebar-toggle"',
          'require("@fabricator-ui/icons-react-native")',
          "bun add @fabricator-ui/react-native",
          'import "@fabricator-ui/editor-native"',
          'import "@fabricator-ui/icons-static"',
        ].join("\n")
      )
    ).toBe(
      [
        'import "@fabjs/react/styles.css"',
        'export * from "@fabjs/icons/animated/sidebar-toggle"',
        'require("@fabjs/icons-react-native")',
        "bun add @fabjs/react-native",
        'import "@fabricator-ui/editor-native"',
        'import "@fabricator-ui/icons-static"',
      ].join("\n")
    )
  })

  test("renames a package and its mirrored dependencies", () => {
    const manifest = JSON.parse(
      toMirrorManifest(
        JSON.stringify({
          name: "@fabricator-ui/react-native",
          version: "0.13.0",
          dependencies: { "@fabricator-ui/icons-react-native": "0.13.0" },
          peerDependencies: { "@fabricator-ui/editor-native": ">=0.13.0" },
        })
      )
    )
    expect(manifest).toEqual({
      name: "@fabjs/react-native",
      version: "0.13.0",
      dependencies: { "@fabjs/icons-react-native": "0.13.0" },
      peerDependencies: { "@fabricator-ui/editor-native": ">=0.13.0" },
    })
  })

  test("gives the CLI's mirror its own command and nothing else", () => {
    const manifest = JSON.parse(
      toMirrorManifest(
        JSON.stringify({
          name: "fabricator-ui",
          version: "0.13.0",
          bin: { "fabricator-ui": "./dist/index.js" },
          dependencies: { "@fabricator-ui/setup": "workspace:*" },
        })
      )
    )
    expect(manifest.name).toBe("fabjs")
    expect(manifest.bin).toEqual({ fabjs: "./dist/index.js" })
    expect(manifest.dependencies).toEqual({
      "@fabricator-ui/setup": "workspace:*",
    })
  })

  test("names no mirror for the other packages", () => {
    expect(getMirrorName("@fabricator-ui/html")).toBeUndefined()
    expect(getMirrorName("@fabricator-ui/editor-native")).toBeUndefined()
    expect(getMirrorName("@fabricator-ui/theme")).toBe("@fabjs/theme")
  })
})
