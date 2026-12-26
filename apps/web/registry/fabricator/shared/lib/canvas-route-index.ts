// Which lines to work out again, and how long to spend on it. A line that
// goes round nodes depends on every node it might meet, so without this each
// change to any node would redraw them all. Here a line hears back only when
// something lands in its way or leaves it, and looking for a way round stops
// when a frame has no time left for it.

import {
  type CanvasEdgeAnchor,
  type CanvasEdgeDrawing,
  type CanvasEdgeDrawingOptions,
  getEdgeDrawing,
} from "./canvas-edge-model"
import { type CanvasPosition, type CanvasRect } from "./canvas-model"
import { ROUTE_PADDING } from "./canvas-routing"

type CanvasRouteEndpoint = { id: string; anchor: CanvasEdgeAnchor }

type CanvasRouteDrawOptions = Omit<
  CanvasEdgeDrawingOptions,
  "obstacles" | "isQuick"
>

type Drawn = {
  version: number
  source: CanvasRouteEndpoint
  target: CanvasRouteEndpoint
  options: CanvasRouteDrawOptions
  drawing: CanvasEdgeDrawing
}

type CanvasRouteIndex = {
  /**
   * Takes the boxes lines go round. While a node moves, the rest of the
   * canvas stays drawn around where it was; its own lines follow it, and the
   * others are worked out when it lands.
   */
  update(
    boxes: ReadonlyMap<string, CanvasRect>,
    moving?: ReadonlySet<string>
  ): void
  /** The line as it's drawn now; the same object until something changes it. */
  draw(
    id: string,
    source: CanvasRouteEndpoint,
    target: CanvasRouteEndpoint,
    options: CanvasRouteDrawOptions
  ): CanvasEdgeDrawing
  /** Its waypoints without those that no longer bend it, once a drag ends. */
  prune(
    source: CanvasRouteEndpoint,
    target: CanvasRouteEndpoint,
    options: CanvasRouteDrawOptions
  ): CanvasPosition[]
  /** Calls back when an edge has to be drawn again. */
  subscribe(id: string, listener: () => void): () => void
  getVersion(id: string): number
}

type CanvasRouteIndexOptions = {
  now?: () => number
  /** Runs something before the next frame draws. */
  schedule?: (run: () => void) => void
}

/** Milliseconds of searching a frame has room for while something moves. */
const MOVING_BUDGET = 6
/** What the first draw may take, so most canvases open with every line done. */
const FIRST_BUDGET = 100
/** What each frame after it may take, until the rest are done. */
const NEXT_BUDGET = 10

const NOTHING: ReadonlySet<string> = new Set()

function isSameBox(a: CanvasRect | undefined, b: CanvasRect | undefined) {
  return (
    a === b ||
    (a !== undefined &&
      b !== undefined &&
      a.x === b.x &&
      a.y === b.y &&
      a.width === b.width &&
      a.height === b.height)
  )
}

function isSameEndpoint(a: CanvasRouteEndpoint, b: CanvasRouteEndpoint) {
  const own = a.anchor
  const other = b.anchor
  return (
    a.id === b.id &&
    isSameBox(own.box, other.box) &&
    own.polygon === other.polygon &&
    own.side === other.side &&
    own.handle?.x === other.handle?.x &&
    own.handle?.y === other.handle?.y &&
    own.handle?.side === other.handle?.side
  )
}

function isSameOptions(a: CanvasRouteDrawOptions, b: CanvasRouteDrawOptions) {
  return (
    a.type === b.type &&
    a.waypoints === b.waypoints &&
    a.startMarker === b.startMarker &&
    a.endMarker === b.endMarker &&
    a.lane === b.lane
  )
}

/** The part of the canvas where a node could change how a line runs. */
function getReach(
  boxes: readonly CanvasRect[],
  points: readonly { x: number; y: number }[]
): CanvasRect {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const { x, y } of points) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  for (const box of boxes) {
    left = Math.min(left, box.x)
    top = Math.min(top, box.y)
    right = Math.max(right, box.x + box.width)
    bottom = Math.max(bottom, box.y + box.height)
  }
  const room = ROUTE_PADDING + 2
  return {
    x: left - room,
    y: top - room,
    width: right - left + 2 * room,
    height: bottom - top + 2 * room,
  }
}

function isMeeting(a: CanvasRect, b: CanvasRect) {
  return (
    a.x <= b.x + b.width &&
    b.x <= a.x + a.width &&
    a.y <= b.y + b.height &&
    b.y <= a.y + a.height
  )
}

function scheduleFrame(run: () => void) {
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(run)
  else setTimeout(run, 0)
}

