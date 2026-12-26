import { describe, expect, test } from "bun:test"

import { getTextShade } from "./canvas-shades"
import { parseColor } from "./color-model"
import { getPaletteLiteral, PALETTE_COLORS } from "./palette-model"

function getLuminance(color: string) {
  const { r, g, b } = parseColor(color) ?? { r: 0, g: 0, b: 0 }
  const [red = 0, green = 0, blue = 0] = [r, g, b].map((value) => {
    const share = value / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

describe("words in a node's colour", () => {
  test("every palette colour reads on a white card in light mode", () => {
    for (const hue of Object.values(PALETTE_COLORS)) {
      const ink = getTextShade(getPaletteLiteral("mark", "light", hue), "light")
      expect(1.05 / (getLuminance(ink) + 0.05)).toBeGreaterThan(4.5)
    }
  })

  test("dark mode keeps the colour, which is pale enough", () => {
    expect(getTextShade("#8ab4ff", "dark")).toBe("#8ab4ff")
  })
})
