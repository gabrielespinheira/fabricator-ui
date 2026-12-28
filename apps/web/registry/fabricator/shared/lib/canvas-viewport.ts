// Pan and zoom for the Canvas: converting between the screen and the
// canvas, fitting content, zooming about a point, which nodes are in view,
// and how much detail a node shows at a zoom. Native runs the conversions
// on the UI thread during gestures, so they are worklets.

import {
  type CanvasNode,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  type CanvasViewport,
  getNodeRect,
  indexNodes,
} from "./canvas-model"

const DEFAULT_MIN_ZOOM = 0.1
const DEFAULT_MAX_ZOOM = 2

/** The stops the zoom buttons and keys move between. */
const ZOOM_STOPS = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const

/** Below this zoom a node drops its content and keeps its header. */
const COMPACT_ZOOM = 0.5
/** Below this zoom a node is a coloured block with its title. */
const OUTLINE_ZOOM = 0.25

type CanvasLevelOfDetail = "full" | "compact" | "outline"

/** A share of the frame (0.08), a percentage ("8%") or pixels ("24px"). */
type CanvasPaddingValue = number | `${number}%` | `${number}px`

type CanvasPadding =
  | CanvasPaddingValue
  | {
      top?: CanvasPaddingValue
      right?: CanvasPaddingValue
      bottom?: CanvasPaddingValue
      left?: CanvasPaddingValue
    }

type CanvasFitOptions = {
  /**
   * Space kept around the content, per side if needed. Without it the content
   * clears the canvas's panels by itself.
   */
  padding?: CanvasPadding
  minZoom?: number
  maxZoom?: number
  /** Frames only these nodes, such as where a large graph starts. */
  nodeIds?: string[]
}

function clamp(value: number, min: number, max: number) {
  "worklet"
  return Math.min(max, Math.max(min, value))
}

function screenToCanvas(
  point: CanvasPosition,
  viewport: CanvasViewport
): CanvasPosition {
  "worklet"
  return {
    x: (point.x - viewport.x) / viewport.zoom,
    y: (point.y - viewport.y) / viewport.zoom,
  }
}

function canvasToScreen(
  point: CanvasPosition,
  viewport: CanvasViewport
): CanvasPosition {
  "worklet"
  return {
    x: point.x * viewport.zoom + viewport.x,
    y: point.y * viewport.zoom + viewport.y,
  }
}

/** Zooms to `zoom` keeping the canvas point under `anchor` (screen) still. */
function zoomAt(
  viewport: CanvasViewport,
  zoom: number,
  anchor: CanvasPosition,
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM
): CanvasViewport {
  "worklet"
  const next = clamp(zoom, minZoom, maxZoom)
  const point = screenToCanvas(anchor, viewport)
  return {
    x: anchor.x - point.x * next,
    y: anchor.y - point.y * next,
    zoom: next,
  }
}

/**
 * One step of a two-finger pinch: the canvas follows the fingers' centre from
 * `previousFocal` to `focal` and zooms by `scaleChange` about it. Each step
 * starts from where the last left the canvas, so a one-finger pan can take
 * over, or a finger lift and land again, without a jump.
 */
function pinchViewport(
  viewport: CanvasViewport,
  {
    focal,
    previousFocal,
    scaleChange,
  }: {
    focal: CanvasPosition
    previousFocal: CanvasPosition
    scaleChange: number
  },
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM
): CanvasViewport {
  "worklet"
  const moved = {
    x: viewport.x + focal.x - previousFocal.x,
    y: viewport.y + focal.y - previousFocal.y,
    zoom: viewport.zoom,
  }
  return zoomAt(moved, viewport.zoom * scaleChange, focal, minZoom, maxZoom)
}

function resolvePaddingValue(
  value: CanvasPaddingValue | undefined,
  length: number
) {
  if (value === undefined) return length * 0.08
  if (typeof value === "number") return length * value
  const amount = Number.parseFloat(value)
  return value.endsWith("%") ? (length * amount) / 100 : amount
}

