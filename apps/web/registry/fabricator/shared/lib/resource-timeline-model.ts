// The Resource Timeline's rules as pure functions: the rows a list of
// resources makes, which lane each event takes, how tall a row is, which rows
// are in view, what a drag or a key does to an event, and what stands in its
// way. No React and no DOM, so the website and React Native share it.
//
// Positions are in slots of a `TimelineAxis` and heights in lanes; a
// renderer turns both into pixels.

import {
  type CalendarEvent,
  type EventCalendarBusinessHours,
  type EventCalendarColor,
  formatEventDate,
  getEventTimes,
  parseEventDate,
  setEventTimes,
} from "./event-calendar-model"
import {
  type AxisStretch,
  getAxisSpan,
  getAxisTime,
  getSnapSteps,
  getSnapUnits,
  moveAxisTime,
  snapAxisTime,
  type TimelineAxis,
} from "./timeline-axis-model"

// --- Types -------------------------------------------------------------------

type TimelineResource<TData = unknown> = {
  id: string
  title: string
  /** Nests it under another resource: a room inside a room. */
  parentId?: string
  /** Its events' colour when the timeline colours by resource. */
  color?: EventCalendarColor
  /** `false` stops events being created, moved or changed on its row. */
  editable?: boolean
  /** Its own working hours, or none. */
  businessHours?: EventCalendarBusinessHours | false
  /** Whether events may share time on its row. */
  allowOverlap?: boolean
  /** The app's own fields, for columns and grouping. */
  data?: TData
}

type ResourceNode<TData = unknown> = {
  resource: TimelineResource<TData>
  children: ResourceNode<TData>[]
}

type ResourceTree<TData = unknown> = {
  /** In first-seen order; one group with no name when nothing groups. */
  groups: { name: string | null; roots: ResourceNode<TData>[] }[]
  byId: ReadonlyMap<string, ResourceNode<TData>>
}

type ResourceTimelineRow<TData = unknown> = {
  /** A resource's id, `group:<name>`, or `unassigned`. */
  key: string
  kind: "group" | "resource" | "unassigned"
  title: string
  resource?: TimelineResource<TData>
  depth: number
  parentKey?: string
  hasChildren: boolean
  isExpanded: boolean
}

type TimelineItem<TData = unknown> = {
  event: CalendarEvent<TData>
  from: number
  to: number
  startsBefore: boolean
  endsAfter: boolean
  lane: number
}

type TimelineMore<TData = unknown> = {
  key: string
  from: number
  to: number
  lane: number
  items: TimelineItem<TData>[]
}

type TimelineRowLayout<TData = unknown> = {
  /** 0 for a group header, which holds no events. */
  lanes: number
  items: TimelineItem<TData>[]
  /** Events past the last lane, folded where they overlap. */
  more: TimelineMore<TData>[]
  /** When a collapsed row's children are busy. */
  summary: AxisStretch[]
}

type TimelineCursor = {
  /** The row's key. */
  key: string
  /** A slot, or `null` on the row's name. */
  offset: number | null
}

type TimelineDrag<TData = unknown> = {
  kind: "move" | "resize-start" | "resize-end" | "create"
  event: CalendarEvent<TData>
  /** The row it was picked up from; `null` for the unassigned row. */
  resourceId: string | null
  /** Where the pointer went down, in slots. */
  grab: number
}

const UNASSIGNED_KEY = "unassigned"
const NO_STRETCHES: AxisStretch[] = []

class ResourceTimelineTreeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ResourceTimelineTreeError"
  }
}

// --- Rows --------------------------------------------------------------------

const toGroupKey = (name: string) => `group:${name}`

