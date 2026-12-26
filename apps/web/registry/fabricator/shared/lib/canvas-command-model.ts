// Commands: everything a person can ask of the canvas, as data. Menus, keys,
// the selection bar, toolbars, search and agents all read this one list, so
// a command an app adds or removes is added or removed everywhere, on every
// platform. Icons are the platform's, by command id.

import { type ReactNode } from "react"

import { type CanvasAlignment, type CanvasDistribution } from "./canvas-arrange"
import { type CanvasApi, type CanvasState } from "./canvas-controller"
import { CANVAS_COLORS, type CanvasLabels } from "./canvas-labels"
import {
  type CanvasEdge,
  type CanvasNode,
  type CanvasPosition,
  type CanvasZOrder,
} from "./canvas-model"

type CanvasCommandSurface =
  | "node-menu"
  | "edge-menu"
  | "pane-menu"
  | "selection-bar"
  | "toolbar"
  | "search"

/** What a menu opened on, or what has focus when a key runs a command. */
type CanvasCommandTarget =
  | { kind: "node"; id: string }
  | { kind: "edge"; id: string }
  | { kind: "pane"; at: CanvasPosition }

type CanvasCommandContext = {
  api: CanvasApi
  state: CanvasState
  labels: CanvasLabels
  /** The canvas can be changed: edit mode, not locked, loaded. */
  isEditable: boolean
  /** The selected nodes and connections. */
  nodes: readonly CanvasNode[]
  edges: readonly CanvasEdge[]
  target: CanvasCommandTarget | null
  /** What offers it; unset for a key, a button of the app's or an agent. */
  surface?: CanvasCommandSurface
}

type CanvasCommand = {
  id: string
  label: string | { from(context: CanvasCommandContext): string }["from"]
  icon?: ReactNode
  /** Shows as a dot of this colour in place of an icon. */
  color?: CanvasNode["color"]
  /**
   * "mod+shift+g", or several that do the same; the first one shows. `mod` is
   * ⌘ on Apple devices and Ctrl elsewhere.
   */
  shortcut?: string | readonly string[]
  keywords?: readonly string[]
  /** Commands of one group sit together, with a line around them. */
  group?: string
  /** Where it's offered; search alone when unset. */
  surfaces?: readonly CanvasCommandSurface[]
  /**
   * The kinds of node it's for. It shows while only those are selected, and
   * its shortcut comes before the canvas's own for them.
   */
  kinds?: readonly string[]
  /**
   * Whether it's offered while something inside a node is selected, such as a
   * table's row: `false` for what's about the whole node, `"only"` for what's
   * about the part.
   */
  parts?: boolean | "only"
  variant?: "default" | "destructive"
  /** `any` also works on a canvas people can only view. */
  mode?: "edit" | "any"
  /** On, for one that switches something. */
  isActive?(context: CanvasCommandContext): boolean
  /** Whether it has anything to do with what's selected; hidden when not. */
  isShown?(context: CanvasCommandContext): boolean
  /** Whether it works right now; off when not. */
  canRun?(context: CanvasCommandContext): boolean
  run?(context: CanvasCommandContext): unknown
  /** A menu of further commands instead of one action. */
  items?:
    | readonly CanvasCommand[]
    | {
        from(context: CanvasCommandContext): readonly CanvasCommand[]
      }["from"]
  /** Its items stand side by side in a bar with the room, instead of in a menu. */
  isInline?: boolean
}

function defineCanvasCommand(command: CanvasCommand): CanvasCommand {
  return command
}

// MARK: Shortcuts

type CanvasKeyPress = {
  key: string
  code?: string
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
}

type ParsedShortcut = {
  key: string
  isMod: boolean
  isMeta: boolean
  isCtrl: boolean
  isAlt: boolean
  isShift: boolean
}

/** Names for keys that can't be written between two plus signs, or read badly. */
const KEY_NAMES: Record<string, string> = {
  plus: "+",
  minus: "-",
  equal: "=",
  slash: "/",
  space: " ",
  enter: "Enter",
  escape: "Escape",
  delete: "Delete",
  backspace: "Backspace",
  tab: "Tab",
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
}

