"use client"

// The tools, and the bar over what's selected. Both are toolbars of the
// controller's own lists, its tools and its commands, so one a kit or the
// app adds shows here with its name, its icon and its key.
import * as React from "react"
import { cn } from "cn"

import {
  type CanvasCommandTarget,
  type CanvasCommandView,
  getAriaShortcut,
  getBarSections,
  getShortcutTip,
  getSurfaceCommands,
} from "@/registry/bases/__base__/lib/canvas-command-model"
import {
  type CanvasController,
  type CanvasMenuTarget,
} from "@/registry/bases/__base__/lib/canvas-controller"
import {
  type CanvasRect,
  getNodesBounds,
  indexNodes,
} from "@/registry/bases/__base__/lib/canvas-model"
import {
  getCommands,
  getMenuGroups,
  getToolbarRuns,
  getViewsKey,
} from "@/registry/bases/__base__/lib/canvas-picker-model"
import {
  type CanvasTool,
  getToolbarItems,
  HAND_TOOL,
  isDrawingGesture,
  SELECT_TOOL,
} from "@/registry/bases/__base__/lib/canvas-tool-model"
import {
  type CanvasPanelPosition,
  getBarPosition,
  NARROW_WIDTH,
} from "@/registry/bases/__base__/lib/canvas-viewport"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  CanvasContext,
  useCanvasContext,
} from "@/registry/bases/__base__/ui/canvas-context"
import { useIsCoarse } from "@/registry/bases/__base__/ui/canvas-engine"
import {
  CANVAS_ICONS,
  getCanvasIcon,
} from "@/registry/bases/__base__/ui/canvas-icons"
import {
  returnFocus,
  useCanvasKeys,
} from "@/registry/bases/__base__/ui/canvas-menus"
import {
  CanvasPanel,
  type CanvasPartProps,
  useIsDocked,
} from "@/registry/bases/__base__/ui/canvas-panels"
import {
  CanvasMenuButton,
  CanvasToolGroupButton,
  CanvasTooltip,
} from "@/registry/bases/__base__/ui/canvas-popup-triggers"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@/registry/bases/__base__/ui/toolbar"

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
  const getSnapshot = () => {
    const views = read()
    const key = getViewsKey(views)
    if (last.current.key !== key) last.current = { key, views }
    return last.current.views
  }
  return React.useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot)
}

function CanvasCommandButton({
  api,
  view,
  target = null,
}: Pick<CanvasController, "api"> & {
  view: CanvasCommandView
  target?: CanvasCommandTarget | null
}) {
  const keys = useCanvasKeys()
  const { label, shortcut, canRun, isActive, isToggle, items } = view
  const icon = getCanvasIcon(view)
  const run = (id: string) => {
    api.runCommand(id, target)
    returnFocus(api)
  }
  const button = {
    size: icon ? ("icon" as const) : ("default" as const),
    "aria-label": icon ? label : undefined,
    disabled: !canRun,
  }
  if (items)
    return (
      <CanvasMenuButton
        label={label}
        tooltip={label}
        groups={getMenuGroups(items, {
          run,
          getIcon: getCanvasIcon,
          format: keys.format,
        })}
        render={<ToolbarButton {...button} />}
      >
        {icon ?? label}
      </CanvasMenuButton>
    )
  return (
    <CanvasTooltip label={getShortcutTip(label, shortcut, keys.format)}>
      <ToolbarButton
        {...button}
        aria-keyshortcuts={shortcut && getAriaShortcut(shortcut, keys)}
        aria-pressed={isToggle ? isActive : undefined}
        onClick={() => run(view.id)}
      >
        {icon ?? label}
      </ToolbarButton>
    </CanvasTooltip>
  )
}

// MARK: Tools in a bar

/** Takes a tool and hands the keyboard to the canvas, where Enter places it. */
function chooseTool({ api }: Pick<CanvasController, "api">, id: string) {
  api.setTool(id)
  api.focus()
}

