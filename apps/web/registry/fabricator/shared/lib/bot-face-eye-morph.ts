import { type BotFaceEyes } from "./bot-face-model"
import {
  getBotFaceEyeContours,
  type BotFacePose,
  type BotFaceState,
} from "./bot-face-motion"

const POINTS = 48
type ContourOrder = { shift: number; direction: number }
export type BotFaceEyeMorph = {
  shouldMatch: boolean
  state: BotFaceState
  style: BotFaceEyes
  contours: number[][]
  velocity: number[][]
  orders: ContourOrder[]
  anchors: (number[] | null)[]
}

// Contours, curves and their samples are flat [x, y, x, y, …] arrays built to
// a fixed length, so every read is in range; one that isn't is a bug upstream.
function readCoordinate(values: readonly number[], index: number) {
  "worklet"
  const value = values[index]
  if (value === undefined)
    throw new RangeError(`BotFace eye contour has no coordinate ${index}`)
  return value
}

function readContour(contours: readonly number[][], index: number) {
  "worklet"
  const contour = contours[index]
  if (contour === undefined)
    throw new RangeError(`BotFace eye morph has no contour ${index}`)
  return contour
}

// Equal perimeter distances make a capsule, hook, arc and cross comparable.
function sampleContour(curve: number[]) {
  "worklet"
  const originX = readCoordinate(curve, 0)
  const originY = readCoordinate(curve, 1)
  const dense = [originX, originY]
  const distances = [0]
  let startX = originX
  let startY = originY
  let length = 0
  for (let segment = 2; segment < curve.length; segment += 6) {
    for (let step = 1; step <= 8; step++) {
      const time = step / 8
      const inverse = 1 - time
      const first = inverse ** 3
      const second = 3 * inverse ** 2 * time
      const third = 3 * inverse * time ** 2
      const last = time ** 3
      const x =
        startX * first +
        readCoordinate(curve, segment) * second +
        readCoordinate(curve, segment + 2) * third +
        readCoordinate(curve, segment + 4) * last
      const y =
        startY * first +
        readCoordinate(curve, segment + 1) * second +
        readCoordinate(curve, segment + 3) * third +
        readCoordinate(curve, segment + 5) * last
      length += Math.hypot(
        x - readCoordinate(dense, dense.length - 2),
        y - readCoordinate(dense, dense.length - 1)
      )
      dense.push(x, y)
      distances.push(length)
    }
    startX = readCoordinate(curve, segment + 4)
    startY = readCoordinate(curve, segment + 5)
  }
  const points: number[] = []
  let cursor = 1
  for (let point = 0; point < POINTS; point++) {
    if (length < 0.000001) {
      points.push(originX, originY)
      continue
    }
    const distance = (point * length) / POINTS
    while (
      cursor < distances.length - 1 &&
      readCoordinate(distances, cursor) < distance
    )
      cursor++
    const previous = readCoordinate(distances, cursor - 1)
    const span = readCoordinate(distances, cursor) - previous
    const progress = span > 0 ? (distance - previous) / span : 0
    const index = cursor * 2
    const fromX = readCoordinate(dense, index - 2)
    const fromY = readCoordinate(dense, index - 1)
    points.push(
      fromX + (readCoordinate(dense, index) - fromX) * progress,
      fromY + (readCoordinate(dense, index + 1) - fromY) * progress
    )
  }
  return points
}

function getTargetContours(pose: BotFacePose, style: BotFaceEyes) {
  "worklet"
  return [
    ...getBotFaceEyeContours(pose, style, "left"),
    ...getBotFaceEyeContours(pose, style, "right"),
  ].map(sampleContour)
}

function getArea(contour: number[]) {
  "worklet"
  let area = 0
  for (let index = 0; index < contour.length; index += 2) {
    const next = (index + 2) % contour.length
    area +=
      readCoordinate(contour, index) * readCoordinate(contour, next + 1) -
      readCoordinate(contour, next) * readCoordinate(contour, index + 1)
  }
  return area / 2
}

function getCenter(contour: number[]) {
  "worklet"
  let x = 0
  let y = 0
  for (let index = 0; index < contour.length; index += 2) {
    x += readCoordinate(contour, index) / POINTS
    y += readCoordinate(contour, index + 1) / POINTS
  }
  return [x, y]
}

function getNearestPoint(contour: number[], center: number[]) {
  "worklet"
  const centerX = readCoordinate(center, 0)
  const centerY = readCoordinate(center, 1)
  let nearest = 0
  let distance = Infinity
  for (let index = 0; index < contour.length; index += 2) {
    const next =
      (readCoordinate(contour, index) - centerX) ** 2 +
      (readCoordinate(contour, index + 1) - centerY) ** 2
    if (next >= distance) continue
    nearest = index
    distance = next
  }
  return [
    readCoordinate(contour, nearest),
    readCoordinate(contour, nearest + 1),
  ]
}

