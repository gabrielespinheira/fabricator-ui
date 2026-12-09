// The film's pure model: a take (the scene's URL, its page size and the
// steps the cursor plays) is validated, its steps become timed actions, and
// the cursor's path between targets is planned. film.ts only does input,
// capture and encoding.

import { z } from "zod"

const PointSchema = z.object({ x: z.number(), y: z.number() })

/**
 * What the cursor goes to: a CSS selector or `text=Label` (the first visible
 * match), or an object that also picks the `nth` visible match, a point in
 * its box (`anchor`, 0 to 1 on each axis, the centre by default) and a pixel
 * `offset`.
 */
const TargetSchema = z.union([
  z.string().min(1),
  z.object({
    selector: z.string().min(1),
    nth: z.number().int().min(0).optional(),
    anchor: PointSchema.optional(),
    offset: PointSchema.optional(),
  }),
])

const Seconds = z.number().min(0).max(20)
const Label = z.string().min(1).optional()

const StepSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("wait"), seconds: Seconds, label: Label }),
  z.object({
    do: z.literal("hover"),
    target: TargetSchema,
    seconds: Seconds.optional(),
    label: Label,
  }),
  z.object({
    do: z.literal("click"),
    target: TargetSchema,
    seconds: Seconds.optional(),
    label: Label,
  }),
  z.object({
    do: z.literal("type"),
    text: z.string().min(1),
    target: TargetSchema.optional(),
    seconds: Seconds.optional(),
    label: Label,
  }),
  z.object({
    do: z.literal("press"),
    key: z.string().min(1),
    seconds: Seconds.optional(),
    label: Label,
  }),
  z.object({
    do: z.literal("scroll"),
    by: z.number(),
    seconds: Seconds.optional(),
    label: Label,
  }),
  z.object({
    do: z.literal("drag"),
    target: TargetSchema,
    to: TargetSchema,
    /** How long the drag itself takes. */
    duration: Seconds.optional(),
    seconds: Seconds.optional(),
    label: Label,
  }),
  z.object({
    do: z.literal("hold"),
    target: TargetSchema,
    /** How long the button stays down. */
    seconds: Seconds,
    after: Seconds.optional(),
    label: Label,
  }),
  z.object({
    do: z.literal("theme"),
    to: z.enum(["light", "dark"]),
    seconds: Seconds.optional(),
    label: Label,
  }),
])

const TakeSchema = z
  .object({
    url: z.url(),
    name: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "kebab-case"),
    /** The page in CSS pixels, in the film's aspect ratio. */
    size: z
      .object({
        width: z.number().int().min(240).max(1920),
        height: z.number().int().min(240).max(1920),
      })
      .default({ width: 540, height: 540 }),
    /** Device pixels per CSS pixel: the film is the page at this scale. */
    scale: z.number().int().min(1).max(4).default(2),
    /** Where the cursor rests on the first frame; near the top right by default. */
    cursor: PointSchema.optional(),
    /** More selectors to hide, beside Next's dev overlay. */
    hide: z.array(z.string().min(1)).default([]),
    steps: z.array(StepSchema).max(60),
  })
  .refine(
    (take) => take.steps.filter((step) => step.do === "theme").length <= 1,
    "A film has one cut, from light to dark."
  )

export type Point = z.infer<typeof PointSchema>
export type Target = z.infer<typeof TargetSchema>
export type Step = z.infer<typeof StepSchema>
export type Take = z.infer<typeof TakeSchema>
export type Theme = "light" | "dark"

export function parseTake(input: unknown): Take {
  return TakeSchema.parse(input)
}

/** The frames a film may take, as the reference posts use them. */
const FORMATS = {
  "1:1": [1080, 1080],
  "4:5": [1080, 1350],
  "16:9": [1920, 1080],
} as const

export type Format = {
  name: keyof typeof FORMATS
  width: number
  height: number
}

/** The film's frame: the page at its scale, which must be one of FORMATS. */
export function getFormat(
  size: { width: number; height: number },
  scale: number
): Format {
  const width = size.width * scale
  const height = size.height * scale
  for (const [name, frame] of Object.entries(FORMATS))
    if (frame[0] === width && frame[1] === height)
      return { name: name as Format["name"], width, height }
  throw new Error(
    `A ${size.width}×${size.height} page at ${scale}x makes a ${width}×${height} film; use 1080×1080, 1080×1350 or 1920×1080.`
  )
}

export type Action =
  | { kind: "move"; target: Target; duration?: number }
  | { kind: "rest"; ms: number }
  | { kind: "down" }
  | { kind: "up" }
  | { kind: "key"; key: string }
  | { kind: "type"; text: string; interval: number }
  | { kind: "wheel"; deltaY: number }
  | { kind: "theme"; to: Theme }

export type Move = { start: number; end: number; from: Point; to: Point }

/** The still before the first move, as on the reference films. */
export const LEAD_MS = 600
/** Settling on a target before pressing it. */
export const SETTLE_MS = 250
/** Mouse down to mouse up in a click. */
export const CLICK_MS = 90
/** A quick, even typist. */
export const TYPE_INTERVAL_MS = 70
/** Holding still after a step, unless the step says otherwise. */
export const AFTER_MS = 900
/** How long a click's result holds. */
export const CLICK_AFTER_MS = 1400

