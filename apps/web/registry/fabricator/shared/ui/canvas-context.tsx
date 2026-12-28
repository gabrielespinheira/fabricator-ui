"use client"

// What every Canvas part reads: the nearest canvas's controller and, inside a
// node, that node. Shared by web and native.
import * as React from "react"

import {
  type CanvasController,
  type CanvasDraftMark,
  type CanvasMode,
  type CanvasStore,
} from "@/registry/bases/__base__/lib/canvas-controller"
import { type CanvasLibraryEntry } from "@/registry/bases/__base__/lib/canvas-kit-model"
import {
  CANVAS_LABELS,
  type CanvasLabels,
} from "@/registry/bases/__base__/lib/canvas-labels"
import {
  type CanvasNode,
  type CanvasNodeResult,
  type CanvasNodeStatus,
  type CanvasViewport,
} from "@/registry/bases/__base__/lib/canvas-model"
import {
  type ReadableStore,
  useTracked,
} from "@/registry/bases/__base__/lib/tracked-store"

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

/**
 * Which node Tab stops at. The graph is one stop, so a page's next control is
 * one press away however many nodes there are; arrow keys walk the rest.
 */
type CanvasTabStop = { nodeId: string | null }

const CanvasTabStopContext =
  React.createContext<ReadableStore<CanvasTabStop> | null>(null)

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
  CanvasNodeContext,
  CanvasTabStopContext,
  useCanvas,
  useCanvasContext,
  useCanvasNode,
  useCanvasViewport,
  useDrawnPart,
  type CanvasDrawnParts,
  type CanvasLabels,
  type CanvasLibraryEntry,
  type CanvasMode,
  type CanvasNodeState,
  type CanvasTabStop,
}
