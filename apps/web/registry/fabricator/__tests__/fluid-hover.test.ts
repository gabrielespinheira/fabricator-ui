import { describe, expect, it, vi } from "vitest"

import {
  createOverlayStore,
  isOwnRegion,
  isUnderPoint,
  pickNearest,
  refineRect,
} from "@/registry/fabricator/shared/lib/fluid-hover"

type Box = { top: number; left: number; width: number; height: number }

// Minimal stand-ins for laid-out elements: offsets relative to the container.
function container(width: number, height: number) {
  return {
    offsetWidth: width,
    offsetHeight: height,
    clientLeft: 0,
    clientTop: 0,
    scrollLeft: 0,
    scrollTop: 0,
    contains: () => false,
    getBoundingClientRect: () => ({ left: 0, top: 0, width, height }),
  } as unknown as HTMLElement
}

function item(box: Box) {
  return {
    offsetTop: box.top,
    offsetLeft: box.left,
    offsetWidth: box.width,
    offsetHeight: box.height,
    offsetParent: null,
  } as unknown as HTMLElement
}

const rows = [0, 40, 80].map((top) =>
  item({ top, left: 0, width: 200, height: 36 })
)

describe("pickNearest", () => {
  it("picks the item under the pointer", () => {
    expect(pickNearest(container(200, 120), rows, { x: 10, y: 50 }, "y")).toBe(
      rows[1]
    )
  })

  it("picks the nearest item in a gap, so the highlight never blinks", () => {
    // Between row 0 (0–36) and row 1 (40–76): 37 is closer to row 0's centre.
    expect(pickNearest(container(200, 120), rows, { x: 10, y: 37 }, "y")).toBe(
      rows[0]
    )
    expect(pickNearest(container(200, 120), rows, { x: 10, y: 39 }, "y")).toBe(
      rows[1]
    )
  })

  it("keeps the last item lit past the end of the list", () => {
    expect(pickNearest(container(200, 140), rows, { x: 10, y: 130 }, "y")).toBe(
      rows[2]
    )
  })

  it("measures along x for horizontal strips", () => {
    const tabs = [0, 80, 160].map((left) =>
      item({ top: 0, left, width: 76, height: 28 })
    )
    expect(pickNearest(container(240, 28), tabs, { x: 170, y: 5 }, "x")).toBe(
      tabs[2]
    )
  })

  it("keeps to the pointer's row when a strip wraps", () => {
    // Two rows: a wide first row, and a second row whose items sit under
    // the first row's first two.
    const chips = [
      item({ top: 0, left: 0, width: 90, height: 32 }),
      item({ top: 0, left: 94, width: 70, height: 32 }),
      item({ top: 0, left: 168, width: 70, height: 32 }),
      item({ top: 36, left: 0, width: 70, height: 32 }),
      item({ top: 36, left: 74, width: 70, height: 32 }),
    ]
    const strip = container(240, 68)
    expect(pickNearest(strip, chips, { x: 20, y: 16 }, "x")).toBe(chips[0])
    expect(pickNearest(strip, chips, { x: 100, y: 16 }, "x")).toBe(chips[1])
    expect(pickNearest(strip, chips, { x: 20, y: 50 }, "x")).toBe(chips[3])
    // Past the end of the second row: its last item, not one above.
    expect(pickNearest(strip, chips, { x: 200, y: 50 }, "x")).toBe(chips[4])
  })

  it("uses straight-line distance for grids", () => {
    const cells = [
      item({ top: 0, left: 0, width: 100, height: 100 }),
      item({ top: 0, left: 120, width: 100, height: 100 }),
      item({ top: 120, left: 0, width: 100, height: 100 }),
    ]
    expect(
      pickNearest(container(220, 220), cells, { x: 40, y: 200 }, "xy")
    ).toBe(cells[2])
  })

  it("returns null when there are no items", () => {
    expect(
      pickNearest(container(200, 100), [], { x: 10, y: 10 }, "y")
    ).toBeNull()
  })
})

describe("isOwnRegion", () => {
  const region = {} as unknown as Element
  const target = (closest: Element | null) =>
    ({ closest: () => closest }) as unknown as Element

  it("keeps the gaps between a container's own items", () => {
    expect(isOwnRegion(region, target(region))).toBe(true)
  })

  it("leaves a nested container's gaps alone", () => {
    expect(isOwnRegion(region, target({} as unknown as Element))).toBe(false)
  })
})

describe("createOverlayStore", () => {
  const rect = { top: 0, left: 0, width: 80, height: 32 }

  it("starts with nothing to draw", () => {
    expect(createOverlayStore().get()).toEqual({
      rect: null,
      session: 0,
      animate: false,
      instant: false,
    })
  })

  it("tells its listeners when the overlay changes", () => {
    const store = createOverlayStore()
    const listener = vi.fn()
    store.subscribe(listener)
    store.set((current) => ({ ...current, rect }))
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.get().rect).toBe(rect)
  })

  it("stays quiet when an update keeps the overlay", () => {
    const store = createOverlayStore()
    const listener = vi.fn()
    store.subscribe(listener)
    const before = store.get()
    store.set((current) => current)
    expect(listener).not.toHaveBeenCalled()
    expect(store.get()).toBe(before)
  })

  it("stops telling a listener that left", () => {
    const store = createOverlayStore()
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)
    unsubscribe()
    store.set((current) => ({ ...current, rect }))
    expect(listener).not.toHaveBeenCalled()
  })
})

describe("isUnderPoint", () => {
  const list = container(200, 120)

  it("is true inside the item's box", () => {
    expect(isUnderPoint(list, rows[1], { x: 10, y: 50 })).toBe(true)
  })

  it("is false in the gap after it", () => {
    expect(isUnderPoint(list, rows[1], { x: 10, y: 78 })).toBe(false)
  })

  it("is false beside it", () => {
    expect(isUnderPoint(list, rows[1], { x: 240, y: 50 })).toBe(false)
  })
})

describe("refineRect", () => {
  const layout = { top: 0, left: 53, width: 66, height: 28 }

  it("takes the subpixel box, so a fill lines up with an outlined item", () => {
    const fine = { top: 0, left: 53.375, width: 66.46875, height: 28 }
    expect(refineRect(layout, fine)).toEqual(fine)
  })

  it("keeps the layout box where a transform moves the item further", () => {
    // A row mid-way through a drop-in, 3px above its place.
    const fine = { top: -3, left: 53.4, width: 66.4, height: 28 }
    expect(refineRect(layout, fine)).toEqual({
      top: 0,
      left: 53.4,
      width: 66.4,
      height: 28,
    })
  })

  it("keeps the layout box when the fine one can't be read", () => {
    expect(refineRect(layout, null)).toEqual(layout)
  })
})
