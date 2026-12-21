"use client"

// Blueprint: wraps a component and sketches it into place. It measures what
// it wraps (the frame, its controls, lines of text, small icons), draws a
// construction overlay from that (a dot field, guides, a dotted outline with
// its size, each part traced under a reticle) and fades the real content in
// as the drawing clears. The timeline is blueprint-model; every time is a
// multiple of the reveal motion role, so `data-motion` and `--motion-scale`
// retime it. Reduce Motion skips the drawing and keeps a plain fade.
//
// Wrap one component, or put several in a BlueprintGroup to play them in
// turn. With `loading`, the sketch draws and then waits, scanning, until the
// content is ready, so it doubles as a loading state.
//
// Nothing moves the layout. The overlay is out of flow and contained; the
// content keeps its box the whole time (hidden, not removed, until it is
// revealed), so what is around a Blueprint never shifts. The one shift left
// is the caller's: a box that waits at another size than what replaces it,
// which it warns about in the console.
//
// The whole drawing is one canvas, painted each frame from geometry read
// once: no element is written per frame but the content's own fade, so the
// page isn't restyled while it plays. It is decoration and hidden from
// assistive technology; the content stays in the document the whole time.
import * as React from "react"
import { cn } from "cn"

import {
  BLUEPRINT_GEOMETRY,
  BLUEPRINT_HOLD,
  BLUEPRINT_STAGGER,
  type BlueprintFrame,
  type BlueprintPartInput,
  type BlueprintRect,
  type BlueprintSegment,
  formatBlueprintSize,
  getBlueprintDuration,
  getBlueprintFrame,
  getBlueprintLength,
  getBracketPath,
  getControlName,
  getCorners,
  getDrawnDotCount,
  getFieldDotIntensity,
  getFieldDots,
  getFlyers,
  getFlyerState,
  getFrameGuideSegments,
  getHoldReticle,
  getHoldScan,
  getKeyLabelOpacity,
  getKeyState,
  getOutlineHalfSegments,
  getOverlayInsets,
  getPartWindows,
  getReticle,
  getRoundedRectSegments,
  getStrokeProgress,
  isComponentSized,
  mix,
  sampleBlueprintSegments,
  selectBlueprintParts,
} from "@/registry/bases/__base__/lib/blueprint-model"

type BlueprintTrigger = "mount" | "view"

type BlueprintState = "idle" | "playing" | "done"

const SKIP = "script, style, template, [data-blueprint-skip]"
const ICON_SHAPES = "path, circle, ellipse, rect, line, polyline, polygon"
const ICON_MAX_SIZE = 120
// Controls that show something rather than take input: never keys.
const NON_INTERACTIVE_CONTROLS = new Set([
  "IMAGE",
  "AVATAR",
  "BADGE",
  "KBD",
  "PROGRESS",
  "PLACEHOLDER",
])
const MAX_PARTS = 40
const KEY_COUNT = 4
/** The most one frame may move the sketch on, in ms: about four frames. */
const MAX_FRAME_STEP = 64
/** The most canvas pixels one drawing allocates: a large block draws softer. */
const MAX_CANVAS_PIXELS = 6_000_000
const TAU = Math.PI * 2

// The drawing's marks, in element px. Strokes are dotted: a dot every `gap`.
const WIRE = { gap: BLUEPRINT_GEOMETRY.strokeGap, radius: 0.9 }
const ICON = { gap: 3.6, radius: 0.9 }
const GUIDE = { gap: BLUEPRINT_GEOMETRY.guideGap, radius: 0.55 }
const OUTLINE_PEN = 2.8
const PART_PEN = 2.4
const CAP = 1.7
const FLYER = 1.6
/** Field dots share a few opacities, so each shade is one fill. */
const FIELD_SHADES = 12

/** A dotted path, sampled once: flat (x, y) pairs of every dot it can draw. */
type Dots = { points: Float32Array; length: number; gap: number }

type Stroke = Dots & {
  /** Strokes with the same order draw together. */
  order: number
  /** The pen's radius while it draws, 0 for none. */
  pen: number
  /** Dots on both ends: a line of text. */
  hasCaps: boolean
  /** Where it was cut off this frame, 0 before it starts. */
  drawn: number
  isLive: boolean
}

type MeasuredPart = BlueprintPartInput & {
  lines?: BlueprintRect[]
  icon?: Dots[]
}

type Measurement = {
  /** Screen px per element px: 1 unless a container scales it. */
  scale: number
  width: number
  height: number
  radius: number
  parts: MeasuredPart[]
}

/** What the drawing paints with, read from the overlay's computed style. */
type Ink = {
  ink: string
  pen: string
  paper: string
  font: string
  fontSize: number
}

