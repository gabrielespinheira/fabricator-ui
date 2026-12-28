import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import type { PackageManager } from "@fabricator-ui/setup"
import type * as JsonParser from "json5"
import { z } from "zod"

import { getSourceRoot } from "../blocks/install-blocks"
import { getTemplatesRoot } from "../setup/templates"
import { type ComponentsJson, readComponentsJson } from "../utils/config"
import { detectFramework } from "../utils/frameworks"
import { readPackageJson } from "../utils/native"
import { DEFAULT_STYLE } from "../utils/urls"
import { getUiPackageDir } from "../utils/workspace"

const JSON5 = createRequire(import.meta.url)("json5") as typeof JsonParser

export function inside(root: string, ...parts: string[]) {
  const file = path.resolve(root, ...parts)
  const relative = path.relative(root, file)
  if (
    relative === ".." ||
    relative.startsWith(".." + path.sep) ||
    path.isAbsolute(relative)
  )
    throw new Error("Target leaves the project directory.")
  let current = root
  for (const part of relative.split(path.sep)) {
    if ([".git", "node_modules"].includes(part))
      throw new Error("Invalid registry target.")
    current = path.join(current, part)
    const stat = lstatSync(current, { throwIfNoEntry: false })
    if (stat?.isSymbolicLink())
      throw new Error("Refusing to write through a symbolic link.")
  }
  return file
}

