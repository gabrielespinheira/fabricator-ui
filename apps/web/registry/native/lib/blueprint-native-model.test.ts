import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { describe, expect, it } from "vitest"

import {
  getBlueprintFrame,
  getDottedDashArray,
  getOutlineHalfPaths,
  getRoundedRectPath,
} from "@/registry/fabricator/shared/lib/blueprint-model"

import {
  BLUEPRINT_FIELD_LEVELS,
  type BlueprintClock,
  type BlueprintHostNode,
  type BlueprintMeasurement,
  buildBlueprintDrawing,
  createPathSampler,
  flattenStyle,
  getBlueprintScene,
  getDotOffset,
  getDotPattern,
  getHostProps,
  getNativeControlName,
  getShapePath,
  getTextLines,
  getViewBoxMatrix,
  isBlueprintInView,
  measureBlueprintContent,
  stepBlueprintClock,
} from "./blueprint-native-model"

// The web app's folder, so the test runs from any working directory.
const WEB = resolve(import.meta.dirname, "../../..")

type FakeNode = BlueprintHostNode & { props: Record<string, unknown> }

function element(
  tagName: string,
  rect: { x: number; y: number; width: number; height: number },
  props: Record<string, unknown> = {},
  children: FakeNode[] = [],
  textContent = ""
): FakeNode {
  return {
    nodeType: 1,
    tagName,
    children,
    textContent,
    offsetWidth: rect.width,
    props,
    getBoundingClientRect: () => ({
      left: rect.x,
      top: rect.y,
      width: rect.width,
      height: rect.height,
    }),
  }
}

const readProps = (node: BlueprintHostNode) => (node as FakeNode).props

describe("createPathSampler", () => {
  it("measures straight lines and finds points along them", () => {
    const sampler = createPathSampler("M0 0L30 40")
    expect(sampler.length).toBeCloseTo(50)
    expect(sampler.pointAt(25)).toEqual([15, 20])
    expect(sampler.pointAt(-5)).toEqual([0, 0])
    expect(sampler.pointAt(500)).toEqual([30, 40])
  })

  it("reads relative, horizontal and vertical commands and closes", () => {
    const sampler = createPathSampler("m10 10h20v10h-20z")
    expect(sampler.length).toBeCloseTo(60)
    expect(sampler.pointAt(25)).toEqual([30, 15])
  })

  it("measures a rounded rect as its perimeter", () => {
    const radius = 8
    const sampler = createPathSampler(
      getRoundedRectPath({ x: 0, y: 0, width: 100, height: 40 }, radius)
    )
    const perimeter = 2 * (100 + 40) - 8 * radius + 2 * Math.PI * radius
    expect(sampler.length).toBeCloseTo(perimeter, 0)
  })

  it("splits an outline into two equal halves that meet at the bottom", () => {
    const [right, left] = getOutlineHalfPaths(
      { x: 0, y: 0, width: 120, height: 60 },
      12
    )
    const a = createPathSampler(right)
    const b = createPathSampler(left)
    expect(a.length).toBeCloseTo(b.length, 1)
    const [x, y] = a.pointAt(a.length)
    expect(x).toBeCloseTo(60)
    expect(y).toBeCloseTo(60)
  })

  it("follows arcs with compact flags", () => {
    // A half circle of radius 10, flags written without separators.
    const sampler = createPathSampler("M0 10a10 10 0 01 20 0")
    expect(sampler.length).toBeCloseTo(Math.PI * 10, 0)
    const [x, y] = sampler.pointAt(sampler.length / 2)
    expect(x).toBeCloseTo(10, 0)
    expect(y).toBeCloseTo(0, 0)
  })

  it("measures curves and skips the jump between subpaths", () => {
    const straight = createPathSampler("M0 0C10 0 20 0 30 0")
    expect(straight.length).toBeCloseTo(30)
    const quadratic = createPathSampler("M0 0Q10 0 20 0T40 0")
    expect(quadratic.length).toBeCloseTo(40)
    const smooth = createPathSampler("M0 0c0 0 10 0 10 0s10 0 10 0")
    expect(smooth.length).toBeCloseTo(20)
    const two = createPathSampler("M0 0H10M100 100H110")
    expect(two.length).toBeCloseTo(20)
  })

  it("has no length for an empty path", () => {
    const sampler = createPathSampler("")
    expect(sampler.length).toBe(0)
    expect(sampler.pointAt(3)).toEqual([0, 0])
  })
})

