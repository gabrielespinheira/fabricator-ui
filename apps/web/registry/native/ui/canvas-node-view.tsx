import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import Animated, { useAnimatedStyle } from "react-native-reanimated"
import Svg, { Path } from "react-native-svg"
import { useUniwind } from "uniwind"

import { useCanvasValue } from "@/registry/fabricator/shared/hooks/use-canvas"
import {
  type CanvasApi,
  type CanvasHighlight,
} from "@/registry/fabricator/shared/lib/canvas-controller"
import { getNudge } from "@/registry/fabricator/shared/lib/canvas-keyboard"
import {
  type CanvasNodeComponent,
  type CanvasNodeProps,
  getKindName,
  getKindPorts,
  isGrowing,
  isSizedByData,
} from "@/registry/fabricator/shared/lib/canvas-kit-model"
import { getPortKey } from "@/registry/fabricator/shared/lib/canvas-model"
import { type CanvasPlacedNode } from "@/registry/native/lib/canvas-placed-model"
import {
  type CanvasSurface,
  useCanvasGesture,
  useCanvasSurface,
} from "@/registry/native/lib/canvas-surface"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import {
  CanvasDrawnPartsContext,
  CanvasNodeContext,
  type CanvasNodeState,
  useCanvasContext,
  useCanvasNode,
} from "@/registry/native/ui/canvas-context"
import {
  CANVAS_NODE_TYPES,
  CanvasKindNode,
  CanvasNodeField,
  CanvasNodeResizer,
  CanvasPorts,
} from "@/registry/native/ui/canvas-node"
import { Text } from "@/registry/native/ui/text"

// What the engine draws for each node: the component its kind names, and
// around it what a canvas adds to any of them, as on the website: grips to
// resize, the ports a kind declares when its component draws none, a field to
// rename it in, dots on a shape's sides. It stands where a shared value says,
// so a drag moves it without React.

const NUDGE_DIRECTIONS = ["left", "right", "up", "down"] as const
/** One step of a move made with an accessibility action. */
const NUDGE = 20

/** What a line being dragged would do here, or null while it's elsewhere. */
function useDropState(surface: CanvasSurface, id: string) {
  return useCanvasGesture(surface, (live) => {
    if (live?.kind !== "connect" || live.aim?.nodeId !== id) return null
    return live.aim.refusal === null ? "valid" : "invalid"
  })
}

/** The node a line being dragged would join: a ring round it, or its shape. */
function CanvasDropMark({ placed }: { placed: CanvasPlacedNode }) {
  const state = useDropState(useCanvasSurface("CanvasNodeView"), placed.node.id)
  if (!state) return null
  return (
    <View
      pointerEvents="none"
      data-slot="canvas-drop-zone"
      data-state={state}
      data-outlined={placed.outline !== null}
      className="cn-canvas-drop-zone absolute"
    />
  )
}

// MARK: Shapes, which take a line anywhere on their edge

/** A dot on each side of the selected shape: a line from one keeps to it. */
function CanvasSides({ placed }: { placed: CanvasPlacedNode }) {
  const node = useCanvasNode()
  const { isEditable } = useCanvasContext("CanvasNodeView")
  const surface = useCanvasSurface("CanvasNodeView")
  const over = useCanvasGesture(surface, (live) =>
    live?.kind === "connect" && live.aim?.nodeId === node.id
      ? (live.aim.handleId ?? "")
      : null
  )
  const isShown = node.isSelected && isEditable && node.isConnectable
  if (!isShown && over === null) return null
  return placed.handles
    .filter(({ isSide }) => isSide)
    .map(({ side, x, y }) => (
      <View
        key={side}
        pointerEvents="none"
        data-slot="canvas-side"
        className="absolute"
        style={{ left: x, top: y }}
      >
        <View
          data-slot="canvas-handle-dot"
          data-over={over === side}
          className="cn-canvas-side-dot -translate-x-1/2 -translate-y-1/2"
        />
      </View>
    ))
}

// MARK: The node

const NOTHING_DRAWN = { handles: 0, fields: 0 }

/** Which parts to add because a node's component draws none of its own. */
function useMissingParts(hasPorts: boolean, isEditing: boolean) {
  const drawn = React.useRef({ ...NOTHING_DRAWN })
  const [missing, setMissing] = React.useState({ ports: false, field: false })
  // After every render: the component's own parts have counted themselves in
  // by then, and any render of it may have drawn others.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useLayoutEffect(() => {
    const ports = hasPorts && drawn.current.handles === 0
    const field = isEditing && drawn.current.fields === 0
    if (missing.ports !== ports || missing.field !== field)
      setMissing({ ports, field })
  })
  return { drawn, missing }
}

