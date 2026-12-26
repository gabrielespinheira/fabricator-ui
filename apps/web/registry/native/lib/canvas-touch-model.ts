// What a finger lands on. The native Canvas has one gesture for the whole
// surface, which decides on the UI thread what a press is for: a handle, a
// corner to resize by, a node, or the canvas under them. So the graph is kept
// there as a plain list, and these functions, all worklets, read it.

import { type CanvasEdgeAnchor } from "@/registry/fabricator/shared/lib/canvas-edge-model"
import {
  type CanvasPoint,
  type CanvasSide,
} from "@/registry/fabricator/shared/lib/canvas-geometry"
import {
  type CanvasHandleKind,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
} from "@/registry/fabricator/shared/lib/canvas-model"
import {
  type CanvasPolygon,
  isInsideOutline,
} from "@/registry/fabricator/shared/lib/canvas-outline"

/** A handle's centre, counted from its node's corner. */
type CanvasTouchHandle = CanvasPosition & {
  id: string | null
  kind: CanvasHandleKind
  side: CanvasSide
  isTwoSided?: boolean
  /** One of a shape's sides, which only shows once the shape is selected. */
  isSide?: boolean
}

type CanvasResizeRule = {
  minWidth: number
  minHeight: number
  isProportional: boolean
}

type CanvasTouchNode = CanvasSize & {
  id: string
  parentId: string | null
  /** Where it's drawn right now, which a drag moves without telling React. */
  place: { get(): CanvasPosition; set(next: CanvasPosition): void }
  /** Its edge when it isn't a box, from its own corner. */
  polygon: CanvasPolygon | null
  center?: CanvasPoint
  /** A drawn line, such as a pen's: only what's near it counts as pressed. */
  stroke?: { points: readonly CanvasPoint[]; reach: number }
  /** An open group: lines run through it and a line's end falls through it. */
  isOpen: boolean
  isMovable: boolean
  isSelected: boolean
  isConnectable: boolean
  /** A line meets it anywhere on its edge. */
  isOutlined: boolean
  /** It can't leave its group. */
  isHeld: boolean
  resize: CanvasResizeRule | null
  /** The part of it that's picked, which a drag from there moves instead. */
  held: CanvasRect | null
  /** It has parts a tap picks, so its handles wait until it's selected. */
  hasParts: boolean
  handles: readonly CanvasTouchHandle[]
}

/** Which corner of a node, as the way it lies from the middle. */
type CanvasCorner = { x: -1 | 1; y: -1 | 1 }

/** Points on screen a press may miss a handle by, on its node and off it. */
const HANDLE_REACH = { on: 14, off: 24 }
/** And a corner. */
const CORNER_REACH = { on: 12, off: 22 }
/** A node this near a press is what was meant. */
const NODE_REACH = 8
/** How near a handle a line's end has to come to join it. */
const TARGET_REACH = 28
/** How much of the view a node fills when a finger on it pans, not moves it. */
const FILLING = 0.25

function getBox({ place, width, height }: CanvasTouchNode): CanvasRect {
  "worklet"
  const { x, y } = place.get()
  return { x, y, width, height }
}

function isInBox(point: CanvasPosition, box: CanvasRect, room = 0) {
  "worklet"
  return (
    point.x >= box.x - room &&
    point.y >= box.y - room &&
    point.x <= box.x + box.width + room &&
    point.y <= box.y + box.height + room
  )
}

/** How far a point is from a run between two others. */
function getRunDistance(point: CanvasPoint, a: CanvasPoint, b: CanvasPoint) {
  "worklet"
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  const along =
    length === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length)
        )
  return Math.hypot(point.x - a.x - along * dx, point.y - a.y - along * dy)
}

/** How far a point is from a line of several runs. */
function getLineDistance(point: CanvasPoint, points: readonly CanvasPoint[]) {
  "worklet"
  let least = Infinity
  for (let index = 0; index < points.length; index += 1) {
    const from = points[index]
    if (!from) continue
    const to = points[index + 1] ?? from
    least = Math.min(least, getRunDistance(point, from, to))
  }
  return least
}

function isOnNode(node: CanvasTouchNode, point: CanvasPosition, room: number) {
  "worklet"
  const box = getBox(node)
  if (node.stroke) {
    const { points, reach } = node.stroke
    if (!isInBox(point, box, reach + room)) return false
    const own = { x: point.x - box.x, y: point.y - box.y }
    return getLineDistance(own, points) <= reach + room
  }
  if (!isInBox(point, box, room)) return false
  // Near a shape's box is near enough; on it, only the shape itself counts.
  return room > 0 || !node.polygon || isInsideOutline(node.polygon, box, point)
}

