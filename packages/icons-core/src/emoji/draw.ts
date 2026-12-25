/**
 * The emoji drawing notation, compiled to plain SVG shapes. The syntax is
 * documented in README.md beside this file.
 *
 *   y2 q12 12 10.5 10.5; %k/2 M8.9 10v-1; k M7 14h10a5 5 0 0 1-10 0z
 */
import svgpath from "svgpath"

import type { EmojiElement } from "../runtime/types"
import type { IconTag } from "../types"
import { resolveEmojiColor } from "./palette"

type Matrix = [number, number, number, number, number, number]
type Point = [number, number]
type Attributes = Record<string, string>

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]
const MIRROR: Matrix = [-1, 0, 0, 1, 24, 0]
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)/g

function format(value: number) {
  const rounded = Number(value.toFixed(3))
  return String(Object.is(rounded, -0) ? 0 : rounded)
}

function numbers(text: string) {
  return (text.match(NUMBER) ?? []).map(Number)
}

function multiply(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ]
}

function around(matrix: Matrix, x: number, y: number) {
  return multiply(multiply([1, 0, 0, 1, x, y], matrix), [1, 0, 0, 1, -x, -y])
}

function rotation(degrees: number): Matrix {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [cos, sin, -sin, cos, 0, 0]
}

function parseTransform(text: string) {
  if (/[^trsm\d\s.,-]/.test(text)) throw new Error(`Cannot read "[${text}"`)
  let matrix = IDENTITY
  for (const [, kind, args] of text.matchAll(/([trsm])([^trsm]*)/g)) {
    const values = numbers(args ?? "")
    const [a = 0, b, c] = values
    if (kind === "t") matrix = multiply(matrix, [1, 0, 0, 1, a, b ?? 0])
    if (kind === "r")
      matrix = multiply(matrix, around(rotation(a), b ?? 12, c ?? 12))
    if (kind === "m") matrix = multiply(matrix, MIRROR)
    if (kind === "s") {
      const vertical = values.length === 2 || values.length === 4 ? b! : a
      const [x = 12, y = 12] = values.length >= 3 ? values.slice(-2) : []
      matrix = multiply(matrix, around([a, 0, 0, vertical, 0, 0], x, y))
    }
  }
  return matrix
}

function isIdentity(matrix: Matrix) {
  return matrix.every((value, index) => value === IDENTITY[index])
}

function transformAttribute(matrix: Matrix): Attributes {
  if (isIdentity(matrix)) return {}
  return { transform: `matrix(${matrix.map(format).join(" ")})` }
}

/** The soft square every face, badge and button shares with Fabricator Icons. */
function squircle(cx: number, cy: number, rx: number, ry: number) {
  const k = 0.6
  const [x0, x1, y0, y1] = [cx - rx, cx + rx, cy - ry, cy + ry]
  const [kx, ky] = [rx * k, ry * k]
  const point = (...values: number[]) => values.map(format).join(" ")
  return `M${point(cx, y0)}C${point(cx + kx, y0, x1, cy - ky, x1, cy)}S${point(cx + kx, y1, cx, y1)}S${point(x0, cy + ky, x0, cy)}S${point(cx - kx, y0, cx, y0)}Z`
}

type Shape = { tag: IconTag; attributes: Attributes; path: string }

function ellipsePath(cx: number, cy: number, rx: number, ry: number) {
  return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`
}

function rectPath(x: number, y: number, w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2)
  if (!r) return `M${x} ${y}h${w}v${h}h${-w}z`
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`
}