const cssPaths: Record<string, string> = {
  next: "app/globals.css",
  vite: "src/index.css",
  start: "src/styles.css",
  astro: "src/styles/global.css",
  "react-router": "app/app.css",
  laravel: "resources/css/app.css",
}
export function project(
  cwd: string,
  template?: string,
  name?: string,
  mono = false,
  manager?: PackageManager
) {
  const fresh =
    !!template && (!existsSync(path.join(cwd, "package.json")) || !!name)
  if (template && !Object.hasOwn(cssPaths, template))
    throw new Error("Unknown framework template.")
  const framework = template ?? detectFramework(cwd) ?? "vite"
  const files = new Map<string, string>()
  const root = fresh ? inside(cwd, name ?? `${framework}-app`) : cwd
  const app = fresh && mono ? path.join(root, "apps/web") : root
  const ui =
    fresh && mono ? path.join(root, "packages/ui") : getUiPackageDir(app)
  if (fresh) {
    if (framework === "laravel")
      throw new Error(
        "Create the Laravel app first, then run fabcli init inside it."
      )
    if (existsSync(root) && readdirSync(root).length)
      throw new Error("Choose an empty project directory.")
    const folders = [
      ...(mono && framework !== "next" ? ["workspace"] : []),
      framework + (mono ? "-monorepo" : "-app"),
    ]
    for (const folder of folders) {
      const dir = path.join(getTemplatesRoot(), "source", folder)
      for (const entry of readdirSync(dir, {
        recursive: true,
        encoding: "utf8",
      })) {
        if (!entry.endsWith(".template")) continue
        const target = inside(root, entry.slice(0, -9))
        let data = readFileSync(path.join(dir, entry), "utf8")
        if (target.endsWith("package.json")) {
          const pkg = JSON.parse(data)
          if (target === path.join(root, "package.json"))
            pkg.name = path.basename(root)
          data = JSON.stringify(pkg, null, 2) + "\n"
          if (manager === "npm") data = data.replace(/"workspace:[*^]"/g, '"*"')
        }
        files.set(target, data)
      }
    }
    // esbuild ships its binary as a platform package. Decline its fallback
    // installer so pnpm can finish without an interactive build approval.
    if (mono && manager === "pnpm")
      files.set(
        path.join(root, "pnpm-workspace.yaml"),
        "packages:\n  - apps/*\n  - packages/*\nallowBuilds:\n  esbuild: false\n"
      )
  }
  const read = readComponentsJson(app)
  if ("error" in read) throw new Error(read.error)
  const prefix = framework === "react-router" && !ui ? "~" : "@"
  const shared = ui ? "@workspace/ui" : prefix
  const css = ui
    ? path
        .relative(app, path.join(ui, "src/styles/globals.css"))
        .split(path.sep)
        .join("/")
    : ([
        cssPaths[framework] ?? "",
        "src/app/globals.css",
        "src/index.css",
        "app/globals.css",
        "src/globals.css",
        "globals.css",
        "global.css",
        "src/global.css",
      ].find(
        (s) =>
          s && (files.has(path.join(app, s)) || existsSync(path.join(app, s)))
      ) ??
      cssPaths[framework] ??
      "global.css")
  const config: ComponentsJson = read.exists
    ? read.config
    : {
        $schema: "https://fabricator.sharphaw.com/schema.json",
        style: DEFAULT_STYLE,
        tsx: true,
        rsc: framework === "next",
        tailwind: { config: "", css, baseColor: "neutral", cssVariables: true },
        aliases: {
          components: prefix + "/components",
          ui: shared + (ui ? "/components" : "/components/ui"),
          lib: shared + "/lib",
          hooks: shared + "/hooks",
          utils: shared + "/lib/utils",
        },
      }
  const tsconfig = z.object({
    compilerOptions: z
      .object({
        baseUrl: z.string().optional(),
        paths: z.record(z.string(), z.array(z.string())).optional(),
      })
      .optional(),
  })
  const paths: Record<string, string> = {}
  for (const file of ["jsconfig.json", "tsconfig.json", "tsconfig.app.json"]) {
    const target = path.join(app, file)
    const content =
      files.get(target) ??
      (existsSync(target) ? readFileSync(target, "utf8") : null)
    if (!content) continue
    const options = tsconfig.parse(JSON5.parse(content)).compilerOptions
    for (const [key, values] of Object.entries(options?.paths ?? {}))
      if (values[0])
        paths[key.replace(/\/\*$/, "")] = path.resolve(
          app,
          options?.baseUrl ?? ".",
          values[0].replace(/\/\*$/, "")
        )
  }
  function resolve(alias: string) {
    if (ui && alias.startsWith("@workspace/ui/"))
      return inside(ui, "src", alias.slice(14))
    const key = Object.keys(paths)
      .sort((a, b) => b.length - a.length)
      .find((k) => alias === k || alias.startsWith(k + "/"))
    if (key) return inside(app, paths[key]!, alias.slice(key.length + 1))
    const source = fresh
      ? framework === "next"
        ? ""
        : framework === "react-router"
          ? "app"
          : "src"
      : getSourceRoot(app, detectFramework(app))
    return inside(app, source, alias.replace(/^[@~]\//, ""))
  }
  return {
    root,
    app,
    ui,
    config,
    resolve,
    files,
    fresh,
    framework,
    configured: read.exists,
  }
}
export function info(cwd: string) {
  const { config, resolve, framework } = project(cwd)
  const aliases = z
    .record(z.string(), z.string())
    .catch({})
    .parse(config.aliases)
  const dir = resolve(
    aliases.ui ?? (aliases.components ?? "@/components") + "/ui"
  )
  const components = existsSync(dir)
    ? readdirSync(dir)
        .filter((name) => /\.[jt]sx$/.test(name))
        .map((name) => path.parse(name).name)
        .sort()
    : []
  const pkg = readPackageJson(cwd)
  const version =
    pkg?.dependencies?.tailwindcss ?? pkg?.devDependencies?.tailwindcss
  return {
    project: {
      framework,
      tailwindVersion: version?.match(/[34]/)?.[0] === "3" ? "v3" : "v4",
      tailwindCss: config.tailwind?.css,
    },
    config: {
      ...config,
      registries: Object.fromEntries(
        Object.entries(config.registries ?? {}).map(([key, entry]) => {
          const url =
            typeof entry === "string"
              ? entry
              : entry && typeof entry === "object"
                ? Reflect.get(entry, "url")
                : undefined
          return [
            key,
            typeof url === "string"
              ? url.replace(/(https?:\/\/)[^/]*@/, "$1").split(/[?#]/)[0]
              : undefined,
          ]
        })
      ),
    },
    components,
  }
}
