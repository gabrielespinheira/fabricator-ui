// Where a line meets a node, worked out from what the node's kind says: a
// handle, or anywhere on the shape's edge. Both engines and the exports ask
// here, so a line lands in the same place on all of them.

import { type CanvasEdgeAnchor } from "./canvas-edge-model"
import { type CanvasPoint, type CanvasSide } from "./canvas-geometry"
import { type CanvasNodeDefinition, getKindPorts } from "./canvas-kit-model"
import {
  type CanvasData,
  type CanvasRect,
  type CanvasSize,
} from "./canvas-model"
import {
  type CanvasPolygon,
  type CanvasShapeOutline,
  getOutlinePolygon,
} from "./canvas-outline"
import { isSideId } from "./canvas-validation"

type CanvasNodeOutline = {
  outline: CanvasShapeOutline
  polygon: CanvasPolygon
}

type CachedOutline = CanvasNodeOutline & {
  definition: CanvasNodeDefinition
  width: number
  height: number
}

const outlines = new WeakMap<CanvasData, CachedOutline>()

/** A node's edge at a size, read from its kind once; null for a plain box. */
function getNodeOutline(
  definition: CanvasNodeDefinition | undefined,
  data: CanvasData,
  { width, height }: CanvasSize
): CanvasNodeOutline | null {
  if (!definition?.outline || width <= 0 || height <= 0) return null
  const cached = outlines.get(data)
  if (
    cached?.definition === definition &&
    cached.width === width &&
    cached.height === height
  )
    return cached
  const outline = definition.outline({ width, height }, data)
  const found = {
    definition,
    width,
    height,
    outline,
    polygon: getOutlinePolygon(outline.hit ?? outline.path),
  }
  outlines.set(data, found)
  return found
}

/**
 * What an edge joins at one end. A shape takes it anywhere on its edge, or on
 * the one side its handle id names; every other node takes it at a handle.
 */
function getEdgeAnchor(
  definition: CanvasNodeDefinition | undefined,
  data: CanvasData,
  box: CanvasRect,
  handleId: string | null | undefined,
  handle: (CanvasPoint & { side: CanvasSide }) | null
): CanvasEdgeAnchor {
  const isPort = Boolean(handleId) && !isSideId(handleId)
  if (definition?.anchors !== "outline" || (isPort && handle)) {
    const isTwoSided =
      isPort &&
      getKindPorts(definition, data).some(
        (port) => port.isTwoSided && port.id === handleId
      )
    return isTwoSided ? { box, handle, isTwoSided } : { box, handle }
  }
  const shape = getNodeOutline(definition, data, box)
  return {
    box,
    polygon: shape?.polygon ?? null,
    center: shape?.outline.center,
    side: isSideId(handleId) ? handleId : null,
  }
}

/** Where a handle sits on a box when nobody has measured it: mid-side. */
function getSideMiddle(box: CanvasRect, side: CanvasSide): CanvasPoint {
  if (side === "left") return { x: box.x, y: box.y + box.height / 2 }
  if (side === "right")
    return { x: box.x + box.width, y: box.y + box.height / 2 }
  return {
    x: box.x + box.width / 2,
    y: side === "top" ? box.y : box.y + box.height,
  }
}

export { getEdgeAnchor, getNodeOutline, getSideMiddle, type CanvasNodeOutline }