function toViewportRect(rect: DOMRect): BlueprintRect {
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
}

function isMotionReduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function isHiddenStyle(style: CSSStyleDeclaration) {
  return (
    style.display === "none" ||
    style.visibility === "hidden" ||
    Number(style.opacity) < 0.05
  )
}

/**
 * An icon's shapes as dots, in the element's px: each shape's own path,
 * sampled where it is, through the matrix that places it.
 */
function sampleIcon(
  svg: SVGSVGElement,
  origin: DOMRect,
  scale: number
): Dots[] {
  return Array.from(svg.querySelectorAll<SVGGeometryElement>(ICON_SHAPES))
    .filter((shape) => !shape.closest("defs, clipPath, mask, symbol"))
    .flatMap((shape) => {
      const screen = shape.getScreenCTM()
      if (!screen) return []
      const a = screen.a / scale
      const b = screen.b / scale
      const c = screen.c / scale
      const d = screen.d / scale
      const e = (screen.e - origin.left) / scale
      const f = (screen.f - origin.top) / scale
      const shapeScale = Math.sqrt(Math.abs(a * d - b * c)) || 1
      let length: number
      try {
        length = shape.getTotalLength()
      } catch {
        return []
      }
      if (!length) return []
      const gap = ICON.gap / shapeScale
      const count = Math.floor(length / gap) + 1
      const points = new Float32Array(count * 2)
      for (let index = 0; index < count; index++) {
        const point = shape.getPointAtLength(Math.min(length, index * gap))
        points[index * 2] = a * point.x + c * point.y + e
        points[index * 2 + 1] = b * point.x + d * point.y + f
      }
      return [{ points, length: length * shapeScale, gap: ICON.gap }]
    })
}

/**
 * Reads the parts worth drawing from the rendered content, relative to it.
 * Only reads: it runs with every Blueprint that starts in the same commit,
 * before any of them writes, so the page lays out once for all of them.
 */
function measureContent(root: HTMLElement): Measurement {
  const origin = root.getBoundingClientRect()
  // Rects come in screen px; the drawing is in the element's own px, which
  // differ inside a scaled container (a zoomed preview, a scaled frame).
  const scale = root.offsetWidth ? origin.width / root.offsetWidth : 1
  const parts: MeasuredPart[] = []
  const toRect = (rect: DOMRect): BlueprintRect => ({
    x: (rect.left - origin.left) / scale,
    y: (rect.top - origin.top) / scale,
    width: rect.width / scale,
    height: rect.height / scale,
  })
  let radius = parseFloat(getComputedStyle(root).borderTopLeftRadius) || 0

  // Hidden elements are skipped with everything inside them, so each
  // element's style is read once, as the walk reaches it.
  const walk = (parent: Element) => {
    for (const element of parent.children) {
      if (element.matches(SKIP)) continue
      const style = getComputedStyle(element)
      if (isHiddenStyle(style)) continue
      const box = element.getBoundingClientRect()
      if (!box.width || !box.height) {
        walk(element)
        continue
      }
      const isFullSize =
        Math.abs(box.width - origin.width) < 2 &&
        Math.abs(box.height - origin.height) < 2
      if (isFullSize) {
        radius = Math.max(radius, parseFloat(style.borderTopLeftRadius) || 0)
      }
      if (element instanceof SVGSVGElement) {
        if (box.width <= ICON_MAX_SIZE && box.height <= ICON_MAX_SIZE) {
          const icon = sampleIcon(element, origin, scale)
          if (icon.length) {
            parts.push({ kind: "icon", name: "SVG", rect: toRect(box), icon })
          }
        }
        continue
      }
      // Base components are traced, each as one part (its label and icon
      // belong to it); layout and structure are only walked through for
      // the text and icons inside them. The element the sketch frames is
      // never a part of itself.
      const control = getControlName({
        slot: element.getAttribute("data-slot") ?? undefined,
        role: element.getAttribute("role") ?? undefined,
        tagName: element.tagName,
      })
      if (control && !isFullSize) {
        parts.push({
          kind: "box",
          name: control,
          rect: toRect(box),
          radius: Math.min(
            parseFloat(style.borderTopLeftRadius) || 0,
            box.width / 2,
            box.height / 2
          ),
          isInteractive: !NON_INTERACTIVE_CONTROLS.has(control),
        })
        continue
      }
      for (const node of element.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.nodeValue?.trim()) {
          continue
        }
        const range = document.createRange()
        range.selectNodeContents(node)
        const lines: BlueprintRect[] = []
        for (const rect of range.getClientRects()) {
          const line = toRect(rect)
          const last = lines.at(-1)
          if (last && Math.abs(last.y - line.y) < 2) {
            last.width =
              Math.max(last.x + last.width, line.x + line.width) - last.x
          } else {
            lines.push(line)
          }
        }
        const [first] = lines
        if (!first) continue
        const left = Math.min(...lines.map((line) => line.x))
        parts.push({
          kind: "text",
          name: "TEXT",
          rect: {
            x: left,
            y: first.y,
            width: Math.max(...lines.map((line) => line.x + line.width)) - left,
            height: lines.reduce((total, line) => total + line.height, 0),
          },
          lines,
        })
      }
      walk(element)
    }
  }
  walk(root)
  return {
    width: origin.width / scale,
    height: origin.height / scale,
    radius: Math.min(
      radius,
      origin.width / scale / 2,
      origin.height / scale / 2
    ),
    scale,
    parts,
  }
}

