import * as React from "react"
import { SPINNER_VALUES as SETUP_SPINNERS } from "@fabricator-ui/setup"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { FABRICATOR_FOUNDATIONS } from "@/registry/fabricator/foundations"
import {
  getSpinnerDots,
  getSpinnerDuration,
  getSpinnerFrame,
  getSpinnerMotion,
  getSpinnerPatterns,
  getSpinnerTimeline,
  getSpinnerVariables,
  resolveSpinnerVariant,
  SPINNER_VALUES,
  SPINNERS,
} from "@/registry/fabricator/shared/lib/spinner-model"
import { Spinner } from "@/registry/fabricator/shared/ui/spinner"
import { DEFAULT_SPINNER, SPINNER_NAMES } from "@/registry/fabricator/spinner"

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

describe("matrix spinners", () => {
  it("offers the same variants to consumers, setup and the theme", () => {
    expect(SPINNER_VALUES).toEqual(SETUP_SPINNERS)
    expect(SPINNER_VALUES).toEqual(SPINNER_NAMES)
    // The CLI writes no spinner for the first one.
    expect(SETUP_SPINNERS[0]).toBe(DEFAULT_SPINNER)
  })

  it.each(SPINNER_VALUES)(
    "data-spinner=%s sets every variable, on the page and in a region",
    (variant) => {
      const css = FABRICATOR_FOUNDATIONS.css
      expect({
        ...(css[":root[data-spinner], [data-spinner]"] as object),
        ...(css[
          `:root[data-spinner="${variant}"], [data-spinner="${variant}"]`
        ] as object | undefined),
      }).toEqual(getSpinnerVariables(variant))
    }
  )

  it.each(SPINNER_VALUES.filter((variant) => variant !== "ring"))(
    "%s has unique dots inside its viewBox and a seamless cycle",
    (variant) => {
      const dots = getSpinnerDots(variant)
      expect(dots.length).toBeGreaterThan(2)
      expect(new Set(dots.map(({ x, y }) => `${x},${y}`)).size).toBe(
        dots.length
      )
      for (const dot of dots) {
        expect(dot.x).toBeGreaterThan(1)
        expect(dot.x).toBeLessThan(23)
        expect(dot.y).toBeGreaterThan(1)
        expect(dot.y).toBeLessThan(23)
        expect(dot.phase).toBeGreaterThanOrEqual(0)
        expect(dot.phase).toBeLessThan(1)
      }
    }
  )

  it.each(SPINNER_VALUES.filter((variant) => variant !== "ring"))(
    "%s plays the same keyframes from any dot's phase on one clock",
    (variant) => {
      const motion = getSpinnerMotion(variant)
      for (const { phase } of getSpinnerDots(variant)) {
        const timeline = getSpinnerTimeline(motion, phase)
        const times = timeline.map(({ at }) => at)
        expect(times[0]).toBe(0)
        expect(times.at(-1)).toBeCloseTo(1)
        expect(times).toEqual([...times].sort((a, b) => a - b))
        // Halfway into each span, clear of the jumps some keyframes make.
        for (const [index, from] of timeline.slice(0, -1).entries()) {
          const to = timeline[index + 1]
          if (!to || to.at - from.at < 1e-6) continue
          const at = (from.at + to.at) / 2
          const sampled = getSpinnerFrame(motion, (at + phase) % 1)
          expect((from.opacity + to.opacity) / 2).toBeCloseTo(sampled.opacity)
          expect((from.scaleX + to.scaleX) / 2).toBeCloseTo(sampled.scaleX)
          expect((from.rotation + to.rotation) / 2).toBeCloseTo(
            sampled.rotation
          )
        }
      }
    }
  )

  it("each animation has a different spatial rhythm", () => {
    const rhythms = SPINNER_VALUES.filter((variant) => variant !== "ring").map(
      (variant) => JSON.stringify(getSpinnerDots(variant))
    )
    expect(new Set(rhythms).size).toBe(SPINNER_VALUES.length - 1)
  })

  it("keeps the cycle finite for invalid speeds", () => {
    for (const speed of [0, -1, Infinity, NaN]) {
      expect(getSpinnerDuration(speed)).toBe(getSpinnerDuration(1))
    }
    expect(getSpinnerDuration(2)).toBe(getSpinnerDuration(1) / 2)
  })

  it("the selected default shows exactly one group", () => {
    for (const variant of SPINNER_VALUES) {
      const variables = getSpinnerVariables(variant)
      expect(
        Object.values(variables).filter((value) => value === "inline")
      ).toHaveLength(1)
      expect(variables[`--spinner-${variant}`]).toBe("inline")
      expect(variables["--spinner-variant"]).toBe(
        String(SPINNER_VALUES.indexOf(variant))
      )
    }
  })

  it("keeps the SVG API, slot, accessible label and ref target", () => {
    const markup = render(
      <Spinner
        variant="wave"
        aria-label="Saving"
        data-icon="inline-start"
        className="size-8"
      />
    )
    expect(markup).toContain('data-slot="spinner"')
    expect(markup).toContain('role="status"')
    expect(markup).toContain('aria-label="Saving"')
    expect(markup).toContain('data-icon="inline-start"')
    expect(markup).toContain("size-8")
    expect(markup.match(/data-slot="spinner-pattern"/g)).toHaveLength(1)
    expect(markup).toContain('data-variant="wave"')
  })

  it("allows the project default and stops motion without losing the indicator", () => {
    const markup = render(<Spinner animated={false} />)
    expect(markup).toContain('data-animated="false"')
    expect(markup.match(/data-slot="spinner-pattern"/g)).toHaveLength(
      SPINNER_VALUES.length
    )
    // A still spinner reads as a frozen page, so Reduce Motion keeps it turning.
    expect(markup).not.toContain("prefers-reduced-motion")
    expect(markup).toContain('[data-motion="off"] [data-spinner-motion]')
    expect(markup).toContain("--spinner-orbit")
    expect(markup).toContain('aria-label="Loading"')
  })
})

