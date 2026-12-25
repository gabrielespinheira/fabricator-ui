/**
 * The motion language as functions: each returns one track that starts and
 * ends at rest, with anticipation, overshoot and a settle built in. Distances
 * are icon units, angles degrees, times seconds. The motion language is in
 * CONTRIBUTING.md (Animated icons).
 */
import type { AnimatedEase, IconElement } from "../runtime/types"
import type { TrackSpec } from "./spec"

// Typed as eases, not strings: a track built inside a map keeps its type.
export const out: AnimatedEase = "out"
export const inOut: AnimatedEase = "inOut"
export const launch: AnimatedEase = "launch"
export const easeIn: AnimatedEase = "easeIn"
export const easeOut: AnimatedEase = "easeOut"
export const easeInOut: AnimatedEase = "easeInOut"
export const linear: AnimatedEase = "linear"

/** Offsets between a beat and the one answering it. */
export const BEAT = { short: 0.06, mid: 0.12, long: 0.18 } as const

type Timing = { at?: number; duration?: number }

const keep = (value: number) => Math.round(value * 1000) / 1000
const scaled = (frames: readonly number[]) => frames.map(keep)

function track(
  part: string,
  duration: number,
  values: Record<string, readonly number[]>,
  extra: Pick<TrackSpec, "at" | "ease" | "times">
): TrackSpec {
  return {
    part,
    duration,
    values: Object.fromEntries(
      Object.entries(values).map(([key, frames]) => [key, scaled(frames)])
    ),
    ...(extra.at ? { at: extra.at } : {}),
    ...(extra.ease ? { ease: extra.ease } : {}),
    ...(extra.times ? { times: extra.times } : {}),
  }
}

/** Crouch, hop and land with a squash. Pivot: the part's bottom. */
export function hop(
  part: string,
  { height = 2.4, at, duration = 0.62 }: Timing & { height?: number } = {}
) {
  return track(
    part,
    duration,
    {
      y: [0, 0.35, -height, 0, -height * 0.14, 0],
      scaleY: [1, 0.9, 1.05, 0.93, 1.01, 1],
      scaleX: [1, 1.05, 0.97, 1.04, 1, 1],
    },
    {
      at,
      times: [0, 0.16, 0.46, 0.7, 0.85, 1],
      ease: [easeOut, out, easeIn, easeOut, easeInOut],
    }
  )
}

/** A damped pendulum. Pivot: where it hangs from. */
export function swing(
  part: string,
  { angle = 14, at, duration = 0.82 }: Timing & { angle?: number } = {}
) {
  return track(
    part,
    duration,
    { rotate: [0, angle, -angle * 0.68, angle * 0.4, -angle * 0.16, 0] },
    {
      at,
      times: [0, 0.18, 0.4, 0.6, 0.8, 1],
      ease: [easeOut, inOut, inOut, inOut, easeInOut],
    }
  )
}

/** Rocks on its base and settles. Pivot: the part's bottom. */
export function wobble(
  part: string,
  { angle = 8, at, duration = 0.7 }: Timing & { angle?: number } = {}
) {
  return track(
    part,
    duration,
    { rotate: [0, -angle, angle * 0.72, -angle * 0.38, angle * 0.14, 0] },
    {
      at,
      times: [0, 0.18, 0.42, 0.64, 0.84, 1],
      ease: [easeOut, inOut, inOut, inOut, easeInOut],
    }
  )
}

/** Leans one way and comes back. */
export function tilt(
  part: string,
  { angle = 10, at, duration = 0.6 }: Timing & { angle?: number } = {}
) {
  return track(
    part,
    duration,
    { rotate: [0, -angle * 0.2, angle, -angle * 0.22, 0] },
    {
      at,
      times: [0, 0.16, 0.5, 0.78, 1],
      ease: [easeOut, out, inOut, easeInOut],
    }
  )
}

