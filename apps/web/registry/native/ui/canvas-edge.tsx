import * as React from "react"
import { PlusIcon } from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
} from "react-native-reanimated"
import Svg, { Circle, G, Path } from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { useCanvasValue } from "@/registry/fabricator/shared/hooks/use-canvas"
import {
  type CanvasEdgeBend,
  getBentWaypoints,
  getEdgeBends,
} from "@/registry/fabricator/shared/lib/canvas-edge-bends"
import {
  type CanvasEdgeAnchor,
  type CanvasEdgeDrawing,
  type CanvasEdgeTip,
  getEdgeDashes,
  getEdgeDrawing,
  getEdgeLabels,
  getEdgeMarkers,
  getEdgeWidth,
  getFacingSides,
  getMarkerParts,
} from "@/registry/fabricator/shared/lib/canvas-edge-model"
import { type CanvasSide } from "@/registry/fabricator/shared/lib/canvas-geometry"
import {
  type CanvasKitRegistry,
  getEdgeRoute,
} from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  type CanvasLook,
  getLookLine,
  getLookMarker,
} from "@/registry/fabricator/shared/lib/canvas-look"
import {
  type CanvasEdge as CanvasEdgeRecord,
  type CanvasEdgeMarker,
  type CanvasPosition,
  type CanvasRect,
} from "@/registry/fabricator/shared/lib/canvas-model"
import { useClassColor } from "@/registry/native/lib/canvas-color"
import { useLookFont } from "@/registry/native/lib/canvas-look-font"
import {
  type CanvasPlacedGraph,
  getLinePoints,
  getPlacedAnchor,
} from "@/registry/native/lib/canvas-placed-model"
import {
  type CanvasGrip,
  type CanvasLive,
  type CanvasSurface,
  useCanvasSurface,
} from "@/registry/native/lib/canvas-surface"
import {
  type CanvasTouchNode,
  getTouchAnchor,
} from "@/registry/native/lib/canvas-touch-model"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import { useCanvasContext } from "@/registry/native/ui/canvas-context"
import { Text } from "@/registry/native/ui/text"

// Canvas lines on React Native, from the same drawing as the website's. Those
// that stand still are plain SVG paths, joined into one for each look, so a
// thousand of them cost a handful of views. The few that move with a drag are
// drawn over again on the UI thread, in a layer that's only there meanwhile.

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedCircle = Animated.createAnimatedComponent(Circle)

// MARK: Colours, which SVG takes as values

const canvasEdgeVariants = cva("cn-canvas-edge")
const canvasEdgeInkVariants = cva("cn-canvas-edge-ink")
const canvasEdgeSelectedVariants = cva("cn-canvas-edge-selected")
const canvasEdgeAddedVariants = cva("cn-canvas-edge-added")
const canvasEdgeRemovedVariants = cva("cn-canvas-edge-removed")
const canvasEdgeFlowingVariants = cva("cn-canvas-edge-flowing")
const canvasEdgeTakenVariants = cva("cn-canvas-edge-taken")
const canvasEdgeMarkerVariants = cva("cn-canvas-edge-marker")
const canvasConnectionLineVariants = cva("cn-canvas-connection-line")
const canvasConnectionLineValidVariants = cva("cn-canvas-connection-line-valid")
const canvasConnectionLineInvalidVariants = cva(
  "cn-canvas-connection-line-invalid"
)
const canvasConnectionEndVariants = cva("cn-canvas-connection-end")
const canvasGripVariants = cva("cn-canvas-grip")
const canvasGripFillVariants = cva("cn-canvas-grip-fill")

type LineState = {
  isSelected: boolean
  isPending: boolean
  mark?: "added" | "changed" | "removed"
  isCurrent: boolean
}

type LineLook = {
  color: string
  width: number
  dashes: string | undefined
  opacity: number
}

