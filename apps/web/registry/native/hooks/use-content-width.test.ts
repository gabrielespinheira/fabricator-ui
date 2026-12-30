import { describe, expect, it } from "vitest"

import {
  CONTAINER_SIZES,
  type ContainerSize,
  reaches,
} from "./use-content-width"

const SIZES = Object.keys(CONTAINER_SIZES) as ContainerSize[]

describe("reaches", () => {
  it("uses Tailwind's container sizes at 16pt to the rem", () => {
    expect(CONTAINER_SIZES).toEqual({
      sm: 24 * 16,
      md: 28 * 16,
      lg: 32 * 16,
      xl: 36 * 16,
      "2xl": 42 * 16,
      "3xl": 48 * 16,
      "4xl": 56 * 16,
    })
  })

  it("matches from the size itself up, as min-width queries do", () => {
    expect(reaches(671.5, "2xl")).toBe(false)
    expect(reaches(672, "2xl")).toBe(true)
  })

  it("matches nothing before the first layout", () => {
    expect(SIZES.filter((size) => reaches(0, size))).toEqual([])
  })
})
