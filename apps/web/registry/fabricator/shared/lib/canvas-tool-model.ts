// Tools: what a press or a drag on the canvas does. A tool names one of six
// gestures and says what the result becomes; the web and native engines each
// know the six, so a tool an app defines works everywhere with no platform
// code. Pressing Enter with a tool places its usual size in free space, so
// nothing needs a pointer.

import { type ReactNode } from "react"

import { type CanvasApi, type CanvasState } from "./canvas-controller"
import { type CanvasSide } from "./canvas-geometry"
import { type CanvasLabels } from "./canvas-labels"
import {
  type CanvasData,
  type CanvasHandleKind,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
} from "./canvas-model"
import { type CanvasShapeOutline } from "./canvas-outline"

type CanvasToolGesture = "select" | "pan" | "place" | "rect" | "line" | "stroke"

/** A point of a stroke; `pressure` is 0 to 1 when a stylus reports it. */
type CanvasStrokePoint = CanvasPosition & { pressure?: number }

/** An end of a drawn line: a node's side or handle, or a bare point. */
type CanvasLineEnd = {
  point: CanvasPosition
  nodeId?: string
  handleId?: string | null
  kind?: CanvasHandleKind
  side?: CanvasSide
}

type CanvasToolResults = {
  select: never
  pan: never
  /** One press. `rect` is the tool's size, centred on it. */
  place: { point: CanvasPosition; rect: CanvasRect }
  /** A dragged box, or the tool's size after a press without a drag. */
  rect: { rect: CanvasRect; isDragged: boolean }
  line: { from: CanvasLineEnd; to: CanvasLineEnd }
  /** The points that say the most, once it ends; all of them while it grows. */
  stroke: { points: readonly CanvasStrokePoint[]; isPen: boolean }
}

type CanvasToolContext = {
  api: CanvasApi
  state: CanvasState
  labels: CanvasLabels
  tool: CanvasTool
  /** What the tool's options are set to. */
  settings: CanvasData
}

/** How the stroke or box under the pointer looks before it lands. */
type CanvasToolPreview = {
  color?: string
  width?: number
  opacity?: number
  /** Drawn like a highlighter: bright, with what's under it reading through. */
  isMarker?: boolean
  outline?: { from(size: CanvasSize): CanvasShapeOutline }["from"]
}

type CanvasToolBase = {
  id: string
  label: string
  icon?: ReactNode
  /** One key, such as "r". It works while the tool is offered. */
  shortcut?: string
  /**
   * Tools of one group share a place in the toolbar, which shows the one used
   * last, with the rest behind it under this name.
   */
  group?: string
  /** What Enter places, and what a press without a drag draws. */
  size?: CanvasSize
  /** `any` also works on a canvas people can only view, as comments do. */
  mode?: "edit" | "any"
  /** The tool stays after a use, as a pen does. */
  isKept?: boolean
  /** What its options start as. */
  settings?: CanvasData
  /** Its options, drawn beside the toolbar while it's in use. */
  options?: ReactNode
  /** For a `line`: its ends may rest on bare canvas, as a loose arrow's do. */
  isLoose?: boolean
  preview?:
    | CanvasToolPreview
    | { from(settings: CanvasData): CanvasToolPreview }["from"]
}

type CanvasTool = {
  [TGesture in CanvasToolGesture]: CanvasToolBase & {
    gesture: TGesture
  } & (TGesture extends "select" | "pan"
      ? { commit?: undefined; update?: undefined; cancel?: undefined }
      : {
          /** Turns the finished gesture into something on the canvas. */
          commit(
            result: CanvasToolResults[TGesture],
            context: CanvasToolContext
          ): void
          /** Runs as a stroke or a box grows, as an eraser needs. */
          update?(
            result: CanvasToolResults[TGesture],
            context: CanvasToolContext
          ): void
          /** Puts back what `update` did, when Escape ends the gesture early. */
          cancel?(context: CanvasToolContext): void
        })
}[CanvasToolGesture]

function defineCanvasTool(tool: CanvasTool): CanvasTool {
  return tool
}

const SELECT_TOOL = "select"
const HAND_TOOL = "hand"
/** What a tool without a size places. */
const DEFAULT_TOOL_SIZE: CanvasSize = { width: 160, height: 80 }
/** A drag shorter than this on screen, in pixels, was a press. */
const LEAST_DRAG = 6

/** Select and Hand, which every toolbar starts with. */
function createDefaultTools(labels: CanvasLabels): CanvasTool[] {
  return [
    {
      id: SELECT_TOOL,
      label: labels.selectTool,
      shortcut: "v",
      gesture: "select",
      mode: "any",
    },
    {
      id: HAND_TOOL,
      label: labels.handTool,
      shortcut: "h",
      gesture: "pan",
      mode: "any",
      isKept: true,
    },
  ]
}

function getToolPreview(
  tool: CanvasTool | undefined,
  settings: CanvasData
): CanvasToolPreview {
  const preview = tool?.preview
  if (!preview) return {}
  return typeof preview === "function" ? preview(settings) : preview
}

/** Whether a gesture takes the pointer away from selecting and moving. */
function isDrawingGesture(gesture: CanvasToolGesture | undefined) {
  "worklet"
  return (
    gesture === "place" ||
    gesture === "rect" ||
    gesture === "line" ||
    gesture === "stroke"
  )
}