/** The kind's component, which draws again only when something it's given changes. */
const CanvasNodeBody = React.memo(function CanvasNodeBody({
  component: Component,
  ...props
}: CanvasNodeProps & { component: CanvasNodeComponent }) {
  return <Component {...props} />
})

const NO_PORTS: ReadonlySet<string> = new Set()
const BUILT_IN = new Map<string, CanvasNodeComponent>(
  Object.entries(CANVAS_NODE_TYPES)
)

function useNodeState({ node, definition }: CanvasPlacedNode) {
  const { api, store, isEditable } = useCanvasContext("CanvasNodeView")
  const { id, status, result, color } = node
  const subscribe = React.useCallback(
    (onChange: () => void) => api.subscribeToNode(id, onChange),
    [api, id]
  )
  const getMeta = () => api.getNodeMeta(id)
  const meta = React.useSyncExternalStore(subscribe, getMeta, getMeta)
  const { mark, isCurrent, highlight, editing, isReceiving } = useCanvasValue(
    { store },
    (state) => ({
      mark: state.draft?.marks.get(id),
      isCurrent: state.draft?.currentIds?.has(id) ?? false,
      highlight: state.highlights.get(id),
      editing: state.editing?.nodeId === id ? state.editing : null,
      isReceiving: state.dropTarget === id,
    })
  )
  const isDragging = useCanvasGesture(
    useCanvasSurface("CanvasNodeView"),
    (live) => live?.kind === "drag" && live.nodeIds.has(id)
  )
  const invalid = node.invalid ?? meta?.issue
  const isSelected = node.selected === true
  const isLocked = node.locked === true
  const isCollapsed = node.collapsed === true
  const isSized = node.width !== undefined || isSizedByData(definition)
  // A proposal isn't in the graph yet, so it's named from what's drawn.
  const name = mark || !meta ? getKindName(node, definition) : meta.name
  const description = meta?.description ?? ""
  const isPending = meta?.isPending ?? false
  const isConnectable = isEditable && node.connectable !== false
  const connectedPorts = meta?.connectedPorts ?? NO_PORTS
  const state = React.useMemo<CanvasNodeState>(
    () => ({
      id,
      name,
      description,
      status,
      result,
      color,
      invalid,
      isSelected,
      isDragging,
      isPending,
      isConnectable,
      isLocked,
      isCollapsed,
      isSized,
      isReceiving,
      mark,
      isCurrent,
      connectedPorts,
    }),
    [
      id,
      name,
      description,
      status,
      result,
      color,
      invalid,
      isSelected,
      isDragging,
      isPending,
      isConnectable,
      isLocked,
      isCollapsed,
      isSized,
      isReceiving,
      mark,
      isCurrent,
      connectedPorts,
    ]
  )
  return { state, highlight, editing }
}

/** Opens a node's menu by its corner, for someone who doesn't touch it. */
function openNodeMenu(api: CanvasApi, id: string) {
  if (!api.getNode(id)?.selected) api.select({ nodeIds: [id] })
  const box = api.getNodeBounds(id)
  api.openMenu({
    kind: "node",
    id,
    point: api.canvasToScreen(box ?? { x: 0, y: 0 }),
  })
}

/**
 * VoiceOver and TalkBack reach every gesture through actions: open, the menu,
 * connect, delete and a nudge each way.
 */
function useNodeActions({ id, isCollapsed, isLocked }: CanvasNodeState) {
  const { api, labels, isEditable } = useCanvasContext("CanvasNodeView")
  const canChange = isEditable && !isLocked
  const accessibilityActions = [
    { name: "activate", label: labels.open },
    { name: "longpress", label: labels.actions },
    ...(canChange && isCollapsed
      ? [{ name: "expand", label: labels.expand }]
      : []),
    ...(canChange
      ? [
          { name: "connect", label: labels.connectTo },
          { name: "delete", label: labels.delete },
          ...NUDGE_DIRECTIONS.map((direction) => ({
            name: `move-${direction}`,
            label: labels.move[direction],
          })),
        ]
      : []),
  ]
  const run = (action: string) => {
    if (action === "activate") {
      api.select({ nodeIds: [id] })
      api.openNode(id)
    } else if (action === "longpress") openNodeMenu(api, id)
    else if (action === "expand") api.setCollapsed([id], false)
    else if (action === "connect") api.openConnect(id)
    else if (action === "delete") api.deleteElements({ nodeIds: [id] })
    else {
      const direction = NUDGE_DIRECTIONS.find(
        (value) => action === `move-${value}`
      )
      if (direction)
        api.moveNodes([id], getNudge(direction, false, NUDGE), `nudge:${id}`)
    }
  }
  return { accessibilityActions, run }
}

