import { getArtworkViewBox } from "./attributes.js"
import {
  type FileIconData,
  type FilePalette,
  resolveFilePaint,
} from "./files.js"

function attributes(values: Record<string, string>) {
  return Object.entries(values)
    .map(([key, value]) => `${key}="${value}"`)
    .join(" ")
}

/** Standalone SVGs resolve a scheme; omitted scheme keeps the theme variables. */
export function renderFileSvg(
  icon: FileIconData,
  palette: FilePalette,
  scheme?: "light" | "dark",
  size = 16
) {
  const node = scheme ? resolveFilePaint(icon.node, palette, scheme) : icon.node
  const shapes = node
    .map(([tag, values]) => `<${tag} ${attributes(values)}/>`)
    .join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${getArtworkViewBox(24, 24, icon.opticalScale)}" fill="none">${shapes}</svg>`
}
