"use client"

// Canvas: an infinite, zoomable surface of nodes and connections, for
// workflow builders, diagrams, wireframes, whiteboards and read-only graphs.
// React Flow draws it on the web (canvas-engine); the look, the keyboard,
// undo, the clipboard, the tools, the connection rules and every state are
// the Canvas's own, from a controller React Native shares.
//
// `<Canvas>` makes that controller from its props, or draws one a page made
// with `useCanvasController`, whose toolbars, inspectors and lists can then
// sit anywhere. What it can hold comes from kits.
//
// The frame is a labelled region and one stop for Tab. Nodes are groups named
// by what they're called: arrow keys move between them by position, Alt with
// an arrow moves the selection, C connects the focused node and ⌘K finds one,
// or runs a command. A polite live region reads out what changed.
import * as React from "react"
import { cn } from "cn"

import {
  type CanvasClipboardPort,
  type CanvasController,
  type CanvasDeleteEvent,
  createCanvasClipboardPort,
  useCanvasHost,
  useCanvasValue,
} from "@/registry/bases/__base__/hooks/use-canvas"
import { type CanvasControllerOptions } from "@/registry/bases/__base__/lib/canvas-controller"
import {
  getCanvasKeyAction,
  isTypingTarget,
} from "@/registry/bases/__base__/lib/canvas-keyboard"
import {
  CANVAS_LABELS,
  getAnnouncementText,
  getNoticeText,
} from "@/registry/bases/__base__/lib/canvas-labels"
import {
  type CanvasConnection,
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasPosition,
  type CanvasViewport,
} from "@/registry/bases/__base__/lib/canvas-model"
import {
  type CanvasFitOptions,
  type CanvasLevelOfDetail,
  DEFAULT_MAX_ZOOM,
  DEFAULT_MIN_ZOOM,
} from "@/registry/bases/__base__/lib/canvas-viewport"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { useChangedLabels } from "@/registry/bases/__base__/lib/locale"
import { getNetwork } from "@/registry/bases/__base__/lib/network"
import {
  useTracked,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import {
  CanvasContext,
  type CanvasLabels,
  type CanvasLibraryEntry,
  useCanvas,
  useCanvasContext,
  useCanvasNode,
  useCanvasViewport,
} from "@/registry/bases/__base__/ui/canvas-context"
import {
  CanvasConnectionLine,
  CanvasEdge as CanvasEdgeView,
  CanvasEdgeLabel,
} from "@/registry/bases/__base__/ui/canvas-edge"
import {
  type CanvasEdgeComponent,
  CanvasEngine,
  CanvasLayer,
  CanvasMinimap,
  type CanvasPanInput,
} from "@/registry/bases/__base__/ui/canvas-engine"
import {
  CanvasMenu,
  useCanvasKeys,
} from "@/registry/bases/__base__/ui/canvas-menus"
import {
  CANVAS_NODE_TYPES,
  CanvasDefaultNode,
  CanvasGroupNode,
  CanvasHandle,
  type CanvasHandleProps,
  CanvasNode as CanvasNodeFrame,
  type CanvasNodeComponent,
  CanvasNodeContent,
  CanvasNodeDescription,
  CanvasNodeField,
  CanvasNodeFooter,
  CanvasNodeHeader,
  CanvasNodeIcon,
  CanvasNodePart,
  type CanvasNodeProps,
  CanvasNodeResizer,
  CanvasNodeStatus,
  CanvasNodeText,
  CanvasNodeTitle,
  CanvasNodeToolbar,
  CanvasNoteNode,
  CanvasPlaceholderNode,
  CanvasPorts,
  CanvasShape,
  CanvasShapeWords,
  useCanvasPortsMoved,
} from "@/registry/bases/__base__/ui/canvas-node"
import {
  CanvasControls,
  CanvasEmpty,
  CanvasError,
  CanvasIssues,
  CanvasLibrary,
  CanvasLoading,
  CanvasOutline,
  CanvasOverlay,
  CanvasPanel,
  CanvasSearch,
  getDroppedEntry,
  LIBRARY_MIME,
} from "@/registry/bases/__base__/ui/canvas-panels"
import { loadCanvasPopups } from "@/registry/bases/__base__/ui/canvas-popup-triggers"
import {
  CanvasProgress,
  CanvasSelectionBar,
  CanvasToolbar,
} from "@/registry/bases/__base__/ui/canvas-tools"
import { toast } from "@/registry/bases/__base__/ui/toast"

type CanvasLibraryItem = CanvasLibraryEntry

// A property, so passing it on can't lose `this`, but compared like a method:
// handlers typed for a project's own nodes fit, as React's event handlers do.
type Handler<Args extends unknown[], Result = void> = {
  bivarianceHack(...args: Args): Result
}["bivarianceHack"]

type CanvasProps = Omit<
  React.ComponentProps<"div">,
  "onChange" | "defaultValue" | "onSelect"
> &
  Pick<
    CanvasControllerOptions,
    | "allowCycles"
    | "allowSelfLoops"
    | "commands"
    | "createId"
    | "defaultTool"
    | "disabled"
    | "gridSize"
    | "history"
    | "kits"
    | "labels"
    | "layout"
    | "layoutOptions"
    | "library"
    | "loading"
    | "mode"
    | "nodeTypes"
    | "onConnectToPane"
    | "onEdgeInsert"
    | "onToolChange"
    | "snapToGrid"
    | "tool"
    | "validateConnection"
    | "viewReason"
  > & {
    /**
     * Draws the graph a page holds with `useCanvasController`. The other props
     * then add to that controller's options, and the graph itself is its own.
     */
    controller?: CanvasController
    nodes?: CanvasNode[]
    defaultNodes?: CanvasNode[]
    edges?: CanvasEdge[]
    defaultEdges?: CanvasEdge[]
    /** Every node change; apply them with `applyCanvasNodeChanges`. */
    onNodesChange?: Handler<[changes: CanvasNodeChange[]]>
    onEdgesChange?: Handler<[changes: CanvasEdgeChange[]]>
    /** A connection was made; a rejected promise removes it again. */
    onConnect?: Handler<
      [connection: CanvasConnection, edge: CanvasEdge],
      void | Promise<void>
    >
    /** Nodes and connections were deleted; a rejected promise puts them back. */
    onDelete?: Handler<
      [event: CanvasDeleteEvent<CanvasNode, CanvasEdge>],
      void | Promise<void>
    >
    /** Double click, Enter or Open in a node's menu. */
    onNodeOpen?: Handler<[node: CanvasNode]>
    onSelectionChange?: Handler<
      [selection: { nodes: CanvasNode[]; edges: CanvasEdge[] }]
    >
    /** Fields every new connection starts with, such as its `type`. */
    edgeDefaults?: Partial<CanvasEdge>
    /** Web only: React Flow edge components for edges of your own types. */
    edgeTypes?: Record<string, CanvasEdgeComponent>
    /** In edit mode: scroll pans like a design tool, or drag pans like a map. */
    panOn?: CanvasPanInput
    background?: "dots" | "lines" | "cross" | "none"
    /** Snap a dragged node to the edges and centres of its neighbours. */
    guides?: boolean
    /** Shows the whole graph when it opens; off when `defaultViewport` is set. */
    fitView?: boolean | CanvasFitOptions
    minZoom?: number
    maxZoom?: number
    viewport?: CanvasViewport
    defaultViewport?: CanvasViewport
    onViewportChange?: (viewport: CanvasViewport) => void
    /** Once a pan or zoom settles, for saving the view. */
    onViewportChangeEnd?: (viewport: CanvasViewport) => void
    /** The system clipboard; `canvasClipboard` reads and writes the browser's. */
    clipboard?: CanvasClipboardPort<CanvasNode, CanvasEdge>
    /** A load failure: its message shows with Retry. */
    error?: React.ReactNode
    onRetry?: () => void
    /** What it says with nothing on it: a `CanvasEmpty`, or false for nothing. */
    empty?: React.ReactNode
    /** Names the canvas for screen readers. */
    label?: string
    /** Compact nodes and controls for dense graphs. */
    size?: "sm" | "default"
    /** The parts it comes with. Children replace them; true keeps one beside. */
    controls?: boolean
    minimap?: boolean
    /** The tools its kits bring. */
    toolbar?: boolean
    /** What can be done with the selection, over it. */
    selectionBar?: boolean
    /** Web only: props passed to React Flow as they are. */
    reactFlow?: React.ComponentProps<typeof CanvasEngine>["reactFlow"]
  }

/** The browser's clipboard, for canvases of the default node and edge types. */
const canvasClipboard = createCanvasClipboardPort<CanvasNode, CanvasEdge>(
  (clipboard) => clipboard
)

// MARK: What it comes with

type CanvasPartsValue = Pick<
  CanvasProps,
  "children" | "controls" | "minimap" | "toolbar" | "selectionBar"
>

const CanvasPartsContext = React.createContext<CanvasPartsValue>({})

/**
 * The children, or the parts a canvas comes with. They're read here, so a page
 * that draws again and hands over new children doesn't draw the graph again.
 */
function CanvasParts() {
  const { children, controls, minimap, toolbar, selectionBar } =
    React.useContext(CanvasPartsContext)
  const { store, kit, mode, tools } = useCanvasContext("CanvasParts")
  const hasNodes = useTrackedSelector(store, ({ nodes }) => nodes.length > 0)
  const isBare = children === undefined || children === null
  // Without a graph the state (empty, loading, failed) is the whole canvas, so
  // the controls stay out of its way, unless this is a board to draw on.
  const hasGround = mode !== "static" && (hasNodes || tools.length > 0)
  // A canvas without kits looks as it did before there were any.
  const hasKits = kit.kits.some(({ name }) => !BUILT_IN_KITS.has(name))
  return (
    <>
      {children}
      {(controls ?? isBare) && hasGround && <CanvasControls />}
      {(minimap ?? isBare) && hasGround && <CanvasMinimap />}
      {(toolbar ?? (isBare && tools.length > 0)) && <CanvasToolbar />}
      {(selectionBar ?? (isBare && hasKits)) && <CanvasSelectionBar />}
      {kit.kits.map(
        ({ name, component: Component }) =>
          Component && <Component key={name} />
      )}
    </>
  )
}

/** The one every canvas has, and the app's own `nodeTypes`. */
const BUILT_IN_KITS: ReadonlySet<string> = new Set(["base", "app"])

const PARTS = <CanvasParts />

const loadPickers = () => import("@/registry/bases/__base__/ui/canvas-commands")

const LazyPickers = React.lazy(async () => ({
  default: (await loadPickers()).CanvasPickers,
}))

/** Search, connect, insert and the library: loaded by the first one opened. */
function CanvasPickers({ getRoot }: { getRoot: () => HTMLElement | null }) {
  const { overlay } = useCanvasContext("CanvasPickers")
  const [isAsked, setAsked] = React.useState(false)
  if (!isAsked && overlay && overlay.kind !== "menu") setAsked(true)
  if (!isAsked) return null
  return (
    <React.Suspense fallback={null}>
      <LazyPickers getRoot={getRoot} />
    </React.Suspense>
  )
}

/** Loading, failed or empty, over the graph or in its place. */
function CanvasStates({
  error,
  onRetry,
  empty,
}: Pick<CanvasProps, "error" | "onRetry" | "empty">) {
  const { store, isLoading } = useCanvasContext("CanvasStates")
  const isEmpty = useTrackedSelector(store, ({ nodes }) => nodes.length === 0)
  const isFailed = hasError(error)
  return (
    <>
      {isLoading && <CanvasLoading />}
      {isFailed && <CanvasError onRetry={onRetry}>{error}</CanvasError>}
      {isEmpty &&
        !isLoading &&
        !isFailed &&
        (empty === undefined ? <CanvasEmpty /> : empty)}
    </>
  )
}

function hasError(error: React.ReactNode) {
  return error !== undefined && error !== null && error !== false
}

// MARK: What it says

/** What's on the canvas, what just changed, and a toast for what went wrong. */
function CanvasMessages({ label }: { label?: string }) {
  const canvas = useCanvasContext("CanvasMessages")
  const { announcement, notice, labels } = canvas
  const counts = useCanvasValue(canvas, ({ nodes, edges, selection }) => ({
    nodes: nodes.length,
    edges: edges.length,
    selected: selection.nodeIds.length,
  }))

  const told = React.useRef<number | null>(null)
  React.useEffect(() => {
    if (!notice || told.current === notice.id) return
    told.current = notice.id
    const { retry } = notice
    toast.add({
      ...getNoticeText(notice, labels),
      actionProps: retry && { children: labels.retry, onClick: retry },
    })
  }, [labels, notice])

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {labels.summary({ label: label ?? labels.canvas, ...counts })}
      </p>
      {/* A new element each time, so the same words twice are said twice. */}
      <p className="sr-only" aria-live="polite" key={announcement?.id}>
        {announcement ? getAnnouncementText(announcement, canvas) : ""}
      </p>
    </>
  )
}

