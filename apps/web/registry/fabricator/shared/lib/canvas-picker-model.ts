// What the Canvas's menus, lists and bars hold: the nodes and commands a search
// finds, what a node can connect to, what fits on a line, what there is to add,
// the tools, and the groups of a menu. How each one is drawn is the platform's:
// it hands over `getIcon` and gets back rows ready to show.
import type * as React from "react"

import {
  type CanvasCommandSurface,
  type CanvasCommandTarget,
  type CanvasCommandView,
  findCommand,
  flattenCommands,
  getCommandView,
  getSurfaceCommands,
  groupCommands,
} from "./canvas-command-model"
import {
  type CanvasController,
  type CanvasMenuTarget,
  type CanvasOverlayState,
} from "./canvas-controller"
import { type CanvasLibraryEntry } from "./canvas-kit-model"
import {
  type CanvasHandleSpec,
  type CanvasNode,
  type CanvasPosition,
  getReadingOrder,
} from "./canvas-model"
import { type CanvasToolbarItem, getToolbarItems } from "./canvas-tool-model"

/** The icon of a command or a tool: its own, else the canvas's for its id. */
type GetCanvasIcon = (source: {
  id: string
  icon?: React.ReactNode
  color?: string
}) => React.ReactNode

function afterFrame(run: () => void) {
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(run)
  else setTimeout(run, 0)
}

/** Selects a node and goes to it. */
function goToNode({ api }: Pick<CanvasController, "api">, id: string) {
  api.select({ nodeIds: [id] })
  api.focusNode(id)
}

/** Commands by id, in the order asked for, without the ones that are gone. */
function getCommands(
  { api, commands }: Pick<CanvasController, "api" | "commands">,
  ids: readonly string[]
): CanvasCommandView[] {
  const context = api.getCommandContext()
  return ids.flatMap((id) => {
    const command = findCommand(commands, id, context)
    return (command && getCommandView(command, context)) ?? []
  })
}

// MARK: The library

/** Entries under their headings, in the order the headings first come up. */
function groupEntries(entries: readonly CanvasLibraryEntry[]) {
  const groups = new Map<string, CanvasLibraryEntry[]>()
  for (const entry of entries) {
    const group = groups.get(entry.group ?? "")
    if (group) group.push(entry)
    else groups.set(entry.group ?? "", [entry])
  }
  return [...groups].map(([label, items]) => ({ label, items }))
}

/** Entries with every word typed somewhere in what they say about themselves. */
function findEntries(entries: readonly CanvasLibraryEntry[], query: string) {
  const words = query.toLowerCase().split(/\s+/)
  return entries.filter(({ label, description, group, keywords = [] }) => {
    const text = [label, description, group, ...keywords]
      .join(" ")
      .toLowerCase()
    return words.every((word) => text.includes(word))
  })
}

/** Kinds an empty canvas offers first: the ones its kit names, else the first few. */
const FIRST_KINDS = 3

function getFirstEntries({
  kit,
  library,
}: Pick<CanvasController, "kit" | "library">): CanvasLibraryEntry[] {
  const { empty } = kit
  // Without a word from a kit it's one invitation, not a menu.
  if (!empty) return library.slice(0, 1)
  const kinds = empty.kinds
  if (!kinds) return library.slice(0, FIRST_KINDS)
  return kinds
    .flatMap((kind) => library.find(({ id }) => id === kind) ?? [])
    .slice(0, FIRST_KINDS)
}

// MARK: Menus

/** The data every menu in the library is drawn from. */
type CanvasMenuItem =
  | {
      type?: "item"
      id: string
      label: string
      icon?: React.ReactNode
      shortcut?: string
      variant?: "default" | "destructive"
      isDisabled?: boolean
      onSelect: () => void
    }
  | {
      type: "check"
      id: string
      label: string
      icon?: React.ReactNode
      isChecked: boolean
      isDisabled?: boolean
      onSelect: () => void
    }
  | {
      type: "submenu"
      id: string
      label: string
      icon?: React.ReactNode
      groups: readonly CanvasMenuGroup[]
    }

type CanvasMenuGroup = {
  id: string
  label?: string
  items: readonly CanvasMenuItem[]
}

type CanvasMenuOptions = {
  run: (id: string) => void
  getIcon: GetCanvasIcon
  /** How a shortcut reads on this keyboard; none are shown without it. */
  format?: (shortcut: string) => string
}

