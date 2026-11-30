import { readdirSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { getShowcasePath, isShowcaseSlug, SHOWCASE_SLUGS } from "./showcases"

const SHOWCASE_FILES = readdirSync(path.join(__dirname, "../_showcases"))
  .filter((file) => file.endsWith(".tsx") && file !== "index.tsx")
  .map((file) => file.replace(/\.tsx$/, ""))

describe("SHOWCASE_SLUGS", () => {
  it("lists exactly the showcase files", () => {
    expect([...SHOWCASE_SLUGS].sort()).toEqual([...SHOWCASE_FILES].sort())
  })
})

describe("isShowcaseSlug", () => {
  it("accepts a showcase and rejects anything else", () => {
    expect(isShowcaseSlug("area-chart")).toBe(true)
    expect(isShowcaseSlug("dialog")).toBe(false)
    expect(isShowcaseSlug("../page")).toBe(false)
  })
})

describe("getShowcasePath", () => {
  it("points the Code tab at the showcase's file", () => {
    expect(getShowcasePath("switch")).toBe(
      "app/(app)/components/_showcases/switch.tsx"
    )
  })
})