/** How each line is drawn, from its own look and what's happening to it. */
function useLineLook() {
  const { look } = useCanvasContext("CanvasEdge").kit
  const plain = useClassColor(canvasEdgeVariants(), "#8a8a8a")
  const ink = useClassColor(canvasEdgeInkVariants(), "#171717")
  const base = look ? ink : plain
  const selected = useClassColor(canvasEdgeSelectedVariants(), "#171717")
  const added = useClassColor(canvasEdgeAddedVariants(), "#16a34a")
  const removed = useClassColor(canvasEdgeRemovedVariants(), "#dc2626")
  const flowing = useClassColor(canvasEdgeFlowingVariants(), "#2563eb")
  const taken = useClassColor(canvasEdgeTakenVariants(), "#16a34a")
  const getMark = usePaletteMark()
  return React.useCallback(
    (
      { line, state, animated }: CanvasEdgeRecord,
      { isSelected, isPending, mark, isCurrent }: LineState
    ): LineLook => {
      const isRunning = animated || state === "flowing"
      return {
        color:
          mark === "added"
            ? added
            : mark === "removed"
              ? removed
              : line?.color
                ? getMark(line.color)
                : isSelected
                  ? selected
                  : state === "flowing"
                    ? flowing
                    : state === "taken"
                      ? taken
                      : base,
        width: isCurrent ? 2.5 : getEdgeWidth(line),
        // A running line is dashed; native keeps the dashes still (see
        // parity-exceptions).
        dashes:
          mark === "added"
            ? "5 4"
            : mark === "removed"
              ? "3 5"
              : isRunning
                ? "6 4"
                : getEdgeDashes(line),
        opacity:
          isPending || mark === "removed"
            ? 0.6
            : state === "skipped"
              ? 0.35
              : 1,
      }
    },
    [added, base, flowing, getMark, removed, selected, taken]
  )
}

function useLineState() {
  const canvas = useCanvasContext("CanvasEdge")
  const { pending, draft, selection } = canvas
  return React.useCallback(
    (edge: CanvasEdgeRecord): LineState => ({
      isSelected: edge.selected === true,
      isPending: pending.has(edge.id),
      mark: draft?.marks.get(edge.id),
      isCurrent: draft?.currentIds?.has(edge.id) ?? false,
    }),
    // The selection is read off the edges; naming it draws them again with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pending, draft, selection]
  )
}

// MARK: Lines that stand still

/** What a line goes between and how, or null without both its nodes. */
function getLinePlan(
  lanes: ReadonlyMap<string, number>,
  kit: CanvasKitRegistry,
  graph: CanvasPlacedGraph,
  edge: CanvasEdgeRecord
) {
  const source = graph.get(edge.source)
  const target = graph.get(edge.target)
  if (!source || !target || !source.box.width || !target.box.width) return null
  const markers = getEdgeMarkers(edge)
  return {
    source: {
      id: edge.source,
      anchor: getPlacedAnchor(source, "source", edge.sourceHandle),
    },
    target: {
      id: edge.target,
      anchor: getPlacedAnchor(target, "target", edge.targetHandle),
    },
    options: {
      type: getEdgeRoute(kit, edge.type),
      startMarker: markers.start,
      endMarker: markers.end,
      lane: lanes.get(edge.id) ?? 0,
      waypoints: edge.waypoints,
    },
  }
}

/** The line between two nodes as it's drawn now, or null without both. */
function drawLine(
  routes: CanvasSurface["routes"],
  lanes: ReadonlyMap<string, number>,
  kit: CanvasKitRegistry,
  graph: CanvasPlacedGraph,
  edge: CanvasEdgeRecord
): CanvasEdgeDrawing | null {
  const plan = getLinePlan(lanes, kit, graph, edge)
  return plan && routes.draw(edge.id, plan.source, plan.target, plan.options)
}

/** The bends a line keeps once one was dragged, without those that no longer bend it. */
function getWaypointsAfter(
  { graph, routes }: CanvasSurface,
  kit: CanvasKitRegistry,
  { edge, line, bendKey }: Extract<CanvasLive, { kind: "bend" }>,
  delta: CanvasPosition
): CanvasPosition[] | null {
  const { lanes, placed } = graph.get()
  const plan = getLinePlan(lanes, kit, placed, edge)
  const bend = getEdgeBends(line).find(({ key }) => key === bendKey)
  if (!plan || !bend) return null
  return routes.prune(plan.source, plan.target, {
    ...plan.options,
    waypoints: getBentWaypoints(line, bend, delta),
  })
}

type Ink = LineLook & { fill: string | null; path: string }

/** Everything drawn alike as one path. */
function joinInks(inks: readonly Ink[]): (Ink & { key: string })[] {
  const joined = new Map<string, Ink & { key: string }>()
  for (const ink of inks) {
    const { color, width, dashes, opacity, fill } = ink
    const key = [color, width, dashes, opacity, fill].join("|")
    const known = joined.get(key)
    if (known) known.path += ink.path
    else joined.set(key, { ...ink, key })
  }
  return [...joined.values()]
}

