// The body as a soft solid: how it turns, squashes and leans on the ground, how
// its eyes wrap round it, and how its silhouette becomes another for a beat.
import {
  type BotFaceForm,
  type BotFaceShape,
  getBotFaceForm,
  getBotFacePath,
} from "./bot-face-model"

const RAD = Math.PI / 180
const RAYS = 120
/** Where a squash and a lean stand still: the bottom of the box. */
const GROUND = 95
/** How far the eyes slide over the face when they look all the way to one side. */
const GAZE_TRAVEL = 7

/**
 * What a spring leaves of a distance and a speed after `delta` milliseconds:
 * `away * stay + speed * push`, and `speed * keep - away * pull`. Solved
 * exactly, so every frame rate arrives at the same place. `frequency` is in
 * swings a second, and `damping` how much of a swing is lost, 1 for all of it.
 */
export function getBotFaceSpring(
  frequency: number,
  damping: number,
  delta: number
) {
  "worklet"
  const pace = (frequency * 2 * Math.PI) / 1000
  const swing = pace * Math.sqrt(1 - damping * damping)
  const decay = Math.exp(-damping * pace * delta)
  const cos = decay * Math.cos(swing * delta)
  const push = (decay * Math.sin(swing * delta)) / swing
  return {
    stay: cos + damping * pace * push,
    push,
    keep: cos - damping * pace * push,
    pull: pace * pace * push,
  }
}

/** Points round a silhouette's path. Its commands are absolute M, L, H, V, C, Q and Z. */
function tracePath(path: string) {
  const tokens = path.match(/[A-Z]|-?[\d.]+/g) ?? []
  const points: { x: number; y: number }[] = []
  let command = ""
  let x = 0
  let y = 0
  let index = 0
  const read = () => Number(tokens[index++])
  const curve = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x3: number,
    y3: number
  ) => {
    for (let step = 1; step <= 40; step++) {
      const t = step / 40
      const u = 1 - t
      points.push({
        x: u ** 3 * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3,
        y: u ** 3 * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3,
      })
    }
    x = x3
    y = y3
  }
  const line = (toX: number, toY: number) =>
    curve(
      x + (toX - x) / 3,
      y + (toY - y) / 3,
      x + ((toX - x) * 2) / 3,
      y + ((toY - y) * 2) / 3,
      toX,
      toY
    )
  while (index < tokens.length) {
    if (/[A-Z]/.test(tokens[index]!)) command = tokens[index++]!
    if (command === "M") {
      x = read()
      y = read()
      points.push({ x, y })
    } else if (command === "L") line(read(), read())
    else if (command === "H") line(read(), y)
    else if (command === "V") line(x, read())
    else if (command === "C")
      curve(read(), read(), read(), read(), read(), read())
    else if (command === "Q") {
      const midX = read()
      const midY = read()
      const toX = read()
      const toY = read()
      curve(
        x + ((midX - x) * 2) / 3,
        y + ((midY - y) * 2) / 3,
        toX + ((midX - toX) * 2) / 3,
        toY + ((midY - toY) * 2) / 3,
        toX,
        toY
      )
    } else line(points[0]!.x, points[0]!.y)
  }
  return points
}

/** The body's box, and where its silhouette ends: over its middle, and beside its eyes. */
export type BotFaceBuild = BotFaceForm & {
  top: number
  left: number
  right: number
}

/** A silhouette, and its reach in 120 directions, so any two can meet halfway. */
export type BotFaceOutline = {
  path: string
  form: BotFaceBuild
  radii: number[]
}

const outlines = new Map<BotFaceShape, BotFaceOutline>()

export function getBotFaceOutline(shape: BotFaceShape): BotFaceOutline {
  const known = outlines.get(shape)
  if (known) return known
  const box = getBotFaceForm(shape)
  const path = getBotFacePath(shape)
  const points = tracePath(path)
  const beside = points
    .filter(({ y }) => Math.abs(y - 44) < 14)
    .map(({ x }) => x)
  const form = {
    ...box,
    top: Math.min(
      ...points.filter(({ x }) => Math.abs(x - box.x) < 6).map(({ y }) => y)
    ),
    left: Math.min(...beside),
    right: Math.max(...beside),
  }
  const reach = points
    .map(({ x, y }) => ({
      angle: Math.atan2(y - form.y, x - form.x),
      radius: Math.hypot(x - form.x, y - form.y),
    }))
    .sort((first, second) => first.angle - second.angle)
  let index = 0
  const radii = Array.from({ length: RAYS }, (_, ray) => {
    const angle = (ray / RAYS) * 2 * Math.PI - Math.PI
    while (index < reach.length && reach[index]!.angle < angle) index++
    const after = reach[index % reach.length]!
    const before = reach[(index + reach.length - 1) % reach.length]!
    const turn = 2 * Math.PI
    const span = (after.angle - before.angle + turn) % turn
    const along =
      span > 1e-9 ? ((angle - before.angle + turn) % turn) / span : 0
    return before.radius + (after.radius - before.radius) * along
  })
  const outline = { path, form, radii }
  outlines.set(shape, outline)
  return outline
}

