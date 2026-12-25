import { describe, expect, it } from "vitest"

import { PALETTE_COLORS } from "./palette-model"
import {
  getSweepDust,
  getSweepHues,
  getSweepPlan,
  SWEEP_BOX,
  SWEEP_EDGES,
  SWEEP_FRONT,
  type SweepEdge,
  type SweepPoint,
} from "./sweep-model"

const SCREENS = [
  { width: 320, height: 568 },
  { width: 393, height: 852 },
  { width: 1280, height: 800 },
  { width: 3840, height: 1080 },
  { width: 1080, height: 3840 },
]

const runs = SCREENS.flatMap((screen) =>
  [
    ...SWEEP_EDGES,
    { x: screen.width / 2, y: screen.height / 2 },
    { x: 0, y: 0 },
    { x: screen.width - 20, y: screen.height * 0.8 },
  ].map((from: SweepEdge | SweepPoint) => ({
    name: `${typeof from === "string" ? from : `${from.x}, ${from.y}`} on ${screen.width} × ${screen.height}`,
    screen,
    plan: getSweepPlan({ from, ...screen, duration: 700 }),
  }))
)

describe("getSweepPlan", () => {
  it.each(runs)("clears every corner: from $name", ({ screen, plan }) => {
    const last = plan.front.at(-1)
    const x = (last?.x ?? 0) * (SWEEP_BOX / 2) * SWEEP_FRONT
    const y = (last?.y ?? 0) * (SWEEP_BOX / 2) * SWEEP_FRONT
    for (const cornerX of [0, screen.width])
      for (const cornerY of [0, screen.height])
        expect(
          Math.hypot(
            (cornerX - plan.origin.x) / x,
            (cornerY - plan.origin.y) / y
          )
        ).toBeLessThan(0.8)
  })

  it.each(runs)(
    "keeps the page still inside the moving front: from $name",
    ({ plan }) => {
      // The page is scaled against the front. Halfway between two keyframes
      // each is at its mean, and their product has to stay at the page's own
      // scale. What it strays by grows with the distance from the origin, as
      // far as the front has uncovered the page.
      for (const axis of ["x", "y"] as const)
        for (let index = 2; index < plan.front.length; index++) {
          const from = plan.front[index - 1]
          const to = plan.front[index]
          const outer = (from[axis] + to[axis]) / 2
          const inner = (from.page / from[axis] + to.page / to[axis]) / 2
          const wanted = (from.page + to.page) / 2
          const uncovered = outer * (SWEEP_BOX / 2) * SWEEP_FRONT
          expect(Math.abs(outer * inner - wanted) * uncovered).toBeLessThan(0.5)
        }
    }
  )

  it.each(runs)("never bares the screen's edges: from $name", ({ plan }) => {
    for (const { scale } of plan.leaving)
      expect(scale).toBeGreaterThanOrEqual(1)
    for (const { page } of plan.front) expect(page).toBeGreaterThanOrEqual(1)
  })

  it.each(runs)("needs few keyframes: from $name", ({ plan }) => {
    expect(plan.front.length).toBeLessThan(160)
  })

  it.each(runs)("starts at 0 and ends at 1, in order: $name", ({ plan }) => {
    const { front, wave, leaving, light, near, far, rim } = plan
    for (const frames of [front, wave, leaving, light, near, far, rim]) {
      expect(frames[0].at).toBe(0)
      // Without a last keyframe at 1 the browser returns to the page's own
      // state, and the old page flashes.
      expect(frames.at(-1)?.at).toBe(1)
      for (let index = 1; index < frames.length; index++)
        expect(frames[index].at).toBeGreaterThan(frames[index - 1].at)
      for (const frame of frames)
        expect(Object.values(frame).every(Number.isFinite)).toBe(true)
    }
  })

  it("ends on the new page at its own size, with only the rim lit", () => {
    const plan = getSweepPlan({
      from: "bottom",
      width: 1280,
      height: 800,
      duration: 700,
    })
    expect(plan.front.at(-1)?.page).toBe(1)
    for (const layer of [plan.light, plan.near, plan.far])
      expect(layer.at(-1)?.opacity).toBe(0)
    expect(plan.rim[0].opacity).toBe(0)
    expect(plan.rim.at(-1)?.opacity).toBe(1)
  })

  it("closes in on its origin before it opens over the new page", () => {
    const { front, wave } = getSweepPlan({
      from: { x: 640, y: 400 },
      width: 1280,
      height: 800,
      duration: 700,
    })
    const start = front[1]
    expect(start.opacity).toBe(0)
    expect(front[2].opacity).toBe(1)
    const gathering = wave.filter(({ at }) => at <= start.at)
    for (let index = 1; index < gathering.length; index++)
      expect(gathering[index].x).toBeLessThan(gathering[index - 1].x)
    // From there on the light and the page's edge are one.
    expect(wave.slice(gathering.length)).toEqual(
      front.slice(2).map(({ at, x, y }) => ({ at, x, y }))
    )
  })

  it("follows the theme timing and stays under a second at its default", () => {
    const screen = { width: 1280, height: 800 }
    const plan = getSweepPlan({ from: "top", ...screen, duration: 700 })
    const slow = getSweepPlan({ from: "top", ...screen, duration: 1400 })
    expect(plan.duration).toBeLessThan(1000)
    expect(slow.duration).toBeCloseTo(plan.duration * 2)
    expect(slow.front).toEqual(plan.front)
  })

  it("starts inside the screen, even from a control scrolled out of it", () => {
    const plan = getSweepPlan({
      from: { x: -300, y: 5000 },
      width: 1280,
      height: 800,
      duration: 700,
    })
    expect(plan.origin).toEqual({ x: 0, y: 800 })
  })
})