/** The line and what its ends carry. */
function getInks(
  { edge, drawing }: DrawnLine,
  look: LineLook,
  page: string,
  canvasLook: CanvasLook | undefined
): Ink[] {
  const { id } = edge
  const markers = getEdgeMarkers(edge)
  const path = getLookLine(
    canvasLook,
    drawing.path,
    id,
    look.dashes !== undefined
  )
  return [
    { ...look, fill: null, path },
    ...[
      ...getLookMarker(canvasLook, markers.start, drawing.start, `${id}-start`),
      ...getLookMarker(canvasLook, markers.end, drawing.end, `${id}-end`),
    ].map(({ path, fill }) => ({
      ...look,
      dashes: undefined,
      fill: fill === "line" ? look.color : fill === "surface" ? page : null,
      path,
    })),
  ]
}

function CanvasInk({ path, color, width, dashes, opacity, fill }: Ink) {
  return (
    <Path
      data-slot="canvas-edge"
      d={path}
      fill={fill ?? "none"}
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dashes}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity}
    />
  )
}

const MARGIN = 24

function getPathBounds(paths: Iterable<string>): CanvasRect | null {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const path of paths)
    for (const { x, y } of getLinePoints(path)) {
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
  return left === Infinity
    ? null
    : {
        x: left - MARGIN,
        y: top - MARGIN,
        width: right - left + MARGIN * 2,
        height: bottom - top + MARGIN * 2,
      }
}

function getCommonArea(a: CanvasRect, b: CanvasRect): CanvasRect | null {
  const x = Math.floor(Math.max(a.x, b.x))
  const y = Math.floor(Math.max(a.y, b.y))
  const width = Math.ceil(Math.min(a.x + a.width, b.x + b.width)) - x
  const height = Math.ceil(Math.min(a.y + a.height, b.y + b.height)) - y
  return width > 0 && height > 0 ? { x, y, width, height } : null
}

/**
 * A drawing in canvas units, inside the layer that pans and zooms. Its bitmap
 * is as large as the part of the graph near the view at the zoom that view
 * settled on, so it's sharp and its memory doesn't grow with the graph.
 */
function CanvasSheet({
  area,
  zoom,
  children,
}: {
  area: CanvasRect
  zoom: number
  children: React.ReactNode
}) {
  const width = area.width * zoom
  const height = area.height * zoom
  return (
    <View
      pointerEvents="none"
      className="absolute"
      style={{
        left: area.x,
        top: area.y,
        width,
        height,
        transform: [{ scale: 1 / zoom }],
        transformOrigin: "top left",
      }}
    >
      <Svg
        width={width}
        height={height}
        viewBox={`${area.x} ${area.y} ${area.width} ${area.height}`}
      >
        {children}
      </Svg>
    </View>
  )
}

type DrawnLine = { edge: CanvasEdgeRecord; drawing: CanvasEdgeDrawing }

type CanvasEdgeProps = DrawnLine & { isSelected?: boolean }

/**
 * One line as the canvas draws it. For a kit's own kind of line to build on:
 * it draws this with a changed `edge`, and its own marks beside it.
 */
function CanvasEdge({ edge, drawing, isSelected = false }: CanvasEdgeProps) {
  const { kit } = useCanvasContext("CanvasEdge")
  const getLook = useLineLook()
  const getState = useLineState()
  const page = useClassColor(canvasEdgeMarkerVariants(), "#ffffff")
  const look = getLook(edge, { ...getState(edge), isSelected })
  return getInks({ edge, drawing }, look, page, kit.look).map((ink) => (
    <CanvasInk key={ink.path} {...ink} />
  ))
}