const SYMBOL_CODES: Record<string, string> = {
  "[": "BracketLeft",
  "]": "BracketRight",
  "/": "Slash",
  ",": "Comma",
  ".": "Period",
  ";": "Semicolon",
  "'": "Quote",
  "\\": "Backslash",
}

function parseShortcut(shortcut: string): ParsedShortcut {
  const parts = shortcut.split("+").map((part) => part.trim())
  const last = parts.pop() ?? ""
  const modifiers = new Set(parts.map((part) => part.toLowerCase()))
  const name = last.toLowerCase()
  return {
    key: KEY_NAMES[name] ?? (last.length === 1 ? name : last),
    isMod: modifiers.has("mod"),
    isMeta: modifiers.has("cmd") || modifiers.has("meta"),
    isCtrl: modifiers.has("ctrl"),
    isAlt: modifiers.has("alt"),
    isShift: modifiers.has("shift"),
  }
}

function isLatinLetter(key: string) {
  return /^[a-z]$/i.test(key)
}

/** Whether a key press is `shortcut`, on any keyboard layout. */
function matchCanvasShortcut(
  press: CanvasKeyPress,
  shortcut: string,
  { isMac }: { isMac: boolean }
): boolean {
  const wanted = parseShortcut(shortcut)
  const isMeta = wanted.isMeta || (wanted.isMod && isMac)
  const isCtrl = wanted.isCtrl || (wanted.isMod && !isMac)
  if (
    press.metaKey !== isMeta ||
    press.ctrlKey !== isCtrl ||
    press.altKey !== wanted.isAlt
  )
    return false
  const { key } = wanted
  if (isLatinLetter(key)) {
    if (press.shiftKey !== wanted.isShift) return false
    // The letter the layout types; its place on the keyboard where the layout
    // types none (Cyrillic, or Option on a Mac).
    return isLatinLetter(press.key)
      ? press.key.toLowerCase() === key
      : press.code === `Key${key.toUpperCase()}`
  }
  if (/^[0-9]$/.test(key)) {
    if (press.shiftKey !== wanted.isShift) return false
    return press.key === key || press.code === `Digit${key}`
  }
  if (key.length === 1) {
    // A symbol some layouts type with Shift is the symbol either way.
    if (press.key === key) return true
    const code = SYMBOL_CODES[key]
    return (
      code !== undefined &&
      press.code === code &&
      press.shiftKey === wanted.isShift
    )
  }
  return press.shiftKey === wanted.isShift && press.key === key
}

const APPLE_KEYS: Record<string, string> = {
  Enter: "↵",
  Escape: "esc",
  Delete: "⌦",
  Backspace: "⌫",
  Tab: "⇥",
  " ": "Space",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  "-": "−",
}

/** A shortcut as people read it: ⇧⌘G on Apple devices, Ctrl+Shift+G elsewhere. */
function formatCanvasShortcut(
  shortcut: string,
  { isMac }: { isMac: boolean }
): string {
  const { key, ...wanted } = parseShortcut(shortcut)
  const name = APPLE_KEYS[key] ?? key.toUpperCase()
  if (isMac) {
    return [
      wanted.isCtrl ? "⌃" : "",
      wanted.isAlt ? "⌥" : "",
      wanted.isShift ? "⇧" : "",
      wanted.isMod || wanted.isMeta ? "⌘" : "",
      name,
    ].join("")
  }
  // Shift and a digit reads as one key on every keyboard.
  if (wanted.isShift && !wanted.isMod && !wanted.isAlt && /^[0-9]$/.test(key))
    return `⇧${key}`
  return [
    wanted.isMod || wanted.isCtrl ? "Ctrl" : "",
    wanted.isMeta ? "Win" : "",
    wanted.isAlt ? "Alt" : "",
    wanted.isShift ? "Shift" : "",
    name,
  ]
    .filter(Boolean)
    .join("+")
}

/** A name with its key, for a tooltip: "Shapes · R". */
function getShortcutTip(
  label: string,
  shortcut: string | undefined,
  format: (shortcut: string) => string
) {
  return shortcut ? `${label} · ${format(shortcut)}` : label
}

