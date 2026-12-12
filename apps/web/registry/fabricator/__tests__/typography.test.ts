import { describe, expect, it } from "vitest"

import { DENSITIES, toDensityVars } from "@/registry/fabricator/density"
import { getDensityVariables } from "@/registry/fabricator/density-variables"
import {
  FABRICATOR_FOUNDATIONS,
  FABRICATOR_PALETTE,
} from "@/registry/fabricator/foundations"
import { TYPE_SCALE } from "@/registry/fabricator/type-scale"
import { getDensityTokens } from "@/registry/native/lib/density-scale"

describe("regional type roles", () => {
  it("keeps titles distinct from controls and from each other at every density", () => {
    for (const [index, [size]] of TYPE_SCALE.label.entries()) {
      const [subtitle] = TYPE_SCALE.subtitle[index]
      const [title] = TYPE_SCALE.title[index]
      const [page] = TYPE_SCALE.page[index]
      expect(subtitle - size).toBeGreaterThanOrEqual(2)
      expect(title - subtitle).toBeGreaterThanOrEqual(3)
      expect(page - title).toBeGreaterThanOrEqual(4)
    }
  })

  it("uses the registered cuts even on fonts without variation axes", () => {
    const { theme } = FABRICATOR_PALETTE
    expect(theme["font-weight-medium"]).toBe("500")
    expect(theme["font-weight-semibold"]).toBe("600")
    for (const name of ["medium", "semibold"]) {
      expect(
        FABRICATOR_FOUNDATIONS.css[`@utility weight-${name}`]
      ).toMatchObject({
        "font-weight": theme[`font-weight-${name}`],
      })
    }
  })

  it.each([
    ["compact", 13, 16],
    ["default", 14, 18],
    ["spacious", 15, 20],
  ] as const)(
    "pairs the action size and line in %s density",
    (name, size, line) => {
      expect(toDensityVars(DENSITIES[name])).toMatchObject({
        "type-action-size": `${size / 16}rem`,
        "type-action-leading": String(line / size),
      })
      expect(getDensityVariables(DENSITIES[name])).toMatchObject({
        "--type-action-size": size,
        "--type-action-leading": line,
      })
    }
  )

  it("uses the same label size on phone and tablet at different control heights", () => {
    const phone = getDensityVariables(getDensityTokens("spacious"))
    const tablet = getDensityVariables(getDensityTokens("tablet"))
    expect(phone["--density-36"]).toBe(44)
    expect(tablet["--density-36"]).toBe(40)
    expect(tablet["--type-label-size"]).toBe(15)
    expect(tablet["--type-label-leading"]).toBe(phone["--type-label-leading"])
  })
})
