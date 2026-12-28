import { describe, expect, it } from "vitest"

import { CANVAS_LABELS } from "./canvas-labels"
import {
  type CanvasTool,
  createDefaultTools,
  getDragRect,
  getRectAround,
  getStraightEnd,
  getToolbarItems,
  getToolPreview,
  isDrawnRect,
} from "./canvas-tool-model"

describe("getDragRect", () => {
  const from = { x: 100, y: 100 }

  it("reads the same whichever corner it starts from", () => {
    const rect = { x: 60, y: 80, width: 40, height: 20 }
    expect(getDragRect(from, { x: 60, y: 80 })).toEqual(rect)
    expect(getDragRect({ x: 60, y: 80 }, from)).toEqual(rect)
  })

  it("keeps a square in the direction of the drag", () => {
    expect(getDragRect(from, { x: 40, y: 90 }, { isSquare: true })).toEqual({
      x: 40,
      y: 40,
      width: 60,
      height: 60,
    })
  })

  it("grows from the middle", () => {
    expect(getDragRect(from, { x: 130, y: 110 }, { isCentered: true })).toEqual(
      { x: 70, y: 90, width: 60, height: 20 }
    )
  })

  it("lines its corners up with the grid", () => {
    expect(
      getDragRect({ x: 7, y: 12 }, { x: 58, y: 91 }, { grid: 20 })
    ).toEqual({ x: 0, y: 20, width: 60, height: 80 })
  })
})

describe("a press or a drag", () => {
  it("counts a few pixels as a press", () => {
    expect(isDrawnRect({ x: 0, y: 0, width: 4, height: 5 })).toBe(false)
    expect(isDrawnRect({ x: 0, y: 0, width: 4, height: 30 })).toBe(true)
  })

  it("counts them on screen, however far in the view is zoomed", () => {
    const rect = { x: 0, y: 0, width: 20, height: 0 }
    expect(isDrawnRect(rect, 0.2)).toBe(false)
    expect(isDrawnRect(rect, 0.5)).toBe(true)
  })

  it("centres a size on the press", () => {
    expect(getRectAround({ x: 50, y: 50 }, { width: 80, height: 40 })).toEqual({
      x: 10,
      y: 30,
      width: 80,
      height: 40,
    })
  })

  it("puts its corner on the grid", () => {
    expect(
      getRectAround({ x: 57, y: 52 }, { width: 80, height: 40 }, 20)
    ).toMatchObject({ x: 20, y: 40 })
  })
})

describe("getStraightEnd", () => {
  const from = { x: 10, y: 10 }

  it("levels a line that is nearly level", () => {
    const end = getStraightEnd(from, { x: 110, y: 18 })
    expect(end.x).toBeCloseTo(110)
    expect(end.y).toBeCloseTo(10)
  })

  it("keeps a slope halfway between", () => {
    const end = getStraightEnd(from, { x: 100, y: 110 })
    expect(end.x - from.x).toBeCloseTo(end.y - from.y)
    expect(getStraightEnd(from, from)).toEqual(from)
  })
})

describe("getToolbarItems", () => {
  const tool = (id: string, group?: string): CanvasTool => ({
    id,
    label: id,
    group,
    gesture: "place",
    commit: () => {},
  })
  const tools = [
    ...createDefaultTools(CANVAS_LABELS),
    tool("box", "Shapes"),
    tool("text"),
    tool("round", "Shapes"),
  ]
  const read = (
    items: ReturnType<typeof getToolbarItems>
  ): (string | string[])[] =>
    items.map((item) => {
      if (item.kind === "separator") return "|"
      if (item.kind === "command") return `run ${item.id}`
      return [item.tool.id, ...item.group.map(({ id }) => id)]
    })

  it("puts Select and Hand first and a group in one place", () => {
    expect(read(getToolbarItems({ tools, recentTools: {} }))).toEqual([
      ["select", "select"],
      ["hand", "hand"],
      "|",
      ["box", "box", "round"],
      ["text", "text"],
    ])
    expect(getToolbarItems({ tools: [], recentTools: {} })).toEqual([])
  })

  it("shows a group by the tool of it used last", () => {
    const recentTools = { Shapes: "round" }
    expect(read(getToolbarItems({ tools, recentTools }, ["Shapes"]))).toEqual([
      ["round", "box", "round"],
    ])
  })

  it("takes tools, groups and commands by id", () => {
    expect(
      read(
        getToolbarItems({ tools, recentTools: {} }, [
          "undo",
          "|",
          "text",
          "box",
        ])
      )
    ).toEqual(["run undo", "|", ["text", "text"], ["box", "box"]])
  })
})

describe("getToolPreview", () => {
  it("follows the tool's settings", () => {
    const preview = getToolPreview(
      {
        id: "pen",
        label: "Pen",
        gesture: "stroke",
        commit: () => {},
        preview: ({ color }) => ({ color: String(color), width: 4 }),
      },
      { color: "blue" }
    )
    expect(preview).toEqual({ color: "blue", width: 4 })
    expect(getToolPreview(undefined, {})).toEqual({})
  })
})
