import { describe, expect, it } from "vitest"

import {
  type CanvasLayoutEdge,
  type CanvasLayoutGraph,
  type CanvasLayoutNode,
  type CanvasLayoutPort,
} from "./canvas-layout"
import { layoutFlow } from "./canvas-layout-flow"

const GAPS = { nodeGap: 48, rankGap: 56 }

type Direction = "down" | "right"

/** A step with its flow ports, and one port for each thing it uses. */
function step(
  id: string,
  direction: Direction,
  {
    outs = [null],
    uses = [],
  }: { outs?: (string | null)[]; uses?: string[] } = {}
): CanvasLayoutNode {
  const isDown = direction === "down"
  const ports: CanvasLayoutPort[] = [
    { id: null, kind: "target", side: isDown ? "top" : "left" },
    ...outs.map((out): CanvasLayoutPort => ({
      id: out,
      kind: "source",
      side: isDown ? "bottom" : "right",
    })),
    ...uses.map((use): CanvasLayoutPort => ({
      id: use,
      kind: "target",
      side: isDown ? "right" : "bottom",
    })),
  ]
  return { id, width: 240, height: 90, ports }
}

function line(
  source: string,
  target: string,
  sourceHandle: string | null = null,
  targetHandle: string | null = null
): CanvasLayoutEdge {
  return { source, target, sourceHandle, targetHandle }
}

function arrange(
  nodes: CanvasLayoutNode[],
  childEdges: CanvasLayoutEdge[],
  direction: Direction
) {
  const graph: CanvasLayoutGraph = {
    nodes,
    edges: childEdges.map(({ source, target }) => ({ source, target })),
    childEdges,
  }
  const placed = layoutFlow(graph, { direction, ...GAPS })
  return (id: string) => {
    const node = nodes.find((entry) => entry.id === id)
    const at = placed.get(id)
    if (!node || !at) throw new Error(`${id} has no place`)
    const isDown = direction === "down"
    return {
      ...at,
      along: isDown ? at.y : at.x,
      middle: isDown ? at.x + node.width / 2 : at.y + node.height / 2,
      right: at.x + node.width,
      bottom: at.y + node.height,
    }
  }
}

describe.each<Direction>(["down", "right"])(
  "a flow laid out %s",
  (direction) => {
    it("keeps branches in the order the step lists them", () => {
      const branches = ["yes", "no", "else"]
      for (const order of [branches, branches.toReversed()]) {
        const get = arrange(
          [
            step("check", direction, { outs: branches }),
            ...branches.map((id) => step(id, direction)),
          ],
          order.map((id) => line("check", id, id)),
          direction
        )
        expect(get("yes").middle).toBeLessThan(get("no").middle)
        expect(get("no").middle).toBeLessThan(get("else").middle)
      }
    })

    it("runs a long branch past a short one without crossing it", () => {
      const get = arrange(
        [
          step("check", direction, { outs: ["yes", "no"] }),
          step("approve", direction),
          step("refund", direction),
        ],
        [
          line("check", "refund", "no"),
          line("check", "approve", "yes"),
          line("approve", "refund"),
        ],
        direction
      )
      expect(get("approve").middle).toBeLessThan(get("check").middle)
      expect(get("refund").along).toBeGreaterThan(get("approve").along)
    })

    it("sets what a step uses beside it, out of the flow", () => {
      const get = arrange(
        [
          step("start", direction),
          step("agent", direction, { uses: ["model", "tools"] }),
          step("end", direction),
          { id: "model", width: 160, height: 40 },
          { id: "tools", width: 160, height: 40 },
        ],
        [
          line("start", "agent"),
          line("model", "agent", "model", "model"),
          line("tools", "agent", "tools", "tools"),
          line("agent", "end"),
        ],
        direction
      )
      // The flow runs straight through.
      expect(get("start").middle).toBe(get("agent").middle)
      expect(get("end").middle).toBe(get("agent").middle)
      for (const id of ["model", "tools"]) {
        if (direction === "down")
          expect(get(id).x).toBeGreaterThan(get("agent").right)
        else expect(get(id).y).toBeGreaterThan(get("agent").bottom)
      }
      expect(get("model").along).toBeLessThan(get("tools").along)
    })
  }
)

it("keeps one thing two steps use beside the first of them", () => {
  const get = arrange(
    [
      step("one", "right", { uses: ["model"] }),
      step("two", "right", { uses: ["model"] }),
      { id: "model", width: 160, height: 40 },
    ],
    [
      line("one", "two"),
      line("model", "one", "model", "model"),
      line("model", "two", "model", "model"),
    ],
    "right"
  )
  expect(get("model").middle).toBeGreaterThan(get("one").bottom)
  expect(get("model").x).toBeLessThan(get("two").x)
})

it("keeps a note by the step it was beside, clear of the others", () => {
  const note = { id: "note", width: 200, height: 80, x: 910, y: 130 }
  const steps = [
    { ...step("one", "right"), x: 0, y: 0 },
    { ...step("two", "right"), x: 900, y: 0 },
    { ...step("three", "right"), x: 1500, y: 0 },
  ]
  const get = arrange(
    [note, ...steps],
    [line("one", "two"), line("two", "three")],
    "right"
  )
  expect(get("note").x - get("two").x).toBe(10)
  expect(get("note").y).toBeGreaterThanOrEqual(get("two").bottom + 24)

  const under = arrange(
    [{ ...note, x: 910, y: 20 }, ...steps],
    [line("one", "two"), line("two", "three")],
    "right"
  )
  expect(under("note").y).toBe(under("two").bottom + 24)
})
