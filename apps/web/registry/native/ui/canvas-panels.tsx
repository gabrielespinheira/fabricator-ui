// What sits on a native Canvas and around it: panels in its corners, the
// controls, the library, the outline, the issues, and what it says while it's
// empty, loading or failed. Each one finds the nearest canvas, or takes a
// `controller` and goes anywhere on the screen.
import * as React from "react"
import {
  CircleAlertIcon,
  WorkflowIcon,
} from "@fabricator-ui/icons-react-native"
import { useEffectEvent as useLatestCallback } from "@rn-primitives/hooks"
import { Portal } from "@rn-primitives/portal"
import { cn } from "cn"
import { Pressable, ScrollView, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import { useCanvasValue } from "@/registry/fabricator/shared/hooks/use-canvas"
import { type CanvasController } from "@/registry/fabricator/shared/lib/canvas-controller"
import {
  type CanvasEdge,
  type CanvasPosition,
  getReadingOrder,
} from "@/registry/fabricator/shared/lib/canvas-model"
import {
  findEntries,
  getCommands,
  getFirstEntries,
  getMenuGroups,
  goToNode,
  groupEntries,
} from "@/registry/fabricator/shared/lib/canvas-picker-model"
import { isDrawingGesture } from "@/registry/fabricator/shared/lib/canvas-tool-model"
import { type CanvasPanelPosition } from "@/registry/fabricator/shared/lib/canvas-viewport"
import { CanvasSurfaceContext } from "@/registry/native/lib/canvas-surface"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import { useFeedback } from "@/registry/native/lib/feedback"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import { PortalScope, usePortalScope } from "@/registry/native/lib/portal-scope"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/registry/native/ui/alert"
import { Button } from "@/registry/native/ui/button"
import {
  CanvasContext,
  type CanvasLibraryEntry,
  useCanvasContext,
  useIsNarrow,
} from "@/registry/native/ui/canvas-context"
import { CANVAS_ICONS, getCanvasIcon } from "@/registry/native/ui/canvas-icons"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Input } from "@/registry/native/ui/input"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"

type CanvasPartProps = {
  /** The canvas it belongs to; the nearest one when unset. */
  controller?: CanvasController
}

// MARK: Panels

/** Set inside a panel, so a bar placed in one doesn't make another. */
const CanvasPanelContext = React.createContext(false)

const subscribeToNothing = () => () => {}

/** A box in a corner of the canvas for controls and panels. */
function CanvasPanel({
  position = "top-start",
  covers = false,
  className,
  style,
  onLayout,
  ...props
}: Omit<React.ComponentProps<typeof View>, "ref"> & {
  /** Where on the canvas it sits. */
  position?: CanvasPanelPosition
  /** Takes the place of the other panels there for as long as it's shown. */
  covers?: boolean
}) {
  const canvas = React.useContext(CanvasContext)
  const surface = React.useContext(CanvasSurfaceContext)
  const element = React.useRef<React.ComponentRef<typeof View> | null>(null)
  const padding = parseNumber(useCSSVariable("--density-12"), 12)
  // Its place on the canvas, so a fit keeps clear of it.
  React.useLayoutEffect(
    () =>
      canvas
        ?.get()
        .api.registerPanel(
          () => surface?.getPanelBox(element, position, padding) ?? null,
          covers ? { covers: position } : undefined
        ),
    [canvas, covers, padding, position, surface]
  )
  // Along the bottom a narrow canvas has no room for three side by side: the
  // corners rise clear of the bar between them.
  const isBottom = position.startsWith("bottom")
  const placePanels = () => canvas?.get().api.placePanels()
  React.useLayoutEffect(
    () => (isBottom ? () => canvas?.get().api.placePanels() : undefined),
    [canvas, isBottom]
  )
  const lift = React.useSyncExternalStore(
    canvas?.subscribe ?? subscribeToNothing,
    () => canvas?.get().panelLifts[position] ?? 0
  )
  const isCovered =
    React.useSyncExternalStore(
      canvas?.subscribe ?? subscribeToNothing,
      () => canvas?.get().coveredPanels.includes(position) ?? false
    ) && !covers
  return (
    <CanvasPanelContext.Provider value>
      <View
        ref={element}
        collapsable={false}
        data-slot="canvas-panel"
        data-position={position}
        data-covered={isCovered}
        pointerEvents={isCovered ? "none" : "box-none"}
        importantForAccessibility={isCovered ? "no-hide-descendants" : "auto"}
        accessibilityElementsHidden={isCovered}
        className={cn("cn-canvas-panel absolute z-10 flex-row", className)}
        style={[style, lift > 0 ? { bottom: lift } : undefined]}
        onLayout={(event) => {
          onLayout?.(event)
          if (isBottom) placePanels()
        }}
        {...props}
      />
    </CanvasPanelContext.Provider>
  )
}

