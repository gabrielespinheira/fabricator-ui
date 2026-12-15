import { describe, expect, it } from "vitest"

import {
  getResolvedTheme,
  getThemePreference,
  getThemePreferenceStep,
  getThemeToggleDuration,
  getThemeToggleFrames,
  getThemeToggleGeometry,
  getThemeTogglePageAnimation,
  getThemeTogglePath,
  getThemeToggleTransition,
  getThemeToggleMask,
  getThemeToggleOrigin,
  getThemeToggleReveal,
  getThemeToggleShape,
  THEME_PREFERENCES,
  THEME_TOGGLE_STARTS,
  THEME_TOGGLE_TRANSITIONS,
  THEME_TOGGLE_VARIANTS,
} from "./theme-toggle-model"

describe("theme reveals", () => {
  it("keeps all reference variants and origins", () => {
    expect(THEME_TOGGLE_VARIANTS).toEqual([
      "rectangle",
      "circle",
      "circle-blur",
      "blinds",
      "square",
      "diamond",
      "hexagon",
      "triangle",
      "wipe",
      "fade",
      "none",
    ])
    expect(THEME_TOGGLE_STARTS).toEqual([
      "top-left",
      "top-right",
      "bottom-left",
      "bottom-right",
      "center",
      "bottom-up",
      "trigger",
    ])
  })

  it("positions reveals at each named origin", () => {
    expect(
      THEME_TOGGLE_STARTS.map((start) => getThemeToggleOrigin(start, 400, 800))
    ).toEqual([
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 0, y: 800 },
      { x: 400, y: 800 },
      { x: 200, y: 400 },
      { x: 200, y: 800 },
      { x: 200, y: 400 },
    ])
  })

  it.each(THEME_TOGGLE_STARTS)(
    "circles from %s reach every viewport corner",
    (start) => {
      const origin = getThemeToggleOrigin(start, 400, 800)
      const reveal = getThemeToggleReveal("circle", start, 400, 800)
      const radius = Number.parseFloat(reveal.to.slice(7))
      for (const x of [0, 400])
        for (const y of [0, 800]) {
          expect(radius).toBeGreaterThanOrEqual(
            Math.hypot(x - origin.x, y - origin.y)
          )
        }
      expect(reveal.from).toContain("circle(0px")
    }
  )

  it("expands rectangles in the selected direction and fully closes blinds", () => {
    expect(getThemeToggleReveal("rectangle", "bottom-up", 400, 800)).toEqual({
      from: "inset(100% 0% 0% 0%)",
      to: "inset(0% 0% 0% 0%)",
      hasBlur: false,
    })
    expect(getThemeToggleReveal("rectangle", "center", 400, 800).from).toBe(
      "inset(50% 50% 50% 50%)"
    )
    const blinds = getThemeToggleReveal("blinds", "top-left", 400, 800)
    expect(blinds.from.match(/M/g)).toHaveLength(6)
    expect(blinds.to).toContain("L400 800")
    expect(blinds.to).not.toMatch(/NaN|Infinity/)
  })

  it("adds page blur only to circle-blur", () => {
    expect(
      THEME_TOGGLE_VARIANTS.map(
        (variant) => getThemeToggleReveal(variant, "center", 400, 800).hasBlur
      )
    ).toEqual([
      false,
      false,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ])
  })
})

it.each([
  { left: 12, top: 12, width: 36, height: 36 },
  { left: 352, top: 12, width: 36, height: 36 },
  { left: 12, top: 752, width: 36, height: 36 },
  { left: 352, top: 752, width: 36, height: 36 },
  { left: 182, top: 382, width: 36, height: 36 },
])("reveals from the actual trigger at $left,$top", (trigger) => {
  const origin = getThemeToggleOrigin("trigger", 400, 800, trigger)
  expect(origin).toEqual({ x: trigger.left + 18, y: trigger.top + 18 })
  const reveal = getThemeToggleReveal(
    "circle-blur",
    "trigger",
    400,
    800,
    trigger
  )
  expect(reveal.from).toBe(
    `circle(0% at ${(origin.x / 400) * 100}% ${(origin.y / 800) * 100}%)`
  )
  expect(reveal.to).toBe(
    `circle(150% at ${(origin.x / 400) * 100}% ${(origin.y / 800) * 100}%)`
  )
  const radius = (Math.hypot(400, 800) / Math.SQRT2) * 1.5
  for (const x of [0, 400])
    for (const y of [0, 800]) {
      expect(radius).toBeGreaterThanOrEqual(
        Math.hypot(x - origin.x, y - origin.y)
      )
    }
})

