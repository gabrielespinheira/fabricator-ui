import { describe, expect, it } from "vitest"

import { CONTAINER_SIZES, reaches } from "./use-content-width"

describe("reaches", () => {
  it("uses Tailwind's container sizes at 16pt to the rem", () => {
    expect(CONTAINER_SIZES).toEqual({ "2xl": 42 * 16, "3xl": 48 * 16 })
  })

  it("matches from the size itself up, as min-width queries do", () => {
    expect(reaches(671, "2xl")).toBe(false)
    expect(reaches(672, "2xl")).toBe(true)
    expect(reaches(767.5, "3xl")).toBe(false)
    expect(reaches(768, "3xl")).toBe(true)
  })

  it("matches nothing before the first layout", () => {
    expect(reaches(0, "2xl")).toBe(false)
    expect(reaches(0, "3xl")).toBe(false)
  })
})
