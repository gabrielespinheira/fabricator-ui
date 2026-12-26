import { describe, expect, it } from "vitest"

import { type CanvasNode } from "./canvas-model"
import {
  canvasToScreen,
  getAutoPanVelocity,
  getBarPosition,
  getLevelOfDetail,
  getMotionDuration,
  getNextZoom,
  getOpeningViewport,
  getPanelInsets,
  getPanelLifts,
  getViewportForBounds,
  getViewportToReveal,
  getVisibleNodeIds,
  isInPlainSight,
  pinchViewport,
  screenToCanvas,
  zoomAt,
} from "./canvas-viewport"

const size = { width: 800, height: 600 }

describe("coordinates", () => {
  it("converts screen and canvas points both ways", () => {
    const viewport = { x: 40, y: -20, zoom: 2 }
    const point = screenToCanvas({ x: 140, y: 80 }, viewport)
    expect(point).toEqual({ x: 50, y: 50 })
    expect(canvasToScreen(point, viewport)).toEqual({ x: 140, y: 80 })
  })

  it("zooms about a point without moving it", () => {
    const viewport = { x: 0, y: 0, zoom: 1 }
    const anchor = { x: 200, y: 100 }
    const next = zoomAt(viewport, 2, anchor)
    expect(canvasToScreen(screenToCanvas(anchor, viewport), next)).toEqual(
      anchor
    )
    expect(zoomAt(viewport, 10, anchor).zoom).toBe(2)
  })
})

describe("getViewportForBounds", () => {
  it("fits and centres the bounds with padding", () => {
    const viewport = getViewportForBounds(
      { x: 0, y: 0, width: 400, height: 300 },
      size,
      { padding: 0 }
    )
    expect(viewport).toEqual({ x: 0, y: 0, zoom: 2 })
  })

  it("respects the zoom limits", () => {
    expect(
      getViewportForBounds({ x: 0, y: 0, width: 10, height: 10 }, size).zoom
    ).toBe(2)
    expect(
      getViewportForBounds({ x: 0, y: 0, width: 1e6, height: 10 }, size).zoom
    ).toBe(0.1)
  })

  it("centres in the space padding leaves on each side", () => {
    const viewport = getViewportForBounds(
      { x: 0, y: 0, width: 400, height: 300 },
      size,
      {
        padding: { left: "200px", top: 0, right: 0, bottom: 0 },
      }
    )
    expect(viewport).toEqual({ x: 200, y: 75, zoom: 1.5 })
  })

  it("takes pixel padding", () => {
    const viewport = getViewportForBounds(
      { x: 0, y: 0, width: 760, height: 100 },
      size,
      { padding: "20px", maxZoom: 4 }
    )
    expect(viewport.zoom).toBe(1)
  })
})

describe("getVisibleNodeIds", () => {
  const nodes: CanvasNode[] = [
    { id: "in", position: { x: 10, y: 10 }, data: {}, width: 50, height: 50 },
    {
      id: "near",
      position: { x: 850, y: 10 },
      data: {},
      width: 50,
      height: 50,
    },
    {
      id: "far",
      position: { x: 5000, y: 10 },
      data: {},
      width: 50,
      height: 50,
    },
    { id: "unmeasured", position: { x: 5000, y: 10 }, data: {} },
  ]

  it("keeps nodes in view, in the margin and not yet measured", () => {
    expect([
      ...getVisibleNodeIds(nodes, { x: 0, y: 0, zoom: 1 }, size, 100),
    ]).toEqual(["in", "near", "unmeasured"])
  })
})

describe("zoom steps and detail", () => {
  it("moves to the next stop", () => {
    expect(getNextZoom(1, "in")).toBe(1.25)
    expect(getNextZoom(1, "out")).toBe(0.75)
    expect(getNextZoom(0.8, "out")).toBe(0.75)
    expect(getNextZoom(2, "in")).toBe(2)
  })

  it("drops detail as the zoom falls", () => {
    expect(getLevelOfDetail(1)).toBe("full")
    expect(getLevelOfDetail(0.4)).toBe("compact")
    expect(getLevelOfDetail(0.2)).toBe("outline")
  })
})

describe("getViewportToReveal", () => {
  const viewport = { x: 0, y: 0, zoom: 1 }

  it("leaves a visible rect alone", () => {
    expect(
      getViewportToReveal(
        { x: 100, y: 100, width: 50, height: 50 },
        viewport,
        size
      )
    ).toBe(viewport)
  })

  it("pans the least amount to show an offscreen rect", () => {
    expect(
      getViewportToReveal(
        { x: 1000, y: 100, width: 100, height: 50 },
        viewport,
        size,
        48
      )
    ).toEqual({
      x: -348,
      y: 0,
      zoom: 1,
    })
  })
})