/** A shortcut as `aria-keyshortcuts` takes it. */
function getAriaShortcut(shortcut: string, { isMac }: { isMac: boolean }) {
  const { key, ...wanted } = parseShortcut(shortcut)
  return [
    wanted.isCtrl || (wanted.isMod && !isMac) ? "Control" : "",
    wanted.isMeta || (wanted.isMod && isMac) ? "Meta" : "",
    wanted.isAlt ? "Alt" : "",
    wanted.isShift ? "Shift" : "",
    key === " " ? "Space" : key.length === 1 ? key.toUpperCase() : key,
  ]
    .filter(Boolean)
    .join("+")
}

function getShortcuts({
  shortcut,
}: {
  shortcut?: string | readonly string[]
}): readonly string[] {
  if (shortcut === undefined) return []
  return typeof shortcut === "string" ? [shortcut] : shortcut
}

/** One way to write each shortcut, so two spellings of one still clash. */
function getShortcutKey(shortcut: string) {
  const { key, ...wanted } = parseShortcut(shortcut)
  return JSON.stringify([
    key,
    wanted.isMod || wanted.isMeta,
    wanted.isCtrl,
    wanted.isAlt,
    wanted.isShift,
  ])
}

class CanvasShortcutError extends Error {
  constructor(shortcut: string, first: string, second: string) {
    super(
      `"${first}" and "${second}" both use the shortcut "${shortcut}". Change one, or remove it with the canvas's \`commands\`.`
    )
    this.name = "CanvasShortcutError"
  }
}

type ShortcutOwner = {
  id: string
  shortcut?: string | readonly string[]
  kinds?: readonly string[]
}

/** Whether two would answer the same key at once: for the same kinds, or for any. */
function isSameScope(a: ShortcutOwner, b: ShortcutOwner) {
  if (!a.kinds || !b.kinds) return a.kinds === b.kinds
  return a.kinds.some((kind) => b.kinds?.includes(kind))
}

/** Throws when two commands or tools ask for the same key. */
function checkCanvasShortcuts(items: readonly ShortcutOwner[]) {
  const owners = new Map<string, ShortcutOwner[]>()
  for (const item of items) {
    for (const shortcut of getShortcuts(item)) {
      const key = getShortcutKey(shortcut)
      const known = owners.get(key) ?? []
      const other = known.find(
        (owner) => owner.id !== item.id && isSameScope(owner, item)
      )
      if (other) throw new CanvasShortcutError(shortcut, other.id, item.id)
      owners.set(key, [...known, item])
    }
  }
}

// MARK: Reading a command

/** A command as a surface shows it. */
type CanvasCommandView = {
  id: string
  label: string
  icon?: ReactNode
  color?: CanvasNode["color"]
  shortcut?: string
  group: string
  variant: "default" | "destructive"
  isActive: boolean
  /** Whether it switches something, so its state is worth saying. */
  isToggle: boolean
  canRun: boolean
  isInline: boolean
  items?: readonly CanvasCommandView[]
}

function getCommandLabel(
  command: CanvasCommand,
  context: CanvasCommandContext
): string {
  return typeof command.label === "function"
    ? command.label(context)
    : command.label
}

function getCommandItems(
  command: CanvasCommand,
  context: CanvasCommandContext
): readonly CanvasCommand[] {
  if (!command.items) return []
  return typeof command.items === "function"
    ? command.items(context)
    : command.items
}

/** Whether what's selected is what the command is for. */
function isInScope(
  { kinds }: CanvasCommand,
  { nodes, target, api }: CanvasCommandContext
) {
  if (!kinds) return true
  const focused = target?.kind === "node" ? api.getNode(target.id) : undefined
  const subjects = nodes.length > 0 ? nodes : focused ? [focused] : []
  return (
    subjects.length > 0 &&
    subjects.every((node) => kinds.includes(node.type ?? "default"))
  )
}

function canRunCommand(command: CanvasCommand, context: CanvasCommandContext) {
  if (!context.isEditable && command.mode !== "any") return false
  return command.canRun?.(context) ?? true
}

