import { describe, expect, it } from "vitest"

import {
  createSignalRandom,
  getBurstTargets,
  getSignalCurve,
  getSignalDuration,
  getSignalFrame,
  getSignalMapAspect,
  getSignalMapLayout,
  getSignalMapTable,
  getSignalPointAt,
  getSignalRipple,
  getSignalRoutes,
  getSignalTooltip,
  invertSignalProjection,
  isSignalLand,
  pickSignalRoute,
  projectSignalPoint,
  SIGNAL_FLIGHT_END,
  SignalMapRouteError,
} from "./chart-signal-map-model"

const PAINT = { token: "chart-series-1" }

const points = [
  { id: "lis", label: "Lisbon", lat: 38.72, lng: -9.14, value: 42 },
  { id: "nyc", label: "New York", lat: 40.71, lng: -74.01, value: 88 },
  { id: "tyo", label: "Tokyo", lat: 35.68, lng: 139.69 },
  { id: "syd", label: "Sydney", lat: -33.87, lng: 151.21, value: 12 },
]

describe("isSignalLand", () => {
  it("knows land from sea", () => {
    expect(isSignalLand(48.85, 2.35)).toBe(true) // Paris
    expect(isSignalLand(-23.55, -46.63)).toBe(true) // São Paulo
    expect(isSignalLand(35.68, 139.69)).toBe(true) // Tokyo
    expect(isSignalLand(30, -40)).toBe(false) // mid-Atlantic
    expect(isSignalLand(0, -150)).toBe(false) // Pacific
    expect(isSignalLand(-75, 0)).toBe(false) // outside the frame
  })
})

describe("projections", () => {
  it.each(["miller", "equirectangular", "natural"] as const)(
    "%s inverts what it projects",
    (projection) => {
      for (const [lng, lat] of [
        [0, 0],
        [-120, 45],
        [150, -33],
        [20, 70],
      ]) {
        const point = projectSignalPoint(projection, lng, lat)
        const back = invertSignalProjection(projection, point.x, point.y)
        expect(back?.lng).toBeCloseTo(lng, 4)
        expect(back?.lat).toBeCloseTo(lat, 4)
      }
    }
  )

  it("rounds Equal Earth's edges", () => {
    const edge = projectSignalPoint("natural", 180, 0)
    expect(invertSignalProjection("natural", edge.x * 1.01, 0)).toBeNull()
    const high = projectSignalPoint("natural", 180, 60)
    expect(high.x).toBeLessThan(edge.x)
  })

  it("gives each projection its aspect", () => {
    expect(getSignalMapAspect("equirectangular")).toBeCloseTo(360 / 142, 2)
    expect(getSignalMapAspect("miller")).toBeLessThan(
      getSignalMapAspect("equirectangular")
    )
  })
})

describe("getSignalMapLayout", () => {
  const layout = getSignalMapLayout({
    width: 600,
    projection: "miller",
    density: 150,
  })

  it("sizes the map from its width and projection", () => {
    expect(layout.height).toBeCloseTo(600 / getSignalMapAspect("miller"), 3)
    expect(layout.spacing).toBe(4)
  })

  it("fills land with dots and leaves the sea empty", () => {
    expect(layout.land.length).toBeGreaterThan(1200)
    expect(layout.land.length).toBeLessThan(6000)
    expect(layout.ocean).toEqual([])
    for (const dot of layout.land.slice(0, 50)) {
      expect(dot.x).toBeGreaterThanOrEqual(0)
      expect(dot.x).toBeLessThanOrEqual(600)
    }
  })

  it("offsets every other row on a hex grid", () => {
    const rows = new Map<number, number[]>()
    for (const dot of [...layout.land, ...layout.ocean]) {
      rows.set(dot.y, [...(rows.get(dot.y) ?? []), dot.x])
    }
    const [first, second] = [...rows.keys()].sort((a, b) => a - b)
    const offset = (y: number) =>
      Math.min(...(rows.get(y) ?? []).map((x) => x % layout.spacing))
    expect(Math.abs(offset(first) - offset(second))).toBeCloseTo(
      layout.spacing / 2,
      5
    )
  })

  it("never packs dots closer than 3px", () => {
    const dense = getSignalMapLayout({
      width: 300,
      projection: "miller",
      density: 400,
    })
    expect(dense.spacing).toBe(3)
  })

  it("dots the sea on request", () => {
    const withOcean = getSignalMapLayout({
      width: 600,
      projection: "natural",
      density: 100,
      ocean: true,
    })
    expect(withOcean.ocean.length).toBeGreaterThan(withOcean.land.length)
  })

  it("places points where their dots are", () => {
    const tokyo = layout.project(35.68, 139.69)
    expect(tokyo.x).toBeGreaterThan(500)
    expect(tokyo.y).toBeGreaterThan(0)
    expect(tokyo.y).toBeLessThan(layout.height / 2)
  })
})

