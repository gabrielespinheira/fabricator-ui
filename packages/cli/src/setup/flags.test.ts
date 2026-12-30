import {
  DEFAULT_PROJECT_SETUP,
  normalizeProjectSetup,
  type ProjectSetup,
  SPINNER_VALUES,
  toCliArgs,
} from "@fabricator-ui/setup"
import type { Command } from "commander"
import { describe, expect, it } from "vitest"

import { createCreateCommand } from "../commands/create"
import { createInitCommand } from "../commands/init"
import {
  hasSetupFlags,
  type SetupFlags,
  setupFromCreateFlags,
  setupFromInitFlags,
} from "./flags"

const setup = (changes: Partial<ProjectSetup> = {}): ProjectSetup => ({
  ...DEFAULT_PROJECT_SETUP,
  ...changes,
})

/** Parses a command with the real program, without running its action. */
function parse(command: Command, args: string[]) {
  let captured: { name?: string; flags: Record<string, unknown> } | undefined
  command.action((...actionArgs: unknown[]) => {
    const flags = actionArgs.find(
      (arg) => typeof arg === "object" && arg !== null && !Array.isArray(arg)
    ) as Record<string, unknown>
    const name = typeof actionArgs[0] === "string" ? actionArgs[0] : undefined
    captured = { name, flags }
  })
  command.exitOverride()
  command.parse(args, { from: "user" })
  if (!captured) throw new Error("The command didn't run.")
  return captured
}

const CREATE_SETUPS: Partial<ProjectSetup>[] = [
  {},
  { distribution: "package", appShell: false, sound: false },
  { name: "acme" },
  { framework: "vite" },
  { framework: "expo" },
  { project: "new" },
  { project: "new", framework: "vite" },
  { project: "new", framework: "laravel" },
  { mobile: true },
  { framework: "vite", web: false, mobile: true, mobileRuntime: "tauri" },
  {
    framework: "vite",
    mobile: true,
    mobileRuntime: "tauri",
    desktop: "tauri",
    distribution: "package",
    appShell: false,
    sound: false,
  },
  { desktop: "tauri" },
  { framework: "astro", mobile: true, desktop: "electron" },
  { web: false, mobile: true },
  { web: false, desktop: "tauri" },
  { web: false, mobile: true, desktop: "electron" },
  { distribution: "source", iconLibrary: "lucide" },
  { look: { spinner: "ripple" } },
  { distribution: "source", look: { spinner: "ripple" } },
  { look: { primary: "260_0.2", radius: "xlarge" } },
  {
    look: {
      surface: "slate",
      primary: "#7c3aed",
      info: "sky",
      fontHeading: "geist",
      loader: "blueprint",
    },
  },
  { shell: { switcher: "command", tabs: "main" } },
  { appShell: false },
  { sound: false },
  { components: "all" },
  { assistants: ["claude", "codex"] },
  { assistants: ["cursor"], skill: false },
  { assistants: ["cursor"], stackSkills: false },
  { assistants: ["claude"], skill: false, stackSkills: false },
  { designMd: false },
  { agentsMd: false, designMd: false },
  { tooling: "biome" },
  { runner: "vite-plus", tooling: "biome" },
  { tooling: "vite-plus", web: false, mobile: true },
  { tooling: "eslint-prettier", runner: "turborepo" },
  { tooling: "eslint-prettier", web: false, mobile: true },
  { backend: "convex" },
  { backend: "supabase", mobile: true, desktop: "electron" },
  { auth: "convex" },
  { auth: "supabase", backend: "supabase", mobile: true },
  { auth: "convex", blocks: ["finance-01", "members-01"] },
  { blocks: ["mail-01"], framework: "astro" },
  { backend: "hono", framework: "expo" },
  { backend: "hono", project: "new", framework: "vite" },
  { backend: "convex", distribution: "package", appShell: false, sound: false },
]

describe("the theme flags", () => {
  it("read a radius under its old name", () => {
    const look = (...args: string[]) => {
      const { name, flags } = parse(createCreateCommand(), ["my-app", ...args])
      return setupFromCreateFlags(name, flags).look
    }
    expect(look("--shape", "pill")).toEqual({ radius: "pill" })
    expect(look("--look", "shape=pill")).toEqual({ radius: "pill" })
    expect(look("--shape", "pill", "--radius", "large")).toEqual({
      radius: "large",
    })
    expect(hasSetupFlags({ shape: "pill" })).toBe(true)
  })

  it("take one look param each, over --look", () => {
    const { name, flags } = parse(createCreateCommand(), [
      "my-app",
      "--look",
      "primary=red,radius=xlarge",
      "--primary",
      "#7c3aed",
      "--surface",
      "slate",
      "--font-heading",
      "geist",
    ])
    expect(setupFromCreateFlags(name, flags).look).toEqual({
      primary: "#7c3aed",
      radius: "xlarge",
      surface: "slate",
      fontHeading: "geist",
    })
    expect(hasSetupFlags({ density: "compact" })).toBe(true)
  })
})

