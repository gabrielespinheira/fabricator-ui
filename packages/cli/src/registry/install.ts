import { randomUUID } from "node:crypto"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs"
import { devNull } from "node:os"
import path from "node:path"
import { confirm, isCancel } from "@clack/prompts"
import { CODE_FONT_STYLES, type PackageManager } from "@fabricator-ui/setup"
import { resolveMenuClasses } from "@fabricator-ui/setup/menu"
import type {
  RegistryItem,
  RegistryItemFile,
} from "@fabricator-ui/setup/schema"
import { installSourceCss } from "@fabricator-ui/setup/source-css"

import { fillIcons, getSourceImports } from "../blocks/block-files"
import { type ComponentsJson, serialize, withRegistry } from "../utils/config"
import { registryTemplateFor } from "../utils/native"
import {
  buildInstallArgs,
  detectPackageManager,
} from "../utils/package-manager"
import { runLogged } from "../utils/process"
import { getBaseUrl } from "../utils/urls"
import { findWorkspaceRoot, syncWorkspaceAfterAdd } from "../utils/workspace"
import { catalog, checkRequests, readItem, resolveItems } from "./catalog"
import { info, inside, project } from "./project"

export type RunOptions = {
  nativeFiles?: ReadonlyMap<string, string>
  cwd?: string
  packageManager?: PackageManager
  logFile?: string
  stream?: boolean
  echo?: boolean
}
function read(file: string) {
  return existsSync(file) ? readFileSync(file, "utf8") : undefined
}
function write(file: string, contents: string) {
  mkdirSync(path.dirname(file), { recursive: true })
  const stage = file + "." + randomUUID() + ".tmp"
  writeFileSync(stage, contents, { flag: "wx" })
  renameSync(stage, file)
}

function validateTarget(value: string) {
  if (
    !value ||
    path.isAbsolute(value) ||
    /[\\:\0]/.test(value) ||
    value.split("/").some((part) => [".", "..", ""].includes(part))
  )
    throw new Error("Invalid registry target. Nothing written.")
}