function readInk(overlay: HTMLElement): Ink {
  const style = getComputedStyle(overlay)
  return {
    ink: style.color,
    pen: style.fill,
    paper: style.stroke,
    font: style.fontFamily,
    fontSize: parseFloat(style.fontSize) || 9,
  }
}

function createStroke(
  segments: BlueprintSegment[],
  mark: { gap: number },
  options: { order?: number; pen?: number; hasCaps?: boolean } = {}
): Stroke {
  return {
    ...sampleBlueprintSegments(segments, mark.gap),
    gap: mark.gap,
    order: options.order ?? 0,
    pen: options.pen ?? 0,
    hasCaps: options.hasCaps ?? false,
    drawn: 0,
    isLive: false,
  }
}

/** Moves a stroke to `progress`: how many of its dots show, and its pen. */
function setProgress(stroke: Stroke, progress: number) {
  stroke.drawn = Math.min(
    stroke.points.length / 2,
    getDrawnDotCount(stroke.length, stroke.gap, progress)
  )
  stroke.isLive = progress > 0 && progress < 1
}

/** Adds a stroke's drawn dots to the current path. */
function traceDots(
  context: CanvasRenderingContext2D,
  stroke: Stroke,
  radius: number
) {
  const { points, drawn } = stroke
  for (let index = 0; index < drawn; index++) {
    const x = points[index * 2]!
    const y = points[index * 2 + 1]!
    context.moveTo(x + radius, y)
    context.arc(x, y, radius, 0, TAU)
  }
}

/** Adds a stroke's pen (its last drawn dot, while it draws) to the path. */
function tracePen(context: CanvasRenderingContext2D, stroke: Stroke) {
  if (!stroke.isLive || !stroke.pen || !stroke.drawn) return
  const x = stroke.points[(stroke.drawn - 1) * 2]!
  const y = stroke.points[(stroke.drawn - 1) * 2 + 1]!
  context.moveTo(x + stroke.pen, y)
  context.arc(x, y, stroke.pen, 0, TAU)
}

/** Adds a text line's end dots: the start once drawn, the end when done. */
function traceCaps(context: CanvasRenderingContext2D, stroke: Stroke) {
  if (!stroke.hasCaps || !stroke.drawn) return
  const count = stroke.points.length / 2
  const ends = stroke.isLive ? [0] : [0, count - 1]
  for (const index of ends) {
    const x = stroke.points[index * 2]!
    const y = stroke.points[index * 2 + 1]!
    context.moveTo(x + CAP, y)
    context.arc(x, y, CAP, 0, TAU)
  }
}

function drawHandle(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  scale: number
) {
  if (scale < 0.01) return
  const side = size * scale
  context.lineWidth = scale
  context.fillRect(x - side / 2, y - side / 2, side, side)
  context.strokeRect(x - side / 2, y - side / 2, side, side)
}

type DrawFrame = (frame: BlueprintFrame, holdElapsed: number | null) => void

/**
 * Lays out one measurement's drawing (only arithmetic, no DOM), and returns
 * the canvas it paints on and the per-frame paint.
 */
