import { parseSync } from "svgson"
import { describe, expect, it } from "vitest"

import { isKebabCase } from "../names"
import { compileEmoji } from "./draw"
import { emojiKey, emojiName, loadEmojis, renderEmojiSvg } from "./index"

const emojis = loadEmojis()

describe("loadEmojis", () => {
  it("draws every Unicode 17 emoji once, skin tones aside", () => {
    expect(emojis).toHaveLength(1914)
    expect(new Set(emojis.map(({ emoji }) => emojiKey(emoji))).size).toBe(1914)
    expect(new Set(emojis.map(({ name }) => name)).size).toBe(1914)
    expect(emojis.filter(({ name }) => !isKebabCase(name))).toEqual([])
  })

  it("compiles to plain shapes: no ids, gradients, filters or text", () => {
    const allowed = new Set(["g", "path", "circle", "ellipse", "rect"])
    for (const { emoji, source } of emojis) {
      const svg = renderEmojiSvg(source)
      expect(() => parseSync(svg), emoji).not.toThrow()
      const tags = [...svg.matchAll(/<([a-zA-Z]+)/g)].map((match) => match[1]!)
      expect(
        tags.slice(1).filter((tag) => !allowed.has(tag)),
        emoji
      ).toEqual([])
      expect(svg, emoji).not.toMatch(/ id=|url\(|NaN|undefined|Infinity/)
      expect(svg.length, emoji).toBeLessThan(10_000)
    }
  })
})

describe("emojiName", () => {
  it.each([
    ["flag: Côte d’Ivoire", "flag-cote-divoire"],
    ["flag: Trinidad & Tobago", "flag-trinidad-and-tobago"],
    ["keycap: #", "keycap-hash"],
    ["Japanese “here” button", "japanese-here-button"],
  ])("turns %s into %s", (title, name) => {
    expect(emojiName(title)).toBe(name)
  })
})

describe("compileEmoji", () => {
  it("draws, softens and strokes shapes", () => {
    expect(compileEmoji("r2 c12 12 5")).toBe(
      '<circle cx="12" cy="12" r="5" fill="#fb5165"/>'
    )
    expect(compileEmoji("#112233/2b M1 1L5 5")).toContain(
      'stroke="#112233" stroke-width="2" stroke-linecap="butt"'
    )
  })

  it("mirrors around the middle of the canvas", () => {
    expect(compileEmoji("%r2 c5 12 2").match(/<circle/g)).toHaveLength(2)
  })

  it("cuts only what crosses a clip", () => {
    const inside = compileEmoji("< r4 4 16 16; r2 c12 12 5; >")
    const across = compileEmoji("< r4 4 16 16; r2 c4 12 5; >")
    expect(inside).toContain("<circle")
    expect(across).toContain("<path")
    const xs = [...across.matchAll(/[ML](-?[\d.]+) /g)].map((m) => Number(m[1]))
    expect(Math.min(...xs)).toBe(4)
  })

  it("fits a drawing that leaves the canvas", () => {
    expect(compileEmoji("r2 c12 -1 4")).toContain("matrix(1 0 0 1 0 5)")
    expect(compileEmoji("r2 r-3 0 30 10")).toContain("matrix(0.8 0 0 0.8")
    expect(compileEmoji("r2 c12 12 12")).not.toContain("transform")
  })

  it.each([
    ["z9 c1 1 1", "Unknown emoji colour"],
    ["r2 c12 12", "Missing number"],
    ["[t1 1 k.5; r2 c1 1 1; ]", "Cannot read"],
    ["[t1 1; r2 c1 1 1", "Unclosed group"],
  ])("rejects %s", (source, message) => {
    expect(() => compileEmoji(source)).toThrow(message)
  })
})
