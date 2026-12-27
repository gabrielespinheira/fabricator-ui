import { promises as fs } from "fs"
import path from "path"
import { pathToFileURL } from "url"
import {
  type Registry,
  type RegistryItem,
  registryItemSchema,
} from "shadcn/schema"
import { createStyleMap, transformStyle } from "shadcn/utils"

import { getNewIconKeys } from "@/lib/release-badges"
import { FABRICATOR_REGISTRY } from "@/registry/fabricator"
import {
  mapDocumentSources,
  toThemedNativeIconsImports,
} from "@/registry/fabricator/fabricator-icons"
import { toNativeStylesheet } from "@/registry/fabricator/native-theme"
import { nativeItems } from "@/registry/native/_registry"

import { readIconModules } from "./icon-modules.mts"
import {
  collectNativeExplorerInputs,
  getNativeExplorerEntries,
  getNativeExplorerReferences,
  renderNativeExplorerIndex,
} from "./native-explorer-index"
import {
  assembleNativeStyleMap,
  expandCvaPlaceholders,
  findPlaceholders,
  findUnstyledPlaceholders,
  getNativeSourcePath,
  getPublishedPath,
  rewriteSharedImports,
} from "./native-registry"
import { prepareRegistryFileForPublish } from "./registry-component-source"
import { withRegistryLock } from "./registry-lock"

/*
 * The React Native registry. It uses the same placeholder compiler as the
 * website's items, from its own source tree and style map:
 *
 * - registry/native/ and registry/styles/native/ are authored.
 * - registry/styles/style-native.css is generated and committed.
 * - styles/native/ (compiled components the example app runs) and public/r/native/
 *   (what `add` installs) are generated and gitignored, and so is
 *   public/r/native-themed/, the same items with icons in the theme's style.
 *
 * Fails when a compiled file still has a placeholder: it has no rule, or it
 * sits where the compiler can't reach (a ternary, a variable).
 */

const ROOT = process.cwd()
const COMPILED_DIR = path.join(ROOT, "styles/native")
const PUBLISHED_DIR = path.join(ROOT, "public/r/native")
const THEMED_DIR = path.join(ROOT, "public/r/native-themed")
const ITEM_SCHEMA = `${FABRICATOR_REGISTRY.homepage}/schema/registry-item.json`

// Metro watches the compiled folder: deleting it mid-session breaks its map, and
// rewriting an unchanged file reloads the app for nothing.
async function writeIfChanged(filePath: string, content: string) {
  const current = await fs.readFile(filePath, "utf8").catch(() => null)
  if (current === content) return
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, content)
}

async function removeStaleFiles(dir: string, keep: Set<string>) {
  const entries = await fs.readdir(dir, {
    recursive: true,
    withFileTypes: true,
  })
  await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name))
      .filter((file) => !keep.has(path.relative(dir, file)))
      .map((file) => fs.rm(file))
  )
}

async function buildStyleMap() {
  const partsDir = path.join(ROOT, "registry/styles/native")
  const files = (await fs.readdir(partsDir))
    .filter((file) => file.endsWith(".css"))
    .sort()
  const parts = await Promise.all(
    files.map((file) => fs.readFile(path.join(partsDir, file), "utf8"))
  )
  const content = assembleNativeStyleMap(parts)
  if (!process.argv.includes("--check")) {
    await fs.writeFile(
      path.join(ROOT, "registry/styles/style-native.css"),
      content
    )
  }
  return createStyleMap(content)
}

async function compileFile(
  filePath: string,
  styleMap: ReturnType<typeof createStyleMap>
) {
  const source = await fs.readFile(
    path.join(ROOT, getNativeSourcePath(filePath)),
    "utf8"
  )
  const rewritten = rewriteSharedImports(source)
  const unstyled = filePath.endsWith(".tsx")
    ? findUnstyledPlaceholders(rewritten, styleMap)
    : []
  if (unstyled.length > 0) {
    throw new Error(`${filePath} has no rule for: ${unstyled.join(", ")}`)
  }
  const compiled = filePath.endsWith(".tsx")
    ? await transformStyle(expandCvaPlaceholders(rewritten, styleMap), {
        styleMap,
      })
    : rewritten
  const unreached = filePath.endsWith(".tsx") ? findPlaceholders(compiled) : []
  if (unreached.length > 0) {
    throw new Error(
      `${filePath} has placeholders out of the compiler's reach (a ternary, a variable): ${unreached.join(", ")}`
    )
  }
  await writeIfChanged(path.join(COMPILED_DIR, filePath), compiled)
  return compiled
}

function getThemeItem(content: string): RegistryItem {
  return {
    name: "theme",
    type: "registry:item",
    title: "Theme",
    description: "Fabricator's tokens for React Native.",
    files: [
      {
        path: "registry/native/fabricator.css",
        type: "registry:file",
        target: "fabricator.css",
        content,
      },
    ],
    css: { '@import "./fabricator.css"': {} },
  }
}

