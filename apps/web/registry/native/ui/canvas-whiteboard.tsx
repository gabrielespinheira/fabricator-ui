// The whiteboard kit for React Native: how ink and loose arrows are drawn, and
// the colours and widths beside the toolbar while a pen is in use. The kinds
// and tools themselves are in lib/canvas-whiteboard-model.ts, shared with the
// website.
import * as React from "react"
import {
  EraserIcon,
  HighlighterIcon,
  MoveUpRightIcon,
  PenIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { isLoaded, loadAsync } from "expo-font"
import { View } from "react-native"
import { Path, Rect, Svg } from "react-native-svg"

import { type CanvasKit } from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  CANVAS_SHADES,
  getShade,
} from "@/registry/fabricator/shared/lib/canvas-shades"
import {
  readSketchFill,
  type SketchFill,
} from "@/registry/fabricator/shared/lib/canvas-sketch-look"
import { getStrokeDrawing } from "@/registry/fabricator/shared/lib/canvas-stroke"
import { HAND_FONT } from "@/registry/fabricator/shared/lib/canvas-svg"
import {
  createWhiteboardKit as createKit,
  drawArrowBy,
  getArrowDrawing,
  getArrowEnds,
  MARKER_OPACITY,
  PEN_COLORS,
  PEN_WIDTHS,
  QUICK_FILLS,
  readInk,
  readPenWidth,
  WHITEBOARD_LABELS,
  type WhiteboardKitOptions,
  type WhiteboardLabels,
} from "@/registry/fabricator/shared/lib/canvas-whiteboard-model"
import {
  useCanvasScheme,
  useClassColor,
} from "@/registry/native/lib/canvas-color"
import { setLookFont } from "@/registry/native/lib/canvas-look-font"
import { useCanvasSurface } from "@/registry/native/lib/canvas-surface"
import {
  CanvasNode,
  type CanvasNodeProps,
  useCanvas,
  useCanvasNodeColor,
} from "@/registry/native/ui/canvas"
import { createDiagramKit } from "@/registry/native/ui/canvas-diagram"
import {
  type CanvasExportKitOptions,
  createExportKit,
} from "@/registry/native/ui/canvas-export"
import { CanvasSwatch } from "@/registry/native/ui/canvas-icons"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

// MARK: Ink

const canvasInkVariants = cva("cn-canvas-ink-line")

/** How far from its line ink is still taken hold of, in canvas units. */
const INK_REACH = 8

/** Tells the canvas where a node's line runs: a press beside it goes through. */
function useInkHit(
  id: string,
  points: readonly { x: number; y: number }[],
  reach: number
) {
  const { setStroke } = useCanvasSurface("CanvasInk")
  React.useLayoutEffect(() => {
    setStroke(id, { points, reach })
  }, [setStroke, id, points, reach])
  React.useLayoutEffect(() => () => setStroke(id, undefined), [setStroke, id])
}

/** The page's own ink until it's given a colour; a highlighter's is bright. */
function useInk(isMarker = false) {
  const own = useClassColor(canvasInkVariants(), "#171717")
  const mark = useCanvasNodeColor()
  const scheme = useCanvasScheme()
  if (!mark) return own
  return isMarker ? getShade(mark, CANVAS_SHADES.marker[scheme]) : mark
}

