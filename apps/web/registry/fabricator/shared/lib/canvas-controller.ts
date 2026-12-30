// The Canvas's controller: the graph (controlled or not), selection, undo and
// redo, the clipboard, connections, tools, commands and pending changes
// waiting on an async handler. It holds everything in a store, so a part
// outside the canvas reads the same state and draws again only when a field
// it read changes. React web and React Native share it; each engine registers
// a small port (`CanvasEngine`) for what only it can do: move the viewport and
// focus a node. Nothing here knows about React or either engine.

import {
  type CanvasAlignment,
  type CanvasDistribution,
  getAlignChanges,
  getDistributeChanges,
} from "./canvas-arrange"
import { BASE_KIT, BASE_TYPES } from "./canvas-base-kinds"
import {
  type CanvasClipboard,
  copyCanvasSelection,
  getPastedElements,
  parseCanvasClipboard,
  serializeCanvasClipboard,
} from "./canvas-clipboard"
import {
  canRunCommand,
  type CanvasCommand,
  type CanvasCommandContext,
  type CanvasCommands,
  type CanvasCommandTarget,
  type CanvasKeyPress,
  checkCanvasShortcuts,
  createDefaultCommands,
  findCommand,
  findShortcutCommand,
  getCommandView,
  getShortcuts,
  isPasteCommand,
  matchCanvasShortcut,
} from "./canvas-command-model"
import { type CanvasDocument, createCanvasDocument } from "./canvas-document"
import { getMovedWaypoints } from "./canvas-edge-model"
import { type CanvasSide } from "./canvas-geometry"
import {
  type CanvasGraph,
  type CanvasHistory,
  type CanvasHistoryEntry,
  createHistoryEntry,
  EMPTY_HISTORY,
  getHistoryChanges,
  isSameCanvasValue,
  pushHistory,
  redoHistory,
  undoHistory,
} from "./canvas-history"
import {
  type CanvasInsertPlace,
  getExpectedSize,
  getFittingHandle,
  getPlaceForLine,
  getSplitChanges,
} from "./canvas-insert"
import {
  getCanvasKeyAction,
  getNearestInDirection,
  getNudge,
} from "./canvas-keyboard"
import {
  acceptsNode,
  type CanvasKit,
  type CanvasKitRegistry,
  type CanvasLibraryEntry,
  type CanvasNodeComponent,
  type CanvasNodeDefinition,
  type CanvasPartPlace,
  defineCanvasKit,
  getDataProblems,
  getKindHandles,
  getKindName,
  getKindPorts,
  getKitEntries,
  getNameField,
  isSameKits,
  resolveCanvasKits,
} from "./canvas-kit-model"
import { CANVAS_LABELS, type CanvasLabels } from "./canvas-labels"
import {
  type CanvasLayoutAnswer,
  type CanvasLayoutEngine,
  type CanvasLayoutOptions,
  DEFAULT_LAYOUT,
  getLayoutGraph,
  getLayoutResultChanges,
  isLayoutPromise,
} from "./canvas-layout"
import {
  applyCanvasEdgeChanges,
  applyCanvasNodeChanges,
  type CanvasConnection,
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasHandleKind,
  type CanvasHandleSpec,
  type CanvasNode,
  type CanvasNodeChange,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  type CanvasViewport,
  type CanvasZOrder,
  createCanvasId,
  createEdge,
  getAbsolutePosition,
  getDescendantIds,
  getGroupChanges,
  getNodeRect,
  getNodesBounds,
  getNodeSize,
  getPortKey,
  getReadingOrder,
  getRemovalChanges,
  getSelectedIds,
  getSelectionChanges,
  getUngroupChanges,
  getZOrderChanges,
  indexNodes,
} from "./canvas-model"
import { type CanvasNodeMeta, createNodeMetaIndex } from "./canvas-node-meta"
import { getRefusal } from "./canvas-rules"
import { getFreePosition } from "./canvas-space"
import {
  getCollapsedAncestor,
  getCollapsedAncestors,
  getReparentChanges,
} from "./canvas-structure"
import {
  type CanvasTool,
  type CanvasToolContext,
  createDefaultTools,
  DEFAULT_TOOL_SIZE,
  isDrawingGesture,
  SELECT_TOOL,
} from "./canvas-tool-model"
import {
  type CanvasConnectionOption,
  type CanvasConnectionResult,
  type CanvasConnectionRule,
  findHandle,
  getConnectableTargets,
  getConnectionOptions,
  getHandleKey,
  validateCanvasConnection,
} from "./canvas-validation"
import {
  type CanvasFitOptions,
  type CanvasInsets,
  type CanvasPanelBox,
  type CanvasPanelLifts,
  type CanvasPanelPosition,
  getPanelInsets,
  getPanelLifts,
  getVisibleRect,
  isInPlainSight,
  isUnderPanel,
  NO_INSETS,
} from "./canvas-viewport"
import {
  isDevelopment,
  resolveCommands,
  type Resolved,
  startCommand,
} from "./command-set"
import { createTrackedStore } from "./tracked-store"

/** `edit` changes the graph; `view` pans, zooms and selects; `static` is a picture. */
type CanvasMode = "edit" | "view" | "static"

/** What only an engine can do. Web registers React Flow's; native its own. */
type CanvasEngine = {
  fitView: (options?: CanvasFitOptions) => void
  zoomIn: () => void
  zoomOut: () => void
  zoomTo: (zoom: number) => void
  setViewport: (
    viewport: CanvasViewport,
    options?: { animate?: boolean }
  ) => void
  getViewport: () => CanvasViewport
  /** Calls back each time the view pans or zooms. */
  subscribeToViewport?: (listener: () => void) => () => void
  /** The frame's size in screen pixels. */
  getSize: () => { width: number; height: number }
  screenToCanvas: (point: CanvasPosition) => CanvasPosition
  canvasToScreen?: (point: CanvasPosition) => CanvasPosition
  /** Pans the rect into view and moves keyboard focus to the node. */
  focusNode: (id: string) => void
  /** Moves the view just enough to show a node. */
  revealNode?: (id: string) => void
  /** Moves keyboard focus to the canvas itself. */
  focus?: () => void
  /** Lets go of a drag or a drawing in progress; false when there's none. */
  cancelGesture?: () => boolean
  /** Puts a copy on the system clipboard, so it pastes in another tab. */
  writeText?: (text: string) => void
  /** What it draws in: an element on the web. */
  getFrame?: () => unknown
  /** Where in a node a part let go of at a point would land. */
  getPartPlace?: (
    nodeId: string,
    value: unknown,
    at: CanvasPosition
  ) => CanvasPartPlace | null
  /** Where a handle was drawn on the canvas; null until it is. */
  getHandlePoint?: (
    nodeId: string,
    kind: CanvasHandleKind,
    handleId: string | null
  ) => (CanvasPosition & { side: CanvasSide }) | null
}

/**
 * A system clipboard. `read` parses what it finds into the owner's node and
 * edge types (with their own validation), or null; without a port the
 * controller keeps its own copy, which pastes within the page.
 */
type CanvasClipboardPort<
  TNode extends CanvasNode = CanvasNode,
  TEdge extends CanvasEdge = CanvasEdge,
> = {
  read: () => Promise<CanvasClipboard<TNode, TEdge> | null>
  write: (clipboard: CanvasClipboard<TNode, TEdge>) => Promise<void>
}

type CanvasElements = {
  nodes: readonly CanvasNode[]
  edges: readonly CanvasEdge[]
}

/** Text from outside, read by the ones a kit or the app adds, in order. */
type CanvasPasteInput = {
  text: string
  files: readonly unknown[]
  at?: CanvasPosition
}

/** Takes a paste it understands and returns true, now or in a promise. */
type CanvasPasteHandler = (
  input: CanvasPasteInput,
  api: CanvasApi
) => boolean | Promise<boolean>

/** Something wrong with a node: its `invalid`, or what its kind's rules found. */
type CanvasIssue = { nodeId: string; name: string; message: string }

type CanvasNotice = {
  id: number
  kind:
    | "connect-failed"
    | "delete-failed"
    | "change-failed"
    | "layout-failed"
    | "refused"
    | "left-out"
    | "deleted-elsewhere"
  error: unknown
  /** Why a rule said no. */
  message?: string
  retry?: () => void
}

/** What the live region says after a change. */
type CanvasAnnouncement = { id: number } & (
  | { kind: "connected"; source: string; target: string }
  | { kind: "deleted"; nodes: number; edges: number }
  | { kind: "undone" | "redone" }
  | { kind: "said"; text: string }
)

type CanvasDeleteEvent<TNode extends CanvasNode, TEdge extends CanvasEdge> = {
  nodes: TNode[]
  edges: TEdge[]
}

type CanvasSelection = {
  nodeIds: string[]
  edgeIds: string[]
  /** Something inside the one selected node, such as a button on a screen. */
  inner?: { nodeId: string; id: string }
}

/** Text being edited in place. */
type CanvasEditing = {
  nodeId: string
  /** The field of `data` it writes. */
  field: string
  value: string
}

type CanvasMenuTarget =
  | { kind: "pane"; point: CanvasPosition; at: CanvasPosition }
  | { kind: "node"; point: CanvasPosition; id: string }
  | { kind: "edge"; point: CanvasPosition; id: string }
  | { kind: "selection"; point: CanvasPosition }

/** The one thing open over the canvas. */
type CanvasOverlayState =
  | { kind: "search" }
  | { kind: "menu"; target: CanvasMenuTarget }
  | { kind: "connect"; nodeId: string }
  | { kind: "insert"; place: CanvasInsertPlace; point: CanvasPosition | null }
  /** Everything there is to add, or the entries a library of its own lists. */
  | { kind: "library"; entries?: readonly CanvasLibraryEntry[] }
  /** The tools as a list, where a phone has no room for them side by side. */
  | { kind: "tools" }

/** What opening a node does. */
/** A place at an edge, or the bar over what's selected. */
type CanvasCoveredPlace = CanvasPanelPosition | "selection"

type CanvasOpenAction = "text" | "parts" | "app" | "inspector"

/** How an inspector shows here, and how to bring it up. */
type CanvasInspectorPort = { kind: "panel" | "sheet"; open: () => void }

type CanvasDraftMark = "added" | "changed" | "removed"

/** Changes drawn over the graph and not in it, such as an agent's proposal. */
type CanvasDraft = {
  nodes: readonly CanvasNode[]
  edges: readonly CanvasEdge[]
  marks: ReadonlyMap<string, CanvasDraftMark>
  /** The ones being talked about, which stand out from the rest of the draft. */
  currentIds?: ReadonlySet<string>
  /** One of the marked elements was pressed. */
  onPick?: (id: string) => void
}

/** A ring around something, such as what a colleague has selected. */
type CanvasHighlight = {
  /** A palette colour. */
  color: string
  /** Whose or what for, written on it. */
  label: string
}

type CanvasState<
  TNode extends CanvasNode = CanvasNode,
  TEdgeData extends CanvasData = CanvasData,
> = {
  nodes: TNode[]
  edges: CanvasEdge<TEdgeData>[]
  selection: CanvasSelection
  /** Elements waiting on an async handler. */
  pending: ReadonlySet<string>
  notice: CanvasNotice | null
  announcement: CanvasAnnouncement | null
  canUndo: boolean
  canRedo: boolean
  mode: CanvasMode
  isLocked: boolean
  isDisabled: boolean
  isLoading: boolean
  /** Edits are allowed: edit mode, not locked, not disabled, loaded. */
  isEditable: boolean
  /** Why it can only be viewed, in the app's words. */
  viewReason?: string
  labels: CanvasLabels
  gridSize: number
  snapToGrid: boolean
  /** The tool in use, by id; `select` when a canvas has none. */
  tool: string
  /** The tool stays after a use. */
  isToolKept: boolean
  /** What each tool's options are set to. */
  toolSettings: Readonly<Record<string, CanvasData>>
  /** The tool last used of each group, which its place in a toolbar shows. */
  recentTools: Readonly<Record<string, string>>
  /** A tap adds to the selection, for picking several by touch. */
  isSelecting: boolean
  /** The app puts things on connections itself, so each one shows its button. */
  hasOwnInsert: boolean
  kit: CanvasKitRegistry
  library: readonly CanvasLibraryEntry[]
  commands: readonly CanvasCommand[]
  /** Empty unless a kit brings tools. */
  tools: readonly CanvasTool[]
  editing: CanvasEditing | null
  /** The container the nodes being dragged would go into. */
  dropTarget: string | null
  overlay: CanvasOverlayState | null
  /** Whether an inspector is on the page, and whether it opens over it. */
  inspector: CanvasInspectorPort["kind"] | null
  draft: CanvasDraft | null
  /** Nodes and connections that stand out here, and nowhere else, by id. */
  highlights: ReadonlyMap<string, CanvasHighlight>
  /** Where a panel has taken the place of the others, by position. */
  coveredPanels: readonly CanvasCoveredPlace[]
  /** How far the panels in the bottom corners rise, to clear a bar between them. */
  panelLifts: CanvasPanelLifts
  /** A layout has been running long enough to say so. */
  isArranging: boolean
  /** Goes up when nodes should travel to their new places. */
  glide: number
}

type CanvasApplyOptions = {
  /** Record an undo step; on by default. */
  history?: boolean
  /** Merges steps with the same key that follow each other closely. */
  key?: string
  /** Skips the kits' rules, for a change already checked. */
  isTrusted?: boolean
  /** Moves travel to their new places instead of jumping. */
  glide?: boolean
}

type CanvasElementIds = { nodeIds?: string[]; edgeIds?: string[] }

type CanvasKeyPlatform = {
  isMac: boolean
  focusedId?: string | null
  /** The platform fires a paste event of its own, so ⌘V is left to it. */
  hasPasteEvent?: boolean
}

// Methods, not function properties: a controller made for an app's own nodes
// then fits the parts, which take any canvas's.
type CanvasApi<
  TNode extends CanvasNode = CanvasNode,
  TEdgeData extends CanvasData = CanvasData,