function parseShape(text: string): Shape & { matrix: Matrix } {
  const kind = text[0]
  const values = kind === "M" ? [] : numbers(text.slice(1))
  const at = (index: number) => {
    const value = values[index]
    if (value === undefined || Number.isNaN(value))
      throw new Error(`Missing number ${index + 1} in "${text}"`)
    return value
  }
  if (kind === "M") {
    const parsed = svgpath(text) as ReturnType<typeof svgpath> & {
      err: string
    }
    if (parsed.err) throw new Error(`${parsed.err} in "${text}"`)
    const path = parsed.round(3).toString()
    return { tag: "path", attributes: { d: path }, path, matrix: IDENTITY }
  }
  if (kind === "c")
    return {
      tag: "circle",
      attributes: {
        cx: format(at(0)),
        cy: format(at(1)),
        r: format(at(2)),
      },
      path: ellipsePath(at(0), at(1), at(2), at(2)),
      matrix: IDENTITY,
    }
  if (kind === "e")
    return {
      tag: "ellipse",
      attributes: {
        cx: format(at(0)),
        cy: format(at(1)),
        rx: format(at(2)),
        ry: format(at(3)),
      },
      path: ellipsePath(at(0), at(1), at(2), at(3)),
      matrix: values[4] ? around(rotation(values[4]), at(0), at(1)) : IDENTITY,
    }
  if (kind === "r") {
    const radius = Math.min(values[4] ?? 0, at(2) / 2, at(3) / 2)
    return {
      tag: "rect",
      attributes: {
        x: format(at(0)),
        y: format(at(1)),
        width: format(at(2)),
        height: format(at(3)),
        ...(radius && { rx: format(radius) }),
      },
      path: rectPath(at(0), at(1), at(2), at(3), radius),
      matrix: values[5]
        ? around(rotation(values[5]), at(0) + at(2) / 2, at(1) + at(3) / 2)
        : IDENTITY,
    }
  }
  if (kind === "q") {
    const path = squircle(at(0), at(1), at(2), values[3] ?? at(2))
    return { tag: "path", attributes: { d: path }, path, matrix: IDENTITY }
  }
  if (kind === "p") {
    if (values.length < 6 || values.length % 2)
      throw new Error(`Bad polygon "${text}"`)
    const pairs = Array.from(
      { length: values.length / 2 },
      (_, index) => `${format(at(index * 2))} ${format(at(index * 2 + 1))}`
    )
    const path = `M${pairs.join("L")}Z`
    return { tag: "path", attributes: { d: path }, path, matrix: IDENTITY }
  }
  throw new Error(`Unknown shape "${text}"`)
}

/** Flattens a path to polylines fine enough for a 512px render. */
function flatten(path: string, matrix: Matrix) {
  const lines: { points: Point[]; closed: boolean }[] = []
  let points: Point[] = []
  const curve = (from: Point, controls: Point[]) => {
    const length = [from, ...controls].reduce(
      (sum, point, index, all) =>
        index
          ? sum +
            Math.hypot(
              point[0] - all[index - 1]![0],
              point[1] - all[index - 1]![1]
            )
          : 0,
      0
    )
    const steps = Math.max(4, Math.min(28, Math.ceil(length * 2.5)))
    for (let step = 1; step <= steps; step++) {
      const t = step / steps
      let level = [from, ...controls]
      while (level.length > 1)
        level = level
          .slice(1)
          .map((point, index) => [
            level[index]![0] + (point[0] - level[index]![0]) * t,
            level[index]![1] + (point[1] - level[index]![1]) * t,
          ])
      points.push(level[0]!)
    }
  }
  svgpath(path)
    .matrix(matrix)
    .abs()
    .unarc()
    .unshort()
    .iterate((segment, _, x, y) => {
      const [command, ...v] = segment as [string, ...number[]]
      if (command === "M") {
        if (points.length > 1) lines.push({ points, closed: false })
        points = [[v[0]!, v[1]!]]
      } else if (command === "L") points.push([v[0]!, v[1]!])
      else if (command === "H") points.push([v[0]!, y])
      else if (command === "V") points.push([x, v[0]!])
      else if (command === "Q")
        curve(
          [x, y],
          [
            [v[0]!, v[1]!],
            [v[2]!, v[3]!],
          ]
        )
      else if (command === "C")
        curve(
          [x, y],
          [
            [v[0]!, v[1]!],
            [v[2]!, v[3]!],
            [v[4]!, v[5]!],
          ]
        )
      else if (command === "Z") {
        const start = points[0]
        if (points.length > 1) lines.push({ points, closed: true })
        points = start ? [start] : []
      }
    })
  if (points.length > 1) lines.push({ points, closed: false })
  return lines
}

