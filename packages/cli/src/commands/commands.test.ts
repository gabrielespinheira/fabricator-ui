import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { adaptItemForProject, buildAddFlags } from "./add"
import { buildApplyArgs, buildReinstallArgs } from "./apply"
import { extractDocLinks, itemNameOf } from "./docs"
import { collectChecks, getWorkspaceChecks, majorVersion } from "./doctor"
import {
  buildInitArgs,
  buildStarterButtonArgs,
  findScaffoldedProject,
  resolvePlatform,
} from "./init"
import { getNativeNextSteps } from "./init-native"
import { buildSearchArgs } from "./search"
import { buildComponentUpdateArgs, parseInstalledItems } from "./update"

describe("getWorkspaceChecks", () => {
  const input = {
    apps: [],
    hasDesktopTauri: false,
    hasCargo: false,
    unalignedApps: [],
  }

  it("has nothing to say about a plain monorepo", () => {
    expect(getWorkspaceChecks(input)).toEqual([])
  })

  it("fails an app whose libs can't reach the shared package", () => {
    const [check] = getWorkspaceChecks({ ...input, unalignedApps: ["web"] })
    expect(check?.status).toBe("fail")
    expect(check?.label).toContain("apps/web")
  })

  it("warns about an Expo SDK older than the registry's", () => {
    const [check] = getWorkspaceChecks({
      ...input,
      apps: [{ name: "mobile", isNative: true, sdk: "~52.0.0" }],
    })
    expect(check?.status).toBe("warn")
    expect(check?.label).toContain("SDK 52")
    expect(
      getWorkspaceChecks({
        ...input,
        apps: [{ name: "mobile", isNative: true, sdk: "~58.0.0" }],
      })
    ).toEqual([])
  })

  it("needs Rust only for Tauri", () => {
    expect(
      getWorkspaceChecks({ ...input, hasDesktopTauri: true })[0]?.status
    ).toBe("warn")
    expect(
      getWorkspaceChecks({ ...input, hasDesktopTauri: true, hasCargo: true })[0]
        ?.status
    ).toBe("pass")
  })
})

describe("adaptItemForProject", () => {
  const shell = "https://fabricator.sharphaw.com/init/app-shell?variant=inset"

  it("asks for the native file in a React Native project", () => {
    expect(adaptItemForProject(shell, true)).toBe(`${shell}&platform=native`)
  })

  it("leaves everything else alone", () => {
    expect(adaptItemForProject(shell, false)).toBe(shell)
    expect(adaptItemForProject("@fabricator/button", true)).toBe(
      "@fabricator/button"
    )
    expect(adaptItemForProject("https://example.com/item.json", true)).toBe(
      "https://example.com/item.json"
    )
  })
})

describe("update", () => {
  it("reads what's installed", () => {
    expect(parseInstalledItems('{"components":["button","card",1]}')).toEqual([
      "button",
      "card",
    ])
    expect(parseInstalledItems("{}")).toEqual([])
  })

  it("overwrites, or only looks", () => {
    expect(buildComponentUpdateArgs(["button"], { cwd: "/w" })).toEqual([
      "add",
      "@fabricator/button",
      "--overwrite",
      "--yes",
      "--cwd",
      "/w",
    ])
    expect(
      buildComponentUpdateArgs(["button"], { cwd: "/w", dryRun: true })
    ).toContain("--dry-run")
  })
})

const INIT_URL =
  "https://fabricator.sharphaw.com/init?base=base&preset=fabricator&template=next"

describe("buildInitArgs", () => {
  it("puts the init URL first, rewrites components and forwards flags", () => {
    expect(
      buildInitArgs(INIT_URL, ["button", "@shadcn/card"], {
        cwd: "/work",
        base: "base",
        template: "next",
        monorepo: false,
        rtl: true,
        yes: true,
        name: "app",
        cssVariables: false,
      })
    ).toEqual([
      "init",
      INIT_URL,
      "@fabricator/button",
      "@shadcn/card",
      "--template",
      "next",
      "--base",
      "base",
      "--no-monorepo",
      "--rtl",
      "--yes",
      "--cwd",
      "/work",
      "--name",
      "app",
      "--no-css-variables",
    ])
  })

  it("omits flags the user did not set", () => {
    expect(buildInitArgs(INIT_URL, [], { cwd: "/w", base: "base" })).toEqual([
      "init",
      INIT_URL,
      "--base",
      "base",
      "--cwd",
      "/w",
    ])
  })

  it("builds the starter button follow-up", () => {
    expect(buildStarterButtonArgs("/w/next-app")).toEqual([
      "add",
      "@fabricator/button",
      "--overwrite",
      "--yes",
      "--cwd",
      "/w/next-app",
    ])
  })
})

