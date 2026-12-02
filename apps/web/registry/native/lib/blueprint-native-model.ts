// Blueprint on React Native: what the website reads from the DOM and draws on
// SVG and a canvas, read from React Native's host tree and drawn with
// react-native-svg. The timeline, the parts worth drawing and every moment of
// the drawing come from the shared blueprint-model, as on the website.
//
// React Native (0.82 and later) gives host elements the DOM's read-only
// traversal and layout: `children`, `tagName`, `textContent` and
// `getBoundingClientRect()`. What it doesn't give is a part's text lines (no
// Range), an SVG's geometry (no getTotalLength) or a canvas, so this module
// estimates lines from the text's style, measures paths itself, and builds
// the dot field as a few paths, one per shade, instead of painting dots.
//
// The per-frame functions are worklets: the frame callback runs them on the
// UI thread, and the drawing never renders React per frame.

import {
  BLUEPRINT_GEOMETRY,
  formatBlueprintClock,
  formatBlueprintPoint,
  formatBlueprintSize,
  getBracketPath,
  getControlName,
  getCorners,
  getFieldDotIntensity,
  getFieldDots,
  getFlyers,
  getFlyerState,
  getFrameGuides,
  getHoldReticle,
  getHoldScan,
  getKeyState,
  getLinePath,
  getOutlineHalfPaths,
  getPartWindows,
  getPenDistance,
  getReticle,
  getRoundedRectPath,
  getStrokeProgress,
  isComponentSized,
  mix,
  selectBlueprintParts,
  type BlueprintFlyer,
  type BlueprintFrame,
  type BlueprintPartInput,
  type BlueprintRect,
  type FieldDot,
} from "@/registry/fabricator/shared/lib/blueprint-model"

/** Parts drawn at most, and how many of them become keys: as on the website. */
const MAX_PARTS = 40
const KEY_COUNT = 4
/** An SVG up to this size is an icon, traced path by path. */
const ICON_MAX_SIZE = 120
/** The most one frame may move the sketch on, in ms: about four frames. */
const MAX_FRAME_STEP = 64
// Controls that show something rather than take input: never keys.
const NON_INTERACTIVE_CONTROLS = new Set([
  "IMAGE",
  "AVATAR",
  "BADGE",
  "KBD",
  "PROGRESS",
])

/** The dot field's shades: each colour is drawn as this many paths. */
export const BLUEPRINT_FIELD_LEVELS = 8
/** A path that draws nothing: react-native-svg wants a `d`. */
const EMPTY_PATH = "M0 0"
/** A dot's dash: next to nothing, so the round cap is the dot. */
const DOT = 0.001
/** Inter's average advance, in em, for a line's estimated length. */
const AVERAGE_CHARACTER_EM = 0.52
/** The text's line height, in em, where its style doesn't say. */
const LINE_HEIGHT_EM = 1.5

type Matrix = [number, number, number, number, number, number]

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]

/** The parts of a React Native host element this module reads. */
export type BlueprintHostNode = {
  nodeType?: number
  tagName?: string
  textContent?: string
  children?: ArrayLike<BlueprintHostNode>
  offsetWidth?: number
  getBoundingClientRect?: () => {
    left?: number
    top?: number
    x?: number
    y?: number
    width: number
    height: number
  }
}

export type BlueprintShape = { d: string; matrix: Matrix }

export type BlueprintMeasuredPart = BlueprintPartInput & {
  lines?: BlueprintRect[]
  shapes?: BlueprintShape[]
}

export type BlueprintMeasurement = {
  /** Screen points per element point: 1 unless a container scales it. */
  scale: number
  width: number
  height: number
  radius: number
  parts: BlueprintMeasuredPart[]
}

export type BlueprintInsets = {
  left: number
  top: number
  right: number
  bottom: number
}

type Props = Record<string, unknown>

// MARK: Host tree

/**
 * A host element's current props. React Native's DOM nodes keep their React
 * instance under a private symbol and read props from it the same way
 * (`getCurrentProps` in its NodeInternals); without it, the drawing still
 * has the frame, text and geometry, only no control names or icons.
 */
export function getHostProps(node: BlueprintHostNode): Props {
  const key = Object.getOwnPropertySymbols(node).find(
    (symbol) => symbol.description === "internalInstanceHandle"
  )
  if (!key) return {}
  const handle: unknown = Reflect.get(node, key)
  const canonical = readRecord(readRecord(handle, "stateNode"), "canonical")
  return (
    readRecord(canonical, "currentProps") ??
    readRecord(handle, "memoizedProps") ??
    {}
  )
}

function isRecord(value: unknown): value is Props {
  return typeof value === "object" && value !== null
}

/** `value[key]` when both are objects, without trusting their shape. */
function readRecord(value: unknown, key: string): Props | undefined {
  if (!isRecord(value)) return undefined
  const next = value[key]
  return isRecord(next) ? next : undefined
}

/** A style prop as one object: nested arrays merged, later wins. */
export function flattenStyle(style: unknown): Props {
  if (!style || typeof style !== "object") return {}
  if (Array.isArray(style)) {
    return Object.assign({}, ...style.map((entry) => flattenStyle(entry)))
  }
  return isRecord(style) ? { ...style } : {}
}

function toNumber(value: unknown, fallback = 0) {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? parseFloat(value)
        : NaN
  return Number.isFinite(number) ? number : fallback
}