function buildResourceTree<TData>(
  resources: readonly TimelineResource<TData>[],
  groupBy?: (resource: TimelineResource<TData>) => string
): ResourceTree<TData> {
  const byId = new Map<string, ResourceNode<TData>>()
  for (const resource of resources) {
    if (byId.has(resource.id)) {
      throw new ResourceTimelineTreeError(
        `The resource "${resource.id}" is listed twice.`
      )
    }
    byId.set(resource.id, { resource, children: [] })
  }
  const groups = new Map<string | null, ResourceNode<TData>[]>()
  let placed = 0
  for (const node of byId.values()) {
    const { id, parentId } = node.resource
    if (parentId !== undefined) {
      const parent = byId.get(parentId)
      if (!parent) {
        throw new ResourceTimelineTreeError(
          `The resource "${id}" has the parent "${parentId}", which isn't listed.`
        )
      }
      parent.children.push(node)
      continue
    }
    const name = groupBy ? groupBy(node.resource) : null
    const roots = groups.get(name)
    if (roots) roots.push(node)
    else groups.set(name, [node])
  }
  // Everything hangs from a root unless parents point at each other.
  const pending = [...groups.values()].flat()
  while (pending.length > 0) {
    const node = pending.pop()
    if (!node) break
    placed += 1
    pending.push(...node.children)
  }
  if (placed !== byId.size) {
    throw new ResourceTimelineTreeError("The resources' parents form a cycle.")
  }
  return {
    groups: [...groups].map(([name, roots]) => ({ name, roots })),
    byId,
  }
}

function getResourceRows<TData>(
  tree: ResourceTree<TData>,
  {
    collapsed,
    unassigned = false,
  }: {
    collapsed: ReadonlySet<string>
    /** Adds a first row for events on no resource; its name, or the usual one. */
    unassigned?: boolean | string
  }
): ResourceTimelineRow<TData>[] {
  const rows: ResourceTimelineRow<TData>[] = []
  if (unassigned) {
    rows.push({
      key: UNASSIGNED_KEY,
      kind: "unassigned",
      title: typeof unassigned === "string" ? unassigned : "Unassigned",
      depth: 0,
      hasChildren: false,
      isExpanded: false,
    })
  }
  const visit = (
    node: ResourceNode<TData>,
    depth: number,
    parentKey: string | undefined
  ) => {
    const { id, title } = node.resource
    const isExpanded = node.children.length > 0 && !collapsed.has(id)
    rows.push({
      key: id,
      kind: "resource",
      title,
      resource: node.resource,
      depth,
      parentKey,
      hasChildren: node.children.length > 0,
      isExpanded,
    })
    if (!isExpanded) return
    for (const child of node.children) visit(child, depth + 1, id)
  }
  for (const { name, roots } of tree.groups) {
    if (name === null) {
      for (const root of roots) visit(root, 0, undefined)
      continue
    }
    const key = toGroupKey(name)
    const isExpanded = !collapsed.has(key)
    rows.push({
      key,
      kind: "group",
      title: name,
      depth: 0,
      hasChildren: true,
      isExpanded,
    })
    if (!isExpanded) continue
    for (const root of roots) visit(root, 1, key)
  }
  return rows
}

/** Every key that can collapse: groups and resources with children. */
function getCollapsibleKeys<TData>(tree: ResourceTree<TData>) {
  const keys: string[] = []
  for (const { name } of tree.groups) {
    if (name !== null) keys.push(toGroupKey(name))
  }
  for (const [id, node] of tree.byId) {
    if (node.children.length > 0) keys.push(id)
  }
  return keys
}

/** The resources a collapsed row hides. */
function getHiddenResourceIds<TData>(
  tree: ResourceTree<TData>,
  row: ResourceTimelineRow<TData>
) {
  const pending =
    row.kind === "group"
      ? (tree.groups.find(
          (group) => group.name !== null && toGroupKey(group.name) === row.key
        )?.roots ?? [])
      : (tree.byId.get(row.key)?.children ?? [])
  const ids: string[] = []
  const queue = [...pending]
  while (queue.length > 0) {
    const node = queue.pop()
    if (!node) break
    ids.push(node.resource.id)
    queue.push(...node.children)
  }
  return ids
}

// --- Layout ------------------------------------------------------------------

type Box<TData> = Omit<TimelineItem<TData>, "lane">

type TimelineLayoutCache<TData = unknown> = {
  axis?: TimelineAxis
  maxLanes?: number
  /** `null` for an event the axis doesn't show. */
  boxes: WeakMap<CalendarEvent<TData>, Box<TData> | null>
  rows: Map<string, { boxes: Box<TData>[]; layout: TimelineRowLayout<TData> }>
}

/**
 * What one timeline keeps between layouts: where each event sits, and each
 * row's lanes. A change then lays out the rows it touched and no other.
 */