function buildDrawing(
  measurement: Measurement,
  insets: ReturnType<typeof getOverlayInsets>,
  ink: Ink,
  seed: number
) {
  const { width, height, radius } = measurement
  const { margin, fieldSpacing, keyOvershoot } = BLUEPRINT_GEOMETRY
  const frameRect = { x: 0, y: 0, width, height }
  const { left, top, right, bottom } = insets
  const boxWidth = width + left + right
  const boxHeight = height + top + bottom

  const canvas = document.createElement("canvas")
  canvas.setAttribute("data-slot", "blueprint-field")
  const density = (window.devicePixelRatio || 1) * measurement.scale
  const ratio = Math.min(
    density,
    Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, boxWidth * boxHeight))
  )
  canvas.width = Math.max(1, Math.round(boxWidth * ratio))
  canvas.height = Math.max(1, Math.round(boxHeight * ratio))
  const context = canvas.getContext("2d")

  // A large element is layout: no field, no frame, only the controls in it
  // are drawn, or a page would read as one patterned surface.
  const isComponent = isComponentSized(width, height)
  const fieldDots = getFieldDots(width, height, {
    margin,
    spacing: fieldSpacing,
    seed,
  })
  const { maxDistance } = fieldDots
  // Dots past a cut-back side would never show, so they aren't drawn.
  const dots = isComponent
    ? fieldDots.dots.filter(
        (dot) =>
          dot.x >= -left &&
          dot.x <= width + right &&
          dot.y >= -top &&
          dot.y <= height + bottom
      )
    : []

  const guides = getFrameGuideSegments(frameRect, margin).map((segments) =>
    createStroke(segments, GUIDE)
  )
  const outline = getOutlineHalfSegments(frameRect, radius).map((segments) =>
    createStroke(segments, WIRE, { pen: OUTLINE_PEN })
  )

  const parts = selectBlueprintParts(measurement.parts, {
    maxParts: MAX_PARTS,
    keyCount: KEY_COUNT,
  })
  const windows = getPartWindows(parts.length)
  const partStrokes = parts.map((part) => {
    const strokes: Stroke[] = []
    if (part.kind === "box" && part.isKey) {
      for (const half of getOutlineHalfSegments(part.rect, part.radius ?? 0)) {
        strokes.push(createStroke(half, WIRE, { pen: PART_PEN }))
      }
    } else if (part.kind === "box") {
      strokes.push(
        createStroke(
          getRoundedRectSegments(part.rect, part.radius ?? 0),
          WIRE,
          { pen: PART_PEN }
        )
      )
    }
    for (const [index, line] of (part.lines ?? []).entries()) {
      const y = line.y + line.height * 0.56
      strokes.push(
        createStroke(
          [{ kind: "line", x1: line.x, y1: y, x2: line.x + line.width, y2: y }],
          WIRE,
          { order: index, hasCaps: true }
        )
      )
    }
    for (const [index, shape] of (part.icon ?? []).entries()) {
      strokes.push({
        ...shape,
        order: index,
        pen: PART_PEN,
        hasCaps: false,
        drawn: 0,
        isLive: false,
      })
    }
    return {
      strokes,
      count: Math.max(0, ...strokes.map((stroke) => stroke.order)) + 1,
    }
  })
  const wire = [
    ...(isComponent ? outline : []),
    ...partStrokes.flatMap((part) => part.strokes),
  ]

  const keys = parts.flatMap((part, index) => {
    const keyWindow = windows[index]
    if (!part.isKey || !keyWindow) return []
    return [
      {
        part,
        window: keyWindow,
        guides: getFrameGuideSegments(part.rect, keyOvershoot).map((segments) =>
          createStroke(segments, GUIDE)
        ),
        handles: getCorners(part.rect),
        label: formatBlueprintSize(part.rect.width, part.rect.height),
      },
    ]
  })
  const handles = getCorners(frameRect)
  const tags = parts.map(
    (part) =>
      `${part.name} ${Math.round(part.rect.width)}×${Math.round(part.rect.height)}`
  )
  const size = formatBlueprintSize(width, height)
  // The size label needs room: a frame narrower than it (a small tile in a
  // row) leaves it out rather than write over its neighbours.
  const font = `${ink.fontSize}px ${ink.font}`
  const smallFont = `${ink.fontSize * 0.85}px ${ink.font}`
  if (context) context.font = font
  const hasSize = (context?.measureText(size).width ?? 0) <= width + 8

  const flyers = isComponent
    ? getFlyers(seed).flatMap((flyer) => {
        const half = outline[flyer.half]
        if (!half) return []
        const dot = Math.min(
          half.points.length / 2 - 1,
          Math.round((half.length * flyer.along) / half.gap)
        )
        const to = { x: half.points[dot * 2]!, y: half.points[dot * 2 + 1]! }
        return {
          flyer,
          from: {
            x: to.x + Math.cos(flyer.angle) * flyer.distance,
            y: to.y + Math.sin(flyer.angle) * flyer.distance,
          },
          to,
        }
      })
    : []
  const span = height + 2 * margin
  const shades = Array.from({ length: FIELD_SHADES * 2 }, () => [] as number[])

  // `holdElapsed` is how long it has waited for the content, null when it
  // isn't waiting: the probe then sweeps on a loop and the reticle hops.
  const draw: DrawFrame = (frame, holdElapsed) => {
    if (!context) return
    const { e, elapsed, duration } = frame
    const clean = frame.overlayOpacity
    context.setTransform(ratio, 0, 0, ratio, left * ratio, top * ratio)
    context.clearRect(-left, -top, boxWidth, boxHeight)
    if (clean < 0.005) return

    // The probe sweeps a component; across a large block it would be one
    // line through the whole page, so there the reticle alone carries it.
    const sweep =
      holdElapsed === null ? frame : getHoldScan(holdElapsed, duration)
    const scan = {
      ...frame,
      probe: sweep.probe,
      probeOpacity: isComponent ? sweep.probeOpacity : 0,
    }
    const probeX = mix(-margin, width + margin, scan.probe)
    const current =
      holdElapsed === null
        ? getReticle(parts, windows, frameRect, e)
        : getHoldReticle(parts, holdElapsed, duration)

    // The field: each dot's light, then one fill per shade.
    for (const shade of shades) shade.length = 0
    for (const dot of dots) {
      const light = getFieldDotIntensity(dot, scan, {
        elapsed,
        span,
        margin,
        maxDistance,
        probeX,
        reticle: current?.rect,
        reticleOpacity: current?.opacity,
      })
      if (light.opacity < 0.01) continue
      const level = Math.min(
        FIELD_SHADES - 1,
        Math.round(light.opacity * (FIELD_SHADES - 1))
      )
      shades[(light.isLit ? FIELD_SHADES : 0) + level]!.push(
        dot.x,
        dot.y,
        light.radius
      )
    }
    for (const [index, shade] of shades.entries()) {
      if (!shade.length) continue
      const level = index % FIELD_SHADES
      context.globalAlpha = (Math.max(level, 0.5) / (FIELD_SHADES - 1)) * clean
      context.fillStyle = index >= FIELD_SHADES ? ink.pen : ink.ink
      context.beginPath()
      for (let dot = 0; dot < shade.length; dot += 3) {
        const x = shade[dot]!
        const y = shade[dot + 1]!
        const r = shade[dot + 2]!
        context.moveTo(x + r, y)
        context.arc(x, y, r, 0, TAU)
      }
      context.fill()
    }

    // A component's own frame: the flyers that land on it, the probe,
    // guides, size, outline and handles. Layout has none.
    if (isComponent) {
      context.fillStyle = ink.ink
      for (const { flyer, from, to } of flyers) {
        const state = getFlyerState(flyer, e)
        if (state.opacity < 0.01) continue
        context.globalAlpha = state.opacity * clean * clean
        context.beginPath()
        context.arc(
          mix(from.x, to.x, state.travel),
          mix(from.y, to.y, state.travel),
          FLYER,
          0,
          TAU
        )
        context.fill()
      }

      if (scan.probeOpacity > 0.01) {
        context.globalAlpha = scan.probeOpacity * clean
        context.strokeStyle = ink.ink
        context.lineWidth = 1
        context.setLineDash([2, 4])
        context.beginPath()
        context.moveTo(probeX, -margin)
        context.lineTo(probeX, height + margin)
        context.stroke()
        context.setLineDash([])
      }

      context.globalAlpha = frame.guideOpacity * clean
      context.fillStyle = ink.ink
      context.beginPath()
      for (const [index, guide] of guides.entries()) {
        setProgress(guide, frame.guides[index] ?? 0)
        traceDots(context, guide, GUIDE.radius)
      }
      context.fill()

      if (hasSize && frame.dimOpacity > 0.01) {
        context.globalAlpha = frame.dimOpacity * clean
        context.font = font
        context.textAlign = "start"
        context.fillText(size, 0, -10)
      }
    }

    // The wire: the outline and every part, each part's strokes in turn.
    if (isComponent) {
      setProgress(outline[0]!, frame.outline)
      setProgress(outline[1]!, frame.outline)
    }
    for (const [index, { strokes, count }] of partStrokes.entries()) {
      const partWindow = windows[index]
      if (!partWindow) continue
      for (const stroke of strokes) {
        setProgress(
          stroke,
          getStrokeProgress(partWindow, e, stroke.order, count)
        )
      }
    }
    context.globalAlpha = frame.wireOpacity * clean
    context.fillStyle = ink.ink
    context.beginPath()
    for (const stroke of wire) traceDots(context, stroke, WIRE.radius)
    context.fill()
    context.fillStyle = ink.pen
    context.beginPath()
    for (const stroke of wire) {
      tracePen(context, stroke)
      traceCaps(context, stroke)
    }
    context.fill()

    // Keys: their own guides, corner handles and size.
    for (const key of keys) {
      const state = getKeyState(key.window, e)
      context.globalAlpha = 0.5 * frame.keyFade * clean
      context.fillStyle = ink.ink
      context.beginPath()
      for (const [index, guide] of key.guides.entries()) {
        setProgress(guide, state.guides[index] ?? 0)
        traceDots(context, guide, GUIDE.radius)
      }
      context.fill()
      context.globalAlpha = clean
      context.fillStyle = ink.paper
      context.strokeStyle = ink.pen
      for (const [x, y] of key.handles) {
        drawHandle(context, x, y, 4, state.handleScale * frame.keyFade)
      }
      const labelOpacity = getKeyLabelOpacity(state, frame.keyFade)
      if (labelOpacity > 0.01) {
        context.globalAlpha = labelOpacity * clean
        context.fillStyle = ink.ink
        context.font = smallFont
        context.textAlign = "end"
        context.fillText(
          key.label,
          key.part.rect.x + key.part.rect.width,
          key.part.rect.y + key.part.rect.height + 10
        )
      }
    }

    // The reticle on the part being drawn, and its tag.
    if (current && current.opacity > 0.01) {
      context.globalAlpha = current.opacity * clean
      context.strokeStyle = ink.pen
      context.lineWidth = 1.2
      context.stroke(new Path2D(getBracketPath(current.rect)))
      const tag = tags[current.index]
      if (tag) {
        context.fillStyle = ink.ink
        context.font = smallFont
        context.textAlign = "start"
        context.fillText(tag, current.rect.x, current.rect.y - 4)
      }
    }

    if (isComponent) {
      context.globalAlpha = clean
      context.fillStyle = ink.paper
      context.strokeStyle = ink.pen
      for (const [index, [x, y]] of handles.entries()) {
        drawHandle(context, x, y, 5, frame.handleScales[index] ?? 0)
      }
    }
    context.globalAlpha = 1
  }

  return {
    canvas,
    draw,
    insets: { left, top, width: boxWidth, height: boxHeight },
  }
}