function getRect(node: BlueprintHostNode): BlueprintRect {
  const rect = node.getBoundingClientRect?.()
  if (!rect) return { x: 0, y: 0, width: 0, height: 0 }
  return {
    x: rect.left ?? rect.x ?? 0,
    y: rect.top ?? rect.y ?? 0,
    width: rect.width,
    height: rect.height,
  }
}

function getRadius(style: Props) {
  return toNumber(
    style.borderTopLeftRadius ??
      style.borderTopStartRadius ??
      style.borderRadius,
    0
  )
}

function isHidden(style: Props) {
  return (
    style.display === "none" ||
    (typeof style.opacity === "number" && style.opacity < 0.05)
  )
}

const NATIVE_TAGS: [RegExp, string][] = [
  [/^(Android)?TextInput$/, "INPUT"],
  [/Image|Video/, "IMG"],
]

const NATIVE_TAG_ROLES: Record<string, string> = {
  Switch: "switch",
  AndroidSwitch: "switch",
}

// React Native's older accessibility roles, in the website's role names.
const ACCESSIBILITY_ROLES: Record<string, string> = {
  adjustable: "slider",
  togglebutton: "button",
  search: "textbox",
}

/**
 * What the reticle's tag calls a host element the sketch traces as a
 * control, from its slot, role or element, as the website's getControlName;
 * null for layout and structure.
 */
export function getNativeControlName(tagName: string, props: Props) {
  const name = tagName.replace(/^RN:/, "")
  const slot =
    typeof props["data-slot"] === "string" ? props["data-slot"] : undefined
  const accessibilityRole =
    typeof props.accessibilityRole === "string"
      ? props.accessibilityRole
      : undefined
  const role =
    (typeof props.role === "string" ? props.role : undefined) ??
    (accessibilityRole
      ? (ACCESSIBILITY_ROLES[accessibilityRole] ?? accessibilityRole)
      : undefined) ??
    NATIVE_TAG_ROLES[name]
  const tag =
    NATIVE_TAGS.find(([pattern]) => pattern.test(name))?.[1] ??
    name.toUpperCase()
  return getControlName({ slot, role, tagName: tag })
}

/**
 * The lines of a paragraph. React Native has no Range to measure them, so
 * the count comes from the line height (or, without one, from the text's
 * length against its box) and the last line's length from the text's.
 */
export function getTextLines(
  rect: BlueprintRect,
  text: string,
  style: { fontSize?: number; lineHeight?: number; textAlign?: string }
): BlueprintRect[] {
  const characters = text.replace(/\s+/g, " ").trim().length
  if (!characters || rect.width <= 0 || rect.height <= 0) return []
  const lineHeight =
    style.lineHeight ?? (style.fontSize ? style.fontSize * LINE_HEIGHT_EM : 0)
  const count =
    lineHeight > 0
      ? Math.max(1, Math.round(rect.height / lineHeight))
      : Math.max(
          1,
          Math.round(
            Math.sqrt(
              ((characters * AVERAGE_CHARACTER_EM) / LINE_HEIGHT_EM) *
                (rect.height / rect.width)
            )
          )
        )
  const height = rect.height / count
  const fontSize = style.fontSize ?? height / LINE_HEIGHT_EM
  const estimate = characters * fontSize * AVERAGE_CHARACTER_EM
  return Array.from({ length: count }, (_, index) => {
    const isLast = index === count - 1
    const width = !isLast
      ? rect.width
      : count === 1
        ? Math.min(rect.width, estimate)
        : Math.min(
            rect.width,
            Math.max(rect.width * 0.2, estimate - rect.width * (count - 1))
          )
    const free = rect.width - width
    const shift =
      style.textAlign === "center"
        ? free / 2
        : style.textAlign === "right"
          ? free
          : 0
    return { x: rect.x + shift, y: rect.y + index * height, width, height }
  })
}

// MARK: Paths

function multiply(a: Matrix, b: readonly number[]): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ]
}

/**
 * Where an SVG's view box lands in its box, as the default
 * `xMidYMid meet` places it.
 */
export function getViewBoxMatrix(rect: BlueprintRect, props: Props): Matrix {
  const width = toNumber(props.vbWidth)
  const height = toNumber(props.vbHeight)
  if (!(width > 0 && height > 0)) return [1, 0, 0, 1, rect.x, rect.y]
  const scale = Math.min(rect.width / width, rect.height / height)
  return [
    scale,
    0,
    0,
    scale,
    rect.x + (rect.width - width * scale) / 2 - toNumber(props.minX) * scale,
    rect.y + (rect.height - height * scale) / 2 - toNumber(props.minY) * scale,
  ]
}

function getEllipsePath(cx: number, cy: number, rx: number, ry: number) {
  return (
    `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}` +
    `A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`
  )
}

