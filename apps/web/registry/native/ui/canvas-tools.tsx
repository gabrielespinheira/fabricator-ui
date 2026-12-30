// The tools, and the bar over what's selected, on the native Canvas. Both are
// toolbars of the controller's own lists, its tools and its commands, so one a
// kit or the app adds shows here with its name and its icon.
import * as React from "react"
import { cn } from "cn"
import { type LayoutChangeEvent, View } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"

import {
  type CanvasCommandTarget,
  type CanvasCommandView,
  getBarSections,
  getSurfaceCommands,
} from "@/registry/fabricator/shared/lib/canvas-command-model"
import {
  type CanvasController,
  type CanvasMenuTarget,
} from "@/registry/fabricator/shared/lib/canvas-controller"
import {
  type CanvasRect,
  type CanvasSize,
} from "@/registry/fabricator/shared/lib/canvas-model"
import {
  getCommands,
  getMenuGroups,
  getToolbarRuns,
  getViewsKey,
} from "@/registry/fabricator/shared/lib/canvas-picker-model"
import {
  type CanvasTool,
  getToolbarItems,
  HAND_TOOL,
  isDrawingGesture,
  SELECT_TOOL,
} from "@/registry/fabricator/shared/lib/canvas-tool-model"
import {
  type CanvasInsets,
  type CanvasPanelPosition,
  getBarPosition,
} from "@/registry/fabricator/shared/lib/canvas-viewport"
import {
  type CanvasSurface,
  CanvasSurfaceContext,
  measureIn,
} from "@/registry/native/lib/canvas-surface"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import { Button } from "@/registry/native/ui/button"
import {
  CanvasContext,
  useCanvasContext,
  useIsNarrow,
} from "@/registry/native/ui/canvas-context"
import { CANVAS_ICONS, getCanvasIcon } from "@/registry/native/ui/canvas-icons"
import {
  CanvasPanel,
  type CanvasPartProps,
  getPanelStack,
  useIsDocked,
} from "@/registry/native/ui/canvas-panels"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@/registry/native/ui/toolbar"

// MARK: Commands in a bar

/** Commands as they read now; draws again only when one reads differently. */
function useCommandViews(
  { store }: Pick<CanvasController, "store">,
  read: () => CanvasCommandView[]
): readonly CanvasCommandView[] {
  const last = React.useRef<{ key: string; views: CanvasCommandView[] }>({
    key: "",
    views: [],
  })
  return React.useSyncExternalStore(store.subscribe, () => {
    const views = read()
    const key = getViewsKey(views)
    if (last.current.key !== key) last.current = { key, views }
    return last.current.views
  })
}

function CanvasCommandButton({
  api,
  view,
  target = null,
}: Pick<CanvasController, "api"> & {
  view: CanvasCommandView
  target?: CanvasCommandTarget | null
}) {
  const { id, label, canRun, isActive, isToggle, items } = view
  const [isOpen, setOpen] = React.useState(false)
  const icon = getCanvasIcon(view)
  const run = (command: string) => {
    api.runCommand(command, target)
  }
  return (
    <>
      <ToolbarButton
        size={icon ? "icon" : "default"}
        accessibilityLabel={label}
        aria-pressed={isToggle ? isActive : undefined}
        aria-expanded={items ? isOpen : undefined}
        disabled={!canRun}
        onPress={() => (items ? setOpen(true) : run(id))}
      >
        {icon ?? label}
      </ToolbarButton>
      {items && (
        <ControlSheet
          open={isOpen}
          onOpenChange={setOpen}
          label={label}
          groups={getMenuGroups(items, { run, getIcon: getCanvasIcon })}
        />
      )}
    </>
  )
}

// MARK: Tools in a bar

function CanvasToolItem({
  canvas,
  tool,
}: {
  canvas: CanvasController
  tool: CanvasTool
}) {
  const { isEditable, isToolKept, tool: current } = canvas
  const { id, label, isKept } = tool
  // Only a tool that would have gone back to Select says that it stays.
  const isStaying = id === current && isToolKept && !isKept
  return (
    <ToolbarToggleItem
      value={id}
      size="icon"
      accessibilityLabel={label}
      disabled={!isEditable && tool.mode !== "any"}
    >
      {getCanvasIcon(tool) ?? <Text>{label}</Text>}
      {isStaying && (
        <View
          pointerEvents="none"
          data-slot="canvas-tool-kept"
          className="cn-canvas-tool-kept absolute"
        />
      )}
    </ToolbarToggleItem>
  )
}

