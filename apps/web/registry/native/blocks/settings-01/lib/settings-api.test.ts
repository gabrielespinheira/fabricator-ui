import { afterEach, describe, expect, it, vi } from "vitest"

import {
  SAVE_TIME,
  saveSetting,
} from "@/registry/native/blocks/settings-01/lib/settings-api"

afterEach(() => {
  vi.useRealTimers()
})

describe("saveSetting", () => {
  it("takes the website's moment, then lands", async () => {
    vi.useFakeTimers()
    let isDone = false
    const save = saveSetting().then(() => {
      isDone = true
    })
    await vi.advanceTimersByTimeAsync(SAVE_TIME - 1)
    expect(isDone).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await save
    expect(isDone).toBe(true)
  })

  // React Native has no navigator.onLine: the website's check would read
  // undefined as offline and refuse every save.
  it("never refuses a save", async () => {
    vi.stubGlobal("navigator", {})
    await expect(saveSetting()).resolves.toBeUndefined()
    vi.unstubAllGlobals()
  })
})
