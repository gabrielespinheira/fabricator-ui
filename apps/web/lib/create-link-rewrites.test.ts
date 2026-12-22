import { describe, expect, it } from "vitest"

import { setupParsers } from "@/app/(app)/(create)/lib/setup"
import { playgroundParsers } from "@/app/(view)/app-shell/_lib/options"

import { CREATE_URL_KEYS, createLinkRewrites } from "./create-link-rewrites.mjs"

describe("createLinkRewrites", () => {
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

  it("sends /create to the request-time page when any of them is present", () => {
    // One condition per rewrite: they are alternatives, and Vercel allows at
    // most 16 in one route.
    expect(createLinkRewrites).toEqual(
      CREATE_URL_KEYS.map((key) => ({
        source: "/create",
        has: [{ type: "query", key }],
        destination: "/create/link",
      }))
    )
  })
})