it("starts rectangles at the pressed button and keeps viewport starts opt-in", () => {
  const trigger = { left: 82, top: 182, width: 36, height: 36 }
  expect(
    getThemeToggleReveal("rectangle", "trigger", 400, 800, trigger).from
  ).toBe("inset(200px 300px 600px 100px)")
  expect(getThemeToggleOrigin("top-right", 400, 800, trigger)).toEqual({
    x: 400,
    y: 0,
  })
  expect(getThemeToggleOrigin("trigger", 400, 800)).toEqual({ x: 200, y: 400 })
})

it.each([
  ["700ms", 1, 700],
  ["0.7s", 1, 700],
  [" 0.25s ", 2, 500],
  ["250ms", 0, 0],
])(
  "converts the browser's CSS duration %s to milliseconds",
  (value, scale, expected) => {
    expect(getThemeToggleDuration(value, scale)).toBe(expected)
  }
)

const SHAPES = [
  "square",
  "diamond",
  "rectangle",
  "hexagon",
  "triangle",
] as const
const TRIGGERS = [
  { left: 12, top: 12, width: 36, height: 36 },
  { left: 352, top: 12, width: 36, height: 36 },
  { left: 12, top: 752, width: 36, height: 36 },
  { left: 352, top: 752, width: 36, height: 36 },
  { left: 182, top: 382, width: 36, height: 36 },
]

it.each(SHAPES)(
  "%s covers every viewport corner with room for its fade",
  (variant) => {
    for (const trigger of TRIGGERS) {
      const shape = getThemeToggleShape(variant, "trigger", 400, 800, trigger)
      expect(shape?.kind).toBe("polygon")
      if (shape?.kind !== "polygon") throw new Error("Expected a polygon")
      expect(shape.origin).toEqual({
        x: trigger.left + 18,
        y: trigger.top + 18,
      })
      for (const point of [
        { x: 0, y: 0 },
        { x: 400, y: 0 },
        { x: 400, y: 800 },
        { x: 0, y: 800 },
      ]) {
        shape.vertices.forEach((vertex, index) => {
          const next = shape.vertices[(index + 1) % shape.vertices.length]
          const edgeX = next.x - vertex.x
          const edgeY = next.y - vertex.y
          const distance =
            (edgeX * (point.y - vertex.y) - edgeY * (point.x - vertex.x)) /
            Math.hypot(edgeX, edgeY)
          expect(distance).toBeGreaterThanOrEqual(shape.feather - 0.001)
        })
      }
    }
  }
)

it("keeps square, diamond, triangle, hexagon and rectangle silhouettes distinct", () => {
  const shapes = SHAPES.map((variant) =>
    getThemeToggleShape(variant, "center", 800, 400)
  )
  expect(
    shapes.map((shape) =>
      shape?.kind === "polygon" ? shape.vertices.length : 0
    )
  ).toEqual([4, 4, 4, 6, 3])
  expect(new Set(shapes.map((shape) => JSON.stringify(shape))).size).toBe(5)
  for (const [variant, ratio] of [
    ["square", 1],
    ["rectangle", 2],
  ] as const) {
    const shape = getThemeToggleShape(variant, "center", 800, 400)
    if (shape?.kind !== "polygon") throw new Error("Expected a polygon")
    const width =
      Math.max(...shape.vertices.map((point) => point.x)) -
      Math.min(...shape.vertices.map((point) => point.x))
    const height =
      Math.max(...shape.vertices.map((point) => point.y)) -
      Math.min(...shape.vertices.map((point) => point.y))
    expect(width / height).toBeCloseTo(ratio)
  }
})

it.each(SHAPES)(
  "%s fades its edge without blurring page content",
  (variant) => {
    const mask = getThemeToggleMask(variant, "trigger", 800, 600, {
      left: 60,
      top: 80,
      width: 40,
      height: 40,
    })
    expect(mask?.image).toContain("gradient(")
    expect(mask?.image).toContain("--fabricator-theme-progress")
    expect(mask?.shape.feather).toBeGreaterThan(0)
    expect(
      getThemeToggleFrames(variant, "trigger", 800, 600).every(
        (frame) => !("filter" in frame)
      )
    ).toBe(true)
  }
)