> = {
  // Reading
  getNodes(): TNode[]
  getEdges(): CanvasEdge<TEdgeData>[]
  getNode(id: string): TNode | undefined
  getEdge(id: string): CanvasEdge<TEdgeData> | undefined
  /** A node's name for people: its kind's own, a usual field, else its id. */
  getNodeName(id: string): string
  /** Every node with something wrong, in the graph's order, and what it is. */
  getIssues(): CanvasIssue[]
  /** What a kit says about a kind of node. */
  getKind(type: string | undefined): CanvasNodeDefinition | undefined
  /** A node's name, problem and connections in words. */
  getNodeMeta(id: string): CanvasNodeMeta | undefined
  /** Calls back when what `getNodeMeta` returns for a node changes. */
  subscribeToNode(id: string, listener: () => void): () => void
  getNodeBounds(id: string): CanvasRect | null
  isContainer(id: string): boolean
  isCollapsible(id: string): boolean

  // Changing
  applyNodeChanges(
    changes: CanvasNodeChange<TNode>[],
    options?: CanvasApplyOptions
  ): void
  applyEdgeChanges(
    changes: CanvasEdgeChange<CanvasEdge<TEdgeData>>[],
    options?: CanvasApplyOptions
  ): void
  /** Applies changes as one undo step and returns the graph after it. */
  commit(
    nodeChanges: CanvasNodeChange<TNode>[],
    edgeChanges: CanvasEdgeChange<CanvasEdge<TEdgeData>>[],
    options?: CanvasApplyOptions
  ): { nodes: TNode[]; edges: CanvasEdge<TEdgeData>[] }
  /** An id for something new, from the app's `createId`. */
  createId(): string
  /** Runs several edits as one undo step. */
  transact(run: () => void, options?: { key?: string }): void
  /** Asks the kits' rules about a change without making it: true, or why not. */
  check(
    nodeChanges: CanvasNodeChange<TNode>[],
    edgeChanges?: CanvasEdgeChange<CanvasEdge<TEdgeData>>[]
  ): true | string
  addNodes(nodes: TNode[], options?: { select?: boolean }): boolean
  /** Puts a node on a connection, or at the end of one being drawn. */
  insertNode(node: TNode, place: CanvasInsertPlace): boolean
  /**
   * Where a new node goes to be joined to one that's there, in free space
   * after it (`source`) or before it (`target`); null when no port of theirs
   * fits. Hand it to `insertNode`.
   */
  getPlaceBeside(
    node: TNode,
    other: { nodeId: string; kind: CanvasHandleKind; handleId?: string | null }
  ): CanvasInsertPlace | null
  updateNode(
    id: string,
    item: Partial<TNode>,
    options?: CanvasApplyOptions
  ): void
  updateNodeData(
    id: string,
    data: Partial<TNode["data"]>,
    options?: CanvasApplyOptions
  ): void
  updateEdge(
    id: string,
    item: Partial<CanvasEdge<TEdgeData>>,
    options?: CanvasApplyOptions
  ): void
  moveNodes(ids: string[], delta: CanvasPosition, key?: string): void
  deleteElements(ids: CanvasElementIds): void
  deleteSelection(): void
  /** Wraps nodes in a group: the selected ones, in a new `group` node, when unset. */
  group(groupNode?: TNode, ids?: string[]): void
  ungroup(id: string): void
  reorder(ids: string[], direction: CanvasZOrder): void
  align(alignment: CanvasAlignment, ids?: string[]): void
  distribute(direction: CanvasDistribution, ids?: string[]): void
  setNodesLocked(ids: string[], isLocked: boolean): void
  setCollapsed(ids: string[], isCollapsed: boolean): void
  /** Whether a person can change this node: an editable canvas, unlocked, a known kind. */
  canEdit(id: string): boolean
  startEditing(id: string): void
  /** Ends editing in place, saving `text` when it's given. */
  stopEditing(text?: string): void

  // Connecting
  validate(
    connection: CanvasConnection,
    options?: { movingEdgeId?: string }
  ): CanvasConnectionResult
  connect(connection: CanvasConnection): CanvasConnectionResult
  /** Moves an end of a connection to another handle. */
  reconnect(
    edgeId: string,
    connection: CanvasConnection
  ): CanvasConnectionResult
  registerHandle(spec: CanvasHandleSpec): () => void
  getHandles(nodeId: string): CanvasHandleSpec[]
  /** Where a handle is on the canvas; null until it's drawn. */
  getHandlePoint(
    nodeId: string,
    kind: CanvasHandleKind,
    handleId: string | null
  ): (CanvasPosition & { side: CanvasSide }) | null
  getTargets(source: CanvasHandleSpec): CanvasHandleSpec[]
  /** Every handle on the other side, what fits first and why the rest don't. */
  getConnectionOptions(from: CanvasHandleSpec): CanvasConnectionOption[]
  /**
   * What a new line starts with, for drawing one before it lands. Its ends
   * can decide: two tables join as a relation.
   */
  getEdgeDefaults(ends?: {
    source: string
    target?: string
  }): Partial<CanvasEdge>

  // Selecting
  select(ids: CanvasElementIds & { inner?: CanvasSelection["inner"] }): void
  selectAll(): void
  clearSelection(): void
  /** Starts picking several by touch, or ends it with nothing selected. */
  setSelecting(isSelecting: boolean): void

  // History and the clipboard
  undo(): void
  redo(): void
  copy(): Promise<boolean>
  cut(): Promise<void>
  paste(at?: CanvasPosition): Promise<boolean>
  /** Pastes text and files from outside, such as a browser's paste event. */
  pasteInput(input: CanvasPasteInput): Promise<boolean>
  addPasteHandler(handler: CanvasPasteHandler): () => void
  /**
   * Adds nodes and the lines between them under new ids, selected, with
   * their top start corner at a point; false when a rule refuses them.
   */
  addElements(
    elements: { nodes: readonly TNode[]; edges: readonly CanvasEdge[] },
    at?: CanvasPosition
  ): boolean
  /** Whether anything here takes a dropped or pasted file. */
  acceptsFiles(): boolean
  duplicate(): void

  // Arranging
  /** Arranges the graph and fits it. False when it was cancelled or came too late. */
  layout(
    engine?: CanvasLayoutEngine | string,
    options?: CanvasLayoutOptions
  ): Promise<boolean>
  cancelLayout(): void
  canArrange(): boolean

  // The view
  fitView(options?: CanvasFitOptions): void
  zoomIn(): void
  zoomOut(): void
  zoomTo(zoom: number): void
  setViewport(viewport: CanvasViewport, options?: { animate?: boolean }): void
  getViewport(): CanvasViewport
  /** Calls back each time the view pans or zooms, whatever draws it. */
  subscribeToViewport(listener: () => void): () => void
  getSize(): CanvasSize
  screenToCanvas(point: CanvasPosition): CanvasPosition
  canvasToScreen(point: CanvasPosition): CanvasPosition
  /** What the canvas is drawn in: its element on the web, null before that. */
  getFrame(): unknown
  /** Puts back what's being dragged or drawn; false when nothing is. */
  cancelGesture(): boolean
  focusNode(id: string): void
  /** Moves the view just enough to show a node, clear of the panels. */
  revealNode(id: string): void
  focus(): void
  /** Room for something this size in view, covering nothing. */
  getFreePosition(size: CanvasSize, near?: CanvasPosition): CanvasPosition
  /**
   * How far the panels reach in from each side of the frame; nothing when a
   * box on the canvas is given and it's in plain sight as it is.
   */
  getInsets(box?: CanvasRect): CanvasInsets
  /**
   * The view `getView` makes of the room the panels leave. The minimap takes
   * some of it only when a node would lie under it.
   */
  getClearView(
    getView: (insets: CanvasInsets) => CanvasViewport
  ): CanvasViewport
  /**
   * A bar over the canvas, for the view to keep clear of. `covers` is where it
   * takes the place of the others for as long as it's there.
   */
  registerPanel(
    getBox: () => CanvasPanelBox | null,
    options?: { covers?: CanvasCoveredPlace }
  ): () => void
  /** Finds the panels their places again; call it when one's size changes. */
  placePanels(): void
  registerEngine(engine: CanvasEngine | null): void

  // Tools
  setTool(id: string, options?: { keep?: boolean }): void
  setToolSettings(id: string, settings: CanvasData): void
  getToolSettings(id: string): CanvasData
  /** Hands a finished gesture to the tool in use. */
  commitTool(result: unknown): void
  updateTool(result: unknown): void
  /** Ends a gesture early, with nothing to show for it. */
  cancelTool(): void
  /** Uses the tool without a pointer: its usual size, in free space. */
  placeTool(): boolean

  // Commands
  getCommandContext(target?: CanvasCommandTarget | null): CanvasCommandContext
  /** Runs a command by id; false when it can't run now. */
  runCommand(id: string, target?: CanvasCommandTarget | null): boolean
  /** Does what a key press asks for; false when the canvas leaves it alone. */
  handleKey(press: CanvasKeyPress, platform: CanvasKeyPlatform): boolean

  // Opening
  openNode(id: string): void
  /**
   * What Enter or a double click on a node does: edits its words, goes to its
   * first part, calls `onNodeOpen` or opens the inspector.
   */
  getOpenAction(id: string): CanvasOpenAction | null
  /** Brings up the inspector on the page; false when there is none. */
  openInspector(selection?: Partial<CanvasSelection>): boolean
  /** An inspector says it's here; returns how it says it left. */
  registerInspector(port: CanvasInspectorPort): () => void
  openConnect(nodeId: string): void
  openSearch(): void
  /** Shows everything that can be added. */
  openLibrary(entries?: readonly CanvasLibraryEntry[]): void
  /** Shows the tools as a list, as a phone does. */
  openTools(): void
  openMenu(target: CanvasMenuTarget): void
  canInsert(edgeId: string): boolean
  /** Offers the kinds that fit a place, or asks the app, when it wants to choose. */
  openInsert(place: CanvasInsertPlace, point?: CanvasPosition): void
  getInsertEntries(place: CanvasInsertPlace): CanvasLibraryEntry[]
  closeOverlay(): void
  /** Puts a new part in a node and selects it; false when it can't go there. */
  addPart(nodeId: string, value: unknown, place?: CanvasPartPlace): boolean
  /** Moves the selected part one place among those beside it. */
  shiftPart(direction: "up" | "down"): boolean
  canShiftPart(direction: "up" | "down"): boolean
  /**
   * Moves a part, with what's in it and the lines from it, within its node or
   * to another of the same kind.
   */
  movePart(
    from: { nodeId: string; id: string },
    to: { nodeId: string; parentId: string | null; index: number }
  ): boolean
  /** Adds a library item, at a point or in free space in view. */
  addLibraryItem(entry: CanvasLibraryEntry, at?: CanvasPosition): boolean
  setLocked(isLocked: boolean): void
  setDraft(draft: CanvasDraft | null): void
  /** Replaces the rings around nodes and connections. */
  setHighlights(highlights: ReadonlyMap<string, CanvasHighlight>): void

  // Kits and documents
  /** Adds a kit while a part needs it; returns what takes it away again. */
  registerKit(kit: CanvasKit): () => void
  toJSON(): CanvasDocument<TNode, CanvasEdge<TEdgeData>>
  /**
   * A canvas nobody sees, with the same graph, kits and rules, to try changes
   * on. The app hears nothing of what happens there.
   */
  fork(): CanvasApi<TNode, TEdgeData>
  /** Replaces what's on the canvas and starts the history over. */
  load(document: { nodes: TNode[]; edges: CanvasEdge<TEdgeData>[] }): void

  // Messages
  announce(text: string): void
  notify(notice: Omit<CanvasNotice, "id">): void
  dismissNotice(): void
}

type CanvasStore<T> = {
  get(): T
  subscribe(listener: () => void): () => void
}

type CanvasController<
  TNode extends CanvasNode = CanvasNode,
  TEdgeData extends CanvasData = CanvasData,
> = CanvasState<TNode, TEdgeData> &
  CanvasApi<TNode, TEdgeData> & {
    /** Every method, with an identity that never changes. */
    api: CanvasApi<TNode, TEdgeData>
    /** The state itself, for reading a part of it: see `useCanvasValue`. */
    store: CanvasStore<CanvasController<TNode, TEdgeData>>
  }

type CanvasControllerOptions<
  TNode extends CanvasNode = CanvasNode,
  TEdgeData extends CanvasData = CanvasData,
> = {
  nodes?: TNode[]
  defaultNodes?: TNode[]
  /** Every node change, as plain objects; apply them with `applyCanvasNodeChanges`. */
  onNodesChange?: (changes: CanvasNodeChange<TNode>[]) => void
  edges?: CanvasEdge<TEdgeData>[]
  defaultEdges?: CanvasEdge<TEdgeData>[]
  onEdgesChange?: (changes: CanvasEdgeChange<CanvasEdge<TEdgeData>>[]) => void
  /** A connection was made; a rejected promise removes the edge again. */
  onConnect?: (
    connection: CanvasConnection,
    edge: CanvasEdge<TEdgeData>
  ) => void | Promise<void>
  /** Nodes and edges were deleted; a rejected promise puts them back. */
  onDelete?: (
    event: CanvasDeleteEvent<TNode, CanvasEdge<TEdgeData>>
  ) => void | Promise<void>
  /** A project rule on top of handle types and limits: true, or why not. */
  validateConnection?: CanvasConnectionRule
  allowCycles?: boolean
  allowSelfLoops?: boolean
  /** Fields every new edge starts with, such as its `type`. */
  edgeDefaults?: Partial<CanvasEdge<TEdgeData>>
  history?: boolean | { limit: number }
  /** New ids for pasted and duplicated elements. */
  createId?: () => string
  clipboard?: CanvasClipboardPort<TNode, CanvasEdge<TEdgeData>>

  /** What the canvas can hold. A later kit wins where two define the same thing. */
  kits?: readonly CanvasKit[]
  /** Components for kinds of your own, or in place of a kit's. */
  nodeTypes?: Record<string, CanvasNodeComponent>
  /** More to add from the library, besides the kits' kinds. */
  library?: readonly CanvasLibraryEntry[]
  /**
   * Changes the list of commands. By id: `false` removes one, an object
   * changes part of it, and a new id adds one. A function gets the whole
   * list, to reorder it.
   */
  commands?: CanvasCommands
  labels?: Partial<CanvasLabels>
  mode?: CanvasMode
  /** Shown while the canvas can only be viewed, such as who can edit it. */
  viewReason?: string
  disabled?: boolean
  loading?: boolean
  gridSize?: number
  snapToGrid?: boolean
  tool?: string
  defaultTool?: string
  onToolChange?: (tool: string) => void
  /** Arranges the graph from the menus and `layout()`. */
  layout?: CanvasLayoutEngine
  layoutOptions?: CanvasLayoutOptions
  /** Double click, Enter or Open in a node's menu. */
  onNodeOpen?: (node: TNode) => void
  /** A connection dropped on empty canvas, instead of the built-in picker. */
  onConnectToPane?: (event: {
    position: CanvasPosition
    source: {
      nodeId: string
      handleId: string | null
      kind: CanvasHandleKind
    }
  }) => void
  /** Something to put on a connection, instead of the built-in picker. */
  onEdgeInsert?: (edgeId: string, position: CanvasPosition) => void
}

const isBar = ({ isMap }: CanvasPanelBox) => !isMap

/** What only a controller's owner can give: the graph, and who holds it. */
const OWNER_OPTIONS = [
  "nodes",
  "defaultNodes",
  "onNodesChange",
  "edges",
  "defaultEdges",
  "onEdgesChange",
] as const satisfies readonly (keyof CanvasControllerOptions)[]

class CanvasOwnerOptionError extends Error {
  constructor(option: string) {
    super(
      `Pass \`${option}\` to useCanvasController, not to <Canvas>: a canvas with a \`controller\` draws the graph that controller holds.`
    )
    this.name = "CanvasOwnerOptionError"
  }
}

type CanvasControllerHandle<
  TNode extends CanvasNode = CanvasNode,
  TEdgeData extends CanvasData = CanvasData,
> = {
  store: CanvasStore<CanvasController<TNode, TEdgeData>>
  api: CanvasApi<TNode, TEdgeData>
  /** The owner's options, as of its last render. */
  setOptions(options: CanvasControllerOptions<TNode, TEdgeData>): void
  /** What a `<Canvas controller>` adds; only the ones given. */
  setHostOptions(options: CanvasControllerOptions<TNode, TEdgeData>): void
  /** Whether anything on screen reads it yet. */
  isRead(): boolean
}

const controllerHandles = new WeakMap<object, CanvasControllerHandle>()

/** The way to set options on a controller someone else made. */
function getControllerHandle(
  api: CanvasApi
): CanvasControllerHandle | undefined {
  return controllerHandles.get(api)
}

let messageId = 0
function nextMessageId() {
  messageId += 1
  return messageId
}

/** After the next frame has drawn what just changed. */
function afterFrame(run: () => void) {
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(run)
  else setTimeout(run, 0)
}

