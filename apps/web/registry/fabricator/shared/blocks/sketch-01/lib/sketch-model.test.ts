import { describe, expect, it } from "vitest"

import { getFillMark } from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-marks"
import {
  getEdgeStyle,
  getNewName,
  getNodeStyle,
  getSharedStyle,
  getStyleChanges,
  getToolParts,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-model"
import {
  type CanvasEdge,
  type CanvasNode,
} from "@/registry/bases/__base__/lib/canvas-model"
import {
  createArrowNode,
  createInkNode,
  INK_WIDTHS,
} from "@/registry/bases/__base__/lib/canvas-whiteboard-model"

const at = { x: 0, y: 0 }
const box: CanvasNode = {
  id: "box",
  type: "rectangle",
  position: at,
  color: "blue",
  data: { text: "Phone", fill: "hatch", line: { width: "thick" } },
}
const note: CanvasNode = {
  id: "note",
  type: "note",
  position: at,
  color: "yellow",
  data: { text: "Ask" },
}
const arrow = createArrowNode("arrow", at, { x: 100, y: 0 }, { color: "blue" })
const ink = createInkNode(
  "ink",
  [
    { x: 0, y: 0 },
    { x: 50, y: 10 },
  ],
  { width: INK_WIDTHS.pen.thin }
)!
const edge: CanvasEdge = { id: "edge", source: "box", target: "note" }

describe("the style of what's selected", () => {
  it("has the parts each thing can have", () => {
    expect(getNodeStyle(box)).toEqual({
      color: "blue",
      fill: "hatch",
      width: "thick",
      dash: "solid",
    })
    expect(getNodeStyle(note)).toEqual({ color: "yellow" })
    expect(Object.keys(getNodeStyle(arrow))).not.toContain("fill")
    expect(getEdgeStyle(edge)).toEqual({
      color: "none",
      width: "medium",
      dash: "solid",
    })
  })

  it("says only what they agree on, and offers all they have between them", () => {
    const { parts, style } = getSharedStyle([
      getNodeStyle(box),
      getNodeStyle(arrow),
      getEdgeStyle(edge),
    ])
    expect(parts).toEqual(["color", "fill", "width", "dash"])
    expect(style).toEqual({ fill: "hatch", dash: "solid" })
  })

  it("reads a pen's width in pixels as the nearest one offered", () => {
    expect(getNodeStyle(ink).width).toBe("thin")
    expect(
      getNodeStyle({ ...ink, data: { ...ink.data, width: 400 } }).width
    ).toBe("thick")
  })
})

describe("changing the style", () => {
  it("gives each thing the parts it can have and keeps the rest of it", () => {
    const { nodes, edges } = getStyleChanges([box, note, ink], [edge], {
      fill: "cross",
      dash: "dashed",
    })
    expect(nodes).toEqual([
      {
        id: "box",
        type: "update",
        item: {
          data: {
            text: "Phone",
            fill: "cross",
            line: { width: "thick", dash: "dashed" },
          },
        },
      },
    ])
    expect(edges).toEqual([
      { id: "edge", type: "update", item: { line: { dash: "dashed" } } },
    ])
  })

  it("takes the colour off again with plain ink", () => {
    const { nodes } = getStyleChanges([box], [], { color: "none" })
    expect(nodes).toEqual([
      { id: "box", type: "update", item: { color: undefined } },
    ])
  })

  it("writes a pen's width in pixels", () => {
    const { nodes } = getStyleChanges([ink], [], { width: "thick" })
    expect(nodes).toMatchObject([
      { item: { data: { width: INK_WIDTHS.pen.thick } } },
    ])
  })
})

describe("what the panel shows", () => {
  it("follows the tool: nothing for one that doesn't draw", () => {
    expect(getToolParts("diamond")).toContain("fill")
    expect(getToolParts("pen")).toEqual(["color", "width"])
    expect(getToolParts("eraser")).toEqual([])
  })

  it("draws each fill as the sketch does", () => {
    expect(getFillMark("none")).toMatchObject({ hatch: "", isTinted: false })
    expect(getFillMark("hatch").hatch).not.toBe("")
    expect(getFillMark("solid").isTinted).toBe(true)
  })
})

it("names a new sketch what no other is called", () => {
  expect(getNewName([])).toBe("Untitled sketch")
  expect(
    getNewName([
      { id: "a", name: "Untitled sketch" },
      { id: "b", name: "Untitled sketch 2" },
    ])
  ).toBe("Untitled sketch 3")
})
