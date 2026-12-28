import { loadBrands } from "./brands"
import { loadEmojis } from "./emoji"
import { buildEmojiComponentSources } from "./emoji-component-sources"
import { buildFileComponentSources } from "./file-component-sources"
import { loadFileIcons } from "./file-icons"
import { getArchetype } from "./motion/archetypes"
import { compileIconMotion, compileRig, hasOwnAnimation } from "./motion/index"
import { getExportNames } from "./names"
import { readCategoryTitles } from "./outline"
import {
  readRuntimeFiles,
  toCamelCaseAttributes,
  withGeneratedHeader,
} from "./output"
import { getArtworkViewBox, getBrandArtworkViewBox } from "./runtime/attributes"
import { renderGradientMarkup } from "./runtime/gradients"
import type {
  AnimatedCatalogEntry,
  AnimatedElement,
  AnimatedRig,
  BrandCatalogEntry,
  EmojiCatalogEntry,
  IconMotion,
  IconWeight,
  OutlineCatalogEntry,
} from "./runtime/types"
import { renderSvgInline } from "./svg"
import type { BrandIcon, BrandIconData, IconData, OutlineIcon } from "./types"
import {
  getUiIconData,
  loadUiIcons,
  UI_STROKE_WIDTH,
  type UiIcon,
} from "./ui-icons"
import { OUTLINE_ROOT_ATTRIBUTES } from "./validate"

const SITE = "https://fabricator.sharphaw.com/icons"

const PREVIEW_STYLE = "background-color: #fff; border-radius: 2px"

function preview(icon: UiIcon) {
  const svg = renderSvgInline(
    {
      ...OUTLINE_ROOT_ATTRIBUTES,
      viewBox: getArtworkViewBox(24, 24, icon.opticalScales.outline),
      "stroke-width": String(UI_STROKE_WIDTH),
      stroke: "#000",
      style: PREVIEW_STYLE,
    },
    icon.node
  )
  return Buffer.from(svg).toString("base64")
}

function brandPreview(brand: BrandIcon) {
  const svg = brand.art
    ? renderSvgInline(
        {
          xmlns: "http://www.w3.org/2000/svg",
          width: "24",
          height: "24",
          viewBox: getBrandArtworkViewBox(brand, brand.art),
          style: PREVIEW_STYLE,
        },
        brand.art.node
      ).replace(">", `>${renderGradientMarkup(brand.art.gradients)}`)
    : renderSvgInline(
        {
          xmlns: "http://www.w3.org/2000/svg",
          width: "24",
          height: "24",
          viewBox: getBrandArtworkViewBox(brand),
          fill: brand.colors.inherit ? "#000" : brand.hex,
          style: PREVIEW_STYLE,
        },
        brand.node
      )
  return Buffer.from(svg).toString("base64")
}

function brandModule(brand: BrandIcon) {
  const [componentName] = getExportNames(brand.name)
  const data: BrandIconData = {
    name: brand.name,
    node: toCamelCaseAttributes(brand.node),
    ...(brand.art && {
      art: { ...brand.art, node: toCamelCaseAttributes(brand.art.node) },
    }),
    colors: brand.colors,
    ...(brand.scale !== undefined && { scale: brand.scale }),
    ...(brand.opticalScale !== undefined && {
      opticalScale: brand.opticalScale,
    }),
  }
  return withGeneratedHeader(`import { createBrandIcon } from "../../brand-icon.js"
import type { BrandIconData } from "../runtime/types.js"

export const brandData: BrandIconData = ${JSON.stringify(data)}

/**
 * ${brand.title} mark. ${brand.title} is a trademark of its owner; check its guidelines before use${brand.guidelines ? `: ${brand.guidelines}` : "."}
 *
 * @preview ![${brand.name}](data:image/svg+xml;base64,${brandPreview(brand)})
 * @see ${SITE}?set=brands&icon=${brand.name}
 */
const ${componentName} = createBrandIcon(brandData)

export default ${componentName}
`)
}