describe("getSweepDust", () => {
  it("stays on the screen, and in place from one sweep to the next", () => {
    const look = { hues: [PALETTE_COLORS.blue], isDark: true }
    for (const screen of SCREENS) {
      const dust = getSweepDust(screen, { sheet: "near", ...look })
      expect(dust.length).toBeGreaterThanOrEqual(10)
      expect(dust.length).toBeLessThanOrEqual(26)
      expect(getSweepDust(screen, { sheet: "near", ...look })).toEqual(dust)
      expect(getSweepDust(screen, { sheet: "far", ...look })).not.toEqual(dust)
      for (const dot of dust) {
        expect(dot.x).toBeGreaterThanOrEqual(0)
        expect(dot.x).toBeLessThanOrEqual(screen.width)
        expect(dot.y).toBeGreaterThanOrEqual(0)
        expect(dot.y).toBeLessThanOrEqual(screen.height)
      }
    }
  })

  it("is white on a dark page and takes the light's colours on a light one", () => {
    const hues = [PALETTE_COLORS.cyan, PALETTE_COLORS.purple]
    const getColors = (isDark: boolean) =>
      getSweepDust(SCREENS[0], { sheet: "near", hues, isDark })
        .slice(0, 3)
        .map(({ lightness, hue }) => [lightness, hue])
    expect(getColors(true)).toEqual([
      [1, 0],
      [1, 0],
      [1, 0],
    ])
    expect(getColors(false)).toEqual([
      [0.62, hues[0].hue],
      [0.62, hues[1].hue],
      [0.62, hues[0].hue],
    ])
  })
})

describe("getSweepHues", () => {
  it("gives one colour its neighbours", () => {
    const hues = getSweepHues([PALETTE_COLORS.red])
    expect(hues.map(({ hue }) => hue)).toEqual([3, 27, 51])
  })

  it("keeps gray gray", () => {
    expect(getSweepHues([PALETTE_COLORS.gray])).toEqual([{ hue: 0, chroma: 0 }])
    expect(getSweepHues([])).toEqual([{ hue: 0, chroma: 0 }])
  })

  it("keeps several colours as they are, in order", () => {
    const { cyan, blue, purple } = PALETTE_COLORS
    expect(
      getSweepHues([cyan, blue, purple]).map(({ hue }) => Math.round(hue))
    ).toEqual([225, 260, 310])
  })
})