function getContourOrder(source: number[], target: number[]): ContourOrder {
  "worklet"
  const sourceArea = getArea(source)
  const targetArea = getArea(target)
  if (Math.abs(sourceArea) < 0.000001 || Math.abs(targetArea) < 0.000001)
    return { shift: 0, direction: 1 }
  const direction = sourceArea * targetArea < 0 ? -1 : 1
  let best = 0
  let distance = Infinity
  for (let shift = 0; shift < POINTS; shift++) {
    let cost = 0
    for (let point = 0; point < POINTS; point++) {
      const next = ((shift + direction * point + POINTS) % POINTS) * 2
      cost +=
        (readCoordinate(source, point * 2) - readCoordinate(target, next)) **
          2 +
        (readCoordinate(source, point * 2 + 1) -
          readCoordinate(target, next + 1)) **
          2
    }
    if (cost >= distance) continue
    best = shift
    distance = cost
  }
  return { shift: best, direction }
}

export function createBotFaceEyeMorph(
  pose: BotFacePose,
  style: BotFaceEyes,
  state: BotFaceState
): BotFaceEyeMorph {
  "worklet"
  const contours = getTargetContours(pose, style)
  return {
    shouldMatch: true,
    state,
    style,
    contours,
    velocity: contours.map((contour) => contour.map(() => 0)),
    orders: contours.map(() => ({ shift: 0, direction: 1 })),
    anchors: contours.map(() => null),
  }
}

/** Match once on entry; keep that correspondence through gestures and retargets. */
export function stepBotFaceEyeMorph(
  current: BotFaceEyeMorph,
  pose: BotFacePose,
  style: BotFaceEyes,
  state: BotFaceState,
  elapsed: number,
  duration: number
): BotFaceEyeMorph {
  "worklet"
  if (duration <= 0) return createBotFaceEyeMorph(pose, style, state)
  if (elapsed <= 0) return current
  const target = getTargetContours(pose, style)
  const isRetargeted =
    current.shouldMatch || current.state !== state || current.style !== style
  const source = current.contours.map((contour) => [...contour])
  const orders = isRetargeted
    ? target.map((contour, index) =>
        getContourOrder(readContour(source, index), contour)
      )
    : current.orders
  const anchors = isRetargeted
    ? target.map((contour, index) => {
        if (Math.abs(getArea(contour)) > 0.000001) return null
        return getNearestPoint(
          readContour(target, Math.floor(index / 3) * 3),
          getCenter(readContour(source, index))
        )
      })
    : current.anchors
  if (isRetargeted) {
    for (let index = 0; index < source.length; index++) {
      const contour = readContour(source, index)
      const targetContour = readContour(target, index)
      if (
        Math.abs(getArea(contour)) > 0.000001 ||
        Math.abs(getArea(targetContour)) < 0.000001
      )
        continue
      const anchor = getNearestPoint(
        readContour(source, Math.floor(index / 3) * 3),
        getCenter(targetContour)
      )
      source[index] = contour.map((_, coordinate) =>
        readCoordinate(anchor, coordinate % 2)
      )
    }
  }
  const frequency = 6 / duration
  const decay = Math.exp(-frequency * elapsed)
  const contours: number[][] = []
  const velocity: number[][] = []
  for (let part = 0; part < source.length; part++) {
    const points: number[] = []
    const speeds: number[] = []
    const sourceContour = readContour(source, part)
    const targetContour = readContour(target, part)
    const partVelocity = readContour(current.velocity, part)
    const order = orders[part]
    if (order === undefined)
      throw new RangeError(`BotFace eye morph has no order ${part}`)
    const anchor = anchors[part]
    for (let coordinate = 0; coordinate < sourceContour.length; coordinate++) {
      const point = Math.floor(coordinate / 2)
      const next =
        ((order.shift + order.direction * point + POINTS) % POINTS) * 2 +
        (coordinate % 2)
      const destination = anchor
        ? readCoordinate(anchor, coordinate % 2)
        : readCoordinate(targetContour, next)
      const speed = readCoordinate(partVelocity, coordinate)
      const displacement =
        readCoordinate(sourceContour, coordinate) - destination
      const momentum = speed + frequency * displacement
      points.push(destination + (displacement + momentum * elapsed) * decay)
      speeds.push((speed - frequency * momentum * elapsed) * decay)
    }
    contours.push(points)
    velocity.push(speeds)
  }
  return {
    shouldMatch: false,
    state,
    style,
    contours,
    velocity,
    orders,
    anchors,
  }
}

export function getBotFaceMorphedEyePath(
  morph: BotFaceEyeMorph,
  side: "left" | "right"
) {
  "worklet"
  let path = ""
  const first = side === "left" ? 0 : 3
  for (let part = first; part < first + 3; part++) {
    const contour = readContour(morph.contours, part)
    const last = contour.length - 2
    path += `M${((readCoordinate(contour, last) + readCoordinate(contour, 0)) / 2).toFixed(3)} ${((readCoordinate(contour, last + 1) + readCoordinate(contour, 1)) / 2).toFixed(3)}`
    for (let index = 0; index < contour.length; index += 2) {
      const next = (index + 2) % contour.length
      const x = readCoordinate(contour, index)
      const y = readCoordinate(contour, index + 1)
      path += `Q${x.toFixed(3)} ${y.toFixed(3)} ${((x + readCoordinate(contour, next)) / 2).toFixed(3)} ${((y + readCoordinate(contour, next + 1)) / 2).toFixed(3)}`
    }
    path += "Z"
  }
  return path
}