/** Whether a part has to find its own place, or already has one. */
function useIsDocked() {
  const isInPanel = React.useContext(CanvasPanelContext)
  const canvas = React.useContext(CanvasContext)
  return canvas !== null && !isInPanel
}

/** How a panel stacks what's in it: from its edge inwards, by its side. */
function getPanelStack(position: CanvasPanelPosition) {
  return cn(
    position.startsWith("bottom") ? "flex-col-reverse" : "flex-col",
    position.endsWith("start")
      ? "items-start"
      : position.endsWith("end")
        ? "items-end"
        : "items-center"
  )
}

// MARK: Controls

/** The zoom in whole percents, so a pan draws nothing again. */
function useZoomPercent({ api }: Pick<CanvasController, "api">) {
  return React.useSyncExternalStore(api.subscribeToViewport, () =>
    Math.round(api.getViewport().zoom * 100)
  )
}

const ZOOM_COMMANDS = ["zoom-in", "zoom-out", "zoom-reset", "fit"]

function CanvasControlButton({
  label,
  ...props
}: React.ComponentProps<typeof Button> & { label: string }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      accessibilityLabel={label}
      {...props}
    />
  )
}

function CanvasControlsSeparator() {
  return (
    <View
      data-slot="canvas-controls-separator"
      className="cn-canvas-controls-separator"
    />
  )
}