function brandBarrel(brands: BrandIcon[]) {
  const lines = brands.map((brand) => {
    const specifiers = getExportNames(brand.name)
      .map((exportName) => `default as ${exportName}`)
      .join(", ")
    return `export { ${specifiers} } from "./brands/${brand.name}.js"`
  })
  return withGeneratedHeader(`${lines.join("\n")}\n`)
}

function dynamicImports(icons: OutlineIcon[], brands: BrandIcon[]) {
  const outline = icons.flatMap((icon) =>
    [icon.name, ...icon.aliases.map((alias) => alias.name)].map(
      (name) =>
        `  ${JSON.stringify(name)}: () => import("./icons/${icon.name}.js"),`
    )
  )
  const brand = brands.flatMap((mark) =>
    [mark.name, ...mark.aliases].map(
      (name) =>
        `  ${JSON.stringify(name)}: () => import("./brands/${mark.name}.js"),`
    )
  )
  return withGeneratedHeader(`import type { BrandIconComponent } from "../brand-icon.js"
import type { IconComponent } from "../icon.js"

export const outlineImports: Record<string, () => Promise<{ default: IconComponent }>> = {
${outline.join("\n")}
}

export const brandImports: Record<string, () => Promise<{ default: BrandIconComponent }>> = {
${brand.join("\n")}
}
`)
}

function animatedBarrel(icons: OutlineIcon[]) {
  const lines = icons.map(({ name, aliases }) => {
    const [component, ...others] = [
      name,
      ...aliases.map((alias) => alias.name),
    ].flatMap(getExportNames)
    const specifiers = [
      component,
      ...new Set(others.filter((other) => other !== component)),
    ].map((exportName) =>
      exportName === component ? exportName : `${component} as ${exportName}`
    )
    return `export { ${specifiers.join(", ")} } from "./animated/${name}.js"`
  })
  return withGeneratedHeader(`${lines.join("\n")}\n`)
}

function catalogData(icons: UiIcon[], brands: BrandIcon[], animated: boolean) {
  const outline = icons.map((icon): OutlineCatalogEntry => ({
    name: icon.name,
    set: "outline",
    aliases: icon.aliases.map((alias) => alias.name),
    categories: icon.categories,
    tags: icon.tags,
  }))
  const brand: BrandCatalogEntry[] = brands.map((mark) => ({
    name: mark.name,
    set: "brands",
    title: mark.title,
    group: mark.group,
    aliases: mark.aliases,
    tags: mark.tags,
    hex: mark.hex,
    source: mark.source,
    license: mark.license,
    ...(mark.guidelines && { guidelines: mark.guidelines }),
    ...(mark.artSource && { artSource: mark.artSource }),
    ...(mark.credit && { credit: mark.credit }),
  }))
  const moving: AnimatedCatalogEntry[] = animated
    ? icons.map(({ name, aliases, categories, tags, motion }) => ({
        name,
        aliases: aliases.map((alias) => alias.name),
        categories,
        tags,
        motion,
        set: "animated",
      }))
    : []
  const {
    icons: fileIcons,
    fileNames,
    fileExtensions,
    folderNames,
  } = loadFileIcons()
  const fileEntries = fileIcons.map(({ name }) => ({
    name,
    set: "files",
    aliases: [],
    categories: [name.includes("folder") ? "folders" : "files"],
    tags: [
      ...Object.entries(fileNames),
      ...Object.entries(fileExtensions),
      ...Object.entries(folderNames),
    ]
      .filter(([, id]) => id === name || `${id}-open` === name)
      .map(([association]) => association),
  }))
  const emoji = loadEmojis().map(
    ({ name, emoji, title, group, keywords }): EmojiCatalogEntry => ({
      name,
      set: "emoji",
      emoji,
      title,
      group,
      tags: keywords,
    })
  )
  return withGeneratedHeader(`import type { AnimatedCatalogEntry, BrandCatalogEntry, EmojiCatalogEntry, FileCatalogEntry, IconCategory, OutlineCatalogEntry } from "./runtime/types.js"

export const outlineCategories: IconCategory[] = ${JSON.stringify(readCategoryTitles())}

export const outlineCatalog: OutlineCatalogEntry[] = ${JSON.stringify(outline)}

export const brandCatalog: BrandCatalogEntry[] = ${JSON.stringify(brand)}

export const animatedCatalog: AnimatedCatalogEntry[] = ${JSON.stringify(moving)}

export const fileCatalog: FileCatalogEntry[] = ${JSON.stringify(fileEntries)}

export const emojiCatalog: EmojiCatalogEntry[] = ${JSON.stringify(emoji)}
`)
}