/** Tells the app what's selected, once it opens and after each change. */
function CanvasSelectionReporter({
  onSelectionChange,
}: Required<Pick<CanvasProps, "onSelectionChange">>) {
  const { api, selection } = useCanvasContext("CanvasSelectionReporter")
  const latest = React.useRef(onSelectionChange)
  React.useLayoutEffect(() => {
    latest.current = onSelectionChange
  })
  React.useEffect(() => {
    const nodeIds = new Set(selection.nodeIds)
    const edgeIds = new Set(selection.edgeIds)
    latest.current({
      nodes: api.getNodes().filter(({ id }) => nodeIds.has(id)),
      edges: api.getEdges().filter(({ id }) => edgeIds.has(id)),
    })
  }, [api, selection])
  return null
}

// MARK: Keys, pastes and drops

/** What a button, a link or a toolbar inside the canvas does with a key. */
const CONTROL_KEYS = new Set([
  "Enter",
  " ",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
])

/** An event of this canvas, not of a dialog or a menu that bubbles through it. */
function getOwnTarget(event: React.SyntheticEvent<HTMLElement>) {
  const { target, currentTarget } = event
  if (!(target instanceof Element) || !currentTarget.contains(target))
    return null
  const isTyping =
    isTypingTarget(target instanceof HTMLElement ? target : {}) ||
    target.closest("[contenteditable=true]") !== null
  return isTyping ? null : target
}

