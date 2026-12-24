import { describe, expect, it } from "vitest"

import { findLast, toReversed, toSorted, toSpliced } from "./array-copy-methods"

// Node has the real methods, so each stand-in is held to them.
const items = [3, 1, 4, 1, 5]

describe("the array copy methods Hermes lacks", () => {
  it("sorts a copy", () => {
    expect(toSorted(items)).toEqual(items.toSorted())
    expect(toSorted(items, (a, b) => b - a)).toEqual(
      items.toSorted((a, b) => b - a)
    )
    expect(items).toEqual([3, 1, 4, 1, 5])
  })

  it("reverses a copy", () => {
    expect(toReversed(items)).toEqual(items.toReversed())
    expect(items).toEqual([3, 1, 4, 1, 5])
  })

  it("splices a copy, as many arguments as it gets", () => {
    expect(toSpliced(items)).toEqual(items.toSpliced())
    expect(toSpliced(items, 2)).toEqual(items.toSpliced(2))
    expect(toSpliced(items, 1, 2)).toEqual(items.toSpliced(1, 2))
    expect(toSpliced(items, 1, 0, 9, 8)).toEqual(items.toSpliced(1, 0, 9, 8))
    expect(toSpliced(items, -1, 1)).toEqual(items.toSpliced(-1, 1))
    expect(items).toEqual([3, 1, 4, 1, 5])
  })

  it("finds the last match", () => {
    expect(findLast(items, (item) => item === 1)).toBe(1)
    expect(findLast(items, (item) => item > 3)).toBe(
      items.findLast((item) => item > 3)
    )
    expect(findLast(items, (item) => item > 9)).toBeUndefined()
  })
})