/** A stroke of the pen or the highlighter; it's taken hold of by its line. */
function CanvasInkNode({ id, data, width = 0, height = 0 }: CanvasNodeProps) {
  const ink = React.useMemo(() => readInk(data), [data])
  const { points, width: weight, box, isMarker } = ink
  const { path, isFilled } = React.useMemo(
    () => getStrokeDrawing(points, weight),
    [points, weight]
  )
  const color = useInk(isMarker)
  const across = width > 0 ? width : box.width
  const down = height > 0 ? height : box.height
  // Made larger, a stroke is the same points further apart.
  const placed = React.useMemo(
    () =>
      points.map(({ x, y }) => ({
        x: (x * across) / box.width,
        y: (y * down) / box.height,
      })),
    [points, across, down, box.width, box.height]
  )
  useInkHit(id, placed, Math.max(INK_REACH, weight / 2))
  return (
    <CanvasNode
      variant="shape"
      className="cn-canvas-ink"
      style={{ width: across, height: down }}
    >
      <View pointerEvents="none" className="absolute inset-0">
        <Svg
          width={across}
          height={down}
          viewBox={`0 0 ${box.width} ${box.height}`}
          preserveAspectRatio="none"
        >
          <Path
            d={path}
            opacity={isMarker ? MARKER_OPACITY : 1}
            fill={isFilled ? color : "none"}
            stroke={isFilled ? "none" : color}
            strokeWidth={weight}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
    </CanvasNode>
  )
}

/** Room round an arrow, which its bitmap would cut its head off at. */
const HEAD_ROOM = 16

/** An arrow that points at a place instead of joining two things. */
function CanvasArrowNode({ id, data, width = 0, height = 0 }: CanvasNodeProps) {
  const color = useInk()
  const { look } = useCanvas().kit
  const drawing = drawArrowBy(
    look,
    getArrowDrawing(data, { width, height }),
    id
  )
  const points = React.useMemo(() => {
    const { from, to } = getArrowEnds(data, { width, height })
    return [from, to]
  }, [data, width, height])
  useInkHit(id, points, Math.max(INK_REACH, drawing.width / 2))
  const size = {
    width: width + HEAD_ROOM * 2,
    height: height + HEAD_ROOM * 2,
  }
  const line = {
    fill: "none",
    stroke: color,
    strokeWidth: drawing.width,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const
  return (
    <CanvasNode
      variant="shape"
      className="cn-canvas-ink"
      style={{ width, height }}
    >
      <View
        pointerEvents="none"
        className="absolute"
        style={{ left: -HEAD_ROOM, top: -HEAD_ROOM }}
      >
        <Svg
          {...size}
          viewBox={`${-HEAD_ROOM} ${-HEAD_ROOM} ${size.width} ${size.height}`}
        >
          <Path {...line} d={drawing.path} strokeDasharray={drawing.dashes} />
          <Path {...line} d={drawing.heads} />
        </Svg>
      </View>
    </CanvasNode>
  )
}

// MARK: Pen options

const canvasFillVariants = cva("cn-canvas-fill-icon")

/** A square filled that way, drawn at an icon's size with an icon's pen. */
function CanvasFillIcon({
  fill,
  size = 18,
}: {
  fill: SketchFill
  size?: number
}) {
  const color = useClassColor(canvasFillVariants(), "#171717")
  const line = {
    stroke: color,
    strokeWidth: 1.5,
    strokeLinecap: "round",
    fill: "none",
  } as const
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect
        {...line}
        x={4}
        y={4}
        width={16}
        height={16}
        rx={3}
        fill={fill === "solid" ? color : "none"}
        fillOpacity={0.25}
      />
      {(fill === "hatch" || fill === "cross") && (
        <Path {...line} d="M4.5 13 13 4.5M7.5 19.5l12-12M13.5 19.8l6.3-6.3" />
      )}
      {fill === "cross" && (
        <Path {...line} d="M11 4.5l8.5 8.5M4.5 7.5l12 12M4.2 13.5l6.3 6.3" />
      )}
    </Svg>
  )
}