/** A react-native-svg shape, from its host props, as a path; null for the rest. */
export function getShapePath(tagName: string, props: Props) {
  switch (tagName.replace(/^RN:/, "")) {
    case "RNSVGPath":
      return typeof props.d === "string" && props.d.trim() ? props.d : null
    case "RNSVGCircle": {
      const r = toNumber(props.r)
      if (r <= 0) return null
      return getEllipsePath(toNumber(props.cx), toNumber(props.cy), r, r)
    }
    case "RNSVGEllipse": {
      const rx = toNumber(props.rx)
      const ry = toNumber(props.ry)
      if (rx <= 0 || ry <= 0) return null
      return getEllipsePath(toNumber(props.cx), toNumber(props.cy), rx, ry)
    }
    case "RNSVGRect": {
      const width = toNumber(props.width)
      const height = toNumber(props.height)
      if (width <= 0 || height <= 0) return null
      return getRoundedRectPath(
        { x: toNumber(props.x), y: toNumber(props.y), width, height },
        toNumber(props.rx ?? props.ry)
      )
    }
    case "RNSVGLine":
      return getLinePath(
        toNumber(props.x1),
        toNumber(props.y1),
        toNumber(props.x2),
        toNumber(props.y2)
      )
    default:
      return null
  }
}

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y
const SEPARATOR = /[\s,]/
const CURVE_STEPS = 16

/** A path as polylines, one per subpath: curves and arcs sampled finely. */
function flattenPath(d: string) {
  const polylines: number[][] = []
  let index = 0
  let x = 0
  let y = 0
  let startX = 0
  let startY = 0
  let controlX = 0
  let controlY = 0
  let previous = ""
  let current: number[] | null = null

  const skip = () => {
    while (index < d.length && SEPARATOR.test(d[index])) index++
  }
  const readNumber = () => {
    skip()
    NUMBER.lastIndex = index
    const match = NUMBER.exec(d)
    if (!match) return null
    index += match[0].length
    return Number(match[0])
  }
  const readNumbers = (count: number) => {
    const values: number[] = []
    for (let step = 0; step < count; step++) {
      const value = readNumber()
      if (value === null) return null
      values.push(value)
    }
    return values
  }
  // Arc flags may be written without separators: `a1 1 0 01 2 2`.
  const readFlag = () => {
    skip()
    const flag = d[index]
    if (flag !== "0" && flag !== "1") return null
    index++
    return flag === "1"
  }
  const lineTo = (nextX: number, nextY: number) => {
    if (!current) {
      current = [x, y]
      polylines.push(current)
    }
    current.push(nextX, nextY)
    x = nextX
    y = nextY
  }
  const curveTo = (points: number[]) => {
    const [x0, y0] = [x, y]
    for (let step = 1; step <= CURVE_STEPS; step++) {
      const t = step / CURVE_STEPS
      const u = 1 - t
      if (points.length === 6) {
        lineTo(
          u * u * u * x0 +
            3 * u * u * t * points[0] +
            3 * u * t * t * points[2] +
            t * t * t * points[4],
          u * u * u * y0 +
            3 * u * u * t * points[1] +
            3 * u * t * t * points[3] +
            t * t * t * points[5]
        )
      } else {
        lineTo(
          u * u * x0 + 2 * u * t * points[0] + t * t * points[2],
          u * u * y0 + 2 * u * t * points[1] + t * t * points[3]
        )
      }
    }
  }
  // The SVG spec's endpoint-to-centre conversion (F.6.5), then sampled.
  const arcTo = (
    rxIn: number,
    ryIn: number,
    rotation: number,
    isLarge: boolean,
    isSweep: boolean,
    endX: number,
    endY: number
  ) => {
    if (endX === x && endY === y) return
    let rx = Math.abs(rxIn)
    let ry = Math.abs(ryIn)
    if (!rx || !ry) {
      lineTo(endX, endY)
      return
    }
    const phi = (rotation * Math.PI) / 180
    const cos = Math.cos(phi)
    const sin = Math.sin(phi)
    const dx = (x - endX) / 2
    const dy = (y - endY) / 2
    const x1 = cos * dx + sin * dy
    const y1 = -sin * dx + cos * dy
    const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry)
    if (lambda > 1) {
      rx *= Math.sqrt(lambda)
      ry *= Math.sqrt(lambda)
    }
    const numerator = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1
    const denominator = rx * rx * y1 * y1 + ry * ry * x1 * x1
    const coefficient =
      (isLarge !== isSweep ? 1 : -1) *
      Math.sqrt(Math.max(0, numerator / denominator))
    const centerX1 = (coefficient * rx * y1) / ry
    const centerY1 = (-coefficient * ry * x1) / rx
    const centerX = cos * centerX1 - sin * centerY1 + (x + endX) / 2
    const centerY = sin * centerX1 + cos * centerY1 + (y + endY) / 2
    const angle = (ux: number, uy: number, vx: number, vy: number) =>
      Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    const startAngle = angle(1, 0, (x1 - centerX1) / rx, (y1 - centerY1) / ry)
    let sweep = angle(
      (x1 - centerX1) / rx,
      (y1 - centerY1) / ry,
      (-x1 - centerX1) / rx,
      (-y1 - centerY1) / ry
    )
    if (!isSweep && sweep > 0) sweep -= 2 * Math.PI
    if (isSweep && sweep < 0) sweep += 2 * Math.PI
    const steps = Math.max(4, Math.ceil(Math.abs(sweep) / (Math.PI / 32)))
    for (let step = 1; step < steps; step++) {
      const t = startAngle + (sweep * step) / steps
      lineTo(
        centerX + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
        centerY + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos
      )
    }
    lineTo(endX, endY)
  }

  while (true) {
    skip()
    if (index >= d.length) break
    let command = d[index]
    if (/[a-zA-Z]/.test(command)) {
      index++
    } else if (previous && previous.toUpperCase() !== "Z") {
      // Repeated parameters repeat the command; after a move, a line.
      command = previous === "M" ? "L" : previous === "m" ? "l" : previous
    } else {
      break
    }
    const isRelative = command === command.toLowerCase()
    const baseX = isRelative ? x : 0
    const baseY = isRelative ? y : 0
    const type = command.toUpperCase()
    const wasCubic = /[CS]/i.test(previous)
    const wasQuadratic = /[QT]/i.test(previous)
    if (type === "M") {
      const values = readNumbers(2)
      if (!values) break
      x = baseX + values[0]
      y = baseY + values[1]
      startX = x
      startY = y
      current = [x, y]
      polylines.push(current)
    } else if (type === "L") {
      const values = readNumbers(2)
      if (!values) break
      lineTo(baseX + values[0], baseY + values[1])
    } else if (type === "H") {
      const value = readNumber()
      if (value === null) break
      lineTo(baseX + value, y)
    } else if (type === "V") {
      const value = readNumber()
      if (value === null) break
      lineTo(x, baseY + value)
    } else if (type === "C" || type === "S") {
      const values = readNumbers(type === "C" ? 6 : 4)
      if (!values) break
      const points =
        type === "C"
          ? values.map((value, at) => value + (at % 2 ? baseY : baseX))
          : [
              wasCubic ? 2 * x - controlX : x,
              wasCubic ? 2 * y - controlY : y,
              ...values.map((value, at) => value + (at % 2 ? baseY : baseX)),
            ]
      controlX = points[2]
      controlY = points[3]
      curveTo(points)
    } else if (type === "Q" || type === "T") {
      const values = readNumbers(type === "Q" ? 4 : 2)
      if (!values) break
      const points =
        type === "Q"
          ? values.map((value, at) => value + (at % 2 ? baseY : baseX))
          : [
              wasQuadratic ? 2 * x - controlX : x,
              wasQuadratic ? 2 * y - controlY : y,
              values[0] + baseX,
              values[1] + baseY,
            ]
      controlX = points[0]
      controlY = points[1]
      curveTo(points)
    } else if (type === "A") {
      const radii = readNumbers(3)
      const isLarge = radii ? readFlag() : null
      const isSweep = isLarge === null ? null : readFlag()
      const end = isSweep === null ? null : readNumbers(2)
      if (!radii || isLarge === null || isSweep === null || !end) break
      arcTo(
        radii[0],
        radii[1],
        radii[2],
        isLarge,
        isSweep,
        baseX + end[0],
        baseY + end[1]
      )
    } else if (type === "Z") {
      lineTo(startX, startY)
      current = null
    } else {
      break
    }
    previous = command
  }
  return polylines
}

