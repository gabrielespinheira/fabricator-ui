import { describe, expect, it } from "vitest"

import {
  type CanvasControllerOptions,
  createCanvasController,
} from "./canvas-controller"
import { defineCanvasKit, defineCanvasNode } from "./canvas-kit-model"
import { type CanvasNode } from "./canvas-model"
import { type CanvasLineEnd, type CanvasStrokePoint } from "./canvas-tool-model"
import {
  createArrowNode,
  createInkNode,
  createWhiteboardKit,
  getArrowDrawing,
  getErased,
  INK_WIDTHS,
  readInk,
  type WhiteboardKitOptions,
} from "./canvas-whiteboard-model"

const Nothing = () => null
const shape = (type: string) =>
  defineCanvasNode({
    type,
    label: type,
    anchors: "outline",
    size: { width: 100, height: 60 },
  })
const tool = (id: string, group?: string) => ({
  id,
  label: id,
  icon: null,
  gesture: "rect" as const,
  group,
  commit: () => {},
})
const kit = (options?: WhiteboardKitOptions) =>
  createWhiteboardKit(
    {
      diagram: defineCanvasKit({
        name: "diagram",
        nodes: [shape("rectangle"), shape("note")],
        tools: [
          tool("rectangle", "shape"),
          tool("ellipse", "shape"),
          tool("text"),
          tool("note"),
          tool("frame"),
        ],
      }),
      media: defineCanvasKit({ name: "export", nodes: [shape("image")] }),
      components: { ink: Nothing, arrow: Nothing },
      icons: { pen: null, marker: null, eraser: null, arrow: null },
      getPenOptions: () => null,
    },
    options
  )

const canvas = (options: Partial<CanvasControllerOptions> = {}) => {
  const { store, api } = createCanvasController({ kits: [kit()], ...options })
  return { api, state: () => store.get() }
}

const line = (...points: [number, number, number?][]): CanvasStrokePoint[] =>
  points.map(([x, y, pressure]) => ({ x, y, pressure }))

const LEVEL = line([100, 100], [150, 100], [200, 100])
const end = (x: number, y: number, extra: Partial<CanvasLineEnd> = {}) => ({
  point: { x, y },
  ...extra,
})

describe("ink", () => {
  it("sits round its stroke with room for the pen, and draws where it was drawn", () => {
    const node = createInkNode("a", LEVEL, { width: 8, color: "red" })
    expect(node).toMatchObject({ type: "ink", color: "red" })
    expect(node?.position.x).toBeLessThanOrEqual(96)
    expect(node?.position.y).toBeLessThanOrEqual(96)
    const { points, box, width } = readInk(node?.data ?? {})
    expect(width).toBe(8)
    expect(box).toEqual({ width: node?.width, height: node?.height })
    expect(
      points.map(({ x, y }) => [
        x + (node?.position.x ?? 0),
        y + (node?.position.y ?? 0),
      ])
    ).toEqual([
      [100, 100],
      [150, 100],
      [200, 100],
    ])
  })

  it("keeps a pen's pressure, and leaves it out when there was none", () => {
    const pressed = createInkNode("a", line([0, 0, 0.234], [9, 9, 0.5]), {
      width: 4,
    })
    expect(pressed?.data.points.map((point) => point[2])).toEqual([0.23, 0.5])
    const plain = createInkNode("a", LEVEL, { width: 4, color: "none" })
    expect(plain?.data.points.every((point) => point.length === 2)).toBe(true)
    expect(plain).not.toHaveProperty("color")
  })

  it("reads whatever a file holds without failing", () => {
    expect(createInkNode("a", [], { width: 4 })).toBeNull()
    expect(
      readInk({
        points: [[1, "2"], null, [3, 4], ["x"]],
        width: 9e9,
        box: "no",
      })
    ).toMatchObject({ points: [{ x: 3, y: 4 }], width: 200 })
    expect(readInk({}).points).toEqual([])
  })
})