describe("getDotPattern and getDotOffset", () => {
  it("draws as many dots as the website's dash array", () => {
    const length = 100
    const gap = 4.8
    const pattern = getDotPattern(length, gap)
    const count = Math.floor(length / gap) + 1
    expect(pattern).toHaveLength(count * 2)
    for (const progress of [0.01, 0.3, 0.5, 1]) {
      const dashes = getDottedDashArray(length, gap, progress)!.split(" ")
      const shown = dashes.length / 2
      expect(getDotOffset(length, gap, progress)).toBeCloseTo(
        (count - shown) * gap
      )
    }
  })

  it("places every visible dot on the path and the rest off it", () => {
    const length = 50
    const gap = 5
    const pattern = getDotPattern(length, gap)
    const offset = getDotOffset(length, gap, 0.42)
    const period = pattern.reduce((total, value) => total + value, 0)
    const dots: number[] = []
    let position = 0
    for (let index = 0; index < pattern.length; index += 2) {
      for (const shift of [-period, 0, period]) {
        const at = position + shift - offset
        if (at >= 0 && at <= length) dots.push(Math.round(at * 100) / 100)
      }
      position += pattern[index] + pattern[index + 1]
    }
    // floor(50 * 0.42 / 5) + 1 = 5 dots: 0, 5, 10, 15, 20.
    expect(dots.sort((a, b) => a - b)).toEqual([0, 5, 10, 15, 20])
  })
})

describe("getShapePath", () => {
  it("draws each react-native-svg shape as a path", () => {
    expect(getShapePath("RN:RNSVGPath", { d: "M1 2L3 4" })).toBe("M1 2L3 4")
    expect(
      createPathSampler(
        getShapePath("RN:RNSVGCircle", { cx: "12", cy: 12, r: 10 })!
      ).length
    ).toBeCloseTo(2 * Math.PI * 10, 0)
    expect(
      createPathSampler(
        getShapePath("RN:RNSVGRect", { x: 2, y: 2, width: 20, height: 10 })!
      ).length
    ).toBeCloseTo(60)
    expect(
      createPathSampler(
        getShapePath("RN:RNSVGLine", { x1: 0, y1: 0, x2: 0, y2: 9 })!
      ).length
    ).toBeCloseTo(9)
    expect(
      getShapePath("RN:RNSVGEllipse", { cx: 5, cy: 5, rx: 4, ry: 2 })
    ).toMatch(/^M/)
  })

  it("skips what isn't a shape", () => {
    expect(getShapePath("RN:RNSVGGroup", {})).toBeNull()
    expect(getShapePath("RN:RNSVGPath", {})).toBeNull()
    expect(getShapePath("RN:RNSVGCircle", { r: 0 })).toBeNull()
  })
})

describe("getViewBoxMatrix", () => {
  it("fits the view box in the middle of the box", () => {
    expect(
      getViewBoxMatrix(
        { x: 10, y: 20, width: 48, height: 48 },
        { minX: 0, minY: 0, vbWidth: 24, vbHeight: 24 }
      )
    ).toEqual([2, 0, 0, 2, 10, 20])
    expect(
      getViewBoxMatrix(
        { x: 0, y: 0, width: 48, height: 24 },
        { minX: 0, minY: 0, vbWidth: 24, vbHeight: 24 }
      )
    ).toEqual([1, 0, 0, 1, 12, 0])
  })

  it("draws at the box's own size without a view box", () => {
    expect(getViewBoxMatrix({ x: 4, y: 6, width: 10, height: 10 }, {})).toEqual(
      [1, 0, 0, 1, 4, 6]
    )
  })
})

