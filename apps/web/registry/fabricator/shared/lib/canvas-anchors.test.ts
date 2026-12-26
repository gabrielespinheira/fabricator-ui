import { describe, expect, it } from "vitest"

import { getEdgeAnchor, getNodeOutline } from "./canvas-anchors"
import { defineCanvasNode } from "./canvas-kit-model"

const box = { x: 10, y: 20, width: 100, height: 60 }
const handle = { x: 110, y: 50, side: "right" as const }

const diamond = defineCanvasNode({
  type: "diamond",
  label: "Decision",
  anchors: "outline",
  outline: ({ width, height }) => ({
    path: `M${width / 2} 0L${width} ${height / 2}L${width / 2} ${height}L0 ${height / 2}Z`,
  }),
})

describe("getNodeOutline", () => {
  it("reads a shape once per size", () => {
    const data = {}
    const first = getNodeOutline(diamond, data, box)
    expect(first?.polygon[0]).toHaveLength(4)
    const moved = { ...box, x: 400 }
    expect(getNodeOutline(diamond, data, moved)).toBe(first)
    expect(getNodeOutline(diamond, data, { ...box, width: 80 })).not.toBe(first)
  })

  it("is nothing for a plain box or a node nobody has measured", () => {
    expect(getNodeOutline(undefined, {}, box)).toBeNull()
    expect(getNodeOutline(diamond, {}, { width: 0, height: 0 })).toBeNull()
  })
})

describe("getEdgeAnchor", () => {
  it("uses the handle of a node with ports", () => {
    expect(getEdgeAnchor(undefined, {}, box, null, handle)).toEqual({
      box,
      handle,
    })
  })

  it("leaves a shape's line free, or on the side its id names", () => {
    const free = getEdgeAnchor(diamond, {}, box, null, handle)
    expect(free.handle).toBeUndefined()
    expect(free.side).toBeNull()
    expect(free.polygon).toHaveLength(1)
    expect(getEdgeAnchor(diamond, {}, box, "top", handle).side).toBe("top")
  })

  it("still uses a port a shape has beside its edge", () => {
    expect(getEdgeAnchor(diamond, {}, box, "error", handle).handle).toBe(handle)
  })
})