function isPromiseLike(value: unknown): value is PromiseLike<void> {
  return (
    typeof value === "object" &&
    value !== null &&
    "then" in value &&
    typeof value.then === "function"
  )
}

// A drag or a resize is one step: it starts when the first change says the
// node is dragging (or resizing) and ends when one says it stopped.
function getGestureState(changes: readonly CanvasNodeChange[]) {
  let isMoving = false
  let isEnding = false
  for (const change of changes) {
    if (change.type === "position" && change.dragging !== undefined) {
      if (change.dragging) isMoving = true
      else isEnding = true
    }
    if (change.type === "dimensions" && change.resizing !== undefined) {
      if (change.resizing) isMoving = true
      else isEnding = true
    }
  }
  return { isMoving, isEnding }
}

/** Marks a copied part, so text from somewhere else isn't taken for one. */
const PART_KIND = "fabricator-canvas-part"

/** How long a layout runs before the canvas says so, in ms. */
const ARRANGING_DELAY = 300

/** Between a node and the one added after it. */
const NEXT_GAP = 56

const NO_ITEMS: readonly never[] = []
const NO_LIFTS: CanvasPanelLifts = {}
const NO_HIGHLIGHTS: ReadonlyMap<string, never> = new Map<string, never>()

/** The words that are functions, which an app often writes inline. */
const LABEL_FUNCTIONS = [
  "summary",
  "connections",
  "connected",
  "deleted",
  "contents",
  "selected",
  "unknownNodeDescription",
  "libraryEmpty",
] as const

function hasSameWords(a: CanvasLabels, b: CanvasLabels) {
  const functions = new Set<string>(LABEL_FUNCTIONS)
  return Object.entries(a).every(
    ([key, value]) =>
      functions.has(key) || isSameCanvasValue(value, Reflect.get(b, key))
  )
}

/** What makes two commands the same to look at; what they do is read fresh. */
function getCommandFace(command: CanvasCommand): string {
  return JSON.stringify([
    command.id,
    typeof command.label === "string" ? command.label : "",
    getShortcuts(command),
    command.group,
    command.surfaces,
    command.kinds,
    command.variant,
    command.mode,
    Array.isArray(command.items) ? command.items.map(getCommandFace) : "",
  ])
}

function getAllCommands(commands: readonly CanvasCommand[]): CanvasCommand[] {
  return commands.flatMap((command) => [
    command,
    ...(Array.isArray(command.items) ? getAllCommands(command.items) : []),
  ])
}

