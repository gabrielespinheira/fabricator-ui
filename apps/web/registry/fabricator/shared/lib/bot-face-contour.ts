// Closed outlines as flat [x, y, x, y, …] lists. The eyes, the marks that float
// by the head and the silhouettes are all drawn from them. Pure, and what runs
// every frame also runs on React Native's UI thread.
const RAD = Math.PI / 180

/** Points on every eye outline: equal counts let any eye turn into any other. */
export const CONTOUR_POINTS = 48

/** A rounded box reaching `width` and `height` from its centre, clockwise from the top right. */
export function getPillContour(width: number, height: number, round = 1) {
  const radius = Math.min(width, height) * round
  const points: number[] = []
  const getCorner = (index: number) => ({
    x: (index % 4 < 2 ? 1 : -1) * (width - radius),
    y: (index % 4 === 1 || index % 4 === 2 ? 1 : -1) * (height - radius),
  })
  for (let index = 0; index < 4; index++) {
    const corner = getCorner(index)
    const next = getCorner(index + 1)
    // Nine points round the corner, then three along the side that follows.
    for (let step = 0; step < 12; step++) {
      const angle = ((index - 1) * 90 + Math.min(8, step) * 11.25) * RAD
      const along = Math.max(0, step - 8) / 4
      points.push(
        corner.x + (next.x - corner.x) * along + radius * Math.cos(angle),
        corner.y + (next.y - corner.y) * along + radius * Math.sin(angle)
      )
    }
  }
  return points
}

/** Bends an outline round a circle without thinning it. Positive arches up, like a smiling eye. */
export function bendContour(points: number[], degrees: number, width: number) {
  const bend = (degrees * RAD) / width
  const bent = points.map((value, index) => {
    const angle = points[index - (index % 2)]! * bend
    const y = points[index - (index % 2) + 1]!
    return index % 2 === 0
      ? Math.sin(angle) / bend - y * Math.sin(angle)
      : (1 - Math.cos(angle)) / bend + y * Math.cos(angle)
  })
  const heights = bent.filter((_, index) => index % 2 === 1)
  const middle = (Math.min(...heights) + Math.max(...heights)) / 2
  return bent.map((value, index) => (index % 2 === 0 ? value : value - middle))
}

export function turnContour(points: readonly number[], degrees: number) {
  const cos = Math.cos(degrees * RAD)
  const sin = Math.sin(degrees * RAD)
  return points.map((value, index) =>
    index % 2 === 0
      ? value * cos - points[index + 1]! * sin
      : points[index - 1]! * sin + value * cos
  )
}

/** Adds points along a polygon's sides, longest gaps first, keeping its corners. */
export function getPolygonContour(corners: number[], count = CONTOUR_POINTS) {
  const sides = corners.length / 2
  const next = (side: number) => ((side + 1) % sides) * 2
  const lengths = Array.from({ length: sides }, (_, side) =>
    Math.hypot(
      corners[next(side)]! - corners[side * 2]!,
      corners[next(side) + 1]! - corners[side * 2 + 1]!
    )
  )
  const steps = lengths.map(() => 1)
  for (let left = count - sides; left > 0; left--) {
    const gaps = lengths.map((length, side) => length / steps[side]!)
    steps[gaps.indexOf(Math.max(...gaps))]! += 1
  }
  return steps.flatMap((total, side) =>
    Array.from({ length: total }, (_, step) => step / total).flatMap((along) =>
      [0, 1].map(
        (axis) =>
          corners[side * 2 + axis]! +
          (corners[next(side) + axis]! - corners[side * 2 + axis]!) * along
      )
    )
  )
}

export function getStarContour(tips: number, outer: number, inner: number) {
  return getPolygonContour(
    Array.from({ length: tips * 2 }, (_, index) => {
      const angle = (index * Math.PI) / tips - Math.PI / 2
      const radius = index % 2 === 0 ? outer : inner
      return [radius * Math.cos(angle), radius * Math.sin(angle)]
    }).flat()
  )
}

export function getHeartContour(size: number, count = CONTOUR_POINTS) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * 2 * Math.PI
    return [
      size * Math.sin(angle) ** 3,
      (-size / 16) *
        (13 * Math.cos(angle) -
          5 * Math.cos(2 * angle) -
          2 * Math.cos(3 * angle) -
          Math.cos(4 * angle) +
          2.4),
    ]
  }).flat()
}

/** The outline of a line drawn with a round pen. */
export function getStrokeContour(line: number[], radius: number) {
  const points: number[] = []
  const last = line.length / 2 - 1
  const add = (index: number, angle: number, reach = radius) =>
    points.push(
      line[index * 2]! + reach * Math.cos(angle),
      line[index * 2 + 1]! + reach * Math.sin(angle)
    )
  const addArc = (index: number, from: number, sweep: number) => {
    const steps = Math.ceil(sweep / 0.4)
    for (let step = 0; step <= steps; step++)
      add(index, from + (sweep * step) / steps)
  }
  // Down one side, round the end, and back up the other.
  for (const direction of [1, -1])
    for (let step = 0; step < last; step++) {
      const at = direction > 0 ? step : last - step
      const to = at + direction
      const heading = (from: number, end: number) =>
        Math.atan2(
          line[end * 2 + 1]! - line[from * 2 + 1]!,
          line[end * 2]! - line[from * 2]!
        )
      const angle = heading(at, to)
      if (step === last - 1) {
        addArc(to, angle - Math.PI / 2, Math.PI)
        continue
      }
      const turn =
        ((heading(to, to + direction) - angle + Math.PI * 3) % (Math.PI * 2)) -
        Math.PI
      if (turn > 0) addArc(to, angle - Math.PI / 2, turn)
      else
        add(
          to,
          angle + turn / 2 - Math.PI / 2,
          radius / Math.max(0.3, Math.cos(turn / 2))
        )
    }
  return points
}

/** An outline scaled, turned and moved, ready for a path. */
export function placeContour(
  points: readonly number[],
  x: number,
  y: number,
  scale: number,
  angle = 0
) {
  "worklet"
  const cos = Math.cos(angle) * scale
  const sin = Math.sin(angle) * scale
  const placed: number[] = []
  for (let index = 0; index < points.length; index += 2)
    placed.push(
      x + points[index]! * cos - points[index + 1]! * sin,
      y + points[index]! * sin + points[index + 1]! * cos
    )
  return placed
}

/** A smooth closed path that passes through the middle of every side. */
export function getContourPath(points: readonly number[]) {
  "worklet"
  const round = (value: number) => Math.round(value * 100) / 100
  const { length } = points
  let path = ""
  for (let index = 0; index < length; index += 2) {
    const x = points[index]!
    const y = points[index + 1]!
    const midX = round((x + points[(index + 2) % length]!) / 2)
    const midY = round((y + points[(index + 3) % length]!) / 2)
    path +=
      index === 0
        ? `M${round((points[length - 2]! + x) / 2)} ${round((points[length - 1]! + y) / 2)}Q${round(x)} ${round(y)} ${midX} ${midY}`
        : `Q${round(x)} ${round(y)} ${midX} ${midY}`
  }
  return `${path}Z`
}
