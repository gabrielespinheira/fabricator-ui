import type { IconData, IconElement } from "@fabricator-ui/icons"
import { renderUiSvg } from "@fabricator-ui/icons-static/svg"
import {
  type BrandIconData,
  getBrandArtworkViewBox,
  prefixGradientFills,
  renderGradientMarkup,
} from "@fabricator-ui/icons/brands"
import {
  type FileIconData,
  type FilePalette,
  renderFileSvg,
} from "@fabricator-ui/icons/files"

import {
  type GalleryEntry,
  type GallerySet,
  hasStrokeWidth,
  toComponentName,
} from "@/lib/icon-explorer"

import { DEFAULT_STROKE_WIDTH } from "./icon-query"

export const DEFAULT_SIZE = 24

const IMPORT_PATHS: Record<GallerySet, string> = {
  outline: "@fabricator-ui/icons",
  brands: "@fabricator-ui/icons/brands",
  animated: "@fabricator-ui/icons/animated",
  fill: "@fabricator-ui/icons/fill",
  duotone: "@fabricator-ui/icons/duotone",
  files: "@fabricator-ui/icons/files",
  emoji: "@fabricator-ui/icons/emoji",
}

/** One line on where an icon comes from, for its detail panel. */
export function getIconDescription(entry: GalleryEntry) {
  if (entry.set === "emoji") return `Fabricator’s “${entry.title}” emoji.`
  if (entry.set === "files")
    return "Fabricator’s colour icon for a file or folder. Product logos are trademarks of their owners."
  if (entry.set === "brands") return `${entry.title}, a trademark of its owner.`
  if (entry.set === "animated")
    return `Fabricator’s ${entry.name} icon, animated.`
  return `Fabricator’s ${entry.name} icon in ${entry.set}.`
}

/** Any emoji comes from one component, which takes the character. */
function getSnippetComponent(entry: GalleryEntry) {
  return entry.set === "emoji" ? "Emoji" : toComponentName(entry)
}

export function getImportLine(entry: GalleryEntry) {
  return `import { ${getSnippetComponent(entry)} } from "${IMPORT_PATHS[entry.set]}"`
}

/** What a set needs installed: only the animated icons use Motion. */
export function getPackages(set: GallerySet) {
  return set === "animated"
    ? ["@fabricator-ui/icons", "motion"]
    : ["@fabricator-ui/icons"]
}

export type SnippetOptions = {
  size: number
  strokeWidth: number
  brandColor: boolean
}

/** The JSX for an icon, with only the props that differ from the defaults. */
export function getJsxSnippet(
  entry: GalleryEntry,
  { size, strokeWidth, brandColor }: SnippetOptions
) {
  const props = [
    entry.set === "emoji" && `emoji="${entry.emoji}"`,
    size !== (entry.set === "files" ? 16 : DEFAULT_SIZE) && `size={${size}}`,
    hasStrokeWidth(entry.set) &&
      strokeWidth !== DEFAULT_STROKE_WIDTH &&
      `strokeWidth={${strokeWidth}}`,
    entry.set === "brands" && brandColor && 'color="brand"',
  ].filter(Boolean)
  return `<${[getSnippetComponent(entry), ...props].join(" ")} />`
}

export type PreviewIcon =
  | { set: "outline"; node: IconElement[]; opticalScale?: number }
  | { set: "fill"; data: IconData }
  | { set: "duotone"; data: IconData }
  | { set: "brands"; name: string; data: Omit<BrandIconData, "name"> }
  | { set: "files"; data: FileIconData; palette: FilePalette }

export type SvgOptions = SnippetOptions & {
  /** The paint for strokes and one-colour marks; currentColor when copying. */
  color: string
  scheme?: "light" | "dark"
}

function attributes(values: Record<string, string>) {
  return Object.entries(values)
    .map(([name, value]) => `${name}="${value}"`)
    .join(" ")
}

function shapes(node: IconElement[], replaceCurrentColor?: string) {
  return node
    .map(([tag, values]) => {
      const paint =
        replaceCurrentColor && values.fill === "currentColor"
          ? { ...values, fill: replaceCurrentColor }
          : values
      return `<${tag} ${attributes(paint)}/>`
    })
    .join("")
}

/** A standalone SVG of the icon as previewed, for copying and downloads. */
export function buildSvgMarkup(
  icon: PreviewIcon,
  { size, strokeWidth, color, brandColor, scheme = "light" }: SvgOptions
) {
  if (icon.set === "files")
    return renderFileSvg(icon.data, icon.palette, scheme, size)
  const box = {
    xmlns: "http://www.w3.org/2000/svg",
    width: String(size),
    height: String(size),
  }
  if (icon.set === "outline")
    return renderUiSvg(
      { name: "outline", node: icon.node, opticalScale: icon.opticalScale },
      { size, strokeWidth, color }
    )
  if (icon.set === "fill" || icon.set === "duotone")
    return renderUiSvg(icon.data, { size, strokeWidth, color })
  const { data } = icon
  const art = brandColor ? data.art : undefined
  const viewBox = getBrandArtworkViewBox(data, art)
  const brandFill = data.colors.inherit ? color : data.colors.light
  const fill = brandColor && !art ? brandFill : color
  // Ids carry the brand's name, so pasted marks never share a gradient.
  const prefix = `fab-${icon.name}-`
  const defs = renderGradientMarkup(art?.gradients, prefix)
  const node = prefixGradientFills(art?.node ?? data.node, defs ? prefix : "")
  return `<svg ${attributes({ ...box, viewBox, fill })}>${defs}${shapes(node)}</svg>`
}

/**
 * The SVG of an emoji on the page, for copying and downloads: `Emoji` loads
 * the drawing, so what it rendered is the only copy the gallery has.
 */
export function serializeEmoji(svg: SVGSVGElement, size: number) {
  const copy = svg.cloneNode(true) as SVGSVGElement
  for (const name of ["class", "role", "aria-label"]) copy.removeAttribute(name)
  copy.setAttribute("width", String(size))
  copy.setAttribute("height", String(size))
  return new XMLSerializer().serializeToString(copy)
}

export type PackageManager = "npm" | "pnpm" | "yarn" | "bun"

export function getInstallCommand(
  packageManager: PackageManager,
  packages: string[]
) {
  const command =
    packageManager === "npm" ? "npm install" : `${packageManager} add`
  return `${command} ${packages.join(" ")}`
}

/** The static shape data uses SVG attribute names; React wants camelCase (`fillRule`). */
export function toReactAttributes(node: IconElement[]): IconElement[] {
  return node.map(([tag, values]) => [
    tag,
    Object.fromEntries(
      Object.entries(values).map(([name, value]) => [
        name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()),
        value,
      ])
    ),
  ])
}
