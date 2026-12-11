import { describe, expect, it } from "vitest"

import { updateMediaClock } from "./media-progress"

const current = { time: 1.1, duration: 10.3, bufferedEnd: 8 }

describe("web media clock", () => {
  it("samples buffered ranges again after entering a new range or jumping back", () => {
    const media = { buffered: { length: 1, start: () => 8, end: () => 10 } }
    expect(
      updateMediaClock(current, 8.5, false, undefined, media).bufferedEnd
    ).toBe(10)
    expect(
      updateMediaClock(current, 0.1, true, undefined, media).bufferedEnd
    ).toBe(0.1)
  })

  it("keeps the transport snapshot for ticks with identical labels, chapter and accessible value", () => {
    expect(updateMediaClock(current, 1.15, false)).toBe(current)
    expect(updateMediaClock(current, 1.51, false).time).toBe(1.51)
    expect(updateMediaClock(current, 1.4, false).time).toBe(1.4)
    expect(updateMediaClock(current, 1.15, true).time).toBe(1.15)
    expect(
      updateMediaClock(current, 1.2, false, [
        { start: 1.18, title: "New chapter" },
      ]).time
    ).toBe(1.2)
  })
})