/**
 * A path's length and the point at any distance along it, as the DOM's
 * getTotalLength and getPointAtLength give: moves between subpaths add none.
 */
export function createPathSampler(d: string) {
  const polylines = flattenPath(d)
  const segments: number[] = []
  const ends: number[] = []
  let length = 0
  for (const line of polylines) {
    for (let at = 2; at < line.length; at += 2) {
      const span = Math.hypot(
        line[at] - line[at - 2],
        line[at + 1] - line[at - 1]
      )
      if (span === 0) continue
      segments.push(line[at - 2], line[at - 1], line[at], line[at + 1])
      length += span
      ends.push(length)
    }
  }
  const first: [number, number] = polylines.length
    ? [polylines[0][0], polylines[0][1]]
    : [0, 0]
  const pointAt = (distance: number): [number, number] => {
    if (!ends.length) return first
    const target = Math.max(0, Math.min(length, distance))
    let low = 0
    let high = ends.length - 1
    while (low < high) {
      const middle = (low + high) >> 1
      if (ends[middle] < target) low = middle + 1
      else high = middle
    }
    const start = low ? ends[low - 1] : 0
    const t = (target - start) / (ends[low] - start)
    const at = low * 4
    return [
      segments[at] + (segments[at + 2] - segments[at]) * t,
      segments[at + 1] + (segments[at + 3] - segments[at + 1]) * t,
    ]
  }
  return { length, pointAt }
}

/**
 * The dash array of a dotted stroke: one dot every `gap` along the path,
 * then a gap longer than the path. With getDotOffset it draws the same dots
 * as the website's getDottedDashArray, but the array stays put and only the
 * offset moves, so a frame changes one number.
 */
export function getDotPattern(length: number, gap: number) {
  const count = Math.floor(length / gap) + 1
  const pattern: number[] = []
  for (let index = 0; index < count - 1; index++) pattern.push(DOT, gap - DOT)
  pattern.push(DOT, length + gap + 10)
  return pattern
}

/** The offset that shows the dots drawn by `progress`, from the path's start. */
export function getDotOffset(length: number, gap: number, progress: number) {
  "worklet"
  const count = Math.floor(length / gap) + 1
  if (progress <= 0) return count * gap
  const shown = Math.floor((length * Math.min(1, progress)) / gap) + 1
  return (count - shown) * gap
}

// MARK: Measuring

const SVG_ROOT = /^RN:RNSVGSvgView/
const PARAGRAPH = "RN:Paragraph"
const SVG_SKIP = new Set([
  "RNSVGDefs",
  "RNSVGClipPath",
  "RNSVGMask",
  "RNSVGSymbol",
  "RNSVGPattern",
  "RNSVGMarker",
  "RNSVGLinearGradient",
  "RNSVGRadialGradient",
  "RNSVGFilter",
  "RNSVGText",
  "RNSVGImage",
  "RNSVGForeignObject",
])

