// Everything a person can do to a component, as one list: menus, bars, keys,
// gestures and an app's own buttons all read it, so a command an app turns
// off, replaces, wraps or adds changes everywhere at once. Nothing here knows
// a component or a platform; each one brings its context and its defaults.

import { type ReactNode } from "react"

// MARK: Shortcuts

type KeyPress = {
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
function matchShortcut(
  press: KeyPress,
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
function formatShortcut(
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

const READABLE_KEYS: Record<string, string> = {
  " ": "Space",
  Escape: "Esc",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  "-": "−",
}

/** Each key of a shortcut on its own, for a list of them: ⌘, Shift, Z. */
function getShortcutKeys(
  shortcut: string,
  { isMac }: { isMac: boolean }
): string[] {
  const { key, ...wanted } = parseShortcut(shortcut)
  return [
    wanted.isCtrl || (wanted.isMod && !isMac) ? "Ctrl" : "",
    wanted.isMeta || (wanted.isMod && isMac) ? (isMac ? "⌘" : "Win") : "",
    wanted.isAlt ? (isMac ? "Option" : "Alt") : "",
    wanted.isShift ? "Shift" : "",
    READABLE_KEYS[key] ??
      // A letter shows as it's typed: capital beside ⌘, small on its own.
      (key.length === 1 && (wanted.isMod || wanted.isCtrl || wanted.isMeta)
        ? key.toUpperCase()
        : key),
  ].filter(Boolean)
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

/** Two commands that answer the same key. Thrown while building the list. */
class ShortcutError extends Error {
  constructor(shortcut: string, first: string, second: string) {
    super(
      `"${first}" and "${second}" both use the shortcut "${shortcut}". Change one, or remove it with \`commands\`.`
    )
    this.name = "ShortcutError"
  }
}

type ShortcutOwner = {
  id: string
  shortcut?: string | readonly string[]
}

// Bundlers fill this in; without one there is no `process` to ask.
declare const process: { env: { NODE_ENV?: string } }
function isDevelopment() {
  return typeof process !== "undefined" && process.env.NODE_ENV !== "production"
}

/** Throws when two commands ask for the same key. */
function checkShortcuts<Owner extends ShortcutOwner>(
  items: readonly Owner[],
  {
    isSameScope = () => true,
    createError = (shortcut, first, second) =>
      new ShortcutError(shortcut, first, second),
  }: {
    /** Whether two would answer at once. A pair that can't may share a key. */
    isSameScope?: (a: Owner, b: Owner) => boolean
    createError?: (shortcut: string, first: string, second: string) => Error
  } = {}
) {
  const owners = new Map<string, Owner[]>()
  for (const item of items) {
    for (const shortcut of getShortcuts(item)) {
      const key = getShortcutKey(shortcut)
      const known = owners.get(key) ?? []
      const other = known.find(
        (owner) => owner.id !== item.id && isSameScope(owner, item)
      )
      if (other) throw createError(shortcut, other.id, item.id)
      owners.set(key, [...known, item])
    }
  }
}

// MARK: A command

type CommandVariant = "default" | "destructive"

type Command<Context> = {
  id: string
  label: string | { from(context: Context): string }["from"]
  /** What the list of shortcuts says; the label when unset. */
  description?: string
  icon?: ReactNode
  /**
   * "mod+shift+g", or several that do the same; the first one shows. `mod` is
   * ⌘ on Apple devices and Ctrl elsewhere.
   */
  shortcut?: string | readonly string[]
  /** The menus and bars that offer it. A gesture or a key needs none. */
  surfaces?: readonly string[]
  /** Commands of one group sit together, with a line around them. */
  group?: string
  variant?: CommandVariant
  /** Whether it's offered at all; hidden when not. */
  isShown?(context: Context): boolean
  /** Whether it works right now; greyed out when not. */
  canRun?(context: Context): boolean
  /** On, for one that switches something. */
  isActive?(context: Context): boolean
  /** A menu of further commands instead of one action. */
  items?:
    | readonly Command<Context>[]
    | { from(context: Context): readonly Command<Context>[] }["from"]
  run?(context: RunContext<Context>): unknown
}

type RunContext<Context> = Context & {
  /**
   * Does what the component would have done, now or later. Pass what should
   * differ: `runDefault({ next: snapped })`. It does nothing on a command
   * the app added.
   */
  runDefault: (changes?: Partial<Context>) => unknown
}

type CommandItems<Context, Item> =
  readonly Item[] | { from(context: Context): readonly Item[] }["from"]

/** What every command has, whatever more a component adds to it. */
type CommandShape<Context, Item> = {
  id: string
  label: string | { from(context: Context): string }["from"]
  items?: CommandItems<Context, Item>
  run?(context: RunContext<Context>): unknown
}

/** What an app changes about one command; the rest stays as it was. */
type CommandPatch<Context, Item = Command<Context>> = Partial<
  Omit<Item, "id" | "run">
> & {
  run?(context: RunContext<Context>): unknown
}

type CommandPatches<Context, Item> = Readonly<
  Record<string, false | CommandPatch<Context, Item> | undefined>
>

type CommandListChange<Item> = {
  from(defaults: Item[]): readonly Item[]
}["from"]

/**
 * An app's changes to the list. By id: `false` turns one off, an object
 * changes part of it, and an id we don't have adds one. As a function it
 * gets the whole list, to reorder or regroup it. (Not named `Commands`: React
 * Native's Babel preset refuses a file that exports that name.)
 */
type CommandChanges<Context, Item = Command<Context>> =
  CommandListChange<Item> | CommandPatches<Context, Item>

/** A command in the final list, with what `runDefault` goes back to. */
type Resolved<Item> = Item & { base?: Item }

type ResolvedCommand<Context> = Resolved<Command<Context>>

class CommandError extends Error {
  constructor(id: string) {
    super(
      `The command "${id}" isn't one of the component's own, so it needs a \`label\`.`
    )
    this.name = "CommandError"
  }
}

function patchCommand<Context, Item extends CommandShape<Context, Item>>(
  command: Item,
  patches: CommandPatches<Context, Item>
): Resolved<Item>[] {
  const patch = Object.hasOwn(patches, command.id)
    ? patches[command.id]
    : undefined
  if (patch === false) return []
  const { items } = command
  const patchItems = (list: readonly Item[]) =>
    list.flatMap((item) => patchCommand(item, patches))
  const inside: { items?: CommandItems<Context, Item> } = items
    ? {
        items:
          typeof items === "function"
            ? (context: Context) => patchItems(items(context))
            : patchItems(items),
      }
    : {}
  return [{ ...command, ...inside, ...patch, id: command.id, base: command }]
}

function hasCommand<Context, Item extends CommandShape<Context, Item>>(
  commands: readonly Item[],
  id: string
): boolean {
  return commands.some(
    ({ id: own, items }) =>
      own === id ||
      (items !== undefined &&
        typeof items !== "function" &&
        hasCommand(items, id))
  )
}

/** The defaults with an app's changes in them. */
function resolveCommands<Context, Item extends CommandShape<Context, Item>>(
  defaults: readonly Item[],
  commands?: CommandChanges<Context, Item>
): readonly Resolved<Item>[] {
  if (!commands) return defaults
  if (typeof commands === "function") {
    const own = new Map(defaults.map((command) => [command.id, command]))
    return commands([...defaults]).map((command) => ({
      ...command,
      base: own.get(command.id),
    }))
  }
  const added = Object.entries(commands).flatMap(([id, patch]) => {
    if (!patch || hasCommand(defaults, id)) return []
    if (patch.label === undefined) throw new CommandError(id)
    // With its id and a label, a patch is a whole command.
    return [{ ...patch, id } as unknown as Item]
  })
  return [
    ...defaults.flatMap((command) => patchCommand(command, commands)),
    ...added,
  ]
}

// MARK: Reading a command

/** A command as a surface shows it. */
type CommandView = {
  id: string
  label: string
  icon?: ReactNode
  shortcut?: string
  group: string
  variant: CommandVariant
  isActive: boolean
  /** Whether it switches something, so its state is worth saying. */
  isToggle: boolean
  canRun: boolean
  items?: readonly CommandView[]
}

function getCommandLabel<Context>(
  { label }: Pick<Command<Context>, "label">,
  context: Context
): string {
  return typeof label === "function" ? label(context) : label
}

function getCommandItems<Context>(
  { items }: Pick<Command<Context>, "items">,
  context: Context
): readonly Command<Context>[] {
  if (!items) return []
  return typeof items === "function" ? items(context) : items
}

/** Whether a command is offered and would do something for these records. */
function canRunCommand<Context>(
  command: Command<Context> | undefined,
  context: Context
): boolean {
  if (!command || command.isShown?.(context) === false) return false
  return command.canRun?.(context) ?? true
}

/** How a command shows right now; null when it doesn't. */
function getCommandView<Context>(
  command: Command<Context>,
  context: Context
): CommandView | null {
  if (command.isShown?.(context) === false) return null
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
    shortcut: getShortcuts(command)[0],
    group: command.group ?? "",
    variant: command.variant ?? "default",
    isActive: command.isActive?.(context) ?? false,
    isToggle: command.isActive !== undefined,
    canRun: items
      ? items.some((item) => item.canRun)
      : (command.canRun?.(context) ?? true),
    ...(items ? { items } : {}),
  }
}

/** The commands a menu or a bar offers, in the list's order. */
function getSurfaceCommands<Context>(
  commands: readonly Command<Context>[],
  surface: string,
  context: Context
): CommandView[] {
  return commands
    .filter((command) => command.surfaces?.includes(surface))
    .flatMap((command) => getCommandView(command, context) ?? [])
}

/**
 * The same list in its groups, in the order they first come up. What deletes
 * comes last, whoever added what's before it.
 */
function groupCommands<View extends { group: string; variant: CommandVariant }>(
  views: readonly View[]
): { id: string; items: View[] }[] {
  const groups = new Map<string, View[]>()
  for (const view of [
    ...views.filter(({ variant }) => variant !== "destructive"),
    ...views.filter(({ variant }) => variant === "destructive"),
  ]) {
    const group = groups.get(view.group)
    if (group) group.push(view)
    else groups.set(view.group, [view])
  }
  return [...groups].map(([id, items]) => ({ id, items }))
}

/** A command by id, those inside menus included. */
function findCommand<Context>(
  commands: readonly ResolvedCommand<Context>[],
  id: string,
  context: Context
): ResolvedCommand<Context> | undefined {
  for (const command of commands) {
    if (command.id === id) return command
    const inside = findCommand(getCommandItems(command, context), id, context)
    if (inside) return inside
  }
  return undefined
}

/** The command a key press asks for, those inside menus included. */
function findShortcutCommand<Context>(
  commands: readonly ResolvedCommand<Context>[],
  press: KeyPress,
  context: Context,
  platform: { isMac: boolean }
): ResolvedCommand<Context> | undefined {
  for (const command of commands) {
    const isPressed = getShortcuts(command).some((shortcut) =>
      matchShortcut(press, shortcut, platform)
    )
    if (isPressed) return command
    const inside = findShortcutCommand(
      getCommandItems(command, context),
      press,
      context,
      platform
    )
    if (inside) return inside
  }
  return undefined
}

// MARK: Running a command

type RunOptions = {
  /**
   * The command finished and our default never ran: the app refused, or did
   * something else. A grid that already drew a drop puts it back.
   */
  onSkip?: () => void
}

function isPromise(value: unknown): value is Promise<unknown> {
  return value instanceof Promise
}

/**
 * Whether `mod` is ⌘ here. With no browser to ask it guesses it is: a server,
 * as the markup it sends does, and React Native, whose `navigator` names
 * neither.
 */
function isApplePlatform() {
  const { platform, userAgent }: Partial<Navigator> = globalThis.navigator ?? {}
  const name = platform || userAgent
  return !name || /Mac|iPhone|iPad|iPod/.test(name)
}

/** Runs a command as it is, with `runDefault` in its context. */
function startCommand<
  Context extends object,
  Item extends CommandShape<Context, Item>,
>(
  { run, base }: Resolved<Item>,
  context: Context,
  { onSkip }: RunOptions = {}
): unknown {
  let hasRunDefault = !base || run === base.run
  const runDefault = (changes?: Partial<Context>) => {
    hasRunDefault = true
    return base?.run?.({ ...context, ...changes, runDefault: () => undefined })
  }
  const result = run?.({ ...context, runDefault })
  const settle = () => {
    if (!hasRunDefault) onSkip?.()
  }
  if (isPromise(result)) void result.then(settle, settle)
  else settle()
  return result
}

/**
 * Runs a command that's offered and can run; `false` when it isn't. An app's
 * `run` gets `runDefault`, which it can also call after it has asked someone.
 */
function runCommand<Context extends object>(
  command: ResolvedCommand<Context> | undefined,
  context: Context,
  options: RunOptions = {}
): boolean {
  if (!command?.run || !canRunCommand(command, context)) {
    options.onSkip?.()
    return false
  }
  startCommand<Context, Command<Context>>(command, context, options)
  return true
}

/** A command as a menu draws it: pressed, switched, or opening more. */
type CommandMenuItem = {
  id: string
  label: string
  icon?: ReactNode
  isDisabled?: boolean
} & (
  | {
      type?: "item"
      shortcut?: string
      variant?: CommandVariant
      onSelect: () => void
    }
  | { type: "check"; isChecked: boolean; onSelect: () => void }
  | { type: "submenu"; groups: readonly CommandMenuGroup[] }
)

type CommandMenuGroup = { id: string; items: readonly CommandMenuItem[] }

/** Commands as a menu takes them, in the groups they name. */
function getCommandMenu(
  commands: readonly CommandView[],
  run: (id: string) => void
): CommandMenuGroup[] {
  const toItem = (command: CommandView): CommandMenuItem => {
    const { id, label, icon, shortcut, variant, canRun, items } = command
    if (items)
      return {
        type: "submenu",
        id,
        label,
        icon,
        groups: getCommandMenu(items, run),
      }
    const shared = {
      id,
      label,
      icon,
      isDisabled: !canRun,
      onSelect: () => run(id),
    }
    return command.isToggle
      ? { ...shared, type: "check", isChecked: command.isActive }
      : {
          ...shared,
          shortcut:
            shortcut && formatShortcut(shortcut, { isMac: isApplePlatform() }),
          variant,
        }
  }
  return groupCommands(commands).map(({ id, items }) => ({
    id,
    items: items.map(toItem),
  }))
}

export {
  canRunCommand,
  checkShortcuts,
  CommandError,
  findCommand,
  findShortcutCommand,
  formatShortcut,
  getAriaShortcut,
  getCommandItems,
  getCommandLabel,
  getCommandMenu,
  getCommandView,
  getShortcutKeys,
  getShortcuts,
  getShortcutTip,
  getSurfaceCommands,
  groupCommands,
  hasCommand,
  isApplePlatform,
  isDevelopment,
  matchShortcut,
  resolveCommands,
  runCommand,
  ShortcutError,
  startCommand,
  type Command,
  type CommandMenuGroup,
  type CommandMenuItem,
  type CommandPatch,
  type CommandChanges,
  type CommandShape,
  type CommandVariant,
  type CommandView,
  type KeyPress,
  type Resolved,
  type ResolvedCommand,
  type RunContext,
}
