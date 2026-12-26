// Lines that go round nodes. A route is the cheapest walk between two sides
// over a grid made of the padded edges of what stands in the way, where a
// bend costs as much as a detour: an orthogonal visibility graph, after
// Wybrow, Marriott and Stuckey, "Orthogonal Connector Routing" (2010).
//
// Nodes join the grid only once a route runs into them, so a line among a
// thousand nodes is searched over the handful near it. Every function here is
// a worklet and touches nothing but its arguments.

import { type CanvasPoint, type CanvasSide } from "./canvas-geometry"

type Box = { x: number; y: number; width: number; height: number }

type CanvasRouteEnd = CanvasPoint & {
  /** The side the line leaves by. */
  side: CanvasSide
  /** How far it runs straight before the first bend. */
  stub?: number
}

type CanvasRouteOptions = {
  /** What the line goes round, the nodes at its ends included. */
  obstacles?: readonly Box[]
  /** Points it's led through, from source to target. */
  waypoints?: readonly CanvasPoint[]
  /** Moves its middle run aside, for one of several lines between two nodes. */
  shift?: number
}

type CanvasRoute = { points: CanvasPoint[]; cost: number }

/** Room between a line and what it goes round. */
const ROUTE_PADDING = 14
/** The straight run at each end, unless the end asks for more. */
const ROUTE_STUB = 20
/** What a bend costs, in canvas units of length. */
const BEND_COST = 34
/** How many times a route may run into something new before it settles. */
const MAX_ROUNDS = 16
/** The most nodes one search goes round. */
const MAX_WALLS = 72
/** How much longer than the straight way a line may get, plus room to turn. */
const MOST_DETOUR = 2
const ROOM_TO_TURN = 600
/** Where a search gives up, so a crowded page can't hold up a frame. */
const MAX_VISITED = 12000
const BLOCKED_COST = 100000

type Wall = { left: number; top: number; right: number; bottom: number }

// Directions as numbers, so a step back is one bit away: 0 right, 1 left,
// 2 down, 3 up.
function getDirection(side: CanvasSide) {
  "worklet"
  if (side === "right") return 0
  if (side === "left") return 1
  return side === "bottom" ? 2 : 3
}

function getStep(direction: number): CanvasPoint {
  "worklet"
  if (direction === 0) return { x: 1, y: 0 }
  if (direction === 1) return { x: -1, y: 0 }
  return direction === 2 ? { x: 0, y: 1 } : { x: 0, y: -1 }
}

function toTenth(value: number) {
  "worklet"
  return Math.round(value * 10) / 10
}

function getLines(values: number[]) {
  "worklet"
  const sorted = values.map(toTenth).sort((a, b) => a - b)
  return sorted.filter(
    (value, index) => index === 0 || value !== sorted[index - 1]
  )
}

/**
 * A node as a wall for one leg. It keeps its padding unless an end stands
 * closer than that, and a node the end is inside doesn't count.
 */
function getWall(
  box: Box,
  ends: readonly CanvasPoint[],
  padding: number
): Wall | null {
  "worklet"
  let pad = padding
  for (const end of ends) {
    const outside = Math.max(
      box.x - end.x,
      end.x - box.x - box.width,
      box.y - end.y,
      end.y - box.y - box.height
    )
    if (outside < 0) return null
    if (outside < pad) pad = Math.max(0, outside - 1)
  }
  return {
    left: box.x - pad,
    top: box.y - pad,
    right: box.x + box.width + pad,
    bottom: box.y + box.height + pad,
  }
}

function isRunBlocked(a: CanvasPoint, b: CanvasPoint, wall: Wall) {
  "worklet"
  return (
    Math.max(a.x, b.x) > wall.left + 0.6 &&
    Math.min(a.x, b.x) < wall.right - 0.6 &&
    Math.max(a.y, b.y) > wall.top + 0.6 &&
    Math.min(a.y, b.y) < wall.bottom - 0.6
  )
}

/**
 * The fewest bends that get from going one way to arriving another, with
 * nothing in between. `ahead` and `aside` are how far the goal is along the
 * way it's going and across it.
 */
