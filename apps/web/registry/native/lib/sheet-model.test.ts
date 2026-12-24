import { describe, expect, it } from "vitest"

import {
  getClosedOffset,
  getDismissDuration,
  getDragOffset,
  getDrawerOverlay,
  getDrawerSnapSizes,
  getFloatingFrame,
  getNextSnapSize,
  getOverlayOpacity,
  getSideForSwipe,
  getSwipeAxis,
  type SheetSide,
  shouldDismissSheet,
} from "@/registry/native/lib/sheet-model"

// Toward closing: down for a bottom sheet, up for a top one, and so on.
const CLOSING: Record<SheetSide, number> = {
  bottom: 1,
  top: -1,
  right: 1,
  left: -1,
}
const SIDES: SheetSide[] = ["bottom", "top", "right", "left"]

describe("shouldDismissSheet", () => {
  const release = (
    side: SheetSide,
    translation: number,
    velocity = 0,
    size = 400
  ) =>
    shouldDismissSheet({
      side,
      size,
      translation: translation * CLOSING[side],
      velocity: velocity * CLOSING[side],
    })

  it.each(SIDES)("stays when released short of half way: %s", (side) => {
    expect(release(side, 199)).toBe(false)
  })

  it.each(SIDES)("dismisses when released past half way: %s", (side) => {
    expect(release(side, 200)).toBe(true)
  })

  it.each(SIDES)(
    "a flick toward closing dismisses from anywhere: %s",
    (side) => {
      expect(release(side, 20, 500)).toBe(true)
    }
  )

  it.each(SIDES)("a slow drag doesn't count as a flick: %s", (side) => {
    expect(release(side, 20, 499)).toBe(false)
  })

  it.each(SIDES)("a flick back keeps it open past half way: %s", (side) => {
    expect(release(side, 300, -500)).toBe(false)
  })

  it.each(SIDES)("dragging the wrong way never dismisses: %s", (side) => {
    expect(release(side, -300)).toBe(false)
  })

  it("needs a real drag on a small surface", () => {
    expect(release("bottom", 9, 0, 10)).toBe(false)
    expect(release("bottom", 10, 0, 10)).toBe(true)
  })

  it("a flick without travel isn't a swipe", () => {
    expect(release("bottom", 0, 900)).toBe(false)
    expect(release("bottom", -40, 900)).toBe(false)
  })

  it("doesn't dismiss before it has been measured", () => {
    expect(release("bottom", 300, 0, 0)).toBe(false)
  })
})

describe("getDragOffset", () => {
  it("follows the finger toward closing", () => {
    expect(getDragOffset("bottom", 120)).toBe(120)
    expect(getDragOffset("right", 120)).toBe(120)
    expect(getDragOffset("top", -120)).toBe(-120)
    expect(getDragOffset("left", -120)).toBe(-120)
  })

  it("resists the other way, and never reaches the finger", () => {
    const pulled = getDragOffset("bottom", -100)
    expect(pulled).toBeLessThan(0)
    expect(pulled).toBeGreaterThan(-100)
    expect(getDragOffset("top", 100)).toBe(-pulled)
    expect(Math.abs(getDragOffset("bottom", -1000))).toBeLessThan(100)
  })

  it("stays put with no movement", () => {
    expect(Math.abs(getDragOffset("bottom", 0))).toBe(0)
  })
})

describe("getClosedOffset", () => {
  it("sits past the edge the sheet is attached to", () => {
    expect(getClosedOffset("bottom", 300)).toBeGreaterThan(300)
    expect(getClosedOffset("right", 300)).toBeGreaterThan(300)
    expect(getClosedOffset("top", 300)).toBeLessThan(-300)
    expect(getClosedOffset("left", 300)).toBeLessThan(-300)
  })
})

describe("getDismissDuration", () => {
  it("takes the role's duration without a flick", () => {
    expect(
      getDismissDuration({ remaining: 300, velocity: 0, duration: 250 })
    ).toBe(250)
    expect(
      getDismissDuration({ remaining: 300, velocity: -800, duration: 250 })
    ).toBe(250)
  })

  it("is quicker the harder the flick", () => {
    const soft = getDismissDuration({
      remaining: 300,
      velocity: 1500,
      duration: 250,
    })
    const hard = getDismissDuration({
      remaining: 300,
      velocity: 3000,
      duration: 250,
    })
    expect(soft).toBe(200)
    expect(hard).toBe(100)
  })

  it("never runs longer than the role, or instantly", () => {
    expect(
      getDismissDuration({ remaining: 300, velocity: 100, duration: 250 })
    ).toBe(250)
    expect(
      getDismissDuration({ remaining: 1, velocity: 9000, duration: 250 })
    ).toBe(25)
  })

  it("stays zero when motion is off", () => {
    expect(
      getDismissDuration({ remaining: 300, velocity: 2000, duration: 0 })
    ).toBe(0)
  })
})