describe("findScaffoldedProject", () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "fabricator-init-"))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  const project = (rel: string) => {
    mkdirSync(path.join(dir, rel), { recursive: true })
    writeFileSync(path.join(dir, rel, "package.json"), "{}")
    writeFileSync(path.join(dir, rel, "components.json"), "{}")
  }

  it("uses cwd when it already had a package.json", () => {
    writeFileSync(path.join(dir, "components.json"), "{}")
    expect(
      findScaffoldedProject({
        cwd: dir,
        hadPackageJson: true,
        before: new Set(),
      })
    ).toEqual({ root: dir, appDir: dir })
  })

  it("uses --name", () => {
    project("my-app")
    expect(
      findScaffoldedProject({
        cwd: dir,
        hadPackageJson: false,
        before: new Set(),
        name: "my-app",
      })
    ).toEqual({
      root: path.join(dir, "my-app"),
      appDir: path.join(dir, "my-app"),
    })
  })

  it("finds the single new project directory", () => {
    mkdirSync(path.join(dir, "existing"))
    project("picked-name")
    expect(
      findScaffoldedProject({
        cwd: dir,
        hadPackageJson: false,
        before: new Set(["existing"]),
        template: "vite",
      })
    ).toEqual({
      root: path.join(dir, "picked-name"),
      appDir: path.join(dir, "picked-name"),
    })
  })

  it("targets apps/web in a monorepo", () => {
    mkdirSync(path.join(dir, "mono"))
    writeFileSync(path.join(dir, "mono", "package.json"), "{}")
    project("mono/apps/web")
    expect(
      findScaffoldedProject({
        cwd: dir,
        hadPackageJson: false,
        before: new Set(),
        name: "mono",
      })
    ).toEqual({
      root: path.join(dir, "mono"),
      appDir: path.join(dir, "mono", "apps", "web"),
    })
  })

  it("gives up when it cannot tell", () => {
    project("a")
    project("b")
    expect(
      findScaffoldedProject({
        cwd: dir,
        hadPackageJson: false,
        before: new Set(),
        template: "next",
      })
    ).toBeUndefined()
  })
})

describe("pass-through flags", () => {
  it("forwards add flags, including optional --diff/--view values", () => {
    expect(
      buildAddFlags({
        cwd: "/w",
        yes: true,
        overwrite: true,
        path: "src/ui",
        silent: true,
        dryRun: true,
      })
    ).toEqual([
      "--yes",
      "--overwrite",
      "--cwd",
      "/w",
      "--path",
      "src/ui",
      "--silent",
      "--dry-run",
    ])
    expect(buildAddFlags({ cwd: "/w", diff: true })).toEqual([
      "--cwd",
      "/w",
      "--diff",
    ])
    expect(buildAddFlags({ cwd: "/w", view: "button.tsx" })).toEqual([
      "--cwd",
      "/w",
      "--view",
      "button.tsx",
    ])
  })

  it("re-adds installed components from @fabricator after apply", () => {
    expect(buildReinstallArgs([], { cwd: "/w" })).toBeUndefined()
    expect(buildReinstallArgs(["button", "dialog"], { cwd: "/w" })).toEqual([
      "add",
      "@fabricator/button",
      "@fabricator/dialog",
      "--overwrite",
      "--yes",
      "--cwd",
      "/w",
    ])
  })

  it("builds apply and search arguments", () => {
    expect(
      buildApplyArgs("U", { cwd: "/w", only: "theme", yes: true })
    ).toEqual([
      "apply",
      "--preset",
      "U",
      "--only",
      "theme",
      "--yes",
      "--cwd",
      "/w",
    ])
    expect(
      buildSearchArgs("@fabricator", "date", {
        cwd: "/w",
        type: "ui",
        limit: "5",
        json: true,
      })
    ).toEqual([
      "search",
      "@fabricator",
      "--query",
      "date",
      "--type",
      "ui",
      "--limit",
      "5",
      "--json",
      "--cwd",
      "/w",
    ])
  })
})

describe("docs helpers", () => {
  it("reads flat and per-base links", () => {
    expect(
      extractDocLinks({ meta: { links: { docs: "d", examples: "e" } } }, "base")
    ).toEqual({ docs: "d", examples: "e" })
    expect(
      extractDocLinks(
        { meta: { links: { other: { docs: "o" }, base: { docs: "b" } } } },
        "base"
      )
    ).toEqual({
      docs: "b",
    })
    expect(extractDocLinks({}, "base")).toEqual({})
  })

  it("derives item names from addresses", () => {
    expect(itemNameOf("@fabricator/button")).toBe("button")
    expect(
      itemNameOf("https://x.dev/r/fabricator/base-nova/card.json?x=1")
    ).toBe("card")
    expect(itemNameOf("dialog")).toBe("dialog")
  })
})