/** Whether a command, and so everything in its menu, is for what's selected. */
function isOffered(command: CanvasCommand, context: CanvasCommandContext) {
  const isPart = context.state.selection.inner !== undefined
  if (isPart ? command.parts === false : command.parts === "only") return false
  return isInScope(command, context) && command.isShown?.(context) !== false
}

/** How a command shows right now; null when it doesn't. */
function getCommandView(
  command: CanvasCommand,
  context: CanvasCommandContext
): CanvasCommandView | null {
  if (!isOffered(command, context)) return null
  const items = command.items
    ? getCommandItems(command, context).flatMap(
        (item) => getCommandView(item, context) ?? []
      )
    : undefined
  if (items && items.length === 0) return null
  return {
    id: command.id,
    label: getCommandLabel(command, context),
    icon: command.icon,
    ...(command.color ? { color: command.color } : {}),
    shortcut: getShortcuts(command)[0],
    group: command.group ?? "",
    variant: command.variant ?? "default",
    isActive: command.isActive?.(context) ?? false,
    isToggle: command.isActive !== undefined,
    canRun: items
      ? items.some((item) => item.canRun)
      : canRunCommand(command, context),
    isInline: command.isInline ?? false,
    ...(items ? { items } : {}),
  }
}

/** The commands a surface offers, as it shows them. */
function getSurfaceCommands(
  commands: readonly CanvasCommand[],
  surface: CanvasCommandSurface,
  context: CanvasCommandContext
): CanvasCommandView[] {
  const offered = { ...context, surface }
  return commands
    .filter((command) =>
      surface === "search"
        ? command.surfaces === undefined || command.surfaces.includes("search")
        : command.surfaces?.includes(surface)
    )
    .flatMap((command) => getCommandView(command, offered) ?? [])
}

/** What deletes comes last, whoever added what's before it. */
function putDestructiveLast(views: readonly CanvasCommandView[]) {
  return [
    ...views.filter(({ variant }) => variant !== "destructive"),
    ...views.filter(({ variant }) => variant === "destructive"),
  ]
}

/** The same list in its groups, in the order they first come up. */
function groupCommands(
  views: readonly CanvasCommandView[]
): { id: string; items: CanvasCommandView[] }[] {
  const groups = new Map<string, CanvasCommandView[]>()
  for (const view of putDestructiveLast(views)) {
    const group = groups.get(view.group)
    if (group) group.push(view)
    else groups.set(view.group, [view])
  }
  return [...groups].map(([id, items]) => ({ id, items }))
}

/** What a bar over a selection has room for on a narrow canvas, besides More. */
const NARROW_BAR_SIZE = 5

/**
 * The commands of a bar, in sections with a line between them. With the room,
 * each set that stands side by side is a section of its own, before the rest.
 * On a narrow canvas they stay menus, and what doesn't fit is left to the
 * full menu, never what deletes.
 */
function getBarSections(
  views: readonly CanvasCommandView[],
  { isNarrow }: { isNarrow: boolean }
): CanvasCommandView[][] {
  const ordered = putDestructiveLast(views)
  if (isNarrow) {
    const last = ordered.filter(({ variant }) => variant === "destructive")
    const kept = Math.max(0, NARROW_BAR_SIZE - last.length)
    const bar = [
      ...ordered.slice(0, ordered.length - last.length).slice(0, kept),
      ...last,
    ]
    return bar.length > 0 ? [bar] : []
  }
  const rest: CanvasCommandView[] = []
  const sets: CanvasCommandView[][] = []
  for (const view of ordered) {
    if (view.isInline && view.items) sets.push([...view.items])
    else rest.push(view)
  }
  return [...sets, rest].filter((section) => section.length > 0)
}

/** A command by id, those inside menus included. */
function findCommand(
  commands: readonly CanvasCommand[],
  id: string,
  context: CanvasCommandContext
): CanvasCommand | undefined {
  for (const command of commands) {
    if (command.id === id) return command
    if (!isOffered(command, context)) continue
    const inside = findCommand(getCommandItems(command, context), id, context)
    if (inside) return inside
  }
  return undefined
}