let nextSeed = 1

// Drawings that start together are inserted together, on the next frame:
// every Blueprint reads first (in its layout effect), then all of them
// write, so the page lays out once for the set instead of once each.
const pendingBuilds = new Set<() => void>()

function flushBuilds() {
  const builds = [...pendingBuilds]
  pendingBuilds.clear()
  for (const build of builds) build()
}

function scheduleBuild(build: () => void) {
  if (!pendingBuilds.size) requestAnimationFrame(flushBuilds)
  pendingBuilds.add(build)
  return () => {
    pendingBuilds.delete(build)
  }
}

/**
 * The scroll area around the element, in viewport px. The drawing reaches
 * past the element only as far as this, so it never adds a scrollbar.
 */
function getScrollBounds(element: HTMLElement): BlueprintRect {
  for (
    let node = element.parentElement;
    node && node !== document.body && node !== document.documentElement;
    node = node.parentElement
  ) {
    const style = getComputedStyle(node)
    if (
      /auto|scroll|hidden|clip/.test(`${style.overflowX} ${style.overflowY}`)
    ) {
      const rect = node.getBoundingClientRect()
      return {
        x: rect.left + node.clientLeft - node.scrollLeft,
        y: rect.top + node.clientTop - node.scrollTop,
        width: Math.max(node.clientWidth, node.scrollWidth),
        height: Math.max(node.clientHeight, node.scrollHeight),
      }
    }
  }
  const root = document.documentElement
  return {
    x: -window.scrollX,
    y: -window.scrollY,
    width: root.clientWidth,
    height: Math.max(root.clientHeight, root.scrollHeight),
  }
}

