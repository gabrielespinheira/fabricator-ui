// Which columns of a wide table are drawn, where the heads of a grouped
// header go, and where a column may move. All of it counts columns by their
// place from the start: pinned ones, the ones that scroll, the ones pinned to
// the end. Nothing here knows the table or the platform.

// MARK: The columns in view

/** Columns that scroll, from `first` up to `last`, the last one left out. */
export type DataTableColumnWindow = { first: number; last: number }

/**
 * With fewer scrolling columns than this, every one is drawn: a sideways
 * scroll then costs nothing at all.
 */
export const WINDOWED_COLUMN_COUNT = 20

/** Columns drawn past each edge of the view when the window moves. */
const COLUMN_OVERSCAN = 3
/** The window moves once the view comes this close to its edge. */
const COLUMN_MARGIN = 1

/** Where each column starts, and where the last one ends. */
export function getColumnOffsets(sizes: readonly number[]): number[] {
  const offsets = [0]
  let offset = 0
  for (const size of sizes) {
    offset += size
    offsets.push(offset)
  }
  return offsets
}

/** The last column that starts at or before `position`. */
function findColumn(offsets: readonly number[], position: number) {
  let low = 0
  let high = Math.max(0, offsets.length - 2)
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if ((offsets[middle] ?? 0) <= position) low = middle
    else high = middle - 1
  }
  return low
}

/**
 * The columns to draw while the view shows `start` to `end`. It keeps the
 * `current` ones until the view nears their edge, so a scroll redraws rows
 * every few columns and not at each one.
 */
export function getColumnWindow({
  offsets,
  start,
  end,
  current,
}: {
  offsets: readonly number[]
  start: number
  end: number
  current?: DataTableColumnWindow
}): DataTableColumnWindow {
  const count = offsets.length - 1
  if (count <= 0) return { first: 0, last: 0 }
  const from = findColumn(offsets, start)
  const to = findColumn(offsets, Math.max(start, end - 1)) + 1
  const reach = (columns: number) => ({
    first: Math.max(0, from - columns),
    last: Math.min(count, to + columns),
  })
  if (current) {
    const near = reach(COLUMN_MARGIN)
    const far = reach(COLUMN_OVERSCAN * 2)
    const holds = current.first <= near.first && current.last >= near.last
    const isLean = current.first >= far.first && current.last <= far.last
    if (holds && isLean) return current
  }
  return reach(COLUMN_OVERSCAN)
}

// MARK: A line

/**
 * A piece of every line of the table: a column, the room of columns scrolled
 * out of view, or the empty column that takes what the others leave.
 */
export type DataTableTrack =
  | { kind: "column"; index: number }
  | { kind: "gap"; from: number; span: number }
  | { kind: "filler" }

/**
 * What a line holds, in order. Without a `window` that is every column.
 * `kept` are columns that stay while they are out of view: the one with the
 * focus, or the one being dragged.
 */
export function createColumnLine({
  startCount,
  centerCount,
  endCount,
  window,
  kept = [],
}: {
  startCount: number
  centerCount: number
  endCount: number
  window?: DataTableColumnWindow
  kept?: readonly number[]
}): readonly DataTableTrack[] {
  const line: DataTableTrack[] = []
  const centerEnd = startCount + centerCount
  const isDrawn = (index: number) => {
    if (!window || index < startCount || index >= centerEnd) return true
    const place = index - startCount
    return (
      (place >= window.first && place < window.last) || kept.includes(index)
    )
  }
  for (let index = 0; index <= centerEnd + endCount; index += 1) {
    if (index === centerEnd) line.push({ kind: "filler" })
    if (index === centerEnd + endCount) break
    if (isDrawn(index)) {
      line.push({ kind: "column", index })
      continue
    }
    const last = line.at(-1)
    if (last?.kind === "gap") last.span += 1
    else line.push({ kind: "gap", from: index, span: 1 })
  }
  return line
}

/** The columns a line draws. */
export function getDrawnColumns(
  line: readonly DataTableTrack[]
): ReadonlySet<number> {
  return new Set(
    line.flatMap((track) => (track.kind === "column" ? [track.index] : []))
  )
}

// MARK: A header of several rows

/** What a header says about itself, as TanStack builds them. */
type HeadLike<Head> = {
  colSpan: number
  /** The rows it takes; 0 under one that reaches down to it. */
  rowSpan: number
  subHeaders: readonly Head[]
  column: { columns: readonly unknown[] }
}

