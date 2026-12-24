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
    expect(reaches(767, "3xl")).toBe(false)
    expect(reaches(768, "3xl")).toBe(true)
    expect(reaches(896, "4xl")).toBe(true)
  })

  it("matches nothing before the first layout", () => {
    for (const size of Object.keys(CONTAINER_SIZES)) {
      expect(reaches(0, size as keyof typeof CONTAINER_SIZES)).toBe(false)
    }
  })
})