/** Its place in the group around it, in document order; 0 alone. */
function getGroupOrder(element: HTMLElement) {
  const group = element.parentElement?.closest('[data-slot="blueprint-group"]')
  if (!group) return 0
  return Array.from(group.querySelectorAll('[data-slot="blueprint"]')).indexOf(
    element
  )
}

/** Web fonts that are still loading, or null once every face is in. */
function getPendingFonts() {
  const fonts = document.fonts
  return fonts && fonts.status === "loading" ? fonts.ready : null
}

/** One warning a page: the first mismatch says what to fix. */
let hasWarnedOfShift = false

function useTrigger(
  ref: React.RefObject<HTMLElement | null>,
  trigger: BlueprintTrigger | null,
  onStart: () => void
) {
  React.useEffect(() => {
    const element = ref.current
    if (!element || !trigger) return
    if (trigger === "mount") {
      onStart()
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        onStart()
      },
      // Any height plays, even one taller than the screen, once it is a
      // little way in, as Text Motion does.
      { rootMargin: "0px 0px -10% 0px" }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, trigger, onStart])
}

/**
 * Warns, once a page, when the content changes size as loading ends: the
 * box that waited wasn't the size of what replaced it, so everything after
 * the Blueprint moved. It reads the size only when `loading` changes.
 */