const reversed = (points: Point[]) => [...points].reverse()

const disc = ([x, y]: Point, radius: number) =>
  Array.from({ length: 24 }, (_, step): Point => {
    const angle = (step * Math.PI) / 12
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]
  })

/** The outline of a stroke, as polygons to fill together. */
function strokePolygons(
  { points: source, closed }: { points: Point[]; closed: boolean },
  width: number,
  cap: string
) {
  const points = (closed ? [...source, source[0]!] : source).filter(
    ([x, y], index, all) =>
      !index ||
      Math.hypot(x - all[index - 1]![0], y - all[index - 1]![1]) > 1e-6
  )
  const half = width / 2
  const normals = points.slice(1).map((to, index): Point => {
    const from = points[index]!
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    return [
      ((from[1] - to[1]) / length) * half,
      ((to[0] - from[0]) / length) * half,
    ]
  })
  if (!normals.length) return cap ? [] : [disc(points[0]!, half)]
  const polygons: Point[][] = []
  let [left, right]: [Point[], Point[]] = [[], []]
  const add = ([x, y]: Point, [nx, ny]: Point) => {
    left.push([x + nx, y + ny])
    right.push([x - nx, y - ny])
  }
  const join = (point: Point, before: Point, after: Point) => {
    if (cap !== "s") return polygons.push(disc(point, half))
    const turn = before[0] * after[1] - before[1] * after[0]
    const side = turn > 0 ? -1 : 1
    const sum: Point = [before[0] + after[0], before[1] + after[1]]
    const reach = (2 * half * half) / (sum[0] ** 2 + sum[1] ** 2)
    polygons.push(
      [before, [sum[0] * reach, sum[1] * reach] as Point, after]
        .map(([x, y]): Point => [point[0] + x * side, point[1] + y * side])
        .concat([point])
    )
  }
  add(points[0]!, normals[0]!)
  for (let index = 1; index < normals.length; index++) {
    const [before, after] = [normals[index - 1]!, normals[index]!]
    const cosine = (before[0] * after[0] + before[1] * after[1]) / (half * half)
    if (cosine > 0.8) {
      const scale = 1 / (1 + cosine)
      add(points[index]!, [
        (before[0] + after[0]) * scale,
        (before[1] + after[1]) * scale,
      ])
      continue
    }
    add(points[index]!, before)
    polygons.push([...left, ...reversed(right)])
    ;[left, right] = [[], []]
    join(points[index]!, before, after)
    add(points[index]!, after)
  }
  add(points.at(-1)!, normals.at(-1)!)
  polygons.push([...left, ...reversed(right)])
  if (closed) join(points[0]!, normals.at(-1)!, normals[0]!)
  else if (!cap)
    polygons.push(disc(points[0]!, half), disc(points.at(-1)!, half))
  return polygons
}

