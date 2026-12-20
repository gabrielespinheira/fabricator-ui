import { describe, expect, it } from "vitest"

import {
  getDarkModeGuide,
  getNextSteps,
  getPrerequisites,
  planSetup,
  type StepId,
} from "./plan"
import { DEFAULT_PROJECT_SETUP, type ProjectSetup } from "./setup"

const setup = (changes: Partial<ProjectSetup> = {}): ProjectSetup => ({
  ...DEFAULT_PROJECT_SETUP,
  // These describe copy-in; the package default has its own cases.
  distribution: "source",
  ...changes,
})
const ids = (changes: Partial<ProjectSetup> = {}): StepId[] =>
  planSetup(setup(changes)).map((step) => step.id)

describe("planSetup", () => {
  it("adds a Vite renderer and the Tauri mobile host without Expo steps", () => {
    const mobile = {
      framework: "vite",
      web: false,
      mobile: true,
      mobileRuntime: "tauri",
    } as const
    for (const distribution of ["source", "package"] as const) {
      const steps = ids({ ...mobile, distribution, desktop: "tauri" })
      expect(steps).toContain(
        distribution === "package" ? "scaffold-package-web" : "scaffold-web"
      )
      expect(steps).toContain("scaffold-tauri-mobile")
      expect(steps).toContain("scaffold-desktop")
      expect(steps).not.toContain("scaffold-mobile")
      expect(steps).not.toContain("configure-package-mobile")
      expect(steps).not.toContain("setup-mobile")
    }
    expect(
      getNextSteps(setup(mobile), "bun").map(({ code }) => code)
    ).toContain("bun dev:mobile:ipad")
  })
  it("installs a package without scheduling registry or App Shell steps", () => {
    expect(ids({ project: "existing", distribution: "package" })).toEqual([
      "setup-package",
    ])
    expect(ids({ distribution: "package" })).toEqual([
      "scaffold-package-web",
      "configure-workspace",
      "configure-tooling",
      "install",
      "write-project-docs",
      "format-code",
      "first-commit",
    ])
  })
  it("scaffolds a web project and everything in one run", () => {
    expect(ids({ project: "new" })).toEqual([
      "scaffold-web",
      "mount",
      "write-project-docs",
      "first-commit",
    ])
  })

  it("uses one package renderer for Electron and Tauri", () => {
    for (const desktop of ["electron", "tauri"] as const) {
      expect(ids({ distribution: "package", desktop, web: false })).toEqual([
        "scaffold-package-web",
        "scaffold-desktop",
        "configure-workspace",
        "configure-tooling",
        "install",
        "write-project-docs",
        "format-code",
        "first-commit",
      ])
    }
  })

  it("configures the Expo package before installing a mobile-only or mixed workspace", () => {
    expect(
      ids({ distribution: "package", web: false, mobile: true }).slice(0, 6)
    ).toEqual([
      "scaffold-monorepo",
      "scaffold-mobile",
      "configure-workspace",
      "configure-package-mobile",
      "configure-tooling",
      "install",
    ])
    expect(
      ids({ distribution: "package", mobile: true, desktop: "electron" }).slice(
        0,
        7
      )
    ).toEqual([
      "scaffold-package-web",
      "scaffold-mobile",
      "scaffold-desktop",
      "configure-workspace",
      "configure-package-mobile",
      "configure-tooling",
      "install",
    ])
  })

  it("starts from a monorepo by default", () => {
    expect(ids().slice(0, 2)).toEqual(["scaffold-web", "configure-monorepo"])
  })

  it("has nothing to mount without the shell and sounds", () => {
    expect(ids({ project: "new", appShell: false, sound: false })).toEqual([
      "scaffold-web",
      "write-project-docs",
      "first-commit",
    ])
  })

  it("sets up assistants only when there are any", () => {
    expect(ids({ assistants: ["claude"] })).toContain("agents")
    expect(
      ids({ assistants: ["claude"], skill: false, stackSkills: false })
    ).not.toContain("agents")
  })

  it("configures a monorepo before its first add, and installs once", () => {
    expect(
      ids({ project: "monorepo", mobile: true, desktop: "tauri" })
    ).toEqual([
      "scaffold-web",
      "configure-monorepo",
      "add-web-items",
      "scaffold-mobile",
      "scaffold-desktop",
      "configure-workspace",
      "configure-tooling",
      "install",
      "setup-mobile",
      "mount",
      "write-project-docs",
      "format-code",
      "first-commit",
    ])
  })

  it("skips the apps a monorepo doesn't have", () => {
    expect(ids({ project: "monorepo" })).toEqual([
      "scaffold-web",
      "configure-monorepo",
      "add-web-items",
      "configure-workspace",
      "configure-tooling",
      "install",
      "mount",
      "write-project-docs",
      "format-code",
      "first-commit",
    ])
  })

  it("keeps the template's ESLint and Prettier when asked, and switches to another toolchain before installing", () => {
    expect(
      ids({
        project: "monorepo",
        tooling: "eslint-prettier",
        runner: "turborepo",
      })
    ).not.toContain("configure-tooling")
    expect(ids({ project: "monorepo", tooling: "biome" })).toEqual([
      "scaffold-web",
      "configure-monorepo",
      "add-web-items",
      "configure-workspace",
      "configure-tooling",
      "install",
      "mount",
      "write-project-docs",
      "format-code",
      "first-commit",
    ])
    expect(ids({ project: "monorepo", framework: "react-router" })).toContain(
      "configure-tooling"
    )
  })

  it("names the toolchain it sets up", () => {
    const step = (tooling: ProjectSetup["tooling"]) =>
      planSetup(setup({ tooling, runner: "turborepo" })).find(
        (item) => item.id === "configure-tooling"
      )?.title
    expect(step("biome")).toBe("Switch to Biome")
    expect(step("vite-plus")).toBe("Switch to Vite+")
    expect(ids({ tooling: "eslint-prettier" })).not.toContain("format-code")
    const runnerStep = (changes: Partial<ProjectSetup>) =>
      planSetup(
        setup({ tooling: "eslint-prettier", runner: "vite-plus", ...changes })
      ).find((item) => item.id === "configure-tooling")
    expect(runnerStep({})?.title).toBe("Switch to Vite+")
    expect(runnerStep({})?.detail).toContain("in place of Turborepo")
    expect(runnerStep({ tooling: "biome" })?.title).toBe(
      "Switch to Biome and Vite+"
    )
    expect(runnerStep({ tooling: "vite-plus" })?.title).toBe("Switch to Vite+")
  })

  it("makes a workspace around a lone mobile app, with no web steps", () => {
    expect(
      planSetup(setup({ web: false, mobile: true })).map((step) => step.id)
    ).toEqual([
      "scaffold-monorepo",
      "scaffold-mobile",
      "configure-workspace",
      "configure-tooling",
      "install",
      "setup-mobile",
      "mount",
      "write-project-docs",
      "format-code",
      "first-commit",
    ])
  })

  it("creates an Expo app with its own tool", () => {
    expect(ids({ framework: "expo" })).toEqual([
      "scaffold-mobile",
      "setup-mobile",
      "mount",
      "write-project-docs",
      "first-commit",
    ])
  })

  it("creates a Laravel app with its installer", () => {
    expect(ids({ project: "new", framework: "laravel" })[0]).toBe(
      "scaffold-laravel"
    )
  })

  it("changes an existing project in place", () => {
    expect(ids({ project: "existing" })).toEqual(["setup-existing", "mount"])
    expect(ids({ project: "existing", appShell: false, sound: false })).toEqual(
      ["setup-existing"]
    )
  })

  it("plans root docs for new projects independently of assistant setup", () => {
    const detail = (changes: Partial<ProjectSetup>) =>
      planSetup(setup(changes)).find((item) => item.id === "write-project-docs")
        ?.detail
    for (const document of ["README.md", "DESIGN.md", "AGENTS.md"]) {
      expect(detail({ assistants: [] })).toContain(document)
      expect(detail({ assistants: ["claude"], skill: false })).toContain(
        document
      )
    }
    expect(
      detail({ project: "existing", assistants: ["claude"] })
    ).toBeUndefined()
  })

  it("leaves the root docs out of the plan when they're off", () => {
    const detail = (changes: Partial<ProjectSetup>) =>
      planSetup(setup(changes)).find((item) => item.id === "write-project-docs")
        ?.detail
    expect(detail({ designMd: false })).not.toContain("DESIGN.md")
    expect(detail({ agentsMd: false })).not.toContain("AGENTS.md")
    expect(detail({ designMd: false, agentsMd: false })).toContain("README.md")
  })

  it("names the stack whose skills the assistants get", () => {
    const detail = (changes: Partial<ProjectSetup>) =>
      planSetup(setup({ assistants: ["claude"], ...changes })).find(
        (item) => item.id === "agents"
      )?.detail
    expect(
      detail({
        project: "monorepo",
        mobile: true,
        backend: "convex",
        runner: "turborepo",
      })
    ).toContain("React, Expo, Convex and Turborepo")
    expect(detail({ stackSkills: false })).not.toContain("official skills")
    expect(detail({ project: "existing" })).toContain(
      "the frameworks and backend it uses"
    )
  })

  it.each<Partial<ProjectSetup>>([
    { project: "monorepo", tooling: "vite-plus" },
    { project: "monorepo", web: false, mobile: true, tooling: "biome" },
    { project: "monorepo", distribution: "package", tooling: "vite-plus" },
  ])(
    "formats generated docs before committing the scaffold (%j)",
    (changes) => {
      expect(ids(changes).slice(-3)).toEqual([
        "write-project-docs",
        "format-code",
        "first-commit",
      ])
    }
  )

  it("names every assistant it sets up", () => {
    const step = planSetup(setup({ assistants: ["claude", "codex"] })).find(
      (item) => item.id === "agents"
    )
    expect(step?.title).toContain("Claude Code")
    expect(step?.title).toContain("Codex")
  })

  it("names the desktop runtime", () => {
    const step = planSetup(
      setup({ project: "monorepo", desktop: "electron" })
    ).find((item) => item.id === "scaffold-desktop")
    expect(step?.title).toContain("Electron")
  })

  it("gives every step a title and a detail", () => {
    for (const step of planSetup(
      setup({
        project: "monorepo",
        mobile: true,
        desktop: "tauri",
        assistants: ["claude"],
      })
    )) {
      expect(step.title, step.id).toBeTruthy()
      expect(step.detail, step.id).toBeTruthy()
    }
  })

  it("doesn't name the upstream project", () => {
    const text = JSON.stringify(
      planSetup(setup({ project: "monorepo", mobile: true, desktop: "tauri" }))
    )
    expect(text.toLowerCase()).not.toContain("shadcn")
  })
})

