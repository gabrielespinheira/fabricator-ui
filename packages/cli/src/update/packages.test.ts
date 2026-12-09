import { describe, expect, it } from "vitest"

import {
  buildPackageInstalls,
  checkPackage,
  compareVersions,
  findDeclaredPackages,
  isOlderVersion,
} from "./packages"

describe("findDeclaredPackages", () => {
  it("finds every Fabricator UI package and where it is declared", () => {
    expect(
      findDeclaredPackages({
        dependencies: {
          react: "19.2.0",
          "@fabricator-ui/react": "0.9.0",
          "@fabricator-ui/icons": "^0.9.0",
        },
        devDependencies: { "@fabricator-ui/icons-static": "~0.8.0" },
      })
    ).toEqual([
      { name: "@fabricator-ui/react", range: "0.9.0", field: "dependencies" },
      { name: "@fabricator-ui/icons", range: "^0.9.0", field: "dependencies" },
      {
        name: "@fabricator-ui/icons-static",
        range: "~0.8.0",
        field: "devDependencies",
      },
    ])
  })

  it("finds nothing in a project without them", () => {
    expect(findDeclaredPackages({ dependencies: { react: "19" } })).toEqual([])
    expect(findDeclaredPackages({})).toEqual([])
  })
})

describe("compareVersions", () => {
  it("orders by major, minor and patch", () => {
    expect(compareVersions("0.9.0", "0.10.0")).toBe(-1)
    expect(compareVersions("1.0.0", "0.10.0")).toBe(1)
    expect(compareVersions("0.10.1", "0.10.1")).toBe(0)
  })

  it("puts a prerelease before its release", () => {
    expect(compareVersions("0.11.0-beta.1", "0.11.0")).toBe(-1)
    expect(compareVersions("0.11.0", "0.11.0-beta.1")).toBe(1)
  })

  it("tells when a version is behind", () => {
    expect(isOlderVersion("0.9.0", "0.10.0")).toBe(true)
    expect(isOlderVersion("0.10.0", "0.10.0")).toBe(false)
  })
})

describe("checkPackage", () => {
  const icons = {
    directory: "/app",
    name: "@fabricator-ui/icons",
    field: "dependencies",
    range: "0.9.0",
    installed: "0.9.0",
  } as const

  it("updates an exact pin to the latest version", () => {
    expect(checkPackage(icons, "0.10.0")).toEqual({
      ...icons,
      latest: "0.10.0",
      state: "outdated",
      spec: "@fabricator-ui/icons@0.10.0",
      isExact: true,
    })
  })

  it("keeps the project's range style", () => {
    expect(checkPackage({ ...icons, range: "^0.9.0" }, "0.10.0")).toMatchObject(
      {
        spec: "@fabricator-ui/icons@^0.10.0",
        isExact: false,
      }
    )
  })

  it("goes by the installed version over the declared range", () => {
    expect(
      checkPackage({ ...icons, range: "^0.9.0", installed: "0.10.0" }, "0.10.0")
    ).toMatchObject({ state: "current" })
  })

  it("leaves current packages alone", () => {
    expect(
      checkPackage({ ...icons, range: "0.10.0", installed: "0.10.0" }, "0.10.0")
    ).toMatchObject({ state: "current" })
  })

  it("reads the declared version before an install", () => {
    expect(
      checkPackage(
        { ...icons, range: "0.10.0", installed: undefined },
        "0.10.0"
      )
    ).toMatchObject({ state: "current" })
  })

  it("never downgrades a newer install", () => {
    expect(
      checkPackage(
        { ...icons, range: "0.11.0-beta.1", installed: "0.11.0-beta.1" },
        "0.10.0"
      )
    ).toMatchObject({ state: "current" })
  })

  it("skips versions the workspace or a link owns", () => {
    for (const range of ["workspace:*", "catalog:", "file:../icons", "latest"])
      expect(checkPackage({ ...icons, range }, "0.10.0")).toMatchObject({
        state: "unmanaged",
      })
  })
})

describe("buildPackageInstalls", () => {
  const outdated = (
    directory: string,
    name: string,
    field: "dependencies" | "devDependencies",
    range = "0.9.0"
  ) =>
    checkPackage(
      { directory, name, field, range, installed: "0.9.0" },
      "0.10.0"
    )

  it("runs one add per folder and dependency kind", () => {
    expect(
      buildPackageInstalls("pnpm", [
        outdated("/repo/apps/web", "@fabricator-ui/react", "dependencies"),
        outdated("/repo/apps/web", "@fabricator-ui/icons", "dependencies"),
        outdated(
          "/repo/apps/web",
          "@fabricator-ui/icons-static",
          "devDependencies"
        ),
        outdated("/repo/packages/ui", "@fabricator-ui/icons", "dependencies"),
      ])
    ).toEqual([
      {
        directory: "/repo/apps/web",
        args: [
          "add",
          "-E",
          "@fabricator-ui/react@0.10.0",
          "@fabricator-ui/icons@0.10.0",
        ],
      },
      {
        directory: "/repo/apps/web",
        args: ["add", "-D", "-E", "@fabricator-ui/icons-static@0.10.0"],
      },
      {
        directory: "/repo/packages/ui",
        args: ["add", "-E", "@fabricator-ui/icons@0.10.0"],
      },
    ])
  })

  it("separates ranges from exact pins", () => {
    expect(
      buildPackageInstalls("bun", [
        outdated("/app", "@fabricator-ui/react", "dependencies"),
        outdated("/app", "@fabricator-ui/icons", "dependencies", "^0.9.0"),
      ]).map(({ args }) => args)
    ).toEqual([
      ["add", "-E", "@fabricator-ui/react@0.10.0"],
      ["add", "@fabricator-ui/icons@^0.10.0"],
    ])
  })

  it("skips what is current or unmanaged", () => {
    expect(
      buildPackageInstalls("npm", [
        checkPackage(
          {
            directory: "/app",
            name: "@fabricator-ui/icons",
            field: "dependencies",
            range: "workspace:*",
            installed: "0.9.0",
          },
          "0.10.0"
        ),
      ])
    ).toEqual([])
  })
})
