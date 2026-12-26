// Every word the Canvas shows or announces, in English by default. An app
// passes its own through `labels`; a kit can name things its own way first.

import {
  type CanvasAnnouncement,
  type CanvasController,
  type CanvasNotice,
} from "./canvas-controller"
import { type CanvasNodeStatus } from "./canvas-model"
import { type CanvasConnectionIssue } from "./canvas-validation"

/** The colours a menu offers; `none` leaves the canvas's own. */
const CANVAS_COLORS = [
  "none",
  "blue",
  "teal",
  "green",
  "yellow",
  "orange",
  "red",
  "pink",
  "purple",
] as const

type CanvasColorName = (typeof CANVAS_COLORS)[number]

type CanvasLabels = {
  canvas: string
  node: string
  edge: string
  controls: string
  zoomIn: string
  zoomOut: string
  zoomReset: string
  fitView: string
  zoomMenu: string
  lock: string
  unlock: string
  undo: string
  redo: string
  minimap: string
  handle: string
  search: string
  searchPlaceholder: string
  searchEmpty: string
  connectTo: string
  connectEmpty: string
  library: string
  libraryPlaceholder: string
  /** What the library says when a search finds nothing. */
  libraryEmpty: (query: string) => string
  addNode: string
  outline: string
  issues: string
  emptyTitle: string
  emptyDescription: string
  emptyViewTitle: string
  loading: string
  errorTitle: string
  retry: string
  dismiss: string
  open: string
  rename: string
  duplicate: string
  moveUp: string
  moveDown: string
  copy: string
  cut: string
  paste: string
  selectAll: string
  delete: string
  group: string
  ungroup: string
  bringToFront: string
  sendToBack: string
  insertNode: string
  /** Over the kinds that fit on a line. */
  insertBetween: string
  /** Over the kinds that can follow, where a line was let go. */
  insertNext: string
  tidyUp: string
  arrange: string
  /** The menu a long press or a right click opens, as an action's name. */
  actions: string
  move: Record<"left" | "right" | "up" | "down", string>
  edgeShape: string
  edgeShapes: Record<"bezier" | "smoothstep" | "step" | "straight", string>
  /** The line that goes round nodes, beside `edgeShapes`. */
  edgeRouted: string
  /** Puts a line someone bent back as it was. */
  straighten: string
  status: Record<CanvasNodeStatus, string>
  issue: Record<CanvasConnectionIssue, string>
  connectFailed: string
  deleteFailed: string
  changeFailed: string
  /** Before the reason a rule gives. */
  refused: string
  leftOut: string
  /** Someone else deleted what was selected here. */
  deletedElsewhere: string
  layoutFailed: string
  align: string
  alignments: Record<
    "left" | "center" | "right" | "top" | "middle" | "bottom",
    string
  >
  distribute: string
  distributions: Record<"horizontal" | "vertical", string>
  order: string
  bringForward: string
  sendBackward: string
  lockNode: string
  unlockNode: string
  collapse: string
  expand: string
  color: string
  colors: Record<CanvasColorName, string>
  editText: string
  /** The bar over a selection, and the tools, for screen readers. */
  selectionBar: string
  tools: string
  selectTool: string
  handTool: string
  selectMode: string
  /** While selecting several by touch, before the first. */
  selectHint: string
  done: string
  more: string
  /** Opens the inspector on a phone, from the bar over the selection. */
  change: string
  cancel: string
  nodes: string
  commands: string
  arranging: string
  viewOnly: string
  nameField: string
  /** A node whose kind no kit knows. */
  unknownNode: string
  unknownNodeDescription: (type: string) => string
  /** What a collapsed group holds: "3 nodes". */
  contents: (count: number) => string
  selected: (count: number) => string
  /** "Workflow, 5 nodes, 4 connections, 2 selected" */
  summary: (counts: {
    label: string
    nodes: number
    edges: number
    selected: number
  }) => string
  /** "Connections: in from Fetch and Parse. Out to Summarize." */
  connections: (names: { incoming: string[]; outgoing: string[] }) => string
  connected: (names: { source: string; target: string }) => string
  deleted: (counts: { nodes: number; edges: number }) => string
  undone: string
  redone: string
}

