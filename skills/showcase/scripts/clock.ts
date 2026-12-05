// Injected by film.ts before the page's own scripts: a clock the film script
// moves by hand, so frame N is the same on every take however slow the
// machine is. Timers and animation frames run in time order as it advances,
// every CSS transition, CSS animation and Web Animation is paused and set to
// its time, and audio and video play on a virtual playhead seeked to it.

export type ClockAnimation = {
  currentTime: CSSNumberish | null
  effect: { getComputedTiming(): { endTime?: CSSNumberish } } | null
  pause(): void
  finish(): void
}

type Timer = {
  id: number
  at: number
  callback: () => void
  interval: number | null
}

type ClockOptions = {
  frameMs: number
  getAnimations: () => ClockAnimation[]
  /** Lets promises and the page's own tasks settle between steps. */
  yieldToPage: () => Promise<void>
}

export type VirtualClock = ReturnType<typeof createVirtualClock>

export function createVirtualClock({
  frameMs,
  getAnimations,
  yieldToPage,
}: ClockOptions) {
  let now = 0
  let lastFrame = 0
  let nextId = 1
  const timers = new Map<number, Timer>()
  const frameCallbacks = new Map<number, FrameRequestCallback>()
  const animationStarts = new WeakMap<ClockAnimation, number>()
  // A finished animation that fills forwards stays listed; it must not be
  // taken for a new one and played again.
  const finishedAnimations = new WeakSet<ClockAnimation>()

  function setTimer(callback: () => void, delay: number, repeat: boolean) {
    const id = nextId++
    const wait = Math.max(0, Number(delay) || 0)
    timers.set(id, {
      id,
      at: now + wait,
      callback,
      interval: repeat ? Math.max(1, wait) : null,
    })
    return id
  }

  function getNextTimer() {
    let next: Timer | null = null
    for (const timer of timers.values())
      if (
        !next ||
        timer.at < next.at ||
        (timer.at === next.at && timer.id < next.id)
      )
        next = timer
    return next
  }

  function runTimer(timer: Timer) {
    if (timer.interval === null) timers.delete(timer.id)
    else timer.at += timer.interval
    timer.callback()
  }

  function runFrame() {
    const callbacks = [...frameCallbacks.values()]
    frameCallbacks.clear()
    for (const callback of callbacks) callback(now)
  }

  /**
   * Starts new animations at the clock's time and sets all to it. A new one
   * has already run a few real milliseconds, a different few each render, so
   * its own currentTime is ignored: the clock syncs after every step that
   * could start one, so "now" is when it began.
   */
  function syncAnimations() {
    for (const animation of getAnimations()) {
      if (finishedAnimations.has(animation)) continue
      let start = animationStarts.get(animation)
      if (start === undefined) {
        start = now
        animationStarts.set(animation, start)
        animation.pause()
      }
      const local = now - start
      const end = Number(
        animation.effect?.getComputedTiming().endTime ?? Infinity
      )
      if (Number.isFinite(end) && local >= end) {
        animationStarts.delete(animation)
        finishedAnimations.add(animation)
        animation.finish()
        continue
      }
      animation.currentTime = local
    }
  }

  async function advanceTo(target: number) {
    while (true) {
      const timer = getNextTimer()
      const frame = lastFrame + frameMs
      const next = Math.min(timer?.at ?? Infinity, frame)
      if (next > target) break
      now = next
      if (frame <= (timer?.at ?? Infinity)) {
        lastFrame = frame
        runFrame()
      } else if (timer) runTimer(timer)
      await yieldToPage()
      syncAnimations()
    }
    now = Math.max(now, target)
    await yieldToPage()
    syncAnimations()
  }

  return {
    now: () => now,
    setTimeout: (callback: () => void, delay = 0) =>
      setTimer(callback, delay, false),
    setInterval: (callback: () => void, delay = 0) =>
      setTimer(callback, delay, true),
    clearTimer: (id: number | undefined) => {
      if (id !== undefined) timers.delete(id)
    },
    requestAnimationFrame: (callback: FrameRequestCallback) => {
      const id = nextId++
      frameCallbacks.set(id, callback)
      return id
    },
    cancelAnimationFrame: (id: number) => {
      frameCallbacks.delete(id)
    },
    syncAnimations,
    advanceTo,
  }
}

