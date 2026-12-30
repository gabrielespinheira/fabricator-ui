// Canvas on React Native: the same controller, kits, words and states as the
// website's, on an engine of its own (canvas-engine). Touch takes the place of
// the pointer: one finger pans or drags, two pinch, a long press opens the
// menu a right click does, and lists open in sheets. Every gesture has a
// VoiceOver and TalkBack action.
//
// `<Canvas>` makes that controller from its props, or draws one a screen made
// with `useCanvasController`, whose toolbars, inspectors and lists can then
// sit anywhere. What it can hold comes from kits.
import * as React from "react"
import { cn } from "cn"
import * as Clipboard from "expo-clipboard"
import {
  AccessibilityInfo,
  type KeyDownEvent,
  Platform,
  TextInput,
  View,
} from "react-native"

import {
  type CanvasClipboardPort,
  type CanvasController,
  type CanvasDeleteEvent,
  useCanvasHost,
  useCanvasValue,
} from "@/registry/fabricator/shared/hooks/use-canvas"
import {
  parseCanvasClipboard,
  serializeCanvasClipboard,
} from "@/registry/fabricator/shared/lib/canvas-clipboard"
import { type CanvasControllerOptions } from "@/registry/fabricator/shared/lib/canvas-controller"
import {
  CANVAS_LABELS,
  getAnnouncementText,
  getNoticeText,
} from "@/registry/fabricator/shared/lib/canvas-labels"
import {
  type CanvasConnection,
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasViewport,
} from "@/registry/fabricator/shared/lib/canvas-model"
import {
  type CanvasFitOptions,
  type CanvasLevelOfDetail,
  DEFAULT_MAX_ZOOM,
  DEFAULT_MIN_ZOOM,
} from "@/registry/fabricator/shared/lib/canvas-viewport"
import { useChangedLabels } from "@/registry/fabricator/shared/lib/locale"
import {
  useTracked,
  useTrackedSelector,
} from "@/registry/fabricator/shared/lib/tracked-store"
import { CanvasPickers } from "@/registry/native/ui/canvas-commands"
import {
  CanvasContext,
  type CanvasLabels,
  type CanvasLibraryEntry,
  useCanvas,
  useCanvasContext,
  useCanvasNode,
  useCanvasViewport,
} from "@/registry/native/ui/canvas-context"
import {
  CanvasConnectionLine,
  CanvasEdge as CanvasEdgeView,
  CanvasEdgeLabel,
} from "@/registry/native/ui/canvas-edge"
import {
  CanvasEngine,
  CanvasLayer,
  CanvasMinimap,
  type CanvasPanInput,
} from "@/registry/native/ui/canvas-engine"
import { CanvasMenu } from "@/registry/native/ui/canvas-menus"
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
  useCanvasNodeColor,
  useCanvasPortsMoved,
} from "@/registry/native/ui/canvas-node"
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
} from "@/registry/native/ui/canvas-panels"
import {
  CanvasProgress,
  CanvasSelectionBar,
  CanvasToolbar,
} from "@/registry/native/ui/canvas-tools"
import { toast } from "@/registry/native/ui/toast"

type CanvasLibraryItem = CanvasLibraryEntry

// A property, so passing it on can't lose `this`, but compared like a method:
// handlers typed for a project's own nodes fit, as React's event handlers do.
type Handler<Args extends unknown[], Result = void> = {
  bivarianceHack(...args: Args): Result
}["bivarianceHack"]

type CanvasProps = Omit<React.ComponentProps<typeof View>, "children"> &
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
     * Draws the graph a screen holds with `useCanvasController`. The other
     * props then add to that controller's options, and the graph itself is its
     * own.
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
    /** Double tap, or Open in a node's menu. */
    onNodeOpen?: Handler<[node: CanvasNode]>
    onSelectionChange?: Handler<
      [selection: { nodes: CanvasNode[]; edges: CanvasEdge[] }]
    >
    /** Fields every new connection starts with, such as its `type`. */
    edgeDefaults?: Partial<CanvasEdge>
    /** Web only; kept so shared code compiles. A kit's `edges` draw here too. */
    edgeTypes?: Record<string, React.ComponentType<never>>
    /** In edit mode, what a pen or a mouse does on bare canvas: a finger pans. */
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
    /** The system clipboard; `canvasClipboard` reads and writes the device's. */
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
    children?: React.ReactNode
  }

/** The device clipboard, for canvases of the default node and edge types. */
const canvasClipboard: CanvasClipboardPort<CanvasNode, CanvasEdge> = {
  read: async () => parseCanvasClipboard(await Clipboard.getStringAsync()),
  write: async (clipboard) => {
    await Clipboard.setStringAsync(serializeCanvasClipboard(clipboard))
  },
}

// MARK: What it comes with

type CanvasPartsValue = Pick<
  CanvasProps,
  "children" | "controls" | "minimap" | "toolbar" | "selectionBar"
>

const CanvasPartsContext = React.createContext<CanvasPartsValue>({})

