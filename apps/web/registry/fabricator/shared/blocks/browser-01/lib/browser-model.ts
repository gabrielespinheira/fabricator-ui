import { getTitle } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"

// A browser's spaces and what's in them, as plain data. Each space has its own
// colour, pinned tabs, folders and tabs, and remembers the one you were on.
//
// A tab sits in one of three places:
// - pinned, a tile at the top;
// - kept, above the line, on its own or in a folder;
// - open, below the line, for now.
// Closing an open tab removes it. Closing a pinned or a kept one puts it back
// on the page it was kept for, so nothing you kept is lost by closing it.

export type BrowserPage = {
  address: string
  title: string
  /** A picture of the site, by the name the app gives its icons. */
  icon?: string
}

export type BrowserTab = {
  id: string
  /** Where it has been, and where it can go forward to. */
  trail: readonly BrowserPage[]
  /** Which of them it shows. */
  at: number
  /** The page it returns to when it's closed. Only for pinned and kept tabs. */
  home?: BrowserPage
  /** The name a person gave it. It stays, whatever page is open. */
  name?: string
}

export type BrowserFolder = {
  kind: "folder"
  id: string
  name: string
  isOpen: boolean
  tabIds: readonly string[]
}

export type BrowserKept = { kind: "tab"; id: string } | BrowserFolder

export type BrowserSpace = {
  id: string
  name: string
  color: string
  pinned: readonly string[]
  kept: readonly BrowserKept[]
  open: readonly string[]
  /** The tab you're on, or the one you were on. */
  activeId: string | null
  /** Two tabs shown side by side, start first. */
  pair: readonly [string, string] | null
}

type ClosedTab = { tab: BrowserTab; spaceId: string; index: number }

export type BrowserState = {
  spaces: readonly BrowserSpace[]
  spaceId: string
  tabs: Readonly<Record<string, BrowserTab>>
  /** Tabs that can be opened again, the last one closed at the end. */
  closed: readonly ClosedTab[]
}

/** Where a tab can go within a space. */
export type BrowserPlace = "pinned" | "kept" | "open" | { folderId: string }

/** A row that can't be told from the rest of its list makes no room for more. */
export const MAX_PINNED = 8
const MAX_CLOSED = 25

// MARK: Reading

export const getPage = (tab: BrowserTab): BrowserPage =>
  tab.trail[tab.at] ?? tab.trail[0] ?? { address: "", title: "" }

export const getTabName = (tab: BrowserTab) => tab.name ?? getPage(tab).title

export function getSpace(state: BrowserState, id = state.spaceId) {
  const space = state.spaces.find((entry) => entry.id === id) ?? state.spaces[0]
  if (!space) throw new Error("A browser has at least one space.")
  return space
}

const getKeptIds = (space: BrowserSpace) =>
  space.kept.flatMap((entry) =>
    entry.kind === "folder" ? entry.tabIds : [entry.id]
  )

/** Every tab in a space, in the order its list shows them. */
export const getTabIds = (space: BrowserSpace) => [
  ...space.pinned,
  ...getKeptIds(space),
  ...space.open,
]

export const findSpace = (state: BrowserState, tabId: string) =>
  state.spaces.find((space) => getTabIds(space).includes(tabId))

export function getPlace(space: BrowserSpace, tabId: string): BrowserPlace {
  if (space.pinned.includes(tabId)) return "pinned"
  for (const entry of space.kept) {
    if (entry.kind === "tab" && entry.id === tabId) return "kept"
    if (entry.kind === "folder" && entry.tabIds.includes(tabId))
      return { folderId: entry.id }
  }
  return "open"
}

/** The tabs on screen, start first: the active one, or both of its pair. */
export function getShownIds(space: BrowserSpace): readonly string[] {
  if (!space.activeId) return []
  return space.pair?.includes(space.activeId) ? space.pair : [space.activeId]
}

/**
 * The pages to hold in memory: those on screen, then the last ones used. The
 * rest sleep, and load again when they're opened.
 */
export function getAwakeIds(
  shown: readonly string[],
  used: readonly string[],
  limit: number
) {
  return [...new Set([...shown, ...used])].slice(
    0,
    Math.max(limit, shown.length)
  )
}

// MARK: Changing