/** The keyboard's way to the menu a right click opens. */
function openMenuByKey(
  { api }: Pick<CanvasController, "api">,
  root: HTMLElement,
  node: HTMLElement | null
) {
  const box = (node ?? root).getBoundingClientRect()
  const point = {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2,
  }
  const id = node?.dataset.nodeId
  if (id && !api.getNode(id)?.selected) api.select({ nodeIds: [id] })
  api.openMenu(
    id
      ? { kind: "node", point, id }
      : { kind: "pane", point, at: api.screenToCanvas(point) }
  )
}

/**
 * Where the pointer last was over the canvas, for a paste to land. A key that
 * did something forgets it: copying and pasting with the mouse at rest makes a
 * copy beside the original, and moving it first says where.
 */
function usePointerPlace(element: React.RefObject<HTMLElement | null>) {
  const place = React.useRef<CanvasPosition | null>(null)
  React.useEffect(() => {
    const root = element.current
    if (!root) return
    const follow = ({ clientX, clientY }: PointerEvent) => {
      place.current = { x: clientX, y: clientY }
    }
    const forget = () => {
      place.current = null
    }
    const prepare = () => {
      if (getNetwork().lite) return
      loadCanvasPopups()
      void loadPickers()
    }
    root.addEventListener("pointermove", follow, { passive: true })
    root.addEventListener("pointerleave", forget)
    root.addEventListener("pointerenter", prepare, { once: true })
    root.addEventListener("focusin", prepare, { once: true })
    return () => {
      root.removeEventListener("pointermove", follow)
      root.removeEventListener("pointerleave", forget)
      root.removeEventListener("pointerenter", prepare)
      root.removeEventListener("focusin", prepare)
    }
  }, [element])
  return place
}