describe("getAutoPanVelocity", () => {
  it("pans towards an edge the pointer is near", () => {
    expect(getAutoPanVelocity({ x: 400, y: 300 }, size)).toEqual({ x: 0, y: 0 })
    expect(getAutoPanVelocity({ x: 0, y: 300 }, size).x).toBe(12)
    expect(getAutoPanVelocity({ x: 800, y: 300 }, size).x).toBe(-12)
  })
})

describe("getMotionDuration", () => {
  it("reads ms and s and applies the scale", () => {
    expect(getMotionDuration("250ms", "")).toBe(250)
    expect(getMotionDuration(".25s", "2")).toBe(500)
    expect(getMotionDuration("", "1")).toBe(0)
    expect(getMotionDuration("200ms", "0")).toBe(0)
  })
})

describe("pinchViewport", () => {
  const start = { x: 40, y: 20, zoom: 0.5 }

  it("keeps the canvas point under the fingers still while it zooms", () => {
    const focal = { x: 200, y: 150 }
    const before = screenToCanvas(focal, start)
    const next = pinchViewport(start, {
      focal,
      previousFocal: focal,
      scaleChange: 2,
    })
    expect(next.zoom).toBe(1)
    expect(screenToCanvas(focal, next)).toEqual(before)
  })

  it("follows the fingers when they move together", () => {
    const next = pinchViewport(start, {
      focal: { x: 210, y: 145 },
      previousFocal: { x: 200, y: 150 },
      scaleChange: 1,
    })
    expect(next).toEqual({ x: 50, y: 15, zoom: 0.5 })
  })

  it("keeps the point under the fingers at the zoom limit", () => {
    const atMax = { x: 40, y: 20, zoom: 2 }
    const focal = { x: 200, y: 150 }
    const next = pinchViewport(atMax, {
      focal,
      previousFocal: focal,
      scaleChange: 1.5,
    })
    expect(next).toEqual(atMax)
  })

  it("adds up its steps to the same place as one step", () => {
    const focal = { x: 120, y: 90 }
    const moved = { x: 160, y: 70 }
    const once = pinchViewport(start, {
      focal: moved,
      previousFocal: focal,
      scaleChange: 1.5,
    })
    const halfway = pinchViewport(start, {
      focal: { x: 140, y: 80 },
      previousFocal: focal,
      scaleChange: Math.sqrt(1.5),
    })
    const twice = pinchViewport(halfway, {
      focal: moved,
      previousFocal: { x: 140, y: 80 },
      scaleChange: Math.sqrt(1.5),
    })
    expect(twice.zoom).toBeCloseTo(once.zoom)
    expect(screenToCanvas(moved, twice).x).toBeCloseTo(
      screenToCanvas(moved, once).x
    )
    expect(screenToCanvas(moved, twice).y).toBeCloseTo(
      screenToCanvas(moved, once).y
    )
  })
})

describe("isInPlainSight", () => {
  const view = { x: 10, y: 20, zoom: 2 }
  const library = {
    position: "top-start",
    rect: { x: 8, y: 8, width: 200, height: 300 },
  } as const
  const sees = (x: number, y: number) =>
    isInPlainSight({ x, y, width: 50, height: 20 }, view, size, [library])

  it("is a box beside a panel, however far that reaches in", () => {
    expect(sees(120, 10)).toBe(true)
    expect(sees(80, 10)).toBe(false)
  })

  it("isn't one that the frame cuts", () => {
    expect(sees(380, 10)).toBe(false)
    expect(sees(120, -20)).toBe(false)
  })
})

describe("getPanelLifts", () => {
  const bar = {
    position: "bottom-center" as const,
    rect: { x: 220, y: 540, width: 360, height: 48 },
  }
  const zoom = {
    position: "bottom-start" as const,
    rect: { x: 12, y: 548, width: 190, height: 40 },
  }

  it("leaves a corner panel down while there's room beside the bar", () => {
    expect(getPanelLifts([bar, zoom])).toEqual({})
    expect(getPanelLifts([zoom])).toEqual({})
  })

  it("raises the one that would touch the bar, and keeps it up", () => {
    const wide = { ...zoom, rect: { ...zoom.rect, width: 240 } }
    expect(getPanelLifts([bar, wide])).toEqual({ "bottom-start": 56 })
    const raised = { ...wide, rect: { ...wide.rect, y: 492 } }
    expect(getPanelLifts([bar, raised])).toEqual({ "bottom-start": 56 })
  })

  it("takes no notice of a panel that isn't drawn", () => {
    const hidden = {
      position: "bottom-end" as const,
      rect: { x: 400, y: 500, width: 0, height: 0 },
    }
    expect(getPanelLifts([bar, hidden])).toEqual({})
  })
})