/** Lines, their ends and what a colleague has picked among them. */
const CanvasLines = React.memo(function CanvasLines({
  lines,
  area,
  zoom,
}: {
  lines: readonly DrawnLine[]
  /** What's drawn of the canvas: the view with some room around it. */
  area: CanvasRect
  zoom: number
}) {
  const { kit, highlights } = useCanvasContext("CanvasEdge")
  const getLook = useLineLook()
  const getState = useLineState()
  const getMark = usePaletteMark()
  const page = useClassColor(canvasEdgeMarkerVariants(), "#ffffff")

  const own: DrawnLine[] = []
  const inks: Ink[] = []
  const rings: { id: string; color: string; path: string }[] = []
  for (const line of lines) {
    const { edge, drawing } = line
    const highlight = highlights.get(edge.id)
    if (highlight)
      rings.push({
        id: edge.id,
        color: getMark(highlight.color),
        path: drawing.path,
      })
    if (edge.type && kit.edges.get(edge.type)?.component) {
      own.push(line)
      continue
    }
    inks.push(...getInks(line, getLook(edge, getState(edge)), page, kit.look))
  }
  const bounds = getPathBounds(lines.map(({ drawing }) => drawing.path))
  const sheet = bounds && getCommonArea(bounds, area)
  if (!sheet) return null

  return (
    <CanvasSheet area={sheet} zoom={zoom}>
      {rings.map(({ id, color, path }) => (
        <Path
          key={id}
          data-slot="canvas-edge-highlight"
          d={path}
          fill="none"
          stroke={color}
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.5}
        />
      ))}
      {joinInks(inks).map(({ key, ...ink }) => (
        <CanvasInk key={key} {...ink} />
      ))}
      {own.map(({ edge, drawing }) => {
        const Component = kit.edges.get(edge.type ?? "")?.component
        return Component ? (
          <Component
            key={edge.id}
            edge={edge}
            drawing={drawing}
            isSelected={edge.selected === true}
          />
        ) : null
      })}
    </CanvasSheet>
  )
})

// MARK: Taking hold of a line

/** Points on screen a line's grips keep from the node, clear of a finger. */
const GRIP_REACH = 36

/** Where the selected lines can be taken hold of. */
function getGrips(
  lines: readonly DrawnLine[],
  kit: CanvasKitRegistry,
  zoom: number
): (CanvasGrip & { isSet: boolean })[] {
  return lines.flatMap(({ edge, drawing }) => {
    if (!edge.selected) return []
    const { start, end } = drawing
    // On a short line the two leave room for each other.
    const reach = Math.min(
      GRIP_REACH / zoom,
      Math.hypot(end.x - start.x, end.y - start.y) / 3
    )
    const ends =
      edge.reconnectable === false
        ? []
        : ([
            ["source", start],
            ["target", end],
          ] as const)
    const own = edge.type ? kit.edges.get(edge.type)?.component : undefined
    const bends = own ? [] : getEdgeBends(getBentLine(edge, drawing, kit))
    return [
      ...ends.map(([kind, tip]) => ({
        edgeId: edge.id,
        end: kind,
        bendKey: null,
        isSet: false,
        x: tip.x + tip.dx * reach,
        y: tip.y + tip.dy * reach,
      })),
      ...bends.map(({ key, x, y, isSet }) => ({
        edgeId: edge.id,
        end: null,
        bendKey: key,
        isSet,
        x,
        y,
      })),
    ]
  })
}

function getBentLine(
  edge: CanvasEdgeRecord,
  drawing: CanvasEdgeDrawing,
  kit: CanvasKitRegistry
) {
  return {
    type: getEdgeRoute(kit, edge.type),
    drawing,
    waypoints: edge.waypoints ?? [],
  }
}

function CanvasGrips({
  grips,
  zoom,
}: {
  grips: ReturnType<typeof getGrips>
  zoom: number
}) {
  const stroke = useClassColor(canvasGripVariants(), "#171717")
  const paper = useClassColor(canvasGripFillVariants(), "#ffffff")
  const bounds = getPathBounds(grips.map(({ x, y }) => `M${x} ${y}L${x} ${y}`))
  if (!bounds) return null
  return (
    <CanvasSheet area={bounds} zoom={zoom}>
      {grips.map(({ edgeId, end, bendKey, isSet, x, y }) => (
        <Circle
          key={`${edgeId}:${end ?? bendKey}`}
          data-slot={end ? "canvas-edge-grip" : "canvas-edge-bend"}
          cx={x}
          cy={y}
          r={6 / zoom}
          fill={isSet ? stroke : paper}
          stroke={stroke}
          strokeWidth={1.5 / zoom}
        />
      ))}
    </CanvasSheet>
  )
}

// MARK: Along the line

const CENTRED = "-translate-x-1/2 -translate-y-1/2"

