import { MIRRORED_PACKAGES } from "@fabricator-ui/setup"
import { describe, expect, test } from "vitest"

import {
  getMirrorName,
  MIRRORED,
  toMirrorManifest,
  toMirrorText,
} from "./mirror-package"

describe("mirror-package", () => {
  test("mirrors the packages the CLI installs under @fab-js", () => {
    expect([...MIRRORED].sort()).toEqual([...MIRRORED_PACKAGES].sort())
  })

  test("points mirrored imports at @fab-js and leaves the rest", () => {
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
        'import "@fab-js/react/styles.css"',
        'export * from "@fab-js/icons/animated/sidebar-toggle"',
        'require("@fab-js/icons-react-native")',
        "bun add @fab-js/react-native",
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
      name: "@fab-js/react-native",
      version: "0.13.0",
      dependencies: { "@fab-js/icons-react-native": "0.13.0" },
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
    expect(manifest.name).toBe("fabcli")
    expect(manifest.bin).toEqual({ fabcli: "./dist/index.js" })
    expect(manifest.dependencies).toEqual({
      "@fabricator-ui/setup": "workspace:*",
    })
  })

  test("names no mirror for the other packages", () => {
    expect(getMirrorName("@fabricator-ui/html")).toBeUndefined()
    expect(getMirrorName("@fabricator-ui/editor-native")).toBeUndefined()
    expect(getMirrorName("@fabricator-ui/theme")).toBe("@fab-js/theme")
  })
})