/** Zoom, fit, lock, undo and redo, in a bar at the top centre. */
function CanvasControls({
  controller,
  position = "top-center",
  hasHistory = true,
  className,
}: CanvasPartProps & {
  /** Where on the canvas it sits, when it isn't in a panel. */
  position?: CanvasPanelPosition
  /** Undo and redo; shown in edit mode. */
  hasHistory?: boolean
  className?: string
}) {
  const canvas = useCanvasContext("CanvasControls", controller)
  const { api, labels, mode, isLocked, canUndo, canRedo, tools, viewReason } =
    canvas
  const percent = useZoomPercent(canvas)
  const isDocked = useIsDocked()
  const isNarrow = useIsNarrow()
  const [isZoomOpen, setZoomOpen] = React.useState(false)
  const isEdit = mode === "edit"
  // On a phone two fingers zoom, and the toolbar has Fit. Without one, the
  // percentage opens both as a menu.
  const hasZoom = !(isNarrow && isEdit && tools.length > 0)

  const bar = (
    <View
      data-slot="canvas-controls"
      accessibilityRole="toolbar"
      accessibilityLabel={labels.controls}
      className={cn(
        "cn-canvas-controls flex-row items-center",
        !isDocked && className
      )}
    >
      {hasZoom && (
        <>
          {!isNarrow && (
            <CanvasControlButton label={labels.zoomOut} onPress={api.zoomOut}>
              {CANVAS_ICONS["zoom-out"]}
            </CanvasControlButton>
          )}
          <Button
            variant="ghost"
            size="sm"
            accessibilityLabel={`${labels.zoomMenu} ${percent}%`}
            onPress={() => setZoomOpen(true)}
            className="cn-canvas-zoom"
          >
            {`${percent}%`}
          </Button>
          {!isNarrow && (
            <CanvasControlButton label={labels.zoomIn} onPress={api.zoomIn}>
              {CANVAS_ICONS["zoom-in"]}
            </CanvasControlButton>
          )}
          <CanvasControlsSeparator />
          <CanvasControlButton
            label={labels.fitView}
            onPress={() => api.fitView()}
          >
            {CANVAS_ICONS.fit}
          </CanvasControlButton>
        </>
      )}
      {isEdit && (
        <CanvasControlButton
          label={labels.lock}
          aria-pressed={isLocked}
          onPress={() => api.setLocked(!isLocked)}
        >
          {isLocked ? CANVAS_ICONS.lock : CANVAS_ICONS.unlock}
        </CanvasControlButton>
      )}
      {isEdit && hasHistory && (
        <>
          <CanvasControlsSeparator />
          <CanvasControlButton
            label={labels.undo}
            disabled={!canUndo || isLocked}
            onPress={api.undo}
          >
            {CANVAS_ICONS.undo}
          </CanvasControlButton>
          <CanvasControlButton
            label={labels.redo}
            disabled={!canRedo || isLocked}
            onPress={api.redo}
          >
            {CANVAS_ICONS.redo}
          </CanvasControlButton>
        </>
      )}
      <ControlSheet
        open={isZoomOpen}
        onOpenChange={setZoomOpen}
        label={labels.zoomMenu}
        groups={getMenuGroups(getCommands(canvas, ZOOM_COMMANDS), {
          run: api.runCommand,
          getIcon: getCanvasIcon,
        })}
      />
    </View>
  )
  if (!isDocked) return bar
  return (
    <CanvasPanel
      position={position}
      className={cn(getPanelStack(position), className)}
    >
      {bar}
      {!isEdit && viewReason && (
        <View data-slot="canvas-view-reason" className="cn-canvas-view-reason">
          <Text className="cn-canvas-view-reason-text">{viewReason}</Text>
        </View>
      )}
    </CanvasPanel>
  )
}

// MARK: Library

/** A kind's icon on a tile in its colour. */
function CanvasLibraryIcon({
  entry: { icon, color },
}: {
  entry: Pick<CanvasLibraryEntry, "icon" | "color">
}) {
  const getMark = usePaletteMark()
  const mark = color && getMark(color)
  return (
    <View
      data-slot="canvas-library-icon"
      data-colored={Boolean(mark)}
      importantForAccessibility="no-hide-descendants"
      className="cn-canvas-library-icon shrink-0 items-center justify-center overflow-hidden"
    >
      {mark && (
        // The palette colour at a sixth, as the website's tile mixes it.
        <View
          pointerEvents="none"
          className="absolute inset-0"
          style={{ backgroundColor: mark, opacity: 0.16 }}
        />
      )}
      <TextStyle className="cn-canvas-library-icon-text">
        {mark && React.isValidElement<{ color?: string }>(icon)
          ? React.cloneElement(icon, { color: mark })
          : icon}
      </TextStyle>
    </View>
  )
}

function isMeasurable(
  view: unknown
): view is Pick<React.ComponentRef<typeof View>, "measure"> {
  return typeof view === "object" && view !== null && "measure" in view
}

/** Where a view is on the screen; nothing when it isn't there any more. */
function measureOnScreen(
  view: unknown,
  onMeasured: (box: {
    x: number
    y: number
    width: number
    height: number
  }) => void
) {
  if (!isMeasurable(view)) return
  view.measure((_x, _y, width, height, x, y) =>
    onMeasured({ x, y, width, height })
  )
}

/** How long a finger rests on a row before it picks the row up. */
const CARRY_AFTER = 250