function getShapes(
  svg: BlueprintHostNode,
  base: Matrix,
  readProps: (node: BlueprintHostNode) => Props
) {
  const shapes: BlueprintShape[] = []
  const visit = (node: BlueprintHostNode, matrix: Matrix) => {
    for (const child of Array.from(node.children ?? [])) {
      const tagName = child.tagName ?? ""
      if (SVG_SKIP.has(tagName.replace(/^RN:/, ""))) continue
      const props = readProps(child)
      const own =
        Array.isArray(props.matrix) && props.matrix.length === 6
          ? multiply(matrix, props.matrix as number[])
          : matrix
      const d = getShapePath(tagName, props)
      if (d) shapes.push({ d, matrix: own })
      else visit(child, own)
    }
  }
  visit(svg, base)
  return shapes
}

/**
 * Reads the parts worth drawing from the rendered content, relative to it,
 * as the website's measureContent: base components by slot or role as one
 * part each, paragraphs as lines, small SVGs as icons, layout walked through.
 */
export function measureBlueprintContent(
  root: BlueprintHostNode,
  readProps: (node: BlueprintHostNode) => Props = getHostProps
): BlueprintMeasurement {
  const origin = getRect(root)
  const scale = root.offsetWidth ? origin.width / root.offsetWidth : 1
  const parts: BlueprintMeasuredPart[] = []
  const toRect = (rect: BlueprintRect): BlueprintRect => ({
    x: (rect.x - origin.x) / scale,
    y: (rect.y - origin.y) / scale,
    width: rect.width / scale,
    height: rect.height / scale,
  })
  let radius = getRadius(flattenStyle(readProps(root).style))

  const walk = (parent: BlueprintHostNode) => {
    for (const element of Array.from(parent.children ?? [])) {
      const props = readProps(element)
      const style = flattenStyle(props.style)
      const skip = props["data-blueprint-skip"]
      if ((skip !== undefined && skip !== false) || isHidden(style)) continue
      const box = getRect(element)
      if (!box.width || !box.height) {
        walk(element)
        continue
      }
      const isFullSize =
        Math.abs(box.width - origin.width) < 2 &&
        Math.abs(box.height - origin.height) < 2
      if (isFullSize) radius = Math.max(radius, getRadius(style))
      const tagName = element.tagName ?? ""
      const rect = toRect(box)
      if (SVG_ROOT.test(tagName)) {
        if (box.width <= ICON_MAX_SIZE && box.height <= ICON_MAX_SIZE) {
          const shapes = getShapes(
            element,
            getViewBoxMatrix(rect, props),
            readProps
          )
          if (shapes.length) {
            parts.push({ kind: "icon", name: "SVG", rect, shapes })
          }
        }
        continue
      }
      // Base components are traced, each as one part (its label and icon
      // belong to it); the element the sketch frames is never a part.
      const control = getNativeControlName(tagName, props)
      if (control && !isFullSize) {
        parts.push({
          kind: "box",
          name: control,
          rect,
          radius: Math.min(getRadius(style), rect.width / 2, rect.height / 2),
          isInteractive: !NON_INTERACTIVE_CONTROLS.has(control),
        })
        continue
      }
      if (tagName === PARAGRAPH) {
        const lines = getTextLines(rect, element.textContent ?? "", {
          fontSize:
            typeof style.fontSize === "number" ? style.fontSize : undefined,
          lineHeight:
            typeof style.lineHeight === "number" ? style.lineHeight : undefined,
          textAlign:
            typeof style.textAlign === "string" ? style.textAlign : undefined,
        })
        if (lines.length) {
          const left = Math.min(...lines.map((line) => line.x))
          parts.push({
            kind: "text",
            name: "TEXT",
            rect: {
              x: left,
              y: lines[0].y,
              width:
                Math.max(...lines.map((line) => line.x + line.width)) - left,
              height: lines.reduce((total, line) => total + line.height, 0),
            },
            lines,
          })
        }
        continue
      }
      walk(element)
    }
  }
  walk(root)
  const width = origin.width / scale
  const height = origin.height / scale
  return {
    scale,
    width,
    height,
    radius: Math.min(radius, width / 2, height / 2),
    parts,
  }
}

// MARK: Drawing

export type BlueprintStroke = {
  kind: "guide" | "wire"
  d: string
  length: number
  /** Between dots, in the path's own units. */
  gap: number
  /** In the path's own units. */
  width: number
  dashes: number[]
  /** Where each dot sits, flat x, y, read once. */
  points: number[]
  /** An icon's matrix into the drawing, null elsewhere. */
  transform: string | null
  /** The pen's radius, null for a stroke without one. */
  head: number | null
  /** A text line's end dots: x1, y1, x2, y2. */
  caps: [number, number, number, number] | null
  isIcon: boolean
  /** Strokes with the same order draw together. */
  order: number
}

type PartWindow = { start: number; end: number }

export type BlueprintKey = {
  part: number
  window: PartWindow
  guides: number[]
  handles: number[]
  width: number
  height: number
  label: { x: number; y: number }
}

export type BlueprintDrawingFlyer = BlueprintFlyer & {
  fromX: number
  fromY: number
  toX: number
  toY: number
}

