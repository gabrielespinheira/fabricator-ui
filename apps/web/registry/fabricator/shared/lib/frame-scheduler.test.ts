import { afterAll, beforeEach, expect, it, vi } from "vitest"

import { startFrames } from "./frame-scheduler"

let frames: ((now: number) => void)[] = []
let intersect: (isIntersecting: boolean) => void = () => {}

const originals = new Map<string, unknown>()
function stubGlobal(name: string, value: unknown) {
  const scope = globalThis as Record<string, unknown>
  if (!originals.has(name)) originals.set(name, scope[name])
  scope[name] = value
}

function runFrame(now: number) {
  const pending = frames
  frames = []
  for (const frame of pending) frame(now)
}

beforeEach(() => {
  // Let a frame the last test left behind find nothing to do.
  runFrame(0)
  frames = []
  stubGlobal("requestAnimationFrame", (run: (now: number) => void) =>
    frames.push(run)
  )
  stubGlobal("window", {})
  stubGlobal("document", {
    documentElement: {},
    visibilityState: "visible",
    addEventListener() {},
    removeEventListener() {},
  })
  stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "1" }))
  stubGlobal(
    "MutationObserver",
    class {
      observe() {}
      disconnect() {}
    }
  )
  stubGlobal(
    "IntersectionObserver",
    class {
      target: unknown
      constructor(
        run: (entries: { target: unknown; isIntersecting: boolean }[]) => void
      ) {
        intersect = (isIntersecting) =>
          run([{ target: this.target, isIntersecting }])
      }
      observe(target: unknown) {
        this.target = target
      }
      unobserve() {}
      disconnect() {}
    }
  )
})
afterAll(() => {
  for (const [name, value] of originals)
    (globalThis as Record<string, unknown>)[name] = value
})

it("runs every read before any write, on one frame request", () => {
  const order: string[] = []
  const add = (name: string) =>
    startFrames({
      read: () => void order.push(`read ${name}`),
      write: () => void order.push(`write ${name}`),
    })
  const stops = [add("a"), add("b")]
  expect(frames).toHaveLength(1)
  runFrame(0)
  expect(order).toEqual(["read a", "read b", "write a", "write b"])
  for (const stop of stops) stop()
})

it("stops asking for frames once every task has finished", () => {
  startFrames({ write: ({ elapsed }) => elapsed < 16 })
  const stop = startFrames({ write: () => {} })
  runFrame(0)
  runFrame(16)
  stop()
  runFrame(32)
  expect(frames).toHaveLength(0)
})

it("pauses off screen and picks up where it left off", () => {
  const seen: number[] = []
  const stop = startFrames(
    { write: ({ elapsed }) => void seen.push(elapsed) },
    {} as Element
  )
  expect(frames).toHaveLength(0)
  intersect(true)
  runFrame(0)
  runFrame(10)
  intersect(false)
  runFrame(20)
  expect(frames).toHaveLength(0)
  intersect(true)
  runFrame(5000)
  runFrame(5010)
  expect(seen).toEqual([0, 10, 10, 20])
  stop()
})

it("keeps the other tasks going when one throws", () => {
  const write = vi.fn()
  startFrames({
    write: () => {
      throw new Error("broken")
    },
  })
  const stop = startFrames({ write })
  expect(() => runFrame(0)).toThrow("broken")
  expect(() => runFrame(16)).not.toThrow()
  expect(write).toHaveBeenCalledTimes(2)
  stop()
})

it("runs tasks of the same rate on the same frames", () => {
  const ran: string[] = []
  const add = (name: string, rate: () => number | undefined) =>
    startFrames({ write: ({ now }) => void ran.push(`${name}@${now}`), rate })
  let rate: number | undefined = 20
  const stops = [add("a", () => 20), add("b", () => rate)]
  for (const now of [0, 17, 33, 50, 67, 83, 100]) runFrame(now)
  expect(ran).toEqual(["a@0", "b@0", "a@50", "b@50", "a@100", "b@100"])
  ran.length = 0
  rate = undefined
  for (const now of [117, 133, 150]) runFrame(now)
  expect(ran).toEqual(["b@117", "b@133", "a@150", "b@150"])
  for (const stop of stops) stop()
})
