import { describe, expect, it } from "vitest"

import { getStudioIntent } from "./studio-media"

describe("getStudioIntent", () => {
  it("follows the story's beats", () => {
    expect(getStudioIntent("A launch poster, 4 options")).toBe("posters")
    expect(
      getStudioIntent("[Poster · take 2](ref) Continue with this one")
    ).toBe("chose-take")
    expect(getStudioIntent("Now a launch film")).toBe("film")
    expect(
      getStudioIntent("[Launch film v1 at 0:04](ref) the logo lands late")
    ).toBe("revise-film")
    expect(getStudioIntent("Export the press kit")).toBe("press-kit")
  })
})