describe("doctor", () => {
  const baseUrl = "https://fabricator.sharphaw.com"
  const healthy = {
    style: "base-nova",
    tailwind: { config: "", css: "app/globals.css" },
    registries: {
      "@fabricator": `${baseUrl}/r/fabricator/{style}/{name}.json`,
    },
  }

  it("parses major versions", () => {
    expect(majorVersion("^19.2.0")).toBe(19)
    expect(majorVersion(">=18")).toBe(18)
    expect(majorVersion("latest")).toBeUndefined()
  })

  it("passes a healthy project", () => {
    const checks = collectChecks({
      baseUrl,
      componentsJson: {
        exists: true,
        path: "/w/components.json",
        raw: "",
        config: healthy,
      },
      info: { project: { tailwindVersion: "v4" } },
      packageJson: { dependencies: { react: "19.2.0", cn: "^1.0.0" } },
      css: '@import "tailwindcss";\n@import "shadcn/tailwind.css";\n',
      cssPath: "app/globals.css",
    })
    expect(checks.filter((c) => c.status !== "pass")).toEqual([])
  })

  describe("on UI SDK", () => {
    const uiSdk = {
      baseUrl,
      componentsJson: {
        exists: true as const,
        path: "/w/components.json",
        raw: "",
        config: { ...healthy, style: "ui-sdk-nova" },
      },
      info: { project: { tailwindVersion: "v4" } },
      cssPath: "app/globals.css",
    }
    const dependencies = {
      react: "19.2.0",
      cn: "^1.0.0",
      "@types/react": "19.2.10",
      "@ui-sdk/react": "0.1.0-beta.24",
      "@ui-sdk/core": "0.1.0-beta.24",
    }
    const css =
      '@layer ui-sdk;\n@import "tailwindcss";\n@import "@ui-sdk/core/layer.css";\n@import "shadcn/tailwind.css";\n'

    it("passes a healthy project", () => {
      const checks = collectChecks({
        ...uiSdk,
        packageJson: { dependencies },
        css,
      })
      expect(checks.filter((c) => c.status !== "pass")).toEqual([])
    })

    it("needs UI SDK's layer before anything else", () => {
      const checks = collectChecks({
        ...uiSdk,
        packageJson: { dependencies },
        css: '@import "tailwindcss";\n@layer ui-sdk;\n@import "shadcn/tailwind.css";\n',
      })
      expect(checks).toContainEqual(
        expect.objectContaining({
          status: "fail",
          label: "app/globals.css doesn't start with @layer ui-sdk;",
        })
      )
    })

    it("needs one UI SDK version, React 19 and new enough React types", () => {
      const checks = collectChecks({
        ...uiSdk,
        packageJson: {
          dependencies: {
            ...dependencies,
            react: "^18.3.1",
            "@ui-sdk/core": "0.1.0-beta.25",
            "@types/react": "19.1.0",
          },
        },
        css,
      })
      expect(checks.filter((c) => c.status === "fail")).toEqual([
        expect.objectContaining({ label: "React 18 detected" }),
        expect.objectContaining({
          label:
            "@ui-sdk/react (0.1.0-beta.24) and @ui-sdk/core (0.1.0-beta.25) differ",
        }),
        expect.objectContaining({
          label: "@types/react 19.1.0 is older than UI SDK needs (19.2.10)",
        }),
      ])
    })
  })

  it("flags the usual problems", () => {
    const checks = collectChecks({
      baseUrl,
      componentsJson: {
        exists: true,
        path: "/w/components.json",
        raw: "",
        config: {
          style: "new-york",
          tailwind: { config: "tailwind.config.ts", css: "src/index.css" },
        },
      },
      info: { project: { tailwindVersion: "v3" } },
      packageJson: { dependencies: { react: "^18.3.1" } },
      css: "@tailwind base;",
      cssPath: "src/index.css",
    })
    const byStatus = (status: string) =>
      checks.filter((c) => c.status === status).map((c) => c.label)
    expect(byStatus("warn")).toEqual(
      expect.arrayContaining([expect.stringContaining("cn")])
    )
    expect(byStatus("fail")).toEqual([
      'style "new-york" names Radix UI, which Fabricator UI removed',
      "@fabricator registry not configured",
      "Tailwind CSS v3 detected (tailwind.config is set)",
      "React 18 detected",
      "src/index.css does not import shadcn/tailwind.css",
    ])
  })

  it("warns about the retired blend-mode registry URL", () => {
    const checks = collectChecks({
      baseUrl,
      componentsJson: {
        exists: true,
        path: "/w/components.json",
        raw: "",
        config: {
          ...healthy,
          registries: { "@fabricator": `${baseUrl}/r/{style}/{name}.json` },
        },
      },
      info: { project: { tailwindVersion: "v4" } },
      packageJson: { dependencies: { react: "19.2.0", cn: "^1.0.0" } },
      css: '@import "tailwindcss";\n@import "shadcn/tailwind.css";\n',
      cssPath: "app/globals.css",
    })
    expect(checks.filter((c) => c.status !== "pass")).toEqual([
      expect.objectContaining({
        status: "warn",
        label: "@fabricator registry uses the retired blend-mode URL",
        fix: expect.stringContaining("/r/fabricator/{style}/{name}.json"),
      }),
    ])
  })

  it("fails without components.json", () => {
    const checks = collectChecks({
      baseUrl,
      componentsJson: { exists: false, path: "/w/components.json" },
    })
    expect(checks.map((c) => c.status)).toEqual(["fail", "fail"])
  })
})