describe("swipe directions", () => {
  it("names the side a drawer swipes away toward", () => {
    expect(getSideForSwipe("down")).toBe("bottom")
    expect(getSideForSwipe("up")).toBe("top")
    expect(getSideForSwipe("left")).toBe("left")
    expect(getSideForSwipe("right")).toBe("right")
  })

  it("names the axis a side moves on", () => {
    expect(getSwipeAxis("top")).toBe("y")
    expect(getSwipeAxis("bottom")).toBe("y")
    expect(getSwipeAxis("left")).toBe("x")
    expect(getSwipeAxis("right")).toBe("x")
  })
})

describe("vertical drawer snap points", () => {
  it("sorts and deduplicates viewport fractions, points and units", () => {
    expect(
      getDrawerSnapSizes(
        [1, 0.5, "8rem", 400, "200px", 0, -2, "bogus", 960],
        800
      )
    ).toEqual([128, 200, 400, 800])
  })
  it("settles to a neighbour and closes only below the first stop", () => {
    const sizes = [200, 500, 800]
    expect(getNextSnapSize(sizes, 500, 200, 0)).toBe(200)
    expect(getNextSnapSize(sizes, 500, -15, -650)).toBe(800)
    expect(getNextSnapSize(sizes, 500, 40, 610)).toBe(200)
    expect(getNextSnapSize(sizes, 200, 110, 0)).toBe(0)
    expect(getNextSnapSize(sizes, 800, -100, 0)).toBe(800)
  })
})

describe("drawer overlay", () => {
  it("fades on a modal drawer and is absent on a non-modal one by default", () => {
    expect(getDrawerOverlay(undefined, true)).toBe("fade")
    expect(getDrawerOverlay(undefined, false)).toBe("none")
    expect(getDrawerOverlay(undefined, "trap-focus")).toBe("none")
  })
  it("keeps the overlay asked for, whatever the modality", () => {
    expect(getDrawerOverlay("static", true)).toBe("static")
    expect(getDrawerOverlay("none", true)).toBe("none")
    expect(getDrawerOverlay("fade", false)).toBe("fade")
  })
  it("follows the panel when it fades, and holds still when it doesn't", () => {
    const at = { fade: 1, travelled: 0.25, shown: 1 }
    expect(getOverlayOpacity("fade", at)).toBe(0.75)
    expect(getOverlayOpacity("static", at)).toBe(1)
    expect(getOverlayOpacity("static", { ...at, shown: 0 })).toBe(0)
    expect(getOverlayOpacity("none", at)).toBe(0)
    // Reduce Motion fades the scrim with the panel.
    expect(getOverlayOpacity("fade", { ...at, fade: 0.5, travelled: 0 })).toBe(
      0.5
    )
  })
})

describe("getFloatingFrame", () => {
  const safe = { top: 59, right: 0, bottom: 34, left: 0 }
  it("insets the edges a bottom drawer meets and clears the home indicator", () => {
    expect(getFloatingFrame("bottom", 8, safe)).toEqual({
      marginTop: 0,
      marginRight: 8,
      marginBottom: 8,
      marginLeft: 8,
      paddingTop: 0,
      paddingRight: 0,
      paddingBottom: 26,
      paddingLeft: 0,
    })
  })
  it("insets a side drawer on its edge, top and bottom", () => {
    expect(getFloatingFrame("left", 8, safe)).toEqual({
      marginTop: 8,
      marginRight: 0,
      marginBottom: 8,
      marginLeft: 8,
      paddingTop: 51,
      paddingRight: 0,
      paddingBottom: 26,
      paddingLeft: 0,
    })
  })
  it("keeps the safe areas of a panel on the edge with no inset", () => {
    const frame = getFloatingFrame("top", 0, { ...safe, left: 44 })
    expect(frame.marginTop).toBe(0)
    expect(frame.paddingTop).toBe(59)
    expect(frame.paddingLeft).toBe(44)
    expect(frame.paddingBottom).toBe(0)
  })
})
