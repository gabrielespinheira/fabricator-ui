// A look: another way to draw a canvas's shapes and lines than one even
// stroke, such as by hand. A kit brings one, and both engines and the exports
// draw with it. Without one nothing here is used.

import {
  type CanvasEdgeTip,
  type CanvasMarkerPart,
  getMarkerParts,
} from "./canvas-edge-model"
import { type CanvasData, type CanvasEdgeMarker } from "./canvas-model"
import { type CanvasShapeOutline } from "./canvas-outline"

/** How a look draws a shape, as paths in the shape's own box. */
type CanvasLookShape = {
  /** Its edge, with the lines on it such as a cylinder's lid. */
  line: string
  lineWidth: number
  /** The edge's dashes as an SVG `stroke-dasharray`; solid when unset. */
  dashes?: string
  /** Lines that fill it, in the edge's colour. */
  hatch: string
  hatchWidth: number
  /** Filled with a tint of its colour; seen through when false. */
  isTinted: boolean
}

type CanvasLook = {
  /** Set as `data-look` on nodes and lines, for the styles that go with it. */
  name: string
  /** The font its words are exported in, a name in the drawing's theme. */
  font?: "hand"
  drawShape: (
    outline: CanvasShapeOutline,
    node: { id: string; data: CanvasData }
  ) => CanvasLookShape
  /**
   * A line's path drawn this way. `id` is the line's own, so it comes out the
   * same each time. Mark it `"worklet"`: React Native also calls it on the UI
   * thread, for a line whose ends are moving.
   */
  drawLine: (path: string, id: string, isDashed?: boolean) => string
}

/** Enough for a big board's lines, and a while of dragging. */
const MOST_KEPT = 1500
const drawn = new WeakMap<CanvasLook, Map<string, string>>()

/** A line in a canvas's look, worked out once for each path it takes. */
function getLookLine(
  look: CanvasLook | undefined,
  path: string,
  id: string,
  isDashed = false
): string {
  if (!look || !path) return path
  let lines = drawn.get(look)
  if (!lines) drawn.set(look, (lines = new Map()))
  const key = `${id}|${isDashed}|${path}`
  const known = lines.get(key)
  if (known !== undefined) return known
  if (lines.size >= MOST_KEPT) lines.clear()
  const line = look.drawLine(path, id, isDashed)
  lines.set(key, line)
  return line
}

/** What an end shows, its open lines in the canvas's look. */
function getLookMarker(
  look: CanvasLook | undefined,
  marker: CanvasEdgeMarker,
  tip: CanvasEdgeTip,
  id: string
): CanvasMarkerPart[] {
  const parts = getMarkerParts(marker, tip)
  if (!look) return parts
  return parts.map((part, index) =>
    part.fill === "none"
      ? { ...part, path: getLookLine(look, part.path, `${id}-${index}`) }
      : part
  )
}

export { getLookLine, getLookMarker, type CanvasLook, type CanvasLookShape }