/** Drops points that sit within 1/80 of a unit of the line they are on. */
function simplify(points: Point[]): Point[] {
  const walk = (start: number, end: number): Point[] => {
    const [a, b] = [points[start]!, points[end % points.length]!]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    let [far, distance] = [start, 0]
    for (let index = start + 1; index < end; index++) {
      const [x, y] = points[index]!
      const away = length
        ? Math.abs((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) /
          length
        : Math.hypot(x - a[0], y - a[1])
      if (away > distance) [far, distance] = [index, away]
    }
    if (distance < 0.0125) return [a]
    return [...walk(start, far), ...walk(far, end)]
  }
  return points.length < 4 ? points : walk(0, points.length)
}

function area(points: Point[]) {
  return points.reduce((sum, [x, y], index) => {
    const [nx, ny] = points[(index + 1) % points.length]!
    return sum + x * ny - nx * y
  }, 0)
}

/** Sutherland–Hodgman against a convex clip shape. */
function clipPolygon(subject: Point[], clip: Point[]) {
  let output = subject
  for (let index = 0; index < clip.length && output.length; index++) {
    const [ax, ay] = clip[index]!
    const [bx, by] = clip[(index + 1) % clip.length]!
    const side = ([x, y]: Point) => (bx - ax) * (y - ay) - (by - ay) * (x - ax)
    const input = output
    output = []
    for (let current = 0; current < input.length; current++) {
      const to = input[current]!
      const from = input[(current + input.length - 1) % input.length]!
      const [sideTo, sideFrom] = [side(to), side(from)]
      if (sideTo >= 0 !== sideFrom >= 0) {
        const t = sideFrom / (sideFrom - sideTo)
        output.push([
          from[0] + (to[0] - from[0]) * t,
          from[1] + (to[1] - from[1]) * t,
        ])
      }
      if (sideTo >= 0) output.push(to)
    }
  }
  return output
}

/** Whether every point is inside a convex clip shape. */
function isInside(points: Point[], clip: Point[]) {
  return clip.every(([ax, ay], index) => {
    const [bx, by] = clip[(index + 1) % clip.length]!
    return points.every(
      ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= -1e-6
    )
  })
}

function polygonPath(polygons: Point[][]) {
  return polygons
    .filter((points) => points.length > 2 && Math.abs(area(points)) > 1e-3)
    .map(simplify)
    .map((points) => {
      const pairs = points
        .map(([x, y]) => `${Number(x.toFixed(2))} ${Number(y.toFixed(2))}`)
        .filter((pair, index, all) => pair !== all[index - 1])
      return `M${pairs.join("L")}Z`
    })
    .join("")
}

const ITEM =
  /^(%?)(#[0-9a-f]{3,6}|[a-z]\d?)(?:([/+])([\d.]+)([bs]?))?\s+(\S.*)$/s

type Bounds = [left: number, top: number, right: number, bottom: number]

/** Moves, and only if needed shrinks, a drawing that leaves the canvas. */
function fit(bounds: Bounds): Matrix {
  const [left, top, right, bottom] = bounds
  if (Math.min(left, top) > -0.05 && Math.max(right, bottom) < 24.05)
    return IDENTITY
  const scale = Math.min(1, 24 / (right - left), 24 / (bottom - top))
  const shift = (from: number, to: number) => {
    const [start, end] = [from, to].map((side) => 12 + (side - 12) * scale)
    const move = start! < 0 ? -start! : Math.min(0, 24 - end!)
    return 12 - 12 * scale + move
  }
  return [scale, 0, 0, scale, shift(left, right), shift(top, bottom)]
}

const scaleOf = ([a, b, c, d]: Matrix) => Math.sqrt(Math.abs(a * d - b * c))

/** Compiles one drawing to the shapes inside its 24 × 24 `<svg>`. */
export function compileEmojiNode(source: string): EmojiElement[] {
  const root: EmojiElement[] = []
  const bounds: Bounds = [24, 24, 0, 0]
  const measure = (polygons: Point[][], [a, b, c, d, e, f]: Matrix) => {
    for (const [px, py] of polygons.flat()) {
      const [x, y] = [a * px + c * py + e, b * px + d * py + f]
      bounds[0] = Math.min(bounds[0], x)
      bounds[1] = Math.min(bounds[1], y)
      bounds[2] = Math.max(bounds[2], x)
      bounds[3] = Math.max(bounds[3], y)
    }
  }
  /** `world` is the open `<g>` elements, `matrix` the groups inside a clip. */
  type Frame = {
    world: Matrix
    matrix: Matrix
    clip?: Point[]
    /** Where the frame's shapes go: the drawing, or an open `<g>`. */
    node: EmojiElement[]
  }
  const stack: Frame[] = [{ world: IDENTITY, matrix: IDENTITY, node: root }]

  for (const raw of source.split(/[;\n]/)) {
    const item = raw.trim()
    if (!item) continue
    const frame = stack.at(-1)!

    if (item.startsWith("[")) {
      const matrix = parseTransform(item.slice(1))
      if (frame.clip)
        stack.push({ ...frame, matrix: multiply(frame.matrix, matrix) })
      else {
        const node: EmojiElement[] = []
        frame.node.push(["g", transformAttribute(matrix), node])
        stack.push({
          world: multiply(frame.world, matrix),
          matrix: IDENTITY,
          node,
        })
      }
      continue
    }
    if (item.startsWith("<")) {
      const shape = parseShape(item.slice(1).trim())
      const [outline] = flatten(
        shape.path,
        multiply(frame.matrix, shape.matrix)
      )
      if (!outline) throw new Error(`Empty clip "${item}"`)
      const points =
        area(outline.points) > 0 ? outline.points : reversed(outline.points)
      stack.push({
        ...frame,
        clip: frame.clip ? clipPolygon(points, frame.clip) : points,
      })
      continue
    }
    if (item === "]" || item === ">") {
      if (stack.length === 1) throw new Error(`Unbalanced "${item}"`)
      stack.pop()
      continue
    }

    const match = ITEM.exec(item)
    if (!match) throw new Error(`Cannot read "${item}"`)
    const [, mirrored, token, mode, width = "", cap, body] = match
    const color = resolveEmojiColor(token!)
    const shape = parseShape(body!.trim())
    const copies = mirrored ? [IDENTITY, MIRROR] : [IDENTITY]

    for (const copy of copies) {
      const matrix = multiply(frame.matrix, multiply(copy, shape.matrix))
      const lines = flatten(shape.path, matrix)
      const stroke = Number(width) * scaleOf(frame.matrix)
      const polygons = [
        ...(mode === "/" ? [] : lines.map((line) => line.points)),
        ...(mode
          ? lines.flatMap((line) => strokePolygons(line, stroke, cap ?? ""))
          : []),
      ]
      // Only what crosses the clip is cut; the rest stays a plain shape.
      const { clip } = frame
      if (clip && !polygons.every((points) => isInside(points, clip))) {
        const cut = polygons.map((points) =>
          clipPolygon(
            area(points) < 0 && mode ? reversed(points) : points,
            clip
          )
        )
        measure(cut, frame.world)
        const path = polygonPath(cut)
        if (path) frame.node.push(["path", { d: path, fill: color }])
        continue
      }
      measure(polygons, frame.world)
      const stroked = { stroke: color, "stroke-width": format(Number(width)) }
      const paint: Attributes =
        mode === "/"
          ? {
              ...stroked,
              ...(cap && { "stroke-linecap": "butt" }),
              ...(cap === "s" && { "stroke-linejoin": "miter" }),
            }
          : { fill: color, ...(mode === "+" && stroked) }
      const hasHole = mode !== "/" && /z\s*M/i.test(shape.attributes.d ?? "")
      frame.node.push([
        shape.tag,
        {
          ...shape.attributes,
          ...paint,
          ...(hasHole && { "fill-rule": "evenodd" }),
          ...transformAttribute(matrix),
        },
      ])
    }
  }
  if (stack.length !== 1) throw new Error(`Unclosed group in "${source}"`)
  const place = transformAttribute(fit(bounds))
  return place.transform ? [["g", place, root]] : root
}

function renderNode(node: EmojiElement[]): string {
  return node
    .map(([tag, attributes, children]) => {
      const open = Object.entries(attributes)
        .map(([name, value]) => ` ${name}="${value}"`)
        .join("")
      return children
        ? `<${tag}${open}>${renderNode(children)}</${tag}>`
        : `<${tag}${open}/>`
    })
    .join("")
}

/** Compiles one drawing to the markup inside its 24 × 24 `<svg>`. */
export function compileEmoji(source: string) {
  return renderNode(compileEmojiNode(source))
}

/** A complete, standalone SVG document. */
export function renderEmojiSvg(source: string, size = 24) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round">${compileEmoji(source)}</svg>`
}