describe("loose arrows", () => {
  it("point the way they were drawn, whichever way that is", () => {
    for (const [from, to] of [
      [end(0, 0), end(80, 60)],
      [end(80, 60), end(0, 0)],
      [end(0, 60), end(80, 0)],
      [end(50, 10), end(50, 90)],
    ] as const) {
      const node = createArrowNode("a", from.point, to.point)
      const size = { width: node.width ?? 0, height: node.height ?? 0 }
      const [x1, y1, x2, y2] =
        /M(\S+) (\S+)L(\S+) (\S+)/
          .exec(getArrowDrawing(node.data, size).path)
          ?.slice(1)
          .map(Number) ?? []
      expect((x1 ?? 0) + node.position.x).toBeCloseTo(from.point.x, 0)
      expect((y1 ?? 0) + node.position.y).toBeCloseTo(from.point.y, 0)
      expect((x2 ?? 0) + node.position.x).toBeCloseTo(to.point.x, 0)
      expect((y2 ?? 0) + node.position.y).toBeCloseTo(to.point.y, 0)
    }
  })

  it("draw the heads and the line they're set to", () => {
    const size = { width: 100, height: 20 }
    const getHeads = (ends?: string) =>
      getArrowDrawing({ ends }, size).heads.match(/M/g)?.length ?? 0
    expect([
      getHeads(),
      getHeads("none"),
      getHeads("both"),
      getHeads("odd"),
    ]).toEqual([1, 0, 2, 1])
    expect(getArrowDrawing({}, size).dashes).toBeUndefined()
    expect(
      getArrowDrawing({ line: { dash: "dashed", width: "thick" } }, size)
    ).toMatchObject({ dashes: "16 12", width: 4 })
  })
})

describe("the eraser", () => {
  const ink = createInkNode("ink", LEVEL, { width: 4 }) as CanvasNode
  const arrow = createArrowNode("arrow", { x: 0, y: 0 }, { x: 100, y: 100 })
  const box: CanvasNode = {
    id: "box",
    type: "rectangle",
    position: { x: 0, y: 0 },
    width: 300,
    height: 300,
    data: {},
  }
  const nodes = [box, ink, arrow]

  it("takes the drawings it touches, and nothing else", () => {
    expect(getErased(nodes, [{ x: 150, y: 104 }])).toEqual(["ink"])
    expect(getErased(nodes, [{ x: 50, y: 50 }])).toEqual(["arrow"])
    // Inside the arrow's box, away from its line.
    expect(getErased(nodes, [{ x: 90, y: 10 }])).toEqual([])
  })

  it("leaves locked and hidden drawings", () => {
    const at = [{ x: 150, y: 100 }]
    expect(getErased([{ ...ink, locked: true }], at)).toEqual([])
    expect(getErased([{ ...ink, hidden: true }], at)).toEqual([])
  })

  it("follows a drawing that was made larger", () => {
    const larger = { ...ink, width: (ink.width ?? 0) * 2 }
    expect(getErased([larger], [{ x: 300, y: 100 }])).toEqual(["ink"])
    expect(getErased([ink], [{ x: 300, y: 100 }])).toEqual([])
  })

  it("catches what a quick stroke jumps over, in one undo step", () => {
    const { api, state } = canvas({ defaultNodes: nodes })
    const stroke = {
      gesture: "stroke" as const,
      isPen: false,
      points: line([150, 0], [150, 300]),
    }
    api.setTool("eraser")
    api.updateTool(stroke)
    expect([...(state().draft?.marks ?? [])]).toEqual([["ink", "removed"]])
    api.cancelTool()
    expect(state().draft).toBeNull()
    expect(api.getNodes()).toHaveLength(3)
    api.updateTool(stroke)
    api.commitTool(stroke)
    expect(state().draft).toBeNull()
    expect(api.getNodes().map(({ id }) => id)).toEqual(["box", "arrow"])
    api.undo()
    expect(api.getNodes()).toHaveLength(3)
  })
})