function CanvasLibraryRow({
  entry,
  isEditable,
  onAdd,
  onDrop,
}: {
  entry: CanvasLibraryEntry
  isEditable: boolean
  onAdd: () => void
  /** Let go at a point on the screen. */
  onDrop: (point: CanvasPosition) => void
}) {
  const feedback = useFeedback()
  const [isCarried, setCarried] = React.useState(false)
  const at = useSharedValue<CanvasPosition>({ x: 0, y: 0 })
  const pickUp = useLatestCallback(() => {
    feedback("grab")
    setCarried(true)
  })
  const letGo = useLatestCallback(
    (isDropped: boolean, x: number, y: number) => {
      setCarried(false)
      if (!isDropped) return
      feedback("drop")
      onDrop({ x, y })
    }
  )
  // It starts after a rest, so the list still scrolls under a finger.
  const gesture = React.useMemo(
    () =>
      Gesture.Pan()
        .enabled(isEditable)
        .activateAfterLongPress(CARRY_AFTER)
        .onStart(({ absoluteX: x, absoluteY: y }) => {
          "worklet"
          at.set({ x, y })
          runOnJS(pickUp)()
        })
        .onUpdate(({ absoluteX: x, absoluteY: y }) => {
          "worklet"
          at.set({ x, y })
        })
        .onEnd(({ absoluteX: x, absoluteY: y }, isDone) => {
          "worklet"
          runOnJS(letGo)(isDone, x, y)
        }),
    [at, isEditable, letGo, pickUp]
  )
  const name = React.useId()
  const scope = usePortalScope()
  return (
    <GestureDetector gesture={gesture}>
      <Pressable
        data-slot="canvas-library-item"
        accessibilityRole="button"
        disabled={!isEditable}
        onPress={onAdd}
        className="cn-canvas-library-item flex-row items-center"
      >
        {entry.icon && <CanvasLibraryIcon entry={entry} />}
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="cn-canvas-library-label">
            {entry.label}
          </Text>
          {entry.description && (
            <Text
              data-slot="canvas-library-description"
              numberOfLines={1}
              className="cn-canvas-library-description"
            >
              {entry.description}
            </Text>
          )}
        </View>
        {isCarried && (
          <Portal name={name} hostName={scope.hostName}>
            <PortalScope {...scope}>
              <CanvasCarried entry={entry} at={at} />
            </PortalScope>
          </Portal>
        )}
      </Pressable>
    </GestureDetector>
  )
}