describe("getNativeControlName", () => {
  it("names controls by slot, role or element, as the website does", () => {
    expect(getNativeControlName("RN:View", { "data-slot": "button" })).toBe(
      "BUTTON"
    )
    expect(getNativeControlName("RN:View", { role: "switch" })).toBe("SWITCH")
    expect(
      getNativeControlName("RN:View", { accessibilityRole: "adjustable" })
    ).toBe("SLIDER")
    expect(getNativeControlName("RN:TextInput", {})).toBe("INPUT")
    expect(getNativeControlName("RN:Image", {})).toBe("IMAGE")
    expect(getNativeControlName("RN:Switch", {})).toBe("SWITCH")
  })

  it("leaves layout and structure alone", () => {
    expect(getNativeControlName("RN:View", { "data-slot": "card" })).toBeNull()
    expect(getNativeControlName("RN:Paragraph", {})).toBeNull()
  })
})

describe("flattenStyle", () => {
  it("merges nested style arrays, later wins", () => {
    expect(
      flattenStyle([{ opacity: 1, borderRadius: 4 }, [null, { opacity: 0 }]])
    ).toEqual({ opacity: 0, borderRadius: 4 })
    expect(flattenStyle(undefined)).toEqual({})
  })
})

describe("getHostProps", () => {
  it("reads the props React Native keeps for a host element", () => {
    const node = {} as Record<symbol, unknown>
    node[Symbol("internalInstanceHandle")] = {
      stateNode: { canonical: { currentProps: { role: "button" } } },
    }
    expect(getHostProps(node as unknown as BlueprintHostNode)).toEqual({
      role: "button",
    })
  })

  it("is empty where it can't read them", () => {
    expect(getHostProps({})).toEqual({})
  })
})

describe("getTextLines", () => {
  it("draws one line about as long as its text", () => {
    const lines = getTextLines(
      { x: 0, y: 0, width: 300, height: 22.5 },
      "Email",
      {
        fontSize: 15,
        lineHeight: 22.5,
      }
    )
    expect(lines).toHaveLength(1)
    expect(lines[0].width).toBeGreaterThan(20)
    expect(lines[0].width).toBeLessThan(60)
  })

  it("splits wrapped text into lines of its line height", () => {
    const lines = getTextLines(
      { x: 10, y: 0, width: 200, height: 45 },
      "They get access to every project in this workspace.",
      { fontSize: 15, lineHeight: 22.5 }
    )
    expect(lines).toHaveLength(2)
    expect(lines[0]).toEqual({ x: 10, y: 0, width: 200, height: 22.5 })
    expect(lines[1].y).toBe(22.5)
    expect(lines[1].width).toBeLessThanOrEqual(200)
  })

  it("guesses the line count without a style", () => {
    expect(
      getTextLines(
        { x: 0, y: 0, width: 300, height: 39 },
        "Invite your team",
        {}
      )
    ).toHaveLength(1)
    expect(
      getTextLines(
        { x: 0, y: 0, width: 280, height: 45 },
        "They get access to every project in this workspace.",
        {}
      )
    ).toHaveLength(2)
  })

  it("follows the text's alignment", () => {
    const [line] = getTextLines({ x: 0, y: 0, width: 300, height: 20 }, "Hi", {
      fontSize: 10,
      lineHeight: 20,
      textAlign: "center",
    })
    expect(line.x + line.width / 2).toBeCloseTo(150)
  })
})

