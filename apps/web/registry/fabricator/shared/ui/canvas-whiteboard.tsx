"use client"

// The whiteboard kit for the web: how ink and loose arrows are drawn, and the
// colours and widths beside the toolbar while a pen is in use. The kinds and
// tools themselves are in lib/canvas-whiteboard-model.ts, shared with React
// Native.
import * as React from "react"

import { type CanvasKit } from "@/registry/bases/__base__/lib/canvas-kit-model"
import { getStrokeDrawing } from "@/registry/bases/__base__/lib/canvas-stroke"
import {
  createWhiteboardKit as createKit,
  getArrowDrawing,
  PEN_COLORS,
  PEN_WIDTHS,
  readInk,
  readPenWidth,
  WHITEBOARD_LABELS,
  type WhiteboardKitOptions,
  type WhiteboardLabels,
} from "@/registry/bases/__base__/lib/canvas-whiteboard-model"
import {
  CanvasNode,
  type CanvasNodeProps,
  useCanvas,
} from "@/registry/bases/__base__/ui/canvas"
import { createDiagramKit } from "@/registry/bases/__base__/ui/canvas-diagram"
import {
  type CanvasExportKitOptions,
  createExportKit,
} from "@/registry/bases/__base__/ui/canvas-export"
import { CanvasSwatch } from "@/registry/bases/__base__/ui/canvas-icons"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// MARK: Ink

/** A stroke of the pen or the highlighter; it's taken hold of by its line. */
function CanvasInkNode({ data }: CanvasNodeProps) {
  const { points, width, box, isMarker } = React.useMemo(
    () => readInk(data),
    [data]
  )
  const { path, isFilled } = React.useMemo(
    () => getStrokeDrawing(points, width),
    [points, width]
  )
  return (
    <CanvasNode variant="shape" className="cn-canvas-ink">
      <svg
        aria-hidden
        data-marker={isMarker || undefined}
        viewBox={`0 0 ${box.width} ${box.height}`}
        preserveAspectRatio="none"
        className="cn-canvas-ink-drawing absolute inset-0 size-full overflow-visible"
      >
        <path
          d={path}
          data-filled={isFilled || undefined}
          strokeWidth={isFilled ? undefined : width}
          className="cn-canvas-ink-line"
        />
        <path
          d={path}
          strokeWidth={Math.max(16, width)}
          className="cn-canvas-ink-hit"
        />
      </svg>
    </CanvasNode>
  )
}

/** An arrow that points at a place instead of joining two things. */
function CanvasArrowNode({ data, width = 0, height = 0 }: CanvasNodeProps) {
  const drawing = getArrowDrawing(data, { width, height })
  return (
    <CanvasNode variant="shape" className="cn-canvas-ink">
      <svg
        aria-hidden
        className="cn-canvas-ink-drawing absolute inset-0 size-full overflow-visible"
      >
        <path
          d={drawing.path}
          strokeWidth={drawing.width}
          strokeDasharray={drawing.dashes}
          className="cn-canvas-ink-line"
        />
        <path
          d={drawing.heads}
          strokeWidth={drawing.width}
          className="cn-canvas-ink-line"
        />
        <path d={drawing.path} strokeWidth={16} className="cn-canvas-ink-hit" />
      </svg>
    </CanvasNode>
  )
}

// MARK: Pen options

function CanvasPenOptions({
  tool,
  labels,
}: {
  tool: "pen" | "marker"
  labels: WhiteboardLabels
}) {
  const { api, labels: words, toolSettings } = useCanvas()
  const settings = { ...api.getToolSettings(tool), ...toolSettings[tool] }
  return (
    <>
      <ToggleGroup
        size="sm"
        aria-label={labels.color}
        value={[String(settings.color)]}
        onValueChange={([color]: string[]) => {
          if (color) api.setToolSettings(tool, { color })
        }}
      >
        {PEN_COLORS.map((color) => (
          <ToggleGroupItem
            key={color}
            value={color}
            aria-label={words.colors[color]}
            className="cn-canvas-pen-option"
          >
            <CanvasSwatch color={color} />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ToggleGroup
        size="sm"
        aria-label={labels.thickness}
        value={[readPenWidth(settings.width)]}
        onValueChange={([width]: string[]) => {
          if (width) api.setToolSettings(tool, { width })
        }}
      >
        {PEN_WIDTHS.map((width) => (
          <ToggleGroupItem
            key={width}
            value={width}
            aria-label={labels.thicknesses[width]}
            className="cn-canvas-pen-option"
          >
            <span
              aria-hidden
              data-width={width}
              className="cn-canvas-pen-width"
            />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </>
  )
}

// MARK: The kit

const ICONS = {
  pen: (
    <IconPlaceholder
      lucide="PenIcon"
      tabler="IconPencil"
      hugeicons="PenTool03Icon"
      phosphor="PenIcon"
      remixicon="RiPenNibLine"
      aria-hidden
    />
  ),
  marker: (
    <IconPlaceholder
      lucide="HighlighterIcon"
      tabler="IconHighlight"
      hugeicons="HighlighterIcon"
      phosphor="HighlighterIcon"
      remixicon="RiMarkPenLine"
      aria-hidden
    />
  ),
  eraser: (
    <IconPlaceholder
      lucide="EraserIcon"
      tabler="IconEraser"
      hugeicons="EraserIcon"
      phosphor="EraserIcon"
      remixicon="RiEraserLine"
      aria-hidden
    />
  ),
  arrow: (
    <IconPlaceholder
      lucide="MoveUpRightIcon"
      tabler="IconArrowUpRight"
      hugeicons="ArrowUpRight01Icon"
      phosphor="ArrowUpRightIcon"
      remixicon="RiArrowRightUpLine"
      aria-hidden
    />
  ),
}

/** What a board has no use for: it's drawn on, not modelled. */
const NOT_ON_A_BOARD = [
  "line",
  "lane",
  "table",
  "topic",
  "icon",
  "relation",
  "branch",
  "add-row",
  "add-topic",
  "add-topic-beside",
  "delete-branch",
]

type CanvasWhiteboardKitOptions = WhiteboardKitOptions &
  Omit<CanvasExportKitOptions, "labels">

/**
 * A board of your own: with somewhere to keep pictures, other words, or
 * without the kinds you name. `createWhiteboardKit({ onUpload })`.
 */
function createWhiteboardKit({
  labels,
  exclude,
  ...media
}: CanvasWhiteboardKitOptions = {}): CanvasKit {
  const words = { ...WHITEBOARD_LABELS, ...labels }
  return createKit(
    {
      diagram: createDiagramKit({ exclude: NOT_ON_A_BOARD }),
      media: createExportKit(media),
      components: { ink: CanvasInkNode, arrow: CanvasArrowNode },
      icons: ICONS,
      getPenOptions: (tool) => <CanvasPenOptions tool={tool} labels={words} />,
    },
    { labels, exclude }
  )
}

/**
 * Pen, highlighter, eraser, notes, shapes, arrows and pictures:
 * `<Canvas kits={[whiteboardKit]} />`.
 */
const whiteboardKit = createWhiteboardKit()

export {
  createWhiteboardKit,
  whiteboardKit,
  type CanvasWhiteboardKitOptions,
  type WhiteboardLabels,
}
