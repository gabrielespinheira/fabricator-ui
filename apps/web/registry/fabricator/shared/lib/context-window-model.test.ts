import { describe, expect, it } from "vitest"

import {
  formatContextTokens,
  getContextUsage,
  type ContextCategory,
} from "./context-window-model"

const categories: ContextCategory[] = [
  { id: "system", label: "System prompt", tokens: 3_100 },
  { id: "tools", label: "Tools", tokens: 9_600 },
  {
    id: "conversation",
    label: "Conversation",
    tokens: 65_500,
    estimated: true,
  },
]

describe("getContextUsage", () => {
  it("adds up the categories against the limit", () => {
    expect(getContextUsage(categories, 200_000)).toMatchObject({
      used: 78_200,
      free: 121_800,
      percent: 39,
      level: "calm",
      isEstimated: true,
    })
  })

  it("gives each category its share of the window", () => {
    expect(getContextUsage(categories, 200_000).shares).toEqual([
      1.55, 4.8, 32.75,
    ])
  })

  it("uses the composer meter's levels", () => {
    const at = (tokens: number) =>
      getContextUsage([{ id: "a", label: "A", tokens }], 100).level
    expect(at(69)).toBe("calm")
    expect(at(70)).toBe("high")
    expect(at(90)).toBe("full")
  })

  it("never runs past the window", () => {
    expect(
      getContextUsage([{ id: "a", label: "A", tokens: 230 }], 200)
    ).toMatchObject({ free: 0, percent: 100, level: "full" })
  })

  it("has only the total without a limit", () => {
    expect(getContextUsage(categories)).toEqual({
      used: 78_200,
      isEstimated: true,
      free: undefined,
      percent: undefined,
      level: "calm",
      shares: [],
    })
  })
})

describe("formatContextTokens", () => {
  it("marks an estimate with a tilde", () => {
    expect(formatContextTokens(65_500, true)).toBe("~66K")
    expect(formatContextTokens(3_100)).toBe("3K")
  })
})