describe("measureBlueprintContent", () => {
  const icon = element(
    "RN:RNSVGSvgView",
    { x: 116, y: 116, width: 24, height: 24 },
    { minX: 0, minY: 0, vbWidth: 24, vbHeight: 24 },
    [
      element("RN:RNSVGGroup", { x: 0, y: 0, width: 0, height: 0 }, {}, [
        element(
          "RN:RNSVGPath",
          { x: 0, y: 0, width: 0, height: 0 },
          { d: "M4 4L20 20" }
        ),
        element(
          "RN:RNSVGCircle",
          { x: 0, y: 0, width: 0, height: 0 },
          { cx: 12, cy: 12, r: 4 }
        ),
      ]),
    ]
  )
  const root = element(
    "RN:View",
    { x: 100, y: 100, width: 300, height: 200 },
    {},
    [
      element(
        "RN:View",
        { x: 100, y: 100, width: 300, height: 200 },
        { "data-slot": "card", style: [{ borderRadius: 14 }] },
        [
          element(
            "RN:Paragraph",
            { x: 116, y: 150, width: 268, height: 22.5 },
            { style: { fontSize: 15, lineHeight: 22.5 } },
            [],
            "Invite"
          ),
          element(
            "RN:View",
            { x: 300, y: 250, width: 80, height: 44 },
            { "data-slot": "button", style: { borderRadius: 10 } },
            [
              element(
                "RN:Paragraph",
                { x: 310, y: 260, width: 60, height: 20 },
                {},
                [],
                "Send"
              ),
            ]
          ),
          element(
            "RN:View",
            { x: 116, y: 250, width: 80, height: 44 },
            { "data-slot": "button", "data-blueprint-skip": true }
          ),
          element(
            "RN:View",
            { x: 116, y: 200, width: 80, height: 44 },
            { "data-slot": "button", style: { opacity: 0 } }
          ),
          icon,
        ]
      ),
    ]
  )

  it("reads the frame, its radius and the parts inside, relative to it", () => {
    const measurement = measureBlueprintContent(root, readProps)
    expect(measurement.width).toBe(300)
    expect(measurement.height).toBe(200)
    expect(measurement.radius).toBe(14)
    expect(measurement.scale).toBe(1)
    expect(measurement.parts.map((part) => part.name)).toEqual([
      "TEXT",
      "BUTTON",
      "SVG",
    ])
    const [text, button, svg] = measurement.parts
    expect(text.lines).toHaveLength(1)
    expect(text.rect.y).toBe(50)
    expect(button).toMatchObject({
      kind: "box",
      rect: { x: 200, y: 150, width: 80, height: 44 },
      radius: 10,
      isInteractive: true,
    })
    expect(svg.kind).toBe("icon")
    expect(svg.shapes).toHaveLength(2)
    expect(svg.shapes?.[0].matrix).toEqual([1, 0, 0, 1, 16, 16])
  })

  it("skips icons larger than an icon", () => {
    const large = element(
      "RN:View",
      { x: 0, y: 0, width: 300, height: 300 },
      {},
      [
        element(
          "RN:RNSVGSvgView",
          { x: 0, y: 0, width: 200, height: 200 },
          {},
          [
            element(
              "RN:RNSVGPath",
              { x: 0, y: 0, width: 0, height: 0 },
              { d: "M0 0L1 1" }
            ),
          ]
        ),
      ]
    )
    expect(measureBlueprintContent(large, readProps).parts).toEqual([])
  })
})

const CARD: BlueprintMeasurement = {
  scale: 1,
  width: 300,
  height: 200,
  radius: 14,
  parts: [
    {
      kind: "text",
      name: "TEXT",
      rect: { x: 16, y: 50, width: 60, height: 22 },
      lines: [{ x: 16, y: 50, width: 60, height: 22 }],
    },
    {
      kind: "box",
      name: "BUTTON",
      rect: { x: 200, y: 150, width: 80, height: 44 },
      radius: 10,
      isInteractive: true,
    },
    {
      kind: "icon",
      name: "SVG",
      rect: { x: 16, y: 16, width: 24, height: 24 },
      shapes: [{ d: "M4 4L20 20", matrix: [1, 0, 0, 1, 16, 16] }],
    },
  ],
}

const INSETS = { left: 44, top: 44, right: 44, bottom: 44 }

