import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"

import { defer } from "./deferred"

const settle = () => vi.advanceTimersByTimeAsync(0)

describe("defer", () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it("loads once, however often it's asked for", async () => {
    const importFile = vi.fn(async () => "code")
    const file = defer(importFile)
    const onLoad = vi.fn()
    file.subscribe(onLoad)
    expect(file.get()).toBeNull()

    file.load()
    file.want()
    file.load()
    await settle()
    file.load()

    expect(file.get()).toBe("code")
    expect(importFile).toHaveBeenCalledTimes(1)
    expect(onLoad).toHaveBeenCalledTimes(1)
  })

  it("tries again on its own while someone waits for it", async () => {
    let isOnline = false
    const importFile = vi.fn(async () => {
      if (!isOnline) throw new Error("offline")
      return "code"
    })
    const file = defer(importFile)
    file.want()
    await vi.advanceTimersByTimeAsync(2500)
    expect(importFile).toHaveBeenCalledTimes(2)
    expect(file.get()).toBeNull()

    isOnline = true
    await vi.advanceTimersByTimeAsync(2000)
    expect(file.get()).toBe("code")
  })

  it("stops trying once nobody waits, and starts over when asked", async () => {
    const importFile = vi.fn(async (): Promise<string> => {
      throw new Error("offline")
    })
    const file = defer(importFile)
    const stop = file.want()
    await settle()
    stop()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(importFile).toHaveBeenCalledTimes(1)

    // A preload has nobody waiting either.
    file.load()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(importFile).toHaveBeenCalledTimes(2)
  })
})