export type BlueprintDrawing = {
  width: number
  height: number
  /** The overlay, in the drawing's units: the element plus its insets. */
  box: BlueprintRect
  isComponent: boolean
  span: number
  maxDistance: number
  dots: FieldDot[]
  flyers: BlueprintDrawingFlyer[]
  strokes: BlueprintStroke[]
  guides: number[]
  outline: number[]
  partStrokes: number[][]
  partCounts: number[]
  /** The strokes whose pen the readout follows, in drawing order. */
  penOrder: number[]
  keys: BlueprintKey[]
  handles: { x: number; y: number; size: number }[]
  parts: { rect: BlueprintRect }[]
  windows: PartWindow[]
  tags: string[]
}

/**
 * Everything one measurement draws, as the website's buildDrawing: the
 * field, guides, outline, each part's strokes, keys and handles, and every
 * stroke's dots read once.
 */
export function buildBlueprintDrawing(
  measurement: BlueprintMeasurement,
  insets: BlueprintInsets,
  seed: number
): BlueprintDrawing {
  const { width, height, radius } = measurement
  const { margin, fieldSpacing, strokeGap, guideGap, keyOvershoot } =
    BLUEPRINT_GEOMETRY
  const frameRect = { x: 0, y: 0, width, height }
  const { left, top, right, bottom } = insets
  const box = {
    x: -left,
    y: -top,
    width: width + left + right,
    height: height + top + bottom,
  }
  const strokes: BlueprintStroke[] = []
  const samplers: ReturnType<typeof createPathSampler>[] = []
  const addStroke = (
    d: string,
    kind: BlueprintStroke["kind"],
    gap: number,
    options: Partial<
      Pick<
        BlueprintStroke,
        "head" | "caps" | "isIcon" | "order" | "transform"
      > & { scale: number }
    > = {}
  ) => {
    const scale = options.scale ?? 1
    const sampler = createPathSampler(d)
    const pathGap = gap / scale
    const count = Math.floor(sampler.length / pathGap) + 1
    const points: number[] = []
    for (let index = 0; index < count; index++) {
      points.push(...sampler.pointAt(Math.min(sampler.length, index * pathGap)))
    }
    strokes.push({
      kind,
      d,
      length: sampler.length,
      gap: pathGap,
      width: (kind === "guide" ? 1.1 : 1.8) / scale,
      dashes: getDotPattern(sampler.length, pathGap),
      points,
      transform: options.transform ?? null,
      head: options.head ?? null,
      caps: options.caps ?? null,
      isIcon: options.isIcon ?? false,
      order: options.order ?? 0,
    })
    samplers.push(sampler)
    return strokes.length - 1
  }

  // Dots past a cut-back side would never show, so they aren't drawn. A
  // large element is layout: no field, no frame, only its controls.
  const isComponent = isComponentSized(width, height)
  const field = getFieldDots(width, height, {
    margin,
    spacing: fieldSpacing,
    seed,
  })
  const dots = field.dots.filter(
    (dot) =>
      isComponent &&
      dot.x >= -left &&
      dot.x <= width + right &&
      dot.y >= -top &&
      dot.y <= height + bottom
  )

  const guides = getFrameGuides(frameRect, margin).map((path) =>
    addStroke(path, "guide", guideGap)
  )
  const outline = getOutlineHalfPaths(frameRect, radius).map((path) =>
    addStroke(path, "wire", strokeGap, { head: 2.8 })
  )

  const parts = selectBlueprintParts(measurement.parts, {
    maxParts: MAX_PARTS,
    keyCount: KEY_COUNT,
  })
  const windows = getPartWindows(parts.length)
  const partStrokes = parts.map((part) => {
    const ids: number[] = []
    if (part.kind === "box" && part.isKey) {
      for (const path of getOutlineHalfPaths(part.rect, part.radius ?? 0)) {
        ids.push(addStroke(path, "wire", strokeGap, { head: 2.4 }))
      }
    } else if (part.kind === "box") {
      ids.push(
        addStroke(
          getRoundedRectPath(part.rect, part.radius ?? 0),
          "wire",
          strokeGap,
          { head: 2.4 }
        )
      )
    }
    for (const [index, line] of (part.lines ?? []).entries()) {
      const y = line.y + line.height * 0.56
      ids.push(
        addStroke(
          getLinePath(line.x, y, line.x + line.width, y),
          "wire",
          strokeGap,
          { order: index, caps: [line.x, y, line.x + line.width, y] }
        )
      )
    }
    for (const [index, shape] of (part.shapes ?? []).entries()) {
      const [a, b, c, d, e, f] = shape.matrix
      const scale = Math.sqrt(Math.abs(a * d - b * c)) || 1
      ids.push(
        addStroke(shape.d, "wire", 3.6, {
          scale,
          order: index,
          head: 2.4 / scale,
          isIcon: true,
          transform: `matrix(${[a, b, c, d, e, f]
            .map((value) => Number(value.toFixed(3)))
            .join(" ")})`,
        })
      )
    }
    return ids
  })

  const handles = getCorners(frameRect).map(([x, y]) => ({ x, y, size: 5 }))
  const keys: BlueprintKey[] = parts.flatMap((part, index) => {
    if (!part.isKey) return []
    const keyHandles = getCorners(part.rect).map(([x, y]) => {
      handles.push({ x, y, size: 4 })
      return handles.length - 1
    })
    return [
      {
        part: index,
        window: windows[index],
        guides: getFrameGuides(part.rect, keyOvershoot).map((path) =>
          addStroke(path, "guide", guideGap)
        ),
        handles: keyHandles,
        width: part.rect.width,
        height: part.rect.height,
        label: {
          x: part.rect.x + part.rect.width,
          y: part.rect.y + part.rect.height + 10,
        },
      },
    ]
  })

  const flyers = getFlyers(seed).map((flyer) => {
    const half = samplers[outline[flyer.half]]
    const [toX, toY] = half.pointAt(half.length * flyer.along)
    return {
      ...flyer,
      fromX: toX + Math.cos(flyer.angle) * flyer.distance,
      fromY: toY + Math.sin(flyer.angle) * flyer.distance,
      toX,
      toY,
    }
  })

  return {
    width,
    height,
    box,
    isComponent,
    span: height + 2 * margin,
    maxDistance: field.maxDistance,
    dots,
    flyers,
    strokes,
    guides,
    outline,
    partStrokes,
    partCounts: partStrokes.map((ids) =>
      ids.length ? Math.max(...ids.map((id) => strokes[id].order)) + 1 : 1
    ),
    penOrder: [...outline, ...partStrokes.flat()].filter(
      (id) => !strokes[id].isIcon
    ),
    keys,
    handles,
    parts: parts.map((part) => ({ rect: part.rect })),
    windows,
    tags: parts.map(
      (part) =>
        `${part.name} ${Math.round(part.rect.width)}×${Math.round(part.rect.height)}`
    ),
  }
}