it("has a quicker default cycle", () => {
  expect(getSpinnerDuration()).toBe(1100)
})

it("offers distinct silhouettes and kinds of movement", () => {
  expect(SPINNERS.map(({ value }) => value)).toEqual(
    expect.arrayContaining(["comet", "bounce", "equalizer", "flip", "scan"])
  )
  expect(getSpinnerDots("wave")).toHaveLength(5)
  expect(getSpinnerDots("bounce")).toHaveLength(3)
  expect(getSpinnerDots("flip")).toHaveLength(4)
  expect(
    getSpinnerDots("equalizer").every((dot) => dot.height > dot.width * 3)
  ).toBe(true)
  const motions = SPINNER_VALUES.filter((value) => value !== "ring").map(
    (value) => JSON.stringify(getSpinnerMotion(value))
  )
  expect(new Set(motions).size).toBe(motions.length)
})

it.each(SPINNER_VALUES.filter((value) => value !== "ring"))(
  "%s loops continuously on both renderers",
  (variant) => {
    const motion = getSpinnerMotion(variant)
    const start = getSpinnerFrame(motion, 0)
    const end = getSpinnerFrame(motion, 1)
    for (const key of [
      "opacity",
      "scaleX",
      "scaleY",
      "translateX",
      "translateY",
    ] as const) {
      expect(end[key]).toBeCloseTo(start[key])
    }
    expect(end.rotation % 360).toBeCloseTo(start.rotation % 360)
    for (const phase of [0, 0.1, 0.25, 0.5, 0.75, 0.99, 1]) {
      const state = getSpinnerFrame(motion, phase)
      expect(Object.values(state).every(Number.isFinite)).toBe(true)
      expect(state.opacity).toBeGreaterThanOrEqual(0)
      expect(state.opacity).toBeLessThanOrEqual(1)
    }
  }
)

