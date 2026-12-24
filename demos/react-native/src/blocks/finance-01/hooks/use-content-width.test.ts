import { describe, expect, it } from "vitest"

import { CONTAINER_SIZES, reaches } from "./use-content-width"

describe("reaches", () => {
  it("uses Tailwind's container sizes at 16pt to the rem", () => {
    expect(CONTAINER_SIZES).toEqual({
      sm: 24 * 16,
      md: 28 * 16,
      lg: 32 * 16,
      "2xl": 42 * 16,
      "3xl": 48 * 16,
      "4xl": 56 * 16,
    })
  })

  it("matches from the size itself up, as min-width queries do", () => {
    expect(reaches(511.5, "lg")).toBe(false)
    expect(reaches(512, "lg")).toBe(true)
    expect(reaches(671, "2xl")).toBe(false)
    expect(reaches(672, "2xl")).toBe(true)
  })

  it("matches nothing before the first layout", () => {
    for (const size of Object.keys(CONTAINER_SIZES)) {
      expect(reaches(0, size as keyof typeof CONTAINER_SIZES)).toBe(false)
    }
  })

  // The widths the overview sees on the devices the demo is checked on.
  it("lays out the iPhone, the tablet and the iPad as the website does", () => {
    const iPhone = 358
    const tablet = 716
    const iPadLandscape = 1064
    expect([reaches(iPhone, "lg"), reaches(iPhone, "2xl")]).toEqual([
      false,
      false,
    ])
    expect([reaches(tablet, "2xl"), reaches(tablet, "4xl")]).toEqual([
      true,
      false,
    ])
    expect(reaches(iPadLandscape, "4xl")).toBe(true)
  })
})