function iconModule(icon: UiIcon) {
  const [componentName] = getExportNames(icon.name)
  const data: IconData = {
    ...getUiIconData(icon),
    strokeWidth: UI_STROKE_WIDTH,
    node: toCamelCaseAttributes(icon.node),
  }
  const origin = `Fabricator’s \`${icon.name}\``
  return withGeneratedHeader(`import { createIcon } from "../../create-icon.js"
import type { IconData } from "../runtime/types.js"

export const iconData: IconData = ${JSON.stringify(data)}

/**
 * ${origin} icon.
 *
 * @preview ![${icon.name}](data:image/svg+xml;base64,${preview(icon)})
 * @see ${SITE}?icon=${icon.name}
 */
const ${componentName} = createIcon(iconData)

export default ${componentName}
`)
}

function weightBarrel(icons: OutlineIcon[], folder: string) {
  const seen = new Map<string, string>()
  const lines = icons.map((icon) => {
    const names = [
      ...new Set(
        [icon.name, ...icon.aliases.map((alias) => alias.name)].flatMap(
          getExportNames
        )
      ),
    ]
    for (const exportName of names) {
      const owner = seen.get(exportName)
      if (owner)
        throw new Error(
          `Export ${exportName} is claimed by ${owner} and ${icon.name}`
        )
      seen.set(exportName, icon.name)
    }
    const specifiers = names
      .map((exportName) => `default as ${exportName}`)
      .join(", ")
    return `export { ${specifiers} } from "./${folder}/${icon.name}.js"`
  })
  return withGeneratedHeader(`${lines.join("\n")}\n`)
}

function weightModule(icon: UiIcon, weight: "fill" | "duotone") {
  const shapes = getUiIconData(icon, weight)
  const data: IconData = {
    ...shapes,
    node: toCamelCaseAttributes(shapes.node),
    ...(shapes.cutout && { cutout: toCamelCaseAttributes(shapes.cutout) }),
    ...(shapes.secondary && {
      secondary: toCamelCaseAttributes(shapes.secondary),
    }),
  }
  return withGeneratedHeader(`import { createIcon } from "../../create-icon.js"
import type { IconData } from "../runtime/types.js"

export const iconData: IconData = ${JSON.stringify(data)}

/** @see ${SITE}?set=${weight}&icon=${icon.name} */
export default createIcon(iconData)
`)
}

/** A line and nothing else: no face to fill, no detail cut out of one. */
function isLineWork(node: UiIcon["node"]) {
  return node.every(([, { stroke, fill }]) => stroke && fill === "none")
}

/** The shape alone, without the paint each set writes on it. */
function toGeometry(node: UiIcon["node"]) {
  return JSON.stringify(
    node.map(([tag, { stroke: _stroke, fill: _fill, ...shape }]) => [
      tag,
      shape,
    ])
  )
}

/**
 * Whether Outline, Fill and Duotone draw the same thing, as they do for a
 * chevron, a check or a cross: line work with no face to fill.
 */
export function isSameInEveryStyle(icon: UiIcon) {
  const { fill, duotone, opticalScales } = icon
  return (
    fill.cutout.length === 0 &&
    isLineWork(fill.node) &&
    isLineWork(duotone.secondary) &&
    opticalScales.fill === opticalScales.outline &&
    toGeometry(fill.node) === toGeometry(icon.node)
  )
}

/**
 * The icon that draws the theme's style. Duotone's lines are the outline's, so
 * its data holds both; the fill is the only other drawing it needs.
 */