function CanvasToolItem({
  canvas,
  tool,
}: {
  canvas: CanvasController
  tool: CanvasTool
}) {
  const { api, isEditable, isToolKept, tool: current } = canvas
  const keys = useCanvasKeys()
  const { id, label, shortcut, isKept } = tool
  return (
    <CanvasTooltip label={getShortcutTip(label, shortcut, keys.format)}>
      <ToolbarToggleItem
        // The tooltip would put its own here, and the mark behind the tool in
        // use looks for this one.
        data-slot="toolbar-toggle-item"
        value={id}
        size="icon"
        aria-label={label}
        aria-keyshortcuts={shortcut && getAriaShortcut(shortcut, keys)}
        disabled={!isEditable && tool.mode !== "any"}
        // Only a tool that would have gone back to Select says that it stays.
        data-kept={(id === current && isToolKept && !isKept) || undefined}
        onDoubleClick={() => api.setTool(id, { keep: true })}
        className="cn-canvas-tool"
      >
        {getCanvasIcon(tool) ?? label}
      </ToolbarToggleItem>
    </CanvasTooltip>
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
  const { format } = useCanvasKeys()
  return (
    <CanvasToolGroupButton
      name={name}
      tools={group}
      tool={canvas.tool}
      format={format}
      onChoose={(id) => chooseTool(canvas, id)}
      render={
        <ToolbarButton
          aria-label={name}
          disabled={!canvas.isEditable}
          className="cn-canvas-tool-more"
        />
      }
    />
  )
}

/** What the tool in use can be set to: a pen's colour, a shape's kind. */
function CanvasToolOptions({ canvas }: { canvas: CanvasController }) {
  const { tools, tool, store } = canvas
  const options = tools.find(({ id }) => id === tool)?.options
  if (!options) return null
  return (
    // They read the canvas, which a bar in a page's header isn't inside of.
    <CanvasContext value={store}>
      <div
        data-slot="canvas-tool-options"
        className="cn-canvas-tool-options flex items-center"
      >
        {options}
      </div>
    </CanvasContext>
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
    <CanvasTooltip label={label}>
      <ToolbarButton
        size="icon"
        aria-label={label}
        aria-pressed={isPressed}
        {...props}
      />
    </CanvasTooltip>
  )
}

/** The toolbar of a narrow canvas: what to add, the tools behind one button, and finding your way. */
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
    <Toolbar size="lg" aria-label={labels.tools} className={className}>
      <ToolbarGroup>
        {library.length > 0 && (
          <CanvasPhoneButton
            label={labels.library}
            disabled={!isEditable}
            onClick={() => api.openLibrary()}
          >
            {CANVAS_ICONS.add}
          </CanvasPhoneButton>
        )}
        {tools.length > 0 && (
          <CanvasPhoneButton
            label={labels.tools}
            isPressed={isUsingTool}
            disabled={!isEditable}
            onClick={api.openTools}
          >
            {isUsingTool ? getCanvasIcon(active) : CANVAS_ICONS.tools}
          </CanvasPhoneButton>
        )}
        <CanvasPhoneButton
          label={labels.selectMode}
          isPressed={isSelecting}
          disabled={!isEditable}
          onClick={() => api.setSelecting(!isSelecting)}
        >
          {CANVAS_ICONS["select-mode"]}
        </CanvasPhoneButton>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup>
        <CanvasPhoneButton label={labels.search} onClick={api.openSearch}>
          {CANVAS_ICONS.search}
        </CanvasPhoneButton>
        <CanvasPhoneButton label={labels.fitView} onClick={() => api.fitView()}>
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
  const { api, labels, mode, tool, isDisabled } = canvas
  const isDocked = useIsDocked()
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
    ({ kind, ...item }) =>
      kind === "tool" &&
      "tool" in item &&
      ![SELECT_TOOL, HAND_TOOL].includes(item.tool.id)
  )
  if (!isEdit && !items && !hasMore) return null
  const runs = getToolbarRuns(places, views)
  const hasPhoneBar = isDocked && !items && isEdit

  const bar = runs.length > 0 && (
    <Toolbar
      aria-label={labels.tools}
      disabled={isDisabled}
      className={cn(hasPhoneBar && "@max-[40rem]/canvas:hidden", className)}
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
            onValueChange={(value: string[]) => {
              // A press on the one in use keeps it: Select is how it's put down.
              if (value[0]) chooseTool(canvas, value[0])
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
  const hasTools = runs.some((run) => run.kind === "tools")
  const options = hasTools && <CanvasToolOptions canvas={canvas} />
  if (!isDocked)
    return (
      <>
        {bar}
        {options}
      </>
    )
  if (!bar && !hasPhoneBar) return null
  return (
    <CanvasPanel
      position={position}
      className="pointer-events-none max-w-full flex-col-reverse items-center *:pointer-events-auto data-[position$=end]:items-end data-[position$=start]:items-start data-[position^=top]:flex-col"
    >
      {bar}
      {hasPhoneBar && (
        <CanvasPhoneToolbar
          canvas={canvas}
          className={cn("@min-[40rem]/canvas:hidden", className)}
        />
      )}
      {options}
    </CanvasPanel>
  )
}

// MARK: The bar over a selection

/** Whether a pointer is down on the canvas, so the bar keeps out of its way. */
function useIsPressed(element: React.RefObject<HTMLElement | null>) {
  const [isPressed, setPressed] = React.useState(false)
  React.useEffect(() => {
    const frame = element.current?.closest<HTMLElement>("[data-slot=canvas]")
    if (!frame) return
    const press = ({ target }: PointerEvent) => {
      if (target instanceof Node && !element.current?.contains(target))
        setPressed(true)
    }
    const lift = () => setPressed(false)
    frame.addEventListener("pointerdown", press, true)
    window.addEventListener("pointerup", lift, true)
    window.addEventListener("pointercancel", lift, true)
    return () => {
      frame.removeEventListener("pointerdown", press, true)
      window.removeEventListener("pointerup", lift, true)
      window.removeEventListener("pointercancel", lift, true)
    }
  }, [element])
  return isPressed
}

/** What's selected, as a box on the canvas. */
function getSelectionRect(
  { api, selection }: Pick<CanvasController, "api" | "selection">,
  frame: HTMLElement
): CanvasRect | null {
  const read = (selector: string): CanvasRect | null => {
    const box = frame.querySelector(selector)?.getBoundingClientRect()
    if (!box) return null
    const start = api.screenToCanvas({ x: box.left, y: box.top })
    const end = api.screenToCanvas({ x: box.right, y: box.bottom })
    return { ...start, width: end.x - start.x, height: end.y - start.y }
  }
  const { nodeIds, edgeIds, inner } = selection
  const part =
    inner &&
    read(
      `[data-node-id="${CSS.escape(inner.nodeId)}"] [data-part-id="${CSS.escape(inner.id)}"]`
    )
  if (part) return part
  const ids = new Set(nodeIds)
  if (ids.size > 0) {
    const nodes = api.getNodes()
    // A node's place counts from the group it's in, so that has to be known.
    return getNodesBounds(
      nodes.filter(({ id }) => ids.has(id)),
      indexNodes(nodes)
    )
  }
  const [edgeId] = edgeIds
  if (!edgeId) return null
  return read(
    `[data-slot=canvas-edge-label-anchor][data-edge-id="${CSS.escape(edgeId)}"]`
  )
}

/**
 * Keeps the bar by the selection as the view moves, without drawing anything
 * again: what it's measured from is read when it changes, and a pan or a zoom
 * only moves it.
 */
function useBarPlacement(
  element: React.RefObject<HTMLElement | null>,
  { api, store }: Pick<CanvasController, "api" | "store">,
  isShown: boolean
) {
  React.useLayoutEffect(() => {
    const bar = element.current
    const frame = bar?.closest<HTMLElement>("[data-slot=canvas]")
    if (!isShown || !bar || !frame) return
    let target: CanvasRect | null = null
    let size = { width: 0, height: 0 }
    let insets = api.getInsets()
    let handle = 0
    const place = () => {
      const { x, y, zoom } = api.getViewport()
      const at =
        target &&
        getBarPosition(
          {
            x: target.x * zoom + x,
            y: target.y * zoom + y,
            width: target.width * zoom,
            height: target.height * zoom,
          },
          size,
          api.getSize(),
          insets
        )
      bar.toggleAttribute("data-away", !at)
      if (at)
        bar.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`
    }
    const measure = () => {
      target = getSelectionRect(store.get(), frame)
      size = { width: bar.offsetWidth, height: bar.offsetHeight }
      insets = api.getInsets()
    }
    let isStale = false
    const schedule = (needsMeasure: boolean) => {
      isStale ||= needsMeasure
      if (handle) return
      handle = requestAnimationFrame(() => {
        handle = 0
        if (isStale) measure()
        isStale = false
        place()
      })
    }
    measure()
    place()
    const observer = new ResizeObserver(() => schedule(true))
    observer.observe(bar)
    observer.observe(frame)
    const stops = [
      api.subscribeToViewport(() => schedule(false)),
      store.subscribe(() => schedule(true)),
    ]
    return () => {
      cancelAnimationFrame(handle)
      observer.disconnect()
      for (const stop of stops) stop()
    }
  }, [api, element, isShown, store])
}

/** What the bar's More opens: the menu of the same selection. */
function getMenuTarget(
  { nodeIds, edgeIds }: CanvasController["selection"],
  button: Element
): CanvasMenuTarget {
  const { left, bottom } = button.getBoundingClientRect()
  const point = { x: left, y: bottom }
  const [node, ...otherNodes] = nodeIds
  const [edge] = edgeIds
  if (node && otherNodes.length === 0) return { kind: "node", point, id: node }
  if (!node && edge) return { kind: "edge", point, id: edge }
  return { kind: "selection", point }
}

/**
 * What can be done with the selection, over it: the canvas's own commands for
 * it. It steps aside while a pointer is down and follows the view. Outside a
 * canvas it's a plain toolbar.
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
  const element = React.useRef<HTMLDivElement>(null)
  const hasFocus = React.useRef(false)
  const isDocked = useIsDocked()
  const isCoarse = useIsCoarse()
  const isPressed = useIsPressed(element)
  const isDrawing = isDrawingGesture(
    tools.find(({ id }) => id === tool)?.gesture
  )
  const isShown =
    isEditable &&
    !overlay &&
    !editing &&
    !draft &&
    !coveredPanels.includes("selection") &&
    !isPressed &&
    !isDrawing &&
    selection.nodeIds.length + selection.edgeIds.length > 0
  const isNarrow = isShown && isDocked && api.getSize().width < NARROW_WIDTH
  const views = useCommandViews(canvas, () =>
    isShown
      ? getSurfaceCommands(commands, "selection-bar", api.getCommandContext())
      : []
  )
  const sections = getBarSections(views, { isNarrow })
  const isOpen = isShown && (sections.length > 0 || Boolean(children))
  useBarPlacement(element, canvas, isDocked && isOpen)

  // Focus that was in the bar goes back to the canvas when it leaves.
  React.useEffect(() => {
    if (isOpen || !hasFocus.current) return
    hasFocus.current = false
    returnFocus(api)
  }, [api, isOpen])

  const bar = isOpen && (
    <Toolbar
      aria-label={labels.selectionBar}
      variant={isDocked ? "inverted" : "default"}
      size={isDocked && !isCoarse && !isNarrow ? "sm" : "default"}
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
          aria-label={labels.more}
          aria-haspopup="menu"
          onClick={({ currentTarget }) =>
            api.openMenu(getMenuTarget(selection, currentTarget))
          }
        >
          {CANVAS_ICONS.more}
        </ToolbarButton>
      )}
    </Toolbar>
  )
  if (!isDocked) return bar
  return (
    <div
      ref={element}
      data-slot="canvas-selection-bar"
      hidden={!isOpen}
      onFocus={() => {
        hasFocus.current = true
      }}
      onBlur={() => {
        hasFocus.current = false
      }}
      className="cn-canvas-selection-bar absolute top-0 left-0 z-10 w-max"
    >
      {bar}
    </div>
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
      className="w-max flex-col items-center"
    >
      {isSelecting && (
        <div
          data-slot="canvas-pill"
          className="cn-canvas-pill pointer-events-auto flex items-center"
        >
          <span>{count > 0 ? labels.selected(count) : labels.selectHint}</span>
          <Button size="sm" onClick={() => api.setSelecting(false)}>
            {labels.done}
          </Button>
        </div>
      )}
      {isArranging && (
        <div
          role="status"
          data-slot="canvas-pill"
          className="cn-canvas-pill pointer-events-auto flex items-center"
        >
          <Spinner aria-hidden />
          <span>{labels.arranging}</span>
          <Button variant="ghost" size="sm" onClick={api.cancelLayout}>
            {labels.cancel}
          </Button>
        </div>
      )}
    </CanvasPanel>
  )
}

export { CanvasProgress, CanvasSelectionBar, CanvasToolbar }