/** Measured on the reference films: about 400 ms whatever the distance. */
const MOVE_BASE_MS = 340
const MOVE_MS_PER_PX = 0.1
const MOVE_MIN_MS = 360
const MOVE_MAX_MS = 560
/** A hand on a mouse bows its path a little; a share of the distance. */
const MOVE_ARC = 0.06

const toMs = (seconds: number | undefined, fallback: number) =>
  seconds === undefined ? fallback : Math.round(seconds * 1000)

function clickActions(target: Target): Action[] {
  return [
    { kind: "move", target },
    { kind: "rest", ms: SETTLE_MS },
    { kind: "down" },
    { kind: "rest", ms: CLICK_MS },
    { kind: "up" },
  ]
}

function expandStep(step: Step): Action[] {
  switch (step.do) {
    case "wait":
      return [{ kind: "rest", ms: toMs(step.seconds, 0) }]
    case "hover":
      return [
        { kind: "move", target: step.target },
        { kind: "rest", ms: toMs(step.seconds, AFTER_MS) },
      ]
    case "click":
      return [
        ...clickActions(step.target),
        { kind: "rest", ms: toMs(step.seconds, CLICK_AFTER_MS) },
      ]
    case "type":
      return [
        ...(step.target
          ? [...clickActions(step.target), { kind: "rest" as const, ms: 200 }]
          : []),
        { kind: "type", text: step.text, interval: TYPE_INTERVAL_MS },
        { kind: "rest", ms: toMs(step.seconds, AFTER_MS) },
      ]
    case "press":
      return [
        { kind: "key", key: step.key },
        { kind: "rest", ms: toMs(step.seconds, AFTER_MS) },
      ]
    case "scroll":
      return [
        { kind: "wheel", deltaY: step.by },
        { kind: "rest", ms: toMs(step.seconds, AFTER_MS) },
      ]
    case "drag":
      return [
        { kind: "move", target: step.target },
        { kind: "rest", ms: 200 },
        { kind: "down" },
        { kind: "rest", ms: 120 },
        { kind: "move", target: step.to, duration: toMs(step.duration, 700) },
        { kind: "rest", ms: 120 },
        { kind: "up" },
        { kind: "rest", ms: toMs(step.seconds, AFTER_MS) },
      ]
    case "hold":
      return [
        { kind: "move", target: step.target },
        { kind: "rest", ms: SETTLE_MS },
        { kind: "down" },
        { kind: "rest", ms: toMs(step.seconds, 0) },
        { kind: "up" },
        { kind: "rest", ms: toMs(step.after, AFTER_MS) },
      ]
    case "theme":
      return [
        { kind: "theme", to: step.to },
        { kind: "rest", ms: toMs(step.seconds, AFTER_MS) },
      ]
  }
}

/** The whole film: a still lead, then each step in turn. */
export function expandSteps(steps: Step[]): Action[] {
  return [{ kind: "rest", ms: LEAD_MS }, ...steps.flatMap(expandStep)]
}

export function getMoveDuration(from: Point, to: Point) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  const duration = MOVE_BASE_MS + distance * MOVE_MS_PER_PX
  return Math.round(Math.min(MOVE_MAX_MS, Math.max(MOVE_MIN_MS, duration)))
}

export function planMove(
  from: Point,
  to: Point,
  start: number,
  duration = getMoveDuration(from, to)
): Move {
  return { start, end: start + duration, from, to }
}

/** cubic-bezier(0.45, 0, 0.2, 1): a slow lift, a quick glide, a soft landing. */
export function easeCursor(progress: number) {
  return solveCubicBezier(0.45, 0, 0.2, 1, clamp(progress))
}

export function getCursorPoint(move: Move, time: number): Point {
  const span = move.end - move.start
  const progress = span <= 0 ? 1 : clamp((time - move.start) / span)
  if (progress === 0) return move.from
  if (progress === 1) return move.to
  const eased = easeCursor(progress)
  const dx = move.to.x - move.from.x
  const dy = move.to.y - move.from.y
  const bow = Math.sin(Math.PI * eased) * MOVE_ARC
  return {
    x: move.from.x + dx * eased - dy * bow,
    y: move.from.y + dy * eased + dx * bow,
  }
}

/** The frames whose time falls in [start, end), as numbers from 0. */
export function getFramesBetween(start: number, end: number, fps: number) {
  const first = Math.ceil((start * fps) / 1000 - 1e-9)
  const last = Math.ceil((end * fps) / 1000 - 1e-9)
  return Array.from({ length: Math.max(0, last - first) }, (_, i) => first + i)
}

export function getFrameTime(frame: number, fps: number) {
  return (frame * 1000) / fps
}

function clamp(value: number) {
  return Math.min(1, Math.max(0, value))
}

function solveCubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x: number
) {
  if (x === 0 || x === 1) return x
  const curve = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3
  let low = 0
  let high = 1
  let t = x
  for (let step = 0; step < 32; step += 1) {
    const value = curve(x1, x2, t)
    if (Math.abs(value - x) < 1e-6) break
    if (value < x) low = t
    else high = t
    t = (low + high) / 2
  }
  return curve(y1, y2, t)
}