/**
 * The children, or the parts a canvas comes with. They're read here, so a
 * screen that draws again and hands over new children doesn't draw the graph
 * again.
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
const PROGRESS = <CanvasProgress />

/** Loading, failed or empty, over the graph or in its place. */
function CanvasStates({
  error,
  onRetry,
  empty,
}: Pick<CanvasProps, "error" | "onRetry" | "empty">) {
  const { store, isLoading } = useCanvasContext("CanvasStates")
  const isEmpty = useTrackedSelector(store, ({ nodes }) => nodes.length === 0)
  const isFailed = error !== undefined && error !== null && error !== false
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

// MARK: What it says

/** Reads out what just changed, with a toast for what went wrong. */
function CanvasMessages() {
  const canvas = useCanvasContext("CanvasMessages")
  const { announcement, notice, labels, store } = canvas

  const told = React.useRef<number | null>(null)
  React.useEffect(() => {
    if (!notice || told.current === notice.id) return
    told.current = notice.id
    const { retry } = notice
    const text = getNoticeText(notice, labels)
    toast.add({
      ...text,
      actionProps: retry && { children: labels.retry, onPress: retry },
    })
    AccessibilityInfo.announceForAccessibility(
      [text.title, text.description].filter(Boolean).join(". ")
    )
  }, [labels, notice])

  const said = React.useRef<number | null>(null)
  React.useEffect(() => {
    if (!announcement || said.current === announcement.id) return
    said.current = announcement.id
    const text = getAnnouncementText(announcement, store.get())
    if (text) AccessibilityInfo.announceForAccessibility(text)
  }, [announcement, store])
  return null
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

/** What's on the canvas, as its name for a screen reader. */
function useSummary(
  canvas: Pick<CanvasController, "store" | "labels">,
  label: string | undefined
) {
  const counts = useCanvasValue(canvas, ({ nodes, edges, selection }) => ({
    nodes: nodes.length,
    edges: edges.length,
    selected: selection.nodeIds.length,
  }))
  const { labels } = canvas
  return labels.summary({ label: label ?? labels.canvas, ...counts })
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
  edgeTypes: _edgeTypes,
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
  onKeyDown,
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
  const summary = useSummary({ store, labels }, label)
  const canvasId = `canvas-${React.useId().replace(/[^a-zA-Z0-9-]/g, "")}`
  const [level, setLevel] = React.useState<CanvasLevelOfDetail>("full")
  const parts = React.useMemo(
    () => ({ children, controls, minimap, toolbar, selectionBar }),
    [children, controls, minimap, toolbar, selectionBar]
  )

  // Only Android sends these: iOS has no key events for a view.
  const handleKeyDown = (event: KeyDownEvent) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || TextInput.State.currentlyFocusedInput())
      return
    const isDone = api.handleKey(event.nativeEvent, {
      isMac: Platform.OS === "ios",
    })
    if (isDone) event.preventDefault()
  }

  return (
    <CanvasContext.Provider value={store}>
      <CanvasPartsContext.Provider value={parts}>
        <View
          data-slot="canvas"
          data-mode={mode}
          data-size={size}
          data-lod={level}
          data-locked={isLocked}
          data-disabled={isDisabled}
          accessibilityLabel={summary}
          aria-busy={isLoading}
          aria-disabled={isDisabled}
          pointerEvents={isDisabled ? "none" : "auto"}
          onKeyDown={handleKeyDown}
          className={cn(
            "cn-canvas relative min-h-96 flex-1 overflow-hidden",
            className
          )}
          {...props}
        >
          <CanvasEngine
            canvasId={canvasId}
            isDense={size === "sm"}
            panOn={panOn}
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
          >
            {PARTS}
            {PROGRESS}
          </CanvasEngine>
          <CanvasStates error={error} onRetry={onRetry} empty={empty} />
          <CanvasMenu />
          <CanvasPickers />
          <CanvasMessages />
          {onSelectionChange && (
            <CanvasSelectionReporter onSelectionChange={onSelectionChange} />
          )}
        </View>
      </CanvasPartsContext.Provider>
    </CanvasContext.Provider>
  )
}

export {
  useCanvasController,
  useCanvasState,
  useCanvasValue,
  type CanvasApi,
  type CanvasClipboardPort,
  type CanvasController,
} from "@/registry/fabricator/shared/hooks/use-canvas"
export {
  defineCanvasCommand,
  type CanvasCommand,
  type CanvasCommandContext,
  type CanvasCommands,
} from "@/registry/fabricator/shared/lib/canvas-command-model"
export {
  parseCanvasDocument,
  type CanvasDocument,
  type CanvasDocumentIssue,
  type CanvasDocumentResult,
} from "@/registry/fabricator/shared/lib/canvas-document"
export {
  defineCanvasEdge,
  defineCanvasKit,
  defineCanvasNode,
  type CanvasEdgeDefinition,
  type CanvasField,
  type CanvasKit,
  type CanvasNodeDefinition,
  type CanvasRule,
} from "@/registry/fabricator/shared/lib/canvas-kit-model"
export {
  applyCanvasEdgeChanges,
  applyCanvasNodeChanges,
} from "@/registry/fabricator/shared/lib/canvas-model"
export {
  defineCanvasTool,
  type CanvasTool,
} from "@/registry/fabricator/shared/lib/canvas-tool-model"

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
  useCanvasNodeColor,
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
export { type CanvasMode } from "@/registry/native/ui/canvas-context"