const patchSpace = (
  state: BrowserState,
  id: string,
  change: (space: BrowserSpace) => BrowserSpace
): BrowserState => ({
  ...state,
  spaces: state.spaces.map((space) =>
    space.id === id ? change(space) : space
  ),
})

const patchTab = (
  state: BrowserState,
  id: string,
  change: (tab: BrowserTab) => BrowserTab
): BrowserState => {
  const tab = state.tabs[id]
  return tab ? { ...state, tabs: { ...state.tabs, [id]: change(tab) } } : state
}

/** Goes to a page in a tab. What was ahead of it is gone, as in any browser. */
export const visit = (state: BrowserState, tabId: string, page: BrowserPage) =>
  patchTab(state, tabId, (tab) =>
    getPage(tab).address === page.address
      ? tab
      : {
          ...tab,
          trail: [...tab.trail.slice(0, tab.at + 1), page],
          at: tab.at + 1,
        }
  )

/**
 * What a page turned out to be: where its address led, and what it calls
 * itself. One the app has a picture for is known by name, and keeps it.
 */
export const describePage = (
  state: BrowserState,
  tabId: string,
  from: string,
  { address = from, title }: { address?: string; title?: string }
) =>
  patchTab(state, tabId, (tab) => {
    const page = getPage(tab)
    if (page.address !== from) return tab
    const said = title ?? (address === from ? page.title : getTitle(address))
    const next = page.icon ? page.title : said
    return next === page.title && address === from
      ? tab
      : {
          ...tab,
          trail: tab.trail.map((entry, index) =>
            index === tab.at ? { ...page, address, title: next } : entry
          ),
        }
  })

/** Back (-1) or forward (1) in a tab's own trail. */
export const step = (state: BrowserState, tabId: string, by: -1 | 1) =>
  patchTab(state, tabId, (tab) => ({
    ...tab,
    at: Math.min(Math.max(tab.at + by, 0), tab.trail.length - 1),
  }))

export const renameTab = (state: BrowserState, tabId: string, name: string) =>
  patchTab(state, tabId, (tab) => ({ ...tab, name: name.trim() || undefined }))

export function selectTab(state: BrowserState, tabId: string): BrowserState {
  const space = findSpace(state, tabId)
  if (!space) return state
  return patchSpace({ ...state, spaceId: space.id }, space.id, (entry) => ({
    ...entry,
    activeId: tabId,
  }))
}

/** Opens a page in a new tab, first below the line, and goes to it. */
export function openTab(
  state: BrowserState,
  id: string,
  page: BrowserPage
): BrowserState {
  return patchSpace(
    { ...state, tabs: { ...state.tabs, [id]: { id, trail: [page], at: 0 } } },
    state.spaceId,
    (space) => ({ ...space, open: [id, ...space.open], activeId: id })
  )
}

/** Takes a tab out of every list of its space. */
function detach(space: BrowserSpace, tabId: string): BrowserSpace {
  const isOther = (id: string) => id !== tabId
  return {
    ...space,
    pinned: space.pinned.filter(isOther),
    kept: space.kept.flatMap<BrowserKept>((entry) =>
      entry.kind === "folder"
        ? [{ ...entry, tabIds: entry.tabIds.filter(isOther) }]
        : isOther(entry.id)
          ? [entry]
          : []
    ),
    open: space.open.filter(isOther),
  }
}

/** The tab to show once this one leaves: its pair, the next one, or the last. */
function getNextId(space: BrowserSpace, tabId: string) {
  const beside = space.pair?.includes(tabId)
    ? space.pair.find((id) => id !== tabId)
    : undefined
  if (beside) return beside
  const at = space.open.indexOf(tabId)
  if (at === -1) return null
  return space.open[at + 1] ?? space.open[at - 1] ?? null
}

/** Without the tab, and showing what's next when it was the one on screen. */
const leaveTab = (space: BrowserSpace, tabId: string): BrowserSpace => ({
  ...space,
  activeId: space.activeId === tabId ? getNextId(space, tabId) : space.activeId,
  pair: space.pair?.includes(tabId) ? null : space.pair,
})