describe("buildBlueprintDrawing", () => {
  it("builds the frame, the parts and one key", () => {
    const drawing = buildBlueprintDrawing(CARD, INSETS, 1)
    expect(drawing.isComponent).toBe(true)
    expect(drawing.guides).toHaveLength(4)
    expect(drawing.outline).toHaveLength(2)
    expect(drawing.parts).toHaveLength(3)
    expect(drawing.keys).toHaveLength(1)
    expect(drawing.keys[0].part).toBe(1)
    expect(drawing.keys[0].guides).toHaveLength(4)
    // The key's outline is two halves; the text line has caps; the icon is scaled.
    expect(drawing.partStrokes[1]).toHaveLength(2)
    expect(drawing.strokes[drawing.partStrokes[0][0]].caps).not.toBeNull()
    const iconStroke = drawing.strokes[drawing.partStrokes[2][0]]
    expect(iconStroke.isIcon).toBe(true)
    expect(iconStroke.transform).toBe("matrix(1 0 0 1 16 16)")
    expect(drawing.tags[1]).toBe("BUTTON 80×44")
    expect(drawing.flyers.length).toBeGreaterThan(0)
    expect(drawing.dots.length).toBeGreaterThan(0)
    for (const dot of drawing.dots) {
      expect(dot.x).toBeGreaterThanOrEqual(-INSETS.left)
      expect(dot.x).toBeLessThanOrEqual(CARD.width + INSETS.right)
    }
    for (const stroke of drawing.strokes) {
      expect(stroke.points.length).toBe(
        2 * (Math.floor(stroke.length / stroke.gap) + 1)
      )
    }
  })

  it("draws no field or frame for layout", () => {
    const drawing = buildBlueprintDrawing(
      { ...CARD, width: 1200, height: 900 },
      INSETS,
      1
    )
    expect(drawing.isComponent).toBe(false)
    expect(drawing.dots).toEqual([])
  })

  it("keeps the field within a cut-back side", () => {
    const drawing = buildBlueprintDrawing(CARD, { ...INSETS, left: 0 }, 1)
    expect(
      Math.min(...drawing.dots.map((dot) => dot.x))
    ).toBeGreaterThanOrEqual(0)
  })
})

describe("getBlueprintScene", () => {
  const drawing = buildBlueprintDrawing(CARD, INSETS, 3)
  const at = (e: number) => getBlueprintFrame(e, e * 1600, 1600)

  it("draws the outline with the pen on it and the final size", () => {
    const scene = getBlueprintScene(drawing, at(0.2), null)
    const [right] = drawing.outline
    expect(scene.opacity[right]).toBe(1)
    expect(scene.heads[right * 3 + 2]).toBe(1)
    // The size reads at its final value, with no clock or pen readout.
    expect(scene.labels[0].text).toBe(
      `${Math.round(CARD.width)} × ${Math.round(CARD.height)}`
    )
    expect(scene.labels[0].opacity).toBeGreaterThan(0)
    expect(scene.labels[2].opacity).toBe(0)
    expect(scene.field.length).toBe(2 * BLUEPRINT_FIELD_LEVELS)
    expect(scene.field.some((path) => path.length > 4)).toBe(true)
  })

  it("hides what hasn't started", () => {
    const scene = getBlueprintScene(drawing, at(0), null)
    for (const id of drawing.partStrokes.flat()) {
      expect(scene.opacity[id]).toBe(0)
    }
    expect(scene.reticle.opacity).toBe(0)
  })

  it("puts the reticle on the part being drawn, with its tag", () => {
    const frame = at(0.5)
    const scene = getBlueprintScene(drawing, frame, null)
    expect(scene.reticle.opacity).toBeGreaterThan(0)
    expect(scene.reticle.d).toMatch(/^M/)
    expect(drawing.tags).toContain(scene.labels[1].text)
  })

  it("hops the reticle and sweeps the probe while it holds", () => {
    const frame = at(0.7)
    const scene = getBlueprintScene(drawing, frame, 900)
    expect(scene.reticle.opacity).toBe(1)
    expect(scene.probe.opacity).toBeGreaterThanOrEqual(0)
  })

  it("leaves the content alone at the end", () => {
    const scene = getBlueprintScene(drawing, at(1.09), null)
    expect(scene.overlayOpacity).toBe(0)
    expect(scene.contentOpacity).toBe(1)
    expect(scene.field.every((path) => path === "M0 0")).toBe(true)
  })

  it("draws no frame for layout", () => {
    const layout = buildBlueprintDrawing(
      { ...CARD, width: 1200, height: 900 },
      INSETS,
      1
    )
    const scene = getBlueprintScene(layout, at(0.3), null)
    for (const id of [...layout.guides, ...layout.outline]) {
      expect(scene.opacity[id]).toBe(0)
    }
    expect(scene.labels[0].opacity).toBe(0)
    expect(scene.probe.opacity).toBe(0)
  })
})