function getLeastBends(
  direction: number,
  arrives: number,
  dx: number,
  dy: number
) {
  "worklet"
  const ahead =
    direction === 0 ? dx : direction === 1 ? -dx : direction === 2 ? dy : -dy
  const aside = direction < 2 ? dy : dx
  if (arrives === -1) {
    if (aside === 0) return ahead >= 0 ? 0 : 3
    return ahead >= 0 ? 1 : 2
  }
  if (arrives === direction) {
    if (ahead < 0) return 4
    return aside === 0 ? 0 : 2
  }
  if (arrives === (direction ^ 1)) return aside === 0 ? 4 : 2
  const onward =
    arrives === 0 ? dx : arrives === 1 ? -dx : arrives === 2 ? dy : -dy
  return ahead >= 0 && onward >= 0 ? 1 : 3
}

/** The first of the sorted `lines` past `value`. */
function getFirstPast(lines: readonly number[], value: number) {
  "worklet"
  let low = 0
  let high = lines.length
  while (low < high) {
    const middle = (low + high) >> 1
    if ((lines[middle] ?? 0) > value) high = middle
    else low = middle + 1
  }
  return low
}

type Leg = {
  from: CanvasPoint
  to: CanvasPoint
  /** The way the line is going when it starts; any when -1. */
  leaves: number
  /** The way it must be going when it arrives; any when -1. */
  arrives: number
  middleX: number
  middleY: number
}

/**
 * The cheapest walk for one leg round `walls`; null when they close it in, or
 * when it would cost more than `limit`.
 */
