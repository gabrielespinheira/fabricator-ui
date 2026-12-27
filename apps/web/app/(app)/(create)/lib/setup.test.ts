import { LOOK_KEYS } from "@fabricator-ui/setup"
import { describe, expect, it } from "vitest"

import { fabricatorBlocks } from "@/registry/fabricator/blocks"
import { ROLE_DEFAULTS } from "@/registry/fabricator/color-roles"
import { DEFAULT_LOOK, LOOK_PARAM_NAMES } from "@/registry/fabricator/look"
import { ROLE_PRESETS } from "@/registry/fabricator/look-presets"
import { DEFAULT_PLAYGROUND_OPTIONS } from "@/app/(view)/app-shell/_lib/options"

import {
  BLOCKS,
  buildSetupCommand,
  DEFAULT_SETUP,
  getCommandLines,
  getCommandParts,
  getSetupPlan,
  getShellProject,
  getSignIns,
  isPackageSetup,
  parseSetupParams,
  type Setup,
  setupToParams,
  toProjectSetup,
  withOfferedSignIn,
  withSignIn,
} from "./setup"

const setup = (changes: Partial<Setup> = {}): Setup => ({
  ...DEFAULT_SETUP,
  ...changes,
})

describe("the defaults", () => {
  it("turn the sounds and the App Shell on", () => {
    expect(DEFAULT_SETUP.sound).toBe(true)
    expect(DEFAULT_SETUP.appShell).toBe(true)
  })

  it("start a new project, with no assistants", () => {
    expect(DEFAULT_SETUP.project).toBe("monorepo")
    expect(DEFAULT_SETUP.web).toBe(true)
    expect(DEFAULT_SETUP.assistants).toEqual([])
  })
})

describe("buildSetupCommand", () => {
  it("shares package mode, keeps the App Shell and sounds, and leaves out every component", () => {
    // In an existing project `init` picks the package itself, and keeps a
    // project that already copies components in as it is.
    const selected = setup({
      distribution: "package",
      project: "existing",
      components: "all",
    })
    expect(parseSetupParams(setupToParams(selected)).distribution).toBe(
      "package"
    )
    expect(buildSetupCommand(selected, "npm")).toBe(
      "npx fabcli@latest init --shell --sounds --yes"
    )
    expect(toProjectSetup(selected)).toMatchObject({
      base: "base",
      appShell: true,
      sound: true,
      components: "starter",
    })
  })
  it("is one command for the default project", () => {
    expect(buildSetupCommand(DEFAULT_SETUP, "npm")).toBe(
      "bunx --bun fabcli@latest create fabricator-ui --yes"
    )
  })

  it("follows the package manager", () => {
    expect(buildSetupCommand(DEFAULT_SETUP, "bun")).toBe(
      "bunx --bun fabcli@latest create fabricator-ui --yes"
    )
  })

  it("gives the look one flag per value: presets by name, other colours as hex", () => {
    const look = {
      ...DEFAULT_LOOK,
      surface: { hue: 258, chroma: 0.017, light: 0.975, dark: 0.203 },
      colors: {
        ...ROLE_DEFAULTS,
        primary: ROLE_PRESETS.primary.find(({ value }) => value === "violet")!
          .color,
        warning: { hue: 45, chroma: 0.1341 },
      },
      loader: "blueprint" as const,
    }
    expect(buildSetupCommand(setup({ look }), "bun")).toBe(
      'bunx --bun fabcli@latest create fabricator-ui --surface slate --primary violet --warning "#983e06" --loader blueprint --yes'
    )
  })

  it("has a CLI flag for every look param", () => {
    expect([...LOOK_KEYS].sort()).toEqual([...LOOK_PARAM_NAMES].sort())
  })

  it("carries the whole project", () => {
    expect(
      buildSetupCommand(
        setup({
          project: "monorepo",
          name: "acme",
          framework: "vite",
          mobile: true,
          desktop: "tauri",
          assistants: ["claude", "codex"],
          look: { ...DEFAULT_LOOK, radius: "xlarge" },
          shell: { ...DEFAULT_PLAYGROUND_OPTIONS, switcher: "command" },
        }),
        "npm"
      )
    ).toBe(
      'bunx --bun fabcli@latest create acme -t vite --mobile --desktop tauri --radius xlarge --shell "switcher=command" --agents "claude,codex" --yes'
    )
  })

  it("names what an existing project should change", () => {
    expect(buildSetupCommand(setup({ project: "existing" }), "npm")).toBe(
      "npx fabcli@latest init --shell --sounds --yes"
    )
  })

  it("leaves out what only the preview uses", () => {
    expect(
      buildSetupCommand(
        setup({
          shell: {
            ...DEFAULT_PLAYGROUND_OPTIONS,
            window: "macos",
            fullscreen: true,
          },
        }),
        "npm"
      )
    ).toBe("bunx --bun fabcli@latest create fabricator-ui --yes")
  })

  it("keeps glass only with a desktop app", () => {
    const shell = { ...DEFAULT_PLAYGROUND_OPTIONS, glass: false }
    expect(buildSetupCommand(setup({ shell }), "npm")).not.toContain("glass")
    expect(
      buildSetupCommand(
        setup({ project: "monorepo", desktop: "electron", shell }),
        "npm"
      )
    ).toContain('--shell "glass=false"')
  })
})