function themedModule(icon: UiIcon) {
  if (isSameInEveryStyle(icon)) {
    return withGeneratedHeader(`import { createThemedIcon } from "../../create-themed-icon.js"
import { iconData } from "../icons/${icon.name}.js"

export default createThemedIcon(iconData)
`)
  }
  return withGeneratedHeader(`import { createThemedIcon } from "../../create-themed-icon.js"
import { iconData as duotone } from "../duotone/${icon.name}.js"
import { iconData as fill } from "../fill/${icon.name}.js"

export default createThemedIcon(duotone, fill)
`)
}

/** `stroke-width` → `strokeWidth`, keeping the part each shape belongs to. */
function toAnimatedElements(node: AnimatedElement[]): AnimatedElement[] {
  return node.map(([tag, attributes, part]) => {
    const camel = toCamelCaseAttributes([[tag, attributes]])[0]![1]
    return part === undefined ? [tag, camel] : [tag, camel, part]
  })
}

const WEIGHTS: readonly IconWeight[] = ["outline", "fill", "duotone"]

function animatedModule(icon: UiIcon, icons: ReadonlyMap<string, UiIcon>) {
  if (icon.motion === "sidebar-toggle") {
    return withGeneratedHeader(`"use client"

export { SidebarToggleIcon } from "../../sidebar-toggle.js"
`)
  }
  const [componentName] = getExportNames(icon.name)
  if (icon.motion === "panel-left" || icon.motion === "panel-right") {
    return withGeneratedHeader(`"use client"

import { createAnimatedPanelIcon } from "../../animated-panel.js"
import { iconData as outline } from "../icons/${icon.name}.js"
import { iconData as fill } from "../fill/${icon.name}.js"
import { iconData as duotone } from "../duotone/${icon.name}.js"

export const ${componentName} = createAnimatedPanelIcon({ outline, fill, duotone }, ${JSON.stringify(icon.motion === "panel-left" ? "left" : "right")})
`)
  }
  const { rig, drawings } = compileIconMotion(icon, icons)
  const choreography = JSON.stringify(rig)
  if (!drawings) {
    // Every part moves the whole drawing: the static data is all it needs.
    return withGeneratedHeader(`"use client"

import { createAnimatedIcon } from "../../create-animated-icon.js"
import { iconData as outline } from "../icons/${icon.name}.js"
import { iconData as fill } from "../fill/${icon.name}.js"
import { iconData as duotone } from "../duotone/${icon.name}.js"

export const ${componentName} = createAnimatedIcon({ outline, fill, duotone }, ${choreography})
`)
  }
  // Parts split the drawing, so each weight is written out here, split.
  const nodes = new Map<string, string>()
  const weights = WEIGHTS.map((weight) => {
    const { name, opticalScale, paint } = getUiIconData(icon, weight)
    const split = drawings[weight]
    const node = JSON.stringify(toAnimatedElements(split.node))
    if (!nodes.has(node)) nodes.set(node, `node${nodes.size || ""}`)
    const fields = [
      `name: ${JSON.stringify(name)}`,
      weight === "outline" && `strokeWidth: ${UI_STROKE_WIDTH}`,
      opticalScale !== undefined && `opticalScale: ${opticalScale}`,
      paint && `paint: ${JSON.stringify(paint)}`,
      `node: ${nodes.get(node)}`,
      split.cutout &&
        `cutout: ${JSON.stringify(toAnimatedElements(split.cutout))}`,
      split.secondary &&
        `secondary: ${JSON.stringify(toAnimatedElements(split.secondary))}`,
    ].filter(Boolean)
    return `${weight}: { ${fields.join(", ")} }`
  })
  const constants = [...nodes]
    .map(([node, name]) => `const ${name}: AnimatedElement[] = ${node}`)
    .join("\n")
  return withGeneratedHeader(`"use client"

import { createAnimatedIcon } from "../../create-animated-icon.js"
import type { AnimatedElement } from "../runtime/types.js"

${constants}

export const ${componentName} = createAnimatedIcon({ ${weights.join(", ")} }, ${choreography})
`)
}

