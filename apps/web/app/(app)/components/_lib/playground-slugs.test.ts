import { describe, expect, it } from "vitest"

import { PLAYGROUNDS } from "../_components/playgrounds"
import { PLAYGROUND_SLUGS } from "./playground-slugs"

describe("PLAYGROUND_SLUGS", () => {
  it("lists exactly the components with a playground", () => {
    expect([...PLAYGROUND_SLUGS].sort()).toEqual(
      Object.keys(PLAYGROUNDS).sort()
    )
  })
})