/**
 * The place in the list of the topmost node under a point, or -1. The list
 * has the topmost first. A near miss counts for anything but an open group.
 */
function findNodeAt(
  nodes: readonly CanvasTouchNode[],
  point: CanvasPosition,
  zoom: number
): number {
  "worklet"
  const under = nodes.findIndex((node) => isOnNode(node, point, 0))
  if (under >= 0 && !nodes[under]?.isOpen) return under
  const near = nodes.findIndex(
    (node) => !node.isOpen && isOnNode(node, point, NODE_REACH / zoom)
  )
  return near >= 0 ? near : under
}

/** The handle a press means, or null: the nearest of those not covered. */
function findHandleAt(
  nodes: readonly CanvasTouchNode[],
  point: CanvasPosition,
  zoom: number
): { node: CanvasTouchNode; handle: CanvasTouchHandle } | null {
  "worklet"
  const top = findNodeAt(nodes, point, zoom)
  const isCovered = top >= 0 && !nodes[top]?.isOpen
  let best: { node: CanvasTouchNode; handle: CanvasTouchHandle } | null = null
  let least = Infinity
  for (let index = 0; index < nodes.length; index += 1) {
    if (isCovered && index > top) break
    const node = nodes[index]
    if (!node?.isConnectable || node.handles.length === 0) continue
    if (node.hasParts && !node.isSelected) continue
    const box = getBox(node)
    if (!isInBox(point, box, HANDLE_REACH.off / zoom)) continue
    // On a small node most of it stays free to drag it by.
    const reach = isInBox(point, box)
      ? Math.min(HANDLE_REACH.on, (Math.min(box.width, 400) * zoom) / 6)
      : HANDLE_REACH.off
    for (const handle of node.handles) {
      if (handle.isSide && !node.isSelected) continue
      const distance =
        Math.hypot(point.x - box.x - handle.x, point.y - box.y - handle.y) *
        zoom
      if (distance > reach || distance >= least) continue
      least = distance
      best = { node, handle }
    }
  }
  return best
}

/** The corner of a selected node a press means, or null. */
function findCornerAt(
  nodes: readonly CanvasTouchNode[],
  point: CanvasPosition,
  zoom: number
): { node: CanvasTouchNode; corner: CanvasCorner } | null {
  "worklet"
  for (const node of nodes) {
    if (!node.resize || !node.isSelected) continue
    const box = getBox(node)
    const reach =
      (isInBox(point, box) ? CORNER_REACH.on : CORNER_REACH.off) / zoom
    const isRight = point.x > box.x + box.width / 2
    const isBottom = point.y > box.y + box.height / 2
    const distance = Math.hypot(
      point.x - box.x - (isRight ? box.width : 0),
      point.y - box.y - (isBottom ? box.height : 0)
    )
    if (distance <= reach)
      return { node, corner: { x: isRight ? 1 : -1, y: isBottom ? 1 : -1 } }
  }
  return null
}

/** A node's box after a corner has been dragged, no smaller than it may get. */
function getResizedBox(
  box: CanvasRect,
  corner: CanvasCorner,
  delta: CanvasPosition,
  { minWidth, minHeight, isProportional }: CanvasResizeRule
): CanvasRect {
  "worklet"
  let width = Math.max(minWidth, box.width + delta.x * corner.x)
  let height = Math.max(minHeight, box.height + delta.y * corner.y)
  if (isProportional && box.width > 0 && box.height > 0) {
    const scale = Math.max(width / box.width, height / box.height)
    width = box.width * scale
    height = box.height * scale
  }
  width = Math.round(width)
  height = Math.round(height)
  return {
    x: corner.x === 1 ? box.x : box.x + box.width - width,
    y: corner.y === 1 ? box.y : box.y + box.height - height,
    width,
    height,
  }
}

/**
 * Whether a node that isn't selected fills the view, such as a phone's screen
 * on a phone. Moving it would leave no room to pan in; once selected, it moves.
 */
function isFillingView(node: CanvasTouchNode, zoom: number, frame: CanvasSize) {
  "worklet"
  return (
    !node.isSelected &&
    node.width * node.height * zoom * zoom >
      frame.width * frame.height * FILLING
  )
}