function resolvePadding(padding: CanvasPadding | undefined, size: CanvasSize) {
  const sides =
    typeof padding === "object"
      ? padding
      : { top: padding, right: padding, bottom: padding, left: padding }
  return {
    top: resolvePaddingValue(sides.top, size.height),
    right: resolvePaddingValue(sides.right, size.width),
    bottom: resolvePaddingValue(sides.bottom, size.height),
    left: resolvePaddingValue(sides.left, size.width),
  }
}

type CanvasPanelPosition =
  | "top-start"
  | "top-center"
  | "top-end"
  | "bottom-start"
  | "bottom-center"
  | "bottom-end"
  | "center-start"
  | "center-end"

/** A panel over the canvas: where it's docked, and its box in the frame. */
type CanvasPanelBox = {
  position: CanvasPanelPosition
  rect: CanvasRect
  /** The minimap: the content keeps clear of it only when it would lie under it. */
  isMap?: boolean
}

type CanvasInsets = { top: number; right: number; bottom: number; left: number }

const NO_INSETS: CanvasInsets = { top: 0, right: 0, bottom: 0, left: 0 }

/** Least room, in screen pixels, that panels leave the content. */
const LEAST_FREE = { width: 200, height: 160 }

/**
 * How far panels reach in from each side. A panel in the middle of a side
 * takes that side; one in a corner takes whichever of its two sides costs the
 * content less, so a tall library takes the side and a row of buttons the
 * top. Where that would leave the content almost nothing, as a library does
 * on a phone, the content goes under the panels of that axis instead.
 */
function getPanelInsets(
  size: CanvasSize,
  panels: readonly CanvasPanelBox[]
): CanvasInsets {
  const insets = { ...NO_INSETS }
  const reach = ({ position, rect }: CanvasPanelBox) => ({
    top: position.startsWith("top") ? rect.y + rect.height : 0,
    bottom: position.startsWith("bottom") ? size.height - rect.y : 0,
    left: rect.x + rect.width / 2 < size.width / 2 ? rect.x + rect.width : 0,
    right: rect.x + rect.width / 2 >= size.width / 2 ? size.width - rect.x : 0,
  })
  const shown = panels.filter(({ rect }) => rect.width > 0 && rect.height > 0)
  const isCorner = ({ position }: CanvasPanelBox) =>
    !position.includes("center")
  for (const panel of shown.filter((item) => !isCorner(item))) {
    const { position } = panel
    const { top, right, bottom, left } = reach(panel)
    if (position === "top-center") insets.top = Math.max(insets.top, top)
    else if (position === "bottom-center")
      insets.bottom = Math.max(insets.bottom, bottom)
    else if (left > 0) insets.left = Math.max(insets.left, left)
    else insets.right = Math.max(insets.right, right)
  }
  for (const panel of shown.filter(isCorner)) {
    const { top, right, bottom, left } = reach(panel)
    const free = {
      width: size.width - insets.left - insets.right,
      height: size.height - insets.top - insets.bottom,
    }
    const extraY = Math.max(0, top - insets.top, bottom - insets.bottom)
    const extraX = Math.max(0, left - insets.left, right - insets.right)
    // A panel already inside what others took costs nothing either way.
    if (extraX === 0 || extraY === 0) continue
    if (extraY * free.width <= extraX * free.height) {
      insets.top = Math.max(insets.top, top)
      insets.bottom = Math.max(insets.bottom, bottom)
    } else {
      insets.left = Math.max(insets.left, left)
      insets.right = Math.max(insets.right, right)
    }
  }
  // Too little left between two: the one that reaches furthest, such as a sheet
  // from the bottom, still counts, and then neither.
  const leave = (a: "left" | "top", b: "right" | "bottom", most: number) => {
    if (insets[a] + insets[b] <= most) return
    const less = insets[a] < insets[b] ? a : b
    insets[less] = 0
    if (insets[a] + insets[b] > most) insets[less === a ? b : a] = 0
  }
  leave("left", "right", size.width - LEAST_FREE.width)
  leave("top", "bottom", size.height - LEAST_FREE.height)
  return insets
}

/** Whether a box on the canvas lies under one of these panels. */
function isUnderPanel(
  box: CanvasRect,
  { x, y, zoom }: CanvasViewport,
  panels: readonly CanvasPanelBox[]
): boolean {
  const left = box.x * zoom + x
  const top = box.y * zoom + y
  return panels.some(
    ({ rect }) =>
      rect.width > 0 &&
      left < rect.x + rect.width &&
      left + box.width * zoom > rect.x &&
      top < rect.y + rect.height &&
      top + box.height * zoom > rect.y
  )
}