it("shares its stylesheet when several spinners render together", () => {
  const markup = render(
    <div>
      <Spinner variant="wave" />
      <Spinner variant="flip" />
    </div>
  )
  expect(markup.match(/@keyframes fabricator-spinner-ring\s*\{/g)).toHaveLength(
    1
  )
})

it("adds ten layouts while preserving every stored native default", () => {
  expect(SPINNER_VALUES.slice(0, 12)).toEqual([
    "orbit",
    "ripple",
    "cascade",
    "wave",
    "pulse",
    "braid",
    "ring",
    "comet",
    "bounce",
    "equalizer",
    "flip",
    "scan",
  ])
  expect(SPINNER_VALUES).toHaveLength(22)
  expect(SPINNER_VALUES.slice(12)).toEqual([
    "quad-swap",
    "quad-fold",
    "tic-tac",
    "bloom",
    "checker",
    "diagonal",
    "triangle",
    "square",
    "rings",
    "hex",
  ])
})

it.each([
  ["quad-swap", 2],
  ["quad-fold", 2],
  ["tic-tac", 3],
  ["bloom", 3],
  ["checker", 4],
  ["diagonal", 4],
] as const)("%s has a square grid of size %s", (variant, size) => {
  const dots = getSpinnerDots(variant)
  expect(dots).toHaveLength(size * size)
  expect(new Set(dots.map(({ x }) => x)).size).toBe(size)
  expect(new Set(dots.map(({ y }) => y)).size).toBe(size)
})

it("uses triangular and hexagonal silhouettes with matching polygon particles", () => {
  const triangle = getSpinnerDots("triangle")
  expect(triangle).toHaveLength(10)
  const rows = [...new Set(triangle.map(({ y }) => y))].sort((a, b) => a - b)
  expect(
    rows.map((row) => triangle.filter(({ y }) => y === row).length)
  ).toEqual([1, 2, 3, 4])
  expect(triangle.every(({ shape }) => shape === "triangle")).toBe(true)
  const hex = getSpinnerDots("hex")
  expect(hex).toHaveLength(19)
  const hexRows = [...new Set(hex.map(({ y }) => y))].sort((a, b) => a - b)
  expect(hexRows.map((row) => hex.filter(({ y }) => y === row).length)).toEqual(
    [3, 4, 5, 4, 3]
  )
  expect(hex.every(({ shape }) => shape === "hexagon")).toBe(true)
  expect(
    render(<Spinner variant="triangle" />).match(/<polygon /g)
  ).toHaveLength(10)
  expect(render(<Spinner variant="hex" />).match(/<polygon /g)).toHaveLength(19)
})

it("draws a hollow square and two true concentric circles", () => {
  const square = getSpinnerDots("square")
  expect(square).toHaveLength(12)
  expect(
    square.every(
      ({ x, y }) => x === 4.5 || x === 19.5 || y === 4.5 || y === 19.5
    )
  ).toBe(true)
  const circles = getSpinnerDots("rings")
  expect(circles).toHaveLength(18)
  expect(
    new Set(circles.map(({ x, y }) => Math.hypot(x - 12, y - 12).toFixed(2)))
  ).toEqual(new Set(["4.00", "8.00"]))
})

it("alternates the two checkerboard groups instead of pulsing them together", () => {
  const motion = getSpinnerMotion("checker")
  expect(getSpinnerFrame(motion, 0).scaleX).toBeGreaterThan(
    getSpinnerFrame(motion, 0.5).scaleX * 3
  )
  expect(new Set(getSpinnerDots("checker").map(({ phase }) => phase))).toEqual(
    new Set([0, 0.5])
  )
})

it("serializes particle geometry with stable precision across server and browser engines", () => {
  for (const variant of SPINNER_VALUES.filter((value) => value !== "ring")) {
    for (const dot of getSpinnerDots(variant)) {
      for (const value of [dot.x, dot.y, dot.phase, dot.travelX, dot.travelY]) {
        expect(value).toBe(Number(value.toFixed(6)))
      }
    }
  }
})

it("uses animation longhands so browser CSS normalization preserves hydration styles", () => {
  const markup = render(<Spinner />)
  expect(markup).toContain(
    "animation-name:var(--spinner-rings-animation, none)"
  )
  expect(markup).toContain("animation-duration:1100ms")
  expect(markup).not.toMatch(/(?:[;"])animation:/)
})

describe("the pattern a spinner draws", () => {
  it("reads the look's stored index, and falls back to orbit", () => {
    expect(resolveSpinnerVariant("3")).toBe("wave")
    expect(resolveSpinnerVariant(" 6 ")).toBe("ring")
    for (const value of ["", "  ", "-1", "22", "1.5", "wave", "NaN"]) {
      expect(resolveSpinnerVariant(value)).toBe("orbit")
    }
    for (const variant of SPINNER_VALUES) {
      expect(
        resolveSpinnerVariant(getSpinnerVariables(variant)["--spinner-variant"])
      ).toBe(variant)
    }
  })

  it("draws one pattern once the look is known, and every pattern before", () => {
    expect(getSpinnerPatterns("flip", null)).toEqual(["flip"])
    expect(getSpinnerPatterns("flip", "wave")).toEqual(["flip"])
    expect(getSpinnerPatterns(undefined, "wave")).toEqual(["wave"])
    // The server can't read the look: CSS picks among all of them there.
    expect(getSpinnerPatterns(undefined, null)).toEqual(SPINNER_VALUES)
  })
})

it("spaces Orbit evenly around the centre and opens the gaps at badge sizes", () => {
  for (const compact of [false, true]) {
    const dots = getSpinnerDots("orbit", compact)
    expect(dots.length).toBe(compact ? 8 : 12)
    const radius = Math.hypot(dots[0].x - 12, dots[0].y - 12)
    for (const [i, dot] of dots.entries()) {
      const next = dots[(i + 1) % dots.length]
      expect(Math.hypot(dot.x - 12, dot.y - 12)).toBeCloseTo(radius)
      const spacing = Math.hypot(dot.x - next.x, dot.y - next.y)
      expect(spacing).toBeCloseTo(2 * radius * Math.sin(Math.PI / dots.length))
      expect(spacing - dot.width).toBeGreaterThanOrEqual(compact ? 2 : 1)
    }
  }
})

it.each(SPINNER_VALUES.filter((value) => value !== "ring"))(
  "%s keeps a visible, centred silhouette at both levels of detail",
  (variant) => {
    for (const compact of [false, true]) {
      const dots = getSpinnerDots(variant, compact)
      const motion = getSpinnerMotion(variant)
      for (let tick = 0; tick < 60; tick++) {
        let left = 24,
          right = 0,
          top = 24,
          bottom = 0
        let ink = 0
        for (const dot of dots) {
          const state = getSpinnerFrame(motion, (tick / 60 + dot.phase) % 1)
          const radians = (state.rotation * Math.PI) / 180
          const c = Math.cos(radians)
          const s = Math.sin(radians)
          const w = dot.width * state.scaleX
          const h = dot.height * state.scaleY
          // Only Quad swap rotates around the canvas. Other marks turn in place.
          const x =
            variant === "quad-swap"
              ? 12 + (dot.x - 12) * c - (dot.y - 12) * s
              : dot.x + dot.travelX * state.translateX
          const y =
            variant === "quad-swap"
              ? 12 + (dot.x - 12) * s + (dot.y - 12) * c
              : dot.y + dot.travelY * state.translateY
          const dx = (Math.abs(c * w) + Math.abs(s * h)) / 2
          const dy = (Math.abs(s * w) + Math.abs(c * h)) / 2
          left = Math.min(left, x - dx)
          right = Math.max(right, x + dx)
          top = Math.min(top, y - dy)
          bottom = Math.max(bottom, y + dy)
          ink += w * h * state.opacity * dot.opacity
        }
        expect(Math.min(left, top, 24 - right, 24 - bottom)).toBeGreaterThan(0)
        expect(Math.abs((left + right) / 2 - 12)).toBeLessThan(1)
        // Allow for the lifted triangle and the arc of the bouncing dots.
        expect(Math.abs((top + bottom) / 2 - 12)).toBeLessThan(
          variant === "triangle" || variant === "bounce" ? 2 : 1
        )
        // One 5-unit dot by itself used to be all that was left of Bloom.
        expect(ink).toBeGreaterThan(25)
      }
    }
  }
)
