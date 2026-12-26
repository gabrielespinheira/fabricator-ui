import { describe, expect, it } from "vitest"

import { createDragSnap } from "./canvas-drag"
import { type CanvasNode, type CanvasNodeChange } from "./canvas-model"

function box(
  id: string,
  x: number,
  y: number,
  extra: Partial<CanvasNode> = {}
): CanvasNode {
  return {
    id,
    position: { x, y },
    data: {},
    measured: { width: 100, height: 40 },
    ...extra,
  }
}

function move(
  id: string,
  x: number,
  y: number,
  dragging = true
): CanvasNodeChange {
  return { id, type: "position", position: { x, y }, dragging }
}

const settings = { zoom: 1, view: null, grid: 0, hasGuides: true }

function getPosition(changes: CanvasNodeChange[], id: string) {
  const change = changes.find((item) => item.id === id)
  return change?.type === "position" ? change.position : undefined
}

describe("createDragSnap", () => {
  const nodes = [box("a", 0, 0), box("b", 300, 200)]

  it("lines a node up with its neighbour and shows the line", () => {
    const { changes, guides } = createDragSnap().snap([move("b", 260, 4)], {
      ...settings,
      nodes,
    })
    expect(getPosition(changes, "b")).toEqual({ x: 260, y: 0 })
    expect(guides.map(({ orientation }) => orientation)).toContain("horizontal")
  })

  it("keeps the line on release", () => {
    const drag = createDragSnap()
    const options = { ...settings, nodes }
    drag.snap([move("b", 260, 4)], options)
    const { changes } = drag.snap([move("b", 260, 4, false)], options)
    expect(getPosition(changes, "b")).toEqual({ x: 260, y: 0 })
  })

  it("stays where it's dropped with nothing near and no grid", () => {
    const { changes, guides } = createDragSnap().snap(
      [move("b", 526, 478, false)],
      { ...settings, nodes }
    )
    expect(getPosition(changes, "b")).toEqual({ x: 526, y: 478 })
    expect(guides).toEqual([])
  })

  it("lands on whole pixels when nothing holds it", () => {
    const { changes } = createDragSnap().snap([move("b", 526.4, 478.7)], {
      ...settings,
      nodes,
    })
    expect(getPosition(changes, "b")).toEqual({ x: 526, y: 479 })
  })

  it("takes the grid only when there's one", () => {
    const { changes } = createDragSnap().snap([move("b", 526, 478)], {
      ...settings,
      nodes,
      grid: 20,
    })
    expect(getPosition(changes, "b")).toEqual({ x: 520, y: 480 })
  })

  it("moves several nodes as one box", () => {
    const { changes } = createDragSnap().snap(
      [move("b", 400, 3), move("c", 450, 103)],
      { ...settings, nodes: [...nodes, box("c", 350, 300)] }
    )
    expect(getPosition(changes, "b")).toEqual({ x: 400, y: 0 })
    expect(getPosition(changes, "c")).toEqual({ x: 450, y: 100 })
  })

  it("pulls from the same distance on screen at every zoom", () => {
    const options = { ...settings, nodes, zoom: 2 }
    const { changes } = createDragSnap().snap([move("b", 260, 4)], options)
    expect(getPosition(changes, "b")).toEqual({ x: 260, y: 4 })
  })

  it("lines a child up on the canvas, not in its group", () => {
    const inside = [
      box("group", 500, 100, { measured: { width: 400, height: 300 } }),
      box("child", 20, 20, { parentId: "group" }),
      box("other", 0, 151),
    ]
    const { changes } = createDragSnap().snap([move("child", 33, 48)], {
      ...settings,
      nodes: inside,
    })
    // 151 on the canvas is 51 inside the group.
    expect(getPosition(changes, "child")).toEqual({ x: 33, y: 51 })
  })

  it("isn't pulled by what it carries, by hidden nodes or by far ones", () => {
    const nested = [
      box("group", 500, 100, { measured: { width: 400, height: 300 } }),
      box("child", 20, 3, { parentId: "group" }),
      box("hidden", 0, 262, { hidden: true }),
      box("far", 9000, 262),
    ]
    const { changes } = createDragSnap().snap([move("group", 560, 260)], {
      ...settings,
      nodes: nested,
      view: { x: 0, y: 0, width: 1000, height: 600 },
    })
    expect(getPosition(changes, "group")).toEqual({ x: 560, y: 260 })
  })

  it("catches up with a pointer that moved before the drag began", () => {
    const { changes } = createDragSnap().snap([move("b", 500, 400)], {
      ...settings,
      nodes,
      lead: { x: 26, y: 8 },
    })
    expect(getPosition(changes, "b")).toEqual({ x: 526, y: 408 })
  })

  it("never pulls a node out of the group that keeps it", () => {
    const nested = [
      box("group", 0, 0, { measured: { width: 200, height: 200 } }),
      box("child", 98, 60, { parentId: "group", extent: "parent" }),
      box("near", 104, 400),
    ]
    const { changes, guides } = createDragSnap().snap(
      [move("child", 100, 90)],
      {
        ...settings,
        nodes: nested,
        lead: { x: 3, y: 0 },
      }
    )
    expect(getPosition(changes, "child")).toEqual({ x: 100, y: 90 })
    expect(guides.map(({ orientation }) => orientation)).not.toContain(
      "vertical"
    )
  })

  it("leaves moves made in code and other changes alone", () => {
    const changes: CanvasNodeChange[] = [
      { id: "b", type: "position", position: { x: 260.5, y: 4 } },
      { id: "a", type: "select", selected: true },
    ]
    expect(createDragSnap().snap(changes, { ...settings, nodes })).toEqual({
      changes,
      guides: [],
    })
  })
})