it("offers a crisp circle and keeps blinds as a separate reveal", () => {
  expect(getThemeToggleMask("circle", "center", 800, 600)?.shape.feather).toBe(
    0
  )
  expect(getThemeToggleMask("blinds", "center", 800, 600)).toBeNull()
})

it("matches beUI's full-reveal blur without an opacity fade or feather mask", () => {
  expect(getThemeToggleFrames("circle-blur", "bottom-up", 1280, 900)).toEqual([
    { clipPath: "circle(0% at 50% 100%)", filter: "blur(8px)" },
    { clipPath: "circle(150% at 50% 100%)", filter: "blur(0px)" },
  ])
  expect(getThemeToggleMask("circle-blur", "center", 1280, 900)).toBeNull()
})

describe("transition and blur", () => {
  it("lists the transitions in the order the docs offer them", () => {
    expect(THEME_TOGGLE_TRANSITIONS).toEqual([
      "circle",
      "rectangle",
      "wipe",
      "square",
      "diamond",
      "hexagon",
      "triangle",
      "blinds",
      "fade",
      "none",
    ])
  })

  it.each([
    [{}, { transition: "circle", blur: false }],
    [{ transition: "wipe" }, { transition: "wipe", blur: false }],
    [
      { transition: "wipe", blur: true },
      { transition: "wipe", blur: true },
    ],
    [{ variant: "diamond" }, { transition: "diamond", blur: false }],
    [{ variant: "circle-blur" }, { transition: "circle", blur: true }],
    [
      { variant: "circle-blur", blur: false },
      { transition: "circle", blur: false },
    ],
    [
      { variant: "blinds", transition: "fade" },
      { transition: "fade", blur: false },
    ],
  ] as const)("resolves %j to %j", (options, expected) => {
    expect(getThemeToggleTransition(options)).toEqual(expected)
  })

  const size = [1280, 800] as const
  const trigger = { left: 1200, top: 20, width: 36, height: 36 }

  it("plays no page animation for none", () => {
    expect(
      getThemeTogglePageAnimation("none", false, "trigger", ...size, trigger, {
        masks: true,
      })
    ).toBeNull()
  })

  it("reveals a crisp shape with a cheap clip-path and no opacity fade", () => {
    const animation = getThemeTogglePageAnimation(
      "circle",
      false,
      "trigger",
      ...size,
      trigger,
      { masks: true }
    )
    expect(animation?.next.frames).toEqual([
      { clipPath: "circle(0px at 1218px 38px)" },
      {
        clipPath: `circle(${Math.ceil(Math.hypot(1218, 762))}px at 1218px 38px)`,
      },
    ])
    expect(animation?.next.style).toBe("clip-path: circle(0px at 1218px 38px);")
    expect(animation?.previous).toBeUndefined()
  })

  it.each(["circle", "rectangle", "wipe", "square", "hexagon"] as const)(
    "feathers the %s edge with an alpha mask when blurred",
    (transition) => {
      const animation = getThemeTogglePageAnimation(
        transition,
        true,
        "trigger",
        ...size,
        trigger,
        { masks: true }
      )
      expect(animation?.next.style).toContain("mask-image:")
      expect(animation?.next.style).toContain("--fabricator-theme-progress")
      expect(animation?.next.frames).toEqual([
        { "--fabricator-theme-progress": "0" },
        { "--fabricator-theme-progress": "1" },
      ])
      expect(JSON.stringify(animation)).not.toContain("filter")
    }
  )

  it("blurs the outgoing theme where an edge can't feather", () => {
    for (const [transition, masks] of [
      ["blinds", true],
      ["fade", true],
      ["circle", false],
    ] as const) {
      const animation = getThemeTogglePageAnimation(
        transition,
        true,
        "trigger",
        ...size,
        trigger,
        { masks }
      )
      expect(animation?.previous?.frames).toEqual([
        { filter: "blur(0px)" },
        { filter: "blur(8px)" },
      ])
      expect(animation?.next.style).not.toContain("mask-image")
    }
  })

  it("crossfades for fade", () => {
    expect(
      getThemeTogglePageAnimation("fade", false, "center", ...size, undefined, {
        masks: true,
      })
    ).toEqual({
      next: {
        style: "opacity: 0;",
        frames: [{ opacity: 0 }, { opacity: 1 }],
      },
    })
  })

  it.each([
    ["trigger", "inset(0px 0px 0px 1280px)"],
    ["top-left", "inset(0px 1280px 0px 0px)"],
    ["bottom-up", "inset(800px 0px 0px 0px)"],
    ["center", "inset(0px 640px 0px 640px)"],
  ] as const)("wipes a straight edge in from %s", (start, from) => {
    const animation = getThemeTogglePageAnimation(
      "wipe",
      false,
      start,
      ...size,
      trigger,
      { masks: true }
    )
    expect(animation?.next.frames).toEqual([
      { clipPath: from },
      { clipPath: "inset(0px 0px 0px 0px)" },
    ])
  })

  it("opens full-height blinds from the slat nearest the origin first", () => {
    const geometry = getThemeToggleGeometry(
      "blinds",
      "trigger",
      ...size,
      trigger
    )
    if (geometry.kind !== "blinds") throw new Error("Expected blinds")
    expect(geometry.slats.length).toBeGreaterThanOrEqual(6)
    const nearest = geometry.slats.at(-1)
    const farthest = geometry.slats[0]
    expect(nearest?.delay).toBe(0)
    expect(farthest?.delay).toBeGreaterThan(0.3)
    const half = getThemeTogglePath(geometry, 0.5)
    expect(half).not.toMatch(/NaN|Infinity/)
    // Every opened slat spans the full height.
    expect(half).toContain(" 0L")
    expect(half).toContain(" 800L")
    const done = getThemeTogglePath(geometry, 1)
    expect(done).toContain("L1280 800")
  })

  it.each([
    "circle",
    "square",
    "diamond",
    "triangle",
    "wipe",
    "rectangle",
  ] as const)(
    "draws %s as a path that is empty at the start and covers the viewport at the end",
    (transition) => {
      const geometry = getThemeToggleGeometry(transition, "trigger", 400, 800, {
        left: 12,
        top: 12,
        width: 36,
        height: 36,
      })
      const start = getThemeTogglePath(geometry, 0)
      const end = getThemeTogglePath(geometry, 1)
      expect(start).not.toMatch(/NaN|Infinity/)
      expect(end).not.toMatch(/NaN|Infinity/)
      const numbers = (path: string) =>
        (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
      if (geometry.kind === "circle") {
        expect(geometry.radius).toBeGreaterThanOrEqual(Math.hypot(370, 770))
      } else {
        const xs = numbers(end).filter((_, index) => index % 2 === 0)
        const ys = numbers(end).filter((_, index) => index % 2 === 1)
        expect(Math.min(...xs)).toBeLessThanOrEqual(0)
        expect(Math.max(...xs)).toBeGreaterThanOrEqual(400)
        expect(Math.min(...ys)).toBeLessThanOrEqual(0)
        expect(Math.max(...ys)).toBeGreaterThanOrEqual(800)
      }
    }
  )
})

describe("theme preferences", () => {
  it("lists light, dark and system in the order the tabs show them", () => {
    expect(THEME_PREFERENCES).toEqual(["light", "dark", "system"])
  })

  it("reads a preference out of a menu value", () => {
    expect(getThemePreference("system")).toBe("system")
    expect(getThemePreference("sepia")).toBeUndefined()
    expect(getThemePreference("")).toBeUndefined()
  })

  it("resolves system to the device's theme", () => {
    expect(getResolvedTheme("system", "dark")).toBe("dark")
    expect(getResolvedTheme("system", "light")).toBe("light")
    expect(getResolvedTheme("light", "dark")).toBe("light")
  })

  it("steps sideways between the tabs and wraps at the ends", () => {
    expect(getThemePreferenceStep("ArrowRight", 0)).toBe(1)
    expect(getThemePreferenceStep("ArrowRight", 2)).toBe(0)
    expect(getThemePreferenceStep("ArrowLeft", 0)).toBe(2)
    expect(getThemePreferenceStep("ArrowDown", 0)).toBeNull()
    expect(getThemePreferenceStep("Enter", 0)).toBeNull()
  })
})
