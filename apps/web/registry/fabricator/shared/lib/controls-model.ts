// The rules of a Controls panel, shared by React web and React Native: where
// its values live, how a typed or dragged number is read, which rows a search
// finds and what a selection of several items shows. Plain functions: no
// React, DOM or React Native.

import { clampValue, roundToPrecision } from "./input-number-model"

/** What a value reads as when the selected items don't agree on it. */
const MIXED = Symbol.for("fabricator.mixed")

type Mixed = typeof MIXED

type ControlValues = Record<string, unknown>

function isMixed(value: unknown): value is Mixed {
  return value === MIXED
}

// MARK: Paths

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"])

/** The value at `shadow.x` or `stops.0.color`; undefined where there's none. */
function getValueAt(values: unknown, path: string): unknown {
  // Most names have one part, and every row asks on every change.
  if (!path.includes("."))
    return isRecord(values) && Object.hasOwn(values, path)
      ? values[path]
      : undefined
  let value = values
  for (const key of path.split(".")) {
    if (!isRecord(value) || !Object.hasOwn(value, key)) return undefined
    value = value[key]
  }
  return value
}

/**
 * The values with one replaced. Only the objects on the way to it are copied,
 * so everything else keeps its identity and its readers have nothing to do.
 */
function setValueAt<T>(values: T, path: string, value: unknown): T {
  const keys = path.split(".")
  if (keys.some((key) => UNSAFE_KEYS.has(key))) return values
  const write = (target: unknown, depth: number): unknown => {
    if (depth === keys.length) return value
    const key = keys[depth] ?? ""
    const source = isRecord(target) ? target : {}
    const previous = Object.hasOwn(source, key) ? source[key] : undefined
    const next = write(previous, depth + 1)
    if (Object.is(previous, next) && Object.hasOwn(source, key)) return source
    if (Array.isArray(source)) {
      const copy = [...source]
      copy[Number(key)] = next
      return copy
    }
    return { ...source, [key]: next }
  }
  return write(values, 0) as T
}

/** Joins the scope a row sits in with its own name. */
function joinPath(scope: string | undefined, name: string) {
  return scope ? `${scope}.${name}` : name
}

// MARK: Comparing

/** Whether two values hold the same content, down through lists and objects. */
function isSameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!isRecord(a) || !isRecord(b)) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every(
    (key) => Object.hasOwn(b, key) && isSameValue(a[key], b[key])
  )
}

/** One set of values for several selected items: MIXED where they differ. */
function mergeControlValues(
  selection: readonly ControlValues[]
): ControlValues {
  const [first, ...rest] = selection
  if (!first) return {}
  const names = new Set(selection.flatMap((values) => Object.keys(values)))
  return Object.fromEntries(
    Array.from(names, (name) => {
      const isShared = rest.every(
        (values) =>
          Object.hasOwn(values, name) &&
          Object.hasOwn(first, name) &&
          isSameValue(values[name], first[name])
      )
      return [name, isShared ? first[name] : MIXED]
    })
  )
}

/** The values as JSON to copy or save. A mixed value isn't one, so it's left out. */
function toControlsJson(values: ControlValues) {
  return JSON.stringify(
    values,
    (_key, value: unknown) => (isMixed(value) ? undefined : value),
    2
  )
}

// MARK: Store

type ControlChange = {
  name: string
  value: unknown
  /** On a change, the value just before it. On a commit, the last committed one. */
  previousValue: unknown
}

type ControlsListener<T> = {
  /** Every change, each frame of a drag included. */
  onChange?: (values: T, change: ControlChange) => void
  /** The end of an edit: a drag's release, Enter, blur, a choice. For undo. */
  onCommit?: (values: T, change: ControlChange) => void
  /** The values belong to a parent: a change waits for `sync`. */
  isControlled?: boolean
}

