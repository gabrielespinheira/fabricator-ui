// Which nodes of a large canvas are measured first. A node's size comes from
// drawing it, so a canvas of a thousand nodes that opens on a view of its own
// would draw them all to show forty. Here the ones in the view go first, with
// what their lines depend on, and each of the others has a guess to be left
// out by until its turn comes.

import { type CanvasSide } from "./canvas-geometry"
import {
  type CanvasKitRegistry,
  getKindPorts,
  getKindSize,
} from "./canvas-kit-model"
import {
  type CanvasEdge,
  type CanvasHandleKind,
  type CanvasNode,
  type CanvasRect,
  type CanvasSize,
  getAbsolutePosition,
  indexNodes,
} from "./canvas-model"
import { isOverlapping } from "./canvas-viewport"

/** A node no kind and no neighbour says anything about. */
const LIKELY_SIZE: CanvasSize = { width: 220, height: 64 }
/** How far out of the view, on the screen, still counts as in it. */
const REACH = 100
/** How far a line may leave the box around its two ends to get round a node. */
const LINE_ROOM = 40

type GuessedHandle = {
  id: string | null
  type: CanvasHandleKind
  position: CanvasSide
  x: number
  y: number
  width: number
  height: number
}

/** What the first measured node of each kind came to. */
function getKnownSizes(nodes: readonly CanvasNode[]) {
  const sizes = new Map<string, Partial<CanvasSize>>()
  for (const { type = "default", measured } of nodes)
    if (measured?.width && !sizes.has(type)) sizes.set(type, measured)
  return sizes
}

/** A node's size as far as anyone can say before it's drawn. */
function getLikelySize(
  node: CanvasNode,
  kit: Pick<CanvasKitRegistry, "nodes">,
  known: ReadonlyMap<string, Partial<CanvasSize>>
): CanvasSize {
  const type = node.type ?? "default"
  const own = { ...node.measured }
  const kind = getKindSize(kit.nodes.get(type), node.data)
  const alike = known.get(type)
  const pick = (side: "width" | "height") =>
    own[side] ?? node[side] ?? kind[side] ?? alike?.[side] ?? LIKELY_SIZE[side]
  return { width: pick("width"), height: pick("height") }
}

/** A node's ports in the middle of their sides, for the same reason. */
function getLikelyHandles(
  node: CanvasNode,
  kit: Pick<CanvasKitRegistry, "nodes">,
  { width, height }: CanvasSize
): GuessedHandle[] {
  const at = {
    left: { x: 0, y: height / 2 },
    right: { x: width, y: height / 2 },
    top: { x: width / 2, y: 0 },
    bottom: { x: width / 2, y: height },
  }
  const place = (
    id: string | null,
    type: CanvasHandleKind,
    position: CanvasSide = type === "source" ? "right" : "left"
  ) => ({ id, type, position, ...at[position], width: 1, height: 1 })
  const ports = getKindPorts(kit.nodes.get(node.type ?? "default"), node.data)
  return ports.length > 0
    ? ports.map(({ id, kind, side }) => place(id ?? null, kind, side))
    : [place(null, "source"), place(null, "target")]
}

const grow = ({ x, y, width, height }: CanvasRect, by: number) => ({
  x: x - by,
  y: y - by,
  width: width + by * 2,
  height: height + by * 2,
})

function join(a: CanvasRect, b: CanvasRect): CanvasRect {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  }
}

/** Every shown node's box, by its real size or its likely one. */
function getLikelyBoxes(
  nodes: readonly CanvasNode[],
  kit: Pick<CanvasKitRegistry, "nodes">
) {
  const nodesById = indexNodes(nodes)
  const known = getKnownSizes(nodes)
  const boxes = new Map<string, CanvasRect>()
  for (const node of nodes)
    if (!node.hidden)
      boxes.set(node.id, {
        ...getAbsolutePosition(node, nodesById),
        ...getLikelySize(node, kit, known),
      })
  return boxes
}

/**
 * The nodes a view needs measured: those in it, both ends of each line that
 * crosses it, since a line starts at its port, and whatever a line that goes
 * round nodes has to go round.
 */
function getNodesInReach(
  boxes: ReadonlyMap<string, CanvasRect>,
  edges: readonly CanvasEdge[],
  view: CanvasRect,
  zoom: number,
  isRouted: (edge: CanvasEdge) => boolean
): Set<string> {
  const reach = grow(view, REACH / zoom)
  const ids = new Set<string>()
  const areas = [reach]
  for (const edge of edges) {
    const source = boxes.get(edge.source)
    const target = boxes.get(edge.target)
    if (edge.hidden || !source || !target) continue
    const area = grow(join(source, target), LINE_ROOM)
    if (!isOverlapping(area, reach)) continue
    ids.add(edge.source).add(edge.target)
    if (isRouted(edge)) areas.push(area)
  }
  for (const [id, box] of boxes)
    if (!ids.has(id) && areas.some((area) => isOverlapping(box, area)))
      ids.add(id)
  return ids
}

/** Ids from the nearest to the middle of the view outwards. */
function sortByDistance(
  ids: readonly string[],
  boxes: ReadonlyMap<string, CanvasRect>,
  view: CanvasRect
) {
  const x = view.x + view.width / 2
  const y = view.y + view.height / 2
  const getDistance = (id: string) => {
    const box = boxes.get(id)
    return box
      ? Math.hypot(box.x + box.width / 2 - x, box.y + box.height / 2 - y)
      : Infinity
  }
  return ids
    .map((id) => ({ id, distance: getDistance(id) }))
    .sort((a, b) => a.distance - b.distance)
    .map(({ id }) => id)
}

export {
  getKnownSizes,
  getLikelyBoxes,
  getLikelyHandles,
  getLikelySize,
  getNodesInReach,
  sortByDistance,
}
