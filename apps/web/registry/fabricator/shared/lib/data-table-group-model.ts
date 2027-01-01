// Rows in groups: by a status, one person, a checkbox or the app's own rule.
// The rows stay a flat list, in the order of their groups, and a layout says
// what to draw at each place from the counts alone. Folding a group of 9,000
// rows costs as much as folding one of nine, and rows still on a server have
// their place before they arrive.

import { type DataTableOption } from "./data-table-model"

/** What the rows of a group share. Rows without one are the group `""`. */
export type DataTableGroup = Omit<DataTableOption, "value"> & { id: string }

/** What a loader returns beside the rows, in the order they come. */
export type DataTableGroupCount = DataTableGroup & { count: number }

export type DataTableGroupingState = {
  /** A column's id, or a name of the app's own with `getGroup`; null for none. */
  by: string | null
  /** Folded: only the header shows. */
  collapsed: readonly string[]
  /** Not shown at all, header included. */
  hidden: readonly string[]
}

/** A group in the table, and the part of it that is drawn. */
export type DataTableGroupPlace = DataTableGroupCount & {
  isCollapsed: boolean
  /** Its rows go on from the page before. */
  isContinued: boolean
}

export type DataTableEntry =
  | { kind: "group"; group: DataTableGroupPlace }
  | {
      kind: "row"
      group: DataTableGroupPlace
      /** The row's index among every row, in the order of their groups. */
      index: number
      /** Its place among those that aren't hidden, folded ones included. */
      place: number
    }

/** Rows `start` to `end`, the last one left out. */
export type DataTableRowRange = { start: number; end: number }

export type DataTableGroupLayout = {
  /** Headers and rows to draw. */
  size: number
  at: (position: number) => DataTableEntry | undefined
  /** Where the header of the group around a place is. */
  headerOf: (position: number) => number | undefined
  /** Where a row is drawn, by its index among every row; folded ones aren't. */
  positionOf: (index: number) => number | undefined
  /** Every group with rows, hidden ones included, in order. */
  groups: readonly (DataTableGroupCount & { isHidden: boolean })[]
  /** The rows drawn between two places, for a loader. */
  getRanges: (first: number, last: number) => DataTableRowRange[]
  /** What "all" selects: the rows drawn and the ones folded under a header. */
  selectable: readonly DataTableRowRange[]
  /** Rows to page through: folded and hidden ones aren't. */
  rowCount: number
  pageCount: number
  /** The page drawn: the last one when folding left fewer than were asked for. */
  pageIndex: number
}

/** The id of the rows without a group. */
export const NO_GROUP = ""

type Segment = {
  group: DataTableGroupPlace
  /** Where its header is drawn. */
  position: number
  /** The first row drawn, and how many are. */
  first: number
  length: number
  /** The place of that row. */
  place: number
}

