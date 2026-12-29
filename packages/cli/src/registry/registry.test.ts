import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { planNativeSetup } from "../utils/native"
import { callTool } from "./mcp"
import { project } from "./project"
import { executeRegistry } from "./run"

const files = [
  {
    type: "registry:ui",
    path: "registry/base/ui/card.tsx",
    content: 'import { model } from "@/registry/base/lib/fabricator/model"\n',
  },
  {
    type: "registry:lib",
    path: "registry/base/lib/fabricator/model.ts",
    content: "export const model = 1\n",
  },
  {
    type: "registry:lib",
    path: "registry/base/lib/model.ts",
    content: "export const model = 2\n",
  },
]
const catalog = {
  name: "fabricator",
  homepage: "https://example.com",
  items: [{ name: "card", type: "registry:ui" }],
}
const responses: Record<string, unknown> = {
  registry: catalog,
  init: {
    name: "index",
    type: "registry:base",
    config: { style: "base-nova" },
    cssVars: { light: { primary: "blue" } },
  },
  card: {
    ...catalog.items[0],
    files,
    registryDependencies: ["@fabricator/theme"],
  },
  theme: {
    name: "theme",
    type: "registry:style",
    cssVars: { light: { primary: "red" } },
  },
  cycle: {
    name: "cycle",
    type: "registry:ui",
    registryDependencies: ["@fabricator/cycle"],
  },
  invalid: {
    name: "invalid",
    type: "registry:ui",
    files: [{ ...files[0], target: "../escape.tsx" }],
  },
  collision: {
    name: "collision",
    type: "registry:ui",
    files: [{ ...files[0], content: "other" }],
  },
  legacy: {
    name: "legacy",
    type: "registry:ui",
    dependencies: ["@shadcn/react"],
  },
  native: {
    name: "native",
    type: "registry:item",
    files: [
      {
        type: "registry:file",
        path: "registry/native/fabricator.css",
        target: "fabricator.css",
        content: "/* tokens */",
      },
    ],
    css: { '@import "./fabricator.css"': {} },
  },
}
const server = createServer((req, res) => {
  const name = path.parse(new URL(req.url!, "http://localhost").pathname).name
  res.setHeader("Content-Type", "application/json")
  if (name === "malformed") return res.end("{")
  if (!Object.hasOwn(responses, name)) res.statusCode = 404
  res.end(JSON.stringify(responses[name]))
})
const old = process.env.FABRICATOR_REGISTRY_URL
const root = mkdtempSync(path.join(tmpdir(), "fabricator-source-test-"))
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const address = server.address()
  if (!address || typeof address === "string")
    throw new Error("Missing HTTP address")
  process.env.FABRICATOR_REGISTRY_URL = "http://127.0.0.1:" + address.port
})
afterAll(() => {
  server.close()
  if (old === undefined) delete process.env.FABRICATOR_REGISTRY_URL
  else process.env.FABRICATOR_REGISTRY_URL = old
  rmSync(root, { recursive: true, force: true })
})
function fixture() {
  const cwd = mkdtempSync(path.join(root, "app-"))
  const write = (file: string, content: string) =>
    writeFileSync(path.join(cwd, file), content)
  const read = (file: string) => readFileSync(path.join(cwd, file), "utf8")
  mkdirSync(path.join(cwd, "node_modules"))
  write("package.json", "{}")
  write("tsconfig.json", '{compilerOptions:{paths:{"~/*":["./client/*"],},},}')
  write(
    "components.json",
    JSON.stringify({
      style: "base-nova",
      aliases: { ui: "~/kit", lib: "~/model", utils: "~/model/utils" },
      tailwind: { css: "client/global.css" },
      registries: {
        "@other": {
          url: "https://example.org/{name}.json?token=private",
          headers: { authorization: "private" },
        },
      },
    })
  )
  const run = (...args: string[]) => executeRegistry([...args, "--cwd", cwd])
  return { run, cwd, read, write }
}
describe("source installation", () => {
  it("declines the optional esbuild script only in a new pnpm workspace", () => {
    const pnpm = project(root, "next", "new-app", true, "pnpm")
    const config = path.join(pnpm.root, "pnpm-workspace.yaml")
    expect(pnpm.files.get(config)).toContain("allowBuilds:\n  esbuild: false")
    expect(
      project(root, "next", "new-app", true, "npm").files.has(config)
    ).toBe(false)
    expect(
      project(fixture().cwd, undefined, undefined, true, "pnpm").files.size
    ).toBe(0)
  })

  it("previews the complete graph, respects aliases and keeps local edits on retry", async () => {
    const { run, read, write, cwd } = fixture()
    const before = readdirSync(cwd)
    for (const flag of ["--dry-run", "--view", "--diff"])
      expect(await run("add", "@fabricator/card", flag)).toContain(
        "client/kit/card.tsx"
      )
    expect(readdirSync(cwd)).toEqual(before)
    const config = JSON.parse(read("components.json"))
    await run("add", "card", "@fabricator/card")
    expect(JSON.parse(read("components.json"))).toMatchObject(config)
    expect(read("client/kit/card.tsx")).toContain('"~/model/fabricator/model"')
    expect(read("client/model/fabricator/model.ts")).toContain("= 1")
    expect(read("client/model/model.ts")).toContain("= 2")
    expect(await run("add", "card")).toBe("No changes.")
    write("client/kit/card.tsx", "edited")
    expect(await run("add", "card", "--yes")).toContain("Kept")
    expect(read("client/kit/card.tsx")).toBe("edited")
    await run("add", "card", "--overwrite")
    expect(read("client/kit/card.tsx")).toContain("model")
    expect(read("client/global.css").match(/--primary:/g)).toHaveLength(1)
    expect(await run("info", "--json")).not.toContain("private")
  })
  it("applies a preset to known components only and respects the selected scope", async () => {
    const { run, read, write } = fixture()
    await run("add", "card")
    write("client/kit/custom.tsx", "app-owned")
    write("client/kit/card.tsx", "edited")
    const url = process.env.FABRICATOR_REGISTRY_URL + "/init"
    await run("apply", "--preset", url, "--only", "theme", "--yes")
    expect(read("client/kit/card.tsx")).toBe("edited")
    expect(read("client/global.css")).toContain("--primary: blue")
    await run("apply", "--preset", url, "--yes")
    expect(read("client/kit/card.tsx")).toContain("model")
    expect(read("client/kit/custom.tsx")).toBe("app-owned")
  })
  it("loads the code font on the first init, unless the project has its own mono", async () => {
    const { cwd, run, write } = fixture()
    rmSync(path.join(cwd, "components.json"))
    mkdirSync(path.join(cwd, "src"))
    write("src/index.css", '@import "tailwindcss";\n')
    const url = process.env.FABRICATOR_REGISTRY_URL + "/init"
    const plan = () => run("init", url, "--template", "vite", "--view")
    const first = await plan()
    expect(first).toContain('@import "@fabricator-ui/theme/code-font.css";')
    expect(first).toContain('"@fabricator-ui/theme": "latest"')
    write(
      "src/index.css",
      '@import "tailwindcss";\n@theme {\n  --font-mono: Fira Code;\n}\n'
    )
    expect(await plan()).not.toContain("code-font.css")
  })
  it("stages Expo setup until every requested item is valid", async () => {
    const cwd = mkdtempSync(path.join(root, "native-"))
    mkdirSync(path.join(cwd, "node_modules"))
    mkdirSync(path.join(cwd, "src"))
    writeFileSync(path.join(cwd, "package.json"), "{}")
    const { files: nativeFiles } = planNativeSetup(
      cwd,
      process.env.FABRICATOR_REGISTRY_URL!,
      { themedIcons: false }
    )
    await expect(
      executeRegistry(["add", "native", "absent"], { cwd, nativeFiles })
    ).rejects.toThrow("HTTP 404")
    expect(readdirSync(cwd).sort()).toEqual([
      "node_modules",
      "package.json",
      "src",
    ])
    expect(readdirSync(path.join(cwd, "src"))).toEqual([])
    await executeRegistry(["add", "native"], { cwd, nativeFiles })
    const css = readFileSync(path.join(cwd, "src/global.css"), "utf8")
    expect(css).toContain('@import "uniwind";')
    expect(css).toContain('@import "./fabricator.css";')
    expect(
      readFileSync(path.join(cwd, "src/fabricator.css"), "utf8")
    ).toContain("tokens")
  })
  it("puts the native token sheet beside the configured CSS entry", async () => {
    const { run, read } = fixture()
    await run("add", "native")
    expect(read("client/global.css")).toContain('@import "./fabricator.css"')
    expect(read("client/fabricator.css")).toBe("/* tokens */")
  })
  it("rejects a bad batch before modifying config, CSS or source", async () => {
    for (const [name, reason] of [
      ["absent", "HTTP 404"],
      ["malformed", "Invalid registry JSON"],
      ["cycle", "Cycle"],
      ["invalid", "Invalid registry target"],
      ["legacy", "older version"],
      ["collision", "conflicting target"],
      ["@external/button", "npx shadcn@latest"],
    ] as const) {
      const { cwd, run, read } = fixture()
      const before = readdirSync(cwd)
      const raw = read("components.json")
      await expect(run("add", "card", name)).rejects.toThrow(reason)
      expect(readdirSync(cwd)).toEqual(before)
      expect(read("components.json")).toBe(raw)
    }
  })
  it("distinguishes no matches from errors for CLI and MCP", async () => {
    const { run } = fixture()
    expect(
      JSON.parse(await run("search", "--query", "missing", "--json")).items
    ).toEqual([])
    expect(
      await callTool("search_items_in_registries", { query: "card" }, {})
    ).toMatchObject({ items: [{ name: "card" }] })
    expect(
      await callTool("get_add_command_for_items", { items: ["card"] }, {})
    ).toBe("npx fabcli@latest add card")
    await expect(
      callTool("view_items_in_registries", { items: ["absent"] }, {})
    ).rejects.toThrow("HTTP 404")
    await expect(run("add", "card", "@other/theme")).rejects.toThrow(
      "npx fabcli@latest add card\n  npx shadcn@latest add @other/theme"
    )
    await expect(
      run("add", "https://example.com/button.json?token=private")
    ).rejects.not.toThrow("token=private")
  })
})