type ControlsStore<T extends object = ControlValues> = {
  get: () => T
  getValue: (path: string) => unknown
  getDefault: (path: string) => unknown
  set: (path: string, value: unknown) => void
  /** Ends an edit. Without one since the last commit it does nothing. */
  commit: (path: string) => void
  /** Puts one value back to its default, or every value. */
  reset: (path?: string) => void
  isModified: (path?: string) => boolean
  /** Takes values from outside, without reporting a change. */
  sync: (values: T) => void
  setDefaults: (defaults: T) => void
  /** Calls when the value at `path` changes; without one, on any change. */
  subscribe: (path: string | undefined, listener: () => void) => () => void
  listen: (listener: ControlsListener<T>) => () => void
}

/**
 * Whether a value has a default to go back to. An object someone added has
 * none, and neither has a list's item: it may have been another item's place.
 */
function hasDefault(defaults: unknown, path: string) {
  const parents = path.split(".").slice(0, -1)
  return (
    parents.length === 0 ||
    (!parents.some((key) => /^\d+$/.test(key)) &&
      isRecord(getValueAt(defaults, parents.join("."))))
  )
}

/**
 * A panel's values. A reader names the path it cares about and hears of a
 * change only when the value there is another one, so dragging one row of two
 * hundred draws one row.
 */