function useLoadingShiftWarning(
  ref: React.RefObject<HTMLElement | null>,
  loading: boolean
) {
  const sizeRef = React.useRef<{ width: number; height: number } | null>(null)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const size = { width: element.offsetWidth, height: element.offsetHeight }
    if (loading) {
      sizeRef.current = size
      return
    }
    const before = sizeRef.current
    sizeRef.current = null
    if (
      before &&
      !hasWarnedOfShift &&
      (Math.abs(size.width - before.width) >= 1 ||
        Math.abs(size.height - before.height) >= 1)
    ) {
      hasWarnedOfShift = true
      console.warn(
        `Blueprint: the content went from ${before.width}×${before.height} to ${size.width}×${size.height} when loading ended, so the layout after it shifted. Give the box that waits the size of what replaces it.`,
        element
      )
    }
  }, [ref, loading])
}

const BlueprintGroupContext = React.createContext<{
  isPlaying: boolean
} | null>(null)

function BlueprintGroup({
  trigger = "view",
  className,
  ref,
  ...props
}: React.ComponentProps<"div"> & {
  /** When the set plays: once in view, or as soon as it's on the page. */
  trigger?: BlueprintTrigger
}) {
  const innerRef = React.useRef<HTMLDivElement>(null)
  React.useImperativeHandle(ref, () => innerRef.current as HTMLDivElement)
  const [isPlaying, setIsPlaying] = React.useState(false)
  const start = React.useCallback(() => setIsPlaying(true), [])
  useTrigger(innerRef, trigger, start)
  const value = React.useMemo(() => ({ isPlaying }), [isPlaying])
  return (
    <BlueprintGroupContext.Provider value={value}>
      <div
        ref={innerRef}
        data-slot="blueprint-group"
        data-state={isPlaying ? "playing" : "idle"}
        className={className}
        {...props}
      />
    </BlueprintGroupContext.Provider>
  )
}

