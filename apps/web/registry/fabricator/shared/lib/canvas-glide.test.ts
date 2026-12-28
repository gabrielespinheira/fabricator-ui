import { describe, expect, it } from "vitest"

import {
  easeGlide,
  getGlideStart,
  getGlidingNodes,
  MOST_GLIDING,
} from "./canvas-glide"
import { type CanvasNode } from "./canvas-model"

function at(id: string, x: number, extra: Partial<CanvasNode> = {}) {
  return { id, position: { x, y: 0 }, data: {}, ...extra } satisfies CanvasNode
}

describe("getGlideStart", () => {
  it("starts from the old place of what moved", () => {
    const from = getGlideStart(
      [at("a", 0), at("b", 50)],
      [at("a", 100), at("b", 50)]
    )
    expect(from).toEqual(new Map([["a", { x: 0, y: 0 }]]))
  })

  it("lets new nodes, hidden ones and ones in a new group jump", () => {
    expect(
      getGlideStart(
        [at("a", 0), at("b", 0, { hidden: true })],
        [at("a", 9, { parentId: "g" }), at("b", 9), at("c", 9)]
      )
    ).toBeNull()
  })

  it("jumps when too many move", () => {
    const ids = Array.from({ length: MOST_GLIDING + 1 }, (_, id) => String(id))
    expect(
      getGlideStart(
        ids.map((id) => at(id, 0)),
        ids.map((id) => at(id, 10))
      )
    ).toBeNull()
  })
})

describe("getGlidingNodes", () => {
  it("draws what moves on its way and leaves the rest alone", () => {
    const nodes = [at("a", 100), at("b", 50)]
    const drawn = getGlidingNodes(nodes, new Map([["a", { x: 0, y: 0 }]]), 0.25)
    expect(drawn[0]?.position).toEqual({ x: 25, y: 0 })
    expect(drawn[1]).toBe(nodes[1])
  })
})

describe("easeGlide", () => {
  it("runs from start to end and slows down", () => {
    expect(easeGlide(0)).toBe(0)
    expect(easeGlide(1)).toBe(1)
    expect(easeGlide(2)).toBe(1)
    expect(easeGlide(0.5)).toBeGreaterThan(0.5)
  })
})