function createControlsStore<T extends object>(
  defaultValues: T,
  initialValues: T = defaultValues
): ControlsStore<T> {
  let values = initialValues
  let committed = initialValues
  let defaults = defaultValues
  // A controlled panel's values arrive with its parent's next render. Until
  // then, changes made in the same turn build on each other here.
  let latest = initialValues
  // What each path was last set to since its last commit.
  const edited = new Map<string, unknown>()
  const readers = new Map<string, Set<() => void>>()
  const anyReaders = new Set<() => void>()
  const listeners = new Set<ControlsListener<T>>()

  const publish = (next: T) => {
    const previous = values
    latest = next
    if (next === previous) return
    values = next
    for (const [path, callbacks] of readers) {
      if (Object.is(getValueAt(previous, path), getValueAt(next, path)))
        continue
      for (const callback of callbacks) callback()
    }
    for (const callback of anyReaders) callback()
  }

  const change = (next: T, details: ControlChange) => {
    const isControlled = [...listeners].some((entry) => entry.isControlled)
    if (isControlled) {
      latest = next
      queueMicrotask(() => {
        latest = values
      })
    } else publish(next)
    for (const entry of listeners) entry.onChange?.(next, details)
  }

  const store: ControlsStore<T> = {
    get: () => values,
    getValue: (path) => getValueAt(values, path),
    getDefault: (path) => getValueAt(defaults, path),
    set: (path, value) => {
      const previousValue = getValueAt(latest, path)
      const next = setValueAt(latest, path, value)
      if (next === latest) return
      edited.set(path, value)
      change(next, { name: path, value, previousValue })
    },
    commit: (path) => {
      if (!edited.has(path)) return
      const value = edited.get(path)
      edited.delete(path)
      const previousValue = getValueAt(committed, path)
      if (isSameValue(value, previousValue)) return
      committed = setValueAt(committed, path, value)
      const next = setValueAt(latest, path, value)
      for (const entry of listeners)
        entry.onCommit?.(next, { name: path, value, previousValue })
    },
    reset: (path) => {
      if (path !== undefined) {
        store.set(path, getValueAt(defaults, path))
        store.commit(path)
        return
      }
      if (isSameValue(values, defaults)) return
      const details = { name: "", value: defaults, previousValue: values }
      edited.clear()
      committed = defaults
      change(defaults, details)
      for (const entry of listeners) entry.onCommit?.(defaults, details)
    },
    isModified: (path) =>
      path === undefined
        ? !isSameValue(values, defaults)
        : hasDefault(defaults, path) &&
          !isSameValue(getValueAt(values, path), getValueAt(defaults, path)),
    sync: (next) => {
      if (edited.size === 0) committed = next
      publish(next)
    },
    setDefaults: (next) => {
      if (next === defaults) return
      defaults = next
      for (const callbacks of readers.values())
        for (const callback of callbacks) callback()
      for (const callback of anyReaders) callback()
    },
    subscribe: (path, listener) => {
      if (path === undefined) {
        anyReaders.add(listener)
        return () => void anyReaders.delete(listener)
      }
      const callbacks = readers.get(path) ?? new Set()
      readers.set(path, callbacks.add(listener))
      return () => {
        callbacks.delete(listener)
        if (callbacks.size === 0 && readers.get(path) === callbacks)
          readers.delete(path)
      }
    },
    listen: (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
  return store
}

// MARK: Numbers

type ControlNumberRange = {
  min?: number
  max?: number
  /** What an arrow or a step of a drag adds. */
  step?: number
  /** With Shift. Ten steps when left out. */
  largeStep?: number
  /** With Alt. A tenth of a step when left out. */
  smallStep?: number
}

type StepKeys = { shiftKey?: boolean; altKey?: boolean }

// "1,250.5" groups by comma, "1,5" is one and a half.
function normalizeSeparators(text: string) {
  return text.replace(/\d[\d,]*(?:\.\d+)?/g, (number) => {
    const isGrouped = /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(number)
    return isGrouped ? number.replaceAll(",", "") : number.replace(",", ".")
  })
}

/**
 * What typed text comes to: a number with or without its unit, or arithmetic
 * on them (`320/2`, `(10 + 5) * 2`). Anything else is null, so the row can put
 * back the value it had.
 */
function evaluateNumberText(text: string): number | null {
  const source = normalizeSeparators(text.replaceAll("−", "-"))
  const tokens = source.match(/\d+(?:\.\d+)?|\.\d+|[-+*/()]|[^\s\d]+?/g) ?? []
  // Units and symbols beside a number say nothing the panel doesn't know.
  const parts = tokens.filter((token) => /^[\d.]|^[-+*/()]$/.test(token))
  let position = 0

  const readFactor = (): number | null => {
    const token = parts[position++]
    if (token === "-" || token === "+") {
      const value = readFactor()
      return value === null ? null : token === "-" ? -value : value
    }
    if (token === "(") {
      const value = readSum()
      return parts[position++] === ")" ? value : null
    }
    const value = Number(token)
    return token === undefined || Number.isNaN(value) ? null : value
  }
  const readProduct = (): number | null => {
    let value = readFactor()
    while (parts[position] === "*" || parts[position] === "/") {
      const operator = parts[position++]
      const right = readFactor()
      if (value === null || right === null) return null
      value = operator === "*" ? value * right : value / right
    }
    return value
  }
  const readSum = (): number | null => {
    let value = readProduct()
    while (parts[position] === "+" || parts[position] === "-") {
      const operator = parts[position++]
      const right = readProduct()
      if (value === null || right === null) return null
      value = operator === "+" ? value + right : value - right
    }
    return value
  }

  const value = readSum()
  if (value === null || position < parts.length) return null
  return Number.isFinite(value) ? value : null
}

/** Typed text as the value to keep: worked out, cleaned of float noise, clamped. */
function resolveNumberText(text: string, range: ControlNumberRange) {
  const value = evaluateNumberText(text)
  if (value === null) return null
  return clampValue(Number(value.toFixed(6)), range)
}

/** How far one arrow press goes: ten steps with Shift, a tenth with Alt. */
function getStepSize(
  { step = 1, largeStep, smallStep }: ControlNumberRange,
  { shiftKey, altKey }: StepKeys
) {
  if (shiftKey) return largeStep ?? roundToPrecision(step * 10, step)
  if (altKey) return smallStep ?? Number((step / 10).toFixed(10))
  return step
}

/** One step from a value, within its limits. An empty one starts from zero. */
function stepNumber(
  value: number | null,
  direction: 1 | -1,
  range: ControlNumberRange,
  keys: StepKeys = {}
) {
  const size = getStepSize(range, keys)
  const start = value ?? clampValue(0, range)
  return clampValue(
    roundToPrecision(start + direction * size, start, size),
    range
  )
}

/**
 * The points a pointer travels for one step: one, and more for a short range,
 * so 0 to 8 takes a hand's movement and not a twitch.
 */
function getScrubPoints({ min, max, step = 1 }: ControlNumberRange) {
  if (min === undefined || max === undefined || max <= min) return 1
  return Math.min(8, Math.max(1, 160 / ((max - min) / step)))
}

/**
 * A drag's value, always worked out from where it started, so a pointer that
 * comes back to its start brings the value back too.
 */
function scrubNumber({
  start,
  travel,
  step = 1,
  points = 1,
  min,
  max,
}: {
  start: number
  travel: number
  step?: number
  points?: number
  min?: number
  max?: number
}) {
  const steps = Math.trunc(travel / points)
  return clampValue(roundToPrecision(start + steps * step, start, step), {
    min,
    max,
  })
}

/** The number as its row writes it: float noise gone, no trailing zeros. */
function formatControlNumber(
  value: number | null | undefined,
  { step = 1, precision }: { step?: number; precision?: number } = {}
) {
  if (value === null || value === undefined || !Number.isFinite(value))
    return ""
  const stepDecimals = String(step).split(".")[1]?.length ?? 0
  return String(Number(value.toFixed(precision ?? Math.max(stepDecimals, 2))))
}

// MARK: Grouped numbers

/** Sets one axis and scales the others by the same factor. */
function scaleLinked<T extends Record<string, number>>(
  values: T,
  axis: keyof T,
  next: number
): T {
  const previous = values[axis] ?? 0
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => {
      if (key === axis || previous === 0) return [key, next]
      return [key, Number(((value * next) / previous).toFixed(2))]
    })
  ) as T
}