/** The rest of a tool's group, behind a chevron beside it. */
function CanvasToolGroup({
  canvas,
  name,
  group,
}: {
  canvas: CanvasController
  name: string
  group: readonly CanvasTool[]
}) {
  const { api, isEditable, tool } = canvas
  const [isOpen, setOpen] = React.useState(false)
  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <ToolbarButton
            accessibilityLabel={name}
            disabled={!isEditable}
            className="cn-canvas-tool-more"
          />
        }
      >
        {CANVAS_ICONS.menu}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        sideOffset={12}
        accessibilityLabel={name}
        className="cn-canvas-tool-group flex-row flex-wrap"
      >
        {group.map((item) => (
          <Button
            key={item.id}
            variant={item.id === tool ? "secondary" : "ghost"}
            size="icon"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.id === tool }}
            onPress={() => {
              setOpen(false)
              api.setTool(item.id)
            }}
          >
            {getCanvasIcon(item) ?? item.label}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  )
}

/** What the tool in use can be set to: a pen's colour, a shape's kind. */
function CanvasToolOptions({ canvas }: { canvas: CanvasController }) {
  const { tools, tool, store } = canvas
  const options = tools.find(({ id }) => id === tool)?.options
  if (!options) return null
  return (
    // They read the canvas, which a bar in a screen's header isn't inside of.
    <CanvasContext.Provider value={store}>
      <View
        data-slot="canvas-tool-options"
        className="cn-canvas-tool-options flex-row items-center"
      >
        {options}
      </View>
    </CanvasContext.Provider>
  )
}

function CanvasPhoneButton({
  label,
  isPressed,
  ...props
}: React.ComponentProps<typeof ToolbarButton> & {
  label: string
  isPressed?: boolean
}) {
  return (
    <ToolbarButton
      size="icon"
      accessibilityLabel={label}
      aria-pressed={isPressed}
      {...props}
    />
  )
}

/**
 * The toolbar of a narrow canvas: what to add, the tools behind one button,
 * and finding your way.
 */
function CanvasPhoneToolbar({
  canvas,
  className,
}: {
  canvas: CanvasController
  className?: string
}) {
  const { api, labels, library, tools, tool, isSelecting, isEditable } = canvas
  const active = tools.find(({ id }) => id === tool)
  const isUsingTool = active !== undefined && tool !== SELECT_TOOL
  return (
    <Toolbar
      size="lg"
      accessibilityLabel={labels.tools}
      className={cn("cn-canvas-phone-toolbar", className)}
    >
      <ToolbarGroup>
        {library.length > 0 && (
          <CanvasPhoneButton
            label={labels.library}
            disabled={!isEditable}
            onPress={() => api.openLibrary()}
          >
            {CANVAS_ICONS.add}
          </CanvasPhoneButton>
        )}
        {tools.length > 0 && (
          <CanvasPhoneButton
            label={labels.tools}
            isPressed={isUsingTool}
            disabled={!isEditable}
            onPress={api.openTools}
          >
            {isUsingTool ? getCanvasIcon(active) : CANVAS_ICONS.tools}
          </CanvasPhoneButton>
        )}
        <CanvasPhoneButton
          label={labels.selectMode}
          isPressed={isSelecting}
          disabled={!isEditable}
          onPress={() => api.setSelecting(!isSelecting)}
        >
          {CANVAS_ICONS["select-mode"]}
        </CanvasPhoneButton>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup>
        <CanvasPhoneButton label={labels.search} onPress={api.openSearch}>
          {CANVAS_ICONS.search}
        </CanvasPhoneButton>
        <CanvasPhoneButton label={labels.fitView} onPress={() => api.fitView()}>
          {CANVAS_ICONS.fit}
        </CanvasPhoneButton>
      </ToolbarGroup>
    </Toolbar>
  )
}

