import { describe, expect, it } from "vitest"

import { isImeComposing } from "./keyboard-model"

describe("isImeComposing", () => {
  it("is false for a plain Enter", () => {
    expect(isImeComposing({ isComposing: false, keyCode: 13 })).toBe(false)
  })

  it("is true while the browser reports a composition", () => {
    expect(isImeComposing({ isComposing: true, keyCode: 13 })).toBe(true)
  })

  it("is true for Safari's confirming keydown, reported after compositionend", () => {
    expect(isImeComposing({ isComposing: false, keyCode: 229 })).toBe(true)
  })
})
