// The shared state behind a canvas several people edit: every field of every
// element with the time it was last written and by whom. The later write wins,
// whatever order the messages arrive in, so everyone ends up with the same
// canvas and nothing has to be locked. Values of `data` are fields of their
// own, so two people changing two values of one node both keep theirs.

import { isSameCanvasValue } from "./canvas-history"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasNode,
  type CanvasPosition,
} from "./canvas-model"

type CanvasLiveKind = "node" | "edge" | "comment"

const KINDS = ["node", "edge", "comment"] as const

/** When a value was written, in ticks that go up with every message, and by whom. */
type CanvasLiveStamp = readonly [clock: number, client: string]

/** Some fields of one element, as they're sent. */
type CanvasLivePatch = {
  on: CanvasLiveKind
  id: string
  values: Readonly<Record<string, unknown>>
  /** Fields that no longer hold anything. */
  cleared?: readonly string[]
  /** When each was written; a change's own time when it has none. */
  stamps?: Readonly<Record<string, CanvasLiveStamp>>
}

type Register = { value: unknown; at: CanvasLiveStamp }
type Fields = Map<string, Register>
type Touched = Record<CanvasLiveKind, Set<string>>

/** Whether it's there; a deleted one keeps its fields and loses this. */
const ALIVE = "$alive"
/** Its place in the list, as a number between its neighbours'. */
const ORDER = "$order"
const DATA = "data."

/** What was there before anyone in the room wrote anything. */
const LOADED: CanvasLiveStamp = [0, ""]