function searchLeg(
  { from, to, leaves, arrives, middleX, middleY }: Leg,
  walls: readonly Wall[],
  limit: number
): { points: CanvasPoint[]; cost: number; arrived: number } | null {
  "worklet"
  const xs = getLines(
    walls.reduce(
      (list, wall) => {
        list.push(wall.left, wall.right)
        return list
      },
      [from.x, to.x, middleX]
    )
  )
  const ys = getLines(
    walls.reduce(
      (list, wall) => {
        list.push(wall.top, wall.bottom)
        return list
      },
      [from.y, to.y, middleY]
    )
  )
  const width = xs.length
  const height = ys.length
  // Which runs between neighbouring crossings a wall stands in.
  const blockedAcross = new Uint8Array(width * height)
  const blockedDown = new Uint8Array(width * height)
  for (const wall of walls) {
    // Lines strictly inside the wall, and the first line at or before it.
    const firstColumn = getFirstPast(xs, wall.left + 0.6)
    const firstRow = getFirstPast(ys, wall.top + 0.6)
    let endColumn = firstColumn
    while (endColumn < width && (xs[endColumn] ?? 0) < wall.right - 0.6)
      endColumn += 1
    let endRow = firstRow
    while (endRow < height && (ys[endRow] ?? 0) < wall.bottom - 0.6) endRow += 1
    for (let row = firstRow; row < endRow; row += 1) {
      for (
        let column = Math.max(0, firstColumn - 1);
        column < endColumn;
        column += 1
      )
        blockedAcross[row * width + column] = 1
    }
    for (let row = Math.max(0, firstRow - 1); row < endRow; row += 1) {
      for (let column = firstColumn; column < endColumn; column += 1)
        blockedDown[row * width + column] = 1
    }
  }

  const start =
    ys.indexOf(toTenth(from.y)) * width + xs.indexOf(toTenth(from.x))
  const goal = ys.indexOf(toTenth(to.y)) * width + xs.indexOf(toTenth(to.x))
  const goalX = toTenth(to.x)
  const goalY = toTenth(to.y)
  const midX = toTenth(middleX)
  const midY = toTenth(middleY)
  const cost = new Float64Array(width * height * 4).fill(Infinity)
  const came = new Int32Array(width * height * 4).fill(-1)
  // A binary heap of [estimate, state], as two flat lists.
  const heapCost: number[] = []
  const heapState: number[] = []
  const push = (value: number, state: number) => {
    let index = heapCost.length
    heapCost.push(value)
    heapState.push(state)
    while (index > 0) {
      const parent = (index - 1) >> 1
      if ((heapCost[parent] ?? 0) <= value) break
      heapCost[index] = heapCost[parent] ?? 0
      heapState[index] = heapState[parent] ?? 0
      index = parent
    }
    heapCost[index] = value
    heapState[index] = state
  }
  const pop = () => {
    const state = heapState[0] ?? -1
    const lastCost = heapCost.pop() ?? 0
    const lastState = heapState.pop() ?? 0
    const length = heapCost.length
    if (length > 0) {
      let index = 0
      while (true) {
        let child = index * 2 + 1
        if (child >= length) break
        if (
          child + 1 < length &&
          (heapCost[child + 1] ?? 0) < (heapCost[child] ?? 0)
        )
          child += 1
        if ((heapCost[child] ?? 0) >= lastCost) break
        heapCost[index] = heapCost[child] ?? 0
        heapState[index] = heapState[child] ?? 0
        index = child
      }
      heapCost[index] = lastCost
      heapState[index] = lastState
    }
    return state
  }

  const estimate = (x: number, y: number, direction: number) =>
    Math.abs(goalX - x) +
    Math.abs(goalY - y) +
    getLeastBends(direction, arrives, goalX - x, goalY - y) * BEND_COST
  for (let direction = 0; direction < 4; direction += 1) {
    if (leaves !== -1 && direction !== leaves) continue
    cost[start * 4 + direction] = 0
    push(
      estimate(toTenth(from.x), toTenth(from.y), direction),
      start * 4 + direction
    )
  }
  const settled = new Uint8Array(width * height * 4)
  let best = -1
  let bestCost = Infinity
  let visited = 0
  while (heapCost.length > 0) {
    if ((heapCost[0] ?? 0) >= bestCost) break
    const state = pop()
    if (settled[state]) continue
    settled[state] = 1
    visited += 1
    if (visited > MAX_VISITED) return null
    const value = cost[state] ?? Infinity
    const cell = state >> 2
    const direction = state & 3
    if (cell === goal) {
      const total =
        value + (arrives === -1 || arrives === direction ? 0 : BEND_COST)
      // Turning straight back at the end isn't a bend a line can make.
      if (arrives !== -1 && (arrives ^ 1) === direction) continue
      if (total < bestCost) {
        bestCost = total
        best = state
      }
      continue
    }
    const column = cell % width
    const row = (cell - column) / width
    const x = xs[column] ?? 0
    const y = ys[row] ?? 0
    // Between routes of one length, the one that bends in the middle wins.
    const bend = x === midX || y === midY ? BEND_COST : BEND_COST + 1
    for (let next = 0; next < 4; next += 1) {
      if ((next ^ 1) === direction) continue
      let nextCell: number
      let nextX = x
      let nextY = y
      if (next === 0) {
        if (column + 1 >= width || blockedAcross[cell]) continue
        nextCell = cell + 1
        nextX = xs[column + 1] ?? x
      } else if (next === 1) {
        if (column === 0 || blockedAcross[cell - 1]) continue
        nextCell = cell - 1
        nextX = xs[column - 1] ?? x
      } else if (next === 2) {
        if (row + 1 >= height || blockedDown[cell]) continue
        nextCell = cell + width
        nextY = ys[row + 1] ?? y
      } else {
        if (row === 0 || blockedDown[cell - width]) continue
        nextCell = cell - width
        nextY = ys[row - 1] ?? y
      }
      const total =
        value +
        Math.abs(nextX - x) +
        Math.abs(nextY - y) +
        (next === direction ? 0 : bend)
      const target = nextCell * 4 + next
      if (total >= (cost[target] ?? Infinity)) continue
      // Got here as cheaply already, a turn included, from across.
      const across = nextCell * 4 + (next < 2 ? 2 : 0)
      if (
        total >= (cost[across] ?? Infinity) + BEND_COST + 1 ||
        total >= (cost[across + 1] ?? Infinity) + BEND_COST + 1
      )
        continue
      const least = total + estimate(nextX, nextY, next)
      if (least > limit) continue
      cost[target] = total
      came[target] = state
      // Of two as promising, the one further along: a clear way is then found
      // without looking at the ways that tie with it.
      push(least - total * 1e-6, target)
    }
  }
  if (best < 0) return null
  const points: CanvasPoint[] = []
  for (let state = best; state >= 0; state = came[state] ?? -1) {
    const cell = state >> 2
    points.push({
      x: xs[cell % width] ?? 0,
      y: ys[Math.floor(cell / width)] ?? 0,
    })
  }
  points.reverse()
  // The grid is on tenths; the ends keep their exact place.
  points[0] = { x: from.x, y: from.y }
  points[points.length - 1] = { x: to.x, y: to.y }
  return { points, cost: bestCost, arrived: best & 3 }
}

