import { describe, expect, it } from "vitest"

import { summarizeFrameSamples } from "./frame-samples"

describe("native performance frame samples", () => {
  it("reports gaps between JS animation frame callbacks in milliseconds", () => {
    expect(summarizeFrameSamples([100, 108, 116, 149, 157])).toEqual({
      count: 4,
      medianMs: 8,
      p95Ms: 33,
      maxMs: 33,
    })
  })

  it("requires two timestamps to measure a frame interval", () => {
    expect(summarizeFrameSamples([100])).toBeNull()
  })
})