/** Every command a key press could mean, those inside menus included. */
function getPressedCommands(
  commands: readonly CanvasCommand[],
  press: CanvasKeyPress,
  context: CanvasCommandContext,
  platform: { isMac: boolean }
): CanvasCommand[] {
  return commands.flatMap((command) => [
    ...(getShortcuts(command).some((shortcut) =>
      matchCanvasShortcut(press, shortcut, platform)
    )
      ? [command]
      : []),
    ...getPressedCommands(
      getCommandItems(command, context),
      press,
      context,
      platform
    ),
  ])
}

/**
 * The command a key press asks for: one for the selected kinds first, then
 * the canvas's own.
 */
function findShortcutCommand(
  commands: readonly CanvasCommand[],
  press: CanvasKeyPress,
  context: CanvasCommandContext,
  platform: { isMac: boolean }
): CanvasCommand | undefined {
  const pressed = getPressedCommands(commands, press, context, platform).filter(
    (command) => isInScope(command, context)
  )
  return pressed.find((command) => command.kinds) ?? pressed[0]
}

/** Every command that can run on its own, menus opened out, for search. */
function flattenCommands(
  views: readonly CanvasCommandView[]
): CanvasCommandView[] {
  return views.flatMap((view) =>
    view.items ? flattenCommands(view.items) : [view]
  )
}

// MARK: The canvas's own

const ALIGNMENTS: { id: CanvasAlignment; shortcut: string }[] = [
  { id: "left", shortcut: "alt+a" },
  { id: "center", shortcut: "alt+h" },
  { id: "right", shortcut: "alt+d" },
  { id: "top", shortcut: "alt+w" },
  { id: "middle", shortcut: "alt+v" },
  { id: "bottom", shortcut: "alt+s" },
]

const EDGE_SHAPES = [
  "bezier",
  "smoothstep",
  "step",
  "straight",
  "orthogonal",
] as const

function runPaste({ api, target }: CanvasCommandContext) {
  return api.paste(target?.kind === "pane" ? target.at : undefined)
}

/** Whether a command is the canvas's own Paste, which a browser's paste event does better. */
function isPasteCommand(command: CanvasCommand) {
  return command.run === runPaste
}

function getIds(elements: readonly { id: string }[]) {
  return elements.map(({ id }) => id)
}

function getTargetNodeId({ target, nodes }: CanvasCommandContext) {
  if (target?.kind === "node") return target.id
  return nodes.length === 1 ? nodes[0]?.id : undefined
}

function getTargetEdgeId({ target, nodes, edges }: CanvasCommandContext) {
  if (target?.kind === "edge") return target.id
  return nodes.length === 0 && edges.length === 1 ? edges[0]?.id : undefined
}

/**
 * What every canvas can do, in the order its menus list it. `labels` are read
 * when a command shows, so an app's own words reach every surface.
 */