describe("the command the site writes", () => {
  it.each(CREATE_SETUPS)("parses back to the setup: %j", (changes) => {
    const expected = normalizeProjectSetup(
      setup({ name: "my-app", ...changes })
    )
    const [, ...args] = toCliArgs(expected)
    const { name, flags } = parse(createCreateCommand(), args)
    expect(normalizeProjectSetup(setupFromCreateFlags(name, flags))).toEqual(
      expected
    )
  })

  const INIT_SETUPS: Partial<ProjectSetup>[] = [
    {},
    { distribution: "package", appShell: false, sound: false },
    { appShell: false },
    { sound: false },
    { appShell: false, sound: false, look: { radius: "xlarge" } },
    { shell: { switcher: "command" } },
    { assistants: ["codex"] },
    { components: "all" },
    { auth: "supabase", blocks: ["settings-01"] },
    { distribution: "source", iconLibrary: "lucide" },
    { distribution: "source", look: { spinner: "ripple" } },
    { distribution: "package", look: { spinner: "quad-fold" } },
  ]

  it.each(INIT_SETUPS)("parses back for an existing project: %j", (changes) => {
    const expected = normalizeProjectSetup(
      setup({ project: "existing", ...changes })
    )
    const [, ...args] = toCliArgs(expected)
    const { flags } = parse(createInitCommand(), args)
    expect(setupFromInitFlags(flags)).toEqual({ ...expected, name: "" })
  })
})

describe("setupFromCreateFlags", () => {
  it("names the backends it knows and refuses the rest", () => {
    expect(setupFromCreateFlags("acme", { backend: "hono" }).backend).toBe(
      "hono"
    )
    expect(() => setupFromCreateFlags("acme", { backend: "firebase" })).toThrow(
      'Unknown backend "firebase". Choose convex, supabase or hono.'
    )
    expect(() =>
      setupFromCreateFlags("acme", { backend: "supabase", monorepo: false })
    ).toThrow("--no-monorepo")
    expect(() =>
      setupFromCreateFlags("acme", { backend: "convex", template: "laravel" })
    ).toThrow("Laravel")
  })

  it("defaults Tauri mobile to Vite and rejects incompatible options", () => {
    expect(
      setupFromCreateFlags("acme", { mobileRuntime: "tauri" })
    ).toMatchObject({
      project: "monorepo",
      framework: "vite",
      mobile: true,
      mobileRuntime: "tauri",
    })
    for (const flags of [
      { template: "next" },
      { template: "expo" },
      { monorepo: false },
    ]) {
      expect(() =>
        setupFromCreateFlags("acme", { ...flags, mobileRuntime: "tauri" })
      ).toThrow("Tauri mobile")
    }
    const { name, flags } = parse(createCreateCommand(), ["--mobile", "acme"])
    expect(setupFromCreateFlags(name, flags)).toMatchObject({
      name: "acme",
      mobile: true,
      mobileRuntime: "expo",
    })
  })
  it("has everything on by default", () => {
    expect(setupFromCreateFlags("acme", {})).toEqual(setup({ name: "acme" }))
  })

  it("refuses values it doesn't know", () => {
    expect(() =>
      setupFromCreateFlags(undefined, { template: "rails" })
    ).toThrow()
    expect(() => setupFromCreateFlags(undefined, { desktop: "qt" })).toThrow()
    expect(() => setupFromCreateFlags(undefined, { agents: "emacs" })).toThrow()
    expect(() => setupFromCreateFlags(undefined, { look: "shape" })).toThrow()
  })

  it("includes the App Shell and sounds in a package setup, and rejects source-only flags", () => {
    expect(
      setupFromCreateFlags("acme", { distribution: "package" })
    ).toMatchObject({
      distribution: "package",
      appShell: true,
      sound: true,
    })
    expect(
      setupFromCreateFlags("acme", {
        distribution: "package",
        shell: false,
        sounds: false,
        all: true,
      })
    ).toMatchObject({ appShell: false, sound: false })
    expect(
      setupFromInitFlags({ distribution: "package", shell: true })
    ).toMatchObject({ appShell: true })
    expect(() =>
      setupFromCreateFlags("acme", {
        distribution: "package",
        icons: "lucide",
      })
    ).toThrow("--icons")
    expect(hasSetupFlags({ distribution: "package" })).toBe(true)
    expect(hasSetupFlags({ distribution: "source" })).toBe(false)
  })
})