/** The canvas's keyboard, clipboard and drops, after the app's own handlers. */
function useCanvasInput(
  { api, store }: Pick<CanvasController, "api" | "store">,
  root: React.RefObject<HTMLElement | null>,
  handlers: Pick<CanvasProps, "onKeyDown" | "onPaste" | "onDragOver" | "onDrop">
) {
  const { isMac } = useCanvasKeys()
  const place = usePointerPlace(root)

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    handlers.onKeyDown?.(event)
    if (event.defaultPrevented || isImeComposing(event.nativeEvent)) return
    const target = getOwnTarget(event)
    if (!target) return
    const { mode, isDisabled } = store.get()
    if (mode === "static" || isDisabled) return
    const node = target.closest<HTMLElement>("[data-slot=canvas-node]")
    const isCanvas = target === event.currentTarget || target === node
    if (!isCanvas && CONTROL_KEYS.has(event.key) && !event.altKey) return
    if (getCanvasKeyAction(event, { isMac })?.type === "menu") {
      openMenuByKey({ api }, event.currentTarget, node)
      event.preventDefault()
      return
    }
    const { tool } = store.get()
    const isDone = api.handleKey(event, {
      isMac,
      focusedId: node?.dataset.nodeId,
      hasPasteEvent: true,
    })
    if (!isDone) return
    // A tool picked by its key on a button: Enter is the tool's from here.
    if (!isCanvas && store.get().tool !== tool) api.focus()
    place.current = null
    event.preventDefault()
  }

  const pasteAt = (data: DataTransfer, point: CanvasPosition | null) => {
    void api.pasteInput({
      text: data.getData("text/plain"),
      files: [...data.files],
      at: point ? api.screenToCanvas(point) : undefined,
    })
  }

  const onPaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    handlers.onPaste?.(event)
    if (event.defaultPrevented || !getOwnTarget(event)) return
    if (!store.get().isEditable) return
    event.preventDefault()
    pasteAt(event.clipboardData, place.current)
    place.current = null
  }

  const takesFiles = (data: DataTransfer) =>
    data.types.includes("Files") && api.acceptsFiles()

  const onDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    handlers.onDragOver?.(event)
    if (event.defaultPrevented) return
    const { types } = event.dataTransfer
    if (!types.includes(LIBRARY_MIME) && !takesFiles(event.dataTransfer)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = "copy"
  }

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    handlers.onDrop?.(event)
    if (event.defaultPrevented) return
    const { library, isEditable } = store.get()
    const { dataTransfer, clientX: x, clientY: y } = event
    const entry = getDroppedEntry(dataTransfer, library)
    if (entry && isEditable) {
      event.preventDefault()
      api.addLibraryItem(entry, api.screenToCanvas({ x, y }))
      return
    }
    if (entry || !takesFiles(dataTransfer)) return
    event.preventDefault()
    pasteAt(dataTransfer, { x, y })
  }

  return { onKeyDown, onPaste, onDragOver, onDrop }
}