/** How one person's canvas shows an element, or what they may do with it. */
const OWN_FIELDS = new Set([
  "id",
  "data",
  "selected",
  "dragging",
  "resizing",
  "measured",
  "draggable",
  "selectable",
  "connectable",
  "deletable",
  "focusable",
  "reconnectable",
  "className",
  "style",
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isPoint(value: unknown): value is CanvasPosition {
  return isRecord(value) && Number.isFinite(value.x) && Number.isFinite(value.y)
}

/** Whether a message can carry it: an icon or a callback stays with its app. */
function isShareable(value: unknown, level = 0): boolean {
  if (value === null || level > 24) return value === null
  if (Array.isArray(value))
    return value.every((item) => isShareable(item, level + 1))
  if (typeof value !== "object")
    return typeof value !== "function" && typeof value !== "symbol"
  const prototype: unknown = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return false
  return (
    !("$$typeof" in value) &&
    Object.values(value).every((item) => isShareable(item, level + 1))
  )
}

function isLater([clock, client]: CanvasLiveStamp, than: CanvasLiveStamp) {
  return clock === than[0] ? client > than[1] : clock > than[0]
}

/** A number for a text that's unlike that of any other. */
function getHash(text: string): number {
  let hash = 0x811c9dc5
  for (let at = 0; at < text.length; at++)
    hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193)
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  return (hash ^ (hash >>> 13)) | 0
}

/** An element as its fields, with `data` spread out and without what's private. */
function getSharedFields(
  element: Pick<CanvasNode | CanvasEdge, "id" | "data">
): Map<string, unknown> {
  const fields = new Map<string, unknown>()
  const put = (key: string, value: unknown) => {
    if (value !== undefined && isShareable(value)) fields.set(key, value)
  }
  for (const [key, value] of Object.entries(element))
    if (!OWN_FIELDS.has(key)) put(key, value)
  for (const [key, value] of Object.entries(element.data ?? {}))
    put(`${DATA}${key}`, value)
  return fields
}

type LiveDocument = ReturnType<typeof createLiveDocument>

function createLiveDocument() {
  const kinds: Record<CanvasLiveKind, Map<string, Fields>> = {
    node: new Map(),
    edge: new Map(),
    comment: new Map(),
  }

  let digest = 0
  /** Counts a write in, or out again: in any order they come to the same. */
  const count = (
    on: CanvasLiveKind,
    id: string,
    key: string,
    [clock, client]: CanvasLiveStamp
  ) => {
    digest ^= getHash(`${on} ${id} ${key} ${clock} ${client}`)
  }

  const read = (on: CanvasLiveKind, id: string, key: string): unknown =>
    kinds[on].get(id)?.get(key)?.value

  function write(
    on: CanvasLiveKind,
    id: string,
    key: string,
    value: unknown,
    at: CanvasLiveStamp
  ): boolean {
    let fields = kinds[on].get(id)
    const old = fields?.get(key)
    if (old && !isLater(at, old.at)) return false
    if (!fields) {
      fields = new Map()
      kinds[on].set(id, fields)
    }
    if (old) count(on, id, key, old.at)
    count(on, id, key, at)
    fields.set(key, { value, at })
    return true
  }

  const isAlive = (on: CanvasLiveKind, id: string) =>
    read(on, id, ALIVE) === true

  // MARK: From the document to a canvas

  const getParentId = (id: string) => {
    const parentId = read("node", id, "parentId")
    return typeof parentId === "string" ? parentId : undefined
  }

  /** Where a node is on the canvas, deleted or not. */
  function getPlace(id: string): CanvasPosition | null {
    let x = 0
    let y = 0
    const seen = new Set<string>()
    for (
      let at: string | undefined = id;
      at && !seen.has(at);
      at = getParentId(at)
    ) {
      seen.add(at)
      const position = read("node", at, "position")
      if (!isPoint(position)) return at === id ? null : { x, y }
      x += position.x
      y += position.y
    }
    return { x, y }
  }

  /**
   * Whether a node leads back to itself: two people put each of two groups in
   * the other. The first by id lets go, the same one on every canvas.
   */
  function isLoose(id: string) {
    const loop = [id]
    let at = getParentId(id)
    while (at !== undefined && at !== id && !loop.includes(at)) {
      loop.push(at)
      at = getParentId(at)
    }
    return at === id && loop.every((other) => id <= other)
  }

  function getValues(on: CanvasLiveKind, id: string) {
    const own: [string, unknown][] = []
    const data: [string, unknown][] = []
    for (const [key, { value }] of kinds[on].get(id) ?? []) {
      if (value === undefined || key.startsWith("$")) continue
      if (key.startsWith(DATA)) data.push([key.slice(DATA.length), value])
      else own.push([key, value])
    }
    return {
      own: Object.fromEntries(own),
      data: Object.fromEntries(data) as CanvasData,
    }
  }

  /** The node as everyone sees it, or null when there's none. */
  function getNode(id: string): CanvasNode | null {
    if (!isAlive("node", id)) return null
    const { own, data } = getValues("node", id)
    if (!isPoint(own.position)) return null
    const node = { ...own, id, data } as CanvasNode
    const { parentId } = node
    if (parentId === undefined) return node
    // Its group went while someone else was putting it in there.
    if (isAlive("node", parentId) && !isLoose(id)) return node
    const {
      parentId: _parentId,
      extent: _extent,
      ...rest
    } = node as CanvasNode & {
      extent?: unknown
    }
    return {
      ...rest,
      position: isAlive("node", parentId)
        ? node.position
        : (getPlace(id) ?? node.position),
    }
  }

  /** A line whose end isn't there isn't either. */
  function getEdge(id: string): CanvasEdge | null {
    if (!isAlive("edge", id)) return null
    const { own, data } = getValues("edge", id)
    const { source, target } = own
    if (typeof source !== "string" || typeof target !== "string") return null
    if (!isAlive("node", source) || !isAlive("node", target)) return null
    return {
      ...own,
      id,
      ...(Object.keys(data).length > 0 ? { data } : {}),
    } as CanvasEdge
  }

  function getOrder(on: CanvasLiveKind, id: string): number {
    const order = read(on, id, ORDER)
    return typeof order === "number" ? order : Number.MAX_SAFE_INTEGER
  }

  // MARK: From a canvas to the document

  /** What differs between an element and what's known of it, as fields to write. */
  function getDifference(
    on: CanvasLiveKind,
    element: Pick<CanvasNode | CanvasEdge, "id" | "data">
  ): [key: string, value: unknown][] {
    const fields = getSharedFields(element)
    const known = kinds[on].get(element.id)
    const different: [string, unknown][] = []
    for (const [key, value] of fields)
      if (!isSameCanvasValue(known?.get(key)?.value, value))
        different.push([key, value])
    for (const [key, { value }] of known ?? [])
      if (value !== undefined && !key.startsWith("$") && !fields.has(key))
        different.push([key, undefined])
    return different
  }

  /** What two states of a list differ in, by the elements that aren't the same. */
  function getListDifference(
    on: CanvasLiveKind,
    before: readonly (CanvasNode | CanvasEdge)[],
    after: readonly (CanvasNode | CanvasEdge)[]
  ): CanvasLivePatch[] {
    if (before === after) return []
    const left = new Map(before.map((element) => [element.id, element]))
    const patches: CanvasLivePatch[] = []
    // What a new one goes before, worked out once there is one.
    let nextOrders: (number | undefined)[] | null = null
    const getNextOrder = (index: number) => {
      if (!nextOrders) {
        nextOrders = []
        let next: number | undefined
        for (let at = after.length - 1; at >= 0; at--) {
          nextOrders[at] = next
          const { id } = after[at] ?? { id: "" }
          if (isAlive(on, id)) next = getOrder(on, id)
        }
      }
      return nextOrders[index]
    }
    let last = 0
    for (const [index, element] of after.entries()) {
      const { id } = element
      const old = left.get(id)
      left.delete(id)
      const fields = old === element ? [] : getDifference(on, element)
      if (!isAlive(on, id)) {
        const next = getNextOrder(index)
        last = next === undefined ? last + 1 : (last + next) / 2
        fields.push([ALIVE, true], [ORDER, last])
      } else last = getOrder(on, id)
      if (fields.length > 0) patches.push(createPatch(on, id, fields))
    }
    for (const id of left.keys())
      if (isAlive(on, id)) patches.push(createPatch(on, id, [[ALIVE, false]]))
    return patches
  }

  // MARK: Messages

  /** Takes in what others wrote. Returns the elements that are different now. */
  function merge(
    patches: readonly CanvasLivePatch[],
    at: CanvasLiveStamp = LOADED
  ): Touched {
    const touched: Touched = {
      node: new Set(),
      edge: new Set(),
      comment: new Set(),
    }
    for (const { on, id, values, cleared = [], stamps = {} } of patches) {
      const put = (key: string, value: unknown) => {
        if (write(on, id, key, value, stamps[key] ?? at)) touched[on].add(id)
      }
      for (const [key, value] of Object.entries(values)) put(key, value)
      for (const key of cleared) put(key, undefined)
    }
    return touched
  }

  /** Everything that's known, or the part of it that's asked for. */
  function getState(
    isWanted: (
      at: CanvasLiveStamp,
      on: CanvasLiveKind,
      id: string,
      key: string
    ) => boolean = () => true
  ): CanvasLivePatch[] {
    const patches: CanvasLivePatch[] = []
    for (const on of KINDS)
      for (const [id, fields] of kinds[on]) {
        const sent = [...fields].filter(([key, { at }]) =>
          isWanted(at, on, id, key)
        )
        if (sent.length === 0) continue
        const stamps = sent.flatMap(([key, { at }]) =>
          at[0] > 0 ? [[key, at] as const] : []
        )
        patches.push({
          ...createPatch(
            on,
            id,
            sent.map(([key, { value }]) => [key, value])
          ),
          ...(stamps.length > 0 ? { stamps: Object.fromEntries(stamps) } : {}),
        })
      }
    return patches
  }

  /** What was written here later than what a state holds, or isn't in it. */
  function getLaterThan(patches: readonly CanvasLivePatch[]) {
    const theirs = new Map(
      patches.map(({ on, id, values, cleared = [], stamps = {} }) => [
        `${on} ${id}`,
        new Map(
          [...Object.keys(values), ...cleared].map((key) => [
            key,
            stamps[key] ?? LOADED,
          ])
        ),
      ])
    )
    return getState((at, on, id, key) => {
      const known = theirs.get(`${on} ${id}`)?.get(key) ?? LOADED
      return isLater(at, known)
    })
  }

  /** Makes way for another room's state, but for what's to go on top of it. */
  function forget(isKept: (at: CanvasLiveStamp) => boolean) {
    for (const on of KINDS)
      for (const [id, fields] of kinds[on]) {
        for (const [key, { at }] of fields) {
          if (isKept(at)) continue
          count(on, id, key, at)
          fields.delete(key)
        }
        if (fields.size === 0) kinds[on].delete(id)
      }
  }

  return {
    read,
    write,
    isAlive,
    getNode,
    getEdge,
    getOrder,
    getPlace,
    getIds: (on: CanvasLiveKind) => [...kinds[on].keys()],
    getKeys: (on: CanvasLiveKind, id: string) => [
      ...(kinds[on].get(id)?.keys() ?? []),
    ],
    getListDifference,
    merge,
    getState,
    getLaterThan,
    /** The same on two canvases that know the same writes. */
    getDigest: () => digest,
    forget,
  }
}

function createPatch(
  on: CanvasLiveKind,
  id: string,
  fields: readonly (readonly [key: string, value: unknown])[]
): CanvasLivePatch {
  const cleared = fields.flatMap(([key, value]) =>
    value === undefined ? [key] : []
  )
  return {
    on,
    id,
    values: Object.fromEntries(
      fields.filter(([, value]) => value !== undefined)
    ),
    ...(cleared.length > 0 ? { cleared } : {}),
  }
}

// MARK: Reading what arrives

const MOST_TICKS = 2 ** 50

function readStamp(value: unknown): CanvasLiveStamp | null {
  if (!Array.isArray(value)) return null
  const [clock, client]: unknown[] = value
  return typeof clock === "number" &&
    Number.isSafeInteger(clock) &&
    clock >= 0 &&
    clock < MOST_TICKS &&
    typeof client === "string"
    ? [clock, client]
    : null
}

/** The patches in a message, without the ones that make no sense. */
function readPatches(value: unknown): CanvasLivePatch[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item: unknown): CanvasLivePatch[] => {
    if (!isRecord(item)) return []
    const { on, id, values, cleared, stamps } = item
    if (on !== "node" && on !== "edge" && on !== "comment") return []
    if (typeof id !== "string" || id === "" || !isRecord(values)) return []
    return [
      {
        on,
        id,
        values,
        ...(Array.isArray(cleared)
          ? { cleared: cleared.filter((key) => typeof key === "string") }
          : {}),
        ...(isRecord(stamps)
          ? {
              stamps: Object.fromEntries(
                Object.entries(stamps).flatMap(([key, stamp]) => {
                  const at = readStamp(stamp)
                  return at ? [[key, at]] : []
                })
              ),
            }
          : {}),
      },
    ]
  })
}

/** The latest time in some patches, for this canvas's own to go on from. */
function getLastTick(patches: readonly CanvasLivePatch[]): number {
  let last = 0
  for (const { stamps } of patches)
    for (const [clock] of Object.values(stamps ?? {}))
      last = Math.max(last, clock)
  return last
}

export {
  ALIVE,
  createLiveDocument,
  createPatch,
  DATA,
  getLastTick,
  getSharedFields,
  isPoint,
  isRecord,
  LOADED,
  ORDER,
  readPatches,
  readStamp,
  type CanvasLiveKind,
  type CanvasLivePatch,
  type CanvasLiveStamp,
  type LiveDocument,
}