describe("getNextSteps", () => {
  it("starts a web project", () => {
    expect(getNextSteps(setup({ project: "new" }), "npm")).toEqual([
      { label: "Open the project", code: "cd fabricator-ui" },
      { label: "Start the app", code: "npm run dev" },
    ])
  })

  it("starts a lone mobile app in a monorepo", () => {
    expect(
      getNextSteps(setup({ web: false, mobile: true }), "bun").map(
        (step) => step.code
      )
    ).toEqual(["cd fabricator-ui", "bun dev:mobile"])
  })

  it("starts each app in a monorepo", () => {
    expect(
      getNextSteps(
        setup({ project: "monorepo", mobile: true, desktop: "tauri" }),
        "bun"
      ).map((step) => step.code)
    ).toEqual([
      "cd fabricator-ui",
      "bun dev",
      "bun dev:mobile",
      "bun dev:desktop",
    ])
  })

  it("builds an Expo app", () => {
    expect(getNextSteps(setup({ framework: "expo" }), "npm").at(-1)?.code).toBe(
      "npx expo run:ios"
    )
  })

  it("starts Laravel with Composer", () => {
    expect(
      getNextSteps(setup({ project: "new", framework: "laravel" }), "npm").at(
        -1
      )?.code
    ).toBe("composer run dev")
  })

  it("has nothing to do in an existing project", () => {
    expect(getNextSteps(setup({ project: "existing" }), "npm")).toEqual([])
  })
})

