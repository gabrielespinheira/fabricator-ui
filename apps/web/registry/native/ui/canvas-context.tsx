// What every Canvas part reads: the nearest canvas's controller and, inside a
// node, that node. The same as the website's, plus how close the view is, which
// a web part reads from a `data-lod` further up.
import * as React from "react"

import {
  type CanvasController,
  type CanvasDraftMark,
  type CanvasMode,
  type CanvasStore,
} from "@/registry/fabricator/shared/lib/canvas-controller"
import { type CanvasLibraryEntry } from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  CANVAS_LABELS,
  type CanvasLabels,
} from "@/registry/fabricator/shared/lib/canvas-labels"
import {
  type CanvasNode,
  type CanvasNodeResult,
  type CanvasNodeStatus,
  type CanvasViewport,
} from "@/registry/fabricator/shared/lib/canvas-model"
import { type CanvasLevelOfDetail } from "@/registry/fabricator/shared/lib/canvas-viewport"
import { useTracked } from "@/registry/fabricator/shared/lib/tracked-store"

/** The store of the nearest canvas. It never changes, so reading it is free. */
const CanvasContext = React.createContext<CanvasStore<CanvasController> | null>(
  null
)

class CanvasContextError extends Error {
  constructor(
    part: string,
    message = `${part} must be inside a <Canvas>, or be given one with \`controller\`.`
  ) {
    super(message)
    this.name = "CanvasContextError"
  }
}

/** The controller given, else the nearest canvas's. */
function useCanvasContext(
  part: string,
  controller?: CanvasController
): CanvasController {
  const nearest = React.useContext(CanvasContext)
  const store = controller?.store ?? nearest
  if (!store) throw new CanvasContextError(part)
  return useTracked(store)
}

/**
 * The nearest Canvas's controller: its nodes, edges, selection and history,
 * and every method. A component that calls it renders again only when a field
 * it has read changes.
 */
function useCanvas(controller?: CanvasController) {
  return useCanvasContext("useCanvas", controller)
}

const START: CanvasViewport = { x: 0, y: 0, zoom: 1 }

/** The current pan and zoom; renders again on every move. */
function useCanvasViewport(controller?: CanvasController): CanvasViewport {
  const { api } = useCanvasContext("useCanvasViewport", controller)
  const last = React.useRef(START)
  const getSnapshot = () => {
    const next = api.getViewport()
    const { x, y, zoom } = last.current
    if (next.x !== x || next.y !== y || next.zoom !== zoom) last.current = next
    return last.current
  }
  return React.useSyncExternalStore(
    api.subscribeToViewport,
    getSnapshot,
    () => START
  )
}

/** How much a node has room to show at the zoom the view settled on. */
const CanvasLevelContext = React.createContext<CanvasLevelOfDetail>("full")

function useCanvasLevel() {
  return React.useContext(CanvasLevelContext)
}

/**
 * Whether the canvas is too narrow for its bars to hold everything, as on a
 * phone or beside an open panel. The website asks a container query instead.
 */
const CanvasNarrowContext = React.createContext(false)

function useIsNarrow() {
  return React.useContext(CanvasNarrowContext)
}

type CanvasNodeState = {
  id: string
  /** What it's called, for screen readers and menus. */
  name: string
  /** Its connections and state, in words. */
  description: string
  status?: CanvasNodeStatus
  /** What the last run left on it. */
  result?: CanvasNodeResult
  color?: CanvasNode["color"]
  invalid?: string
  isSelected: boolean
  isDragging: boolean
  isPending: boolean
  isConnectable: boolean
  isLocked: boolean
  isCollapsed: boolean
  /** Someone gave it a width; its content decides otherwise. */
  isSized: boolean
  /** The nodes being dragged would go into it. */
  isReceiving: boolean
  /** What a proposal would do to it. */
  mark?: CanvasDraftMark
  /** Whether it belongs to the proposed change being looked at. */
  isCurrent?: boolean
  /** Ports an edge plugs into, by `getPortKey`, so they show as connected. */
  connectedPorts: ReadonlySet<string>
}

const CanvasNodeContext = React.createContext<CanvasNodeState | null>(null)

/**
 * How many of each part a node's component has drawn itself, so the canvas
 * adds what's missing: the ports its kind declares, a field to rename it in.
 */
type CanvasDrawnParts = { handles: number; fields: number }

const CanvasDrawnPartsContext =
  React.createContext<React.RefObject<CanvasDrawnParts> | null>(null)

/** Counts a part in for as long as it's drawn. */
function useDrawnPart(part: keyof CanvasDrawnParts) {
  const drawn = React.useContext(CanvasDrawnPartsContext)
  React.useLayoutEffect(() => {
    if (!drawn) return
    const counts = drawn.current
    counts[part] += 1
    return () => {
      counts[part] -= 1
    }
  }, [drawn, part])
}

function useCanvasNode() {
  const node = React.useContext(CanvasNodeContext)
  if (!node) throw new CanvasContextError("useCanvasNode")
  return node
}

export {
  CANVAS_LABELS,
  CanvasContext,
  CanvasContextError,
  CanvasDrawnPartsContext,
  CanvasLevelContext,
  CanvasNarrowContext,
  CanvasNodeContext,
  useCanvas,
  useCanvasContext,
  useCanvasLevel,
  useCanvasNode,
  useCanvasViewport,
  useDrawnPart,
  useIsNarrow,
  type CanvasDrawnParts,
  type CanvasLabels,
  type CanvasLibraryEntry,
  type CanvasMode,
  type CanvasNodeState,
}