/** The words on a line, and the button that puts a node there. */
const CanvasEdgeWords = React.memo(function CanvasEdgeWords({
  edge,
  drawing,
  showsInsert,
}: {
  edge: CanvasEdgeRecord
  drawing: CanvasEdgeDrawing
  showsInsert: boolean
}) {
  const canvas = useCanvasContext("CanvasEdge")
  const { api, labels, isEditable, isDisabled, mode } = canvas
  const mark = useCanvasValue(canvas, ({ draft }) => draft?.marks.get(edge.id))
  const words = getEdgeLabels(edge)
  const isSelected = edge.selected === true
  const canInsert =
    isEditable && !mark && (showsInsert || isSelected) && api.canInsert(edge.id)
  const canPress = mode !== "static" && !isDisabled && !mark
  return (
    <>
      <CanvasEndWords edge={edge} drawing={drawing} />
      {(words.middle || canInsert) && (
        <View
          data-slot="canvas-edge-label-anchor"
          pointerEvents="box-none"
          className="absolute"
          style={{ left: drawing.label.x, top: drawing.label.y }}
        >
          <View className={cn("flex-row items-center", CENTRED)}>
            {words.middle && (
              <Pressable
                accessible={false}
                pointerEvents={canPress ? "auto" : "none"}
                onPress={() => api.select({ edgeIds: [edge.id] })}
                onLongPress={() => {
                  if (!isSelected) api.select({ edgeIds: [edge.id] })
                  api.openMenu({
                    kind: "edge",
                    id: edge.id,
                    point: api.canvasToScreen(drawing.label),
                  })
                }}
              >
                <CanvasEdgeLabel isSelected={isSelected}>
                  {words.middle}
                </CanvasEdgeLabel>
              </Pressable>
            )}
            {canInsert && (
              <CanvasEdgeInsert
                label={labels.insertNode}
                isAlone={!words.middle}
                onPress={() =>
                  api.openInsert(
                    { edgeId: edge.id },
                    api.canvasToScreen(drawing.label)
                  )
                }
              />
            )}
          </View>
        </View>
      )}
    </>
  )
})

function CanvasEdgeInsert({
  label,
  isAlone,
  onPress,
}: {
  label: string
  isAlone: boolean
  onPress: () => void
}) {
  const [size] = useCSSVariable(["--density-icon-16"])
  return (
    <Pressable
      data-slot="canvas-edge-insert"
      data-alone={isAlone}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      className="cn-canvas-edge-insert items-center justify-center"
    >
      <PlusIcon size={Number.parseFloat(String(size)) || 16} />
    </Pressable>
  )
}

/** Words by one end of a line, such as how many of something it joins. */
function CanvasEndWords({
  edge,
  drawing,
}: {
  edge: CanvasEdgeRecord
  drawing: CanvasEdgeDrawing
}) {
  const words = getEdgeLabels(edge)
  return (["start", "end"] as const).map((end) => {
    const { x, y } = end === "start" ? drawing.startLabel : drawing.endLabel
    return words[end] ? (
      <View
        key={end}
        pointerEvents="none"
        className="absolute"
        style={{ left: x, top: y }}
      >
        <CanvasEndLabel isSelected={edge.selected === true}>
          {words[end]}
        </CanvasEndLabel>
      </View>
    ) : null
  })
}

function CanvasEndLabel({
  isSelected,
  children,
}: {
  isSelected: boolean
  children: string
}) {
  const fontFamily = useLookFont(useCanvasContext("CanvasEdge").kit.look)
  return (
    <View
      data-slot="canvas-edge-end-label"
      className={cn("cn-canvas-edge-end-label", CENTRED)}
    >
      <Text
        numberOfLines={1}
        data-selected={isSelected}
        className="cn-canvas-edge-end-label-text"
        style={fontFamily ? { fontFamily } : undefined}
      >
        {children}
      </Text>
    </View>
  )
}

function CanvasEdgeLabel({
  className,
  isSelected = false,
  children,
  ...props
}: React.ComponentProps<typeof View> & { isSelected?: boolean }) {
  const fontFamily = useLookFont(useCanvasContext("CanvasEdge").kit.look)
  return (
    <View
      data-slot="canvas-edge-label"
      className={cn("cn-canvas-edge-label justify-center", className)}
      {...props}
    >
      <Text
        numberOfLines={1}
        data-selected={isSelected}
        className="cn-canvas-edge-label-text"
        style={fontFamily ? { fontFamily } : undefined}
      >
        {children}
      </Text>
    </View>
  )
}

