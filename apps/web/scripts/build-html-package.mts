// Builds @fabricator-ui/html: every registry component as an HTML element.
// Inputs are the Fabricator Icons Base UI payloads and the Base UI docs
// examples; nothing here names a component. See docs/plans/html-wireframes.md.
//
//   bun ./scripts/build-html-package.mts          build packages/html/dist
//   bun ./scripts/build-html-package.mts --check  fail if committed output is stale

import { existsSync } from "node:fs"
import {
  cp,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises"
import path from "node:path"
import { registryItemSchema } from "@fabricator-ui/setup/schema"
import ts from "@typescript/typescript6"

import manifestJson from "../../../packages/html/package.json" with { type: "json" }
import { getTagName } from "../../../packages/html/src/convert/names"
import type {
  BlockSpec,
  ComponentSpec,
  Manifest,
} from "../../../packages/html/src/manifest"
import {
  COMPONENT_GROUPS,
  getComponentGroup,
  UngroupedComponentError,
} from "../lib/component-groups"
import { getCodeFontFaces } from "../registry/fabricator/package-fonts"
import { DEFAULT_THEME, getThemeAttributes } from "../registry/fabricator/theme"
import { copyCodeFonts } from "./code-font-files"
import {
  convertExample,
  type ResolvedImport,
} from "./html-package/example-to-html"
import {
  FONT_STYLESHEET,
  getFidelityCss,
  getPageBase,
} from "./html-package/page-css"
import { resolvePublicUrls } from "./html-package/public-urls"
import { readComponentApi } from "./html-package/read-component-api"
import { renderReference } from "./html-package/reference"
import {
  exceptionsSchema,
  RUNTIME_PROVIDER_ITEMS,
  selectItems,
} from "./html-package/select-items"
import { groupSnippetsByItem } from "./html-package/snippet-index"
import { readPackageRegistryFiles } from "./package-registry-files"
import {
  buildPackageStyles,
  getThemeCss,
  getUtilitiesCss,
} from "./package-styles"
import { transformPackageSource } from "./react-package-source"

const isCheck = process.argv.includes("--check")
// Snippets ship in the npm package, so they point at production, never NEXT_PUBLIC_APP_URL.
const SITE_URL = "https://fabricator.sharphaw.com"
const web = path.resolve(import.meta.dirname, "..")
const repo = path.resolve(web, "../..")
const registry = path.join(web, "public/r/styles/icons-themed/base")
const examplesDirectory = path.join(web, "examples/base")
const packageRoot = path.join(repo, "packages/html")
const staged = path.join(packageRoot, ".dist-html")
const source = path.join(staged, "src")
const output = path.join(staged, "out")
const referencePath = path.join(
  repo,
  "skills/fabricator/wireframes/elements.md"
)
const PREFIX = "registry/base-fabricator/"
const COMPONENT_FILE_TYPES = new Set(["registry:ui", "registry:component"])

type RegistryItem = ReturnType<typeof registryItemSchema.parse>

async function readRegistry() {
  const items = new Map<string, RegistryItem>()
  for (const file of await readdir(registry)) {
    if (!file.endsWith(".json")) continue
    const json: unknown = JSON.parse(
      await readFile(path.join(registry, file), "utf8")
    )
    const parsed = registryItemSchema.safeParse(json)
    if (parsed.success) items.set(parsed.data.name, parsed.data)
  }
  return items
}

const iconsDirectory = path.join(repo, "packages/icons/dist/esm/generated")

const getThemedModule = (file: string) =>
  path.join(iconsDirectory, "themed", path.basename(file))

/** Outline icon names and aliases → their module, from the icons package's own loader map. */
async function readIconModules() {
  const generated = await readFile(
    path.join(iconsDirectory, "dynamic-imports.js"),
    "utf8"
  )
  const outline = generated.slice(
    0,
    generated.indexOf("export const brandImports")
  )
  return new Map(
    [
      ...outline.matchAll(
        /^\s+"([a-z0-9-]+)": \(\) => import\("\.\/(icons\/[a-z0-9-]+\.js)"\)/gm
      ),
    ].map(([, name = "", file = ""]) => [name, path.join(iconsDirectory, file)])
  )
}

type IconData = Record<string, unknown>

async function readIconData(file: string): Promise<IconData> {
  const loaded: unknown = await import(file)
  if (typeof loaded !== "object" || loaded === null || !("iconData" in loaded))
    throw new Error(`${file} has no iconData export`)
  return loaded.iconData as IconData
}

/**
 * Each icon as JSON beside the runtime: `<fab-icon>` fetches only what a page
 * shows. `[duotone, fill]`, what `createThemedIcon` takes; an icon that looks
 * the same in every style has its outline alone.
 */
async function writeIconData(modules: Map<string, string>, directory: string) {
  await mkdir(directory, { recursive: true })
  for (const [name, file] of modules) {
    const styled = ["duotone", "fill"].map((style) =>
      path.join(iconsDirectory, style, path.basename(file))
    )
    const themed = await readFile(getThemedModule(file), "utf8")
    const sources = themed.includes("/duotone/") ? styled : [file]
    await writeFile(
      path.join(directory, `${name}.json`),
      JSON.stringify(await Promise.all(sources.map(readIconData)))
    )
  }
}

function getIconName(exportName: string) {
  return exportName
    .replace(/Icon$/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .replace(/([a-zA-Z])(\d)/g, "$1-$2")
    .toLowerCase()
}

function getItem(items: ReadonlyMap<string, RegistryItem>, name: string) {
  const item = items.get(name)
  if (!item)
    throw new Error(`Registry item ${name} is selected but wasn't read`)
  return item
}

function getSpec(components: Record<string, ComponentSpec>, tag: string) {
  const spec = components[tag]
  if (!spec) throw new Error(`<${tag}> is used by an example but has no spec`)
  return spec
}

async function main() {
  const items = await readRegistry()
  const exceptions = exceptionsSchema.parse(
    JSON.parse(
      await readFile(path.join(packageRoot, "exceptions.json"), "utf8")
    )
  )
  const selection = selectItems(
    [...items.values()].map(({ name, type }) => ({ name, type })),
    exceptions,
    new Date()
  )
  if (selection.problems.length > 0)
    throw new Error(selection.problems.join("\n"))

  // 1. Registry source, package-prefixed, staged for the type checker and the bundler.
  await rm(staged, { recursive: true, force: true })
  const files = await readPackageRegistryFiles(registry, PREFIX, [
    ...selection.components,
    ...selection.blocks,
    "index",
  ])
  const names = new Set(files.keys())
  const candidates = new Set<string>()
  const stagedFiles: string[] = []
  for (const [filename, content] of files) {
    const transformed = transformPackageSource(filename, content, names)
    transformed.candidates.forEach((candidate) => candidates.add(candidate))
    const target = path.join(source, "registry", filename)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, transformed.content)
    stagedFiles.push(target)
  }

  // 2. Each component's tag and props, from its types.
  const program = ts.createProgram(stagedFiles, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    allowImportingTsExtensions: true,
  })
  const components: Record<string, ComponentSpec> = {}
  const itemFiles = new Map<string, string[]>()
  const exportOwners = new Map<string, string>()
  // A file two items ship (chart-bar-plot.tsx) belongs to the first, by name.
  const readModules = new Set<string>()
  for (const item of selection.components) {
    const definition = getItem(items, item)
    const modules = (definition.files ?? [])
      .filter((file) => COMPONENT_FILE_TYPES.has(file.type))
      .map((file) => file.path.slice(PREFIX.length))
    itemFiles.set(item, modules)
    for (const registryFile of modules) {
      if (readModules.has(registryFile)) continue
      readModules.add(registryFile)
      for (const api of readComponentApi(
        program,
        path.join(source, "registry", registryFile)
      )) {
        const owner = exportOwners.get(api.name)
        if (owner && owner !== item)
          throw new Error(
            `${api.name} is exported by both ${owner} and ${item}, so <${getTagName(api.name)}> would be ambiguous.`
          )
        exportOwners.set(api.name, item)
        components[getTagName(api.name)] = { ...api, item }
      }
    }
  }

  // A block renders its page, or the one file with a default export.
  const blocks: Record<string, BlockSpec> = {}
  const blockEntries = new Map<string, string>()
  for (const block of selection.blocks) {
    const candidates = (getItem(items, block).files ?? [])
      .map((file) => file.path.slice(PREFIX.length))
      .filter((file) => /export default /.test(files.get(file) ?? ""))
    const entry =
      candidates.find((file) => file.endsWith("/page.tsx")) ?? candidates[0]
    if (!entry)
      throw new Error(`Block ${block} has no default export to render`)
    blockEntries.set(block, entry)
    blocks[block] = { name: getItem(items, block).title ?? block }
  }

  // 3. Docs examples as HTML: snippets, the childless list and coverage.
  const iconModules = await readIconModules()
  const iconNames = new Set(iconModules.keys())
  const exportTags = new Map(
    Object.entries(components).map(([tag, spec]) => [spec.name, tag])
  )
  const resolveImport = (
    specifier: string,
    name: string
  ): ResolvedImport | undefined => {
    if (
      (specifier === "lucide-react" ||
        specifier.startsWith("@fabricator-ui/icons")) &&
      name.endsWith("Icon")
    ) {
      const icon = getIconName(name)
      return iconNames.has(icon) ? { kind: "icon", name: icon } : undefined
    }
    if (!/^@\/(styles\/[a-z-]+|registry\/[a-z-]+)\/ui\//.test(specifier))
      return undefined
    const tag = exportTags.get(name)
    return tag ? { kind: "component", tag } : undefined
  }
  const publicDirectories = (
    await readdir(path.join(repo, "apps/web/public"), { withFileTypes: true })
  )
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
  const snippets = new Map<string, string>()
  const refused = new Map<string, string>()
  const usedTags = new Set<string>()
  const tagsWithChildren = new Set<string>()
  for (const file of (await readdir(examplesDirectory)).sort()) {
    if (!file.endsWith(".tsx")) continue
    const name = file.slice(0, -4)
    const result = convertExample(
      await readFile(path.join(examplesDirectory, file), "utf8"),
      file,
      resolveImport
    )
    if (!result.ok) {
      refused.set(name, result.reason)
      continue
    }
    snippets.set(
      name,
      resolvePublicUrls(result.html, SITE_URL, publicDirectories)
    )
    result.tags.forEach((tag) => usedTags.add(tag))
    result.tagsWithChildren.forEach((tag) => tagsWithChildren.add(tag))
  }
  for (const tag of usedTags)
    if (!tagsWithChildren.has(tag)) getSpec(components, tag).isChildless = true

  const coveredItems = new Set(
    [...usedTags].map((tag) => getSpec(components, tag).item)
  )
  // Page settings (`<html data-density>`) use the runtime's providers, not tags.
  const allowedWithout = new Set([
    ...exceptions.withoutExamples.map(({ name }) => name),
    ...RUNTIME_PROVIDER_ITEMS,
  ])
  const uncovered = selection.components.filter(
    (item) =>
      !coveredItems.has(item) &&
      !allowedWithout.has(item) &&
      (itemFiles.get(item)?.length ?? 0) > 0
  )
  const staleWithout = [...allowedWithout].filter((item) =>
    coveredItems.has(item)
  )

  const manifest: Manifest = {
    version: manifestJson.version,
    components: Object.fromEntries(
      Object.entries(components).sort(([left], [right]) =>
        left.localeCompare(right)
      )
    ),
    blocks,
  }

  // 4. The skill's reference, committed because the skill works offline.
  const reference = renderReference(manifest, snippets, {
    groups: COMPONENT_GROUPS,
    getGroup: (item) => {
      // Items without a docs page of their own (providers) have no group.
      try {
        return getComponentGroup(item)
      } catch (error) {
        if (error instanceof UngroupedComponentError) return "Other"
        throw error
      }
    },
  })
  if (isCheck) {
    const current = existsSync(referencePath)
      ? await readFile(referencePath, "utf8")
      : ""
    await rm(staged, { recursive: true, force: true })
    const problems = [
      ...(current === reference
        ? []
        : [
            `${path.relative(repo, referencePath)} is stale. Run bun run html:build.`,
          ]),
      ...uncovered.map(
        (item) =>
          `${item} has no docs example that converts to HTML. Add a static example, or list it in packages/html/exceptions.json withoutExamples with the reason.`
      ),
      ...staleWithout.map(
        (item) =>
          `${item} now has a converted example. Remove it from withoutExamples in packages/html/exceptions.json.`
      ),
    ]
    if (problems.length > 0) throw new Error(problems.join("\n"))
    console.log("@fabricator-ui/html generated files are current")
    return
  }
  await mkdir(path.dirname(referencePath), { recursive: true })
  await writeFile(referencePath, reference)

  // 5. Entry modules: one chunk per item and block, the runtime as the entry.
  await mkdir(path.join(source, "items"), { recursive: true })
  for (const [item, modules] of itemFiles) {
    const specs = Object.fromEntries(
      Object.entries(manifest.components).filter(
        ([, spec]) => spec.item === item
      )
    )
    await writeFile(
      path.join(source, "items", `${item}.ts`),
      [
        ...modules.map((module) => `export * from "../registry/${module}"`),
        `export const fabricatorSpecs = ${JSON.stringify(specs)}`,
        "",
      ].join("\n")
    )
  }
  const tags = Object.fromEntries(
    Object.entries(manifest.components).map(([tag, spec]) => [tag, spec.item])
  )
  const runtime = path.join(packageRoot, "src")
  await writeFile(
    path.join(source, "author-css.ts"),
    `export default ${JSON.stringify(`${getThemeCss()}\n${getUtilitiesCss()}`)}\n`
  )
  const entry = (stylesheet: string, icons: string) =>
    [
      `import { start } from ${JSON.stringify(path.join(runtime, "start.tsx"))}`,
      `const items = {`,
      ...[...itemFiles.keys()].map(
        (item) =>
          `  ${JSON.stringify(item)}: () => import("./items/${item}.ts"),`
      ),
      `}`,
      `const blocks = {`,
      ...[...blockEntries].map(
        ([block, file]) =>
          `  ${JSON.stringify(block)}: () => import("./registry/${file}"),`
      ),
      `}`,
      `start({`,
      `  version: ${JSON.stringify(manifest.version)},`,
      `  tags: ${JSON.stringify(tags)},`,
      `  blocks: ${JSON.stringify(blocks)},`,
      `  loadItem: (item) => items[item](),`,
      `  loadBlock: (name) => blocks[name](),`,
      `  loadIcons: ${icons},`,
      `  loadToaster: () => items.toast().then((item) => ({ Toaster: item.Toaster, show: (title, type) => item.toast.add({ title, type: type === "default" ? undefined : type }) })),`,
      `  loadAuthorStyles: () => Promise.all([import(${JSON.stringify(path.join(runtime, "tailwind/author.ts"))}), import("./author-css.ts")]).then(([author, css]) => () => author.startAuthorStyles(css.default)),`,
      `  stylesheetHref: ${stylesheet},`,
      `  fontHrefs: ${JSON.stringify([FONT_STYLESHEET])},`,
      `  loadTheme: () => import(${JSON.stringify(path.join(web, "scripts/html-package/read-theme.ts"))}).then((module) => module.readTheme),`,
      `  defaultAttributes: ${JSON.stringify(getThemeAttributes(DEFAULT_THEME))},`,
      `})`,
      "",
    ].join("\n")
  // The module build finds its stylesheet beside itself; the standalone file beside its <script>.
  await writeFile(
    path.join(source, "fabricator.ts"),
    entry(
      `new URL("fabricator.css", import.meta.url).href`,
      `() => import(${JSON.stringify(path.join(runtime, "react/icon.tsx"))}).then((module) => module.createIconLoader(new URL("icons/", import.meta.url).href))`
    )
  )
  await writeFile(
    path.join(source, "themed-icons.ts"),
    [
      "export default {",
      ...[...iconModules].map(
        ([name, file]) =>
          `  ${JSON.stringify(name)}: () => import(${JSON.stringify(getThemedModule(file))}),`
      ),
      "}",
      "",
    ].join("\n")
  )
  await writeFile(
    path.join(source, "fabricator.standalone.ts"),
    entry(
      `new URL("fabricator.css", (document.currentScript && document.currentScript.src) || location.href).href`,
      `() => Promise.all([import(${JSON.stringify(path.join(runtime, "react/icon-bundled.tsx"))}), import("./themed-icons.ts")]).then(([module, icons]) => module.createBundledIconLoader(icons.default))`
    )
  )

  // 6. Bundle: React once, a chunk per component, lazily.
  await mkdir(output, { recursive: true })
  const define = { "process.env.NODE_ENV": JSON.stringify("production") }
  const split = await Bun.build({
    entrypoints: [path.join(source, "fabricator.ts")],
    outdir: output,
    target: "browser",
    format: "esm",
    splitting: true,
    minify: true,
    define,
    naming: { entry: "[name].[ext]", chunk: "chunks/[name]-[hash].[ext]" },
  })
  if (!split.success) throw new AggregateError(split.logs, "Bundling failed")
  const standalone = await Bun.build({
    entrypoints: [path.join(source, "fabricator.standalone.ts")],
    outdir: output,
    target: "browser",
    format: "iife",
    splitting: false,
    minify: true,
    define,
    naming: { entry: "[name].[ext]" },
  })
  if (!standalone.success)
    throw new AggregateError(
      standalone.logs,
      "Bundling the standalone file failed"
    )
  // CSS that registry code imports (FullCalendar's skeleton) lands in Bun's own .css
  // outputs; both builds hold the same rules, so keep one copy inside fabricator.css.
  const bundledCss = split.outputs.filter((file) => file.path.endsWith(".css"))
  const vendorCss = (
    await Promise.all(bundledCss.map((file) => file.text()))
  ).join("\n")
  for (const file of [...bundledCss, ...standalone.outputs])
    if (file.path.endsWith(".css")) await rm(file.path)

  // 7. Styles: the components' classes, the page base, fidelity and the kit's tokens.
  const stylesheet = await buildPackageStyles([...candidates].sort(), {
    pageBase: getPageBase(),
  })
  await writeFile(
    path.join(output, "fabricator.css"),
    `${vendorCss}\n${stylesheet}\n${getCodeFontFaces("./fonts")}\n${getFidelityCss()}\n`
  )
  await copyCodeFonts(path.join(output, "fonts"), "web")

  await writeIconData(iconModules, path.join(output, "icons"))

  // 8. The manifest, snippets and notices.
  await writeFile(
    path.join(output, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`
  )
  await mkdir(path.join(output, "snippets"), { recursive: true })
  for (const [name, html] of snippets)
    await writeFile(path.join(output, "snippets", `${name}.html`), html)
  // `fabcli docs <item> --html` reads this to find an item's snippets.
  await writeFile(
    path.join(output, "snippets", "index.json"),
    `${JSON.stringify(groupSnippetsByItem([...snippets.keys()], [...itemFiles.keys()]), null, 2)}\n`
  )
  await writeFile(
    path.join(output, "coverage.json"),
    `${JSON.stringify(
      {
        components: Object.keys(manifest.components).length,
        blocks: Object.keys(blocks).length,
        examples: {
          converted: snippets.size,
          refused: Object.fromEntries(refused),
        },
        itemsWithoutExamples: uncovered,
      },
      null,
      2
    )}\n`
  )
  for (const notice of ["LICENSE.md", "NOTICE.md"])
    await cp(path.join(repo, notice), path.join(output, notice))

  const dist = path.join(packageRoot, "dist")
  await rm(dist, { recursive: true, force: true })
  await rename(output, dist)
  await rm(staged, { recursive: true, force: true })
  console.log(
    `Built @fabricator-ui/html: ${Object.keys(manifest.components).length} elements from ${itemFiles.size} items, ${Object.keys(blocks).length} blocks, ${snippets.size} of ${snippets.size + refused.size} examples as HTML`
  )
  if (uncovered.length > 0)
    console.warn(
      `Items without a converted example (html:build --check fails on these): ${uncovered.join(", ")}`
    )
}

try {
  await main()
} catch (error) {
  await rm(staged, { recursive: true, force: true })
  throw error
}