type Sides = { top: number; right: number; bottom: number; left: number }

type Corners = {
  topLeft: number
  topRight: number
  bottomRight: number
  bottomLeft: number
}

type SidesMode = "all" | "axis" | "each"

/** The fewest fields that can show the four sides. */
function getSidesMode({ top, right, bottom, left }: Sides): SidesMode {
  if (top === right && right === bottom && bottom === left) return "all"
  return top === bottom && left === right ? "axis" : "each"
}

function setSides<T extends Record<string, number>>(
  sides: T,
  keys: readonly (keyof T)[],
  value: number
): T {
  return { ...sides, ...Object.fromEntries(keys.map((key) => [key, value])) }
}

/** The angle of a point from a dial's centre: up is 0°, clockwise to 359°. */
function getAngleFromPoint(x: number, y: number, snap = 1) {
  "worklet"
  const degrees = (Math.atan2(x, -y) * 180) / Math.PI
  const snapped = Math.round(degrees / snap) * snap
  return (snapped + 360) % 360
}

// MARK: Search

type ControlEntry = {
  id: string
  label: string
  /** Other words people look for it by. */
  keywords?: readonly string[]
  /** The ids of the groups around it. */
  groups: readonly string[]
}

type ControlsSearchResult = {
  rows: ReadonlySet<string>
  groups: ReadonlySet<string>
}

/** The rows that hold every word of the query; null when it asks for nothing. */
function searchControls(
  entries: Iterable<ControlEntry>,
  query: string
): ControlsSearchResult | null {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return null
  const rows = new Set<string>()
  const groups = new Set<string>()
  for (const entry of entries) {
    const text = [entry.label, ...(entry.keywords ?? [])]
      .join(" ")
      .toLocaleLowerCase()
    if (!words.every((word) => text.includes(word))) continue
    rows.add(entry.id)
    for (const group of entry.groups) groups.add(group)
  }
  return { rows, groups }
}

// MARK: Props

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    isRecord(value) &&
    !("$$typeof" in value) &&
    Object.getPrototypeOf(value) === Object.prototype
  )
}

/**
 * Whether two sets of props would draw the same control. Data written inline,
 * such as `options={["One", "Two"]}`, counts by what it holds; functions and
 * elements by which ones they are.
 */
function isSameProps(previous: unknown, next: unknown): boolean {
  if (Object.is(previous, next)) return true
  if (Array.isArray(previous) && Array.isArray(next))
    return (
      previous.length === next.length &&
      previous.every((value, index) => isSameProps(value, next[index]))
    )
  if (!isPlainObject(previous) || !isPlainObject(next)) return false
  const keys = Object.keys(previous)
  return (
    keys.length === Object.keys(next).length &&
    keys.every(
      (key) => Object.hasOwn(next, key) && isSameProps(previous[key], next[key])
    )
  )
}

// MARK: Conditions

/**
 * When a row shows: while a value is on (`"shadow"`), while values are these
 * (`{ type: "spring" }`, or any of a list), or whatever a function decides.
 */
