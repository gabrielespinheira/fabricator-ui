// Lining up a drag. Each move an engine reports goes through here before it
// reaches the graph, the drop included, so what the guides showed is what's
// kept: the nodes dragged together shift as one box, onto the edges and
// centres of their neighbours or onto the grid.

import {
  type CanvasDragBox,
  type CanvasGuide,
  getDragShift,
  indexCanvasGuides,
} from "./canvas-guides"
import {
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasPosition,
  type CanvasRect,
  getAbsolutePosition,
  getDescendantIds,
  getNodeRect,
  getNodeSize,
  indexNodes,
} from "./canvas-model"
import { isOverlapping } from "./canvas-viewport"

/** How near a line pulls, in screen pixels, so it's the same at every zoom. */
const CANVAS_PULL = 6

type CanvasDragSnapOptions = {
  nodes: readonly CanvasNode[]
  zoom: number
  /** What the frame shows. Nodes further off than a screen don't pull. */
  view: CanvasRect | null
  /** The grid's step, or 0 to move freely. */
  grid: number
  /** How far the pointer went before the engine took it for a drag. */
  lead?: CanvasPosition
  hasGuides: boolean
}

type CanvasDragSnap = {
  /** The moves lined up, and the lines that show what with. */
  snap<TNode extends CanvasNode>(
    changes: CanvasNodeChange<TNode>[],
    options: CanvasDragSnapOptions
  ): { changes: CanvasNodeChange<TNode>[]; guides: CanvasGuide[] }
  end(): void
}

type Neighbours = {
  /** The nodes being dragged, which don't pull on themselves. */
  key: string
  area: CanvasRect | null
  index: ReturnType<typeof indexCanvasGuides>
}

function isInside(inner: CanvasRect, outer: CanvasRect) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

/** The view with a screen's room on every side. */
function getArea(view: CanvasRect): CanvasRect {
  return {
    x: view.x - view.width,
    y: view.y - view.height,
    width: view.width * 3,
    height: view.height * 3,
  }
}

/** Adding a shift can leave a whole number a hair off. */
function tidy(value: number) {
  const whole = Math.round(value)
  return Math.abs(value - whole) < 1e-6 ? whole : value
}

function createDragSnap(): CanvasDragSnap {
  let neighbours: Neighbours | null = null

  /** What the drag lines up with, gathered once: only what's dragged moves. */
  function getNeighbours(
    ids: readonly string[],
    { nodes, view }: CanvasDragSnapOptions,
    nodesById: ReadonlyMap<string, CanvasNode>
  ) {
    const key = ids.join("\n")
    const { area } = neighbours ?? {}
    if (
      neighbours?.key === key &&
      (!view || (area !== null && area !== undefined && isInside(view, area)))
    )
      return neighbours.index
    const moving = getDescendantIds(nodes, ids)
    for (const id of ids) moving.add(id)
    const near = view ? getArea(view) : null
    const rects = nodes.flatMap((node) => {
      if (node.hidden || moving.has(node.id)) return []
      const rect = getNodeRect(node, nodesById)
      return near && !isOverlapping(near, rect) ? [] : [rect]
    })
    const index = indexCanvasGuides(rects)
    neighbours = { key, area: near, index }
    return index
  }

  return {
    snap: (changes, options) => {
      const nodesById = indexNodes(options.nodes)
      const { lead = { x: 0, y: 0 } } = options
      const boxes = new Map<string, CanvasDragBox>()
      for (const change of changes) {
        if (change.type !== "position" || !change.position) continue
        const node = nodesById.get(change.id)
        // Without it, this is a move made in code.
        if (!node || change.dragging === undefined) continue
        const parent = node.parentId ? nodesById.get(node.parentId) : undefined
        const origin = parent
          ? getAbsolutePosition(parent, nodesById)
          : { x: 0, y: 0 }
        boxes.set(change.id, {
          x: origin.x + change.position.x + lead.x,
          y: origin.y + change.position.y + lead.y,
          ...getNodeSize(node),
          within:
            parent && node.extent === "parent"
              ? { ...origin, ...getNodeSize(parent) }
              : undefined,
        })
      }
      if (boxes.size === 0) return { changes, guides: [] }

      const { shift, guides } = getDragShift(
        [...boxes.values()],
        options.hasGuides
          ? getNeighbours([...boxes.keys()], options, nodesById)
          : [],
        { threshold: CANVAS_PULL / options.zoom, grid: options.grid }
      )
      return {
        guides,
        changes: changes.map((change) => {
          if (change.type !== "position" || !change.position) return change
          if (!boxes.has(change.id)) return change
          const { x, y } = change.position
          return {
            ...change,
            position: {
              x: tidy(x + lead.x + shift.x),
              y: tidy(y + lead.y + shift.y),
            },
          }
        }),
      }
    },
    end: () => {
      neighbours = null
    },
  }
}

export {
  CANVAS_PULL,
  createDragSnap,
  type CanvasDragSnap,
  type CanvasDragSnapOptions,
}