describe("resolvePlatform", () => {
  it("follows the flag", () => {
    expect(resolvePlatform("native", undefined)).toBe("native")
    expect(resolvePlatform("web", { dependencies: { expo: "58.0.0" } })).toBe(
      "web"
    )
  })

  it("detects a React Native project", () => {
    expect(
      resolvePlatform(undefined, { dependencies: { expo: "58.0.0" } })
    ).toBe("native")
    expect(
      resolvePlatform(undefined, { dependencies: { next: "16.0.0" } })
    ).toBe("web")
  })

  it("rejects anything else", () => {
    expect(() => resolvePlatform("tv", undefined)).toThrow(/Invalid platform/)
  })
})

describe("getNativeNextSteps", () => {
  it("imports the stylesheet relative to the root layout", () => {
    expect(getNativeNextSteps("src/global.css")[0]).toContain("../global.css")
  })

  it("names the root and a clean restart", () => {
    const steps = getNativeNextSteps("global.css").join(" ")
    expect(steps).toContain("FabricatorRoot")
    expect(steps).toContain("--clear")
  })
})

describe("doctor on React Native", () => {
  const packageJson = {
    dependencies: {
      expo: "~58.0.0",
      react: "19.3.0",
      "react-native": "0.88.1",
      uniwind: "1.13.1",
    },
  }
  const nativeConfig = {
    exists: true as const,
    path: "components.json",
    raw: "{}",
    config: {
      style: "base-nova",
      registries: {
        "@fabricator": "https://x.dev/r/fabricator/native/{name}.json",
      },
    },
  }
  const labels = (input: Partial<Parameters<typeof collectChecks>[0]>) =>
    collectChecks({
      componentsJson: nativeConfig,
      baseUrl: "https://x.dev",
      packageJson,
      css: '@import "tailwindcss";\n@import "uniwind";\n',
      metroConfig: "module.exports = withUniwindConfig(config)",
      ...input,
    })
      .filter((check) => check.status === "fail")
      .map((check) => check.label)

  it("passes a set-up project", () => {
    expect(labels({})).toEqual([])
  })

  it("fails without Uniwind in Metro", () => {
    expect(labels({ metroConfig: "module.exports = config" })).toContain(
      "metro.config.js doesn't use withUniwindConfig"
    )
  })

  it("fails when the registry serves web components", () => {
    expect(
      labels({
        componentsJson: {
          ...nativeConfig,
          config: {
            style: "base-nova",
            registries: {
              "@fabricator": "https://x.dev/r/fabricator/{style}/{name}.json",
            },
          },
        },
      })
    ).toContain(
      "@fabricator registry serves web components to a React Native project"
    )
  })

  it("fails on an old React Native", () => {
    expect(
      labels({
        packageJson: {
          dependencies: {
            ...packageJson.dependencies,
            "react-native": "0.79.0",
          },
        },
      })
    ).toContain("React Native 0.79.0 is too old")
  })

  it("adds nothing for a web project", () => {
    const failures = collectChecks({
      componentsJson: {
        ...nativeConfig,
        config: { style: "base-nova", registries: {} },
      },
      baseUrl: "https://x.dev",
      packageJson: { dependencies: { react: "19.3.0", next: "16.0.0" } },
    }).map((check) => check.label)
    expect(failures.join(" ")).not.toContain("Uniwind")
  })
})
