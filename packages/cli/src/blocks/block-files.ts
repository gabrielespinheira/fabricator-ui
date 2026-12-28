// A registry block as an app's own code: every file under blocks/<name>/,
// importing its siblings by path and everything else from the component package
// or the project's aliases.

import path from "node:path"
import { toPackageImports } from "@fabricator-ui/setup"
import {
  iconLibraries,
  type IconLibraryName,
  parseUsageTemplate,
} from "@fabricator-ui/setup/icons"
import { z } from "zod"

import type { ComponentsJson } from "../utils/config"
import { NAMESPACE, THEMED_ICONS } from "../utils/names"
import { DEFAULT_STYLE, fabricatorItemUrl } from "../utils/urls"

const blockItem = z.object({
  name: z.string(),
  type: z.string(),
  dependencies: z.array(z.string()).optional(),
  registryDependencies: z.array(z.string()).optional(),
  files: z.array(
    z.object({
      path: z.string(),
      content: z.string(),
      target: z.string().optional(),
    })
  ),
})
export type BlockItem = z.infer<typeof blockItem>

/**
 * `iconLibrary` is `fabricator`, the themed copy of it, or a library the
 * placeholders are filled in with here. Native items always draw Fabricator's.
 */
export function getBlockUrl(
  baseUrl: string,
  name: string,
  { isNative = false, iconLibrary = "fabricator" } = {}
) {
  const url = isNative
    ? `${baseUrl}/r/fabricator/native/${name}.json`
    : fabricatorItemUrl(baseUrl, DEFAULT_STYLE, name)
  if (iconLibrary === THEMED_ICONS) return `${url}?icons=${THEMED_ICONS}`
  return iconLibrary === "fabricator" && !isNative
    ? `${url}?icons=fabricator`
    : url
}

