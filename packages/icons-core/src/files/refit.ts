/**
 * Shape operations leave a curve in dozens of tiny quadratics. This redraws
 * each run between two corners with as few cubics as stay within TOLERANCE
 * (Schneider's curve fitting), which keeps the published paths short.
 */
import svgpath from "svgpath"

type Point = [number, number]

const TOLERANCE = 0.015
/** Joins that turn more than this are corners and stay sharp. */
const CORNER = Math.cos((16 * Math.PI) / 180)
const STRAIGHT = 0.35

const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]]
const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]]
const times = (a: Point, n: number): Point => [a[0] * n, a[1] * n]
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1]
// These icon coordinates are small. Use the same arithmetic on every CPU:
// rounding in Math.hypot can change which side of a symmetric curve splits.
const length = (a: Point) => Math.sqrt(dot(a, a))
const unit = (a: Point): Point => times(a, 1 / (length(a) || 1))

function cubicAt([a, b, c, d]: Cubic, t: number): Point {
  const u = 1 - t
  return add(
    add(times(a, u * u * u), times(b, 3 * u * u * t)),
    add(times(c, 3 * u * t * t), times(d, t * t * t))
  )
}

type Cubic = [Point, Point, Point, Point]

function fitCubic(points: Point[], times_: number[], from: Point, to: Point) {
  const first = points[0]!
  const last = points.at(-1)!
  const c = [0, 0, 0]
  const x = [0, 0]
  for (const [i, t] of times_.entries()) {
    const u = 1 - t
    const [b1, b2] = [3 * u * u * t, 3 * u * t * t]
    const a1 = times(from, b1)
    const a2 = times(to, b2)
    c[0]! += dot(a1, a1)
    c[1]! += dot(a1, a2)
    c[2]! += dot(a2, a2)
    const rest = sub(
      points[i]!,
      add(times(first, u * u * u + b1), times(last, t * t * t + b2))
    )
    x[0]! += dot(a1, rest)
    x[1]! += dot(a2, rest)
  }
  const det = c[0]! * c[2]! - c[1]! * c[1]!
  const span = length(sub(last, first))
  let alpha = det ? (x[0]! * c[2]! - x[1]! * c[1]!) / det : 0
  let beta = det ? (c[0]! * x[1]! - c[1]! * x[0]!) / det : 0
  if (alpha < 1e-3 * span || beta < 1e-3 * span) alpha = beta = span / 3
  return [
    first,
    add(first, times(from, alpha)),
    add(last, times(to, beta)),
    last,
  ] satisfies Cubic
}

function fitRun(points: Point[], from: Point, to: Point, depth = 0): Cubic[] {
  const first = points[0]!
  const last = points.at(-1)!
  if (points.length < 3) {
    const third = length(sub(last, first)) / 3
    return [
      [
        first,
        add(first, times(from, third)),
        add(last, times(to, third)),
        last,
      ],
    ]
  }
  const lengths = [0]
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1]! + length(sub(points[i]!, points[i - 1]!)))
  let at = lengths.map((value) => value / lengths.at(-1)!)
  let worst = 0
  let split = 1
  for (let pass = 0; pass < 24; pass++) {
    const curve = fitCubic(points, at, from, to)
    worst = 0
    at = at.map((t, i) => {
      const point = points[i]!
      const [a, b, c, d] = curve
      const off = sub(cubicAt(curve, t), point)
      if (i > 0 && i < points.length - 1 && length(off) > worst) {
        worst = length(off)
        split = i
      }
      // One Newton step towards the nearest point on the curve.
      const u = 1 - t
      const speed = add(
        add(times(sub(b, a), 3 * u * u), times(sub(c, b), 6 * u * t)),
        times(sub(d, c), 3 * t * t)
      )
      const pull = add(
        times(add(sub(c, times(b, 2)), a), 6 * u),
        times(add(sub(d, times(c, 2)), b), 6 * t)
      )
      const slope = dot(speed, speed) + dot(off, pull)
      if (Math.abs(slope) < 1e-9) return t
      return Math.min(1, Math.max(0, t - dot(off, speed) / slope))
    })
    if (worst < TOLERANCE) return [curve]
  }
  if (depth > 12) return [fitCubic(points, at, from, to)]
  const tangent = unit(sub(points[split + 1]!, points[split - 1]!))
  return [
    ...fitRun(points.slice(0, split + 1), from, times(tangent, -1), depth + 1),
    ...fitRun(points.slice(split), tangent, to, depth + 1),
  ]
}