type ControlCondition =
  | string
  | Readonly<Record<string, unknown>>
  | ((values: ControlValues) => boolean)

/** The values a condition reads: none, some, or undefined for any of them. */
function getConditionPaths(
  condition: ControlCondition | undefined,
  scope?: string
): readonly string[] | undefined {
  if (condition === undefined) return []
  if (typeof condition === "function") return undefined
  const names =
    typeof condition === "string" ? [condition] : Object.keys(condition)
  return names.map((name) => joinPath(scope, name))
}

/** Whether a row belongs in the panel for these values. */
function matchesCondition(
  condition: ControlCondition | undefined,
  values: ControlValues,
  scope?: string
) {
  if (condition === undefined) return true
  if (typeof condition === "function") return condition(values)
  const read = (name: string) => getValueAt(values, joinPath(scope, name))
  if (typeof condition === "string") return Boolean(read(condition))
  return Object.entries(condition).every(([name, wanted]) =>
    Array.isArray(wanted)
      ? wanted.some((entry) => isSameValue(entry, read(name)))
      : isSameValue(wanted, read(name))
  )
}

// MARK: Variables

type ControlVariableOption = {
  name: string
  label: string
  /** What it stands for, and what a detached control keeps. */
  value: unknown
}

/** The variable a value follows; null for a value of its own. */
function getControlVariable(value: unknown) {
  return isRecord(value) &&
    Object.keys(value).length === 1 &&
    typeof value.variable === "string"
    ? value.variable
    : null
}

/** The values with every variable replaced by what it stands for. */
function resolveControlVariables<T>(
  values: T,
  variables: readonly ControlVariableOption[]
): T {
  const read = (value: unknown): unknown => {
    const name = getControlVariable(value)
    if (name !== null)
      return variables.find((option) => option.name === name)?.value
    if (Array.isArray(value)) return value.map(read)
    if (!isRecord(value)) return value
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, read(entry)])
    )
  }
  return read(values) as T
}

// MARK: Lists

/** The list with one item moved; the same list when there is nowhere to go. */
function moveListItem<T>(
  list: readonly T[],
  from: number,
  to: number
): readonly T[] {
  if (from === to || to < 0 || to >= list.length || !(from in list)) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item as T)
  return next
}

// MARK: Files

/** A file's size in a few characters: 640 B, 12 KB, 3.4 MB. */
function formatControlBytes(bytes: number) {
  if (bytes < 1000) return `${bytes} B`
  const units = ["KB", "MB", "GB"]
  let size = bytes / 1000
  let unit = 0
  while (size >= 999.5 && unit < units.length - 1) {
    size /= 1000
    unit += 1
  }
  return `${size < 10 ? Number(size.toFixed(1)) : Math.round(size)} ${units[unit]}`
}

/** The file's name in an address. A pasted or picked one without a name is an image. */
function getFileNameFromUrl(url: string) {
  if (/^(?:data|blob):/.test(url)) return "Image"
  const name = url.split(/[?#]/)[0]?.split("/").filter(Boolean).at(-1)
  try {
    return name ? decodeURIComponent(name) : "Image"
  } catch {
    return name ?? "Image"
  }
}

export {
  createControlsStore,
  evaluateNumberText,
  formatControlBytes,
  formatControlNumber,
  getAngleFromPoint,
  getControlVariable,
  getFileNameFromUrl,
  getScrubPoints,
  getSidesMode,
  getStepSize,
  getValueAt,
  isMixed,
  isSameProps,
  isSameValue,
  joinPath,
  getConditionPaths,
  matchesCondition,
  mergeControlValues,
  MIXED,
  moveListItem,
  resolveControlVariables,
  resolveNumberText,
  scaleLinked,
  scrubNumber,
  searchControls,
  setSides,
  setValueAt,
  stepNumber,
  toControlsJson,
}
export type {
  ControlChange,
  ControlCondition,
  ControlEntry,
  ControlNumberRange,
  ControlsListener,
  ControlsSearchResult,
  ControlsStore,
  ControlValues,
  ControlVariableOption,
  Corners,
  Mixed,
  Sides,
  SidesMode,
  StepKeys,
}
