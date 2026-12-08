import { describe, expect, it } from "vitest"

import {
  getCarouselKeyAction,
  getCarouselStatus,
  getSlideLabel,
} from "./carousel-model"

describe("getCarouselKeyAction", () => {
  const horizontal = {
    orientation: "horizontal" as const,
    direction: "ltr" as const,
    isOwnTarget: true,
  }

  it("moves with the arrows along the carousel's axis", () => {
    expect(getCarouselKeyAction({ ...horizontal, key: "ArrowLeft" })).toBe(
      "previous"
    )
    expect(getCarouselKeyAction({ ...horizontal, key: "ArrowRight" })).toBe(
      "next"
    )
    expect(getCarouselKeyAction({ ...horizontal, key: "ArrowDown" })).toBeNull()
  })

  it("uses up and down for a vertical carousel", () => {
    const vertical = { ...horizontal, orientation: "vertical" as const }
    expect(getCarouselKeyAction({ ...vertical, key: "ArrowUp" })).toBe(
      "previous"
    )
    expect(getCarouselKeyAction({ ...vertical, key: "ArrowDown" })).toBe("next")
    expect(getCarouselKeyAction({ ...vertical, key: "ArrowRight" })).toBeNull()
  })

  it("mirrors left and right in right-to-left text", () => {
    const rtl = { ...horizontal, direction: "rtl" as const }
    expect(getCarouselKeyAction({ ...rtl, key: "ArrowLeft" })).toBe("next")
    expect(getCarouselKeyAction({ ...rtl, key: "ArrowRight" })).toBe("previous")
  })

  it("leaves keys meant for a field, link or button inside a slide", () => {
    expect(
      getCarouselKeyAction({
        ...horizontal,
        isOwnTarget: false,
        key: "ArrowLeft",
      })
    ).toBeNull()
  })
})

describe("getSlideLabel", () => {
  it("gives the slide's position", () => {
    expect(getSlideLabel(0, 5)).toBe("1 of 5")
    expect(getSlideLabel(4, 5)).toBe("5 of 5")
  })
})

describe("getCarouselStatus", () => {
  it("names the one slide in view", () => {
    expect(getCarouselStatus([2], 5)).toBe("Slide 3 of 5")
  })

  it("names the range when several slides are in view", () => {
    expect(getCarouselStatus([4, 2, 3], 10)).toBe("Slides 3 to 5 of 10")
  })

  it("says nothing before a slide is in view", () => {
    expect(getCarouselStatus([], 5)).toBe("")
  })
})