// MARK: Frames

export type BlueprintLabel = {
  text: string
  x: number
  y: number
  opacity: number
}

export type BlueprintScene = {
  probe: { d: string; opacity: number }
  /** Per stroke: the path's opacity and its dash offset. */
  opacity: number[]
  offset: number[]
  /** Per stroke: the pen's x, y and opacity. */
  heads: number[]
  /** Per stroke: each end dot's opacity. */
  caps: number[]
  /** Per handle: its scale. */
  handles: number[]
  /** The size and clock, the reticle's tag, the pen's readout, then each key's size. */
  labels: BlueprintLabel[]
  reticle: { d: string; opacity: number }
  wireOpacity: number
  overlayOpacity: number
  contentOpacity: number
  /** The dot field: ink shades, then pen shades, darkest last. */
  field: string[]
}

function round(value: number) {
  "worklet"
  return Math.round(value * 100) / 100
}

function getDotPath(x: number, y: number, radius: number) {
  "worklet"
  const r = round(radius)
  return `M${round(x - r)} ${round(y)}a${r} ${r} 0 1 0 ${round(2 * r)} 0a${r} ${r} 0 1 0 ${round(-2 * r)} 0`
}

/**
 * One moment of the drawing, as the website's per-frame draw: every stroke's
 * dots, the pens, the field's shades, the reticle and the labels.
 * `holdElapsed` is how long it has waited for the content, null when it
 * isn't waiting.
 */