/** Over every node that isn't selected or being dragged. */
const RAISED = 1000

function CanvasNodeRenderer({ placed }: { placed: CanvasPlacedNode }) {
  const { node, definition, box, isOpen } = placed
  const { id, data } = node
  const type = node.type ?? "default"
  const surface = useCanvasSurface("CanvasNodeView")
  const { addNode, measure, getPlace } = surface
  const { state, highlight, editing } = useNodeState(placed)
  const { accessibilityActions, run } = useNodeActions(state)
  const { theme } = useUniwind()
  const ref = React.useRef<React.ComponentRef<typeof View> | null>(null)
  React.useLayoutEffect(() => addNode(id, ref), [addNode, id])

  const place = getPlace(id, { x: box.x, y: box.y })
  const style = useAnimatedStyle(() => {
    const { x, y } = place.get()
    return { transform: [{ translateX: x }, { translateY: y }] }
  })

  const ports = getKindPorts(definition, data)
  const isOwn = definition?.component !== undefined
  const { drawn, missing } = useMissingParts(
    isOwn && ports.length > 0,
    editing !== null
  )
  // A row moved in a table takes its lines along, though the table's size stays.
  const portKey = ports.map((port) => getPortKey(port.kind, port.id)).join()
  React.useLayoutEffect(() => measure(id), [id, measure, portKey])

  const grows = isGrowing(definition)
  const isRaised = state.isSelected || state.isDragging
  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      pointerEvents="box-none"
      data-slot="canvas-node-frame"
      // Its field has to be reachable while its text is edited.
      accessible={editing === null}
      accessibilityRole="button"
      accessibilityLabel={state.name}
      accessibilityHint={state.description}
      accessibilityState={{
        selected: state.isSelected,
        disabled: state.isPending,
      }}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={(event) => run(event.nativeEvent.actionName)}
      onLayout={() => measure(id)}
      className="absolute top-0 left-0"
      style={[
        {
          width: node.width,
          height: grows ? undefined : node.height,
          minHeight: grows ? node.height : undefined,
          zIndex: (node.zIndex ?? 0) + (isRaised && !isOpen ? RAISED : 0),
          mixBlendMode: definition?.isHighlight?.(node.data)
            ? theme === "dark"
              ? "screen"
              : "multiply"
            : undefined,
        },
        style,
      ]}
    >
      <CanvasNodeContext value={state}>
        <CanvasDrawnPartsContext value={drawn}>
          <CanvasNodeBody
            component={
              definition?.component ?? BUILT_IN.get(type) ?? CanvasKindNode
            }
            id={id}
            type={type}
            data={data}
            selected={state.isSelected}
            dragging={state.isDragging}
            isConnectable={state.isConnectable}
            status={state.status}
            invalid={state.invalid}
            width={box.width || undefined}
            height={box.height || undefined}
          />
        </CanvasDrawnPartsContext>
        {isOwn && definition.resize && (
          <CanvasNodeResizer
            {...(typeof definition.resize === "object"
              ? definition.resize
              : {})}
          />
        )}
        {missing.ports && <CanvasPorts ports={ports} />}
        {definition?.anchors === "outline" && <CanvasSides placed={placed} />}
        {missing.field && editing && (
          <View
            data-slot="canvas-node-rename"
            className="cn-canvas-node-rename absolute inset-x-0"
          >
            <CanvasNodeField editing={editing} />
          </View>
        )}
        {highlight && <CanvasNodeHighlight {...highlight} />}
        <CanvasDropMark placed={placed} />
      </CanvasNodeContext>
    </Animated.View>
  )
}

/** The ring of someone else's selection, with their name on it. */
function CanvasNodeHighlight({ color, label }: CanvasHighlight) {
  const mark = usePaletteMark()(color)
  return (
    <View
      pointerEvents="none"
      data-slot="canvas-node-highlight"
      className="cn-canvas-node-highlight absolute"
      style={{ borderColor: mark }}
    >
      <View
        className="cn-canvas-node-highlight-label absolute"
        style={{ backgroundColor: mark }}
      >
        <Text numberOfLines={1} className="cn-canvas-node-highlight-label-text">
          {label}
        </Text>
      </View>
    </View>
  )
}

const CanvasNodeView = React.memo(CanvasNodeRenderer)

export { CanvasNodeView, openNodeMenu }
