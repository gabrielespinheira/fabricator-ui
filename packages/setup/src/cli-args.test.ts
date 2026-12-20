import { describe, expect, it } from "vitest"

import { formatCommand, toCliArgs } from "./cli-args"
import { DEFAULT_PROJECT_SETUP, lookArgs, type ProjectSetup } from "./setup"

const setup = (changes: Partial<ProjectSetup> = {}): ProjectSetup => ({
  ...DEFAULT_PROJECT_SETUP,
  ...changes,
})

describe("toCliArgs", () => {
  it("needs only a name for the default project", () => {
    expect(toCliArgs(DEFAULT_PROJECT_SETUP)).toEqual([
      "create",
      "fabricator-ui",
      "--yes",
    ])
  })

  it("writes only what differs from the defaults", () => {
    expect(
      toCliArgs(
        setup({
          name: "acme",
          distribution: "source",
          framework: "vite",
          iconLibrary: "lucide",
          look: { shape: "pill", primary: "#2559b0" },
          shell: { switcher: "command" },
          sound: false,
          components: "all",
          assistants: ["claude", "codex"],
        })
      )
    ).toEqual([
      "create",
      "acme",
      "-t",
      "vite",
      "--distribution",
      "source",
      "--icons",
      "lucide",
      "--primary",
      "#2559b0",
      "--shape",
      "pill",
      "--shell",
      "switcher=command",
      "--no-sounds",
      "--all",
      "--agents",
      "claude,codex",
      "--yes",
    ])
  })

  it("installs the package by default, and names copy-in where it's a choice", () => {
    expect(toCliArgs(setup({ look: { shape: "pill" } }))).toEqual([
      "create",
      "fabricator-ui",
      "--shape",
      "pill",
      "--yes",
    ])
    expect(toCliArgs(setup({ distribution: "source" }))).toContain("source")
    // Astro can't take the package, so copy-in needs no flag there.
    expect(
      toCliArgs(setup({ framework: "astro", project: "new" }))
    ).not.toContain("--distribution")
  })

  it("names a monorepo's apps", () => {
    expect(toCliArgs(setup({ mobile: true, desktop: "tauri" }))).toEqual([
      "create",
      "fabricator-ui",
      "--mobile",
      "--desktop",
      "tauri",
      "--yes",
    ])
  })

  it("turns the shell off", () => {
    expect(toCliArgs(setup({ appShell: false }))).toContain("--no-shell")
  })

  it("narrows the assistants' setup", () => {
    expect(
      toCliArgs(
        setup({ assistants: ["cursor"], skill: false, stackSkills: false })
      )
    ).toEqual(
      expect.arrayContaining([
        "--agents",
        "cursor",
        "--no-skill",
        "--no-stack-skills",
      ])
    )
    expect(toCliArgs(setup({ skill: false }))).not.toContain("--no-skill")
    expect(toCliArgs(setup({ stackSkills: false }))).not.toContain(
      "--no-stack-skills"
    )
  })

  it("leaves out the root docs it was told to", () => {
    expect(toCliArgs(setup({ designMd: false, agentsMd: false }))).toEqual(
      expect.arrayContaining(["--no-design-md", "--no-agents-md"])
    )
    expect(toCliArgs(setup())).not.toContain("--no-design-md")
    // An existing project gets no root docs, so it has no flags for them.
    expect(
      toCliArgs(setup({ project: "existing", designMd: false }))
    ).not.toContain("--no-design-md")
  })

  it("names what an existing project should change", () => {
    expect(toCliArgs(setup({ project: "existing" }))).toEqual([
      "init",
      "--shell",
      "--sounds",
      "--yes",
    ])
    expect(
      toCliArgs(
        setup({
          project: "existing",
          appShell: false,
          sound: false,
          look: { shape: "pill" },
          shell: { switcher: "command" },
        })
      )
    ).toEqual(["init", "--shape", "pill", "--yes"])
    expect(
      toCliArgs(setup({ project: "existing", shell: { switcher: "command" } }))
    ).toEqual(["init", "--shell", "switcher=command", "--sounds", "--yes"])
  })

  it("normalizes first, so the preview's choices never reach the command", () => {
    expect(
      toCliArgs(setup({ shell: { window: "macos", fullscreen: "true" } }))
    ).toEqual(["create", "fabricator-ui", "--yes"])
  })

  it("keeps Expo's template", () => {
    expect(toCliArgs(setup({ framework: "expo" }))).toEqual([
      "create",
      "fabricator-ui",
      "-t",
      "expo",
      "--yes",
    ])
  })
})

