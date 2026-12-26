"use client"

// What sits on a canvas and around it: panels in its corners, the controls,
// the library, the outline, the issues, and what it says while it's empty,
// loading or failed. Each one finds the nearest canvas, or takes a
// `controller` and goes anywhere on the page.
import * as React from "react"
import { cn } from "cn"

import { useCanvasValue } from "@/registry/bases/__base__/hooks/use-canvas"
import { type CanvasController } from "@/registry/bases/__base__/lib/canvas-controller"
import {
  type CanvasEdge,
  type CanvasNode,
  getReadingOrder,
} from "@/registry/bases/__base__/lib/canvas-model"
import {
  findEntries,
  getCommands,
  getFirstEntries,
  getMenuGroups,
  goToNode,
  groupEntries,
} from "@/registry/bases/__base__/lib/canvas-picker-model"
import { isDrawingGesture } from "@/registry/bases/__base__/lib/canvas-tool-model"
import {
  type CanvasPanelBox,
  type CanvasPanelPosition,
} from "@/registry/bases/__base__/lib/canvas-viewport"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { getPaletteVariables } from "@/registry/bases/__base__/lib/palette-model"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/registry/bases/__base__/ui/alert"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  CanvasContext,
  type CanvasLibraryEntry,
  useCanvasContext,
} from "@/registry/bases/__base__/ui/canvas-context"
import {
  CANVAS_ICONS,
  getCanvasIcon,
} from "@/registry/bases/__base__/ui/canvas-icons"
import { useCanvasKeys } from "@/registry/bases/__base__/ui/canvas-menus"
import {
  CanvasMenuButton,
  CanvasTooltip,
} from "@/registry/bases/__base__/ui/canvas-popup-triggers"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** What a library row carries while it's dragged. */
const LIBRARY_MIME = "application/x-fabricator-canvas-node"
/** Says a dragged item goes inside a node; what's under it can only see types. */
const LIBRARY_PART_MIME = "application/x-fabricator-canvas-part"

type CanvasPartProps = {
  /** The canvas it belongs to; the nearest one when unset. */
  controller?: CanvasController
}

// MARK: Panels

/** Set inside a panel, so a bar placed in one doesn't make another. */
const CanvasPanelContext = React.createContext(false)

/** Where a panel's content is on the canvas, so a fit keeps clear of it. */
function getPanelBox(
  panel: HTMLElement | null,
  position: CanvasPanelPosition
): CanvasPanelBox | null {
  const frame = panel?.closest("[data-slot=canvas]")?.getBoundingClientRect()
  if (!panel || !frame) return null
  const boxes = (panel.children.length > 0 ? [...panel.children] : [panel])
    .map((element) => element.getBoundingClientRect())
    .filter(({ width, height }) => width > 0 && height > 0)
  if (boxes.length === 0) return null
  const left = Math.min(...boxes.map((box) => box.left))
  const top = Math.min(...boxes.map((box) => box.top))
  return {
    position,
    rect: {
      x: left - frame.left,
      y: top - frame.top,
      width: Math.max(...boxes.map((box) => box.right)) - left,
      height: Math.max(...boxes.map((box) => box.bottom)) - top,
    },
  }
}

const subscribeToNothing = () => () => {}

