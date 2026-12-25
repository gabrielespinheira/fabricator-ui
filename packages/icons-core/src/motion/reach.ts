/**
 * How far a rig's ink reaches past the 24-unit box during its story,
 * worked out from the drawing the way the engine transforms it: each part
 * about its pivot, inside the parts it rides on and the whole-drawing part,
 * cut by clips. `audit:animated` measures the same in Chrome.
 */
import type {
  AnimatedEase,
  AnimatedRig,
  AnimatedRigTrack,
  IconElement,
} from "../runtime/types"
import { sampleContour } from "../ui-geometry"

type Point = readonly [number, number]
/** A 2D affine matrix: [a, b, c, d, e, f], as in CSS. */
type Matrix = readonly [number, number, number, number, number, number]

/** A drawn shape: where its points are, how wide its ink, which part moves it. */
export type ReachShape = {
  points: readonly Point[]
  half: number
  part?: number
  /** Effects show only while their opacity is up. */
  isEffect?: boolean
}

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ]
}

const apply = (m: Matrix, [x, y]: Point): Point => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
]

/** Motion's eases, and the rig tokens, as cubic béziers. */
const CURVES: Record<AnimatedEase, readonly number[] | undefined> = {
  linear: undefined,
  easeIn: [0.42, 0, 1, 1],
  easeOut: [0, 0, 0.58, 1],
  easeInOut: [0.42, 0, 0.58, 1],
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
  launch: [0.55, 0, 0.9, 0.4],
}

function ease(name: AnimatedEase, progress: number) {
  const curve = CURVES[name]
  if (!curve) return progress
  const [x1, y1, x2, y2] = curve as [number, number, number, number]
  const at = (t: number, p1: number, p2: number) =>
    3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3
  let low = 0
  let high = 1
  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2
    if (at(middle, x1, x2) < progress) low = middle
    else high = middle
  }
  return at((low + high) / 2, y1, y2)
}

function valueAt(track: AnimatedRigTrack, key: string, time: number) {
  const frames = track.values[key]!
  const local = (time - (track.at ?? 0)) / track.duration
  if (local <= 0) return frames[0]!
  if (local >= 1) return frames.at(-1)!
  const times =
    track.times ?? frames.map((_, index) => index / (frames.length - 1))
  let segment = 0
  while (segment < times.length - 2 && local > times[segment + 1]!) segment++
  const start = times[segment]!
  const progress = (local - start) / (times[segment + 1]! - start)
  const name = Array.isArray(track.ease)
    ? track.ease[segment]!
    : (track.ease ?? "easeInOut")
  const from = frames[segment]!
  return from + (frames[segment + 1]! - from) * ease(name, progress)
}

const REST_SCALE = /^(scale|opacity|pathLength)/

/** One part's own transform at a moment, about its pivot. */
function partMatrix(rig: AnimatedRig, part: number, time: number) {
  const values: Record<string, number> = {}
  for (const track of rig.play)
    if (track.part === part)
      for (const key of Object.keys(track.values))
        values[key] = valueAt(track, key, time)
  const get = (key: string) => values[key] ?? (REST_SCALE.test(key) ? 1 : 0)
  const [ox, oy] = rig.parts[part]!.origin
  const angle = (get("rotate") * Math.PI) / 180
  const scaleX = get("scale") * get("scaleX")
  const scaleY = get("scale") * get("scaleY")
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // translate(x, y) scale() rotate(), about the origin, as Motion writes it.
  const local: Matrix = [
    scaleX * cos,
    scaleY * sin,
    -scaleX * sin,
    scaleY * cos,
    get("x"),
    get("y"),
  ]
  return {
    matrix: multiply(multiply([1, 0, 0, 1, ox, oy], local), [
      1,
      0,
      0,
      1,
      -ox,
      -oy,
    ]),
    opacity: get("opacity"),
  }
}

