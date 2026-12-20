import { describe, expect, it } from "vitest"

import { setupParsers } from "@/app/(app)/(create)/lib/setup"
import { playgroundParsers } from "@/app/(view)/app-shell/_lib/options"

import {
  CREATE_URL_KEYS,
  createStaticRewrite,
} from "./create-static-rewrite.mjs"

describe("createStaticRewrite", () => {
  it("lists every key the wizard reads", () => {
    // A missing key serves its links the prerendered defaults, which then
    // change as the page hydrates.
    expect([...CREATE_URL_KEYS].sort()).toEqual(
      [
        "step",
        ...Object.keys(setupParsers),
        ...Object.keys(playgroundParsers),
      ].sort()
    )
  })

  it("serves /create prerendered only when none of them is present", () => {
    expect(createStaticRewrite.source).toBe("/create")
    expect(createStaticRewrite.missing.map(({ key }) => key)).toEqual(
      CREATE_URL_KEYS
    )
  })
})
