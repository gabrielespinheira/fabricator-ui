import { describe, expect, it } from "vitest"

import { isImeComposing, isTypingTarget } from "./keyboard-model"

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

describe("isTypingTarget", () => {
  it("is true in fields and lists that take letters", () => {
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true)
    expect(isTypingTarget({ tagName: "INPUT", type: "email" })).toBe(true)
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true)
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(
      true
    )
    expect(
      isTypingTarget({ tagName: "BUTTON", getAttribute: () => "combobox" })
    ).toBe(true)
  })

  it("is false where nothing is typed", () => {
    expect(isTypingTarget(null)).toBe(false)
    expect(isTypingTarget({ tagName: "INPUT", type: "checkbox" })).toBe(false)
    expect(
      isTypingTarget({ tagName: "BUTTON", getAttribute: () => null })
    ).toBe(false)
  })
})
