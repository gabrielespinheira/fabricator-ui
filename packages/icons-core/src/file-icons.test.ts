import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { loadFileIcons, transformFileSvg } from "./file-icons"
import { compileFileIcons } from "./files/compile"
import { FILE_PALETTE } from "./files/palette"
import { measureIconFootprint } from "./icon-footprint"
import { FILE_SOURCES } from "./paths"
import { renderFileSvg } from "./runtime/file-svg"

const { icons, palette } = loadFileIcons()

function contrast(a: string, b: string) {
  const [light, dark] = [a, b]
    .map((hex) => {
      const [red, green, blue] = [1, 3, 5]
        .map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!
    })
    .sort((x, y) => y - x)
  return (light! + 0.05) / (dark! + 0.05)
}

describe("file artwork", () => {
  it("ships the drawings in src/files (run `files` after changing one)", () => {
    const directory = path.join(FILE_SOURCES, "icons")
    const compiled = compileFileIcons()
    expect(fs.readdirSync(directory).sort()).toEqual(
      [...compiled.keys()].map((name) => `${name}.svg`).sort()
    )
    const stale = [...compiled].filter(
      ([name, svg]) =>
        fs.readFileSync(path.join(directory, `${name}.svg`), "utf8") !== svg
    )
    expect(stale.map(([name]) => name)).toEqual([])
  })

  it("keeps every published name and an open twin for each folder", () => {
    const names = new Set(icons.map(({ name }) => name))
    expect(names.size).toBe(249)
    for (const name of names)
      if (/^(default-)?folder/.test(name) && !name.endsWith("-open"))
        expect(names.has(`${name}-open`), name).toBe(true)
  })

  it("paints with solid hues and one translucent part behind", () => {
    const hues = new Set<string>()
    for (const { name, node } of icons) {
      expect(node.length, name).toBeLessThanOrEqual(3)
      for (const [tag, attributes] of node) {
        expect(tag, name).toBe("path")
        hues.add(/--file-icon-([a-z-]+)/.exec(attributes.fill!)![1]!)
      }
      const layers = node.map(([, attributes]) => attributes["fill-opacity"])
      // Only the first path, behind everything else, may be translucent.
      expect(["0.45", undefined], name).toContain(layers[0])
      expect(layers.slice(1).filter(Boolean), name).toEqual([])
    }
    expect([...hues].sort()).toEqual(Object.keys(FILE_PALETTE).sort())
  })

  it("reads at 3:1 or more on the light and dark page", () => {
    for (const [hue, { light, dark }] of Object.entries(FILE_PALETTE)) {
      expect(contrast(light, "#fafafa"), hue).toBeGreaterThanOrEqual(3)
      expect(contrast(dark, "#171717"), hue).toBeGreaterThanOrEqual(3)
    }
  })

  it("keeps artwork inside the shared frame, at one scale for folders", () => {
    for (const icon of icons) {
      const { edge } = measureIconFootprint(
        renderFileSvg(icon, palette, "light")
      )
      expect(edge, icon.name).toBeLessThan(12)
      if (icon.name.includes("folder"))
        expect(icon.opticalScale, icon.name).toBeUndefined()
    }
  })
})

describe("file source format", () => {
  const blue = { blue: { light: "#4565d6", dark: "#5d80ff" } }
  const svg = (path: string, grid = 24) =>
    `<svg viewBox="0 0 ${grid} ${grid}">${path}</svg>`

  it("turns a hue into an overridable theme colour and keeps geometry", () => {
    expect(
      transformFileSvg(
        svg('<path data-hue="blue" fill-opacity=".45" d="M1 1h4v4Z"/>'),
        blue
      )
    ).toEqual([
      [
        "path",
        {
          d: "M1 1h4v4Z",
          "fill-opacity": ".45",
          fill: "var(--file-icon-blue, light-dark(#4565d6, #5d80ff))",
        },
      ],
    ])
  })

  it.each([
    ["an unknown hue", svg('<path data-hue="peach" d="M1 1h4v4Z"/>')],
    ["a raw colour", svg('<path data-hue="blue" fill="#abcdef"/>')],
    ["another grid", svg('<path data-hue="blue" d="M1 1h4v4Z"/>', 16)],
  ])("refuses %s", (_, source) =>
    expect(() => transformFileSvg(source, blue)).toThrow()
  )
})
