import { describe, expect, it } from "vitest"

import {
  advanceExport,
  EXPORT_SECONDS,
  EXPORT_TICK,
} from "@/registry/native/blocks/settings-01/hooks/use-settings-export"

describe("advanceExport", () => {
  it("moves a running export on by one tick of the website's eight seconds", () => {
    expect(EXPORT_SECONDS).toBe(8)
    expect(EXPORT_TICK).toBe(120)
    expect(advanceExport({ kind: "running", progress: 0 })).toEqual({
      kind: "running",
      progress: 1.5,
    })
  })

  it("is ready once it reaches the end", () => {
    expect(advanceExport({ kind: "running", progress: 98.5 })).toEqual({
      kind: "ready",
    })
  })

  it("leaves an idle or ready export alone", () => {
    const idle = { kind: "idle" } as const
    const ready = { kind: "ready" } as const
    expect(advanceExport(idle)).toBe(idle)
    expect(advanceExport(ready)).toBe(ready)
  })

  it("takes the website's length from start to ready", () => {
    let state = advanceExport({ kind: "running", progress: 0 })
    let ticks = 1
    while (state.kind === "running") {
      state = advanceExport(state)
      ticks += 1
    }
    expect(ticks * EXPORT_TICK).toBeGreaterThanOrEqual(EXPORT_SECONDS * 1000)
    expect((ticks - 1) * EXPORT_TICK).toBeLessThan(EXPORT_SECONDS * 1000)
  })
})