// "A", "A and B", "A, B and C". Plain, because Hermes has no Intl.ListFormat.
function joinNames(names: string[]) {
  if (names.length <= 1) return names.join("")
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
}

function plural(count: number, one: string, other: string) {
  return `${count} ${count === 1 ? one : other}`
}

const CANVAS_LABELS: CanvasLabels = {
  canvas: "Canvas",
  node: "node",
  edge: "connection",
  controls: "Canvas controls",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  zoomReset: "Zoom to 100%",
  fitView: "Fit to screen",
  zoomMenu: "Zoom",
  lock: "Lock canvas",
  unlock: "Unlock canvas",
  undo: "Undo",
  redo: "Redo",
  minimap: "Mini map",
  handle: "Connection point",
  search: "Find a node",
  searchPlaceholder: "Find a node or a command…",
  searchEmpty: "Nothing found.",
  connectTo: "Connect to…",
  connectEmpty: "Nothing can connect here.",
  library: "Add a node",
  libraryPlaceholder: "Search nodes…",
  libraryEmpty: (query) => `Nothing called “${query}”. Try a shorter word.`,
  addNode: "Add node…",
  outline: "Outline",
  issues: "Issues",
  emptyTitle: "Add your first node",
  emptyDescription: "Pick one from the library to start the flow.",
  emptyViewTitle: "Nothing here yet",
  loading: "Loading the canvas…",
  errorTitle: "The canvas couldn't load",
  retry: "Retry",
  dismiss: "Dismiss",
  open: "Open",
  rename: "Rename…",
  duplicate: "Duplicate",
  moveUp: "Move up",
  moveDown: "Move down",
  copy: "Copy",
  cut: "Cut",
  paste: "Paste",
  selectAll: "Select all",
  delete: "Delete",
  group: "Group",
  ungroup: "Ungroup",
  bringToFront: "Bring to front",
  sendToBack: "Send to back",
  insertNode: "Insert node…",
  insertBetween: "What fits here?",
  insertNext: "What comes next?",
  tidyUp: "Tidy up",
  arrange: "Arrange",
  actions: "Actions",
  move: {
    left: "Move left",
    right: "Move right",
    up: "Move up",
    down: "Move down",
  },
  edgeShape: "Line style",
  edgeShapes: {
    bezier: "Curved",
    smoothstep: "Rounded steps",
    step: "Steps",
    straight: "Straight",
  },
  edgeRouted: "Around nodes",
  straighten: "Remove bends",
  status: {
    idle: "Idle",
    running: "Running",
    success: "Done",
    warning: "Needs attention",
    error: "Failed",
    skipped: "Skipped",
  },
  issue: {
    "self-loop": "A node can't connect to itself",
    duplicate: "These are already connected",
    cycle: "This would make a loop",
    "type-mismatch": "These points take different kinds of data",
    "handle-full": "This point takes no more connections",
    "not-connectable": "This node doesn't take connections",
    rule: "This connection isn't allowed",
  },
  connectFailed: "Couldn't connect",
  deleteFailed: "Couldn't delete",
  changeFailed: "Couldn't save the change",
  refused: "That isn't allowed here",
  leftOut: "Some of it was left out",
  deletedElsewhere: "No longer on the canvas",
  layoutFailed: "Couldn't arrange the canvas",
  align: "Align",
  alignments: {
    left: "Align left",
    center: "Align centers",
    right: "Align right",
    top: "Align top",
    middle: "Align middles",
    bottom: "Align bottom",
  },
  distribute: "Distribute",
  distributions: {
    horizontal: "Space evenly across",
    vertical: "Space evenly down",
  },
  order: "Order",
  bringForward: "Bring forward",
  sendBackward: "Send backward",
  lockNode: "Lock",
  unlockNode: "Unlock",
  collapse: "Collapse",
  expand: "Expand",
  color: "Color",
  colors: {
    none: "No color",
    blue: "Blue",
    teal: "Teal",
    green: "Green",
    yellow: "Yellow",
    orange: "Orange",
    red: "Red",
    pink: "Pink",
    purple: "Purple",
  },
  editText: "Edit text",
  selectionBar: "Selection",
  tools: "Tools",
  selectTool: "Select",
  handTool: "Hand",
  selectMode: "Select several",
  selectHint: "Tap what you want to select",
  done: "Done",
  more: "More",
  change: "Change",
  cancel: "Cancel",
  nodes: "Nodes",
  commands: "Commands",
  arranging: "Arranging…",
  viewOnly: "View only",
  nameField: "Name",
  unknownNode: "Unknown kind",
  unknownNodeDescription: (type) =>
    `This canvas doesn't know "${type}". It's kept as it is.`,
  contents: (count) => plural(count, "node", "nodes"),
  selected: (count) => `${count} selected`,
  summary: ({ label, nodes, edges, selected }) =>
    [
      label,
      plural(nodes, "node", "nodes"),
      plural(edges, "connection", "connections"),
      selected > 0 ? `${selected} selected` : null,
    ]
      .filter(Boolean)
      .join(", "),
  connections: ({ incoming, outgoing }) =>
    [
      incoming.length > 0 ? `In from ${joinNames(incoming)}.` : null,
      outgoing.length > 0 ? `Out to ${joinNames(outgoing)}.` : null,
    ]
      .filter(Boolean)
      .join(" ") || "Not connected.",
  connected: ({ source, target }) => `Connected ${source} to ${target}`,
  deleted: ({ nodes, edges }) =>
    `Deleted ${[
      nodes > 0 ? plural(nodes, "node", "nodes") : null,
      edges > 0 ? plural(edges, "connection", "connections") : null,
    ]
      .filter(Boolean)
      .join(" and ")}`,
  undone: "Undone",
  redone: "Redone",
}