// MARK: Lines that move

type MovingLine = {
  edge: CanvasEdgeRecord
  source: CanvasTouchNode
  target: CanvasTouchNode
  type: string | undefined
  lane: number
  /** Both its ends move, so its bends go along. */
  isCarried: boolean
  bend: {
    live: Extract<CanvasLive, { kind: "bend" }>
    bend: CanvasEdgeBend
  } | null
}

/** The line as its ends move, worked out on the UI thread. */
function useMovingDrawing({
  edge,
  source,
  target,
  type,
  lane,
  isCarried,
  bend,
}: MovingLine) {
  const { moved } = useCanvasSurface("CanvasEdge")
  const { sourceHandle, targetHandle, waypoints } = edge
  const { start: startMarker, end: endMarker } = getEdgeMarkers(edge)
  const line = bend?.live.line
  const grip = bend?.bend
  return useDerivedValue(() => {
    const delta = moved.get()
    const points =
      line && grip
        ? getBentWaypoints(line, grip, delta)
        : isCarried
          ? waypoints?.map(({ x, y }) => ({ x: x + delta.x, y: y + delta.y }))
          : waypoints
    return getEdgeDrawing(
      getTouchAnchor(source, "source", sourceHandle),
      getTouchAnchor(target, "target", targetHandle),
      {
        type,
        lane,
        startMarker,
        endMarker,
        waypoints: points,
        isQuick: true,
      }
    )
  })
}

type Drawing = Readonly<SharedValue<CanvasEdgeDrawing>>

/** What a line is drawn with where no look says otherwise. */
const drawPlain: CanvasLook["drawLine"] = (path) => {
  "worklet"
  return path
}

/** What's at a moving line's end, each fill as a path of its own. */
function CanvasMovingMark({
  id,
  drawing,
  end,
  marker,
  color,
  page,
  width,
}: {
  id: string
  drawing: Drawing
  end: "start" | "end"
  marker: CanvasEdgeMarker
  color: string
  page: string
  width: number
}) {
  const fills = new Set(getMarkerParts(marker, NO_TIP).map(({ fill }) => fill))
  return [...fills].map((fill) => (
    <CanvasMovingPart
      key={fill}
      id={id}
      drawing={drawing}
      end={end}
      marker={marker}
      part={fill}
      fill={fill === "line" ? color : fill === "surface" ? page : "none"}
      color={color}
      width={width}
    />
  ))
}

const NO_TIP: CanvasEdgeTip = { x: 0, y: 0, dx: 1, dy: 0 }

function CanvasMovingPart({
  id,
  drawing,
  end,
  marker,
  part,
  fill,
  color,
  width,
}: {
  id: string
  drawing: Drawing
  end: "start" | "end"
  marker: CanvasEdgeMarker
  part: "line" | "surface" | "none"
  fill: string
  color: string
  width: number
}) {
  const drawLook =
    useCanvasContext("CanvasEdge").kit.look?.drawLine ?? drawPlain
  const isInked = part === "none"
  const animatedProps = useAnimatedProps(() => {
    const path = getMarkerParts(marker, drawing.get()[end])
      .filter((one) => one.fill === part)
      .map((one) => one.path)
      .join("")
    return { d: isInked ? drawLook(path, `${id}-${end}-0`) : path }
  })
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      fill={fill}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
}

const CanvasMovingLine = React.memo(function CanvasMovingLine(
  props: MovingLine
) {
  const { edge } = props
  const { highlights, kit } = useCanvasContext("CanvasEdge")
  const getMark = usePaletteMark()
  const drawing = useMovingDrawing(props)
  const getLook = useLineLook()
  const getState = useLineState()
  const look = getLook(edge, getState(edge))
  const page = useClassColor(canvasEdgeMarkerVariants(), "#ffffff")
  const markers = getEdgeMarkers(edge)
  const animatedProps = useAnimatedProps(() => ({ d: drawing.get().path }))
  const highlight = highlights.get(edge.id)
  const { color, width, dashes, opacity } = look
  const { id } = edge
  const drawLook = kit.look?.drawLine ?? drawPlain
  const isDashed = dashes !== undefined
  // The same line it was standing still, drawn again between its ends.
  const lineProps = useAnimatedProps(() => ({
    d: drawLook(drawing.get().path, id, isDashed),
  }))
  return (
    <G opacity={opacity}>
      {highlight && (
        <AnimatedPath
          animatedProps={animatedProps}
          fill="none"
          stroke={getMark(highlight.color)}
          strokeWidth={7}
          strokeLinecap="round"
          opacity={0.5}
        />
      )}
      <AnimatedPath
        data-slot="canvas-edge"
        animatedProps={lineProps}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeDasharray={dashes}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <CanvasMovingMark
        id={id}
        drawing={drawing}
        end="start"
        marker={markers.start}
        color={color}
        page={page}
        width={width}
      />
      <CanvasMovingMark
        id={id}
        drawing={drawing}
        end="end"
        marker={markers.end}
        color={color}
        page={page}
        width={width}
      />
    </G>
  )
})