type Segment = { points: Point[]; straight: boolean; from: Point; to: Point }

function readContours(d: string) {
  const contours: Segment[][] = []
  let current: Point = [0, 0]
  let start: Point = [0, 0]
  let segments: Segment[] = []
  const push = (points: Point[], from: Point, to: Point, curved: boolean) => {
    const size = length(sub(points.at(-1)!, points[0]!))
    if (size < 1e-4) return
    segments.push({
      points,
      from: unit(from),
      to: unit(to),
      straight: !curved && size > STRAIGHT,
    })
  }
  const lineTo = (end: Point) => {
    push([current, end], sub(end, current), sub(end, current), false)
    current = end
  }
  const close = () => {
    if (segments.length === 0) return
    lineTo(start)
    contours.push(segments)
    segments = []
  }
  svgpath(d)
    .abs()
    .unarc()
    .unshort()
    .iterate((segment) => {
      const [command, ...n] = segment as [string, ...number[]]
      if (command === "M") {
        close()
        current = start = [n[0]!, n[1]!]
      } else if (command === "Z" || command === "z") close()
      else if (command === "L") lineTo([n[0]!, n[1]!])
      else if (command === "H") lineTo([n[0]!, current[1]])
      else if (command === "V") lineTo([current[0], n[0]!])
      else {
        const end: Point = [n.at(-2)!, n.at(-1)!]
        const quad: Point = [n[0]!, n[1]!]
        const b =
          command === "Q"
            ? add(times(current, 1 / 3), times(quad, 2 / 3))
            : quad
        const c =
          command === "Q"
            ? add(times(end, 1 / 3), times(quad, 2 / 3))
            : ([n[2]!, n[3]!] as Point)
        const curve: Cubic = [current, b, c, end]
        const steps = Math.min(
          24,
          Math.max(3, Math.ceil(length(sub(end, current)) / 0.25))
        )
        const points = Array.from({ length: steps + 1 }, (_, i) =>
          cubicAt(curve, i / steps)
        )
        push(points, sub(b, current), sub(end, c), true)
        current = end
      }
    })
  close()
  return contours
}

const format = (value: number) => String(Number(value.toFixed(2)) + 0)
const at = ([x, y]: Point) => `${format(x)} ${format(y)}`

export function refit(d: string) {
  return readContours(d)
    .map((segments) => {
      const breaks = (i: number) => {
        const before = segments.at(i - 1)!
        const after = segments[i]!
        return (
          before.straight ||
          after.straight ||
          dot(before.to, after.from) < CORNER
        )
      }
      const first = Math.max(
        segments.findIndex((_, i) => breaks(i)),
        0
      )
      const order = [...segments.slice(first), ...segments.slice(0, first)]
      const runs: Segment[][] = []
      for (const [i, segment] of order.entries()) {
        const index = (i + first) % segments.length
        if (i === 0 || breaks(index)) runs.push([segment])
        else runs.at(-1)!.push(segment)
      }
      let path = `M${at(order[0]!.points[0]!)}`
      for (const run of runs) {
        const points = run.flatMap((segment, i) =>
          i ? segment.points.slice(1) : segment.points
        )
        if (run.length === 1 && run[0]!.straight) {
          path += `L${at(points[1]!)}`
          continue
        }
        for (const [, b, c, end] of fitRun(
          points,
          run[0]!.from,
          times(run.at(-1)!.to, -1)
        ))
          path += `C${at(b)} ${at(c)} ${at(end)}`
      }
      return `${path}Z`
    })
    .join("")
}