describe("the apps in the command", () => {
  it("is a monorepo with no flags by default", () => {
    expect(buildSetupCommand(DEFAULT_SETUP, "npm")).toBe(
      "bunx --bun fabcli@latest create fabricator-ui --yes"
    )
  })

  it("names the toolchain, and drops it for an existing project", () => {
    expect(buildSetupCommand(setup({ tooling: "biome" }), "npm")).toBe(
      "bunx --bun fabcli@latest create fabricator-ui --tooling biome --yes"
    )
    // Neither Bun tool: the person's own package manager runs it.
    expect(
      buildSetupCommand(setup({ tooling: "biome", runner: "turborepo" }), "npm")
    ).toBe(
      "npx fabcli@latest create fabricator-ui --tooling biome --runner turborepo --yes"
    )
    expect(
      buildSetupCommand(setup({ project: "existing", tooling: "biome" }), "npm")
    ).not.toContain("--tooling")
  })

  it("writes a lone mobile app as a monorepo without a website", () => {
    expect(buildSetupCommand(setup({ web: false, mobile: true }), "npm")).toBe(
      "bunx --bun fabcli@latest create fabricator-ui --no-web --mobile --yes"
    )
  })

  it("round-trips a standalone Tauri host without an Expo flag or website", () => {
    const mobile = setup({
      framework: "vite",
      web: false,
      mobile: true,
      mobileRuntime: "tauri",
    })
    expect(parseSetupParams(setupToParams(mobile))).toMatchObject({
      framework: "vite",
      web: false,
      mobile: true,
      mobileRuntime: "tauri",
    })
    expect(buildSetupCommand(mobile, "npm")).toBe(
      "bunx --bun fabcli@latest create fabricator-ui -t vite --no-web --mobile-runtime tauri --yes"
    )
    expect(
      parseSetupParams(new URLSearchParams("mobile=true")).mobileRuntime
    ).toBe("expo")
  })

  it("writes a lone desktop app without a website", () => {
    expect(
      buildSetupCommand(setup({ web: false, desktop: "tauri" }), "npm")
    ).toBe(
      "bunx --bun fabcli@latest create fabricator-ui --no-web --desktop tauri --yes"
    )
  })
})

describe("getCommandParts", () => {
  const command =
    'bunx --bun fabcli@latest create fabricator-ui -t vite --mobile --desktop tauri --look "surface=260_0.02,primary=260_0.2" --yes'

  it("keeps the command whole, and each flag with its value", () => {
    expect(getCommandParts(command)).toEqual([
      "bunx --bun fabcli@latest create fabricator-ui",
      "-t vite",
      "--mobile",
      "--desktop tauri",
      '--look "surface=260_0.02,primary=260_0.2"',
      "--yes",
    ])
  })

  it("adds up to the command people copy", () => {
    expect(getCommandParts(command).join(" ")).toBe(command)
  })

  it("has no flags to split when there are none", () => {
    expect(getCommandParts("npx fabcli@latest init")).toEqual([
      "npx fabcli@latest init",
    ])
  })
})

