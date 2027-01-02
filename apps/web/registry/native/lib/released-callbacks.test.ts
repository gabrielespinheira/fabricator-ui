import { describe, expect, it } from "vitest"

import { createReleasedCallbacks } from "@/registry/native/lib/released-callbacks"

describe("createReleasedCallbacks", () => {
  it("calls the newest callbacks through functions that stay the same", () => {
    const calls: string[] = []
    const released = createReleasedCallbacks<{
      track: (x: number) => void
    }>(["track"])
    const { track } = released.callbacks
    released.hold({ track: (x) => calls.push(`first ${x}`) })
    track(1)
    released.hold({ track: (x) => calls.push(`second ${x}`) })
    track(2)
    expect(released.callbacks.track).toBe(track)
    expect(calls).toEqual(["first 1", "second 2"])
  })

  it("does nothing once let go, and can be held again", () => {
    let count = 0
    const released = createReleasedCallbacks<{ add: () => void }>(["add"])
    released.callbacks.add()
    released.hold({ add: () => count++ })
    released.callbacks.add()
    released.release()
    released.callbacks.add()
    expect(count).toBe(1)
    // Strict mode unmounts and mounts a component again with the same state.
    released.hold({ add: () => count++ })
    released.callbacks.add()
    expect(count).toBe(2)
  })
})
