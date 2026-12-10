import { describe, expect, it } from "vitest"

import { LONG_LIST, shouldWindowList } from "./combobox-window"

const range = (length: number) =>
  Array.from({ length }, (_, index) => `Item ${index}`)

describe("shouldWindowList", () => {
  it("leaves a short list as it is", () => {
    expect(shouldWindowList(range(LONG_LIST), undefined)).toBe(false)
  })

  it("windows a flat list longer than the threshold", () => {
    expect(shouldWindowList(range(LONG_LIST + 1), undefined)).toBe(true)
  })

  it("leaves grouped items to the app, which renders the groups", () => {
    const groups = Array.from({ length: 200 }, (_, index) => ({
      value: `Group ${index}`,
      items: range(3),
    }))
    expect(shouldWindowList(groups, undefined)).toBe(false)
  })

  it("never windows a list without items given as data", () => {
    expect(shouldWindowList(undefined, undefined)).toBe(false)
  })

  it("follows an app that virtualizes the list itself", () => {
    expect(shouldWindowList(range(5000), true)).toBe(false)
    expect(shouldWindowList(range(5000), false)).toBe(false)
  })
})
