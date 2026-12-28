// The registry's second copy of every Fabricator item: the same files, with
// icons imported from Fabricator's package. `scripts/build-registry.mts` writes
// it, and next.config.mjs serves it to projects whose registry entry carries
// the `icons` param.

//
// A third copy imports the icons that draw the theme's style, for package apps
// and for projects whose look picks Fill or Duotone (`icons=fabricator-themed`).

import {
  FABRICATOR_ICONS_PACKAGE,
  FABRICATOR_THEMED_ICONS_PACKAGE,
  LUCIDE_ICONS_PACKAGE,
} from "@/registry/fabricator"

type RegistryFile = { path: string; content?: string }

type RegistryDocument = {
  dependencies?: string[]
  files?: RegistryFile[]
  items?: RegistryDocument[]
  [key: string]: unknown
}

/** The icon pack's names and props are Lucide's, so only the path changes. */
export function toFabricatorIconsImports(code: string) {
  return code.replace(
    new RegExp(`(\\bfrom\\s*)(["'])${LUCIDE_ICONS_PACKAGE}\\2`, "g"),
    `$1$2${FABRICATOR_ICONS_PACKAGE}$2`
  )
}

/** `/themed` exports everything the root does, so only the path changes. */
export function toThemedIconsImports(code: string) {
  return code.replace(
    new RegExp(`(\\bfrom\\s*)(["'])${FABRICATOR_ICONS_PACKAGE}\\2`, "g"),
    `$1$2${FABRICATOR_THEMED_ICONS_PACKAGE}$2`
  )
}

export const NATIVE_ICONS_PACKAGE = "@fabricator-ui/icons-react-native"

const NATIVE_ICONS_IMPORT = new RegExp(
  `import\\s*\\{([^}]*)\\}\\s*from\\s*(["'])${NATIVE_ICONS_PACKAGE}\\2`,
  "g"
)

/**
 * Native code with its icons drawn in the theme's style. Metro keeps whole
 * modules, so each icon comes from its own: the `/themed` barrel would put
 * every drawing of every icon in the app. `modules` maps an export to its icon;
 * whatever isn't an icon stays on the root import.
 */
export function toThemedNativeIconsImports(
  code: string,
  modules: ReadonlyMap<string, string>
) {
  return code.replace(NATIVE_ICONS_IMPORT, (_, list: string, quote: string) => {
    const specifiers = list
      .split(",")
      .map((specifier) => specifier.trim())
      .filter(Boolean)
    const icons: string[] = []
    const rest: string[] = []
    for (const specifier of specifiers) {
      const [name = "", local = name] = specifier.split(/\s+as\s+/)
      const icon = modules.get(name)
      if (icon)
        icons.push(
          `import ${local} from ${quote}${NATIVE_ICONS_PACKAGE}/themed/${icon}${quote}`
        )
      else rest.push(specifier)
    }
    return [
      ...(rest.length > 0
        ? [
            `import { ${rest.join(", ")} } from ${quote}${NATIVE_ICONS_PACKAGE}${quote}`,
          ]
        : []),
      ...icons,
    ].join("\n")
  })
}

const SOURCE_FILE = /\.tsx?$/

/** One JSON file of the built registry, with `transform` applied to its code. */
export function mapDocumentSources<
  Document extends RegistryDocument | RegistryDocument[],
>(document: Document, transform: (code: string) => string): Document
export function mapDocumentSources(
  document: RegistryDocument | RegistryDocument[],
  transform: (code: string) => string
): RegistryDocument | RegistryDocument[] {
  if (Array.isArray(document))
    return document.map((item) => mapDocumentSources(item, transform))
  return {
    ...document,
    ...(document.files && {
      files: document.files.map((file) =>
        file.content && SOURCE_FILE.test(file.path)
          ? { ...file, content: transform(file.content) }
          : file
      ),
    }),
    ...(document.items && {
      items: mapDocumentSources(document.items, transform),
    }),
  }
}

/** `resolvePlaceholders` turns `IconPlaceholder` into Lucide imports. */
async function toFabricatorIconsItem(
  item: RegistryDocument,
  resolvePlaceholders: (code: string, file: string) => Promise<string>
): Promise<RegistryDocument> {
  const files = await Promise.all(
    (item.files ?? []).map(async (file) => {
      if (!file.content || !SOURCE_FILE.test(file.path)) return file
      const resolved = file.content.includes("IconPlaceholder")
        ? await resolvePlaceholders(file.content, file.path)
        : file.content
      return { ...file, content: toFabricatorIconsImports(resolved) }
    })
  )
  const importsIcons = files.some((file) =>
    file.content?.includes(`"${FABRICATOR_ICONS_PACKAGE}"`)
  )
  const dependencies = [
    ...new Set([
      ...(item.dependencies ?? []).map((dependency) =>
        dependency === LUCIDE_ICONS_PACKAGE
          ? FABRICATOR_ICONS_PACKAGE
          : dependency
      ),
      ...(importsIcons ? [FABRICATOR_ICONS_PACKAGE] : []),
    ]),
  ]
  const items =
    item.items &&
    (await Promise.all(
      item.items.map((each) => toFabricatorIconsItem(each, resolvePlaceholders))
    ))
  return {
    ...item,
    ...(item.files && { files }),
    ...(dependencies.length > 0 && { dependencies }),
    ...(items && { items }),
  }
}

/** One JSON file of the built registry: an item, a catalog, or a list of items. */
export async function toFabricatorIconsDocument(
  document: RegistryDocument[],
  resolvePlaceholders: (code: string, file: string) => Promise<string>
): Promise<RegistryDocument[]>
export async function toFabricatorIconsDocument(
  document: RegistryDocument,
  resolvePlaceholders: (code: string, file: string) => Promise<string>
): Promise<RegistryDocument>
export async function toFabricatorIconsDocument(
  document: RegistryDocument | RegistryDocument[],
  resolvePlaceholders: (code: string, file: string) => Promise<string>
) {
  return Array.isArray(document)
    ? Promise.all(
        document.map((item) => toFabricatorIconsItem(item, resolvePlaceholders))
      )
    : toFabricatorIconsItem(document, resolvePlaceholders)
}
