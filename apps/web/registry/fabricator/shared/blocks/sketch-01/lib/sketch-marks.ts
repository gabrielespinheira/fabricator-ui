import {
  drawByHand,
  type SketchFill,
  sketchLook,
} from "@/registry/bases/__base__/lib/canvas-sketch-look"
import {
  type ArrowDash,
  type PenWidth,
} from "@/registry/bases/__base__/lib/canvas-whiteboard-model"

// The style panel's own pictures. The hand that draws the sketch draws them
// too, so a choice looks like what it does.

/** The box they're drawn in. A small one would hold two lines of hatching. */
export const MARK_SIZE = 44

const BOX = "M5 5L39 5L39 39L5 39Z"

const STROKES: Record<PenWidth, number> = { thin: 2.5, medium: 4.5, thick: 8 }

/** A square with that fill: its line, and the hatching inside it. */
export function getFillMark(fill: SketchFill) {
  const { line, hatch, isTinted } = sketchLook.drawShape(
    { path: BOX },
    { id: "swatch", data: { fill, line: { width: "thin" } } }
  )
  return { box: BOX, line, hatch, isTinted }
}

/** A stroke of that width, or one with those gaps. */
export function getLineMark(width: PenWidth, dash: ArrowDash = "solid") {
  const size = STROKES[width]
  // Three dashes or five dots over the line's 36 units, so none is cut short.
  const gap = size * 2
  return {
    path: drawByHand("M5 22L39 22", `line-${width}`, true),
    size,
    dashes:
      dash === "dashed"
        ? `${(36 - gap * 2) / 3} ${gap}`
        : dash === "dotted"
          ? "0.1 8.9"
          : undefined,
  }
}