function createTimelineLayoutCache<
  TData = unknown,
>(): TimelineLayoutCache<TData> {
  return { boxes: new WeakMap(), rows: new Map() }
}

function isSameList<T>(a: readonly T[], b: readonly T[]) {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

/** The first lane free at each event's start, longest first on a tie. */
function packLanes<TData>(
  boxes: Box<TData>[],
  maxLanes: number
): TimelineRowLayout<TData> {
  const sorted = [...boxes].sort(
    (a, b) =>
      a.from - b.from ||
      b.to - a.to ||
      (a.event.id < b.event.id ? -1 : a.event.id > b.event.id ? 1 : 0)
  )
  const ends: number[] = []
  const placed: TimelineItem<TData>[] = sorted.map((box) => {
    let lane = ends.findIndex((end) => end <= box.from)
    if (lane === -1) lane = ends.length
    ends[lane] = Math.max(box.to, box.from + 1e-9)
    return { ...box, lane }
  })
  if (ends.length <= maxLanes) {
    return {
      lanes: Math.max(1, ends.length),
      items: placed,
      more: [],
      summary: NO_STRETCHES,
    }
  }
  // The last lane holds what doesn't fit, folded where it overlaps.
  const last = maxLanes - 1
  const items = placed.filter((item) => item.lane < last)
  const more: TimelineMore<TData>[] = []
  for (const item of placed) {
    if (item.lane < last) continue
    const open = more[more.length - 1]
    if (open && item.from < open.to) {
      open.to = Math.max(open.to, item.to)
      open.items.push(item)
    } else {
      more.push({
        key: item.event.id,
        from: item.from,
        to: item.to,
        lane: last,
        items: [item],
      })
    }
  }
  for (const cluster of more) {
    const [only] = cluster.items
    if (cluster.items.length === 1 && only) items.push({ ...only, lane: last })
  }
  return {
    lanes: maxLanes,
    items,
    more: more.filter((cluster) => cluster.items.length > 1),
    summary: NO_STRETCHES,
  }
}

function mergeStretches(boxes: AxisStretch[]): AxisStretch[] {
  const merged: AxisStretch[] = []
  for (const { from, to } of [...boxes].sort((a, b) => a.from - b.from)) {
    const last = merged[merged.length - 1]
    if (last && from <= last.to) last.to = Math.max(last.to, to)
    else merged.push({ from, to })
  }
  return merged
}

const GROUP_LAYOUT = {
  lanes: 0,
  items: [],
  more: [],
  summary: NO_STRETCHES,
} satisfies TimelineRowLayout<never>

/** One layout per row, in the rows' order. */
function layoutTimeline<TData, TResource = unknown>({
  axis,
  rows,
  tree,
  events,
  maxLanes,
  cache,
}: {
  axis: TimelineAxis
  rows: readonly ResourceTimelineRow<TResource>[]
  tree: ResourceTree<TResource>
  events: readonly CalendarEvent<TData>[]
  maxLanes: number
  cache: TimelineLayoutCache<TData>
}): TimelineRowLayout<TData>[] {
  if (cache.axis !== axis || cache.maxLanes !== maxLanes) {
    cache.axis = axis
    cache.maxLanes = maxLanes
    cache.boxes = new WeakMap()
    cache.rows = new Map()
  }
  const buckets = new Map<string, Box<TData>[]>()
  const place = (key: string, box: Box<TData>) => {
    const bucket = buckets.get(key)
    if (bucket) bucket.push(box)
    else buckets.set(key, [box])
  }
  for (const event of events) {
    let box = cache.boxes.get(event)
    if (box === undefined) {
      const times = getEventTimes(event, axis.timeZone)
      const span = getAxisSpan(axis, +times.start, +times.end)
      box = span ? { event, ...span } : null
      cache.boxes.set(event, box)
    }
    if (!box) continue
    let isPlaced = false
    for (const id of new Set(event.resourceIds)) {
      if (!tree.byId.has(id)) continue
      isPlaced = true
      place(id, box)
    }
    if (!isPlaced) place(UNASSIGNED_KEY, box)
  }

  return rows.map((row) => {
    const own = row.kind === "group" ? [] : (buckets.get(row.key) ?? [])
    const hidden =
      row.hasChildren && !row.isExpanded
        ? getHiddenResourceIds(tree, row).flatMap((id) => buckets.get(id) ?? [])
        : []
    const boxes = hidden.length > 0 ? [...own, ...hidden] : own
    const cached = cache.rows.get(row.key)
    if (cached && isSameList(cached.boxes, boxes)) return cached.layout
    const base = row.kind === "group" ? GROUP_LAYOUT : packLanes(own, maxLanes)
    const layout =
      hidden.length > 0 ? { ...base, summary: mergeStretches(hidden) } : base
    cache.rows.set(row.key, { boxes, layout })
    return layout
  })
}

// --- Heights and windows -----------------------------------------------------

type TimelineRowSizes = {
  /** One lane, with its gap. */
  lane: number
  /** Above and below a row's lanes, together. */
  padding: number
  /** A group header. */
  group: number
}

/** Each row's top, and the end of the last one. */
function getRowOffsets(
  layouts: readonly { lanes: number }[],
  { lane, padding, group }: TimelineRowSizes
) {
  const offsets = new Float64Array(layouts.length + 1)
  let top = 0
  layouts.forEach(({ lanes }, index) => {
    offsets[index] = top
    top += lanes === 0 ? group : lanes * lane + padding
  })
  offsets[layouts.length] = top
  return offsets
}

/** The row at a height, the nearest one outside. -1 when there are none. */
function findRowAt(offsets: ArrayLike<number>, y: number) {
  let low = 0
  let high = offsets.length - 2
  let found = high < 0 ? -1 : 0
  while (low <= high) {
    const middle = (low + high) >> 1
    if ((offsets[middle] ?? 0) <= y) {
      found = middle
      low = middle + 1
    } else high = middle - 1
  }
  return found
}

function getVisibleRows(
  offsets: ArrayLike<number>,
  top: number,
  height: number,
  buffer: number
) {
  return {
    first: findRowAt(offsets, top - buffer),
    last: findRowAt(offsets, Math.max(top, top + height + buffer - 1)),
  }
}

// --- Changes -----------------------------------------------------------------

/** The resources with one swapped for another; `null` is no resource. */
function replaceResource(
  resourceIds: readonly string[] | undefined,
  from: string | null,
  to: string | null
) {
  const ids = resourceIds ?? []
  if (from === to) return [...ids]
  const swapped =
    from !== null && ids.includes(from)
      ? ids.flatMap((id) => (id === from ? (to === null ? [] : [to]) : [id]))
      : to === null
        ? [...ids]
        : [...ids, to]
  return [...new Set(swapped)]
}

function withResources<TData>(
  event: CalendarEvent<TData>,
  resourceIds: string[]
): CalendarEvent<TData> {
  if (isSameList(event.resourceIds ?? [], resourceIds)) return event
  const next = { ...event, resourceIds }
  if (resourceIds.length === 0) delete (next as CalendarEvent).resourceIds
  return next
}

/** The event a drag makes of the one it picked up, at a position on a row. */
function getDragResult<TData>({
  axis,
  drag,
  offset,
  resourceId,
  snapMinutes,
  isTimeLocked = false,
}: {
  axis: TimelineAxis
  drag: TimelineDrag<TData>
  offset: number
  resourceId: string | null
  snapMinutes: number
  isTimeLocked?: boolean
}): CalendarEvent<TData> {
  const { event, kind, grab } = drag
  const { timeZone } = axis
  if (kind === "create") {
    const snap = getSnapUnits(axis, snapMinutes)
    const from = Math.min(grab, offset)
    const to = Math.max(grab, offset)
    const start = snapAxisTime(axis, from, snapMinutes)
    const end = snapAxisTime(axis, to + snap, snapMinutes, "floor", "end")
    return setEventTimes(
      event,
      {
        start: new Date(start),
        end: new Date(end > start ? end : axis.end),
        allDay: axis.unit === "day",
      },
      timeZone
    )
  }

  const times = getEventTimes(event, timeZone)
  const dayAxis = { unit: "day", timeZone } as const
  const stepAxis = times.allDay ? dayAxis : axis
  const steps = isTimeLocked
    ? 0
    : getSnapSteps(
        times.allDay ? { ...axis, unit: "day" } : axis,
        grab,
        offset,
        snapMinutes
      )
  const move = (time: Date) => moveAxisTime(stepAxis, +time, steps, snapMinutes)

  if (kind === "move") {
    const moved =
      steps === 0
        ? event
        : setEventTimes(
            event,
            {
              start: new Date(move(times.start)),
              end: new Date(move(times.end)),
              allDay: times.allDay,
            },
            timeZone
          )
    return withResources(
      moved,
      replaceResource(event.resourceIds, drag.resourceId, resourceId)
    )
  }

  if (steps === 0) return event
  // A snap is the shortest an event gets; in day slots a timed one keeps at
  // least the snap on the clock, not a day.
  const shortest = times.allDay
    ? { axis: dayAxis, steps: 1 }
    : { axis: { unit: "hour", timeZone } as const, steps: 1 }
  const isStart = kind === "resize-start"
  const start = isStart
    ? Math.min(
        move(times.start),
        moveAxisTime(shortest.axis, +times.end, -shortest.steps, snapMinutes)
      )
    : +times.start
  const end = isStart
    ? +times.end
    : Math.max(
        move(times.end),
        moveAxisTime(shortest.axis, +times.start, shortest.steps, snapMinutes)
      )
  return setEventTimes(
    event,
    { start: new Date(start), end: new Date(end), allDay: times.allDay },
    timeZone
  )
}

/** A new event at a click or a tap: the slot it fell in, a default length. */
function getSlotDraft<TData>({
  axis,
  event,
  offset,
  settings: { slotMinutes, eventMinutes },
}: {
  axis: TimelineAxis
  event: CalendarEvent<TData>
  offset: number
  settings: { slotMinutes: number; eventMinutes: number }
}): CalendarEvent<TData> {
  const allDay = axis.unit === "day"
  const start = snapAxisTime(axis, offset, slotMinutes)
  const end = allDay
    ? snapAxisTime(axis, offset + 1, slotMinutes, "floor", "end")
    : start + eventMinutes * 60_000
  return setEventTimes(
    event,
    { start: new Date(start), end: new Date(end), allDay },
    axis.timeZone
  )
}

// Where a timed item dropped on a whole day starts.
const DAY_DROP_TIME = "09:00:00"

/** Where something dropped on a slot starts: on the snap, or on its day. */
function getSlotPlace({
  axis,
  item,
  offset,
  slotMinutes,
}: {
  axis: TimelineAxis
  /** What's dropped; one without a length fills a day slot. */
  item: { allDay?: boolean; minutes?: number }
  offset: number
  slotMinutes: number
}): { start: Date; allDay: boolean } {
  const start = new Date(snapAxisTime(axis, offset, slotMinutes))
  if (axis.unit === "hour") return { start, allDay: item.allDay ?? false }
  const allDay = item.allDay ?? !item.minutes
  if (allDay) return { start, allDay }
  const day = formatEventDate(start, "date", axis.timeZone)
  return {
    allDay,
    start: parseEventDate(`${day}T${DAY_DROP_TIME}`, axis.timeZone),
  }
}

/** The first event that shares time with another on a resource. */
function findOverlap<TData>(
  events: readonly CalendarEvent<TData>[],
  next: CalendarEvent<TData>,
  resourceId: string,
  timeZone?: string
) {
  const { start, end } = getEventTimes(next, timeZone)
  return events.find((event) => {
    if (event.id === next.id || event.status === "cancelled") return false
    if (!event.resourceIds?.includes(resourceId)) return false
    const times = getEventTimes(event, timeZone)
    return times.start < end && times.end > start
  })
}

// --- Keyboard ----------------------------------------------------------------

const PAGE_ROWS = 10

/** Where the focus cursor goes for a key, or which row opens or closes. */
function moveTimelineCursor<TData>(
  cursor: TimelineCursor,
  key: string,
  {
    rows,
    axis,
  }: { rows: readonly ResourceTimelineRow<TData>[]; axis: TimelineAxis }
): { cursor: TimelineCursor; toggle?: string } {
  const index = Math.max(
    0,
    rows.findIndex((row) => row.key === cursor.key)
  )
  const row = rows[index]
  if (!row) return { cursor }
  const lastSlot = axis.ticks[axis.ticks.length - 1]?.offset ?? 0
  const toRow = (next: number) => {
    const target = rows[Math.max(0, Math.min(rows.length - 1, next))] ?? row
    return { cursor: { key: target.key, offset: cursor.offset } }
  }
  switch (key) {
    case "ArrowDown":
      return toRow(index + 1)
    case "ArrowUp":
      return toRow(index - 1)
    case "PageDown":
      return toRow(index + PAGE_ROWS)
    case "PageUp":
      return toRow(index - PAGE_ROWS)
    case "Home":
      return {
        cursor: { key: row.key, offset: cursor.offset === null ? null : 0 },
      }
    case "End":
      return { cursor: { key: row.key, offset: lastSlot } }
    case "ArrowRight": {
      if (cursor.offset !== null) {
        const offset = Math.min(lastSlot, Math.floor(cursor.offset) + 1)
        return { cursor: { key: row.key, offset } }
      }
      if (row.hasChildren && !row.isExpanded) return { cursor, toggle: row.key }
      if (row.kind === "group") return toRow(index + 1)
      return { cursor: { key: row.key, offset: 0 } }
    }
    case "ArrowLeft": {
      if (cursor.offset !== null) {
        const offset = cursor.offset <= 0 ? null : Math.ceil(cursor.offset) - 1
        return { cursor: { key: row.key, offset } }
      }
      if (row.hasChildren && row.isExpanded) return { cursor, toggle: row.key }
      return row.parentKey === undefined
        ? { cursor }
        : { cursor: { key: row.parentKey, offset: null } }
    }
    default:
      return { cursor }
  }
}

/** A picked-up event after a key, and the row it's on; nothing for others. */
function nudgeTimelineEvent<TData, TResource = unknown>(
  picked: { event: CalendarEvent<TData>; resourceId: string | null },
  key: string,
  { shiftKey = false }: { shiftKey?: boolean },
  {
    rows,
    axis,
    snapMinutes,
  }: {
    rows: readonly ResourceTimelineRow<TResource>[]
    axis: Pick<TimelineAxis, "unit" | "timeZone">
    snapMinutes: number
  }
): typeof picked | undefined {
  const { event, resourceId } = picked
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const steps = key === "ArrowLeft" ? -1 : 1
    const times = getEventTimes(event, axis.timeZone)
    const stepAxis = times.allDay
      ? ({ unit: "day", timeZone: axis.timeZone } as const)
      : axis
    const end = moveAxisTime(stepAxis, +times.end, steps, snapMinutes)
    const start = shiftKey
      ? +times.start
      : moveAxisTime(stepAxis, +times.start, steps, snapMinutes)
    if (end <= start) return picked
    return {
      resourceId,
      event: setEventTimes(
        event,
        { start: new Date(start), end: new Date(end), allDay: times.allDay },
        axis.timeZone
      ),
    }
  }
  if (key !== "ArrowUp" && key !== "ArrowDown") return undefined
  const targets = rows.filter(
    (row) => row.kind === "resource" && row.resource?.editable !== false
  )
  const index = targets.findIndex((row) => row.key === resourceId)
  const target = targets[index + (key === "ArrowUp" ? -1 : 1)]
  if (!target) return picked
  return {
    resourceId: target.key,
    event: withResources(
      event,
      replaceResource(event.resourceIds, resourceId, target.key)
    ),
  }
}

/** The instant a cursor's slot starts at. */
function getCursorTime(axis: TimelineAxis, offset: number) {
  return new Date(getAxisTime(axis, offset))
}

export {
  buildResourceTree,
  createTimelineLayoutCache,
  findOverlap,
  findRowAt,
  getCollapsibleKeys,
  getCursorTime,
  getDragResult,
  getResourceRows,
  getRowOffsets,
  getSlotDraft,
  getSlotPlace,
  getVisibleRows,
  layoutTimeline,
  moveTimelineCursor,
  nudgeTimelineEvent,
  replaceResource,
  ResourceTimelineTreeError,
  UNASSIGNED_KEY,
  withResources,
  type ResourceTimelineRow,
  type ResourceTree,
  type TimelineCursor,
  type TimelineDrag,
  type TimelineItem,
  type TimelineLayoutCache,
  type TimelineMore,
  type TimelineResource,
  type TimelineRowLayout,
  type TimelineRowSizes,
}