/**
 * The tools its kits bring, at the bottom of the canvas; nothing when they
 * bring none. A narrow canvas shows a few larger buttons instead. With
 * `items` it holds what they name and can go anywhere, such as a header.
 */
function CanvasToolbar({
  controller,
  items,
  position = "bottom-center",
  className,
  ...props
}: Omit<React.ComponentProps<typeof Toolbar>, "children"> &
  CanvasPartProps & {
    /** Ids of tools, groups of tools and commands, with "|" for a line. */
    items?: readonly string[]
    /** Where on the canvas it sits, when it isn't in a panel. */
    position?: CanvasPanelPosition
  }) {
  const canvas = useCanvasContext("CanvasToolbar", controller)
  const { api, labels, mode, tool } = canvas
  const isDocked = useIsDocked()
  const isNarrow = useIsNarrow()
  const isEdit = mode === "edit"
  // Where nothing can be edited, only what still works is left.
  const places = getToolbarItems(canvas, items).filter(
    (item) => item.kind !== "tool" || isEdit || item.tool.mode === "any"
  )
  const views = useCommandViews(canvas, () =>
    getCommands(
      canvas,
      places.flatMap((item) => (item.kind === "command" ? item.id : []))
    ).filter(({ canRun }) => isEdit || canRun)
  )
  // Moving around needs no toolbar; something to do there, as a comment, does.
  const hasMore = places.some(
    (item) =>
      item.kind === "tool" &&
      item.tool.id !== SELECT_TOOL &&
      item.tool.id !== HAND_TOOL
  )
  if (!isEdit && !items && !hasMore) return null
  const runs = getToolbarRuns(places, views)
  const isPhoneBar = isDocked && isNarrow && !items && isEdit

  // In a panel of its own the panel lines it up with the options beside it.
  const barClassName = cn(isDocked && "self-auto", className)
  const bar = isPhoneBar ? (
    <CanvasPhoneToolbar canvas={canvas} className={barClassName} />
  ) : (
    runs.length > 0 && (
      <Toolbar
        accessibilityLabel={labels.tools}
        className={barClassName}
        {...props}
      >
        {runs.map((run, index) => {
          if (run.kind === "separator") return <ToolbarSeparator key={index} />
          if (run.kind === "commands")
            return (
              <ToolbarGroup key={index}>
                {run.items.map((view) => (
                  <CanvasCommandButton key={view.id} api={api} view={view} />
                ))}
              </ToolbarGroup>
            )
          return (
            <ToolbarToggleGroup
              key={index}
              value={[tool]}
              onValueChange={([next]) => {
                // A second tap on the tool in use keeps it, as a double click
                // does with a mouse; Select is how it's put down.
                if (next) api.setTool(next)
                else if (tool !== SELECT_TOOL) api.setTool(tool, { keep: true })
              }}
            >
              {run.items.map((item) => (
                <React.Fragment
                  key={item.group.length > 1 ? item.tool.group : item.tool.id}
                >
                  <CanvasToolItem canvas={canvas} tool={item.tool} />
                  {item.group.length > 1 && item.tool.group && (
                    <CanvasToolGroup
                      canvas={canvas}
                      name={item.tool.group}
                      group={item.group}
                    />
                  )}
                </React.Fragment>
              ))}
            </ToolbarToggleGroup>
          )
        })}
      </Toolbar>
    )
  )
  const hasTools = runs.some((run) => run.kind === "tools")
  const options = hasTools && <CanvasToolOptions canvas={canvas} />
  if (!isDocked)
    return (
      <>
        {bar}
        {options}
      </>
    )
  if (!bar) return null
  return (
    <CanvasPanel
      position={position}
      className={cn("max-w-full", getPanelStack(position))}
    >
      {bar}
      {options}
    </CanvasPanel>
  )
}

// MARK: The bar over a selection