/** Whether a box on the canvas is wholly in the frame with no panel over it. */
function isInPlainSight(
  box: CanvasRect,
  viewport: CanvasViewport,
  size: CanvasSize,
  panels: readonly CanvasPanelBox[]
): boolean {
  const { x, y, zoom } = viewport
  const left = box.x * zoom + x
  const top = box.y * zoom + y
  return (
    left >= 0 &&
    top >= 0 &&
    left + box.width * zoom <= size.width &&
    top + box.height * zoom <= size.height &&
    !isUnderPanel(box, viewport, panels)
  )
}

/** How far each panel rises off its edge, in screen pixels, by position. */
type CanvasPanelLifts = Readonly<Partial<Record<CanvasPanelPosition, number>>>

/** Least room, in screen pixels, between two panels side by side. */
const PANEL_ROOM = 8

/**
 * How far the panels in the bottom corners rise to clear a bar between them,
 * which a narrow canvas has no room for beside them. Only their sides are
 * compared, so a panel that rose stays up until there's room again.
 */
function getPanelLifts(panels: readonly CanvasPanelBox[]): CanvasPanelLifts {
  const shown = panels.filter(({ rect }) => rect.width > 0 && rect.height > 0)
  const bars = shown.filter(({ position }) => position === "bottom-center")
  const lifts: Partial<Record<CanvasPanelPosition, number>> = {}
  for (const { position, rect } of shown) {
    if (position !== "bottom-start" && position !== "bottom-end") continue
    for (const { rect: bar } of bars) {
      const isClear =
        rect.x + rect.width + PANEL_ROOM <= bar.x ||
        bar.x + bar.width + PANEL_ROOM <= rect.x
      if (isClear) continue
      const lift = bar.height + PANEL_ROOM
      lifts[position] = Math.max(lifts[position] ?? 0, lift)
    }
  }
  return lifts
}

/** Room, in screen pixels, between the content and a panel. */
const PANEL_GAP = 12

/** Room between a selection and the bar over it, which clears its handles. */
const BAR_GAP = 14
/** Room between a bar and the frame, or a panel. */
const BAR_MARGIN = 8

/**
 * Where a bar for what's selected goes, everything in screen pixels from the
 * frame's corner: over it, under it when a panel or the frame is in the way,
 * else as low as it fits. Null while the selection is out of view.
 */
function getBarPosition(
  target: CanvasRect,
  bar: CanvasSize,
  frame: CanvasSize,
  insets: CanvasInsets = NO_INSETS
): CanvasPosition | null {
  "worklet"
  const right = target.x + target.width
  const bottom = target.y + target.height
  if (
    right < 0 ||
    bottom < 0 ||
    target.x > frame.width ||
    target.y > frame.height
  )
    return null
  const top = insets.top + BAR_MARGIN
  const lowest = frame.height - insets.bottom - BAR_MARGIN - bar.height
  const above = target.y - BAR_GAP - bar.height
  const under = bottom + BAR_GAP
  const middle = target.x + target.width / 2 - bar.width / 2
  const farthest = frame.width - BAR_MARGIN - bar.width
  return {
    x: Math.max(BAR_MARGIN, Math.min(middle, farthest)),
    y:
      above >= top
        ? Math.min(above, lowest)
        : Math.max(top, Math.min(under, lowest)),
  }
}

/** The space a fit keeps on each side: the padding given, else past the panels. */
function getFitPadding(
  padding: CanvasPadding | undefined,
  size: CanvasSize,
  insets: CanvasInsets = NO_INSETS
): CanvasInsets {
  const space = resolvePadding(padding, size)
  if (padding !== undefined) return space
  const clear = (inset: number, own: number) =>
    inset > 0 ? Math.max(inset + PANEL_GAP, own) : own
  return {
    top: clear(insets.top, space.top),
    right: clear(insets.right, space.right),
    bottom: clear(insets.bottom, space.bottom),
    left: clear(insets.left, space.left),
  }
}

