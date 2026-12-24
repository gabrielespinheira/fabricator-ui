import { describe, expect, it } from "vitest"

import { PLAYGROUNDS } from "../_components/playgrounds"
import { PLAYGROUND_SLUGS } from "./playground-slugs"

describe("PLAYGROUND_SLUGS", () => {
  it("lists exactly the components with a playground, and their controls", () => {
    expect(Object.fromEntries(PLAYGROUND_SLUGS)).toEqual(
      Object.fromEntries(
        Object.entries(PLAYGROUNDS).map(([slug, { controls }]) => [
          slug,
          controls.length,
        ])
      )
    )
  })
})
