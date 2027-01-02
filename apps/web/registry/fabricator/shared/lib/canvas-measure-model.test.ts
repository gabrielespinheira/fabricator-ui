import { describe, expect, it } from "bun:test"

import {
  defineCanvasKit,
  defineCanvasNode,
  resolveCanvasKits,
} from "./canvas-kit-model"
import {
  getKnownSizes,
  getLikelyBoxes,
  getLikelyHandles,
  getLikelySize,
  getNodesInReach,
  sortByDistance,
} from "./canvas-measure-model"
import { type CanvasEdge, type CanvasNode } from "./canvas-model"

const kit = resolveCanvasKits([
  defineCanvasKit({
    name: "test",
    nodes: [
      defineCanvasNode({
        type: "sized",
        label: "Sized",
        size: { width: 120, height: 40 },
        ports: [
          { kind: "target", side: "top" },
          { id: "yes", kind: "source", side: "bottom" },
        ],
      }),
      defineCanvasNode({ type: "plain", label: "Plain" }),
    ],
  }),
])

function node(
  id: string,
  x: number,
  y = 0,
  extra: Partial<CanvasNode> = {}
): CanvasNode {
  return { id, type: "plain", position: { x, y }, data: {}, ...extra }
}

const line = (source: string, target: string): CanvasEdge => ({
  id: `${source}-${target}`,
  source,
  target,
})

const view = { x: 0, y: 0, width: 800, height: 600 }

describe("getLikelySize", () => {
  it("takes the node's word, then its kind's, then a measured neighbour's", () => {
    const known = getKnownSizes([
      node("a", 0),
      node("b", 0, 0, { measured: { width: 300, height: 90 } }),
    ])
    const getSize = (extra: Partial<CanvasNode>) =>
      getLikelySize(node("n", 0, 0, extra), kit, known)
    expect(getSize({ width: 50, height: 20 })).toEqual({
      width: 50,
      height: 20,
    })
    expect(getSize({ type: "sized" })).toEqual({ width: 120, height: 40 })
    expect(getSize({})).toEqual({ width: 300, height: 90 })
    expect(getSize({ type: "unknown" })).toEqual({ width: 220, height: 64 })
  })
})

describe("getLikelyHandles", () => {
  it("puts each port in the middle of its side", () => {
    const size = { width: 120, height: 40 }
    expect(
      getLikelyHandles(node("n", 0, 0, { type: "sized" }), kit, size)
    ).toEqual([
      {
        id: null,
        type: "target",
        position: "top",
        x: 60,
        y: 0,
        width: 1,
        height: 1,
      },
      {
        id: "yes",
        type: "source",
        position: "bottom",
        x: 60,
        y: 40,
        width: 1,
        height: 1,
      },
    ])
  })

  it("gives a node without ports one at each end", () => {
    const handles = getLikelyHandles(node("n", 0), kit, {
      width: 100,
      height: 40,
    })
    expect(handles.map(({ type, position }) => `${type} ${position}`)).toEqual([
      "source right",
      "target left",
    ])
  })
})

describe("getNodesInReach", () => {
  const nodes = [
    node("in", 100, 100),
    node("edge-of-view", -300, 100),
    node("left", -2000, 300),
    node("between", -900, 300),
    node("right", 2000, 300),
    node("far", 5000, 5000),
    node("child", 100, 0, { parentId: "far" }),
    node("hidden", 200, 200, { hidden: true }),
  ]
  const edges = [line("left", "right"), line("far", "child")]
  const getIds = (isRouted: boolean) =>
    [
      ...getNodesInReach(
        getLikelyBoxes(nodes, kit),
        edges,
        view,
        1,
        () => isRouted
      ),
    ].sort()

  it("takes what's in view and both ends of a line that crosses it", () => {
    expect(getIds(false)).toEqual(["edge-of-view", "in", "left", "right"])
  })

  it("and what a routed line has to go round", () => {
    expect(getIds(true)).toEqual([
      "between",
      "edge-of-view",
      "in",
      "left",
      "right",
    ])
  })
})

it("sorts by the distance from the middle of the view", () => {
  const boxes = getLikelyBoxes(
    [node("far", 3000), node("near", 500), node("middle", 300, 280)],
    kit
  )
  expect(
    sortByDistance(["gone", "far", "near", "middle"], boxes, view)
  ).toEqual(["middle", "near", "far", "gone"])
})
