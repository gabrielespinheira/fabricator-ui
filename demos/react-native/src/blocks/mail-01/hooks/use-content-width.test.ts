import { describe, expect, it } from "vitest"

import { CONTAINER_SIZES, reaches } from "./use-content-width"

describe("reaches", () => {
  it("uses Tailwind's container sizes at 16pt to the rem", () => {
    expect(CONTAINER_SIZES.md).toBe(28 * 16)
    expect(CONTAINER_SIZES.lg).toBe(32 * 16)
  })

  it("matches from the size itself up, as min-width queries do", () => {
    expect(reaches(447.5, "md")).toBe(false)
    expect(reaches(448, "md")).toBe(true)
    expect(reaches(511, "lg")).toBe(false)
    expect(reaches(512, "lg")).toBe(true)
  })

  it("matches nothing before the first layout", () => {
    expect(reaches(0, "md")).toBe(false)
  })

  // The thread's column on the phone, and beside the list on an iPad.
  it("folds the avatars and the dates on a phone only", () => {
    const iPhone = 358
    const iPad = 600
    expect([reaches(iPhone, "md"), reaches(iPhone, "lg")]).toEqual([
      false,
      false,
    ])
    expect([reaches(iPad, "md"), reaches(iPad, "lg")]).toEqual([true, true])
  })
})