/** Points along an element's outline, in its own units. */
export function samplePoints([tag, attributes]: IconElement): Point[] {
  const number = (key: string) => Number(attributes[key] ?? 0)
  if (tag === "path") return sampleContour(attributes.d ?? "")
  if (tag === "line")
    return [
      [number("x1"), number("y1")],
      [number("x2"), number("y2")],
    ]
  if (tag === "rect") {
    const [x, y, width, height] = ["x", "y", "width", "height"].map(number) as [
      number,
      number,
      number,
      number,
    ]
    return [
      [x, y],
      [x + width, y],
      [x, y + height],
      [x + width, y + height],
    ]
  }
  if (tag === "circle" || tag === "ellipse") {
    const cx = number("cx")
    const cy = number("cy")
    const rx = tag === "circle" ? number("r") : number("rx")
    const ry = tag === "circle" ? number("r") : number("ry")
    return Array.from({ length: 24 }, (_, index) => {
      const angle = (index / 24) * Math.PI * 2
      return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)] as const
    })
  }
  return []
}

/** The furthest any ink gets past the box, in icon units, over the story. */
export function measureReach(rig: AnimatedRig, shapes: readonly ReachShape[]) {
  const whole = rig.parts.findIndex((part) => part.whole)
  const end = Math.max(
    ...rig.play.map((track) => (track.at ?? 0) + track.duration)
  )
  const effects = new Set(rig.effects?.map(({ part }) => part))
  let reach = -Infinity
  for (let time = 0; time <= end + 1e-6; time += 1 / 60) {
    const own = rig.parts.map((_, part) => partMatrix(rig, part, time))
    // A part's space: the whole-drawing part, then each part it rides on.
    const chain = (part: number | undefined) => {
      const levels: number[] = []
      for (let at = part; at !== undefined; at = rig.parts[at]!.parent)
        if (!rig.parts[at]!.whole) levels.unshift(at)
      return levels
    }
    const spaceOf = (levels: number[], isInsideWhole: boolean) =>
      levels.reduce(
        (matrix, level) => multiply(matrix, own[level]!.matrix),
        isInsideWhole && whole >= 0 ? own[whole]!.matrix : IDENTITY
      )
    for (const shape of shapes) {
      const levels = chain(shape.part)
      const isEffect = shape.part !== undefined && effects.has(shape.part)
      // A fading effect counts while it is plainly visible.
      if (isEffect && own[shape.part!]!.opacity < 0.25) continue
      const parent =
        shape.part === undefined ? undefined : rig.parts[shape.part]!.parent
      // Effects with no parent sit outside the whole-drawing part.
      const isInsideWhole = !isEffect || parent !== undefined
      const matrix = spaceOf(levels, isInsideWhole)
      // Clips hold in the space of the part each clipped part rides on.
      const clips = [...(whole >= 0 && isInsideWhole ? [whole] : []), ...levels]
        .filter((part) => rig.parts[part]!.clip)
        .map((part) => {
          const [x1, y1, x2, y2] = rig.parts[part]!.clip!
          const space =
            part === whole
              ? IDENTITY
              : spaceOf(chain(rig.parts[part]!.parent), isInsideWhole)
          const corners = (
            [
              [x1, y1],
              [x2, y1],
              [x1, y2],
              [x2, y2],
            ] as const
          ).map((corner) => apply(space, corner))
          return [
            Math.min(...corners.map(([x]) => x)),
            Math.min(...corners.map(([, y]) => y)),
            Math.max(...corners.map(([x]) => x)),
            Math.max(...corners.map(([, y]) => y)),
          ] as const
        })
      const half =
        shape.half *
        Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]))
      for (const point of shape.points) {
        const [x, y] = apply(matrix, point)
        let box = [x - half, y - half, x + half, y + half]
        for (const clip of clips)
          box = [
            Math.max(box[0]!, clip[0]),
            Math.max(box[1]!, clip[1]),
            Math.min(box[2]!, clip[2]),
            Math.min(box[3]!, clip[3]),
          ]
        const [left, top, right, bottom] = box as [
          number,
          number,
          number,
          number,
        ]
        if (right <= left || bottom <= top) continue
        reach = Math.max(reach, -left, -top, right - 24, bottom - 24)
      }
    }
  }
  return Math.round(reach * 100) / 100
}
