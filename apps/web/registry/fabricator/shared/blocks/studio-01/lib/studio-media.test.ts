import { describe, expect, it } from "vitest"

import {
  getPosterColumns,
  getPosterRatio,
  getStudioIntent,
} from "./studio-media"

describe("getStudioIntent", () => {
  it("follows the story's beats", () => {
    expect(getStudioIntent("A launch poster, 4 options")).toBe("posters")
    expect(
      getStudioIntent("[Poster · take 2](ref) Continue with this one")
    ).toBe("chose-take")
    expect(getStudioIntent("Now a launch film")).toBe("film")
    expect(
      getStudioIntent("[Launch film v1 at 0:04](ref) the logo lands late")
    ).toBe("revise-film")
    expect(getStudioIntent("Export the press kit")).toBe("press-kit")
    expect(getStudioIntent("[Poster · take 3](ref) Use this one")).toBe(
      "chose-take"
    )
    expect(
      getStudioIntent("[Poster · take 2](ref) More like this, warmer")
    ).toBe("more-posters")
  })
})

describe("getPosterRatio", () => {
  it("holds every take before any is made", () => {
    expect(getPosterRatio({})).toBe("12 / 4")
    expect(getPosterRatio({ aspect: "1:1", count: 3 })).toBe("3 / 1")
  })

  it("puts wide takes two by two", () => {
    expect(getPosterColumns({ aspect: "16:9" })).toBe(2)
    expect(getPosterRatio({ aspect: "16:9" })).toBe("32 / 18")
  })
})
