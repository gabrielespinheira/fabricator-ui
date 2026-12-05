import { describe, expect, it } from "vitest"

import { InvalidStageWidthError, parseStage } from "./stage"

describe("parseStage", () => {
  it("leaves the example as it is without ?stage", () => {
    expect(parseStage(undefined)).toBeNull()
  })

  it("centres the example at its own width for a bare ?stage", () => {
    expect(parseStage("")).toEqual({ width: undefined })
  })

  it("sets the example's width in rem or px", () => {
    expect(parseStage("24rem")).toEqual({ width: "24rem" })
    expect(parseStage("380px")).toEqual({ width: "380px" })
    expect(parseStage("22.5rem")).toEqual({ width: "22.5rem" })
  })

  it("rejects any other width", () => {
    for (const value of ["24", "50%", "calc(1px)", "1rem;color:red", "-4rem"])
      expect(() => parseStage(value)).toThrow(InvalidStageWidthError)
  })

  it("reads the first of repeated values", () => {
    expect(parseStage(["30rem", "10rem"])).toEqual({ width: "30rem" })
  })
})