export function getBlueprintScene(
  drawing: BlueprintDrawing,
  frame: BlueprintFrame,
  holdElapsed: number | null
): BlueprintScene {
  "worklet"
  const { margin } = BLUEPRINT_GEOMETRY
  const { width, height, isComponent, strokes } = drawing
  const { e, elapsed, duration } = frame
  const frameRect = { x: 0, y: 0, width, height }

  // The probe sweeps a component; across a large block the reticle alone
  // carries the scan.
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
      ? getReticle(drawing.parts, drawing.windows, frameRect, e)
      : getHoldReticle(drawing.parts, holdElapsed, duration)

  const progress: number[] = []
  const visibility: number[] = []
  for (let id = 0; id < strokes.length; id++) {
    progress.push(0)
    visibility.push(1)
  }
  if (isComponent) {
    for (let index = 0; index < drawing.guides.length; index++) {
      const id = drawing.guides[index]
      progress[id] = frame.guides[index]
      visibility[id] = frame.guides[index] > 0 ? frame.guideOpacity : 0
    }
    for (const id of drawing.outline) progress[id] = frame.outline
  }
  for (let index = 0; index < drawing.partStrokes.length; index++) {
    for (const id of drawing.partStrokes[index]) {
      progress[id] = getStrokeProgress(
        drawing.windows[index],
        e,
        strokes[id].order,
        drawing.partCounts[index]
      )
    }
  }

  const handles: number[] = []
  for (let index = 0; index < drawing.handles.length; index++) {
    handles.push(isComponent && index < 4 ? frame.handleScales[index] : 0)
  }
  const keyLabels: BlueprintLabel[] = []
  for (const key of drawing.keys) {
    const state = getKeyState(key.window, e)
    for (let index = 0; index < key.guides.length; index++) {
      const id = key.guides[index]
      progress[id] = state.guides[index]
      visibility[id] = state.guides[index] > 0 ? 0.5 * frame.keyFade : 0
    }
    for (const handle of key.handles) {
      handles[handle] = state.handleScale * frame.keyFade
    }
    keyLabels.push({
      text: formatBlueprintSize(
        key.width * state.size,
        key.height * state.size
      ),
      x: key.label.x,
      y: key.label.y,
      opacity: state.isShown ? 0.9 * frame.keyFade : 0,
    })
  }

  const opacity: number[] = []
  const offset: number[] = []
  const heads: number[] = []
  const caps: number[] = []
  for (let id = 0; id < strokes.length; id++) {
    const stroke = strokes[id]
    const value = progress[id]
    const isDrawn = value > 0
    const isLive = value > 0 && value < 1
    opacity.push(isDrawn ? visibility[id] : 0)
    offset.push(getDotOffset(stroke.length, stroke.gap, value))
    const count = stroke.points.length / 2
    const dot = Math.min(
      count - 1,
      Math.round(getPenDistance(stroke.length, stroke.gap, value) / stroke.gap)
    )
    heads.push(
      stroke.points[dot * 2] ?? 0,
      stroke.points[dot * 2 + 1] ?? 0,
      isLive ? 1 : 0
    )
    caps.push(isDrawn ? 1 : 0, value >= 1 ? 1 : 0)
  }

  let pen = -1
  for (const id of drawing.penOrder) {
    if (heads[id * 3 + 2] === 1) pen = id
  }

  const levels = BLUEPRINT_FIELD_LEVELS
  const field: string[] = []
  for (let index = 0; index < 2 * levels; index++) field.push("")
  const addDot = (
    x: number,
    y: number,
    radius: number,
    value: number,
    isLit: boolean
  ) => {
    const level = Math.min(levels, Math.round(value * levels))
    if (level < 1) return
    field[(isLit ? levels : 0) + level - 1] += getDotPath(x, y, radius)
  }
  for (const dot of drawing.dots) {
    const light = getFieldDotIntensity(dot, scan, {
      elapsed,
      span: drawing.span,
      margin,
      maxDistance: drawing.maxDistance,
      probeX,
      reticle: current ? current.rect : null,
      reticleOpacity: current ? current.opacity : 0,
    })
    if (light.opacity < 0.01) continue
    addDot(dot.x, dot.y, light.radius, light.opacity, light.isLit)
  }
  // The flyers land on the outline just as the pen reaches their spot.
  if (isComponent) {
    for (const flyer of drawing.flyers) {
      const state = getFlyerState(flyer, e)
      const value = state.opacity * frame.overlayOpacity
      if (value < 0.01) continue
      addDot(
        mix(flyer.fromX, flyer.toX, state.travel),
        mix(flyer.fromY, flyer.toY, state.travel),
        1.6,
        value,
        false
      )
    }
  }

  const labels: BlueprintLabel[] = [
    {
      text: `${formatBlueprintSize(width * frame.outline, height * frame.outline)} ${formatBlueprintClock(elapsed)}`,
      x: 0,
      y: -10,
      opacity: isComponent ? frame.dimOpacity : 0,
    },
    current
      ? {
          text: drawing.tags[current.index] ?? "",
          x: current.rect.x,
          y: current.rect.y - 4,
          opacity: current.opacity,
        }
      : { text: "", x: 0, y: 0, opacity: 0 },
    pen >= 0
      ? {
          text: formatBlueprintPoint(heads[pen * 3], heads[pen * 3 + 1]),
          x: heads[pen * 3] + 6,
          y: heads[pen * 3 + 1] - 5,
          opacity: 1,
        }
      : { text: "", x: 0, y: 0, opacity: 0 },
    ...keyLabels,
  ]

  return {
    probe: {
      d: `M${round(probeX)} ${-margin}V${height + margin}`,
      opacity: scan.probeOpacity,
    },
    opacity,
    offset,
    heads,
    caps,
    handles,
    labels,
    reticle: current
      ? { d: getBracketPath(current.rect), opacity: current.opacity }
      : { d: EMPTY_PATH, opacity: 0 },
    wireOpacity: frame.wireOpacity,
    overlayOpacity: frame.overlayOpacity,
    contentOpacity: frame.contentOpacity,
    field: field.map((path) => path || EMPTY_PATH),
  }
}

// MARK: Clock

export type BlueprintClock = {
  /** The sketch's own clock, null until its first frame. */
  clock: number | null
  /** Where the sketch is: it stops at the hold while loading. */
  timeline: number
  /** How long it has waited at the hold, null when it isn't waiting. */
  holdElapsed: number | null
}

/**
 * One frame of the sketch's clock, as the website's tick: it starts on the
 * first frame rather than when asked, a long frame moves it on at most
 * MAX_FRAME_STEP (so it slows down instead of skipping, and the stagger
 * survives), and while loading it waits at the hold.
 */
export function stepBlueprintClock(
  state: BlueprintClock,
  delta: number,
  timing: { delay: number; holdAt: number },
  isLoading: boolean
): BlueprintClock {
  "worklet"
  const frameStep =
    state.clock === null ? 0 : Math.min(MAX_FRAME_STEP, Math.max(0, delta))
  const clock = (state.clock ?? 0) + frameStep
  const step = Math.max(0, Math.min(frameStep, clock - timing.delay))
  if (isLoading && state.timeline + step >= timing.holdAt) {
    return {
      clock,
      timeline: timing.holdAt,
      holdElapsed:
        (state.holdElapsed ?? 0) +
        step -
        Math.max(0, timing.holdAt - state.timeline),
    }
  }
  return { clock, timeline: state.timeline + step, holdElapsed: null }
}

/**
 * Whether a view has come a little way into the screen: its top above the
 * bottom tenth, as the website's observer margin, and some of it showing.
 */
export function isBlueprintInView(
  top: number,
  height: number,
  windowHeight: number
) {
  if (height <= 0) return false
  return top < windowHeight * 0.9 && top + height > 0
}
