import { describe, expect, it } from "vitest"

import { getGridColumns } from "./icons-model"

describe("the icon grid", () => {
  it("fits as many tiles as the width holds, as the website's grid does", () => {
    expect(getGridColumns(400, 24)).toEqual({ columns: 4, tile: 94 })
    expect(getGridColumns(1000, 24)).toEqual({ columns: 12, tile: 76 })
  })

  it("gives large previews bigger tiles", () => {
    expect(getGridColumns(400, 32).columns).toBe(3)
    expect(getGridColumns(400, 48).columns).toBe(3)
  })

  it("keeps at least three columns on the narrowest screen", () => {
    expect(getGridColumns(200, 48).columns).toBe(3)
  })

  it("draws nothing before the width is known", () => {
    expect(getGridColumns(0, 24)).toEqual({ columns: 0, tile: 0 })
  })
})