export function createGroupLayout({
  groups,
  collapsed,
  hidden,
  page,
}: {
  groups: readonly DataTableGroupCount[]
  collapsed: readonly string[]
  hidden: readonly string[]
  page?: { pageIndex: number; pageSize: number }
}): DataTableGroupLayout {
  const folded = new Set(collapsed)
  const left = new Set(hidden)
  const known = groups
    .filter(({ count }) => count > 0)
    .map((group) => ({ ...group, isHidden: left.has(group.id) }))
  const rowCount = known.reduce(
    (total, { id, count, isHidden }) =>
      isHidden || folded.has(id) ? total : total + count,
    0
  )
  const pageCount = page
    ? Math.max(1, Math.ceil(rowCount / page.pageSize))
    : rowCount > 0
      ? 1
      : 0
  const pageIndex = page ? Math.min(page.pageIndex, pageCount - 1) : 0
  const from = page ? pageIndex * page.pageSize : 0
  const to = page ? from + page.pageSize : Infinity

  const segments: Segment[] = []
  const selectable: DataTableRowRange[] = []
  let size = 0
  // Of the next group: its first row, that row's place, and how many rows to
  // page through come before it.
  let start = 0
  let place = 0
  let passed = 0
  for (const { isHidden, ...group } of known) {
    const begin = start
    start += group.count
    if (isHidden) continue
    const isCollapsed = folded.has(group.id)
    if (isCollapsed) {
      // Folded, it goes with the row after it, or with the last page.
      const isHere =
        !page ||
        Math.min(Math.floor(passed / page.pageSize), pageCount - 1) ===
          pageIndex
      if (isHere) {
        segments.push({
          group: { ...group, isCollapsed, isContinued: false },
          position: size,
          first: begin,
          length: 0,
          place,
        })
        selectable.push({ start: begin, end: start })
        size += 1
      }
    } else {
      const skipped = Math.max(0, from - passed)
      const length = Math.min(group.count, to - passed) - skipped
      if (length > 0) {
        const first = begin + skipped
        segments.push({
          group: { ...group, isCollapsed, isContinued: skipped > 0 },
          position: size,
          first,
          length,
          place: place + skipped,
        })
        selectable.push({ start: first, end: first + length })
        size += 1 + length
      }
      passed += group.count
    }
    place += group.count
  }

  /** The last segment whose `part` is at or before `value`. */
  function findSegment(value: number, part: "position" | "first" = "position") {
    let low = 0
    let high = segments.length - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if ((segments[middle]?.[part] ?? 0) <= value) low = middle
      else high = middle - 1
    }
    return low
  }

  return {
    size,
    groups: known,
    selectable,
    rowCount,
    pageCount,
    pageIndex,
    at(position) {
      if (position < 0 || position >= size) return undefined
      const segment = segments[findSegment(position)]
      if (!segment) return undefined
      const offset = position - segment.position - 1
      return offset < 0
        ? { kind: "group", group: segment.group }
        : {
            kind: "row",
            group: segment.group,
            index: segment.first + offset,
            place: segment.place + offset,
          }
    },
    headerOf(position) {
      if (position < 0 || position >= size) return undefined
      return segments[findSegment(position)]?.position
    },
    positionOf(index) {
      const segment = segments[findSegment(index, "first")]
      const offset = index - (segment?.first ?? 0)
      return segment && offset >= 0 && offset < segment.length
        ? segment.position + 1 + offset
        : undefined
    },
    getRanges(first, last) {
      const ranges: DataTableRowRange[] = []
      if (size === 0 || last < first) return ranges
      for (let at = findSegment(first); at < segments.length; at += 1) {
        const segment = segments[at]
        if (!segment || segment.position > last) break
        const rows = segment.position + 1
        const start = segment.first + Math.max(0, first - rows)
        const end =
          segment.first + Math.min(segment.length, Math.max(0, last - rows + 1))
        if (end > start) ranges.push({ start, end })
      }
      return ranges
    },
  }
}

export type DataTableGroupOrder = (
  a: DataTableGroup,
  b: DataTableGroup
) => number

/**
 * Groups in the order of a column's options, then by name, with the rows
 * without one last.
 */
export function createGroupOrder(
  options: readonly DataTableOption[] = [],
  locale?: string
): DataTableGroupOrder {
  const places = new Map(options.map(({ value }, index) => [value, index]))
  const collator = new Intl.Collator(locale, { numeric: true })
  return (a, b) => {
    if (a.id === b.id) return 0
    if (a.id === NO_GROUP) return 1
    if (b.id === NO_GROUP) return -1
    const first = places.get(a.id) ?? Infinity
    const second = places.get(b.id) ?? Infinity
    if (first !== second) return first < second ? -1 : 1
    return collator.compare(a.label, b.label)
  }
}

/** The rows with each group's together, in the order they had, and the groups. */
export function groupRows<Entry>(
  rows: readonly Entry[],
  getGroup: (row: Entry) => DataTableGroup | null | undefined,
  { order, noGroup }: { order: DataTableGroupOrder; noGroup: string }
): { rows: Entry[]; groups: DataTableGroupCount[] } {
  const found = new Map<string, { group: DataTableGroup; rows: Entry[] }>()
  for (const row of rows) {
    const group = getGroup(row) ?? { id: NO_GROUP, label: noGroup }
    const known = found.get(group.id)
    if (known) known.rows.push(row)
    else found.set(group.id, { group, rows: [row] })
  }
  const sorted = [...found.values()].sort((a, b) => order(a.group, b.group))
  return {
    rows: sorted.flatMap((entry) => entry.rows),
    groups: sorted.map((entry) => ({
      ...entry.group,
      count: entry.rows.length,
    })),
  }
}

/** The group of a value: the option it names, yes or no, or its own text. */
export function getValueGroup(
  value: unknown,
  options: readonly DataTableOption[] | undefined,
  labels: { yes: string; no: string }
): DataTableGroup | null {
  if (typeof value === "boolean")
    return { id: String(value), label: value ? labels.yes : labels.no }
  if (typeof value !== "string" && typeof value !== "number") return null
  const id = String(value)
  if (id === NO_GROUP) return null
  const option = options?.find((entry) => entry.value === id)
  if (!option) return { id, label: id }
  const { value: _, ...look } = option
  return { id, ...look }
}

/** A list with one entry put in or taken out. */
export function toggleGroup(
  ids: readonly string[],
  id: string,
  isIn = !ids.includes(id)
): readonly string[] {
  if (isIn === ids.includes(id)) return ids
  return isIn ? [...ids, id] : ids.filter((entry) => entry !== id)
}