describe("getSignalRoutes", () => {
  it("resolves pairs of ids", () => {
    expect(
      getSignalRoutes(points, [
        ["lis", "nyc"],
        ["tyo", "syd"],
      ])
    ).toEqual([
      [0, 1],
      [2, 3],
    ])
  })

  it("links every pair without routes", () => {
    expect(getSignalRoutes(points)).toHaveLength(12)
  })

  it("throws a typed error for an unknown id", () => {
    expect(() => getSignalRoutes(points, [["lis", "mars"]])).toThrow(
      SignalMapRouteError
    )
  })
})

describe("signals", () => {
  const random = createSignalRandom(7)

  it("picks routes from the list, deterministically per seed", () => {
    const routes = getSignalRoutes(points, [
      ["lis", "nyc"],
      ["tyo", "syd"],
    ])
    const a = createSignalRandom(3)
    const b = createSignalRandom(3)
    for (let i = 0; i < 5; i++) {
      const route = pickSignalRoute(routes, a)
      expect(routes).toContainEqual(route)
      expect(pickSignalRoute(routes, b)).toEqual(route)
    }
    expect(random()).toBeGreaterThanOrEqual(0)
  })

  it("bursts along a point's routes, else to its nearest others", () => {
    const routes = getSignalRoutes(points, [
      ["lis", "nyc"],
      ["tyo", "lis"],
    ])
    expect(
      getBurstTargets(0, routes, points.length).sort((a, b) => a - b)
    ).toEqual([1, 2])
    expect(getBurstTargets(3, routes, points.length)).toHaveLength(3)
  })

  it("bows the route upward by its length", () => {
    const curve = getSignalCurve({ x: 0, y: 100 }, { x: 200, y: 100 })
    expect(curve.control.x).toBe(100)
    expect(curve.control.y).toBeLessThan(100)
    expect(100 - curve.control.y).toBeCloseTo(200 * 0.3, 5)
  })

  it("takes longer over longer routes", () => {
    expect(getSignalDuration(1000, 50, 600)).toBeLessThan(
      getSignalDuration(1000, 500, 600)
    )
  })

  it("draws a head with a trail, landing and draining", () => {
    const curve = getSignalCurve({ x: 0, y: 100 }, { x: 200, y: 100 })
    const early = getSignalFrame(curve, 0.5)
    expect(early.head?.x).toBeCloseTo(100, 0)
    expect(early.trail).toMatch(/^M/)
    expect(early.hasLanded).toBe(false)
    expect(early.ripple).toBeNull()

    const landed = getSignalFrame(curve, 1.1)
    expect(landed.hasLanded).toBe(true)
    expect(landed.head).toBeNull()
    expect(landed.ripple).toBeGreaterThan(0)
    expect(landed.trace).toBeGreaterThan(0)

    const done = getSignalFrame(curve, SIGNAL_FLIGHT_END)
    expect(done.trail).toBe("")
    expect(done.trace).toBe(0)
    expect(done.ripple).toBeNull()
  })

  it("rings dots round the landing point, widening as it fades", () => {
    const layout = getSignalMapLayout({
      width: 600,
      projection: "miller",
      density: 150,
    })
    const target = layout.project(48.85, 2.35)
    const near = getSignalRipple(layout, target, 0.2)
    const far = getSignalRipple(layout, target, 0.8)
    const reach = (dots: typeof near) =>
      Math.max(
        ...dots.map((dot) => Math.hypot(dot.x - target.x, dot.y - target.y))
      )
    expect(near.length).toBeGreaterThan(0)
    expect(reach(far)).toBeGreaterThan(reach(near))
    expect(Math.max(...far.map((dot) => dot.opacity))).toBeLessThan(
      Math.max(...near.map((dot) => dot.opacity))
    )
  })
})

describe("inspection", () => {
  const layout = getSignalMapLayout({
    width: 600,
    projection: "miller",
    density: 150,
  })
  const placed = points.map((point) => layout.project(point.lat, point.lng))

  it("finds the point under the pointer within reach", () => {
    expect(
      getSignalPointAt(placed, { x: placed[2].x + 6, y: placed[2].y })
    ).toBe(2)
    expect(getSignalPointAt(placed, { x: 5, y: 5 })).toBe(-1)
  })

  it("names the point and its value", () => {
    expect(getSignalTooltip(points, 1, PAINT)).toMatchObject({
      title: "New York",
      rows: [{ value: "88" }],
    })
    expect(getSignalTooltip(points, 2, PAINT).rows).toEqual([])
  })

  it("tables every point", () => {
    expect(getSignalMapTable(points).rows[0]).toEqual({
      header: "Lisbon",
      cells: ["42", "38.72°N", "9.14°W"],
    })
    expect(getSignalMapTable(points).rows[2].cells[0]).toBe("–")
  })
})