/** What a screen reader is told about a change. */
function getAnnouncementText(
  announcement: CanvasAnnouncement,
  { api, labels }: Pick<CanvasController, "api" | "labels">
) {
  switch (announcement.kind) {
    case "connected":
      return labels.connected({
        source: api.getNodeName(announcement.source),
        target: api.getNodeName(announcement.target),
      })
    case "deleted":
      return labels.deleted(announcement)
    case "undone":
      return labels.undone
    case "redone":
      return labels.redone
    case "said":
      return announcement.text
  }
}

const NOTICES = {
  "connect-failed": { title: "connectFailed", type: "error" },
  "delete-failed": { title: "deleteFailed", type: "error" },
  "change-failed": { title: "changeFailed", type: "error" },
  "layout-failed": { title: "layoutFailed", type: "error" },
  refused: { title: "refused", type: "error" },
  "left-out": { title: "leftOut", type: "warning" },
  "deleted-elsewhere": { title: "deletedElsewhere", type: "info" },
} as const satisfies Record<
  CanvasNotice["kind"],
  { title: keyof CanvasLabels; type: string }
>

/** What a toast says about something that went wrong. */
function getNoticeText(
  { kind, message, error }: CanvasNotice,
  labels: CanvasLabels
) {
  const { title, type } = NOTICES[kind]
  return {
    title: labels[title],
    description:
      message ?? (error instanceof Error ? error.message : undefined),
    type,
  }
}

export {
  CANVAS_COLORS,
  CANVAS_LABELS,
  getAnnouncementText,
  getNoticeText,
  joinNames,
  type CanvasColorName,
  type CanvasLabels,
}
