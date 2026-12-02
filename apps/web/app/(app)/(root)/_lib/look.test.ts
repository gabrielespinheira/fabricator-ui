import { describe, expect, it } from "vitest"

import { getPreviewDevice } from "./look"

describe("getPreviewDevice", () => {
  it("lays the desktop screen out at 1280px in its window", () => {
    expect(getPreviewDevice("mac")).toMatchObject({
      variant: "safari",
      viewport: 1280,
    })
  })

  it("lays the phone screen out at the phone's own width", () => {
    expect(getPreviewDevice("iphone")).toMatchObject({
      variant: "iphone",
      viewport: 402,
    })
  })
})