function getMenuItem(
  view: CanvasCommandView,
  options: CanvasMenuOptions
): CanvasMenuItem {
  const { id, label, items, canRun, shortcut } = view
  const icon = options.getIcon(view)
  if (items)
    return {
      type: "submenu",
      id,
      label,
      icon,
      groups: getMenuGroups(items, options),
    }
  const onSelect = () => options.run(id)
  if (view.isToggle)
    return {
      type: "check",
      id,
      label,
      icon,
      isChecked: view.isActive,
      isDisabled: !canRun,
      onSelect,
    }
  return {
    id,
    label,
    icon,
    shortcut: shortcut ? options.format?.(shortcut) : undefined,
    variant: view.variant,
    isDisabled: !canRun,
    onSelect,
  }
}

/** Commands as the groups of a menu. */
function getMenuGroups(
  views: readonly CanvasCommandView[],
  options: CanvasMenuOptions
): CanvasMenuGroup[] {
  return groupCommands(views).map(({ id, items }) => ({
    id,
    items: items.map((view) => getMenuItem(view, options)),
  }))
}

const MENU_SURFACES: Record<CanvasMenuTarget["kind"], CanvasCommandSurface> = {
  pane: "pane-menu",
  edge: "edge-menu",
  node: "node-menu",
  selection: "node-menu",
}

function getCommandTarget(
  target: CanvasMenuTarget
): CanvasCommandTarget | null {
  if (target.kind === "pane") return { kind: "pane", at: target.at }
  if (target.kind === "selection") return null
  return { kind: target.kind, id: target.id }
}

/** What the menu is about, for screen readers. */
function getMenuLabel(
  { api, labels, selection }: CanvasController,
  target: CanvasMenuTarget
) {
  if (target.kind === "node") return api.getNodeName(target.id)
  if (target.kind === "edge") return labels.edge
  if (target.kind === "selection")
    return labels.selected(selection.nodeIds.length + selection.edgeIds.length)
  return labels.canvas
}

/** Kinds the menu of an empty spot lists before the rest go to the library. */
const MENU_LIBRARY_SIZE = 8

/** What an empty spot can hold, landing right there. */
function getLibraryGroup(
  { api, library, labels, isEditable }: CanvasController,
  target: CanvasMenuTarget,
  getIcon: GetCanvasIcon
): CanvasMenuGroup[] {
  if (target.kind !== "pane" || !isEditable || library.length === 0) return []
  const items: CanvasMenuItem[] = library
    .slice(0, MENU_LIBRARY_SIZE)
    .map((entry) => ({
      id: `add-${entry.id}`,
      label: entry.label,
      icon: entry.icon ?? getIcon({ id: "add" }),
      onSelect: () => api.addLibraryItem(entry, target.at),
    }))
  if (library.length > MENU_LIBRARY_SIZE)
    items.push({
      id: "add",
      label: labels.addNode,
      icon: getIcon({ id: "add" }),
      onSelect: () => api.openLibrary(),
    })
  return [{ id: "library", items }]
}

/** The menu of whatever was pressed: its name and everything in it. */
function getTargetMenu(
  canvas: CanvasController,
  target: CanvasMenuTarget,
  options: Omit<CanvasMenuOptions, "run">
): { label: string; groups: CanvasMenuGroup[] } {
  const { api, commands } = canvas
  const at = getCommandTarget(target)
  const views = getSurfaceCommands(
    commands,
    MENU_SURFACES[target.kind],
    api.getCommandContext(at)
  )
  return {
    label: getMenuLabel(canvas, target),
    groups: [
      ...getLibraryGroup(canvas, target, options.getIcon),
      ...getMenuGroups(views, {
        ...options,
        run: (id) => api.runCommand(id, at),
      }),
    ],
  }
}

// MARK: Lists

type CanvasPickerItem = {
  id: string
  label: string
  icon?: React.ReactNode
  color?: CanvasNode["color"]
  /** Muted, after the label: a node's kind, the port a line would join. */
  detail?: string
  shortcut?: string
  keywords?: readonly string[]
  isChecked?: boolean
  /** Why it can't be picked. */
  refusal?: string
  onSelect: () => void
}

type CanvasPickerGroup = {
  id: string
  label?: string
  items: readonly CanvasPickerItem[]
}

type CanvasPicker = {
  title: string
  placeholder: string
  empty: string
  groups: readonly CanvasPickerGroup[]
  /** Where it opens on a screen with the room, in the window's pixels. */
  point?: CanvasPosition | null
  /** Rows on tiles, for things to add rather than things to run. */
  hasTiles?: boolean
}

type CanvasPickerOverlay = Exclude<CanvasOverlayState, { kind: "menu" }>