describe("getPanelInsets", () => {
  const box = (x: number, y: number, width: number, height: number) => ({
    x,
    y,
    width,
    height,
  })

  it("gives a tall corner panel its side and a flat one its top", () => {
    expect(
      getPanelInsets(size, [
        { position: "top-start", rect: box(12, 12, 250, 480) },
      ])
    ).toEqual({ top: 0, right: 0, bottom: 0, left: 262 })
    expect(
      getPanelInsets(size, [
        { position: "top-end", rect: box(588, 12, 200, 36) },
      ])
    ).toEqual({ top: 48, right: 0, bottom: 0, left: 0 })
  })

  it("adds nothing for a corner panel beside a bar that already took the top", () => {
    expect(
      getPanelInsets(size, [
        { position: "top-start", rect: box(12, 12, 160, 36) },
        { position: "top-center", rect: box(250, 12, 300, 44) },
      ])
    ).toEqual({ top: 56, right: 0, bottom: 0, left: 0 })
  })

  it("lets the content under panels that would leave it no room", () => {
    const phone = { width: 390, height: 700 }
    expect(
      getPanelInsets(phone, [
        { position: "center-start", rect: box(12, 100, 300, 400) },
      ])
    ).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
  })

  it("keeps every node clear of the panels after a fit", () => {
    const panels = [
      { position: "top-start" as const, rect: box(12, 12, 250, 480) },
      { position: "top-center" as const, rect: box(280, 12, 300, 44) },
      { position: "bottom-end" as const, rect: box(656, 500, 132, 88) },
    ]
    const bounds = { x: -40, y: 10, width: 1400, height: 900 }
    const viewport = getViewportForBounds(
      bounds,
      size,
      { maxZoom: 1 },
      getPanelInsets(size, panels)
    )
    const drawn = {
      ...canvasToScreen(bounds, viewport),
      width: bounds.width * viewport.zoom,
      height: bounds.height * viewport.zoom,
    }
    for (const { rect } of panels) {
      const isClear =
        drawn.x + drawn.width <= rect.x ||
        drawn.x >= rect.x + rect.width ||
        drawn.y + drawn.height <= rect.y ||
        drawn.y >= rect.y + rect.height
      expect(isClear).toBe(true)
    }
  })
})

describe("getOpeningViewport", () => {
  const phone = { width: 390, height: 700 }
  const wide = { x: -100, y: 40, width: 1400, height: 300 }

  it("opens a phone at a readable size from the content's start", () => {
    const viewport = getOpeningViewport(wide, phone, { maxZoom: 1 })
    expect(viewport.zoom).toBe(0.6)
    expect(canvasToScreen(wide, viewport).x).toBe(Math.round(390 * 0.08))
    // It fits down the frame, so it's centred there.
    expect(viewport.y).toBe(Math.round((700 - 300 * 0.6) / 2 - 40 * 0.6))
  })

  it("shows everything on a wide canvas, or with a floor of the app's own", () => {
    const fitted = getViewportForBounds(wide, size, { maxZoom: 1 })
    expect(getOpeningViewport(wide, size, { maxZoom: 1 })).toEqual(fitted)
    expect(
      getOpeningViewport(wide, phone, { maxZoom: 1, minZoom: 0.1 }).zoom
    ).toBeLessThan(0.3)
  })

  it("starts from the content's start at any floor it can't fit above", () => {
    const viewport = getOpeningViewport(wide, phone, {
      maxZoom: 1,
      minZoom: 0.5,
    })
    expect(viewport.zoom).toBe(0.5)
    expect(canvasToScreen(wide, viewport).x).toBe(Math.round(390 * 0.08))
  })

  it("keeps a small graph at its own size", () => {
    const small = { x: 0, y: 0, width: 200, height: 100 }
    expect(getOpeningViewport(small, phone, { maxZoom: 1 }).zoom).toBe(1)
  })
})

describe("getBarPosition", () => {
  const bar = { width: 200, height: 40 }
  const node = { x: 300, y: 200, width: 100, height: 60 }

  it("sits over the selection, centred on it", () => {
    expect(getBarPosition(node, bar, size)).toEqual({ x: 250, y: 146 })
  })

  it("goes under it when a panel is in the way above", () => {
    const insets = { top: 150, right: 0, bottom: 0, left: 0 }
    expect(getBarPosition(node, bar, size, insets)?.y).toBe(274)
  })

  it("stays in the frame beside its edges and clear of the bar below", () => {
    expect(getBarPosition({ ...node, x: -80 }, bar, size)?.x).toBe(8)
    expect(getBarPosition({ ...node, x: 760 }, bar, size)?.x).toBe(592)
    const tall = { x: 300, y: -40, width: 100, height: 900 }
    const insets = { top: 0, right: 0, bottom: 60, left: 0 }
    expect(getBarPosition(tall, bar, size, insets)?.y).toBe(492)
  })

  it("goes away with a selection that's out of view", () => {
    expect(getBarPosition({ ...node, y: 700 }, bar, size)).toBeNull()
    expect(getBarPosition({ ...node, x: -200 }, bar, size)).toBeNull()
  })
})
