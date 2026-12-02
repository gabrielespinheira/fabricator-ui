import { describe, expect, it } from "vitest"

import { toggleEffect } from "./text-motion-effects"

describe("toggleEffect", () => {
  it("adds an effect that is off", () => {
    expect(toggleEffect(["fade"], "blur")).toEqual(["fade", "blur"])
  })

  it("removes an effect that is on", () => {
    expect(toggleEffect(["fade", "blur"], "fade")).toEqual(["blur"])
  })

  it("keeps the last effect, so the text always plays something", () => {
    expect(toggleEffect(["rise"], "rise")).toEqual(["rise"])
  })

  it("keeps the effects in their catalogue order", () => {
    expect(toggleEffect(["rise", "fade"], "blur")).toEqual([
      "fade",
      "blur",
      "rise",
    ])
  })
})
