import { describe, expect, it } from "vitest"

import { DENSITIES, toDensityVars } from "@/registry/fabricator/density"
import { getDensityVariables } from "@/registry/fabricator/density-variables"
import { getDensityTokens } from "@/registry/native/lib/density-scale"

describe("regional type roles", () => {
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
