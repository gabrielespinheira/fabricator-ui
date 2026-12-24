import { describe, expect, it } from "vitest"

import {
  addGradientStop,
  getColorAt,
  getFillCss,
  getGradientCss,
  type GradientValue,
  moveGradientStop,
  removeGradientStop,
  reverseGradient,
} from "./control-gradient-model"

const gradient: GradientValue = {
  type: "linear",
  angle: 90,
  stops: [
    { color: "#000000", position: 0 },
    { color: "#ffffff", position: 100 },
  ],
}

describe("gradients", () => {
  it("writes CSS with the stops in order", () => {
    expect(
      getGradientCss({ ...gradient, stops: [...gradient.stops].reverse() })
    ).toBe("linear-gradient(90deg, #000000 0%, #ffffff 100%)")
    expect(getGradientCss({ ...gradient, type: "radial" })).toBe(
      "radial-gradient(circle, #000000 0%, #ffffff 100%)"
    )
    expect(getGradientCss({ ...gradient, type: "conic" })).toBe(
      "conic-gradient(from 90deg, #000000 0%, #ffffff 100%)"
    )
  })

  it("mixes the color between two stops, and holds the ends", () => {
    expect(getColorAt(gradient.stops, 50)).toBe("#808080")
    expect(
      getColorAt([{ color: "#ff0000", position: 40 }, gradient.stops[1]!], 10)
    ).toBe("#ff0000")
  })

  it("adds a stop in the color already there", () => {
    const { value, index } = addGradientStop(gradient, 25.4)
    expect(index).toBe(1)
    expect(value.stops[1]).toEqual({ color: "#404040", position: 25 })
  })

  it("follows a stop past its neighbour", () => {
    const three = addGradientStop(gradient, 50).value
    const { value, index } = moveGradientStop(three, 0, 80)
    expect(index).toBe(1)
    expect(value.stops.map(({ position }) => position)).toEqual([50, 80, 100])
    expect(moveGradientStop(three, 0, -20).value.stops[0]?.position).toBe(0)
  })

  it("keeps two stops", () => {
    expect(removeGradientStop(gradient, 0)).toBe(gradient)
    const three = addGradientStop(gradient, 50).value
    expect(removeGradientStop(three, 1)).toEqual(gradient)
  })

  it("turns around", () => {
    expect(reverseGradient(gradient).stops).toEqual([
      { color: "#ffffff", position: 0 },
      { color: "#000000", position: 100 },
    ])
  })

  it("writes any fill as a CSS background", () => {
    expect(getFillCss({ type: "solid", color: "#ff0000" })).toBe("#ff0000")
    expect(getFillCss({ type: "gradient", gradient })).toContain("linear")
    expect(
      getFillCss({ type: "image", src: 'https://x.test/a".png', fit: "fill" })
    ).toBe('url("https://x.test/a%22.png") center / cover no-repeat')
  })
})