function Blueprint({
  trigger = "view",
  order,
  loading = false,
  onComplete,
  className,
  children,
  ref,
  ...props
}: React.ComponentProps<"div"> & {
  /** When it plays: once in view, or as soon as it's on the page. Inside a BlueprintGroup, the group's trigger applies. */
  trigger?: BlueprintTrigger
  /** Its place in a set that plays in turn: each starts a beat after the last. Inside a BlueprintGroup, its position in the group. */
  order?: number
  /** Holds the finished sketch, scanning, until the content is ready, then reveals it. */
  loading?: boolean
  /** Called once the content stands alone. */
  onComplete?: () => void
}) {
  const group = React.useContext(BlueprintGroupContext)
  const rootRef = React.useRef<HTMLDivElement>(null)
  React.useImperativeHandle(ref, () => rootRef.current as HTMLDivElement)
  const contentRef = React.useRef<HTMLDivElement>(null)
  const overlayRef = React.useRef<HTMLDivElement>(null)
  const [state, setState] = React.useState<BlueprintState>("idle")
  const onCompleteRef = React.useRef(onComplete)
  const loadingRef = React.useRef(loading)
  React.useEffect(() => {
    onCompleteRef.current = onComplete
    loadingRef.current = loading
  })
  useLoadingShiftWarning(contentRef, loading)

  const start = React.useCallback(
    () => setState((current) => (current === "idle" ? "playing" : current)),
    []
  )
  useTrigger(rootRef, group ? null : trigger, start)
  const isGroupPlaying = group?.isPlaying ?? false
  React.useEffect(() => {
    if (isGroupPlaying) start()
  }, [isGroupPlaying, start])

  React.useLayoutEffect(() => {
    const root = rootRef.current
    const content = contentRef.current
    const overlay = overlayRef.current
    if (state !== "playing" || !root || !content || !overlay) return
    const style = getComputedStyle(root)
    const duration = getBlueprintDuration(
      style.getPropertyValue("--motion-reveal"),
      style.getPropertyValue("--motion-scale")
    )
    const finish = () => {
      setState("done")
      onCompleteRef.current?.()
    }
    if (!duration || isMotionReduced()) {
      finish()
      return
    }
    const seed = nextSeed++
    const delay = (order ?? getGroupOrder(root)) * BLUEPRINT_STAGGER * duration
    const holdAt = BLUEPRINT_HOLD * duration
    const length = getBlueprintLength(duration)
    // The sketch keeps its own clock, from its first frame rather than now:
    // building the drawings that mount together can hold the page for a
    // moment, and that wait must not use up the sketch. A long frame moves
    // the clock on at most MAX_FRAME_STEP, so it slows the sketch down
    // instead of skipping part of it, and the stagger survives.
    let clock: number | null = null
    let last = 0
    // Where the sketch is (stopping at the hold while loading) and how long
    // it has waited there.
    let timeline = 0
    let holdElapsed: number | null = null
    let request = 0
    let isRunning = false
    let isCancelled = false
    let draw: DrawFrame = () => {}
    let contentOpacity = ""
    let contentFilter = ""
    const tick = (now: number) => {
      const frameStep =
        clock === null ? 0 : Math.min(MAX_FRAME_STEP, now - last)
      last = now
      clock = (clock ?? 0) + frameStep
      const step = Math.max(0, Math.min(frameStep, clock - delay))
      if (loadingRef.current && timeline + step >= holdAt) {
        holdElapsed = (holdElapsed ?? 0) + step - Math.max(0, holdAt - timeline)
        timeline = holdAt
      } else {
        timeline += step
        holdElapsed = null
      }
      const frame = getBlueprintFrame(
        timeline / duration,
        Math.max(0, clock - delay),
        duration
      )
      draw(frame, holdElapsed)
      // The content's fade is the only style written per frame, and only
      // while it changes.
      const opacity = frame.contentOpacity.toFixed(2)
      const filter = frame.contentBlur
        ? `blur(${frame.contentBlur.toFixed(2)}px)`
        : ""
      if (opacity !== contentOpacity) {
        content.style.opacity = opacity
        contentOpacity = opacity
      }
      if (filter !== contentFilter) {
        content.style.filter = filter
        contentFilter = filter
      }
      if (timeline >= length) {
        finish()
        return
      }
      request = requestAnimationFrame(tick)
    }
    // Measured now, with every Blueprint that starts in this commit (reads
    // only), and inserted on the next frame together with them (writes
    // only). The clock starts with the first drawing.
    const build = () => {
      const measurement = measureContent(content)
      const room = getOverlayInsets(
        toViewportRect(content.getBoundingClientRect()),
        getScrollBounds(root),
        BLUEPRINT_GEOMETRY.margin * measurement.scale
      )
      const insets = {
        left: room.left / measurement.scale,
        top: room.top / measurement.scale,
        right: room.right / measurement.scale,
        bottom: room.bottom / measurement.scale,
      }
      const ink = readInk(overlay)
      return scheduleBuild(() => {
        const drawing = buildDrawing(measurement, insets, ink, seed)
        Object.assign(overlay.style, {
          left: `${-drawing.insets.left}px`,
          top: `${-drawing.insets.top}px`,
          width: `${drawing.insets.width}px`,
          height: `${drawing.insets.height}px`,
        })
        overlay.replaceChildren(drawing.canvas)
        draw = drawing.draw
        if (isRunning) return
        isRunning = true
        request = requestAnimationFrame(tick)
      })
    }
    let cancelBuild = () => {}
    // Text is measured in the font it will show in: a sketch measured in a
    // fallback font would trace lines that don't match the content.
    const pendingFonts = getPendingFonts()
    if (pendingFonts) {
      void pendingFonts.then(() => {
        if (!isCancelled) cancelBuild = build()
      })
    } else {
      cancelBuild = build()
    }
    // If the content's layout changes mid-sketch (fonts arrive, a container
    // settles its size, the data lands while it holds), the drawing is
    // measured and built again; the clock carries on.
    let size = { width: content.offsetWidth, height: content.offsetHeight }
    const observer = new ResizeObserver(() => {
      const next = { width: content.offsetWidth, height: content.offsetHeight }
      if (
        Math.abs(next.width - size.width) < 1 &&
        Math.abs(next.height - size.height) < 1
      ) {
        return
      }
      size = next
      cancelBuild()
      cancelBuild = build()
    })
    observer.observe(content)
    return () => {
      isCancelled = true
      observer.disconnect()
      cancelBuild()
      cancelAnimationFrame(request)
      content.style.opacity = ""
      content.style.filter = ""
    }
  }, [state, order])

  return (
    <div
      ref={rootRef}
      data-slot="blueprint"
      data-state={state}
      aria-busy={loading && state !== "done" ? true : undefined}
      className={cn("cn-blueprint relative", className)}
      {...props}
    >
      {state !== "done" && (
        <div
          ref={overlayRef}
          aria-hidden="true"
          data-slot="blueprint-overlay"
          className="cn-blueprint-overlay pointer-events-none absolute *:absolute *:inset-0 *:size-full"
        />
      )}
      <div
        ref={contentRef}
        data-slot="blueprint-content"
        data-state={state}
        className="cn-blueprint-content relative"
      >
        {children}
      </div>
    </div>
  )
}

export { Blueprint, BlueprintGroup, type BlueprintTrigger }