describe("getPrerequisites", () => {
  it("is empty for a web project that doesn't use Bun's tools", () => {
    expect(
      getPrerequisites(setup({ tooling: "biome", runner: "turborepo" }))
    ).toEqual([])
    expect(getPrerequisites(setup()).map((item) => item.id)).toEqual(["bun"])
  })

  it("names only what the choices need", () => {
    expect(
      getPrerequisites(
        setup({
          project: "monorepo",
          desktop: "tauri",
          tooling: "vite-plus",
          runner: "vite-plus",
        })
      ).map((item) => item.id)
    ).toEqual(["rust"])
    expect(
      getPrerequisites(setup({ project: "monorepo", mobile: true })).map(
        (item) => item.id
      )
    ).toEqual(["bun", "native-build"])
    expect(
      getPrerequisites(setup({ project: "new", framework: "laravel" })).map(
        (item) => item.id
      )
    ).toEqual(["laravel"])
  })
})

describe("getNextSteps on Expo", () => {
  it("runs the project's own Expo, whatever the package manager", () => {
    const code = (packageManager: "npm" | "pnpm" | "yarn" | "bun") =>
      getNextSteps(setup({ framework: "expo" }), packageManager).at(-1)?.code
    expect(code("npm")).toBe("npx expo run:ios")
    expect(code("pnpm")).toBe("pnpm exec expo run:ios")
    expect(code("yarn")).toBe("yarn expo run:ios")
    expect(code("bun")).toBe("bunx --bun expo run:ios")
  })
})

