import fs from "node:fs"
import path from "node:path"
import { z } from "zod"

import { FILE_PALETTE } from "./files/palette"
import { getArtworkScale, measureIconFootprint } from "./icon-footprint"
import { FILE_SOURCES } from "./paths"
import { renderFileSvg } from "./runtime/file-svg"
import type { FileIconData, FilePalette } from "./runtime/files"
import { readJson } from "./schemas"
import { parseSvg } from "./svg"
import type { IconElement } from "./types"

export const fileMetadataSchema = z.object({
  fileNames: z.record(z.string(), z.string()),
  fileExtensions: z.record(z.string(), z.string()),
  folderNames: z.record(z.string(), z.string()),
})

export class FileIconSourceError extends Error {
  override name = "FileIconSourceError"
}

/** Turns each shape's hue into the theme paint a project can override. */
export function transformFileSvg(
  source: string,
  palette: FilePalette
): IconElement[] {
  const { attributes, node } = parseSvg(source)
  if (attributes.viewBox !== "0 0 24 24")
    throw new FileIconSourceError("File icons must use the 24 × 24 grid")
  return node.map(([tag, { "data-hue": hue, ...rest }]) => {
    const colors = hue ? palette[hue] : undefined
    if (!hue || !colors)
      throw new FileIconSourceError(`Unknown file icon hue ${hue}`)
    if (rest.fill || rest.stroke || rest.mask || rest.style)
      throw new FileIconSourceError("A hue is the only paint a file icon has")
    return [
      tag,
      {
        fill: `var(--file-icon-${hue}, light-dark(${colors.light}, ${colors.dark}))`,
        ...rest,
      },
    ]
  })
}

export function loadFileIcons() {
  const metadata = readJson(
    path.join(FILE_SOURCES, "metadata.json"),
    fileMetadataSchema
  )
  const palette: FilePalette = FILE_PALETTE
  const icons: FileIconData[] = fs
    .readdirSync(path.join(FILE_SOURCES, "icons"))
    .filter((file) => file.endsWith(".svg"))
    .sort()
    .map((file) => {
      const icon = {
        name: file.slice(0, -4),
        node: transformFileSvg(
          fs.readFileSync(path.join(FILE_SOURCES, "icons", file), "utf8"),
          palette
        ),
      }
      // Folders share one frame, so a tree of them lines up.
      if (icon.name.includes("folder")) return icon
      const opticalScale = getArtworkScale(
        measureIconFootprint(renderFileSvg(icon, palette, "dark", 96)),
        { preserveSmall: false }
      )
      return { ...icon, ...(opticalScale !== 1 && { opticalScale }) }
    })
  const names = new Set(icons.map((icon) => icon.name))
  for (const name of [
    "default-file",
    "default-folder",
    "default-folder-open",
    ...Object.values(metadata.fileNames),
    ...Object.values(metadata.fileExtensions),
    ...Object.values(metadata.folderNames),
  ]) {
    if (!names.has(name))
      throw new FileIconSourceError(`Missing file artwork: ${name}`)
  }
  for (const name of Object.values(metadata.folderNames)) {
    if (!names.has(`${name}-open`))
      throw new FileIconSourceError(`Missing expanded folder artwork: ${name}`)
  }
  return { icons, palette, ...metadata }
}