function createDefaultCommands(labels: CanvasLabels): CanvasCommand[] {
  const isGroup = ({ api, nodes }: CanvasCommandContext) =>
    nodes.some((node) => api.isContainer(node.id))
  const hasNodes = ({ nodes }: CanvasCommandContext) => nodes.length > 0
  const hasSelection = ({ nodes, edges }: CanvasCommandContext) =>
    nodes.length > 0 || edges.length > 0

  return [
    // MARK: Nodes
    {
      id: "open",
      label: labels.open,
      shortcut: "enter",
      group: "node",
      surfaces: ["node-menu"],
      mode: "any",
      isShown: ({ api, target, surface }) => {
        if (target?.kind !== "node") return false
        const action = api.getOpenAction(target.id)
        // A menu already offers a shape's words as "Edit text".
        return action !== null && !(surface && action === "text")
      },
      run: (context) => {
        const id = getTargetNodeId(context)
        if (id) context.api.openNode(id)
      },
    },
    {
      id: "inspect",
      label: labels.change,
      group: "node",
      surfaces: ["node-menu", "edge-menu", "selection-bar"],
      mode: "any",
      // Beside the canvas it already shows what's selected.
      isShown: (context) =>
        context.state.inspector === "sheet" && hasSelection(context),
      run: ({ api }) => {
        api.openInspector()
      },
    },
    {
      id: "rename",
      parts: false,
      // On a shape or a note the text is the name.
      label: (context) => {
        const { api } = context
        const type = api.getNode(getTargetNodeId(context) ?? "")?.type
        return api.getKind(type)?.text ? labels.editText : labels.rename
      },
      shortcut: "f2",
      group: "node",
      surfaces: ["node-menu", "selection-bar", "search"],
      isShown: (context) => getTargetNodeId(context) !== undefined,
      canRun: (context) => {
        const id = getTargetNodeId(context)
        return id !== undefined && context.api.canEdit(id)
      },
      run: (context) => {
        const id = getTargetNodeId(context)
        if (id) context.api.startEditing(id)
      },
    },
    {
      id: "connect",
      parts: false,
      label: labels.connectTo,
      shortcut: "c",
      group: "node",
      surfaces: ["node-menu", "selection-bar", "search"],
      isShown: (context) => {
        const id = getTargetNodeId(context)
        return id !== undefined && context.api.getHandles(id).length > 0
      },
      run: (context) => {
        const id = getTargetNodeId(context)
        if (id) context.api.openConnect(id)
      },
    },
    ...(["up", "down"] as const).map((direction): CanvasCommand => ({
      id: `part-${direction}`,
      label: direction === "up" ? labels.moveUp : labels.moveDown,
      shortcut: `alt+${direction}`,
      group: "node",
      surfaces: ["node-menu", "selection-bar", "search"],
      parts: "only",
      canRun: ({ api }) => api.canShiftPart(direction),
      run: ({ api }) => api.shiftPart(direction),
    })),
    {
      id: "duplicate",
      label: labels.duplicate,
      shortcut: "mod+d",
      group: "node",
      surfaces: ["node-menu", "selection-bar", "search"],
      isShown: hasNodes,
      run: ({ api }) => api.duplicate(),
    },
    {
      id: "copy",
      label: labels.copy,
      shortcut: "mod+c",
      group: "node",
      surfaces: ["node-menu", "search"],
      mode: "any",
      isShown: hasNodes,
      run: ({ api }) => api.copy(),
    },
    {
      id: "cut",
      label: labels.cut,
      shortcut: "mod+x",
      group: "node",
      surfaces: ["node-menu", "search"],
      isShown: hasNodes,
      run: ({ api }) => api.cut(),
    },
    // MARK: Arranging
    {
      id: "group",
      parts: false,
      label: labels.group,
      shortcut: "mod+g",
      group: "arrange",
      surfaces: ["node-menu", "selection-bar", "search"],
      isShown: (context) =>
        (context.surface === "selection-bar"
          ? context.nodes.length > 1
          : hasNodes(context)) && !isGroup(context),
      run: ({ api }) => api.group(),
    },
    {
      id: "ungroup",
      parts: false,
      label: labels.ungroup,
      shortcut: "mod+shift+g",
      group: "arrange",
      surfaces: ["node-menu", "selection-bar", "search"],
      isShown: isGroup,
      run: ({ api, nodes }) =>
        api.transact(() => {
          for (const node of nodes)
            if (api.isContainer(node.id)) api.ungroup(node.id)
        }),
    },
    {
      id: "collapse",
      parts: false,
      label: ({ nodes }) =>
        nodes.some((node) => node.collapsed) ? labels.expand : labels.collapse,
      group: "arrange",
      surfaces: ["node-menu", "selection-bar", "search"],
      isShown: ({ api, nodes }) =>
        nodes.some((node) => api.isCollapsible(node.id)),
      run: ({ api, nodes }) =>
        api.setCollapsed(getIds(nodes), !nodes.some((node) => node.collapsed)),
    },
    {
      id: "align",
      parts: false,
      label: labels.align,
      group: "arrange",
      surfaces: ["node-menu", "selection-bar", "search"],
      isInline: true,
      isShown: ({ nodes }) => nodes.length > 1,
      items: ALIGNMENTS.map(({ id, shortcut }) => ({
        id: `align-${id}`,
        label: labels.alignments[id],
        shortcut,
        canRun: ({ nodes }: CanvasCommandContext) => nodes.length > 1,
        run: ({ api }: CanvasCommandContext) => api.align(id),
      })),
    },
    {
      id: "distribute",
      parts: false,
      label: labels.distribute,
      group: "arrange",
      surfaces: ["node-menu", "selection-bar", "search"],
      isInline: true,
      isShown: ({ nodes }) => nodes.length > 2,
      items: (["horizontal", "vertical"] satisfies CanvasDistribution[]).map(
        (direction) => ({
          id: `distribute-${direction}`,
          label: labels.distributions[direction],
          run: ({ api }: CanvasCommandContext) => api.distribute(direction),
        })
      ),
    },
    {
      id: "order",
      parts: false,
      label: labels.order,
      group: "arrange",
      surfaces: ["node-menu", "search"],
      isShown: hasNodes,
      items: (
        [
          ["front", labels.bringToFront, "]"],
          ["forward", labels.bringForward, "mod+]"],
          ["backward", labels.sendBackward, "mod+["],
          ["back", labels.sendToBack, "["],
        ] satisfies [CanvasZOrder, string, string][]
      ).map(([direction, label, shortcut]) => ({
        id: direction,
        label,
        shortcut,
        canRun: hasNodes,
        run: ({ api, nodes }: CanvasCommandContext) =>
          api.reorder(getIds(nodes), direction),
      })),
    },
    {
      id: "lock-node",
      parts: false,
      label: ({ nodes }) =>
        nodes.some((node) => node.locked) ? labels.unlockNode : labels.lockNode,
      shortcut: "mod+shift+l",
      group: "arrange",
      surfaces: ["node-menu", "selection-bar", "search"],
      isShown: ({ nodes, surface }) =>
        surface === "selection-bar" ? nodes.length === 1 : nodes.length > 0,
      run: ({ api, nodes }) =>
        api.setNodesLocked(getIds(nodes), !nodes.some((node) => node.locked)),
    },
    {
      id: "color",
      parts: false,
      label: labels.color,
      group: "arrange",
      surfaces: ["node-menu", "edge-menu", "selection-bar", "search"],
      isShown: ({ api, nodes, edges }) =>
        nodes.length > 0
          ? nodes.every(({ type }) => api.getKind(type)?.isColorable)
          : edges.length > 0,
      items: CANVAS_COLORS.map((name) => {
        const color = name === "none" ? undefined : name
        return {
          id: `color-${name}`,
          label: labels.colors[name],
          color: name,
          isActive: ({ nodes, edges }: CanvasCommandContext) =>
            nodes.length > 0
              ? nodes.every((node) => node.color === color)
              : edges.every(({ line }) => line?.color === color),
          run: ({ api, nodes, edges }: CanvasCommandContext) =>
            api.commit(
              nodes.map(({ id }) => ({ id, type: "update", item: { color } })),
              nodes.length > 0
                ? []
                : edges.map(({ id, line }) => ({
                    id,
                    type: "update",
                    item: { line: { ...line, color } },
                  }))
            ),
        }
      }),
    },
    // MARK: Connections
    {
      id: "insert",
      label: labels.insertNode,
      group: "edge",
      surfaces: ["edge-menu", "selection-bar"],
      isShown: (context) => {
        const id = getTargetEdgeId(context)
        return id !== undefined && context.api.canInsert(id)
      },
      run: (context) => {
        const id = getTargetEdgeId(context)
        if (id) context.api.openInsert({ edgeId: id })
      },
    },
    {
      id: "edge-shape",
      label: labels.edgeShape,
      group: "edge",
      surfaces: ["edge-menu"],
      // A kit's own kind of line runs the way the kit says.
      isShown: ({ edges, state }) =>
        edges.length > 0 &&
        edges.every(({ type }) => !type || !state.kit.edges.has(type)),
      items: EDGE_SHAPES.map((shape) => ({
        id: `edge-${shape}`,
        label:
          shape === "orthogonal" ? labels.edgeRouted : labels.edgeShapes[shape],
        isActive: ({ edges }: CanvasCommandContext) =>
          edges.every((edge) => (edge.type ?? "bezier") === shape),
        run: ({ api, edges }: CanvasCommandContext) =>
          api.applyEdgeChanges(
            edges.map((edge) => ({
              id: edge.id,
              type: "update",
              item: { type: shape },
            }))
          ),
      })),
    },
    {
      id: "edge-straighten",
      label: labels.straighten,
      group: "edge",
      surfaces: ["edge-menu", "search"],
      isShown: ({ edges }) => edges.some(({ waypoints }) => waypoints?.length),
      run: ({ api, edges }) =>
        api.applyEdgeChanges(
          edges.map(({ id }) => ({
            id,
            type: "update",
            item: { waypoints: undefined },
          }))
        ),
    },
    // MARK: The canvas
    {
      id: "add",
      label: labels.addNode,
      group: "add",
      surfaces: ["search"],
      isShown: ({ state }) => state.library.length > 0,
      run: ({ api }) => api.openLibrary(),
    },
    {
      id: "paste",
      label: labels.paste,
      shortcut: "mod+v",
      group: "edit",
      surfaces: ["pane-menu", "search"],
      run: runPaste,
    },
    {
      id: "select-all",
      label: labels.selectAll,
      shortcut: "mod+a",
      group: "edit",
      surfaces: ["pane-menu", "search"],
      mode: "any",
      run: ({ api }) => api.selectAll(),
    },
    {
      id: "fit",
      label: labels.fitView,
      shortcut: "shift+1",
      group: "view",
      surfaces: ["pane-menu", "search"],
      mode: "any",
      run: ({ api }) => api.fitView(),
    },
    {
      id: "zoom-reset",
      label: labels.zoomReset,
      shortcut: "mod+0",
      group: "view",
      surfaces: ["pane-menu", "search"],
      mode: "any",
      run: ({ api }) => api.zoomTo(1),
    },
    {
      id: "zoom-in",
      label: labels.zoomIn,
      shortcut: ["mod+plus", "mod+equal"],
      group: "view",
      surfaces: ["search"],
      mode: "any",
      run: ({ api }) => api.zoomIn(),
    },
    {
      id: "zoom-out",
      label: labels.zoomOut,
      shortcut: "mod+minus",
      group: "view",
      surfaces: ["search"],
      mode: "any",
      run: ({ api }) => api.zoomOut(),
    },
    {
      id: "search",
      label: labels.search,
      shortcut: ["mod+k", "slash"],
      group: "view",
      surfaces: ["pane-menu"],
      mode: "any",
      run: ({ api }) => api.openSearch(),
    },
    {
      id: "tidy",
      label: labels.tidyUp,
      shortcut: "shift+a",
      group: "view",
      surfaces: ["pane-menu", "search"],
      isShown: ({ api }) => api.canArrange(),
      run: ({ api }) => api.layout(),
    },
    {
      id: "undo",
      label: labels.undo,
      shortcut: "mod+z",
      group: "history",
      surfaces: ["search"],
      canRun: ({ state }) => state.canUndo,
      run: ({ api }) => api.undo(),
    },
    {
      id: "redo",
      label: labels.redo,
      shortcut: ["mod+shift+z", "ctrl+y"],
      group: "history",
      surfaces: ["search"],
      canRun: ({ state }) => state.canRedo,
      run: ({ api }) => api.redo(),
    },
    {
      id: "delete",
      label: labels.delete,
      shortcut: ["backspace", "delete"],
      group: "danger",
      surfaces: ["node-menu", "edge-menu", "selection-bar", "search"],
      variant: "destructive",
      isShown: hasSelection,
      run: ({ api }) => api.deleteSelection(),
    },
  ]
}

export {
  canRunCommand,
  CanvasShortcutError,
  checkCanvasShortcuts,
  createDefaultCommands,
  defineCanvasCommand,
  findCommand,
  findShortcutCommand,
  flattenCommands,
  formatCanvasShortcut,
  getAriaShortcut,
  getBarSections,
  getCommandItems,
  getCommandLabel,
  getCommandView,
  getShortcuts,
  getShortcutTip,
  getSurfaceCommands,
  groupCommands,
  isPasteCommand,
  matchCanvasShortcut,
  type CanvasCommand,
  type CanvasCommandContext,
  type CanvasCommandSurface,
  type CanvasCommandTarget,
  type CanvasCommandView,
  type CanvasKeyPress,
}