describe("getCommandLines", () => {
  it("carries every line but the last on to the next", () => {
    expect(
      getCommandLines('npx fabcli@latest create my-app --info "#16648f" --yes')
    ).toEqual([
      "npx fabcli@latest create my-app \\",
      '  --info "#16648f" \\',
      "  --yes",
    ])
  })

  it("leaves a command without flags alone", () => {
    expect(getCommandLines("npx fabcli@latest init")).toEqual([
      "npx fabcli@latest init",
    ])
  })
})

describe("getSetupPlan", () => {
  it("says what the command does", () => {
    expect(getSetupPlan(DEFAULT_SETUP).map((step) => step.id)).toEqual([
      "scaffold-package-web",
      "configure-workspace",
      "configure-tooling",
      "install",
      "write-project-docs",
      "format-code",
      "first-commit",
    ])
  })

  it("says what copying components in does", () => {
    expect(
      getSetupPlan(setup({ distribution: "source" })).map((step) => step.id)
    ).toEqual([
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
})

describe("toProjectSetup", () => {
  it("installs the package by default, and copies in where it can't go", () => {
    expect(toProjectSetup(DEFAULT_SETUP).distribution).toBe("package")
    expect(toProjectSetup(setup({ framework: "astro" })).distribution).toBe(
      "source"
    )
    expect(isPackageSetup(setup({ framework: "astro" }))).toBe(false)
  })

  it("copies components in for icons the package doesn't have", () => {
    const selected = setup({ distribution: "package", iconLibrary: "tabler" })
    expect(isPackageSetup(selected)).toBe(false)
    expect(toProjectSetup(selected)).toMatchObject({
      distribution: "source",
      iconLibrary: "tabler",
    })
    expect(buildSetupCommand(selected, "npm")).toContain(
      "--distribution source --icons tabler"
    )
  })

  it("keeps the package for any spinner, which the theme holds", () => {
    const selected = setup({
      distribution: "package",
      look: { ...DEFAULT_LOOK, spinner: "quad-fold" },
    })
    expect(isPackageSetup(selected)).toBe(true)
    expect(toProjectSetup(selected).look).toEqual({ spinner: "quad-fold" })
    const command = buildSetupCommand(selected, "npm")
    expect(command).toContain("--spinner quad-fold")
    expect(command).not.toContain("--distribution")
  })

  it("writes the icon style, which only Fabricator's icons have", () => {
    const look = { ...DEFAULT_LOOK, iconStyle: "duotone" as const }
    const selected = setup({ distribution: "package", look })
    expect(isPackageSetup(selected)).toBe(true)
    expect(buildSetupCommand(selected, "npm")).toContain("--icon-style duotone")
    expect(parseSetupParams(setupToParams(selected)).look.iconStyle).toBe(
      "duotone"
    )
    expect(
      buildSetupCommand(setup({ iconLibrary: "tabler", look }), "npm")
    ).not.toContain("--icon-style")
  })

  it("writes only what differs from the defaults", () => {
    expect(toProjectSetup(DEFAULT_SETUP)).toMatchObject({
      look: {},
      shell: {},
    })
  })
})

describe("getShellProject", () => {
  it("is web by default", () => {
    expect(getShellProject(DEFAULT_SETUP)).toEqual({
      hasWeb: true,
      hasDesktop: false,
      hasMobile: false,
    })
  })

  it("is mobile only for a lone mobile app", () => {
    expect(getShellProject(setup({ web: false, mobile: true }))).toEqual({
      hasWeb: false,
      hasDesktop: false,
      hasMobile: true,
    })
  })

  it("has no website for a lone desktop app", () => {
    expect(getShellProject(setup({ web: false, desktop: "tauri" }))).toEqual({
      hasWeb: false,
      hasDesktop: true,
      hasMobile: false,
    })
  })

  it("is mobile only for Expo", () => {
    expect(getShellProject(setup({ framework: "expo" }))).toEqual({
      hasWeb: false,
      hasDesktop: false,
      hasMobile: true,
    })
  })

  it("follows a monorepo's apps", () => {
    expect(
      getShellProject(
        setup({ project: "monorepo", mobile: true, desktop: "tauri" })
      )
    ).toEqual({ hasWeb: true, hasDesktop: true, hasMobile: true })
  })

  it("treats an existing project as web, since the page can't see it", () => {
    expect(
      getShellProject(setup({ project: "existing", framework: "expo" }))
    ).toEqual({ hasWeb: true, hasDesktop: false, hasMobile: false })
  })
})

describe("the backend", () => {
  it("goes into the command of a new monorepo", () => {
    expect(buildSetupCommand(setup({ backend: "convex" }), "bun")).toContain(
      "--backend convex"
    )
  })

  it("is dropped for an existing project, which keeps its own", () => {
    expect(
      buildSetupCommand(
        setup({ project: "existing", backend: "convex" }),
        "bun"
      )
    ).not.toContain("--backend")
  })

  it("adds its steps to the plan", () => {
    expect(
      getSetupPlan(setup({ backend: "hono" })).map(({ id }) => id)
    ).toEqual(expect.arrayContaining(["scaffold-backend", "wire-backend"]))
  })
})

describe("sign-in and pages", () => {
  const choose = (choices: Partial<Setup>, patch: Partial<Setup>) =>
    withSignIn({ ...DEFAULT_SETUP, ...choices }, patch)

  const offered = (choices: Partial<Setup>) =>
    getSignIns({ ...DEFAULT_SETUP, ...choices }).map(({ value }) => value)

  it("offers the chosen backend's sign-in, and none without one", () => {
    expect(offered({ backend: "convex" })).toEqual(["convex"])
    expect(offered({ backend: "supabase" })).toEqual(["supabase"])
    expect(offered({ backend: "hono" })).toEqual([])
    expect(offered({ backend: "none" })).toEqual([])
    expect(offered({ project: "existing" })).toEqual(["convex", "supabase"])
  })

  it("drops a sign-in from a link whose backend has none", () => {
    const read = (choices: Partial<Setup>) =>
      withOfferedSignIn({ ...DEFAULT_SETUP, ...choices }).auth
    expect(read({ auth: "convex" })).toBe("none")
    expect(read({ auth: "convex", backend: "supabase" })).toBe("none")
    expect(read({ auth: "convex", backend: "convex" })).toBe("convex")
    expect(read({ auth: "convex", project: "existing" })).toBe("convex")
  })

  it("follows the backend, and goes with it", () => {
    const signedIn = { auth: "convex", backend: "convex" } as const
    expect(choose(signedIn, { backend: "supabase" }).auth).toBe("supabase")
    expect(choose(signedIn, { backend: "none" }).auth).toBe("none")
    expect(choose(signedIn, { name: "acme" })).toEqual({ name: "acme" })
    expect(choose({}, { backend: "convex" }).auth).toBeUndefined()
  })

  it("leaves an existing project's behind when it has no backend here", () => {
    const existing = { project: "existing", auth: "convex" } as const
    expect(choose(existing, { name: "acme" })).toEqual({ name: "acme" })
    expect(choose(existing, { project: "monorepo" }).auth).toBe("none")
  })

  it("goes into the command", () => {
    const command = buildSetupCommand(
      {
        ...DEFAULT_SETUP,
        auth: "convex",
        backend: "convex",
        blocks: ["finance-01", "mail-01"],
      },
      "npm"
    )
    expect(command).toContain("--backend convex")
    expect(command).toContain('--auth --blocks "finance-01,mail-01"')
  })

  it("offers pages that exist, at the routes they install to", () => {
    for (const { value, route } of BLOCKS) {
      const block = fabricatorBlocks.find(({ name }) => name === value)
      expect(
        block?.files.flatMap((file) => ("target" in file ? file.target : []))
      ).toContain(`app${route}/page.tsx`)
    }
  })
})

describe("setup params", () => {
  it("writes nothing for the default setup", () => {
    expect(setupToParams(DEFAULT_SETUP).toString()).toBe("")
  })

  it("reads back what it writes", () => {
    const written: Setup = {
      project: "monorepo",
      distribution: "source",
      framework: "astro",
      name: "studio-site",
      web: false,
      mobile: true,
      mobileRuntime: "expo",
      desktop: "tauri",
      backend: "supabase",
      auth: "supabase",
      blocks: ["finance-01", "mail-01"],
      tooling: "biome",
      runner: "vite-plus",
      base: "base",
      iconLibrary: "phosphor",
      look: {
        ...DEFAULT_LOOK,
        surface: { hue: 145, chroma: 0.022 },
        spinner: "ripple",
      },
      sound: false,
      components: "all",
      assistants: ["claude", "codex"],
      skill: false,
      stackSkills: false,
      designMd: false,
      agentsMd: true,
      appShell: false,
      shell: {
        ...DEFAULT_PLAYGROUND_OPTIONS,
        switcher: "command",
        tabs: "main",
      },
    }
    expect(parseSetupParams(setupToParams(written))).toEqual(written)
  })

  it("writes sounds off as the sound param links have always used", () => {
    expect(setupToParams(setup({ sound: false })).toString()).toBe(
      "sound=false"
    )
    expect(parseSetupParams(new URLSearchParams("sound=false")).sound).toBe(
      false
    )
  })

  it("ignores values it doesn't know", () => {
    expect(
      parseSetupParams(new URLSearchParams("framework=rails&radius=square"))
    ).toEqual(DEFAULT_SETUP)
  })
})

describe("old share links", () => {
  const read = (query: string) => parseSetupParams(new URLSearchParams(query))

  it("read a monorepo switch as the starting point", () => {
    expect(read("monorepo=true").project).toBe("monorepo")
    expect(read("project=existing&monorepo=true").project).toBe("existing")
  })

  it("read a single project as a new monorepo with the same apps", () => {
    expect(read("project=new").project).toBe("monorepo")
    expect(getShellProject(read("project=new&web=false&mobile=true"))).toEqual({
      hasWeb: false,
      hasMobile: true,
      hasDesktop: false,
    })
  })

  it("read one assistant into the list", () => {
    expect(read("assistant=claude").assistants).toEqual(["claude"])
    expect(read("assistant=none").assistants).toEqual([])
    expect(read("assistant=claude&assistants=codex").assistants).toEqual([
      "codex",
    ])
  })
})

describe("the default icon pack", () => {
  it("is Fabricator, which needs no flag", () => {
    expect(DEFAULT_SETUP.iconLibrary).toBe("fabricator")
    expect(setupToParams(DEFAULT_SETUP).has("iconLibrary")).toBe(false)
  })

  it("reads Fabricator and Lucide from a share link", () => {
    expect(
      parseSetupParams(new URLSearchParams("iconLibrary=lucide")).iconLibrary
    ).toBe("lucide")
    expect(parseSetupParams(new URLSearchParams()).iconLibrary).toBe(
      "fabricator"
    )
  })

  it("asks for another library by name", () => {
    expect(
      buildSetupCommand(
        setup({ distribution: "source", iconLibrary: "lucide" }),
        "npm"
      )
    ).toContain("--icons lucide")
  })
})

it("shares a spinner and installs the same selection", () => {
  const selected = setup({
    distribution: "source",
    look: { ...DEFAULT_LOOK, spinner: "braid" },
  })
  expect(parseSetupParams(setupToParams(selected)).look.spinner).toBe("braid")
  expect(buildSetupCommand(selected, "bun")).toContain("--spinner braid")
})