function CanvasPenOptions({
  tool,
  labels,
  hasWidths = false,
  hasFills = false,
}: {
  tool: string
  labels: WhiteboardLabels
  hasWidths?: boolean
  hasFills?: boolean
}) {
  const { api, labels: words, toolSettings } = useCanvas()
  const settings = { ...api.getToolSettings(tool), ...toolSettings[tool] }
  return (
    <>
      <ToggleGroup
        size="sm"
        accessibilityLabel={labels.color}
        value={[String(settings.color)]}
        onValueChange={([color]) => {
          if (color) api.setToolSettings(tool, { color })
        }}
      >
        {PEN_COLORS.map((color) => (
          <ToggleGroupItem
            key={color}
            value={color}
            accessibilityLabel={words.colors[color]}
            className="cn-canvas-pen-option"
          >
            <CanvasSwatch color={color} />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {hasWidths && (
        <ToggleGroup
          size="sm"
          accessibilityLabel={labels.thickness}
          value={[readPenWidth(settings.width)]}
          onValueChange={([width]) => {
            if (width) api.setToolSettings(tool, { width })
          }}
        >
          {PEN_WIDTHS.map((width) => (
            <ToggleGroupItem
              key={width}
              value={width}
              accessibilityLabel={labels.thicknesses[width]}
              className="cn-canvas-pen-option"
            >
              <View data-width={width} className="cn-canvas-pen-width" />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      {hasFills && (
        <ToggleGroup
          size="sm"
          accessibilityLabel={labels.fill}
          value={[readSketchFill(settings.fill)]}
          onValueChange={([fill]) => {
            if (fill) api.setToolSettings(tool, { fill })
          }}
        >
          {QUICK_FILLS.map((fill) => (
            <ToggleGroupItem
              key={fill}
              value={fill}
              accessibilityLabel={labels.fills[fill]}
              className="cn-canvas-pen-option"
            >
              <CanvasFillIcon fill={fill} />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </>
  )
}

// MARK: The kit

const ICONS = {
  pen: <PenIcon />,
  marker: <HighlighterIcon />,
  eraser: <EraserIcon />,
  arrow: <MoveUpRightIcon />,
  fill: <CanvasFillIcon fill="hatch" />,
}

// MARK: The handwriting

let handwriting: Promise<void> | undefined

/** Loads the handwriting once; without it words keep the app's own font. */
function loadHandwriting() {
  handwriting ??= (
    isLoaded(HAND_FONT)
      ? Promise.resolve()
      : loadAsync([
          {
            fontFamily: HAND_FONT,
            fontDefinitions: [
              {
                path: require("@fabricator-ui/theme/fonts/ShantellSansSketch-Regular.ttf"),
                weight: 400,
              },
              {
                path: require("@fabricator-ui/theme/fonts/ShantellSansSketch-SemiBold.ttf"),
                weight: 600,
              },
            ],
          },
        ])
  ).then(
    () => setLookFont("sketch", HAND_FONT),
    () => {
      handwriting = undefined
    }
  )
}

/** Goes on a hand-drawn board, out of sight. */
function CanvasHandwriting() {
  React.useEffect(loadHandwriting, [])
  return null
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
 * A board of your own: with somewhere to keep pictures, other words, without
 * the kinds you name, or drawn by hand. `createWhiteboardKit({ look: "sketch" })`.
 */
function createWhiteboardKit({
  labels,
  exclude,
  look,
  ...media
}: CanvasWhiteboardKitOptions = {}): CanvasKit {
  const words = { ...WHITEBOARD_LABELS, ...labels }
  const mediaKit = createExportKit(media)
  const Media = mediaKit.component
  const SketchParts = () => (
    <>
      <CanvasHandwriting />
      {Media && <Media />}
    </>
  )
  return {
    ...createKit(
      {
        diagram: createDiagramKit({ exclude: NOT_ON_A_BOARD }),
        media: mediaKit,
        components: { ink: CanvasInkNode, arrow: CanvasArrowNode },
        icons: ICONS,
        getPenOptions: (tool) => (
          <CanvasPenOptions tool={tool} labels={words} hasWidths />
        ),
        getSketchOptions: (tool, offers) => (
          <CanvasPenOptions tool={tool} labels={words} {...offers} />
        ),
      },
      { labels, exclude, look }
    ),
    // What draws a board's pictures, out of sight.
    component: look === "sketch" ? SketchParts : mediaKit.component,
  }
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
