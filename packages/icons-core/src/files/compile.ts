/** Writes the Files drawings as the flat SVGs in `sources/files/icons/`. */
import { files } from "./drawings"
import { folders } from "./folders"
import { BACK_OPACITY, type FileDrawing } from "./frames"
import type { FileHue } from "./palette"
import type { Shape } from "./shape"

/** The room every drawing keeps from the edge of its grid. */
const MARGIN = 0.4

function contain({ hue, front, back, badge }: FileDrawing): FileDrawing {
  const all = [front, back, badge].filter((shape) => shape !== undefined)
  const { x, y, width, height } = all[0]!.add(...all.slice(1)).bounds
  const room = 24 - MARGIN * 2
  const inside =
    x >= MARGIN &&
    y >= MARGIN &&
    x + width <= 24 - MARGIN &&
    y + height <= 24 - MARGIN
  if (inside) return { hue, front, back, badge }
  const scale = Math.min(1, room / width, room / height)
  const place = (shape: Shape) =>
    shape.transform(
      scale,
      0,
      0,
      scale,
      12 - (x + width / 2) * scale,
      12 - (y + height / 2) * scale
    )
  return {
    hue,
    front: place(front),
    ...(back && { back: place(back) }),
    ...(badge && { badge: place(badge) }),
  }
}

function pathMarkup(shape: Shape, hue: FileHue, opacity?: number) {
  const d = shape.toString()
  const holes = d.indexOf("M", 1) > 0
  return `  <path data-hue="${hue}"${opacity ? ` fill-opacity="${opacity}"` : ""}${holes ? ' fill-rule="evenodd"' : ""} d="${d}"/>\n`
}

/** Icon name to SVG source, for the whole set. */
export function compileFileIcons() {
  return new Map(
    Object.entries({ ...files, ...folders })
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, drawing]) => {
        // Folders keep the frame's own place, so a tree of them lines up.
        const { hue, front, back, badge } = name.includes("folder")
          ? drawing
          : contain(drawing)
        return [
          name,
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">\n${[
            back && pathMarkup(back, hue, BACK_OPACITY),
            pathMarkup(front, hue),
            badge && pathMarkup(badge, "gray"),
          ]
            .filter(Boolean)
            .join("")}</svg>\n`,
        ]
      })
  )
}