export async function fetchBlock(
  baseUrl: string,
  name: string,
  options: { isNative?: boolean; iconLibrary?: string } = {}
) {
  const response = await fetch(getBlockUrl(baseUrl, name, options), {
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok)
    throw new Error(`Could not load ${name} (${response.status}).`)
  const item = blockItem.parse(await response.json())
  if (item.type !== "registry:block") throw new Error(`${name} isn't a block.`)
  return item
}

/** Where the block opens, from its page: `app/settings/billing/page.tsx`. */
export function getBlockRoute(item: BlockItem) {
  const target = item.files.find(({ target }) => target)?.target
  return target
    ? target.replace(/^app/, "").replace(/\/page\.tsx$/, "")
    : undefined
}

/** `registry/base-fabricator/blocks/mail-01/lib/x.ts` → `lib/x.ts`. */
function getLocalPath(file: string, name: string) {
  const inRegistry = file.replace(/^registry\/[^/]+\//, "")
  const folder = `blocks/${name}/`
  return inRegistry.startsWith(folder)
    ? inRegistry.slice(folder.length)
    : inRegistry.replace(/^blocks\//, "")
}

const withoutExtension = (file: string) => file.replace(/\.tsx?$/, "")

export function relativeImport(fromFile: string, toFile: string) {
  const relative = path.posix.relative(
    path.posix.dirname(fromFile),
    withoutExtension(toFile)
  )
  return relative.startsWith(".") ? relative : `./${relative}`
}

export type BlockImports =
  | { kind: "package"; packageName: string }
  | {
      kind: "source"
      aliases: Record<"ui" | "components" | "hooks" | "lib", string>
      iconLibrary: string
    }

const REGISTRY_IMPORT = /(["'])@\/registry\/[a-z-]+\/([^"']+)\1/g

/** An app that checks for unused names refuses an import only JSX once needed. */
function withoutUnusedReact(source: string) {
  return /\bReact\./.test(source)
    ? source
    : source.replace(/^import \* as React from "react"\n\n?/m, "")
}

/** The block's files, as paths inside blocks/<name>/. */
export function toBlockFiles(item: BlockItem, imports: BlockImports) {
  const files = item.files.map((file) => ({
    path: getLocalPath(file.path, item.name),
    module: withoutExtension(file.path.replace(/^registry\/[^/]+\//, "")),
    content: withoutUnusedReact(file.content),
  }))
  const local = new Map(files.map((file) => [file.module, file.path]))
  return files.map((file) => {
    const content = file.content.replace(
      REGISTRY_IMPORT,
      (match, quote: string, module: string) => {
        const target = local.get(module)
        if (target)
          return `${quote}${relativeImport(file.path, target)}${quote}`
        if (imports.kind === "package") return match
        const [folder, ...rest] = module.split("/")
        const alias = Reflect.get(imports.aliases, folder ?? "")
        if (typeof alias !== "string")
          throw new Error(`${item.name} imports ${match}, which has no alias.`)
        return `${quote}${[alias, ...rest].join("/")}${quote}`
      }
    )
    return {
      path: file.path,
      content:
        imports.kind === "package"
          ? toPackageImports(content, imports.packageName)
          : fillIcons(content, imports.iconLibrary),
    }
  })
}

const PLACEHOLDER_IMPORT =
  /import \{ IconPlaceholder \} from ["'][^"']*icon-placeholder["'];?\n?/
const PLACEHOLDER = /<IconPlaceholder\b([^>]*?)(\/?)>/g
const LIBRARY_ATTRIBUTES =
  /\s*\b(?:lucide|tabler|hugeicons|phosphor|remixicon)="[^"]*"/g

/** Draws each `<IconPlaceholder lucide="X" …>` with the project's library. */
export function fillIcons(source: string, iconLibrary: string) {
  if (!source.includes("<IconPlaceholder")) return source
  const library = Object.hasOwn(iconLibraries, iconLibrary)
    ? iconLibraries[iconLibrary as IconLibraryName]
    : undefined
  if (!library) throw new Error(`Unknown icon library "${iconLibrary}".`)
  const usage = parseUsageTemplate(library.usage)
  const names = new Set<string>()
  const body = source.replace(PLACEHOLDER, (tag, attributes: string, end) => {
    const icon = new RegExp(`\\b${iconLibrary}="([^"]+)"`).exec(attributes)?.[1]
    if (!icon) throw new Error(`No ${iconLibrary} icon for ${tag}`)
    names.add(icon)
    const own = attributes.replace(LIBRARY_ATTRIBUTES, "").trimEnd()
    if (!usage.iconAttribute) return `<${icon}${own}${end ? " /" : ""}>`
    const defaults = Object.entries(usage.attributes)
      .filter(([name]) => !new RegExp(`\\b${name}=`).test(own))
      .map(([name, value]) => ` ${name}=${value}`)
      .join("")
    return `<${usage.componentName} ${usage.iconAttribute}={${icon}}${defaults}${own}${end ? " /" : ""}>`
  })
  const imported = library.import.replaceAll("ICON", [...names].join(", "))
  return body.replace(PLACEHOLDER_IMPORT, `${imported.trim()}\n`)
}

// components.json has no name for Fabricator Icons: the registry's params ask.
const fabricatorIcons = z.object({
  params: z.object({ icons: z.enum(["fabricator", THEMED_ICONS]) }),
})

const aliasesSchema = z.object({
  ui: z.string().optional(),
  components: z.string().optional(),
  hooks: z.string().optional(),
  lib: z.string().optional(),
})

/** How a copy-in project imports, from its components.json. */
export function getSourceImports(config: ComponentsJson): BlockImports {
  const aliases = aliasesSchema.safeParse(config.aliases).data ?? {}
  const components = aliases.components ?? "@/components"
  const registry = fabricatorIcons.safeParse(config.registries?.[NAMESPACE])
  return {
    kind: "source",
    aliases: {
      components,
      ui: aliases.ui ?? `${components}/ui`,
      hooks: aliases.hooks ?? "@/hooks",
      lib: aliases.lib ?? "@/lib",
    },
    iconLibrary: registry.success
      ? registry.data.params.icons
      : typeof config.iconLibrary === "string"
        ? config.iconLibrary
        : "lucide",
  }
}