describe("getDarkModeGuide", () => {
  it("is the framework's guide, or the general one", () => {
    expect(getDarkModeGuide(setup())).toBe("/docs/dark-mode/next")
    expect(getDarkModeGuide(setup({ framework: "start" }))).toBe(
      "/docs/dark-mode/tanstack-start"
    )
    expect(getDarkModeGuide(setup({ framework: "react-router" }))).toBe(
      "/docs/dark-mode"
    )
    expect(getDarkModeGuide(setup({ project: "existing" }))).toBe(
      "/docs/dark-mode"
    )
  })
})

describe("a setup without a website", () => {
  const desktopOnly = setup({ web: false, desktop: "tauri" })

  it("has no web app to start", () => {
    const labels = getNextSteps(desktopOnly, "bun").map(({ label }) => label)
    expect(labels).toEqual(["Open the project", "Open the desktop app"])
  })

  it("says what the web app is for", () => {
    const steps = planSetup(desktopOnly)
    expect(steps[0]?.detail).toContain("the window's UI")
    expect(steps.map(({ title }) => title)).not.toContain(
      "Add the web app's components"
    )
  })

  it("plans the Expo template as one Expo project", () => {
    expect(ids({ framework: "expo" })[0]).toBe("scaffold-mobile")
  })
})

describe("getNextSteps in an existing app with the package", () => {
  const existing = {
    ...DEFAULT_PROJECT_SETUP,
    project: "existing" as const,
    distribution: "package" as const,
  }

  it("names the package the CLI installed", () => {
    const expo = getNextSteps(existing, "npm", "expo").map(({ code }) => code)
    expect(expo.join("\n")).toContain("@fab-js/react-native/button")
    expect(expo.join("\n")).not.toContain('"@fab-js/react/button"')
    expect(expo).toContain("fabricator.theme.ts")
  })

  it("lists both when it doesn't know", () => {
    const steps = getNextSteps(existing, "npm").map(({ code }) => code)
    expect(steps.join("\n")).toContain("@fab-js/react/button")
    expect(steps.join("\n")).toContain("@fab-js/react-native/button")
  })
})