type CanvasPickerOptions = {
  getIcon: GetCanvasIcon
  /** The middle of a line on screen, where the picker for it opens. */
  getEdgePoint?: (edgeId: string) => CanvasPosition | null | undefined
}

function getSearch(
  canvas: CanvasController,
  { getIcon }: CanvasPickerOptions
): CanvasPicker {
  const { api, commands, kit, labels, nodes } = canvas
  const views = flattenCommands(
    getSurfaceCommands(commands, "search", api.getCommandContext())
  )
  return {
    title: labels.search,
    placeholder: labels.searchPlaceholder,
    empty: labels.searchEmpty,
    groups: [
      {
        id: "nodes",
        label: labels.nodes,
        items: getReadingOrder(nodes).map((node) => {
          const definition = kit.nodes.get(node.type ?? "default")
          const label = api.getNodeName(node.id)
          const kind = definition?.label ?? node.type
          return {
            id: node.id,
            label,
            icon: definition?.icon,
            detail: kind === label || kind === "default" ? undefined : kind,
            onSelect: () => goToNode(canvas, node.id),
          }
        }),
      },
      {
        id: "commands",
        label: labels.commands,
        items: views
          .filter(({ canRun }) => canRun)
          .map((view) => ({
            id: view.id,
            label: view.label,
            icon: getIcon(view),
            shortcut: view.shortcut,
            onSelect: () => api.runCommand(view.id),
          })),
      },
    ],
  }
}

/** One item for each handle a line from `from` could reach, and the rest with why not. */
function getConnectItems(
  { api, labels }: CanvasController,
  from: CanvasHandleSpec
): CanvasPickerItem[] {
  return api.getConnectionOptions(from).flatMap(({ handle, result }) => {
    // Saying a node can't join itself on every list helps nobody.
    if (!result.isValid && result.issue === "self-loop") return []
    const [source, target] =
      from.kind === "source" ? [from, handle] : [handle, from]
    return {
      id: `${handle.nodeId}:${handle.id ?? ""}`,
      label: api.getNodeName(handle.nodeId),
      detail: handle.label,
      refusal: result.isValid
        ? undefined
        : (result.message ?? labels.issue[result.issue]),
      onSelect: () => {
        api.connect({
          source: source.nodeId,
          sourceHandle: source.id,
          target: target.nodeId,
          targetHandle: target.id,
        })
        afterFrame(() => api.focusNode(from.nodeId))
      },
    }
  })
}

function getConnect(canvas: CanvasController, nodeId: string): CanvasPicker {
  const { api, labels } = canvas
  const handles = api.getHandles(nodeId)
  const sources = handles.filter(({ kind }) => kind === "source")
  // The last step of a flow has nothing going out, and can still be joined.
  const ends = sources.length > 0 ? sources : handles
  return {
    title: `${api.getNodeName(nodeId)}: ${labels.connectTo}`,
    placeholder: labels.connectTo,
    empty: labels.connectEmpty,
    groups: ends.map((from) => ({
      id: `${from.kind}:${from.id ?? ""}`,
      label:
        from.label ?? (ends.length > 1 ? (from.id ?? undefined) : undefined),
      items: getConnectItems(canvas, from),
    })),
  }
}

function getEntryGroups(
  entries: readonly CanvasLibraryEntry[],
  onSelect: (entry: CanvasLibraryEntry) => void
): CanvasPickerGroup[] {
  return groupEntries(entries).map(({ label, items }) => ({
    id: label,
    label: label || undefined,
    items: items.map((entry) => ({
      id: entry.id,
      label: entry.label,
      icon: entry.icon,
      color: entry.color,
      detail: entry.description,
      keywords: entry.keywords,
      onSelect: () => onSelect(entry),
    })),
  }))
}

function getInsert(
  { api, labels }: CanvasController,
  { place, point }: Extract<CanvasOverlayState, { kind: "insert" }>,
  { getEdgePoint }: CanvasPickerOptions
): CanvasPicker {
  const isBetween = "edgeId" in place
  return {
    title: isBetween ? labels.insertBetween : labels.insertNext,
    placeholder: labels.libraryPlaceholder,
    empty: labels.searchEmpty,
    point: point ?? (isBetween ? getEdgePoint?.(place.edgeId) : null),
    hasTiles: true,
    groups: getEntryGroups(api.getInsertEntries(place), (entry) => {
      const node = entry.create({ x: 0, y: 0 })
      if (api.insertNode(node, place)) afterFrame(() => api.focusNode(node.id))
    }),
  }
}