/** What's selected, as a box on the canvas. */
function getSelectionRect(
  { selection }: Pick<CanvasController, "selection">,
  surface: CanvasSurface
): CanvasRect | null {
  const { placed, drawings } = surface.graph.get()
  const { nodeIds, edgeIds, inner } = selection
  if (inner) {
    const { ref, parts } = surface.getViews(inner.nodeId)
    const view = parts.get(inner.id)
    const box = placed.get(inner.nodeId)?.box
    const part = view && measureIn(view, ref?.current ?? null)
    if (part && box) return { ...part, x: box.x + part.x, y: box.y + part.y }
  }
  const boxes = nodeIds.flatMap((id) => placed.get(id)?.box ?? [])
  if (boxes.length > 0) {
    const x = Math.min(...boxes.map((box) => box.x))
    const y = Math.min(...boxes.map((box) => box.y))
    return {
      x,
      y,
      width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
      height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
    }
  }
  const [edgeId] = edgeIds
  const line = edgeId ? drawings.get(edgeId) : undefined
  // The words and the button on a line are about this far from its middle.
  return line
    ? { x: line.label.x, y: line.label.y - 12, width: 0, height: 24 }
    : null
}

/**
 * Keeps the bar by the selection as the view moves, on the UI thread: what
 * it's placed by is read when the graph or the selection changes, and a pan
 * or a pinch only moves it.
 */
function useBarPlacement(
  { api, store, selection, isSelecting }: CanvasController,
  surface: CanvasSurface
) {
  const target = useSharedValue<CanvasRect | null>(null)
  const bar = useSharedValue<CanvasSize>({ width: 0, height: 0 })
  const insets = useSharedValue<CanvasInsets>({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  })
  React.useLayoutEffect(() => {
    const read = () => {
      target.set(getSelectionRect(store.get(), surface))
      insets.set(api.getInsets())
    }
    read()
    // The pill that counts them comes and goes a moment after this.
    const frame = requestAnimationFrame(read)
    const stop = surface.graph.subscribe(read)
    return () => {
      cancelAnimationFrame(frame)
      stop()
    }
  }, [api, insets, isSelecting, selection, store, surface, target])

  const { x, y, zoom, size } = surface
  const style = useAnimatedStyle(() => {
    const box = target.get()
    const own = bar.get()
    const scale = zoom.get()
    const at =
      box && own.width > 0
        ? getBarPosition(
            {
              x: box.x * scale + x.get(),
              y: box.y * scale + y.get(),
              width: box.width * scale,
              height: box.height * scale,
            },
            own,
            size.get(),
            insets.get()
          )
        : null
    return {
      opacity: at ? 1 : 0,
      transform: [{ translateX: at?.x ?? 0 }, { translateY: at?.y ?? -9999 }],
    }
  })
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const { width, height } = nativeEvent.layout
    bar.set({ width, height })
  }
  return { style, onLayout }
}

/** What the bar's More opens: the menu of the same selection. */
function getMenuTarget({
  nodeIds,
  edgeIds,
}: CanvasController["selection"]): CanvasMenuTarget {
  const point = { x: 0, y: 0 }
  const [node, ...otherNodes] = nodeIds
  const [edge] = edgeIds
  if (node && otherNodes.length === 0) return { kind: "node", point, id: node }
  if (!node && edge) return { kind: "edge", point, id: edge }
  return { kind: "selection", point }
}

/** Whether something is being dragged or drawn, so the bar keeps out of its way. */
function useIsMoving(surface: CanvasSurface | null) {
  const live = surface?.live
  const sketch = surface?.sketch
  const subscribe = React.useCallback(
    (tell: () => void) => {
      const stops = [live?.subscribe(tell), sketch?.subscribe(tell)]
      return () => {
        for (const stop of stops) stop?.()
      }
    },
    [live, sketch]
  )
  return React.useSyncExternalStore(subscribe, () => {
    const now = live?.get().live
    return Boolean(now && now.kind !== "glide") || Boolean(sketch?.get().sketch)
  })
}

/**
 * What can be done with the selection, over it: the canvas's own commands for
 * it. It steps aside while something is dragged and follows the view. Outside
 * a canvas it's a plain toolbar.
 */
