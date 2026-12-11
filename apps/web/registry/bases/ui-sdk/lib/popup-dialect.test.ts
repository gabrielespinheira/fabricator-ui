import { describe, expect, it } from "vitest"

import {
  toAnchor,
  toFinalFocus,
  toInitialFocus,
  toOffset,
} from "./popup-dialect"

function rect(x: number, y: number, width: number, height: number) {
  return { x, y, width, height }
}

function resolve(setting: unknown) {
  return typeof setting === "function" ? setting() : setting
}

describe("toInitialFocus", () => {
  it("maps true and false to UI SDK's settings", () => {
    expect(toInitialFocus(undefined)).toBeUndefined()
    expect(toInitialFocus(true)).toBe("auto")
    expect(toInitialFocus(false)).toBe("none")
  })

  it("reads a ref or a function when the popup opens", () => {
    const element = { id: "save" }
    expect(resolve(toInitialFocus({ current: element }))).toBe(element)
    expect(resolve(toInitialFocus(() => element))).toBe(element)
  })

  it("leaves focus to the popup when a function returns no element", () => {
    expect(resolve(toInitialFocus(() => true))).toBeUndefined()
    expect(resolve(toInitialFocus({ current: null }))).toBeUndefined()
  })
})

describe("toFinalFocus", () => {
  it("maps true and false to UI SDK's settings", () => {
    expect(toFinalFocus(undefined)).toBeUndefined()
    expect(toFinalFocus(true)).toBe("trigger")
    expect(toFinalFocus(false)).toBe("none")
  })

  it("reads a ref or a function when the popup closes", () => {
    const element = { id: "date" }
    expect(resolve(toFinalFocus({ current: element }))).toBe(element)
    expect(resolve(toFinalFocus(() => element))).toBe(element)
    expect(resolve(toFinalFocus(() => false))).toBeUndefined()
  })
})

describe("toAnchor", () => {
  it("passes elements and empty anchors through", () => {
    const element = { getBoundingClientRect: () => rect(0, 0, 10, 10) }
    expect(toAnchor(element)).toBe(element)
    expect(toAnchor(null)).toBeNull()
    expect(toAnchor(undefined)).toBeUndefined()
  })

  it("measures a ref or a function on every read", () => {
    const element = { getBoundingClientRect: () => rect(4, 8, 120, 32) }
    const ref: { current: typeof element | null } = { current: null }
    const anchor = toAnchor(ref)
    if (!anchor || !("getBoundingClientRect" in anchor)) {
      throw new Error("Expected a virtual anchor")
    }
    expect(anchor.getBoundingClientRect()).toMatchObject({ width: 0 })
    ref.current = element
    expect(anchor.getBoundingClientRect()).toMatchObject({
      x: 4,
      y: 8,
      width: 120,
      height: 32,
    })

    const fromFunction = toAnchor(() => element)
    if (!fromFunction || !("getBoundingClientRect" in fromFunction)) {
      throw new Error("Expected a virtual anchor")
    }
    expect(fromFunction.getBoundingClientRect()).toMatchObject({ width: 120 })
  })
})

describe("toOffset", () => {
  it("reads an offset function when the popup renders", () => {
    expect(toOffset(6)).toBe(6)
    expect(toOffset(() => 12)).toBe(12)
    expect(toOffset(undefined)).toBeUndefined()
  })
})
