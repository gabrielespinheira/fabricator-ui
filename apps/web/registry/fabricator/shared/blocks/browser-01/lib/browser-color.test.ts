import { describe, expect, it } from "bun:test"

import { getSpaceShades } from "@/registry/fabricator/shared/blocks/browser-01/lib/browser-color"
import {
  formatHex,
  oklchToRgb,
  parseColor,
} from "@/registry/fabricator/shared/lib/color-model"

function getLuminance(color: string) {
  const { r, g, b } = parseColor(color)!
  const [red, green, blue] = [r, g, b].map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function getContrast(a: string, b: string) {
  const [dark, light] = [getLuminance(a), getLuminance(b)].toSorted(
    (x, y) => x - y
  ) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

describe("a space's colour", () => {
  it("keeps names readable on any colour a person picks", () => {
    const picked = ["#000000", "#ffffff", "#808080", "#ffff00", "#0000ff"]
    for (let hue = 0; hue < 360; hue += 10) {
      for (const lightness of [0.3, 0.6, 0.9]) {
        picked.push(formatHex({ ...oklchToRgb(lightness, 0.25, hue), a: 1 }))
      }
    }
    for (const color of picked) {
      const { light, dark } = getSpaceShades(color)
      expect(getContrast(light.frame, light.muted)).toBeGreaterThan(5)
      expect(getContrast(dark.frame, dark.muted)).toBeGreaterThan(5)
    }
  })

  it("takes grey for a colour it can't read", () => {
    expect(getSpaceShades("not a colour")).toEqual(getSpaceShades("#808080"))
  })
})
