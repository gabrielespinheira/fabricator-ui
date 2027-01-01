// Rows with rows under them. The table keeps the top ones as it does without
// a tree, so sorting, groups, pages and a loader work on those alone, and a
// layout puts the open rows' children between them. Opening one row of
// 100,000 costs as much as opening one of ten.

/** A row that can have others under it, as TanStack makes them. */
type TreeRow<Row> = { id: string; subRows: readonly Row[] }

/** Which rows are open: every one, or by id. `false` closes one on its own. */
export type DataTableExpanded = true | Readonly<Record<string, boolean>>

/**
 * Whether a row shows what is under it. While the table is searched or
 * filtered, a row opens by itself, so a match under it is in sight; closing it
 * then is remembered.
 */
export function isRowOpen(
  expanded: DataTableExpanded,
  id: string,
  isSearching: boolean
) {
  return expanded === true || (expanded[id] ?? isSearching)
}

/** The same rows open, and one more opened or closed. */
export function toggleRowOpen(
  expanded: DataTableExpanded,
  id: string,
  isOpen: boolean,
  /** Every row that can open, for when all of them were. */
  ids: () => Iterable<string>
): DataTableExpanded {
  if (expanded !== true) return { ...expanded, [id]: isOpen }
  if (isOpen) return true
  const next: Record<string, boolean> = {}
  for (const other of ids()) next[other] = true
  next[id] = false
  return next
}

/**
 * Every row that shows under this one, in order. An open row whose children
 * aren't here yet holds one place for them: `undefined`.
 */
export function getRowsUnder<Row extends TreeRow<Row>>(
  row: Row,
  isOpen: (row: Row) => boolean
): (Row | undefined)[] {
  const under: (Row | undefined)[] = []
  const walk = (parent: Row) => {
    if (!isOpen(parent)) return
    if (parent.subRows.length === 0) under.push(undefined)
    for (const child of parent.subRows) {
      under.push(child)
      walk(child)
    }
  }
  walk(row)
  return under
}

/** These rows and everything under them, open or not, parents first. */
export function flattenRows<Row extends TreeRow<Row>>(
  rows: readonly Row[]
): Row[] {
  const flat: Row[] = []
  const walk = (row: Row) => {
    flat.push(row)
    row.subRows.forEach(walk)
  }
  rows.forEach(walk)
  return flat
}

// MARK: The layout

export type DataTableTreeLayout = {
  /** Every row drawn: the table's own, and those under the open ones. */
  size: number
  /** What is drawn at a place: `child` counts the rows under `position`. */
  at: (place: number) => { position: number; child?: number }
  /** Where one of the table's own rows is drawn. */
  placeOf: (position: number) => number
}

/**
 * Puts rows under others: `opened` says how many go under each position, in
 * order, out of `size` positions.
 */
export function createTreeLayout({
  size,
  opened,
}: {
  size: number
  opened: readonly { position: number; count: number }[]
}): DataTableTreeLayout {
  const places: number[] = []
  let added = 0
  for (const { position, count } of opened) {
    places.push(position + added)
    added += count
  }

  /** The last opened row whose `read` is at or before `value`, or -1. */
  function find(read: (index: number) => number, value: number) {
    let low = -1
    let high = opened.length - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if (read(middle) <= value) low = middle
      else high = middle - 1
    }
    return low
  }

  return {
    size: size + added,
    at(place) {
      const index = find((at) => places[at] ?? 0, place)
      const open = opened[index]
      if (!open) return { position: place }
      const offset = place - (places[index] ?? 0)
      if (offset === 0) return { position: open.position }
      if (offset <= open.count)
        return { position: open.position, child: offset - 1 }
      return { position: open.position + offset - open.count }
    },
    placeOf(position) {
      const index = find((at) => opened[at]?.position ?? 0, position)
      const open = opened[index]
      if (!open) return position
      const past = position - open.position
      return (places[index] ?? 0) + past + (past > 0 ? open.count : 0)
    },
  }
}

// MARK: Picking

/** Rows that are picked, by id. */
type Selection = Readonly<Record<string, true>>

type PickableRow<Row> = TreeRow<Row> & {
  parentId?: string
  getCanSelect: () => boolean
}

/**
 * Picks or unpicks rows of a tree. One row takes everything under it along; of
 * several, each speaks for itself. A parent is then picked when everything
 * under it is, so what is picked always reads the same from the top.
 */
export function pickTreeRows<Row extends PickableRow<Row>>({
  selection,
  rows,
  isPicked,
  getRow,
}: {
  selection: Selection
  rows: readonly Row[]
  isPicked: boolean
  /** A row with every child it has, whatever the table is filtered to. */
  getRow: (id: string) => Row | undefined
}): Record<string, true> {
  const next: Record<string, true> = { ...selection }
  const parents = new Map<string, Row>()
  const set = (row: Row, isOn: boolean) => {
    if (isOn && row.getCanSelect()) next[row.id] = true
    else delete next[row.id]
  }
  for (const row of rows.length === 1 ? flattenRows(rows) : rows) {
    if (!isPicked || row.getCanSelect()) set(row, isPicked)
    if (getRow(row.id)?.subRows.length) parents.set(row.id, row)
    for (
      let parent = row.parentId ? getRow(row.parentId) : undefined;
      parent && !parents.has(parent.id);
      parent = parent.parentId ? getRow(parent.parentId) : undefined
    )
      parents.set(parent.id, parent)
  }
  // From the bottom up: a parent reads its children, which may be parents.
  const settle = (row: Row): boolean => {
    const whole = getRow(row.id) ?? row
    const children = whole.subRows.filter((child) => child.getCanSelect())
    if (children.length === 0) return row.id in next
    let isWhole = true
    for (const child of children) {
      const isIn = parents.has(child.id) ? settle(child) : child.id in next
      isWhole &&= isIn
    }
    set(whole, isWhole)
    return isWhole
  }
  for (const row of parents.values())
    if (!row.parentId || !parents.has(row.parentId)) settle(row)
  return next
}

/** Whether everything under a row is picked, or only some of it. */
export function getPickedUnder<Row extends PickableRow<Row>>(
  row: Row,
  selection: Selection
): { all: boolean; some: boolean } {
  const under = flattenRows(row.subRows).filter(
    (child) => child.subRows.length === 0 && child.getCanSelect()
  )
  const some = under.some((child) => selection[child.id])
  return { all: some && under.every((child) => selection[child.id]), some }
}