/** A head in its row: a column's, or a group's over several columns. */
export type DataTableHeadCell<Head> = {
  head: Head
  /** The first column under it. */
  from: number
  span: number
  rowSpan: number
  isGroup: boolean
}

function getLeaf<Head extends HeadLike<Head>>(head: Head): Head {
  const [child] = head.subHeaders
  return child ? getLeaf(child) : head
}

/**
 * The rows of the header: groups above their columns, and a column outside a
 * group as tall as the header. Each side is its own list of rows, since a
 * pinned column leaves its group.
 */
export function getHeadRows<Head extends HeadLike<Head>>(
  sides: readonly (readonly { headers: readonly Head[] }[])[]
): DataTableHeadCell<Head>[][] {
  const rows: DataTableHeadCell<Head>[][] = []
  let begin = 0
  for (const side of sides) {
    let width = 0
    side.forEach(({ headers }, at) => {
      const row = (rows[at] ??= [])
      let from = begin
      for (const head of headers) {
        const { colSpan: span, rowSpan } = head
        if (span > 0 && rowSpan > 0) {
          const isGroup = head.column.columns.length > 0
          // A column's own head is the one at the bottom, which resizes it.
          row.push({
            head: isGroup ? head : getLeaf(head),
            from,
            span,
            rowSpan,
            isGroup,
          })
        }
        from += span
      }
      width = Math.max(width, from - begin)
    })
    begin += width
  }
  return rows
}

/** The head cells of a row to draw, and the room of the others. */
export function getHeadTracks<Head>(
  row: readonly DataTableHeadCell<Head>[],
  drawn: ReadonlySet<number>
): (
  | { kind: "head"; cell: DataTableHeadCell<Head> }
  | { kind: "gap"; from: number; span: number; rowSpan: number }
)[] {
  const tracks: ReturnType<typeof getHeadTracks<Head>> = []
  for (const cell of row) {
    let isDrawn = false
    for (let at = cell.from; at < cell.from + cell.span && !isDrawn; at += 1)
      isDrawn = drawn.has(at)
    if (isDrawn) {
      tracks.push({ kind: "head", cell })
      continue
    }
    const last = tracks.at(-1)
    if (
      last?.kind === "gap" &&
      last.rowSpan === cell.rowSpan &&
      last.from + last.span === cell.from
    )
      last.span += cell.span
    else
      tracks.push({
        kind: "gap",
        from: cell.from,
        span: cell.span,
        rowSpan: cell.rowSpan,
      })
  }
  return tracks
}

// MARK: Moving a column

/** The groups over a column, from the outermost. None for most. */
export type DataTableColumnPath = readonly string[]

/**
 * The column whose place `id` really takes when it asks for `targetId`'s: a
 * move never splits a group. A column passes a whole group at once, and one
 * inside a group stops at its edge. Null when nothing would move.
 */
export function getColumnMoveTarget({
  ids,
  id,
  targetId,
  pathOf,
}: {
  ids: readonly string[]
  id: string
  targetId: string
  pathOf: (id: string) => DataTableColumnPath
}): string | null {
  const from = ids.indexOf(id)
  const to = ids.indexOf(targetId)
  if (from === -1 || to === -1 || from === to) return null
  const own = pathOf(id)
  const other = pathOf(targetId)
  let shared = 0
  while (shared < own.length && own[shared] === other[shared]) shared += 1
  const isForward = to > from
  const edgeOf = (group: string) => {
    const members = ids.filter(
      (member) => member !== id && pathOf(member).includes(group)
    )
    return isForward ? members.at(-1) : members[0]
  }
  // The outermost group it would leave behind, while that has other columns.
  for (const group of own.slice(shared)) {
    const edge = edgeOf(group)
    if (edge === undefined) continue
    return ids.indexOf(edge) > from === isForward ? edge : null
  }
  const group = other[shared]
  return group === undefined ? targetId : (edgeOf(group) ?? targetId)
}

/** Whether a column fits between two others without splitting a group. */
export function canDropBetween(
  own: DataTableColumnPath,
  before: DataTableColumnPath | undefined,
  after: DataTableColumnPath | undefined
) {
  const inside = (before ?? []).filter((group) => after?.includes(group))
  return (
    inside.every((group) => own.includes(group)) &&
    own.every((group) => before?.includes(group) || after?.includes(group))
  )
}