// MARK: The canvas

function Canvas({
  // The graph and what can be done with it
  controller,
  nodes,
  defaultNodes,
  onNodesChange,
  edges,
  defaultEdges,
  onEdgesChange,
  onConnect,
  onDelete,
  onConnectToPane,
  onEdgeInsert,
  onNodeOpen,
  onToolChange,
  validateConnection,
  allowCycles,
  allowSelfLoops,
  edgeDefaults,
  history,
  createId,
  clipboard,
  kits,
  nodeTypes,
  library,
  commands,
  labels: ownLabels,
  mode: ownMode,
  viewReason,
  disabled,
  loading,
  gridSize,
  snapToGrid,
  tool,
  defaultTool,
  layout,
  layoutOptions,
  // How it's drawn
  edgeTypes,
  panOn = "scroll",
  background = "dots",
  guides = true,
  fitView,
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM,
  viewport,
  defaultViewport,
  onViewportChange,
  onViewportChangeEnd,
  reactFlow,
  size = "default",
  // What's around it
  onSelectionChange,
  error,
  onRetry,
  empty,
  label,
  controls,
  minimap,
  toolbar,
  selectionBar,
  className,
  children,
  ref,
  onKeyDown,
  onPaste,
  onDragOver,
  onDrop,
  ...props
}: CanvasProps) {
  const { api, store } = useCanvasHost(controller, {
    nodes,
    defaultNodes,
    onNodesChange,
    edges,
    defaultEdges,
    onEdgesChange,
    onConnect,
    onDelete,
    onConnectToPane,
    onEdgeInsert,
    onNodeOpen,
    onToolChange,
    validateConnection,
    allowCycles,
    allowSelfLoops,
    edgeDefaults,
    history,
    createId,
    clipboard,
    kits,
    nodeTypes,
    library,
    commands,
    labels: useChangedLabels(CANVAS_LABELS, ownLabels),
    mode: ownMode,
    viewReason,
    disabled,
    loading,
    gridSize,
    snapToGrid,
    tool,
    defaultTool,
    layout,
    layoutOptions,
  })
  const { labels, mode, isLocked, isDisabled, isLoading } = useTracked(store)
  const isEmpty = useTrackedSelector(store, (state) => state.nodes.length === 0)
  const rawId = React.useId()
  const canvasId = `canvas-${rawId.replace(/[^a-zA-Z0-9-]/g, "")}`
  const root = React.useRef<HTMLDivElement>(null)
  const mergedRef = useMergedRef(root, ref)
  const getRoot = React.useCallback(() => root.current, [])
  const [level, setLevel] = React.useState<CanvasLevelOfDetail>("full")
  const input = useCanvasInput({ api, store }, root, {
    onKeyDown,
    onPaste,
    onDragOver,
    onDrop,
  })
  const parts = React.useMemo(
    () => ({ children, controls, minimap, toolbar, selectionBar }),
    [children, controls, minimap, toolbar, selectionBar]
  )

  return (
    <CanvasContext value={store}>
      <CanvasPartsContext value={parts}>
        <div
          data-slot="canvas"
          data-mode={mode}
          data-size={size}
          data-lod={level}
          data-locked={isLocked || undefined}
          data-disabled={isDisabled || undefined}
          data-loading={isLoading || undefined}
          data-error={hasError(error) || undefined}
          role="region"
          aria-roledescription={labels.canvas.toLowerCase()}
          aria-label={label ?? labels.canvas}
          aria-busy={isLoading || undefined}
          // A click between nodes gives the canvas the keyboard. Tab stops at a
          // node; with none, at the canvas, where Enter places the tool's.
          tabIndex={
            mode === "static" || isDisabled ? undefined : isEmpty ? 0 : -1
          }
          className={cn(
            "cn-canvas group/canvas @container/canvas relative isolate flex min-h-96 overflow-hidden",
            className
          )}
          {...props}
          ref={mergedRef}
          {...input}
        >
          <CanvasEngine
            canvasId={canvasId}
            panOn={panOn}
            edgeTypes={edgeTypes}
            background={background}
            guides={guides}
            fitView={fitView}
            minZoom={minZoom}
            maxZoom={maxZoom}
            viewport={viewport}
            defaultViewport={defaultViewport}
            onViewportChange={onViewportChange}
            onViewportChangeEnd={onViewportChangeEnd}
            onLevelOfDetail={setLevel}
            reactFlow={reactFlow}
          >
            {PARTS}
          </CanvasEngine>
          <CanvasStates error={error} onRetry={onRetry} empty={empty} />
          <CanvasProgress />
          <CanvasMenu />
          <CanvasPickers getRoot={getRoot} />
          <CanvasMessages label={label} />
          {onSelectionChange && (
            <CanvasSelectionReporter onSelectionChange={onSelectionChange} />
          )}
        </div>
      </CanvasPartsContext>
    </CanvasContext>
  )
}