/** The nodes a drag on one moves: all that's selected, or it alone. */
function getDragRoots(
  nodes: readonly CanvasTouchNode[],
  pressed: CanvasTouchNode
): string[] {
  "worklet"
  if (!pressed.isSelected) return [pressed.id]
  const picked = new Map<string, CanvasTouchNode>()
  for (const node of nodes)
    if (node.isSelected && node.isMovable) picked.set(node.id, node)
  const parents = new Map<string, string | null>()
  for (const { id, parentId } of nodes) parents.set(id, parentId)
  const isCarried = (id: string) => {
    let parentId = parents.get(id)
    // No deeper than there are nodes, should two hold each other.
    for (let steps = 0; parentId && steps < nodes.length; steps += 1) {
      if (picked.has(parentId)) return true
      parentId = parents.get(parentId)
    }
    return false
  }
  return Array.from(picked.keys()).filter((id) => !isCarried(id))
}

/** Every node that moves with those, whatever they hold included. */
function getCarriedIds(
  nodes: readonly Pick<CanvasTouchNode, "id" | "parentId">[],
  roots: readonly string[]
): string[] {
  "worklet"
  const parents = new Map<string, string | null>()
  for (const { id, parentId } of nodes) parents.set(id, parentId)
  const rootIds = new Set(roots)
  return nodes
    .filter(({ id }) => {
      let at: string | null | undefined = id
      for (let steps = 0; at && steps <= nodes.length; steps += 1) {
        if (rootIds.has(at)) return true
        at = parents.get(at)
      }
      return false
    })
    .map(({ id }) => id)
}

/** What a line joins at a node: the handle it names, or its edge. */
function getTouchAnchor(
  node: CanvasTouchNode,
  kind: CanvasHandleKind,
  handleId: string | null | undefined
): CanvasEdgeAnchor {
  "worklet"
  const box = getBox(node)
  const own = node.handles.filter(
    (handle) => handle.kind === kind && !handle.isSide
  )
  const named = handleId ? own.find(({ id }) => id === handleId) : undefined
  if (node.isOutlined && !named)
    return {
      box,
      polygon: node.polygon,
      center: node.center,
      // A side takes lines both ways.
      side:
        node.handles.find(({ id, isSide }) => isSide && id === handleId)
          ?.side ?? null,
    }
  const found = handleId ? named : own[0]
  if (!found) return { box, handle: null }
  return {
    box,
    handle: { x: box.x + found.x, y: box.y + found.y, side: found.side },
    isTwoSided: found.isTwoSided,
  }
}

/** Somewhere the line being drawn could end. */
type CanvasLineTarget = {
  nodeId: string
  handleId: string | null
  kind: CanvasHandleKind
  /** Where the handle is, from its node's corner; none for the whole node. */
  point: CanvasPosition | null
}

/** The place in the list of what a line let go here would join, or -1. */
function findLineTarget(
  targets: readonly CanvasLineTarget[],
  nodes: readonly CanvasTouchNode[],
  point: CanvasPosition,
  zoom: number
): number {
  "worklet"
  const over = nodes[findNodeAt(nodes, point, zoom)]
  const body = over && !over.isOpen ? over.id : null
  const byId = new Map<string, CanvasTouchNode>()
  for (const node of nodes) byId.set(node.id, node)
  let nearest = -1
  let least = Infinity
  for (let index = 0; index < targets.length; index += 1) {
    const target = targets[index]
    const node = target && byId.get(target.nodeId)
    if (!target?.point || !node) continue
    // A handle under another node is out of sight.
    if (body !== null && body !== target.nodeId) continue
    const { x, y } = node.place.get()
    const distance =
      Math.hypot(point.x - x - target.point.x, point.y - y - target.point.y) *
      zoom
    if (distance > TARGET_REACH || distance >= least) continue
    least = distance
    nearest = index
  }
  if (nearest >= 0 || body === null) return nearest
  return targets.findIndex(
    ({ nodeId, point: at }) => at === null && nodeId === body
  )
}

/**
 * How far to move a pin out from under a sheet: all of what's covered, but
 * never past the canvas's own edge. A canvas low on the screen, with the
 * keyboard up, has no part in sight to bring it to, and would be left empty
 * once the sheet goes.
 */
function getPinShift(covered: number, room: number) {
  return Math.max(0, Math.min(covered, room))
}

export {
  findCornerAt,
  findHandleAt,
  findLineTarget,
  findNodeAt,
  getBox,
  getCarriedIds,
  getDragRoots,
  getLineDistance,
  getPinShift,
  getResizedBox,
  getTouchAnchor,
  isFillingView,
  isInBox,
  type CanvasCorner,
  type CanvasLineTarget,
  type CanvasResizeRule,
  type CanvasTouchHandle,
  type CanvasTouchNode,
}