function CanvasSelectionBar({
  controller,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Toolbar> & CanvasPartProps) {
  const canvas = useCanvasContext("CanvasSelectionBar", controller)
  const { api, labels, selection, overlay, editing, draft, isEditable } = canvas
  const { tools, tool, commands, coveredPanels } = canvas
  const surface = React.useContext(CanvasSurfaceContext)
  const isDocked = useIsDocked() && surface !== null
  const isNarrow = useIsNarrow() && isDocked
  const isMoving = useIsMoving(surface)
  const isDrawing = isDrawingGesture(
    tools.find(({ id }) => id === tool)?.gesture
  )
  const isShown =
    isEditable &&
    !overlay &&
    !editing &&
    !draft &&
    !coveredPanels.includes("selection") &&
    !isMoving &&
    !isDrawing &&
    selection.nodeIds.length + selection.edgeIds.length > 0
  const views = useCommandViews(canvas, () =>
    isShown
      ? getSurfaceCommands(commands, "selection-bar", api.getCommandContext())
      : []
  )
  const sections = getBarSections(views, { isNarrow })
  if (!isShown || (sections.length === 0 && !children)) return null

  const bar = (
    <Toolbar
      accessibilityLabel={labels.selectionBar}
      variant={isDocked ? "inverted" : "default"}
      className={className}
      {...props}
    >
      {sections.map((section, index) => (
        <React.Fragment key={section[0]?.id}>
          {index > 0 && <ToolbarSeparator />}
          <ToolbarGroup>
            {section.map((view) => (
              <CanvasCommandButton key={view.id} api={api} view={view} />
            ))}
          </ToolbarGroup>
        </React.Fragment>
      ))}
      {children}
      {isNarrow && (
        <ToolbarButton
          size="icon"
          accessibilityLabel={labels.more}
          onPress={() => api.openMenu(getMenuTarget(selection))}
        >
          {CANVAS_ICONS.more}
        </ToolbarButton>
      )}
    </Toolbar>
  )
  if (!isDocked) return bar
  return (
    <CanvasSelectionPlace canvas={canvas} surface={surface}>
      {bar}
    </CanvasSelectionPlace>
  )
}

function CanvasSelectionPlace({
  canvas,
  surface,
  children,
}: {
  canvas: CanvasController
  surface: CanvasSurface
  children: React.ReactNode
}) {
  const { style, onLayout } = useBarPlacement(canvas, surface)
  return (
    <Animated.View
      data-slot="canvas-selection-bar"
      pointerEvents="box-none"
      onLayout={onLayout}
      className="cn-canvas-selection-bar absolute top-0 left-0 z-10"
      style={style}
    >
      {children}
    </Animated.View>
  )
}

// MARK: What the canvas is in the middle of

/** Picking several by touch, or a layout that takes a while, with the way out. */
function CanvasProgress() {
  const { api, labels, selection, isSelecting, isArranging } =
    useCanvasContext("CanvasProgress")
  const count = selection.nodeIds.length + selection.edgeIds.length
  const isShown = isSelecting || isArranging
  // Under whatever panel is at the top; found before it's one of them itself.
  const [top, setTop] = React.useState<number | null>(null)
  React.useLayoutEffect(() => {
    setTop(isShown ? api.getInsets().top : null)
  }, [api, isShown])
  if (!isShown || top === null) return null
  return (
    <CanvasPanel
      data-slot="canvas-progress"
      position="top-center"
      style={{ top }}
      className="flex-col items-center"
    >
      {isSelecting && (
        <View
          data-slot="canvas-pill"
          className="cn-canvas-pill flex-row items-center"
        >
          <Text
            accessibilityLiveRegion="polite"
            className="cn-canvas-pill-text"
          >
            {count > 0 ? labels.selected(count) : labels.selectHint}
          </Text>
          <Button size="sm" onPress={() => api.setSelecting(false)}>
            {labels.done}
          </Button>
        </View>
      )}
      {isArranging && (
        <View
          data-slot="canvas-pill"
          className="cn-canvas-pill flex-row items-center"
        >
          <Spinner />
          <Text
            accessibilityLiveRegion="polite"
            className="cn-canvas-pill-text"
          >
            {labels.arranging}
          </Text>
          <Button variant="ghost" size="sm" onPress={api.cancelLayout}>
            {labels.cancel}
          </Button>
        </View>
      )}
    </CanvasPanel>
  )
}

export { CanvasProgress, CanvasSelectionBar, CanvasToolbar, useIsMoving }