/** A box in a corner of the canvas for controls and panels. */
function CanvasPanel({
  position = "top-start",
  covers = false,
  className,
  style,
  ref,
  ...props
}: React.ComponentProps<"div"> & {
  /** Where on the canvas it sits. */
  position?: CanvasPanelPosition
  /** Takes the place of the other panels there for as long as it's shown. */
  covers?: boolean
}) {
  const canvas = React.useContext(CanvasContext)
  const element = React.useRef<HTMLDivElement>(null)
  const mergedRef = useMergedRef(element, ref)
  React.useLayoutEffect(
    () =>
      canvas
        ?.get()
        .api.registerPanel(
          () => getPanelBox(element.current, position),
          covers ? { covers: position } : undefined
        ),
    [canvas, position, covers]
  )
  // Along the bottom a narrow canvas has no room for three side by side: the
  // corners rise clear of the bar between them.
  const isBottom = position.startsWith("bottom")
  React.useLayoutEffect(() => {
    const panel = element.current
    const frame = panel?.closest("[data-slot=canvas]")
    if (!isBottom || !canvas || !panel || !frame) return
    const { api } = canvas.get()
    const observer = new ResizeObserver(() => api.placePanels())
    observer.observe(panel)
    observer.observe(frame)
    return () => {
      observer.disconnect()
      api.placePanels()
    }
  }, [canvas, isBottom])
  const getLift = () => canvas?.get().panelLifts[position] ?? 0
  const lift = React.useSyncExternalStore(
    canvas?.subscribe ?? subscribeToNothing,
    getLift,
    getLift
  )
  const getCovered = () =>
    canvas?.get().coveredPanels.includes(position) ?? false
  const isCovered = React.useSyncExternalStore(
    canvas?.subscribe ?? subscribeToNothing,
    getCovered,
    getCovered
  )
  return (
    <CanvasPanelContext value>
      <div
        ref={mergedRef}
        data-slot="canvas-panel"
        data-position={position}
        inert={isCovered && !covers}
        className={cn(
          "cn-canvas-panel absolute z-10 flex inert:invisible",
          className
        )}
        style={
          lift > 0
            ? { ...style, ["--canvas-panel-lift" as string]: `${lift}px` }
            : style
        }
        {...props}
      />
    </CanvasPanelContext>
  )
}

/** Whether a part has to find its own place, or already has one. */
function useIsDocked() {
  const isInPanel = React.useContext(CanvasPanelContext)
  const canvas = React.useContext(CanvasContext)
  return canvas !== null && !isInPanel
}

// MARK: Controls

/** The zoom in whole percents, so a pan draws nothing again. */
function useZoomPercent({ api }: Pick<CanvasController, "api">) {
  return React.useSyncExternalStore(
    api.subscribeToViewport,
    () => Math.round(api.getViewport().zoom * 100),
    () => 100
  )
}

const ZOOM_COMMANDS = ["zoom-in", "zoom-out", "zoom-reset", "fit"]