/** The silhouette as points; every `step`th direction when it is drawn small. */
export function getBotFaceOutlineContour(
  radii: readonly number[],
  x: number,
  y: number,
  step = 1
) {
  "worklet"
  const points: number[] = []
  for (let ray = 0; ray < radii.length; ray += step) {
    const angle = (ray / radii.length) * 2 * Math.PI - Math.PI
    points.push(
      x + radii[ray]! * Math.cos(angle),
      y + radii[ray]! * Math.sin(angle)
    )
  }
  return points
}

export type BotFaceStance = {
  x: number
  y: number
  roll: number
  yaw: number
  pitch: number
  squash: number
  lean: number
  scale: number
}

/**
 * The body's transform about the middle of its box: a, b, c, d, and the offset
 * in hundredths of the box. Turning narrows the silhouette as far as the body
 * is deep; squashing and leaning happen against the ground.
 */
export function getBotFaceTransform(
  stance: BotFaceStance,
  form: BotFaceForm
): [number, number, number, number, number, number] {
  "worklet"
  const narrow = (degrees: number, reach: number) =>
    Math.hypot(
      Math.cos(degrees * RAD),
      (form.depth / reach) * Math.sin(degrees * RAD)
    )
  const width = narrow(stance.yaw, form.width)
  const height = narrow(stance.pitch, form.height)
  const cos = Math.cos(stance.roll * RAD)
  const sin = Math.sin(stance.roll * RAD)
  const down = (1 - stance.squash) * stance.scale
  const across = (1 + stance.squash * 0.85) * stance.scale
  const skew = Math.tan(stance.lean * RAD) * down
  const a = across * cos * width - skew * sin * width
  const b = down * sin * width
  const c = -across * sin * height - skew * cos * height
  const d = down * cos * height
  // The form's middle stays put while the body turns; the ground, while it squashes.
  const x = across * (form.x - 50) - skew * (form.y - GROUND) + 50 + stance.x
  const y = down * (form.y - GROUND) + GROUND + stance.y
  return [
    a,
    b,
    c,
    d,
    x + a * (50 - form.x) + c * (50 - form.y) - 50,
    y + b * (50 - form.x) + d * (50 - form.y) - 50,
  ]
}

/** Lays an outline on the body's round front, `x` and `y` from its middle, and turns it with the head. */
export function wrapBotFaceContour(
  points: readonly number[],
  x: number,
  y: number,
  head: { yaw: number; pitch: number; gazeX: number; gazeY: number },
  form: BotFaceForm
) {
  "worklet"
  const cosYaw = Math.cos(head.yaw * RAD)
  const sinYaw = Math.sin(head.yaw * RAD)
  const cosPitch = Math.cos(head.pitch * RAD)
  const sinPitch = Math.sin(head.pitch * RAD)
  const wrapped: number[] = []
  let isSeen = false
  for (let index = 0; index < points.length; index += 2) {
    const across = (points[index]! + x + head.gazeX * GAZE_TRAVEL) / form.width
    const down =
      (points[index + 1]! + y + head.gazeY * GAZE_TRAVEL) / form.height
    const out = Math.sqrt(Math.max(0, 1 - across * across - down * down))
    const turnedX = across * cosYaw + out * sinYaw
    const turnedOut = out * cosYaw - across * sinYaw
    const turnedY = down * cosPitch + turnedOut * sinPitch
    const depth = turnedOut * cosPitch - down * sinPitch
    if (depth > 0) isSeen = true
    // Past the edge a point stays on it; nearer the viewer it looks larger.
    const near = 0.84 + 0.16 * Math.max(0, depth)
    const reach =
      depth > 0 ? near : near / Math.max(1e-6, Math.hypot(turnedX, turnedY))
    wrapped.push(
      form.x + turnedX * form.width * reach,
      form.y + turnedY * form.height * reach
    )
  }
  return isSeen ? wrapped : []
}
