/**
 * bun run --cwd packages/icons-core files [--sheet [names...]]
 *
 * Compiles the Files drawings in `src/files/` to `sources/files/icons/`.
 * With --sheet it also renders a review sheet at 14, 16, 20, 24 and 48px on
 * light and dark: the named icons, or the whole set.
 */
import fs from "node:fs"
import path from "node:path"
import { Resvg } from "@resvg/resvg-js"

import { loadFileIcons } from "../src/file-icons"
import { compileFileIcons } from "../src/files/compile"
import { FILE_SOURCES, PACKAGE_ROOT } from "../src/paths"
import { renderFileSvg } from "../src/runtime/file-svg"

const icons = compileFileIcons()
const directory = path.join(FILE_SOURCES, "icons")
fs.mkdirSync(directory, { recursive: true })
for (const file of fs.readdirSync(directory))
  if (!icons.has(path.basename(file, ".svg")))
    fs.rmSync(path.join(directory, file))
for (const [name, svg] of icons)
  fs.writeFileSync(path.join(directory, `${name}.svg`), svg)
console.log(`Files: ${icons.size} icons`)

const args = process.argv.slice(2)
if (args[0] === "--sheet") writeSheet(args.slice(1))

function writeSheet(names: string[]) {
  const pack = loadFileIcons()
  const shown = pack.icons.filter(
    ({ name }) =>
      names.length === 0 ||
      names.includes(name) ||
      names.includes(name.replace(/^file-/, ""))
  )
  if (shown.length === 0) throw new Error("No Files icon has that name")
  const sizes = [14, 16, 20, 24, 48]
  const [cell, row, columns] = [272, 64, Math.min(4, shown.length)]
  const height = Math.ceil(shown.length / columns) * row
  const panels = (["light", "dark"] as const).map((scheme, panel) => {
    const top = panel * height
    const [paper, ink] =
      scheme === "light" ? ["#fafafa", "#525252"] : ["#171717", "#a3a3a3"]
    const cells = shown.map((icon, index) => {
      const x = (index % columns) * cell + 10
      const y = top + Math.floor(index / columns) * row + 6
      let left = x
      const drawings = sizes.map((size) => {
        const svg = renderFileSvg(icon, pack.palette, scheme, size).replace(
          "<svg ",
          `<svg x="${left}" y="${y + (48 - size) / 2}" `
        )
        left += size + 8
        return svg
      })
      return `${drawings.join("")}<text x="${left}" y="${y + 28}" font-family="sans-serif" font-size="9" fill="${ink}">${icon.name.replace(/^file-/, "")}</text>`
    })
    return `<rect y="${top}" width="${columns * cell}" height="${height}" fill="${paper}"/>${cells.join("")}`
  })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${columns * cell}" height="${height * 2}">${panels.join("")}</svg>`
  const out = path.join(PACKAGE_ROOT, ".tmp-sheet", "files.png")
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(
    out,
    new Resvg(svg, {
      fitTo: { mode: "zoom", value: 2 },
      font: { loadSystemFonts: true },
    })
      .render()
      .asPng()
  )
  console.log(out)
}