/** A moving line's words, in the layer that pans and zooms. */
const CanvasMovingWords = React.memo(function CanvasMovingWords(
  props: MovingLine
) {
  const drawing = useMovingDrawing(props)
  const words = getEdgeLabels(props.edge)
  const isSelected = props.edge.selected === true
  return (
    <>
      {words.start && (
        <CanvasMovingLabel drawing={drawing} at="startLabel">
          <CanvasEndLabel isSelected={isSelected}>{words.start}</CanvasEndLabel>
        </CanvasMovingLabel>
      )}
      {words.end && (
        <CanvasMovingLabel drawing={drawing} at="endLabel">
          <CanvasEndLabel isSelected={isSelected}>{words.end}</CanvasEndLabel>
        </CanvasMovingLabel>
      )}
      {words.middle && (
        <CanvasMovingLabel drawing={drawing} at="label">
          <View className={CENTRED}>
            <CanvasEdgeLabel isSelected={isSelected}>
              {words.middle}
            </CanvasEdgeLabel>
          </View>
        </CanvasMovingLabel>
      )}
    </>
  )
})

function CanvasMovingLabel({
  drawing,
  at,
  children,
}: {
  drawing: Drawing
  at: "label" | "startLabel" | "endLabel"
  children: React.ReactNode
}) {
  const style = useAnimatedStyle(() => {
    const { x, y } = drawing.get()[at]
    return { transform: [{ translateX: x }, { translateY: y }] }
  })
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute top-0 left-0"
      style={style}
    >
      {children}
    </Animated.View>
  )
}

/** The lines a gesture moves, as the UI thread takes them. */
function getMovingLines(
  live: CanvasLive | null,
  edges: readonly CanvasEdgeRecord[],
  touch: ReadonlyMap<string, CanvasTouchNode>,
  kit: CanvasKitRegistry,
  lanes: ReadonlyMap<string, number>
): MovingLine[] {
  if (!live || live.kind === "connect") return []
  return edges.flatMap((edge): MovingLine[] => {
    if (!live.edgeIds.has(edge.id)) return []
    const source = touch.get(edge.source)
    const target = touch.get(edge.target)
    if (!source || !target) return []
    const bend =
      live.kind === "bend"
        ? getEdgeBends(live.line).find(({ key }) => key === live.bendKey)
        : undefined
    return [
      {
        edge,
        source,
        target,
        type: getEdgeRoute(kit, edge.type),
        lane: lanes.get(edge.id) ?? 0,
        isCarried:
          live.kind === "drag" &&
          live.nodeIds.has(edge.source) &&
          live.nodeIds.has(edge.target),
        bend: live.kind === "bend" && bend ? { live, bend } : null,
      },
    ]
  })
}

// MARK: The line being dragged

const OPPOSITE: Record<CanvasSide, CanvasSide> = {
  top: "bottom",
  right: "left",
  bottom: "top",
  left: "right",
}

/**
 * The line drawn while a connection is dragged, as it'll be once it's made;
 * dashed red over a target it can't take.
 */
function CanvasConnectionLine({
  live,
  touch,
}: {
  live: Extract<CanvasLive, { kind: "connect" }>
  touch: ReadonlyMap<string, CanvasTouchNode>
}) {
  const { api, kit } = useCanvasContext("CanvasConnectionLine")
  const { from, edgeId, aim } = live
  const source = touch.get(from.nodeId)
  const isTaken = aim?.refusal === null
  const other = aim && isTaken ? touch.get(aim.nodeId) : undefined
  if (!source) return null
  const look: Partial<CanvasEdgeRecord> =
    (edgeId ? api.getEdge(edgeId) : undefined) ??
    api.getEdgeDefaults({ source: from.nodeId, target: other?.id })
  return (
    <CanvasOpenLine
      from={source}
      fromHandle={from.handleId}
      to={other ?? null}
      toHandle={aim?.handleId ?? null}
      isBackwards={from.kind === "target"}
      type={getEdgeRoute(kit, look.type)}
      look={look}
      status={aim ? (isTaken ? "valid" : "invalid") : "none"}
    />
  )
}