/** A no: quick sideways shakes. */
export function shake(
  part: string,
  { distance = 1.1, at, duration = 0.5 }: Timing & { distance?: number } = {}
) {
  return track(
    part,
    duration,
    { x: [0, -distance, distance, -distance * 0.66, distance * 0.36, 0] },
    {
      at,
      times: [0, 0.16, 0.36, 0.56, 0.76, 1],
      ease: [easeOut, inOut, inOut, inOut, easeInOut],
    }
  )
}

/** A yes: dips forward and comes back up. Pivot: the neck. */
export function nod(
  part: string,
  {
    angle = 9,
    drop = 0.6,
    at,
    duration = 0.62,
  }: Timing & { angle?: number; drop?: number } = {}
) {
  return track(
    part,
    duration,
    {
      rotate: [0, angle, -angle * 0.3, angle * 0.12, 0],
      y: [0, drop, -drop * 0.3, 0, 0],
    },
    {
      at,
      times: [0, 0.3, 0.6, 0.82, 1],
      ease: [easeInOut, inOut, easeInOut, easeInOut],
    }
  )
}

/** Turns by an angle the drawing repeats at, winding up first; reset rotate to 0 after. */
export function turn(
  part: string,
  {
    angle = 90,
    windup = 10,
    at,
    duration = 0.7,
  }: Timing & { angle?: number; windup?: number } = {}
) {
  const over = Math.min(12, Math.abs(angle) * 0.09) * Math.sign(angle)
  return track(
    part,
    duration,
    {
      rotate: [
        0,
        -windup * Math.sign(angle),
        angle + over,
        angle - over * 0.3,
        angle,
      ],
    },
    {
      at,
      times: [0, 0.2, 0.62, 0.82, 1],
      ease: [easeOut, inOut, easeInOut, easeInOut],
    }
  )
}

/** Whole turns, for loaders and refresh; reset rotate to 0 after. */
export function spin(
  part: string,
  { angle = 360, at, duration = 0.85 }: Timing & { angle?: number } = {}
) {
  const sign = Math.sign(angle)
  return track(
    part,
    duration,
    { rotate: [0, -8 * sign, angle + 6 * sign, angle] },
    { at, times: [0, 0.14, 0.82, 1], ease: [easeOut, inOut, easeInOut] }
  )
}

/**
 * Leaves the frame and comes back in from the other side: give the part a
 * clip it fully leaves at `x` and `y`.
 */
export function pass(
  part: string,
  { x = 0, y = 0, at, duration = 0.9 }: Timing & { x?: number; y?: number } = {}
) {
  const frames = (distance: number) => [
    0,
    -distance * 0.08,
    distance,
    -distance,
    distance * 0.05,
    0,
  ]
  return track(
    part,
    duration,
    {
      ...(x !== 0 && { x: frames(x) }),
      ...(y !== 0 && { y: frames(y) }),
    },
    {
      at,
      times: [0, 0.14, 0.42, 0.421, 0.8, 1],
      ease: [easeOut, launch, linear, out, easeInOut],
    }
  )
}

/** Goes a little way and comes back, with a wind-up and a settle. */
export function nudge(
  part: string,
  { x = 0, y = 0, at, duration = 0.6 }: Timing & { x?: number; y?: number } = {}
) {
  const frames = (distance: number) => [
    0,
    -distance * 0.14,
    distance,
    -distance * 0.12,
    0,
  ]
  return track(
    part,
    duration,
    {
      ...(x !== 0 && { x: frames(x) }),
      ...(y !== 0 && { y: frames(y) }),
    },
    {
      at,
      times: [0, 0.18, 0.5, 0.78, 1],
      ease: [easeOut, out, inOut, easeInOut],
    }
  )
}

/** A written mark lifts off and writes itself again. */
export function redraw(part: string, { at, duration = 0.62 }: Timing = {}) {
  return track(
    part,
    duration,
    {
      // Gone before it is short: a short round-capped stroke reads as a dot.
      pathLength: [1, 0.45, 0.02, 0.12, 1],
      opacity: [1, 0, 0, 1, 1],
    },
    {
      at,
      times: [0, 0.14, 0.2, 0.26, 1],
      ease: [easeIn, linear, easeOut, easeInOut],
    }
  )
}

