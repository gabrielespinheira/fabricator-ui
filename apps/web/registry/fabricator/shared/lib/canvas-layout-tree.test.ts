import { describe, expect, it } from "vitest"

import {
  type CanvasLayoutEngineOptions,
  type CanvasLayoutGraph,
} from "./canvas-layout"
import { createTreeLayout, layoutTree } from "./canvas-layout-tree"

const options: CanvasLayoutEngineOptions = {
  direction: "down",
  nodeGap: 20,
  rankGap: 40,
}

function node(id: string, width: number, height: number, x = 0, y = 0) {
  return { id, width, height, x, y }
}

function edges(...pairs: string[]) {
  return pairs.map((pair) => {
    const [source = "", target = ""] = pair.split(">")
    return { source, target }
  })
}

function getRects(
  graph: CanvasLayoutGraph,
  positions: ReadonlyMap<string, { x: number; y: number }>
) {
  return graph.nodes.map((item) => {
    const at = positions.get(item.id)
    if (!at) throw new Error(`${item.id} has no place`)
    return { ...item, ...at }
  })
}

function getOverlaps(rects: ReturnType<typeof getRects>) {
  const found: string[] = []
  rects.forEach((a, index) => {
    for (const b of rects.slice(index + 1)) {
      if (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
      )
        found.push(`${a.id}+${b.id}`)
    }
  })
  return found
}

describe("layoutTree", () => {
  const graph: CanvasLayoutGraph = {
    nodes: [
      node("ceo", 160, 60),
      node("design", 120, 40, 0),
      node("build", 200, 80, 100),
      node("sell", 120, 40, 200),
      node("web", 90, 40, 0),
      node("app", 90, 40, 50),
    ],
    edges: edges(
      "ceo>design",
      "ceo>build",
      "ceo>sell",
      "build>web",
      "build>app"
    ),
  }

  it("centres each parent on its children and lines up generations", () => {
    const rects = getRects(graph, layoutTree(graph, options))
    const get = (id: string) => {
      const rect = rects.find((item) => item.id === id)
      if (!rect) throw new Error(id)
      return rect
    }
    const middle = (id: string) => get(id).x + get(id).width / 2
    expect(getOverlaps(rects)).toEqual([])
    expect(middle("ceo")).toBeCloseTo(
      (middle("design") + middle("sell")) / 2,
      0
    )
    expect(middle("build")).toBeCloseTo((middle("web") + middle("app")) / 2, 0)
    expect(get("design").y).toBe(100)
    expect(get("build").y).toBe(100)
    expect(get("web").y).toBe(get("app").y)
    expect(get("web").y).toBe(100 + 80 + 40)
  })

  it("keeps siblings in the order they have on screen", () => {
    const swapped = {
      ...graph,
      nodes: graph.nodes.map((item) =>
        item.id === "design" ? { ...item, x: 900 } : item
      ),
    }
    const positions = layoutTree(swapped, options)
    const x = (id: string) => positions.get(id)?.x ?? NaN
    expect(x("build")).toBeLessThan(x("sell"))
    expect(x("sell")).toBeLessThan(x("design"))
  })

  it("keeps the root still and grows the way it's told", () => {
    const placed = {
      ...graph,
      nodes: graph.nodes.map((item) =>
        item.id === "ceo" ? { ...item, x: 500, y: 300 } : item
      ),
    }
    const left = layoutTree(placed, { ...options, direction: "left" })
    expect(left.get("ceo")).toEqual({ x: 500, y: 300 })
    expect((left.get("web")?.x ?? 0) + 90).toBeLessThan(
      left.get("build")?.x ?? 0
    )
  })

  it("gives every node a place through loops, extra parents and strays", () => {
    const messy: CanvasLayoutGraph = {
      nodes: ["a", "b", "c", "d", "alone"].map((id) => node(id, 80, 40)),
      edges: edges("a>b", "b>c", "c>a", "a>c", "d>b"),
    }
    const positions = layoutTree(messy, options)
    expect(positions.size).toBe(5)
    expect(getOverlaps(getRects(messy, positions))).toEqual([])
  })

  it("never overlaps in a large tree of mixed sizes", () => {
    let seed = 7
    const random = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const nodes = Array.from({ length: 400 }, (_, index) =>
      node(
        `n${index}`,
        40 + Math.round(random() * 200),
        24 + Math.round(random() * 90),
        random() * 1000,
        random() * 1000
      )
    )
    const graph: CanvasLayoutGraph = {
      nodes,
      edges: nodes.slice(1).map((item, index) => ({
        source: `n${Math.floor(random() * (index + 1))}`,
        target: item.id,
      })),
    }
    for (const layout of [layoutTree, createTreeLayout({ aligned: false })]) {
      for (const direction of ["down", "right", "left"] as const) {
        const rects = getRects(graph, layout(graph, { ...options, direction }))
        expect(getOverlaps(rects)).toEqual([])
      }
    }
  })
})

describe("a mind map", () => {
  it("grows out of its root to both sides", () => {
    const layout = createTreeLayout({ sides: "both" })
    const graph: CanvasLayoutGraph = {
      nodes: [
        node("root", 160, 60, 0, 0),
        node("east", 100, 40, 300, 0),
        node("west", 100, 40, -300, 0),
        node("west-1", 100, 40, -500, -20),
        node("west-2", 100, 40, -500, 40),
      ],
      edges: edges("root>east", "root>west", "west>west-1", "west>west-2"),
    }
    const positions = layout(graph, { ...options, direction: "right" })
    expect(positions.get("root")).toEqual({ x: 0, y: 0 })
    expect(positions.get("east")).toEqual({ x: 200, y: 10 })
    expect(positions.get("west")).toEqual({ x: -140, y: 10 })
    expect(positions.get("west-1")?.x).toBe(-280)
    expect(getOverlaps(getRects(graph, positions))).toEqual([])
  })
})