export function closeTab(state: BrowserState, tabId: string): BrowserState {
  const space = findSpace(state, tabId)
  const tab = state.tabs[tabId]
  if (!space || !tab) return state
  if (getPlace(space, tabId) !== "open") {
    const home = tab.home ?? tab.trail[0]
    return patchSpace(
      home
        ? patchTab(state, tabId, (entry) => ({
            ...entry,
            trail: [home],
            at: 0,
          }))
        : state,
      space.id,
      (entry) => leaveTab(entry, tabId)
    )
  }
  const tabs = { ...state.tabs }
  delete tabs[tabId]
  return patchSpace(
    {
      ...state,
      tabs,
      closed: [
        ...state.closed,
        { tab, spaceId: space.id, index: space.open.indexOf(tabId) },
      ].slice(-MAX_CLOSED),
    },
    space.id,
    (entry) => detach(leaveTab(entry, tabId), tabId)
  )
}

/** Opens the last closed tab again, where it was, with its trail. */
export function reopenTab(state: BrowserState): BrowserState {
  const last = state.closed.at(-1)
  if (!last) return state
  const { tab, index } = last
  // Its space may be gone. Then it opens in this one.
  const spaceId = state.spaces.some(({ id }) => id === last.spaceId)
    ? last.spaceId
    : state.spaceId
  return patchSpace(
    {
      ...state,
      spaceId,
      tabs: { ...state.tabs, [tab.id]: tab },
      closed: state.closed.slice(0, -1),
    },
    spaceId,
    (space) => ({
      ...space,
      open: space.open.toSpliced(index, 0, tab.id),
      activeId: tab.id,
    })
  )
}

/** Closes every tab below the line. */
export const clearOpen = (state: BrowserState) =>
  // From the last, so opening them again starts with the first.
  getSpace(state).open.toReversed().reduce(closeTab, state)

/** Moves a tab to another place, or another space. */
export function placeTab(
  state: BrowserState,
  tabId: string,
  place: BrowserPlace,
  spaceId?: string
): BrowserState {
  const from = findSpace(state, tabId)
  const tab = state.tabs[tabId]
  if (!from || !tab) return state
  const to = getSpace(state, spaceId ?? from.id)
  if (place === "pinned" && to.pinned.length >= MAX_PINNED) return state
  const isLeaving = to.id !== from.id
  const next = patchTab(state, tabId, (entry) => ({
    ...entry,
    // It's kept for the page it was on. A tab that already has one keeps it.
    home: place === "open" ? undefined : (entry.home ?? getPage(entry)),
  }))
  return patchSpace(
    patchSpace(next, from.id, (space) =>
      detach(isLeaving ? leaveTab(space, tabId) : space, tabId)
    ),
    to.id,
    (space) => {
      if (place === "pinned")
        return { ...space, pinned: [...space.pinned, tabId] }
      if (place === "open") return { ...space, open: [tabId, ...space.open] }
      if (place === "kept")
        return {
          ...space,
          kept: [...space.kept, { kind: "tab" as const, id: tabId }],
        }
      return {
        ...space,
        kept: space.kept.map((entry) =>
          entry.kind === "folder" && entry.id === place.folderId
            ? { ...entry, isOpen: true, tabIds: [...entry.tabIds, tabId] }
            : entry
        ),
      }
    }
  )
}

// MARK: Side by side

/** Shows a tab beside the one on screen. Going to either shows both. */
export const pairTab = (state: BrowserState, tabId: string) =>
  patchSpace(state, state.spaceId, (space) =>
    space.activeId && space.activeId !== tabId
      ? { ...space, pair: [space.activeId, tabId], activeId: tabId }
      : space
  )

/** Back to one. The other stays in the list. */
export const unpair = (state: BrowserState, keepId?: string) =>
  patchSpace(state, state.spaceId, (space) => ({
    ...space,
    pair: null,
    activeId: keepId ?? space.activeId,
  }))

// MARK: The list

export type BrowserRow =
  | { kind: "tab"; id: string; folderId?: string }
  | { kind: "folder"; id: string; folder: BrowserFolder }
  | { kind: "line"; id: "line" }