describe("--auth and --blocks", () => {
  it("take the backend's own sign-in when none is named", () => {
    expect(
      setupFromCreateFlags("acme", { backend: "supabase", auth: true })
    ).toMatchObject({ auth: "supabase" })
    expect(setupFromInitFlags({ auth: true }, () => "convex").auth).toBe(
      "convex"
    )
  })

  it("refuse what can't be set up, and say what to use", () => {
    expect(() => setupFromCreateFlags("acme", { auth: true })).toThrow(
      "--auth convex or --auth supabase"
    )
    expect(() =>
      setupFromCreateFlags("acme", { auth: "convex", backend: "supabase" })
    ).toThrow("--auth supabase")
    expect(() => setupFromCreateFlags("acme", { blocks: "nope" })).toThrow(
      'No block named "nope"'
    )
    expect(() =>
      setupFromCreateFlags("acme", {
        blocks: "mail-01",
        template: "laravel",
        monorepo: false,
      })
    ).toThrow("--blocks are set up in")
  })

  it("go in a mobile app too", () => {
    expect(
      setupFromCreateFlags("acme", {
        blocks: "mail-01",
        web: false,
        mobile: true,
      }).blocks
    ).toEqual(["mail-01"])
  })

  it("count as a setup", () => {
    expect(hasSetupFlags({ auth: true })).toBe(true)
    expect(hasSetupFlags({ blocks: "mail-01" })).toBe(true)
  })
})

describe("hasSetupFlags", () => {
  it("is false for a plain init, which only sets up the registry", () => {
    expect(hasSetupFlags({})).toBe(false)
    expect(hasSetupFlags({ skill: true, stackSkills: true })).toBe(false)
    expect(hasSetupFlags({ shell: false })).toBe(false)
  })

  it("is true for anything an existing project would change", () => {
    expect(hasSetupFlags({ shell: true })).toBe(true)
    expect(hasSetupFlags({ sounds: true })).toBe(true)
    expect(hasSetupFlags({ agents: "codex" })).toBe(true)
    expect(hasSetupFlags({ look: "radius=xlarge" })).toBe(true)
  })
})

describe("create's starting point", () => {
  const apps = (flags: SetupFlags) => {
    const { project, framework, web, mobile, desktop } = normalizeProjectSetup(
      setupFromCreateFlags("shop", flags)
    )
    return { project, framework, web, mobile, desktop }
  }

  it("is a monorepo with a web app by default", () => {
    expect(apps({})).toEqual({
      project: "monorepo",
      framework: "next",
      web: true,
      mobile: false,
      desktop: "none",
    })
  })

  it("is a single project with --no-monorepo", () => {
    expect(apps({ monorepo: false }).project).toBe("new")
  })

  it("keeps a single project for the templates that can only be one", () => {
    expect(apps({ template: "laravel" })).toMatchObject({
      project: "new",
      framework: "laravel",
    })
    expect(apps({ template: "expo" })).toMatchObject({
      project: "new",
      framework: "expo",
    })
  })

  it("keeps --mobile --no-web a monorepo, with the app in apps/mobile", () => {
    expect(apps({ mobile: true, web: false })).toMatchObject({
      project: "monorepo",
      web: false,
      mobile: true,
    })
  })

  it("keeps --desktop --no-web a monorepo: the window renders a web app", () => {
    expect(apps({ desktop: "tauri", web: false })).toMatchObject({
      project: "monorepo",
      web: false,
      desktop: "tauri",
    })
  })
})

it.each(SPINNER_VALUES)(
  "accepts the %s spinner in create and init",
  (spinner) => {
    for (const chosen of [
      setupFromCreateFlags("matrix", { spinner }),
      setupFromInitFlags({ spinner }),
    ]) {
      expect(chosen.look.spinner).toBe(spinner)
      // The theme holds it, so the package draws it.
      expect(chosen.distribution).toBe("package")
    }
  }
)

it("refuses a spinner it doesn't know", () => {
  expect(() => setupFromCreateFlags("matrix", { spinner: "disc" })).toThrow(
    'Unknown spinner "disc". Choose one of: orbit, ripple'
  )
})

it("takes the icon style as part of the theme", () => {
  for (const chosen of [
    setupFromCreateFlags("matrix", { iconStyle: "duotone" }),
    setupFromInitFlags({ iconStyle: "duotone" }),
  ]) {
    expect(chosen.look.iconStyle).toBe("duotone")
    expect(chosen.distribution).toBe("package")
  }
})

it("refuses an icon style it can't draw", () => {
  expect(() =>
    setupFromCreateFlags("matrix", { iconStyle: "animated" })
  ).toThrow('Unknown icon style "animated". Choose one of: outline, fill')
  expect(() =>
    setupFromCreateFlags("matrix", { iconStyle: "fill", icons: "tabler" })
  ).toThrow("--icon-style draws Fabricator's icons")
})