function CanvasControlButton({
  label,
  name = label,
  isDisabled = false,
  onClick,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "onClick"> & {
  /** Said on hover and focus. */
  label: string
  /** For screen readers, when it differs. */
  name?: string
  isDisabled?: boolean
  onClick: () => void
}) {
  return (
    <CanvasTooltip label={label}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={name}
        // It keeps focus, so the last undo doesn't drop someone out of the bar.
        aria-disabled={isDisabled || undefined}
        onClick={() => {
          if (!isDisabled) onClick()
        }}
        {...props}
      />
    </CanvasTooltip>
  )
}

function CanvasControlsSeparator() {
  return (
    <span
      data-slot="canvas-controls-separator"
      aria-hidden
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
  const { format } = useCanvasKeys()
  const percent = useZoomPercent(canvas)
  const isDocked = useIsDocked()
  const isEdit = mode === "edit"

  const bar = (
    <div
      data-slot="canvas-controls"
      // On a phone the toolbar takes zoom's place.
      data-tools={(isEdit && tools.length > 0) || undefined}
      role="toolbar"
      aria-label={labels.controls}
      className={cn(
        "cn-canvas-controls group/canvas-controls flex items-center",
        !isDocked && className
      )}
    >
      <div
        data-slot="canvas-controls-zoom"
        className="cn-canvas-controls-zoom flex items-center"
      >
        <CanvasControlButton
          label={labels.zoomOut}
          className="cn-canvas-controls-step"
          onClick={api.zoomOut}
        >
          {CANVAS_ICONS["zoom-out"]}
        </CanvasControlButton>
        <CanvasMenuButton
          label={`${labels.zoomMenu} ${percent}%`}
          size="sm"
          variant="ghost"
          className="cn-canvas-zoom tabular-nums"
          groups={getMenuGroups(getCommands(canvas, ZOOM_COMMANDS), {
            run: api.runCommand,
            getIcon: getCanvasIcon,
            format,
          })}
        >
          {percent}%
        </CanvasMenuButton>
        <CanvasControlButton
          label={labels.zoomIn}
          className="cn-canvas-controls-step"
          onClick={api.zoomIn}
        >
          {CANVAS_ICONS["zoom-in"]}
        </CanvasControlButton>
        <CanvasControlsSeparator />
        <CanvasControlButton
          label={labels.fitView}
          className="cn-canvas-controls-step"
          onClick={() => api.fitView()}
        >
          {CANVAS_ICONS.fit}
        </CanvasControlButton>
      </div>
      {isEdit && (
        <CanvasControlButton
          label={isLocked ? labels.unlock : labels.lock}
          name={labels.lock}
          aria-pressed={isLocked}
          onClick={() => api.setLocked(!isLocked)}
        >
          {isLocked ? CANVAS_ICONS.lock : CANVAS_ICONS.unlock}
        </CanvasControlButton>
      )}
      {isEdit && hasHistory && (
        <>
          <CanvasControlsSeparator />
          <CanvasControlButton
            label={labels.undo}
            isDisabled={!canUndo || isLocked}
            onClick={api.undo}
          >
            {CANVAS_ICONS.undo}
          </CanvasControlButton>
          <CanvasControlButton
            label={labels.redo}
            isDisabled={!canRedo || isLocked}
            onClick={api.redo}
          >
            {CANVAS_ICONS.redo}
          </CanvasControlButton>
        </>
      )}
    </div>
  )
  if (!isDocked) return bar
  return (
    <CanvasPanel
      position={position}
      className={cn(
        "flex-col items-center data-[position$=end]:items-end data-[position$=start]:items-start data-[position^=bottom]:flex-col-reverse",
        className
      )}
    >
      {bar}
      {!isEdit && viewReason && (
        <p data-slot="canvas-view-reason" className="cn-canvas-view-reason">
          {viewReason}
        </p>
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
  return (
    <span
      data-slot="canvas-library-icon"
      data-colored={color ? true : undefined}
      aria-hidden
      style={color ? getPaletteVariables(color) : undefined}
      className="cn-canvas-library-icon flex shrink-0 items-center justify-center"
    >
      {icon}
    </span>
  )
}

/** The entry being dragged, which only one library on the page may list. */
let dragged: CanvasLibraryEntry | null = null

/** What a library row dropped on a canvas adds. */
function getDroppedEntry(
  transfer: DataTransfer,
  library: readonly CanvasLibraryEntry[]
) {
  const id = transfer.getData(LIBRARY_MIME)
  if (!id) return undefined
  return dragged?.id === id ? dragged : library.find((entry) => entry.id === id)
}

/**
 * Kinds of node to drag onto the canvas or add with a click. On a canvas too
 * narrow for the panel it's a button that opens them in a sheet; the toolbar
 * has that button when there is one.
 */
function CanvasLibrary({
  controller,
  items,
  title,
  className,
  ...props
}: React.ComponentProps<"div"> &
  CanvasPartProps & {
    /** What it lists; everything the canvas can add when unset. */
    items?: readonly CanvasLibraryEntry[]
    title?: string
  }) {
  const { api, labels, library, tools, mode, isEditable } = useCanvasContext(
    "CanvasLibrary",
    controller
  )
  const isOnCanvas = React.useContext(CanvasContext) !== null
  const [query, setQuery] = React.useState("")
  if (mode !== "edit") return null
  const search = query.trim()
  const groups = groupEntries(findEntries(items ?? library, search))

  const panel = (
    <div
      data-slot="canvas-library"
      aria-label={title ?? labels.library}
      role="region"
      className={cn("cn-canvas-library flex flex-col", className)}
      {...props}
    >
      <input
        type="search"
        data-slot="canvas-library-search"
        aria-label={labels.libraryPlaceholder}
        placeholder={labels.libraryPlaceholder}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="cn-canvas-library-search"
      />
      <div
        data-slot="canvas-library-list"
        className="cn-canvas-library-list flex flex-col overflow-y-auto"
      >
        {groups.map(({ label, items: entries }) => (
          <div
            key={label}
            role="group"
            aria-label={label || undefined}
            className="flex flex-col"
          >
            {label && (
              <span
                data-slot="canvas-library-group"
                className="cn-canvas-library-group"
              >
                {label}
              </span>
            )}
            {entries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                draggable={isEditable}
                disabled={!isEditable}
                data-slot="canvas-library-item"
                onDragStart={(event) => {
                  dragged = entry
                  event.dataTransfer.setData(LIBRARY_MIME, entry.id)
                  if (entry.part)
                    event.dataTransfer.setData(
                      LIBRARY_PART_MIME,
                      entry.part.type
                    )
                  event.dataTransfer.effectAllowed = "copy"
                }}
                onDragEnd={() => {
                  dragged = null
                }}
                onClick={() => api.addLibraryItem(entry)}
                className="cn-canvas-library-item flex items-center text-start"
              >
                {entry.icon && <CanvasLibraryIcon entry={entry} />}
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{entry.label}</span>
                  {entry.description && (
                    <span
                      data-slot="canvas-library-description"
                      className="cn-canvas-library-description truncate"
                    >
                      {entry.description}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        ))}
        {search && groups.length === 0 && (
          <p
            data-slot="canvas-library-empty"
            role="status"
            className="cn-canvas-library-empty"
          >
            {labels.libraryEmpty(search)}
          </p>
        )}
      </div>
    </div>
  )
  if (!isOnCanvas) return panel
  return (
    <>
      {panel}
      {tools.length === 0 && (
        <div data-slot="canvas-library-open" className="cn-canvas-library-open">
          <CanvasControlButton
            label={title ?? labels.library}
            isDisabled={!isEditable}
            onClick={() => api.openLibrary(items)}
          >
            {CANVAS_ICONS.add}
          </CanvasControlButton>
        </div>
      )}
    </>
  )
}

// MARK: Search, outline and issues

/** Opens the search of nodes and commands (also ⌘K). */
function CanvasSearch({
  controller,
  className,
}: CanvasPartProps & { className?: string }) {
  const { api, labels } = useCanvasContext("CanvasSearch", controller)
  const { isMac } = useCanvasKeys()
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={api.openSearch}
      className={cn("cn-canvas-search", className)}
    >
      {CANVAS_ICONS.search}
      <span>{labels.search}</span>
      <Kbd>{isMac ? "⌘K" : "Ctrl K"}</Kbd>
    </Button>
  )
}

/** The graph as it was before the drag in progress, so a list of it stays still. */
function useSettledGraph(canvas: Pick<CanvasController, "store">) {
  const settled = React.useRef<{
    nodes: readonly CanvasNode[]
    edges: readonly CanvasEdge[]
  } | null>(null)
  return useCanvasValue(canvas, ({ nodes, edges }) => {
    if (!settled.current || !nodes.some((node) => node.dragging))
      settled.current = { nodes, edges }
    return settled.current
  })
}

/**
 * The graph as a list, in reading order, each node with its connections:
 * the way through for screen readers, and the phone's "List" view.
 */
function CanvasOutline({
  controller,
  className,
  ...props
}: React.ComponentProps<"ol"> & CanvasPartProps) {
  const canvas = useCanvasContext("CanvasOutline", controller)
  const { api, labels } = canvas
  const { nodes, edges } = useSettledGraph(canvas)
  const ordered = React.useMemo(() => getReadingOrder(nodes), [nodes])
  const outgoing = React.useMemo(() => {
    const found = new Map<string, CanvasEdge[]>()
    for (const edge of edges)
      found.set(edge.source, [...(found.get(edge.source) ?? []), edge])
    return found
  }, [edges])
  return (
    <ol
      data-slot="canvas-outline"
      aria-label={labels.outline}
      className={cn("cn-canvas-outline flex flex-col", className)}
      {...props}
    >
      {ordered.map((node) => {
        const links = outgoing.get(node.id) ?? []
        return (
          <li
            key={node.id}
            data-slot="canvas-outline-item"
            className="cn-canvas-outline-item flex flex-col"
          >
            <button
              type="button"
              data-status={node.status ?? "idle"}
              onClick={() => goToNode(canvas, node.id)}
              className="cn-canvas-outline-node flex min-w-0 items-center text-start"
            >
              <span className="truncate">{api.getNodeName(node.id)}</span>
              {node.status && node.status !== "idle" && (
                <span className="cn-canvas-outline-status">
                  {labels.status[node.status]}
                </span>
              )}
            </button>
            {links.length > 0 && (
              <ul className="cn-canvas-outline-edges flex flex-col">
                {links.map((edge) => (
                  <li key={edge.id} className="cn-canvas-outline-edge truncate">
                    {edge.label ? `${edge.label}: ` : "→ "}
                    {api.getNodeName(edge.target)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Nodes with a problem, from `invalid` or their kind's own check, each a link
 * to the node.
 */
function CanvasIssues({
  controller,
  className,
  ...props
}: React.ComponentProps<"div"> & CanvasPartProps) {
  const canvas = useCanvasContext("CanvasIssues", controller)
  const { labels } = canvas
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
    <div
      data-slot="canvas-issues"
      role="region"
      aria-label={labels.issues}
      className={cn("cn-canvas-issues flex flex-col", className)}
      {...props}
    >
      <span className="cn-canvas-issues-title">
        {labels.issues} · {issues.length}
      </span>
      {issues.map(({ id, name, message }) => (
        <button
          key={id}
          type="button"
          onClick={() => goToNode(canvas, id)}
          className="cn-canvas-issue flex min-w-0 items-start text-start"
        >
          <CanvasAlertIcon />
          <span className="flex min-w-0 flex-col">
            <span className="truncate">{name}</span>
            <span className="cn-canvas-issue-message">{message}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

function CanvasAlertIcon() {
  return (
    <IconPlaceholder
      lucide="CircleAlertIcon"
      tabler="IconExclamationCircle"
      hugeicons="AlertCircleIcon"
      phosphor="WarningCircleIcon"
      remixicon="RiErrorWarningLine"
      aria-hidden
    />
  )
}

// MARK: States

/** A message over the whole canvas, which can still be used around it. */
function CanvasOverlay({
  placement = "center",
  className,
  ...props
}: React.ComponentProps<"div"> & {
  /** In the middle, or at the top, out of the graph's way. */
  placement?: "center" | "top"
}) {
  return (
    <div
      data-slot="canvas-overlay"
      data-placement={placement}
      className={cn(
        "cn-canvas-overlay pointer-events-none absolute inset-0 z-10 flex justify-center *:pointer-events-auto",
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
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> &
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
          onClick={() => api.addLibraryItem(entry)}
        >
          {entry.icon ?? CANVAS_ICONS.add}
          {entry.label}
        </Button>
      )))
  return (
    <CanvasOverlay
      data-slot="canvas-empty"
      className={cn("group-data-error/canvas:hidden", className)}
      {...props}
    >
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {icon ?? kit.empty?.icon ?? (
              <IconPlaceholder
                lucide="WorkflowIcon"
                tabler="IconSitemap"
                hugeicons="WorkflowSquare01Icon"
                phosphor="FlowArrowIcon"
                remixicon="RiFlowChart"
              />
            )}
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
// graph in place and is only said.
function CanvasLoading({ controller }: CanvasPartProps) {
  const canvas = useCanvasContext("CanvasLoading", controller)
  const { labels } = canvas
  const hasGraph = useCanvasValue(canvas, ({ nodes }) => nodes.length > 0)
  if (hasGraph) {
    return (
      <span role="status" className="sr-only">
        {labels.loading}
      </span>
    )
  }
  return (
    <div
      data-slot="canvas-loading"
      role="status"
      aria-label={labels.loading}
      className="cn-canvas-overlay absolute inset-0 z-10 flex items-center justify-center"
    >
      <div className="cn-canvas-loading grid grid-cols-3 items-center">
        {[0, 1, 2, 3, 4].map((index) => (
          <Skeleton
            key={index}
            data-index={index}
            className="cn-canvas-loading-node"
          />
        ))}
      </div>
    </div>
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
        <CanvasAlertIcon />
        <AlertTitle>{labels.errorTitle}</AlertTitle>
        <AlertDescription>
          {children === true ? null : children}
        </AlertDescription>
        {onRetry && (
          <AlertAction>
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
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
  CanvasIssues,
  CanvasLibrary,
  CanvasLibraryIcon,
  CanvasLoading,
  CanvasOutline,
  CanvasOverlay,
  CanvasPanel,
  CanvasSearch,
  getDroppedEntry,
  LIBRARY_MIME,
  LIBRARY_PART_MIME,
  useIsDocked,
  type CanvasPartProps,
}
