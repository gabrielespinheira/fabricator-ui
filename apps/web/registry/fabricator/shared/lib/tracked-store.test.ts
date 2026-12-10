import { describe, expect, it, vi } from "vitest"

import { createTrackedStore, hasChangedKeys, trackReads } from "./tracked-store"

describe("createTrackedStore", () => {
  it("holds the value it was given", () => {
    const value = { width: 1 }
    expect(createTrackedStore(value).get()).toBe(value)
  })

  it("tells its readers when the value is replaced", () => {
    const store = createTrackedStore({ width: 1 })
    const listener = vi.fn()
    store.subscribe(listener)
    store.set({ width: 2 })
    expect(store.get()).toEqual({ width: 2 })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("stays quiet when given the value it already holds", () => {
    const value = { width: 1 }
    const store = createTrackedStore(value)
    const listener = vi.fn()
    store.subscribe(listener)
    store.set(value)
    expect(listener).not.toHaveBeenCalled()
  })

  it("stops telling a reader that left", () => {
    const store = createTrackedStore({ width: 1 })
    const listener = vi.fn()
    const leave = store.subscribe(listener)
    leave()
    store.set({ width: 2 })
    expect(listener).not.toHaveBeenCalled()
  })
})

describe("hasChangedKeys", () => {
  const previous = { size: "desktop", width: 1200, panels: {} }

  it("ignores a change to a field nobody read", () => {
    const next = { ...previous, width: 1201 }
    expect(hasChangedKeys(previous, next, new Set(["size"] as const))).toBe(
      false
    )
  })

  it("sees a change to a field that was read", () => {
    const next = { ...previous, width: 1201 }
    expect(
      hasChangedKeys(previous, next, new Set(["size", "width"] as const))
    ).toBe(true)
  })

  it("compares by identity, as a context would", () => {
    const next = { ...previous, panels: {} }
    expect(hasChangedKeys(previous, next, new Set(["panels"] as const))).toBe(
      true
    )
  })

  it("has nothing to compare before any field is read", () => {
    expect(hasChangedKeys(previous, { ...previous, width: 2 }, new Set())).toBe(
      false
    )
  })
})

describe("trackReads", () => {
  it("reports each field as it is read, and reads it from the store", () => {
    const store = createTrackedStore({ size: "desktop", width: 1200 })
    const read: string[] = []
    const view = trackReads(store, (key) => read.push(key))
    expect(read).toEqual([])
    expect(view.size).toBe("desktop")
    expect(read).toEqual(["size"])
  })

  it("reads the value the store holds now, not the one it was made with", () => {
    const store = createTrackedStore({ size: "desktop", width: 1200 })
    const view = trackReads(store, () => {})
    store.set({ size: "phone", width: 400 })
    expect(view.size).toBe("phone")
  })

  it("reads every field when it is spread", () => {
    const store = createTrackedStore({ size: "desktop", width: 1200 })
    const read: string[] = []
    const copy = { ...trackReads(store, (key) => read.push(key)) }
    expect(copy).toEqual({ size: "desktop", width: 1200 })
    expect(read).toEqual(["size", "width"])
  })
})
