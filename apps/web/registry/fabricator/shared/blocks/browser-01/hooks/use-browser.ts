"use client"

import * as React from "react"

import {
  type Destination,
  getFileName,
  getSearchAddress,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import {
  loadBrowser,
  readPage,
  saveBrowser,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-api"
import { SPACE_COLORS } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-color"
import {
  addFolder,
  addSpace,
  type BrowserPage,
  type BrowserPlace,
  type BrowserSpace,
  type BrowserState,
  changeSpace,
  clearOpen,
  closeTab,
  describePage,
  getAwakeIds,
  getNeighborSpace,
  getPage,
  getShownIds,
  getSpace,
  goToSpace,
  moveRow,
  nudgeRow,
  openTab,
  pairTab,
  patchFolder,
  placeTab,
  removeFolder,
  removeSpace,
  renameTab,
  reopenTab,
  selectTab,
  step,
  unpair,
  visit,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"

/** Saves a file, saying how far it is from 0 to 1. Rejects when it can't. */
export type SaveFile = (
  file: { address: string; name: string },
  onProgress: (progress: number) => void
) => Promise<void>

export type BrowserNotice = (
  message: string,
  action?: { label: string; onSelect: () => void }
) => void

export type BrowserDownload = {
  address: string
  name: string
  status: "loading" | "done" | "failed"
  /** From 0 to 1. */
  progress: number
}

/** What the address field is open for. */
export type AddressTarget = "here" | "new tab" | "beside"

const makeId = (kind: string) =>
  `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

/** How long after the last change it's saved. */
const SAVE_AFTER = 600

/**
 * The person's spaces and tabs, and everything done to them. The rules are in
 * lib/browser-model; this holds the state, keeps it saved and remembers which
 * tabs were used last, so the pages behind them can sleep.
 */
export function useBrowser({
  awakeTabs,
  notify,
  saveFile,
}: {
  /** How many pages stay loaded. */
  awakeTabs: number
  notify: BrowserNotice
  saveFile: SaveFile
}) {
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading"
  )
  const [state, setState] = React.useState<BrowserState | null>(null)
  const [used, setUsed] = React.useState<readonly string[]>([])
  /** Counts a tab's reloads: a new number is a new page. */
  const [reloads, setReloads] = React.useState<Record<string, number>>({})
  const [target, setTarget] = React.useState<AddressTarget | null>(null)
  const [isDragging, setDragging] = React.useState(false)
  /** The space whose name and colour are open. */
  const [editingId, setEditing] = React.useState<string | null>(null)
  const [download, setDownload] = React.useState<BrowserDownload | null>(null)

  React.useEffect(() => {
    if (status !== "loading") return
    let isCurrent = true
    loadBrowser().then(
      (loaded) => {
        if (!isCurrent) return
        setState(loaded)
        setStatus("ready")
      },
      () => {
        if (isCurrent) setStatus("error")
      }
    )
    return () => {
      isCurrent = false
    }
  }, [status])

  const save = React.useEffectEvent((next: BrowserState) => {
    saveBrowser(next).catch(() =>
      notify("Couldn’t save your tabs. They’re still here on this device.")
    )
  })
  React.useEffect(() => {
    if (!state) return
    const timer = setTimeout(() => save(state), SAVE_AFTER)
    return () => clearTimeout(timer)
  }, [state])

  const change = (update: (current: BrowserState) => BrowserState) =>
    setState((current) => (current ? update(current) : current))

  const space = state ? getSpace(state) : null
  const activeTab = space?.activeId ? state?.tabs[space.activeId] : undefined
  const shownIds = space ? getShownIds(space) : []

  // The order they were used in, the last first. It follows what's on screen,
  // however it got there.
  const shownKey = shownIds.join(" ")
  const [lastShown, setLastShown] = React.useState("")
  if (shownKey !== lastShown) {
    setLastShown(shownKey)
    setUsed((ids) => [...new Set([...shownIds, ...ids])].slice(0, 24))
  }

  const go = (page: BrowserPage, where: AddressTarget = "here") => {
    const id = makeId("tab")
    change((current) => {
      const { activeId } = getSpace(current)
      if (where === "here" && activeId) return visit(current, activeId, page)
      const opened = openTab(current, id, page)
      // Beside the one on screen, which stays where it is.
      return where === "beside" && activeId
        ? pairTab(selectTab(opened, activeId), id)
        : opened
    })
  }

  const startDownload = (address: string) => {
    const name = getFileName(address)
    if (!name || download?.status === "loading") return
    const update = (patch: Partial<BrowserDownload>) =>
      setDownload((current) =>
        current?.address === address ? { ...current, ...patch } : current
      )
    setDownload({ address, name, status: "loading", progress: 0 })
    saveFile({ address, name }, (progress) => update({ progress })).then(
      () => update({ status: "done", progress: 1 }),
      () => update({ status: "failed" })
    )
  }

  return {
    status,
    reload: () => setStatus("loading"),
    spaces: state?.spaces ?? [],
    space,
    tabs: state?.tabs ?? {},
    activeTab,
    shownIds,
    /** The tabs whose pages are loaded, those on screen among them. */
    awakeIds: getAwakeIds(
      shownIds,
      used.filter((id) => state?.tabs[id]),
      awakeTabs
    ),
    reloads,
    canReopen: Boolean(state?.closed.length),
    state,

    // Going places
    go,
    open: (destination: Destination, where?: AddressTarget) =>
      go(
        readPage(
          destination.kind === "address"
            ? destination.address
            : getSearchAddress(destination.query)
        ),
        where
      ),
    select: (tabId: string) => change((current) => selectTab(current, tabId)),
    step: (tabId: string, by: -1 | 1) =>
      change((current) => step(current, tabId, by)),
    refresh: (tabId: string) =>
      setReloads((counts) => ({
        ...counts,
        [tabId]: (counts[tabId] ?? 0) + 1,
      })),

    // Where a real web view goes by itself: an iframe can't say.
    follow: (tabId: string, address: string) =>
      change((current) => visit(current, tabId, readPage(address))),
    describe: (
      tabId: string,
      from: string,
      page: Parameters<typeof describePage>[3]
    ) => change((current) => describePage(current, tabId, from, page)),

    // Tabs
    close: (tabId: string) => change((current) => closeTab(current, tabId)),
    reopen: () => change(reopenTab),
    clear: () => {
      if (!state || !space?.open.length) return
      const before = state
      const count = space.open.length
      change(clearOpen)
      notify(count === 1 ? "Closed 1 tab" : `Closed ${count} tabs`, {
        label: "Undo",
        onSelect: () => setState(before),
      })
    },
    rename: (tabId: string, name: string) =>
      change((current) => renameTab(current, tabId, name)),
    place: (tabId: string, place: BrowserPlace, spaceId?: string) => {
      change((current) => placeTab(current, tabId, place, spaceId))
      const to = state?.spaces.find(({ id }) => id === spaceId)
      if (to && to.id !== space?.id) {
        notify(`Moved to ${to.name}`, {
          label: "Go there",
          onSelect: () => change((current) => selectTab(current, tabId)),
        })
      }
    },
    move: (rowId: string, toIndex: number) =>
      change((current) => moveRow(current, rowId, toIndex)),
    nudge: (rowId: string, by: -1 | 1) =>
      change((current) => nudgeRow(current, rowId, by)),
    showBeside: (tabId: string) => change((current) => pairTab(current, tabId)),
    showAlone: (tabId?: string) => change((current) => unpair(current, tabId)),

    // Folders
    addFolder: () => {
      const id = makeId("folder")
      change((current) => addFolder(current, id, "New folder"))
      return id
    },
    changeFolder: (id: string, patch: Parameters<typeof patchFolder>[2]) =>
      change((current) => patchFolder(current, id, patch)),
    removeFolder: (id: string) =>
      change((current) => removeFolder(current, id)),

    // Spaces
    goToSpace: (id: string) => change((current) => goToSpace(current, id)),
    goToNeighbor: (by: -1 | 1) =>
      change((current) => goToSpace(current, getNeighborSpace(current, by))),
    addSpace: () => {
      const id = makeId("space")
      change((current) => {
        const taken = current.spaces.map(({ color }) => color)
        const color =
          SPACE_COLORS.find((entry) => !taken.includes(entry.color)) ??
          SPACE_COLORS[current.spaces.length % SPACE_COLORS.length]!
        return addSpace(current, { id, name: "New space", color: color.color })
      })
      setEditing(id)
    },
    changeSpace: (
      id: string,
      patch: Partial<Pick<BrowserSpace, "name" | "color">>
    ) => change((current) => changeSpace(current, id, patch)),
    removeSpace: (id: string) => {
      if (!state) return
      const before = state
      change((current) => removeSpace(current, id))
      notify(`Deleted ${getSpace(before, id).name} and its tabs`, {
        label: "Undo",
        onSelect: () => setState(before),
      })
    },

    editingId,
    setEditing,
    /** A row is being dragged, maybe over a page. */
    isDragging,
    setDragging,

    // The address field
    target,
    ask: (where: AddressTarget) => setTarget(where),
    stopAsking: () => setTarget(null),

    // Files
    download,
    startDownload,
    dismissDownload: () => setDownload(null),
    /** The page a tab shows. */
    getPage: (tabId: string) => {
      const tab = state?.tabs[tabId]
      return tab ? getPage(tab) : undefined
    },
  }
}

export type BrowserController = ReturnType<typeof useBrowser>

export const BrowserContext = React.createContext<BrowserController | null>(
  null
)

export function useBrowserContext() {
  const browser = React.use(BrowserContext)
  if (!browser) throw new Error("Use this inside the browser app.")
  return browser
}