/** The row in the air, over everything and just above the finger. */
function CanvasCarried({
  entry,
  at,
}: {
  entry: CanvasLibraryEntry
  at: SharedValue<CanvasPosition>
}) {
  const style = useAnimatedStyle(() => {
    const { x, y } = at.get()
    return {
      transform: [
        { translateX: x },
        { translateY: y },
        { translateX: "-50%" },
        { translateY: "-120%" },
      ],
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      data-slot="canvas-library-carried"
      className="cn-canvas-library-carried absolute top-0 left-0 flex-row items-center"
      style={style}
    >
      {entry.icon && <CanvasLibraryIcon entry={entry} />}
      <Text numberOfLines={1} className="cn-canvas-library-label">
        {entry.label}
      </Text>
    </Animated.View>
  )
}

function isInside(
  { x, y }: CanvasPosition,
  box: { x: number; y: number; width: number; height: number }
) {
  return (
    x >= box.x &&
    y >= box.y &&
    x <= box.x + box.width &&
    y <= box.y + box.height
  )
}

/**
 * Kinds of node to add with a tap, or to pick up and carry onto the canvas. On
 * a canvas too narrow for the panel it's a button that opens them in a sheet;
 * the toolbar has that button when there is one.
 */
function CanvasLibrary({
  controller,
  items,
  title,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "ref"> &
  CanvasPartProps & {
    /** What it lists; everything the canvas can add when unset. */
    items?: readonly CanvasLibraryEntry[]
    title?: string
  }) {
  const { api, labels, library, tools, mode, isEditable } = useCanvasContext(
    "CanvasLibrary",
    controller
  )
  const isNarrow = useIsNarrow()
  const panel = React.useRef<React.ComponentRef<typeof View> | null>(null)
  const [query, setQuery] = React.useState("")
  if (mode !== "edit") return null
  if (isNarrow)
    return tools.length > 0 ? null : (
      <View data-slot="canvas-library-open" className="cn-canvas-library-open">
        <CanvasControlButton
          label={title ?? labels.library}
          disabled={!isEditable}
          onPress={() => api.openLibrary(items)}
        >
          {CANVAS_ICONS.add}
        </CanvasControlButton>
      </View>
    )

  const search = query.trim()
  const groups = groupEntries(findEntries(items ?? library, search))
  // Back on the list, or off the canvas, it was only looked at.
  const drop = (entry: CanvasLibraryEntry, point: CanvasPosition) =>
    measureOnScreen(panel.current, (list) => {
      if (isInside(point, list)) return
      measureOnScreen(api.getFrame(), (frame) => {
        if (!isInside(point, frame)) return
        api.addLibraryItem(
          entry,
          api.screenToCanvas({ x: point.x - frame.x, y: point.y - frame.y })
        )
      })
    })
  return (
    <View
      ref={panel}
      collapsable={false}
      data-slot="canvas-library"
      accessibilityLabel={title ?? labels.library}
      className={cn("cn-canvas-library", className)}
      {...props}
    >
      <Input
        data-slot="canvas-library-search"
        accessibilityLabel={labels.libraryPlaceholder}
        placeholder={labels.libraryPlaceholder}
        value={query}
        onChangeText={setQuery}
        className="cn-canvas-library-search"
      />
      <ScrollView
        data-slot="canvas-library-list"
        alwaysBounceVertical={false}
        keyboardShouldPersistTaps="handled"
        className="cn-canvas-library-list"
      >
        {groups.map(({ label, items: entries }) => (
          <View key={label} accessibilityLabel={label || undefined}>
            {label ? (
              <Text
                data-slot="canvas-library-group"
                className="cn-canvas-library-group"
              >
                {label}
              </Text>
            ) : null}
            {entries.map((entry) => (
              <CanvasLibraryRow
                key={entry.id}
                entry={entry}
                isEditable={isEditable}
                onAdd={() => api.addLibraryItem(entry)}
                onDrop={(point) => drop(entry, point)}
              />
            ))}
          </View>
        ))}
        {search !== "" && groups.length === 0 && (
          <Text
            data-slot="canvas-library-empty"
            accessibilityLiveRegion="polite"
            className="cn-canvas-library-empty"
          >
            {labels.libraryEmpty(search)}
          </Text>
        )}
      </ScrollView>
    </View>
  )
}

// MARK: Search, outline and issues

/** Opens the search of nodes and commands. A narrow canvas has its icon. */
function CanvasSearch({
  controller,
  className,
}: CanvasPartProps & { className?: string }) {
  const { api, labels } = useCanvasContext("CanvasSearch", controller)
  const isNarrow = useIsNarrow()
  return (
    <Button
      variant="ghost"
      size={isNarrow ? "icon" : "sm"}
      accessibilityLabel={labels.search}
      onPress={api.openSearch}
      className={cn("cn-canvas-search", className)}
    >
      {CANVAS_ICONS.search}
      {isNarrow ? null : labels.search}
    </Button>
  )
}

/**
 * The graph as a list, in reading order, each node with its connections:
 * the way through for screen readers, and the phone's "List" view.
 */
function CanvasOutline({
  controller,
  className,
  ...props
}: React.ComponentProps<typeof View> & CanvasPartProps) {
  const canvas = useCanvasContext("CanvasOutline", controller)
  const { api, labels, nodes, edges } = canvas
  const ordered = React.useMemo(() => getReadingOrder(nodes), [nodes])
  const outgoing = React.useMemo(() => {
    const found = new Map<string, CanvasEdge[]>()
    for (const edge of edges)
      found.set(edge.source, [...(found.get(edge.source) ?? []), edge])
    return found
  }, [edges])
  return (
    <View
      data-slot="canvas-outline"
      accessibilityLabel={labels.outline}
      className={cn("cn-canvas-outline", className)}
      {...props}
    >
      {ordered.map((node) => (
        <View
          key={node.id}
          data-slot="canvas-outline-item"
          className="cn-canvas-outline-item"
        >
          <Pressable
            accessibilityRole="button"
            data-status={node.status ?? "idle"}
            onPress={() => goToNode(canvas, node.id)}
            className="cn-canvas-outline-node flex-row items-center"
          >
            <Text numberOfLines={1} className="min-w-0 flex-1">
              {api.getNodeName(node.id)}
            </Text>
            {node.status && node.status !== "idle" && (
              <Text className="cn-canvas-outline-status">
                {labels.status[node.status]}
              </Text>
            )}
          </Pressable>
          {outgoing.get(node.id)?.map((edge) => (
            <Text
              key={edge.id}
              numberOfLines={1}
              className="cn-canvas-outline-edges cn-canvas-outline-edge"
            >
              {edge.label ? `${edge.label}: ` : "→ "}
              {api.getNodeName(edge.target)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  )
}

/** Set by an inspector, whose section the issues are drawn flat in. */
const CanvasFlatContext = React.createContext(false)

/**
 * Nodes with a problem, from `invalid` or their kind's own check, each a link
 * to the node.
 */
function CanvasIssues({
  controller,
  className,
  ...props
}: React.ComponentProps<typeof View> & CanvasPartProps) {
  const canvas = useCanvasContext("CanvasIssues", controller)
  const { labels } = canvas
  const isFlat = React.useContext(CanvasFlatContext)
  // A flat list of words, so it draws again only when one of them changes.
  const words = useCanvasValue(canvas, ({ api }) =>
    api
      .getIssues()
      .flatMap(({ nodeId, name, message }) => [nodeId, name, message])
  )
  if (words.length === 0) return null
  const issues = Array.from({ length: words.length / 3 }, (_, index) => ({
    id: words[index * 3] ?? "",
    name: words[index * 3 + 1],
    message: words[index * 3 + 2],
  }))
  return (
    <View
      data-slot="canvas-issues"
      data-flat={isFlat}
      accessibilityLabel={labels.issues}
      className={cn("cn-canvas-issues", className)}
      {...props}
    >
      <Text className="cn-canvas-issues-title">
        {`${labels.issues} · ${issues.length}`}
      </Text>
      {issues.map(({ id, name, message }) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          onPress={() => goToNode(canvas, id)}
          className="cn-canvas-issue flex-row items-start"
        >
          <TextStyle className="cn-canvas-issue-icon">
            <CircleAlertIcon />
          </TextStyle>
          <View className="min-w-0 shrink">
            <Text numberOfLines={1}>{name}</Text>
            <Text className="cn-canvas-issue-message">{message}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  )
}

// MARK: States

/** A message over the whole canvas, which can still be used around it. */
function CanvasOverlay({
  placement = "center",
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  /** In the middle, or at the top, out of the graph's way. */
  placement?: "center" | "top"
}) {
  return (
    <View
      data-slot="canvas-overlay"
      data-placement={placement}
      pointerEvents="box-none"
      className={cn(
        "cn-canvas-overlay absolute inset-0 z-10 items-center",
        className
      )}
      {...props}
    />
  )
}

/**
 * What a canvas with nothing on it says, and its first actions. The kit's own
 * by default; it goes as soon as there's a node or a tool to draw one with.
 */
function CanvasEmpty({
  controller,
  icon,
  title,
  description,
  children,
  ...props
}: React.ComponentProps<typeof View> &
  CanvasPartProps & {
    icon?: React.ReactNode
    title?: React.ReactNode
    description?: React.ReactNode
    /** The actions, in place of the kit's first kinds. */
    children?: React.ReactNode
  }) {
  const canvas = useCanvasContext("CanvasEmpty", controller)
  const { api, kit, labels, isEditable, isLoading, tool, tools } = canvas
  const isEmpty = useCanvasValue(canvas, ({ nodes }) => nodes.length === 0)
  const isDrawing = isDrawingGesture(
    tools.find(({ id }) => id === tool)?.gesture
  )
  if (!isEmpty || isLoading || isDrawing) return null
  const entries = isEditable ? getFirstEntries(canvas) : []
  const text =
    description ??
    (isEditable
      ? (kit.empty?.description ??
        (entries.length > 0 ? labels.emptyDescription : undefined))
      : undefined)
  const actions =
    children ??
    (entries.length > 0 &&
      entries.map((entry, index) => (
        <Button
          key={entry.id}
          variant={index === 0 ? "default" : "outline"}
          onPress={() => api.addLibraryItem(entry)}
        >
          {entry.icon ?? CANVAS_ICONS.add}
          {entry.label}
        </Button>
      )))
  return (
    <CanvasOverlay data-slot="canvas-empty" {...props}>
      <Empty pointerEvents="box-none">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {icon ?? kit.empty?.icon ?? <WorkflowIcon />}
          </EmptyMedia>
          <EmptyTitle>
            {title ??
              (isEditable
                ? (kit.empty?.title ?? labels.emptyTitle)
                : labels.emptyViewTitle)}
          </EmptyTitle>
          {text && <EmptyDescription>{text}</EmptyDescription>}
        </EmptyHeader>
        {actions && (
          <EmptyContent className="flex-row flex-wrap justify-center">
            {actions}
          </EmptyContent>
        )}
      </Empty>
    </CanvasOverlay>
  )
}

// Before the first load: ghost nodes in a loose flow. A reload keeps the
// graph in place.
function CanvasLoading({ controller }: CanvasPartProps) {
  const canvas = useCanvasContext("CanvasLoading", controller)
  const { labels } = canvas
  const hasGraph = useCanvasValue(canvas, ({ nodes }) => nodes.length > 0)
  if (hasGraph) return null
  return (
    <CanvasOverlay
      data-slot="canvas-loading"
      accessibilityRole="progressbar"
      accessibilityLabel={labels.loading}
    >
      <View className="cn-canvas-loading flex-row flex-wrap justify-center">
        {[0, 1, 2, 3, 4].map((index) => (
          <Skeleton
            key={index}
            data-index={index}
            className="cn-canvas-loading-node"
          />
        ))}
      </View>
    </CanvasOverlay>
  )
}

function CanvasError({
  controller,
  onRetry,
  children,
}: CanvasPartProps & { onRetry?: () => void; children: React.ReactNode }) {
  const canvas = useCanvasContext("CanvasError", controller)
  const { labels } = canvas
  const hasGraph = useCanvasValue(canvas, ({ nodes }) => nodes.length > 0)
  return (
    <CanvasOverlay
      data-slot="canvas-error"
      placement={hasGraph ? "top" : "center"}
    >
      <Alert variant="destructive" className="cn-canvas-error">
        <CircleAlertIcon />
        <AlertTitle>{labels.errorTitle}</AlertTitle>
        <AlertDescription>
          {children === true ? null : children}
        </AlertDescription>
        {onRetry && (
          <AlertAction>
            <Button
              variant="outline"
              size="sm"
              onPress={onRetry}
              className="cn-canvas-error-retry"
            >
              {labels.retry}
            </Button>
          </AlertAction>
        )}
      </Alert>
    </CanvasOverlay>
  )
}

export {
  CanvasControls,
  CanvasEmpty,
  CanvasError,
  CanvasFlatContext,
  CanvasIssues,
  CanvasLibrary,
  CanvasLibraryIcon,
  CanvasLoading,
  CanvasOutline,
  CanvasOverlay,
  CanvasPanel,
  CanvasSearch,
  getPanelStack,
  useIsDocked,
  type CanvasPartProps,
}
