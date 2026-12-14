import { describe, expect, it } from "vitest"

import { getBottomNavBadge } from "./bottom-nav-model"

describe("getBottomNavBadge", () => {
  it("shows nothing for no badge, false, zero or an empty string", () => {
    expect(getBottomNavBadge(undefined)).toBeUndefined()
    expect(getBottomNavBadge(false)).toBeUndefined()
    expect(getBottomNavBadge(0)).toBeUndefined()
    expect(getBottomNavBadge("")).toBeUndefined()
  })

  it("shows a dot for true", () => {
    expect(getBottomNavBadge(true)).toEqual({ kind: "dot" })
  })

  it("shows a count up to 99, then 99+", () => {
    expect(getBottomNavBadge(3)).toEqual({ kind: "count", text: "3" })
    expect(getBottomNavBadge(99)).toEqual({ kind: "count", text: "99" })
    expect(getBottomNavBadge(100)).toEqual({ kind: "count", text: "99+" })
  })

  it("ignores counts that aren't positive whole numbers", () => {
    expect(getBottomNavBadge(-2)).toBeUndefined()
    expect(getBottomNavBadge(Number.NaN)).toBeUndefined()
    expect(getBottomNavBadge(2.6)).toEqual({ kind: "count", text: "2" })
  })

  it("shows a string as it is", () => {
    expect(getBottomNavBadge("New")).toEqual({ kind: "count", text: "New" })
  })
})