/** One leg round everything it would run into. */
function findLeg(
  leg: Leg,
  obstacles: readonly Box[],
  padding: number
): { points: CanvasPoint[]; cost: number; arrived: number } {
  "worklet"
  const ends = [leg.from, leg.to]
  const walls: Wall[] = []
  const isUsed = new Uint8Array(obstacles.length)
  // The nodes at the ends always count; the rest join when they're hit.
  for (let index = 0; index < obstacles.length; index += 1) {
    const box = obstacles[index]
    if (!box) continue
    const isNear = ends.some(
      (end) =>
        end.x > box.x - padding * 2 &&
        end.x < box.x + box.width + padding * 2 &&
        end.y > box.y - padding * 2 &&
        end.y < box.y + box.height + padding * 2
    )
    if (!isNear) continue
    isUsed[index] = 1
    const wall = getWall(box, ends, padding)
    if (wall) walls.push(wall)
  }
  // A line that would wander further than this reads worse than one that
  // passes behind a node.
  const straight =
    Math.abs(leg.to.x - leg.from.x) + Math.abs(leg.to.y - leg.from.y)
  const limit = straight * MOST_DETOUR + ROOM_TO_TURN
  let found = searchLeg(leg, walls, limit)
  for (let round = 0; found && round < MAX_ROUNDS; round += 1) {
    const hit: Wall[] = []
    for (let index = 0; index < obstacles.length; index += 1) {
      const box = obstacles[index]
      if (!box || isUsed[index] || walls.length >= MAX_WALLS) continue
      const wall = getWall(box, ends, padding)
      if (!wall) {
        isUsed[index] = 1
        continue
      }
      let isHit = false
      for (let run = 1; run < found.points.length && !isHit; run += 1) {
        const a = found.points[run - 1]
        const b = found.points[run]
        isHit = a !== undefined && b !== undefined && isRunBlocked(a, b, wall)
      }
      if (!isHit) continue
      isUsed[index] = 1
      walls.push(wall)
      hit.push(wall)
    }
    if (hit.length === 0) return found
    // The way round a node meets the ones right beside it next.
    for (let index = 0; index < obstacles.length; index += 1) {
      const box = obstacles[index]
      if (!box || isUsed[index] || walls.length >= MAX_WALLS) continue
      const isBeside = hit.some(
        (wall) =>
          box.x - padding < wall.right &&
          box.x + box.width + padding > wall.left &&
          box.y - padding < wall.bottom &&
          box.y + box.height + padding > wall.top
      )
      if (!isBeside) continue
      isUsed[index] = 1
      const wall = getWall(box, ends, padding)
      if (wall) walls.push(wall)
    }
    const next = searchLeg(leg, walls, limit)
    if (!next) break
    found = next
  }
  // Boxed in: the plain route shows more than no line at all.
  const plain = searchLeg(leg, [], Infinity)
  if (!plain) {
    return {
      points: [leg.from, { x: leg.to.x, y: leg.from.y }, leg.to],
      cost: BLOCKED_COST,
      arrived: leg.arrives === -1 ? 0 : leg.arrives,
    }
  }
  return { ...plain, cost: plain.cost + BLOCKED_COST }
}

