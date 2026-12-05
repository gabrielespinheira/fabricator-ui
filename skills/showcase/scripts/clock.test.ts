import { describe, expect, it } from "vitest"

import { createVirtualClock, getMediaTime, type ClockAnimation } from "./clock"

function createAnimation(endTime: number, currentTime = 0) {
  const animation = {
    currentTime: currentTime as CSSNumberish | null,
    isPaused: false,
    isFinished: false,
    effect: { getComputedTiming: () => ({ endTime }) },
    pause() {
      animation.isPaused = true
    },
    finish() {
      animation.isFinished = true
    },
  }
  return animation
}

function createClock(animations: ClockAnimation[] = []) {
  return createVirtualClock({
    frameMs: 10,
    getAnimations: () => animations,
    yieldToPage: async () => {},
  })
}

describe("createVirtualClock", () => {
  it("runs timers in time order and only once reached", async () => {
    const clock = createClock()
    const calls: string[] = []
    clock.setTimeout(() => calls.push("late"), 300)
    clock.setTimeout(() => calls.push("early"), 100)
    await clock.advanceTo(200)
    expect(calls).toEqual(["early"])
    await clock.advanceTo(300)
    expect(calls).toEqual(["early", "late"])
  })

  it("sees time as the timer's own when it runs", async () => {
    const clock = createClock()
    let seen = -1
    clock.setTimeout(() => (seen = clock.now()), 45)
    await clock.advanceTo(100)
    expect(seen).toBe(45)
  })

  it("repeats intervals until cleared", async () => {
    const clock = createClock()
    let count = 0
    const id = clock.setInterval(() => (count += 1), 25)
    await clock.advanceTo(100)
    expect(count).toBe(4)
    clock.clearTimer(id)
    await clock.advanceTo(200)
    expect(count).toBe(4)
  })

  it("runs animation frames on each frame tick with the frame's time", async () => {
    const clock = createClock()
    const times: number[] = []
    const loop = (time: number) => {
      times.push(time)
      if (times.length < 3) clock.requestAnimationFrame(loop)
    }
    clock.requestAnimationFrame(loop)
    await clock.advanceTo(100)
    expect(times).toEqual([10, 20, 30])
  })

  it("pauses new animations and drives them by the clock", async () => {
    const animation = createAnimation(200)
    const clock = createClock([animation])
    clock.syncAnimations()
    await clock.advanceTo(50)
    expect(animation.isPaused).toBe(true)
    expect(animation.currentTime).toBe(50)
    await clock.advanceTo(120)
    expect(animation.currentTime).toBe(120)
  })

  it("starts an animation when the clock first sees it", async () => {
    const animations: ClockAnimation[] = []
    const clock = createClock(animations)
    await clock.advanceTo(100)
    const animation = createAnimation(500, 7)
    animations.push(animation)
    clock.syncAnimations()
    await clock.advanceTo(150)
    expect(animation.currentTime).toBe(50)
  })

  it("finishes an animation once the clock passes its end", async () => {
    const animation = createAnimation(80)
    const clock = createClock([animation])
    await clock.advanceTo(100)
    expect(animation.isFinished).toBe(true)
  })

  it("leaves a finished animation that stays listed alone", async () => {
    const animation = createAnimation(80)
    const clock = createClock([animation])
    clock.syncAnimations()
    await clock.advanceTo(100)
    animation.currentTime = 80
    await clock.advanceTo(200)
    expect(animation.currentTime).toBe(80)
  })
})

describe("getMediaTime", () => {
  it("advances from where playback started at the playback rate", () => {
    const playhead = { from: 2, startedAt: 1000 }
    expect(getMediaTime(playhead, 1000, 1, 60)).toBe(2)
    expect(getMediaTime(playhead, 3000, 1, 60)).toBe(4)
    expect(getMediaTime(playhead, 3000, 2, 60)).toBe(6)
  })

  it("stops at the end of the media", () => {
    expect(getMediaTime({ from: 9, startedAt: 0 }, 5000, 1, 10)).toBe(10)
  })

  it("runs on while the duration is unknown", () => {
    expect(getMediaTime({ from: 0, startedAt: 0 }, 5000, 1, NaN)).toBe(5)
  })
})