function createRouteIndex({
  now = () => performance.now(),
  schedule = scheduleFrame,
}: CanvasRouteIndexOptions = {}): CanvasRouteIndex {
  let settled = new Map<string, CanvasRect>()
  let moving = NOTHING
  /** What stands still, as the router takes it. */
  let still: CanvasRect[] | null = null

  const reaches = new Map<string, CanvasRect>()
  const versions = new Map<string, number>()
  const listeners = new Map<string, Set<() => void>>()
  const drawn = new Map<string, Drawn>()
  /** Lines drawn without a search, for lack of time. */
  const unfinished = new Set<string>()

  let spent = 0
  let budget = FIRST_BUDGET
  let isCounting = false
  /** Once a drag has run out of time, its lines stay simple until it ends. */
  let isTooSlow = false

  function bump(ids: Iterable<string>) {
    for (const id of ids) {
      versions.set(id, (versions.get(id) ?? 0) + 1)
      for (const listener of [...(listeners.get(id) ?? [])]) listener()
    }
  }

  function startCounting() {
    if (isCounting) return
    isCounting = true
    schedule(() => {
      isCounting = false
      spent = 0
      budget = NEXT_BUDGET
      if (moving.size > 0 || unfinished.size === 0) return
      const waiting = [...unfinished]
      unfinished.clear()
      bump(waiting)
    })
  }

  function getObstacles(
    source: CanvasRouteEndpoint,
    target: CanvasRouteEndpoint
  ): CanvasRect[] {
    still ??= [...settled].flatMap(([id, box]) => (moving.has(id) ? [] : [box]))
    // The two ends as they are right now: one may be moving, and a group
    // stands in no one's way but its own lines'.
    return [...still, source.anchor.box, target.anchor.box]
  }

  function drawNow(
    id: string,
    source: CanvasRouteEndpoint,
    target: CanvasRouteEndpoint,
    options: CanvasRouteDrawOptions
  ): CanvasEdgeDrawing {
    if (options.type !== "orthogonal") {
      reaches.delete(id)
      unfinished.delete(id)
      return getEdgeDrawing(source.anchor, target.anchor, options)
    }
    const isMoving = moving.size > 0
    const limit = isMoving ? Math.min(budget, MOVING_BUDGET) : budget
    const isQuick = isMoving ? isTooSlow : spent >= limit
    startCounting()
    const started = now()
    const drawing = getEdgeDrawing(source.anchor, target.anchor, {
      ...options,
      obstacles: isQuick ? [] : getObstacles(source, target),
      isQuick,
    })
    if (!isQuick) spent += now() - started
    if (isMoving && spent > limit) isTooSlow = true
    // Drawn mid-move, it knows nothing of where the node will land.
    if (isQuick || isMoving) unfinished.add(id)
    else unfinished.delete(id)
    reaches.set(
      id,
      getReach([source.anchor.box, target.anchor.box], drawing.points)
    )
    return drawing
  }

  return {
    update: (boxes, nextMoving = NOTHING) => {
      const changed: CanvasRect[] = []
      const next = new Map<string, CanvasRect>()
      for (const [id, box] of boxes) {
        const before = settled.get(id)
        if (nextMoving.has(id)) {
          if (before) next.set(id, before)
          continue
        }
        next.set(id, box)
        if (isSameBox(before, box)) continue
        if (before) changed.push(before)
        changed.push(box)
      }
      for (const [id, before] of settled)
        if (!boxes.has(id)) changed.push(before)

      const isLanding = moving.size > 0 && nextMoving.size === 0
      if (changed.length > 0 || moving !== nextMoving) still = null
      settled = next
      moving = nextMoving
      if (isLanding) {
        isTooSlow = false
        spent = 0
        budget = FIRST_BUDGET
      }
      if (changed.length === 0 && !(isLanding && unfinished.size > 0)) return
      const stale = new Set(isLanding ? unfinished : NOTHING)
      if (isLanding) unfinished.clear()
      for (const [id, reach] of reaches)
        if (changed.some((box) => isMeeting(reach, box))) stale.add(id)
      bump(stale)
    },

    draw: (id, source, target, options) => {
      const version = versions.get(id) ?? 0
      const before = drawn.get(id)
      if (
        before?.version === version &&
        isSameEndpoint(before.source, source) &&
        isSameEndpoint(before.target, target) &&
        isSameOptions(before.options, options)
      )
        return before.drawing
      const drawing = drawNow(id, source, target, options)
      drawn.set(id, { version, source, target, options, drawing })
      return drawing
    },

    prune: (source, target, options) => {
      const obstacles = getObstacles(source, target)
      const getPath = (waypoints: readonly CanvasPosition[]) =>
        getEdgeDrawing(source.anchor, target.anchor, {
          ...options,
          waypoints,
          obstacles,
        }).path
      let kept = [...(options.waypoints ?? [])]
      let path = getPath(kept)
      for (let index = kept.length - 1; index >= 0; index -= 1) {
        const without = kept.filter((_, other) => other !== index)
        const next = getPath(without)
        if (next !== path) continue
        kept = without
        path = next
      }
      return kept
    },

    subscribe: (id, listener) => {
      const own = listeners.get(id) ?? new Set()
      own.add(listener)
      listeners.set(id, own)
      return () => {
        own.delete(listener)
        // React may take it away and put it straight back.
        queueMicrotask(() => {
          if (own.size > 0 || listeners.get(id) !== own) return
          listeners.delete(id)
          versions.delete(id)
          reaches.delete(id)
          unfinished.delete(id)
          drawn.delete(id)
        })
      }
    },
    getVersion: (id) => versions.get(id) ?? 0,
  }
}

export {
  createRouteIndex,
  FIRST_BUDGET,
  MOVING_BUDGET,
  type CanvasRouteDrawOptions,
  type CanvasRouteEndpoint,
  type CanvasRouteIndex,
}