/** Shrinks, then pops past its size and settles. */
export function pop(
  part: string,
  { scale = 1.2, at, duration = 0.55 }: Timing & { scale?: number } = {}
) {
  return track(
    part,
    duration,
    { scale: [1, 0.72, scale, 0.96, 1] },
    {
      at,
      times: [0, 0.22, 0.52, 0.76, 1],
      ease: [easeIn, out, easeInOut, easeInOut],
    }
  )
}

/** A container braces while its mark moves, then pops as the mark lands. Pivot: its centre. */
export function brace(
  part: string,
  { scale = 1.05, at, duration = 0.8 }: Timing & { scale?: number } = {}
) {
  return track(
    part,
    duration,
    { scale: [1, 1 - (scale - 1) * 1.2, 1 - (scale - 1), scale, 1] },
    {
      at,
      times: [0, 0.25, 0.66, 0.84, 1],
      ease: [easeOut, easeInOut, out, easeInOut],
    }
  )
}

/** Grows and comes back, once. */
export function pulse(
  part: string,
  { scale = 1.14, at, duration = 0.6 }: Timing & { scale?: number } = {}
) {
  return track(
    part,
    duration,
    { scale: [1, 0.94, scale, 0.97, 1] },
    {
      at,
      times: [0, 0.18, 0.46, 0.74, 1],
      ease: [easeOut, out, easeInOut, easeInOut],
    }
  )
}

/** Two beats, the second softer. */
export function beat(
  part: string,
  { scale = 1.15, at, duration = 0.78 }: Timing & { scale?: number } = {}
) {
  const lift = scale - 1
  return track(
    part,
    duration,
    { scale: [1, scale, 1 - lift * 0.27, 1 + lift * 0.55, 0.99, 1] },
    {
      at,
      times: [0, 0.14, 0.3, 0.46, 0.66, 1],
      ease: [out, easeInOut, out, easeInOut, easeInOut],
    }
  )
}

/** Closes and opens, like an eyelid. Pivot: the part's centre. */
export function blink(part: string, { at, duration = 0.42 }: Timing = {}) {
  return track(
    part,
    duration,
    { scaleY: [1, 0.08, 1.06, 1] },
    { at, times: [0, 0.36, 0.7, 1], ease: [easeIn, out, easeInOut] }
  )
}

/** Squeezes in and springs back. */
export function squeeze(
  part: string,
  { scale = 0.82, at, duration = 0.5 }: Timing & { scale?: number } = {}
) {
  return track(
    part,
    duration,
    { scale: [1, scale, 1 + (1 - scale) * 0.3, 1] },
    { at, times: [0, 0.34, 0.68, 1], ease: [easeOut, out, easeInOut] }
  )
}

/** Takes a landing: squashes and recovers. Pivot: the part's bottom. */
export function squash(
  part: string,
  { amount = 0.07, at, duration = 0.42 }: Timing & { amount?: number } = {}
) {
  return track(
    part,
    duration,
    {
      scaleY: [1, 1 - amount, 1 + amount * 0.3, 1],
      scaleX: [1, 1 + amount * 0.6, 1 - amount * 0.15, 1],
    },
    { at, times: [0, 0.3, 0.66, 1], ease: [easeOut, out, easeInOut] }
  )
}

/** Grows from its base, like a bar. Pivot: the part's bottom (or left, with `axis: "x"`). */
export function grow(
  part: string,
  { axis = "y", at, duration = 0.62 }: Timing & { axis?: "x" | "y" } = {}
) {
  return track(
    part,
    duration,
    { [axis === "y" ? "scaleY" : "scaleX"]: [1, 0.18, 1.1, 0.97, 1] },
    {
      at,
      times: [0, 0.24, 0.6, 0.8, 1],
      ease: [easeIn, out, easeInOut, easeInOut],
    }
  )
}

