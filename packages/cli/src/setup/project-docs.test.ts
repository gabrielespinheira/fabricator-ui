import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  DEFAULT_PROJECT_SETUP as PACKAGE_DEFAULT,
  FRAMEWORK_VALUES,
} from "@fabricator-ui/setup"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { writeProjectDocs } from "./project-docs"

// These describe copy-in projects' docs.
const DEFAULT_PROJECT_SETUP = {
  ...PACKAGE_DEFAULT,
  distribution: "source" as const,
}

describe("scaffold documentation", () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "fabricator-project-docs-"))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  const read = (file: string) => readFileSync(path.join(root, file), "utf8")

  it.each(FRAMEWORK_VALUES)(
    "documents a standalone %s project",
    (framework) => {
      writeFileSync(path.join(root, "README.md"), "# Upstream template\n")
      writeFileSync(
        path.join(root, "components.json"),
        JSON.stringify({ aliases: { ui: "@/components/ui" } })
      )
      writeProjectDocs(
        root,
        {
          ...DEFAULT_PROJECT_SETUP,
          name: "atlas-app",
          project: "new",
          framework,
        },
        "npm"
      )

      const readme = read("README.md")
      expect(readme).toMatch(/^# atlas-app\n/)
      expect(readme).toContain("[DESIGN.md](DESIGN.md)")
      expect(readme).toContain("npx fabcli@latest docs button")
      expect(readme).toContain(
        'import { Button } from "@/components/ui/button"'
      )
      expect(readme).toContain(
        framework === "laravel"
          ? "composer run dev"
          : framework === "expo"
            ? "npx expo run:android"
            : "npm run dev"
      )
      expect(readme).not.toContain("apps/web")
      expect(read("DESIGN.md")).toContain("name: Fabricator UI")
      expect(read("AGENTS.md")).toContain("[DESIGN.md](DESIGN.md)")
      expect(read("AGENTS.md")).not.toContain("`fabricator` skill")
      expect(existsSync(path.join(root, "CLAUDE.md"))).toBe(false)
    }
  )

  it("documents each app in a mixed workspace and keeps template instructions", () => {
    const setup = {
      ...DEFAULT_PROJECT_SETUP,
      name: "atlas-app",
      framework: "vite" as const,
      base: "base" as const,
      assistants: ["claude" as const],
      mobile: true,
      desktop: "tauri" as const,
      runner: "vite-plus" as const,
    }
    for (const [directory, ui] of [
      ["apps/web", "@workspace/ui/components"],
      ["apps/mobile", "@/components/ui"],
    ] as const) {
      mkdirSync(path.join(root, directory), { recursive: true })
      writeFileSync(
        path.join(root, directory, "components.json"),
        JSON.stringify({ aliases: { ui } })
      )
    }
    const frameworkInstructions = "# Framework rules\n\nRead the local docs.\n"
    writeFileSync(path.join(root, "AGENTS.md"), frameworkInstructions)
    writeProjectDocs(root, setup, "pnpm")
    writeProjectDocs(root, setup, "pnpm")

    const readme = read("README.md")
    expect(readme).toContain("pnpm dev:mobile")
    expect(readme).toContain("pnpm dev:desktop")
    expect(readme).toContain("pnpm exec expo run:ios")
    expect(readme).toContain("pnpm dlx fabcli@latest add card --cwd apps/web")
    expect(readme).toContain(
      "pnpm dlx fabcli@latest docs button --cwd apps/mobile"
    )
    expect(readme).toContain(
      'import { Button } from "@workspace/ui/components/button"'
    )
    const agents = read("AGENTS.md")
    expect(agents.startsWith(frameworkInstructions)).toBe(true)
    expect(agents.match(/BEGIN:fabricator-ui/g)).toHaveLength(1)
    for (const label of [
      "atlas-app",
      "Expo",
      "Vite",
      "Base UI",
      "Tauri",
      "pnpm",
      "Vite+",
    ]) {
      expect(agents).toContain(label)
    }
    expect(agents).toContain("`fabricator` skill")
    expect(agents).toContain("[README.md](README.md#fabricator-ui)")
    // Claude Code reads AGENTS.md itself when there's no CLAUDE.md.
    expect(existsSync(path.join(root, "CLAUDE.md"))).toBe(false)
  })

  it("drops the template's bare CLAUDE.md import, and keeps a real one importing AGENTS.md", () => {
    writeFileSync(path.join(root, "CLAUDE.md"), "@AGENTS.md\n")
    writeProjectDocs(root, DEFAULT_PROJECT_SETUP, "bun")
    expect(existsSync(path.join(root, "CLAUDE.md"))).toBe(false)

    writeFileSync(path.join(root, "CLAUDE.md"), "# House rules\n")
    writeProjectDocs(root, DEFAULT_PROJECT_SETUP, "bun")
    expect(read("CLAUDE.md")).toBe("# House rules\n\n@AGENTS.md\n")
  })

  it("explains how to configure Fabricator UI on Laravel's stock React starter", () => {
    writeFileSync(
      path.join(root, "components.json"),
      JSON.stringify({ style: "new-york", aliases: { ui: "@/components/ui" } })
    )
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, project: "new", framework: "laravel" },
      "npm"
    )
    expect(read("README.md")).toContain("/docs/installation/laravel")
    expect(read("README.md")).toContain(
      "init --force --base base --no-reinstall --yes"
    )
    expect(read("README.md")).not.toContain("Built with Fabricator UI.")
    expect(read("AGENTS.md")).toContain("Base UI")
    expect(read("AGENTS.md")).toContain("Fabricator UI setup")
  })

  it("keeps web commands out of a mobile-only workspace", () => {
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, web: false, mobile: true },
      "bun"
    )
    const readme = read("README.md")
    expect(readme).toContain("bun dev:mobile")
    expect(readme).toContain(
      "bunx --bun fabcli@latest docs button --cwd apps/mobile"
    )
    expect(readme).not.toContain("apps/web")
    expect(readme).not.toContain("packages/ui")
  })

  it("names the backend in the stack, the layout and the agents' notes", () => {
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, backend: "convex" },
      "pnpm"
    )
    const readme = read("README.md")
    expect(readme).toContain("· Convex ·")
    expect(readme).toContain(
      "[`packages/backend`](packages/backend) contains the Convex backend"
    )
    expect(readme).toContain("pnpm dev")
    const agents = read("AGENTS.md")
    expect(agents).toContain("read [its README](packages/backend/README.md)")
    expect(agents).toContain(
      "packages/backend/node_modules/convex/docs/what-to-use-when.md"
    )
  })

  it("keeps Convex's docs note to Convex", () => {
    writeProjectDocs(root, { ...DEFAULT_PROJECT_SETUP, backend: "hono" }, "bun")
    const agents = read("AGENTS.md")
    expect(agents).toContain("The Hono backend lives in `packages/backend`")
    expect(agents).not.toContain("convex")
  })

  it("shows the desktop command for a workspace without a website", () => {
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, web: false, desktop: "electron" },
      "yarn"
    )
    const readme = read("README.md")
    expect(readme).toContain("yarn dev:desktop")
    expect(readme).toContain(
      "yarn dlx fabcli@latest docs button --cwd apps/web"
    )
    expect(readme).toContain("Electron window")
    expect(readme).not.toMatch(/^yarn dev$/m)
  })

  it("points package agents at the package each app installs", () => {
    writeProjectDocs(
      root,
      {
        ...DEFAULT_PROJECT_SETUP,
        distribution: "package",
        web: false,
        mobile: true,
      },
      "bun"
    )
    const agents = read("AGENTS.md")
    expect(agents).toContain("`@fab-js/react-native/<component>`")
    expect(agents).not.toContain("`@fab-js/react/<component>`")
  })

  it("points a web and Expo package project at both packages", () => {
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, distribution: "package", mobile: true },
      "bun"
    )
    const agents = read("AGENTS.md")
    expect(agents).toContain("`@fab-js/react/<component>` in `apps/web`")
    expect(agents).toContain(
      "`@fab-js/react-native/<component>` in `apps/mobile`"
    )
  })

  it("keeps an existing project's root docs", () => {
    for (const file of ["README.md", "AGENTS.md", "DESIGN.md"]) {
      writeFileSync(path.join(root, file), `# Existing ${file}\n`)
    }
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, project: "existing" },
      "npm"
    )
    for (const file of ["README.md", "AGENTS.md", "DESIGN.md"]) {
      expect(read(file)).toBe(`# Existing ${file}\n`)
    }
  })

  it("skips DESIGN.md and its links when it's off", () => {
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, project: "monorepo", designMd: false },
      "npm"
    )
    expect(existsSync(path.join(root, "DESIGN.md"))).toBe(false)
    expect(read("README.md")).not.toContain("DESIGN.md")
    expect(read("AGENTS.md")).not.toContain("DESIGN.md")
  })

  it("leaves AGENTS.md and CLAUDE.md alone when it's off", () => {
    writeFileSync(path.join(root, "AGENTS.md"), "# Template's own\n")
    writeFileSync(path.join(root, "CLAUDE.md"), "@AGENTS.md\n")
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, project: "monorepo", agentsMd: false },
      "npm"
    )
    expect(read("AGENTS.md")).toBe("# Template's own\n")
    expect(read("CLAUDE.md")).toBe("@AGENTS.md\n")
    expect(read("README.md")).toContain("[DESIGN.md](DESIGN.md)")
  })

  it("points a Vite+ workspace's agents at its own guide", () => {
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, project: "monorepo", tooling: "vite-plus" },
      "npm"
    )
    expect(read("AGENTS.md")).toContain("node_modules/vite-plus/AGENTS.md")
  })

  it("tells a Bun workspace's agents where its tools are, and names Bun once", () => {
    writeProjectDocs(
      root,
      { ...DEFAULT_PROJECT_SETUP, project: "monorepo", name: "acme" },
      "bun"
    )
    const agents = read("AGENTS.md")
    expect(agents).toContain("configured in `bunfig.toml`")
    expect(agents).toContain("`bun run --filter '*' <task>`")
    expect(agents).not.toContain("vite-plus")
    const stack = agents.split("\n").find((line) => line.includes("TypeScript"))
    expect(stack?.match(/\bbun\b/gi)).toHaveLength(1)
  })
})