function animatedImports(icons: UiIcon[]) {
  const lines = icons.map((icon) => {
    const [componentName] = getExportNames(icon.name)
    const exported =
      icon.motion === "sidebar-toggle" ? "SidebarToggleIcon" : componentName
    return `  ${JSON.stringify(icon.name)}: () => import("./animated/${icon.name}.js").then((module) => module.${exported}),`
  })
  return withGeneratedHeader(`import type { AnimatedIconComponent } from "../animated-preview.js"

/** Each animated icon's component, loaded on demand: for galleries of every icon. */
export const animatedImports: Record<string, () => Promise<AnimatedIconComponent>> = {
${lines.join("\n")}
}
`)
}

/** Whole-icon rigs by kind of motion, for `AnimatedArtworkIcon`'s `recipe`. */
function animatedRecipes(icons: UiIcon[]) {
  const box: UiIcon["node"] = [
    ["rect", { x: "2", y: "2", width: "20", height: "20" }],
  ]
  const recipes = [...new Set(icons.map((icon) => icon.motion))]
    .filter((motion) => !hasOwnAnimation({ motion }))
    .sort()
  const rigs = Object.fromEntries(
    recipes.map((motion): [IconMotion, AnimatedRig] => [
      motion,
      compileRig(
        {
          name: motion,
          outline: box,
          weights: {
            outline: { node: box },
            fill: { node: box },
            duotone: { node: box },
          },
        },
        getArchetype(motion, "")
      ).rig,
    ])
  )
  return withGeneratedHeader(`import type { AnimatedRig, IconMotion } from "./runtime/types.js"

export const recipeRigs: Partial<Record<IconMotion, AnimatedRig>> = ${JSON.stringify(rigs)}
`)
}

export type ComponentSourceOptions = {
  /**
   * Lazy-import maps for DynamicIcon, Emoji and FileTypeIcon's rarer icons.
   * Without them, a native bundle holds every emoji.
   */
  dynamic: boolean
  /** The catalog of names, tags and provenance. */
  catalog: boolean
  /** The Motion-animated icons, which only web targets can run. */
  animated?: boolean
}

/**
 * The generated sources a component package compiles: one module per icon
 * and brand, the barrels, and the shared runtime. Each package supplies its
 * own create-icon.ts, create-themed-icon.ts, brand-icon.ts, file-icon.ts and
 * create-emoji.ts, which the modules import.
 */
export function buildComponentSources({
  dynamic,
  catalog,
  animated,
}: ComponentSourceOptions) {
  const icons = loadUiIcons()
  const brands = loadBrands()
  const duotone = icons.map((icon) => icon.duotone)
  const files = new Map<string, string>()
  for (const [name, source] of buildFileComponentSources({ dynamic }))
    files.set(name, source)
  for (const [name, source] of buildEmojiComponentSources({
    lazy: dynamic,
  }))
    files.set(name, source)
  for (const [file, content] of readRuntimeFiles())
    files.set(`runtime/${file}`, content)
  for (const icon of icons) files.set(`icons/${icon.name}.ts`, iconModule(icon))
  for (const brand of brands)
    files.set(`brands/${brand.name}.ts`, brandModule(brand))
  files.set("outline.ts", weightBarrel(icons, "icons"))
  for (const weight of ["fill", "duotone"] as const) {
    for (const icon of icons)
      files.set(`${weight}/${icon.name}.ts`, weightModule(icon, weight))
    files.set(`${weight}.ts`, weightBarrel(icons, weight))
  }
  for (const icon of icons)
    files.set(`themed/${icon.name}.ts`, themedModule(icon))
  files.set("themed.ts", weightBarrel(icons, "themed"))
  files.set("brands.ts", brandBarrel(brands))
  if (animated) {
    const byName = new Map(icons.map((icon) => [icon.name, icon]))
    for (const icon of icons)
      files.set(`animated/${icon.name}.tsx`, animatedModule(icon, byName))
    files.set("animated.ts", animatedBarrel(icons))
    files.set("animated-imports.ts", animatedImports(icons))
    files.set("animated-recipes.ts", animatedRecipes(icons))
  }
  if (dynamic) files.set("dynamic-imports.ts", dynamicImports(icons, brands))
  if (catalog)
    files.set("catalog-data.ts", catalogData(icons, brands, Boolean(animated)))
  return { files, icons, brands, duotone, animated: animated ? icons : [] }
}