/** A space's list from top to bottom: what's kept, the line, what's open. */
export const getRows = (space: BrowserSpace): BrowserRow[] => [
  ...space.kept.flatMap<BrowserRow>((entry) =>
    entry.kind === "tab"
      ? [{ kind: "tab", id: entry.id }]
      : [
          { kind: "folder", id: entry.id, folder: entry },
          ...(entry.isOpen
            ? entry.tabIds.map<BrowserRow>((id) => ({
                kind: "tab",
                id,
                folderId: entry.id,
              }))
            : []),
        ]
  ),
  { kind: "line", id: "line" },
  ...space.open.map<BrowserRow>((id) => ({ kind: "tab", id })),
]

const isInFolder = (row: BrowserRow | undefined) =>
  row?.kind === "tab" && row.folderId !== undefined

/** The list with a row lifted out of it. A folder takes its tabs along. */
export const withoutRow = (rows: readonly BrowserRow[], rowId: string) =>
  rows.filter(
    (row) => row.id !== rowId && !(row.kind === "tab" && row.folderId === rowId)
  )

/** The folder a row lands in at `index`, from the rows around it. */
function getFolderAt(
  rows: readonly BrowserRow[],
  index: number,
  ownFolderId: string | undefined
) {
  const above = rows[index - 1]
  const below = rows[index]
  if (above?.kind === "folder")
    return above.folder.isOpen ? above.id : undefined
  if (above?.kind !== "tab" || !above.folderId) return undefined
  const isInside = below?.kind === "tab" && below.folderId === above.folderId
  // Under a folder's last tab is outside it, but for a tab of its own.
  return isInside || ownFolderId === above.folderId ? above.folderId : undefined
}

/**
 * Puts a row at a place in the rest of the list. Where it lands says what it
 * becomes: above the line it's kept, below it's open, and between a folder's
 * tabs it's in that folder. A folder moves whole and stays above the line.
 */
function putRow(
  state: BrowserState,
  rowId: string,
  toIndex: number
): BrowserState {
  const space = getSpace(state)
  const rows = getRows(space)
  const row = rows.find(({ id }) => id === rowId)
  if (!row || row.kind === "line") return state

  const rest = withoutRow(rows, rowId)
  const lineAt = rest.findIndex(({ kind }) => kind === "line")
  const index = Math.min(
    Math.max(toIndex, 0),
    row.kind === "folder" ? lineAt : rest.length
  )
  /** Kept rows at the top of the list, before the one at `end`. */
  const countKept = (end: number) =>
    rest.slice(0, end).filter((entry) => !isInFolder(entry)).length

  if (row.kind === "folder") {
    return patchSpace(state, space.id, (entry) => ({
      ...entry,
      kept: entry.kept
        .filter(({ id }) => id !== rowId)
        .toSpliced(countKept(index), 0, row.folder),
    }))
  }

  if (index > lineAt) {
    return patchSpace(
      patchTab(state, rowId, (tab) => ({ ...tab, home: undefined })),
      space.id,
      (entry) => {
        const without = detach(entry, rowId)
        return {
          ...without,
          open: without.open.toSpliced(index - lineAt - 1, 0, rowId),
        }
      }
    )
  }

  const folderId = getFolderAt(rest, index, row.folderId)
  const kept = patchTab(state, rowId, (tab) => ({
    ...tab,
    home: tab.home ?? getPage(tab),
  }))
  return patchSpace(kept, space.id, (entry) => {
    const without = detach(entry, rowId)
    if (!folderId) {
      return {
        ...without,
        kept: without.kept.toSpliced(countKept(index), 0, {
          kind: "tab",
          id: rowId,
        }),
      }
    }
    const folderAt = rest.findIndex(({ id }) => id === folderId)
    return {
      ...without,
      kept: without.kept.map((item) =>
        item.kind === "folder" && item.id === folderId
          ? {
              ...item,
              tabIds: item.tabIds.toSpliced(index - folderAt - 1, 0, rowId),
            }
          : item
      ),
    }
  })
}

/** Drops a row where a drag left it: `toIndex` is its place in the list. */
export function moveRow(state: BrowserState, rowId: string, toIndex: number) {
  // A dragged folder leaves its tabs behind until it lands, so they count for
  // where it is but not for where it goes.
  const passed = getRows(getSpace(state))
    .filter(({ id }) => id !== rowId)
    .slice(0, Math.max(toIndex, 0))
    .filter((row) => row.kind === "tab" && row.folderId === rowId)
  return putRow(state, rowId, toIndex - passed.length)
}