/** Drops repeated points and those a straight run passes through. */
function simplifyRoute(points: readonly CanvasPoint[]): CanvasPoint[] {
  "worklet"
  const result: CanvasPoint[] = []
  for (const point of points) {
    const before = result[result.length - 1]
    if (
      before &&
      Math.abs(before.x - point.x) + Math.abs(before.y - point.y) < 0.6
    ) {
      // The last of two ends in one place is the exact one.
      if (point === points[points.length - 1] && result.length > 1)
        result[result.length - 1] = point
      continue
    }
    const first = result[result.length - 2]
    if (first && before) {
      const turn =
        (before.x - first.x) * (point.y - before.y) -
        (before.y - first.y) * (point.x - before.x)
      const onward =
        (before.x - first.x) * (point.x - before.x) +
        (before.y - first.y) * (point.y - before.y)
      if (Math.abs(turn) < 0.8 && onward >= 0) result.pop()
    }
    result.push(point)
  }
  return result
}

/** A right-angled route from one side to another, round what's in the way. */
function findRoute(
  source: CanvasRouteEnd,
  target: CanvasRouteEnd,
  { obstacles = [], waypoints = [], shift = 0 }: CanvasRouteOptions = {}
): CanvasRoute {
  "worklet"
  const leaves = getDirection(source.side)
  const arrives = getDirection(target.side) ^ 1
  const out = getStep(leaves)
  const into = getStep(arrives)
  // Sides that face each other share a short gap, so neither end's straight
  // run passes the other's.
  const gap =
    leaves === arrives && waypoints.length === 0
      ? (target.x - source.x) * out.x + (target.y - source.y) * out.y
      : 0
  const most = gap > 0 ? gap / 2 : Infinity
  const sourceStub = Math.min(source.stub ?? ROUTE_STUB, most)
  const targetStub = Math.min(target.stub ?? ROUTE_STUB, most)
  const start = {
    x: source.x + out.x * sourceStub,
    y: source.y + out.y * sourceStub,
  }
  const end = {
    x: target.x - into.x * targetStub,
    y: target.y - into.y * targetStub,
  }
  const padding = Math.max(0, Math.min(ROUTE_PADDING, most - 1))
  const stops = [start, ...waypoints, end]
  const points: CanvasPoint[] = [{ x: source.x, y: source.y }]
  let cost = sourceStub + targetStub
  let going = leaves
  for (let index = 1; index < stops.length; index += 1) {
    const from = stops[index - 1]
    const to = stops[index]
    if (!from || !to) continue
    const isLast = index === stops.length - 1
    const leg = findLeg(
      {
        from,
        to,
        leaves: going,
        arrives: isLast ? arrives : -1,
        middleX: (from.x + to.x) / 2 + shift,
        middleY: (from.y + to.y) / 2 + shift,
      },
      obstacles,
      padding
    )
    for (const point of leg.points) points.push(point)
    cost += leg.cost
    going = leg.arrived
  }
  points.push({ x: target.x, y: target.y })
  return { points: simplifyRoute(points), cost }
}

/** The route as an SVG path with round bends. */
function getRoutePath(points: readonly CanvasPoint[], radius = 8): string {
  "worklet"
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return ""
  let path = `M${toTenth(first.x)} ${toTenth(first.y)}`
  for (let index = 1; index < points.length - 1; index += 1) {
    const before = points[index - 1]
    const bend = points[index]
    const after = points[index + 1]
    if (!before || !bend || !after) continue
    const inLength = Math.hypot(bend.x - before.x, bend.y - before.y) || 1
    const outLength = Math.hypot(after.x - bend.x, after.y - bend.y) || 1
    const size = Math.min(radius, inLength / 2, outLength / 2)
    if (size < 0.5) {
      path += `L${toTenth(bend.x)} ${toTenth(bend.y)}`
      continue
    }
    const inX = bend.x + ((before.x - bend.x) / inLength) * size
    const inY = bend.y + ((before.y - bend.y) / inLength) * size
    const outX = bend.x + ((after.x - bend.x) / outLength) * size
    const outY = bend.y + ((after.y - bend.y) / outLength) * size
    path += `L${toTenth(inX)} ${toTenth(inY)}Q${toTenth(bend.x)} ${toTenth(bend.y)} ${toTenth(outX)} ${toTenth(outY)}`
  }
  return `${path}L${toTenth(last.x)} ${toTenth(last.y)}`
}