/** A place in a toolbar. A tool of a group brings the rest of the group. */
type CanvasToolbarItem =
  | { kind: "tool"; tool: CanvasTool; group: readonly CanvasTool[] }
  | { kind: "command"; id: string }
  | { kind: "separator" }

/**
 * What a toolbar holds, from ids of tools, groups of tools and commands with
 * "|" for a line. Without ids, every tool: Select and Hand, a line, the rest.
 */
function getToolbarItems(
  { tools, recentTools }: Pick<CanvasState, "tools" | "recentTools">,
  ids?: readonly string[]
): CanvasToolbarItem[] {
  const getGroup = (name: string): CanvasToolbarItem | null => {
    const group = tools.filter((tool) => tool.group === name)
    const tool = group.find(({ id }) => id === recentTools[name]) ?? group[0]
    return tool ? { kind: "tool", tool, group } : null
  }
  if (ids) {
    return ids.map((id): CanvasToolbarItem => {
      if (id === "|") return { kind: "separator" }
      const group = getGroup(id)
      if (group) return group
      const tool = tools.find((item) => item.id === id)
      return tool
        ? { kind: "tool", tool, group: [tool] }
        : { kind: "command", id }
    })
  }
  const first: CanvasToolbarItem[] = []
  const rest: CanvasToolbarItem[] = []
  const seen = new Set<string>()
  for (const tool of tools) {
    if (tool.group) {
      if (seen.has(tool.group)) continue
      seen.add(tool.group)
      const group = getGroup(tool.group)
      if (group) rest.push(group)
      continue
    }
    const isBasic = tool.id === SELECT_TOOL || tool.id === HAND_TOOL
    const list = isBasic ? first : rest
    list.push({ kind: "tool", tool, group: [tool] })
  }
  if (first.length === 0 || rest.length === 0) return [...first, ...rest]
  return [...first, { kind: "separator" }, ...rest]
}

type CanvasDragOptions = {
  /** Keeps the box square, with Shift. */
  isSquare?: boolean
  /** Grows it from its middle, with Alt. */
  isCentered?: boolean
  /** Lines its corners up with a grid. */
  grid?: number
}

/** The box a drag draws, from where it started to where it is. */
function getDragRect(
  from: CanvasPosition,
  to: CanvasPosition,
  { isSquare, isCentered, grid = 0 }: CanvasDragOptions = {}
): CanvasRect {
  "worklet"
  const snap = (value: number) =>
    grid > 0 ? Math.round(value / grid) * grid : value
  const startX = snap(from.x)
  const startY = snap(from.y)
  let dx = snap(to.x) - startX
  let dy = snap(to.y) - startY
  if (isSquare) {
    const side = Math.max(Math.abs(dx), Math.abs(dy))
    dx = dx < 0 ? -side : side
    dy = dy < 0 ? -side : side
  }
  const width = Math.abs(dx)
  const height = Math.abs(dy)
  if (isCentered) {
    return {
      x: startX - width,
      y: startY - height,
      width: width * 2,
      height: height * 2,
    }
  }
  return {
    x: Math.min(startX, startX + dx),
    y: Math.min(startY, startY + dy),
    width,
    height,
  }
}

/** Whether the box is big enough on screen to have been drawn on purpose. */
function isDrawnRect(rect: CanvasRect, zoom = 1) {
  "worklet"
  return rect.width * zoom >= LEAST_DRAG || rect.height * zoom >= LEAST_DRAG
}

/** A box of a size, centred on a point, its corner on the grid if there's one. */
function getRectAround(
  point: CanvasPosition,
  size: CanvasSize,
  grid = 0
): CanvasRect {
  "worklet"
  const snap = (value: number) =>
    grid > 0 ? Math.round(value / grid) * grid : Math.round(value)
  return {
    x: snap(point.x - size.width / 2),
    y: snap(point.y - size.height / 2),
    width: size.width,
    height: size.height,
  }
}

const EIGHTH_TURN = Math.PI / 4

/** Where a line ends with Shift held: level, upright or halfway between. */
function getStraightEnd(
  from: CanvasPosition,
  to: CanvasPosition
): CanvasPosition {
  "worklet"
  const dx = to.x - from.x
  const dy = to.y - from.y
  const angle = Math.round(Math.atan2(dy, dx) / EIGHTH_TURN) * EIGHTH_TURN
  // As far along that way as the pointer has gone, so the end stays under it.
  const length = dx * Math.cos(angle) + dy * Math.sin(angle)
  return {
    x: from.x + length * Math.cos(angle),
    y: from.y + length * Math.sin(angle),
  }
}

export {
  createDefaultTools,
  DEFAULT_TOOL_SIZE,
  defineCanvasTool,
  getDragRect,
  getRectAround,
  getStraightEnd,
  getToolbarItems,
  getToolPreview,
  HAND_TOOL,
  isDrawingGesture,
  isDrawnRect,
  LEAST_DRAG,
  SELECT_TOOL,
  type CanvasDragOptions,
  type CanvasLineEnd,
  type CanvasStrokePoint,
  type CanvasTool,
  type CanvasToolbarItem,
  type CanvasToolContext,
  type CanvasToolGesture,
  type CanvasToolPreview,
  type CanvasToolResults,
}