describe("the whiteboard kit", () => {
  it("draws with the colour and width in use, and stays on the pen", () => {
    const { api, state } = canvas()
    api.setTool("pen")
    api.setToolSettings("pen", { color: "blue", width: "thick" })
    api.commitTool({ gesture: "stroke", isPen: false, points: LEVEL })
    expect(state().nodes).toMatchObject([
      { type: "ink", color: "blue", data: { width: INK_WIDTHS.pen.thick } },
    ])
    expect(state().tool).toBe("pen")
    expect(state().selection.nodeIds).toEqual([])
    api.setTool("marker")
    api.commitTool({ gesture: "stroke", isPen: false, points: LEVEL })
    expect(state().nodes[1]).toMatchObject({
      color: "yellow",
      data: { isMarker: true, width: INK_WIDTHS.marker.medium },
    })
    api.undo()
    expect(state().nodes).toHaveLength(1)
  })

  it("joins two things with a line, and points at a place with an arrow", () => {
    const { api, state } = canvas({
      defaultNodes: ["a", "b"].map((id, at) => ({
        id,
        type: "rectangle",
        position: { x: at * 300, y: 0 },
        width: 100,
        height: 60,
        data: {},
      })),
    })
    api.setTool("arrow")
    api.commitTool({
      gesture: "line",
      from: end(100, 30, { nodeId: "a" }),
      to: end(300, 30, { nodeId: "b" }),
    })
    expect(state().edges).toMatchObject([
      { source: "a", target: "b", type: "bezier" },
    ])
    api.setTool("arrow")
    api.commitTool({
      gesture: "line",
      from: end(100, 30, { nodeId: "a" }),
      to: end(180, 200),
    })
    expect(state().edges).toHaveLength(1)
    expect(state().nodes.at(-1)).toMatchObject({ type: "arrow" })
  })

  it("lists its tools in the order a board is used, and leaves out what it's told", () => {
    expect(kit().tools.map(({ id }) => id)).toEqual([
      "pen",
      "marker",
      "eraser",
      "note",
      "rectangle",
      "ellipse",
      "text",
      "arrow",
      "frame",
    ])
    const less = kit({ exclude: ["marker", "image"], labels: { pen: "Ink" } })
    expect(less.tools.map(({ id }) => id)).not.toContain("marker")
    expect(less.nodes.map(({ type }) => type)).not.toContain("image")
    expect(less.tools[0]?.label).toBe("Ink")
  })
})

describe("a sketch", () => {
  const box = defineCanvasNode({
    type: "rectangle",
    label: "Rectangle",
    anchors: "outline",
    size: { width: 100, height: 60 },
    outline: ({ width, height }) => ({
      path: `M0 0L${width} 0L${width} ${height}L0 ${height}Z`,
    }),
    fields: [{ type: "text", name: "text", label: "Text" }],
    data: { text: "" },
  })
  const sketch = createWhiteboardKit(
    {
      diagram: defineCanvasKit({
        name: "diagram",
        nodes: [box],
        tools: [tool("rectangle", "shape")],
      }),
      media: defineCanvasKit({ name: "export", nodes: [] }),
      components: { ink: Nothing, arrow: Nothing },
      icons: { pen: null, marker: null, eraser: null, arrow: null },
      getPenOptions: () => null,
    },
    { look: "sketch" }
  )
  const rect = { x: 10.4, y: 20, width: 80, height: 40 }

  it("brings its look, and nothing of it without being asked", () => {
    expect(sketch.look?.name).toBe("sketch")
    expect(kit().look).toBeUndefined()
    const names = (from: typeof sketch) =>
      from.commands.map(({ id }) => id).filter((id) => id === "sketch-fill")
    expect(names(sketch)).toEqual(["sketch-fill"])
    expect(names(kit())).toEqual([])
  })

  it("draws a shape in the style its tool is set to, in one undo step", () => {
    const { api, state } = canvas({ kits: [sketch] })
    api.setTool("rectangle")
    api.setToolSettings("rectangle", {
      color: "green",
      fill: "hatch",
      dash: "dashed",
    })
    api.commitTool({ gesture: "rect", rect, isDragged: true })
    expect(state().nodes).toMatchObject([
      {
        type: "rectangle",
        color: "green",
        position: { x: 10, y: 20 },
        width: 80,
        data: { fill: "hatch", line: { width: "medium", dash: "dashed" } },
      },
    ])
    expect(state().editing).toBeFalsy()
    api.undo()
    expect(state().nodes).toEqual([])
  })

  it("joins two shapes with a line in the arrow's style, in one undo step", () => {
    const { api, state } = canvas({
      kits: [sketch],
      defaultNodes: ["a", "b"].map((id, index) => ({
        id,
        type: "rectangle",
        position: { x: index * 300, y: 0 },
        width: 100,
        height: 60,
        data: {},
      })),
    })
    api.setTool("arrow")
    api.setToolSettings("arrow", { color: "red", width: "thick" })
    api.commitTool({
      gesture: "line",
      from: end(100, 30, { nodeId: "a" }),
      to: end(300, 30, { nodeId: "b" }),
    })
    expect(state().edges).toMatchObject([
      { source: "a", target: "b", line: { color: "red", width: "thick" } },
    ])
    api.undo()
    expect(state().edges).toEqual([])
  })
})