// The example app's catalog: its examples, deferrals, titles, badges and references.
async function buildExamplesIndex() {
  const inputs = await collectNativeExplorerInputs(ROOT)
  const entries = getNativeExplorerEntries(inputs)
  await writeIfChanged(
    path.join(ROOT, "examples/native/__index__.ts"),
    renderNativeExplorerIndex(
      entries,
      getNewIconKeys(inputs.releases),
      getNativeExplorerReferences(
        inputs.referencePages,
        new Set(entries.map((entry) => entry.name)),
        inputs.releases
      )
    )
  )
}

export async function buildNativeRegistry() {
  const styleMap = await buildStyleMap()
  await fs.mkdir(PUBLISHED_DIR, { recursive: true })
  await fs.mkdir(THEMED_DIR, { recursive: true })
  await fs.mkdir(COMPILED_DIR, { recursive: true })

  const compiled = new Map<string, string>()
  const compile = async (filePath: string) => {
    const existing = compiled.get(filePath)
    if (existing !== undefined) return existing
    const content = await compileFile(filePath, styleMap)
    compiled.set(filePath, content)
    return content
  }

  const theme = toNativeStylesheet()
  await writeIfChanged(path.join(COMPILED_DIR, "fabricator.css"), theme)

  const iconModules = readIconModules()
  /** Writes a file of the registry, and its copy with themed icons. */
  const publish = async (file: string, document: RegistryItem | Registry) => {
    const themed = mapDocumentSources(document, (code) =>
      toThemedNativeIconsImports(code, iconModules)
    )
    await writeIfChanged(
      path.join(PUBLISHED_DIR, file),
      `${JSON.stringify(document, null, 2)}\n`
    )
    await writeIfChanged(
      path.join(THEMED_DIR, file),
      `${JSON.stringify(themed, null, 2)}\n`
    )
  }

  const items = [...nativeItems, getThemeItem(theme)] as RegistryItem[]
  const published: RegistryItem[] = []
  for (const item of items) {
    const files = await Promise.all(
      (item.files ?? []).map(async (file) =>
        "content" in file && file.content
          ? file
          : {
              ...file,
              path: getPublishedPath(file.path),
              content: await compile(file.path),
            }
      )
    )
    const document = registryItemSchema.parse({
      $schema: ITEM_SCHEMA,
      ...item,
      files: files.map(prepareRegistryFileForPublish),
    })
    published.push(document)
    await publish(`${item.name}.json`, document)
  }

  await publish("registry.json", {
    name: FABRICATOR_REGISTRY.name,
    homepage: FABRICATOR_REGISTRY.homepage,
    items: published.map(({ files, ...item }) => ({
      ...item,
      files: files?.map(({ content: _content, ...file }) => file),
    })),
  })
  await removeStaleFiles(
    COMPILED_DIR,
    new Set(["fabricator.css", ...compiled.keys()])
  )
  const kept = new Set([
    "registry.json",
    "parity.json",
    ...published.map((item) => `${item.name}.json`),
  ])
  await removeStaleFiles(PUBLISHED_DIR, kept)
  await removeStaleFiles(THEMED_DIR, kept)
  await buildExamplesIndex()
  return { items: published.length, files: compiled.size }
}

/**
 * Compiles a few items without writing anything, so several people can check
 * their work at once: `--check button,card`.
 */
async function checkItems(names: string[]) {
  const styleMap = await buildStyleMap()
  const items = (nativeItems as RegistryItem[]).filter((item) =>
    names.includes(item.name)
  )
  const unknown = names.filter(
    (name) => !items.some((item) => item.name === name)
  )
  if (unknown.length > 0)
    throw new Error(`Unknown items: ${unknown.join(", ")}`)
  for (const item of items) {
    for (const file of item.files ?? []) {
      if (!file.path.endsWith(".tsx")) continue
      const source = await fs.readFile(
        path.join(ROOT, getNativeSourcePath(file.path)),
        "utf8"
      )
      const rewritten = rewriteSharedImports(source)
      const unstyled = findUnstyledPlaceholders(rewritten, styleMap)
      if (unstyled.length > 0) {
        throw new Error(`${file.path}: no rule for ${unstyled.join(", ")}`)
      }
      const unreached = findPlaceholders(
        await transformStyle(expandCvaPlaceholders(rewritten, styleMap), {
          styleMap,
        })
      )
      if (unreached.length > 0) {
        throw new Error(
          `${file.path}: out of the compiler's reach: ${unreached.join(", ")}`
        )
      }
    }
  }
  console.log(`✅ ${items.length} items compile`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const checkIndex = process.argv.indexOf("--check")
  if (checkIndex !== -1) {
    await checkItems((process.argv[checkIndex + 1] ?? "").split(","))
  } else {
    // build-registry runs it inside its own lock; run alone, it takes one.
    const { items, files } = await withRegistryLock(buildNativeRegistry)
    console.log(`✅ Native registry: ${items} items, ${files} files`)
  }
}