function getLibrary(
  { api, labels, library }: CanvasController,
  entries = library
): CanvasPicker {
  return {
    title: labels.library,
    placeholder: labels.libraryPlaceholder,
    empty: labels.searchEmpty,
    hasTiles: true,
    groups: getEntryGroups(entries, (entry) => api.addLibraryItem(entry)),
  }
}

/** The tools for a phone. Strokes want a pen or a wider screen. */
function getTools(
  canvas: CanvasController,
  { getIcon }: CanvasPickerOptions
): CanvasPicker {
  const { api, labels, tool: current } = canvas
  const items = getToolbarItems(canvas).flatMap((item) => {
    if (item.kind !== "tool" || item.tool.gesture === "stroke") return []
    const { tool, group } = item
    return {
      id: tool.id,
      label: group.length > 1 && tool.group ? tool.group : tool.label,
      icon: getIcon(tool),
      isChecked: tool.id === current,
      onSelect: () => {
        api.setTool(tool.id)
        afterFrame(() => api.focus())
      },
    }
  })
  return {
    title: labels.tools,
    placeholder: labels.tools,
    empty: labels.searchEmpty,
    hasTiles: true,
    groups: [{ id: "tools", items }],
  }
}

/** The list the canvas was asked for, as it reads now. */
function getCanvasPicker(
  canvas: CanvasController,
  overlay: CanvasPickerOverlay,
  options: CanvasPickerOptions
): CanvasPicker {
  switch (overlay.kind) {
    case "search":
      return getSearch(canvas, options)
    case "connect":
      return getConnect(canvas, overlay.nodeId)
    case "insert":
      return getInsert(canvas, overlay, options)
    case "library":
      return getLibrary(canvas, overlay.entries)
    case "tools":
      return getTools(canvas, options)
  }
}

/**
 * How well a row matches: by its words and never its id, since names repeat
 * and ids don't.
 */
function scorePickerRow(
  _value: string,
  search: string,
  keywords: readonly string[] = []
) {
  const text = keywords.join(" ").toLowerCase()
  const query = search.trim().toLowerCase()
  if (!query) return 1
  if (text.startsWith(query)) return 1
  const words = query.split(/\s+/)
  if (!words.every((word) => text.includes(word))) return 0
  return words.every((word) => ` ${text}`.includes(` ${word}`)) ? 0.8 : 0.5
}

/** What a row is searched by. */
function getPickerWords({ label, detail, keywords = [] }: CanvasPickerItem) {
  return [label, detail, ...keywords].flatMap((word) => (word ? [word] : []))
}

// MARK: Bars

type CanvasToolbarRun =
  | { kind: "tools"; items: Extract<CanvasToolbarItem, { kind: "tool" }>[] }
  | { kind: "commands"; items: CanvasCommandView[] }
  | { kind: "separator" }

/** Tools beside each other share a group, and a line needs something each side. */
function getToolbarRuns(
  items: readonly CanvasToolbarItem[],
  views: readonly CanvasCommandView[]
): CanvasToolbarRun[] {
  const runs: CanvasToolbarRun[] = []
  for (const item of items) {
    const last = runs[runs.length - 1]
    if (item.kind === "separator") {
      if (last && last.kind !== "separator") runs.push(item)
    } else if (item.kind === "tool") {
      if (last?.kind === "tools") last.items.push(item)
      else runs.push({ kind: "tools", items: [item] })
    } else {
      const view = views.find(({ id }) => id === item.id)
      if (!view) continue
      if (last?.kind === "commands") last.items.push(view)
      else runs.push({ kind: "commands", items: [view] })
    }
  }
  if (runs[runs.length - 1]?.kind === "separator") runs.pop()
  return runs
}

/** Changes when any of these commands would read differently. */
function getViewsKey(views: readonly CanvasCommandView[]): string {
  return JSON.stringify(
    views.map(({ icon: _icon, items, ...view }) => [
      view,
      items ? getViewsKey(items) : "",
    ])
  )
}

export {
  findEntries,
  getCanvasPicker,
  getCommands,
  getFirstEntries,
  getMenuGroups,
  getPickerWords,
  getTargetMenu,
  getToolbarRuns,
  getViewsKey,
  goToNode,
  groupEntries,
  scorePickerRow,
  type CanvasMenuGroup,
  type CanvasMenuItem,
  type CanvasPicker,
  type CanvasPickerItem,
  type CanvasPickerOverlay,
  type CanvasToolbarRun,
  type GetCanvasIcon,
}
