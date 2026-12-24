import { afterAll, afterEach, describe, expect, it, vi } from "vitest"

import {
  getMotionPolicy,
  getMotionScale,
  getScrollBehavior,
  isMotionStill,
  parseMotionScale,
  pauseUnseen,
  subscribeToMotionPolicy,
  watchActivity,
} from "./motion-policy"

type Listener = () => void

const originals = new Map<string, unknown>()
function stubGlobal(name: string, value: unknown) {
  const scope = globalThis as Record<string, unknown>
  if (!originals.has(name)) originals.set(name, scope[name])
  scope[name] = value
}

function createPage() {
  const queries = new Map<
    string,
    { matches: boolean; listeners: Set<Listener> }
  >()
  const getQuery = (query: string) => {
    const known = queries.get(query) ?? {
      matches: false,
      listeners: new Set<Listener>(),
    }
    queries.set(query, known)
    return known
  }
  const page = {
    matchMedia: vi.fn((query: string) => {
      const state = getQuery(query)
      return {
        get matches() {
          return state.matches
        },
        addEventListener: (_: string, run: Listener) =>
          state.listeners.add(run),
        removeEventListener: (_: string, run: Listener) =>
          state.listeners.delete(run),
      }
    }),
    set(query: string, matches: boolean) {
      const state = getQuery(query)
      state.matches = matches
      for (const run of [...state.listeners]) run()
    },
    scale: "1",
    visibility: "visible",
    visibilityListeners: new Set<Listener>(),
    intersect: (_: { target: object; isIntersecting: boolean }[]) => {},
    observers: 0,
    listenerCount: () =>
      [...queries.values()].reduce((sum, { listeners }) => {
        return sum + listeners.size
      }, page.visibilityListeners.size),
    setHidden(isHidden: boolean) {
      page.visibility = isHidden ? "hidden" : "visible"
      for (const run of [...page.visibilityListeners]) run()
    },
  }
  stubGlobal("window", { matchMedia: page.matchMedia })
  stubGlobal("document", {
    documentElement: {},
    get visibilityState() {
      return page.visibility
    },
    addEventListener: (_: string, run: Listener) =>
      page.visibilityListeners.add(run),
    removeEventListener: (_: string, run: Listener) =>
      page.visibilityListeners.delete(run),
  })
  stubGlobal("getComputedStyle", (element: { scale?: string }) => ({
    getPropertyValue: () => element.scale ?? page.scale,
  }))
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
      constructor(run: typeof page.intersect) {
        page.observers += 1
        page.intersect = run
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  return page
}

const REDUCE = "(prefers-reduced-motion: reduce)"
const TRANSPARENCY = "(prefers-reduced-transparency: reduce)"
const page = createPage()

afterEach(() => {
  page.set(REDUCE, false)
  page.set(TRANSPARENCY, false)
  page.setHidden(false)
})
afterAll(() => {
  for (const [name, value] of originals)
    (globalThis as Record<string, unknown>)[name] = value
})

describe("isMotionStill", () => {
  it("follows the system setting and the theme at the element", () => {
    const element = { scale: "1" } as unknown as Element
    const off = { scale: "0" } as unknown as Element
    expect(isMotionStill(element)).toBe(false)
    expect(isMotionStill(off)).toBe(true)
    page.set(REDUCE, true)
    expect(isMotionStill(element)).toBe(true)
    expect(getMotionScale(element)).toBe(0)
    expect(getScrollBehavior(element)).toBe("instant")
  })

  it("treats an unset scale as the default speed", () => {
    expect(parseMotionScale("")).toBe(1)
    expect(parseMotionScale(" 0.5")).toBe(0.5)
  })
})

describe("the page's policy", () => {
  it("is one set of listeners, whoever subscribes, and none after", () => {
    const first = vi.fn()
    const second = vi.fn()
    const stopFirst = subscribeToMotionPolicy(first)
    const count = page.listenerCount()
    const stopSecond = subscribeToMotionPolicy(second)
    expect(page.listenerCount()).toBe(count)
    page.set(REDUCE, true)
    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledOnce()
    expect(getMotionPolicy()).toMatchObject({ still: true, reduced: true })
    stopFirst()
    stopSecond()
    expect(page.listenerCount()).toBe(0)
  })

  it("reports the transparency setting and a page in the background", () => {
    const listener = vi.fn()
    const stop = subscribeToMotionPolicy(listener)
    page.set(TRANSPARENCY, true)
    expect(getMotionPolicy().transparency).toBe(false)
    page.setHidden(true)
    expect(getMotionPolicy().hidden).toBe(true)
    page.setHidden(true)
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
  })
})

describe("watchActivity", () => {
  it("is active only on screen in a visible page, through one observer", () => {
    const a = {} as Element
    const b = {} as Element
    const seen: string[] = []
    const stopA = watchActivity(a, (is) => seen.push(`a ${is}`))
    const stopB = watchActivity(b, (is) => seen.push(`b ${is}`))
    expect(page.observers).toBe(1)
    page.intersect([{ target: a, isIntersecting: true }])
    page.setHidden(true)
    page.setHidden(false)
    page.intersect([{ target: a, isIntersecting: false }])
    expect(seen).toEqual(["a true", "a false", "a true", "a false"])
    stopA()
    stopB()
    expect(page.listenerCount()).toBe(0)
  })
})

describe("pauseUnseen", () => {
  it("marks the element until it is seen, and cleans up", () => {
    const marks = new Set<string>()
    const element = {
      setAttribute: (name: string) => marks.add(name),
      removeAttribute: (name: string) => marks.delete(name),
      toggleAttribute: (name: string, on: boolean) =>
        on ? marks.add(name) : marks.delete(name),
    } as unknown as Element
    const stop = pauseUnseen(element)
    expect(marks.has("data-unseen")).toBe(true)
    page.intersect([{ target: element, isIntersecting: true }])
    expect(marks.has("data-unseen")).toBe(false)
    page.intersect([{ target: element, isIntersecting: false }])
    expect(marks.has("data-unseen")).toBe(true)
    stop()
    expect(marks.has("data-unseen")).toBe(false)
    expect(page.listenerCount()).toBe(0)
  })
})
