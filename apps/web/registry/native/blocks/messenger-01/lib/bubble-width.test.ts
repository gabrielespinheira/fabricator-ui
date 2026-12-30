import { describe, expect, it } from "vitest"

import { getBubbleMaxWidth } from "@/registry/native/blocks/messenger-01/lib/bubble-width"

describe("getBubbleMaxWidth", () => {
  it("leaves a narrow transcript to the bubble's own cap", () => {
    expect(getBubbleMaxWidth(0, 16)).toBeUndefined()
    expect(getBubbleMaxWidth(390, 16)).toBeUndefined()
    expect(getBubbleMaxWidth(575, 16)).toBeUndefined()
  })

  it("leaves 128 beside a bubble from 36rem", () => {
    expect(getBubbleMaxWidth(576, 16)).toBe(416)
    expect(getBubbleMaxWidth(600, 16)).toBe(440)
  })

  it("stops at 480, however wide the transcript", () => {
    expect(getBubbleMaxWidth(640, 16)).toBe(480)
    expect(getBubbleMaxWidth(1376, 16)).toBe(480)
  })
})
