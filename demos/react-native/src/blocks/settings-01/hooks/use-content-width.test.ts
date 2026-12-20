import { describe, expect, it } from "vitest"

import { CONTAINER_SIZES, reaches } from "./use-content-width"

describe("reaches", () => {
  it("uses Tailwind's container size at 16pt to the rem", () => {
    expect(CONTAINER_SIZES).toEqual({ md: 28 * 16 })
  })

  it("matches from the size itself up, as min-width queries do", () => {
    expect(reaches(447.5, "md")).toBe(false)
    expect(reaches(448, "md")).toBe(true)
  })

  it("matches nothing before the first layout", () => {
    expect(reaches(0, "md")).toBe(false)
  })

  // The width a card's fields get on the devices the demo is checked on.
  it("stacks the rows on an iPhone and sets them side by side on an iPad", () => {
    const iPhone = 326
    const iPad = 624
    expect(reaches(iPhone, "md")).toBe(false)
    expect(reaches(iPad, "md")).toBe(true)
  })
})