/** The viewport that shows `bounds` whole and centred in a frame of `size`. */
function getViewportForBounds(
  bounds: CanvasRect,
  size: CanvasSize,
  {
    padding,
    minZoom = DEFAULT_MIN_ZOOM,
    maxZoom = DEFAULT_MAX_ZOOM,
  }: CanvasFitOptions = {},
  insets: CanvasInsets = NO_INSETS
): CanvasViewport {
  const space = getFitPadding(padding, size, insets)
  const width = Math.max(1, size.width - space.left - space.right)
  const height = Math.max(1, size.height - space.top - space.bottom)
  const zoom = clamp(
    Math.min(
      width / Math.max(1, bounds.width),
      height / Math.max(1, bounds.height)
    ),
    minZoom,
    maxZoom
  )
  // Centred in the space the padding leaves.
  const centerX = space.left + width / 2
  const centerY = space.top + height / 2
  return {
    x: Math.round(centerX - (bounds.x + bounds.width / 2) * zoom),
    y: Math.round(centerY - (bounds.y + bounds.height / 2) * zoom),
    zoom,
  }
}

/** A canvas narrower than this opens at a size people can read. */
const NARROW_WIDTH = 640
/** The least zoom a narrow canvas opens at. */
const READABLE_ZOOM = 0.6

/**
 * Where a canvas opens. It shows everything, unless that would be too small
 * to read on a phone: then it opens at a readable size, from the top start of
 * the content. A `minZoom` of the app's own sets another floor.
 */
function getOpeningViewport(
  bounds: CanvasRect,
  size: CanvasSize,
  options: CanvasFitOptions = {},
  insets: CanvasInsets = NO_INSETS
): CanvasViewport {
  if (size.width >= NARROW_WIDTH)
    return getViewportForBounds(bounds, size, options, insets)
  const floor =
    options.minZoom ??
    Math.min(READABLE_ZOOM, options.maxZoom ?? DEFAULT_MAX_ZOOM)
  const fitted = getViewportForBounds(
    bounds,
    size,
    { ...options, minZoom: 0 },
    insets
  )
  if (fitted.zoom >= floor) return fitted
  const space = getFitPadding(options.padding, size, insets)
  const free = {
    width: size.width - space.left - space.right,
    height: size.height - space.top - space.bottom,
  }
  // Centred along an axis it fits on, else from its start.
  const place = (start: number, length: number, room: number, from: number) => {
    const spare = room - length * floor
    return Math.round(from + Math.max(0, spare / 2) - start * floor)
  }
  return {
    x: place(bounds.x, bounds.width, free.width, space.left),
    y: place(bounds.y, bounds.height, free.height, space.top),
    zoom: floor,
  }
}

/** The part of the canvas the frame shows. */
function getVisibleRect(
  viewport: CanvasViewport,
  size: CanvasSize
): CanvasRect {
  "worklet"
  return {
    x: -viewport.x / viewport.zoom,
    y: -viewport.y / viewport.zoom,
    width: size.width / viewport.zoom,
    height: size.height / viewport.zoom,
  }
}

function isOverlapping(a: CanvasRect, b: CanvasRect) {
  "worklet"
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}

/**
 * The nodes in view plus a margin of screen pixels, for culling. A node not
 * measured yet counts as visible, so it gets measured.
 */
function getVisibleNodeIds(
  nodes: readonly CanvasNode[],
  viewport: CanvasViewport,
  size: CanvasSize,
  margin = 200
): Set<string> {
  const visible = getVisibleRect(viewport, size)
  const outer = margin / viewport.zoom
  const area = {
    x: visible.x - outer,
    y: visible.y - outer,
    width: visible.width + outer * 2,
    height: visible.height + outer * 2,
  }
  const nodesById = indexNodes(nodes)
  const ids = new Set<string>()
  for (const node of nodes) {
    if (node.hidden) continue
    const rect = getNodeRect(node, nodesById)
    if (rect.width === 0 || isOverlapping(area, rect)) ids.add(node.id)
  }
  return ids
}

/** The next zoom stop in a direction from the current zoom. */
function getNextZoom(
  zoom: number,
  direction: "in" | "out",
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM
) {
  const epsilon = 0.001
  const stop =
    direction === "in"
      ? ZOOM_STOPS.find((value) => value > zoom + epsilon)
      : [...ZOOM_STOPS].reverse().find((value) => value < zoom - epsilon)
  return clamp(stop ?? zoom, minZoom, maxZoom)
}