function CanvasOpenLine({
  from,
  fromHandle,
  to,
  toHandle,
  isBackwards,
  type,
  look,
  status,
}: {
  from: CanvasTouchNode
  fromHandle: string | null
  to: CanvasTouchNode | null
  toHandle: string | null
  /** It's drawn from the end that stays, which is the target. */
  isBackwards: boolean
  type: string | undefined
  look: Partial<CanvasEdgeRecord>
  status: "valid" | "invalid" | "none"
}) {
  const { x, y, zoom, finger } = useCanvasSurface("CanvasConnectionLine")
  const none = useClassColor(canvasConnectionLineVariants(), "#8a8a8a")
  const valid = useClassColor(canvasConnectionLineValidVariants(), "#171717")
  const invalid = useClassColor(
    canvasConnectionLineInvalidVariants(),
    "#dc2626"
  )
  const paper = useClassColor(canvasConnectionEndVariants(), "#ffffff")
  const page = useClassColor(canvasEdgeMarkerVariants(), "#ffffff")
  const color =
    status === "valid" ? valid : status === "invalid" ? invalid : none
  const markers = getEdgeMarkers(look)
  const { start: startMarker, end: endMarker } = markers
  const width = getEdgeWidth(look.line)

  const drawing = useDerivedValue(() => {
    const own = getTouchAnchor(
      from,
      isBackwards ? "target" : "source",
      fromHandle
    )
    const { x: left, y: top } = finger.get()
    const point = {
      x: (left - x.get()) / zoom.get(),
      y: (top - y.get()) / zoom.get(),
    }
    const pointer = { ...point, width: 0, height: 0 }
    const side =
      own.handle?.side ??
      own.side ??
      getFacingSides(own.box, pointer)[0] ??
      "right"
    const other: CanvasEdgeAnchor = to
      ? getTouchAnchor(to, isBackwards ? "source" : "target", toHandle)
      : { box: pointer, handle: { ...point, side: OPPOSITE[side] } }
    return getEdgeDrawing(
      isBackwards ? other : own,
      isBackwards ? own : other,
      {
        type,
        startMarker,
        endMarker,
        isQuick: true,
      }
    )
  })
  const drawLook =
    useCanvasContext("CanvasConnectionLine").kit.look?.drawLine ?? drawPlain
  const isDashed = status === "invalid"
  const animatedProps = useAnimatedProps(() => ({
    d: drawLook(drawing.get().path, "connection", isDashed),
  }))
  const isJoined = to !== null
  const endProps = useAnimatedProps(() => {
    const { x: left, y: top } = finger.get()
    const { start, end } = drawing.get()
    const tip = isBackwards ? start : end
    return isJoined
      ? { cx: tip.x, cy: tip.y }
      : {
          cx: (left - x.get()) / zoom.get(),
          cy: (top - y.get()) / zoom.get(),
        }
  })
  return (
    <>
      <AnimatedPath
        data-slot="canvas-connection-line"
        animatedProps={animatedProps}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeDasharray={status === "invalid" ? "4 4" : undefined}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {(["start", "end"] as const).map((end) => (
        <CanvasMovingMark
          key={end}
          id="connection"
          drawing={drawing}
          end={end}
          marker={markers[end]}
          color={color}
          page={page}
          width={width}
        />
      ))}
      <AnimatedCircle
        animatedProps={endProps}
        r={3}
        fill={status === "valid" ? color : paper}
        stroke={color}
        strokeWidth={1.5}
      />
    </>
  )
}

export {
  CanvasConnectionLine,
  CanvasEdge,
  CanvasEdgeLabel,
  CanvasEdgeWords,
  CanvasGrips,
  CanvasLines,
  CanvasMovingLine,
  CanvasMovingWords,
  CanvasSheet,
  drawLine,
  getBentLine,
  getCommonArea,
  getGrips,
  getMovingLines,
  getWaypointsAfter,
  type DrawnLine,
  type MovingLine,
}