/** Rises a little, holds, and settles back. */
export function lift(
  part: string,
  { height = 1.6, at, duration = 0.7 }: Timing & { height?: number } = {}
) {
  return track(
    part,
    duration,
    { y: [0, 0.3, -height, -height * 0.82, 0.12, 0] },
    {
      at,
      times: [0, 0.14, 0.42, 0.62, 0.86, 1],
      ease: [easeOut, out, easeInOut, easeIn, easeInOut],
    }
  )
}

/** Bobs as if afloat, with a slight sway. */
export function float(
  part: string,
  {
    height = 1.3,
    angle = 3,
    at,
    duration = 0.95,
  }: Timing & { height?: number; angle?: number } = {}
) {
  return track(
    part,
    duration,
    {
      y: [0, -height, height * 0.25, 0],
      rotate: [0, -angle, angle * 0.5, 0],
    },
    { at, times: [0, 0.4, 0.76, 1], ease: [inOut, inOut, easeInOut] }
  )
}

/** An effect flashes in and fades. */
export function flash(
  part: string,
  { at, duration = 0.5, peak = 1 }: Timing & { peak?: number } = {}
) {
  return track(
    part,
    duration,
    { opacity: [0, peak, 0] },
    { at, times: [0, 0.3, 1], ease: [easeOut, easeIn] }
  )
}

/** An effect leaves its shape as a ring that grows and fades. */
export function echo(
  part: string,
  { at, duration = 0.5, scale = 1.6 }: Timing & { scale?: number } = {}
) {
  return track(
    part,
    duration,
    {
      opacity: [0, 0.55, 0],
      scale: [1, 1 + (scale - 1) * 0.37, scale],
    },
    { at, times: [0, 0.18, 1], ease: [easeOut, easeOut] }
  )
}

/** An effect slides along a line while it shows: a trail, a sweep. */
export function streak(
  part: string,
  {
    x = 0,
    y = 0,
    at,
    duration = 0.45,
  }: Timing & { x?: number; y?: number } = {}
) {
  return track(
    part,
    duration,
    {
      opacity: [0, 0.9, 0],
      ...(x !== 0 && { x: [0, x * 0.4, x] }),
      ...(y !== 0 && { y: [0, y * 0.4, y] }),
    },
    { at, times: [0, 0.35, 1], ease: [easeOut, easeIn] }
  )
}

/** The same move for several parts, each a beat after the last. */
export function stagger(
  parts: readonly string[],
  make: (part: string, index: number) => TrackSpec,
  step: number = BEAT.short
): TrackSpec[] {
  return parts.map((part, index) => {
    const made = make(part, index)
    const at = (made.at ?? 0) + index * step
    return at ? { ...made, at: keep(at) } : made
  })
}

/** Moves a track later. */
export function after(at: number, made: TrackSpec): TrackSpec {
  return { ...made, at: keep((made.at ?? 0) + at) }
}

const number = (value: number) => String(keep(value))

export function line(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): IconElement {
  return [
    "path",
    { d: `M${number(x1)} ${number(y1)}L${number(x2)} ${number(y2)}` },
  ]
}

/** An arc of a circle, from one angle to another (degrees, 0 pointing right, clockwise). */
export function arc(
  cx: number,
  cy: number,
  r: number,
  from: number,
  to: number
): IconElement {
  const point = (angle: number) => [
    cx + r * Math.cos((angle * Math.PI) / 180),
    cy + r * Math.sin((angle * Math.PI) / 180),
  ]
  const [x1, y1] = point(from)
  const [x2, y2] = point(to)
  const large = Math.abs(to - from) > 180 ? 1 : 0
  const sweep = to > from ? 1 : 0
  return [
    "path",
    {
      d: `M${number(x1!)} ${number(y1!)}A${number(r)} ${number(r)} 0 ${large} ${sweep} ${number(x2!)} ${number(y2!)}`,
    },
  ]
}

export function dot(cx: number, cy: number, r: number): IconElement {
  return ["circle", { cx: number(cx), cy: number(cy), r: number(r) }]
}

export function path(d: string): IconElement {
  return ["path", { d }]
}