function getLevelOfDetail(zoom: number): CanvasLevelOfDetail {
  "worklet"
  if (zoom < OUTLINE_ZOOM) return "outline"
  if (zoom < COMPACT_ZOOM) return "compact"
  return "full"
}

/**
 * The smallest pan that brings `rect` into view with a margin, keeping the
 * zoom. Returns the same viewport when it's already in view.
 */
function getViewportToReveal(
  rect: CanvasRect,
  viewport: CanvasViewport,
  size: CanvasSize,
  margin = 48,
  insets: CanvasInsets = NO_INSETS
): CanvasViewport {
  const near = {
    left: Math.max(margin, insets.left + PANEL_GAP),
    top: Math.max(margin, insets.top + PANEL_GAP),
    right: size.width - Math.max(margin, insets.right + PANEL_GAP),
    bottom: size.height - Math.max(margin, insets.bottom + PANEL_GAP),
  }
  const screen = {
    ...canvasToScreen(rect, viewport),
    width: rect.width * viewport.zoom,
    height: rect.height * viewport.zoom,
  }
  let dx = 0
  let dy = 0
  if (screen.x < near.left) dx = near.left - screen.x
  else if (screen.x + screen.width > near.right)
    dx = Math.max(near.right - (screen.x + screen.width), near.left - screen.x)
  if (screen.y < near.top) dy = near.top - screen.y
  else if (screen.y + screen.height > near.bottom)
    dy = Math.max(near.bottom - (screen.y + screen.height), near.top - screen.y)
  if (dx === 0 && dy === 0) return viewport
  return { x: viewport.x + dx, y: viewport.y + dy, zoom: viewport.zoom }
}

/**
 * How fast to pan while a drag nears an edge: zero outside `edge` px from it,
 * rising to `speed` px per frame at the edge. Positive pans the content right
 * and down, so the canvas scrolls towards the pointer.
 */
function getAutoPanVelocity(
  pointer: CanvasPosition,
  size: CanvasSize,
  edge = 40,
  speed = 12
): CanvasPosition {
  "worklet"
  const axis = (value: number, length: number) => {
    if (value < edge) return ((edge - Math.max(0, value)) / edge) * speed
    if (value > length - edge)
      return -((Math.min(length, value) - (length - edge)) / edge) * speed
    return 0
  }
  return { x: axis(pointer.x, size.width), y: axis(pointer.y, size.height) }
}

/**
 * A motion token's length in ms, stretched by `--motion-scale`. The
 * minified stylesheet writes 250ms as .25s, so the unit is read.
 */
function getMotionDuration(duration: string, scale: string) {
  const value = Number.parseFloat(duration)
  if (!Number.isFinite(value)) return 0
  const milliseconds = duration.trim().endsWith("ms") ? value : value * 1000
  const factor = Number.parseFloat(scale)
  return milliseconds * (Number.isFinite(factor) ? factor : 1)
}

export {
  canvasToScreen,
  clamp,
  COMPACT_ZOOM,
  DEFAULT_MAX_ZOOM,
  DEFAULT_MIN_ZOOM,
  getAutoPanVelocity,
  getBarPosition,
  getFitPadding,
  getLevelOfDetail,
  getMotionDuration,
  getNextZoom,
  getOpeningViewport,
  getPanelInsets,
  isInPlainSight,
  isUnderPanel,
  getPanelLifts,
  getViewportForBounds,
  getViewportToReveal,
  getVisibleNodeIds,
  getVisibleRect,
  isOverlapping,
  NARROW_WIDTH,
  NO_INSETS,
  OUTLINE_ZOOM,
  READABLE_ZOOM,
  screenToCanvas,
  ZOOM_STOPS,
  pinchViewport,
  zoomAt,
  type CanvasFitOptions,
  type CanvasInsets,
  type CanvasLevelOfDetail,
  type CanvasPadding,
  type CanvasPaddingValue,
  type CanvasPanelBox,
  type CanvasPanelLifts,
  type CanvasPanelPosition,
}