describe("lookArgs", () => {
  it("gives each look param its own flag, in a fixed order", () => {
    expect(
      lookArgs({ fontHeading: "geist", surface: "slate", primary: "violet" })
    ).toEqual([
      "--surface",
      "slate",
      "--primary",
      "violet",
      "--font-heading",
      "geist",
    ])
  })

  it("keeps a param it doesn't know in --look", () => {
    expect(lookArgs({ shape: "pill", accent: "red" })).toEqual([
      "--shape",
      "pill",
      "--look",
      "accent=red",
    ])
  })
})

describe("formatCommand", () => {
  const args = ["create", "my-app", "--primary", "#7c3aed", "--shape", "pill"]

  it("writes it for each package manager, quoting what needs it", () => {
    expect(formatCommand(args, "npm")).toBe(
      'npx fabricator-ui@latest create my-app --primary "#7c3aed" --shape pill'
    )
    expect(formatCommand(args, "pnpm")).toContain(
      "pnpm dlx fabricator-ui@latest"
    )
    expect(formatCommand(args, "yarn")).toContain(
      "yarn dlx fabricator-ui@latest"
    )
    expect(formatCommand(args, "bun")).toContain(
      "bunx --bun fabricator-ui@latest"
    )
  })
})

describe("the apps in the command", () => {
  const args = (changes: Partial<ProjectSetup>) =>
    toCliArgs({ ...DEFAULT_PROJECT_SETUP, ...changes })

  it("needs no flag for the default monorepo", () => {
    expect(args({})).toEqual(["create", "fabricator-ui", "--yes"])
  })

  it("names a single project", () => {
    expect(args({ project: "new" })).toEqual([
      "create",
      "fabricator-ui",
      "--no-monorepo",
      "--yes",
    ])
  })

  it("needs no flag where the template can only be a single project", () => {
    expect(args({ framework: "expo" })).toEqual([
      "create",
      "fabricator-ui",
      "-t",
      "expo",
      "--yes",
    ])
    expect(args({ project: "new", framework: "laravel" })).toEqual([
      "create",
      "fabricator-ui",
      "-t",
      "laravel",
      "--yes",
    ])
  })

  it("names a toolchain other than the default Vite+", () => {
    expect(args({ tooling: "biome" })).toEqual([
      "create",
      "fabricator-ui",
      "--tooling",
      "biome",
      "--yes",
    ])
    expect(args({ project: "new", tooling: "biome" })).toEqual(
      args({ project: "new" })
    )
  })

  it("names Turborepo as the task runner, Vite+ being the default", () => {
    expect(args({ runner: "turborepo" })).toEqual([
      "create",
      "fabricator-ui",
      "--runner",
      "turborepo",
      "--yes",
    ])
  })

  it("names no tooling or runner where neither applies", () => {
    expect(args({ project: "new" })).not.toContain("--tooling")
    expect(args({ web: false, mobile: true })).not.toContain("--runner")
  })

  it("writes a lone mobile app as a monorepo without a website", () => {
    expect(args({ web: false, mobile: true, framework: "vite" })).toEqual([
      "create",
      "fabricator-ui",
      "--no-web",
      "--mobile",
      "--yes",
    ])
  })

  it("says when there's no website", () => {
    expect(args({ web: false, desktop: "electron" })).toEqual([
      "create",
      "fabricator-ui",
      "--no-web",
      "--desktop",
      "electron",
      "--yes",
    ])
    expect(args({ web: false, mobile: true, desktop: "tauri" })).toEqual([
      "create",
      "fabricator-ui",
      "--no-web",
      "--mobile",
      "--desktop",
      "tauri",
      "--yes",
    ])
  })
})