function dependency(spec: string) {
  const match = /^((?:@[\w.-]+\/)?[a-zA-Z0-9][\w.-]*)(?:@([~^\w.-]+))?$/.exec(
    spec
  )
  if (!match || !match[1] || match[1] === "constructor")
    throw new Error("Invalid registry dependency.")
  return [match[1], match[2] ?? "latest"] as const
}
function moduleName(file: RegistryItemFile) {
  return file.path.replace(/^registry\/[^/]+\//, "").replace(/\.[jt]sx?$/, "")
}
function sourceFiles(
  item: RegistryItem,
  config: ComponentsJson,
  ctx: ReturnType<typeof project>,
  custom?: string
) {
  const imports = getSourceImports(config)
  if (imports.kind !== "source") throw new Error("Missing source aliases.")
  const aliases = imports.aliases
  const utils =
    config.aliases && typeof config.aliases === "object"
      ? Reflect.get(config.aliases, "utils")
      : undefined
  const byModule = new Map<string, string>()
  const mappings = (item.files ?? []).map((file) => {
    validateTarget(file.path)
    if (file.target) validateTarget(file.target)
    if (file.content === undefined)
      throw new Error(`Missing contents for ${file.path}.`)
    const folder =
      file.type === "registry:ui"
        ? "ui"
        : file.type === "registry:lib"
          ? "lib"
          : file.type === "registry:hook"
            ? "hooks"
            : "components"
    const base = path.basename(file.path)
    // Native models can have the same basename as their shared web model
    // under lib/fabricator/. Preserve that subtree and its relative imports.
    const module = moduleName(file)
    const suffix = module.startsWith(folder + "/")
      ? module.slice(folder.length + 1)
      : path.parse(base).name
    const alias =
      base === "utils.ts" && typeof utils === "string"
        ? utils
        : aliases[folder] + "/" + suffix
    // The native stylesheet imports this sibling by relative path.
    const target =
      file.target === "fabricator.css" &&
      typeof config.tailwind?.css === "string"
        ? inside(ctx.app, path.dirname(config.tailwind.css), file.target)
        : file.target
          ? inside(ctx.app, file.target)
          : custom && folder === "ui"
            ? inside(ctx.app, custom, base)
            : inside(
                ctx.ui && alias.startsWith("@workspace/ui/") ? ctx.ui : ctx.app,
                ctx.resolve(alias) + path.extname(base)
              )
    byModule.set(moduleName(file), alias)
    return { target, content: file.content }
  })
  return mappings.map(({ target, content }) => {
    const result = content.replace(
      /(["'])@\/registry\/[\w-]+\/([^"']+)\1/g,
      (_, quote: string, module: string) => {
        const [kind, ...rest] = module.split("/")
        const prefix = Reflect.get(aliases, kind ?? "")
        const alias =
          byModule.get(module) ??
          (module === "lib/utils" && typeof utils === "string"
            ? utils
            : typeof prefix === "string"
              ? [prefix, ...rest].join("/")
              : undefined)
        if (!alias) throw new Error(`No project alias for ${module}.`)
        return quote + alias + quote
      }
    )
    const rewritten = fillIcons(result, imports.iconLibrary)
      .replace(/^(import .+ from )'([^']+)'/gm, '$1"$2"')
      .replace(/\bcn-font-heading\b/g, "font-heading")
      .replace(/\bcn-rtl-flip\b/g, "rtl:-scale-x-100")
    return { target, content: resolveMenuClasses(rewritten, config.menuColor) }
  })
}
function argument(args: string[], key: string) {
  const i = args.indexOf(key)
  return i >= 0 && !args[i + 1]?.startsWith("--") ? args[i + 1] : undefined
}
export async function install(args: string[], options: RunOptions = {}) {
  const op = args[0]
  const flag = (key: string) => argument(args, "--" + key)
  const cwd = path.resolve(flag("cwd") ?? options.cwd ?? process.cwd())
  const requested = args.slice(
    1,
    args.findIndex((a) => a.startsWith("--")) < 0
      ? undefined
      : args.findIndex((a) => a.startsWith("--"))
  )
  const preset =
    op === "apply"
      ? flag("preset")
      : op === "init"
        ? requested.shift()
        : undefined
  checkRequests([...(preset ? [preset] : []), ...requested], args)
  const manager =
    options.packageManager ??
    detectPackageManager(findWorkspaceRoot(cwd) ?? cwd)
  const ctx = project(
    cwd,
    flag("template"),
    flag("name"),
    args.includes("--monorepo"),
    manager
  )
  const { app, ui, root, files } = ctx
  for (const [file, contents] of options.nativeFiles ?? []) {
    const target = inside(app, file)
    files.set(target, contents)
    if (target === path.join(app, "components.json")) {
      ctx.config = JSON.parse(contents)
      ctx.configured = true
    }
  }
  if (!ctx.configured && op !== "init")
    throw new Error("Run fabcli init first.")
  const base = preset ? await readItem(preset, ctx.config) : undefined
  if (preset && base?.type !== "registry:base")
    throw new Error("Expected a Fabricator base preset.")
  const settings = base?.type === "registry:base" ? base.config : undefined
  const config = withRegistry(
    {
      ...ctx.config,
      ...settings,
      aliases: ctx.config.aliases,
      tailwind: { ...ctx.config.tailwind, ...settings?.tailwind },
      registries: { ...ctx.config.registries, ...settings?.registries },
    },
    registryTemplateFor(app, getBaseUrl())
  ).config
  if (args.includes("--no-css-variables"))
    config.tailwind = { ...config.tailwind, cssVariables: false }
  if (args.includes("--rtl") || args.includes("--no-rtl"))
    config.rtl = args.includes("--rtl")
  if (ui && config.aliases && typeof config.aliases === "object") {
    const shared = String(Reflect.get(config.aliases, "ui")).replace(
      /\/components$/,
      ""
    )
    config.aliases = {
      ...config.aliases,
      lib: shared + "/lib",
      hooks: shared + "/hooks",
    }
  }
  if (ctx.fresh) requested.push("@fabricator/button")
  // Apply the preset and the installed Fabricator components as one plan.
  // Local UI files that have no matching registry item belong to the app.
  const reinstall =
    (op === "apply" && !flag("only")) ||
    (op === "init" && ctx.configured && args.includes("--reinstall"))
  if (reinstall) {
    const installed = new Set(info(app).components)
    if (installed.size) {
      const available = await catalog(config)
      for (const item of available)
        if (item.type === "registry:ui" && installed.has(item.name))
          requested.push("@fabricator/" + item.name)
    }
  }
  const items = await resolveItems(
    [...(base?.registryDependencies ?? []), ...requested],
    config
  )
  const cssFile =
    typeof config.tailwind?.css === "string" && config.tailwind.css
      ? inside(ui ?? app, path.resolve(app, config.tailwind.css))
      : undefined
  const stylesheet =
    cssFile &&
    (files.get(cssFile) ?? read(cssFile) ?? '@import "tailwindcss";\n')
  // The first `init` gives code its font, unless the project already sets a
  // mono. A React Native app embeds it instead (registerNativeFonts).
  if (
    base &&
    op === "init" &&
    !ctx.configured &&
    stylesheet &&
    !/--font-mono\s*:/.test(stylesheet)
  )
    items.push({
      name: "code-font",
      type: "registry:lib",
      dependencies: ["@fabricator-ui/theme"],
      css: { [`@import "${CODE_FONT_STYLES}"`]: {} },
    })
  if (base) {
    if (
      base.dependencies?.some((d) => /^shadcn(@|$)/.test(d)) ||
      Object.keys(base.css ?? {}).some((k) => k.includes("shadcn/tailwind.css"))
    )
      throw new Error(
        "This preset uses an older registry. Refresh it before installing."
      )
    items.push(base)
  }
  const configFile = inside(app, "components.json")
  if (!ctx.configured || JSON.stringify(ctx.config) !== JSON.stringify(config))
    files.set(configFile, serialize(config))
  if (ui && ctx.fresh)
    files.set(
      inside(ui, "components.json"),
      serialize({
        ...config,
        tailwind: { ...config.tailwind, css: "src/styles/globals.css" },
        aliases: {
          ...(config.aliases as object),
          components: "@workspace/ui/components",
        },
      })
    )
  const generated = new Map<string, string>()
  const pkgFile = inside(ui ?? app, "package.json")
  const manifest = files.get(pkgFile) ?? read(pkgFile)
  if (!manifest) throw new Error("No package.json found for this project.")
  const pkg = JSON.parse(manifest)
  let changed = false
  function add(spec: string, dev = false) {
    const [name, version] = dependency(spec)
    const deps = dev ? "devDependencies" : "dependencies"
    if (pkg.dependencies?.[name] || pkg.devDependencies?.[name]) return
    pkg[deps] ??= {}
    pkg[deps][name] = version
    changed = true
  }
  for (const item of items) {
    for (const spec of item.dependencies ?? []) add(spec)
    for (const spec of item.devDependencies ?? []) add(spec, true)
    if (item.type === "registry:font" && item.font.dependency) {
      const { dependency: font, variable, family } = item.font
      add(font)
      item.css = { ...item.css, [`@import "${font}"`]: {} }
      item.cssVars = { light: { [variable]: family } }
    }
    for (const { target, content } of sourceFiles(
      item,
      config,
      ctx,
      flag("path")
    )) {
      if (
        !/\.(?:[jt]sx?|css|json|mdx)$/.test(target) ||
        ["components.json", "package.json", "tsconfig.json"].includes(
          path.basename(target)
        ) ||
        files.has(target) ||
        (generated.has(target) && generated.get(target) !== content)
      )
        throw new Error(`Unsafe or conflicting target: ${target}`)
      generated.set(target, content)
    }
  }
  if (changed) files.set(pkgFile, JSON.stringify(pkg, null, 2) + "\n")
  if (cssFile && stylesheet && items.some((i) => i.css || i.cssVars)) {
    if (generated.has(cssFile) || !cssFile.endsWith(".css"))
      throw new Error("Invalid stylesheet target.")
    const css = installSourceCss(
      stylesheet,
      config.tailwind?.cssVariables === false
        ? items.map((item) => ({ ...item, cssVars: undefined }))
        : items,
      !!base
    )
    files.set(cssFile, css)
  }
  const preview = args.some((a) =>
    ["--dry-run", "--view", "--diff"].includes(a)
  )
  const skipped: string[] = []
  for (const [target, content] of generated) {
    const old = read(target)
    if (old === content) continue
    if (
      !preview &&
      old !== undefined &&
      !(reinstall && args.includes("--yes")) &&
      !args.includes("--overwrite") &&
      !args.includes("--force")
    ) {
      const answer =
        process.stdin.isTTY && !args.includes("--yes")
          ? await confirm({
              message: `Overwrite ${path.relative(root, target)}?`,
              initialValue: false,
            })
          : false
      if (isCancel(answer)) throw new Error("Cancelled before writing.")
      if (!answer) {
        skipped.push(target)
        continue
      }
    }
    files.set(target, content)
  }
  const lines: string[] = []
  const completed: string[] = []
  try {
    for (const [target, content] of files) {
      const old = read(target)
      if (old === content) continue
      const name = path.relative(root, target)
      const filter = flag("view") ?? flag("diff")
      if (filter && !name.endsWith(filter)) continue
      lines.push(`${old === undefined ? "Create" : "Update"} ${name}`)
      if (args.includes("--view")) lines.push(content)
      if (args.includes("--diff"))
        lines.push(
          "--- " + name,
          "+++ " + name,
          ...(old?.split("\n") ?? []).map((l) => "-" + l),
          ...content.split("\n").map((l) => "+" + l)
        )
      if (preview) continue
      write(target, content)
      completed.push(name)
    }
    if (!preview) {
      syncWorkspaceAfterAdd(app)
      if (
        changed ||
        ctx.fresh ||
        !existsSync(path.join(root, "node_modules"))
      ) {
        await runLogged(manager, buildInstallArgs(manager), {
          cwd: ctx.fresh ? root : (findWorkspaceRoot(app) ?? app),
          logFile: options.logFile ?? devNull,
          stream: options.stream ?? !args.includes("--silent"),
        })
      }
    }
  } catch (error) {
    throw new Error(
      `${(error as Error).message}\nWritten: ${completed.join(", ") || "none"}. Unchanged: ${
        [...files.keys()]
          .map((f) => path.relative(root, f))
          .filter((f) => !completed.includes(f))
          .join(", ") || "none"
      }. Retry the command or run ${manager} install in ${root}.`,
      { cause: error }
    )
  }
  for (const file of skipped)
    lines.push(
      "Kept " + path.relative(root, file) + " (use --overwrite to replace)"
    )
  return args.includes("--silent") ? "" : lines.join("\n") || "No changes."
}
