import { describe, expect, it } from "vitest"

import {
  getTooltipPlacement,
  TOOLTIP_ARROW_SIZE,
} from "@/registry/native/lib/tooltip-model"

const screen = { width: 390, height: 844 }
const insets = { top: 8, right: 8, bottom: 8, left: 8 }
const content = { width: 100, height: 24 }

function place(
  overrides: Partial<Parameters<typeof getTooltipPlacement>[0]> = {}
) {
  return getTooltipPlacement({
    side: "top",
    align: "center",
    sideOffset: 8,
    alignOffset: 0,
    trigger: { pageX: 150, pageY: 400, width: 40, height: 40 },
    content,
    screen,
    insets,
    ...overrides,
  })
}

const centreY = (p: { top: number }) => p.top + content.height / 2
const centreX = (p: { left: number }) => p.left + content.width / 2

describe("getTooltipPlacement", () => {
  it("centres a left or right tooltip on the trigger's middle", () => {
    for (const side of ["left", "right"] as const) {
      for (const height of [20, 40, 96]) {
        const trigger = { pageX: 150, pageY: 400, width: 40, height }
        const placement = place({ side, trigger })
        expect(placement.side).toBe(side)
        expect(centreY(placement)).toBe(400 + height / 2)
      }
    }
  })

  it("keeps the gap from the trigger on every side", () => {
    const trigger = { pageX: 150, pageY: 400, width: 40, height: 40 }
    expect(place({ side: "top" }).top).toBe(400 - 8 - 24)
    expect(place({ side: "bottom" }).top).toBe(440 + 8)
    expect(place({ side: "left" }).left).toBe(150 - 8 - 100)
    expect(place({ side: "right" }).left).toBe(190 + 8)
    expect(centreX(place({ side: "top", trigger }))).toBe(170)
  })

  it("aligns to the trigger's start and end edges", () => {
    expect(place({ align: "start" }).left).toBe(150)
    expect(place({ align: "end" }).left).toBe(190 - 100)
    expect(place({ side: "right", align: "start" }).top).toBe(400)
    expect(place({ side: "right", align: "end" }).top).toBe(440 - 24)
  })

  it("flips to the other side when the asked one has no room", () => {
    const nearTop = { pageX: 150, pageY: 12, width: 40, height: 40 }
    expect(place({ side: "top", trigger: nearTop }).side).toBe("bottom")
    const nearLeft = { pageX: 10, pageY: 400, width: 40, height: 40 }
    expect(place({ side: "left", trigger: nearLeft }).side).toBe("right")
    const nearRight = { pageX: 340, pageY: 400, width: 40, height: 40 }
    expect(place({ side: "right", trigger: nearRight }).side).toBe("left")
  })

  it("stays on the asked side when neither side has room", () => {
    const wide = { width: 380, height: 24 }
    const placement = place({ side: "left", content: wide })
    expect(placement.side).toBe("left")
  })

  it("clamps along the edge, and the arrow keeps pointing at the trigger", () => {
    const nearEdge = { pageX: 12, pageY: 400, width: 24, height: 24 }
    const placement = place({ trigger: nearEdge })
    expect(placement.left).toBe(8)
    // The trigger's middle is at 24, so 16 into the tooltip.
    expect(placement.arrowOffset).toBe(16 - TOOLTIP_ARROW_SIZE / 2)
  })

  it("centres the arrow when the tooltip is centred", () => {
    expect(place().arrowOffset).toBe(content.width / 2 - TOOLTIP_ARROW_SIZE / 2)
    expect(place({ side: "left" }).arrowOffset).toBe(
      content.height / 2 - TOOLTIP_ARROW_SIZE / 2
    )
  })

  it("keeps the arrow off the tooltip's rounded corners", () => {
    const nearEdge = { pageX: 0, pageY: 400, width: 8, height: 24 }
    const placement = place({ trigger: nearEdge })
    expect(placement.arrowOffset).toBeGreaterThanOrEqual(5)
  })

  it("applies the align offset along the trigger", () => {
    expect(place({ alignOffset: 6 }).left).toBe(120 + 6)
    expect(place({ side: "left", alignOffset: 6 }).top).toBe(408 + 6)
  })
})
