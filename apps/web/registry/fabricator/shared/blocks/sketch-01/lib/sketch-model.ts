import { isDiagramShape } from "@/registry/bases/__base__/lib/canvas-diagram-model"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasNode,
  type CanvasNodeChange,
} from "@/registry/bases/__base__/lib/canvas-model"
import {
  readSketchFill,
  type SketchFill,
} from "@/registry/bases/__base__/lib/canvas-sketch-look"
import {
  type ArrowDash,
  INK_WIDTHS,
  PEN_WIDTHS,
  type PenWidth,
  readDash,
  readPenWidth,
} from "@/registry/bases/__base__/lib/canvas-whiteboard-model"

// What a sketch is, and the one style everything on it shares: a shape, an
// arrow, a line between two shapes and a stroke of the pen each keep theirs in
// their own way, and this reads and writes them all alike.

export type SketchSummary = { id: string; name: string }

export type Sketch = SketchSummary & {
  nodes: CanvasNode[]
  edges: CanvasEdge[]
}

export type SketchAccess = "edit" | "view" | "none"

export type SketchStyle = {
  /** A palette name, a CSS colour, or `none` for plain ink. */
  color: string
  fill: SketchFill
  width: PenWidth
  dash: ArrowDash
}

export type SketchPart = keyof SketchStyle

export const SKETCH_PARTS = ["color", "fill", "width", "dash"] as const

export const DEFAULT_STYLE: SketchStyle = {
  color: "none",
  fill: "none",
  width: "medium",
  dash: "solid",
}

/** The tools that draw in the style. Each keeps a copy of it as its settings. */
export const STYLED_TOOLS: Record<string, readonly SketchPart[]> = {
  pen: ["color", "width"],
  arrow: ["color", "width", "dash"],
}

/** What a tool can be set to; nothing for one that only moves or erases. */
export function getToolParts(tool: string): readonly SketchPart[] {
  return STYLED_TOOLS[tool] ?? (isDiagramShape(tool) ? SKETCH_PARTS : [])
}

const readRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {}

const readColor = (color: unknown) =>
  typeof color === "string" ? color : "none"

/** The width whose stroke is nearest: ink keeps its own in pixels. */
function readInkWidth(value: unknown): PenWidth {
  const size = typeof value === "number" ? value : INK_WIDTHS.pen.medium
  return PEN_WIDTHS.reduce((best, width) =>
    Math.abs(INK_WIDTHS.pen[width] - size) <
    Math.abs(INK_WIDTHS.pen[best] - size)
      ? width
      : best
  )
}

/** The style of something on the sketch, with only the parts it can have. */
export function getNodeStyle({
  type = "",
  color,
  data,
}: Pick<CanvasNode, "type" | "color" | "data">): Partial<SketchStyle> {
  const line = readRecord(data.line)
  const own = { color: readColor(color) }
  const drawn = {
    ...own,
    width: readPenWidth(line.width),
    dash: readDash(line.dash),
  }
  if (isDiagramShape(type)) return { ...drawn, fill: readSketchFill(data.fill) }
  if (type === "arrow") return drawn
  if (type === "ink") return { ...own, width: readInkWidth(data.width) }
  return type === "text" || type === "note" ? own : {}
}

export function getEdgeStyle({
  line,
}: Pick<CanvasEdge, "line">): Partial<SketchStyle> {
  return {
    color: readColor(line?.color),
    width: readPenWidth(line?.width),
    dash: readDash(line?.dash),
  }
}

/**
 * What a panel shows for a selection: the parts any of it has, and the value
 * of each one they all agree on.
 */
export function getSharedStyle(styles: readonly Partial<SketchStyle>[]): {
  parts: SketchPart[]
  style: Partial<SketchStyle>
} {
  const parts = SKETCH_PARTS.filter((part) =>
    styles.some((style) => style[part] !== undefined)
  )
  const style: Partial<Record<SketchPart, string>> = {}
  for (const part of parts) {
    const values = new Set(
      styles.flatMap((item) => (item[part] === undefined ? [] : [item[part]]))
    )
    const [value] = values
    if (values.size === 1) style[part] = value
  }
  return { parts, style: style as Partial<SketchStyle> }
}

/** The changes that give a selection a style, each part to what can have it. */
export function getStyleChanges(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
  patch: Partial<SketchStyle>
): { nodes: CanvasNodeChange[]; edges: CanvasEdgeChange[] } {
  const { color, fill, width, dash } = patch
  const ink = color === "none" ? undefined : color
  const line = { ...(width ? { width } : {}), ...(dash ? { dash } : {}) }
  const hasLine = Object.keys(line).length > 0
  const nodeChanges = nodes.flatMap((node): CanvasNodeChange[] => {
    const own = getNodeStyle(node)
    const data: CanvasData = {
      ...(fill && own.fill !== undefined ? { fill } : {}),
      ...(hasLine && own.dash !== undefined
        ? { line: { ...readRecord(node.data.line), ...line } }
        : {}),
      ...(width && node.type === "ink"
        ? {
            width:
              INK_WIDTHS[node.data.isMarker === true ? "marker" : "pen"][width],
          }
        : {}),
    }
    const item = {
      ...(color !== undefined && own.color !== undefined ? { color: ink } : {}),
      ...(Object.keys(data).length > 0
        ? { data: { ...node.data, ...data } }
        : {}),
    }
    return Object.keys(item).length > 0
      ? [{ id: node.id, type: "update", item }]
      : []
  })
  const edgeLine = {
    ...line,
    ...(color === undefined ? {} : { color: ink }),
  }
  return {
    nodes: nodeChanges,
    edges:
      Object.keys(edgeLine).length === 0
        ? []
        : edges.map((edge) => ({
            id: edge.id,
            type: "update",
            item: { line: { ...edge.line, ...edgeLine } },
          })),
  }
}

export const UNTITLED = "Untitled sketch"

/** A name that isn't taken: "Untitled sketch", then "Untitled sketch 2". */
export function getNewName(sketches: readonly SketchSummary[]) {
  const names = new Set(sketches.map(({ name }) => name))
  for (let count = 1; ; count += 1) {
    const name = count === 1 ? UNTITLED : `${UNTITLED} ${count}`
    if (!names.has(name)) return name
  }
}