/**
 * Where a route's label goes: the middle of a run that's most of it, else
 * halfway along, which stands still as a drag makes one run or another longer.
 */
function getRouteMiddle(points: readonly CanvasPoint[]): CanvasPoint {
  "worklet"
  const [first = { x: 0, y: 0 }] = points
  let total = 0
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1] ?? first
    const b = points[index] ?? a
    total += Math.hypot(b.x - a.x, b.y - a.y)
  }
  let halfway = first
  let run = 0
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1] ?? first
    const b = points[index] ?? a
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length > total / 2 + 1)
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const left = total / 2 - run
    if (left >= 0 && left <= length && length > 0)
      halfway = {
        x: a.x + ((b.x - a.x) * left) / length,
        y: a.y + ((b.y - a.y) * left) / length,
      }
    run += length
  }
  return halfway
}

type CanvasRouteRun = {
  /** The run's place in the route: between points `index` and `index + 1`. */
  index: number
  orientation: "horizontal" | "vertical"
  middle: CanvasPoint
}

/** The runs a person can drag: all but the two that leave the nodes. */
function getRouteRuns(points: readonly CanvasPoint[]): CanvasRouteRun[] {
  "worklet"
  const runs: CanvasRouteRun[] = []
  for (let index = 1; index < points.length - 2; index += 1) {
    const a = points[index]
    const b = points[index + 1]
    if (!a || !b) continue
    const isHorizontal = Math.abs(a.y - b.y) <= Math.abs(a.x - b.x)
    runs.push({
      index,
      orientation: isHorizontal ? "horizontal" : "vertical",
      middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    })
  }
  return runs
}

function getDistanceToRun(point: CanvasPoint, a: CanvasPoint, b: CanvasPoint) {
  "worklet"
  const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
  const t =
    length === 0
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) /
              length
          )
        )
  return {
    t,
    distance: Math.hypot(
      point.x - a.x - (b.x - a.x) * t,
      point.y - a.y - (b.y - a.y) * t
    ),
  }
}

/** How far along a line of straight runs a point is, as run plus share. */
function getPlaceOnRoute(points: readonly CanvasPoint[], point: CanvasPoint) {
  "worklet"
  let place = 0
  let nearest = Infinity
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1]
    const b = points[index]
    if (!a || !b) continue
    const { t, distance } = getDistanceToRun(point, a, b)
    if (distance < nearest) {
      nearest = distance
      place = index - 1 + t
    }
  }
  return place
}

/**
 * The waypoints after a run is dragged by `delta`: those on the run move with
 * it, and a run that had none gets one at its middle.
 */
function getDraggedWaypoints(
  points: readonly CanvasPoint[],
  waypoints: readonly CanvasPoint[],
  run: CanvasRouteRun,
  delta: CanvasPoint
): CanvasPoint[] {
  "worklet"
  const isHorizontal = run.orientation === "horizontal"
  const move = (point: CanvasPoint) =>
    isHorizontal
      ? { x: point.x, y: toTenth(point.y + delta.y) }
      : { x: toTenth(point.x + delta.x), y: point.y }
  const a = points[run.index]
  const b = points[run.index + 1]
  if (!a || !b) return [...waypoints]
  let hasMoved = false
  const next = waypoints.map((point) => {
    if (getDistanceToRun(point, a, b).distance > 1) return point
    hasMoved = true
    return move(point)
  })
  if (hasMoved) return next
  const place = run.index + 0.5
  const at = waypoints.filter(
    (point) => getPlaceOnRoute(points, point) < place
  ).length
  next.splice(at, 0, move(run.middle))
  return next
}

export {
  findRoute,
  getDistanceToRun,
  getDraggedWaypoints,
  getPlaceOnRoute,
  getRouteMiddle,
  getRoutePath,
  getRouteRuns,
  ROUTE_PADDING,
  ROUTE_STUB,
  simplifyRoute,
  type CanvasRoute,
  type CanvasRouteEnd,
  type CanvasRouteOptions,
  type CanvasRouteRun,
}