export type MediaPlayhead = { from: number; startedAt: number }

/** Where a playhead is at `now` ms, in media seconds, stopped at the end. */
export function getMediaTime(
  playhead: MediaPlayhead,
  now: number,
  rate: number,
  duration: number
) {
  const time = playhead.from + ((now - playhead.startedAt) / 1000) * rate
  return Number.isFinite(duration) ? Math.min(time, duration) : time
}

function seek(media: HTMLMediaElement, time: number) {
  if (Math.abs(media.currentTime - time) < 0.001) return Promise.resolve()
  return new Promise<void>((resolve) => {
    media.addEventListener("seeked", () => resolve(), { once: true })
    media.currentTime = time
  })
}

export function installVirtualMedia(now: () => number) {
  const playheads = new Map<HTMLMediaElement, MediaPlayhead>()
  const prototype = HTMLMediaElement.prototype
  const pauseNatively = prototype.pause

  prototype.play = function play(this: HTMLMediaElement) {
    if (!playheads.has(this)) {
      if (this.ended) this.currentTime = 0
      playheads.set(this, { from: this.currentTime, startedAt: now() })
      this.dispatchEvent(new Event("play"))
      this.dispatchEvent(new Event("playing"))
    }
    return Promise.resolve()
  }
  prototype.pause = function pause(this: HTMLMediaElement) {
    pauseNatively.call(this)
    if (!playheads.delete(this)) return
    this.dispatchEvent(new Event("pause"))
  }
  Object.defineProperty(prototype, "paused", {
    configurable: true,
    get(this: HTMLMediaElement) {
      return !playheads.has(this)
    },
  })

  /** Seeks every playing element to the clock; ends those that ran out. */
  return async function syncMedia() {
    await Promise.all(
      [...playheads].map(async ([media, playhead]) => {
        const time = getMediaTime(
          playhead,
          now(),
          media.playbackRate,
          media.duration
        )
        // A seek that lands on the same frame still fires timeupdate.
        await seek(media, time)
        media.dispatchEvent(new Event("timeupdate"))
        if (time < media.duration) return
        playheads.delete(media)
        media.dispatchEvent(new Event("pause"))
        media.dispatchEvent(new Event("ended"))
      })
    )
  }
}

export type PageClock = VirtualClock & {
  /** Seeks playing audio and video to the clock's time. */
  syncMedia(): Promise<void>
}

declare global {
  interface Window {
    __showcaseClock?: PageClock
    __showcaseRecording?: boolean
  }
}

/** One real task: React's scheduler and promise chains run in between. */
function yieldToPage() {
  return new Promise<void>((resolve) => {
    const channel = new MessageChannel()
    channel.port1.onmessage = () => resolve()
    channel.port2.postMessage(null)
  })
}

export function installClock() {
  const clock = createVirtualClock({
    frameMs: 1000 / 60,
    // Scroll-driven animations follow scroll, not time: leave them be.
    getAnimations: () =>
      document
        .getAnimations()
        .filter((animation) => animation.timeline === document.timeline),
    yieldToPage,
  })
  const origin = performance.now()
  const epoch = Date.now()
  performance.now = () => origin + clock.now()
  Date.now = () => epoch + clock.now()
  Object.assign(window, {
    setTimeout: (callback: () => void, delay?: number) =>
      clock.setTimeout(callback, delay),
    setInterval: (callback: () => void, delay?: number) =>
      clock.setInterval(callback, delay),
    clearTimeout: clock.clearTimer,
    clearInterval: clock.clearTimer,
    requestAnimationFrame: (callback: FrameRequestCallback) =>
      clock.requestAnimationFrame((time) => callback(origin + time)),
    cancelAnimationFrame: clock.cancelAnimationFrame,
  })
  window.__showcaseClock = {
    ...clock,
    syncMedia: installVirtualMedia(clock.now),
  }
}

// film.ts sets the flag before injecting this file; tests import it inert.
if (typeof window !== "undefined" && window.__showcaseRecording) installClock()