describe("stepBlueprintClock", () => {
  const timing = { duration: 1000, delay: 100, holdAt: 700, length: 1090 }
  const start: BlueprintClock = {
    clock: null,
    timeline: 0,
    holdElapsed: null,
  }

  it("starts on its first frame and waits out its delay", () => {
    const first = stepBlueprintClock(start, 16, timing, false)
    expect(first).toEqual({ clock: 0, timeline: 0, holdElapsed: null })
    const second = stepBlueprintClock(
      { ...first, clock: 90 },
      16,
      timing,
      false
    )
    expect(second.timeline).toBe(6)
  })

  it("moves a long frame on at most four frames", () => {
    const next = stepBlueprintClock(
      { clock: 500, timeline: 400, holdElapsed: null },
      1000,
      timing,
      false
    )
    expect(next.timeline).toBe(464)
  })

  it("waits at the hold while loading, then carries on", () => {
    const held = stepBlueprintClock(
      { clock: 790, timeline: 690, holdElapsed: null },
      16,
      timing,
      true
    )
    expect(held.timeline).toBe(700)
    expect(held.holdElapsed).toBe(6)
    const still = stepBlueprintClock(held, 16, timing, true)
    expect(still.timeline).toBe(700)
    expect(still.holdElapsed).toBe(22)
    const released = stepBlueprintClock(still, 16, timing, false)
    expect(released.timeline).toBe(716)
    expect(released.holdElapsed).toBeNull()
  })
})

describe("isBlueprintInView", () => {
  it("plays once a little way into the screen", () => {
    expect(isBlueprintInView(100, 200, 800)).toBe(true)
    expect(isBlueprintInView(750, 200, 800)).toBe(false)
    expect(isBlueprintInView(-300, 200, 800)).toBe(false)
    expect(isBlueprintInView(100, 0, 800)).toBe(false)
  })
})

describe("worklets", () => {
  // React Native's worklets capture the functions they call where they are
  // defined, so a worklet that calls one declared further down receives
  // undefined on the UI thread. Each must come after everything it calls.
  const files = [
    "registry/fabricator/shared/lib/blueprint-model.ts",
    "registry/native/lib/blueprint-native-model.ts",
  ]

  it.each(files)("%s declares each worklet before its callers", (file) => {
    const source = readFileSync(join(WEB, file), "utf8")
    // Each directive belongs to the nearest declaration above it.
    const worklets = [...source.matchAll(/"worklet"/g)].flatMap((match) => {
      const declared = [
        ...source
          .slice(0, match.index)
          .matchAll(/(?:function (\w+)\s*[(<]|const (\w+) =)/g),
      ].at(-1)
      return declared
        ? [{ name: declared[1] ?? declared[2], at: declared.index }]
        : []
    })
    const late: string[] = []
    for (const caller of worklets) {
      for (const callee of worklets) {
        if (callee.at <= caller.at) continue
        const body = source.slice(caller.at, source.indexOf("\n}\n", caller.at))
        if (new RegExp(`\\b${callee.name}\\(`).test(body.slice(1))) {
          late.push(`${caller.name} calls ${callee.name}`)
        }
      }
    }
    expect(worklets.length).toBeGreaterThan(3)
    expect(late).toEqual([])
  })
})