function isSameList<TItem>(a: readonly TItem[], b: readonly TItem[]) {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

type Graph = { nodes: CanvasNode[]; edges: CanvasEdge[] }

type Transaction = {
  before: Graph
  nodeIds: Set<string>
  edgeIds: Set<string>
}

type Gesture = Transaction & {
  /** Escape let go of it; what the engine still reports is ignored. */
  isCancelled: boolean
}

function createController(
  initial: CanvasControllerOptions
): CanvasControllerHandle {
  // MARK: Options

  let own = initial
  let host: CanvasControllerOptions = {}
  let settings = initial
  let extraKits: readonly CanvasKit[] = []

  // The graph as the next call should see it. When the app holds the graph,
  // this runs ahead of it until the app hands back what it kept.
  let graph: Graph = {
    nodes: initial.nodes ?? initial.defaultNodes ?? [],
    edges: initial.edges ?? initial.defaultEdges ?? [],
  }

  let engine: CanvasEngine | null = null
  const viewListeners = new Set<() => void>()
  const tellView = () => {
    for (const listener of [...viewListeners]) listener()
  }
  let stopWatchingView: (() => void) | undefined
  const panels = new Set<() => CanvasPanelBox | null>()
  const pasteHandlers = new Set<CanvasPasteHandler>()
  let clipboard: CanvasClipboard | null = null
  let partClipboard: { type: string; value: unknown } | null = null
  /** The last copy as text, to know it when the system hands it back. */
  let clipboardText: string | null = null
  let gesture: Gesture | null = null
  let transaction: Transaction | null = null
  let history: CanvasHistory = EMPTY_HISTORY
  let running: AbortController | null = null
  const automaticKeys = new Map<string, string>()

  const createId = () => (settings.createId ?? createCanvasId)()

  // MARK: What the options come to

  let kitSource: {
    kits: readonly CanvasKit[]
    nodeTypes?: Record<string, CanvasNodeComponent>
    /** The kits alone, without the app's `nodeTypes`. */
    known: CanvasKitRegistry
    registry: CanvasKitRegistry
  } | null = null

  function getAppKinds(
    nodeTypes: Record<string, CanvasNodeComponent> | undefined,
    registry: CanvasKitRegistry
  ): CanvasNodeDefinition[] {
    return Object.entries(nodeTypes ?? {}).map(([type, component]) => ({
      ...(registry.nodes.get(type) ?? { type, label: "", isListed: false }),
      component,
    }))
  }

  function readKit(): CanvasKitRegistry {
    const kits = [BASE_KIT, ...(settings.kits ?? NO_ITEMS), ...extraKits]
    const nodeTypes = settings.nodeTypes
    if (
      kitSource &&
      isSameKits(kitSource.kits, kits) &&
      isSameTypes(kitSource.nodeTypes, nodeTypes)
    )
      return kitSource.registry
    const known = resolveCanvasKits(kits)
    // `nodeTypes` is one more kit without a name: a component for a kind some
    // kit describes replaces only how it looks.
    const registry = nodeTypes
      ? resolveCanvasKits([
          ...kits,
          defineCanvasKit({
            name: "app",
            nodes: getAppKinds(nodeTypes, known),
          }),
        ])
      : known
    kitSource = { kits, nodeTypes, known, registry }
    return registry
  }

  function isSameTypes(
    a: Record<string, CanvasNodeComponent> | undefined,
    b: Record<string, CanvasNodeComponent> | undefined
  ) {
    if (a === b) return true
    const own = Object.entries(a ?? {})
    return (
      own.length === Object.keys(b ?? {}).length &&
      own.every(([type, component]) => b?.[type] === component)
    )
  }

  let words: CanvasLabels = CANVAS_LABELS
  let shownLabels: CanvasLabels | null = null

  function readLabels(kit: CanvasKitRegistry): CanvasLabels {
    const next = { ...CANVAS_LABELS, ...kit.labels, ...settings.labels }
    const isSame = shownLabels !== null && hasSameWords(words, next)
    words = next
    if (shownLabels && isSame) return shownLabels
    // An app writes these inline, so they are new on every render. Parts
    // hold one that always calls the latest.
    shownLabels = {
      ...next,
      summary: (counts) => words.summary(counts),
      connections: (names) => words.connections(names),
      connected: (names) => words.connected(names),
      deleted: (counts) => words.deleted(counts),
      contents: (count) => words.contents(count),
      selected: (count) => words.selected(count),
      unknownNodeDescription: (type) => words.unknownNodeDescription(type),
      libraryEmpty: (query) => words.libraryEmpty(query),
    }
    return shownLabels
  }

  let commandSource: {
    labels: CanvasLabels
    kit: CanvasKitRegistry
    change: CanvasControllerOptions["commands"]
  } | null = null
  let latestCommands: readonly Resolved<CanvasCommand>[] = []
  let shownCommands: readonly CanvasCommand[] = []

  function readCommands(labels: CanvasLabels, kit: CanvasKitRegistry) {
    const change = settings.commands
    if (
      commandSource?.labels === labels &&
      commandSource.kit === kit &&
      commandSource.change === change
    )
      return shownCommands
    commandSource = { labels, kit, change }
    const defaults = [...createDefaultCommands(labels), ...kit.commands]
    latestCommands = resolveCommands(defaults, change)
    if (isDevelopment())
      checkCanvasShortcuts([
        ...getAllCommands(latestCommands),
        ...readTools(labels, kit),
      ])
    const isSame =
      latestCommands.length === shownCommands.length &&
      latestCommands.every((command, index) => {
        const shown = shownCommands[index]
        return (
          shown !== undefined &&
          getCommandFace(command) === getCommandFace(shown)
        )
      })
    if (!isSame) shownCommands = latestCommands
    return shownCommands
  }

  let toolSource: {
    labels: CanvasLabels
    kit: CanvasKitRegistry
    tools: readonly CanvasTool[]
  } | null = null

  function readTools(labels: CanvasLabels, kit: CanvasKitRegistry) {
    if (toolSource?.labels === labels && toolSource.kit === kit)
      return toolSource.tools
    const tools =
      kit.tools.length > 0 ? [...createDefaultTools(labels), ...kit.tools] : []
    toolSource = { labels, kit, tools }
    return tools
  }

  let librarySource: {
    kit: CanvasKitRegistry
    library: readonly CanvasLibraryEntry[]
    entries: readonly CanvasLibraryEntry[]
  } | null = null
  /** The entries made from kinds, which land centred on where they're put. */
  let kindEntries: ReadonlySet<CanvasLibraryEntry> = new Set()

  function readLibrary(kit: CanvasKitRegistry) {
    const library = settings.library ?? NO_ITEMS
    if (
      librarySource?.kit === kit &&
      isSameList(librarySource.library, library)
    )
      return librarySource.entries
    const known = getKitEntries(kit, createId)
    kindEntries = new Set(known)
    const own = new Set(library.map(({ id }) => id))
    const entries = [...known.filter(({ id }) => !own.has(id)), ...library]
    librarySource = { kit, library, entries }
    return entries
  }

  function readOptions() {
    const kit = readKit()
    const labels = readLabels(kit)
    return {
      kit,
      labels,
      tools: readTools(labels, kit),
      commands: readCommands(labels, kit),
      library: readLibrary(kit),
      mode: settings.mode ?? "edit",
      viewReason: settings.viewReason,
      isDisabled: settings.disabled ?? false,
      isLoading: settings.loading ?? false,
      gridSize: settings.gridSize ?? 20,
      snapToGrid: settings.snapToGrid ?? false,
      hasOwnInsert: settings.onEdgeInsert !== undefined,
    } satisfies Partial<CanvasState>
  }

  function getSelection(nodes: CanvasNode[], edges: CanvasEdge[]) {
    return { nodeIds: getSelectedIds(nodes), edgeIds: getSelectedIds(edges) }
  }

  function getInitialState(): CanvasState {
    const options = readOptions()
    return {
      nodes: graph.nodes,
      edges: graph.edges,
      selection: getSelection(graph.nodes, graph.edges),
      pending: new Set(),
      notice: null,
      announcement: null,
      canUndo: false,
      canRedo: false,
      isLocked: false,
      isEditable:
        options.mode === "edit" && !options.isDisabled && !options.isLoading,
      tool: settings.tool ?? settings.defaultTool ?? SELECT_TOOL,
      isToolKept: false,
      toolSettings: {},
      recentTools: {},
      isSelecting: false,
      editing: null,
      dropTarget: null,
      overlay: null,
      inspector: null,
      draft: null,
      highlights: NO_HIGHLIGHTS,
      coveredPanels: NO_ITEMS,
      panelLifts: NO_LIFTS,
      isArranging: false,
      glide: 0,
      ...options,
    }
  }

  // MARK: The store

  let depth = 0
  let queued: Partial<CanvasState> | null = null

  /** The state, with what this batch has changed so far. */
  function read(): CanvasState {
    return queued ? { ...store.get(), ...queued } : store.get()
  }

  function publish(patch: Partial<CanvasState>) {
    const next = { ...queued, ...patch }
    if (depth > 0) {
      queued = next
      return
    }
    queued = null
    const current = store.get()
    const isSame = Object.entries(next).every(([key, value]) =>
      Object.is(Reflect.get(current, key), value)
    )
    if (!isSame) store.set({ ...current, ...next })
  }

  /** Runs several changes and tells the readers once, at the end. */
  function batch<TResult>(run: () => TResult): TResult {
    depth += 1
    try {
      return run()
    } finally {
      depth -= 1
      if (depth === 0 && queued) publish({})
    }
  }

  /** Takes the graph to the readers, and the selection its flags give. */
  function publishGraph(nodes: CanvasNode[], edges: CanvasEdge[]) {
    const { selection } = read()
    const nodeIds = getSelectedIds(nodes, selection.nodeIds)
    const edgeIds = getSelectedIds(edges, selection.edgeIds)
    // A part stays selected while its node alone is.
    const inner =
      selection.inner &&
      edgeIds.length === 0 &&
      nodeIds.length === 1 &&
      nodeIds[0] === selection.inner.nodeId
        ? selection.inner
        : undefined
    const isSame =
      nodeIds === selection.nodeIds &&
      edgeIds === selection.edgeIds &&
      inner === selection.inner
    publish({
      nodes,
      edges,
      ...(isSame
        ? {}
        : { selection: { nodeIds, edgeIds, ...(inner ? { inner } : {}) } }),
    })
  }

  // MARK: Writing

  // Writes a graph change: to our state when it's ours, to the owner's
  // handlers always.
  function write(
    nodeChanges: CanvasNodeChange[],
    edgeChanges: CanvasEdgeChange[]
  ) {
    if (nodeChanges.length === 0 && edgeChanges.length === 0) return
    graph = {
      nodes: applyCanvasNodeChanges(graph.nodes, nodeChanges),
      edges: applyCanvasEdgeChanges(graph.edges, edgeChanges),
    }
    const shown = read()
    publishGraph(
      settings.nodes ? shown.nodes : graph.nodes,
      settings.edges ? shown.edges : graph.edges
    )
    if (nodeChanges.length > 0) settings.onNodesChange?.(nodeChanges)
    if (edgeChanges.length > 0) settings.onEdgesChange?.(edgeChanges)
  }

  function setHistory(next: CanvasHistory) {
    history = next
    publish({
      canUndo: next.past.length > 0,
      canRedo: next.future.length > 0,
    })
  }

  function record(entry: CanvasHistoryEntry | null) {
    if (!entry || settings.history === false) return
    const limit =
      typeof settings.history === "object" ? settings.history.limit : 100
    setHistory(pushHistory(history, entry, limit))
  }

  /** Records what changed since `before`, or adds it to the open transaction. */
  function remember(
    before: Graph,
    touched: { nodeIds: Iterable<string>; edgeIds: Iterable<string> },
    { history: isRecorded = true, key }: CanvasApplyOptions = {}
  ) {
    if (!isRecorded) return
    if (transaction) {
      for (const id of touched.nodeIds) transaction.nodeIds.add(id)
      for (const id of touched.edgeIds) transaction.edgeIds.add(id)
      return
    }
    record(
      createHistoryEntry(before, graph, touched, { key, time: Date.now() })
    )
  }

  function transact(run: () => void, { key }: { key?: string } = {}) {
    if (transaction) {
      run()
      return
    }
    const current = {
      before: graph,
      nodeIds: new Set<string>(),
      edgeIds: new Set<string>(),
    }
    batch(() => {
      transaction = current
      try {
        run()
      } finally {
        transaction = null
        remember(current.before, current, { key })
      }
    })
  }

  function refuse(message: string) {
    notify({ kind: "refused", error: null, message })
  }

  function findRefusal(
    nodeChanges: CanvasNodeChange[],
    edgeChanges: CanvasEdgeChange[]
  ): string | null {
    const { rules } = read().kit
    if (rules.length === 0) return null
    return getRefusal(
      rules,
      graph,
      {
        nodes: applyCanvasNodeChanges(graph.nodes, nodeChanges),
        edges: applyCanvasEdgeChanges(graph.edges, edgeChanges),
      },
      {
        nodeIds: nodeChanges.map(({ id }) => id),
        edgeIds: edgeChanges.map(({ id }) => id),
      }
    )
  }

  /** Applies changes and records one undo step for all of them. */
  function commit(
    nodeChanges: CanvasNodeChange[],
    edgeChanges: CanvasEdgeChange[],
    options: CanvasApplyOptions = {}
  ): Graph {
    const refusal = options.isTrusted
      ? null
      : findRefusal(nodeChanges, edgeChanges)
    if (refusal !== null) {
      refuse(refusal)
      return graph
    }
    const before = graph
    batch(() => {
      write(nodeChanges, edgeChanges)
      const lost = options.isTrusted ? [] : getLostEdges(before, nodeChanges)
      if (lost.length > 0) write([], lost)
      if (options.glide) startGlide()
      const arranged = arrangeAutomatically({ before })
      // What follows from a size read off the screen isn't anyone's step, and
      // undoing what caused it reads the size again.
      const isMeasure =
        edgeChanges.length === 0 &&
        nodeChanges.every(
          (change) => change.type === "dimensions" && !change.setAttributes
        )
      if (isMeasure) return
      remember(
        before,
        {
          nodeIds: [...nodeChanges.map(({ id }) => id), ...arranged],
          edgeIds: [...edgeChanges, ...lost].map(({ id }) => id),
        },
        options
      )
    })
    return graph
  }

  /** The lines on ports a change took away, as a branch removed in the inspector. */
  function getLostEdges(before: Graph, changes: readonly CanvasNodeChange[]) {
    const getKeys = (node: CanvasNode) =>
      new Set(
        getKindPorts(getKind(node.type), node.data).map((port) =>
          getPortKey(port.kind, port.id)
        )
      )
    return changes.flatMap(({ id, type }): CanvasEdgeChange[] => {
      if (type !== "data" && type !== "update" && type !== "replace") return []
      const node = getNode(id)
      if (!node || typeof getKind(node.type)?.ports !== "function") return []
      const old = before.nodes.find((item) => item.id === id)
      if (!old || old.data === node.data) return []
      const kept = getKeys(node)
      const gone = new Set([...getKeys(old)].filter((key) => !kept.has(key)))
      if (gone.size === 0) return []
      return graph.edges
        .filter(
          (edge) =>
            (edge.source === id &&
              gone.has(getPortKey("source", edge.sourceHandle))) ||
            (edge.target === id &&
              gone.has(getPortKey("target", edge.targetHandle)))
        )
        .map((edge) => ({ id: edge.id, type: "remove" }))
    })
  }

  function startGlide() {
    publish({ glide: read().glide + 1 })
  }

  // MARK: Automatic layout

  /** What an automatic layout depends on: who joins whom, sizes, nesting. */
  function getStructureKey(nodes: CanvasNode[], edges: CanvasEdge[]) {
    return JSON.stringify([
      nodes.map((node) => [
        node.id,
        node.parentId,
        Boolean(node.collapsed),
        Boolean(node.hidden),
        Math.round(node.measured?.width ?? node.width ?? 0),
        Math.round(node.measured?.height ?? node.height ?? 0),
      ]),
      edges.map(({ source, target }) => [source, target]),
    ])
  }

  /** Runs the kits' automatic layouts when what they depend on changed. */
  function arrangeAutomatically({
    before: { nodes: nodesBefore } = graph,
    isForced = false,
  }: { before?: Graph; isForced?: boolean } = {}): string[] {
    const layouts = read().kit.layouts.filter((item) => item.isAutomatic)
    const moved: string[] = []
    for (const { id, engine: arrange, options, includes } of layouts) {
      const nodes = includes ? graph.nodes.filter(includes) : graph.nodes
      const ids = new Set(nodes.map((node) => node.id))
      const edges = graph.edges.filter(
        (edge) => ids.has(edge.source) && ids.has(edge.target)
      )
      const key = getStructureKey(nodes, edges)
      if (!isForced && automaticKeys.get(id) === key) continue
      automaticKeys.set(id, key)
      const answer = arrange(getLayoutGraph(nodes, edges, getLayoutPorts), {
        ...DEFAULT_LAYOUT,
        ...options,
      })
      if (isLayoutPromise(answer)) continue
      const changes = getLayoutResultChanges(nodes, answer)
      if (changes.length === 0) continue
      // A graph that has just loaded shows in place. Later ones travel there.
      const isShown = nodesBefore.some((node) => node.measured)
      write(changes, [])
      if (isShown) startGlide()
      for (const change of changes) moved.push(change.id)
    }
    return moved
  }

  // MARK: Gestures

  const acceptsInside = (container: CanvasNode, node: CanvasNode) =>
    acceptsNode(getKind(container.type)?.container, node)

  /** Puts nodes into the containers they were dropped on, and out of ones they left. */
  function settleInside(ids: Iterable<string>) {
    write(getReparentChanges(graph.nodes, ids, acceptsInside), [])
  }

  /** New nodes, already inside what they're put on, so a rule sees them there. */
  function putInside(items: CanvasNode[]): CanvasNode[] {
    const ids = items.map(({ id }) => id)
    const sized = items.map((item) => ({
      ...item,
      measured: getExpectedSize(item, graph.nodes, getKind(item.type)),
    }))
    const changes = getReparentChanges(
      [...graph.nodes, ...sized],
      ids,
      acceptsInside
    )
    return applyCanvasNodeChanges(items, changes)
  }

  /** The container the nodes being dragged are over and not in yet. */
  function getDropTarget(ids: ReadonlySet<string>): string | null {
    if (!graph.nodes.some(({ type }) => getKind(type)?.container)) return null
    // One answers for all of them, so a big selection drags as smoothly.
    const lead = graph.nodes.find(
      ({ id, parentId }) => ids.has(id) && !(parentId && ids.has(parentId))
    )
    if (!lead) return null
    const [change] = getReparentChanges(graph.nodes, [lead.id], acceptsInside)
    return change?.type === "update" ? (change.item.parentId ?? null) : null
  }

  /** Bends of lines whose both ends move go along. */
  function carryWaypoints({ before, nodeIds, edgeIds }: Gesture) {
    if (!before.edges.some((edge) => edge.waypoints?.length)) return
    const old = indexNodes(before.nodes)
    const now = indexNodes(graph.nodes)
    const moved = getDescendantIds(graph.nodes, nodeIds)
    for (const id of nodeIds) moved.add(id)
    const lead = [...nodeIds].find((id) => {
      const parentId = now.get(id)?.parentId
      return !parentId || !moved.has(parentId)
    })
    const from = lead ? old.get(lead) : undefined
    const to = lead ? now.get(lead) : undefined
    if (!from || !to) return
    const start = getAbsolutePosition(from, old)
    const end = getAbsolutePosition(to, now)
    const changes = getMovedWaypoints(before.edges, moved, {
      x: end.x - start.x,
      y: end.y - start.y,
    }).map(({ id, waypoints }): CanvasEdgeChange => {
      edgeIds.add(id)
      return { id, type: "update", item: { waypoints } }
    })
    write([], changes)
  }

  /** Puts back what a gesture or a refused change did. */
  function restore({ before, nodeIds, edgeIds }: Transaction) {
    const entry = createHistoryEntry(
      before,
      graph,
      { nodeIds, edgeIds },
      { time: 0 }
    )
    if (!entry) return
    const { nodeChanges, edgeChanges } = getHistoryChanges(entry, "undo", graph)
    write(nodeChanges, edgeChanges)
    startGlide()
  }

  /** Node changes from an engine: drags and resizes become one step each. */
  function applyNodeChanges(
    changes: CanvasNodeChange[],
    options: CanvasApplyOptions = {}
  ) {
    const { isMoving, isEnding } = getGestureState(changes)
    if (!isMoving && !(isEnding && gesture)) {
      commit(changes, [], options)
      return
    }
    const current: Gesture = gesture ?? {
      before: graph,
      nodeIds: new Set(),
      edgeIds: new Set(),
      isCancelled: false,
    }
    gesture = isEnding ? null : current
    for (const { id } of changes) current.nodeIds.add(id)
    if (current.isCancelled) {
      // Only the flags: the nodes are already back where they were.
      if (isEnding)
        write(
          changes.map((change) =>
            change.type === "position"
              ? { id: change.id, type: "position", dragging: false }
              : { id: change.id, type: "dimensions", resizing: false }
          ),
          []
        )
      return
    }
    batch(() => {
      write(changes, [])
      const isDrag = changes.some((change) => change.type === "position")
      if (isDrag) carryWaypoints(current)
      publish({
        dropTarget: isDrag && !isEnding ? getDropTarget(current.nodeIds) : null,
      })
      if (!isEnding) return
      if (isDrag) settleInside(current.nodeIds)
      const refusal = getRefusal(
        read().kit.rules,
        current.before,
        graph,
        current
      )
      if (refusal !== null) {
        restore(current)
        refuse(refusal)
        return
      }
      const arranged = arrangeAutomatically({ isForced: isDrag })
      remember(
        current.before,
        {
          nodeIds: [...current.nodeIds, ...arranged],
          edgeIds: current.edgeIds,
        },
        options
      )
    })
  }

  function cancelGesture(): boolean {
    if (engine?.cancelGesture?.()) return true
    if (!gesture || gesture.isCancelled) return false
    gesture.isCancelled = true
    const current = gesture
    batch(() => {
      restore(current)
      publish({ dropTarget: null })
    })
    return true
  }

  // MARK: Async handlers

  function markPending(ids: string[], isPending: boolean) {
    const next = new Set(read().pending)
    for (const id of ids) {
      if (isPending) next.add(id)
      else next.delete(id)
    }
    publish({ pending: next })
  }

  // Runs an async handler after an optimistic change: the step is recorded
  // once the handler settles, and undone if it rejects.
  function settle(
    result: void | Promise<void>,
    step: {
      before: Graph
      touched: { nodeIds: string[]; edgeIds: string[] }
      pendingIds: string[]
      kind: CanvasNotice["kind"]
      retry: () => void
    }
  ) {
    const { before, touched } = step
    if (!isPromiseLike(result)) {
      remember(before, touched)
      return
    }
    const entry = createHistoryEntry(before, graph, touched, {
      time: Date.now(),
    })
    // Part of something larger: it goes in now, and comes out if it fails.
    const isRecorded = transaction !== null
    if (isRecorded) remember(before, touched)
    markPending(step.pendingIds, true)
    result.then(
      () => {
        batch(() => {
          markPending(step.pendingIds, false)
          if (!isRecorded) record(entry)
        })
      },
      (error: unknown) => {
        batch(() => {
          markPending(step.pendingIds, false)
          if (entry) {
            const changes = getHistoryChanges(entry, "undo", graph)
            write(changes.nodeChanges, changes.edgeChanges)
          }
          notify({ kind: step.kind, error, retry: step.retry })
        })
      }
    )
  }

  // MARK: Kinds and nodes

  function getKind(type: string | undefined) {
    return read().kit.nodes.get(type ?? "default")
  }

  function getNode(id: string) {
    return graph.nodes.find((node) => node.id === id)
  }

  function getEdge(id: string) {
    return graph.edges.find((edge) => edge.id === id)
  }

  function getNodeBounds(id: string): CanvasRect | null {
    const nodesById = indexNodes(graph.nodes)
    const node = nodesById.get(id)
    return node ? getNodeRect(node, nodesById) : null
  }

  function getIssues(): CanvasIssue[] {
    return graph.nodes.flatMap(({ id }) => {
      const meta = getNodeMeta(id)
      return meta?.issue
        ? [{ nodeId: id, name: meta.name, message: meta.issue }]
        : []
    })
  }

  function getNodeName(id: string) {
    const node = getNode(id)
    return node ? getKindName(node, getKind(node.type)) : id
  }

  function isContainer(id: string) {
    const node = getNode(id)
    return Boolean(node && getKind(node.type)?.container)
  }

  function isCollapsible(id: string) {
    const node = getNode(id)
    return Boolean(node && getKind(node.type)?.isCollapsible)
  }

  function canEdit(id: string) {
    const node = getNode(id)
    return Boolean(
      node && read().isEditable && !node.locked && getKind(node.type)
    )
  }

  function getSelectedNodeIds() {
    return graph.nodes.filter((node) => node.selected).map(({ id }) => id)
  }

  const metaIndex = createNodeMetaIndex()
  const metaListeners = new Map<string, Set<() => void>>()
  let metaState: CanvasState | null = null

  function refreshMeta() {
    const current = store.get()
    if (current === metaState) return
    metaState = current
    for (const id of metaIndex.update(current))
      for (const listener of metaListeners.get(id) ?? NO_ITEMS) listener()
  }

  function getNodeMeta(id: string) {
    refreshMeta()
    return metaIndex.get(id)
  }

  let stopReadingMeta: (() => void) | null = null

  function subscribeToNode(id: string, listener: () => void) {
    const listeners = metaListeners.get(id) ?? new Set()
    listeners.add(listener)
    metaListeners.set(id, listeners)
    stopReadingMeta ??= store.subscribe(refreshMeta)
    return () => {
      listeners.delete(listener)
      if (listeners.size > 0) return
      if (metaListeners.get(id) === listeners) metaListeners.delete(id)
      if (metaListeners.size > 0) return
      stopReadingMeta?.()
      stopReadingMeta = null
    }
  }

  // MARK: Handles

  // The handles nodes drew, by node, and the ones a node drew before it left
  // the view: it isn't on screen, but it can still be connected.
  const drawnHandles = new Map<string, Map<string, CanvasHandleSpec>>()
  const knownHandles = new Map<string, CanvasHandleSpec[]>()
  let handleVersion = 0
  let allHandles: {
    nodes: readonly CanvasNode[]
    kit: CanvasKitRegistry
    version: number
    handles: Map<string, CanvasHandleSpec>
  } | null = null
  const inspectors = new Set<CanvasInspectorPort>()
  /** Whether anything fits on an edge, for as long as nothing it asks changes. */
  const insertable = new WeakMap<
    CanvasEdge,
    {
      library: readonly CanvasLibraryEntry[]
      kit: CanvasKitRegistry
      version: number
      isInsertable: boolean
    }
  >()

  function registerHandle(spec: CanvasHandleSpec) {
    const { nodeId } = spec
    const key = getHandleKey(nodeId, spec.kind, spec.id)
    const drawn = drawnHandles.get(nodeId) ?? new Map()
    drawnHandles.set(nodeId, drawn)
    drawn.set(key, spec)
    knownHandles.set(nodeId, [...drawn.values()])
    handleVersion += 1
    return () => {
      if (drawn.get(key) !== spec) return
      drawn.delete(key)
      handleVersion += 1
      // The whole node may be leaving; once it has, what's left tells a
      // handle that was removed from a node that went out of view.
      queueMicrotask(() => {
        if (drawn.size > 0) knownHandles.set(nodeId, [...drawn.values()])
        else if (drawnHandles.get(nodeId) === drawn) drawnHandles.delete(nodeId)
      })
    }
  }

  function getNodeHandles(node: CanvasNode): CanvasHandleSpec[] {
    const definition = getKind(node.type)
    // A shape takes lines anywhere on its edge, whatever dots it draws.
    if (definition?.anchors === "outline")
      return getKindHandles(node, definition)
    const drawn = drawnHandles.get(node.id)
    if (drawn && drawn.size > 0) return [...drawn.values()]
    return knownHandles.get(node.id) ?? getKindHandles(node, definition)
  }

  /** In the order a kind declares its ports, which is the order it shows them. */
  function getLayoutPorts(node: CanvasNode) {
    const definition = getKind(node.type)
    if (definition?.anchors === "outline") return []
    return definition?.ports
      ? getKindHandles(node, definition)
      : getNodeHandles(node)
  }

  function getHandles(nodeId: string) {
    const node = getNode(nodeId)
    return node ? getNodeHandles(node) : []
  }

  function getAllHandles(): Map<string, CanvasHandleSpec> {
    const { kit } = read()
    if (
      allHandles?.nodes === graph.nodes &&
      allHandles.kit === kit &&
      allHandles.version === handleVersion
    )
      return allHandles.handles
    const handles = new Map<string, CanvasHandleSpec>()
    for (const node of graph.nodes)
      for (const spec of getNodeHandles(node))
        handles.set(getHandleKey(node.id, spec.kind, spec.id), spec)
    allHandles = { nodes: graph.nodes, kit, version: handleVersion, handles }
    return handles
  }

  // MARK: Connections

  /** What a line between two kinds of node starts with; either may be open. */
  function getLineDefaults(
    startType: string | undefined,
    endType: string | undefined
  ): Partial<CanvasEdge> {
    const { kit } = read()
    const start = getKind(startType)?.edge
    const own = start === getKind(endType)?.edge ? start : undefined
    const type = settings.edgeDefaults?.type ?? own ?? kit.edgeDefaults.type
    const definition = type ? kit.edges.get(type) : undefined
    return {
      ...definition?.defaults,
      // The kit's own look is for its usual line, not for a relation.
      ...(!definition || type === kit.edgeDefaults.type
        ? kit.edgeDefaults
        : {}),
      ...(type ? { type } : {}),
      ...settings.edgeDefaults,
    }
  }

  function getEdgeDefaults(
    ends?: Parameters<CanvasApi["getEdgeDefaults"]>[0]
  ): Partial<CanvasEdge> {
    const start = ends ? getNode(ends.source)?.type : undefined
    if (!ends || !start) return getLineDefaults(undefined, undefined)
    // Over nothing yet, it's drawn as a line to another of the same kind.
    const end = ends.target ? getNode(ends.target)?.type : start
    return getLineDefaults(start, end)
  }

  /** The edge a connection makes; `added` is an end that isn't in the graph yet. */
  function getNewEdge(
    connection: CanvasConnection,
    added?: CanvasNode
  ): CanvasEdge | null {
    const getType = (id: string) =>
      (added?.id === id ? added : getNode(id))?.type ?? "default"
    return createEdge(
      graph.edges,
      connection,
      getLineDefaults(getType(connection.source), getType(connection.target))
    )
  }

  function getValidation(movingEdgeId?: string) {
    const { kit } = read()
    const { validateConnection } = settings
    const rule: CanvasConnectionRule = (connection, current) => {
      const answer = validateConnection?.(connection, current) ?? true
      if (answer !== true || kit.rules.length === 0) return answer
      const moving = movingEdgeId ? getEdge(movingEdgeId) : undefined
      const edge = moving
        ? { ...moving, ...connection }
        : getNewEdge(connection)
      if (!edge) return true
      const after = { nodes: current.nodes, edges: [...current.edges, edge] }
      const before: CanvasGraph = moving ? graph : current
      return (
        getRefusal(kit.rules, before, after, {
          nodeIds: [],
          edgeIds: [edge.id],
        }) ?? true
      )
    }
    return {
      nodes: graph.nodes,
      edges: graph.edges,
      handles: getAllHandles(),
      allowCycles: settings.allowCycles,
      allowSelfLoops: settings.allowSelfLoops,
      movingEdgeId,
      rule: validateConnection || kit.rules.length > 0 ? rule : undefined,
    }
  }

  function validate(
    connection: CanvasConnection,
    { movingEdgeId }: { movingEdgeId?: string } = {}
  ) {
    return validateCanvasConnection(connection, getValidation(movingEdgeId))
  }

  function connect(connection: CanvasConnection): CanvasConnectionResult {
    const result = validate(connection)
    if (!result.isValid) return result
    const edge = getNewEdge(connection)
    if (!edge) return { isValid: false, issue: "duplicate" }
    const before = graph
    batch(() => {
      write([], [{ id: edge.id, type: "add", item: edge }])
      const arranged = arrangeAutomatically()
      settle(settings.onConnect?.(connection, edge), {
        before,
        touched: { nodeIds: arranged, edgeIds: [edge.id] },
        pendingIds: [edge.id],
        kind: "connect-failed",
        retry: () => connect(connection),
      })
      publish({
        announcement: {
          id: nextMessageId(),
          kind: "connected",
          source: connection.source,
          target: connection.target,
        },
      })
    })
    return result
  }

  function reconnect(edgeId: string, connection: CanvasConnection) {
    const result = validate(connection, { movingEdgeId: edgeId })
    if (!result.isValid) return result
    commit(
      [],
      [
        {
          id: edgeId,
          type: "update",
          // The bends were drawn for the old ends.
          item: { ...connection, waypoints: undefined },
        },
      ],
      { isTrusted: true }
    )
    return result
  }

  // MARK: Deleting

  function deleteElements({ nodeIds = [], edgeIds = [] }: CanvasElementIds) {
    const { nodeChanges, edgeChanges } = getRemovalChanges(
      graph.nodes,
      graph.edges,
      { nodeIds, edgeIds }
    )
    if (nodeChanges.length === 0 && edgeChanges.length === 0) return
    const refusal = findRefusal(nodeChanges, edgeChanges)
    if (refusal !== null) {
      refuse(refusal)
      return
    }
    const touched = {
      nodeIds: nodeChanges.map(({ id }) => id),
      edgeIds: edgeChanges.map(({ id }) => id),
    }
    const removedNodes = new Set(touched.nodeIds)
    const removedEdges = new Set(touched.edgeIds)
    const removed = {
      nodes: graph.nodes.filter(({ id }) => removedNodes.has(id)),
      edges: graph.edges.filter(({ id }) => removedEdges.has(id)),
    }
    const before = graph
    batch(() => {
      write(nodeChanges, edgeChanges)
      const arranged = arrangeAutomatically()
      for (const id of removedNodes) knownHandles.delete(id)
      settle(settings.onDelete?.(removed), {
        before,
        touched: {
          nodeIds: [...touched.nodeIds, ...arranged],
          edgeIds: touched.edgeIds,
        },
        pendingIds: [],
        kind: "delete-failed",
        retry: () => deleteElements({ nodeIds, edgeIds }),
      })
      publish({
        announcement: {
          id: nextMessageId(),
          kind: "deleted",
          nodes: removed.nodes.length,
          edges: removed.edges.length,
        },
      })
    })
  }

  // MARK: Parts inside a node

  function getInner() {
    const { inner } = read().selection
    const node = inner ? getNode(inner.nodeId) : undefined
    const parts = node ? getKind(node.type)?.parts : undefined
    return inner && node && parts ? { inner, node, parts } : null
  }

  function setPart(nodeId: string, id: string | null) {
    const { selection } = read()
    publish({
      selection: {
        nodeIds: selection.nodeIds,
        edgeIds: selection.edgeIds,
        ...(id === null ? {} : { inner: { nodeId, id } }),
      },
    })
  }

  function changePart(data: CanvasData, id: string | null) {
    const part = getInner()
    if (!part || !canEdit(part.node.id)) return
    batch(() => {
      commit([{ id: part.node.id, type: "data", data, replace: true }], [])
      setPart(part.node.id, id)
    })
  }

  function deletePart(): boolean {
    const part = getInner()
    if (!part?.parts.remove) return false
    const { inner, node, parts } = part
    // What takes its place: the one after it, else the one before.
    const next =
      parts.getNext?.(node.data, inner.id, "down") ??
      parts.getNext?.(node.data, inner.id, "up") ??
      null
    const data = parts.remove?.(node.data, inner.id)
    if (data) changePart(data, next === inner.id ? null : next)
    return true
  }

  /** The node's data with its selected part one place on; null when it can't. */
  function getShiftedPart(direction: "up" | "down") {
    const part = getInner()
    if (!part || !canEdit(part.node.id)) return null
    const { inner, node, parts } = part
    const data = parts.move?.(node.data, inner.id, direction)
    return data && data !== node.data ? { data, id: inner.id } : null
  }

  function shiftPart(direction: "up" | "down"): boolean {
    const shifted = getShiftedPart(direction)
    if (shifted) changePart(shifted.data, shifted.id)
    return shifted !== null
  }

  function addPart(
    nodeId: string,
    value: unknown,
    place: CanvasPartPlace = { afterId: null }
  ): boolean {
    const node = getNode(nodeId)
    const added =
      node &&
      canEdit(nodeId) &&
      getKind(node.type)?.parts?.insert?.(node.data, value, place, createId)
    if (!added) return false
    batch(() => {
      commit(
        [{ id: nodeId, type: "data", data: added.data, replace: true }],
        []
      )
      select({ nodeIds: [nodeId], inner: { nodeId, id: added.id } })
    })
    sayPart()
    return true
  }

  function movePart(
    from: { nodeId: string; id: string },
    {
      nodeId,
      ...place
    }: { nodeId: string; parentId: string | null; index: number }
  ): boolean {
    const source = getNode(from.nodeId)
    const target = getNode(nodeId)
    const parts = source && getKind(source.type)?.parts
    if (!source || !target || !canEdit(source.id) || !canEdit(target.id))
      return false
    if (source === target) {
      const data = parts?.place?.(source.data, from.id, place)
      if (!data || data === source.data) return false
      commit([{ id: nodeId, type: "data", data, replace: true }], [])
      return true
    }
    if (source.type !== target.type || !parts?.copy || !parts.remove)
      return false
    // It keeps its ids, so the lines from it can follow.
    const added = parts.insert?.(
      target.data,
      parts.copy(source.data, from.id),
      place,
      () => ""
    )
    if (!added) return false
    const left = parts.remove(source.data, from.id)
    const getPortIds = (type: string | undefined, data: CanvasData) =>
      new Set(getKindPorts(getKind(type), data).map(({ id }) => id))
    const kept = getPortIds(source.type, left)
    const moved = getPortIds(target.type, added.data)
    const isMoved = (id: string, handle: string | null | undefined) =>
      id === source.id &&
      Boolean(handle) &&
      !kept.has(handle ?? undefined) &&
      moved.has(handle ?? undefined)
    batch(() => {
      commit(
        [
          { id: target.id, type: "data", data: added.data, replace: true },
          { id: source.id, type: "data", data: left, replace: true },
        ],
        graph.edges.flatMap((edge): CanvasEdgeChange[] => {
          const ends = {
            ...(isMoved(edge.source, edge.sourceHandle)
              ? { source: target.id }
              : {}),
            ...(isMoved(edge.target, edge.targetHandle)
              ? { target: target.id }
              : {}),
          }
          if (Object.keys(ends).length === 0) return []
          const joined = { ...edge, ...ends }
          // One that went to the node it's in now has nowhere left to go.
          return joined.source === joined.target &&
            edge.source !== edge.target &&
            settings.allowSelfLoops !== true
            ? [{ id: edge.id, type: "remove" }]
            : [{ id: edge.id, type: "update", item: ends }]
        }),
        // The lines were allowed before; it's the same button.
        { isTrusted: true }
      )
      select({ nodeIds: [nodeId], inner: { nodeId, id: added.id } })
    })
    return true
  }

  // MARK: Selecting

  function select({
    nodeIds = [],
    edgeIds = [],
    inner,
  }: CanvasElementIds & { inner?: CanvasSelection["inner"] }) {
    batch(() => {
      write(
        getSelectionChanges(graph.nodes, new Set(nodeIds)),
        getSelectionChanges(graph.edges, new Set(edgeIds))
      )
      const current = read().selection
      if (inner) setPart(inner.nodeId, inner.id)
      else if (current.inner && nodeIds[0] === current.inner.nodeId)
        setPart(current.inner.nodeId, null)
    })
  }

  function clearSelection() {
    select({})
  }

  function deleteSelection() {
    if (deletePart()) return
    deleteElements({
      nodeIds: getSelectedNodeIds(),
      edgeIds: graph.edges.filter((edge) => edge.selected).map(({ id }) => id),
    })
  }

  // MARK: Adding and changing

  function getAddChanges(nodes: CanvasNode[], isSelected: boolean) {
    const changes: CanvasNodeChange[] = isSelected
      ? getSelectionChanges(graph.nodes, new Set())
      : []
    for (const node of nodes) {
      changes.push({
        id: node.id,
        type: "add",
        item: isSelected ? { ...node, selected: true } : node,
      })
    }
    return changes
  }

  /** Adds nodes; false when a rule says they can't be there. */
  function add(
    nodeChanges: CanvasNodeChange[],
    edgeChanges: CanvasEdgeChange[]
  ): boolean {
    const refusal = findRefusal(nodeChanges, edgeChanges)
    if (refusal !== null) {
      refuse(refusal)
      return false
    }
    commit(
      nodeChanges,
      [...getSelectionChanges(graph.edges, new Set()), ...edgeChanges],
      { isTrusted: true }
    )
    return true
  }

  function addNodes(nodes: CanvasNode[], { select: isSelected = true } = {}) {
    const refusal = findRefusal(getAddChanges(nodes, false), [])
    if (refusal !== null) {
      refuse(refusal)
      return false
    }
    commit(getAddChanges(nodes, isSelected), [], { isTrusted: true })
    return true
  }

  /** The nodes with a size each, a likely one for those nothing drew yet. */
  function getSizedNodes() {
    return graph.nodes.map((node) => {
      const { width, height } = getNodeSize(node)
      if (width > 0 && height > 0) return node
      const measured = getExpectedSize(node, graph.nodes, getKind(node.type))
      return { ...node, measured }
    })
  }

  function insertNode(node: CanvasNode, place: CanvasInsertPlace): boolean {
    const size = getExpectedSize(node, graph.nodes, getKind(node.type))
    const handles = getNodeHandles(node)
    if ("edgeId" in place) {
      const edge = getEdge(place.edgeId)
      if (!edge) return false
      const known = getAllHandles()
      const source = findHandle(known, edge.source, "source", edge.sourceHandle)
      const target = findHandle(known, edge.target, "target", edge.targetHandle)
      const changes = getSplitChanges(
        getSizedNodes(),
        graph.edges,
        place.edgeId,
        { ...node, selected: true },
        size,
        {
          input: getFittingHandle(handles, "target", source)?.id,
          output: getFittingHandle(handles, "source", target)?.id,
        }
      )
      if (!changes) return false
      return add(
        [
          ...getSelectionChanges(graph.nodes, new Set()),
          ...changes.nodeChanges,
        ],
        changes.edgeChanges
      )
    }
    const { from, at } = place
    const origin = findHandle(
      getAllHandles(),
      from.nodeId,
      from.kind,
      from.handleId
    )
    const kind = from.kind === "source" ? "target" : "source"
    const handle = getFittingHandle(handles, kind, origin)
    const definition = getKind(node.type)
    const position =
      definition?.anchors === "outline"
        ? { x: at.x - size.width / 2, y: at.y - size.height / 2 }
        : getPlaceForLine(
            at,
            size,
            handle?.side ?? (kind === "target" ? "left" : "right")
          )
    const item: CanvasNode = {
      ...node,
      position: { x: Math.round(position.x), y: Math.round(position.y) },
      selected: true,
    }
    const end = { nodeId: node.id, id: handle?.id ?? null }
    const start = { nodeId: from.nodeId, id: from.handleId }
    const [source, target] =
      from.kind === "source" ? [start, end] : [end, start]
    const edge = getNewEdge(
      {
        source: source.nodeId,
        sourceHandle: source.id,
        target: target.nodeId,
        targetHandle: target.id,
      },
      item
    )
    return add(
      getAddChanges(putInside([item]), true),
      edge ? [{ id: edge.id, type: "add", item: edge }] : []
    )
  }

  function moveNodes(ids: string[], delta: CanvasPosition, key?: string) {
    const byId = indexNodes(graph.nodes)
    const changes: CanvasNodeChange[] = []
    const picked = new Set(ids)
    for (const id of ids) {
      const node = byId.get(id)
      if (!node || node.draggable === false || node.locked) continue
      // It goes along with the parent it sits in.
      if (node.parentId && picked.has(node.parentId)) continue
      changes.push({
        id,
        type: "position",
        position: {
          x: node.position.x + delta.x,
          y: node.position.y + delta.y,
        },
      })
    }
    if (changes.length === 0) return
    const touched = {
      before: graph,
      nodeIds: new Set(changes.map(({ id }) => id)),
      edgeIds: new Set<string>(),
      isCancelled: false,
    }
    changes.push(
      ...getReparentChanges(
        applyCanvasNodeChanges(graph.nodes, changes),
        touched.nodeIds,
        acceptsInside
      )
    )
    const refusal = findRefusal(changes, [])
    if (refusal !== null) {
      refuse(refusal)
      return
    }
    transact(
      () => {
        write(changes, [])
        carryWaypoints(touched)
        const arranged = arrangeAutomatically({ isForced: true })
        remember(touched.before, {
          nodeIds: [...touched.nodeIds, ...arranged],
          edgeIds: touched.edgeIds,
        })
      },
      { key }
    )
  }

  function group(groupNode?: CanvasNode, ids?: string[]) {
    const members = ids ?? getSelectedNodeIds()
    if (members.length === 0) return
    const wrapper = groupNode ?? {
      id: createId(),
      type: "group",
      position: { x: 0, y: 0 },
      data: { label: read().labels.group },
    }
    commit(getGroupChanges(graph.nodes, members, wrapper), [])
  }

  function setNodesLocked(ids: string[], isLocked: boolean) {
    commit(
      ids.map((id) => ({
        id,
        type: "update",
        item: { locked: isLocked || undefined },
      })),
      []
    )
  }

  function setCollapsed(ids: string[], isCollapsed: boolean) {
    commit(
      ids.filter(isCollapsible).map((id) => ({
        id,
        type: "update",
        item: { collapsed: isCollapsed || undefined },
      })),
      [],
      { glide: true }
    )
  }

  function startEditing(id: string) {
    const node = getNode(id)
    if (!node || !canEdit(id)) return
    const field = getNameField(node, getKind(node.type))
    const value = node.data[field] ?? node.data.label
    publish({
      editing: {
        nodeId: id,
        field,
        value: typeof value === "string" ? value : "",
      },
      overlay: null,
    })
  }

  /** Takes away words nobody wrote, and the step that put them there. */
  function removeEmpty(id: string) {
    const last = history.past[history.past.length - 1]
    const [added] = last?.nodes ?? []
    const isJustAdded =
      last?.nodes.length === 1 && added?.id === id && added.before === null
    if (!isJustAdded) {
      deleteElements({ nodeIds: [id] })
      return
    }
    setHistory({ ...history, past: history.past.slice(0, -1) })
    commit([{ id, type: "remove" }], [], { history: false })
  }

  function stopEditing(text?: string) {
    const { editing } = read()
    if (!editing) return
    batch(() => {
      publish({ editing: null })
      const node = getNode(editing.nodeId)
      if (!node) return
      if (
        !(text ?? editing.value).trim() &&
        getKind(node.type)?.isRemovedEmpty
      ) {
        removeEmpty(node.id)
        return
      }
      if (text === undefined || text === editing.value) return
      commit(
        [
          {
            id: editing.nodeId,
            type: "data",
            data: { [editing.field]: text },
          },
        ],
        []
      )
    })
  }

  // MARK: History

  function step(direction: "undo" | "redo") {
    cancelGesture()
    let rest = history
    for (;;) {
      const taken = direction === "undo" ? undoHistory(rest) : redoHistory(rest)
      if (!taken) {
        setHistory(rest)
        return
      }
      rest = taken.history
      const { nodeChanges, edgeChanges } = getHistoryChanges(
        taken.entry,
        direction,
        graph
      )
      // Someone else has changed all of it since: the step before is next.
      if (nodeChanges.length === 0 && edgeChanges.length === 0) continue
      batch(() => {
        setHistory(rest)
        write(nodeChanges, edgeChanges)
        arrangeAutomatically()
        publish({
          announcement: {
            id: nextMessageId(),
            kind: direction === "undo" ? "undone" : "redone",
          },
        })
      })
      return
    }
  }

  // MARK: Clipboard

  async function copy() {
    const part = getInner()
    if (part?.parts.copy) {
      partClipboard = {
        type: part.node.type ?? "default",
        value: part.parts.copy(part.node.data, part.inner.id),
      }
      writeText(JSON.stringify({ kind: PART_KIND, ...partClipboard }))
      return true
    }
    const copied = copyCanvasSelection(
      graph.nodes,
      graph.edges,
      getSelectedNodeIds()
    )
    if (!copied) return false
    clipboard = copied
    partClipboard = null
    // The system clipboard can refuse (no permission, no focus); the copy
    // above still pastes within the page.
    if (settings.clipboard)
      await settings.clipboard.write(copied).catch(() => undefined)
    else writeText(serializeCanvasClipboard(copied))
    return true
  }

  function writeText(text: string) {
    clipboardText = text
    engine?.writeText?.(text)
  }

  /**
   * Whether the kits can check every node of a copy from another page. An
   * app's own components take only what this canvas copied, or what its
   * clipboard port has read.
   */
  function isCheckable(copied: CanvasClipboard) {
    return copied.nodes.every((node) =>
      kitSource?.known.nodes.has(node.type ?? "default")
    )
  }

  function getPasteProblem(copied: CanvasElements): string | null {
    for (const node of copied.nodes) {
      const [problem] = getDataProblems(getKind(node.type), node.data)
      if (problem) return problem.message
    }
    return null
  }

  function pasteElements(copied: CanvasElements, at?: CanvasPosition) {
    const problem = getPasteProblem(copied)
    if (problem !== null) {
      refuse(problem)
      return false
    }
    const getChanges = (
      corner?: CanvasPosition
    ): [CanvasNodeChange[], CanvasEdgeChange[]] => {
      const { nodes, edges } = getPastedElements(copied, {
        createId,
        at: corner,
      })
      return [
        [
          ...getSelectionChanges(graph.nodes, new Set()),
          ...putInside(nodes).map((item): CanvasNodeChange => ({
            id: item.id,
            type: "add",
            item,
          })),
        ],
        edges.map((item) => ({
          id: item.id,
          type: "add",
          item,
        })),
      ]
    }
    const wanted = getChanges(at)
    // Where things may not touch, a copy beside its original is refused; free
    // space is the next best place. One put somewhere is refused there.
    const bounds =
      !at && findRefusal(...wanted) !== null && getRootBounds(copied)
    if (!bounds) return add(...wanted)
    const { x, y, width, height } = bounds
    const middle = { x: x + width / 2, y: y + height / 2 }
    return add(...getChanges(getFree({ width, height }, middle)))
  }

  /** The box round a copy, whose nodes have lost what they measured. */
  function getRootBounds({ nodes }: CanvasElements) {
    return getNodesBounds(
      nodes
        .filter(({ parentId }) => !parentId)
        .map((node) => ({
          ...node,
          ...getExpectedSize(node, graph.nodes, getKind(node.type)),
        }))
    )
  }

  function pastePart(): boolean {
    const { selection } = read()
    const [nodeId] = selection.nodeIds
    const node = nodeId ? getNode(nodeId) : undefined
    const parts = node ? getKind(node.type)?.parts : undefined
    if (
      !partClipboard ||
      !node ||
      !parts?.paste ||
      partClipboard.type !== (node.type ?? "default") ||
      !canEdit(node.id)
    )
      return false
    const pasted = parts.paste(
      node.data,
      selection.inner?.id ?? "",
      partClipboard.value,
      createId
    )
    if (!pasted) return false
    batch(() => {
      commit(
        [{ id: node.id, type: "data", data: pasted.data, replace: true }],
        []
      )
      setPart(node.id, pasted.id)
    })
    return true
  }

  async function paste(at?: CanvasPosition) {
    if (pastePart()) return true
    const port = settings.clipboard
    const fromSystem = port ? await port.read().catch(() => null) : null
    const copied = fromSystem ?? clipboard
    return copied ? pasteElements(copied, at) : false
  }

  async function pasteInput(input: CanvasPasteInput) {
    if (!read().isEditable) return false
    const isOwn = input.text !== "" && input.text === clipboardText
    if (isOwn) return paste(input.at)
    const copied = parseCanvasClipboard(input.text)
    if (copied && settings.clipboard) return paste(input.at)
    if (copied && isCheckable(copied)) return pasteElements(copied, input.at)
    if (!copied)
      for (const handler of [
        ...[...pasteHandlers].reverse(),
        ...read().kit.pasteHandlers,
      ])
        if (await handler(input, api)) return true
    // Nothing reads it, or a browser kept our copy off its clipboard.
    return paste(input.at)
  }

  function duplicate() {
    const part = getInner()
    if (part?.parts.duplicate) {
      const copied = part.parts.duplicate(
        part.node.data,
        part.inner.id,
        createId
      )
      changePart(copied.data, copied.id)
      return
    }
    const copied = copyCanvasSelection(
      graph.nodes,
      graph.edges,
      getSelectedNodeIds()
    )
    if (copied) pasteElements(copied)
  }

  // MARK: Layout

  function getLayout(id?: string) {
    const layouts = read().kit.layouts
    if (id !== undefined) return layouts.find((item) => item.id === id)
    return layouts.find((item) => !item.isAutomatic)
  }

  function canArrange() {
    return Boolean(settings.layout ?? getLayout())
  }

  function cancelLayout() {
    running?.abort()
    running = null
    if (read().isArranging) publish({ isArranging: false })
  }

  async function layout(
    wanted?: CanvasLayoutEngine | string,
    options?: CanvasLayoutOptions
  ): Promise<boolean> {
    const kitLayout =
      typeof wanted === "string"
        ? getLayout(wanted)
        : wanted || settings.layout
          ? undefined
          : getLayout()
    const arrange =
      kitLayout?.engine ??
      (typeof wanted === "function" ? wanted : settings.layout)
    if (!arrange) return false
    cancelLayout()
    const current = new AbortController()
    running = current
    const asked = getLayoutGraph(graph.nodes, graph.edges, getLayoutPorts)
    const finish = (answer: CanvasLayoutAnswer) => {
      const changes = getLayoutResultChanges(graph.nodes, answer)
      const routes = "positions" in answer ? answer.routes : undefined
      const bends = graph.edges.flatMap((edge): CanvasEdgeChange[] => {
        const waypoints = routes?.get(edge.id)
        if (!waypoints && !edge.waypoints) return []
        return [{ id: edge.id, type: "update", item: { waypoints } }]
      })
      if (changes.length > 0 || bends.length > 0)
        commit(changes, bends, { glide: true })
      afterFrame(() => engine?.fitView())
      return true
    }
    const fail = (error: unknown) => {
      notify({
        kind: "layout-failed",
        error,
        retry: () => void layout(wanted, options),
      })
      return false
    }
    try {
      const answer = arrange(asked, {
        ...DEFAULT_LAYOUT,
        ...settings.layoutOptions,
        ...kitLayout?.options,
        ...options,
        signal: current.signal,
      })
      if (!isLayoutPromise(answer)) {
        running = null
        return finish(answer)
      }
      const timer = setTimeout(() => {
        if (running === current) publish({ isArranging: true })
      }, ARRANGING_DELAY)
      let settled: CanvasLayoutAnswer
      try {
        settled = await answer
      } finally {
        clearTimeout(timer)
      }
      if (running !== current) return false
      cancelRunning()
      // Someone edited while it ran, so it answers for a graph that's gone.
      if (
        !isSameCanvasValue(
          asked,
          getLayoutGraph(graph.nodes, graph.edges, getLayoutPorts)
        )
      )
        return false
      return finish(settled)
    } catch (error) {
      if (current.signal.aborted || (running !== null && running !== current))
        return false
      cancelRunning()
      return fail(error)
    }
  }

  function cancelRunning() {
    running = null
    if (read().isArranging) publish({ isArranging: false })
  }

  // MARK: The view

  function getPanelBoxes() {
    return [...panels].flatMap((getBox) => getBox() ?? [])
  }

  function getInsets(box?: CanvasRect): CanvasInsets {
    const size = engine?.getSize()
    if (!engine || !size) return NO_INSETS
    const panels = getPanelBoxes()
    if (!box) return getPanelInsets(size, panels.filter(isBar))
    return isInPlainSight(box, engine.getViewport(), size, panels)
      ? NO_INSETS
      : getPanelInsets(size, panels)
  }

  function getClearView(getView: (insets: CanvasInsets) => CanvasViewport) {
    const view = getView(getInsets())
    const panels = getPanelBoxes()
    const maps = panels.filter(({ isMap }) => isMap)
    const size = engine?.getSize()
    if (!size || maps.length === 0) return view
    const nodesById = indexNodes(graph.nodes)
    return graph.nodes.some(
      (node) =>
        !node.hidden && isUnderPanel(getNodeRect(node, nodesById), view, maps)
    )
      ? getView(getPanelInsets(size, panels))
      : view
  }

  function placePanels() {
    const lifts = getPanelLifts(getPanelBoxes().filter(isBar))
    const { panelLifts } = read()
    if (
      lifts["bottom-start"] === panelLifts["bottom-start"] &&
      lifts["bottom-end"] === panelLifts["bottom-end"]
    )
      return
    publish({ panelLifts: lifts })
  }

  function getFree(size: CanvasSize, near?: CanvasPosition): CanvasPosition {
    const nodesById = indexNodes(graph.nodes)
    const taken = graph.nodes
      .filter((node) => !node.hidden && !node.parentId)
      .map((node) => getNodeRect(node, nodesById))
    const frame = engine?.getSize()
    if (!engine || !frame || frame.width === 0)
      return getFreePosition(size, near ?? { x: 0, y: 0 }, taken)
    const viewport = engine.getViewport()
    const insets = getInsets()
    const view = getVisibleRect(
      { ...viewport, x: viewport.x - insets.left, y: viewport.y - insets.top },
      {
        width: frame.width - insets.left - insets.right,
        height: frame.height - insets.top - insets.bottom,
      }
    )
    return getFreePosition(
      size,
      near ?? { x: view.x + view.width / 2, y: view.y + view.height / 2 },
      taken,
      view
    )
  }

  // MARK: Tools

  function getTool() {
    const { tools, tool } = read()
    return tools.find(({ id }) => id === tool)
  }

  function setTool(id: string, { keep = false }: { keep?: boolean } = {}) {
    const current = read()
    const next = current.tools.find((item) => item.id === id)
    const isKept = keep || next?.isKept === true
    batch(() => {
      if (current.tool !== id) {
        if (settings.tool === undefined) publish({ tool: id })
        settings.onToolChange?.(id)
      }
      publish({ isToolKept: isKept, ...getRecentTools(id) })
      if (!isDrawingGesture(next?.gesture)) return
      publish({ isSelecting: false })
      if (next?.gesture !== "line") clearSelection()
    })
  }

  function getRecentTools(id: string): Partial<CanvasState> {
    const { tools, recentTools } = read()
    const group = tools.find((tool) => tool.id === id)?.group
    if (!group || recentTools[group] === id) return {}
    return { recentTools: { ...recentTools, [group]: id } }
  }

  function getToolSettings(id: string): CanvasData {
    const { tools, toolSettings } = read()
    return {
      ...tools.find((tool) => tool.id === id)?.settings,
      ...toolSettings[id],
    }
  }

  function setToolSettings(id: string, next: CanvasData) {
    const { toolSettings } = read()
    publish({
      toolSettings: {
        ...toolSettings,
        [id]: { ...toolSettings[id], ...next },
      },
    })
  }

  function getToolContext(tool: CanvasTool): CanvasToolContext {
    const state = read()
    return {
      api,
      state,
      labels: state.labels,
      tool,
      settings: getToolSettings(tool.id),
    }
  }

  // The engine reports what its tool's own gesture gives, which is what that
  // tool's `commit` takes.
  function commitTool(result: unknown) {
    const tool = getTool()
    if (!tool?.commit) return
    const run = tool.commit as (
      result: unknown,
      context: CanvasToolContext
    ) => void
    transact(() => run(result, getToolContext(tool)))
    if (!read().isToolKept) setTool(SELECT_TOOL)
  }

  function updateTool(result: unknown) {
    const tool = getTool()
    const run = tool?.update as
      ((result: unknown, context: CanvasToolContext) => void) | undefined
    if (tool) run?.(result, getToolContext(tool))
  }

  function cancelTool() {
    const tool = getTool()
    if (tool) tool.cancel?.(getToolContext(tool))
  }

  function placeTool(): boolean {
    const tool = getTool()
    const state = read()
    if (!tool || (!state.isEditable && tool.mode !== "any")) return false
    if (tool.gesture === "line") {
      const [id] = state.selection.nodeIds
      if (!id) return false
      setTool(SELECT_TOOL)
      openConnect(id)
      return true
    }
    if (tool.gesture !== "place" && tool.gesture !== "rect") return false
    const size = tool.size ?? DEFAULT_TOOL_SIZE
    const rect = { ...getFree(size), ...size }
    const point = {
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
    }
    commitTool(
      tool.gesture === "place" ? { point, rect } : { rect, isDragged: false }
    )
    const [placed] = getSelectedNodeIds()
    // Focus goes to what was placed, unless the tool is editing its text.
    if (placed)
      afterFrame(() => {
        if (!read().editing) engine?.focusNode(placed)
      })
    return true
  }

  // MARK: Commands

  function getCommandContext(
    target: CanvasCommandTarget | null = null
  ): CanvasCommandContext {
    const state = read()
    const nodes = graph.nodes.filter((node) => node.selected)
    const edges = graph.edges.filter((edge) => edge.selected)
    const pointed =
      target?.kind === "node" && nodes.length === 0
        ? getNode(target.id)
        : undefined
    const line =
      target?.kind === "edge" && edges.length === 0
        ? getEdge(target.id)
        : undefined
    return {
      api,
      state,
      labels: state.labels,
      isEditable: state.isEditable,
      nodes: pointed ? [pointed] : nodes,
      edges: line ? [line] : edges,
      target,
    }
  }

  function runCommand(id: string, target: CanvasCommandTarget | null = null) {
    const context = getCommandContext(target)
    const command = findCommand(latestCommands, id, context)
    if (
      !command?.run ||
      !getCommandView(command, context) ||
      !canRunCommand(command, context)
    )
      return false
    void startCommand<CanvasCommandContext, CanvasCommand>(command, context)
    return true
  }

  function getPressedTool(press: CanvasKeyPress, isMac: boolean) {
    const { tools, recentTools, isEditable } = read()
    const pressed = tools.find(
      (tool) =>
        tool.shortcut !== undefined &&
        (isEditable || tool.mode === "any") &&
        matchCanvasShortcut(press, tool.shortcut, { isMac })
    )
    // A group's key gives the one of the group used last, unless that one has
    // a key of its own.
    const recent = pressed?.group ? recentTools[pressed.group] : undefined
    return (
      tools.find((tool) => tool.id === recent && tool.shortcut === undefined) ??
      pressed
    )
  }

  /**
   * Runs a key's command. One that acts on the selection, pressed on a
   * focused node with nothing selected, takes that node first. Deleting
   * always asks for a selection.
   */
  function runPressedCommand(
    command: CanvasCommand,
    context: CanvasCommandContext
  ) {
    const [focused] = context.nodes
    const needsSelection =
      focused !== undefined &&
      read().selection.nodeIds.length === 0 &&
      command.variant !== "destructive" &&
      getCommandView(command, { ...context, nodes: [] }) === null
    if (!needsSelection) {
      void startCommand<CanvasCommandContext, CanvasCommand>(command, context)
      return
    }
    select({ nodeIds: [focused.id] })
    void startCommand<CanvasCommandContext, CanvasCommand>(
      command,
      getCommandContext(context.target)
    )
  }

  /** One step back: out of a gesture, a tool, a part, then the selection. */
  function stepBack(): boolean {
    if (cancelGesture()) return true
    const { tool, selection, isSelecting } = read()
    if (tool !== SELECT_TOOL) {
      setTool(SELECT_TOOL)
      return true
    }
    const part = getInner()
    if (part) {
      const parent = part.parts.getParent?.(part.node.data, part.inner.id)
      setPart(part.node.id, parent ?? null)
      return true
    }
    if (selection.nodeIds.length > 0 || selection.edgeIds.length > 0) {
      clearSelection()
      return true
    }
    if (!isSelecting) return false
    setSelecting(false)
    return true
  }

  function handlePartKey(press: CanvasKeyPress, isMac: boolean): boolean {
    const part = getInner()
    if (!part) return false
    const { inner, node, parts } = part
    const action = getCanvasKeyAction(press, { isMac })
    if (action?.type === "focus") {
      const next = parts.getNext?.(node.data, inner.id, action.direction)
      if (next) {
        setPart(node.id, next)
        sayPart()
      }
      return true
    }
    if (
      action?.type === "move" &&
      (action.direction === "up" || action.direction === "down")
    ) {
      shiftPart(action.direction)
      return true
    }
    return false
  }

  function moveFocus(
    from: string | null | undefined,
    direction: "left" | "right" | "up" | "down"
  ) {
    const byId = indexNodes(graph.nodes)
    const nodes = graph.nodes.filter(
      (node) => !node.hidden && !getCollapsedAncestor(node, byId)
    )
    const current = from ? byId.get(from) : undefined
    if (!current) {
      const [first] = getReadingOrder(nodes)
      if (first) engine?.focusNode(first.id)
      return
    }
    const next = getNearestInDirection(
      getNodeRect(current, byId),
      nodes
        .filter((node) => node.id !== current.id)
        .map((node) => ({ id: node.id, rect: getNodeRect(node, byId) })),
      direction
    )
    if (next) engine?.focusNode(next)
  }

  /**
   * Goes to a node. The groups it's folded away in open first; where nothing
   * can be changed, the outermost one is as far as it goes.
   */
  function focusNode(id: string) {
    const node = getNode(id)
    const folded = node
      ? getCollapsedAncestors(node, indexNodes(graph.nodes))
      : []
    const outermost = folded[folded.length - 1]
    if (outermost === undefined) {
      engine?.focusNode(id)
      return
    }
    if (!read().isEditable) {
      engine?.focusNode(outermost)
      return
    }
    setCollapsed(folded, false)
    afterFrame(() => engine?.focusNode(id))
  }

  function handleKey(
    press: CanvasKeyPress,
    { isMac, focusedId, hasPasteEvent }: CanvasKeyPlatform
  ): boolean {
    const state = read()
    if (state.mode === "static" || state.isDisabled) return false
    if (press.key === "Escape") return stepBack()
    if (handlePartKey(press, isMac)) return true
    const tool = getTool()
    if (
      press.key === "Enter" &&
      !press.metaKey &&
      !press.ctrlKey &&
      isDrawingGesture(tool?.gesture)
    )
      return placeTool()

    const context = getCommandContext(
      focusedId ? { kind: "node", id: focusedId } : null
    )
    const command = findShortcutCommand(latestCommands, press, context, {
      isMac,
    })
    if (command) {
      if (hasPasteEvent && isPasteCommand(command)) return false
      if (!getCommandView(command, context)?.canRun) return false
      runPressedCommand(command, context)
      return true
    }
    const pressed = getPressedTool(press, isMac)
    if (pressed) {
      setTool(pressed.id, { keep: pressed.id === state.tool })
      return true
    }

    const action = getCanvasKeyAction(press, { isMac })
    const { nodeIds, edgeIds } = state.selection
    switch (action?.type) {
      case "focus":
        moveFocus(focusedId, action.direction)
        return true
      case "move": {
        const ids = nodeIds.length > 0 ? nodeIds : focusedId ? [focusedId] : []
        if (!state.isEditable || ids.length === 0) return false
        moveNodes(
          ids,
          getNudge(
            action.direction,
            action.isLarge,
            state.snapToGrid ? state.gridSize : 0
          ),
          `nudge:${ids.join(",")}`
        )
        return true
      }
      case "toggle-select":
        if (!focusedId) return false
        select({
          nodeIds: nodeIds.includes(focusedId)
            ? nodeIds.filter((id) => id !== focusedId)
            : [...nodeIds, focusedId],
          edgeIds,
        })
        return true
      // The menu opens over the focused node, which only a platform can find.
      default:
        return false
    }
  }

  // MARK: Opening

  function getFirstPart({ id, type, data }: CanvasNode) {
    if (getInner()?.node.id === id) return null
    return getKind(type)?.parts?.getNext?.(data, null, "down") ?? null
  }

  function getOpenAction(id: string): CanvasOpenAction | null {
    const node = getNode(id)
    if (!node) return null
    const { type = "default" } = node
    // A kit's shape or note is edited in place. The built-in ones are too,
    // unless the app opens them itself.
    const isTextual =
      Boolean(getKind(type)?.text) &&
      !(BASE_TYPES.has(type) && settings.onNodeOpen)
    if (isTextual && canEdit(id)) return "text"
    if (getFirstPart(node)) return "parts"
    if (settings.onNodeOpen) return "app"
    return inspectors.size > 0 ? "inspector" : null
  }

  function openNode(id: string) {
    const node = getNode(id)
    const action = getOpenAction(id)
    if (!node || !action) return
    if (action === "text") startEditing(id)
    if (action === "app") settings.onNodeOpen?.(node)
    if (action === "inspector") openInspector({ nodeIds: [id] })
    if (action === "parts") {
      select({
        nodeIds: [id],
        inner: { nodeId: id, id: getFirstPart(node) ?? "" },
      })
      sayPart()
    }
  }

  // MARK: The inspector

  function registerInspector(port: CanvasInspectorPort) {
    const update = () => {
      const kind = [...inspectors].at(-1)?.kind ?? null
      if (read().inspector !== kind) publish({ inspector: kind })
    }
    inspectors.add(port)
    update()
    return () => {
      inspectors.delete(port)
      update()
    }
  }

  function openInspector(selection?: Partial<CanvasSelection>): boolean {
    const port = [...inspectors].at(-1)
    if (!port) return false
    if (selection) select(selection)
    port.open()
    return true
  }

  function announce(text: string) {
    publish({ announcement: { id: nextMessageId(), kind: "said", text } })
  }

  /** Reads out the part a key went to: focus itself stays on the node. */
  function sayPart() {
    const part = getInner()
    if (part) announce(part.parts.getName(part.node.data, part.inner.id))
  }

  function openConnect(nodeId: string) {
    publish({ overlay: { kind: "connect", nodeId } })
  }

  function getInsertEntries(place: CanvasInsertPlace): CanvasLibraryEntry[] {
    const { library, kit } = read()
    const known = getAllHandles()
    const edge = "edgeId" in place ? getEdge(place.edgeId) : undefined
    const source = edge
      ? findHandle(known, edge.source, "source", edge.sourceHandle)
      : undefined
    const target = edge
      ? findHandle(known, edge.target, "target", edge.targetHandle)
      : undefined
    return library.filter((entry) => {
      const definition = kit.nodes.get(entry.id)
      if (!definition || !kindEntries.has(entry)) return false
      if (definition.container) return false
      const handles = getKindHandles(
        {
          id: entry.id,
          type: definition.type,
          position: { x: 0, y: 0 },
          data: entry.create({ x: 0, y: 0 }).data,
        },
        definition
      )
      if ("edgeId" in place)
        return Boolean(
          getFittingHandle(handles, "target", source) &&
          getFittingHandle(handles, "source", target)
        )
      const { from } = place
      return Boolean(
        getFittingHandle(
          handles,
          from.kind === "source" ? "target" : "source",
          findHandle(known, from.nodeId, from.kind, from.handleId)
        )
      )
    })
  }

  function canInsert(edgeId: string) {
    if (settings.onEdgeInsert) return true
    const { isEditable, library, kit } = read()
    const edge = getEdge(edgeId)
    if (!isEditable || !edge) return false
    const known = insertable.get(edge)
    if (
      known?.library === library &&
      known.kit === kit &&
      known.version === handleVersion
    )
      return known.isInsertable
    const isInsertable = getInsertEntries({ edgeId }).length > 0
    insertable.set(edge, { library, kit, version: handleVersion, isInsertable })
    return isInsertable
  }

  function openInsert(place: CanvasInsertPlace, point?: CanvasPosition) {
    if ("edgeId" in place && settings.onEdgeInsert) {
      settings.onEdgeInsert(
        place.edgeId,
        point ? screenToCanvas(point) : { x: 0, y: 0 }
      )
      return
    }
    if ("from" in place && settings.onConnectToPane) {
      settings.onConnectToPane({ position: place.at, source: place.from })
      return
    }
    if (!read().isEditable || getInsertEntries(place).length === 0) return
    publish({ overlay: { kind: "insert", place, point: point ?? null } })
  }

  /** Where a kind that `follows` goes: after the one node that's selected. */
  function getNextPlace(node: CanvasNode): CanvasInsertPlace | null {
    const [id, ...others] = read().selection.nodeIds
    if (id === undefined || others.length > 0 || !getKind(node.type)?.follows)
      return null
    // One that already leads somewhere keeps its line: this goes beside it.
    const port = getFittingPorts(node, id, "source").find(
      ({ isFree }) => isFree
    )
    return port
      ? getPlaceBeside(node, { nodeId: id, kind: "source", handleId: port.id })
      : null
  }

  /** The ports of a node a new one fits, with whether each has no line yet. */
  function getFittingPorts(
    node: CanvasNode,
    nodeId: string,
    kind: CanvasHandleKind
  ) {
    const other = getNode(nodeId)
    const facing = kind === "source" ? "target" : "source"
    const own = getNodeHandles(node).filter((handle) => handle.kind === facing)
    return (other ? getNodeHandles(other) : [])
      .filter(
        (handle) =>
          handle.kind === kind &&
          getFittingHandle(own, facing, handle) !== undefined
      )
      .map((handle) => {
        const lines = graph.edges.filter((edge) =>
          kind === "source"
            ? edge.source === nodeId &&
              (edge.sourceHandle ?? null) === handle.id
            : edge.target === nodeId &&
              (edge.targetHandle ?? null) === handle.id
        ).length
        return {
          ...handle,
          isFree: lines === 0,
          isFull: handle.max !== undefined && lines >= handle.max,
        }
      })
  }

  function getPlaceBeside(
    node: CanvasNode,
    { nodeId, kind, handleId }: Parameters<CanvasApi["getPlaceBeside"]>[1]
  ): CanvasInsertPlace | null {
    const other = getNode(nodeId)
    if (!other) return null
    const ports = getFittingPorts(node, nodeId, kind).filter(
      ({ id, isFull }) => (handleId === undefined ? !isFull : id === handleId)
    )
    const handle = ports.find(({ isFree }) => isFree) ?? ports[0]
    if (!handle) return null
    const nodes = getSizedNodes()
    const nodesById = indexNodes(nodes)
    const rect = getNodeRect(nodesById.get(nodeId) ?? other, nodesById)
    const size = getExpectedSize(node, graph.nodes, getKind(node.type))
    const isBelow = handle.side === "bottom" || handle.side === "top"
    const isAfter = kind === "source"
    const middle = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
    const taken = nodes
      .filter((item) => !item.hidden && !item.parentId)
      .map((item) => getNodeRect(item, nodesById))
    const across = rect.width / 2 + NEXT_GAP + size.width / 2
    const down = rect.height / 2 + NEXT_GAP + size.height / 2
    const way = isAfter ? 1 : -1
    const corner = getFreePosition(
      size,
      isBelow
        ? { x: middle.x, y: middle.y + way * down }
        : { x: middle.x + way * across, y: middle.y },
      taken
    )
    // A line meets the middle of the side it arrives at.
    const at = isBelow
      ? {
          x: corner.x + size.width / 2,
          y: corner.y + (isAfter ? 0 : size.height),
        }
      : {
          x: corner.x + (isAfter ? 0 : size.width),
          y: corner.y + size.height / 2,
        }
    return { from: { nodeId, handleId: handle.id, kind }, at }
  }

  /**
   * A canvas of its own with the same graph, kits and rules, and none of the
   * app's callbacks.
   */
  function fork(): CanvasApi {
    const {
      nodes: _nodes,
      edges: _edges,
      onNodesChange: _onNodesChange,
      onEdgesChange: _onEdgesChange,
      onConnect: _onConnect,
      onDelete: _onDelete,
      onToolChange: _onToolChange,
      clipboard: _clipboard,
      ...shared
    } = settings
    const { api: copy } = createController({
      ...shared,
      kits: [...(settings.kits ?? NO_ITEMS), ...extraKits],
      createId,
      defaultNodes: graph.nodes,
      defaultEdges: graph.edges,
      mode: "edit",
      disabled: false,
      loading: false,
    })
    // What a node drew itself isn't in its kind, and still limits its lines.
    for (const node of graph.nodes)
      for (const handle of knownHandles.get(node.id) ?? [])
        copy.registerHandle(handle)
    return copy
  }

  /** The node a part goes into: under the point, selected, or in view. */
  function getPartHost(type: string, at: CanvasPosition | undefined) {
    const byId = indexNodes(graph.nodes)
    const hosts = graph.nodes.filter(
      (node) => node.type === type && !node.hidden && canEdit(node.id)
    )
    const isIn = (node: CanvasNode, { x, y }: CanvasPosition) => {
      const box = getNodeRect(node, byId)
      return (
        x >= box.x &&
        x <= box.x + box.width &&
        y >= box.y &&
        y <= box.y + box.height
      )
    }
    if (at) return hosts.reverse().find((node) => isIn(node, at))
    const { nodeIds } = read().selection
    const middle = getMiddleOfView()
    return (
      hosts.find(({ id }) => nodeIds.includes(id)) ??
      hosts.find((node) => isIn(node, middle)) ??
      (hosts.length === 1 ? hosts[0] : undefined)
    )
  }

  function addLibraryItem(entry: CanvasLibraryEntry, at?: CanvasPosition) {
    const host = entry.part && getPartHost(entry.part.type, at)
    if (host) {
      const { inner } = read().selection
      const value = entry.part?.value
      const isAdded = addPart(
        host.id,
        value,
        (at && engine?.getPartPlace?.(host.id, value, at)) ?? {
          afterId: !at && inner?.nodeId === host.id ? inner.id : null,
        }
      )
      if (isAdded) afterFrame(() => engine?.focusNode(host.id))
      return isAdded
    }
    const middle = at ?? getMiddleOfView()
    const draft = entry.create(middle)
    const next = at ? null : getNextPlace(draft)
    if (next) {
      const isAdded = insertNode(draft, next)
      if (isAdded) afterFrame(() => engine?.focusNode(draft.id))
      return isAdded
    }
    const size = getExpectedSize(draft, graph.nodes, getKind(draft.type))
    // A kind lands centred on the point; an app's own item where it says.
    const corner = kindEntries.has(entry)
      ? { x: middle.x - size.width / 2, y: middle.y - size.height / 2 }
      : draft.position
    const position = at
      ? { x: Math.round(corner.x), y: Math.round(corner.y) }
      : getFree(size, {
          x: corner.x + size.width / 2,
          y: corner.y + size.height / 2,
        })
    const node = { ...draft, position }
    const isAdded = addNodes(at ? putInside([node]) : [node])
    if (isAdded) afterFrame(() => engine?.focusNode(node.id))
    return isAdded
  }

  function getMiddleOfView(): CanvasPosition {
    const size = engine?.getSize()
    if (!engine || !size) return { x: 0, y: 0 }
    const view = getVisibleRect(engine.getViewport(), size)
    return { x: view.x + view.width / 2, y: view.y + view.height / 2 }
  }

  function setLocked(isLocked: boolean) {
    const { mode, isDisabled, isLoading } = read()
    publish({
      isLocked,
      isEditable: mode === "edit" && !isLocked && !isDisabled && !isLoading,
    })
  }

  function setSelecting(isSelecting: boolean) {
    batch(() => {
      if (isSelecting) setTool(SELECT_TOOL)
      else clearSelection()
      publish({ isSelecting })
    })
  }

  // MARK: Messages

  function notify(notice: Omit<CanvasNotice, "id">) {
    publish({ notice: { id: nextMessageId(), ...notice } })
  }

  function screenToCanvas(point: CanvasPosition) {
    return engine?.screenToCanvas(point) ?? point
  }

  function load(next: Graph) {
    batch(() => {
      cancelLayout()
      gesture = null
      write(
        [
          ...graph.nodes.map(({ id }): CanvasNodeChange => ({
            id,
            type: "remove",
          })),
        ],
        graph.edges.map(({ id }) => ({ id, type: "remove" }))
      )
      write(
        next.nodes.map((item) => ({ id: item.id, type: "add", item })),
        next.edges.map((item) => ({ id: item.id, type: "add", item }))
      )
      automaticKeys.clear()
      arrangeAutomatically()
      setHistory(EMPTY_HISTORY)
      publish({ editing: null, overlay: null, draft: null })
    })
  }

  // MARK: The controller

  const api: CanvasApi = {
    getNodes: () => graph.nodes,
    getEdges: () => graph.edges,
    getNode,
    getEdge,
    getNodeName,
    getIssues,
    getKind,
    getNodeMeta,
    subscribeToNode,
    getNodeBounds,
    isContainer,
    isCollapsible,

    applyNodeChanges,
    applyEdgeChanges: (changes, options) => {
      commit([], changes, options)
    },
    commit,
    createId,
    transact,
    check: (nodeChanges, edgeChanges = []) =>
      findRefusal(nodeChanges, edgeChanges) ?? true,
    addNodes,
    insertNode,
    getPlaceBeside,
    updateNode: (id, item, options) => {
      commit([{ id, type: "update", item }], [], options)
    },
    updateNodeData: (id, data, options) => {
      commit([{ id, type: "data", data }], [], options)
    },
    updateEdge: (id, item, options) => {
      commit([], [{ id, type: "update", item }], options)
    },
    moveNodes,
    deleteElements,
    deleteSelection,
    group,
    ungroup: (id) => {
      commit(getUngroupChanges(graph.nodes, id), [])
    },
    reorder: (ids, direction) => {
      commit(getZOrderChanges(graph.nodes, ids, direction), [])
    },
    align: (alignment, ids = getSelectedNodeIds()) => {
      commit(getAlignChanges(graph.nodes, ids, alignment), [], { glide: true })
    },
    distribute: (direction, ids = getSelectedNodeIds()) => {
      commit(getDistributeChanges(graph.nodes, ids, direction), [], {
        glide: true,
      })
    },
    setNodesLocked,
    setCollapsed,
    canEdit,
    startEditing,
    stopEditing,

    validate,
    connect,
    reconnect,
    registerHandle,
    getHandles,
    getFrame: () => engine?.getFrame?.() ?? null,
    cancelGesture,
    getHandlePoint: (nodeId, kind, handleId) =>
      engine?.getHandlePoint?.(nodeId, kind, handleId) ?? null,
    getTargets: (source) => getConnectableTargets(source, getValidation()),
    getConnectionOptions: (from) => getConnectionOptions(from, getValidation()),
    getEdgeDefaults,

    select,
    selectAll: () => select({ nodeIds: graph.nodes.map(({ id }) => id) }),
    clearSelection,
    setSelecting,

    undo: () => step("undo"),
    redo: () => step("redo"),
    copy,
    cut: async () => {
      if (await copy()) deleteSelection()
    },
    paste,
    pasteInput,
    addPasteHandler: (handler) => {
      pasteHandlers.add(handler)
      return () => {
        pasteHandlers.delete(handler)
      }
    },
    acceptsFiles: () => {
      const { isEditable, kit } = read()
      return isEditable && pasteHandlers.size + kit.pasteHandlers.length > 0
    },
    addElements: pasteElements,
    duplicate,

    layout,
    cancelLayout,
    canArrange,

    fitView: (options) => engine?.fitView(options),
    zoomIn: () => engine?.zoomIn(),
    zoomOut: () => engine?.zoomOut(),
    zoomTo: (zoom) => engine?.zoomTo(zoom),
    setViewport: (viewport, options) => engine?.setViewport(viewport, options),
    getViewport: () => engine?.getViewport() ?? { x: 0, y: 0, zoom: 1 },
    subscribeToViewport: (listener) => {
      viewListeners.add(listener)
      return () => {
        viewListeners.delete(listener)
      }
    },
    getSize: () => engine?.getSize() ?? { width: 0, height: 0 },
    screenToCanvas,
    canvasToScreen: (point) => engine?.canvasToScreen?.(point) ?? point,
    focusNode,
    revealNode: (id) => engine?.revealNode?.(id),
    focus: () => engine?.focus?.(),
    getFreePosition: getFree,
    getInsets,
    getClearView,
    registerPanel: (getBox, { covers } = {}) => {
      panels.add(getBox)
      if (covers) publish({ coveredPanels: [...read().coveredPanels, covers] })
      return () => {
        panels.delete(getBox)
        if (!covers) return
        const left = [...read().coveredPanels]
        left.splice(left.indexOf(covers), 1)
        publish({ coveredPanels: left })
      }
    },
    placePanels,
    registerEngine: (next) => {
      stopWatchingView?.()
      engine = next
      stopWatchingView = next?.subscribeToViewport?.(tellView)
      tellView()
    },

    setTool,
    setToolSettings,
    getToolSettings,
    commitTool,
    updateTool,
    cancelTool,
    placeTool,

    getCommandContext,
    runCommand,
    handleKey,

    openNode,
    getOpenAction,
    openInspector,
    registerInspector,
    openConnect,
    openSearch: () => publish({ overlay: { kind: "search" } }),
    openLibrary: (entries) =>
      publish({ overlay: { kind: "library", entries } }),
    openTools: () => publish({ overlay: { kind: "tools" } }),
    openMenu: (target) => publish({ overlay: { kind: "menu", target } }),
    canInsert,
    openInsert,
    getInsertEntries,
    closeOverlay: () => publish({ overlay: null }),
    addPart,
    canShiftPart: (direction) => getShiftedPart(direction) !== null,
    movePart,
    shiftPart,
    addLibraryItem,
    setLocked,
    setDraft: (draft) => publish({ draft }),
    setHighlights: (highlights) => publish({ highlights }),

    registerKit: (kit) => {
      extraKits = [...extraKits, kit]
      refresh()
      return () => {
        extraKits = extraKits.filter((item) => item !== kit)
        refresh()
      }
    },
    toJSON: () =>
      createCanvasDocument(graph.nodes, graph.edges, engine?.getViewport()),
    fork,
    load,

    announce,
    notify,
    dismissNotice: () => publish({ notice: null }),
  }

  let readers = 0
  const reader: CanvasStore<CanvasController> = {
    get: () => store.get(),
    subscribe: (listener) => {
      const stop = store.subscribe(listener)
      let isReading = true
      readers += 1
      return () => {
        stop()
        if (isReading) readers -= 1
        isReading = false
      }
    },
  }
  const store = createTrackedStore<CanvasController>({
    ...getInitialState(),
    ...api,
    api,
    store: reader,
  })

  /** Reads the options again and tells the readers what they changed. */
  function refresh() {
    settings = { ...own }
    const owned = new Set<string>(OWNER_OPTIONS)
    for (const [key, value] of Object.entries(host))
      if (value !== undefined && !owned.has(key))
        Reflect.set(settings, key, value)
    if (own.nodes) graph = { ...graph, nodes: own.nodes }
    if (own.edges) graph = { ...graph, edges: own.edges }
    const options = readOptions()
    batch(() => {
      publish({
        ...options,
        isEditable:
          options.mode === "edit" &&
          !read().isLocked &&
          !options.isDisabled &&
          !options.isLoading,
        ...(settings.tool === undefined ? {} : { tool: settings.tool }),
      })
      publish(getRecentTools(read().tool))
      if (own.nodes || own.edges) publishGraph(graph.nodes, graph.edges)
    })
  }

  const handle: CanvasControllerHandle = {
    store: reader,
    api,
    setOptions: (options) => {
      own = options
      refresh()
    },
    setHostOptions: (options) => {
      const taken = OWNER_OPTIONS.find((key) => options[key] !== undefined)
      if (taken && isDevelopment()) throw new CanvasOwnerOptionError(taken)
      host = options
      refresh()
    },
    isRead: () => readers > 0,
  }
  controllerHandles.set(api, handle)
  return handle
}

/** A controller on its own, for tests and code outside React. */
function createCanvasController<
  TNode extends CanvasNode = CanvasNode,
  TEdgeData extends CanvasData = CanvasData,
>(
  options: CanvasControllerOptions<TNode, TEdgeData> = {}
): CanvasControllerHandle<TNode, TEdgeData> {
  // Inside, every canvas holds plain nodes; the types an app gave its own
  // come back out of the same calls it puts them into.
  return createController(
    options as unknown as CanvasControllerOptions
  ) as unknown as CanvasControllerHandle<TNode, TEdgeData>
}

export {
  isDevelopment,
  CanvasOwnerOptionError,
  createCanvasController,
  getControllerHandle,
  serializeCanvasClipboard,
  type CanvasAnnouncement,
  type CanvasApi,
  type CanvasApplyOptions,
  type CanvasClipboardPort,
  type CanvasController,
  type CanvasControllerHandle,
  type CanvasControllerOptions,
  type CanvasDeleteEvent,
  type CanvasDraft,
  type CanvasDraftMark,
  type CanvasHighlight,
  type CanvasEditing,
  type CanvasElementIds,
  type CanvasEngine,
  type CanvasMenuTarget,
  type CanvasMode,
  type CanvasIssue,
  type CanvasNotice,
  type CanvasInspectorPort,
  type CanvasOpenAction,
  type CanvasOverlayState,
  type CanvasPasteHandler,
  type CanvasPasteInput,
  type CanvasSelection,
  type CanvasState,
  type CanvasStore,
}
