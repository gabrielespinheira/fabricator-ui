/** The page `audit-animated.ts` opens: every animated icon, or its outline twin, in a grid. */
import { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"

import * as Animated from "../src/animated.js"
import type { AnimatedIconHandle } from "../src/animated.js"
import { animatedCatalog } from "../src/generated/catalog-data.js"
import * as Duotone from "../src/generated/duotone.js"
import * as Fill from "../src/generated/fill.js"
import * as Outline from "../src/generated/outline.js"
import { getExportNames } from "../src/generated/runtime/names.js"

/** What one icon draws in a frame, in icon units. */
export type Measure = {
  /** How far ink reaches past the 24-unit box, clips applied. */
  outside: number
  /** A drawn stroke shorter than its round cap, which paints a dot. */
  stray: boolean
  /** Transforms, opacity and dashes of every moving part. */
  pose: string
}

export type AuditPage = {
  names: string[]
  start: (names?: string[]) => void
  stop: (names?: string[]) => void
  setPanelOpen: (open: boolean) => void
  /** Records everything that changes from now on, in one cell or the whole page. */
  watch: (name?: string) => void
  /** DOM changes since `watch`, plus animations running now: Motion runs opacity and transforms through the Web Animations API, which changes no DOM. */
  activity: () => number
  measure: (names?: string[]) => Measure[]
}

declare global {
  interface Window {
    audit: AuditPage
  }
}

const WEIGHTS = ["outline", "fill", "duotone"] as const
type Weight = (typeof WEIGHTS)[number]

const params = new URLSearchParams(location.search)
const mode = params.get("mode")
const weight = params.get("weight")
const variant: Weight =
  weight === "fill" || weight === "duotone" ? weight : "outline"
const size = Number(params.get("size") ?? 48)
const isStatic = mode === "outline"
const isFilm = mode === "film"
const names =
  params.get("names")?.split(",").filter(Boolean) ??
  animatedCatalog.map((entry) => entry.name)
const animated = new Map(Object.entries(Animated))
const stills = { outline: Outline, fill: Fill, duotone: Duotone }
const handles = new Map<string, AnimatedIconHandle>()

function Cell({
  name,
  weight = variant,
  open,
}: {
  name: string
  weight?: Weight
  open?: boolean
}) {
  const [component] = getExportNames(name)
  const Moving = animated.get(component)
  const Still = new Map(Object.entries(stills[weight])).get(component)
  if (!Moving || !Still) throw new Error(`${name} isn't exported`)
  const isPanel = /^(panel-(left|right)|sidebar-toggle)$/.test(name)
  const key = isFilm ? `${name}:${weight}` : name
  return (
    <div
      data-name={key}
      style={{
        width: Math.round(size * (isFilm ? 1.5 : 4 / 3)),
        height: Math.round(size * (isFilm ? 1.5 : 4 / 3)),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#000",
      }}
    >
      {isStatic ? (
        <Still size={size} />
      ) : mode === "hover" ? (
        <Moving size={size} variant={weight} />
      ) : (
        <Moving
          size={size}
          variant={weight}
          loop={params.get("loop") === name}
          {...(isPanel && { open })}
          ref={(handle: AnimatedIconHandle | null) => {
            if (handle) handles.set(key, handle)
          }}
        />
      )}
    </div>
  )
}

/** Points along each painted shape, in its own units, read once at rest. */
const outlines = new WeakMap<SVGGeometryElement, DOMPoint[]>()

function getOutline(shape: SVGGeometryElement) {
  let points = outlines.get(shape)
  if (!points) {
    const length = shape.getTotalLength()
    const count = Math.max(8, Math.ceil(length / 0.5))
    points = Array.from({ length: count + 1 }, (_, index) => {
      const { x, y } = shape.getPointAtLength((length * index) / count)
      return new DOMPoint(x, y)
    })
    outlines.set(shape, points)
  }
  return points
}

/** A clip rect in icon units, as a box (a rotated clip counts by its bounds). */
function getClip(svg: SVGSVGElement, toIcon: DOMMatrix, group: Element) {
  const id = /url\(#?["']?([^"')]+)/.exec(
    group.getAttribute("clip-path") ?? ""
  )?.[1]
  const rect = id && svg.querySelector(`[id="${id}"] rect`)
  const space = (group as SVGGraphicsElement).getScreenCTM?.()
  if (!(rect instanceof SVGRectElement) || !space) return undefined
  const matrix = toIcon.multiply(space)
  const [x, y, width, height] = [rect.x, rect.y, rect.width, rect.height].map(
    (length) => length.baseVal.value
  ) as [number, number, number, number]
  const corners = [
    [x, y],
    [x + width, y],
    [x, y + height],
    [x + width, y + height],
  ].map(([cx, cy]) => new DOMPoint(cx, cy).matrixTransform(matrix))
  const xs = corners.map((point) => point.x)
  const ys = corners.map((point) => point.y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

function measureIcon(svg: SVGSVGElement): Measure {
  const toIcon = svg.getScreenCTM()?.inverse()
  if (!toIcon) return { outside: 0, stray: false, pose: "" }
  let outside = 0
  let stray = false
  for (const shape of svg.querySelectorAll<SVGGeometryElement>(
    "path, circle, rect, line, ellipse, polyline, polygon"
  )) {
    if (shape.closest("defs, mask, clipPath")) continue
    let alpha = 1
    const clips: number[][] = []
    for (
      let at: Element | null = shape;
      at && at !== svg;
      at = at.parentElement
    ) {
      alpha *= Number(getComputedStyle(at).opacity)
      if (at.hasAttribute("clip-path")) {
        const clip = getClip(svg, toIcon, at)
        if (clip) clips.push(clip)
      }
    }
    if (alpha < 0.02) continue
    const style = getComputedStyle(shape)
    if (shape.hasAttribute("data-draw")) {
      const dash = Number.parseFloat(style.strokeDasharray)
      if (Number.isFinite(dash) && dash < 0.02 && alpha > 0.05) stray = true
    }
    const screen = shape.getScreenCTM()
    if (!screen) continue
    const matrix = toIcon.multiply(screen)
    const reach =
      (style.stroke === "none" ? 0 : Number.parseFloat(style.strokeWidth) / 2) *
      Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c))
    for (const point of getOutline(shape)) {
      const { x, y } = point.matrixTransform(matrix)
      let box = [x - reach, y - reach, x + reach, y + reach]
      for (const clip of clips)
        box = [
          Math.max(box[0]!, clip[0]!),
          Math.max(box[1]!, clip[1]!),
          Math.min(box[2]!, clip[2]!),
          Math.min(box[3]!, clip[3]!),
        ]
      const [left, top, right, bottom] = box as [number, number, number, number]
      if (right <= left || bottom <= top) continue
      outside = Math.max(outside, -left, -top, right - 24, bottom - 24)
    }
  }
  const pose = Array.from(
    svg.querySelectorAll("g, path, circle, rect, line, ellipse"),
    (element) => {
      const { transform, opacity, strokeDasharray } = getComputedStyle(element)
      const isStill =
        transform === "none" || new DOMMatrixReadOnly(transform).isIdentity
      return `${isStill ? "" : transform}:${opacity}:${strokeDasharray}:${element.getAttribute("transform") ?? ""}:${element.getAttribute("d") ?? ""}`
    }
  ).join(";")
  return { outside, stray, pose }
}

let changes = 0
let scope: Element = document.body
let observer: MutationObserver | undefined
const cells = (selection: string[]) =>
  isFilm
    ? selection.flatMap((name) => WEIGHTS.map((each) => `${name}:${each}`))
    : selection

window.audit = {
  names,
  start: (selection = names) =>
    cells(selection).forEach((name) => handles.get(name)?.startAnimation()),
  stop: (selection = names) =>
    cells(selection).forEach((name) => handles.get(name)?.stopAnimation()),
  setPanelOpen: () => undefined,
  watch: (name) => {
    observer?.disconnect()
    changes = 0
    scope =
      (name && document.querySelector(`[data-name="${name}"]`)) || document.body
    observer = new MutationObserver((records) => {
      changes += records.length
    })
    observer.observe(scope, {
      attributes: true,
      childList: true,
      subtree: true,
    })
  },
  activity: () => changes + scope.getAnimations({ subtree: true }).length,
  measure: (selection = names) =>
    selection.map((name) => {
      const svg = document.querySelector<SVGSVGElement>(
        `[data-name="${name}"] svg`
      )
      return svg ? measureIcon(svg) : { outside: 0, stray: false, pose: "" }
    }),
}

function Audit() {
  const [open, setOpen] = useState<boolean>()
  useEffect(() => {
    window.audit.setPanelOpen = setOpen
  }, [])

  if (isFilm)
    return (
      <div
        style={{ background: "#fff", display: "grid", width: "max-content" }}
      >
        {names.map((name) => (
          <div key={name} style={{ display: "flex" }}>
            {WEIGHTS.map((each) => (
              <Cell key={each} name={name} weight={each} />
            ))}
          </div>
        ))}
      </div>
    )
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(24, ${Math.round((size * 4) / 3)}px)`,
        background: "#fff",
      }}
    >
      {names.map((name) => (
        <Cell key={name} name={name} open={open} />
      ))}
    </div>
  )
}

const root = document.getElementById("root")
if (!root) throw new Error("The page has no root")
createRoot(root).render(<Audit />)