/** One row up or down. The same rule as a drag, for the keyboard. */
export function nudgeRow(state: BrowserState, rowId: string, by: -1 | 1) {
  const rows = getRows(getSpace(state))
  const at = rows.findIndex(({ id }) => id === rowId)
  const row = rows[at]
  if (!row) return state
  let next = at + by
  if (row.kind === "folder") {
    // A folder steps over another one whole, not into it.
    const rest = withoutRow(rows, rowId)
    while (isInFolder(rest[next])) next += by
  }
  return putRow(state, rowId, next)
}

// MARK: Folders and spaces

export const patchFolder = (
  state: BrowserState,
  folderId: string,
  change: Partial<Pick<BrowserFolder, "name" | "isOpen">>
): BrowserState => ({
  ...state,
  spaces: state.spaces.map((space) => ({
    ...space,
    kept: space.kept.map((entry) =>
      entry.kind === "folder" && entry.id === folderId
        ? { ...entry, ...change }
        : entry
    ),
  })),
})

export const addFolder = (state: BrowserState, id: string, name: string) =>
  patchSpace(state, state.spaceId, (space) => ({
    ...space,
    kept: [
      { kind: "folder", id, name, isOpen: true, tabIds: [] },
      ...space.kept,
    ],
  }))

/** Removes a folder. Its tabs stay where it was. */
export const removeFolder = (
  state: BrowserState,
  folderId: string
): BrowserState => ({
  ...state,
  spaces: state.spaces.map((space) => ({
    ...space,
    kept: space.kept.flatMap<BrowserKept>((entry) =>
      entry.kind === "folder" && entry.id === folderId
        ? entry.tabIds.map((id) => ({ kind: "tab", id }))
        : [entry]
    ),
  })),
})

export const goToSpace = (state: BrowserState, id: string): BrowserState =>
  state.spaces.some((space) => space.id === id)
    ? { ...state, spaceId: id }
    : state

export function addSpace(
  state: BrowserState,
  space: Pick<BrowserSpace, "id" | "name" | "color">
): BrowserState {
  return {
    ...state,
    spaceId: space.id,
    spaces: [
      ...state.spaces,
      { ...space, pinned: [], kept: [], open: [], activeId: null, pair: null },
    ],
  }
}

export const changeSpace = (
  state: BrowserState,
  id: string,
  change: Partial<Pick<BrowserSpace, "name" | "color">>
) => patchSpace(state, id, (space) => ({ ...space, ...change }))

/** Removes a space with its tabs. The last one stays. */
export function removeSpace(state: BrowserState, id: string): BrowserState {
  const at = state.spaces.findIndex((space) => space.id === id)
  const space = state.spaces[at]
  if (!space || state.spaces.length === 1) return state
  const spaces = state.spaces.toSpliced(at, 1)
  const gone = new Set(getTabIds(space))
  return {
    ...state,
    spaces,
    spaceId:
      state.spaceId === id
        ? (spaces[Math.min(at, spaces.length - 1)]?.id ?? state.spaceId)
        : state.spaceId,
    tabs: Object.fromEntries(
      Object.entries(state.tabs).filter(([tabId]) => !gone.has(tabId))
    ),
  }
}

/** The space beside this one. The first comes after the last. */
export function getNeighborSpace(state: BrowserState, by: -1 | 1) {
  const { spaces } = state
  const at = spaces.findIndex(({ id }) => id === state.spaceId)
  return spaces[(at + by + spaces.length) % spaces.length]?.id ?? state.spaceId
}

/** Tabs in every space whose name or site has the text in it. */
export function findTabs(
  state: BrowserState,
  text: string,
  getSite: (address: string) => string
) {
  const wanted = text.trim().toLocaleLowerCase()
  return state.spaces.flatMap((space) =>
    getTabIds(space).flatMap((id) => {
      const tab = state.tabs[id]
      if (!tab) return []
      const found =
        !wanted ||
        getTabName(tab).toLocaleLowerCase().includes(wanted) ||
        getSite(getPage(tab).address).toLocaleLowerCase().includes(wanted)
      return found ? [{ space, tab }] : []
    })
  )
}