export {
  useCanvasController,
  useCanvasState,
  useCanvasValue,
  type CanvasApi,
  type CanvasClipboardPort,
  type CanvasController,
} from "@/registry/bases/__base__/hooks/use-canvas"
export {
  defineCanvasCommand,
  type CanvasCommand,
  type CanvasCommandContext,
  type CanvasCommands,
} from "@/registry/bases/__base__/lib/canvas-command-model"
export {
  parseCanvasDocument,
  type CanvasDocument,
  type CanvasDocumentIssue,
  type CanvasDocumentResult,
} from "@/registry/bases/__base__/lib/canvas-document"
export {
  defineCanvasEdge,
  defineCanvasKit,
  defineCanvasNode,
  type CanvasEdgeDefinition,
  type CanvasField,
  type CanvasKit,
  type CanvasNodeDefinition,
  type CanvasRule,
} from "@/registry/bases/__base__/lib/canvas-kit-model"
export {
  applyCanvasEdgeChanges,
  applyCanvasNodeChanges,
} from "@/registry/bases/__base__/lib/canvas-model"
export {
  defineCanvasTool,
  type CanvasTool,
} from "@/registry/bases/__base__/lib/canvas-tool-model"

export {
  Canvas,
  CANVAS_LABELS,
  CANVAS_NODE_TYPES,
  canvasClipboard,
  CanvasConnectionLine,
  CanvasControls,
  CanvasDefaultNode,
  CanvasEdgeView as CanvasEdge,
  CanvasEdgeLabel,
  CanvasEmpty,
  CanvasGroupNode,
  CanvasHandle,
  CanvasIssues,
  CanvasLayer,
  CanvasLibrary,
  CanvasMinimap,
  CanvasNodeFrame as CanvasNode,
  CanvasNodeContent,
  CanvasNodeDescription,
  CanvasNodeField,
  CanvasNodeFooter,
  CanvasNodeHeader,
  CanvasNodeIcon,
  CanvasNodePart,
  CanvasNodeResizer,
  CanvasNodeStatus,
  CanvasNodeText,
  CanvasNodeTitle,
  CanvasNodeToolbar,
  CanvasNoteNode,
  CanvasOutline,
  CanvasOverlay,
  CanvasPanel,
  CanvasPlaceholderNode,
  CanvasPorts,
  CanvasSearch,
  CanvasSelectionBar,
  CanvasShape,
  CanvasShapeWords,
  CanvasToolbar,
  useCanvas,
  useCanvasNode,
  useCanvasPortsMoved,
  useCanvasViewport,
  type CanvasEdge as CanvasEdgeRecord,
  type CanvasHandleProps,
  type CanvasLabels,
  type CanvasLibraryItem,
  type CanvasNodeComponent,
  type CanvasNodeProps,
  type CanvasNode as CanvasNodeRecord,
  type CanvasProps,
}
export { type CanvasMode } from "@/registry/bases/__base__/ui/canvas-context"
